import { z } from 'zod';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { readPublicSnapshot } from '@/features/publishing/queries';
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ publicId: string; assetId: string }> },
) {
  const { publicId, assetId } = await params;
  const headers = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  };
  if (!z.uuid().safeParse(assetId).success) return new Response(null, { status: 404, headers });
  try {
    const snapshot = await readPublicSnapshot(publicId),
      asset = snapshot?.data.assets.find((f) => f.id === assetId);
    if (!asset) return new Response(null, { status: 404, headers });
    const db = createPublicSupabaseClient();
    const path = await db.rpc('published_asset', { public_key: publicId, asset_id: assetId });
    if (path.error || !path.data) return new Response(null, { status: 404, headers });
    const file = await db.storage.from('project-files').download(path.data);
    if (file.error) return new Response(null, { status: 404, headers });
    return new Response(file.data, {
      headers: {
        ...headers,
        'Content-Type': asset.mime_type,
        'Content-Disposition': `${asset.mime_type === 'application/pdf' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(asset.original_name)}`,
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
