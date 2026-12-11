import { focusSchema, type SatellitePreview } from './preview-model';

export function canReusePreview(
  preview: SatellitePreview | undefined,
  longitude: number,
  latitude: number,
  now = Date.now(),
) {
  if (
    !preview ||
    preview.expiresAt <= now + 60_000 ||
    !focusSchema.safeParse({ longitude, latitude }).success
  )
    return false;
  const b = preview.bounds;
  return longitude > b.west && longitude < b.east && latitude > b.south && latitude < b.north;
}
