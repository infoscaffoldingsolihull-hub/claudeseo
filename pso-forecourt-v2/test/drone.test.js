import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDrone, stepDrone, MODES, LIMITS, cycleMode, setMode, takeOff, startRTH, cancelRTH, timeLeft, drainRate, rthReserve, makeSpline } from '../src/sim/drone.js';

const DT = 1 / 30;
const fly = (d, inp, secs, env) => { for (let t = 0; t < secs; t += DT) stepDrone(d, inp, DT, env); return d; };
const hs = (d) => Math.hypot(d.vel.x, d.vel.z);

test('takes off with throttle up and stays landed otherwise', () => {
  const d = createDrone();
  fly(d, {}, 2);
  assert.equal(d.phase, 'landed'); assert.equal(d.pos.y, 0);
  fly(d, { up: 1 }, 3);
  assert.equal(d.phase, 'flying'); assert.ok(d.pos.y > 4, `climbed ${d.pos.y}`);
});

test('mode speed and acceleration limits: cine < normal < sport', () => {
  const res = {};
  for (const mode of ['cine', 'normal', 'sport']) {
    const d = createDrone({ y: 0, mode }); takeOff(d); fly(d, { up: 1 }, 3);
    // acceleration over the first half second is bounded by the mode limit
    const v0 = hs(d); stepDrone(d, { fwd: 1 }, 0.5, {}); const a = (hs(d) - v0) / 0.5;
    assert.ok(a <= MODES[mode].acc + 1e-6, `${mode} accel ${a} <= ${MODES[mode].acc}`);
    let top = 0; for (let t = 0; t < 8; t += DT) { stepDrone(d, { fwd: 1 }, DT, {}); top = Math.max(top, hs(d)); }
    res[mode] = top;
    assert.ok(res[mode] <= MODES[mode].maxH + 1e-6, `${mode} top ${res[mode]}`);
    assert.ok(res[mode] > MODES[mode].maxH * 0.95, `${mode} reaches its top speed`);
    assert.ok(Math.abs(d.pitch) <= MODES[mode].tilt + 1e-6, 'tilt within mode limit');
  }
  assert.ok(res.cine < res.normal && res.normal < res.sport);
});

test('tilts into motion (nose down when moving forward)', () => {
  const d = createDrone(); takeOff(d); fly(d, { up: 1 }, 2);
  fly(d, { fwd: 1 }, 0.6);
  assert.ok(d.pitch > 0.05, `pitch ${d.pitch}`);
  fly(d, { right: 1 }, 0.6);
  assert.ok(d.roll > 0.02, `roll ${d.roll}`);
});

test('mode cycling', () => {
  const d = createDrone();
  assert.equal(cycleMode(d), 'sport'); assert.equal(cycleMode(d), 'cine'); assert.equal(cycleMode(d), 'normal');
  assert.equal(setMode(d, 'bogus'), 'normal');
});

test('geofence holds the drone inside the district', () => {
  const d = createDrone({ x: 200, z: 150, mode: 'sport' }); takeOff(d); fly(d, { up: 1 }, 3);
  fly(d, { fwd: 0.7, right: 0.7 }, 60);
  const F = LIMITS.fence;
  assert.ok(d.pos.x <= F.x1 && d.pos.x >= F.x0 && d.pos.z <= F.z1 && d.pos.z >= F.z0);
  d.yaw = Math.PI / 2; fly(d, { fwd: 1 }, 60); // west
  assert.ok(d.pos.x >= F.x0);
});

test('altitude is capped at 120 m (game rule)', () => {
  const d = createDrone({ mode: 'sport' }); takeOff(d);
  fly(d, { up: 1 }, 60);
  assert.ok(d.pos.y <= LIMITS.maxAlt + 1e-6, `alt ${d.pos.y}`);
  assert.ok(d.pos.y > LIMITS.maxAlt - 3);
  assert.ok(d.warnings.some((w) => /120/.test(w)));
});

test('never goes below the floor (roofs, ground)', () => {
  const d = createDrone({ x: 0, z: 0 }); takeOff(d); fly(d, { up: 1 }, 2);
  fly(d, { fwd: 1, up: -1 }, 10, { floorAt: (x) => (x < -20 ? 7 : 0.5) });
  assert.ok(d.pos.y >= 0.5 - 1e-6);
});

test('battery endurance is ~15-20 min hovering in Normal, shorter in Sport and wind', () => {
  const d = createDrone(); d.phase = 'flying';
  const tNormal = timeLeft(d, 0) / 60;
  assert.ok(tNormal >= 15 && tNormal <= 20, `normal ${tNormal} min`);
  setMode(d, 'sport'); const tSport = timeLeft(d, 0) / 60;
  setMode(d, 'normal'); const tWind = timeLeft(d, 12) / 60;
  assert.ok(tSport < tNormal && tWind < tNormal);
  assert.ok(drainRate(d, 0) > 0);
});

test('auto return-to-home triggers and lands at home with charge left (far, high, windy)', () => {
  const wind = { x: 6, z: -3, speed: 6.7 };
  const d = createDrone({ x: 8, y: 6.4, z: 10, mode: 'sport', battery: 0.5 }); takeOff(d);
  fly(d, { up: 1 }, 4, { wind });
  // fly to the far corner of the fence, high up, in sport mode until the battery forces RTH
  let t = 0, triggered = false;
  const floorAt = () => 0, groundAt = (x, z) => (Math.hypot(x - 8, z - 10) < 3 ? 6.4 : 0);
  while (t < 3600 && d.phase !== 'landed') {
    const inp = d.phase === 'flying' ? (d.pos.y < 110 ? { up: 1, fwd: 1, yaw: 0 } : { fwd: 1, right: 0.4 }) : {};
    stepDrone(d, inp, DT, { wind, floorAt, groundAt });
    if (d.phase === 'rth' && d.rthReason === 'battery') triggered = true;
    t += DT;
  }
  assert.ok(triggered, 'battery RTH triggered');
  assert.equal(d.phase, 'landed');
  assert.ok(Math.hypot(d.pos.x - 8, d.pos.z - 10) < 2.5, `landed near home ${d.pos.x},${d.pos.z}`);
  assert.ok(d.battery > 0.01, `charge left ${d.battery}`);
});

test('manual RTH can be cancelled; battery RTH cannot', () => {
  const d = createDrone(); takeOff(d); fly(d, { up: 1 }, 2);
  startRTH(d, 'user'); assert.equal(d.phase, 'rth'); assert.ok(cancelRTH(d)); assert.equal(d.phase, 'flying');
  startRTH(d, 'battery'); assert.equal(cancelRTH(d), false);
});

test('reserve grows with distance from home', () => {
  const d = createDrone(); d.phase = 'flying';
  const r0 = rthReserve(d); d.pos.x = 200; d.pos.y = 80; const r1 = rthReserve(d);
  assert.ok(r1 > r0);
});

test('autopilot target following stays within limits', () => {
  const d = createDrone(); takeOff(d); fly(d, { up: 1 }, 2);
  fly(d, { target: { x: 50, y: 20, z: -40, speed: 8 } }, 30);
  assert.ok(Math.hypot(d.pos.x - 50, d.pos.y - 20, d.pos.z + 40) < 1.5);
});

test('spline is arc-length parametrised and passes through control points', () => {
  const sp = makeSpline([[0, 10, 0], [50, 20, 0], [50, 20, 50], [0, 10, 50]]);
  assert.ok(sp.length > 140 && sp.length < 200, `len ${sp.length}`);
  const a = sp.at(0), b = sp.at(sp.length);
  assert.deepEqual([a.x, a.y, a.z].map(Math.round), [0, 10, 0]);
  assert.deepEqual([b.x, b.y, b.z].map(Math.round), [0, 10, 50]);
  const p1 = sp.at(sp.sAtPoint(1));
  assert.ok(Math.hypot(p1.x - 50, p1.y - 20, p1.z) < 0.5);
  // even spacing
  const q = [0, 1, 2, 3].map((i) => sp.at(10 + i * 5));
  const ds = [1, 2, 3].map((i) => Math.hypot(q[i].x - q[i - 1].x, q[i].y - q[i - 1].y, q[i].z - q[i - 1].z));
  for (const x of ds) assert.ok(Math.abs(x - 5) < 0.3, `step ${x}`);
});
