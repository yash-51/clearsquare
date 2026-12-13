import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { createMapRequestQueue } from '../src/features/maps/map-request-queue';
import {
  MapRequestError,
  mapResponseError,
  mapRecoveryMessage,
  type MapRecoveryIssue,
} from '../src/features/maps/map-failure';
import {
  MapAllowanceError,
  mapFailureResponse,
  mapRequestFailure,
} from '../src/features/maps/request-errors';
import { GoogleConnectionError } from '../src/features/maps/google-session';
import {
  previewBounds,
  type SatellitePreview,
  type PreviewBudget,
} from '../src/features/maps/preview-model';
import { createSatelliteTransport } from '../src/features/maps/tile-transport';

const minute = () => new MapRequestError({ reason: 'minute', status: 429, retryAfterSeconds: 2 });
const budget: PreviewBudget = {
  enabled: true,
  allowed: false,
  blocked_by: 'minute',
  day_used: 384,
  unclassified_used: 0,
  usage: {
    tiles: { used: 384, limit: 10000 },
    metadata: { used: 19, limit: 500 },
    search: { used: 0, limit: 500 },
  },
  minute_used: 120,
  minute_limit: 120,
  checked_at: '2026-11-21T04:47:30Z',
  resets_at: '2026-11-22T00:00:00Z',
};
const tile = (zoom = 11, dx = 0) => {
  const x = Math.floor(((73.95 + 180) / 360) * 2 ** zoom) + dx;
  const y = Math.floor(
    ((1 - Math.asinh(Math.tan((18.45 * Math.PI) / 180)) / Math.PI) / 2) * 2 ** zoom,
  );
  return `test://tiles/${zoom}/${x}/${y}`;
};
function preview(): SatellitePreview {
  return {
    capability: 'test-only',
    center: [73.95, 18.45],
    bounds: previewBounds(18.45, 73.95),
    maxZoom: 20,
    tileSize: 256,
    copyright: 'Credits',
    expiresAt: Date.now() + 600000,
  };
}

test('minute allowance exposes a bounded reset delay; other failures do not invite automatic retries', async () => {
  assert.deepEqual(
    mapRequestFailure(new MapAllowanceError(budget), Date.parse(budget.checked_at)),
    { reason: 'minute', status: 429, retryAfterSeconds: 31 },
  );
  assert.equal(mapRequestFailure(new MapAllowanceError(budget), 0).retryAfterSeconds, 61);
  assert.equal(
    mapRequestFailure(new MapAllowanceError(budget), Date.now() + 86400000).retryAfterSeconds,
    1,
  );
  for (const [error, reason, status] of [
    [new MapAllowanceError({ ...budget, blocked_by: 'tiles' }), 'daily', 429],
    [new MapAllowanceError({ ...budget, enabled: false }), 'paused', 503],
    [new GoogleConnectionError('quota'), 'provider', 429],
    [new Error('secret-provider-url'), 'unavailable', 503],
  ] as const) {
    const response = mapFailureResponse(error);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('X-Map-Error'), reason);
    assert.equal(response.headers.get('Retry-After'), null);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(await response.text(), '');
  }
  assert.equal(
    mapResponseError(new Response(null, { status: 503, headers: { 'X-Map-Error': 'minute' } }))
      .failure.reason,
    'unavailable',
  );
});

test('request queue limits concurrent work and skips obsolete queued tiles', async () => {
  const queue = createMapRequestQueue();
  let started = 0;
  const releases: (() => void)[] = [];
  const operation = async () => {
    started++;
    await new Promise<void>((resolve) => releases.push(resolve));
  };
  const active = Array.from({ length: 4 }, () => queue.run(operation));
  const controller = new AbortController();
  const cancelled = assert.rejects(queue.run(operation, controller.signal), { name: 'AbortError' });
  const waiting = queue.run(operation);
  await setImmediate();
  assert.equal(started, 4);
  controller.abort();
  releases.shift()!();
  await setImmediate();
  assert.equal(started, 5);
  releases.forEach((release) => release());
  await Promise.all([...active, waiting, cancelled]);
  queue.dispose();
});

test('minute cooldown pauses all queued work and recovers automatically once', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const issues: (MapRecoveryIssue | null)[] = [];
  const queue = createMapRequestQueue({ onIssue: (issue) => issues.push(issue) });
  let attempts = 0,
    other = 0;
  const pending = queue.run(async () => {
    if (++attempts === 1) throw minute();
    return 'recovered';
  });
  await setImmediate();
  const next = queue.run(async () => {
    other++;
  });
  t.mock.timers.tick(1999);
  await setImmediate();
  assert.equal(attempts, 1);
  assert.equal(other, 0);
  assert.equal(issues.at(-1)?.automatic, true);
  t.mock.timers.tick(1);
  assert.equal(await pending, 'recovered');
  await next;
  await setImmediate();
  assert.equal(attempts, 2);
  assert.equal(other, 1);
  assert.equal(issues.at(-1), null);
  queue.dispose();
});

test('repeated throttling stops after one automatic retry and cancellation prevents another request', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  let attempts = 0;
  const issues: (MapRecoveryIssue | null)[] = [];
  const queue = createMapRequestQueue({ onIssue: (issue) => issues.push(issue) });
  const pending = assert.rejects(
    queue.run(async () => {
      attempts++;
      throw minute();
    }),
    MapRequestError,
  );
  await setImmediate();
  t.mock.timers.tick(2000);
  await pending;
  await setImmediate();
  assert.equal(issues.at(-1)?.automatic, undefined);
  assert.doesNotMatch(mapRecoveryMessage(issues.at(-1)!, 2), /automatically/);
  t.mock.timers.tick(60000);
  await setImmediate();
  assert.equal(attempts, 2);
  queue.dispose();
  const cancelledQueue = createMapRequestQueue();
  const controller = new AbortController();
  const cancelled = assert.rejects(
    cancelledQueue.run(async () => {
      attempts++;
      throw minute();
    }, controller.signal),
    { name: 'AbortError' },
  );
  await setImmediate();
  controller.abort();
  await cancelled;
  t.mock.timers.tick(60000);
  await setImmediate();
  assert.equal(attempts, 3);
  cancelledQueue.dispose();
});

test('manual retry selects only failed tiles and preserves successful attribution', async () => {
  let healthy = false;
  let creditCalls = 0;
  const requests: string[] = [];
  const goodTile = tile(18);
  const badTile = tile(18, 1);
  const badPath = new URL(badTile).pathname;
  const transport = createSatelliteTransport({
    preview: preview(),
    onCopyright: () => {},
    loadAttribution: async () => {
      creditCalls++;
      return 'Credits';
    },
    fetcher: async (input) => {
      const path = String(input).split('?')[0];
      requests.push(path);
      const status = healthy || !path.endsWith(badPath) ? 200 : 503;
      return new Response(new Uint8Array([1]), { status });
    },
  });
  await transport({ url: goodTile }, new AbortController());
  await assert.rejects(transport({ url: badTile }, new AbortController()), MapRequestError);
  healthy = true;
  const retryUrls = transport
    .retryFailedTiles()
    .map(({ z, x, y }) => `test://tiles/${z}/${x}/${y}`);
  assert.deepEqual(retryUrls, [badTile]);
  await Promise.all(retryUrls.map((url) => transport({ url }, new AbortController())));
  assert.equal(requests.filter((path) => path.endsWith(badPath)).length, 3);
  assert.equal(requests.filter((path) => path.endsWith(new URL(goodTile).pathname)).length, 1);
  assert.equal(creditCalls, 1);
  assert.deepEqual(transport.retryFailedTiles(), []);
  transport.dispose();
});

test('transient tile failures get at most two extra requests per map session', async () => {
  const counts = new Map<string, number>();
  const issues: (string | undefined)[] = [];
  const transport = createSatelliteTransport({
    preview: preview(),
    onCopyright: () => {},
    onIssue: (issue) => issues.push(issue?.reason),
    loadAttribution: async () => 'Credits',
    fetcher: async (input) => {
      const path = String(input).split('?')[0];
      const attempts = (counts.get(path) ?? 0) + 1;
      counts.set(path, attempts);
      return new Response(new Uint8Array([1]), { status: attempts === 1 ? 503 : 200 });
    },
  });
  for (const offset of [0, 1])
    await transport({ url: tile(18, offset) }, new AbortController());
  assert.ok(issues.every((issue) => issue === undefined));
  await assert.rejects(transport({ url: tile(18, 2) }, new AbortController()), MapRequestError);
  assert.deepEqual([...counts.values()], [2, 2, 1]);
  assert.equal(issues.at(-1), 'unavailable');
  transport.dispose();
});

test('manual retry clears failed attribution once for all affected tiles', async () => {
  let credits = 0;
  let tiles = 0;
  const transport = createSatelliteTransport({
    preview: preview(),
    onCopyright: () => {},
    loadAttribution: async () => {
      if (++credits === 1) throw new Error('Unavailable');
      return 'Credits';
    },
    fetcher: async () => {
      tiles++;
      return new Response(new Uint8Array([1]));
    },
  });
  const urls = [tile(18), tile(18, 1)];
  for (const url of urls) await assert.rejects(transport({ url }, new AbortController()));
  assert.equal(credits, 1);
  assert.equal(tiles, 0);
  const retryUrls = transport
    .retryFailedTiles()
    .map(({ z, x, y }) => `test://tiles/${z}/${x}/${y}`);
  assert.deepEqual(retryUrls, urls);
  await Promise.all(retryUrls.map((url) => transport({ url }, new AbortController())));
  assert.equal(credits, 2);
  assert.equal(tiles, 2);
  transport.dispose();
});

test('a successful cooldown retry cannot hide another tile that still requires manual recovery', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const issues: (MapRecoveryIssue | null)[] = [];
  const queue = createMapRequestQueue({ onIssue: (issue) => issues.push(issue) });
  await assert.rejects(
    queue.run(async () => {
      throw new Error('Network failure');
    }),
  );
  let attempts = 0;
  const retry = queue.run(async () => {
    if (++attempts === 1) throw minute();
  });
  await setImmediate();
  assert.equal(issues.at(-1)?.automatic, undefined);
  t.mock.timers.tick(2000);
  await retry;
  await setImmediate();
  assert.equal(issues.at(-1)?.reason, 'unavailable');
  queue.dispose();
});

test('metadata retries are shared by a zoom and tiles wait for successful credits', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  let credits = 0,
    tiles = 0;
  const transport = createSatelliteTransport({
    preview: preview(),
    onCopyright: () => {},
    loadAttribution: async () => {
      if (++credits === 1) throw minute();
      return 'Credits';
    },
    fetcher: async () => {
      tiles++;
      return new Response(new Uint8Array([1]));
    },
  });
  const first = transport({ url: tile(18) }, new AbortController());
  const second = transport({ url: tile(18, 1) }, new AbortController());
  await setImmediate();
  assert.equal(credits, 1);
  assert.equal(tiles, 0);
  t.mock.timers.tick(2000);
  await Promise.all([first, second]);
  assert.equal(credits, 2);
  assert.equal(tiles, 2);
  transport.dispose();
});

test('expiry during cooldown and disposing a view prevent further upstream requests', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  let calls = 0;
  const transport = createSatelliteTransport({
    preview: { ...preview(), expiresAt: Date.now() + 1000 },
    onCopyright: () => {},
    loadAttribution: async () => 'Credits',
    fetcher: async () => {
      calls++;
      throw minute();
    },
  });
  const expired = assert.rejects(transport({ url: tile() }, new AbortController()), /expired/);
  await setImmediate();
  t.mock.timers.tick(2000);
  await expired;
  assert.equal(calls, 1);
  transport.dispose();
  const queue = createMapRequestQueue();
  const cancelled = assert.rejects(
    queue.run(async () => {
      calls++;
      throw minute();
    }),
    { name: 'AbortError' },
  );
  await setImmediate();
  queue.dispose();
  await cancelled;
  t.mock.timers.tick(60000);
  await setImmediate();
  assert.equal(calls, 2);
});
