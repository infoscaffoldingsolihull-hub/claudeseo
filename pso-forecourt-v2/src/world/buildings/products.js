// Procedural packaging: one 2048² atlas (8 × 8 tiles) of INVENTED brands plus
// PSO's own Carient / Blaze 4T / DEO lubricants and a PSO own-brand range.
// Products are instanced per shape; each instance picks its atlas tile.
import * as THREE from 'three';
import { FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { canvasTex, fitText } from './common.js';

export const TILE = 256, GRID = 8;
// tile index ranges by category
export const CAT = {
  chips: [0, 1, 2, 3, 4, 5, 6, 7],
  biscuits: [8, 9, 10, 11, 12, 13],
  drinks: [14, 15, 16, 17, 18, 19],
  water: [20, 21],
  juice: [22, 23, 24, 25],
  sweets: [26, 27, 28, 29, 30, 31],
  carcare: [32, 33, 34, 35, 36, 37, 38, 39],
  moto: [40, 41, 42, 43],
  lubes: [44, 45, 46, 47, 48, 49],
  pso: [50, 51, 52, 53, 54, 55],
  grab: [56, 57, 58, 59],
  dairy: [60, 61, 62, 63],
};

const BR = {
  chips: [['Koel', 'Masala Crisps', '#e8382d', '#ffd23a'], ['Chatkhara', 'Chilli Lime', '#1f9e47', '#d8ff4a'], ['Sohni', 'Salted Chips', '#1c62c8', '#ffe066'], ['Mehfil', 'BBQ Rings', '#7b2bb8', '#ff9a3c'],
    ['Barsaat', 'Pudina Crunch', '#0f8f8a', '#b8ffef'], ['Sitara', 'Cheese Puffs', '#f28a12', '#fff2a6'], ['Tarang', 'Nimko Mix', '#b3261e', '#ffcf73'], ['Jugnu', 'Corn Sticks', '#24305e', '#ffd84d']],
  biscuits: [['Chai Saathi', 'Tea Biscuits', '#c8102e', '#f6e2b3'], ['Pankh', 'Butter Cookies', '#1d4e9e', '#f4d58d'], ['Dhoop', 'Coconut Crunch', '#4f7c2a', '#f6f0d6'],
    ['Lehar', 'Choco Sandwich', '#4a2516', '#e7b97a'], ['Mithas', 'Zeera Plus', '#e0a100', '#fff7da'], ['Bulbul', 'Wafer Rolls', '#d6336c', '#ffe3ee']],
  drinks: [['Kachho', 'Cola', '#b51d1d', '#ffffff'], ['Sabz', 'Lemon Fizz', '#2e9b3a', '#f0ff9e'], ['Nadi', 'Orange Soda', '#f07d00', '#fff0cc'], ['Toofan', 'Energy', '#111111', '#3cff6e'], ['Rooh', 'Rose Sherbet', '#c2185b', '#ffd6e7'], ['Thandak', 'Iced Tea', '#8d4b12', '#ffe0a8']],
  water: [['Sindhu', 'Pure Water', '#0b7bd1', '#e6f6ff'], ['Kohsar', 'Mineral Water', '#13a3b5', '#e8fffc']],
  juice: [['Bahaar', 'Mango', '#f2a900', '#fff4cc'], ['Bahaar', 'Guava', '#e5506b', '#ffe3e8'], ['Phal', 'Apple', '#c62828', '#fff'], ['Phal', 'Falsa', '#6a1b9a', '#f0dcff']],
  sweets: [['Gulab', 'Milk Chocolate', '#5b2a12', '#ffd9a8'], ['Gulab', 'Hazelnut', '#7a3e1d', '#ffe9c9'], ['Mazay', 'Chewy Mango', '#ff8f00', '#fff'], ['Noori', 'Cup Noodles', '#d32f2f', '#ffeb3b'], ['Noori', 'Chicken Noodles', '#f57c00', '#fff8e1'], ['Peepal', 'Dates & Nuts', '#3e2723', '#d7b98a']],
  carcare: [['Rahguzar', 'Coolant 1 L', '#0a8f4f', '#e6ffef'], ['Rahguzar', 'Screen Wash 2 L', '#1565c0', '#e3f2fd'], ['Rahguzar', 'Wiper Blades', '#263238', '#ffeb3b'], ['Rahguzar', 'Fuse Kit', '#b71c1c', '#ffecb3'],
    ['Rahguzar', 'Jump Leads', '#212121', '#ff5722'], ['Rahguzar', 'Tyre Repair Kit', '#37474f', '#ffc107'], ['Chamak', 'Microfibre Cloth', '#00838f', '#e0f7fa'], ['Chamak', 'Air Freshener', '#6a1b9a', '#f3e5f5']],
  moto: [['Sawari', 'Chain Lube', '#d84315', '#fff3e0'], ['Sawari', 'Riding Gloves', '#212121', '#ffca28'], ['Sawari', 'Rain Cover', '#1e88e5', '#e3f2fd'], ['Sawari', 'Helmet Visor', '#455a64', '#cfd8dc']],
  grab: [['VIBE Kitchen', 'Chicken Wrap', '#0E0E10', '#ffffff'], ['VIBE Kitchen', 'Club Sandwich', '#0E0E10', '#ffd520'], ['VIBE Kitchen', 'Fruit Cup', '#0E0E10', '#7ed957'], ['VIBE Kitchen', 'Samosa Box', '#0E0E10', '#ff9f43']],
  dairy: [['Gaon', 'Fresh Lassi', '#1976d2', '#ffffff'], ['Gaon', 'Flavoured Milk', '#ec407a', '#fff'], ['Gaon', 'Dahi Cup', '#2e7d32', '#ffffff'], ['Gaon', 'Raita', '#00897b', '#ffffff']],
};
const LUBES = [
  { brand: 'Carient', name: 'Ultra 5W-30 · 4 L', sub: 'Fully synthetic · car', c1: '#12509E', c2: '#00A65A' },
  { brand: 'Carient', name: 'S 10W-40 · 4 L', sub: 'Semi-synthetic · car', c1: '#0d3f80', c2: '#FFD520' },
  { brand: 'Carient', name: 'Plus 20W-50 · 1 L', sub: 'Mineral · car', c1: '#12509E', c2: '#7fd3ff' },
  { brand: 'Blaze 4T', name: '20W-50 · 0.7 L', sub: 'Motorcycle 4-stroke', c1: '#0E0E10', c2: '#FFD520' },
  { brand: 'Blaze 4T', name: 'Super 10W-40 · 1 L', sub: 'Motorcycle 4-stroke', c1: '#1b1b1f', c2: '#00A65A' },
  { brand: 'DEO', name: '8000 15W-40 · 10 L', sub: 'Diesel engine oil', c1: '#00A65A', c2: '#12509E' },
];
const PSO_OWN = [['Drinking Water 1.5 L', '#12509E'], ['Tissue Box', '#00A65A'], ['Wet Wipes', '#0d3f80'], ['Car Air Freshener', '#00A65A'], ['Travel Snack Pack', '#12509E'], ['Microfibre Duo', '#0b6b3a']];

let ATLAS = null;
/** Build (once) the packaging atlas texture. */
export function packagingAtlas() {
  if (ATLAS) return ATLAS;
  ATLAS = canvasTex(TILE * GRID, TILE * GRID, (g) => {
    const at = (i) => [(i % GRID) * TILE, Math.floor(i / GRID) * TILE];
    const draw = (i, fn) => { const [x, y] = at(i); g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, TILE, TILE); g.clip(); fn(g, TILE); g.restore(); };
    const generic = (list, idx, style) => list.forEach(([brand, name, c1, c2], k) => draw(idx[k], (g, T) => {
      const gr = g.createLinearGradient(0, 0, 0, T); gr.addColorStop(0, c1); gr.addColorStop(1, shade(c1, -0.35)); g.fillStyle = gr; g.fillRect(0, 0, T, T);
      if (style === 'chips') { g.fillStyle = c2; g.beginPath(); g.ellipse(T * 0.5, T * 0.64, T * 0.34, T * 0.22, 0, 0, 7); g.fill(); for (let j = 0; j < 7; j++) { g.fillStyle = j % 2 ? '#f6c14a' : '#e9a92a'; g.beginPath(); g.ellipse(T * (0.28 + j * 0.075), T * (0.6 + (j % 3) * 0.04), T * 0.07, T * 0.045, j, 0, 7); g.fill(); } }
      else if (style === 'biscuits') { g.fillStyle = c2; g.fillRect(T * 0.08, T * 0.5, T * 0.84, T * 0.36); for (let j = 0; j < 4; j++) { g.fillStyle = '#d9a35a'; g.beginPath(); g.arc(T * (0.22 + j * 0.19), T * 0.68, T * 0.08, 0, 7); g.fill(); g.fillStyle = '#b97b34'; for (let d = 0; d < 4; d++) g.fillRect(T * (0.2 + j * 0.19) + d * 4, T * 0.66, 2, 2); } }
      else if (style === 'drinks') { g.fillStyle = c2; g.fillRect(0, T * 0.55, T, T * 0.08); g.beginPath(); g.moveTo(0, T); g.quadraticCurveTo(T * 0.5, T * 0.55, T, T * 0.8); g.lineTo(T, T); g.fill(); }
      else if (style === 'juice') { g.fillStyle = c2; g.beginPath(); g.arc(T * 0.5, T * 0.66, T * 0.2, 0, 7); g.fill(); g.fillStyle = shade(c1, 0.2); g.beginPath(); g.arc(T * 0.5, T * 0.66, T * 0.12, 0, 7); g.fill(); }
      else if (style === 'grab') { g.fillStyle = '#f4efe6'; g.fillRect(0, 0, T, T); g.fillStyle = c1; g.fillRect(0, 0, T, T * 0.3); g.fillStyle = c2; g.fillRect(0, T * 0.3, T, T * 0.04); g.fillStyle = '#c98b4b'; g.fillRect(T * 0.15, T * 0.48, T * 0.7, T * 0.3); g.fillStyle = '#6aa84f'; g.fillRect(T * 0.2, T * 0.52, T * 0.6, T * 0.06); fitText(g, name, T / 2, T * 0.88, T * 0.9, 30, { color: '#111' }); fitText(g, brand, T / 2, T * 0.15, T * 0.9, 36, { color: '#fff' }); fitText(g, 'Fresh today', T / 2, T * 0.42, T * 0.8, 22, { color: '#b5542a', weight: 600 }); return; }
      else { g.fillStyle = c2; g.globalAlpha = 0.85; g.beginPath(); g.arc(T * 0.5, T * 0.66, T * 0.22, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(T * 0.06, 0, T * 0.08, T);
      fitText(g, brand, T / 2, T * 0.2, T * 0.86, 58, { color: c2, weight: 900 });
      fitText(g, name, T / 2, T * 0.38, T * 0.86, 30, { color: '#fff', weight: 700 });
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, T * 0.9, T, T * 0.1);
      fitText(g, ['Net 45 g', '120 g', '330 ml', '500 ml', '1 L', '75 g'][k % 6], T * 0.25, T * 0.95, T * 0.45, 18, { color: '#fff', weight: 600 });
    }));
    generic(BR.chips, CAT.chips, 'chips');
    generic(BR.biscuits, CAT.biscuits, 'biscuits');
    generic(BR.drinks, CAT.drinks, 'drinks');
    generic(BR.water, CAT.water, 'drinks');
    generic(BR.juice, CAT.juice, 'juice');
    generic(BR.sweets, CAT.sweets, 'x');
    generic(BR.carcare, CAT.carcare, 'x');
    generic(BR.moto, CAT.moto, 'x');
    generic(BR.grab, CAT.grab, 'grab');
    generic(BR.dairy, CAT.dairy, 'juice');
    // PSO lubricants (official sub-brand names; artwork is an illustrative label, not PSO's pack design)
    LUBES.forEach((l, k) => draw(CAT.lubes[k], (g, T) => {
      g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, T, T);
      const gr = g.createLinearGradient(0, 0, T, 0); gr.addColorStop(0, l.c1); gr.addColorStop(1, shade(l.c1, 0.15)); g.fillStyle = gr; g.fillRect(0, 0, T, T * 0.62);
      g.fillStyle = l.c2; g.beginPath(); g.moveTo(0, T * 0.62); g.lineTo(T, T * 0.48); g.lineTo(T, T * 0.58); g.lineTo(0, T * 0.72); g.fill();
      drawLogo(g, 'roundel', T * 0.06, T * 0.05, T * 0.22, T * 0.22);
      fitText(g, l.brand, T * 0.58, T * 0.2, T * 0.62, 52, { color: '#fff', weight: 900 });
      fitText(g, l.name, T / 2, T * 0.4, T * 0.9, 28, { color: '#fff' });
      fitText(g, l.sub, T / 2, T * 0.82, T * 0.9, 22, { color: '#223', weight: 600 });
      fitText(g, 'PSO Lubricants', T / 2, T * 0.93, T * 0.9, 18, { color: '#12509E', weight: 700 });
    }));
    PSO_OWN.forEach(([name, c], k) => draw(CAT.pso[k], (g, T) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, T, T);
      g.fillStyle = c; g.fillRect(0, T * 0.66, T, T * 0.34);
      g.fillStyle = '#FFD520'; g.fillRect(0, T * 0.63, T, T * 0.03);
      drawLogo(g, 'roundel', T * 0.3, T * 0.06, T * 0.4, T * 0.4);
      fitText(g, 'PSO', T / 2, T * 0.53, T * 0.8, 34, { color: '#12509E', weight: 900 });
      fitText(g, name, T / 2, T * 0.8, T * 0.9, 26, { color: '#fff' });
      fitText(g, 'own-brand range', T / 2, T * 0.92, T * 0.8, 16, { color: '#fff', weight: 500 });
    }));
  });
  ATLAS.wrapS = ATLAS.wrapT = THREE.ClampToEdgeWrapping;
  ATLAS.name = 'packaging-atlas';
  return ATLAS;
}

function shade(hex, k) {
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + k * 0.5)));
  return '#' + c.getHexString();
}

/** Atlas material: per-instance tile via attribute aTile (u0, v0, du, dv). */
export function atlasMaterial(map, { roughness = 0.45, metalness = 0, name = 'packaging' } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, roughness, metalness });
  m.name = name;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec4 aTile;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = aTile.xy + uv * aTile.zw;\n#endif');
  };
  m.customProgramCacheKey = () => 'atlas-tile';
  return m;
}

/** Product shapes (base at y = 0, label facing +Z). */
export function productGeos() {
  const bottle = new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.036, 0.01], [0.036, 0.15], [0.03, 0.18], [0.014, 0.205], [0.014, 0.23], [0, 0.23]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const can = new THREE.CylinderGeometry(0.033, 0.033, 0.122, 12); can.translate(0, 0.061, 0);
  const box = new THREE.BoxGeometry(0.16, 0.24, 0.06); box.translate(0, 0.12, 0);
  const bag = new THREE.SphereGeometry(0.1, 10, 8); bag.scale(0.85, 1.25, 0.38); bag.translate(0, 0.125, 0);
  const jug = new THREE.BoxGeometry(0.19, 0.27, 0.11); jug.translate(0, 0.135, 0);
  const lube1 = new THREE.BoxGeometry(0.1, 0.22, 0.065); lube1.translate(0, 0.11, 0);
  const pack = new THREE.BoxGeometry(0.2, 0.14, 0.09); pack.translate(0, 0.07, 0);
  const cup = new THREE.CylinderGeometry(0.05, 0.04, 0.1, 12); cup.translate(0, 0.05, 0);
  // remap cylinder/lathe UVs so the label sits on the front half (u 0.25..0.75 visible from +Z)
  return { bottle, can, box, bag, jug, lube1, pack, cup };
}

/**
 * Collector of product placements; build() makes one InstancedMesh per shape.
 * place(shape, tileIndex, x, y, z, ry, scale)
 */
export function createShelfStock(name) {
  const lists = {};
  const api = {
    place(shape, tile, x, y, z, ry = 0, s = 1) { (lists[shape] ||= []).push([tile, x, y, z, ry, s]); },
    /** Fill a shelf run along a direction: from (x0,z0) to (x1,z1) at height y, products face `face` yaw. */
    row(shape, tiles, x0, z0, x1, z1, y, face, rng, { gap = 0.02, width = 0.16, deep = 2, depthStep = 0.09, back = [0, 0], fill = 0.94 } = {}) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / (width + gap));
      const dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      let t = rng() * tiles.length | 0, run = 0;
      for (let i = 0; i < n; i++) {
        if (run <= 0) { t = (t + 1 + (rng() * 2 | 0)) % tiles.length; run = 2 + (rng() * 5 | 0); }
        run--;
        if (rng() > fill) continue; // a sold gap
        const s = (i + 0.5) * (width + gap);
        for (let d = 0; d < deep; d++) {
          const px = x0 + dx * s + back[0] * d * depthStep, pz = z0 + dz * s + back[1] * d * depthStep;
          api.place(shape, tiles[t], px, y, pz, face + (rng() - 0.5) * 0.08, 1);
        }
      }
    },
    build(parent, mat, geos) {
      const out = [];
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
      for (const [shape, items] of Object.entries(lists)) {
        const geo = geos[shape];
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        const tiles = new Float32Array(items.length * 4);
        items.forEach(([tile, x, y, z, ry, s], i) => {
          e.set(0, ry, 0); q.setFromEuler(e); p.set(x, y, z); sc.setScalar(s);
          im.setMatrixAt(i, m4.compose(p, q, sc));
          const u = (tile % GRID) / GRID, v = 1 - (Math.floor(tile / GRID) + 1) / GRID;
          tiles.set([u + 0.002, v + 0.002, 1 / GRID - 0.004, 1 / GRID - 0.004], i * 4);
        });
        geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 4));
        im.name = `${name}:${shape}`; im.castShadow = false; im.receiveShadow = true;
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
        parent.add(im); out.push(im);
      }
      return out;
    },
    count: () => Object.values(lists).reduce((a, l) => a + l.length, 0),
  };
  return api;
}
