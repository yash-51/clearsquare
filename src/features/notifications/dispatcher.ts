import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '@/lib/supabase/config';
import type { Database } from '@/lib/supabase/database.types';
import { sendNotification } from './provider';
export function notificationConfiguration() {
  const from = process.env.ENQUIRY_EMAIL_FROM?.trim(),
    apiKey = process.env.RESEND_API_KEY?.trim();
  const raw = process.env.APP_URL?.trim();
  let origin: string | undefined;
  try {
    const url = new URL(raw ?? '');
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password)
      origin = url.origin;
  } catch {}
  return from && apiKey && origin ? { from, apiKey, origin } : null;
}
/** A separate explicitly configured server credential; the Auth invitation client stays isolated. */
export function notificationWorkerClient() {
  const config = getSupabaseConfig(),
    key = process.env.SUPABASE_NOTIFICATION_SERVER_KEY?.trim();
  return config && key
    ? createClient<Database>(config.url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null;
}
export async function dispatchNotifications(
  db: SupabaseClient<Database>,
  projectId: string | null,
) {
  const config = notificationConfiguration();
  if (!config) return { configured: false, accepted: 0 };
  const claimed = await db.rpc('claim_enquiry_notifications', {
    target_project: projectId,
    sender: config.from,
    app_origin: config.origin,
  });
  if (claimed.error) throw new Error('Notification queue unavailable.');
  let accepted = 0;
  for (const job of claimed.data ?? []) {
    const result = await sendNotification(job, config.apiKey);
    const saved = await db.rpc('finish_enquiry_notification', {
      job_id: job.id,
      claim_id: job.lease_id!,
      provider_reference: result.providerId,
      failure_code: result.failure,
    });
    if (saved.error)
      throw new Error('Notification result not confirmed. Lease will expire for safe retry.');
    if (result.providerId) accepted++;
  }
  return { configured: true, accepted };
}
export async function dispatchBackgroundNotifications() {
  const db = notificationWorkerClient();
  if (!db) return;
  try {
    await dispatchNotifications(db, null);
  } catch {
    console.warn('enquiry_notification_worker_unavailable');
  }
}
