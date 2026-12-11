import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGoogleSessionClient,
  GoogleConnectionError,
} from '../src/features/maps/google-session';

const start = Date.parse('2026-11-11T12:00:00Z');
function session(overrides: Record<string, unknown> = {}) {
  return {
    session: 'private-google-session',
    expiry: String((start + 600_000) / 1000),
    tileWidth: 256,
    tileHeight: 256,
    imageFormat: 'jpeg',
    ...overrides,
  };
}

test('satellite session transport uses fixed Google endpoint, India hybrid options and no cache', async () => {
  const client = createGoogleSessionClient({
    apiKey: 'test-secret+&',
    now: () => start,
    fetcher: async (input, init) => {
      const url = new URL(String(input));
      assert.equal(url.origin, 'https://tile.googleapis.com');
      assert.equal(url.pathname, '/v1/createSession');
      assert.equal(url.searchParams.get('key'), 'test-secret+&');
      assert.equal(init?.method, 'POST');
      assert.equal(init?.cache, 'no-store');
      assert.equal(init?.redirect, 'error');
      assert.ok(init?.signal instanceof AbortSignal);
      assert.deepEqual(JSON.parse(String(init?.body)), {
        mapType: 'satellite',
        language: 'en-IN',
        region: 'IN',
        layerTypes: ['layerRoadmap'],
        overlay: false,
      });
      return Response.json(session());
    },
  });
  const result = await client.getSession();
  assert.equal(result.token, 'private-google-session');
  assert.equal(result.expiresAt, start + 600_000);
});

test('concurrent requests share a session and refresh against actual provider expiry', async () => {
  let time = start;
  let calls = 0;
  const client = createGoogleSessionClient({
    apiKey: 'test-key',
    now: () => time,
    fetcher: async () => {
      calls += 1;
      return Response.json(
        session({ session: `token-${calls}`, expiry: String((time + 600_000) / 1000) }),
      );
    },
  });
  const results = await Promise.all([
    client.getSession(),
    client.getSession(),
    client.getSession(),
  ]);
  assert.equal(calls, 1);
  assert.ok(results.every((value) => value.token === 'token-1'));
  time += 539_000;
  assert.equal((await client.getSession()).token, 'token-1');
  time += 1000;
  assert.equal((await client.getSession()).token, 'token-2');
  assert.equal(calls, 2);
});

test('rejected Google requests return safe categories and never upstream secrets', async () => {
  for (const [status, code] of [
    [400, 'denied'],
    [401, 'denied'],
    [403, 'denied'],
    [429, 'quota'],
    [503, 'unavailable'],
  ] as const) {
    const client = createGoogleSessionClient({
      apiKey: 'hidden-api-key',
      now: () => start,
      fetcher: async () =>
        new Response('hidden-api-key private-google-session sensitive-body', { status }),
    });
    await assert.rejects(client.getSession(), (error: unknown) => {
      assert.ok(error instanceof GoogleConnectionError);
      assert.equal(error.code, code);
      assert.equal(error.cause, undefined);
      assert.doesNotMatch(String(error), /hidden-api-key|private-google-session|sensitive-body/);
      return true;
    });
  }
});

test('invalid, expired and oversized responses cannot become cached sessions', async () => {
  const invalid = [
    session({ expiry: String(start / 1000) }),
    session({ expiry: 'not-a-time' }),
    session({ expiry: '999999999999999999999999999' }),
    session({ session: '' }),
    session({ tileWidth: 0 }),
    session({ imageFormat: 'html' }),
    { message: 'no session' },
    { excess: 'x'.repeat(17000) },
  ];
  for (const body of invalid) {
    let calls = 0;
    const client = createGoogleSessionClient({
      apiKey: 'test-key',
      now: () => start,
      fetcher: async () => Response.json(++calls === 1 ? body : session()),
    });
    await assert.rejects(client.getSession(), { code: 'invalid_response' });
    assert.equal((await client.getSession()).token, 'private-google-session');
    assert.equal(calls, 2);
  }
});

test('non-JSON and malformed JSON responses are handled without leaking their body', async () => {
  for (const contentType of ['text/html', 'application/json']) {
    const client = createGoogleSessionClient({
      apiKey: 'test-key',
      now: () => start,
      fetcher: async () =>
        new Response('private upstream error', { headers: { 'content-type': contentType } }),
    });
    await assert.rejects(client.getSession(), { code: 'invalid_response' });
  }
});

test('network errors and timeouts are sanitized and failed requests can be retried', async () => {
  let calls = 0;
  const client = createGoogleSessionClient({
    apiKey: 'test-key',
    now: () => start,
    timeoutMs: 5,
    fetcher: async (_input, init) => {
      calls += 1;
      if (calls === 1) throw new Error('URL containing test-key');
      if (calls === 2) {
        await new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('private timeout')), {
            once: true,
          });
        });
      }
      return Response.json(session());
    },
  });
  await assert.rejects(client.getSession(), {
    code: 'unavailable',
    message: 'Google Maps connection failed (unavailable).',
  });
  await assert.rejects(client.getSession(), { code: 'unavailable' });
  assert.equal((await client.getSession()).token, 'private-google-session');
});

test('a nearly expired provider session renews once for a full-hour preview', async () => {
  let clock = start,
    calls = 0;
  const client = createGoogleSessionClient({
    apiKey: 'test-key',
    now: () => clock,
    fetcher: async () => {
      calls++;
      return Response.json(
        session({
          session: `provider-session-${calls}`,
          expiry: String((clock + 2 * 60 * 60_000) / 1000),
        }),
      );
    },
  });
  await client.getSession();
  clock += 70 * 60_000;
  const [one, two] = await Promise.all([
    client.getSession(61 * 60_000),
    client.getSession(61 * 60_000),
  ]);
  assert.equal(calls, 2);
  assert.equal(one.token, two.token);
  assert.ok(one.expiresAt > clock + 61 * 60_000);
});
