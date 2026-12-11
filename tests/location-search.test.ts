import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coordinateQuery, locationQuerySchema } from '../src/features/maps/search-model';
import { createGooglePlacesClient } from '../src/features/maps/google-places';
import { GoogleConnectionError } from '../src/features/maps/google-session';

const place = {
  id: 'test-place',
  displayName: { text: 'Example site' },
  formattedAddress: 'Pune, Maharashtra',
  location: { latitude: 18.452715, longitude: 73.95347 },
  attributions: [{ provider: 'Example provider', providerUri: 'https://example.com/credits' }],
};
test('place search uses a fixed endpoint, narrow fields, explicit India settings and no result cache', async () => {
  let calls = 0,
    slots = 0;
  const client = createGooglePlacesClient({
    apiKey: 'private-key',
    fetcher: async (input, init) => {
      calls++;
      assert.equal(String(input), 'https://places.googleapis.com/v1/places:searchText');
      assert.equal(init?.method, 'POST');
      assert.equal(init?.cache, 'no-store');
      assert.equal(init?.redirect, 'error');
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('X-Goog-Api-Key'), 'private-key');
      assert.equal(
        headers.get('X-Goog-FieldMask'),
        'places.id,places.displayName,places.formattedAddress,places.location,places.attributions',
      );
      assert.deepEqual(JSON.parse(String(init?.body)), {
        textQuery: 'Example site Pune',
        pageSize: 5,
        languageCode: 'en',
        regionCode: 'IN',
        locationBias: { circle: { center: { latitude: 18.45, longitude: 73.95 }, radius: 25000 } },
      });
      return Response.json({ places: [place] });
    },
  });
  for (let i = 0; i < 2; i++) {
    const results = await client.search(
      'Example  site Pune',
      { latitude: 18.45, longitude: 73.95 },
      async () => {
        slots++;
      },
    );
    assert.deepEqual(results, [
      {
        id: 'test-place',
        name: 'Example site',
        address: 'Pune, Maharashtra',
        latitude: 18.452715,
        longitude: 73.95347,
        attributions: [{ name: 'Example provider', url: 'https://example.com/credits' }],
      },
    ]);
    assert.equal(JSON.stringify(results).includes('private-key'), false);
  }
  assert.equal(calls, 2);
  assert.equal(slots, 2);
});
test('coordinates and invalid queries avoid provider transport; a paused guard blocks requests', async () => {
  assert.deepEqual(coordinateQuery('18.452715, 73.953470'), {
    latitude: 18.452715,
    longitude: 73.95347,
  });
  assert.equal(coordinateQuery('Magical Foods, Pune'), null);
  assert.throws(() => coordinateQuery('99, 73'), /latitude/);
  assert.equal(locationQuerySchema.safeParse('  ').success, false);
  assert.equal(locationQuerySchema.safeParse('x'.repeat(201)).success, false);
  let calls = 0;
  const client = createGooglePlacesClient({
    apiKey: 'private',
    fetcher: async () => {
      calls++;
      return Response.json({});
    },
  });
  await assert.rejects(
    client.search('Pune', undefined, async () => {
      throw new GoogleConnectionError('quota');
    }),
    { code: 'quota' },
  );
  await assert.rejects(client.search('x', undefined, async () => {}));
  assert.equal(calls, 0);
});
test('empty searches, missing coordinates and unsafe provider links are handled without invented locations', async () => {
  const client = (data: unknown) =>
    createGooglePlacesClient({ apiKey: 'private', fetcher: async () => Response.json(data) });
  assert.deepEqual(await client({}).search('Pune', undefined, async () => {}), []);
  assert.deepEqual(
    await client({ places: [{ ...place, location: undefined }] }).search(
      'Pune',
      undefined,
      async () => {},
    ),
    [],
  );
  const results = await client({
    places: [
      { ...place, attributions: [{ provider: 'Provider', providerUri: 'javascript:alert(1)' }] },
    ],
  }).search('Pune', undefined, async () => {});
  assert.deepEqual(results[0].attributions, [{ name: 'Provider', url: undefined }]);
  await assert.rejects(
    client({ places: [{ ...place, location: { latitude: '18', longitude: 73 } }] }).search(
      'Pune',
      undefined,
      async () => {},
    ),
    { code: 'invalid_response' },
  );
});
test('denied, quota, oversized and network responses cannot leak Google keys or upstream error bodies', async () => {
  for (const [status, code] of [
    [403, 'denied'],
    [429, 'quota'],
    [500, 'unavailable'],
  ] as const) {
    const client = createGooglePlacesClient({
      apiKey: 'private-secret',
      fetcher: async () => new Response('private-secret upstream details', { status }),
    });
    await assert.rejects(
      client.search('Pune', undefined, async () => {}),
      (error: unknown) => {
        assert.ok(error instanceof GoogleConnectionError);
        assert.equal(error.code, code);
        assert.equal(error.message.includes('private-secret'), false);
        return true;
      },
    );
  }
  const oversized = createGooglePlacesClient({
    apiKey: 'private',
    fetcher: async () =>
      new Response('x'.repeat(131073), { headers: { 'Content-Type': 'application/json' } }),
  });
  await assert.rejects(
    oversized.search('Pune', undefined, async () => {}),
    { code: 'invalid_response' },
  );
  const network = createGooglePlacesClient({
    apiKey: 'private',
    fetcher: async () => {
      throw new Error('private-secret network URL');
    },
  });
  await assert.rejects(
    network.search('Pune', undefined, async () => {}),
    (error: unknown) => {
      assert.ok(error instanceof GoogleConnectionError);
      assert.equal(error.message.includes('private-secret'), false);
      return true;
    },
  );
});
