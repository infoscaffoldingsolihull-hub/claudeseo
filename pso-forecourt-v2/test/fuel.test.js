import test from 'node:test';
import assert from 'node:assert/strict';
import { densityCheck, sampleReading, PRICES, loyaltyPoints } from '../src/sim/fuel.js';
import { rngFor } from '../src/core/rng.js';
test('density correction to 15 °C', () => {
  const r = densityCheck('premier', 735, 35); // warm fuel is lighter
  assert.equal(r.rho15, 754); assert.ok(r.pass);
  assert.equal(densityCheck('diesel', 700, 15).pass, false);
});
test('sample readings always pass the band', () => {
  const rng = rngFor(7, 'd');
  for (const g of Object.keys(PRICES)) for (let i = 0; i < 50; i++) { const t = 15 + rng() * 25; assert.ok(densityCheck(g, sampleReading(g, t, rng), t).pass); }
});
test('loyalty points', () => assert.equal(loyaltyPoints(3000), 30));
