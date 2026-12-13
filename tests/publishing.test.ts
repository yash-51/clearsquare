import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameRequestOrigin } from '../src/features/publishing/request-origin';
import { buyerShareUrl, buyerViewShareUrl } from '../src/features/publishing/buyer-share-url';
import { publicSnapshotSchema } from '../src/features/publishing/model';
import { layoutDecorationSchema } from '../src/features/viewer/layout-decoration';

test('public editions retain supported decorations and tolerate incompatible optional artwork', () => {
  const publishedDecoration = publicSnapshotSchema.shape.data.shape.layoutDecoration;
  const decoration = {
    automaticTrees: true,
    roadsideTreeEdits: { 4: 0, 5: 1.5 },
    roadLabels: [{
      id: 'e31d1c9d-a1b5-4cce-aa5e-1f95b1f25826',
      roadKey: 'internal-road',
      text: '18 FT',
      points: [[10, 10], [60, 10]],
    }],
    placed: [{
      id: 'dd84e0c6-502f-4cbb-918c-ae679913792a',
      treeRowId: 'b63a21a3-d8a7-4429-8b4b-45eb365c7f89',
      kind: 'tree',
      x: 25, y: 45, rotation: 0, scale: 1,
    }],
  };
  const newer = { ...decoration, futureArtwork: [] };
  assert.deepEqual(publishedDecoration.parse(newer), decoration);
  assert.equal(layoutDecorationSchema.safeParse(newer).success, false);
  assert.equal(publishedDecoration.parse({ ...decoration, placed: null }), undefined);
});

test('new buyer links and QR destinations use ClearSquare even when auth uses the old hostname', () => {
  const previous = { app: process.env.APP_URL, buyer: process.env.BUYER_SITE_URL };
  try {
    process.env.APP_URL = 'https://apexplot-staging-apex-plot.vercel.app';
    delete process.env.BUYER_SITE_URL;
    assert.equal(buyerShareUrl('project-id'), 'https://clearsquare.in/p/project-id');
    process.env.BUYER_SITE_URL = 'https://buyers.example.test';
    assert.equal(buyerShareUrl('project-id'), 'https://buyers.example.test/p/project-id');
  } finally {
    if (previous.app === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous.app;
    if (previous.buyer === undefined) delete process.env.BUYER_SITE_URL;
    else process.env.BUYER_SITE_URL = previous.buyer;
  }
});

test('sharing an old buyer URL preserves the selected plot on the canonical public route', () => {
  assert.equal(
    buyerViewShareUrl(
      'project-id',
      'https://apexplot-staging-apex-plot.vercel.app/p/project-id?plot=plot-106#details',
    ),
    'https://clearsquare.in/p/project-id?plot=plot-106#details',
  );
  assert.equal(
    buyerShareUrl('project-id', 'https://apexplot-staging-apex-plot.vercel.app'),
    'https://apexplot-staging-apex-plot.vercel.app/p/project-id',
  );
});

test('QR destinations reject local, insecure and credential-bearing origins', () => {
  for (const origin of [
    '',
    'not a URL',
    'http://clearsquare.in',
    'https://localhost',
    'https://127.0.0.1',
    'https://[::1]',
    'https://user:password@clearsquare.in',
  ])
    assert.equal(buyerShareUrl('project-id', origin), null);
});

test('public map origin checks use the external host, reject cross-site and missing origins', () => {
  const request = (origin: string | null, host = 'localhost:3001') => ({
    headers: new Headers({ ...(origin ? { origin } : {}), host }),
  });
  assert.equal(sameRequestOrigin(request('http://localhost:3001')), true);
  assert.equal(sameRequestOrigin(request('http://localhost:3002')), false);
  assert.equal(sameRequestOrigin(request('https://app.example.test', 'app.example.test')), true);
  for (const origin of [
    null,
    'null',
    'https://evil.test',
    'http://localhost:3001.evil.test',
    'http://name:password@localhost:3001',
    'http://localhost:3001/path',
  ])
    assert.equal(sameRequestOrigin(request(origin)), false);
});
