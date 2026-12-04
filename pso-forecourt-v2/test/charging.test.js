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
