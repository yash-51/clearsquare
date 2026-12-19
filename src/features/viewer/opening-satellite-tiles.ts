import type { Map as MapLibreMap } from 'maplibre-gl';
import { isAllowedTile, type SatellitePreview } from '@/features/maps/preview-model';
import type { Point } from '@/lib/geometry';

export function openingSatelliteTiles(
  map: MapLibreMap,
  siteBounds: [Point, Point],
  preview: SatellitePreview,
) {
  const z = Math.min(preview.maxZoom, Math.round(map.getZoom() + Math.log2(512 / preview.tileSize)));
  const size = 2 ** z;
  const view = map.getBounds();
  const west = Math.max(siteBounds[0][0], view.getWest());
  const east = Math.min(siteBounds[1][0], view.getEast());
  const south = Math.max(siteBounds[0][1], view.getSouth());
  const north = Math.min(siteBounds[1][1], view.getNorth());
  if (west >= east || south >= north) return [];

  const x = (lng: number) => ((lng + 180) / 360) * size;
  const y = (lat: number) =>
    ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * size;
  const keys: string[] = [];
  for (let col = Math.floor(x(west)); col < Math.ceil(x(east)); col++) {
    for (let row = Math.floor(y(north)); row < Math.ceil(y(south)); row++) {
      if (isAllowedTile(preview.bounds, preview.maxZoom, z, col, row))
        keys.push(`${z}/${col}/${row}`);
    }
  }
  return keys;
}
