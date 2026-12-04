// FLORA PLACEMENT — pure data (no THREE, no DOM). A hand-composed planting
// plan for the site plus seeded variation, and the district verge trees.
// Every tree is checked against §3.4 by test/planting.test.js using
// src/sim/floraRules.js; docs/FLORA.md lists every hero tree with its
// distance to the nearest hazard.
import { rngFor } from '../../core/rng.js';
import { SITE, ROAD, ZONES, GATES, pavedRects, inRect } from '../../site/plan.js';
import { SPECIES, trunkRadius } from '../../sim/floraSpecies.js';

const VARIANT_OF = (r, sp) => Math.floor(r() * (SPECIES[sp].variants || 1)) % (SPECIES[sp].variants || 1);

/**
 * Trees for a seed. Each: { id, species, variant, x, z, rot, scale, crownR, height, trunkR,
 * zone, hero, pit, planter, uplit }.
 */
export function placeTrees(seed = 20261204) {
  const r = rngFor(seed, 'flora-placement');
  const trees = [];
  const add = (species, x, z, o = {}) => {
    const sp = SPECIES[species];
    const scale = o.scale ?? 1;
    const jx = o.jitter ? (r() - 0.5) * o.jitter : 0, jz = o.jitter ? (r() - 0.5) * o.jitter : 0;
    const t = {
      id: `${o.zone || 'site'}-${species}-${trees.length}`, species, variant: o.variant ?? VARIANT_OF(r, species),
      x: +(x + jx).toFixed(2), z: +(z + jz).toFixed(2), rot: r() * Math.PI * 2, scale,
      crownR: +(sp.R * scale).toFixed(2), height: +(sp.H * scale).toFixed(2), trunkR: +trunkRadius(species, scale).toFixed(2),
      zone: o.zone || 'site', hero: o.hero ?? true, pit: !!o.pit, planter: !!o.planter, uplit: !!o.uplit,
    };
    trees.push(t); return t;
  };
  const sc = (a, b) => +(a + (b - a) * r()).toFixed(3);

  // ---- FRONTAGE (z -65…-55): gulmohar avenue (the signature), a second row of
  // kachnar / white cork tree / semal, date palms framing both gate approaches.
  // Gate sight triangles (x 56…88 and -75…-45) carry low planting only.
  const N = 10, gx0 = -34, gx1 = 45;
  for (let i = 0; i < N; i++) add('gulmohar', gx0 + (gx1 - gx0) * i / (N - 1), -61, { scale: sc(0.8, 0.84), zone: 'frontage', uplit: true, jitter: 0.4 });
  const second = ['kachnar', 'millingtonia', 'kachnar', 'semal', 'kachnar', 'millingtonia', 'kachnar', 'semal', 'kachnar'];
  for (let i = 0; i < N - 1; i++) {
    const x = gx0 + (gx1 - gx0) * (i + 0.5) / (N - 1);
    const s = second[i];
    add(s, x, -57.2, { scale: s === 'semal' ? 0.72 : sc(0.74, 0.8), zone: 'frontage', uplit: true });
  }
  for (const x of [51.6, -40.6]) for (const z of [-62.2, -57.6]) add('datePalm', x, z, { scale: sc(0.86, 0.92), zone: 'frontage', uplit: true });
  add('neem', -80.4, -60, { scale: 0.6, zone: 'frontage' });

  // ---- BUILDING ENTRANCES: palms framing the VIBE café, neem over its terrace;
  // palms at the Shaheen lounge (non-shedding species only on the forecourt side).
  add('datePalm', 6.4, -3.9, { scale: 0.78, zone: 'vibe', pit: true, uplit: true });
  add('neem', 10.6, -4.4, { scale: 0.58, zone: 'vibe', pit: true });
  add('neem', 16, -4.4, { scale: 0.56, zone: 'vibe', pit: true });
  add('datePalm', 52.4, -20.8, { scale: 0.8, zone: 'shaheen', pit: true, uplit: true });
  add('datePalm', 52.4, -16, { scale: 0.76, zone: 'shaheen', pit: true, uplit: true });
  // bamboo planters behind the building end walls (echo the LED bamboo façade)
  for (const z of [2.5, 6.5, 10.5, 14.5, 18.2]) add('bamboo', -36.9, z, { scale: sc(0.82, 0.9), zone: 'building', planter: true });
  for (const z of [2.2, 6.2]) add('bamboo', 33.02, z, { scale: 0.58, zone: 'building', planter: true });

  // ---- PARKING: neem rows in grated pits along the park wall and the side edges
  for (let x = -64; x <= 64; x += 8) {
    if (Math.abs(x) < 5) continue;
    const s = Math.abs(x) === 8 ? 'kachnar' : 'neem';
    add(s, x, 38.6, { scale: s === 'neem' ? sc(0.66, 0.72) : 0.8, zone: 'parking', pit: true });
  }
  for (const x of [-68.7, 68.7]) for (const z of [26.5, 34]) add('neem', x, z, { scale: 0.6, zone: 'parking', pit: true });

  // ---- PARK (behind the wall, z 40…64): the banyan landmark west of the lake,
  // a cherry grove, crimson maples on the east shore, mixed native groves.
  add('banyan', -40, 52, { scale: 1, zone: 'park', variant: 0, uplit: true });
  const cherries = [[-20, 44.5], [-13.8, 44], [-8.6, 47.6], [-18.6, 50.6], [-12.4, 53.4], [-20.2, 57.4], [-14, 60.6], [-7.6, 59.6]];
  for (const [x, z] of cherries) add('cherry', x, z, { scale: sc(0.8, 0.9), zone: 'park', jitter: 0.6 });
  for (const [x, z] of [[45.2, 44.4], [47, 50.6], [45.4, 57], [51.5, 61], [53.5, 45.5]]) add('maple', x, z, { scale: sc(0.85, 1.0), zone: 'park', jitter: 0.5 });
  add('peepal', -63, 46.2, { scale: 0.8, zone: 'park' });
  add('peepal', 64, 54, { scale: 0.82, zone: 'park' });
  add('semal', -62, 58.6, { scale: 0.85, zone: 'park' });
  add('semal', 59, 46, { scale: 0.8, zone: 'park' });
  add('millingtonia', -26, 43.2, { scale: 0.85, zone: 'park' });
  add('millingtonia', 34, 62.2, { scale: 0.8, zone: 'park' });
  add('millingtonia', 60, 61.6, { scale: 0.8, zone: 'park' });
  add('kachnar', -26.5, 60.6, { scale: 0.85, zone: 'park' });
  add('kachnar', 2, 62.2, { scale: 0.8, zone: 'park' });
  add('kachnar', 25, 62.4, { scale: 0.8, zone: 'park' });
  add('ber', -55, 62, { scale: 0.85, zone: 'park' });
  add('ber', 40, 42.4, { scale: 0.75, zone: 'park' });
  add('ber', 67, 43.2, { scale: 0.8, zone: 'park' });
  add('gulmohar', 11, 62.4, { scale: 0.72, zone: 'park' });
  add('neem', -66.5, 52.5, { scale: 0.62, zone: 'park' });
  add('neem', 77.5, 49, { scale: 0.75, zone: 'park' });
  add('neem', 77.5, 59.5, { scale: 0.7, zone: 'park' });
  add('peepal', -78, 51.5, { scale: 0.72, zone: 'park' });
  add('datePalm', -4.5, 42.6, { scale: 0.8, zone: 'park', uplit: true });
  add('datePalm', 4.5, 42.6, { scale: 0.8, zone: 'park', uplit: true });

  // ---- BOUNDARY SCREEN: conocarpus line along the rear and park sides
  for (let x = -83; x <= 83.01; x += 3.3) add('conocarpus', x, 64.1, { scale: sc(0.8, 0.88), zone: 'boundary', hero: false, jitter: 0.3 });
  for (let z = 42; z <= 61; z += 3.3) for (const x of [-83.8, 83.8]) add('conocarpus', x, z, { scale: sc(0.78, 0.86), zone: 'boundary', hero: false });

  // ---- DISTRICT: verge trees on both footpaths and palms/conocarpus on the median.
  const footN = (ROAD.footNorth.z0 + ROAD.footNorth.z1) / 2, footS = (ROAD.footSouth.z0 + ROAD.footSouth.z1) / 2;
  const med = (ROAD.median.z0 + ROAD.median.z1) / 2;
  const verge = ['neem', 'neem', 'peepal', 'gulmohar', 'conocarpus', 'ber', 'neem', 'gulmohar'];
  for (let x = ROAD.x0 + 6; x <= ROAD.x1 - 6; x += 8) {
    if (Math.abs(x + 108) < 6) continue; // zebra crossing
    const s = verge[Math.floor(r() * verge.length)];
    add(s, x + (r() - 0.5) * 2, footN, { scale: sc(0.5, 0.62), zone: 'district', hero: false });
  }
  for (let x = ROAD.x0 + 6; x <= ROAD.x1 - 6; x += 8) {
    if (x > SITE.x0 - 6 && x < SITE.x1 + 6) continue; // the site frontage has its own avenue
    const s = verge[Math.floor(r() * verge.length)];
    add(s, x + (r() - 0.5) * 2, footS, { scale: sc(0.5, 0.6), zone: 'district', hero: false });
  }
  for (let x = ROAD.x0 + 8, i = 0; x <= ROAD.x1 - 8; x += 10, i++) {
    if (Math.abs(x + 108) < 7) continue;
    if (i % 3 === 2) add('conocarpus', x, med, { scale: 0.7, zone: 'district', hero: false });
    else add('datePalm', x, med, { scale: sc(0.78, 0.9), zone: 'district', hero: false });
  }
  return trees;
}

/** Low planting: hedges (3 m segments), flower beds, wall bougainvillea, median planters, pots. */
export function placeLowPlanting(seed = 20261204) {
  const r = rngFor(seed, 'flora-low');
  const hedges = [], plants = [], beds = [], drapes = [], pots = [], planters = [];
  const hedgeLine = (x0, x1, z) => { const n = Math.max(1, Math.round((x1 - x0) / 3)); const L = (x1 - x0) / n; for (let i = 0; i < n; i++) hedges.push({ x: x0 + L * (i + 0.5), z, len: L, rot: 0 }); };
  // frontage: a low clipped hedge on the apron edge and behind the footpath (≤ 0.7 m, allowed in sight triangles)
  hedgeLine(-44, 55, -55.75);
  hedgeLine(-44, 55, -64.45);
  hedgeLine(-84.5, -66, -64.45);
  hedgeLine(-84.5, -66, -55.75);
  hedgeLine(79, 84.5, -64.45);
  hedgeLine(79, 84.5, -55.75);
  // flower beds: marigold strip in front of the hedge; rose and jasmine beds between avenue trunks
  const bed = (x0, x1, z0, z1, species, step) => {
    beds.push({ x0, x1, z0, z1, species });
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      plants.push({ species, x: x + (r() - 0.5) * step * 0.5, z: z + (r() - 0.5) * step * 0.5, rot: r() * 6.283, scale: 0.8 + r() * 0.35 });
    }
  };
  bed(-24, 38, -63.7, -62.9, 'marigold', 0.42);
  const gx0 = -34, gx1 = 45, N = 10;
  for (let i = 0; i < N - 1; i++) {
    const a = gx0 + (gx1 - gx0) * i / (N - 1), b = gx0 + (gx1 - gx0) * (i + 1) / (N - 1);
    const mid = (a + b) / 2;
    bed(a + 1.4, mid - 1.3, -59.8, -58.6, i % 2 ? 'rose' : 'jasmine', 0.6);
    bed(mid + 1.3, b - 1.4, -59.8, -58.6, i % 2 ? 'jasmine' : 'rose', 0.6);
  }
  // park gate beds
  bed(6.5, 12, 41, 42.4, 'rose', 0.6);
  bed(-12, -6.5, 41, 42.4, 'marigold', 0.42);
  // bougainvillea trained on the north face of the park wall (faces the parking)
  for (const x of [-60, -44, -28, -12, 12, 28, 44, 60]) drapes.push({ species: 'bougainvillea', x, z: ZONES.parkWall.z - 0.3, rot: Math.PI });
  // median planters between the palms
  const med = (ROAD.median.z0 + ROAD.median.z1) / 2;
  for (let x = ROAD.x0 + 13; x <= ROAD.x1 - 13; x += 10) {
    if (Math.abs(x + 108) < 8) continue;
    planters.push({ x, z: med, w: 3.0, d: 1.1, h: 0.45 });
    for (let k = 0; k < 3; k++) plants.push({ species: 'croton', x: x - 1 + k, z: med + (r() - 0.5) * 0.3, rot: r() * 6.283, scale: 0.8, y: 0.62 });
    for (let k = 0; k < 5; k++) plants.push({ species: 'marigold', x: x - 1.25 + k * 0.62, z: med + (k % 2 ? 0.32 : -0.32), rot: r() * 6.283, scale: 0.8, y: 0.62 });
  }
  // potted plants at entrances and lounges (pot rim 0.6 m)
  for (const [x, z] of [[-34.3, -0.9], [31.3, -0.9], [8.4, -0.9], [13.3, -0.9], [18.6, -0.9], [61.3, 4.6], [61.3, 13.4], [65.6, -15.3], [65.6, -22.7]]) {
    pots.push({ x, z, rot: r() * 6.283, species: r() < 0.5 ? 'croton' : 'jasmine' });
  }
  return { hedges, plants, beds, drapes, pots, planters };
}

/**
 * Lawn test for the grass mask (before other modules' footprints are subtracted at runtime):
 * inside the site, not paved, not a building, not the lake, not a bed or hedge.
 */
export function isLawn(x, z, low) {
  if (x < SITE.x0 || x > SITE.x1 || z < SITE.z0 || z > SITE.z1) return false;
  for (const p of pavedRects()) if (inRect(p, x, z)) return false;
  if (inRect(ZONES.building, x, z, 0.5)) return false;
  const L = ZONES.lake; const a = (x - L.cx) / (L.rx + 0.4), b = (z - L.cz) / (L.rz + 0.4);
  if (a * a + b * b <= 1) return false;
  if (Math.abs(z - ZONES.parkWall.z) < 0.4) return false;
  if (low) {
    for (const b2 of low.beds) if (x >= b2.x0 - 0.15 && x <= b2.x1 + 0.15 && z >= b2.z0 - 0.15 && z <= b2.z1 + 0.15) return false;
    for (const h of low.hedges) if (Math.abs(x - h.x) <= h.len / 2 && Math.abs(z - h.z) <= 0.45) return false;
  }
  for (const g of [GATES.in, GATES.out]) if (x >= g.x0 && x <= g.x1 && z <= -55) return false;
  return true;
}
