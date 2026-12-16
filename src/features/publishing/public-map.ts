import 'server-only';
import { createHmac } from 'node:crypto';
import {
  signPreviewClaim,
  verifyPreviewClaim,
  type PreviewClaim,
} from '@/features/maps/preview-capability';
import { getGoogleImageryClient, getGoogleMapsClient } from '@/features/maps/server';
import { prepareSatellitePreview } from '@/features/maps/preview-service';
import { budgetSchema, type SatelliteState } from '@/features/maps/preview-model';
import { MapAllowanceError, mapRequestFailure } from '@/features/maps/request-errors';
import { observeMap } from '@/features/maps/map-health';
import { createHealthServerClient } from '@/lib/supabase/health';
import { googleFailureDetails } from '@/features/maps/google-feedback';
import { readPublicSnapshot } from './queries';
const publicKey = () => process.env.GOOGLE_MAP_TILES_API_KEY?.trim();
const signingKey = (key: string) =>
  createHmac('sha256', key).update('apexplot:public-map:v1').digest('hex');
export function publicCapability(claim: PreviewClaim) {
  const key = publicKey();
  if (!key) throw new Error('Maps unavailable');
  return signPreviewClaim(claim, signingKey(key));
}
export function readPublicCapability(token: string, editionId: string) {
  const key = publicKey();
  return key ? verifyPreviewClaim(token, editionId, signingKey(key)) : null;
}
export function publicMapGuard(publicId: string, editionId: string, kind: 'tiles' | 'metadata') {
  return async () => {
    const server = createHealthServerClient();
    if (!server) throw new Error('Public map reservation is unavailable.');
    const result = await server.rpc('reserve_published_map_request', {
      public_key: publicId,
      edition_id: editionId,
      request_kind: kind,
    });
    const budget = budgetSchema.safeParse(result.data);
    if (result.error || !budget.success) throw new Error('Public map unavailable.');
    if (!budget.data.allowed) throw new MapAllowanceError(budget.data);
  };
}
export async function openPublicMap(publicId: string): Promise<SatelliteState> {
  let editionId: string | undefined;
  try {
    const snapshot = await readPublicSnapshot(publicId);
    const placement = snapshot?.placement;
    if (snapshot?.data.buyerVisibility?.mapDisabledForTesting)
      return { status: 'error', message: 'The project map is temporarily unavailable.' };
    if (!snapshot || !placement)
      return {
        status: 'error',
        message: 'Satellite imagery is unavailable. You can still browse the layout.',
      };
    editionId = snapshot.publicationId;
    const client = getGoogleImageryClient(),
      sessions = getGoogleMapsClient();
    if (!client || !sessions) throw new Error('Satellite configuration unavailable.');
    const preview = await prepareSatellitePreview({
      ...placement,
      client,
      sessions,
      guard: publicMapGuard(publicId, snapshot.publicationId, 'metadata'),
    });
    observeMap(publicId, editionId, 'session', 'ready');
    return {
      status: 'success',
      message: 'Approximate satellite placement.',
      preview: {
        ...preview,
        publicId,
        editionId: snapshot.publicationId,
        capability: publicCapability({
          userId: snapshot.publicationId,
          bounds: preview.bounds,
          maxZoom: preview.maxZoom,
          expiresAt: preview.expiresAt,
        }),
      },
    };
  } catch (error) {
    if (editionId) observeMap(publicId, editionId, 'session', mapRequestFailure(error).reason);
    if (!(error instanceof MapAllowanceError))
      console.warn('Public satellite startup failed', googleFailureDetails(error));
    return {
      status: 'error',
      message: 'Satellite imagery is paused or unavailable. You can still browse the layout.',
    };
  }
}
