import { z } from 'zod';
import type { FeatureCollection, Polygon } from 'geojson';
import type { PreparedLayout } from '@/features/layouts/validation';
import { polygonCentroid } from '@/lib/geometry';
import { fromMercator, mercator } from './model';
import { layoutExtent } from './layout-extent';

export const placementTransformSchema = z.object({
  longitude: z.number().finite().min(-179.9).max(179.9),
  latitude: z.number().finite().min(-75).max(75),
  rotation: z.number().finite().min(-180).max(180),
  span_metres: z.number().finite().min(10).max(2000),
});
export const visualEvidenceSchema = z.object({
  format: z.literal('apexplot-visual-placement-v1'),
  source: z.literal('operator_visual'),
  approximate: z.literal(true),
  transform: placementTransformSchema,
  phase_note: z.string().trim().min(10).max(2000),
  confirmed: z.literal(true),
});
export type PlacementTransform = z.infer<typeof placementTransformSchema>;
export type VisualEvidence = z.infer<typeof visualEvidenceSchema>;

function layoutProjectionParameters(
  layout: Pick<PreparedLayout, 'features' | 'plots' | 'y_axis'>,
  input: PlacementTransform,
) {
  const transform = placementTransformSchema.parse(input);
  const { centre, longest } = layoutExtent(layout);
  const origin = mercator(transform.longitude, transform.latitude);
  const scale = transform.span_metres / longest / Math.cos((transform.latitude * Math.PI) / 180);
  const angle = (transform.rotation * Math.PI) / 180;
  return { centre, origin, scale, angle, north: layout.y_axis === 'down' ? -1 : 1 };
}

/** The longest local axis sets the uniform scale. Source rings and saleable areas stay intact. */
export function createLayoutProjection(
  layout: Pick<PreparedLayout, 'features' | 'plots' | 'y_axis'>,
  input: PlacementTransform,
) {
  const { centre, origin, scale, angle, north } = layoutProjectionParameters(layout, input);
  return ([px, py]: [number, number]): [number, number] => {
    const x = (px - centre[0]) * scale;
    const y = (py - centre[1]) * scale * north;
    // Positive rotation is clockwise, matching the editor control.
    const result = fromMercator([
      origin[0] + x * Math.cos(angle) + y * Math.sin(angle),
      origin[1] - x * Math.sin(angle) + y * Math.cos(angle),
    ]);
    if (Math.abs(result[0]) > 180 || Math.abs(result[1]) > 75)
      throw new Error('Move the layout away from the map boundary.');
    return result;
  };
}

export function createLayoutUnprojection(
  layout: Pick<PreparedLayout, 'features' | 'plots' | 'y_axis'>,
  input: PlacementTransform,
) {
  const { centre, origin, scale, angle, north } = layoutProjectionParameters(layout, input);
  return ([longitude, latitude]: [number, number]): [number, number] => {
    const [mx, my] = mercator(longitude, latitude);
    const x = (mx - origin[0]) / scale;
    const y = (my - origin[1]) / scale;
    return [
      centre[0] + x * Math.cos(angle) - y * Math.sin(angle),
      centre[1] + (x * Math.sin(angle) + y * Math.cos(angle)) * north,
    ];
  };
}

export function placeLayout(layout: PreparedLayout, input: PlacementTransform) {
  const project = createLayoutProjection(layout, input);
  const items = [...layout.features, ...layout.plots];
  const geometry: FeatureCollection<Polygon> = {
    type: 'FeatureCollection',
    features: items.map((item) => ({
      type: 'Feature',
      properties: { key: item.key, label: item.label, kind: item.kind },
      geometry: { type: 'Polygon', coordinates: [item.ring.map(project)] },
    })),
  };
  const labels = {
    type: 'FeatureCollection' as const,
    features: layout.plots.map((item) => ({
      type: 'Feature' as const,
      properties: { label: item.label },
      geometry: { type: 'Point' as const, coordinates: project(polygonCentroid(item.ring)) },
    })),
  };
  return { geometry, labels };
}
