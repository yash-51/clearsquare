import type { Point } from '@/lib/geometry';
import type { PlacedLayoutAsset } from './layout-decoration';
import { areaIn, type ViewerData, type ViewerPlot } from './model';
import { usesShivShrustiTrees } from './shivshrusti-landscaping';

const revision = '778bc30c-79a9-4e55-8d76-3835fd10a755';
export const supeKhurdRoadName = 'Supe Khurd Road';

type Feature = ViewerData['features'][number];

export function shivShrustiOuterRoad(data: Pick<ViewerData, 'project' | 'revision' | 'features'>) {
  if (!usesShivShrustiTrees(data) || data.revision.id !== revision) return;
  return data.features.find(({ key, kind }) => key === 'road-west' && kind === 'road');
}

export function extendSupeKhurdRoad(road: Feature) {
  const ring = road.ring.slice(0, -1);
  // Match the original end caps so a later re-import cannot inherit a misaligned extension.
  const cap = (x: number, y: number) => ring.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 1);
  const northEast = cap(943.48, 370.82);
  const southEast = cap(722.38, 1805.36);
  const southWest = cap(639.92, 1807.02);
  const northWest = cap(865.63, 355);
  if (northEast !== 0 || southEast < 1 || southWest !== southEast + 1 || northWest !== ring.length - 1) return;

  const northCorner = cap(930.1, 437.09);
  const southCorner = cap(726.48, 1758.37);
  if (northCorner <= northEast || southCorner >= southEast || southCorner <= northCorner) return;
  const boundary = ring.slice(northCorner, southCorner + 1);
  const northGrass = boundary[0];
  const southGrass = boundary[boundary.length - 1];
  const slope = ([x1, y1]: Point, [x2, y2]: Point) => (x2 - x1) / (y2 - y1);
  const northSlope = slope(northGrass, boundary[1]);
  const southSlope = slope(boundary[boundary.length - 2], southGrass);
  const along = ([x, y]: Point, rate: number, targetY: number): Point =>
    [x + (targetY - y) * rate, targetY];

  // Start with the grass-side edge as traced, then build the road outward at
  // a consistent width. Carry the grass edge's direction past each corner.
  const northFar: Point = [1323, -1830];
  const northBend: Point = [1226, -1077];
  const southBend: Point = [1019, 3056];
  const southFar: Point = [1445, 4839];
  const northStraight = along(northGrass, northSlope, 100);
  const southStraight = along(southGrass, southSlope, 1875);
  const bend = ([x1, y1]: Point, [x2, y2]: Point, m1: number, m2: number): Point[] => {
    const length = y2 - y1;
    return Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const t2 = t * t;
      const t3 = t2 * t;
      return [
        (2 * t3 - 3 * t2 + 1) * x1 + (t3 - 2 * t2 + t) * length * m1 +
          (-2 * t3 + 3 * t2) * x2 + (t3 - t2) * length * m2,
        y1 + length * t,
      ];
    });
  };
  const east: Point[] = [
    northFar,
    ...bend(northBend, northStraight, slope(northFar, northBend), northSlope),
    ...boundary,
    ...bend(southStraight, southBend, southSlope, slope(southBend, southFar)),
    southFar,
  ];
  const westNormal = ([x1, y1]: Point, [x2, y2]: Point): Point => {
    const dx = x2 - x1, dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    return [-dy / length, dx / length];
  };
  const offsets = east.map((point, i): Point => {
    const before = i > 0 ? westNormal(east[i - 1], point) : westNormal(point, east[i + 1]);
    const after = i < east.length - 1 ? westNormal(point, east[i + 1]) : before;
    const factor = 126 / (1 + before[0] * after[0] + before[1] * after[1]);
    return [(before[0] + after[0]) * factor, (before[1] + after[1]) * factor];
  });
  const west = east.map(([x, y], i): Point => [x + offsets[i][0], y + offsets[i][1]]);
  const centreline = east.map(([x, y], i): Point => [x + offsets[i][0] / 2, y + offsets[i][1] / 2]);
  const frontage = (y: number): Point => {
    const i = centreline.findIndex(([, py]) => py >= y);
    if (i <= 0) return centreline[0];
    const [x1, y1] = centreline[i - 1];
    const [x2, y2] = centreline[i];
    return [x1 + ((x2 - x1) * (y - y1)) / (y2 - y1), y];
  };
  return {
    centreline,
    frontage,
    feature: {
      ...road,
      label: supeKhurdRoadName,
      ring: [...east, ...west.reverse(), east[0]],
    },
  };
}

/** Follow the two grass corners around the driveway instead of drawing across it. */
export function shivShrustiGrassOutline(
  data: Pick<ViewerData, 'project' | 'revision' | 'features'>,
  ring: Point[],
): Point[][] {
  if (!shivShrustiOuterRoad(data)) return [ring];
  const south = ring.findIndex(([x, y]) => Math.hypot(x - 813.6118, y - 1066.8314) < 0.01);
  const north = ring.findIndex(([x, y]) => Math.hypot(x - 834.6152, y - 940.5261) < 0.01);
  if (south < 0 || north !== south + 1) return [ring];

  const northGrassEdge: Point = [876.6358, 947.4915];
  const southGrassEdge: Point = [855.6283, 1073.7956];
  return [[northGrassEdge, ...ring.slice(north, -1), ...ring.slice(0, south + 1), southGrassEdge]];
}

const plotAreaNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function shivShrustiPlotArea(plot: ViewerPlot) {
  const area = areaIn(plot, 'are');
  return area === null ? null : `${plotAreaNumber.format(area)} R`;
}

export function shivShrustiEntranceGate(
  data: Pick<ViewerData, 'project' | 'revision' | 'features'>,
): PlacedLayoutAsset | undefined {
  if (!shivShrustiOuterRoad(data) || !data.features.some(({ key }) => key === 'road-30-ft'))
    return;

  // Just inside the junction so the portal spans the internal lane.
  return {
    id: '4e65646d-2a6c-4b27-bd4a-3ec97ed354b0',
    kind: 'gate',
    x: 903,
    y: 1014.5,
    rotation: 9.44,
    scale: 1,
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
