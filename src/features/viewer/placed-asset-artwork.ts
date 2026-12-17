import type { FeatureCollection, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';
import { entranceGateArtwork } from './entrance-gate-artwork';
import { canopySprite } from './tree-sprites';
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
    if (asset.kind === 'tree' || asset.kind === 'oak') {
      const oak = asset.kind === 'oak';
      addTree(
        planting,
        [asset.x, asset.y],
        (oak ? 2.6 : 2) * size,
        index,
        project,
        metresPerUnit,
        asset.id,
        oak ? 'broadleaf' : 'standard',
      );
      continue;
    }
    if (asset.kind === 'periwinkle' || asset.kind === 'dandelion') {
      const point: Point = [asset.x, asset.y];
      const before = planting.treeVolumes.features.length;
      addTree(planting, point, 0.62 * size, index, project, metresPerUnit, undefined, 'shrub');
      if (metresPerUnit > 0) {
        planting.treeSprites.features.push(canopySprite(project(point), 1.65 * asset.scale, index, asset.kind));
        for (const part of planting.treeVolumes.features.slice(before))
          part.properties = { ...part.properties, canopySprite: true };
      }
      continue;
    }
    if (asset.kind === 'shrub') {
      for (const [offset, width] of [
        [[-0.85, 0.14], 0.72],
        [[0.1, -0.24], 0.86],
        [[0.94, 0.25], 0.64],
      ] as [Point, number][]) {
        const localAngle = angle * (yAxis === 'down' ? 1 : -1);
        const [x, y] = offset;
        const point: Point = [
          asset.x + (x * Math.cos(localAngle) - y * Math.sin(localAngle)) * size,
          asset.y + (x * Math.sin(localAngle) + y * Math.cos(localAngle)) * size,
        ];
        addTree(planting, point, width * size, index, project, metresPerUnit, undefined, 'shrub');
      }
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
