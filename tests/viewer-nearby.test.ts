import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasNearbyPosition,
  mappedNearbyPlaces,
  nearbyBounds,
  nearbyDistance,
  type ViewerNearbyPlace,
} from '../src/features/viewer/nearby';

const place: ViewerNearbyPlace = {
  id: 'food',
  name: 'Example landmark',
  description: '',
  category: 'food',
  latitude: 18.46,
  longitude: 73.95,
  distance_value: null,
  distance_unit: null,
  distance_basis: null,
};
const bounds = { west: 73.9, east: 74, south: 18.4, north: 18.5 };

test('nearby pins require a complete finite location inside the authorised viewing area', () => {
  const missing = { ...place, id: 'missing', latitude: null };
  const invalid = { ...place, id: 'invalid', longitude: NaN };
  const outside = { ...place, id: 'outside', longitude: 74.2 };
  assert.equal(hasNearbyPosition(missing), false);
  assert.equal(hasNearbyPosition(invalid), false);
  assert.equal(hasNearbyPosition({ ...place, latitude: 90 }), false);
  assert.equal(hasNearbyPosition({ ...place, latitude: 0, longitude: 0 }), true);
  assert.deepEqual(mappedNearbyPlaces([missing, invalid, outside, place], bounds), [place]);
});

test('nearby framing retains the site and uses only the selected landmark when requested', () => {
  const site: [[number, number], [number, number]] = [
    [73.94, 18.44],
    [73.95, 18.45],
  ];
  const north = { ...place, latitude: 18.49, longitude: 73.96 };
  const south = { ...north, id: 'school', latitude: 18.41, longitude: 73.91 };
  assert.deepEqual(nearbyBounds(site, [north, south], null), [
    [73.91, 18.41],
    [73.96, 18.49],
  ]);
  assert.deepEqual(nearbyBounds(site, [north, south], 'food'), [
    [73.94, 18.44],
    [73.96, 18.49],
  ]);
  assert.deepEqual(nearbyBounds(site, [], null), site);
});

test('buyer distance labels show only the supplied distance and unit without changing the stored basis', () => {
  assert.equal(nearbyDistance(place), null);
  assert.equal(
    nearbyDistance({ ...place, distance_value: 0, distance_unit: 'm', distance_basis: 'road' }),
    '0 m',
  );
  assert.equal(
    nearbyDistance({
      ...place,
      distance_value: 2.5,
      distance_unit: 'km',
      distance_basis: 'developer_estimate',
    }),
    '2.5 km',
  );
  const verified = {
    ...place,
    distance_value: 2.5,
    distance_unit: 'km' as const,
    distance_basis: 'road' as const,
  };
  assert.equal(nearbyDistance(verified), '2.5 km');
  assert.equal(verified.distance_basis, 'road');
});
