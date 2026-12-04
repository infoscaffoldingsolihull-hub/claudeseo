import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderBook } from '../src/sim/orders.js';
test('order pipeline advances in order and emits events', () => {
  let t = 0; const ev = [];
  const b = createOrderBook({ now: () => t, emit: (n, o) => ev.push([n, o.status]) });
  const o = b.create({ channel: 'in-lane-kiosk', items: [{ name: 'Karak chai', price: 180, prep: 90 }], plate: 'HDE-24-117', bay: 'mpd3N' });
  assert.equal(o.status, 'created'); assert.ok(b.pay(o.id, 'Raast QR'));
  assert.equal(o.status, 'received');
  t = 5; b.tick(); assert.equal(o.status, 'preparing');
  t = 100; b.tick(); assert.equal(o.status, 'ready');
  assert.equal(b.set(o, 'at-counter'), false, 'car order cannot go to counter');
  assert.ok(b.set(o, 'out-to-car')); assert.ok(b.set(o, 'delivered'));
  assert.equal(b.set(o, 'preparing'), false, 'no going back');
  assert.ok(ev.some(([n]) => n === 'order:delivered'));
});
test('rejects empty orders and unknown payments', () => {
  const b = createOrderBook();
  assert.throws(() => b.create({ items: [] }));
  const o = b.create({ items: [{ name: 'x', price: 1 }] });
  assert.throws(() => b.pay(o.id, 'Bitcoin'));
});
