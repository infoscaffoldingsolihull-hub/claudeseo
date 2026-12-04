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
