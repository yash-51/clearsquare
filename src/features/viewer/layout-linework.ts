import type { FeatureCollection, LineString, Point as GeoPoint } from 'geojson';
import type { Point } from '@/lib/geometry';
import { insideRing } from './landscape-geometry';
import type { LayoutDecoration } from './layout-decoration';
import { markingInsideRoad } from './road-decoration';

export function roadMarkingFits(points: Point[], roads: Point[][]) {
  return points.length >= 2 && roads.some((road) => markingInsideRoad(points, road));
}

export function treeRowPoints(start: Point, end: Point, count: number, obstacles: Point[][]) {
  if (count < 2 || (start[0] === end[0] && start[1] === end[1])) return [];
  return Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
  }).filter((point) => !obstacles.some((ring) => insideRing(point, ring)));
}

export function layoutRoadMarkings(
  automatic: FeatureCollection<LineString>,
  decoration: LayoutDecoration | undefined,
  project: (point: Point) => Point,
): FeatureCollection<LineString> {
  if (decoration?.automaticRoadMarkings !== false && !decoration?.roadMarkings?.length)
    return automatic;
  return {
    type: 'FeatureCollection',
    features: [
      ...(decoration.automaticRoadMarkings === false ? [] : automatic.features),
      ...(decoration.roadMarkings ?? []).map(({ id, points }) => ({
        type: 'Feature' as const,
        id,
        properties: { paired: true },
        geometry: { type: 'LineString' as const, coordinates: points.map(project) },
      })),
    ],
  };
}

export function drawingPreview(
  points: Point[],
  project: (point: Point) => Point,
): FeatureCollection<GeoPoint | LineString> {
  const coordinates = points.map(project);
  return {
    type: 'FeatureCollection',
    features: [
      ...coordinates.map((point) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Point' as const, coordinates: point },
      })),
      ...(coordinates.length > 1 ? [{
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'LineString' as const, coordinates },
      }] : []),
    ],
  };
}
