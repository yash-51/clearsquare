import { unstable_rethrow } from 'next/navigation';
import { sameRequestOrigin } from '@/features/publishing/request-origin';
import { saveLayoutDecoration } from '@/features/viewer/layout-decoration-action';

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; revisionId: string }> },
) {
  if (!sameRequestOrigin(request))
    return Response.json(
      { error: 'Open the editor from this site before saving.' },
      { status: 403, headers },
    );
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object')
    return Response.json({ error: 'Invalid asset layout.' }, { status: 400, headers });

  const { id, revisionId } = await params;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]);
  try {
    const result = await saveLayoutDecoration(
      id,
      revisionId,
      body.expectedVersion,
      body.decoration,
      signal,
    );
    if ('error' in result)
      return Response.json({ error: result.error }, { headers, status: result.status ?? 200 });
    return Response.json(result, { headers });
  } catch (error) {
    unstable_rethrow(error);
    return Response.json(
      { error: 'The editor could not reach Supabase. Your draft is still in this tab.' },
      { status: 503, headers },
    );
  }
}
