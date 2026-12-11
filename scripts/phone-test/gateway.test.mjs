import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticated, permittedRequest } from './gateway.mjs';

const project = '82d4e9cc-b7f7-4c82-813b-02876a139d5b';
const base = `/p/${project}`;
test('buyer route, inventory, assets and bounded map routes are permitted with intended methods', () => {
  for (const path of [
    base,
    `${base}?plot=abc`,
    `${base}/inventory`,
    `${base}/assets/${project}`,
    `${base}/map/tiles/19/1/2`,
    '/_next/static/chunks/app/p/%5BpublicId%5D/page.js',
  ]) {
    assert.equal(permittedRequest(path, 'GET', project), true, path);
  }
  for (const path of [base, `${base}/map/session`, `${base}/map/credits`])
    assert.equal(permittedRequest(path, 'POST', project), true, path);
  assert.equal(permittedRequest(`${base}/map/session`, 'GET', project), false);
});
test('administration, credentials, other projects, traversal and source maps stay outside the gateway', () => {
  for (const path of [
    '/login',
    '/dashboard/projects',
    '/.env.local',
    '/api/internal/enquiry-notifications',
    '/__nextjs_original-stack-frames',
    '/_next/static/../../.env.local',
    '/_next/static/%2e%2e/secret',
    '/_next/static/%252e%252e/secret',
    '/_next/static/a%5cb',
    '/_next/static/a.map',
    '//example.com',
    '/p/invalid',
    '/%zz',
    `${base}/other`,
    `${base}/map/tiles/123456789/1/2`,
  ])
    assert.equal(permittedRequest(path, 'GET', project), false, path);
  assert.equal(permittedRequest('/p/92d4e9cc-b7f7-4c82-813b-02876a139d5b', 'GET', project), false);
  assert.equal(permittedRequest(base, 'DELETE', project), false);
  assert.equal(permittedRequest('/_next/static/a.js', 'POST', project), false);
});
test('the gateway requires its own exact credentials', () => {
  const header = (text) => `Basic ${Buffer.from(text).toString('base64')}`;
  assert.equal(
    authenticated(header('tester:correct-temporary-secret'), 'correct-temporary-secret'),
    true,
  );
  for (const candidate of [
    undefined,
    '',
    'Bearer anything',
    'Basic !!!',
    header('owner:correct-temporary-secret'),
    header('tester:wrong'),
  ])
    assert.equal(authenticated(candidate, 'correct-temporary-secret'), false);
});
