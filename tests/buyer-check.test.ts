import assert from 'node:assert/strict';
import { test } from 'node:test';
import { probeBuyerPage } from '../src/features/operations/buyer-check';
import { usageLevel } from '../src/features/operations/usage-model';

const edition = '4a67b36d-da53-4c66-9bb6-853a1d5da658';
const buyer = 'https://clearsquare.test/p/432fdf89-d931-4978-8927-b918c4529d74';
const plot = {
  id: 'ee80ca21-4843-4382-99ba-489dbb513076',
  status: 'available',
  inventory_updated_at: null,
  price_updated_at: null,
  price: null,
};
const page = (count = 1, id = edition) =>
  new Response(`<main data-buyer-edition="${id}" data-buyer-plots="${count}"></main>`);
const inventory = (plots = [plot]) =>
  Response.json({ checked_at: new Date().toISOString(), plots });

test('buyer probe uses the public URL and inventory without cookies or following sign-in redirects', async () => {
  const urls: string[] = [];
  const result = await probeBuyerPage(buyer, edition, async (url, options) => {
    urls.push(String(url));
    assert.equal(options?.credentials, 'omit');
    assert.equal(options?.redirect, 'manual');
    assert.equal(options?.cache, 'no-store');
    return urls.length === 1 ? page() : inventory();
  });
  assert.deepEqual(urls, [buyer, `${buyer}/inventory?edition=${edition}`]);
  assert.equal(result.link.result, 'ok');
  assert.equal(result.inventory?.result, 'ok');

  let attempted = 0;
  const protectedLink = await probeBuyerPage(buyer, edition, async () => {
    attempted += 1;
    return Response.redirect('https://vercel.com/sso?url=example', 307);
  });
  assert.equal(attempted, 1);
  assert.equal(protectedLink.link.result, 'protected');
  assert.equal(protectedLink.inventory, null);
});

test('buyer probe identifies mismatched editions, incomplete inventory and unavailable routes', async () => {
  const run = (html: Response, json: Response) =>
    probeBuyerPage(buyer, edition, async (url) => (String(url) === buyer ? html : json));
  assert.equal((await run(page(1, 'previous-edition'), inventory())).link.result, 'unexpected');
  assert.equal((await run(page(2), inventory())).inventory?.result, 'unexpected');
  assert.equal((await run(page(2), inventory([plot, plot]))).inventory?.result, 'unexpected');
  assert.equal(
    (await run(page(), new Response('<html>Login</html>'))).inventory?.result,
    'unexpected',
  );
  assert.equal(
    (await run(page(), new Response(null, { status: 403 }))).inventory?.result,
    'protected',
  );

  const failed = await run(
    new Response(null, { status: 503 }),
    new Response(null, { status: 503 }),
  );
  assert.equal(failed.link.result, 'unavailable');
  assert.equal(failed.inventory?.result, 'unavailable');
  assert.equal(
    (await run(new Response(null, { status: 404 }), inventory())).link.result,
    'missing',
  );
});

test('usage alerts start at 80% and distinguish exhausted limits', () => {
  assert.equal(usageLevel(559, 700), 'within');
  assert.equal(usageLevel(560, 700), 'near');
  assert.equal(usageLevel(700, 700), 'reached');
  assert.equal(usageLevel(770, 700), 'reached');
});

test('local rollout probes recognise legacy public viewers and still validate inventory', async () => {
  const fetcher: typeof fetch = async (url) =>
    String(url) === buyer ? new Response('<main data-public="true"></main>') : inventory();
  assert.equal((await probeBuyerPage(buyer, edition, fetcher)).link.result, 'unexpected');
  const legacy = await probeBuyerPage(buyer, edition, fetcher, true);
  assert.equal(legacy.link.result, 'ok');
  assert.equal(legacy.inventory?.result, 'ok');

  const mismatched = await probeBuyerPage(
    buyer,
    edition,
    async (url) =>
      String(url) === buyer
        ? new Response('<main data-public="true" data-buyer-edition="different"></main>')
        : inventory(),
    true,
  );
  assert.equal(mismatched.link.result, 'unexpected');
});
