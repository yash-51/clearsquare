import type { Feature, FeatureCollection, Point as GeoPoint, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';
import { canopySprite, type CanopySprite } from './tree-sprites';

type CanopyStyle = 'standard' | 'broadleaf' | 'shrub';

const roadsidePrefix = 'roadside:';
export const roadsideTreeId = (index: number) => `${roadsidePrefix}${index}`;
export const roadsideTreeIndex = (id: string) =>
  id.startsWith(roadsidePrefix) ? id.slice(roadsidePrefix.length) : undefined;

export function canopy(center: Point, radius: number, variant: number, vertices = 32): Point[] {
  const ring = Array.from({ length: vertices }, (_, i): Point => {
    const angle = (i / vertices) * Math.PI * 2;
    const r =
      radius *
      (0.88 +
        Math.sin(angle * 7 + variant) * 0.065 +
        Math.cos(angle * 11 + variant) * 0.035 +
        Math.sin(angle * 3) * 0.025);
    return [center[0] + Math.cos(angle) * r, center[1] + Math.sin(angle) * r];
  });
  return [...ring, [...ring[0]]];
}
/** Original botanical artwork with clustered foliage and a consistent sun direction.
 * Ground-plane geometry follows map rotation and tilt without billboard distortion.
 */
function treeCrown(
  center: Point,
  radius: number,
  seed: number,
  project: (p: Point) => Point,
): Feature<Polygon>[] {
  const result: Feature<Polygon>[] = [];
  const add = (x: number, y: number, r: number, color: string, opacity = 1, shadow = false) =>
    result.push({
      type: 'Feature',
      properties: { color, opacity, shadow },
      geometry: {
        type: 'Polygon',
        coordinates: [
          canopy([center[0] + x * radius, center[1] + y * radius], radius * r, seed).map(project),
        ],
      },
    });
  add(0.3, 0.38, 1.07, '#14251b', 0.24, true);
  add(0.14, 0.18, 1, '#183e2a', 0.35, true);
  add(0, 0, 0.97, seed % 3 ? '#276343' : '#356940');
  const shades = ['#467b49', '#579454', '#639f59', '#3e824d', '#77aa61'];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.39996 + seed * 0.73;
    const d = i === 0 ? 0 : 0.42 + (i % 3) * 0.045;
    const x = Math.cos(angle) * d,
      y = Math.sin(angle) * d;
    add(x, y, 0.38 + (i % 3) * 0.065, shades[(i + seed) % shades.length]);
    add(x - 0.065, y - 0.08, 0.18 + (i % 2) * 0.07, '#9ac779', 0.42);
  }
  return result;
}

/** Scalloped foliage tiers and a slender trunk, scaled to the map's metres. */
export function treeVolume(
  center: Point,
  radius: number,
  seed: number,
  project: (point: Point) => Point,
  metresPerUnit: number,
  style: CanopyStyle = 'standard',
): Feature<Polygon>[] {
  const height = radius * metresPerUnit * (2.05 + (seed % 4) * 0.13);
  if (style !== 'standard') {
    const isShrub = style === 'shrub';
    const fullHeight = isShrub ? height * 0.72 : height;
    const parts: Feature<Polygon>[] = [];
    const add = (point: Point, width: number, base: number, top: number, color: string) => {
      parts.push({
        type: 'Feature',
        properties: { color, base: base * fullHeight, height: top * fullHeight },
        geometry: {
          type: 'Polygon',
          coordinates: [canopy(point, radius * width, seed, 16).map(project)],
        },
      });
    };
    if (!isShrub) add(center, 0.11, 0, 0.56, '#6c5138');
    for (let i = 0; i < 4; i++) {
      const angle = seed * 0.81 + (i * Math.PI * 2) / 3;
      const reach = i === 3 ? 0 : radius * 0.38;
      const point: Point = [
        center[0] + Math.cos(angle) * reach,
        center[1] + Math.sin(angle) * reach,
      ];
      const lift = i === 3 ? 0.14 : (i % 2) * 0.06;
      add(point, 0.55, isShrub ? 0 : 0.29 + lift, 0.62 + lift, '#376744');
      add(point, 0.5, 0.62 + lift, 0.78 + lift, ['#65954c', '#53894c', '#76a455', '#6d9a51'][i]);
      add(point, 0.31, 0.78 + lift, 0.86 + lift, '#89ae61');
    }
    return parts;
  }
  const shrub = height < 2.5;
  const tiers = [
    { width: 0.11, low: 0, high: 0.57, color: '#715740' },
    { width: 0.67, low: shrub ? 0.05 : 0.31, high: 0.56, color: '#355d39' },
    { width: 0.98, low: 0.46, high: 0.73, color: '#4c7f47' },
    { width: 0.79, low: 0.68, high: 0.9, color: '#689751' },
    { width: 0.53, low: 0.86, high: 1, color: '#83a85e' },
  ];
  return tiers.map(({ width, low, high, color }, index) => ({
    type: 'Feature',
    properties: { color, base: height * low, height: height * high },
    geometry: {
      type: 'Polygon',
      coordinates: [canopy(center, radius * width, seed + (index % 2), 16).map(project)],
    },
  }));
}

export function createTreeArtwork() {
  const trees: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const treeVolumes: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const treeSprites: FeatureCollection<GeoPoint, CanopySprite> = {
    type: 'FeatureCollection',
    features: [],
  };
  return { trees, treeVolumes, treeSprites };
}

export function addTree(
  artwork: ReturnType<typeof createTreeArtwork>,
  center: Point,
  radius: number,
  seed: number,
  project: (point: Point) => Point,
  metresPerUnit = 0,
  editorId?: string,
  style: CanopyStyle = 'standard',
) {
  const crown = treeCrown(center, radius, seed, project);
  const volumes =
    metresPerUnit > 0 ? treeVolume(center, radius, seed, project, metresPerUnit, style) : [];
  if (editorId)
    for (const part of [...crown, ...volumes]) part.properties = { ...part.properties, editorId };
  if (style === 'broadleaf' && metresPerUnit > 0) {
    const height = radius * metresPerUnit * (2.05 + (seed % 4) * 0.13);
    artwork.treeSprites.features.push(canopySprite(project(center), height, seed));
    for (const part of volumes) part.properties = { ...part.properties, canopySprite: true };
  }
  artwork.trees.features.push(...crown);
  artwork.treeVolumes.features.push(...volumes);
}
