import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waveParams, gerstner, heightAt, maxHeight, shoreFade, ellipseNorm, rippleAt } from '../src/sim/waves.js';

import { ZONES } from '../src/site/plan.js';

const lake = ZONES.lake;

test('wave height is bounded for every wind and storm', () => {
  for (const s of [0, 0.3, 0.7, 1]) for (const storm of [0, 1]) {
    const W = waveParams({ x: Math.cos(s * 3), z: Math.sin(s * 3), strength: s }, storm);
    const H = maxHeight(W);
    assert.ok(H < 0.25, `max height ${H}`);
    for (let i = 0; i < 2000; i++) {
      const x = lake.cx - lake.rx + (i * 7.3) % (2 * lake.rx), z = lake.cz - lake.rz + (i * 3.1) % (2 * lake.rz), t = i * 0.37;
      const o = gerstner(W, x, z, t);
      assert.ok(Math.abs(o.y) <= H + 1e-9);
      assert.ok(o.ny > 0.2, 'normal folds over');
      assert.ok(Math.abs(heightAt(W, x, z, t)) <= H + 1e-9);
    }
    let q = 0; for (const w of W) q += w.q * w.k * w.amp; assert.ok(q <= 0.9 + 1e-9, 'steepness would self-intersect');
  }
});

test('storms whip the surface more than calm', () => {
  assert.ok(maxHeight(waveParams({ x: 1, z: 0, strength: 1 }, 1)) > 2.5 * maxHeight(waveParams({ x: 1, z: 0, strength: 0 }, 0)));
});

test('displacement fades to zero at the shoreline (no seams with the rim)', () => {
  const W = waveParams({ x: 1, z: 0, strength: 1 }, 1);
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const x = lake.cx + Math.cos(a) * lake.rx, z = lake.cz + Math.sin(a) * lake.rz;
    assert.ok(Math.abs(ellipseNorm(lake, x, z) - 1) < 1e-9);
    const f = shoreFade(lake, x, z);
    assert.ok(f < 1e-9);
    const o = gerstner(W, x, z, 3.3, f);
    assert.ok(Math.abs(o.y) < 1e-12); assert.ok(Math.abs(o.x - x) < 1e-12); assert.ok(Math.abs(o.z - z) < 1e-12);
  }
  assert.equal(shoreFade(lake, lake.cx, lake.cz), 1);
});

test('ripples are finite, local and decay', () => {
  assert.equal(rippleAt(0, 0, 10, 0, 0, 0), 0);
  const near = Math.abs(rippleAt(0.9, 0, 1, 0, 0, 0));
  assert.ok(near < 0.03);
  assert.equal(rippleAt(0, 0, -1, 0, 0, 0), 0);
});
