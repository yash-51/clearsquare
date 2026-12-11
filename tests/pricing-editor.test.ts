import test from 'node:test';
import assert from 'node:assert/strict';
import {
  latestPrices,
  stagePrice,
  priceDraftChanges,
  priceDraftChanged,
} from '../src/features/inventory/pricing-editor';
import type { PlotPrice } from '../src/lib/supabase/database.types';
const row: PlotPrice = {
  plot_id: crypto.randomUUID(),
  organisation_id: crypto.randomUUID(),
  project_id: crypto.randomUUID(),
  amount_paise: 120050,
  basis: 'sq_ft',
  version: 3,
  updated_at: '2026-11-15T12:00:00Z',
  updated_by: crypto.randomUUID(),
};
test('price drafts retain exact paise, explicit units and their original saved version', () => {
  const drafts = stagePrice({}, row.plot_id, '2500.09', 'sq_yd', row);
  const newer = { ...row, version: 4, amount_paise: 300000 };
  const edited = stagePrice(drafts, row.plot_id, '3500.19', 'sq_m', newer);
  assert.equal(edited[row.plot_id].version, 3);
  assert.deepEqual(edited[row.plot_id].before, { amount_paise: 120050, basis: 'sq_ft' });
  assert.deepEqual(priceDraftChanges(edited).changes, [
    { plot_id: row.plot_id, amount_paise: 350019, basis: 'sq_m', version: 3 },
  ]);
  assert.equal(row.amount_paise, 120050);
});
test('no-op formatting, invalid amounts, zero and explicit clears remain distinct', () => {
  const same = stagePrice({}, row.plot_id, '1200.50', 'sq_ft', row);
  assert.equal(priceDraftChanged(same[row.plot_id]), false);
  assert.equal(priceDraftChanges(same).changes.length, 0);
  const invalid = stagePrice(same, row.plot_id, '-9', 'sq_ft', row);
  assert.equal(Object.keys(priceDraftChanges(invalid).errors).length, 1);
  assert.equal(priceDraftChanges(invalid).changes.length, 0);
  assert.equal(
    priceDraftChanges(stagePrice({}, row.plot_id, '', 'total', row)).changes[0].amount_paise,
    null,
  );
  assert.equal(
    priceDraftChanges(stagePrice({}, row.plot_id, '0', 'total', row)).changes[0].amount_paise,
    0,
  );
});
test('CSV expected versions are preserved and fresh acknowledgements never overwrite newer team prices', () => {
  assert.equal(stagePrice({}, row.plot_id, '123', 'total', row, 1)[row.plot_id].version, 1);
  const acknowledgement = { ...row, version: 4, amount_paise: 200000 };
  assert.equal(latestPrices([row], [acknowledgement]).get(row.plot_id)?.amount_paise, 200000);
  assert.equal(
    latestPrices([{ ...row, version: 5 }], [acknowledgement]).get(row.plot_id)?.version,
    5,
  );
  const noOp = stagePrice({}, row.plot_id, '1200.50', 'sq_ft', row);
  assert.equal(
    stagePrice(noOp, row.plot_id, '2500', 'sq_ft', acknowledgement)[row.plot_id].version,
    4,
  );
  const prior = stagePrice({}, row.plot_id, '2700', 'total', row);
  const imported = stagePrice(prior, row.plot_id, '3500', 'sq_ft', acknowledgement, 4)[row.plot_id];
  assert.equal(imported.version, 4);
  assert.equal(imported.before.amount_paise, acknowledgement.amount_paise);
});
