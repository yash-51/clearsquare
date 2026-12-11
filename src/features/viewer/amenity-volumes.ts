import type { Feature, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';
import { treeVolume } from './tree-artwork';

export type AmenitySymbol = 'garden' | 'play' | 'clubhouse' | 'temple' | 'facility';

/** Build each facility in its existing layout cell. Heights use the same scale as the footprint. */
export function createAmenityVolumes(
  symbol: AmenitySymbol,
  project: (point: Point) => Point,
  cellRadiusMetres: number,
) {
  const features: Feature<Polygon>[] = [];
  const rectangle = (
    [left, top, right, bottom]: [number, number, number, number],
    color: string,
    base: number,
    height: number,
  ) => {
    const ring: Point[] = [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
      [left, top],
    ];
    features.push({
      type: 'Feature',
      properties: { color, base: base * cellRadiusMetres, height: height * cellRadiusMetres },
      geometry: { type: 'Polygon', coordinates: [ring.map(project)] },
    });
  };

  rectangle([-0.94, -0.88, 0.94, 0.88], '#e3d4b1', 0, 0.075);
  if (symbol === 'garden') {
    rectangle([-0.87, -0.81, 0.87, 0.81], '#8eaf62', 0.075, 0.105);
    rectangle([-0.11, -0.81, 0.11, 0.81], '#ede0c1', 0.105, 0.12);
    rectangle([-0.87, -0.1, 0.87, 0.1], '#ede0c1', 0.105, 0.12);
    for (const x of [-0.48, 0.48]) {
      for (const y of [-0.43, 0.43]) {
        features.push(...treeVolume([x, y], 0.28, features.length, project, cellRadiusMetres));
      }
    }
  } else if (symbol === 'play') {
    rectangle([-0.85, -0.78, 0.85, 0.78], '#c99157', 0.075, 0.11);
    rectangle([-0.76, -0.69, 0.03, 0.65], '#75b9ba', 0.11, 0.14);
    for (const x of [-0.7, -0.17]) {
      rectangle([x, -0.59, x + 0.07, -0.5], '#a15b43', 0.14, 1);
      rectangle([x, -0.22, x + 0.07, -0.13], '#a15b43', 0.14, 1);
    }
    rectangle([-0.7, -0.59, -0.1, -0.13], '#e39a4c', 0.48, 0.58);
    rectangle([-0.75, -0.64, -0.05, -0.08], '#d66348', 0.93, 1.1);
    // The descending slide is modelled as four low terraces below the platform.
    for (let step = 0; step < 4; step++) {
      const y = -0.13 + step * 0.17;
      rectangle([-0.6, y, -0.37, y + 0.17], '#f0ce6f', 0.14, 0.58 - step * 0.11);
    }
    for (const x of [0.19, 0.76]) {
      rectangle([x - 0.03, -0.36, x + 0.03, -0.29], '#4b5d68', 0.11, 0.91);
    }
    rectangle([0.16, -0.36, 0.79, -0.29], '#4b5d68', 0.91, 0.99);
    for (const x of [0.35, 0.62]) {
      rectangle([x - 0.02, -0.345, x + 0.02, -0.305], '#d3c7a5', 0.3, 0.91);
    }
    rectangle([0.33, -0.42, 0.64, -0.23], '#d86d51', 0.27, 0.3);
  } else if (symbol === 'temple') {
    rectangle([-0.6, -0.63, 0.6, 0.62], '#f3deb5', 0.075, 0.18);
    rectangle([-0.52, -0.55, 0.52, 0.54], '#dda06e', 0.18, 0.9);
    rectangle([-0.6, -0.63, 0.6, 0.62], '#eec484', 0.9, 1.01);
    for (let tier = 0; tier < 6; tier++) {
      const half = 0.46 - tier * 0.064;
      const base = 1.01 + tier * 0.105;
      rectangle([-half, -0.15 - half, half, -0.15 + half], '#d69a58', base, base + 0.105);
    }
    rectangle([-0.075, -0.22, 0.075, -0.08], '#f5d27f', 1.64, 1.86);
    rectangle([-0.31, 0.54, 0.31, 0.78], '#f3deb5', 0.075, 0.14);
  } else {
    const clubhouse = symbol === 'clubhouse';
    rectangle([-0.74, -0.61, 0.74, 0.64], '#b4a78a', 0.075, 0.16);
    rectangle([-0.65, -0.54, 0.65, 0.39], clubhouse ? '#dfc598' : '#a4b7cc', 0.16, 0.9);
    for (const x of [-0.51, 0, 0.51]) {
      rectangle([x - 0.16, 0.385, x + 0.16, 0.42], '#537d81', 0.29, 0.82);
    }
    rectangle([-0.76, -0.64, 0.76, 0.52], clubhouse ? '#925f49' : '#58718f', 0.9, 1.05);
    rectangle([-0.62, -0.52, 0.62, 0.32], clubhouse ? '#ae795c' : '#6e8ca1', 1.05, 1.16);
  }
  return features;
}
