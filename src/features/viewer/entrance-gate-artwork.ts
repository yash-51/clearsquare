import type { FeatureCollection, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';

/** An illustrative portal in metres, with the origin on the owner-marked gate line. */
export function entranceGateArtwork(project: (point: Point) => Point) {
  const paving: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const structure: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const rectangle = (
    collection: FeatureCollection<Polygon>,
    [front, back, left, right]: [number, number, number, number],
    properties: { color: string; height?: number; base?: number },
  ) => {
    const ring: Point[] = [
      [front, left],
      [back, left],
      [back, right],
      [front, right],
      [front, left],
    ];
    collection.features.push({
      type: 'Feature',
      properties,
      geometry: { type: 'Polygon', coordinates: [ring.map(project)] },
    });
  };

  rectangle(paving, [-1.6, 2.3, -4.56, 4.56], { color: '#626564' });
  for (const x of [-0.95, 1.7]) {
    rectangle(paving, [x, x + 0.16, -4.56, 4.56], { color: '#c8ad7e' });
  }
  for (const side of [-1, 1]) {
    const centre = side * 5.15;
    rectangle(structure, [-1.32, 1.8, centre - 0.73, centre + 0.73], {
      color: '#66645a',
      base: 0,
      height: 0.36,
    });
    rectangle(structure, [-0.88, 0.88, centre - 0.6, centre + 0.6], {
      color: '#ddd0b0',
      base: 0.36,
      height: 3.85,
    });
    rectangle(structure, [-0.96, 0.96, centre - 0.66, centre + 0.66], {
      color: '#ede0c0',
      base: 3.85,
      height: 4.65,
    });
    const planter = side * 6.2;
    rectangle(structure, [-0.75, 1.45, planter - 0.52, planter + 0.52], {
      color: '#726a5c',
      base: 0,
      height: 0.48,
    });
    rectangle(structure, [-0.62, 1.32, planter - 0.39, planter + 0.39], {
      color: '#617a3f',
      base: 0.48,
      height: 0.78,
    });
  }
  rectangle(structure, [-0.56, 0.56, -4.57, 4.57], {
    color: '#333a3a',
    base: 3.9,
    height: 4.52,
  });
  rectangle(structure, [-0.5, -0.27, -4.57, 4.57], {
    color: '#d5a871',
    base: 4.52,
    height: 4.65,
  });
  rectangle(structure, [-0.68, 0.68, -4.72, 4.72], {
    color: '#e5cf9c',
    base: 4.52,
    height: 4.78,
  });
  return { paving, structure };
}
