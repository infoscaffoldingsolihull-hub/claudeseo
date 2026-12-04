import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAR, BIKE, createVehicleState, stepVehicle, forwardOf, rightOf, collisionCircles } from '../src/sim/vehicle.js';

const DT = 1 / 60;
const open = { blocked: () => false, groundAt: () => 0 };
const run = (s, cfg, inp, secs, env = open) => { for (let t = 0; t < secs; t += DT) stepVehicle(s, cfg, inp, DT, env); return s; };

test('car reaches about 15 m/s and never exceeds top * boost', () => {
  const s = createVehicleState(CAR); s.engineOn = true;
  run(s, CAR, { throttle: 1 }, 30);
  assert.ok(s.speed > 14 && s.speed <= CAR.top + 1e-9, `speed ${s.speed}`);
  run(s, CAR, { throttle: 1, boost: true }, 30);
  assert.ok(s.speed <= CAR.top * CAR.boost + 1e-9);
});

test('engine off: no drive, the vehicle coasts to a stop', () => {
  const s = createVehicleState(CAR);
  run(s, CAR, { throttle: 1 }, 3);
  assert.equal(s.speed, 0);
  s.engineOn = true; run(s, CAR, { throttle: 1 }, 3); s.engineOn = false;
  run(s, CAR, {}, 10);
  assert.equal(s.speed, 0);
});

test('no turning at a standstill; turn rate bounded', () => {
  const s = createVehicleState(CAR, { heading: 1 }); s.engineOn = true;
  run(s, CAR, { steer: 1 }, 2);
  assert.equal(s.heading, 1);
  run(s, CAR, { throttle: 1, steer: 1 }, 5);
  assert.ok(Math.abs(s.turnRate) <= CAR.turn + 1e-9);
  assert.ok(Math.abs(s.steer) <= 1);
});

test('brake and reverse; reverse speed is bounded', () => {
  const s = createVehicleState(CAR); s.engineOn = true;
  run(s, CAR, { throttle: 1 }, 4); const v = s.speed;
  run(s, CAR, { throttle: -1 }, 0.5); assert.ok(s.speed < v);
  run(s, CAR, { throttle: -1 }, 10); assert.ok(s.speed < 0 && s.speed >= -CAR.reverseTop);
});

test('handbrake stops the car', () => {
  const s = createVehicleState(CAR); s.engineOn = true;
  run(s, CAR, { throttle: 1 }, 5);
  run(s, CAR, { handbrake: true }, 3);
  assert.equal(s.speed, 0);
});

test('heading 0 moves north (-Z), pi/2 moves west (-X)', () => {
  const s = createVehicleState(CAR); s.engineOn = true; run(s, CAR, { throttle: 1 }, 2);
  assert.ok(s.z < -1 && Math.abs(s.x) < 1e-6);
  const w = createVehicleState(CAR, { heading: Math.PI / 2 }); w.engineOn = true; run(w, CAR, { throttle: 1 }, 2);
  assert.ok(w.x < -1 && Math.abs(w.z) < 1e-6);
  const f = forwardOf(0), r = rightOf(0); assert.equal(f.z, -1); assert.equal(r.x, 1);
});

test('soft collision: the car stops at a wall without passing through', () => {
  const wall = { blocked: (x, z, h) => collisionCircles(CAR, x, z, h).some((c) => c.z < -20 + CAR.radius), groundAt: () => 0 };
  const s = createVehicleState(CAR); s.engineOn = true;
  run(s, CAR, { throttle: 1 }, 10, wall);
  assert.ok(s.z > -20, `z ${s.z}`);
  assert.ok(Math.abs(s.speed) < 0.5);
});

test('gravity drops the car onto lower ground and steps up kerbs', () => {
  const s = createVehicleState(CAR, { y: 2 });
  run(s, CAR, {}, 2);
  assert.ok(Math.abs(s.y) < 1e-3);
  const kerb = { blocked: () => false, groundAt: (x, z) => (z < -5 ? 0.15 : 0) };
  s.engineOn = true; run(s, CAR, { throttle: 1 }, 3, kerb);
  assert.ok(Math.abs(s.y - 0.15) < 0.01);
});

test('motorcycle leans into turns within its limit and is upright when straight', () => {
  const s = createVehicleState(BIKE); s.engineOn = true;
  run(s, BIKE, { throttle: 1 }, 4);
  assert.ok(Math.abs(s.lean) < 0.01);
  run(s, BIKE, { throttle: 1, steer: 1 }, 2);
  assert.ok(Math.abs(s.lean) > 0.1 && Math.abs(s.lean) <= BIKE.lean + 1e-9, `lean ${s.lean}`);
  assert.ok(s.speed <= BIKE.top * BIKE.boost);
});
