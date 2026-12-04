import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlock, stepFlock, scatterFrom, vSlot, thermalPos, meanNearest } from '../src/sim/boids.js';
import { mulberry32 } from '../src/core/rng.js';

test('speeds stay within limits and the flock stays near home', () => {
  const f = createFlock({ n: 30, rng: mulberry32(1), centre: [0, 30, 0], spread: 25, speed: [6, 12], alt: [20, 45] });
  for (let i = 0; i < 1500; i++) stepFlock(f, 1 / 30);
  for (let i = 0; i < f.n; i++) {
    const s = Math.hypot(f.vel[i * 3], f.vel[i * 3 + 1], f.vel[i * 3 + 2]);
    assert.ok(s <= 12.001 && s >= 5.999, `speed ${s}`);
    assert.ok(Math.hypot(f.pos[i * 3], f.pos[i * 3 + 2]) < 120, 'bird escaped');
    assert.ok(f.pos[i * 3 + 1] > 5 && f.pos[i * 3 + 1] < 70, `altitude ${f.pos[i * 3 + 1]}`);
  }
  assert.ok(meanNearest(f) > 0.8, 'birds collapse onto each other');
});

test('scatter pushes birds away from the threat', () => {
  const f = createFlock({ n: 20, rng: mulberry32(2), centre: [0, 25, 0], spread: 10 });
  for (let i = 0; i < 60; i++) stepFlock(f, 1 / 30);
  const d0 = avgDist(f, 0, 25, 0);
  scatterFrom(f, 0, 25, 0, 1);
  for (let i = 0; i < 45; i++) stepFlock(f, 1 / 30);
  assert.ok(avgDist(f, 0, 25, 0) > d0 + 3);
});

test('ground flock respects its bounds', () => {
  const b = { x0: 0, z0: 0, x1: 10, z1: 10 };
  const f = createFlock({ n: 8, rng: mulberry32(3), centre: [5, 0, 5], spread: 3, speed: [0.3, 1.2], ground: true, bounds: b });
  for (let i = 0; i < 3000; i++) stepFlock(f, 1 / 30);
  for (let i = 0; i < f.n; i++) { assert.ok(f.pos[i * 3] > -1 && f.pos[i * 3] < 11); assert.ok(f.pos[i * 3 + 2] > -1 && f.pos[i * 3 + 2] < 11); assert.equal(f.pos[i * 3 + 1], 0); }
});

test('V slots alternate sides and trail behind; thermal stays on its circle', () => {
  const a = vSlot(1), b = vSlot(2), c = vSlot(3);
  assert.ok(a[0] > 0 && b[0] < 0 && a[1] > 0 && c[1] > a[1]);
  assert.deepEqual(vSlot(0), [0, 0]);
  const o = thermalPos(0, 0, 80, 30, 12.3, 1);
  assert.ok(Math.abs(Math.hypot(o[0], o[2]) - 30) < 1e-6 && o[1] >= 80 && o[1] < 120);
});

function avgDist(f, x, y, z) { let s = 0; for (let i = 0; i < f.n; i++) s += Math.hypot(f.pos[i * 3] - x, f.pos[i * 3 + 1] - y, f.pos[i * 3 + 2] - z); return s / f.n; }
