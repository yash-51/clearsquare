import type { FeatureCollection, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';
import { entranceGateArtwork } from './entrance-gate-artwork';
import { addTree, createTreeArtwork } from './tree-artwork';
import type { PlacedLayoutAsset } from './layout-decoration';

export function placedAssetArtwork(
  assets: PlacedLayoutAsset[],
  project: (point: Point) => Point,
  metresPerUnit: number,
  yAxis: 'up' | 'down',
) {
  const ground: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const volumes: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const planting = createTreeArtwork();
  for (const [index, asset] of assets.entries()) {
    const size = asset.scale / metresPerUnit;
    if (!Number.isFinite(size)) continue;
    const angle = (asset.rotation * Math.PI) / 180;
    const projectAsset = ([x, y]: Point) =>
      project([
        asset.x + (x * Math.cos(angle) - y * Math.sin(angle)) * size,
        asset.y + (x * Math.sin(angle) + y * Math.cos(angle)) * size * (yAxis === 'down' ? 1 : -1),
      ]);
    if (asset.kind === 'tree') {
      addTree(planting, [asset.x, asset.y], 2 * size, index, project, metresPerUnit, asset.id);
      continue;
    }
    if (asset.kind === 'gate') {
      const gate = entranceGateArtwork(projectAsset);
      ground.features.push(...gate.paving.features);
      volumes.features.push(
        ...gate.structure.features.map((part) => ({
          ...part,
          properties: {
            ...part.properties,
            base: Number(part.properties?.base) * asset.scale,
            height: Number(part.properties?.height) * asset.scale,
          },
        })),
      );
      continue;
    }
    for (const [x, width, base, height, color] of [
      [0, 0.16, 0, 2.2, '#5a4835'],
      [0, 1.15, 1.25, 2.25, '#dfc286'],
    ] as const) {
      const ring: Point[] = [
        [x - 0.12, -width],
        [x + 0.12, -width],
        [x + 0.12, width],
        [x - 0.12, width],
        [x - 0.12, -width],
      ];
      volumes.features.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [ring.map(projectAsset)] },
        properties: { color, base: base * asset.scale, height: height * asset.scale },
      });
    }
  }
  return { ground, volumes, planting };
}
