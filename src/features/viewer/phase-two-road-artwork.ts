import type { Point } from '@/lib/geometry';
import { edgeDistance } from './landscape-geometry';
import { createPlanArtwork } from './plan-artwork';
import { addTree } from './tree-artwork';
import type { PreparedLayout } from '@/features/layouts/validation';

const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function sampleEdge(edge: Point[]) {
  const distances = edge
    .slice(1)
    .map((point, index) => Math.hypot(point[0] - edge[index][0], point[1] - edge[index][1]));
  const length = distances.reduce((sum, distance) => sum + distance, 0);
  return (fraction: number): Point => {
    let index = 0;
    let remaining = fraction * length;
    while (index < distances.length - 1 && remaining > distances[index]) {
      remaining -= distances[index++];
    }
    const a = edge[index];
    const b = edge[index + 1];
    const t = remaining / distances[index];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
}

export function phaseTwoRoadArtwork(
  roads: PreparedLayout['features'],
  project: (point: Point) => Point,
  unitsPerMetre: number,
  landscaping: boolean,
) {
  const frontage = roads[roads.length - 1];
  const ring = frontage.ring;
  // The trace starts at the plot-side western corner and reverses at the east cap.
  const eastEnd = ring.reduce(
    (furthest, point, index) => (point[0] > ring[furthest][0] ? index : furthest),
    0,
  );
  const north = sampleEdge(ring.slice(0, eastEnd + 1));
  const south = sampleEdge(ring.slice(eastEnd + 1, -1).reverse());
  const centre = (fraction: number) => midpoint(north(fraction), south(fraction));
  const westMouth: [Point, Point] = [project(north(0)), project(south(0))];
  const eastMouth: [Point, Point] = [project(north(1)), project(south(1))];
  const [x, y] = centre(0);
  const [aheadX, aheadY] = centre(0.06);
  const extension = (9.144 * unitsPerMetre) / Math.hypot(aheadX - x, aheadY - y);
  const entrance = project([x + (x - aheadX) * extension, y + (y - aheadY) * extension]);
  const artwork = createPlanArtwork(roads, project);
  artwork.lanes.features = artwork.lanes.features.filter(
    (line) => line.properties?.key !== frontage.key,
  );
  artwork.lanes.features.push({
    type: 'Feature',
    properties: { key: frontage.key },
    geometry: {
      type: 'LineString',
      coordinates: Array.from({ length: 45 }, (_, index) => project(centre((index + 1) / 46))),
    },
  });
  for (let index = 0; landscaping && index < 15; index++) {
    const t = 0.083 + index * 0.058 + (index % 3) * 0.004;
    const a = north(t);
    const b = south(t);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const offset = ([px, py]: Point, distance: number): Point => [
      px + ((b[0] - a[0]) / length) * distance * unitsPerMetre,
      py + ((b[1] - a[1]) / length) * distance * unitsPerMetre,
    ];
    const treeRadius = [2.35, 0.85, 2.1, 2.55, 0.95][index % 5];
    addTree(
      artwork,
      offset(b, treeRadius + 0.9),
      treeRadius * unitsPerMetre,
      index,
      project,
      1 / unitsPerMetre,
    );
    // Keep every internal road mouth clear of planting.
    if (
      roads
        .slice(0, -1)
        .some(({ ring }) =>
          ring
            .slice(1)
            .some((point, edge) => edgeDistance(a, ring[edge], point) < 1.5 * unitsPerMetre),
        )
    )
      continue;
    addTree(artwork, offset(a, 0.82), 0.58 * unitsPerMetre, index + 15, project, 1 / unitsPerMetre);
  }
  return {
    artwork,
    entrance,
    westMouth,
    westCentre: project(centre(0)),
    eastMouth,
    eastApproach: project(centre(0.94)),
  };
}
