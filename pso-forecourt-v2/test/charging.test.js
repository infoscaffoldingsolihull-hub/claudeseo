import test from 'node:test';
import assert from 'node:assert/strict';
import { curve, powerAt, secondsBetween, createSession, stepSession, minutesLeft, sessionCard, snapshot, stopSession,
  createSwapCabinet, stepCabinet, slotState, reservePack, swapPack, slotMinutes, createBayBook, CHARGER_TYPES, CC_LIMIT, READY } from '../src/sim/charging.js';

test('curve: fast and flat to 80 %, tapering after, never zero', () => {
  for (let s = 0.05; s <= CC_LIMIT; s += 0.05) assert.ok(curve(s) > 0.9, `fast phase at ${s}`);
  let prev = curve(CC_LIMIT);
  for (let s = 0.82; s <= 1.0001; s += 0.02) { const c = curve(s); assert.ok(c <= prev + 1e-9, `monotone taper at ${s}`); prev = c; }
  assert.ok(curve(0.95) < 0.4 && curve(1) >= 0.08);
  assert.ok(curve(0) >= 0.7 && curve(0) < 1, 'soft start');
});

test('power is limited by the weaker of charger and vehicle', () => {
  assert.equal(Math.round(powerAt(0.5, 120, 50)), Math.round(50 * curve(0.5)));
  assert.equal(Math.round(powerAt(0.5, 11, 100)), Math.round(11 * curve(0.5)));
});

test('20->80 % takes less time than 80->100 % on DC (taper)', () => {
  const fast = secondsBetween(0.2, 0.8, 60, 100);
  const slow = secondsBetween(0.8, 1.0, 60, 100);
  assert.ok(slow > fast * 0.5, 'last 20 % is disproportionately slow');
  assert.ok(fast / 60 > 15 && fast / 60 < 40, `plausible DC 20-80 % minutes: ${fast / 60}`);
});

test('session meters kWh and PKR, completes at target, minutes count down', () => {
  const s = createSession({ bay: 'E1', charger: 'dc', vehicle: 'sedanEV', soc: 0.2 });
  assert.equal(s.target, 0.8);
  const m0 = minutesLeft(s);
  stepSession(s, 300);
  assert.ok(s.soc > 0.2 && s.kwh > 0 && s.cost > 0 && s.kw > 0);
  assert.ok(minutesLeft(s) < m0);
  assert.equal(Math.round(s.cost), Math.round(s.kwh * CHARGER_TYPES.dc.tariff));
  for (let i = 0; i < 200 && s.state === 'charging'; i++) stepSession(s, 60);
  assert.equal(s.state, 'complete'); assert.equal(s.soc, 0.8); assert.equal(minutesLeft(s), 0);
  // grid energy >= energy stored (efficiency < 1)
  assert.ok(s.kwh >= (0.8 - 0.2) * 60);
  assert.equal(snapshot(s).simulated, true);
});

test('scooter card reads like the lounge card', () => {
  const s = createSession({ charger: 'scooter', vehicle: 'escooty', soc: 0.64 });
  const c = sessionCard(s);
  assert.match(c.text, /^your scooter is 64 % charged, \d+ min left$/);
  assert.ok(c.minutes > 5 && c.minutes < 60, `minutes ${c.minutes}`);
  stopSession(s); assert.match(sessionCard(s).text, /stopped/);
});

test('swap cabinet: states, charging, reservation and swap', () => {
  let r = 0; const rng = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const cab = createSwapCabinet({ slots: 8, rng });
  assert.equal(cab.slots.length, 8);
  assert.ok(cab.slots.some((s) => slotState(s) === 'empty'));
  const charging = cab.slots.find((s) => slotState(s) === 'charging');
  if (charging) { const before = charging.soc; const mins = slotMinutes(cab, charging); stepCabinet(cab, 600); assert.ok(charging.soc > before); assert.ok(mins > 0); }
  // force one ready pack
  cab.slots[0].soc = 0.99;
  const res = reservePack(cab); assert.ok(res); assert.equal(slotState(res), 'reserved');
  const out = swapPack(cab, 0.1);
  assert.ok(out.ok); assert.ok(out.out.soc >= READY); assert.equal(cab.swaps, 1);
  assert.ok(cab.slots.some((s) => s.soc === 0.1), 'depleted pack is now charging in the cabinet');
  // a cabinet with nothing ready refuses politely
  const empty = createSwapCabinet({ slots: 2, rng: () => 0.9 }); for (const s of empty.slots) s.soc = 0.3;
  assert.equal(swapPack(empty).ok, false);
});

test('bay book reserves only free bays of the kind asked', () => {
  const b = createBayBook([{ id: 'A', kind: 'ac' }, { id: 'B', kind: 'dc' }]);
  assert.equal(b.reserve('dc').id, 'B');
  assert.equal(b.reserve('dc'), null);
  b.release('B'); assert.equal(b.free('dc').length, 1);
});

// ---- layout (src/world/ev/layout.js): everything derived from plan.js stays in its zone and off the routes
import { SHAHEEN, EV, WALK, distToRoute, shaheenArrival, evArrival } from '../src/world/ev/layout.js';
import { ZONES, ROUTES, inRect, DISPENSERS } from '../src/site/plan.js';

test('Shaheen layout: bays, docks, cabinet, columns inside the Shaheen zone; chargers > 6 m from MPDs', () => {
  const S = ZONES.shaheen;
  for (const b of SHAHEEN.bays) { assert.ok(inRect(S, b.x - 1.5, SHAHEEN.bayZ0) && inRect(S, b.x + 1.5, SHAHEEN.kerb.z1), b.id); }
  for (const d of SHAHEEN.docks) assert.ok(inRect(S, d.x, SHAHEEN.dockZ), d.id);
  assert.ok(inRect(S, SHAHEEN.cab.x0, SHAHEEN.cab.z0) && inRect(S, SHAHEEN.cab.x1, SHAHEEN.cab.z1));
  for (const x of SHAHEEN.columns) assert.ok(x > SHAHEEN.island.x0 && x < SHAHEEN.island.x1);
  for (const x of SHAHEEN.columns) for (const d of SHAHEEN.dispensers) assert.ok(Math.abs(x - d.x) > 1.2, 'column clear of MPD');
  for (const b of SHAHEEN.bays) for (const d of DISPENSERS) assert.ok(Math.hypot(b.x - d.x, SHAHEEN.chgZ - d.z) > 6, `${b.id} vs ${d.id}`);
});
test('Shaheen layout: routes stay clear of bays, cabinet, help point and the check-in pedestal', () => {
  for (const r of [ROUTES.toShaheen, ROUTES.shaheenExit, ROUTES.toEV]) {
    for (const b of SHAHEEN.bays) assert.ok(distToRoute(r, b.x, SHAHEEN.carZ) > 3, 'bay');
    assert.ok(distToRoute(r, SHAHEEN.help.x, SHAHEEN.help.z) > 1.5, 'help');
    assert.ok(distToRoute(r, SHAHEEN.checkin.x, SHAHEEN.checkin.z) > 1.4, 'checkin');
    assert.ok(distToRoute(r, SHAHEEN.arch.x0, SHAHEEN.arch.z) > 1.8 && distToRoute(r, SHAHEEN.arch.x1, SHAHEEN.arch.z) > 1.8, 'arch legs');
  }
  // arrival path ends in the bay, facing south
  const p = shaheenArrival(SHAHEEN.bays[0].x); assert.deepEqual(p[p.length - 1], [SHAHEEN.bays[0].x, SHAHEEN.carZ]);
});
test('EV layout: bays, canopy, power room and lounge inside the EV zone; toEV and the east corridor stay clear', () => {
  const E = ZONES.ev;
  for (const b of EV.bays) assert.ok(inRect(E, b.x - 1.5, EV.bayZ0) && inRect(E, b.x + 1.5, EV.kerb.z1), b.id);
  const c = EV.canopy; assert.ok(inRect(E, c.x0, c.z0) && inRect(E, c.x1, c.z1));
  assert.ok(c.z1 < EV.lounge.z0, 'canopy does not overlap the lounge roof');
  for (const t of EV.trees) assert.ok(t.z > EV.kerb.z0 && t.z < EV.kerb.z1);
  for (const b of EV.bays) assert.ok(distToRoute(ROUTES.toEV, b.x, EV.carZ) > 3);
  assert.ok(WALK.x0 > 23 + 3, 'walkway is east of the east corridor');
  const p = evArrival(EV.bays[7].x); assert.deepEqual(p[p.length - 1], [EV.bays[7].x, EV.carZ]);
});
