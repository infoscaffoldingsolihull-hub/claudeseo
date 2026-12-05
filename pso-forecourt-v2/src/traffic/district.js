// THE DISTRICT (WS10.1) — ~500 x 400 m of Hyderabad around the site: 3–6 storey commercial blocks with
// shopfronts, balconies, jharokas, AC units, water tanks, wind-catchers (mang) on older roofs, dish antennas,
// trilingual signs for invented businesses, hoardings, electric poles with tangled cables and pole transformers,
// median lamp posts (sodium) and planters, the signalised junction (x = -150), Mehran Chowk roundabout with a
// fictional monument (x = +150), zebras, a bus stop, a rickshaw stand and a chai dhaba. Everything is merged or
// instanced (≈ 45 draw calls); façades come from one canvas atlas with a lit-window emissive twin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD, SITE } from '../site/plan.js';
import { materials, std, U, emissive } from '../engine/materials.js';
import { canvasTexture, mkCanvas, FONTS } from '../engine/textures.js';
import { rectGeo } from '../world/ground.js';
import { JUNCTION, CHOWK, ZEBRAS } from './network.js';

const TILE = 256, AT = 8; // façade atlas: 8 x 8 tiles of 256 px
const T = { win: [0, 1, 2, 3, 4, 5], old: [6, 7], shopOpen: [8, 9, 10, 11], shutter: [12, 13], wall: 14, door: 15, glassShop: [16, 17] };
function facadeAtlas(rng) {
  const c = mkCanvas(TILE * AT, TILE * AT), g = c.getContext('2d');
  const e = mkCanvas(TILE * AT, TILE * AT), ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, e.width, e.height);
  const tile = (i) => [(i % AT) * TILE, Math.floor(i / AT) * TILE];
  const wall = (x, y, tone = 225) => { g.fillStyle = `rgb(${tone},${tone - 6},${tone - 18})`; g.fillRect(x, y, TILE, TILE); for (let k = 0; k < 300; k++) { g.fillStyle = `rgba(90,80,60,${rng() * 0.06})`; g.fillRect(x + rng() * TILE, y + rng() * TILE, 2 + rng() * 10, 2 + rng() * 14); }
    const st = g.createLinearGradient(0, y, 0, y + TILE); st.addColorStop(0, 'rgba(0,0,0,0)'); st.addColorStop(1, 'rgba(70,60,45,0.18)'); g.fillStyle = st; g.fillRect(x, y, TILE, TILE);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y + TILE - 10, TILE, 10); };
  const lit = (x, y, w, h, on, col = '#ffd58a') => { ge.fillStyle = on ? col : '#000'; ge.fillRect(x, y, w, h); if (on) { ge.fillStyle = 'rgba(0,0,0,0.35)'; ge.fillRect(x, y + h * 0.55, w, h * 0.45 * rng()); } };
  // windows
  T.win.forEach((id, k) => {
    const [x, y] = tile(id); wall(x, y, 205 + Math.floor(rng() * 35));
    const n = k % 3 === 0 ? 2 : 1; const ww = n === 2 ? 70 : 120, wh = 120;
    for (let i = 0; i < n; i++) {
      const wx = x + (n === 2 ? 40 + i * 106 : 68), wy = y + 62;
      g.fillStyle = '#3a3e42'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12); // frame
      g.fillStyle = k % 2 ? '#5d7a8c' : '#47606e'; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(wx + 4, wy + 4, ww * 0.3, wh - 8);
      if (k === 1 || k === 4) { g.strokeStyle = '#2b2b2b'; g.lineWidth = 3; for (let b = 1; b < 6; b++) { g.beginPath(); g.moveTo(wx + b * ww / 6, wy); g.lineTo(wx + b * ww / 6, wy + wh); g.stroke(); } } // grille
      if (k === 2 || k === 5) { g.fillStyle = '#2f6b4a'; g.fillRect(wx - 30, wy, 26, wh); g.fillRect(wx + ww + 4, wy, 26, wh); } // green shutters
      g.fillStyle = '#c9c0ae'; g.fillRect(wx - 10, wy + wh + 6, ww + 20, 10); // sill
      lit(wx, wy, ww, wh, rng() < 0.55, rng() < 0.3 ? '#e8f4ff' : '#ffd08a');
    }
  });
  T.old.forEach((id) => { // older building: arched window with carved surround
    const [x, y] = tile(id); wall(x, y, 196);
    g.fillStyle = '#7a5a3a'; g.beginPath(); g.moveTo(x + 70, y + 200); g.lineTo(x + 70, y + 100); g.arc(x + 128, y + 100, 58, Math.PI, 0); g.lineTo(x + 186, y + 200); g.fill();
    g.fillStyle = '#2e3a40'; g.beginPath(); g.moveTo(x + 82, y + 196); g.lineTo(x + 82, y + 102); g.arc(x + 128, y + 102, 46, Math.PI, 0); g.lineTo(x + 174, y + 196); g.fill();
    ge.fillStyle = rng() < 0.5 ? '#ffc070' : '#000'; ge.beginPath(); ge.moveTo(x + 82, y + 196); ge.lineTo(x + 82, y + 102); ge.arc(x + 128, y + 102, 46, Math.PI, 0); ge.lineTo(x + 174, y + 196); ge.fill();
    g.strokeStyle = '#5a4028'; g.lineWidth = 4; g.strokeRect(x + 82, y + 130, 92, 1);
  });
  T.shopOpen.forEach((id, k) => { // open shop: lit interior with goods on shelves, awning edge
    const [x, y] = tile(id); wall(x, y, 190);
    g.fillStyle = '#2b2622'; g.fillRect(x + 10, y + 40, TILE - 20, TILE - 40);
    const cols = [['#e8262c', '#ffd21f', '#1aa34a'], ['#f4f4f4', '#9ec8e8', '#3a6ea5'], ['#d7a24a', '#8b5a2b', '#f2d6a2'], ['#ff7aa8', '#7ad1ff', '#ffe07a']][k];
    for (let r = 0; r < 4; r++) { g.fillStyle = '#5a4634'; g.fillRect(x + 16, y + 70 + r * 44, TILE - 32, 5); for (let i = 0; i < 12; i++) { g.fillStyle = cols[(i + r) % 3]; g.fillRect(x + 20 + i * 18, y + 48 + r * 44, 13, 21); } }
    g.fillStyle = '#9a9490'; for (let i = 0; i < 9; i++) g.fillRect(x + 10, y + 12 + i * 3, TILE - 20, 1); // rolled-up shutter
    ge.fillStyle = '#ffe3b0'; ge.fillRect(x + 10, y + 40, TILE - 20, TILE - 40); ge.fillStyle = 'rgba(0,0,0,0.4)'; ge.fillRect(x + 10, y + 200, TILE - 20, 56);
  });
  T.shutter.forEach((id, k) => { // closed rolling shutter
    const [x, y] = tile(id); wall(x, y, 188);
    g.fillStyle = k ? '#8d9296' : '#6f7d86'; g.fillRect(x + 10, y + 30, TILE - 20, TILE - 30);
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.12)'; g.fillRect(x + 10, y + 30 + i * 5.7, TILE - 20, 2.5); }
    g.fillStyle = '#3a3a3a'; g.fillRect(x + TILE / 2 - 12, y + TILE - 16, 24, 8);
  });
  { const [x, y] = tile(T.wall); wall(x, y, 214); }
  { const [x, y] = tile(T.door); wall(x, y, 200); g.fillStyle = '#5a3a22'; g.fillRect(x + 80, y + 60, 96, 196); g.fillStyle = '#3a2614'; g.fillRect(x + 128, y + 60, 2, 196); ge.fillStyle = '#ffcf80'; ge.fillRect(x + 100, y + 40, 56, 12); }
  T.glassShop.forEach((id, k) => { const [x, y] = tile(id); wall(x, y, 180); g.fillStyle = '#1d2a30'; g.fillRect(x + 8, y + 30, TILE - 16, TILE - 30); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x + 20, y + 34, 40, TILE - 40);
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#ffd21f', '#e8262c', '#1565c0', '#2e7d32'][(i + k) % 4]; g.fillRect(x + 30 + i * 33, y + 150, 22, 60); }
    ge.fillStyle = '#e6f2ff'; ge.fillRect(x + 8, y + 30, TILE - 16, TILE - 30); });
  const map = canvasTexture(c, { repeat: [1, 1] }), em = canvasTexture(e, { repeat: [1, 1] });
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  return { map, em };
}
const tileUV = (id) => { const tx = id % AT, ty = Math.floor(id / AT); return [tx / AT + 0.002, 1 - (ty + 1) / AT + 0.002, (tx + 1) / AT - 0.002, 1 - ty / AT - 0.002]; };

/* --------- invented businesses: trilingual signs (English / Urdu / Sindhi) --------- */
const SHOPS = [
  { en: 'MEHRAN SWEETS', ur: 'مہران سویٹس', sd: 'مهراڻ مٺايون', bg: '#b0141e', fg: '#ffd21f' },
  { en: 'QASIM MOBILE MARKET', ur: 'قاسم موبائل مارکیٹ', sd: 'قاسم موبائل مارڪيٽ', bg: '#0d47a1', fg: '#ffffff' },
  { en: 'SHAHI BAKERS', ur: 'شاہی بیکرز', sd: 'شاهي بيڪرز', bg: '#6d3b16', fg: '#ffe9b0' },
  { en: 'SHIFA PHARMACY', ur: 'شفا فارمیسی', sd: 'شفا فارميسي', bg: '#1b8a3a', fg: '#ffffff' },
  { en: 'NOOR TAILORS', ur: 'نور ٹیلرز', sd: 'نور درزي', bg: '#4a148c', fg: '#ffffff' },
  { en: 'SINDH CHAI DHABA', ur: 'سندھ چائے ڈھابہ', sd: 'سنڌ چانهه ڍٻو', bg: '#e65100', fg: '#ffffff' },
  { en: 'HALA HANDICRAFTS', ur: 'ہالا دستکاری', sd: 'هالا دستڪاري', bg: '#12509e', fg: '#ffffff' },
  { en: 'AL-KARIM GENERAL STORE', ur: 'الکریم جنرل اسٹور', sd: 'الڪريم جنرل اسٽور', bg: '#2e7d32', fg: '#ffeb3b' },
  { en: 'LATIF ELECTRONICS', ur: 'لطیف الیکٹرانکس', sd: 'لطيف اليڪٽرانڪس', bg: '#263238', fg: '#4fc3f7' },
  { en: 'KOHSAR OPTICIANS', ur: 'کوہسار آپٹیشنز', sd: 'ڪوهسار چشما', bg: '#00838f', fg: '#ffffff' },
  { en: 'BANO BRIDAL & BANGLES', ur: 'بانو برائیڈل اینڈ چوڑیاں', sd: 'بانو ڪنگڻ', bg: '#ad1457', fg: '#ffe0f0' },
  { en: 'RIZWAN HARDWARE', ur: 'رضوان ہارڈویئر', sd: 'رضوان هارڊويئر', bg: '#5d4037', fg: '#ffcc80' },
  { en: 'GULSHAN BOOK DEPOT', ur: 'گلشن بک ڈپو', sd: 'گلشن ڪتاب گهر', bg: '#1a237e', fg: '#fff59d' },
  { en: 'INDUS TYRE HOUSE', ur: 'انڈس ٹائر ہاؤس', sd: 'سنڌو ٽائر هائوس', bg: '#212121', fg: '#ffd21f' },
  { en: 'SABZI & FRUIT CORNER', ur: 'سبزی اینڈ فروٹ کارنر', sd: 'ڀاڄي ۽ ميوو', bg: '#558b2f', fg: '#ffffff' },
  { en: 'DR. AMNA CLINIC', ur: 'ڈاکٹر آمنہ کلینک', sd: 'ڊاڪٽر آمنه ڪلينڪ', bg: '#f4f4f4', fg: '#c62828' },
];
function signAtlas() {
  const W = 1024, H = 128, n = SHOPS.length; const c = mkCanvas(W, H * n), g = c.getContext('2d');
  SHOPS.forEach((s, i) => {
    const y = i * H; g.fillStyle = s.bg; g.fillRect(0, y, W, H);
    g.strokeStyle = s.fg; g.lineWidth = 4; g.strokeRect(6, y + 6, W - 12, H - 12);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 44px ${FONTS.latin}`; g.fillText(s.en, W * 0.5, y + 44, W * 0.56);
    g.font = `700 34px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText(s.ur, W * 0.86, y + 92, 260); g.fillText(s.sd, W * 0.36, y + 92, 260); g.direction = 'ltr';
  });
  const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function hoardingTexture() {
  const c = mkCanvas(1024, 512), g = c.getContext('2d');
  const ads = [
    { bg: ['#0b6e4f', '#0e9f6e'], t1: 'Sindh Lawn — Summer Collection', t2: 'سندھ لان · گرمیوں کا کلیکشن', fg: '#fff' },
    { bg: ['#1a237e', '#3949ab'], t1: 'Qasimabad Science Academy', t2: 'داخلے جاری ہیں · Admissions open', fg: '#ffeb3b' },
  ];
  ads.forEach((a, i) => { const y = i * 256; const gr = g.createLinearGradient(0, y, 1024, y + 256); gr.addColorStop(0, a.bg[0]); gr.addColorStop(1, a.bg[1]); g.fillStyle = gr; g.fillRect(0, y, 1024, 256);
    g.fillStyle = a.fg; g.textAlign = 'center'; g.font = `800 64px ${FONTS.latin}`; g.fillText(a.t1, 512, y + 100, 960); g.font = `700 52px ${FONTS.nastaliq}`; g.fillText(a.t2, 512, y + 190, 960);
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(10, y + 10, 1004, 236); });
  return canvasTexture(c);
}

/** Add a vertical quad facing +n (nx,nz) centred at (x,y,z), width w, height h, with uv rect and tint. */
function quad(list, x, y, z, nx, nz, w, h, uv, tint) {
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(nx, nz)); g.translate(x, y, z);
  const a = g.attributes.uv; const [u0, v0, u1, v1] = uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) ? u1 : u0, a.getY(i) ? v1 : v0);
  const n = a.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) tint.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  list.push(g);
}
const TINTS = [0xf4ead8, 0xefe3cf, 0xe8d8c4, 0xf0e4dc, 0xdfe4e4, 0xece6d2, 0xf2d9c6, 0xd9e2d0, 0xe4d2c2].map((c) => new THREE.Color(c));

export async function buildDistrict(ctx) {
  const rng = ctx.rng('district');
  const M = materials();
  const group = new THREE.Group(); group.name = 'district'; ctx.scene.add(group);
  const add = (m, cast = false, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; group.add(m); return m; };
  const { map, em } = facadeAtlas(rng);
  const facadeMat = std({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.92 });
  facadeMat.name = 'district-facade';
  const signMat = new THREE.MeshStandardMaterial({ map: signAtlas(), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: 0.5 });
  signMat.emissiveMap = signMat.map;
  const fac = [], roofs = [], concrete = [], wood = [], signs = [], awn = [];
  const blocks = [];
  const inst = { ac: [], tank: [], dish: [], mang: [] };
  // ---------- building plots: rows that front the road and the site edges
  const rowX = (x0, x1, zFront, dir, depth = [12, 20]) => { // dir: +1 building extends to +z (south), -1 to -z (north)
    let x = x0;
    while (x < x1 - 6) {
      const w = Math.min(x1 - x, 8 + Math.floor(rng() * 3) * 4);
      if ((x < JUNCTION.x + 9 && x + w > JUNCTION.x - 9 && dir < 0) || (x < CHOWK.x + 34 && x + w > CHOWK.x - 34 && dir < 0)) { x += 2; continue; }
      blocks.push({ x0: x, x1: x + w, zf: zFront, dir, d: depth[0] + rng() * (depth[1] - depth[0]), fl: 3 + Math.floor(rng() * 4), old: rng() < 0.28 });
      x += w + (rng() < 0.15 ? 3 : 0);
    }
  };
  const rowZ = (z0, z1, xFront, dir) => { let z = z0; while (z < z1 - 6) { const w = Math.min(z1 - z, 8 + Math.floor(rng() * 3) * 4); blocks.push({ z0: z, z1: z + w, xf: xFront, dirX: dir, d: 12 + rng() * 8, fl: 3 + Math.floor(rng() * 4), old: rng() < 0.28 }); z += w; } };
  rowX(-250, 250, ROAD.footNorth.z0 - 2, -1); // north of the road
  rowX(-250, SITE.x0 - 8, ROAD.footSouth.z1 + 3, +1); rowX(SITE.x1 + 8, 250, ROAD.footSouth.z1 + 3, +1);
  rowZ(-40, 140, SITE.x0 - 10, -1); rowZ(-40, 140, SITE.x1 + 10, +1); // flanks of the site
  rowX(SITE.x0 - 8, SITE.x1 + 8, SITE.z1 + 10, +1);
  rowX(-250, 250, -150, -1, [14, 24]); // second row north (behind the chowk streets)
  // ---------- façades
  for (const b of blocks) {
    const H = b.fl * 3.2 + 0.6; const tint = TINTS[Math.floor(rng() * TINTS.length)];
    let x0, x1, z0, z1, front;
    if (b.dir !== undefined) { x0 = b.x0; x1 = b.x1; if (b.dir > 0) { z0 = b.zf; z1 = b.zf + b.d; front = [0, -1, (x0 + x1) / 2, z0]; } else { z1 = b.zf; z0 = b.zf - b.d; front = [0, 1, (x0 + x1) / 2, z1]; } }
    else { z0 = b.z0; z1 = b.z1; if (b.dirX > 0) { x0 = b.xf; x1 = b.xf + b.d; front = [-1, 0, x0, (z0 + z1) / 2]; } else { x1 = b.xf; x0 = b.xf - b.d; front = [1, 0, x1, (z0 + z1) / 2]; } }
    b.box = { x0, x1, z0, z1, H };
    const [nx, nz, fx, fz] = front; const along = nx === 0 ? x1 - x0 : z1 - z0; const bays = Math.max(2, Math.round(along / 4)); const bw = along / bays;
    const tx = nz !== 0 ? 1 : 0, tz = nx !== 0 ? 1 : 0; // tangent
    const startA = -along / 2 + bw / 2;
    const shopRow = Math.abs(fz - ROAD.footNorth.z0) < 10 || Math.abs(fz - ROAD.footSouth.z1) < 10 || rng() < 0.4;
    for (let i = 0; i < bays; i++) {
      const o = startA + i * bw; const cx = fx + tx * o + nx * 0.02, cz = fz + tz * o + nz * 0.02;
      for (let f = 0; f < b.fl; f++) {
        let id;
        if (f === 0) id = shopRow ? (rng() < 0.6 ? T.shopOpen[Math.floor(rng() * 4)] : rng() < 0.5 ? T.shutter[Math.floor(rng() * 2)] : T.glassShop[Math.floor(rng() * 2)]) : (i === 0 ? T.door : T.wall);
        else id = b.old ? T.old[Math.floor(rng() * 2)] : T.win[Math.floor(rng() * 6)];
        quad(fac, cx, f * 3.2 + 1.6, cz, nx, nz, bw, 3.2, tileUV(id), tint);
      }
      if (shopRow && i % 2 === 0 && rng() < 0.85) { // trilingual sign board above the shop
        const k = Math.floor(rng() * SHOPS.length); const sw = Math.min(bw * 2 - 0.4, 7.5);
        const g = new THREE.PlaneGeometry(sw, sw / 8); g.rotateY(Math.atan2(nx, nz)); g.translate(fx + tx * (o + bw / 2) + nx * 0.25, 3.05, fz + tz * (o + bw / 2) + nz * 0.25);
        const a = g.attributes.uv; for (let j = 0; j < a.count; j++) a.setXY(j, a.getX(j), (SHOPS.length - 1 - k + a.getY(j)) / SHOPS.length); signs.push(g);
        concrete.push(new THREE.BoxGeometry(nx ? 0.25 : sw + 0.1, sw / 8 + 0.1, nx ? sw + 0.1 : 0.25).translate(fx + tx * (o + bw / 2) + nx * 0.12, 3.05, fz + tz * (o + bw / 2) + nz * 0.12));
      }
      // balconies / jharokas on upper floors
      for (let f = 1; f < b.fl; f++) {
        const r = rng(); const by = f * 3.2;
        if (r < 0.22) { const bx = new THREE.BoxGeometry(nx ? 1.1 : bw * 0.8, 0.15, nx ? bw * 0.8 : 1.1); bx.translate(cx + nx * 0.55, by + 0.1, cz + nz * 0.55); concrete.push(bx);
          const rl = new THREE.BoxGeometry(nx ? 0.06 : bw * 0.8, 1.0, nx ? bw * 0.8 : 0.06); rl.translate(cx + nx * 1.08, by + 0.65, cz + nz * 1.08); concrete.push(rl); }
        else if (b.old && r < 0.45) { // jharoka: carved wooden bay window with a little roof
          const jw = Math.min(2.2, bw * 0.7); const j = new THREE.BoxGeometry(nx ? 0.7 : jw, 1.7, nx ? jw : 0.7); j.translate(cx + nx * 0.35, by + 1.4, cz + nz * 0.35); wood.push(j);
          const rf = new THREE.BoxGeometry(nx ? 0.95 : jw + 0.3, 0.12, nx ? jw + 0.3 : 0.95); rf.translate(cx + nx * 0.45, by + 2.35, cz + nz * 0.45); wood.push(rf);
          const bs = new THREE.BoxGeometry(nx ? 0.5 : jw * 0.8, 0.3, nx ? jw * 0.8 : 0.5); bs.translate(cx + nx * 0.25, by + 0.45, cz + nz * 0.25); wood.push(bs);
        } else if (r < 0.62) inst.ac.push([cx + nx * 0.3 + tx * bw * 0.3, by + 0.9, cz + nz * 0.3 + tz * bw * 0.3, Math.atan2(nx, nz)]);
      }
    }
    // shop awnings on the ground floor of road-facing rows
    if (shopRow && rng() < 0.6) { const aw = new THREE.BoxGeometry(nx ? 1.4 : along - 0.4, 0.06, nx ? along - 0.4 : 1.4); aw.rotateX(nz ? -nz * 0.25 : 0); aw.rotateZ(nx ? nx * 0.25 : 0); aw.translate(fx + nx * 0.75, 2.75, fz + nz * 0.75); awn.push(aw); }
    // sides + back (plain wall tiles) and the roof slab with parapet
    const wallUV = tileUV(T.wall);
    const sides = [[x0, (z0 + z1) / 2, -1, 0, z1 - z0], [x1, (z0 + z1) / 2, 1, 0, z1 - z0], [(x0 + x1) / 2, z0, 0, -1, x1 - x0], [(x0 + x1) / 2, z1, 0, 1, x1 - x0]];
    for (const [sx, sz, snx, snz, len] of sides) { if (snx === nx && snz === nz) continue; for (let f = 0; f < b.fl; f++) quad(fac, sx, f * 3.2 + 1.6, sz, snx, snz, len, 3.2, wallUV, tint); }
    const top = new THREE.BoxGeometry(x1 - x0, 0.6, z1 - z0); top.translate((x0 + x1) / 2, H - 0.3, (z0 + z1) / 2); roofs.push(top);
    // roof furniture
    const rx = () => x0 + 1.2 + rng() * (x1 - x0 - 2.4), rz = () => z0 + 1.2 + rng() * (z1 - z0 - 2.4);
    for (let k = 0; k < 1 + Math.floor(rng() * 2); k++) inst.tank.push([rx(), H, rz(), rng() * 6]);
    if (rng() < 0.55) inst.dish.push([rx(), H, rz(), rng() * 6]);
    if (b.old || rng() < 0.12) inst.mang.push([rx(), H, rz(), 3.93 + (rng() - 0.5) * 0.2]); // wind-catchers face the SW sea breeze
    if ((blocks.indexOf(b) & 7) === 0) await ctx.yield();
  }
  const facGeo = mergeGeometries(fac.map((g) => g), false); fac.forEach((g) => g.dispose());
  add(new THREE.Mesh(facGeo, facadeMat), true, true).name = 'district-facades';
  const roofMat = std({ color: 0x9c958a, roughness: 0.95 });
  add(new THREE.Mesh(mergeGeometries(roofs.map((g) => g.toNonIndexed())), roofMat), true).name = 'district-roofs';
  add(new THREE.Mesh(mergeGeometries(concrete.map((g) => g.toNonIndexed())), M.concrete), true).name = 'district-balconies';
  if (wood.length) add(new THREE.Mesh(mergeGeometries(wood.map((g) => g.toNonIndexed())), M.wood), true).name = 'district-jharokas';
  add(new THREE.Mesh(mergeGeometries(signs.map((g) => g.toNonIndexed())), signMat)).name = 'district-signs';
  if (awn.length) add(new THREE.Mesh(mergeGeometries(awn.map((g) => g.toNonIndexed())), std({ color: 0x2f6b8a, roughness: 0.8 })), true).name = 'district-awnings';
  await ctx.yield();
  // ---------- instanced roof/wall furniture
  const instanced = (geo, mat, list, name, scaleFn) => {
    if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); const o = new THREE.Object3D();
    list.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.setScalar(scaleFn ? scaleFn(i) : 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.name = name; m.castShadow = true; group.add(m); return m;
  };
  const acGeo = mergeGeometries([new THREE.BoxGeometry(0.85, 0.55, 0.3).toNonIndexed(), new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12).rotateX(Math.PI / 2).translate(0.12, 0, 0.16).toNonIndexed()]);
  instanced(acGeo, std({ color: 0xe4e4df, roughness: 0.6 }), inst.ac, 'district-ac');
  const tankGeo = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.62, 1.3, 14).translate(0, 0.65 + 0.4, 0).toNonIndexed(), new THREE.BoxGeometry(1.4, 0.4, 1.4).translate(0, 0.2, 0).toNonIndexed()]);
  instanced(tankGeo, std({ color: 0x1d1f22, roughness: 0.55 }), inst.tank, 'district-tanks');
  const dishGeo = mergeGeometries([new THREE.SphereGeometry(0.45, 12, 6, 0, Math.PI * 2, 0, 0.9).rotateX(-1.1).translate(0, 1.0, 0).toNonIndexed(), new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5).translate(0, 0.5, 0).toNonIndexed()]);
  instanced(dishGeo, std({ color: 0xd8d8d4, roughness: 0.5, metalness: 0.3 }), inst.dish, 'district-dishes');
  // mang (wind-catcher): a box chimney with a sloped hood open to the south-west
  const mangGeo = mergeGeometries([new THREE.BoxGeometry(1.6, 2.2, 1.0).translate(0, 1.1, 0).toNonIndexed(), new THREE.BoxGeometry(1.8, 0.12, 1.6).rotateX(-0.5).translate(0, 2.45, -0.25).toNonIndexed()]);
  instanced(mangGeo, std({ color: 0xbfae94, roughness: 0.95 }), inst.mang, 'district-mang');
  await ctx.yield();
  // ---------- roads of the junction / chowk, markings, zebras
  const asphalt = [], white = [];
  asphalt.push(rectGeo(JUNCTION.x - 3.5 - 0.1, -205, JUNCTION.x + 3.5 + 0.1, ROAD.footNorth.z0, 0.004, 6));
  asphalt.push(rectGeo(CHOWK.armNB - 1.85, CHOWK.z + 12, CHOWK.armSB + 1.85, ROAD.footNorth.z0, 0.004, 6));
  { const ring = new THREE.RingGeometry(CHOWK.island, CHOWK.R + 3.2, 48, 1); ring.rotateX(-Math.PI / 2); ring.translate(CHOWK.x, 0.005, CHOWK.z); const uv = ring.attributes.uv, p = ring.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); asphalt.push(ring); }
  asphalt.push(rectGeo(CHOWK.x - CHOWK.R - 50, CHOWK.z - 3.5, CHOWK.x - CHOWK.R, CHOWK.z + 3.5, 0.004, 6), rectGeo(CHOWK.x + CHOWK.R, CHOWK.z - 3.5, CHOWK.x + CHOWK.R + 87, CHOWK.z + 3.5, 0.004, 6), rectGeo(CHOWK.x - 3.5, CHOWK.z - CHOWK.R - 62, CHOWK.x + 3.5, CHOWK.z - CHOWK.R, 0.004, 6));
  // raised crossings over the north footpath (ground.js footpath is 0.15 m high)
  asphalt.push(rectGeo(JUNCTION.x - 3.6, ROAD.footNorth.z0, JUNCTION.x + 3.6, ROAD.footNorth.z1, 0.155, 6), rectGeo(CHOWK.armNB - 1.9, ROAD.footNorth.z0, CHOWK.armSB + 1.9, ROAD.footNorth.z1, 0.155, 6));
  ctx.groundFns.push((x, z) => (z > ROAD.footNorth.z0 && z < ROAD.footNorth.z1 && (Math.abs(x - JUNCTION.x) < 3.6 || Math.abs(x - CHOWK.x) < 3.8) ? 0.155 : undefined));
  add(new THREE.Mesh(mergeGeometries(asphalt.map((g) => (g.index ? g.toNonIndexed() : g))), M.asphalt), false, true).name = 'district-roads';
  const zb = ZEBRAS[1]; for (let i = 0; i < 12; i++) { const z = ROAD.north.z0 + 0.4 + i * 1.9; if (z > ROAD.median.z0 - 0.3 && z < ROAD.median.z1 + 0.3) continue; white.push(rectGeo(zb.x0, z, zb.x1, z + 0.9, 0.006)); }
  for (let z = -200; z < -97; z += 6) white.push(rectGeo(JUNCTION.x - 0.06, z, JUNCTION.x + 0.06, z + 3, 0.006), rectGeo(CHOWK.x - 0.06, z - 40, CHOWK.x + 0.06, z - 37, 0.006));
  white.push(rectGeo(JUNCTION.x - 3.4, JUNCTION.stopSide - 0.2, JUNCTION.x, JUNCTION.stopSide + 0.2, 0.007));
  for (const sl of [[JUNCTION.stopWB, ROAD.south.z0, ROAD.south.z1], [JUNCTION.stopEB, ROAD.north.z0, ROAD.north.z1]]) white.push(rectGeo(sl[0] - 0.2, sl[1], sl[0] + 0.2, sl[2], 0.007));
  // give-way triangles (painted) at chowk entries
  add(new THREE.Mesh(mergeGeometries(white.map((g) => g.toNonIndexed())), std({ color: 0xeeeee6, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }))).name = 'district-markings';
  // ---------- chowk island + fictional monument: "Mehran Lantern" — a Hala-tiled column carrying an ajrak-star lantern
  const isl = new THREE.CylinderGeometry(CHOWK.island, CHOWK.island, 0.2, 40); isl.translate(CHOWK.x, 0.1, CHOWK.z);
  add(new THREE.Mesh(isl, M.kerb), false, true);
  const grass = new THREE.CircleGeometry(CHOWK.island - 0.3, 40); grass.rotateX(-Math.PI / 2); grass.translate(CHOWK.x, 0.205, CHOWK.z); add(new THREE.Mesh(grass, M.lawnSoil));
  const monu = new THREE.Group(); monu.position.set(CHOWK.x, 0.2, CHOWK.z); group.add(monu);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 1.2, 8).translate(0, 0.6, 0), M.plaster); base.castShadow = true; monu.add(base);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 8, 8).translate(0, 5.2, 0), M.hala); col.castShadow = true; monu.add(col);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.95, 0.8, 8).translate(0, 9.6, 0), M.gold); monu.add(cap);
  const lanternMat = emissive(0xffc864, 1.2, { color: 0x5a3a10 });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0).scale(1, 1.4, 1).translate(0, 11.4, 0), lanternMat); monu.add(star);
  ctx.addArea?.('mehran-chowk', 'Mehran Chowk (fictional monument)', { x0: CHOWK.x - 20, x1: CHOWK.x + 20, z0: CHOWK.z - 20, z1: CHOWK.z + 20 });
  await ctx.yield();
  // ---------- median lamp posts (sodium), light pools, planters
  const lampXs = []; for (let x = -245; x <= 245; x += 30) if (Math.abs(x - JUNCTION.x) > 6) lampXs.push(x);
  const mz = (ROAD.median.z0 + ROAD.median.z1) / 2;
  const poleGeo = mergeGeometries([new THREE.CylinderGeometry(0.09, 0.14, 10, 8).translate(0, 5.2, 0).toNonIndexed(), new THREE.BoxGeometry(0.08, 0.08, 6.0).translate(0, 10.0, 0).toNonIndexed(), new THREE.CylinderGeometry(0.3, 0.32, 0.4, 8).translate(0, 0.4, 0).toNonIndexed()]);
  const poles = new THREE.InstancedMesh(poleGeo, M.gunmetal, lampXs.length); const o3 = new THREE.Object3D();
  lampXs.forEach((x, i) => { o3.position.set(x, 0.2, mz); o3.rotation.set(0, 0, 0); o3.updateMatrix(); poles.setMatrixAt(i, o3.matrix); }); poles.castShadow = true; group.add(poles); poles.name = 'median-lamps';
  const headGeo = new THREE.BoxGeometry(0.35, 0.12, 0.7);
  const lampMats = [0, 1, 2].map(() => emissive(0xffa040, 2.0, { color: 0x302010 }));
  const heads = lampMats.map((m, gI) => { const list = []; lampXs.forEach((x, i) => { if (i % 3 === gI) list.push([x, 9.95, mz - 2.9], [x, 9.95, mz + 2.9]); }); const im = new THREE.InstancedMesh(headGeo, m, list.length); list.forEach(([x, y, z], k) => { o3.position.set(x, y, z); o3.updateMatrix(); im.setMatrixAt(k, o3.matrix); }); group.add(im); return im; });
  // light pools under the lamps (additive decals, night only)
  const poolTex = (() => { const c = mkCanvas(128, 128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,80,0.85)'); gr.addColorStop(0.5, 'rgba(255,150,60,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; })();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const poolGeo = new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, lampXs.length * 2);
  lampXs.forEach((x, i) => { for (const [k, z] of [[0, mz - 5.5], [1, mz + 5.5]]) { o3.position.set(x, 0.02, z); o3.updateMatrix(); pools.setMatrixAt(i * 2 + k, o3.matrix); } }); pools.renderOrder = 1; group.add(pools); pools.name = 'lamp-pools';
  // planters with clipped bushes between the lamps
  const planterXs = []; for (let x = -240; x <= 240; x += 15) if (Math.abs(x - JUNCTION.x) > 8 && x % 30 !== 15 - 15) planterXs.push(x + 7.5);
  const planter = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.45, 1.6).translate(0, 0.42, 0), M.kerb, planterXs.length);
  const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 1).scale(2, 0.8, 0.9).translate(0, 1.0, 0), std({ color: 0x3f6a2a, roughness: 0.9 }), planterXs.length);
  planterXs.forEach((x, i) => { o3.position.set(x, 0.2, mz); o3.updateMatrix(); planter.setMatrixAt(i, o3.matrix); o3.scale.set(0.9 + rng() * 0.2, 0.8 + rng() * 0.4, 1); o3.updateMatrix(); bush.setMatrixAt(i, o3.matrix); o3.scale.setScalar(1); });
  bush.castShadow = true; group.add(planter, bush);
  await ctx.yield();
  // ---------- electric poles along both footpaths with tangled cables and pole transformers
  const ep = []; for (let x = -248; x <= 248; x += 34) { ep.push([x, ROAD.footNorth.z0 + 0.6]); if (Math.abs(x) > SITE.x1 + 4) ep.push([x + 17, ROAD.footSouth.z1 - 0.6]); }
  const epGeo = mergeGeometries([new THREE.CylinderGeometry(0.1, 0.16, 9.5, 6).translate(0, 4.75, 0).toNonIndexed(), new THREE.BoxGeometry(1.6, 0.1, 0.1).translate(0, 8.9, 0).toNonIndexed(), new THREE.BoxGeometry(1.2, 0.1, 0.1).translate(0, 8.2, 0).toNonIndexed()]);
  const epMesh = new THREE.InstancedMesh(epGeo, std({ color: 0x7d7a74, roughness: 0.9 }), ep.length);
  ep.forEach(([x, z], i) => { o3.position.set(x, 0.15, z); o3.updateMatrix(); epMesh.setMatrixAt(i, o3.matrix); }); epMesh.castShadow = true; group.add(epMesh);
  const tr = ep.filter((_, i) => i % 5 === 2);
  const trGeo = mergeGeometries([new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10).toNonIndexed(), new THREE.BoxGeometry(1.4, 0.12, 0.5).translate(0, -0.65, 0).toNonIndexed(), new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6).translate(0.25, 0.7, 0).toNonIndexed(), new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6).translate(-0.25, 0.7, 0).toNonIndexed()]);
  const trMesh = new THREE.InstancedMesh(trGeo, std({ color: 0x5f6a6e, roughness: 0.7, metalness: 0.4 }), tr.length);
  tr.forEach(([x, z], i) => { o3.position.set(x + 0.5, 6.6, z); o3.updateMatrix(); trMesh.setMatrixAt(i, o3.matrix); }); group.add(trMesh);
  const cab = [];
  const sag = (a, b, s, n = 10) => { for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - s * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; cab.push(...p(t0), ...p(t1)); } };
  const byRow = (zr) => ep.filter(([, z]) => Math.abs(z - zr) < 2).sort((a, b) => a[0] - b[0]);
  for (const row of [byRow(ROAD.footNorth.z0 + 0.6), byRow(ROAD.footSouth.z1 - 0.6)]) for (let i = 0; i < row.length - 1; i++) {
    const [ax, az] = row[i], [bx, bz] = row[i + 1]; if (bx - ax > 40) continue;
    for (let k = 0; k < 5; k++) sag([ax - 0.7 + k * 0.35, 8.95 - (k % 2) * 0.7, az], [bx - 0.7 + k * 0.35, 8.95 - (k % 2) * 0.7, bz], 0.5 + rng() * 1.1);
    if (rng() < 0.7) for (let k = 0; k < 3; k++) { const t = rng(); sag([ax + (bx - ax) * t, 8.4, az], [ax + (bx - ax) * t + (rng() - 0.5) * 3, 5.5 + rng() * 2, az + (az < -90 ? -4.5 : 4.5)], 0.3); } // drops to buildings (the tangle)
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));
  const cables = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x15161a })); cables.name = 'tangled-cables'; group.add(cables);
  await ctx.yield();
  // ---------- traffic signals (junction): heads with red/amber/green lamps per signal group
  const sigGroups = { main: [[JUNCTION.stopWB - 1, ROAD.south.z1 + 1.0, Math.PI / 2], [JUNCTION.stopEB + 1, ROAD.north.z0 - 1.0, -Math.PI / 2], [JUNCTION.stopWB - 1, ROAD.median.z0 + 0.6, Math.PI / 2], [JUNCTION.stopEB + 1, ROAD.median.z1 - 0.6, -Math.PI / 2]], side: [[JUNCTION.x + 4.2, JUNCTION.stopSide - 1, Math.PI]], ped: [[JUNCTION.zebra.x0 - 0.5, ROAD.south.z1 + 1.2, 0], [JUNCTION.zebra.x1 + 0.5, ROAD.north.z0 - 1.2, Math.PI]] };
  const sigPole = [], lamps = { main: [[], [], []], side: [[], [], []], ped: [[], [], []] };
  for (const [gname, list] of Object.entries(sigGroups)) for (const [x, z, yaw] of list) {
    sigPole.push(new THREE.CylinderGeometry(0.07, 0.09, 3.4, 8).translate(x, 1.7, z).toNonIndexed());
    const hb = new THREE.BoxGeometry(0.34, gname === 'ped' ? 0.7 : 1.0, 0.25); hb.rotateY(yaw); hb.translate(x, 3.0, z); sigPole.push(hb.toNonIndexed());
    const fwd = [Math.sin(yaw), Math.cos(yaw)];
    const n = gname === 'ped' ? 2 : 3;
    for (let k = 0; k < n; k++) { const l = new THREE.CircleGeometry(0.1, 12); l.rotateY(yaw); l.translate(x + fwd[0] * 0.13, 3.32 - k * (gname === 'ped' ? 0.3 : 0.31), z + fwd[1] * 0.13); lamps[gname][gname === 'ped' ? (k === 0 ? 0 : 2) : k].push(l.toNonIndexed()); }
  }
  add(new THREE.Mesh(mergeGeometries(sigPole), std({ color: 0x23262a, roughness: 0.5, metalness: 0.4 })), true);
  const lampOff = [0x3a0808, 0x3a2a08, 0x083a14].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }));
  const lampOn = [0xff2a1a, 0xffb020, 0x20ff70].map((c) => emissive(c, 3.5));
  const sigMeshes = {};
  for (const gname of Object.keys(lamps)) sigMeshes[gname] = lamps[gname].map((arr, k) => (arr.length ? add(new THREE.Mesh(mergeGeometries(arr), lampOff[k])) : null));
  const setSignal = (gname, state) => { const m = sigMeshes[gname]; if (!m) return; const k = state === 'red' ? 0 : state === 'amber' ? 1 : 2; m.forEach((mesh, i) => { if (mesh) mesh.material = i === k ? lampOn[i] : lampOff[i]; }); };
  // ---------- bus stop, rickshaw stand, chai dhaba, hoardings
  const furn = [], furnWood = [], furnPlastic = [];
  const shelter = (x, z, face) => { furn.push(new THREE.BoxGeometry(6, 0.1, 2).translate(x, 2.6, z).toNonIndexed()); for (const dx of [-2.8, 2.8]) furn.push(new THREE.BoxGeometry(0.08, 2.6, 0.08).translate(x + dx, 1.3, z - face * 0.8).toNonIndexed()); furn.push(new THREE.BoxGeometry(4, 0.08, 0.45).translate(x, 0.6, z - face * 0.6).toNonIndexed(), new THREE.BoxGeometry(5.8, 1.8, 0.05).translate(x, 1.5, z - face * 0.95).toNonIndexed()); };
  shelter(-200, ROAD.footSouth.z1 + 1.2, -1); shelter(40, ROAD.footNorth.z0 - 1.2, 1);
  add(new THREE.Mesh(mergeGeometries(furn), M.steel), true).name = 'bus-stops';
  const busSign = signTexturePlane('BUS STOP · بس اسٹاپ · بس اسٽاپ', '#12509e');
  for (const [x, z, r] of [[-196.5, ROAD.footSouth.z1 + 0.3, Math.PI], [43.5, ROAD.footNorth.z0 - 0.3, 0]]) { const s = busSign.clone(); s.position.set(x, 2.95, z); s.rotation.y = r; group.add(s); }
  const rickSign = signTexturePlane('RICKSHAW STAND · رکشہ اسٹینڈ · رڪشا اسٽينڊ', '#1b8a3a');
  rickSign.position.set(110, 2.6, ROAD.footSouth.z1 + 0.6); rickSign.rotation.y = Math.PI; group.add(rickSign);
  // chai dhaba on the north footpath (x ≈ -60): charpais, plastic chairs, a counter with the big kettle
  const DH = { x: -62, z: ROAD.footNorth.z0 - 1.5 };
  furnWood.push(new THREE.BoxGeometry(3.4, 1.0, 0.8).translate(DH.x, 0.5 + 0.15, DH.z - 1.6).toNonIndexed());
  for (let i = 0; i < 3; i++) { const cx = DH.x - 4 + i * 3.6; furnWood.push(new THREE.BoxGeometry(1.9, 0.08, 0.95).translate(cx, 0.55, DH.z + 0.9).toNonIndexed()); for (const [dx, dz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) furnWood.push(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 5).translate(cx + dx, 0.35, DH.z + 0.9 + dz).toNonIndexed()); }
  for (let i = 0; i < 4; i++) { const cx = DH.x + 4.5 + i * 1.1; furnPlastic.push(new THREE.BoxGeometry(0.45, 0.06, 0.45).translate(cx, 0.6, DH.z + 0.4).toNonIndexed(), new THREE.BoxGeometry(0.45, 0.45, 0.06).translate(cx, 0.85, DH.z + 0.62).toNonIndexed()); }
  furnPlastic.push(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12).translate(DH.x + 5.6, 0.75, DH.z - 0.4).toNonIndexed());
  add(new THREE.Mesh(mergeGeometries(furnWood), M.wood), true).name = 'dhaba-wood';
  add(new THREE.Mesh(mergeGeometries(furnPlastic), std({ color: 0x2a7ab8, roughness: 0.5 })), true).name = 'dhaba-chairs';
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.45, 12), M.steel); kettle.position.set(DH.x + 0.8, 1.4, DH.z - 1.6); group.add(kettle);
  // hoardings on two rooftops (invented local advertisers, no brands)
  const hoardMat = new THREE.MeshStandardMaterial({ map: hoardingTexture(), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 }); hoardMat.emissiveMap = hoardMat.map;
  const hoardBlocks = blocks.filter((b) => b.dir === -1 && b.box && b.box.z1 > -100).slice(3, 40).filter((_, i) => i % 12 === 0);
  hoardBlocks.forEach((b, i) => { const hb = b.box; const g = new THREE.PlaneGeometry(10, 4); const a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, a.getX(k), (i % 2) * 0.5 + a.getY(k) * 0.5); const m = new THREE.Mesh(g, hoardMat); m.position.set((hb.x0 + hb.x1) / 2, hb.H + 3.4, hb.z1 - 2); group.add(m);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.2, 0.2), M.steel); fr.position.set(m.position.x, hb.H + 1.3, hb.z1 - 2.1); group.add(fr); for (const dx of [-4, 4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.2, 0.15), M.steel); l.position.set(m.position.x + dx, hb.H + 1.6, hb.z1 - 2.2); group.add(l); } });
  // distant skyline closes the edge (low detail, merged, fogged)
  const sky = []; for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2; const r = 300 + rng() * 60; const w = 14 + rng() * 26, h = 10 + rng() * 26; sky.push(new THREE.BoxGeometry(w, h, w * 0.8).rotateY(-a).translate(Math.cos(a) * r, h / 2, Math.sin(a) * r * 0.8 - 40).toNonIndexed()); }
  add(new THREE.Mesh(mergeGeometries(sky), std({ color: 0xb8ad9c, roughness: 1 })), false, false).name = 'skyline';
  // colliders for buildings (player/NPC)
  for (const b of blocks) if (b.box) ctx.colliders.addBox(b.box.x0, b.box.z0, b.box.x1, b.box.z1, { y1: b.box.H, tag: 'district' });
  // ---------- per-frame: night glow, lamp flicker (stormy only, ≤ 3 Hz, never a full flash)
  let stormK = 0;
  ctx.addSystem('district-lights', (dt, t) => {
    const n = U.uNight.value; const wet = U.uWet.value;
    facadeMat.emissiveIntensity = n * 0.9; signMat.emissiveIntensity = n * 0.55; hoardMat.emissiveIntensity = n * 0.45;
    const W = ctx.services.weather?.get?.(); const storm = W?.id === 'stormy' ? 1 : 0; stormK += (storm - stormK) * Math.min(1, dt);
    const on = Math.max(n, wet * 0.5);
    lampMats.forEach((m, i) => { const fl = stormK > 0.05 && !ctx.settings.photoSafe ? 1 - stormK * 0.28 * (0.5 + 0.5 * Math.sin(t * (2.1 + i * 0.37) * Math.PI * 2 * 0.5 + i * 1.7)) * (Math.sin(t * 0.7 + i) > 0.2 ? 1 : 0.2) : 1; m.emissiveIntensity = (0.15 + on * 3.2) * fl; });
    poolMat.opacity = n * 0.75; lanternMat.emissiveIntensity = 0.4 + n * 3;
  }, { hz: 15 });
  return { group, blocks, setSignal, dhaba: DH, busStops: [{ x: -200, z: ROAD.footSouth.z1 + 1.2 }, { x: 40, z: ROAD.footNorth.z0 - 1.2 }], rickshawStand: { x: 110, z: ROAD.footSouth.z1 + 1.8 } };
}

function signTexturePlane(text, bg) {
  const c = mkCanvas(1024, 128), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = `700 52px ${FONTS.naskh}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 66, 990);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.4), new THREE.MeshStandardMaterial({ map: canvasTexture(c), roughness: 0.5, side: THREE.DoubleSide })); return m;
}
