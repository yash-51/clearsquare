import { z } from 'zod';

export const MIN_PREVIEW_ZOOM = 11;
export const MAX_PREVIEW_ZOOM = 21;
export const PREVIEW_SESSION_MINUTES = 60;
export const PREVIEW_SESSION_MS = PREVIEW_SESSION_MINUTES * 60_000;
export const PREVIEW_CLOCK_SKEW_MS = 60_000;
export const PREVIEW_RADIUS_KM = 25;
// Includes complete base-zoom tiles at the supported focus latitudes, up to ±75°.
export const MAX_PREVIEW_SPAN_DEGREES = 3;
export type Bounds = { west: number; south: number; east: number; north: number };
export type ZoomRect = Bounds & { maxZoom: number };
export const boundsSchema = z
  .object({
    west: z.number().finite().min(-180).max(180),
    east: z.number().finite().min(-180).max(180),
    south: z.number().finite().min(-90).max(90),
    north: z.number().finite().min(-90).max(90),
  })
  .refine((b) => b.west < b.east && b.south < b.north);
export const focusSchema = z.object({
  latitude: z.coerce.number().finite().min(-75).max(75),
  longitude: z.coerce.number().finite().min(-179.9).max(179.9),
});
export { budgetSchema, type PreviewBudget } from './usage-model';
import type { PreviewBudget } from './usage-model';
export type SatellitePreview = {
  publicId?: string;
  editionId?: string;
  capability: string;
  bounds: Bounds;
  center: [number, number];
  maxZoom: number;
  tileSize: number;
  copyright: string;
  expiresAt: number;
};
export type SatelliteState = {
  status: 'idle' | 'error' | 'success';
  message: string;
  preview?: SatellitePreview;
  budget?: PreviewBudget;
};

function tileX(longitude: number, zoom: number) {
  return ((longitude + 180) / 360) * 2 ** zoom;
}
function tileY(latitude: number, zoom: number) {
  const radians = (latitude * Math.PI) / 180;
  return ((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * 2 ** zoom;
}
function latitudeAt(y: number, zoom: number) {
  return (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** zoom))) * 180) / Math.PI;
}
export function tileBounds(z: number, x: number, y: number): Bounds {
  return {
    west: (x / 2 ** z) * 360 - 180,
    east: ((x + 1) / 2 ** z) * 360 - 180,
    north: latitudeAt(y, z),
    south: latitudeAt(y + 1, z),
  };
}
/** City and surrounding roads, rounded to complete base-zoom tiles for attribution coverage. */
export function previewBounds(latitude: number, longitude: number): Bounds {
  focusSchema.parse({ latitude, longitude });
  const latitudeRadius = ((PREVIEW_RADIUS_KM / 6371.0088) * 180) / Math.PI;
  const longitudeRadius = latitudeRadius / Math.cos((latitude * Math.PI) / 180);
  const x1 = Math.floor(tileX(Math.max(-180, longitude - longitudeRadius), MIN_PREVIEW_ZOOM));
  const x2 = Math.ceil(tileX(Math.min(180, longitude + longitudeRadius), MIN_PREVIEW_ZOOM)) - 1;
  const y1 = Math.floor(tileY(latitude + latitudeRadius, MIN_PREVIEW_ZOOM));
  const y2 = Math.ceil(tileY(latitude - latitudeRadius, MIN_PREVIEW_ZOOM)) - 1;
  const nw = tileBounds(MIN_PREVIEW_ZOOM, x1, y1),
    se = tileBounds(MIN_PREVIEW_ZOOM, x2, y2);
  return { west: nw.west, north: nw.north, east: se.east, south: se.south };
}
export function isAllowedTile(bounds: Bounds, maxZoom: number, z: number, x: number, y: number) {
  if (
    ![z, x, y].every(Number.isSafeInteger) ||
    z < MIN_PREVIEW_ZOOM ||
    z > maxZoom ||
    x < 0 ||
    y < 0 ||
    x >= 2 ** z ||
    y >= 2 ** z
  )
    return false;
  const tile = tileBounds(z, x, y),
    tolerance = 1e-10;
  return (
    tile.west >= bounds.west - tolerance &&
    tile.east <= bounds.east + tolerance &&
    tile.north <= bounds.north + tolerance &&
    tile.south >= bounds.south - tolerance
  );
}

/** Highest zoom whose coverage rectangles fully cover the permitted viewing area.
 * Overlapping global/detail rectangles must not incorrectly reduce a covered region's zoom.
 */
export function coveredZoom(bounds: Bounds, rectangles: ZoomRect[]): number | null {
  for (let zoom = MAX_PREVIEW_ZOOM; zoom >= MIN_PREVIEW_ZOOM; zoom--) {
    const rects = rectangles
      .filter((r) => r.maxZoom >= zoom)
      .map((r) => ({
        west: Math.max(bounds.west, r.west),
        east: Math.min(bounds.east, r.east),
        south: Math.max(bounds.south, r.south),
        north: Math.min(bounds.north, r.north),
      }))
      .filter((r) => r.west < r.east && r.south < r.north);
    const xs = [
      ...new Set([bounds.west, bounds.east, ...rects.flatMap((r) => [r.west, r.east])]),
    ].sort((a, b) => a - b);
    const complete = xs.slice(0, -1).every((x, i) => {
      const middle = (x + xs[i + 1]) / 2;
      const intervals = rects
        .filter((r) => r.west <= middle && r.east >= middle)
        .sort((a, b) => a.south - b.south);
      let north = bounds.south;
      for (const r of intervals) {
        if (r.south > north + 1e-10) return false;
        north = Math.max(north, r.north);
      }
      return north >= bounds.north - 1e-10;
    });
    if (complete) return zoom;
  }
  return null;
}
