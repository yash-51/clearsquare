import { timingSafeEqual } from 'node:crypto';
import {
  dispatchNotifications,
  notificationWorkerClient,
} from '@/features/notifications/dispatcher';
export const runtime = 'nodejs';
export const maxDuration = 180;
export async function POST(request: Request) {
  const expected = process.env.ENQUIRY_WORKER_SECRET,
    provided = request.headers.get('authorization');
  if (
    !expected ||
    !provided ||
    Buffer.byteLength(provided) !== Buffer.byteLength(`Bearer ${expected}`) ||
    !timingSafeEqual(Buffer.from(provided), Buffer.from(`Bearer ${expected}`))
  )
    return new Response(null, { status: 401 });
  const db = notificationWorkerClient();
  if (!db) return Response.json({ error: 'Worker not configured' }, { status: 503 });
  try {
    return Response.json(await dispatchNotifications(db, null), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json({ error: 'Queue temporarily unavailable' }, { status: 503 });
  }
}
