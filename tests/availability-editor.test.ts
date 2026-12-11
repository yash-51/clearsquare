import test from 'node:test';
import assert from 'node:assert/strict';
import {
  availabilityBatchSchema,
  latestInventory,
  stageAvailability,
  availabilityMatches,
  availabilityReceipt,
} from '../src/features/inventory/availability-editor';
import type { PlotInventory, PlotGeometry } from '../src/lib/supabase/database.types';

const row: PlotInventory = {
  plot_id: crypto.randomUUID(),
  project_id: crypto.randomUUID(),
  organisation_id: crypto.randomUUID(),
  status: 'available',
  version: 3,
  updated_at: '2026-11-15T12:00:00Z',
  updated_by: crypto.randomUUID(),
};
test('row and bulk drafts keep saved versions, retain exact retry keys and remove no-op changes', () => {
  const second = { ...row, plot_id: crypto.randomUUID(), status: 'hold' as const };
  const saved = latestInventory([row, second]);
  const first = stageAvailability({}, [row.plot_id, second.plot_id], 'hold', saved);
  assert.equal(Object.keys(first).length, 1);
  assert.equal(first[row.plot_id].version, 3);
  assert.equal(first[row.plot_id].before, 'available');
  const retry = stageAvailability(first, [row.plot_id], 'hold', saved);
  assert.equal(retry[row.plot_id].request_key, first[row.plot_id].request_key);
  const changed = stageAvailability(
    retry,
    [row.plot_id],
    'sold',
    latestInventory([{ ...row, version: 4, status: 'unknown' }]),
  );
  assert.equal(
    changed[row.plot_id].version,
    3,
    'new team updates must not silently rebase unsaved choices',
  );
  assert.notEqual(changed[row.plot_id].request_key, first[row.plot_id].request_key);
  assert.deepEqual(stageAvailability(changed, [row.plot_id], 'available', saved), {});
  assert.equal(row.status, 'available');
});
test('acknowledgements update rows immediately and never override a newer server version', () => {
  const acknowledgement = { ...row, status: 'hold' as const, version: 4 };
  assert.equal(latestInventory([row], [acknowledgement]).get(row.plot_id)?.status, 'hold');
  assert.equal(
    latestInventory([{ ...row, version: 5, status: 'sold' }], [acknowledgement]).get(row.plot_id)
      ?.status,
    'sold',
  );
});
test('a retried save reports later team updates without claiming the old requested status', () => {
  const change = {
    plot_id: row.plot_id,
    status: 'hold' as const,
    version: 3,
    request_key: crypto.randomUUID(),
  };
  assert.match(
    availabilityReceipt([change], [{ ...row, status: 'hold', version: 4 }]),
    /Saved 1 plot/,
  );
  assert.match(
    availabilityReceipt([change], [{ ...row, status: 'sold', version: 5 }]),
    /newer changes were preserved/,
  );
});
test('batch validation rejects duplicate plots, empty or oversized batches and invalid targets', () => {
  const change = {
    plot_id: row.plot_id,
    status: 'hold',
    version: 3,
    request_key: crypto.randomUUID(),
  };
  const valid = { project_id: row.project_id, changes: [change] };
  assert.equal(availabilityBatchSchema.safeParse(valid).success, true);
  for (const input of [
    { ...valid, changes: [] },
    { ...valid, changes: [change, change] },
    { ...valid, changes: [change, { ...change, plot_id: change.plot_id.toUpperCase() }] },
    { ...valid, changes: [{ ...change, status: 'free' }] },
    { ...valid, changes: [{ ...change, version: -1 }] },
    { ...valid, changes: [{ ...change, request_key: '' }] },
    {
      ...valid,
      changes: Array.from({ length: 501 }, () => ({ ...change, plot_id: crypto.randomUUID() })),
    },
  ])
    assert.equal(availabilityBatchSchema.safeParse(input).success, false);
});
test('search supports plot prefixes and grouped aliases, while filters use saved statuses', () => {
  const plot = { label: '101–105', aliases: ['101', '102', '103', '104', '105'] } as PlotGeometry;
  assert.equal(availabilityMatches(plot, 'Plot 103', 'available', row), true);
  assert.equal(availabilityMatches(plot, '103', 'hold', row), false);
  assert.equal(availabilityMatches(plot, '999', '', row), false);
  assert.equal(availabilityMatches(plot, '', 'unknown'), true);
});
