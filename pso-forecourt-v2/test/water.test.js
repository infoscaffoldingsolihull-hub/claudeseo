import test from 'node:test';
import assert from 'node:assert/strict';
import { createWaterModel, annualEstimate, rainToMmPerH, DEFAULTS } from '../src/sim/water.js';
import { WASH_STAGES, LITRES_PER_CAR } from '../src/sim/wash.js';

test('no rain: tank level does not rise', () => {
  const w = createWaterModel();
  const l0 = w.state.tankL;
  for (let i = 0; i < 100; i++) w.tick(60, { rainMmPerH: 0 });
  assert.equal(w.state.tankL, l0);
  assert.equal(w.state.harvestedToday, 0);
});

test('rain fills the tank after the first flush is diverted', () => {
  const w = createWaterModel();
  const l0 = w.state.tankL;
  const area = w.state.area;
  w.tick(3600, { rainMmPerH: 10 }); // 10 mm in one hour
  const expected = 10 * area * DEFAULTS.runoffCoeff - DEFAULTS.firstFlushMm * area;
  assert.ok(Math.abs(w.state.harvestedToday - expected) < 1, `harvested ${w.state.harvestedToday} ≈ ${expected}`);
  assert.ok(Math.abs(w.state.divertedToday - DEFAULTS.firstFlushMm * area) < 1e-6);
  assert.ok(w.state.tankL > l0);
});

test('tank never overflows its capacity; overflow is counted', () => {
  const w = createWaterModel();
  for (let i = 0; i < 24; i++) w.tick(3600, { rainMmPerH: 30 });
  assert.ok(w.state.tankL <= w.state.tankCap + 1e-6);
  assert.ok(w.state.overflowToday > 0);
  assert.equal(w.state.tankFrac, w.state.tankL / w.state.tankCap);
});

test('first flush resets only after a long dry spell', () => {
  const w = createWaterModel();
  w.tick(600, { rainMmPerH: 20 }); const d1 = w.state.divertedToday;
  w.tick(3600, { rainMmPerH: 0 }); w.tick(600, { rainMmPerH: 20 });
  assert.equal(w.state.divertedToday, d1, 'short break: same event');
  w.tick(7 * 3600, { rainMmPerH: 0 }); w.tick(600, { rainMmPerH: 20 });
  assert.ok(w.state.divertedToday > d1, 'new event flushes again');
});

test('wash water: mass balance, rinse never uses reclaimed water', () => {
  const w = createWaterModel();
  let fresh = 0, rec = 0, rain = 0;
  for (let i = 0; i < 400; i++) { const r = w.wash(WASH_STAGES); fresh += r.fresh; rec += r.reclaimed; rain += r.rain; assert.ok(Math.abs(r.fresh + r.reclaimed + r.rain - LITRES_PER_CAR) < 1e-6); }
  assert.equal(w.state.carsToday, 400);
  assert.ok(Math.abs(w.state.demandToday - 400 * LITRES_PER_CAR) < 1e-6);
  const rinse = WASH_STAGES.find((s) => s.id === 'rinse').litres;
  assert.ok(rec <= 400 * (LITRES_PER_CAR - rinse) + 1e-6);
  assert.ok(w.state.freshSavedPct > 0 && w.state.freshSavedPct < 100);
  assert.ok(w.state.reclaimL <= w.state.reclaimCap);
});

test('honest annual estimate: recycling dominates rain in arid Hyderabad', () => {
  const a = annualEstimate();
  assert.ok(a.recycleM3 > 3 * a.rainUsedM3, `recycle ${a.recycleM3.toFixed(0)} m³ vs rain ${a.rainUsedM3.toFixed(0)} m³`);
  assert.ok(a.rainPct < 15, `rain covers ${a.rainPct.toFixed(1)} % of demand`);
  assert.ok(a.freshSavedPct > 50 && a.freshSavedPct < 90);
  assert.ok(Math.abs(a.demandM3 - (a.recycleM3 + a.rainUsedM3 + a.freshM3)) < 1e-6);
  const wet = annualEstimate({ annualRainMm: 1200 });
  assert.ok(wet.rainPct > a.rainPct, 'more rain, more harvest');
});

test('rain mapping is monotonic and zero when dry', () => {
  assert.equal(rainToMmPerH(0), 0);
  let last = 0; for (let r = 0.1; r <= 1; r += 0.1) { const v = rainToMmPerH(r); assert.ok(v > last); last = v; }
  assert.ok(rainToMmPerH(1) <= 40);
});

test('one car: reused water is less than water used and in a believable range (bug: 158/158)', () => {
  const w = createWaterModel();
  const r = w.wash(WASH_STAGES);
  assert.ok(Math.abs(r.applied - LITRES_PER_CAR) < 1e-9);
  assert.equal(r.reused, r.reclaimed + r.rain);
  assert.ok(r.reused < r.applied, `reused ${r.reused} < used ${r.applied}`);
  assert.ok(r.fresh > 0, 'chemistry and final passes always need some fresh water');
  const pct = 100 * r.reused / r.applied;
  assert.ok(pct > 40 && pct < 85, `reuse ${pct.toFixed(0)} % is in the range reported for reclaim tunnels`);
  // rain only goes to the soft (RO rinse) stage
  const soft = WASH_STAGES.filter((s) => s.soft).reduce((a, s) => a + s.litres, 0);
  assert.ok(r.rain <= soft + 1e-9);
  // reclaim never exceeds each stage's reuse share
  const cap = WASH_STAGES.reduce((a, s) => a + s.litres * (s.reuse || 0), 0);
  assert.ok(r.reclaimed <= cap + 1e-9);
});

test('dry tank: reuse falls back to the reclaim share alone, still below 100 %', () => {
  const w = createWaterModel({ tankLevel0: 0 });
  for (let i = 0; i < 50; i++) w.wash(WASH_STAGES);
  assert.equal(w.state.rainUsedToday, 0);
  assert.ok(w.state.freshSavedPct > 45 && w.state.freshSavedPct < 70, `${w.state.freshSavedPct.toFixed(0)} %`);
});
