import test from 'node:test';
import assert from 'node:assert/strict';
import { timedFetch } from '../src/lib/supabase/timed-fetch';
test('performance logs contain timings but no credentials, query parameters, bodies or project identifiers', async () => {
  const logs: unknown[] = [];
  const read = timedFetch(
    async () => new Response('{}', { status: 200 }),
    (entry) => logs.push(entry),
  );
  await read('https://backend.example/rest/v1/projects?email=private@example.test', {
    headers: { Authorization: 'Bearer SECRET' },
    body: 'PRIVATE',
    method: 'POST',
  });
  await read('https://backend.example/storage/v1/object/private-file-name');
  const text = JSON.stringify(logs);
  assert.match(text, /durationMs/);
  assert.match(text, /projects/);
  for (const privateValue of [
    'private@',
    'SECRET',
    'PRIVATE',
    'private-file-name',
    'https://',
    'Authorization',
  ])
    assert.equal(text.includes(privateValue), false);
});
test('failed transports retain their failure while reporting only sanitized timing metadata', async () => {
  let status: number | undefined;
  const read = timedFetch(
    async () => {
      throw Error('Transport unavailable');
    },
    (entry) => {
      status = entry.status;
    },
  );
  await assert.rejects(read('https://backend.example/auth/v1/user'), /Transport unavailable/);
  assert.equal(status, 0);
});
