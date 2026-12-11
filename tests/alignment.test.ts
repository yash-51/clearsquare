import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alignmentEvidenceSchema,
  fitAlignment,
  fromMercator,
  mercator,
  type AlignmentEvidence,
} from '../src/features/alignment/model';
import type { PreparedLayout } from '../src/features/layouts/validation';
const ring: [number, number][] = [
  [100, 200],
  [200, 200],
  [200, 300],
  [100, 300],
  [100, 200],
];
const layout: PreparedLayout = {
  format: 'apexplot-layout-v1',
  coordinates: 'local',
  unit: 'pdf_points',
  y_axis: 'down',
  title: 'Synthetic plan',
  notes: 'Not a real project',
  plots: [
    {
      key: 'test',
      label: 'test',
      kind: 'plot',
      source_area: 900,
      area_unit: 'sq_ft',
      aliases: [],
      note: '',
      ring,
    },
  ],
  features: [],
};
function fixture(): AlignmentEvidence {
  const origin = mercator(74, 18),
    a = 1.4,
    b = 0.6;
  return {
    format: 'apexplot-alignment-v1',
    source: 'survey',
    source_note: 'Synthetic independent test measurements',
    phase_note: 'Synthetic entire square only',
    accuracy_metres: 0.1,
    independent_coordinates: true,
    points: [0, 1, 2, 3].map((vertex) => {
      const [x, y] = ring[vertex];
      const [longitude, latitude] = fromMercator([
        origin[0] + a * x + b * y,
        origin[1] + b * x - a * y,
      ]);
      return { reference: { collection: 'plots', key: 'test', vertex }, longitude, latitude };
    }) as AlignmentEvidence['points'],
  };
}
test('similarity fit preserves uniform scale, source area and both plan y-axis conventions', () => {
  const evidence = fixture(),
    fit = fitAlignment(layout, evidence);
  assert.ok(fit.controlRmsMetres < 1e-6);
  assert.ok(fit.checkMetres < 1e-6);
  assert.equal(fit.withinTolerance, true);
  assert.ok(Math.abs(fit.rotationDegrees - (Math.atan2(0.6, 1.4) * 180) / Math.PI) < 1e-6);
  assert.equal(layout.plots[0].source_area, 900);
  const up = {
    ...layout,
    y_axis: 'up' as const,
    plots: [{ ...layout.plots[0], ring: ring.map(([x, y]): [number, number] => [x, -y]) }],
  };
  const alternate = fitAlignment(up, evidence);
  assert.deepEqual(alternate.geometry, fit.geometry);
});
test('independent check D cannot influence the fit or hide a bad placement', () => {
  const evidence = fixture(),
    before = fitAlignment(layout, evidence);
  evidence.points[3].longitude += 0.0002;
  const after = fitAlignment(layout, evidence);
  assert.equal(after.rotationDegrees, before.rotationDegrees);
  assert.equal(after.metresPerPlanUnit, before.metresPerPlanUnit);
  assert.deepEqual(after.geometry, before.geometry);
  assert.ok(after.checkMetres > 20);
  assert.equal(after.withinTolerance, false);
});
test('bad corner references, duplicates, collinearity and distant controls fail closed', () => {
  const wrong = fixture();
  wrong.points[0].reference.key = 'other-revision';
  assert.throws(() => fitAlignment(layout, wrong), /existing corner/);
  const duplicate = fixture();
  duplicate.points[3] = { ...duplicate.points[0] };
  assert.throws(() => fitAlignment(layout, duplicate), /four different/);
  const collinear = fixture();
  collinear.points[2].latitude = (collinear.points[0].latitude + collinear.points[1].latitude) / 2;
  collinear.points[2].longitude =
    (collinear.points[0].longitude + collinear.points[1].longitude) / 2;
  assert.throws(() => fitAlignment(layout, collinear), /non-collinear/);
  const distant = fixture();
  distant.points[2].longitude += 1;
  assert.throws(() => fitAlignment(layout, distant), /5 km/);
  const invalid = fixture();
  invalid.points[0].reference.vertex = 4;
  assert.throws(() => fitAlignment(layout, invalid), /existing corner/);
});
test('alignment evidence requires complete independent provenance and finite coordinates', () => {
  assert.equal(
    alignmentEvidenceSchema.safeParse({ ...fixture(), source: 'satellite' }).success,
    false,
  );
  assert.equal(
    alignmentEvidenceSchema.safeParse({ ...fixture(), independent_coordinates: false }).success,
    false,
  );
  assert.equal(
    alignmentEvidenceSchema.safeParse({ ...fixture(), accuracy_metres: 0 }).success,
    false,
  );
  const invalid = fixture();
  invalid.points[0].latitude = Infinity;
  assert.equal(alignmentEvidenceSchema.safeParse(invalid).success, false);
});
