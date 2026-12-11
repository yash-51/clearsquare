import { z } from 'zod';
import type { PreparedLayout } from '@/features/layouts/validation';
import {
  fitPlanPoints,
  fromMercator,
  mercator,
  referenceSchema,
  resolvePlanPoint,
  type MatchingPoints,
} from './model';
import { layoutExtent } from './layout-extent';
import { placeLayout, placementTransformSchema, type PlacementTransform } from './visual-model';

export function nudgePlacement(transform: PlacementTransform, east: number, north: number) {
  z.tuple([z.number().finite().min(-10).max(10), z.number().finite().min(-10).max(10)]).parse([
    east,
    north,
  ]);
  const [x, y] = mercator(transform.longitude, transform.latitude);
  const factor = Math.cos((transform.latitude * Math.PI) / 180);
  const [longitude, latitude] = fromMercator([x + east / factor, y + north / factor]);
  return placementTransformSchema.parse({ ...transform, longitude, latitude });
}

export function fitVisualPlacement(
  layout: PreparedLayout,
  points: MatchingPoints,
  tolerance: number,
) {
  const fit = fitPlanPoints(layout, points, tolerance);
  const { origin, destination, a, b } = fit.similarity;
  const { centre, longest } = layoutExtent(layout);
  const x = centre[0] - origin[0];
  const y = centre[1] * (layout.y_axis === 'down' ? -1 : 1) - origin[1];
  const [longitude, latitude] = fromMercator([
    destination[0] + a * x - b * y,
    destination[1] + b * x + a * y,
  ]);
  const transform = placementTransformSchema.parse({
    longitude,
    latitude,
    rotation: -fit.rotationDegrees,
    span_metres: Math.hypot(a, b) * longest * Math.cos((latitude * Math.PI) / 180),
  });
  placeLayout(layout, transform);
  return { ...fit, transform };
}

const measurementSchema = z.object({
  start: referenceSchema,
  end: referenceSchema,
  length: z.number().finite().positive().max(10000),
  unit: z.enum(['feet', 'metres']),
});
export type PlanMeasurement = z.infer<typeof measurementSchema>;

/** Two differently oriented source dimensions expose width/length disagreement. */
export function calibratePlan(layout: PreparedLayout, input: [PlanMeasurement, PlanMeasurement]) {
  const measurements = z.tuple([measurementSchema, measurementSchema]).parse(input);
  const edges = measurements.map((m) => {
    const p = resolvePlanPoint(layout, m.start),
      q = resolvePlanPoint(layout, m.end);
    const vector = [q[0] - p[0], q[1] - p[1]];
    const distance = Math.hypot(...vector);
    if (distance < 1e-8) throw new Error('Choose two different corners for each dimension.');
    const metres = m.length * (m.unit === 'feet' ? 0.3048 : 1);
    return { vector, distance, metres, scale: metres / distance };
  });
  const sine =
    Math.abs(edges[0].vector[0] * edges[1].vector[1] - edges[0].vector[1] * edges[1].vector[0]) /
    (edges[0].distance * edges[1].distance);
  if (sine < 0.5)
    throw new Error('Check dimensions in two different directions, at least 30° apart.');
  const scale =
    edges.reduce((sum, e) => sum + e.distance * e.metres, 0) /
    edges.reduce((sum, e) => sum + e.distance ** 2, 0);
  const disagreement =
    Math.abs(edges[0].scale - edges[1].scale) / Math.max(edges[0].scale, edges[1].scale);
  const extent = layoutExtent(layout);
  const span = scale * extent.longest;
  return {
    span,
    width: scale * extent.width,
    height: scale * extent.height,
    disagreement,
    consistent: disagreement <= 0.02 && span >= 10 && span <= 2000,
    edgeSpans: edges.map((e) => e.scale * extent.longest),
  };
}
