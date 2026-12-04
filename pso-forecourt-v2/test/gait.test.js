import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGait, stepGait, legPhase, feetDown, selectGait, GAITS, GAIT_ORDER, froude, gaitSpeed, strideLength, rideStep, swingLift } from '../src/sim/gait.js';

test('gait rises monotonically with speed', () => {
  const g = createGait(1.0);
  let last = 0;
  for (let v = 0; v <= 12; v += 0.05) { for (let k = 0; k < 5; k++) stepGait(g, v, 0.05); const i = GAIT_ORDER.indexOf(g.gait); assert.ok(i >= last, `gait fell at ${v}`); last = i; }
  assert.equal(g.gait, 'gallop');
});

test('hysteresis: no flicker around a threshold', () => {
  const g = createGait(0.5);
  const vT = Math.sqrt(GAITS.walk.up * 9.81 * 0.5);
  stepGait(g, vT + 0.05, 0.1); const a = g.gait; const c0 = g.changed;
  for (let i = 0; i < 100; i++) stepGait(g, vT + (i % 2 ? 0.03 : -0.03), 0.05);
  assert.equal(g.gait, a); assert.equal(g.changed, c0);
});

test('each gait has the right number of supporting feet', () => {
  const g = createGait(1.0);
  for (const [gait, minFeet] of [['walk', 2], ['trot', 0]]) {
    g.gait = gait; let min = 4, max = 0;
    for (let p = 0; p < 1; p += 0.01) { g.phase = p; const n = feetDown(g); min = Math.min(min, n); max = Math.max(max, n); }
    assert.ok(min >= minFeet, `${gait} min feet ${min}`); assert.ok(max <= 4);
  }
  g.gait = 'trot'; g.phase = 0.1;
  const o = [0, 1, 2, 3].map((i) => legPhase(g, i).stance);
  assert.equal(o[0], o[3]); assert.equal(o[1], o[2]); // diagonal pairs
});

test('selectGait thresholds are ordered', () => {
  for (let i = 1; i < GAIT_ORDER.length - 1; i++) assert.ok(GAITS[GAIT_ORDER[i]].up > GAITS[GAIT_ORDER[i + 1]].down, 'up must exceed next down');
  assert.equal(selectGait('stand', 0), 'stand');
  assert.equal(selectGait('stand', 10), 'gallop');
  assert.equal(selectGait('gallop', 0), 'stand');
});

test('phase stays in [0,1), stride grows with speed, swing lift bounded', () => {
  const g = createGait(0.8);
  for (let i = 0; i < 1000; i++) { stepGait(g, 3 + Math.sin(i * 0.01) * 2, 0.033); assert.ok(g.phase >= 0 && g.phase < 1); }
  assert.ok(strideLength(4, 0.8) > strideLength(1, 0.8));
  assert.ok(Math.abs(froude(gaitSpeed('trot', 1), 1) - 1) < 1e-9);
  for (let t = -0.2; t <= 1.2; t += 0.05) { const h = swingLift(t); assert.ok(h >= 0 && h <= 1); }
});

test('ridden steps are capped by calm assist; no whip, no gallop on calm', () => {
  assert.equal(rideStep('stand', 1), 'walk');
  assert.equal(rideStep('walk', 1), 'trot');
  assert.equal(rideStep('trot', 1, true), 'trot');
  assert.equal(rideStep('trot', 1, false), 'canter');
  assert.equal(rideStep('canter', 1, false), 'canter');
  assert.equal(rideStep('walk', -1), 'stand');
});
