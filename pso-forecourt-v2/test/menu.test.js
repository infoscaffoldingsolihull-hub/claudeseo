import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, ITEMS, COMBOS, validateMenu, priceCart, toOrderItems, addToCart, unitPrice, itemById, comboPrice, optsLabel } from '../src/sim/menu.js';
import { PAYMENTS } from '../src/sim/orders.js';

test('menu integrity: 8 categories in WS8.2 order, every item valid', () => {
  assert.deepEqual(CATEGORIES.map((c) => c.en), ['Hot Beverages', 'Cold Drinks', 'Fresh Bites', 'Grab & Go', 'Snacks', 'Car Care', 'Motorcycle Essentials', 'PSO Lubricants']);
  assert.deepEqual(validateMenu(), []);
  assert.ok(ITEMS.every((i) => /[؀-ۿ]/.test(i.ur)), 'every item has an Urdu name');
});
test('no competitor brand names in the menu', () => {
  const text = JSON.stringify({ ITEMS, COMBOS }).toLowerCase();
  for (const b of ['shell', 'total', 'caltex', 'attock', 'hascol', 'byco', 'go petroleum', 'mobil', 'castrol', 'zic', 'starbucks', 'pepsi', 'coca']) assert.ok(!text.includes(b), b);
});
test('customisation: chai has sugar/strength/size, food has spice; size changes price', () => {
  const chai = itemById('karak');
  assert.deepEqual(chai.custom, ['sugar', 'strength', 'size']);
  assert.ok(itemById('samosa').custom.includes('spice'));
  assert.ok(unitPrice(chai, { size: 'L' }) > unitPrice(chai, { size: 'M' }));
  assert.ok(unitPrice(chai, { size: 'S' }) < unitPrice(chai, { size: 'M' }));
  assert.match(optsLabel(chai, { sugar: 'less', strength: 'strong', size: 'L' }), /Less sugar/);
});
test('cart pricing, merging and combos', () => {
  const cart = [];
  addToCart(cart, { id: 'karak', opts: { sugar: 'less', strength: 'strong', size: 'M' } });
  addToCart(cart, { id: 'karak', opts: { sugar: 'less', strength: 'strong', size: 'M' } });
  addToCart(cart, { id: 'samosa', opts: { spice: 'mild' } });
  addToCart(cart, { kind: 'combo', id: 'comboCarient' });
  assert.equal(cart.length, 3); assert.equal(cart[0].qty, 2);
  const p = priceCart(cart);
  assert.equal(p.total, 180 * 2 + 120 + comboPrice(COMBOS.find((c) => c.id === 'comboCarient')));
  assert.equal(p.fuel, 5000);
  const items = toOrderItems(cart);
  assert.equal(items.length, 3);
  assert.ok(items.every((i) => i.price >= 0 && i.prep > 0 && i.qty >= 1));
  assert.equal(items.reduce((s, i) => s + i.price * i.qty, 0), p.total, 'order total equals cart total');
});
test('combo saves money vs buying separately', () => {
  for (const c of COMBOS) assert.ok(comboPrice(c) < c.fuel + c.items.reduce((s, i) => s + itemById(i).price, 0));
  assert.deepEqual(PAYMENTS, ['Card', 'Raast QR', 'Fuelink', 'DIGICASH', 'Cash at window']);
});
