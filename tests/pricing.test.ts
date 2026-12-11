import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rupeesToPaise, priceText } from '../src/features/inventory/pricing-model';
import { exportPriceCsv, parsePriceCsv } from '../src/features/inventory/pricing-csv';
import type { PlotGeometry } from '../src/lib/supabase/database.types';
const plots = [
  { plot_id: '00000000-0000-4000-8000-000000000001', label: '101–105' },
  { plot_id: '00000000-0000-4000-8000-000000000002', label: '112A' },
] as PlotGeometry[];
test('prices keep paise exact, explicit units, zero and unset distinct', () => {
  assert.equal(rupeesToPaise('1234.09'), 123409);
  assert.equal(rupeesToPaise(''), null);
  assert.equal(rupeesToPaise('0'), 0);
  for (const value of ['-1', '1e4', '1,000', '1.234', 'Infinity', '1000000000001'])
    assert.throws(() => rupeesToPaise(value));
  assert.equal(priceText(), 'Price on request');
  assert.match(priceText({ amount_paise: 0, basis: 'total' }), /0 total/);
  assert.match(priceText({ amount_paise: 123409, basis: 'sq_yd' }), /sq yd/);
});
test('CSV round trips combined parcels, explicit clear and versions', () => {
  const csv = exportPriceCsv(plots, []);
  const rows = parsePriceCsv(csv, plots);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount_paise, null);
  assert.equal(rows[0].version, 0);
  const changed = csv.replace('"","total","0"', '"123.45","sq_ft","0"');
  assert.equal(parsePriceCsv(changed, plots)[0].amount_paise, 12345);
});
test('CSV rejects cross-project IDs, label changes, duplicates, malformed quotes and extra fields', () => {
  const csv = exportPriceCsv(plots, []);
  for (const text of [
    csv.replace('112A', '112'),
    csv + csv.split('\r\n')[1] + '\r\n',
    csv.replace('"112A"', '"112A'),
    csv.replace('plot_id,plot', 'plot_id,other'),
    csv.replace('"total"', '"bogus"'),
    csv.replace('"total","0"', '"total","0","extra"'),
  ])
    assert.throws(() => parsePriceCsv(text, plots));
  assert.throws(() => parsePriceCsv('x'.repeat(100001), plots));
  assert.throws(() => parsePriceCsv(csv, []));
});

test('exported spreadsheet formula labels remain safe and can be reimported', () => {
  const special = [{ ...plots[0], label: '=HYPERLINK("x")' }];
  const csv = exportPriceCsv(special, []);
  assert.match(csv, /'=HYPERLINK/);
  assert.equal(parsePriceCsv(csv, special)[0].plot_id, plots[0].plot_id);
});
