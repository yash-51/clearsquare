import { notificationPayload, type NotificationJob, type DeliveryResult } from './model';
/** A timeout may mean accepted: retry exactly the frozen payload with the same provider key. */
export async function sendNotification(
  job: NotificationJob,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<DeliveryResult> {
  const parsed = notificationPayload.safeParse(job.payload);
  if (!parsed.success) return { providerId: null, failure: 'configuration' };
  try {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `enquiry-notification/${job.id}`,
      },
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(12_000),
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) {
      await response.body?.cancel();
      return {
        providerId: null,
        failure: response.status === 429 || response.status >= 500 ? 'temporary' : 'configuration',
      };
    }
    const data: unknown = await response.json();
    if (
      typeof data !== 'object' ||
      data === null ||
      !('id' in data) ||
      typeof data.id !== 'string' ||
      !data.id ||
      data.id.length > 200
    )
      return { providerId: null, failure: 'uncertain' };
    return { providerId: data.id, failure: null };
  } catch {
    return { providerId: null, failure: 'uncertain' };
  }
}
