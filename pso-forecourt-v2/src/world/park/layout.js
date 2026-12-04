// PSO BAGH LAYOUT — pure data for the family park (no THREE). Coordinates in
// metres from src/site/plan.js zones. Positions were chosen around the flora
// workstream's park trees (banyan at (-40, 52), cherry grove, maples, peepal…)
// keeping ≥ 2 m between my structures and any trunk.
import { ZONES } from '../../site/plan.js';

export const PARK = ZONES.park;           // x -70..70, z 40..64
export const WALL = ZONES.parkWall;       // z 39.5, h 2.4, gate x 0, w 5
export const LAKE = ZONES.lake;           // cx 18, cz 52, rx 22.5, rz 8
export const WATER_Y = 0.14;

/** Fallback copy of the flora park trees (used if flora is not installed). */
export const FALLBACK_TREES = [
  ['banyan', -40, 52], ['cherry', -20, 44.5], ['cherry', -13.8, 44], ['cherry', -8.6, 47.6], ['cherry', -18.6, 50.6], ['cherry', -12.4, 53.4],
  ['cherry', -20.2, 57.4], ['cherry', -14, 60.6], ['cherry', -7.6, 59.6], ['maple', 45.2, 44.4], ['maple', 47, 50.6], ['maple', 45.4, 57], ['maple', 51.5, 61],
  ['maple', 53.5, 45.5], ['peepal', -63, 46.2], ['peepal', 64, 54], ['semal', -62, 58.6], ['semal', 59, 46], ['millingtonia', -26, 43.2], ['millingtonia', 34, 62.2],
  ['millingtonia', 60, 61.6], ['kachnar', -26.5, 60.6], ['kachnar', 2, 62.2], ['kachnar', 25, 62.4], ['ber', -55, 62], ['ber', 40, 42.4], ['ber', 67, 43.2],
  ['gulmohar', 11, 62.4], ['neem', -66.5, 52.5], ['datePalm', -4.5, 42.6], ['datePalm', 4.5, 42.6],
].map(([species, x, z]) => ({ species, x, z }));

export const ISLAND = { x: 8, z: 49.8, r: 1.8 };
export const BRIDGE = { x: 8, z0: 44.0, z1: 48.3, w: 1.7, rise: 0.55 };       // north shore -> island (N-S)
export const DECK = { x0: 24, x1: 31, z0: 44.0, z1: 46.8, y: 0.28 };          // lake-side deck over the north shore
export const FALLS = { x: 38.8, z: 52, top: 1.9, width: 1.8, fx: -1 };       // rock pile in the east tip, falling west
export const ROCKS = { x: 39.6, z: 52, rx: 2.0, rz: 2.6 };
export const WILLOWS = [{ x: 8.6, z: 50.4, s: 0.9 }, { a: 160, e: 0.94, s: 1.0 }, { a: 205, e: 0.95, s: 1.05 }];

export const ENCLOSURES = {
  deer: { x0: -69.5, x1: -50, z0: 43, z1: 63.6, fence: 'deer', gates: [], feeder: { x: -50, z: 52 } },
  dogs: { x0: -48, x1: -31, z0: 57.8, z1: 63.6, fence: 'picket', gates: [{ side: 'z0', at: -36, w: 1.4 }] },
  petting: { x0: -30, x1: -22.5, z0: 52, z1: 58, fence: 'low', gates: [{ side: 'z0', at: -26, w: 1.2 }] },
  aviary: { x0: 55, x1: 69, z0: 48.2, z1: 59.5, h: 6.2, gates: [{ side: 'x0', at: 53.8, w: 1.6 }] },
};
export const PLAYGROUND = { x0: -36, x1: -28, z0: 43.6, z1: 50 };
export const PICNIC = { x0: -20, x1: -9.5, z0: 45, z1: 52 };
export const SUNDIAL = { x: -16, z: 56 };
export const TUNNEL = { z: 55.4, x0: -48.5, x1: -31.5, w: 2.4, h: 2.7 };
export const STABLE = { x0: 48, x1: 52, z0: 40.9, z1: 43.3 };
export const GATE_PLAZA = { x0: -4, x1: 4, z0: 39.7, z1: 42.5 };
export const PROMENADE = [{ x0: -68, x1: -3.6, z0: 40.95, z1: 42.35 }, { x0: 3.6, x1: 37.2, z0: 40.95, z1: 42.1 }, { x0: 43, x1: 64.5, z0: 40.95, z1: 42.35 }];
/** Extra flagstone path polylines [[x,z]...] (width 1.4). */
export const PATHS = [
  [[-16, 42.3], [-15.5, 48.5], [-16, 55]],                  // promenade -> picnic -> sundial
  [[-26, 42.3], [-26.3, 51.2]],                             // -> petting corner gate
  [[-48.5, 55.4], [-31.5, 55.4]],                           // tunnel walk
  [[-36, 42.3], [-36.5, 50.6], [-36, 57.2]],               // promenade -> treehouse -> dog garden gate
  [[-49.2, 42.3], [-49, 52]],                               // -> deer feeding station
  [[-3.5, 42.3], [-6.8, 44.5]],                             // gate -> track crossing
  [[47.5, 42.4], [52.5, 47.8], [53.8, 53.8]],               // -> aviary door
];
/** Benches: x, z, yaw (facing). */
export const BENCHES = [
  [-58, 42.9, 0], [-44, 42.9, 0], [-12, 42.9, 0], [-18.5, 55.4, 0.4], [-33.5, 51.2, Math.PI],
  [27.5, 46.2, Math.PI], [25.2, 45.4, Math.PI * 0.5], [20, 42.8, 0], [56.5, 42.9, 0], [52, 51.8, -Math.PI / 2], [-24.4, 51.0, Math.PI],
];
export const LANTERNS_EVERY = 7.5;

/* ---------------- geometry helpers (pure) */
export const lakeE = (x, z) => Math.hypot((x - LAKE.cx) / LAKE.rx, (z - LAKE.cz) / LAKE.rz);
export const inRect = (r, x, z, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;
/** Point on the lake ellipse at angle a (radians), pushed outward along the normal by off metres. */
export function lakePoint(a, off = 0) {
  const ex = Math.cos(a) * LAKE.rx, ez = Math.sin(a) * LAKE.rz;
  let nx = Math.cos(a) / LAKE.rx, nz = Math.sin(a) / LAKE.rz; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
  return [LAKE.cx + ex + nx * off, LAKE.cz + ez + nz * off, nx, nz];
}

/**
 * Pony track centreline hugging the lake: at each angle the smallest offset
 * (≥ 1.6 m from the water) that clears every trunk by `clear` m, inside the
 * park; then smoothed. Returns closed polyline [[x,z],...].
 */
export function trackLine(trees, n = 96, clear = 2.2, halfW = 0.8) {
  const offs = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; let best = null, bestD = -1, bestOff = 1.6;
    for (let k = 0; k < 40; k++) {
      const off = 1.6 + k * 0.1; const [x, z] = lakePoint(a, off);
      if (z < 41.2 + halfW || z > 63.2 - halfW) continue;
      let d = Infinity; for (const t of trees) d = Math.min(d, Math.hypot(x - t.x, z - t.z));
      if (d >= clear) { best = off; break; }
      if (d > bestD) { bestD = d; bestOff = off; }
    }
    offs.push(best ?? bestOff);
  }
  for (let pass = 0; pass < 3; pass++) { const c = offs.slice(); for (let i = 0; i < n; i++) offs[i] = Math.max(c[i], (c[(i + n - 1) % n] + c[i] * 2 + c[(i + 1) % n]) / 4); }
  return offs.map((o, i) => lakePoint((i / n) * Math.PI * 2, o).slice(0, 2));
}

/** Distance from point to a closed polyline; also returns the segment param. */
export function distToLoop(line, x, z) {
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 0; i < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[(i + 1) % line.length];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  return { d: best, i: bi, t: bt };
}

/** Ground fns for the bridge arch, island, deck. Returns height or undefined. */
export function parkGround(x, z) {
  const b = BRIDGE;
  if (Math.abs(x - b.x) < b.w / 2 + 0.05 && z > b.z0 - 0.3 && z < b.z1 + 0.3) {
    const t = Math.max(0, Math.min(1, (z - b.z0) / (b.z1 - b.z0)));
    return 0.06 + Math.sin(t * Math.PI) * b.rise + (t > 0.98 || t < 0.02 ? 0 : 0);
  }
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r) return 0.28;
  if (inRect(DECK, x, z)) return DECK.y;
  return undefined;
}
