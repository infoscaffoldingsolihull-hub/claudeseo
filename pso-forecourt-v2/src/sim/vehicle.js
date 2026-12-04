// ARCADE VEHICLE MODEL (pure: no THREE, no DOM). Keeps V1's forgiving feel:
// immediate throttle, no turning at a standstill, less steering bite at speed,
// soft collisions (no damage, the vehicle slides along or simply stops).
// Heading convention matches the player: forward = (-sin h, 0, -cos h); h = 0 faces north (-Z).

export const CAR = {
  kind: 'car', top: 15.0, reverseTop: 6.0, acc: 8.0, brake: 19, drag: 4.2, engineBrake: 1.6, turn: 1.05, boost: 1.3,
  handbrake: 14, radius: 0.92, length: 4.42, width: 1.78, axle: 1.32, maxSteerAngle: 0.55, wheelR: 0.31, eye: 1.18, lean: 0,
  fuelTank: 40, // litres
};
export const BIKE = {
  kind: 'bike', top: 15.5, reverseTop: 2.0, acc: 10.0, brake: 16, drag: 3.4, engineBrake: 1.8, turn: 1.5, boost: 1.25,
  handbrake: 12, radius: 0.42, length: 1.95, width: 0.72, axle: 0.62, maxSteerAngle: 0.5, wheelR: 0.3, eye: 1.42, lean: 0.55,
  fuelTank: 10,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createVehicleState(cfg, { x = 0, z = 0, y = 0, heading = 0 } = {}) {
  return {
    kind: cfg.kind, x, y, z, heading, speed: 0, steer: 0, turnRate: 0, lean: 0, spin: 0, vy: 0,
    bodyPitch: 0, bodyRoll: 0, engineOn: false, handbrake: false, onGround: true, hit: false, odometer: 0,
  };
}

/** Forward unit vector for a heading. */
export function forwardOf(h) { return { x: -Math.sin(h), z: -Math.cos(h) }; }
/** Right unit vector for a heading. */
export function rightOf(h) { return { x: Math.cos(h), z: -Math.sin(h) }; }

/** Sample circles along the long axis (front, middle, rear) used for soft collisions. */
export function collisionCircles(cfg, x, z, h) {
  const f = forwardOf(h), half = cfg.length / 2 - cfg.radius * 0.9;
  if (cfg.kind === 'bike') return [{ x: x + f.x * half, z: z + f.z * half }, { x: x - f.x * half, z: z - f.z * half }];
  return [{ x: x + f.x * half, z: z + f.z * half }, { x, z }, { x: x - f.x * half, z: z - f.z * half }];
}

/**
 * Advance one step.
 * inp: { throttle -1..1 (negative = brake / reverse), steer -1..1 (+ = left), boost bool, handbrake bool }
 * env: { blocked(x, z, heading) -> bool, groundAt(x, z) -> y }
 * Returns the state (mutated).
 */
export function stepVehicle(s, cfg, inp, dt, env) {
  dt = Math.min(dt, 0.1);
  const thr = clamp(inp.throttle || 0, -1, 1), st = clamp(inp.steer || 0, -1, 1);
  const boost = inp.boost ? cfg.boost : 1;
  const prevSpeed = s.speed;
  s.handbrake = !!inp.handbrake;
  if (!s.engineOn) {
    // coasting: brakes still work, no drive
    if (thr < 0 && s.speed > 0) s.speed = Math.max(0, s.speed - cfg.brake * -thr * dt);
    else if (thr < 0 && s.speed < 0) s.speed = Math.min(0, s.speed + cfg.brake * -thr * dt);
    s.speed -= Math.sign(s.speed) * Math.min(Math.abs(s.speed), cfg.drag * dt);
  } else if (thr > 0) {
    if (s.speed < -0.2) s.speed = Math.min(0, s.speed + cfg.brake * dt); // braking out of reverse
    else s.speed += cfg.acc * boost * thr * (1 - Math.max(0, s.speed) / (cfg.top * boost) * 0.35) * dt;
  } else if (thr < 0) {
    if (s.speed > 0.2) s.speed = Math.max(0, s.speed - cfg.brake * -thr * dt);
    else s.speed -= 5.5 * -thr * dt; // reverse
  } else {
    s.speed -= Math.sign(s.speed) * Math.min(Math.abs(s.speed), (cfg.drag + cfg.engineBrake) * dt);
  }
  if (s.handbrake) s.speed -= Math.sign(s.speed) * Math.min(Math.abs(s.speed), cfg.handbrake * dt);
  s.speed = clamp(s.speed, -cfg.reverseTop, cfg.top * boost);
  if (Math.abs(s.speed) < 0.01 && thr === 0) s.speed = 0;

  s.steer += (st - s.steer) * Math.min(1, dt * 8);
  s.steer = clamp(s.steer, -1, 1);
  // no turning at a standstill; less bite at speed (forgiving)
  const as = Math.abs(s.speed);
  const grip = Math.min(1, as / 5.5) * (1 - Math.min(0.45, as / cfg.top * 0.45));
  s.turnRate = s.steer * cfg.turn * grip * (s.speed < 0 ? -1 : 1) * (s.handbrake && as > 4 ? 1.35 : 1);
  const nh = s.heading + s.turnRate * dt;

  const f = forwardOf(nh);
  const nx = s.x + f.x * s.speed * dt, nz = s.z + f.z * s.speed * dt;
  s.hit = false;
  if (!env.blocked(nx, nz, nh)) { s.x = nx; s.z = nz; s.heading = nh; } else {
    s.hit = true;
    // slide along the obstacle on one axis, else stop (no damage)
    // a glancing contact slides; a head-on one stops the vehicle
    if (Math.abs(f.x) > 0.3 && !env.blocked(nx, s.z, nh)) { s.x = nx; s.heading = nh; s.speed *= 0.9; } else if (Math.abs(f.z) > 0.3 && !env.blocked(s.x, nz, nh)) { s.z = nz; s.heading = nh; s.speed *= 0.9; } else if (!env.blocked(s.x, s.z, nh)) { s.heading = nh; s.speed = 0; } else s.speed = 0;
  }
  s.heading = Math.atan2(Math.sin(s.heading), Math.cos(s.heading));
  s.odometer += Math.abs(s.speed) * dt;

  // gravity onto the ground (kerbs step up softly, drops fall)
  const g = env.groundAt(s.x, s.z);
  if (s.y <= g + 0.02) { s.y += (g - s.y) * Math.min(1, dt * 14); s.vy = 0; s.onGround = true; } else {
    s.vy -= 9.81 * dt; s.y += s.vy * dt; if (s.y <= g) { s.y = g; s.vy = 0; s.onGround = true; } else s.onGround = false;
  }

  // body motion: squat/dive from longitudinal accel, roll from lateral accel; bikes lean into turns
  const longA = (s.speed - prevSpeed) / Math.max(dt, 1e-3), latA = s.turnRate * s.speed;
  s.bodyPitch += (clamp(-longA * 0.006, -0.05, 0.05) - s.bodyPitch) * Math.min(1, dt * 5);
  s.bodyRoll += (clamp(latA * 0.004, -0.06, 0.06) * (cfg.kind === 'bike' ? 0 : 1) - s.bodyRoll) * Math.min(1, dt * 5);
  const leanT = cfg.kind === 'bike' ? clamp(-Math.atan(latA / 9.81) * 0.9, -cfg.lean, cfg.lean) : 0;
  s.lean += (leanT - s.lean) * Math.min(1, dt * 6);
  s.spin += (s.speed * dt) / cfg.wheelR;
  return s;
}

/** Visual steering angle of the front wheels (radians). */
export const wheelAngle = (s, cfg) => s.steer * cfg.maxSteerAngle;
