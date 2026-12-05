// BUILDING SURFACES — procedural PBR sets for the buildings workstream, drawn on
// the CPU at boot with the shared genPBR() helper: one height field per texture,
// from which the normal map (Sobel) and the roughness map are derived, so the
// relief, the gloss and the colour always agree (the ZEHN technique).
// Every texture is seamless and covers a known span in metres (SPAN.*), so a
// world-UV box (common.js boxW, tile = SPAN.x) shows real-size tiles and bricks.
import * as THREE from 'three';
import { genPBR } from '../../engine/textures.js';
import { makeNoise2, clamp, lerp } from '../../engine/noise.js';
import { istd } from './common.js';
import { std } from '../../engine/materials.js';

/** Metres covered by one repeat of each texture. */
export const SPAN = { terrazzo: 2.4, marble: 1.2, wallTile: 1.2, porcelain: 1.2, brick: 1.2, render: 2.0, epoxy: 3.0, stone: 1.2 };

const hash2 = (x, y, s = 0) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Nearest jittered feature point in a periodic cell grid: { d (cells), id (0..1), id2 }. */
function cellular(u, v, cells, seed) {
  const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y);
  let best = 9, id = 0, id2 = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % cells) + cells) % cells, wy = ((cy % cells) + cells) % cells;
    const px = cx + hash2(wx, wy, seed), py = cy + hash2(wy, wx, seed + 3);
    const d = Math.hypot(x - px, y - py);
    if (d < best) { best = d; id = hash2(wx, wy, seed + 7); id2 = hash2(wy, wx, seed + 11); }
  }
  return { d: best, id, id2 };
}

/**
 * Terrazzo (Shop Stop floor): polished cement matrix with marble chips at two
 * scales, 1.2 m bays separated by brass divider strips. Span 2.4 m.
 */
function terrazzoSet() {
  const n = makeNoise2(301);
  const CH = [[246, 244, 238], [214, 210, 202], [150, 148, 146], [58, 60, 64], [196, 160, 112], [92, 132, 104], [228, 222, 206]];
  return genPBR('b-terrazzo', 512, (u, v) => {
    const base = n.fbm(u * 6, v * 6, 4, 6, 6) * 0.5 + 0.5;
    let c = [226 + base * 10, 222 + base * 9, 214 + base * 8], h = 0.5, r = 0.16 + base * 0.04, m = 0;
    // large chips
    const a = cellular(u, v, 70, 1);
    const ra = 0.26 + a.id2 * 0.2 + n.noise(u * 300, v * 300, 300, 300) * 0.05;
    if (a.d < ra && a.id < 0.55) { c = CH[Math.floor(a.id * 13) % CH.length].slice(); h = 0.52; r = 0.1; }
    // fine grit
    const b = cellular(u, v, 190, 5);
    if (b.d < 0.2 + b.id2 * 0.14 && b.id < 0.5) { c = CH[Math.floor(b.id * 17) % CH.length].slice(); h = 0.51; r = 0.11; }
    // subtle polish swirl / cloudiness
    const cloud = n.fbm(u * 2 + 4, v * 2, 3, 2, 2) * 6;
    c = c.map((x) => x + cloud);
    // brass divider strips on a 1.2 m grid (2 bays per repeat)
    const fu = (u * 2) % 1, fv = (v * 2) % 1;
    const e = Math.min(fu, 1 - fu, fv, 1 - fv);
    if (e < 0.0035) { c = [182, 146, 72]; h = 0.56; r = 0.28; m = 1; }
    else if (e < 0.006) { h = 0.47; r = 0.4; c = c.map((x) => x * 0.86); }
    return [c[0], c[1], c[2], h, r, m];
  }, { normalStrength: 1.6 });
}

/**
 * Honed Ziarat grey-veined marble (Balochistan), 0.6 m tiles, each tile with
 * its own vein field; hairline grout. Span 1.2 m (2 x 2 tiles).
 */
function marbleSet() {
  const n = makeNoise2(317);
  return genPBR('b-marble', 512, (u, v) => {
    const tx = Math.floor(u * 2), ty = Math.floor(v * 2), fu = (u * 2) % 1, fv = (v * 2) % 1;
    const off = (tx * 3 + ty * 7) * 1.37;
    // warped stripes give the classic veins
    const w = n.fbm(u * 3 + off, v * 3 - off, 5, 3, 3) * 2.2;
    const vein = Math.abs(Math.sin((fu * 0.6 + fv * 1.1) * 6.5 + w * 3.2 + off));
    const fine = Math.abs(n.fbm(u * 14 + off, v * 14, 4, 14, 14));
    const vk = sstep(0.12, 0.0, vein) * 0.8 + sstep(0.035, 0.0, fine) * 0.35;
    const cloud = n.fbm(u * 4 + off, v * 4, 4, 4, 4) * 0.5 + 0.5;
    let c = [lerp(232, 214, cloud), lerp(231, 213, cloud), lerp(228, 210, cloud)];
    c = c.map((x, i) => lerp(x, [118, 120, 126][i], clamp(vk)));
    const grout = Math.min(fu, 1 - fu, fv, 1 - fv) < 0.004;
    if (grout) return [150, 148, 142, 0.3, 0.7, 0];
    return [c[0], c[1], c[2], 0.6 - vk * 0.03, 0.14 + vk * 0.12 + (1 - cloud) * 0.04, 0];
  }, { normalStrength: 1.4 });
}

/** Glossy white ceramic subway tiles 300 x 150 mm, stretcher bond, cushion edges. Span 1.2 m. */
function wallTileSet(seed = 331, tint = [246, 247, 245]) {
  const n = makeNoise2(seed);
  return genPBR(`b-walltile-${seed}`, 512, (u, v) => {
    const rows = 8, cols = 4;
    const row = Math.floor(v * rows), off = (row % 2) * 0.5;
    const fu = (u * cols + off) % 1, fv = (v * rows) % 1;
    const col = Math.floor(u * cols + off);
    const ex = Math.min(fu, 1 - fu) * 0.3, ey = Math.min(fv, 1 - fv) * 0.15; // metres to the joint
    const e = Math.min(ex, ey);
    if (e < 0.0016) return [196, 198, 196, 0.0, 0.75, 0];
    const cushion = sstep(0.0016, 0.009, e);
    const id = hash2(row, col % cols, seed);
    const k = 0.985 + id * 0.03 + n.noise(u * 40, v * 40, 40, 40) * 0.006;
    return [tint[0] * k, tint[1] * k, tint[2] * k, 0.2 + cushion * 0.5, 0.07 + (1 - cushion) * 0.1, 0];
  }, { normalStrength: 2.2 });
}

/** Grey anti-slip porcelain floor tiles 600 mm with fine speckle. Span 1.2 m. */
function porcelainSet() {
  const n = makeNoise2(347);
  return genPBR('b-porcelain', 512, (u, v) => {
    const fu = (u * 2) % 1, fv = (v * 2) % 1;
    const e = Math.min(fu, 1 - fu, fv, 1 - fv) * 0.6;
    if (e < 0.0025) return [112, 112, 108, 0.1, 0.8, 0];
    const t = hash2(Math.floor(u * 2), Math.floor(v * 2), 9) * 8;
    const s = n.noise(u * 260, v * 260, 260, 260);
    const sp = s > 0.55 ? 1 : s < -0.6 ? -1 : 0;
    const c = 168 + t + sp * 22 + n.fbm(u * 5, v * 5, 3, 5, 5) * 6;
    return [c, c * 0.99, c * 0.96, 0.55 + s * 0.06, 0.5 + Math.abs(s) * 0.12, 0];
  }, { normalStrength: 1.8 });
}

/** Exposed Sindhi red brick (230 x 75 mm + 10 mm recessed mortar), stretcher bond with occasional dark headers. Span 1.2 m. */
function brickSet() {
  const n = makeNoise2(359);
  return genPBR('b-brick', 512, (u, v) => {
    const cols = 5, rows = 14;
    const row = Math.floor(v * rows), off = (row % 2) * 0.5;
    const col = Math.floor(u * cols + off);
    const fu = (u * cols + off) % 1, fv = (v * rows) % 1;
    const mx = Math.min(fu, 1 - fu) * 0.24, my = Math.min(fv, 1 - fv) * (1.2 / rows);
    const e = Math.min(mx, my);
    const grain = n.noise(u * 200, v * 200, 200, 200);
    const chip = n.fbm(u * 40 + col, v * 40, 3, 40, 40);
    if (e < 0.005 + Math.max(0, chip) * 0.004) {
      const g = 170 + grain * 12;
      return [g, g * 0.95, g * 0.86, 0.12 + grain * 0.03, 0.95, 0];
    }
    const id = hash2(row, ((col % cols) + cols) % cols, 4);
    const burnt = id > 0.86;
    const t = 0.78 + id * 0.3;
    const base = burnt ? [96, 56, 42] : [178 * t, 90 * t, 60 * t];
    const s = n.fbm(u * 18, v * 18, 4, 18, 18) * 0.5 + 0.5;
    const c = base.map((x, i) => x * (0.86 + s * 0.24) + grain * [10, 6, 4][i]);
    const pillow = sstep(0.005, 0.016, e);
    return [c[0], c[1], c[2], 0.45 + pillow * 0.35 + grain * 0.04, 0.84 + grain * 0.06, 0];
  }, { normalStrength: 2.6 });
}

/** Sand-cement render (pillars, plinths): fine aggregate, faint trowel arcs. Span 2 m. */
function renderSet() {
  const n = makeNoise2(373);
  return genPBR('b-render', 512, (u, v) => {
    const sand = n.noise(u * 320, v * 320, 320, 320);
    const trowel = Math.sin((u * 9 + n.fbm(u * 3, v * 3, 3, 3, 3) * 1.5) * Math.PI * 2 + v * 4) * 0.5 + 0.5;
    const blot = n.fbm(u * 3 + 9, v * 3, 4, 3, 3) * 0.5 + 0.5;
    const c = 228 - blot * 14 + sand * 6 - trowel * 4;
    return [c, c * 0.975, c * 0.93, 0.5 + sand * 0.12 + trowel * 0.05, 0.86 - trowel * 0.05, 0];
  }, { normalStrength: 1.6 });
}

/** Workshop epoxy floor: grey with coloured flake broadcast, semi-gloss. Span 3 m. */
function epoxySet() {
  const n = makeNoise2(389);
  return genPBR('b-epoxy', 512, (u, v) => {
    const b = n.fbm(u * 4, v * 4, 3, 4, 4) * 0.5 + 0.5;
    let c = [92 + b * 8, 100 + b * 8, 108 + b * 8], h = 0.5, r = 0.32 + b * 0.08;
    const f = cellular(u, v, 220, 13);
    if (f.d < 0.16 && f.id < 0.35) { const k = f.id2; c = k < 0.33 ? [210, 212, 214] : k < 0.66 ? [40, 44, 48] : [150, 160, 170]; h = 0.53; r = 0.38; }
    const tyre = sstep(0.75, 1, n.fbm(u * 1.5 + 2, v * 6, 4, 1.5, 6) * 0.5 + 0.5) * 18;
    return [c[0] - tyre, c[1] - tyre, c[2] - tyre, h, r + tyre / 200, 0];
  }, { normalStrength: 1.2 });
}

/** Light sandstone (Jamshoro / Thatta yellow) paving for walkways and the terrace. Span 1.2 m. */
function stoneSet() {
  const n = makeNoise2(401);
  return genPBR('b-stone', 512, (u, v) => {
    const fu = (u * 2) % 1, fv = (v * 3) % 1;
    const e = Math.min(Math.min(fu, 1 - fu) * 0.6, Math.min(fv, 1 - fv) * 0.4);
    if (e < 0.004) return [120, 112, 98, 0.05, 0.95, 0];
    const t = hash2(Math.floor(u * 2), Math.floor(v * 3), 21);
    const g = n.fbm(u * 8, v * 8, 5, 8, 8) * 0.5 + 0.5, s = n.noise(u * 220, v * 220, 220, 220);
    const c = [206 + t * 14 - g * 24, 186 + t * 10 - g * 22, 146 + t * 6 - g * 18].map((x) => x + s * 6);
    return [c[0], c[1], c[2], 0.5 + g * 0.2 + s * 0.05, 0.82 - g * 0.06, 0];
  }, { normalStrength: 2.2 });
}

const mk = (set, { metalMap = false, ...o } = {}, wet = 0) => {
  const m = (wet ? std : istd)({ map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, roughness: 1, metalness: metalMap ? 1 : 0, color: 0xffffff, ...o, wet });
  if (metalMap) m.metalnessMap = set.roughnessMap;
  return m;
};

let LIB = null;
/** Build (once) the building surface materials. */
export function surfaces() {
  if (LIB) return LIB;
  LIB = {
    terrazzo: mk(terrazzoSet(), { metalMap: true, envMapIntensity: 1.1, normalScale: new THREE.Vector2(0.7, 0.7) }),
    marble: mk(marbleSet(), { envMapIntensity: 1.0, normalScale: new THREE.Vector2(0.6, 0.6) }),
    marbleDark: mk(marbleSet(), { color: 0x6a6662, envMapIntensity: 1.0, normalScale: new THREE.Vector2(0.6, 0.6) }),
    wallTile: mk(wallTileSet(), { envMapIntensity: 1.2 }),
    wallTileGreen: mk(wallTileSet(337, [84, 150, 120]), { envMapIntensity: 1.2 }),
    porcelain: mk(porcelainSet(), { envMapIntensity: 0.8 }),
    brick: mk(brickSet(), {}, 1),
    brickIn: mk(brickSet(), { color: 0xf0e6e0 }),
    render: mk(renderSet(), {}, 1),
    renderIn: mk(renderSet(), { color: 0xfaf8f4 }),
    epoxy: mk(epoxySet(), { envMapIntensity: 0.9 }),
    stone: mk(stoneSet(), {}, 1),
  };
  for (const [k, m] of Object.entries(LIB)) m.name = 's-' + k;
  return LIB;
}
