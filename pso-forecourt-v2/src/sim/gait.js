// GAIT MACHINE — pure quadruped gait selection and footfall timing.
// Gait choice follows the Froude number Fr = v^2 / (g L) (Alexander 1989:
// mammals of different size change gait at similar Fr), with hysteresis so an
// animal does not flicker between gaits near a threshold. Relative stride
// length follows lambda / L ~ 2.3 Fr^0.3. No THREE, no DOM.

const G = 9.81;
export const GAIT_ORDER = ['stand', 'walk', 'trot', 'canter', 'gallop'];

/** Leg order everywhere: 0 = left fore, 1 = right fore, 2 = left hind, 3 = right hind. */
export const GAITS = {
  stand: { duty: 1, offsets: [0, 0, 0, 0], up: 0.02, down: -1 },
  // lateral-sequence walk: LH, LF, RH, RF — three feet down most of the time
  walk: { duty: 0.64, offsets: [0.25, 0.75, 0, 0.5], up: 0.55, down: 0.01 },
  // trot: diagonal pairs (LF+RH, RF+LH)
  trot: { duty: 0.44, offsets: [0, 0.5, 0.5, 0], up: 2.0, down: 0.42 },
  // canter, right lead: LH, then the diagonal (RH + LF), then the leading RF
  canter: { duty: 0.4, offsets: [0.33, 0.6, 0, 0.33], up: 4.6, down: 1.7 },
  // transverse gallop
  gallop: { duty: 0.3, offsets: [0.5, 0.6, 0, 0.1], up: Infinity, down: 3.9 },
};
/** Froude number that is comfortably inside each gait (used for ridden "step up/down"). */
export const GAIT_FR = { stand: 0, walk: 0.2, trot: 1.0, canter: 2.7, gallop: 5.5 };

export const froude = (v, legLen) => (v * v) / (G * Math.max(0.05, legLen));
export const speedForFroude = (fr, legLen) => Math.sqrt(Math.max(0, fr) * G * legLen);
/** Comfortable speed (m/s) for a gait and leg length. */
export const gaitSpeed = (gait, legLen) => speedForFroude(GAIT_FR[gait] ?? 0, legLen);

/** Relative stride length lambda / L from Fr (Alexander), clamped for very slow steps. */
export function strideLength(v, legLen) {
  const fr = froude(v, legLen);
  return legLen * Math.max(0.5, 2.3 * Math.pow(Math.max(fr, 1e-4), 0.3));
}

export function createGait(legLen = 0.5) {
  return { legLen, gait: 'stand', phase: 0, speed: 0, fr: 0, freq: 0, changed: 0, since: 0 };
}

/** Pick the gait for a Froude number given the current gait (hysteresis). */
export function selectGait(current, fr) {
  let i = GAIT_ORDER.indexOf(current); if (i < 0) i = 0;
  // step up while above the current gait's "up" threshold
  while (i < GAIT_ORDER.length - 1 && fr > GAITS[GAIT_ORDER[i]].up) i++;
  // step down while below the current gait's "down" threshold
  while (i > 0 && fr < GAITS[GAIT_ORDER[i]].down) i--;
  return GAIT_ORDER[i];
}

/**
 * Advance the machine. speed in m/s (ground speed of the body).
 * Returns the gait object (mutated).
 */
export function stepGait(g, speed, dt) {
  g.speed = Math.max(0, speed);
  g.fr = froude(g.speed, g.legLen);
  const next = selectGait(g.gait, g.fr);
  g.since += dt;
  if (next !== g.gait) { g.gait = next; g.changed++; g.since = 0; }
  if (g.gait === 'stand') { g.freq = 0; return g; }
  const stride = strideLength(g.speed, g.legLen);
  g.freq = g.speed / stride; // full cycles per second
  g.phase = (g.phase + g.freq * dt) % 1;
  return g;
}

/**
 * Phase information for one leg: {stance, t} where t is 0..1 through the
 * stance (foot planted) or through the swing (foot in the air).
 */
export function legPhase(g, leg, out = { stance: true, t: 0 }) {
  const def = GAITS[g.gait];
  if (g.gait === 'stand') { out.stance = true; out.t = 0; return out; }
  const p = (g.phase + def.offsets[leg]) % 1;
  if (p < def.duty) { out.stance = true; out.t = p / def.duty; } else { out.stance = false; out.t = (p - def.duty) / (1 - def.duty); }
  return out;
}

/** Number of feet on the ground right now (gait sanity / tests). */
export function feetDown(g) {
  let n = 0; const o = { stance: true, t: 0 };
  for (let i = 0; i < 4; i++) if (legPhase(g, i, o).stance) n++;
  return n;
}

/** Swing-foot height profile (0 at lift-off and touch-down, 1 mid-swing). */
export const swingLift = (t) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)));

/** Body bounce for a gait at a phase (metres, relative to leg length). */
export function bodyBob(g) {
  const k = { stand: 0, walk: 0.012, trot: 0.03, canter: 0.05, gallop: 0.06 }[g.gait] || 0;
  const per = g.gait === 'walk' || g.gait === 'trot' ? 2 : 1;
  return Math.sin(g.phase * Math.PI * 2 * per) * k * g.legLen;
}

/** Ridden control: one step up or down the gait ladder, capped by calm assist. */
export function rideStep(gait, dir, calmAssist = true) {
  const order = GAIT_ORDER;
  const cap = calmAssist ? order.indexOf('trot') : order.indexOf('canter');
  let i = order.indexOf(gait); if (i < 0) i = 0;
  i = Math.max(0, Math.min(cap, i + Math.sign(dir)));
  return order[i];
}
