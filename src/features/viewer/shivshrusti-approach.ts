import type { Point } from '@/lib/geometry';
import type { ViewerData } from './model';
import { usesShivShrustiTrees } from './shivshrusti-landscaping';

const revision = '778bc30c-79a9-4e55-8d76-3835fd10a755';
export const supeKhurdRoadName = 'Supe Khurd Road';

// Pavement centreline traced in overhead satellite view and mapped to the source layout.
const beyondNorth: Point[] = [
  [1260, -1830], [1227, -1592], [1163, -1077], [1113, -771],
  [1071, -472], [1028, -186], [965, 99], [929, 245],
];
const beyondSouth: Point[] = [
  [681, 1935], [701, 2095], [735, 2255], [790, 2450], [859, 2708],
  [956, 3056], [1024, 3342], [1100, 3725], [1189, 4115], [1285, 4484], [1382, 4839],
];

type Feature = ViewerData['features'][number];

export function shivShrustiOuterRoad(data: Pick<ViewerData, 'project' | 'revision' | 'features'>) {
  if (!usesShivShrustiTrees(data) || data.revision.id !== revision) return;
  return data.features.find(({ key, kind }) => key === 'road-west' && kind === 'road');
}

const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

export function extendSupeKhurdRoad(road: Feature) {
  const ring = road.ring.slice(0, -1);
  // Match the original end caps so a later re-import cannot inherit a misaligned extension.
  const cap = (x: number, y: number) => ring.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 1);
  const northEast = cap(943.48, 370.82);
  const southEast = cap(722.38, 1805.36);
  const southWest = cap(639.92, 1807.02);
  const northWest = cap(865.63, 355);
  if (northEast !== 0 || southEast < 1 || southWest !== southEast + 1 || northWest !== ring.length - 1) return;

  const north = midpoint(ring[northEast], ring[northWest]);
  const south = midpoint(ring[southEast], ring[southWest]);
  const centreline: Point[] = [
    ...beyondNorth, north, [847.39, 700.98], [791.68, 987.33],
    [743.73, 1298.3], [707.45, 1556.14], south, ...beyondSouth,
  ];
  const edge = (points: Point[], join: Point, side: number, northEnd: boolean) =>
    points.map(([x, y], i): Point => {
      const before = points[i - 1] ?? (northEnd ? points[i] : join);
      const after = points[i + 1] ?? (northEnd ? join : points[i]);
      const dx = after[0] - before[0], dy = after[1] - before[1];
      const distanceToJoin = Math.hypot(x - join[0], y - join[1]);
      const halfWidth = 41 + 7 * Math.min(1, distanceToJoin / 300);
      const scale = (halfWidth * side) / Math.hypot(dx, dy);
      return [x + dy * scale, y - dx * scale];
    });
  const northEastEdge = edge(beyondNorth, north, 1, true);
  return {
    centreline,
    feature: {
      ...road,
      label: supeKhurdRoadName,
      ring: [
        ...northEastEdge, ...ring.slice(0, southWest),
        ...edge(beyondSouth, south, 1, false),
        ...edge(beyondSouth, south, -1, false).reverse(),
        ...ring.slice(southWest), ...edge(beyondNorth, north, -1, true).reverse(), northEastEdge[0],
      ],
    },
  };
}

export function shivShrustiEntranceView(data: Pick<ViewerData, 'project' | 'revision' | 'features'>, project: (point: Point) => Point) {
  if (!shivShrustiOuterRoad(data)) return;
  const [a, b] = [[866.8264, 1009.3539], [2487.7529, 1278.8605]].map(([x, y]) => project([x, y]));
  const east = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) * Math.PI) / 360);
  const north = b[1] - a[1];
  // Keep the entrance in the foreground and the main lane rising toward the right.
  return { pitch: 40, bearing: (Math.atan2(east, north) * 180) / Math.PI - 58 };
}
