import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpression, validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import type { StyleSpecification } from 'maplibre-gl';
import { withSatelliteFocus } from '../src/features/viewer/satellite-focus';

const style: StyleSpecification = {
  version: 8,
  sources: {
    satellite: { type: 'raster', tiles: ['https://example.test/{z}/{x}/{y}'], tileSize: 256 },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#101b1d' } },
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      layout: { visibility: 'visible' },
      paint: { 'raster-fade-duration': 0 },
    },
  ],
};

test('satellite focus preserves the tile source, layer identity and visibility without mutating the base style', () => {
  const original = JSON.stringify(style);
  const result = withSatelliteFocus(style, 19);
  assert.equal(result.sources, style.sources);
  assert.equal(result.layers[0], style.layers[0]);
  assert.deepEqual(
    result.layers.map((l) => l.id),
    style.layers.map((l) => l.id),
  );
  assert.deepEqual(result.layers[1].layout, style.layers[1].layout);
  assert.equal(JSON.stringify(style), original);
  assert.equal(withSatelliteFocus(style, null), style);
  assert.equal(withSatelliteFocus(style, NaN), style);
  assert.deepEqual(validateStyleMin(result), []);
});

test('MapLibre evaluates full-colour wide views and continuous darker close views for differently sized projects', () => {
  for (const fitZoom of [14.5, 18, 21]) {
    const layer = withSatelliteFocus(style, fitZoom).layers[1];
    assert.equal(layer.type, 'raster');
    if (layer.type !== 'raster') return;
    for (const property of ['raster-saturation', 'raster-brightness-max'] as const) {
      const parsed = createExpression(layer.paint?.[property], property);
      assert.equal(parsed.result, 'success');
      if (parsed.result !== 'success') return;
      const evaluate = (zoom: number) => Number(parsed.value.evaluate({ zoom }));
      const wide = evaluate(fitZoom - 3),
        close = evaluate(fitZoom + 2);
      assert.equal(wide, property === 'raster-saturation' ? 0 : 1);
      assert.ok(close < wide);
      const middle = evaluate(fitZoom - 0.8);
      assert.ok(middle < wide && middle > close);
      assert.ok(Math.abs(evaluate(fitZoom - 0.801) - middle) < 0.01);
    }
  }
});
