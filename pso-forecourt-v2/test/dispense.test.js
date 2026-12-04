import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransaction, createMeter, paisa } from '../src/sim/dispense.js';
import { makeReceipt, checkReceipt } from '../src/sim/receipt.js';

test('full sequence in order with zero-check, preset and receipt', () => {
  let t = 0; const order = [];
  const T = createTransaction({ mpd: 'mpd3', price: 265.5, preset: null, flowLpm: 38, tankFreeL: 40, now: () => t, log: (s) => order.push(s) });
  T.touchStatic(); T.lift();
  assert.throws(() => T.zeroDone(), /2 s/);
  t = 2; T.zeroDone(); T.setPreset({ amount: 3000 }); T.insert(); T.trigger();
  for (let i = 0; i < 600 && T.tx.step === 'flowing'; i++) { t += 0.1; T.tick(0.1); }
  assert.equal(T.tx.step, 'shutoff'); assert.equal(T.tx.stopReason, 'preset');
  assert.equal(T.meter.state.amount, 3000);
  T.hangup(); T.printReceipt();
  assert.deepEqual(order, ['static', 'lift', 'zeroCheck', 'grade', 'preset', 'insert', 'flowing', 'shutoff', 'hangup', 'receipt', 'done']);
  assert.ok(T.tx.totaliser > 11 && T.tx.totaliser < 11.4);
});
test('cannot lift before touching the static pad', () => {
  const T = createTransaction({ mpd: 'm', price: 100 });
  assert.throws(() => T.lift(), /illegal/);
});
test('automatic shut-off when the tank is full', () => {
  let t = 0; const T = createTransaction({ mpd: 'm', price: 260, tankFreeL: 12, flowLpm: 38, now: () => t });
  T.touchStatic(); T.lift(); t = 2.5; T.zeroDone(); T.setPreset(null); T.insert(); T.trigger();
  for (let i = 0; i < 1000 && T.tx.step === 'flowing'; i++) T.tick(0.05);
  assert.equal(T.tx.stopReason, 'auto-shutoff'); assert.ok(Math.abs(T.meter.state.litres - 12) < 1e-6);
});
test('display maths match the meter to the paisa', () => {
  const m = createMeter({ price: 271.37, flowLpm: 38 }); m.state.running = true;
  for (let i = 0; i < 237; i++) m.step(0.0713, null);
  assert.equal(m.state.amount, paisa(m.state.litres * 271.37));
  assert.equal(m.display().amount, m.state.amount.toFixed(2));
});
test('receipt formatting and receipt check', () => {
  const r = makeReceipt({ date: new Date(2026, 3, 26, 18, 20), mpdNo: 3, nozzleNo: 1, gradeName: 'Premier Euro 5', litres: 11.3, rate: 265.5, amount: 3000, payment: 'Raast QR', points: 30, attendant: 'Imran' });
  assert.match(r.invoice, /^SIM-FBR-20260426-/);
  assert.ok(r.lines.some((l) => l.includes('SIMULATED')));
  assert.ok(checkReceipt(r, { amount: '3000.00', litres: '11.30' }, 265.5).ok);
  assert.equal(checkReceipt(r, { amount: '3010.00', litres: '11.30' }, 265.5).ok, false);
});
