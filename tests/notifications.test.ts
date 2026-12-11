import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendNotification } from '../src/features/notifications/provider';
import type { NotificationJob } from '../src/features/notifications/model';
const job = {
  id: 'a-unique-job',
  payload: {
    from: 'Team <team@example.test>',
    to: ['receiver@example.test'],
    subject: 'New property enquiry',
    text: 'Sign in to your dashboard',
  },
} as NotificationJob;
test('notification retries use the same provider key and frozen body without buyer PII', async () => {
  const calls: RequestInit[] = [];
  const fetcher = (async (_url, options) => {
    calls.push(options!);
    return Response.json({ id: 'provider-ref' });
  }) as typeof fetch;
  assert.deepEqual(await sendNotification(job, 'private-key', fetcher), {
    providerId: 'provider-ref',
    failure: null,
  });
  await sendNotification(job, 'private-key', fetcher);
  assert.deepEqual(calls[0].headers, calls[1].headers);
  assert.equal(calls[0].body, calls[1].body);
  assert.equal(
    (calls[0].headers as Record<string, string>)['Idempotency-Key'],
    'enquiry-notification/a-unique-job',
  );
  assert.equal(JSON.parse(calls[0].body as string).text, 'Sign in to your dashboard');
});
test('provider failure distinguishes uncertain acceptance, throttling and configuration errors', async () => {
  const result = (status: number) =>
    sendNotification(job, 'key', (async () => new Response(null, { status })) as typeof fetch);
  assert.equal((await result(429)).failure, 'temporary');
  assert.equal((await result(503)).failure, 'temporary');
  assert.equal((await result(401)).failure, 'configuration');
  assert.equal(
    (
      await sendNotification(job, 'key', (async () => {
        throw new Error('Network dropped');
      }) as typeof fetch)
    ).failure,
    'uncertain',
  );
  assert.equal(
    (await sendNotification(job, 'key', (async () => Response.json({})) as typeof fetch)).failure,
    'uncertain',
  );
});
