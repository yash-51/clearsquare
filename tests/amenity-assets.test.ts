import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmenityAssets } from '../src/features/viewer/amenity-assets';
import { insideRing } from '../src/features/viewer/landscape-geometry';
import type { ViewerData } from '../src/features/viewer/model';
import type { Point } from '../src/lib/geometry';

const names = ['Beautiful Garden', 'Children Play Area', 'Clubhouse', 'Dedicated Temple'];
const amenities: ViewerData['amenities'] = names.map((name, index) => ({
  id: `facility-${index}`,
  name,
  description: '',
  status: 'proposed',
}));
const ring: Point[] = [
  [0, 0],
  [120, 0],
  [120, 200],
  [0, 200],
  [0, 0],
];
const fixture = {
  amenities,
  coordinates: { unit: 'pdf_points', yAxis: 'down' },
  features: [{ key: 'space', label: 'Amenity space', kind: 'amenity', ring }],
} as const;
const data = {
  ...fixture,
  amenities,
  features: [...fixture.features].map((feature) => ({ ...feature, ring })),
} as Pick<ViewerData, 'amenities' | 'features' | 'coordinates'>;

test('illustrative facilities preserve proposed status, stay inside the amenity boundary and do not mutate source geometry', () => {
  const original = JSON.stringify(data);
  const artwork = createAmenityAssets(data, (p) => p);
  assert.equal(artwork.assets.length, 4);
  assert.deepEqual(
    artwork.assets.map((asset) => asset.status),
    Array(4).fill('proposed'),
  );
  assert.deepEqual(
    new Set(artwork.assets.map((asset) => asset.symbol)),
    new Set(['garden', 'play', 'clubhouse', 'temple']),
  );
  assert.ok(artwork.shapes.features.length > 20);
  for (const feature of artwork.shapes.features) {
    assert.ok(feature.geometry.coordinates[0].every((point) => insideRing(point as Point, ring)));
    assert.deepEqual(feature.geometry.coordinates[0][0], feature.geometry.coordinates[0].at(-1));
  }
  assert.equal(JSON.stringify(data), original);
  assert.deepEqual(
    createAmenityAssets({ ...data, amenities: [...amenities].reverse() }, (p) => p),
    artwork,
  );
});

test('artwork supports both source y conventions and projection, with bounded facility counts', () => {
  for (const yAxis of ['up', 'down'] as const) {
    const artwork = createAmenityAssets(
      {
        ...data,
        coordinates: { ...data.coordinates, yAxis },
        amenities: Array.from({ length: 100 }, (_, i) => ({ ...amenities[0], id: `id-${i}` })),
      },
      ([x, y]) => [x + 1000, y - 2000],
    );
    assert.equal(artwork.assets.length, 12);
    assert.ok(
      artwork.shapes.features.every((feature) =>
        feature.geometry.coordinates[0].every(([x, y]) => insideRing([x - 1000, y + 2000], ring)),
      ),
    );
  }
  assert.equal(createAmenityAssets({ ...data, features: [] }, (p) => p).assets.length, 0);
  assert.equal(createAmenityAssets({ ...data, amenities: [] }, (p) => p).shapes.features.length, 0);
});

test('concave amenity areas never receive artwork across a notch or on adjacent roads', () => {
  const concave: Point[] = [
    [0, 0],
    [120, 0],
    [120, 200],
    [80, 200],
    [80, 40],
    [40, 40],
    [40, 200],
    [0, 200],
    [0, 0],
  ];
  const artwork = createAmenityAssets(
    {
      ...data,
      features: [
        { ...data.features[0], ring: concave },
        { key: 'road', label: 'Road', kind: 'road', ring },
      ],
    },
    (p) => p,
  );
  for (const feature of artwork.shapes.features) {
    assert.ok(
      feature.geometry.coordinates[0].every((point) => insideRing(point as Point, concave)),
    );
  }
  assert.equal(
    createAmenityAssets(
      { ...data, features: [{ key: 'road', label: 'Road', kind: 'road', ring }] },
      (p) => p,
    ).assets.length,
    0,
  );
});

test('raised facilities share the flat arrangement and every solid stays in its cell area', () => {
  const flat = createAmenityAssets(data, (p) => p);
  const raised = createAmenityAssets(data, (p) => p, 0.18);
  assert.deepEqual(raised.shapes, flat.shapes);
  assert.deepEqual(raised.assets, flat.assets);
  assert.deepEqual(
    new Set(raised.volumes.features.map(({ properties }) => properties?.amenityId)),
    new Set(raised.assets.map(({ id }) => id)),
  );
  for (const { geometry, properties } of raised.volumes.features) {
    assert.ok(geometry.coordinates[0].every((point) => insideRing(point as Point, ring)));
    assert.ok(properties);
    assert.ok(Number.isFinite(properties.height));
    assert.ok(properties.height > properties.base && properties.base >= 0);
  }
});
