import test from 'node:test';
import assert from 'node:assert/strict';
import { plots, plotGeoJSON, findPlot } from '../src/fixtures/crystal-city';

test('plan inventory preserves all references and the unsplit 101–105 block', () => {
  assert.equal(plots.length, 35);
  assert.equal(new Set(plots.map((p) => p.id)).size, 35);
  const references = plots.flatMap((p) =>
    p.kind === 'group' ? ['101', '102', '103', '104', '105'] : [p.label],
  );
  assert.equal(references.length, 39);
  for (let n = 101; n <= 138; n++) assert.ok(references.includes(String(n)), `Missing ${n}`);
  assert.ok(references.includes('112A'));
  assert.equal(plots.find((p) => p.kind === 'group')?.area, 10000);
});
test('areas match the PDF area statement independently of display geometry', () => {
  const expected: Record<string, number> = {
    '101–105': 10000,
    '106': 3050,
    '107': 2378,
    '112A': 555,
    '119': 2095,
    '120': 2080,
    '133': 2055,
    '134': 3530,
    '135': 1800,
  };
  for (let n = 108; n <= 118; n++) expected[String(n)] = 900;
  for (let n = 121; n <= 132; n++) expected[String(n)] = 900;
  for (let n = 136; n <= 138; n++) expected[String(n)] = 1350;
  assert.deepEqual(Object.fromEntries(plots.map((p) => [p.label, p.area])), expected);
});
test('all plot rings are finite, closed, and counter-clockwise', () => {
  for (const feature of plotGeoJSON.features) {
    const ring = feature.geometry.coordinates[0];
    assert.deepEqual(ring[0], ring.at(-1));
    assert.ok(ring.flat().every(Number.isFinite));
    const area = ring
      .slice(0, -1)
      .reduce((s, p, i) => s + p[0] * ring[i + 1][1] - ring[i + 1][0] * p[1], 0);
    assert.ok(area > 0, `Invalid winding for ${feature.properties?.label}`);
  }
});
test('search recognises grouped numbers and the lettered plot', () => {
  assert.equal(findPlot('104')[0].label, '101–105');
  assert.equal(findPlot('plot 112a')[0].area, 555);
  assert.equal(findPlot('999').length, 0);
});
