import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeLayout, visualEvidenceSchema } from '../src/features/alignment/visual-model';
import { mercator } from '../src/features/alignment/model';
import type { PreparedLayout } from '../src/features/layouts/validation';
const layout: PreparedLayout = {
  format: 'apexplot-layout-v1',
  coordinates: 'local',
  unit: 'pdf_points',
  y_axis: 'up',
  title: 'Synthetic plan',
  notes: '',
  plots: [
    {
      key: 'one',
      label: '1',
      kind: 'plot',
      aliases: [],
      source_area: 900,
      area_unit: 'sq_ft',
      note: '',
      ring: [
        [0, 0],
        [100, 0],
        [100, 50],
        [0, 50],
        [0, 0],
      ],
    },
  ],
  features: [],
};
const transform = { longitude: 74, latitude: 18, span_metres: 200, rotation: 0 };
test('visual placement preserves aspect, source rings and saleable areas at both y conventions', () => {
  const before = JSON.stringify(layout);
  const result = placeLayout(layout, transform);
  const ring = result.geometry.features[0].geometry.coordinates[0];
  const m = ring.map(([x, y]) => mercator(x, y));
  const distance = (a: number[], b: number[]) =>
    Math.hypot(a[0] - b[0], a[1] - b[1]) * Math.cos((18 * Math.PI) / 180);
  assert.ok(Math.abs(distance(m[0], m[1]) - 200) < 1e-6);
  assert.ok(Math.abs(distance(m[1], m[2]) - 100) < 1e-6);
  assert.deepEqual(ring[0], ring.at(-1));
  assert.ok(ring[0][1] < ring[2][1]);
  assert.ok(
    placeLayout({ ...layout, y_axis: 'down' }, transform).geometry.features[0].geometry
      .coordinates[0][0][1] > 18,
  );
  assert.equal(JSON.stringify(layout), before);
  const label = result.labels.features[0].geometry.coordinates;
  assert.ok(Math.abs(label[0] - 74) < 1e-9 && Math.abs(label[1] - 18) < 1e-9);
});
test('clockwise rotation and translation are reproducible, without warping or source mutation', () => {
  const result = placeLayout(layout, { ...transform, rotation: 90, longitude: 73 });
  const ring = result.geometry.features[0].geometry.coordinates[0];
  assert.ok(Math.abs(ring[1][0] - ring[0][0]) < 1e-9);
  assert.ok(ring[1][1] < ring[0][1]);
  assert.ok(result.labels.features[0].geometry.coordinates[0] - 73 < 1e-9);
  assert.deepEqual(placeLayout(layout, { ...transform, rotation: 90, longitude: 73 }), result);
});
test('approximate evidence requires explicit confirmation and rejects nonfinite, excessive and degenerate transforms', () => {
  const evidence = {
    format: 'apexplot-visual-placement-v1',
    source: 'operator_visual',
    approximate: true,
    confirmed: true,
    phase_note: 'Synthetic phase with entrance',
    transform,
  };
  assert.ok(visualEvidenceSchema.safeParse(evidence).success);
  for (const changed of [
    { approximate: false },
    { confirmed: false },
    { source: 'survey' },
    { phase_note: 'short' },
    { transform: { ...transform, latitude: NaN } },
    { transform: { ...transform, span_metres: 2001 } },
  ])
    assert.equal(visualEvidenceSchema.safeParse({ ...evidence, ...changed }).success, false);
  for (const changed of [
    { rotation: 181 },
    { latitude: 76 },
    { span_metres: 0 },
    { longitude: Infinity },
  ])
    assert.throws(() => placeLayout(layout, { ...transform, ...changed }));
  assert.throws(
    () =>
      placeLayout(
        {
          ...layout,
          plots: [
            {
              ...layout.plots[0],
              ring: [
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
              ],
            },
          ],
        },
        transform,
      ),
    /extent/,
  );
});
