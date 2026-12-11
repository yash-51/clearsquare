import { z as schema } from 'zod';
import { readPublicCapability, publicMapGuard } from '@/features/publishing/public-map';
import { isAllowedTile } from '@/features/maps/preview-model';
import { getGoogleImageryClient } from '@/features/maps/server';
import { mapFailureResponse, mapRequestFailure } from '@/features/maps/request-errors';
import { observeMap } from '@/features/maps/map-health';
export const runtime = 'nodejs';
export async function GET(
  request: Request,
  { params }: { params: Promise<{ publicId: string; z: string; x: string; y: string }> },
) {
  const p = await params,
    url = new URL(request.url),
    edition = url.searchParams.get('edition'),
    token = url.searchParams.get('allowance');
  const headers = {
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  };
  const fail = (status: number) => new Response(null, { status, headers });
  if (
    !schema.uuid().safeParse(p.publicId).success ||
    !schema.uuid().safeParse(edition).success ||
    !token ||
    token.length > 2048 ||
    ![p.z, p.x, p.y].every((v) => /^\d{1,8}$/.test(v))
  )
    return fail(403);
  const claim = readPublicCapability(token, edition!);
  const [z, x, y] = [p.z, p.x, p.y].map(Number);
  if (!claim || !isAllowedTile(claim.bounds, claim.maxZoom, z, x, y)) return fail(403);
  const client = getGoogleImageryClient();
  if (!client) return fail(503);
  try {
    const tile = await client.tile(
      z,
      x,
      y,
      publicMapGuard(p.publicId, edition!, 'tiles'),
      request.signal,
    );
    return new Response(new Uint8Array(tile.bytes), {
      headers: { ...headers, 'Content-Type': tile.contentType },
    });
  } catch (error) {
    if (request.signal.aborted) return fail(499);
    observeMap(p.publicId, edition!, 'tiles', mapRequestFailure(error).reason);
    return mapFailureResponse(error, headers);
  }
}
