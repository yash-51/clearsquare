import type { Feature, FeatureCollection, LineString, Polygon } from 'geojson';
import { fromMercator, mercator } from '@/features/alignment/model';
import type { Point } from '@/lib/geometry';
import type { SiteContext } from './site-context';
import { entranceGateArtwork } from './entrance-gate-artwork';

const toMap = ([lon, lat]: Point) => mercator(lon, lat);
const direction = (a: Point, b: Point): Point => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};
const advance = ([x, y]: Point, [dx, dy]: Point, amount: number): Point => [
  x + dx * amount,
  y + dy * amount,
];
const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const polygon = (ring: Point[]): Feature<Polygon> => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'Polygon', coordinates: [ring.map(fromMercator)] },
});
const line = (path: Point[]): Feature<LineString> => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'LineString', coordinates: path.map(fromMercator) },
});

/** Match the original road edge at one end and the 30-ft gate opening at the other. */
export function siteAccessGeometry(context: SiteContext) {
  const [entry, mouth] = context.accessRoad.map(toMap);
  const projectedMetre = 1 / Math.cos((context.entrance[1] * Math.PI) / 180);
  const halfWidth = (30 * 0.3048 * projectedMetre) / 2;
  const along = direction(entry, mouth);
  const across: Point = [-along[1], along[0]];
  const left = advance(entry, across, halfWidth);
  const right = advance(entry, across, -halfWidth);
  const [north, south] = context.phaseTwo.westMouth.map(toMap);
  const projectGate = ([x, y]: Point) =>
    fromMercator(advance(advance(entry, along, x * projectedMetre), across, y * projectedMetre));
  return {
    road: polygon([left, north, south, right, left]),
    gate: line([left, right]),
    artwork: entranceGateArtwork(projectGate),
  };
}

/** Join the traced frontage to the southern end of the other phase's access road. */
export function phaseRoadJunction(context: SiteContext, phaseThreeMouth: [Point, Point]) {
  const [north, south] = context.phaseTwo.eastMouth.map(toMap);
  const [west, east] = phaseThreeMouth.map(toMap);
  const from = midpoint(north, south);
  const to = midpoint(west, east);
  const departing = direction(toMap(context.phaseTwo.eastApproach), from);
  const across = direction(west, east);
  const arriving: Point = [-across[1], across[0]];
  const cross = ([ax, ay]: Point, [bx, by]: Point) => ax * by - ay * bx;
  const angle = cross(departing, arriving);
  // A user can rotate the reference plan. Near-parallel roads have no useful elbow.
  if (Math.abs(angle) < 0.25) return undefined;
  const intersection = (a: Point, b: Point) => {
    const gap: Point = [b[0] - a[0], b[1] - a[1]];
    return advance(a, departing, cross(gap, arriving) / angle);
  };
  const corner = intersection(from, to);
  const toward = ([x, y]: Point, a: Point, b: Point) => (b[0] - a[0]) * x + (b[1] - a[1]) * y;
  if (toward(departing, from, corner) <= 0 || toward(arriving, corner, to) <= 0) return undefined;

  const inside = [north, intersection(north, west), west];
  const outside = [south, intersection(south, east), east];
  const edges: FeatureCollection<LineString> = {
    type: 'FeatureCollection',
    features: [line(inside), line(outside)],
  };
  return {
    road: polygon([...inside, ...outside.toReversed(), north]),
    edges,
    lanes: line([from, corner, to]),
  };
}
