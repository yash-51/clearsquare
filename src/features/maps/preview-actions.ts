'use server';
import { requireAccess } from '@/features/auth/session';
import { focusSchema, MIN_PREVIEW_ZOOM, type SatelliteState } from './preview-model';
import { guardMapRequest, mapPreviewBudget } from './budget';
import {
  createPreviewCapability,
  getGoogleImageryClient,
  getGoogleMapsClient,
  readPreviewCapability,
} from './server';
import { googleConnectionFeedback, googleFailureDetails } from './google-feedback';
import { prepareSatellitePreview } from './preview-service';
import { allowanceFeedback, mapRequestFailure } from './request-errors';

export async function openSatellitePreview(form: FormData): Promise<SatelliteState> {
  const context = await requireAccess();
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Platform admin access is required.' };
  const input = { latitude: form.get('latitude'), longitude: form.get('longitude') };
  if (!String(input.latitude ?? '').trim() || !String(input.longitude ?? '').trim()) {
    return { status: 'error', message: 'Enter both location coordinates.' };
  }
  const parsed = focusSchema.safeParse(input);
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Enter a latitude from −75 to 75 and longitude from −179.9 to 179.9.',
    };
  const client = getGoogleImageryClient(),
    sessions = getGoogleMapsClient();
  if (!client || !sessions)
    return { status: 'error', message: 'Configure the server map key first.' };
  try {
    // The reservation checks pause and quota before any provider request.
    const prepared = await prepareSatellitePreview({
      ...parsed.data,
      client,
      sessions,
      guard: guardMapRequest(context.supabase, 'metadata'),
    });
    return {
      status: 'success',
      message: 'Private satellite preview ready. Project placement is still pending.',
      preview: {
        capability: createPreviewCapability({
          userId: context.user.id,
          bounds: prepared.bounds,
          maxZoom: prepared.maxZoom,
          expiresAt: prepared.expiresAt,
        }),
        ...prepared,
      },
      budget: await mapPreviewBudget(context.supabase, 'status'),
    };
  } catch (error) {
    const allowance = allowanceFeedback(error);
    if (allowance) return { status: 'error', ...allowance };
    console.warn('Satellite preview startup failed', googleFailureDetails(error));
    return {
      status: 'error',
      message: googleConnectionFeedback(error),
    };
  }
}

/** Called once for each newly displayed tile zoom, before that zoom's imagery can render. */
export async function loadPreviewAttribution(capability: string, zoom: number) {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) throw new Error('Platform admin access is required.');
  if (typeof capability !== 'string' || capability.length > 2048)
    throw new Error('Invalid viewing session.');
  const claim = readPreviewCapability(capability, context.user.id);
  if (!claim || !Number.isInteger(zoom) || zoom < MIN_PREVIEW_ZOOM || zoom > claim.maxZoom)
    throw new Error('This preview has expired or does not permit that zoom.');
  const client = getGoogleImageryClient();
  if (!client) throw new Error('Map configuration is unavailable.');
  try {
    return (
      await client.viewport(claim.bounds, zoom, guardMapRequest(context.supabase, 'metadata'))
    ).copyright;
  } catch (error) {
    return { failure: mapRequestFailure(error) };
  }
}

export async function updateSatellitePreviewControls(
  _previous: SatelliteState,
  form: FormData,
): Promise<SatelliteState> {
  const context = await requireAccess();
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Platform admin access is required.' };
  const operation = form.get('operation');
  if (operation !== 'enable' && operation !== 'disable' && operation !== 'status')
    return { status: 'error', message: 'Choose a valid preview control.' };
  try {
    const budget = await mapPreviewBudget(context.supabase, operation);
    return {
      status: 'success',
      message:
        operation === 'status'
          ? 'Request usage refreshed.'
          : budget.enabled
            ? 'Private satellite previews enabled.'
            : 'Satellite previews paused. New tile requests will be blocked.',
      budget,
    };
  } catch {
    return {
      status: 'error',
      message: 'Request controls could not be updated. Check migration 011.',
    };
  }
}
