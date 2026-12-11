import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLayout } from '../src/features/layouts/validation';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import geometry from '../src/fixtures/crystal-city-geometry.json';
import { polygonCentroid } from '../src/lib/geometry';
import { crystalCityImport } from '../src/features/layouts/sample';
const sample = () => crystalCityImport();
test('prepared Crystal City layout preserves source-space plots and combined parcel', () => {
  const layout = parseLayout(JSON.stringify(sample()));
  assert.equal(layout.plots.length, 35);
  const group = layout.plots.find((p) => p.kind === 'group');
  assert.equal(group?.source_area, 10000);
  assert.deepEqual(group?.aliases, ['101', '102', '103', '104', '105']);
  assert.equal(layout.coordinates, 'local');
  assert.equal(
    layout.features.some((f) => f.kind === 'boundary'),
    false,
  );
  assert.equal(new Set(layout.plots.map((p) => p.key)).size, 35);
});
test('prepared imports reject duplicate labels, bad keys, unclosed rings and geographic coordinates', () => {
  const bad1 = sample();
  bad1.plots[1].label = bad1.plots[0].label;
  assert.throws(() => parseLayout(JSON.stringify(bad1)), /Duplicate plot labels/);
  const bad2 = sample();
  bad2.plots[1].key = bad2.plots[0].key;
  assert.throws(() => parseLayout(JSON.stringify(bad2)), /Duplicate feature keys/);
  const bad3 = sample();
  bad3.plots[0].ring.pop();
  assert.throws(() => parseLayout(JSON.stringify(bad3)), /Close each ring/);
  assert.throws(() => parseLayout(JSON.stringify({ ...sample(), coordinates: 'wgs84' })));
  assert.throws(() => parseLayout('a'.repeat(750001)), /750 KB/);
});

test('corrected prepared geometry retains its source provenance and access road', () => {
  assert.match(geometry.source_sha256, /^[a-f0-9]{64}$/);
  assert.equal(geometry.roads.length, 4);
  assert.equal(Object.keys(geometry.plots).length, 35);
  // Access road keeps the source's segmented edge, rather than the demo's straight fit.
  assert.ok(geometry.roads[0].length > 50);
});

const sourcePlan = new URL('../src/fixtures/source-plans/crystal-city-phase-iii.pdf', import.meta.url);
test('the local source PDF matches the prepared geometry checksum', {
  skip: existsSync(sourcePlan) ? false : 'Original plans are stored outside Git',
}, () => {
  assert.equal(geometry.source_sha256, createHash('sha256').update(readFileSync(sourcePlan)).digest('hex'));
});

test('the original source plan is not an anonymous static download', () => {
  assert.equal(
    existsSync(new URL('../public/documents/crystal-city-phase-iii.pdf', import.meta.url)),
    false,
  );
});

test('plot focus remains centered when shared edges gain subdivision nodes', () => {
  const plain: [number, number][] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  const subdivided: [number, number][] = [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ];
  assert.deepEqual(polygonCentroid(plain), [5, 5]);
  assert.deepEqual(polygonCentroid(subdivided), [5, 5]);
  assert.deepEqual(polygonCentroid([...plain].reverse()), [5, 5]);
  assert.deepEqual(
    polygonCentroid([
      [0, 0],
      [2, 0],
      [0, 0],
    ]),
    [1, 0],
  );
});
