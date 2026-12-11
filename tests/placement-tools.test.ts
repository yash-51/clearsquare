import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calibratePlan,
  fitVisualPlacement,
  nudgePlacement,
  type PlanMeasurement,
} from '../src/features/alignment/placement-tools';
import { placeLayout, type PlacementTransform } from '../src/features/alignment/visual-model';
import { mercator, type MatchingPoints, type PlanReference } from '../src/features/alignment/model';
import type { PreparedLayout } from '../src/features/layouts/validation';
import { crystalCityImport } from '../src/features/layouts/sample';

const layout: PreparedLayout = {
  format: 'apexplot-layout-v1',
  coordinates: 'local',
  unit: 'pdf_points',
  y_axis: 'down',
  title: 'Synthetic plan',
  notes: '',
  plots: [
    {
      key: 'one',
      kind: 'plot',
      label: '1',
      aliases: [],
      note: '',
      source_area: 900,
      area_unit: 'sq_ft',
      ring: [
        [0, 0],
        [144, 0],
        [144, 100],
        [0, 100],
        [0, 0],
      ],
    },
  ],
  features: [],
};
const reference = (vertex: number): PlanReference => ({ collection: 'plots', key: 'one', vertex });
const dimensions: [PlanMeasurement, PlanMeasurement] = [
  { start: reference(0), end: reference(1), length: 36, unit: 'feet' },
  { start: reference(1), end: reference(2), length: 25, unit: 'feet' },
];
const position: PlacementTransform = {
  longitude: 73.95,
  latitude: 18.45,
  rotation: 13,
  span_metres: 106,
};
function matching(plan = layout): MatchingPoints {
  const ring = placeLayout(plan, position).geometry.features[0].geometry.coordinates[0];
  return [0, 1, 2, 3].map((vertex) => ({
    reference: reference(vertex),
    longitude: ring[vertex][0],
    latitude: ring[vertex][1],
  })) as MatchingPoints;
}

test('guided matching recovers the same complete placement at either source y convention', () => {
  for (const y_axis of ['down', 'up'] as const) {
    const plan = { ...layout, y_axis };
    const before = JSON.stringify(plan);
    const fit = fitVisualPlacement(plan, matching(plan), 3);
    assert.equal(fit.withinTolerance, true);
    for (const key of ['latitude', 'longitude', 'rotation', 'span_metres'] as const)
      assert.ok(Math.abs(fit.transform[key] - position[key]) < 1e-6, key);
    assert.equal(JSON.stringify(plan), before);
    const rendered = placeLayout(plan, fit.transform).geometry.features[0].geometry.coordinates[0];
    const expected = placeLayout(plan, position).geometry.features[0].geometry.coordinates[0];
    for (let i = 0; i < rendered.length; i++)
      for (let axis = 0; axis < 2; axis++)
        assert.ok(Math.abs(rendered[i][axis] - expected[i][axis]) < 1e-9);
  }
});

test('withheld point D exposes bad fit without pulling plots toward it', () => {
  const points = matching(),
    before = fitVisualPlacement(layout, points, 3);
  points[3].longitude += 0.0002;
  const after = fitVisualPlacement(layout, points, 3);
  assert.deepEqual(before.transform, after.transform);
  assert.ok(after.checkMetres > 20);
  assert.equal(after.withinTolerance, false);
  points[2] = points[1];
  assert.throws(() => fitVisualPlacement(layout, points, 3), /non-collinear/);
});

test('source-size calibration checks independent axes and converts feet without changing geometry', () => {
  const before = JSON.stringify(layout);
  const fit = calibratePlan(layout, dimensions);
  assert.equal(fit.consistent, true);
  assert.ok(Math.abs(fit.span - 36 * 0.3048) < 1e-9);
  assert.ok(Math.abs(fit.height - 25 * 0.3048) < 1e-9);
  assert.ok(fit.disagreement < 1e-10);
  assert.equal(JSON.stringify(layout), before);
  const metres = dimensions.map((d) => ({
    ...d,
    length: d.length * 0.3048,
    unit: 'metres' as const,
  })) as [PlanMeasurement, PlanMeasurement];
  assert.deepEqual(calibratePlan(layout, metres), fit);
});

test('calibration rejects parallel, repeated, invalid and inconsistent dimensions', () => {
  assert.throws(
    () => calibratePlan(layout, [dimensions[0], dimensions[0]]),
    /two different directions/,
  );
  assert.throws(
    () => calibratePlan(layout, [{ ...dimensions[0], end: reference(0) }, dimensions[1]]),
    /two different corners/,
  );
  assert.throws(() => calibratePlan(layout, [{ ...dimensions[0], length: NaN }, dimensions[1]]));
  assert.throws(
    () => calibratePlan(layout, [{ ...dimensions[0], start: reference(4) }, dimensions[1]]),
    /existing corner/,
  );
  assert.equal(
    calibratePlan(layout, [{ ...dimensions[0], length: 40 }, dimensions[1]]).consistent,
    false,
  );
});

test('small nudges follow geographic north/east independently of plan rotation', () => {
  const next = nudgePlacement(position, 0.5, -1);
  const a = mercator(position.longitude, position.latitude),
    b = mercator(next.longitude, next.latitude);
  const factor = Math.cos((position.latitude * Math.PI) / 180);
  assert.ok(Math.abs((b[0] - a[0]) * factor - 0.5) < 1e-6);
  assert.ok(Math.abs((b[1] - a[1]) * factor + 1) < 1e-6);
  assert.equal(next.rotation, position.rotation);
  assert.equal(next.span_metres, position.span_metres);
  assert.throws(() => nudgePlacement(position, Infinity, 0));
  assert.throws(() => nudgePlacement(position, 100, 0));
});

test('real PDF fixture remains uniformly scalable, including access road in drawing extent', () => {
  const plan = crystalCityImport();
  const plot = plan.plots.find((p) => p.label === '128');
  assert.ok(plot);
  // Use the actual dimension endpoints; PDF strokes can contain tiny intermediate segments.
  const ref = (vertex: number): PlanReference => ({ collection: 'plots', key: plot.key, vertex });
  const fit = calibratePlan(plan, [
    { start: ref(0), end: ref(1), length: 36, unit: 'feet' },
    { start: ref(1), end: ref(2), length: 25, unit: 'feet' },
  ]);
  assert.ok(fit.disagreement < 0.001);
  assert.equal(fit.consistent, true);
  assert.ok(fit.height > fit.width);
});
