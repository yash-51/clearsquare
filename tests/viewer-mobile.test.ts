import test from 'node:test';
import assert from 'node:assert/strict';
import { plotSummaryPan } from '../src/features/viewer/viewport';

test('plot summary leaves a visible plot in place and moves clipped cards clear of controls', () => {
  assert.deepEqual(plotSummaryPan({ x: 210, y: 420 }, 440, 956), [0, 0]);
  for (const point of [
    { x: 20, y: 190 },
    { x: 420, y: 900 },
  ]) {
    const [dx, dy] = plotSummaryPan(point, 440, 956);
    const x = point.x - dx,
      y = point.y - dy;
    assert.ok(x - 112 >= 22 && x + 112 <= 370);
    assert.ok(y - 180 >= 190 && y + 20 <= 731);
  }
  assert.ok(plotSummaryPan({ x: 150, y: 200 }, 320, 568).every(Number.isFinite));
});

test('plot summary reserves space for wrapped dimensions above a selected plot', () => {
  const point = { x: 210, y: 370 };
  assert.deepEqual(plotSummaryPan(point, 440, 956), [0, 0]);
  assert.deepEqual(plotSummaryPan(point, 440, 956, 226), [0, -46]);
});
