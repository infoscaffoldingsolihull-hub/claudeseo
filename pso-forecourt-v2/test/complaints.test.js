import test from 'node:test';
import assert from 'node:assert/strict';
import { createComplaintDesk, fmtClock, SLA_S } from '../src/sim/complaints.js';

test('24-hour clock counts down and freezes when resolved', () => {
  let t = 100; const ev = [];
  const d = createComplaintDesk({ now: () => t, emit: (n, k) => ev.push([n, k.status]), rnd: () => 0.5 });
  const k = d.open({ category: 'washroom', text: 'No soap', plate: 'QPL-247' });
  assert.equal(d.clock(k), '24:00:00'); assert.equal(k.due - k.opened, SLA_S);
  t = 160; d.tick(); assert.equal(k.status, 'acknowledged'); assert.equal(d.clock(k), '23:59:00');
  t = 100 + 400; d.tick(); assert.equal(k.status, 'resolved');
  const left = d.remaining(k); t = 5000; assert.equal(d.remaining(k), left, 'frozen after resolution');
  assert.ok(d.elapsed(k) <= 300, 'answered within minutes'); assert.ok(d.elapsed(k) < SLA_S);
  assert.deepEqual(ev.map((e) => e[0]), ['complaint:opened', 'complaint:update', 'complaint:resolved']);
  assert.ok(k.reply && k.log.length === 3);
  assert.equal(d.openFor('QPL-247'), null); assert.equal(d.latestFor('QPL-247'), k);
  assert.ok(d.medianResponse() > 0);
});
test('fmtClock formats hh:mm:ss and clamps', () => {
  assert.equal(fmtClock(3661), '01:01:01'); assert.equal(fmtClock(-4), '00:00:00');
});
test('unknown category falls back to other; text is capped', () => {
  const d = createComplaintDesk();
  const k = d.open({ category: 'zzz', text: 'x'.repeat(999) });
  assert.equal(k.category, 'other'); assert.equal(k.text.length, 280);
});
