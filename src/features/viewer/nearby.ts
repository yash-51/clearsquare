import type { Bounds } from '@/features/maps/preview-model';
import type { Point } from '@/lib/geometry';
import type { ViewerData } from './model';

export type ViewerNearbyPlace = ViewerData['nearby'][number];
export type NearbySelection = { id: string | null; request: number };
export type MappedNearbyPlace = ViewerNearbyPlace & { latitude: number; longitude: number };

export function hasNearbyPosition(place: ViewerNearbyPlace): place is MappedNearbyPlace {
  return (
    typeof place.latitude === 'number' &&
    Number.isFinite(place.latitude) &&
    typeof place.longitude === 'number' &&
    Number.isFinite(place.longitude) &&
    Math.abs(place.latitude) <= 85.05112878 &&
    Math.abs(place.longitude) <= 180
  );
}

/** Keep landmarks within the already authorised imagery session; never widen it implicitly. */
export function mappedNearbyPlaces(places: ViewerNearbyPlace[], bounds: Bounds) {
  return places
    .filter(hasNearbyPosition)
    .filter(
      (place) =>
        place.longitude >= bounds.west &&
        place.longitude <= bounds.east &&
        place.latitude >= bounds.south &&
        place.latitude <= bounds.north,
    );
}

export function nearbyDistance(place: ViewerNearbyPlace) {
  if (place.distance_value === null || !place.distance_unit) return null;
  return `${place.distance_value} ${place.distance_unit}`;
}

/** Always retain the site in the frame so a selected landmark has geographic context. */
export function nearbyBounds(
  site: [Point, Point],
  places: MappedNearbyPlace[],
  selected: string | null,
): [Point, Point] {
  const points = places.filter((place) => !selected || place.id === selected);
  return [
    [
      Math.min(site[0][0], ...points.map((p) => p.longitude)),
      Math.min(site[0][1], ...points.map((p) => p.latitude)),
    ],
    [
      Math.max(site[1][0], ...points.map((p) => p.longitude)),
      Math.max(site[1][1], ...points.map((p) => p.latitude)),
    ],
  ];
}
