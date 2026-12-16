import type { FeatureCollection, LineString } from 'geojson';
import type { PreparedLayout } from '@/features/layouts/validation';
import sahyadriPlanting from '@/fixtures/sahyadri-roadside-planting.json';
import { polygonCentroid, type Point } from '@/lib/geometry';
import { createAmenityGardens } from './amenity-artwork';
import { addTree, createTreeArtwork, roadsideTreeId } from './tree-artwork';
import type { LayoutDecoration } from './layout-decoration';
import { insideRing, edgeDistance } from './landscape-geometry';
import {
  markingInsideRoad,
  roadLanes,
  roadsideObstacles,
  roadsideTrees,
  treesAlongRows,
} from './road-decoration';
import type { PlanArtworkGuide } from './shree-ganesh-artwork';
export { insideRing } from './landscape-geometry';

type PlanFeature = PreparedLayout['features'][number];
type ProjectPoint = (point: Point) => Point;
import {
  sahyadriApproachRoadKey,
  sahyadriApproachCentreline,
  sahyadriInternalCentreline,
  sahyadriInternalRoadKey,
  widenSahyadriGateRoad,
} from './sahyadri-approach';
export { sahyadriApproachRoadKey } from './sahyadri-approach';
const sahyadriCenterlines: Record<string, number[][]> = sahyadriPlanting.centerlines;

/** The illustrative trees follow this specific source trace and its road junctions. */
function matchesSahyadriRoads(features: PlanFeature[]) {
  return Object.entries(sahyadriPlanting.roads).every(([key, ring]) => {
    const road = features.find((feature) => feature.kind === 'road' && feature.key === key);
    return (
      road?.ring.length === ring.length &&
      ring.every(([x, y], index) => {
        const [roadX, roadY] = road.ring[index];
        return Math.hypot(roadX - x, roadY - y) < 0.001;
      })
    );
  });
}

function axis(feature: PlanFeature) {
  let angle = 0,
    longest = 0;
  feature.ring.slice(1).forEach((b, i) => {
    const a = feature.ring[i],
      distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (distance > longest) {
      longest = distance;
      angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    }
  });
  const u: Point = [Math.cos(angle), Math.sin(angle)],
    v: Point = [-u[1], u[0]];
  const along = feature.ring.map((p) => p[0] * u[0] + p[1] * u[1]);
  const across = feature.ring.map((p) => p[0] * v[0] + p[1] * v[1]);
  const min = Math.min(...along),
    max = Math.max(...along);
  const cross = (Math.min(...across) + Math.max(...across)) / 2;
  const point = (distance: number): Point => [
    u[0] * distance + v[0] * cross,
    u[1] * distance + v[1] * cross,
  ];
  return { min, max, point, width: Math.max(...across) - Math.min(...across) };
}

/** Decorative geometry only: no parcel, road, boundary or saleable area is modified. */
export function createPlanArtwork(
  features: PlanFeature[],
  project: ProjectPoint,
  metresPerUnit = 0,
  plotRings?: Point[][],
  guide?: PlanArtworkGuide,
) {
  const lanes: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] };
  const planting = createTreeArtwork();
  const labels: {
    id: string;
    text: string;
    kind: string;
    position: Point;
    rotation: number;
    ends: [Point, Point];
    larger?: boolean;
    manual?: boolean;
    approachWidth?: boolean;
  }[] = [];
  const treeCenters: { point: Point; radius: number; featureKey: string }[] = [];
  const curatedRoadside = matchesSahyadriRoads(features);
  const widenedSahyadriGate = curatedRoadside && features.some(
    ({ key, kind }) => kind === 'road' && key === sahyadriApproachRoadKey,
  );
  const obstacles =
    plotRings && !curatedRoadside
      ? roadsideObstacles([
          ...plotRings,
          ...features.filter((f) => f.kind !== 'boundary').map((f) => f.ring),
        ])
      : null;
  const boundary = features.find((f) => f.kind === 'boundary')?.ring;
  const roadside: { point: Point; radius: number; featureKey: string }[] = [];
  const addLabel = (
    id: string,
    text: string,
    kind: string,
    start: Point,
    end: Point,
    center: Point,
    larger?: boolean,
  ) => {
    const first = project(start),
      last = project(end);
    let rotation =
      (Math.atan2(
        -(last[1] - first[1]),
        (last[0] - first[0]) * Math.cos(centerLatitude(first, last)),
      ) *
        180) /
      Math.PI;
    if (rotation > 90) rotation -= 180;
    if (rotation < -90) rotation += 180;
    labels.push({
      id,
      text,
      kind,
      position: project(center),
      rotation,
      ends: [first, last],
      larger,
    });
  };
  for (const feature of features) {
    if (feature.kind === 'boundary') continue;
    if (feature.kind === 'road' && feature.key === sahyadriApproachRoadKey) {
      lanes.features.push({
        type: 'Feature',
        properties: { key: feature.key, paired: true },
        geometry: { type: 'LineString', coordinates: sahyadriApproachCentreline.map(project) },
      });
      continue;
    }
    const tracedLine = curatedRoadside ? sahyadriCenterlines[feature.key] : undefined;
    if (feature.kind === 'road' && tracedLine) {
      const widened = widenedSahyadriGate && feature.key === sahyadriInternalRoadKey;
      const line = widened ? sahyadriInternalCentreline : tracedLine.map(([x, y]): Point => [x, y]);
      const roadRing = widened ? widenSahyadriGateRoad(feature.ring) : feature.ring;
      if (markingInsideRoad(line, roadRing)) {
        lanes.features.push({
          type: 'Feature',
          properties: { key: feature.key, paired: true },
          geometry: { type: 'LineString', coordinates: line.map(project) },
        });
        // Put the label on the longest straight section so it follows the local road angle.
        const segments = line.slice(1).map((end, i) => {
          const start = line[i];
          return { start, end, length: Math.hypot(end[0] - start[0], end[1] - start[1]) };
        });
        const { start, end } = segments.reduce((a, b) => (a.length >= b.length ? a : b));
        addLabel(
          feature.key,
          feature.label,
          'road',
          start,
          end,
          [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2],
          true,
        );
        continue;
      }
    }
    if (feature.kind === 'road' && guide?.roadKey === feature.key) {
      const roads = guide.roads.map((road) => ({
        ...road,
        lines: road.lines.filter((line) => markingInsideRoad(line, feature.ring)),
      }));
      if (roads.every((road) => road.lines.length)) {
        roads.forEach((road, index) => {
          for (const line of road.lines)
            lanes.features.push({
              type: 'Feature',
              properties: { key: feature.key, paired: true },
              geometry: { type: 'LineString', coordinates: line.map(project) },
            });
          const segments = road.lines.flatMap((line) =>
            line.slice(1).map((end, i) => ({ start: line[i], end })),
          );
          const length = ({ start, end }: { start: Point; end: Point }) =>
            Math.hypot(end[0] - start[0], end[1] - start[1]);
          const { start, end } = segments.reduce((a, b) => (length(a) >= length(b) ? a : b));
          addLabel(`${feature.key}-section-${index}`, road.label, 'road', start, end, [
            (start[0] + end[0]) / 2,
            (start[1] + end[1]) / 2,
          ]);
        });
        if (obstacles) {
          for (const tree of treesAlongRows(guide.treeRows, obstacles, 5.65, 27)) {
            roadside.push({ ...tree, featureKey: feature.key });
          }
        }
        continue;
      }
    }
    const a = axis(feature),
      span = a.max - a.min;
    if (!span || !a.width) continue;
    let start = a.point(a.min + span * 0.08),
      end = a.point(a.max - span * 0.08);
    let center = polygonCentroid(feature.ring);
    const branches = feature.kind === 'road' ? roadLanes(feature.ring) : [];
    for (const branch of branches) {
      lanes.features.push({
        type: 'Feature',
        properties: { key: feature.key, paired: true },
        geometry: { type: 'LineString', coordinates: branch.line.map(project) },
      });
      if (!obstacles || roadside.length >= 40) continue;
      for (const tree of roadsideTrees(
        branch,
        obstacles,
        boundary,
        roadside,
        Math.min(8, 40 - roadside.length),
      )) {
        roadside.push({ ...tree, featureKey: feature.key });
      }
    }
    if (branches.length && !insideRing(center, feature.ring)) {
      const line = branches[0].line;
      center = line[Math.floor(line.length / 2)];
      start = line[0];
      end = line.at(-1)!;
    }
    // Use only in-polygon line segments, even for concave road shapes.
    if (feature.kind === 'road' && !branches.length) {
      let segment: Point[] = [];
      const flush = () => {
        if (segment.length > 1)
          lanes.features.push({
            type: 'Feature',
            properties: { key: feature.key },
            geometry: { type: 'LineString', coordinates: segment.map(project) },
          });
        segment = [];
      };
      for (let i = 0; i <= 64; i++) {
        const p: Point = [
          start[0] + ((end[0] - start[0]) * i) / 64,
          start[1] + ((end[1] - start[1]) * i) / 64,
        ];
        if (insideRing(p, feature.ring)) segment.push(p);
        else flush();
      }
      flush();
    }
    if (insideRing(center, feature.ring)) {
      addLabel(feature.key, feature.label, feature.kind, start, end, center);
    }
    if (feature.kind !== 'amenity') continue;
    const xs = feature.ring.map((p) => p[0]),
      ys = feature.ring.map((p) => p[1]);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const radius = Math.min(maxX - minX, maxY - minY) * 0.14;
    if (radius <= 0) continue;
    // Small fixed upper bound; this never creates hundreds of DOM tree elements.
    for (let row = 0; row < 12 && treeCenters.length < 64; row++) {
      for (let column = 0; column < 12 && treeCenters.length < 64; column++) {
        // Stable variation avoids a repeated dot pattern or changes on rerender.
        const variant = (row * 7 + column * 11 + feature.key.length) % 5;
        const treeRadius = radius * (0.78 + variant * 0.065);
        const p: Point = [
          minX + radius * (1.8 + column * 3.2 + Math.sin(row * 3 + column) * 0.25),
          minY + radius * (1.8 + row * 3.2 + Math.cos(column * 2 + row) * 0.25),
        ];
        if (p[0] > maxX || p[1] > maxY || !insideRing(p, feature.ring)) continue;
        if (
          feature.ring
            .slice(1)
            .some((b, i) => edgeDistance(p, feature.ring[i], b) < treeRadius * 1.7)
        )
          continue;
        treeCenters.push({ point: p, radius: treeRadius, featureKey: feature.key });
        addTree(planting, p, treeRadius, variant, project, metresPerUnit);
      }
    }
  }
  if (curatedRoadside) {
    sahyadriPlanting.trees.forEach(([x, y, radius]) => {
      const outsideGateRoad = widenedSahyadriGate && x > 348 && y > 215 && y < 340;
      roadside.push({ point: [x + (outsideGateRoad ? 5 : 0), y], radius, featureKey: 'site-verge' });
    });
  }
  return {
    lanes,
    ...planting,
    labels,
    treeCenters,
    roadside,
    vergePlanting: createRoadsideArtwork(roadside, project, metresPerUnit),
    gardens: createAmenityGardens(features, project),
  };
}
export function createRoadsideArtwork(
  roadside: { point: Point; radius: number }[],
  project: ProjectPoint,
  metresPerUnit: number,
  edits?: LayoutDecoration['roadsideTreeEdits'],
) {
  const artwork = createTreeArtwork();
  roadside.forEach(({ point, radius }, index) => {
    const scale = edits?.[index] ?? 1;
    if (scale !== 0)
      addTree(artwork, point, radius * scale, index, project, metresPerUnit, roadsideTreeId(index));
  });
  return artwork;
}

export function roadsideTreeMarkers(
  roadside: { point: Point }[],
  decoration: LayoutDecoration | undefined,
) {
  if (decoration?.automaticTrees === false) return [];
  return roadside.flatMap(({ point }, index) =>
    decoration?.roadsideTreeEdits?.[index] === 0
      ? []
      : [
          {
            id: roadsideTreeId(index),
            point,
            label: `Select roadside tree ${index + 1}`,
            marker: '',
            tree: true,
            draggable: false,
          },
        ],
  );
}
function centerLatitude(a: Point, b: Point) {
  return (((a[1] + b[1]) / 2) * Math.PI) / 180;
}
