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

// ---- site routes (src/traffic/layout.js): on paved ground, clear of buildings, lounges and islands
import { carRoute, parkInRoute, parkOutRoute, motoRoute, shaheenRoute, evRoute, evExitRoute, evBackOut, EV_BAYS, tankerRoute, tankerExitRoute, solidRects, PARK, HANDOVER_X } from '../src/traffic/layout.js';
import { chaikin } from '../src/traffic/path.js';
import { ISLANDS, SITE, ROAD, GATES, TANKER_STOP } from '../src/site/plan.js';

function sample(pts) { const p = chaikin(pts, 2); const out = []; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1]; const L = Math.hypot(bx - ax, bz - az); for (let s = 0; s < L; s += 0.25) out.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]); } return out; }
function checkRoute(name, pts, half = 0.95) {
  const solids = solidRects();
  for (const [x, z] of sample(pts)) {
    for (const r of solids) assert.ok(!(x > r.x0 - half && x < r.x1 + half && z > r.z0 - half && z < r.z1 + half), `${name} hits ${r.what} at (${x.toFixed(1)},${z.toFixed(1)})`);
    const onRoad = z <= ROAD.south.z1 && z >= ROAD.south.z0 && x <= ROAD.x1 && x >= ROAD.x0;
    const inSite = x > SITE.x0 + half && x < SITE.x1 - half && z > SITE.z0 && z < SITE.z1;
    const atGate = z > ROAD.footSouth.z0 - 0.1 && z <= SITE.z0 + 0.1 && [GATES.in, GATES.out].some((g) => x > g.x0 - 4 && x < g.x1 + 4);
    assert.ok(onRoad || inSite || atGate, `${name} leaves the paved network at (${x.toFixed(1)},${z.toFixed(1)})`);
  }
}
test('every customer route stays on the road / plot and clear of buildings, lounges and islands', () => {
  for (const i of ISLANDS) for (const s of [-1, 1]) checkRoute(`car i${i.id}${s}`, carRoute(i.id, s));
  checkRoute('wash', carRoute(4, 1, 'wash'));
  for (const b of [PARK.bays[0], PARK.bays.at(-1)]) { checkRoute('park-in', parkInRoute(b)); checkRoute('park-out N', parkOutRoute(b, 4, -1)); checkRoute('park-out S', parkOutRoute(b, 4, 1)); }
  checkRoute('moto', motoRoute(), 0.5); checkRoute('shaheen', shaheenRoute()); for (const b of EV_BAYS) { checkRoute(`ev ${b.id}`, evRoute(b.x)); checkRoute(`ev-back ${b.id}`, evBackOut(b.x), 0.8); checkRoute(`ev-exit ${b.id}`, evExitRoute(b.x)); }
  checkRoute('tanker', tankerRoute(), 1.3); checkRoute('tanker-exit', tankerExitRoute(TANKER_STOP), 1.3);
  assert.ok(HANDOVER_X < GATES.out.x0 && PARK.bays.length >= 20);
});
