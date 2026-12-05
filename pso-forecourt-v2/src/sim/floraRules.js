// FLORA PLANTING RULES (§3.4) — pure checks used by test/planting.test.js,
// docs/FLORA.md and the installer's self-check. No THREE, no DOM.
import { SITE, ROAD, ZONES, ROUTES, ISLANDS, VENTS, FILL_POINTS, MOTO_ISLAND, SHAHEEN_ISLAND, treeExclusionPoints, treeExclusionRects, pavedRects, inRect } from '../site/plan.js';
import { SPECIES } from './floraSpecies.js';

/** Prevailing wind in Hyderabad: from the south-west (sea breeze). Unit vector it blows TOWARD (x east, z south). */
export const PREVAILING_TO = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };

/** Fuelling slabs whose drains run to the oil–water interceptor (§3.4). */
export const DRAIN_ZONES = [
  { ...ZONES.canopy, what: 'main forecourt drains' },
  { ...ZONES.moto, what: 'motorcycle island drains' },
  { ...ZONES.shaheenCanopy, what: 'Shaheen island drains' },
];

/** Underground pipework corridors (tanks -> islands, tanks -> vents / fill points) + 3 m (§3.4 "no trees within 3 m of tanks or pipework").
 * Derived from the plan: the tank farm, the islands, the vents and the fill points. */
const TF = ZONES.tankFarm;
const span = (xs, zs, pad = 3) => ({ x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad });
export const PIPEWORK = [
  { ...span([TF.x0, TF.x1, ...ISLANDS.flatMap((i) => [i.x0, i.x1])], [TF.z0, TF.z1, ...ISLANDS.map((i) => i.z)]), what: 'tank-to-island pipework + 3 m' },
  { ...span([TF.x0, ...VENTS.map((v) => v.x), ...FILL_POINTS.map((f) => f.x)], [TF.z0, TF.z1, ...VENTS.map((v) => v.z)]), what: 'vent and fill pipework + 3 m' },
  { ...span([TF.x0, MOTO_ISLAND.x0, MOTO_ISLAND.x1], [TF.z0, MOTO_ISLAND.z]), what: 'moto island pipework + 3 m' },
  { ...span([TF.x1, SHAHEEN_ISLAND.x0, SHAHEEN_ISLAND.x1], [TF.z0, SHAHEEN_ISLAND.z]), what: 'Shaheen pipework + 3 m' },
];

/**
 * Paved strips where trees may stand in grated tree pits with root barriers
 * (the paving has a cut-out), or in raised planters. Anything else that is paved is off limits.
 */
const PK = ZONES.parking, WZ = ZONES.parkWall.z;
export const PIT_STRIPS = [
  { x0: SITE.x0 + 1, x1: SITE.x1 - 1, z0: PK.z1 - 0.4, z1: WZ - 0.6, what: 'parking south edge (garden wall) pits' },
  { x0: SITE.x0 + 0.4, x1: SITE.x0 + 2.2, z0: PK.z0 - 2, z1: WZ - 0.6, what: 'parking west edge pits' },
  { x0: SITE.x1 - 2.2, x1: SITE.x1 - 0.4, z0: PK.z0 - 2, z1: WZ - 0.6, what: 'parking east edge pits' },
  { x0: SITE.x1 - 2.6, x1: SITE.x1 - 0.4, z0: ZONES.shaheen.z0, z1: ZONES.shaheen.z1, what: 'east boundary pits beside the Shaheen lane' },
  { x0: ZONES.building.x0 - 2.8, x1: ZONES.building.x0 - 1.2, z0: ZONES.building.z0, z1: ZONES.building.z1, what: 'planters, building west wall' },
];

/** All vehicle routes as polylines (the island routes are expanded per island and side). */
export function routePolylines() {
  const out = [];
  for (const [k, v] of Object.entries(ROUTES)) {
    if (typeof v === 'function') { for (const i of ISLANDS) for (const s of [-1, 1]) out.push({ name: `${k}(${i.id},${s})`, pts: v(i.z, s) }); }
    else out.push({ name: k, pts: v, tanker: k.startsWith('tanker') });
  }
  return out;
}
export function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
const rectDist = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
export const inSite = (x, z) => x >= SITE.x0 && x <= SITE.x1 && z >= SITE.z0 && z <= SITE.z1;
export function inLake(x, z, pad = 0) {
  const L = ZONES.lake; const a = (x - L.cx) / (L.rx + pad), b = (z - L.cz) / (L.rz + pad);
  return a * a + b * b <= 1;
}
export function onCarriageway(x, z, r = 0) {
  if (x < ROAD.x0 || x > ROAD.x1) return false;
  for (const c of [ROAD.south, ROAD.north]) if (z + r > c.z0 && z - r < c.z1) return true;
  return false;
}

/**
 * Check one tree record {species, x, z, crownR, trunkR, pit, planter}.
 * Returns { ok, violations: [..], nearest: { what, trunkDist, canopyClear } } where nearest is the
 * closest §3.4 hazard (dispenser, vent, fill point, tanks, tanker bay/path) measured from the trunk,
 * and canopyClear is that distance minus the crown radius.
 */
export function checkTree(t) {
  const v = [];
  const R = t.crownR, tr = t.trunkR || 0.3;
  // 1. canopy >= 6 m from dispensers, vents, fill points
  let nearest = { what: 'none', trunkDist: Infinity, canopyClear: Infinity };
  for (const p of treeExclusionPoints()) {
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d - R < p.r) v.push(`canopy ${(d - R).toFixed(1)} m from ${p.what} (< ${p.r} m)`);
    if (d < nearest.trunkDist) nearest = { what: p.what, trunkDist: d, canopyClear: d - R };
  }
  // 2. no overhang of canopies, tanks + 3 m, tanker bay, buildings, gate sight triangles
  for (const r of treeExclusionRects()) {
    const d = rectDist(r, t.x, t.z);
    if (d < R) v.push(`canopy overhangs ${r.what} (${d.toFixed(1)} m < R ${R.toFixed(1)})`);
    if (/tank|tanker/.test(r.what) && d < nearest.trunkDist) nearest = { what: r.what, trunkDist: d, canopyClear: d - R };
  }
  // 3. root barrier: trunk >= 3 m from pipework corridors (already +3 m)
  for (const r of PIPEWORK) if (rectDist(r, t.x, t.z) < tr) v.push(`trunk within ${r.what}`);
  // 4. paving only via designated tree pits / planters
  const paved = pavedRects().some((r) => inRect(r, t.x, t.z));
  if (paved) {
    const strip = PIT_STRIPS.find((s) => inRect(s, t.x, t.z));
    if (!(t.pit || t.planter) || !strip) v.push('trunk on paving outside a designated tree-pit strip');
  }
  // 5. never on a carriageway; off-site trees only on footpaths and the median
  if (onCarriageway(t.x, t.z, tr)) v.push('trunk on the carriageway');
  if (!inSite(t.x, t.z)) {
    const strips = [ROAD.footSouth, ROAD.footNorth, ROAD.median];
    if (!strips.some((s) => t.z - tr >= s.z0 && t.z + tr <= s.z1)) v.push('district tree not on a footpath or the median');
  }
  // 6. not in the lake (2 m shore margin)
  if (inLake(t.x, t.z, 2)) v.push('trunk within 2 m of the lake');
  // 7. vehicle paths: trunk clear of every route; crown clear of the tanker path
  for (const rt of routePolylines()) {
    const d = distToPolyline(t.x, t.z, rt.pts);
    if (d < 2.5 + tr) v.push(`trunk ${d.toFixed(1)} m from route ${rt.name}`);
    if (rt.tanker) {
      if (d < R + 1.5) v.push(`canopy over tanker path ${rt.name}`);
      if (d < nearest.trunkDist) nearest = { what: `tanker path`, trunkDist: d, canopyClear: d - R - 1.5 };
    }
  }
  // 8. no petal/fruit-shedding species upwind of forecourt drains (within 30 m)
  if (SPECIES[t.species]?.shed) {
    for (const z of DRAIN_ZONES) {
      const cx = Math.max(z.x0, Math.min(t.x, z.x1)), cz = Math.max(z.z0, Math.min(t.z, z.z1));
      const dx = cx - t.x, dz = cz - t.z, d = Math.hypot(dx, dz);
      if (d < 30 && (d < 1e-6 || (dx * PREVAILING_TO.x + dz * PREVAILING_TO.z) / d > Math.SQRT1_2)) v.push(`shedding species upwind of ${z.what}`);
    }
  }
  return { ok: v.length === 0, violations: v, nearest };
}

/** Pairwise trunk spacing check (trunks never intersect; crowns may interlock). */
export function checkSpacing(trees, minGap = 0.6) {
  const bad = [];
  for (let i = 0; i < trees.length; i++) for (let j = i + 1; j < trees.length; j++) {
    const a = trees[i], b = trees[j];
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < (a.trunkR || 0.3) + (b.trunkR || 0.3) + minGap) bad.push(`${a.id} and ${b.id} trunks ${d.toFixed(2)} m apart`);
  }
  return bad;
}
