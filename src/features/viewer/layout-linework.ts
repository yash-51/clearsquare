import type { FeatureCollection, LineString, Point as GeoPoint } from 'geojson';
import type { Point } from '@/lib/geometry';
import { edgeDistance, insideRing } from './landscape-geometry';
import type { LayoutDecoration, RoadLabel } from './layout-decoration';
import {
  fitsBetweenObstacles,
  markingInsideRoad,
  roadLanes,
  type roadsideObstacles,
} from './road-decoration';
import { sahyadriApproachRoadKey, type createPlanArtwork } from './plan-artwork';

import { sahyadriApproachLabelSegments, sahyadriRoadLabel } from './sahyadri-approach';

type Road = { key: string; ring: Point[] };
export const lineMidpoint = ([a, b]: [Point, Point]): Point => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const delta = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const offset = (a: Point, direction: Point, length: number): Point => [
  a[0] + direction[0] * length,
  a[1] + direction[1] * length,
];
const oppositeRoadSide = ([a, b]: [Point, Point], distance: number): Point => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  return offset(lineMidpoint([a, b]), [dy / length, -dx / length], distance);
};

export function roadLabelGuides(roads: Road[]) {
  return roads.map((road) => ({
    ...road,
    guides: roadLanes(road.ring).map(({ line, width }) => ({
      points: [line[0], line.at(-1)!] as [Point, Point],
      width,
    })),
  }));
}

export function snapRoadLabel(
  point: Point,
  roads: ReturnType<typeof roadLabelGuides>,
  markings: NonNullable<LayoutDecoration['roadMarkings']>,
): Pick<RoadLabel, 'roadKey' | 'points'> | undefined {
  let best: { distance: number; value: Pick<RoadLabel, 'roadKey' | 'points'> } | undefined;
  for (const road of roads) {
    if (!insideRing(point, road.ring)) continue;
    const guides = [...road.guides];
    // Use a manually drawn centerline when paired curbs do not cover this part of the road.
    if (!guides.some(({ points: [a, b], width }) => edgeDistance(point, a, b) <= width)) {
      for (const marking of markings) {
        if (!markingInsideRoad(marking.points, road.ring)) continue;
        marking.points
          .slice(1)
          .forEach((end, i) => guides.push({ points: [marking.points[i], end], width: 0 }));
      }
    }
    for (const {
      points: [a, b],
      width,
    } of guides) {
      const vector = delta(b, a);
      const length = Math.hypot(...vector);
      if (!length || edgeDistance(point, a, b) > (width || length * 0.25)) continue;
      const direction: Point = [vector[0] / length, vector[1] / length];
      const margin = Math.min(length / 2, Math.max(width, length * 0.12));
      const along = Math.max(margin, Math.min(length - margin, dot(delta(point, a), direction)));
      const distance = Math.hypot(...delta(point, offset(a, direction, along)));
      if (best && distance >= best.distance) continue;
      const half = Math.min(along, length - along);
      const points: [Point, Point] = [
        offset(a, direction, along - half),
        offset(a, direction, along + half),
      ];
      if (markingInsideRoad(points, road.ring))
        best = { distance, value: { roadKey: road.key, points } };
    }
  }
  return best?.value;
}

export function snapRoadMarking(
  clicks: [Point, Point],
  roads: ReturnType<typeof roadLabelGuides>,
): [Point, Point] | undefined {
  let best: { distance: number; points: [Point, Point] } | undefined;
  for (const road of roads) {
    if (!clicks.every((point) => insideRing(point, road.ring))) continue;
    for (const {
      points: [start, end],
      width,
    } of road.guides) {
      const distances = clicks.map((point) => edgeDistance(point, start, end));
      if (distances.some((distance) => distance > width)) continue;
      const distance = distances[0] + distances[1];
      if (best && distance >= best.distance) continue;
      const vector = delta(end, start);
      const length = Math.hypot(...vector);
      if (!length) continue;
      const direction: Point = [vector[0] / length, vector[1] / length];
      const along = clicks.map((point) =>
        Math.max(0, Math.min(length, dot(delta(point, start), direction))),
      );
      if (Math.abs(along[1] - along[0]) < width * 0.15) continue;
      const points: [Point, Point] = [
        offset(start, direction, along[0]),
        offset(start, direction, along[1]),
      ];
      if (markingInsideRoad(points, road.ring)) best = { distance, points };
    }
  }
  return best?.points;
}

export function layoutRoadLabels(
  base: ReturnType<typeof createPlanArtwork>['labels'],
  decoration: LayoutDecoration | undefined,
  project: (point: Point) => Point,
) {
  let approachLabelIndex = 0;
  const custom =
    decoration?.roadLabels?.map(({ id, text, roadKey, points }) => {
      const approachWidth = roadKey === sahyadriApproachRoadKey && text === '33 FT';
      if (approachWidth) {
        points = sahyadriApproachLabelSegments[approachLabelIndex++] ?? points;
      }
      const a = project(points[0]),
        b = project(points[1]);
      const labelPosition = approachWidth ? oppositeRoadSide(points, 7) : lineMidpoint(points);
      let rotation =
        (Math.atan2(a[1] - b[1], (b[0] - a[0]) * Math.cos(((a[1] + b[1]) * Math.PI) / 360)) * 180) /
        Math.PI;
      if (rotation > 90) rotation -= 180;
      if (rotation < -90) rotation += 180;
      return {
        id,
        text: approachWidth ? sahyadriRoadLabel : text,
        roadKey,
        kind: 'road',
        manual: true,
        larger: true,
        approachWidth,
        rotation,
        position: project(labelPosition),
        ends: [a, b] as [Point, Point],
      };
    }) ?? [];
  return [
    ...base.filter(
      (label) =>
        label.kind !== 'road' ||
        (!custom.some(
          (item) =>
            item.roadKey === label.id ||
            (label.id.startsWith(`${item.roadKey}-section-`) &&
              edgeDistance(label.position, ...item.ends) <
                Math.hypot(...delta(...item.ends)) * 0.08),
        ) &&
          !(
            decoration?.automaticRoadMarkings === false &&
            decoration.roadMarkings?.length &&
            isCombinedRoadLabel(label.text)
          )),
    ),
    ...custom,
  ];
}

export function roadMarkingFits(points: Point[], roads: Point[][]) {
  return points.length >= 2 && roads.some((road) => markingInsideRoad(points, road));
}

export function treeRowPoints(
  start: Point,
  end: Point,
  count: number,
  obstacles: ReturnType<typeof roadsideObstacles>,
  clearance: number,
) {
  if (count < 2 || (start[0] === end[0] && start[1] === end[1])) return [];
  return Array.from({ length: count }, (_, i): Point => {
    const t = i / (count - 1);
    return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
  }).filter((point) => fitsBetweenObstacles(point, obstacles, clearance));
}

export function snapTreeRow(
  points: [Point, Point],
  roads: Point[][],
  obstacles: ReturnType<typeof roadsideObstacles>,
  clearance: number,
): [Point, Point] | undefined {
  const [start, end] = points;
  const vector = delta(end, start);
  const rowLength = Math.hypot(...vector);
  if (!rowLength) return;
  const midpoint = lineMidpoint(points);
  let nearest = Infinity;
  let aligned: [Point, Point] | undefined;
  for (const ring of roads) {
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length];
      const edge = delta(b, a);
      const length = Math.hypot(...edge);
      if (length < rowLength * 0.45) continue;
      const direction: Point = [edge[0] / length, edge[1] / length];
      const normal: Point = [-direction[1], direction[0]];
      const span = dot(vector, direction);
      if (Math.abs(span) < rowLength * 0.78) continue;
      const distance = edgeDistance(midpoint, a, b);
      if (distance >= nearest || distance > Math.max(clearance * 4, rowLength * 0.22)) continue;
      const middle = dot(delta(midpoint, a), direction);
      const side = dot(delta(midpoint, a), normal) < 0 ? -1 : 1;
      const setback = Math.max(clearance * 1.25, Math.abs(dot(delta(midpoint, a), normal)));
      for (const sign of [side, -side]) {
        const origin = offset(a, normal, setback * sign);
        const candidate: [Point, Point] = [
          offset(origin, direction, middle - span / 2),
          offset(origin, direction, middle + span / 2),
        ];
        if (treeRowPoints(...candidate, 9, obstacles, clearance).length < 5) continue;
        nearest = distance;
        aligned = candidate;
        break;
      }
    }
  }
  return aligned;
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
        properties: { paired: true, manual: true },
        geometry: { type: 'LineString' as const, coordinates: points.map(project) },
      })),
    ],
  };
}

export function isCombinedRoadLabel(text: string) {
  return /\b\d+(?:\s*(?:ft|feet|m))?\s*(?:,|\/|\band\b)\s*\d+/i.test(text);
}

export function drawingPreview(
  points: Point[],
  project: (point: Point) => Point,
  trees: Point[] = [],
): FeatureCollection<GeoPoint | LineString> {
  const coordinates = points.map(project);
  return {
    type: 'FeatureCollection',
    features: [
      ...trees.map((point) => ({
        type: 'Feature' as const,
        properties: { tree: true },
        geometry: { type: 'Point' as const, coordinates: project(point) },
      })),
      ...coordinates.map((point) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Point' as const, coordinates: point },
      })),
      ...(coordinates.length > 1
        ? [
            {
              type: 'Feature' as const,
              properties: {},
              geometry: { type: 'LineString' as const, coordinates },
            },
          ]
        : []),
    ],
  };
}
