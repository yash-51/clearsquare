import type { FeatureCollection, Polygon } from 'geojson';
import { polygonArea, polygonCentroid, type Point } from '@/lib/geometry';
import { edgeDistance, insideRing } from './landscape-geometry';
import type { GrassArea } from './layout-decoration';

export const grassColor = '#798063';
export const grassHatchPath = '/viewer/landscaping-hatch.webp';
export const grassTexturePath = '/viewer/leafy-grass.webp';
export const grassEdge = '#a6ba82';
export const landscapingLabel = 'Illustrative landscaping';

function labelAnchor(ring: Point[]) {
  const xs = ring.map(([x]) => x),
    ys = ring.map(([, y]) => y);
  const minX = Math.min(...xs),
    minY = Math.min(...ys);
  const width = Math.max(...xs) - minX,
    height = Math.max(...ys) - minY;
  let best: Point | undefined;
  let clearance = 0;
  // The planted area can be L-shaped. Keep the label away from its edges and adjacent plots.
  const consider = (point: Point) => {
    if (!insideRing(point, ring)) return;
    const distance = Math.min(...ring.slice(1).map((b, i) => edgeDistance(point, ring[i], b)));
    if (distance > clearance) {
      best = point;
      clearance = distance;
    }
  };
  consider(polygonCentroid(ring));
  for (let x = 0.5; x < 12; x++) {
    for (let y = 0.5; y < 12; y++) consider([minX + (x * width) / 12, minY + (y * height) / 12]);
  }
  return best;
}

export function grassArtwork(areas: GrassArea[], project: (p: Point) => Point) {
  const surfaces: FeatureCollection<Polygon> = {
    type: 'FeatureCollection',
    features: areas.map(({ id, ring }) => ({
      type: 'Feature',
      id,
      properties: {},
      geometry: { type: 'Polygon', coordinates: [ring.map(project)] },
    })),
  };
  const largest = areas.reduce<GrassArea | undefined>(
    (main, area) => (!main || polygonArea(area.ring) > polygonArea(main.ring) ? area : main),
    undefined,
  );
  const anchor = largest && labelAnchor(largest.ring);
  return { surfaces, label: anchor && project(anchor) };
}
