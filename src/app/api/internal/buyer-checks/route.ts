import { timingSafeEqual } from 'node:crypto';
import { buyerMonitorEnabled, runDueBuyerChecks } from '@/features/operations/buyer-monitor';

export const runtime = 'nodejs';
export const maxDuration = 90;

export async function POST(request: Request) {
  const secret = process.env.OPERATIONS_CHECK_SECRET?.trim();
  if (!secret) return new Response(null, { status: 404 });
  const expected = Buffer.from(`Bearer ${secret}`);
  const provided = Buffer.from(request.headers.get('authorization') ?? '');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return new Response(null, { status: 401 });
  }
  if (!buyerMonitorEnabled()) return new Response(null, { status: 503 });
  try {
    const results = await runDueBuyerChecks({ scheduled: true });
    return Response.json(results, {
      status: results.writeErrors ? 503 : 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
