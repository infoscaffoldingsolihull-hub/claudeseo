import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoyalty, TIERS, OFFERS } from '../src/sim/loyalty.js';

test('earning: 1 point per PKR 100 fuel, 2 per PKR 100 shop', () => {
  const w = createLoyalty({ points: 0 });
  assert.equal(w.earnFuel(4850), 48); assert.equal(w.earnShop(560), 10); assert.equal(w.points, 58);
  assert.equal(w.earnFuel(-5), 0);
});
test('tiers and spending', () => {
  const w = createLoyalty({ points: 1240 });
  assert.equal(w.tier().id, 'green'); assert.equal(w.nextTier().id, 'gold');
  assert.equal(w.spend(5000), 0); assert.equal(w.spend(200), 100); assert.equal(w.points, 1040);
  assert.equal(TIERS[0].min, 0);
});
test('Carient bundle is offered only to non-PSO-oil users, and redeemed once', () => {
  const w = createLoyalty();
  assert.ok(!w.offersFor({ psoOil: true }).some((o) => o.id === 'carient'));
  assert.equal(w.offerForScan({ psoOil: false }, 2).id, 'carient');
  const r = w.redeem('carient', 'qr1'); assert.ok(r && r.code.startsWith('QR-CARIENT'));
  assert.equal(w.redeem('carient'), null);
  assert.ok(!w.offersFor({ psoOil: false }).some((o) => o.id === 'carient'));
  assert.ok(OFFERS.find((o) => o.id === 'carient').why.includes('57 %'));
});
