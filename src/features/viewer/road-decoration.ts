import type { Point } from '@/lib/geometry';
import { edgeDistance, insideRing } from './landscape-geometry';

type Edge = { start: Point; end: Point; direction: Point; length: number };
type Obstacle = { ring: Point[]; min: Point; max: Point };
export type RoadLane = {
  line: Point[];
  curbs: [Point, Point][];
  width: number;
};

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const subtract = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const pointBetween = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
const lengthBetween = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0];

export const roadsideObstacles = (rings: Point[][]): Obstacle[] =>
  rings.map((ring) => ({
    ring,
    min: [Math.min(...ring.map(([x]) => x)), Math.min(...ring.map(([, y]) => y))],
    max: [Math.max(...ring.map(([x]) => x)), Math.max(...ring.map(([, y]) => y))],
  }));

export function fitsBetweenObstacles(p: Point, obstacles: Obstacle[], clearance: number) {
  return !obstacles.some(
    ({ ring, min, max }) =>
      p[0] >= min[0] - clearance &&
      p[0] <= max[0] + clearance &&
      p[1] >= min[1] - clearance &&
      p[1] <= max[1] + clearance &&
      (insideRing(p, ring) ||
        ring.some((a, i) => edgeDistance(p, a, ring[(i + 1) % ring.length]) <= clearance)),
  );
}

export function treesAlongRows(
  rows: { start: Point; end: Point }[],
  obstacles: Obstacle[],
  radius: number,
  spacing: number,
) {
  const trees: { point: Point; radius: number }[] = [];
  for (const { start, end } of rows) {
    const length = lengthBetween(start, end);
    const count = Math.floor(length / spacing) + 1;
    for (let i = 0; i < count; i++) {
      const point = pointBetween(start, end, (i + 0.5) / count);
      if (
        fitsBetweenObstacles(point, obstacles, radius * 1.55) &&
        trees.every((tree) => lengthBetween(tree.point, point) >= radius * 3)
      )
        trees.push({ point, radius });
    }
  }
  return trees;
}

export function markingInsideRoad(line: Point[], ring: Point[]) {
  return line.every(
    (point, i) => insideRing(point, ring) && (!i || !crossesEdge(line[i - 1], point, ring)),
  );
}

function crossesEdge(a: Point, b: Point, ring: Point[]) {
  const direction = subtract(b, a);
  return ring.some((vertex, i) => {
    const edge = subtract(ring[(i + 1) % ring.length], vertex);
    const divisor = cross(direction, edge);
    if (Math.abs(divisor) <= Number.EPSILON) return false;
    const delta = subtract(vertex, a);
    const along = cross(delta, edge) / divisor;
    const across = cross(delta, direction) / divisor;
    return along > 1e-5 && along < 1 - 1e-5 && across >= 0 && across <= 1;
  });
}

function curbEdges(ring: Point[]) {
  const last = ring.at(-1);
  const points = last && lengthBetween(last, ring[0]) === 0 ? ring.slice(0, -1) : ring;
  if (points.length < 3) return [];
  const simple = points.filter((current, i) => {
    const previous = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const incoming = subtract(current, previous),
      outgoing = subtract(next, current);
    const length = Math.hypot(...incoming) * Math.hypot(...outgoing);
    return length > 0 && dot(incoming, outgoing) / length < 0.999;
  });
  if (simple.length > 100 || simple.length < 3) return [];
  return simple.flatMap((start, i): Edge[] => {
    const end = simple[(i + 1) % simple.length];
    const [dx, dy] = subtract(end, start);
    const length = Math.hypot(dx, dy);
    return length ? [{ start, end, length, direction: [dx / length, dy / length] }] : [];
  });
}

function opposingCurbs(a: Edge, b: Edge, ring: Point[]): RoadLane[] {
  if (dot(a.direction, b.direction) > -0.965) return [];
  const along = (p: Point) => dot(subtract(p, a.start), a.direction);
  const [b0, b1] = [along(b.start), along(b.end)];
  const start = Math.max(0, b1),
    end = Math.min(a.length, b0);
  if (end <= start) return [];
  const pairAt = (s: number): [Point, Point] => [
    pointBetween(a.start, a.end, s / a.length),
    pointBetween(b.start, b.end, (s - b0) / (b1 - b0)),
  ];
  const width = lengthBetween(...pairAt((start + end) / 2));
  // Ignore end caps, narrow geometric slivers and pairs spanning a large open area.
  if (width <= 0 || end - start < width * 1.15) return [];
  const trim = width * 0.23;
  const lanes: RoadLane[] = [];
  let curbs: [Point, Point][] = [];
  const flush = () => {
    if (curbs.length > 1) {
      const line = curbs.map(([left, right]) => pointBetween(left, right, 0.5));
      if (lengthBetween(line[0], line.at(-1)!) >= width * 0.65) lanes.push({ line, curbs, width });
    }
    curbs = [];
  };
  for (let i = 0; i <= 24; i++) {
    const pair = pairAt(start + trim + ((end - start - 2 * trim) * i) / 24);
    if (
      lengthBetween(...pair) < width * 0.5 ||
      !insideRing(pointBetween(...pair, 0.5), ring) ||
      crossesEdge(pointBetween(...pair, 0.08), pointBetween(...pair, 0.92), ring)
    ) {
      flush();
      continue;
    }
    const previous = curbs.at(-1);
    if (previous && crossesEdge(pointBetween(...previous, 0.5), pointBetween(...pair, 0.5), ring))
      flush();
    curbs.push(pair);
  }
  flush();
  return lanes;
}

/** Pair opposing road edges to keep markings centred along each arm of a junction. */
export function roadLanes(ring: Point[]): RoadLane[] {
  const edges = curbEdges(ring);
  const candidates = edges.flatMap((edge, i) =>
    edges.slice(i + 1).flatMap((other) => opposingCurbs(edge, other, ring)),
  );
  const span = (lane: RoadLane) => lengthBetween(lane.line[0], lane.line.at(-1)!);
  return candidates.sort((a, b) => span(b) - span(a)).slice(0, 32);
}

export function roadsideTrees(
  lane: RoadLane,
  obstacles: Obstacle[],
  boundary: Point[] | undefined,
  existing: { point: Point; radius: number }[],
  limit: number,
) {
  const picks: { point: Point; radius: number }[] = [];
  const radius = lane.width * 0.13;
  const spacing = lane.width * 0.85;
  const [firstLeft, firstRight] = lane.curbs[0];
  const [lastLeft, lastRight] = lane.curbs.at(-1)!;
  const length = lengthBetween(lane.line[0], lane.line.at(-1)!);
  // Check clearance against actual polygon edges as well as their interiors.
  const hits = (p: Point, ring: Point[], clearance: number) =>
    ring.some((a, i) => edgeDistance(p, a, ring[(i + 1) % ring.length]) <= clearance);
  for (
    let distance = spacing * 0.7;
    distance < length - spacing * 0.45 && picks.length < limit;
    distance += spacing
  ) {
    const t = distance / length;
    const sides: [Point, Point] = [
      pointBetween(firstLeft, lastLeft, t),
      pointBetween(firstRight, lastRight, t),
    ];
    const width = lengthBetween(...sides);
    for (const side of [0, 1]) {
      const point = pointBetween(sides[side], sides[1 - side], -(radius * 1.8) / width);
      const clearance = radius * 1.55; // includes the canopy's offset shadow
      if (boundary && (!insideRing(point, boundary) || hits(point, boundary, clearance))) continue;
      if (!fitsBetweenObstacles(point, obstacles, clearance)) continue;
      if (
        [...existing, ...picks].some(
          (tree) => lengthBetween(tree.point, point) < (radius + tree.radius) * 2.1,
        )
      )
        continue;
      picks.push({ point, radius });
      if (picks.length >= limit) break;
    }
  }
  return picks;
}
