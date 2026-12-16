import type { Point } from '@/lib/geometry';

export const sahyadriApproachRoadKey = 'sahyadri-road-dp-approach';
export const sahyadriInternalRoadKey = 'sahyadri-road-dp';

const originalOuterEdge: Point[] = [
  [355.469, 329.684],
  [343.453, 219.853],
  [343.453, 219.817],
  [346.979, 210.571],
  [359.246, 197.476],
];
const widenedOuterEdge: Point[] = [
  [358.5, 329.78],
  [348.2, 220.55],
  [348.2, 220.51],
  [351.4, 213],
  [363.596, 201.536],
];

const junctionInnerPoint: Point = [331.546, 316.805];
export const sahyadriJunctionCorners: [Point, Point, Point] = [
  originalOuterEdge[0],
  junctionInnerPoint,
  widenedOuterEdge[0],
];

export function widenSahyadriGateRoad(ring: Point[]): Point[] {
  return ring.map((point) => {
    const index = originalOuterEdge.findIndex(
      ([x, y]) => Math.hypot(point[0] - x, point[1] - y) < 0.001,
    );
    return widenedOuterEdge[index] ?? point;
  });
}

export const sahyadriInternalCentreline: Point[] = [
  [352.4, 193.6],
  [339.7, 206.5],
  [334.5, 219.2],
  [345.4, 323.3],
];

// Illustrative overlay in the original layout coordinates. The saved survey and
// placement still supply the projection. Match the existing gate opening and
// approach the far junction along the visible direction of travel.
const line: Point[] = [
  [353.255, 191.88],
  [367.2, 175.8],
  [373.5, 151],
  [372, 117],
  [373, -22],
  [413, -131],
  [430, -218],
  [432, -326],
  [453, -403],
  [486, -473],
  [565, -554],
  [592, -634],
  [630, -715],
  [646, -794],
  [660, -894],
  [672, -968],
  [711, -1054],
  [745, -1144],
  [766, -1174],
  [782, -1198],
];

export const sahyadriRoadSign: Point = [393, 148];
export const sahyadriRoadLabel = '33 FEET DP ROAD';

// Soften the joins without moving the straight sections the labels sit on.
const easedLine: Point[] = [line[0]];
for (let i = 1; i < line.length - 1; i++) {
  const [x, y] = line[i];
  const toward = (point: Point): Point => {
    const dx = point[0] - x;
    const dy = point[1] - y;
    const ratio = Math.min(0.23, 24 / Math.hypot(dx, dy));
    return [x + dx * ratio, y + dy * ratio];
  };
  const a = toward(line[i - 1]);
  const b = toward(line[i + 1]);
  easedLine.push(a, [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4], b);
}
easedLine.push(line[line.length - 1]);

export const sahyadriApproachCentreline: Point[] = [
  [357.1, 187.4],
  ...easedLine.slice(1, -1),
  [776, -1189],
];

export const sahyadriGateOpening: [Point, Point] = [
  widenedOuterEdge[widenedOuterEdge.length - 1],
  [342.914, 182.223],
];
const right: Point[] = [sahyadriGateOpening[0]];
const left: Point[] = [sahyadriGateOpening[1]];
for (let i = 1; i < easedLine.length - 1; i++) {
  const [x, y] = easedLine[i];
  const dx = easedLine[i + 1][0] - easedLine[i - 1][0];
  const dy = easedLine[i + 1][1] - easedLine[i - 1][1];
  const halfWidth = 14;
  const scale = halfWidth / Math.hypot(dx, dy);
  right.push([x - dy * scale, y + dx * scale]);
  left.push([x + dy * scale, y - dx * scale]);
}
right.push([793.5, -1190.5]);
left.push([770.5, -1205.5]);
export const sahyadriApproachEdges = [right, left];
export const sahyadriApproachRing = [...right, ...left.toReversed(), right[0]];

// Place each label on a straight run, away from the end caps and junctions.
export const sahyadriApproachLabelSegments: [Point, Point][] = [
  [
    [372, 117],
    [373, -22],
  ],
  [
    [430, -218],
    [432, -326],
  ],
  [
    [486, -473],
    [565, -554],
  ],
  [
    [630, -715],
    [646, -794],
  ],
  [
    [672, -968],
    [711, -1054],
  ],
];
