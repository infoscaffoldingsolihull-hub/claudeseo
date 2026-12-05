// FLORA PLACEMENT — pure data (no THREE, no DOM). A hand-composed planting
// plan for the 20-kanal plot (every position derived from src/site/plan.js)
// plus seeded variation, and the district verge trees.
// Every tree is checked against §3.4 by test/planting.test.js using
// src/sim/floraRules.js; docs/FLORA.md lists every hero tree with its
// distance to the nearest hazard.
import { rngFor } from '../../core/rng.js';
import { SITE, ROAD, ZONES, GATES, pavedRects, inRect } from '../../site/plan.js';
import { SPECIES, trunkRadius } from '../../sim/floraSpecies.js';
import { ZEBRAS } from '../../traffic/network.js';
import { streetLightSpots } from '../../traffic/layout.js';
// keep road planting off the zebra crossings and 3 m clear of every street-light pole (same footpath / median)
const onZebra = (x, pad) => ZEBRAS.some((z) => x > z.x0 - pad && x < z.x1 + pad);
const LIGHTS = streetLightSpots(ZEBRAS.find((z) => z.id === 'z-mid'));
const nearLight = (x, z, r = 3) => LIGHTS.some((l) => Math.abs(l.x - x) < r && Math.abs(l.z - z) < 2.5);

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

  // ---- FRONTAGE VERGE: a gulmohar avenue in grated pits on the footpath in front of the plot (the
  // signature), kept clear of both gate sight triangles by its crown radius; date palms frame the plot corners.
  const gs = 0.74, gR = SPECIES.gulmohar.R * gs;
  const sightX = Math.min(GATES.in.x0, -GATES.out.x1) - 6;            // inner edge of the sight triangles (36)
  const vergeZ = (ROAD.footSouth.z0 + ROAD.footSouth.z1) / 2;
  const nG = 7, ax = sightX - gR - 5.6; // crowns clear the sight triangles and the tanker's turn-in by 1.5 m
  // slide a verge tree along the footpath until it is 3 m clear of the street-light poles
  const offPole = (x) => { const l = LIGHTS.find((p) => Math.abs(p.z - vergeZ) < 2.5 && Math.abs(p.x - x) < 3); return l ? l.x + Math.sign(x - l.x || 1) * 3 : x; };
  for (let i = 0; i < nG; i++) add('gulmohar', offPole(-ax + (2 * ax) * i / (nG - 1)), vergeZ, { scale: gs, zone: 'frontage', uplit: true, pit: true });
  for (const sx of [-1, 1]) add('datePalm', offPole(sx * (SITE.x1 + 3.5)), vergeZ, { scale: 0.82, zone: 'frontage', uplit: true, pit: true });

  // ---- EAST BOUNDARY beside the Shaheen lane: neem in pits (non-shedding, evergreen screen)
  for (const z of [-33, -26, -19]) add('neem', SITE.x1 - 1.5, z, { scale: 0.6, zone: 'edge', pit: true });

  // ---- BUILDING: bamboo planters on the west wall (echo the LED bamboo façade); the north face faces the
  // tanker path, so it carries pots only (see placeLowPlanting).
  for (const z of [6.8, 10.3, 13.8]) add('bamboo', ZONES.building.x0 - 2.0, z, { scale: sc(0.82, 0.88), zone: 'building', planter: true });

  // ---- PARKING: neem and amaltas in grated pits along the garden wall (shade for parked cars), neem on the side edges
  const pz = (ZONES.parking.z1 + ZONES.parkWall.z - 0.6) / 2;
  for (const x of [-54, -46, -38, -30, -22, -14, -6, 6, 14, 22, 30, 38, 46, 54]) {
    const s = Math.abs(x) === 14 || Math.abs(x) === 38 ? 'amaltas' : x === 30 ? 'semal' : 'neem';
    add(s, x, pz, { scale: s === 'neem' ? sc(0.58, 0.62) : s === 'semal' ? 0.5 : 0.7, zone: 'parking', pit: true });
  }
  for (const sx of [-1, 1]) for (const z of [ZONES.parking.z0 - 0.5, ZONES.parking.z0 + 5]) add('neem', sx * (SITE.x1 - 1.3), z, { scale: 0.58, zone: 'parking', pit: true });

  // ---- FAMILY GARDEN (ZONES.park): the one banyan over its chabutra at the west end, shade and flowering
  // trees between the play, petting and picnic areas, a red maple on the gate axis, cherries as featured
  // ornamentals, a semal by the pond. Positions are offsets from the garden's own layout.
  const P = ZONES.park, L = ZONES.lake, G = ZONES.parkWall.gateX;
  add('banyan', P.x0 + 7.5, (P.z0 + P.z1) / 2 + 0.2, { scale: 0.55, zone: 'park', variant: 0, uplit: true });
  add('neem', P.x0 + 14.0, P.z1 - 1.0, { scale: 0.5, zone: 'park' });
  add('datePalm', P.x0 + 14.0, P.z0 + 3.4, { scale: 0.7, zone: 'park', uplit: true });
  add('neem', P.x0 + 27.0, P.z1 - 1.4, { scale: 0.52, zone: 'park' });
  add('kachnar', P.x0 + 27.0, P.z0 + 4.2, { scale: 0.72, zone: 'park' });
  add('amaltas', P.x0 + 39.8, P.z0 + 4.4, { scale: 0.72, zone: 'park', uplit: true });
  add('gulmohar', P.x0 + 39.8, P.z1 - 1.1, { scale: 0.55, zone: 'park' });
  add('cherry', G - 12.6, P.z1 - 1.4, { scale: 0.7, zone: 'park' });
  add('amaltas', G - 13.0, P.z0 + 7.2, { scale: 0.62, zone: 'park' });
  add('cherry', G - 4.6, P.z1 - 1.3, { scale: 0.66, zone: 'park' });
  add('neem', G - 5.4, P.z0 + 4.6, { scale: 0.5, zone: 'park' });
  add('datePalm', G - 3.6, P.z0 + 3.6, { scale: 0.66, zone: 'park', uplit: true }); // the east side stays open: fire assembly point
  add('maple', G - 0.2, P.z1 - 2.4, { scale: 0.75, zone: 'park', uplit: true });
  add('millingtonia', L.cx - L.rx - 2.4, P.z1 - 2.9, { scale: 0.58, zone: 'park' });
  add('peepal', P.x1 - 11.2, P.z0 + 4.2, { scale: 0.42, zone: 'park' });
  add('ber', P.x1 - 18.4, P.z1 - 0.45, { scale: 0.6, zone: 'park' });

  // ---- GARDEN BACK BOUNDARY: a clipped conocarpus screen along the rear wall, gaps at benches and lanterns
  const keep = (x) => [L.cx - 5, L.cx + 1, L.cx + 6, P.x1 - 21.5].some((b) => Math.abs(x - b) < 1.4) || Math.abs(x - (P.x1 - 18.4)) < 2.2
    || [P.x0 + 14, P.x0 + 27, P.x0 + 39.8, G - 12.6, G - 4.6].some((b) => Math.abs(x - b) < 2.0) || Math.abs(x - (P.x0 + 7.5)) < 5.5 || (x > P.x1 - 12.4 && x < P.x1 - 8.6); // banyan crown, stable
  for (let x = P.x0 + 1.2; x <= P.x1 - 1.1; x += 3.3) if (!keep(x)) add('conocarpus', x, P.z1 - 0.35, { scale: sc(0.72, 0.8), zone: 'boundary', hero: false });

  // ---- DISTRICT: verge trees on both footpaths and palms/conocarpus on the median.
  const footN = (ROAD.footNorth.z0 + ROAD.footNorth.z1) / 2, footS = (ROAD.footSouth.z0 + ROAD.footSouth.z1) / 2;
  const med = (ROAD.median.z0 + ROAD.median.z1) / 2;
  const verge = ['neem', 'neem', 'peepal', 'gulmohar', 'conocarpus', 'ber', 'neem', 'gulmohar'];
  for (let x = ROAD.x0 + 6; x <= ROAD.x1 - 6; x += 8) {
    if (onZebra(x, 4) || nearLight(x, footN)) continue; // zebra crossing, street-light pole
    const s = verge[Math.floor(r() * verge.length)];
    add(s, x + (r() - 0.5) * 2, footN, { scale: sc(0.5, 0.62), zone: 'district', hero: false });
  }
  for (let x = ROAD.x0 + 6; x <= ROAD.x1 - 6; x += 8) {
    if (x > SITE.x0 - 8 && x < SITE.x1 + 8) continue; // the site frontage has its own avenue
    if (onZebra(x, 4) || nearLight(x, footS)) continue;
    const s = verge[Math.floor(r() * verge.length)];
    add(s, x + (r() - 0.5) * 2, footS, { scale: sc(0.5, 0.6), zone: 'district', hero: false });
  }
  for (let x = ROAD.x0 + 8, i = 0; x <= ROAD.x1 - 8; x += 10, i++) {
    if (onZebra(x, 5) || nearLight(x, med)) continue;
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
  // frontage: a low clipped hedge with a marigold strip on the plot edge between the gate drives
  // (≤ 0.7 m: low planting is allowed, and kept out of the gate sight triangles anyway)
  const fz = SITE.z0 + 0.45, hx = GATES.in.x0 - 6;
  hedgeLine(-hx, hx, fz);
  const bed = (x0, x1, z0, z1, species, step) => {
    beds.push({ x0, x1, z0, z1, species });
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
      plants.push({ species, x: x + (r() - 0.5) * step * 0.5, z: z + (r() - 0.5) * step * 0.5, rot: r() * 6.283, scale: 0.8 + r() * 0.35 });
    }
  };
  bed(-hx + 1, hx - 1, fz + 0.4, fz + 0.9, 'marigold', 0.42);
  // garden beds: roses by the gate, jasmine round the maple, marigolds by the aviary walk
  const P = ZONES.park, G = ZONES.parkWall.gateX;
  bed(G - 6.8, G - 3.2, P.z0 + 2.3, P.z0 + 3.0, 'rose', 0.55);
  bed(G - 1.8, G + 1.6, P.z1 - 1.2, P.z1 - 0.45, 'jasmine', 0.6);
  bed(P.x1 - 12.1, P.x1 - 10.5, P.z0 + 2.1, P.z0 + 2.8, 'marigold', 0.42);
  bed(P.x0 + 1.0, P.x0 + 3.4, P.z0 + 2.4, P.z0 + 5.4, 'rose', 0.55);
  // bougainvillea trained on the parking face of the garden wall, between the tree pits
  for (const x of [-50, -42, -26, -18, -10, 10, 18, 26, 42, 50]) drapes.push({ species: 'bougainvillea', x, z: ZONES.parkWall.z - 0.3, rot: Math.PI });
  // median planters between the palms
  const med = (ROAD.median.z0 + ROAD.median.z1) / 2;
  for (let x = ROAD.x0 + 13; x <= ROAD.x1 - 13; x += 10) {
    if (onZebra(x, 6) || nearLight(x, med, 2.6)) continue;
    planters.push({ x, z: med, w: 3.0, d: 1.1, h: 0.45, raised: 0.2 });
    for (let k = 0; k < 3; k++) plants.push({ species: 'croton', x: x - 1 + k, z: med + (r() - 0.5) * 0.3, rot: r() * 6.283, scale: 0.8, y: 0.62 });
    for (let k = 0; k < 5; k++) plants.push({ species: 'marigold', x: x - 1.25 + k * 0.62, z: med + (k % 2 ? 0.32 : -0.32), rot: r() * 6.283, scale: 0.8, y: 0.62 });
  }
  // potted plants: the building corners on the forecourt side, both sides of the garden gate
  const Bd = ZONES.building;
  for (const [x, z] of [[Bd.x0 + 0.6, Bd.z0 - 1.0], [Bd.x1 - 0.6, Bd.z0 - 1.0], [ZONES.shopStop.x1 - 0.6, Bd.z0 - 1.0], [G - 2.0, ZONES.parkWall.z + 0.75], [G + 2.0, ZONES.parkWall.z + 0.75]]) {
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
  for (const g of [GATES.in, GATES.out]) if (x >= g.x0 && x <= g.x1 && z <= SITE.z0 + 7) return false;
  return true;
}
