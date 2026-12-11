import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutNearbyCallouts } from '../src/features/viewer/nearby-label-layout';
import { nearbyPadding } from '../src/features/viewer/viewport';

test('nearby cards stay inside a phone viewport without covering pins, controls or each other', () => {
  const points = [
    { id: 'site', x: 210, y: 570, width: 170, height: 50 },
    { id: 'office', x: 240, y: 260, width: 196, height: 70 },
    { id: 'college', x: 75, y: 400, width: 196, height: 70 },
    { id: 'shop', x: 55, y: 550, width: 196, height: 70 },
    { id: 'bus', x: 260, y: 540, width: 196, height: 70 },
  ];
  const viewport = { x: 12, y: 226, width: 336, height: 394 };
  const rail = { x: 294, y: 210, width: 66, height: 300 };
  const cards = layoutNearbyCallouts(points, viewport, [rail]);
  assert.ok(cards.length >= 3, 'keep several readable cards on a narrow phone');
  for (const card of cards) {
    assert.ok(card.x >= viewport.x && card.x + card.width <= viewport.x + viewport.width);
    assert.ok(card.y >= viewport.y && card.y + card.height <= viewport.y + viewport.height);
    for (const point of points)
      assert.ok(
        point.x <= card.x ||
          point.x >= card.x + card.width ||
          point.y <= card.y ||
          point.y >= card.y + card.height,
      );
    for (const other of [rail, ...cards.filter((other) => other.id !== card.id)])
      assert.ok(
        card.x >= other.x + other.width ||
          card.x + card.width <= other.x ||
          card.y >= other.y + other.height ||
          card.y + card.height <= other.y,
      );
  }
});

test('crowded and short views omit callouts rather than stacking unreadable labels', () => {
  const points = Array.from({ length: 8 }, (_, id) => ({
    id: String(id),
    x: 160,
    y: 300,
    width: 196,
    height: 70,
  }));
  const cards = layoutNearbyCallouts(points, { x: 12, y: 226, width: 296, height: 180 });
  assert.ok(cards.length < points.length);
  assert.deepEqual(layoutNearbyCallouts(points, { x: 12, y: 226, width: 140, height: 30 }), []);
  assert.deepEqual(layoutNearbyCallouts([], { x: 0, y: 0, width: 320, height: 568 }), []);
});

test('desktop callouts can use diagonal space beside a landmark close to the site', () => {
  const points = [
    { id: 'site', x: 820, y: 592, width: 170, height: 32 },
    { id: 'office', x: 840, y: 240, width: 196, height: 70 },
    { id: 'college', x: 672, y: 412, width: 196, height: 70 },
    { id: 'shop', x: 657, y: 570, width: 196, height: 70 },
    { id: 'bus', x: 859, y: 560, width: 196, height: 70 },
  ];
  assert.equal(layoutNearbyCallouts(points, { x: 12, y: 180, width: 1472, height: 455 }).length, 5);
});

test('nearby framing reserves usable space on phone, landscape and desktop canvases', () => {
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [440, 956],
    [800, 360],
    [1440, 900],
  ]) {
    const padding = nearbyPadding(width, height, 190);
    assert.ok(Object.values(padding).every(Number.isFinite));
    assert.ok(width - padding.left - padding.right >= 100);
    assert.ok(height - padding.top - padding.bottom >= 100);
  }
});
