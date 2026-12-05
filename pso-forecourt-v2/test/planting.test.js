// §3.4 planting rules, checked against the placement data with crown radii.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeTrees, placeLowPlanting, isLawn } from '../src/world/flora/placement.js';
import { checkTree, checkSpacing, inLake, onCarriageway } from '../src/sim/floraRules.js';
import { SPECIES } from '../src/sim/floraSpecies.js';
import { treeExclusionPoints, treeExclusionRects, pavedRects, inRect, ZONES, SITE, ASSEMBLY } from '../src/site/plan.js';
import { GARDEN_KEEP_CLEAR, WILLOWS, CHABUTRA } from '../src/world/park/layout.js';

const trees = placeTrees(20261204);

test('enough trees for a 20-kanal plot: >= 45 hero trees on site and >= 200 in total', () => {
  assert.ok(trees.filter((t) => t.hero).length >= 45, `hero ${trees.filter((t) => t.hero).length}`);
  assert.ok(trees.length >= 200, `total ${trees.length}`);
  const onSite = trees.filter((t) => inRect(SITE, t.x, t.z));
  for (const z of ['park', 'parking', 'edge', 'building']) assert.ok(onSite.some((t) => t.zone === z), `no trees in ${z}`);
  assert.ok(trees.filter((t) => t.zone === 'frontage').length >= 7, 'frontage verge avenue');
});

test('garden trees keep clear of the garden structures, the willows and the chabutra edge', () => {
  for (const t of trees.filter((x) => inRect(ZONES.park, x.x, x.z))) {
    for (const r of GARDEN_KEEP_CLEAR) assert.ok(!inRect(r, t.x, t.z, t.trunkR + 0.2), `${t.id} inside ${r.what}`);
    for (const w of WILLOWS) assert.ok(Math.hypot(t.x - w.x, t.z - w.z) > 1.5, `${t.id} on a willow`);
    if (t.species !== 'banyan') assert.ok(Math.hypot(t.x - CHABUTRA.x, t.z - CHABUTRA.z) > CHABUTRA.r + 0.5, `${t.id} on the chabutra`);
  }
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
  for (const s of ['gulmohar', 'neem', 'amaltas', 'cherry', 'maple', 'semal', 'kachnar', 'millingtonia', 'datePalm', 'peepal', 'banyan', 'conocarpus', 'ber', 'bamboo']) assert.ok(trees.some((t) => t.species === s), s);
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
  const P = ZONES.park, L = ZONES.lake;
  assert.ok(isLawn(P.x0 + 3, P.z1 - 3), 'garden lawn');
  assert.ok(!isLawn(0, -30), 'forecourt is paved');
  assert.ok(!isLawn(L.cx, L.cz), 'pond');
  assert.ok(!isLawn(0, (ZONES.parking.z0 + ZONES.parking.z1) / 2), 'parking');
  assert.ok(!isLawn(47, SITE.z0 + 1), 'IN gate drive');
});

test('the fire assembly point in the garden keeps a 4 m radius clear of trees and planting', () => {
  const low = placeLowPlanting();
  for (const t of trees) assert.ok(Math.hypot(t.x - ASSEMBLY.x, t.z - ASSEMBLY.z) - t.trunkR > 4, `${t.id} at the assembly point`);
  for (const p of [...low.plants, ...low.pots, ...low.hedges, ...low.drapes]) assert.ok(Math.hypot(p.x - ASSEMBLY.x, p.z - ASSEMBLY.z) > 4, `planting at the assembly point (${p.x}, ${p.z})`);
});

test('the way from the park-wall gate to the assembly point stays open (2 m wide)', () => {
  const low = placeLowPlanting();
  const W = ZONES.parkWall, ax = W.gateX, az = W.z, bx = ASSEMBLY.x, bz = ASSEMBLY.z;
  const seg = (x, z) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  for (const t of trees) assert.ok(seg(t.x, t.z) - t.trunkR > 1, `${t.id} blocks the gate-to-assembly path`);
  for (const p of [...low.plants, ...low.pots, ...low.hedges, ...low.drapes]) assert.ok(seg(p.x, p.z) > 1, `planting on the gate-to-assembly path (${p.x}, ${p.z})`);
});
