import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { prepareSatellitePreview } from '../src/features/maps/preview-service';
import {
  createGoogleSessionClient,
  GoogleConnectionError,
} from '../src/features/maps/google-session';
import { createGoogleImageryClient } from '../src/features/maps/google-imagery';
import { createSatelliteTransport } from '../src/features/maps/tile-transport';
import { canReusePreview } from '../src/features/maps/preview-reuse';
import { previewBounds, type SatellitePreview } from '../src/features/maps/preview-model';

const now = Date.now();
const bounds = previewBounds(18.45, 73.95);
const preview: SatellitePreview = {
  capability: 'own-test-capability',
  center: [73.95, 18.45],
  bounds,
  maxZoom: 20,
  tileSize: 256,
  copyright: 'Base credits',
  expiresAt: now + 600_000,
};
const tile = (zoom = 18, dx = 0) => {
  const x = Math.floor(((73.95 + 180) / 360) * 2 ** zoom) + dx;
  const y = Math.floor(
    ((1 - Math.asinh(Math.tan((18.45 * Math.PI) / 180)) / Math.PI) / 2) * 2 ** zoom,
  );
  return `private-test://tiles/${zoom}/${x}/${y}`;
};
const session = () =>
  Response.json({
    session: 'provider-secret',
    expiry: String(Math.floor(now / 1000) + 7200),
    tileWidth: 256,
    tileHeight: 256,
    imageFormat: 'png',
  });

test('preview startup makes one coverage request instead of fetching every zoom and shares the provider session', async () => {
  let sessions = 0,
    viewports = 0,
    reservations = 0;
  const clientSessions = createGoogleSessionClient({
    apiKey: 'test-key',
    fetcher: async () => {
      sessions++;
      return session();
    },
  });
  const imagery = createGoogleImageryClient({
    apiKey: 'test-key',
    sessions: clientSessions,
    fetcher: async () => {
      viewports++;
      return Response.json({
        copyright: 'Current credits',
        maxZoomRects: [{ ...bounds, maxZoom: 20 }],
      });
    },
  });
  const result = await prepareSatellitePreview({
    latitude: 18.45,
    longitude: 73.95,
    client: imagery,
    sessions: clientSessions,
    guard: async () => {
      reservations++;
    },
  });
  assert.equal(viewports, 1);
  assert.equal(reservations, 1);
  assert.equal(sessions, 1);
  assert.equal(result.maxZoom, 20);
  assert.equal(result.copyright, 'Current credits');
});
test('nearby locations reuse a live allowance, while expired, invalid and out-of-area locations cannot', () => {
  assert.equal(canReusePreview(preview, 73.953, 18.452, now), true);
  assert.equal(canReusePreview(preview, 0, 0, now), false);
  assert.equal(canReusePreview(preview, NaN, 18, now), false);
  assert.equal(canReusePreview(preview, 73.95, 18.45, now + 550_000), false);
  assert.equal(canReusePreview(undefined, 73.95, 18.45, now), false);
});
test('concurrent duplicate tiles share one fetch; metadata loads once per displayed zoom before imagery', async () => {
  let credits = 0,
    fetches = 0,
    release: () => void = () => {};
  const displayed: string[] = [];
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const transport = createSatelliteTransport({
    preview,
    loadAttribution: async (_cap, z) => {
      credits++;
      return `Credits ${z}`;
    },
    onCopyright: (value) => displayed.push(value),
    fetcher: async (_url, options) => {
      assert.ok(displayed.includes('Base credits · Credits 18'));
      assert.equal(options?.cache, 'no-store');
      fetches++;
      await gate;
      return new Response(new Uint8Array([1, 2, 3]));
    },
  });
  const one = transport({ url: tile() }, new AbortController());
  const two = transport({ url: tile() }, new AbortController());
  await setImmediate();
  assert.equal(credits, 1);
  assert.equal(fetches, 1);
  release();
  const results = await Promise.all([one, two]);
  assert.deepEqual([...new Uint8Array(results[0].data)], [1, 2, 3]);
  await transport({ url: tile() }, new AbortController());
  assert.equal(fetches, 2, 'completed imagery is not cached by the transport');
  assert.equal(credits, 1);
  await transport({ url: tile(19) }, new AbortController());
  assert.equal(credits, 2);
});
test('cancelling one tile subscriber preserves another; cancelling every subscriber aborts transport', async () => {
  let upstream: AbortSignal | undefined,
    release: () => void = () => {};
  const transport = createSatelliteTransport({
    preview,
    loadAttribution: async () => 'Credits',
    onCopyright: () => {},
    fetcher: async (_url, options) => {
      upstream = options?.signal ?? undefined;
      await new Promise<void>((resolve, reject) => {
        release = resolve;
        upstream!.addEventListener('abort', () => reject(upstream!.reason), { once: true });
      });
      return new Response(new Uint8Array([1]));
    },
  });
  const first = new AbortController(),
    second = new AbortController();
  const one = transport({ url: tile() }, first);
  const two = transport({ url: tile() }, second);
  await setImmediate();
  const rejected = assert.rejects(one, { name: 'AbortError' });
  first.abort();
  assert.equal(upstream?.aborted, false);
  release();
  await Promise.all([rejected, two]);
  const third = new AbortController();
  const three = transport({ url: tile(18, 1) }, third);
  await setImmediate();
  const allCancelled = assert.rejects(three, { name: 'AbortError' });
  third.abort();
  await allCancelled;
  assert.equal(upstream?.aborted, true);
});
test('cancelled tiles awaiting metadata never reach imagery and failed metadata does not auto-retry', async () => {
  let fetches = 0,
    release: (value: string) => void = () => {};
  const transport = createSatelliteTransport({
    preview,
    loadAttribution: () =>
      new Promise<string>((resolve) => {
        release = resolve;
      }),
    onCopyright: () => {},
    fetcher: async () => {
      fetches++;
      return new Response();
    },
  });
  const controller = new AbortController();
  const pending = transport({ url: tile() }, controller);
  await setImmediate();
  controller.abort();
  release('Credits');
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(fetches, 0);
  let attempts = 0;
  const broken = createSatelliteTransport({
    preview,
    loadAttribution: async () => {
      attempts++;
      throw new Error('Unavailable');
    },
    onCopyright: () => {},
    fetcher: async () => {
      fetches++;
      return new Response();
    },
  });
  await assert.rejects(broken({ url: tile() }, new AbortController()));
  await assert.rejects(broken({ url: tile(18, 1) }, new AbortController()));
  assert.equal(attempts, 1);
  assert.equal(fetches, 0);
});
test('expired/out-of-bounds tile requests make no metadata or imagery call', async () => {
  let calls = 0;
  const transport = createSatelliteTransport({
    preview,
    loadAttribution: async () => {
      calls++;
      return 'Credits';
    },
    onCopyright: () => {},
    fetcher: async () => {
      calls++;
      return new Response();
    },
  });
  for (const url of [
    'private-test://tiles/18/0/0',
    'private-test://tiles/not-a-tile',
    'private-test://tiles/22/1/1',
  ])
    await assert.rejects(transport({ url }, new AbortController()));
  const expired = createSatelliteTransport({
    preview,
    now: () => preview.expiresAt + 1,
    loadAttribution: async () => {
      calls++;
      return 'Credits';
    },
    onCopyright: () => {},
  });
  await assert.rejects(expired({ url: tile() }, new AbortController()));
  assert.equal(calls, 0);
});
test('server imagery cancellation prevents pre-aborted calls and propagates to an in-progress provider fetch', async () => {
  let reservations = 0,
    fetches = 0,
    signal: AbortSignal | undefined;
  const sessions = createGoogleSessionClient({ apiKey: 'test', fetcher: async () => session() });
  const imagery = createGoogleImageryClient({
    apiKey: 'test',
    sessions,
    fetcher: async (_url, options) => {
      fetches++;
      signal = options?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) =>
        signal!.addEventListener('abort', () => reject(signal!.reason), { once: true }),
      );
    },
  });
  const before = new AbortController();
  before.abort();
  await assert.rejects(
    imagery.tile(
      18,
      1,
      1,
      async () => {
        reservations++;
      },
      before.signal,
    ),
  );
  assert.equal(reservations, 0);
  assert.equal(fetches, 0);
  const during = new AbortController();
  const request = imagery.tile(
    18,
    1,
    1,
    async () => {
      reservations++;
    },
    during.signal,
  );
  await setImmediate();
  const rejected = assert.rejects(request, GoogleConnectionError);
  during.abort();
  await rejected;
  assert.equal(signal?.aborted, true);
  assert.equal(fetches, 1);
  assert.equal(reservations, 1);
});

test('application pause, daily and minute limits have distinct feedback from provider quotas', async () => {
  const { MapAllowanceError, allowanceFeedback } =
    await import('../src/features/maps/request-errors');
  const budget = {
    enabled: true,
    allowed: false,
    day_used: 2000,
    unclassified_used: 0,
    blocked_by: 'tiles' as const,
    usage: {
      tiles: { used: 2000, limit: 2000 },
      metadata: { used: 0, limit: 500 },
      search: { used: 0, limit: 100 },
    },
    checked_at: '2026-11-14T10:00:00Z',
    minute_used: 1,
    minute_limit: 120 as const,
    resets_at: '2026-11-15T00:00:00Z',
  };
  assert.match(allowanceFeedback(new MapAllowanceError(budget))!.message, /daily.*2,000/);
  assert.match(
    allowanceFeedback(new MapAllowanceError({ ...budget, enabled: false }))!.message,
    /paused/,
  );
  assert.match(
    allowanceFeedback(
      new MapAllowanceError({ ...budget, day_used: 1, minute_used: 120, blocked_by: 'minute' }),
    )!.message,
    /per minute/,
  );
  assert.equal(allowanceFeedback(new GoogleConnectionError('quota')), null);
});

test('the one-hour preview remains authorised at 45 minutes and stops at its exact expiry', async () => {
  const { PREVIEW_SESSION_MS } = await import('../src/features/maps/preview-model');
  const { signPreviewClaim, verifyPreviewClaim } =
    await import('../src/features/maps/preview-capability');
  const sessions = createGoogleSessionClient({
    apiKey: 'test-key',
    now: () => now,
    fetcher: async () => session(),
  });
  const imagery = createGoogleImageryClient({
    apiKey: 'test-key',
    sessions,
    fetcher: async () =>
      Response.json({ copyright: 'Credits', maxZoomRects: [{ ...bounds, maxZoom: 20 }] }),
  });
  const prepared = await prepareSatellitePreview({
    latitude: 18.45,
    longitude: 73.95,
    client: imagery,
    sessions,
    guard: async () => {},
    now: () => now,
  });
  assert.equal(prepared.expiresAt, now + 60 * 60_000);
  assert.equal(PREVIEW_SESSION_MS, 60 * 60_000);
  const userId = '00000000-0000-4000-8000-000000000001';
  const claim = {
    userId,
    bounds: prepared.bounds,
    maxZoom: prepared.maxZoom,
    expiresAt: prepared.expiresAt,
  };
  const token = signPreviewClaim(claim, 'test-signing-key');
  assert.ok(verifyPreviewClaim(token, userId, 'test-signing-key', now + 45 * 60_000));
  assert.ok(verifyPreviewClaim(token, userId, 'test-signing-key', prepared.expiresAt - 1));
  assert.equal(verifyPreviewClaim(token, userId, 'test-signing-key', prepared.expiresAt), null);
  const excessive = signPreviewClaim(
    { ...claim, expiresAt: now + 61 * 60_000 + 1 },
    'test-signing-key',
  );
  assert.equal(verifyPreviewClaim(excessive, userId, 'test-signing-key', now), null);
});
