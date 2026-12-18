import assert from 'node:assert/strict';
import test from 'node:test';
import { openingZoomFor } from '../src/features/viewer/components/use-map-intro';
import { fitMobileIntro, mobileIntroPadding, viewerPadding } from '../src/features/viewer/viewport';
import type { Point } from '../src/lib/geometry';

test('portrait intro reserves room for the plot block and the controls', () => {
  const frame = mobileIntroPadding(390, 844, 190);
  assert.ok(frame);
  const fullLayout = viewerPadding(390, 844, 190);
  assert.ok(frame.left + frame.right < fullLayout.left + fullLayout.right);
  assert.ok(frame.top + frame.bottom < fullLayout.top + fullLayout.bottom);
  assert.equal(mobileIntroPadding(844, 390, 190), undefined);
  assert.equal(mobileIntroPadding(1280, 900, 190), undefined);
});

test('mobile intro can travel farther than the previous framing in the same raster level', () => {
  const arrivalZoom = 17.8;
  const mobileOpening = openingZoomFor(arrivalZoom, 0, true);
  assert.ok(Math.abs(arrivalZoom - mobileOpening - 0.29) < 1e-9);
});

test('a portrait fly-in can turn a long plot block slightly to fit it at a closer zoom', () => {
  const angle = Math.PI / 10;
  const block = (
    [
      [0, 0],
      [0.00015, 0],
      [0.00015, 0.0007],
      [0, 0.0007],
    ] as Point[]
  ).map(([x, y]): Point => [
    0.7 + x * Math.cos(angle) - y * Math.sin(angle),
    0.4 + x * Math.sin(angle) + y * Math.cos(angle),
  ]);
  const fixed = fitMobileIntro(block, 390, 1500, 190, { pitch: 0, bearing: 0 }, 22);
  const angled = fitMobileIntro(block, 390, 1500, 190, { pitch: 45, bearing: 0 }, 22);
  assert.ok(fixed && angled);
  assert.equal(angled.bearing, 18);
  assert.ok(angled.zoom > fixed.zoom + 0.2);
  assert.ok(angled.center.every(Number.isFinite));
  const zoomCap = fixed.zoom - 0.2;
  assert.equal(fitMobileIntro(block, 390, 1500, 190, { pitch: 45, bearing: 0 }, zoomCap)?.zoom, zoomCap);
});

test('desktop and mobile intros stay within the landing satellite raster level', () => {
  for (const mobile of [false, true]) {
    for (const arrivalZoom of [17.49, 17.5, 17.51, 17.55, 17.8, 18, 18.4, 18.5]) {
      const openingZoom = openingZoomFor(arrivalZoom, 0, mobile);
      assert.equal(Math.round(openingZoom), Math.round(arrivalZoom));
      assert.ok(openingZoom <= arrivalZoom);
      assert.ok(arrivalZoom - openingZoom <= 0.33);
    }
  }
});

test('intro respects the map minimum zoom when the project is already close', () => {
  assert.equal(openingZoomFor(10.1, 10, true), 10);
});
