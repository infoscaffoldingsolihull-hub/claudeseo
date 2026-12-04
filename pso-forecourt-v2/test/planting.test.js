// §3.4 planting rules, checked against the placement data with crown radii.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeTrees, placeLowPlanting, isLawn } from '../src/world/flora/placement.js';
import { checkTree, checkSpacing, inLake, onCarriageway } from '../src/sim/floraRules.js';
import { SPECIES } from '../src/sim/floraSpecies.js';
import { treeExclusionPoints, treeExclusionRects, pavedRects, inRect, ZONES } from '../src/site/plan.js';

const trees = placeTrees(20261204);

test('enough trees: >= 90 hero trees and >= 300 in total', () => {
  assert.ok(trees.filter((t) => t.hero).length >= 90, `hero ${trees.filter((t) => t.hero).length}`);
  assert.ok(trees.length >= 300, `total ${trees.length}`);
});

test('every tree obeys every §3.4 rule (crown radius included)', () => {
  const bad = trees.map((t) => ({ t, c: checkTree(t) })).filter((x) => !x.c.ok);
  assert.deepEqual(bad.map((x) => `${x.t.id} @(${x.t.x},${x.t.z}): ${x.c.violations.join('; ')}`), []);
});

test('canopies keep >= 6 m from every dispenser, vent and fill point (direct geometry)', () => {
  for (const t of trees) for (const p of treeExclusionPoints()) {
    assert.ok(Math.hypot(t.x - p.x, t.z - p.z) - t.crownR >= 6, `${t.id} vs ${p.what}`);
  }
});

test('no canopy overhangs canopies, tanks + 3 m, tanker bay, buildings or gate sight triangles', () => {
  for (const t of trees) for (const r of treeExclusionRects()) {
    const dx = Math.max(r.x0 - t.x, 0, t.x - r.x1), dz = Math.max(r.z0 - t.z, 0, t.z - r.z1);
    assert.ok(Math.hypot(dx, dz) >= t.crownR, `${t.id} overhangs ${r.what}`);
  }
});

test('trees on paving only in flagged pits/planters; none on the carriageway or in the lake', () => {
  for (const t of trees) {
    if (pavedRects().some((r) => inRect(r, t.x, t.z))) assert.ok(t.pit || t.planter, `${t.id} on paving`);
    assert.ok(!onCarriageway(t.x, t.z, t.trunkR), `${t.id} on road`);
    assert.ok(!inLake(t.x, t.z, 2), `${t.id} in lake`);
  }
});

test('trunks never intersect each other', () => {
  assert.deepEqual(checkSpacing(trees), []);
});

test('flowering/shedding species only on frontage, parking edge, park and district verges', () => {
  for (const t of trees) if (SPECIES[t.species].shed) assert.ok(['frontage', 'parking', 'park', 'district'].includes(t.zone), `${t.id} (${t.zone})`);
  assert.ok(trees.every((t) => t.species !== 'cherry' || t.zone === 'park'), 'cherry is a park ornamental only');
});

test('species brief is covered and there is exactly one banyan, in the park, clear of the lake', () => {
  for (const s of ['gulmohar', 'neem', 'cherry', 'maple', 'semal', 'kachnar', 'millingtonia', 'datePalm', 'peepal', 'banyan', 'conocarpus', 'ber', 'bamboo']) assert.ok(trees.some((t) => t.species === s), s);
  const b = trees.filter((t) => t.species === 'banyan');
  assert.equal(b.length, 1);
  assert.ok(inRect(ZONES.park, b[0].x, b[0].z));
  const L = ZONES.lake;
  // its whole crown stays out of the lake ellipse
  for (let a = 0; a < Math.PI * 2; a += 0.1) assert.ok(!inLake(b[0].x + Math.cos(a) * b[0].crownR, b[0].z + Math.sin(a) * b[0].crownR), 'banyan crown over lake');
  assert.ok(L.cx > b[0].x);
});

test('placement is deterministic for a seed', () => {
  assert.deepEqual(placeTrees(7), placeTrees(7));
});

test('low planting stays off roads and lawns exclude paving and the lake', () => {
  const low = placeLowPlanting();
  for (const p of low.plants) assert.ok(!onCarriageway(p.x, p.z), 'plant on road');
  for (const h of low.hedges) assert.ok(!onCarriageway(h.x, h.z), 'hedge on road');
  assert.ok(isLawn(-60, 50), 'park lawn');
  assert.ok(!isLawn(0, -30), 'forecourt is paved');
  assert.ok(!isLawn(18, 52), 'lake');
  assert.ok(!isLawn(0, 30), 'parking');
  assert.ok(!isLawn(72, -60), 'IN gate drive');
});
