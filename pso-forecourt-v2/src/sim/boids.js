// BOIDS — pure flocking for sky flocks and ground herds (Reynolds 1987):
// separation, alignment, cohesion, plus a home attractor, altitude band,
// soft bounds and a scatter impulse away from threats (a low drone, a
// sprinting player). Also V-formation slots and thermal circling helpers.
// Data lives in typed arrays; stepping allocates nothing. No THREE, no DOM.

/**
 * opts: { n, rng, centre:[x,y,z], spread, speed:[min,max], radius (neighbour),
 *         sep (separation distance), weights:{sep,ali,coh,home}, alt:[min,max], ground:false }
 */
export function createFlock(opts) {
  const n = opts.n, rng = opts.rng || (() => 0.5);
  const f = {
    n, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), acc: new Float32Array(n * 3),
    centre: opts.centre ? [...opts.centre] : [0, 30, 0], spread: opts.spread ?? 20,
    minSpeed: opts.speed?.[0] ?? 6, maxSpeed: opts.speed?.[1] ?? 12,
    radius: opts.radius ?? 8, sepDist: opts.sep ?? 2.2,
    w: { sep: 1.6, ali: 1.0, coh: 0.8, home: 0.5, alt: 1.2, ...(opts.weights || {}) },
    alt: opts.alt || [15, 60], ground: !!opts.ground, bounds: opts.bounds || null,
    scatter: 0, scatterAt: [0, 0, 0], panic: new Float32Array(n),
  };
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * f.spread;
    f.pos[i * 3] = f.centre[0] + Math.cos(a) * r;
    f.pos[i * 3 + 1] = f.ground ? f.centre[1] : f.centre[1] + (rng() - 0.5) * 6;
    f.pos[i * 3 + 2] = f.centre[2] + Math.sin(a) * r;
    const h = rng() * Math.PI * 2, s = (f.minSpeed + f.maxSpeed) / 2;
    f.vel[i * 3] = Math.cos(h) * s; f.vel[i * 3 + 1] = 0; f.vel[i * 3 + 2] = Math.sin(h) * s;
  }
  return f;
}

/** Make the flock flee from (x,y,z) within radius r for a few seconds. */
export function scatterFrom(f, x, y, z, strength = 1) {
  f.scatterAt[0] = x; f.scatterAt[1] = y; f.scatterAt[2] = z; f.scatter = Math.max(f.scatter, strength);
  for (let i = 0; i < f.n; i++) {
    const dx = f.pos[i * 3] - x, dy = f.pos[i * 3 + 1] - y, dz = f.pos[i * 3 + 2] - z;
    if (dx * dx + dy * dy + dz * dz < 40 * 40) f.panic[i] = Math.max(f.panic[i], 2.5 * strength);
  }
}

/** One simulation step (dt seconds). Allocation-free. */
export function stepFlock(f, dt) {
  const { n, pos, vel, acc, w } = f;
  const R2 = f.radius * f.radius, S2 = f.sepDist * f.sepDist;
  for (let i = 0; i < n; i++) {
    const ix = i * 3;
    let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, cnt = 0;
    const px = pos[ix], py = pos[ix + 1], pz = pos[ix + 2];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const jx = j * 3;
      const dx = pos[jx] - px, dy = pos[jx + 1] - py, dz = pos[jx + 2] - pz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2) continue;
      cnt++;
      ax += vel[jx]; ay += vel[jx + 1]; az += vel[jx + 2];
      cx += dx; cy += dy; cz += dz;
      if (d2 < S2 && d2 > 1e-6) { const k = 1 / d2; sx -= dx * k; sy -= dy * k; sz -= dz * k; }
    }
    let fx = 0, fy = 0, fz = 0;
    if (cnt) {
      fx += sx * w.sep * 4; fy += sy * w.sep * 4; fz += sz * w.sep * 4;
      fx += (ax / cnt - vel[ix]) * w.ali * 0.5; fy += (ay / cnt - vel[ix + 1]) * w.ali * 0.5; fz += (az / cnt - vel[ix + 2]) * w.ali * 0.5;
      fx += (cx / cnt) * w.coh * 0.25; fy += (cy / cnt) * w.coh * 0.25; fz += (cz / cnt) * w.coh * 0.25;
    }
    // home attractor (grows outside the spread radius)
    const hx = f.centre[0] - px, hz = f.centre[2] - pz, hd = Math.hypot(hx, hz);
    if (hd > f.spread * 0.5) { const k = w.home * (hd - f.spread * 0.5) / f.spread; fx += hx / hd * k * 4; fz += hz / hd * k * 4; }
    // altitude band
    if (f.ground) { fy += (f.centre[1] - py) * 6; }
    else {
      if (py < f.alt[0]) fy += (f.alt[0] - py) * w.alt;
      else if (py > f.alt[1]) fy -= (py - f.alt[1]) * w.alt;
      fy -= vel[ix + 1] * 0.3;
    }
    // hard bounds (rectangle) for ground flocks / enclosures
    if (f.bounds) {
      const b = f.bounds;
      if (px < b.x0) fx += (b.x0 - px) * 8; else if (px > b.x1) fx -= (px - b.x1) * 8;
      if (pz < b.z0) fz += (b.z0 - pz) * 8; else if (pz > b.z1) fz -= (pz - b.z1) * 8;
    }
    // panic: flee the scatter point and climb
    if (f.panic[i] > 0) {
      const dx = px - f.scatterAt[0], dy = py - f.scatterAt[1], dz = pz - f.scatterAt[2];
      const d = Math.hypot(dx, dy, dz) || 1;
      const k = 30 * Math.min(1, f.panic[i]);
      fx += dx / d * k; fz += dz / d * k; if (!f.ground) fy += Math.abs(dy / d) * k * 0.5 + k * 0.3;
      f.panic[i] = Math.max(0, f.panic[i] - dt);
    }
    acc[ix] = fx; acc[ix + 1] = fy; acc[ix + 2] = fz;
  }
  let maxP = 0;
  for (let i = 0; i < n; i++) {
    const ix = i * 3;
    vel[ix] += acc[ix] * dt; vel[ix + 1] += acc[ix + 1] * dt; vel[ix + 2] += acc[ix + 2] * dt;
    const panicBoost = f.panic[i] > 0 ? 1.6 : 1;
    const sp = Math.hypot(vel[ix], vel[ix + 1], vel[ix + 2]) || 1e-6;
    const mx = f.maxSpeed * panicBoost, mn = f.minSpeed;
    const c = sp > mx ? mx / sp : sp < mn ? mn / sp : 1;
    vel[ix] *= c; vel[ix + 1] *= c; vel[ix + 2] *= c;
    pos[ix] += vel[ix] * dt; pos[ix + 1] += vel[ix + 1] * dt; pos[ix + 2] += vel[ix + 2] * dt;
    if (f.ground) pos[ix + 1] = f.centre[1];
    if (f.panic[i] > maxP) maxP = f.panic[i];
  }
  f.scatter = maxP;
  return f;
}

/** Slot offset (right, back) for bird i in a V formation behind a leader (i = 0 leads). */
export function vSlot(i, spacing = 2.4, angleDeg = 35) {
  if (i === 0) return [0, 0];
  const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2);
  const a = (angleDeg * Math.PI) / 180;
  return [side * Math.sin(a) * spacing * rank, Math.cos(a) * spacing * rank];
}

/** Position on a rising thermal spiral (black kites): returns [x, y, z] into out. */
export function thermalPos(cx, cz, baseY, radius, t, phase, climb = 0.4, out = [0, 0, 0]) {
  const a = t * (6 / radius) + phase; // ~6 m/s along the circle
  const y = baseY + ((t * climb + phase * 10) % 40);
  out[0] = cx + Math.cos(a) * radius; out[1] = y; out[2] = cz + Math.sin(a) * radius;
  return out;
}

/** Mean nearest-neighbour distance (diagnostics / tests). */
export function meanNearest(f) {
  let s = 0;
  for (let i = 0; i < f.n; i++) {
    let best = Infinity;
    for (let j = 0; j < f.n; j++) {
      if (i === j) continue;
      const dx = f.pos[i * 3] - f.pos[j * 3], dy = f.pos[i * 3 + 1] - f.pos[j * 3 + 1], dz = f.pos[i * 3 + 2] - f.pos[j * 3 + 2];
      best = Math.min(best, Math.hypot(dx, dy, dz));
    }
    s += best;
  }
  return s / f.n;
}
