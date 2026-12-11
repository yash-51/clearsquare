import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInventoryPoller } from '../src/features/viewer/inventory-poller';
import {
  inventorySnapshotSchema,
  mergeInventory,
} from '../src/features/viewer/live-inventory-model';
import type { ViewerData } from '../src/features/viewer/model';
const id = '00000000-0000-4000-8000-000000000001';
const snapshot = {
  checked_at: '2026-11-14T00:00:00Z',
  plots: [
    {
      id,
      status: 'available' as const,
      inventory_updated_at: null,
      price_updated_at: null,
      price: { amount_paise: 123400, basis: 'total' as const },
    },
  ],
};
test('inventory refresh changes commercial fields while retaining geometry and rejects incomplete snapshots', () => {
  const data = {
    plots: [{ id, status: 'unknown', ring: [[1, 2]], label: '138' }],
    features: [],
    coordinates: {},
  } as unknown as ViewerData;
  const next = mergeInventory(data, inventorySnapshotSchema.parse(snapshot));
  assert.equal(next.plots[0].status, 'available');
  assert.match(next.plots[0].askingPrice!, /1,234/);
  assert.equal(next.plots[0].ring, data.plots[0].ring);
  assert.equal(next.features, data.features);
  assert.equal(mergeInventory(next, snapshot), next);
  assert.throws(() => mergeInventory(data, { ...snapshot, plots: [] }));
  assert.throws(() =>
    mergeInventory(data, { ...snapshot, plots: [snapshot.plots[0], snapshot.plots[0]] }),
  );
});
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
test('inventory poller has no eager request, one flight and aborts when paused', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let requests = 0,
    signal: AbortSignal | undefined,
    complete = () => {};
  const poller = createInventoryPoller({
    request: async (s) => {
      requests++;
      signal = s;
      await new Promise<void>((r) => {
        complete = r;
      });
    },
    onError: () => assert.fail('Unexpected error'),
  });
  poller.start();
  t.mock.timers.tick(29999);
  assert.equal(requests, 0);
  t.mock.timers.tick(1);
  assert.equal(requests, 1);
  poller.retry();
  t.mock.timers.tick(5000);
  assert.equal(requests, 1);
  poller.pause();
  assert.equal(signal?.aborted, true);
  complete();
  await flush();
  t.mock.timers.tick(60000);
  assert.equal(requests, 1);
  poller.start(true);
  t.mock.timers.tick(1);
  assert.equal(requests, 2);
  poller.stop();
  complete();
  await flush();
});
test('inventory failures back off and manual retry cancels the scheduled retry', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let requests = 0,
    errors = 0;
  const poller = createInventoryPoller({
    request: async () => {
      requests++;
      throw new Error('offline');
    },
    onError: () => errors++,
  });
  poller.start(true);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(errors, 1);
  t.mock.timers.tick(59999);
  assert.equal(requests, 1);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(requests, 2);
  poller.retry();
  t.mock.timers.tick(1);
  await flush();
  assert.equal(requests, 3);
  poller.stop();
  t.mock.timers.tick(300000);
  assert.equal(requests, 3);
});
