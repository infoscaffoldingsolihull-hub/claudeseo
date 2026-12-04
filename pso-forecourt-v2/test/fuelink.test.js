import test from 'node:test';
import assert from 'node:assert/strict';
import { createFuelink, DISCLAIMER } from '../src/sim/fuelink.js';

test('six months of history, bills derived from transactions', () => {
  const f = createFuelink();
  const m = f.monthly(); assert.equal(m.length, 6);
  assert.ok(m.every((x) => x.count > 0));
  const bills = f.bills();
  for (const b of bills) assert.equal(b.amount, f.tx.filter((t) => t.month === b.month).reduce((s, t) => s + t.amount, 0));
  assert.match(bills.at(-1).status, /Open/);
  assert.equal(f.history().length, f.tx.length);
});
test('a receipt becomes exactly one transaction with the same litres and amount, plus an alert', () => {
  const f = createFuelink();
  const n = f.tx.length, before = f.spentThisMonth('1024'), billBefore = f.bills().at(-1).amount;
  const { tx, alert } = f.recordFuelling({ amount: 4850, litres: 17.21, grade: 'premier', plate: 'QPL-247', no: 'R-0042' });
  assert.equal(f.tx.length, n + 1);
  assert.equal(tx.amount, 4850); assert.equal(tx.litres, 17.21); assert.equal(tx.card, '1024'); assert.equal(tx.receiptNo, 'R-0042');
  assert.equal(f.spentThisMonth('1024'), before + 4850);
  assert.equal(f.bills().at(-1).amount, billBefore + 4850);
  assert.match(alert.text, /17\.21 L/); assert.match(alert.text, /4,850/);
  assert.equal(f.alerts[0], alert);
  const rep = f.report('Transaction'); assert.equal(rep.rows[0][6], 4850);
  const g = f.groupView(); assert.equal(g.total, f.monthly().reduce((s, x) => s + x.amount, 0));
});
test('card controls, applications, reports, DIGICASH', () => {
  const f = createFuelink();
  assert.ok(f.setLimit('2048', 45000)); assert.equal(f.cards[1].limit, 45000); assert.equal(f.setLimit('2048', 10), false);
  assert.ok(f.setStatus('4096', 'Active')); assert.equal(f.setStatus('4096', 'Lost'), false);
  assert.match(f.applyCard({ type: 'replacement', plate: 'QBR-417' }).status, /Submitted/);
  for (const k of f.REPORTS) { const r = f.report(k); assert.ok(r.columns.length && r.rows.length, k); assert.ok(f.csv(k).includes(DISCLAIMER)); }
  assert.ok(f.billText(f.bills()[0].id).includes('Total: PKR'));
  const b = f.digicash.balance; assert.ok(f.digicashTopUp(1000)); assert.ok(f.digicashPay(500)); assert.equal(f.digicash.balance, b + 500);
  assert.equal(f.digicashPay(1e9), false);
});
