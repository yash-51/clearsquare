import assert from 'node:assert/strict';
import test from 'node:test';
import { openingZoomFor } from '../src/features/viewer/components/use-map-intro';

test('mobile intro opens closer than desktop without changing the landing zoom', () => {
  const arrivalZoom = 17.8;
  const desktopOpening = openingZoomFor(arrivalZoom, 0, false);
  const mobileOpening = openingZoomFor(arrivalZoom, 0, true);

  assert.ok(mobileOpening > desktopOpening);
  assert.ok(Math.abs(arrivalZoom - mobileOpening - 0.15) < 1e-9);
});

test('mobile intro keeps its opening camera within the landing satellite raster level', () => {
  const arrivalZoom = 17.8;
  const mobileOpening = openingZoomFor(arrivalZoom, 0, true);
  const rasterZoomFloor = Math.round(arrivalZoom) - 0.48;

  assert.ok(mobileOpening >= rasterZoomFloor);
});

test('intro respects the map minimum zoom when the project is already close', () => {
  assert.equal(openingZoomFor(10.1, 10, true), 10);
});
