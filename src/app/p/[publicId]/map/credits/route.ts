import { sameRequestOrigin } from '@/features/publishing/request-origin';
import { z } from 'zod';
import { readPublicCapability, publicMapGuard } from '@/features/publishing/public-map';
import { MIN_PREVIEW_ZOOM } from '@/features/maps/preview-model';
import { getGoogleImageryClient } from '@/features/maps/server';
import { mapFailureResponse, mapRequestFailure } from '@/features/maps/request-errors';
import { observeMap } from '@/features/maps/map-health';
export async function POST(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (!sameRequestOrigin(request) || Number(request.headers.get('content-length')) > 4096)
    return new Response(null, { status: 403, headers });
  const { publicId } = await params;
  const input = z
    .object({ capability: z.string().max(2048), editionId: z.uuid(), zoom: z.number().int() })
    .safeParse(await request.json().catch(() => null));
  if (!input.success || !z.uuid().safeParse(publicId).success)
    return new Response(null, { status: 403, headers });
  const { capability, editionId, zoom } = input.data;
  const claim = readPublicCapability(capability, editionId);
  const client = getGoogleImageryClient();
  if (!claim || !client || zoom < MIN_PREVIEW_ZOOM || zoom > claim.maxZoom)
    return new Response(null, { status: 403, headers });
  try {
    const result = await client.viewport(
      claim.bounds,
      zoom,
      publicMapGuard(publicId, editionId, 'metadata'),
    );
    return Response.json({ copyright: result.copyright }, { headers });
  } catch (error) {
    if (!request.signal.aborted)
      observeMap(publicId, editionId, 'credits', mapRequestFailure(error).reason);
    return mapFailureResponse(error, headers);
  }
}
