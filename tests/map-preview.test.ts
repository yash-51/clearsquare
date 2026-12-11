import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coveredZoom,
  previewBounds,
  isAllowedTile,
  tileBounds,
  MIN_PREVIEW_ZOOM,
  MAX_PREVIEW_SPAN_DEGREES,
} from '../src/features/maps/preview-model';
import { signPreviewClaim, verifyPreviewClaim } from '../src/features/maps/preview-capability';
import {
  createGoogleSessionClient,
  GoogleConnectionError,
} from '../src/features/maps/google-session';
import { createGoogleImageryClient } from '../src/features/maps/google-imagery';

const user = '00000000-0000-4000-8000-000000000001';
const now = Date.now();
const bounds = previewBounds(18.45, 73.95);

test('map allowance rejects tampering, other users, expiry, key rotation and broad extents', () => {
  const claim = { userId: user, bounds, maxZoom: 20, expiresAt: now + 600_000 };
  const token = signPreviewClaim(claim, 'private-test-key');
  assert.deepEqual(verifyPreviewClaim(token, user, 'private-test-key', now), claim);
  assert.equal(verifyPreviewClaim(token, user, 'rotated-key', now), null);
  assert.equal(verifyPreviewClaim(token, user.replace(/1$/, '2'), 'private-test-key', now), null);
  assert.equal(verifyPreviewClaim(token, user, 'private-test-key', now + 600_000), null);
  const replacement = Buffer.from(JSON.stringify({ ...claim, maxZoom: 21 })).toString('base64url');
  assert.equal(
    verifyPreviewClaim(`${replacement}.${token.split('.')[1]}`, user, 'private-test-key', now),
    null,
  );
  assert.equal(verifyPreviewClaim('x'.repeat(3000), user, 'private-test-key', now), null);
  assert.equal(
    verifyPreviewClaim(
      signPreviewClaim(
        { ...claim, bounds: { west: 0, east: 100, south: 0, north: 50 } },
        'private-test-key',
      ),
      user,
      'private-test-key',
      now,
    ),
    null,
  );
});

test('city viewing areas allow only finite in-region tiles and bounded zooms', () => {
  const z = 18,
    x = Math.floor(((73.95 + 180) / 360) * 2 ** z),
    lat = (18.45 * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * 2 ** z);
  assert.ok(isAllowedTile(bounds, 21, z, x, y));
  assert.equal(isAllowedTile(bounds, 21, z, 0, 0), false);
  assert.equal(isAllowedTile(bounds, 21, 22, x * 16, y * 16), false);
  assert.equal(isAllowedTile(bounds, 21, MIN_PREVIEW_ZOOM - 1, 0, 0), false);
  assert.equal(isAllowedTile(bounds, 21, z, NaN, y), false);
  assert.equal(isAllowedTile(bounds, 21, z, 2 ** z, y), false);
  assert.equal(isAllowedTile(bounds, 21, z, x + 0.5, y), false);
  assert.ok(bounds.east - bounds.west < MAX_PREVIEW_SPAN_DEGREES);
  assert.ok(bounds.north - bounds.south < MAX_PREVIEW_SPAN_DEGREES);
  const square = tileBounds(16, 100, 100);
  assert.ok(isAllowedTile(square, 16, 16, 100, 100));
  assert.equal(isAllowedTile(square, 16, 16, 99, 100), false);
});

test('exploration covers the city at lower zoom and stays valid near supported world edges', () => {
  // Pune city centre is well beyond the old site-sized preview around Uruli Dewachi.
  const zoom = MIN_PREVIEW_ZOOM;
  const x = Math.floor(((73.8567 + 180) / 360) * 2 ** zoom);
  const latitude = (18.5204 * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2) * 2 ** zoom);
  assert.ok(isAllowedTile(bounds, 20, zoom, x, y));
  assert.ok(bounds.west < 73.95 - 0.22 && bounds.east > 73.95 + 0.22);
  assert.ok(bounds.south < 18.45 - 0.22 && bounds.north > 18.45 + 0.22);
  for (const lat of [-75, 0, 75])
    for (const lng of [-179.9, 0, 179.9]) {
      const extent = previewBounds(lat, lng);
      const claim = { userId: user, bounds: extent, maxZoom: 20, expiresAt: now + 600_000 };
      assert.ok(extent.west >= -180 && extent.east <= 180);
      assert.deepEqual(
        verifyPreviewClaim(
          signPreviewClaim(claim, 'private-test-key'),
          user,
          'private-test-key',
          now,
        ),
        claim,
      );
    }
});

test('coverage combines detail regions without mistaking overlaps or gaps for full coverage', () => {
  const area = { west: 0, east: 2, south: 0, north: 2 };
  const baseline = { ...area, maxZoom: 18 };
  assert.equal(
    coveredZoom(area, [baseline, { west: 0, east: 1, south: 0, north: 2, maxZoom: 21 }]),
    18,
  );
  assert.equal(
    coveredZoom(area, [
      baseline,
      { west: 0, east: 1, south: 0, north: 2, maxZoom: 20 },
      { west: 1, east: 2, south: 0, north: 2, maxZoom: 20 },
    ]),
    20,
  );
  assert.equal(
    coveredZoom(area, [
      { west: 0, east: 2, south: 0, north: 0.99, maxZoom: 21 },
      { west: 0, east: 2, south: 1, north: 2, maxZoom: 21 },
    ]),
    null,
  );
  assert.equal(coveredZoom(area, []), null);
});

function clients(fetcher: typeof fetch) {
  const sessions = createGoogleSessionClient({
    apiKey: 'private-key',
    fetcher: async () =>
      Response.json({
        session: 'provider-session-secret',
        expiry: String(Math.floor(now / 1000) + 3600),
        tileWidth: 256,
        tileHeight: 256,
        imageFormat: 'png',
      }),
  });
  return createGoogleImageryClient({ apiKey: 'private-key', sessions, fetcher });
}

test('imagery metadata uses the official viewport endpoint and validates provider credits', async () => {
  let reservations = 0;
  const client = clients(async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://tile.googleapis.com');
    assert.equal(url.pathname, '/tile/v1/viewport');
    assert.equal(url.searchParams.get('zoom'), String(MIN_PREVIEW_ZOOM));
    assert.equal(Number(url.searchParams.get('west')), bounds.west);
    assert.equal(url.searchParams.get('session'), 'provider-session-secret');
    assert.equal(init?.cache, 'no-store');
    assert.equal(init?.redirect, 'error');
    return Response.json({
      copyright: 'Map data © example provider',
      maxZoomRects: [{ ...bounds, maxZoom: 20 }],
    });
  });
  const result = await client.viewport(bounds, MIN_PREVIEW_ZOOM, async () => {
    reservations++;
  });
  assert.equal(reservations, 1);
  assert.equal(result.copyright, 'Map data © example provider');
  await assert.rejects(
    clients(async () => Response.json({ copyright: '', maxZoomRects: [] })).viewport(
      bounds,
      18,
      async () => {},
    ),
    { code: 'invalid_response' },
  );
});

test('paused request guard prevents imagery fetch and retries reserve a separate slot', async () => {
  let calls = 0,
    reservations = 0;
  const client = clients(async () => {
    calls++;
    if (calls === 1) return new Response(null, { status: 400 });
    return new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]), {
      headers: { 'content-type': 'image/png' },
    });
  });
  await assert.rejects(
    client.tile(16, 10, 10, async () => {
      throw new GoogleConnectionError('quota');
    }),
    { code: 'quota' },
  );
  assert.equal(calls, 0);
  const result = await client.tile(16, 10, 10, async () => {
    reservations++;
  });
  assert.equal(result.contentType, 'image/png');
  assert.equal(calls, 2);
  assert.equal(reservations, 2);
});

test('tile transport rejects error documents, wrong image signatures and oversized images', async () => {
  for (const response of [
    new Response('<html>error</html>', { headers: { 'content-type': 'text/html' } }),
    new Response('not-a-png', { headers: { 'content-type': 'image/png' } }),
    new Response(new Uint8Array(2 * 1024 * 1024 + 1), {
      headers: { 'content-type': 'image/jpeg' },
    }),
  ]) {
    await assert.rejects(
      clients(async () => response).tile(16, 10, 10, async () => {}),
      { code: 'invalid_response' },
    );
  }
});
