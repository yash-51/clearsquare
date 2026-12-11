import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readQuery } from '../src/lib/supabase/read-query';

test('temporary read failure retries only once and returns recovery', async () => {
  let calls = 0;
  const result = await readQuery(async () =>
    ++calls === 1
      ? { error: { code: '' }, status: 0, data: null }
      : { error: null, status: 200, data: 'loaded' },
  );
  assert.equal(calls, 2);
  assert.equal(result.data, 'loaded');
});
test('successful, permission, schema and rate-limit responses do not retry', async () => {
  for (const result of [
    { error: null, status: 200 },
    { error: { code: '42501' }, status: 403 },
    { error: { code: '42P01' }, status: 500 },
    { error: { code: 'PGRST205' }, status: 404 },
    { error: { code: '' }, status: 429 },
  ]) {
    let calls = 0;
    await readQuery(async () => {
      calls++;
      return result;
    });
    assert.equal(calls, 1);
  }
});
test('persistent service failure stops after the second read', async () => {
  let calls = 0;
  const result = await readQuery(async () => {
    calls++;
    return { error: { code: '' }, status: 503 };
  });
  assert.equal(calls, 2);
  assert.equal(result.status, 503);
});
