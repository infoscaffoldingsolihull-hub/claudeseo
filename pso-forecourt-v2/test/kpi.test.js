import test from 'node:test';
import assert from 'node:assert/strict';
import { kpis } from '../src/sim/kpi.js';
test('fast lane lowers dwell, car-window raises attach', () => {
  const all = kpis({ carWindow: true, qrOffers: true, fastLane: true }, 10);
  const none = kpis({ carWindow: false, qrOffers: false, fastLane: false }, 10);
  assert.ok(none.dwell.v === 200, 'fuel-only median is 200 s with no features');
  assert.ok(kpis({ fastLane: true }, 10).dwell.v < 200);
  assert.ok(all.attach.v > none.attach.v);
  assert.equal(none.window.v, 0); assert.equal(none.fast.v, 0);
});
