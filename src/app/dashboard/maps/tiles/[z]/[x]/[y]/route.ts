import type { NextRequest } from 'next/server';
import { createSupabaseClient } from '@/lib/supabase/server';
import { guardMapRequest } from '@/features/maps/budget';
import { GoogleConnectionError } from '@/features/maps/google-session';
import { isAllowedTile } from '@/features/maps/preview-model';
import { getGoogleImageryClient, readPreviewCapability } from '@/features/maps/server';
import { mapFailureResponse } from '@/features/maps/request-errors';

export const runtime = 'nodejs';
const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};
const failure = (status: number) => new Response(null, { status, headers });
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ z: string; x: string; y: string }> },
) {
  const values = await params;
  if (!Object.values(values).every((v) => /^\d{1,8}$/.test(v))) return failure(400);
  const capability = request.nextUrl.searchParams.get('allowance');
  if (!capability || capability.length > 2048) return failure(403);
  const supabase = await createSupabaseClient('write');
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return failure(401);
  const claim = readPreviewCapability(capability, data.user.id);
  const [z, x, y] = [Number(values.z), Number(values.x), Number(values.y)];
  if (!claim || !isAllowedTile(claim.bounds, claim.maxZoom, z, x, y)) return failure(403);
  const client = getGoogleImageryClient();
  if (!client) return failure(503);
  try {
    const tile = await client.tile(z, x, y, guardMapRequest(supabase, 'tiles'), request.signal);
    return new Response(new Uint8Array(tile.bytes), {
      headers: { ...headers, 'Content-Type': tile.contentType },
    });
  } catch (error) {
    if (!request.signal.aborted) {
      // Deliberately omit URLs, keys, capability/session tokens, coordinates and upstream bodies.
      console.warn('Map tile request failed', {
        code: error instanceof GoogleConnectionError ? error.code : 'unavailable',
        httpStatus: error instanceof GoogleConnectionError ? error.httpStatus : undefined,
      });
    }
    return request.signal.aborted ? failure(499) : mapFailureResponse(error, headers);
  }
}
