// DRONE FLIGHT MODEL (pure: no THREE, no DOM). A GPS-stabilised quadcopter:
// stick input sets a target velocity in the drone's frame; acceleration is
// limited per mode (Cine / Normal / Sport); the body tilts into motion and into
// the wind; wind drifts it slightly; the battery drains faster in Sport and in
// wind; the geofence and the 120 m altitude limit (a game rule) are hard walls;
// return-to-home triggers itself while there is still enough charge to get
// home and land. Heading: yaw = 0 faces north (-Z); forward = (-sin yaw, -cos yaw).

export const MODES = {
  cine: { id: 'cine', name: 'Cine', maxH: 4.5, maxUp: 1.5, maxDown: 1.2, acc: 1.8, yawRate: 0.5, tilt: 0.2, drain: 1.0 },
  normal: { id: 'normal', name: 'Normal', maxH: 10, maxUp: 4, maxDown: 3, acc: 4.5, yawRate: 1.3, tilt: 0.42, drain: 1.0 },
  sport: { id: 'sport', name: 'Sport', maxH: 19, maxUp: 6, maxDown: 4.5, acc: 9.5, yawRate: 2.4, tilt: 0.62, drain: 1.45 },
};
export const MODE_ORDER = ['cine', 'normal', 'sport'];
export const LIMITS = {
  fence: { x0: -250, x1: 250, z0: -200, z1: 200 }, // the district
  maxAlt: 120, // metres above take-off ground: a GAME RULE (mirrors the common 120 m / 400 ft rule)
  hoverEnduranceS: 17.5 * 60, // Normal mode hover in still air
  rthSpeed: 9, rthMinAlt: 30, landSpeed: 2.2, margin: 0.04,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const len2 = (x, z) => Math.hypot(x, z);

export function createDrone({ x = 0, y = 0, z = 0, yaw = 0, mode = 'normal', battery = 1 } = {}) {
  return {
    pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, yaw, yawRate: 0, pitch: 0, roll: 0,
    home: { x, y, z }, ground: y, battery, mode, phase: 'landed', // landed | flying | rth | landing
    rthReason: null, t: 0, throttle: 0, warnings: [], fenceHit: false, altHit: false, flightTime: 0, dist: 0,
  };
}

export function setMode(d, mode) { if (MODES[mode]) d.mode = mode; return d.mode; }
export function cycleMode(d) { return setMode(d, MODE_ORDER[(MODE_ORDER.indexOf(d.mode) + 1) % MODE_ORDER.length]); }
export function setHome(d, x, y, z) { d.home = { x, y, z }; }

/** Battery fraction drained per second in the current conditions. */
export function drainRate(d, windSpeed = 0) {
  const m = MODES[d.mode];
  const hs = len2(d.vel.x, d.vel.z);
  const load = 1 + 0.35 * Math.min(1, hs / 19) ** 2 + 0.25 * Math.max(0, d.vel.y) / 6 + 0.028 * Math.max(0, windSpeed - 2);
  return (m.drain * load) / LIMITS.hoverEnduranceS;
}

/** Seconds of flight left at the present drain. */
export function timeLeft(d, windSpeed = 0) { return d.battery / Math.max(1e-9, drainRate(d, windSpeed)); }

/** Battery needed to fly home from here and land (with the RTH profile), plus a margin. */
export function rthReserve(d, windSpeed = 0) {
  const dist = len2(d.pos.x - d.home.x, d.pos.z - d.home.z);
  const alt = d.pos.y - d.home.y;
  const climb = Math.max(0, Math.min(LIMITS.rthMinAlt, LIMITS.maxAlt) - alt) / 4;
  const cruise = dist / LIMITS.rthSpeed;
  const land = Math.max(alt, LIMITS.rthMinAlt) / LIMITS.landSpeed + 4;
  const rate = (MODES.normal.drain * (1.25 + 0.035 * Math.max(0, windSpeed - 2))) / LIMITS.hoverEnduranceS;
  return (climb + cruise + land) * rate + LIMITS.margin;
}

export function startRTH(d, reason = 'user') { if (d.phase === 'landed') return; d.phase = 'rth'; d.rthReason = reason; }
export function cancelRTH(d) { if (d.phase === 'rth' && d.rthReason === 'user') { d.phase = 'flying'; d.rthReason = null; return true; } return false; }
export function takeOff(d) { if (d.phase === 'landed' && d.battery > 0.02) { d.phase = 'flying'; d.vel.y = 1.5; d.pos.y += 0.05; } }

/**
 * Advance one step.
 * inp: { fwd, right, up, yaw } each -1..1 (sticks), or inp.target = { x, y, z, speed } (autopilot), inp.yawTo (absolute yaw for autopilot)
 * env: { wind: {x, z, speed}, floorAt(x, z) -> lowest safe altitude (ground or roof + clearance), groundAt(x, z) }
 */
export function stepDrone(d, inp, dt, env = {}) {
  dt = Math.min(dt, 0.1);
  const m = MODES[d.mode];
  const wind = env.wind || { x: 0, z: 0, speed: 0 };
  const floorAt = env.floorAt || (() => 0);
  const groundAt = env.groundAt || floorAt;
  d.t += dt; d.warnings.length = 0;
  if (d.phase === 'landed') {
    d.vel.x = d.vel.y = d.vel.z = 0; d.pitch = d.roll = 0; d.throttle = 0;
    if ((inp.up || 0) > 0.3 && d.battery > 0.02) takeOff(d); else return d;
  }
  d.flightTime += dt;
  // automatic RTH before the battery is too low to get home
  const reserve = rthReserve(d, wind.speed);
  if (d.phase === 'flying' && d.battery <= reserve) { d.phase = 'rth'; d.rthReason = 'battery'; }
  if (d.battery < reserve * 0.8) d.warnings.push('BATTERY CRITICAL');
  else if (d.battery < reserve + 0.06) d.warnings.push('LOW BATTERY');

  // ---------- desired velocity (world frame)
  let dvx = 0, dvy = 0, dvz = 0, acc = m.acc, maxH = m.maxH, yawCmd = 0, yawTarget = null;
  const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw);
  if (d.phase === 'rth' || d.phase === 'landing') {
    acc = Math.max(acc, MODES.normal.acc); maxH = LIMITS.rthSpeed;
    const hx = d.home.x - d.pos.x, hz = d.home.z - d.pos.z, hd = len2(hx, hz);
    const alt = d.pos.y - d.home.y;
    if (d.phase === 'rth') {
      const wantAlt = Math.min(LIMITS.maxAlt, Math.max(LIMITS.rthMinAlt, hd > 25 ? LIMITS.rthMinAlt : alt));
      if (hd > 25 && alt < wantAlt - 1) { dvy = 4; } // climb first
      else {
        const sp = Math.min(LIMITS.rthSpeed, hd * 0.6);
        dvx = hd > 1e-3 ? hx / hd * sp : 0; dvz = hd > 1e-3 ? hz / hd * sp : 0;
        dvy = clamp((wantAlt - alt) * 0.5, -2, 2);
        if (hd > 3) yawTarget = Math.atan2(-hx, -hz);
        if (hd < 1.2) d.phase = 'landing';
      }
    } else {
      const sp = Math.min(2, hd);
      dvx = hd > 1e-3 ? hx / hd * sp : 0; dvz = hd > 1e-3 ? hz / hd * sp : 0;
      dvy = -(alt > 4 ? LIMITS.landSpeed : 0.9);
    }
  } else if (inp.target) {
    const tx = inp.target.x - d.pos.x, ty = inp.target.y - d.pos.y, tz = inp.target.z - d.pos.z;
    const dist = Math.hypot(tx, ty, tz), sp = Math.min(inp.target.speed ?? m.maxH, dist * 1.2);
    if (dist > 1e-3) { dvx = tx / dist * sp; dvy = ty / dist * sp; dvz = tz / dist * sp; }
    maxH = Math.max(maxH, inp.target.speed ?? 0); acc = Math.max(acc, MODES.normal.acc);
    if (inp.yawTo !== undefined && inp.yawTo !== null) yawTarget = inp.yawTo;
  } else {
    const f = clamp(inp.fwd || 0, -1, 1), r = clamp(inp.right || 0, -1, 1);
    // stick frame -> world: forward (-sin, -cos), right (cos, -sin)
    dvx = (-sy * f + cy * r) * m.maxH; dvz = (-cy * f - sy * r) * m.maxH;
    const u = clamp(inp.up || 0, -1, 1);
    dvy = u > 0 ? u * m.maxUp : u * m.maxDown;
    yawCmd = clamp(inp.yaw || 0, -1, 1) * m.yawRate;
  }
  // limit horizontal desire
  const dh = len2(dvx, dvz); if (dh > maxH) { dvx *= maxH / dh; dvz *= maxH / dh; }

  // ---------- geofence: no velocity further out near the wall
  const F = LIMITS.fence, edge = 12;
  d.fenceHit = false;
  if (d.pos.x > F.x1 - edge && dvx > 0) { dvx *= Math.max(0, (F.x1 - d.pos.x) / edge); d.fenceHit = true; }
  if (d.pos.x < F.x0 + edge && dvx < 0) { dvx *= Math.max(0, (d.pos.x - F.x0) / edge); d.fenceHit = true; }
  if (d.pos.z > F.z1 - edge && dvz > 0) { dvz *= Math.max(0, (F.z1 - d.pos.z) / edge); d.fenceHit = true; }
  if (d.pos.z < F.z0 + edge && dvz < 0) { dvz *= Math.max(0, (d.pos.z - F.z0) / edge); d.fenceHit = true; }
  const maxY = d.home.y + LIMITS.maxAlt;
  d.altHit = false;
  if (d.pos.y > maxY - 6 && dvy > 0) { dvy *= Math.max(0, (maxY - d.pos.y) / 6); d.altHit = true; }
  if (d.fenceHit) d.warnings.push('GEOFENCE');
  if (d.altHit) d.warnings.push('ALTITUDE LIMIT 120 m (GAME RULE)');

  // ---------- acceleration-limited velocity tracking
  const ax = dvx - d.vel.x, az = dvz - d.vel.z, ah = len2(ax, az), aMax = acc * dt;
  const k = ah > aMax ? aMax / ah : 1;
  const accX = ax * k / dt, accZ = az * k / dt;
  d.vel.x += ax * k; d.vel.z += az * k;
  d.vel.y += clamp(dvy - d.vel.y, -acc * 1.2 * dt, acc * 1.2 * dt);

  // yaw
  if (yawTarget !== null) {
    let e = yawTarget - d.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    yawCmd = clamp(e * 2, -Math.max(m.yawRate, 1.0), Math.max(m.yawRate, 1.0));
  }
  d.yawRate += (yawCmd - d.yawRate) * Math.min(1, dt * 6);
  d.yaw = Math.atan2(Math.sin(d.yaw + d.yawRate * dt), Math.cos(d.yaw + d.yawRate * dt));

  // wind drift (position hold is good, not perfect)
  const drift = d.mode === 'cine' ? 0.1 : d.mode === 'sport' ? 0.05 : 0.07;
  let nx = d.pos.x + (d.vel.x + wind.x * drift) * dt;
  let nz = d.pos.z + (d.vel.z + wind.z * drift) * dt;
  let ny = d.pos.y + d.vel.y * dt;
  // hard walls
  nx = clamp(nx, F.x0, F.x1); nz = clamp(nz, F.z0, F.z1);
  ny = Math.min(ny, maxY);
  const floor = d.phase === 'landing' ? groundAt(nx, nz) : floorAt(nx, nz);
  if (ny < floor) { ny = floor; if (d.vel.y < 0) d.vel.y = 0; }
  d.dist += Math.hypot(nx - d.pos.x, nz - d.pos.z);
  d.pos.x = nx; d.pos.y = ny; d.pos.z = nz;

  // touchdown
  if (d.phase === 'landing' && d.pos.y - groundAt(d.pos.x, d.pos.z) < 0.05) { d.phase = 'landed'; d.rthReason = null; d.vel.x = d.vel.y = d.vel.z = 0; }
  else if (d.phase === 'flying' && (inp.up || 0) < -0.3 && d.pos.y - groundAt(d.pos.x, d.pos.z) < 0.08 && len2(d.vel.x, d.vel.z) < 0.5) { d.phase = 'landed'; }

  // tilt into motion and into the wind (body frame: pitch + = nose down / moving forward)
  const tiltX = clamp((accX + wind.x * 0.06 + d.vel.x * 0.05) / 9.81, -m.tilt, m.tilt);
  const tiltZ = clamp((accZ + wind.z * 0.06 + d.vel.z * 0.05) / 9.81, -m.tilt, m.tilt);
  const fwdT = -sy * tiltX - cy * tiltZ, rightT = cy * tiltX - sy * tiltZ;
  d.pitch += (fwdT - d.pitch) * Math.min(1, dt * 8);
  d.roll += (rightT - d.roll) * Math.min(1, dt * 8);
  d.throttle = clamp(0.55 + d.vel.y * 0.08 + Math.hypot(d.pitch, d.roll) * 0.6, 0, 1);

  // battery
  d.battery = Math.max(0, d.battery - drainRate(d, wind.speed) * dt);
  if (d.battery <= 0 && d.phase !== 'landed') { d.phase = 'landing'; }
  return d;
}

/* ---------------- splines for autopilots (centripetal Catmull-Rom, arc-length parametrised) ---------------- */
export function makeSpline(points, { closed = false, samples = 24 } = {}) {
  const P = points.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1], z: p[2] } : p));
  const n = P.length;
  const get = (i) => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  function seg(i, t) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const tt = t1 + (t2 - t1) * t;
    const L = (a, b, ta, tb) => { const w = (tt - ta) / (tb - ta); return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w }; };
    const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
    const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
    return L(B1, B2, t1, t2);
  }
  // arc-length table
  const table = [{ s: 0, i: 0, t: 0 }];
  let total = 0, prev = seg(0, 0);
  for (let i = 0; i < segs; i++) for (let j = 1; j <= samples; j++) {
    const t = j / samples, p = seg(i, t);
    total += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z); prev = p;
    table.push({ s: total, i, t });
  }
  function locate(s) {
    s = clamp(s, 0, total);
    let lo = 0, hi = table.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (table[mid].s < s) lo = mid; else hi = mid; }
    const a = table[lo], b = table[hi];
    const w = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
    if (a.i === b.i) return { i: a.i, t: a.t + (b.t - a.t) * w };
    return { i: b.i, t: b.t * w }; // crossing into the next segment
  }
  return {
    length: total, points: P, segments: segs,
    at(s) { const { i, t } = locate(s); return seg(i, t); },
    /** Index of the control point segment at arc length s. */
    segmentAt(s) { return locate(s).i; },
    /** Arc length at the start of control point i. */
    sAtPoint(i) { if (i <= 0) return 0; const e = table.find((r) => r.i === i - 1 && r.t === 1); return e ? e.s : total; },
  };
}
