// PSO BAGH LAYOUT — pure data for the family garden (no THREE). A 112 x 12 m
// strip behind the parking wall on the 20-kanal plot. Every position is
// derived from src/site/plan.js (ZONES.park, ZONES.parkWall, ZONES.lake);
// the numbers below are offsets inside that strip.
//
//  west                                                                      east
//  banyan + chabutra | play corner | petting corner | picnic lawn | gate | deck · pond (fountain, falls) | pony ring | stable | aviary
//  ------------------------------- garden walk along the wall (z0 + 1.1) --------------------------------------------------------------
import { ZONES } from '../../site/plan.js';

export const PARK = ZONES.park;           // x -56..56, z 32..44
export const WALL = ZONES.parkWall;       // z 31, h 2.4, gate x 0, w 4
export const LAKE = ZONES.lake;           // the pond: centre (18, 38), rx 9, rz 3.6
export const WATER_Y = 0.12;
const X0 = PARK.x0, X1 = PARK.x1, Z0 = PARK.z0, Z1 = PARK.z1;
const ZM = (Z0 + Z1) / 2;

/** Main garden walk along the wall (E-W) and the loop south of the pond. */
export const WALK = { z: Z0 + 1.1, w: 1.5, x0: X0 + 0.8, x1: X1 - 0.8 };
export const GATE_PLAZA = { x0: WALL.gateX - 2.5, x1: WALL.gateX + 2.5, z0: WALL.z + 0.25, z1: WALK.z + 1.1 };
export const POND_LOOP = { z: Z1 - 1.6, w: 1.2, x0: LAKE.cx - LAKE.rx - 4, x1: LAKE.cx + LAKE.rx + 3.2 };

/** Pond features. The fountain stands in the middle; the falls tumble west off a rock pile at the east tip. */
export const FOUNTAIN = { x: LAKE.cx, z: LAKE.cz, r: 0.95 };
export const FALLS = { x: LAKE.cx + LAKE.rx + 0.55, z: LAKE.cz, top: 1.35, width: 1.1, fx: -1 };
export const ROCKS = { x: LAKE.cx + LAKE.rx + 1.35, z: LAKE.cz, rx: 1.3, rz: 1.8 };
/** Timber viewing deck over the pond's west tip (ducks come here to be fed). */
export const DECK = { x0: LAKE.cx - LAKE.rx - 4.0, x1: LAKE.cx - LAKE.rx + 0.8, z0: LAKE.cz - 1.4, z1: LAKE.cz + 1.4, y: 0.3 };
/** No island in a pond this size (water.js takes r 0). */
export const ISLAND = { x: LAKE.cx, z: LAKE.cz, r: 0 };
/** Weeping willows on the pond shore (x, z, scale). */
export const WILLOWS = [{ x: LAKE.cx - LAKE.rx + 1.6, z: Z1 - 3.0, s: 0.7 }, { x: LAKE.cx + LAKE.rx * 0.84, z: Z1 - 3.0, s: 0.68 }];

/** Banyan with its chabutra (raised round brick platform) at the west end. */
export const BANYAN = { x: X0 + 7.5, z: ZM + 0.2 };
export const CHABUTRA = { x: BANYAN.x, z: BANYAN.z, r: 2.15, h: 0.45 };

export const PLAYGROUND = { x0: X0 + 15.5, x1: X0 + 25.5, z0: Z0 + 3.0, z1: Z1 - 1.2 };
export const ENCLOSURES = {
  petting: { x0: X0 + 28.5, x1: X0 + 38.5, z0: Z0 + 3.2, z1: Z1 - 1.2, fence: 'low', gates: [{ side: 'z0', at: X0 + 33.5, w: 1.2 }] },
  aviary: { x0: X1 - 8.4, x1: X1 - 0.6, z0: Z0 + 2.4, z1: Z1 - 0.8, h: 4.0, gates: [{ side: 'x0', at: Z0 + 4.0, w: 1.4 }] },
};
export const PICNIC = { x0: X0 + 41, x1: WALL.gateX - 4, z0: Z0 + 3, z1: Z1 - 1 };
export const SUNDIAL = { x: WALL.gateX - 8.5, z: Z1 - 2.6 };
/** Pony ring: an oval led-ride track east of the pond (centreline ellipse). */
export const RING = { cx: X1 - 18.5, cz: ZM + 0.4, rx: 5.0, rz: 3.4, w: 1.6 };
export const STABLE = { x0: X1 - 11.8, x1: X1 - 9.2, z0: ZM + 0.6, z1: Z1 - 0.6 };
/** Kachnar / bougainvillea tunnel over the walk along the pond's north shore. */
export const TUNNEL = { z: WALK.z, x0: LAKE.cx - LAKE.rx - 0.5, x1: LAKE.cx - LAKE.rx + 6.3, w: 2.2, h: 2.6 };
/** Short flagstone paths [[x,z]...] (width 1.4): walk -> features, and the pond loop. */
export const PATHS = [
  [[DECK.x0 - 0.2, WALK.z], [DECK.x0 - 0.6, LAKE.cz], [DECK.x0 - 0.2, POND_LOOP.z]],           // walk -> deck -> pond loop (west)
  [[POND_LOOP.x1, POND_LOOP.z], [POND_LOOP.x1 - 0.1, LAKE.cz + 2.0], [POND_LOOP.x1, WALK.z]],     // pond loop (east) -> walk, past the falls
  [[ENCLOSURES.petting.x0 + 5, WALK.z], [ENCLOSURES.petting.x0 + 5, ENCLOSURES.petting.z0 - 0.1]],
  [[(PICNIC.x0 + PICNIC.x1) / 2, WALK.z], [(PICNIC.x0 + PICNIC.x1) / 2 + 0.5, SUNDIAL.z - 1.6]],
  [[BANYAN.x + 3.0, WALK.z], [BANYAN.x + 1.6, CHABUTRA.z - CHABUTRA.r + 0.1]],
  [[ENCLOSURES.aviary.x0 - 1.4, WALK.z], [ENCLOSURES.aviary.x0 - 1.5, ENCLOSURES.aviary.gates[0].at]],
];
/** Benches: x, z, yaw (yaw 0 faces +z / south, PI faces the wall). */
export const BENCHES = [
  [X0 + 13.0, Z0 + 2.35, 0], [PLAYGROUND.x0 + 5, Z0 + 2.35, 0], [PICNIC.x0 + 3.5, Z0 + 2.35, 0], [PICNIC.x1 - 2.0, Z0 + 2.35, 0],
  [LAKE.cx - 5, Z1 - 0.45, Math.PI], [LAKE.cx + 1, Z1 - 0.45, Math.PI], [LAKE.cx + 6, Z1 - 0.45, Math.PI],
  [DECK.x0 + 0.55, LAKE.cz, Math.PI / 2], [RING.cx - 3, Z1 - 0.45, Math.PI],
];
/** Stone arches with bougainvillea: x, z, yaw (yaw 0: piers on x, path along z). */
export const ARCHES = [[WALL.gateX, GATE_PLAZA.z1 + 0.4, 0], [DECK.x0 - 0.6, LAKE.cz + 2.2, 0], [ENCLOSURES.aviary.x0 - 1.4, WALK.z, Math.PI / 2]];

/* ---------------- geometry helpers (pure) */
export const lakeE = (x, z) => Math.hypot((x - LAKE.cx) / LAKE.rx, (z - LAKE.cz) / LAKE.rz);
export const inRect = (r, x, z, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;
/** Point on the pond ellipse at angle a (radians), pushed outward along the normal by off metres. */
export function lakePoint(a, off = 0) {
  const ex = Math.cos(a) * LAKE.rx, ez = Math.sin(a) * LAKE.rz;
  let nx = Math.cos(a) / LAKE.rx, nz = Math.sin(a) / LAKE.rz; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
  return [LAKE.cx + ex + nx * off, LAKE.cz + ez + nz * off, nx, nz];
}
/** Normalised ring coordinate: 1 on the track centreline. */
export const ringE = (x, z) => Math.hypot((x - RING.cx) / RING.rx, (z - RING.cz) / RING.rz);
/** Approximate distance (m) from the ring centreline. */
export function ringDist(x, z) { const e = ringE(x, z); const a = Math.atan2((z - RING.cz) / RING.rz, (x - RING.cx) / RING.rx); const r = Math.hypot(Math.cos(a) * RING.rx, Math.sin(a) * RING.rz); return Math.abs(e - 1) * r; }
/** Ring centreline as a closed polyline [[x,z]...] (the pony is led along it). */
export function trackLine(_trees, n = 64) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([RING.cx + Math.cos(a) * RING.rx, RING.cz + Math.sin(a) * RING.rz]); }
  return out;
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

/** Ground fn for the deck and the chabutra. Returns height or undefined. */
export function parkGround(x, z) {
  if (inRect(DECK, x, z)) return DECK.y;
  if (Math.hypot(x - CHABUTRA.x, z - CHABUTRA.z) < CHABUTRA.r - 0.05) return CHABUTRA.h;
  return undefined;
}

/** Footprints that must stay free of trees (used by the flora placement and its test). */
export const GARDEN_KEEP_CLEAR = [
  { ...PLAYGROUND, what: 'play corner' }, { ...ENCLOSURES.petting, what: 'petting corner' }, { ...ENCLOSURES.aviary, what: 'aviary' },
  { ...STABLE, what: 'stable' }, { x0: RING.cx - RING.rx - 1.2, x1: RING.cx + RING.rx + 1.2, z0: RING.cz - RING.rz - 1.2, z1: RING.cz + RING.rz + 1.2, what: 'pony ring' },
  { ...DECK, what: 'deck' }, { x0: WALK.x0, x1: WALK.x1, z0: WALK.z - WALK.w / 2, z1: WALK.z + WALK.w / 2, what: 'garden walk' },
  { x0: POND_LOOP.x0, x1: POND_LOOP.x1, z0: POND_LOOP.z - POND_LOOP.w / 2, z1: POND_LOOP.z + POND_LOOP.w / 2, what: 'pond loop' },
  { x0: ROCKS.x - ROCKS.rx - 0.4, x1: ROCKS.x + ROCKS.rx + 0.4, z0: ROCKS.z - ROCKS.rz - 0.4, z1: ROCKS.z + ROCKS.rz + 0.4, what: 'falls' },
];
