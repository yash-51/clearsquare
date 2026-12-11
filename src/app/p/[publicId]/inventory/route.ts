import { z } from 'zod';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { observeOperation } from '@/features/operations/observations';
import { inventoryResponse, inventoryVersion } from '@/features/viewer/inventory-response';

export async function GET(request: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const started = performance.now();
  const publicId = (await params).publicId,
    edition = new URL(request.url).searchParams.get('edition');
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (!z.uuid().safeParse(publicId).success || !z.uuid().safeParse(edition).success)
    return new Response(null, { status: 400, headers });
  try {
    const supabase = createPublicSupabaseClient();
    const args = {
      public_key: publicId,
      edition_id: edition!,
    };
    const known = inventoryVersion.safeParse(request.headers.get('X-Inventory-Version')).data;
    const poll = await supabase.rpc('poll_published_inventory', {
      ...args,
      known_version: known ?? null,
    });
    const legacy = poll.error?.code === 'PGRST202';
    const { data, error } = legacy ? await supabase.rpc('published_inventory', args) : poll;
    if (error?.code === '42501')
      return Response.json(
        { error: 'Buyer page changed. Reopen the link.' },
        { status: 410, headers },
      );
    if (error) throw new Error('Availability temporarily unavailable.');
    const response = inventoryResponse(data, known, headers, legacy);
    if (!request.signal.aborted)
      observeOperation(publicId, edition!, 'availability', 'ok', performance.now() - started);
    return response;
  } catch {
    if (!request.signal.aborted)
      observeOperation(
        publicId,
        edition!,
        'availability',
        'unavailable',
        performance.now() - started,
      );
    return new Response(null, { status: 503, headers });
  }
}
