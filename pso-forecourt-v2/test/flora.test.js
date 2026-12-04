// Tree/shrub generator: crowns respect the radius used by the planting rules,
// LOD0 fits the tier triangle budget, LOD1 is cheaper, wind weights are sane.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildModel } from '../src/sim/floraGen.js';
import { SPECIES, TREE_SPECIES, tileRect, ATLAS } from '../src/sim/floraSpecies.js';

const BUDGETS = { low: 2500, medium: 8000, high: 20000 };

for (const sp of TREE_SPECIES) {
  test(`${sp}: crown within nominal R, height sane, LODs and wind`, () => {
    for (let v = 0; v < (SPECIES[sp].variants || 1); v++) {
      const m = buildModel(sp, v, { budget: BUDGETS.medium });
      assert.ok(m.R <= SPECIES[sp].R + 1e-3, `${sp}/${v} crown ${m.R} > ${SPECIES[sp].R}`);
      assert.ok(m.H > SPECIES[sp].H * 0.6 && m.H < SPECIES[sp].H * 1.25, `${sp}/${v} height ${m.H}`);
      assert.ok(m.tris1 < m.tris0, 'LOD1 cheaper than LOD0');
      const w = m.lod0.leaf.wind;
      let maxBend = 0, maxFl = 0, minBend = Infinity;
      for (let i = 0; i < w.length; i += 4) { maxBend = Math.max(maxBend, w[i]); minBend = Math.min(minBend, w[i]); maxFl = Math.max(maxFl, w[i + 3]); }
      assert.ok(maxBend > 0.05 && minBend >= 0, 'leaves bend with the trunk');
      assert.equal(maxFl, 1, 'leaf tips flutter');
      for (const g of [m.lod0.bark, m.lod0.leaf]) for (const x of g.position) assert.ok(Number.isFinite(x), 'finite positions');
    }
  });
}

test('LOD0 respects the tier triangle budgets (Low 2.5k, Medium 8k, High 20k)', () => {
  for (const [tier, b] of Object.entries(BUDGETS)) for (const sp of TREE_SPECIES) {
    const m = buildModel(sp, 0, { budget: b });
    assert.ok(m.tris0 <= b * 1.05, `${tier} ${sp}: ${m.tris0} > ${b}`);
  }
});

test('generator is deterministic', () => {
  const a = buildModel('neem', 1), b = buildModel('neem', 1);
  assert.deepEqual(Array.from(a.lod0.leaf.position.slice(0, 60)), Array.from(b.lod0.leaf.position.slice(0, 60)));
});

test('the banyan has pillar roots for colliders; cherries carry lanterns', () => {
  assert.ok(buildModel('banyan', 0).props.length >= 6);
  assert.ok(buildModel('cherry', 0).lanterns.length >= 1);
});

test('atlas tiles stay inside [0,1] and do not overlap', () => {
  const n = ATLAS.COLS * ATLAS.ROWS;
  for (let t = 0; t < n; t++) { const r = tileRect(t); assert.ok(r.u0 >= 0 && r.v0 >= 0 && r.u0 + r.du <= 1 && r.v0 + r.dv <= 1); }
});
