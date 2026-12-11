import { z } from 'zod';
import { createSupabaseClient } from '@/lib/supabase/server';
import { inventoryResponse, inventoryVersion } from '@/features/viewer/inventory-response';
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; revisionId: string }> },
) {
  const { id, revisionId } = await params;
  const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(revisionId).success)
    return Response.json({ error: 'Invalid preview' }, { status: 400, headers });
  try {
    const supabase = await createSupabaseClient('write');
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user)
      return Response.json(
        { error: 'Sign in again' },
        { status: (authError?.status ?? 0) >= 500 ? 503 : 401, headers },
      );
    const args = {
      target_project: id,
      target_revision: revisionId,
    };
    const known = inventoryVersion.safeParse(request.headers.get('X-Inventory-Version')).data;
    const poll = await supabase.rpc('poll_viewer_inventory', {
      ...args,
      known_version: known ?? null,
    });
    const legacy = poll.error?.code === 'PGRST202';
    const { data, error } = legacy ? await supabase.rpc('viewer_inventory_snapshot', args) : poll;
    if (error)
      return Response.json(
        { error: 'Updates unavailable' },
        { status: error.code === '42501' ? 403 : 503, headers },
      );
    return inventoryResponse(data, known, headers, legacy);
  } catch {
    return Response.json({ error: 'Updates unavailable' }, { status: 503, headers });
  }
}
