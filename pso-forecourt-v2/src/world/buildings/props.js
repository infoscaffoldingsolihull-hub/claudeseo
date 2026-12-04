// Reusable prop builders that add merged geometry to a kit. Each takes the
// shared palette P (see palette()) so every prop of one material lands in one draw call.
import * as THREE from 'three';
import { materials, std } from '../../engine/materials.js';
import { istd, canvasTex } from './common.js';

let PAL = null;
/** Building palette (created once after the material library). */
export function palette() {
  if (PAL) return PAL;
  const M = materials();
  const dry = (m, o = {}) => istd({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, roughness: m.roughness, metalness: m.metalness, color: m.color.clone(), ...o });
  const leaf = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2f5a22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = (i * 97.13) % w, y = (i * 57.71 + (i % 7) * 13) % h; g.fillStyle = ['#3f7a2a', '#558f34', '#264d1c', '#6aa743', '#2f6b25'][i % 5]; g.beginPath(); g.ellipse(x, y, 6 + (i % 5), 3 + (i % 3), i, 0, 7); g.fill(); }
  });
  leaf.wrapS = leaf.wrapT = THREE.RepeatWrapping;
  PAL = {
    M,
    concrete: M.concrete, plaster: M.plaster, gunmetal: M.gunmetal, steel: M.steel, chrome: M.chrome, glass: M.glass, glassDark: M.glassDark,
    psoBlue: M.psoBlue, psoGreen: M.psoGreen, psoYellow: M.psoYellow, white: M.white, black: M.black, rubber: M.rubber, hala: M.hala,
    woodOut: M.wood, red: M.red, orange: M.orange,
    // interior (dry) variants
    tile: M.tile,
    wood: dry(M.wood), woodDark: dry(M.wood, { color: new THREE.Color(0x6b4a33) }),
    plasterIn: dry(M.plaster, { color: new THREE.Color(0xf4f1ea) }),
    steelIn: dry(M.steel), gunIn: dry(M.gunmetal),
    whiteIn: istd({ color: 0xf2f3f1, roughness: 0.5 }),
    greyIn: istd({ color: 0x8d9296, roughness: 0.55 }),
    darkIn: istd({ color: 0x24282c, roughness: 0.5, metalness: 0.2 }),
    blackIn: istd({ color: 0x0e0e10, roughness: 0.45 }),
    blueIn: istd({ color: 0x12509e, roughness: 0.4 }),
    greenIn: istd({ color: 0x00a65a, roughness: 0.45 }),
    yellowIn: istd({ color: 0xffd520, roughness: 0.45 }),
    brass: istd({ color: 0xc9a050, metalness: 1, roughness: 0.28 }),
    fabric: istd({ color: 0x7a3b2a, roughness: 0.95 }),
    fabricTeal: istd({ color: 0x2c6e6a, roughness: 0.95 }),
    leather: istd({ color: 0x3a2a22, roughness: 0.6 }),
    ceramic: istd({ color: 0xf7f7f5, roughness: 0.15 }),
    rubberIn: istd({ color: 0x18191a, roughness: 0.85 }),
    leaf: std({ map: leaf, roughness: 0.8, color: 0xffffff }),
    soil: M.soil,
    terracotta: std({ color: 0xa65a3a, roughness: 0.85 }),
    coping: std({ color: 0xd9dbd8, roughness: 0.6 }),
    membrane: std({ color: 0x9aa0a3, roughness: 0.85 }),
    darkOut: std({ color: 0x23272b, roughness: 0.5, metalness: 0.3 }),
  };
  for (const [k, m] of Object.entries(PAL)) if (m && m.isMaterial && !m.name) m.name = 'b-' + k;
  return PAL;
}

/** Recycling bin trio (green / blue / grey) on a steel frame. */
export function bins(k, P, x, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  [[P.psoGreen, -0.36], [P.psoBlue, 0], [P.darkOut, 0.36]].forEach(([m, o]) => { const [px, pz] = at(o, 0); k.cyl(m, px, 0.04, pz, 0.15, 0.78, 12); k.cyl(P.steel, px, 0.82, pz, 0.16, 0.04, 12); });
  const [a, b] = at(-0.6, 0), [cx, cz] = at(0.6, 0);
  k.strut(P.steel, [a, 0, b], [a, 0.9, b], 0.02); k.strut(P.steel, [cx, 0, cz], [cx, 0.9, cz], 0.02); k.strut(P.steel, [a, 0.9, b], [cx, 0.9, cz], 0.02);
}
export function bollard(k, P, x, z, h = 0.9, mat) { k.cyl(mat || P.darkOut, x, 0, z, 0.1, h, 12); k.cyl(P.psoYellow, x, h - 0.18, z, 0.102, 0.06, 12); }
/** Planter box with clipped shrubs. */
export function planter(k, P, x0, z0, x1, z1, h = 0.55, rng = Math.random) {
  k.box(P.coping, x0, 0, z0, x1, h, z1, 1);
  k.box(P.soil, x0 + 0.06, h, z0 + 0.06, x1 - 0.06, h + 0.01, z1 - 0.06, 1);
  const L = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), n = Math.max(1, Math.round(L / 0.7));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? t : 0.5), z = z0 + (z1 - z0) * (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0.5 : t);
    const r = 0.3 + rng() * 0.12;
    k.add(P.leaf, new THREE.IcosahedronGeometry(r, 1), { pos: [x, h + r * 0.8, z], scale: [1, 0.85 + rng() * 0.3, 1] });
  }
}
/** Potted plant (indoor or outdoor). */
export function pot(k, P, x, z, size = 1, rng = Math.random, y = 0) {
  k.cyl(P.terracotta, x, y, z, 0.2 * size, 0.42 * size, 12, 0.26 * size);
  for (let i = 0; i < 3; i++) { const r = (0.22 + rng() * 0.1) * size; k.add(P.leaf, new THREE.IcosahedronGeometry(r, 1), { pos: [x + (rng() - 0.5) * 0.2 * size, y + (0.6 + i * 0.28) * size, z + (rng() - 0.5) * 0.2 * size] }); }
}
/** Fire extinguisher on a wall bracket with a sign above (red, 9 kg). */
export function extinguisher(k, P, x, z, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  k.cyl(P.red, x, 0.35, z, 0.085, 0.52, 12); k.cyl(P.black, x, 0.87, z, 0.03, 0.06, 8);
  k.boxC(P.black, x + s * 0.06, 0.98, z + c * 0.06, 0.12, 0.03, 0.03, ry);
  k.boxC(P.red, x - s * 0.02, 1.55, z - c * 0.02, 0.22, 0.3, 0.01, ry);
}
/** Bench (steel + wood slats). */
export function bench(k, P, x, z, ry = 0, len = 1.8, wood = P.woodOut) {
  k.add(wood, new THREE.BoxGeometry(len, 0.05, 0.42), { pos: [x, 0.45, z], rot: [0, ry, 0] });
  k.add(wood, new THREE.BoxGeometry(len, 0.32, 0.04), { pos: [x - Math.sin(ry) * 0.2, 0.72, z - Math.cos(ry) * 0.2], rot: [-0.12, ry, 0], order: 'YXZ' });
  for (const e of [-1, 1]) k.add(P.darkOut, new THREE.BoxGeometry(0.06, 0.45, 0.42), { pos: [x + Math.cos(ry) * e * len * 0.42, 0.225, z - Math.sin(ry) * e * len * 0.42], rot: [0, ry, 0] });
}
/** Chair (café). */
export function chair(k, P, x, z, ry, seat = P.wood, frame = P.blackIn, h = 0.46) {
  const c = Math.cos(ry), s = Math.sin(ry);
  k.add(seat, new THREE.BoxGeometry(0.44, 0.04, 0.42), { pos: [x, h, z], rot: [0, ry, 0] });
  k.add(seat, new THREE.BoxGeometry(0.44, 0.36, 0.03), { pos: [x - s * 0.2, h + 0.24, z - c * 0.2], rot: [-0.08, ry, 0], order: 'YXZ' });
  for (const [dx, dz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) k.add(frame, new THREE.CylinderGeometry(0.015, 0.015, h, 6), { pos: [x + dx * c + dz * s, h / 2, z - dx * s + dz * c] });
}
/** Stool (high). */
export function stool(k, P, x, z, h = 0.75, top = P.leather) {
  k.cyl(top, x, h, z, 0.18, 0.05, 14); k.cyl(P.steelIn, x, 0, z, 0.025, h, 8); k.cyl(P.steelIn, x, 0.02, z, 0.2, 0.02, 14);
  k.add(P.steelIn, new THREE.TorusGeometry(0.16, 0.012, 6, 16), { pos: [x, 0.28, z], rot: [Math.PI / 2, 0, 0] });
}
/** Round or square table. */
export function table(k, P, x, z, { w = 0.7, d = 0.7, h = 0.75, round = false, top = P.wood, leg = P.blackIn } = {}) {
  if (round) k.cyl(top, x, h - 0.03, z, w / 2, 0.03, 20); else k.box(top, x - w / 2, h - 0.03, z - d / 2, x + w / 2, h, z + d / 2, 1);
  k.cyl(leg, x, 0, z, 0.035, h - 0.03, 8); k.cyl(leg, x, 0.005, z, 0.24, 0.02, 14);
}
/** Cup on a table (paper VIBE cup or glass). */
export function cup(k, P, x, y, z, mat) { k.cyl(mat || P.whiteIn, x, y, z, 0.038, 0.11, 10, 0.03); k.cyl(P.blackIn, x, y + 0.11, z, 0.04, 0.012, 10); }

/** Shelf-edge price strip texture (readable up close). */
let PRICE_TEX = null;
export function priceStripTex() {
  if (PRICE_TEX) return PRICE_TEX;
  PRICE_TEX = canvasTex(1024, 32, (g, w, h) => {
    g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h);
    const prices = [90, 120, 80, 150, 140, 260, 70, 220, 450, 380, 180, 99, 340, 520, 60, 110];
    for (let i = 0; i < 16; i++) {
      const x = i * 64; const promo = i % 7 === 3;
      g.fillStyle = promo ? '#FFD520' : '#ffffff'; g.fillRect(x + 4, 3, 56, 26);
      g.strokeStyle = '#cfcfcf'; g.strokeRect(x + 4, 3, 56, 26);
      g.fillStyle = promo ? '#c8201e' : '#12509E'; g.font = '700 15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`Rs ${prices[i]}`, x + 32, 13);
      g.fillStyle = '#555'; g.font = '500 8px Arial'; g.fillText(promo ? 'OFFER' : 'per unit', x + 32, 24);
    }
  });
  PRICE_TEX.wrapS = THREE.RepeatWrapping;
  return PRICE_TEX;
}
