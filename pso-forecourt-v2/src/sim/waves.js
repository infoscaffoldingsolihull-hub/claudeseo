// LAKE WAVES — pure Gerstner wave model shared by the water shader (GLSL mirror
// in src/engine/water.js) and by CPU consumers (ducks bob, koi depth, tests).
// No THREE, no DOM. Units: metres, seconds. +X east, +Z south.

const G = 9.81;

/**
 * Base wave set for a small sheltered lake: a few wind-aligned components and
 * two cross components. Amplitudes are for calm conditions (scaled by wind).
 * dirOffset is radians relative to the wind direction.
 */
export const BASE_WAVES = [
  { len: 3.1, amp: 0.022, steep: 0.55, dirOffset: 0.0 },
  { len: 1.9, amp: 0.014, steep: 0.5, dirOffset: 0.42 },
  { len: 1.2, amp: 0.009, steep: 0.45, dirOffset: -0.55 },
  { len: 0.73, amp: 0.005, steep: 0.4, dirOffset: 0.95 },
];

/**
 * Wave parameters for a wind state. wind = {x, z, strength 0..1}, storm 0..1.
 * Returns an array of {dx, dz, k, w, amp, q} ready for evaluation (and for
 * uploading to the shader as vec4s).
 */
export function waveParams(wind = { x: 1, z: 0, strength: 0.2 }, storm = 0) {
  const wl = Math.hypot(wind.x, wind.z) || 1;
  const wa = Math.atan2(wind.z / wl, wind.x / wl);
  const s = clamp01(wind.strength ?? 0.2);
  // a lake never builds real swell: amplitude grows ~ linearly with wind, plus storm chop
  const gain = 0.35 + s * 1.6 + clamp01(storm) * 1.8;
  const out = [];
  for (const w of BASE_WAVES) {
    const a = wa + w.dirOffset;
    const k = (2 * Math.PI) / w.len;
    const omega = Math.sqrt(G * k); // deep-water dispersion
    const amp = w.amp * gain;
    // steepness Q limited so that sum(Q*k*A) <= 1 (no loops in the surface)
    out.push({ dx: Math.cos(a), dz: Math.sin(a), k, w: omega, amp, q: w.steep });
  }
  normaliseSteepness(out);
  return out;
}

/** Keep sum(q_i * k_i * a_i) below 0.9 so the Gerstner surface never self-intersects. */
export function normaliseSteepness(waves) {
  let s = 0;
  for (const w of waves) s += w.q * w.k * w.amp;
  if (s > 0.9) { const f = 0.9 / s; for (const w of waves) w.q *= f; }
  return waves;
}

/** Upper bound of |height| for a parameter set (sum of amplitudes). */
export function maxHeight(waves) { let h = 0; for (const w of waves) h += Math.abs(w.amp); return h; }

/**
 * Evaluate the Gerstner surface at rest position (x, z) and time t.
 * fade (0..1) scales displacement (0 at the shoreline so the rim never gaps).
 * Writes into out = {x, y, z, nx, ny, nz} and returns it.
 */
export function gerstner(waves, x, z, t, fade = 1, out = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 }) {
  let px = 0, py = 0, pz = 0, nx = 0, nz = 0, ny = 1;
  for (const w of waves) {
    const ph = w.k * (w.dx * x + w.dz * z) - w.w * t;
    const c = Math.cos(ph), s = Math.sin(ph);
    const qa = w.q * w.amp;
    px += qa * w.dx * c; pz += qa * w.dz * c; py += w.amp * s;
    const wa = w.k * w.amp;
    nx -= w.dx * wa * c; nz -= w.dz * wa * c; ny -= w.q * wa * s;
  }
  out.x = x + px * fade; out.z = z + pz * fade; out.y = py * fade;
  const l = Math.hypot(nx * fade, ny, nz * fade) || 1;
  out.nx = (nx * fade) / l; out.ny = ny / l; out.nz = (nz * fade) / l;
  return out;
}

/** Height only (cheap; ignores horizontal displacement). */
export function heightAt(waves, x, z, t, fade = 1) {
  let y = 0;
  for (const w of waves) y += w.amp * Math.sin(w.k * (w.dx * x + w.dz * z) - w.w * t);
  return y * fade;
}

/** Normalised ellipse radius: 0 at centre, 1 on the shore. */
export function ellipseNorm(lake, x, z) {
  const u = (x - lake.cx) / lake.rx, v = (z - lake.cz) / lake.rz;
  return Math.sqrt(u * u + v * v);
}
/** Shore fade for displacement: 1 in open water, 0 at the rim. */
export function shoreFade(lake, x, z, band = 0.12) {
  const e = ellipseNorm(lake, x, z);
  return clamp01((1 - e) / band);
}
/** Ripple ring height for an impulse at (rx,rz) born at t0 (damped outgoing ring). */
export function rippleAt(x, z, t, rx, rz, t0, strength = 1) {
  const age = t - t0; if (age < 0 || age > 4) return 0;
  const d = Math.hypot(x - rx, z - rz);
  const front = age * 0.9; // m/s ring speed (capillary-gravity, small lake)
  const env = Math.exp(-((d - front) ** 2) * 8) * Math.exp(-age * 1.1) / (1 + d * 2);
  return Math.sin((d - front) * 18) * env * 0.02 * strength;
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
