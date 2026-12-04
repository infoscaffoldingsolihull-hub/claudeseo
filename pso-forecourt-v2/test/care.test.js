import test from 'node:test';
import assert from 'node:assert/strict';
import { createCareShop, JOB_TYPES, jobDuration, nextService, createCleaningLog, fmtMin } from '../src/sim/care.js';
import { mulberry32 } from '../src/core/rng.js';

test('oil change runs drain → filter → pour → dipstick → sticker in order', () => {
  const s = createCareShop({ rng: mulberry32(1), autoFill: false });
  const j = s.book({ type: 'oil', vehicle: 'sedan' });
  const steps = []; let done = false;
  for (let t = 0; t < 3000 && !done; t += 1) for (const e of s.tick(1)) { if (e.job === j && e.type !== 'done') steps.push(e.step.id); if (e.type === 'done' && e.job === j) done = true; }
  assert.ok(done);
  const want = ['drain', 'filter', 'pour', 'dipstick', 'sticker'];
  const idx = want.map((w) => steps.indexOf(w));
  assert.ok(idx.every((i) => i >= 0), 'all oil steps happen');
  assert.deepEqual([...idx].sort((a, b) => a - b), idx, 'in order');
});

test('every step that needs a tool names one; lift raised whenever someone works under the car', () => {
  for (const [id, t] of Object.entries(JOB_TYPES)) for (const st of t.steps) {
    if (st.at === 'under') assert.ok(st.lift >= 1, `${id}/${st.id} under a raised car`);
    if (['drain', 'filter', 'pour', 'dipstick', 'sticker', 'test', 'scan', 'wheel-off', 'wheel-on'].includes(st.id)) assert.ok(st.tool, `${id}/${st.id} has a tool`);
  }
});

test('three bays run varied background jobs and the board reads like the spec', () => {
  const s = createCareShop({ rng: mulberry32(7) });
  for (let t = 0; t < 200; t++) s.tick(1);
  const types = s.bays.filter((b) => b.job).map((b) => b.job.type);
  assert.equal(types.length, 3, 'all three bays busy');
  assert.equal(new Set(types).size, 3, 'three different jobs');
  const line = s.board()[1].text;
  assert.match(line, /^Bay 2: .+ · .+ · \d+ min left$/);
});

test('booking queues behind busy bays and gives an ETA', () => {
  const s = createCareShop({ rng: mulberry32(3) });
  for (let t = 0; t < 200; t++) s.tick(1);
  const j = s.book({ type: 'oil', source: 'pump offer' });
  assert.ok(s.eta(j) > 0);
  let started = false;
  for (let t = 0; t < 4000 && !started; t++) for (const e of s.tick(1)) if (e.type === 'start' && e.job === j) started = true;
  assert.ok(started, 'booked job eventually starts');
  assert.ok(jobDuration('oil') > 10 * 60 && jobDuration('oil') < 25 * 60, 'oil change takes 10–25 game minutes');
});

test('next-service sticker: +5,000 km and three months', () => {
  const n = nextService(42370, 150, 2026);
  assert.equal(n.km, 47400);
  assert.match(n.date, /2026$/);
});

test('cleaning log: 30-minute round, ratings, low rating dispatches the cleaner', () => {
  const log = createCleaningLog({ rng: mulberry32(5), nowMin: 642 });
  const s0 = log.summary(642);
  assert.match(s0.line, /^Last cleaned \d\d:\d\d by \w+ · next check \d\d:\d\d · rating today \d\.\d\/5$/);
  assert.ok(s0.rating >= 3.5 && s0.rating <= 5);
  assert.equal(log.nextAt(), log.last().at + 30);
  const r = log.rate(1, 650);
  assert.ok(r.dispatch); assert.ok(log.pending); assert.ok(log.due(650));
  log.rate(2, 651); assert.equal(log.pending.reason, 'low rating (1★)', 'first reason kept');
  log.clean(660, 'Nadia', { reason: 'dispatched' });
  assert.equal(log.pending, null);
  assert.equal(log.summary(661).last, '11:00');
  assert.equal(log.summary(661).next, '11:30');
  assert.ok(!log.due(670)); assert.ok(log.due(690));
});

test('clock rebase keeps relative times', () => {
  const log = createCleaningLog({ nowMin: 600 });
  const before = 600 - log.last().at;
  log.rebase(720);
  assert.equal(1320 - log.last().at, before);
  assert.equal(fmtMin(-30), '23:30');
});
