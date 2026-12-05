import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDM, idmAccel, integrate, desiredGap, stopAccel } from '../src/sim/idm.js';

test('free road accelerates towards v0 and never exceeds it', () => {
  const p = IDM.car; let v = 0;
  for (let i = 0; i < 2000; i++) { v = integrate(v, idmAccel(v, Infinity, 0, p), 0.05).v; }
  assert.ok(v > p.v0 * 0.97 && v <= p.v0 + 1e-6, `v=${v}`);
});
test('approaching a standing leader stops at about s0, never collides', () => {
  const p = IDM.car; let v = 13, x = 0; const lead = 120;
  for (let i = 0; i < 4000; i++) { const gap = lead - x; const r = integrate(v, idmAccel(v, gap, v, p), 0.05); v = r.v; x += r.ds; assert.ok(lead - x > 0.3, 'collision'); }
  assert.ok(Math.abs(lead - x - p.s0) < 0.8, `gap ${lead - x}`); assert.ok(v < 0.05);
});
test('platoon of 25 vehicles with an emergency-braking leader: zero collisions', () => {
  const p = IDM.car; const n = 25, L = 4.5; const xs = [], vs = [];
  for (let i = 0; i < n; i++) { xs.push(-i * (L + desiredGap(12, 0, p))); vs.push(12); }
  for (let k = 0; k < 6000; k++) {
    const dt = 0.05;
    const accs = xs.map((x, i) => (i === 0 ? (k > 200 && k < 260 ? -7 : idmAccel(vs[0], Infinity, 0, p)) : idmAccel(vs[i], xs[i - 1] - x - L, vs[i] - vs[i - 1], p)));
    for (let i = 0; i < n; i++) { const r = integrate(vs[i], accs[i], dt); vs[i] = r.v; xs[i] += r.ds; }
    for (let i = 1; i < n; i++) assert.ok(xs[i - 1] - xs[i] - L > 0.2, `collision at step ${k} between ${i - 1},${i}`);
  }
});
test('stop line behaves like a standing obstacle', () => {
  const p = IDM.car; let v = 10, x = 0;
  for (let i = 0; i < 3000; i++) { const r = integrate(v, stopAccel(v, 80 - x, p), 0.05); v = r.v; x += r.ds; }
  assert.ok(x < 80 && x > 78, `x=${x}`);
});
