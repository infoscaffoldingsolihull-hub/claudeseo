import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planVisit, createJourney, createJourneyStats, dwellModel, median, STEPS } from '../src/sim/journey.js';
import { stepCrowd, createAgent } from '../src/sim/crowd.js';

const rng = (s = 7) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

test('fuel-only dwell model median is about 200 s (capstone §1.2)', () => {
  const r = rng(3); const a = []; for (let i = 0; i < 2000; i++) a.push(dwellModel(r).total);
  const m = median(a); assert.ok(m > 185 && m < 215, `median ${m}`);
});
test('plans respect vehicle kind, capacity and Fast Lane rules', () => {
  const r = rng(11);
  for (let i = 0; i < 500; i++) {
    const p = planVisit(r, { kind: 'moto' }); assert.equal(p.lane, 'moto');
    const e = planVisit(r, { kind: 'ev' }); assert.equal(e.lane, 'ev');
    const c = planVisit(r, { kind: 'car', gender: 'm' }); assert.ok(['car', 'fast'].includes(c.lane)); if (c.lane === 'fast') assert.ok(c.prepaid);
  }
  assert.equal(planVisit(r, { kind: 'car', capacity: { car: false, fast: false, shaheen: false } }), null);
});
test('journey steps only move forward and record gate-to-gate dwell', () => {
  const j = createJourney({ kind: 'car', lane: 'car', extras: 'none' }, 10, { plate: 'QAB-123' });
  for (const [s, t] of [['indicate', 12], ['turnIn', 20], ['recognise', 25], ['queue', 40], ['pump', 60], ['fuel', 80], ['pay', 170], ['exit', 225]]) assert.ok(j.to(s, t));
  assert.equal(j.to('queue', 230), false);
  assert.equal(j.dwell(), 200);
  assert.throws(() => j.to('fly', 1));
  assert.equal(STEPS.at(-1), 'done');
});
test('stats aggregate completions, shares and orders', () => {
  let now = 3600; const S = createJourneyStats(() => now);
  for (let i = 0; i < 10; i++) { const j = createJourney({ kind: 'car', lane: i < 3 ? 'fast' : i === 9 ? 'shaheen' : 'car', extras: i < 2 ? 'kiosk' : 'none' }, 0); S.start(j); j.to('recognise', 0); j.to('exit', 180 + i * 4); j.to('done', 240); S.finish(j); }
  S.order('in-lane-kiosk'); S.delivered();
  const s = S.stats();
  assert.equal(s.completed, 10); assert.equal(s.vehiclesPerHour, 10); assert.equal(s.fastLaneShare, 30); assert.equal(s.shaheenUse, 1);
  assert.equal(s.attachRate, 20); assert.equal(s.ordersByChannel['in-lane-kiosk'], 1); assert.equal(s.carWindowDeliveries, 1); assert.ok(s.medianDwell >= 188 && s.medianDwell <= 200);
});
test('crowd agents reach their goals without overlapping', () => {
  const a = createAgent({ x: 0, z: 0, path: [[10, 0]] }), b = createAgent({ x: 10, z: 0.1, path: [[0, 0.1]] });
  let minD = 99;
  for (let i = 0; i < 600; i++) { stepCrowd([a, b], 0.05); minD = Math.min(minD, Math.hypot(a.x - b.x, a.z - b.z)); }
  assert.ok(a.done && b.done, 'arrived'); assert.ok(minD > 0.45, `minD ${minD}`);
});
