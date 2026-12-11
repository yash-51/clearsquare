import { sameRequestOrigin } from '@/features/publishing/request-origin';
import { openPublicMap } from '@/features/publishing/public-map';
export async function POST(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  if (!sameRequestOrigin(request)) return new Response(null, { status: 403 });
  return Response.json(await openPublicMap((await params).publicId), {
    headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}
