import { sameRequestOrigin } from '@/features/publishing/request-origin';
import { buyerAnalyticsEvent } from '@/features/viewer/buyer-analytics';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { z } from 'zod';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const reply = (status: number) =>
    new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!sameRequestOrigin(request)) return reply(403);
  const publicId = z.uuid().safeParse((await params).publicId);
  const input = buyerAnalyticsEvent.safeParse(await request.json().catch(() => null));
  if (!publicId.success || !input.success) return reply(400);

  const { data } = input;
  try {
    const { error } = await createPublicSupabaseClient().rpc('record_buyer_analytics', {
      public_key: publicId.data,
      edition_id: data.edition,
      visit_key: data.visit,
      step: data.step,
      saved_reference: data.step === 'enquiry_saved' ? data.reference : undefined,
    });
    if (error?.code === '42501') return reply(404);
    if (error?.code === '54000') return reply(429);
    return reply(error ? 503 : 204);
  } catch {
    return reply(503);
  }
}
