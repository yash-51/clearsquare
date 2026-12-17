import type { Feature, Point as GeoPoint } from 'geojson';
import type { Point } from '@/lib/geometry';

export const canopyImages = ['oak-west', 'oak-south', 'oak-east', 'periwinkle', 'dandelion'] as const;
export const canopyAtlasPath = '/viewer/oak-and-wildflowers.webp';
export const canopyFrameSize = 256;
export const canopyPixelRatio = 2;
export const canopyReferenceZoom = 20;
export type CanopySprite = { image: (typeof canopyImages)[number]; scale: number };

export function canopySprite(
  point: Point,
  height: number,
  seed: number,
  flower?: 'periwinkle' | 'dandelion',
): Feature<GeoPoint, CanopySprite> {
  // MapLibre's Mercator zoom uses 512 logical pixels per world tile.
  const pixelsPerMetre =
    (512 * 2 ** canopyReferenceZoom) / (40_075_016.6856 * Math.cos((point[1] * Math.PI) / 180));
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: point },
    properties: {
      image: flower ?? canopyImages[seed % 3],
      scale: (height * pixelsPerMetre) / (canopyFrameSize / canopyPixelRatio),
    },
  };
}
