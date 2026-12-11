import { z } from 'zod';
import type { PreparedLayout } from '@/features/layouts/validation';

export const referenceSchema = z.object({
  collection: z.enum(['plots', 'features']),
  key: z.string().min(1).max(80),
  vertex: z.number().int().min(0).max(999),
});
const pointSchema = z.object({
  reference: referenceSchema,
  latitude: z.number().finite().min(-75).max(75),
  longitude: z.number().finite().min(-179.9).max(179.9),
});
export const matchingPointsSchema = z.tuple([pointSchema, pointSchema, pointSchema, pointSchema]);
export type MatchingPoints = z.infer<typeof matchingPointsSchema>;
export const alignmentEvidenceSchema = z.object({
  format: z.literal('apexplot-alignment-v1'),
  source: z.enum(['survey', 'georeferenced_cad', 'site_gps']),
  source_note: z.string().trim().min(10).max(2000),
  accuracy_metres: z.number().finite().positive().max(1000),
  phase_note: z.string().trim().min(10).max(2000),
  points: matchingPointsSchema,
  independent_coordinates: z.literal(true),
});
export type AlignmentEvidence = z.infer<typeof alignmentEvidenceSchema>;
export type PlanReference = z.infer<typeof referenceSchema>;
export type AlignmentDraft = {
  id: string;
  organisation_id: string;
  project_id: string;
  layout_revision_id: string;
  version: number;
  request_key: string;
  evidence: AlignmentEvidence | import('./visual-model').VisualEvidence;
  prepared_by: string;
  created_at: string;
};
export const pointLabels = ['A', 'B', 'C', 'D'] as const;
type XY = [number, number];
const radius = 6378137;
const radians = Math.PI / 180;
export function mercator(longitude: number, latitude: number): XY {
  return [
    radius * longitude * radians,
    radius * Math.log(Math.tan(Math.PI / 4 + (latitude * radians) / 2)),
  ];
}
export function fromMercator([x, y]: XY): XY {
  return [x / radius / radians, (2 * Math.atan(Math.exp(y / radius)) - Math.PI / 2) / radians];
}
export function resolvePlanPoint(layout: PreparedLayout, reference: PlanReference): XY {
  const feature = layout[reference.collection].find((f) => f.key === reference.key);
  // The repeated closing vertex is not a separate corner.
  const point =
    feature && reference.vertex < feature.ring.length - 1 ? feature.ring[reference.vertex] : null;
  if (!point) throw new Error('Choose an existing corner on this revision’s plan.');
  return [point[0], layout.y_axis === 'down' ? -point[1] : point[1]];
}
function squaredDistance(a: XY, b: XY) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
}
function spread(points: XY[]) {
  return Math.max(
    ...points.flatMap((p, i) => points.slice(i + 1).map((q) => squaredDistance(p, q))),
  );
}
function triangleRatio([a, b, c]: XY[]) {
  return (
    Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / spread([a, b, c])
  );
}
/** Uniform scale + rotation + translation. Never stretch individual axes to hide a bad fit.
 * A/B/C determine the fit; D is deliberately excluded and checks it independently.
 */
export function fitAlignment(layout: PreparedLayout, input: unknown) {
  const evidence = alignmentEvidenceSchema.parse(input);
  return fitPlanPoints(layout, evidence.points, Math.max(1, evidence.accuracy_metres * 2));
}

/** Shared mathematics only. Callers keep visual estimates and independent evidence separate. */
export function fitPlanPoints(layout: PreparedLayout, input: unknown, toleranceMetres: number) {
  const points = matchingPointsSchema.parse(input);
  const tolerance = z.number().finite().positive().max(2000).parse(toleranceMetres);
  const local = points.map((p) => resolvePlanPoint(layout, p.reference));
  const target = points.map((p) => mercator(p.longitude, p.latitude));
  const controls = local.slice(0, 3),
    targets = target.slice(0, 3);
  if (triangleRatio(controls) < 0.01 || !Number.isFinite(triangleRatio(controls)))
    throw new Error('Choose three well-separated, non-collinear plan corners for A, B and C.');
  const groundFactor = Math.cos(
    (points.slice(0, 3).reduce((sum, p) => sum + p.latitude, 0) / 3) * radians,
  );
  if (spread(targets) * groundFactor ** 2 > 5000 ** 2)
    throw new Error('Use control points within one site, no more than 5 km apart.');
  if (triangleRatio(targets) < 0.01 || !Number.isFinite(triangleRatio(targets)))
    throw new Error('A, B and C must identify distinct, non-collinear site coordinates.');
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      if (
        squaredDistance(local[i], local[j]) < 1e-12 ||
        squaredDistance(target[i], target[j]) * groundFactor ** 2 < 1
      )
        throw new Error(
          'Use four different plan corners and site points at least one metre apart.',
        );
    }
  const mean = (points: XY[]): XY => [
    points.reduce((s, p) => s + p[0], 0) / points.length,
    points.reduce((s, p) => s + p[1], 0) / points.length,
  ];
  const origin = mean(controls),
    destination = mean(targets);
  let denominator = 0,
    real = 0,
    imaginary = 0;
  controls.forEach((p, i) => {
    const x = p[0] - origin[0],
      y = p[1] - origin[1],
      u = targets[i][0] - destination[0],
      v = targets[i][1] - destination[1];
    denominator += x * x + y * y;
    real += x * u + y * v;
    imaginary += x * v - y * u;
  });
  const a = real / denominator,
    b = imaginary / denominator;
  const scale = Math.hypot(a, b);
  if (!Number.isFinite(scale) || scale < 1e-8 || scale > 1e6)
    throw new Error('The control points do not establish a usable scale.');
  const project = (p: XY): XY => [
    destination[0] + a * (p[0] - origin[0]) - b * (p[1] - origin[1]),
    destination[1] + b * (p[0] - origin[0]) + a * (p[1] - origin[1]),
  ];
  const residuals = local.map(
    (p, i) => Math.sqrt(squaredDistance(project(p), target[i])) * groundFactor,
  );
  const geometry = [...layout.plots, ...layout.features].map((f) => ({
    key: f.key,
    ring: f.ring.map((p): XY =>
      fromMercator(project([p[0], layout.y_axis === 'down' ? -p[1] : p[1]])),
    ),
  }));
  // Catch an accidentally tiny control cluster that sends the rest of a drawing far away.
  const rendered = geometry.flatMap((f) => f.ring).map(([lng, lat]) => mercator(lng, lat));
  if (
    rendered.some(
      (p) =>
        !p.every(Number.isFinite) ||
        Math.sqrt(squaredDistance(p, destination)) * groundFactor > 5000,
    )
  )
    throw new Error(
      'The fitted plan extends too far from the control points. Check the chosen corners and units.',
    );
  return {
    similarity: { origin, destination, a, b },
    residuals,
    controlRmsMetres: Math.sqrt(residuals.slice(0, 3).reduce((s, v) => s + v * v, 0) / 3),
    checkMetres: residuals[3],
    toleranceMetres: tolerance,
    withinTolerance: residuals.every((r) => r <= tolerance),
    rotationDegrees: Math.atan2(b, a) / radians,
    metresPerPlanUnit: scale * groundFactor,
    geometry,
  };
}
export type AlignmentFit = ReturnType<typeof fitAlignment>;
