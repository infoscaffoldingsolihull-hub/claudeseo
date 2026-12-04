// ISLANDS + DISPENSERS (MPDs). Kerbs, gold/chrome/pink fenders, island number tiles,
// extinguishers, static-discharge poles with emergency stops (image 3), Quality-tested
// plaques, 12 dispensers with seven-segment displays on both faces, header screens
// (`mpd<N>-top`), instanced nozzles + holstered hoses (any nozzle can be lifted).
import * as THREE from 'three';
import { materials, std, emissive, BRAND } from '../../engine/materials.js';
import { mkCanvas, canvasTexture, FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { ISLANDS, ISLAND_LEN, ISLAND_W, KERB_H, DISPENSERS, MOTO_ISLAND, SHAHEEN_ISLAND } from '../../site/plan.js';
import { GRADE_INFO, PRICES } from '../../sim/fuel.js';
import { createBatch } from './batch.js';

export const GRADE_ORDER = ['premier', 'hioctane', 'diesel'];
const NOZZLE_COL = { premier: 0x13a352, hioctane: 0x1f5fbf, diesel: 0x161616 };

// ---------- seven-segment drawing ----------
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '', E: 'afged', r: 'eg', o: 'cdeg', P: 'abefg', S: 'afgcd', t: 'fged', O: 'abcdef', C: 'adef', H: 'bcefg', L: 'def', A: 'abcefg' };
export function sevenSeg(g, str, x, y, h, on, off = 'rgba(255,255,255,0.05)') {
  const w = h * 0.52, t = h * 0.11, gap = h * 0.17;
  let cx = x;
  const segs = (ch, X) => {
    const set = SEG[ch] ?? '';
    const R = (sx, sy, sw, sh) => g.fillRect(X + sx, y + sy, sw, sh);
    const all = { a: [t, 0, w - 2 * t, t], b: [w - t, t, t, h / 2 - 1.5 * t], c: [w - t, h / 2 + t / 2, t, h / 2 - 1.5 * t], d: [t, h - t, w - 2 * t, t], e: [0, h / 2 + t / 2, t, h / 2 - 1.5 * t], f: [0, t, t, h / 2 - 1.5 * t], g: [t, h / 2 - t / 2, w - 2 * t, t] };
    for (const k of 'abcdefg') { g.fillStyle = set.includes(k) ? on : off; R(...all[k]); }
  };
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '.') { g.fillStyle = on; g.fillRect(cx - gap * 0.7, y + h - t, t, t); continue; }
    segs(ch, cx); cx += w + gap;
  }
  return cx;
}
/** Right-aligned fixed-width numeric field. */
function field(g, val, digits, x, y, h, on) {
  const s = val.padStart(digits + (val.includes('.') ? 1 : 0), ' ');
  const w = h * 0.52 + h * 0.17; const n = s.replace('.', '').length;
  sevenSeg(g, s, x - n * w, y, h, on);
}

export function drawDisplay(g, W, H, st) {
  g.fillStyle = '#0b1a14'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#123026'; g.fillRect(6, 6, W - 12, H - 12);
  const on = st.estop ? '#ff5a4a' : '#9dffcf';
  g.font = `700 ${H * 0.07}px ${FONTS.latin}`; g.fillStyle = '#d7efe4'; g.textBaseline = 'top';
  g.fillText('AMOUNT PKR', W * 0.05, H * 0.05); g.fillText('LITRES', W * 0.05, H * 0.42); g.fillText('PRICE / L', W * 0.05, H * 0.74);
  g.textAlign = 'right'; g.fillText(st.label || `MPD ${st.no}`, W * 0.95, H * 0.05); g.textAlign = 'left';
  if (st.test) { field(g, '8888.88', 6, W * 0.94, H * 0.14, H * 0.24, on); field(g, '888.88', 5, W * 0.94, H * 0.5, H * 0.18, on); }
  else {
    field(g, st.amount, 6, W * 0.94, H * 0.14, H * 0.24, on);
    field(g, st.litres, 5, W * 0.94, H * 0.5, H * 0.18, on);
  }
  field(g, st.price, 5, W * 0.94, H * 0.78, H * 0.15, '#ffe27a');
  if (st.msg) {
    g.fillStyle = st.estop ? '#ff5a4a' : '#ffd520'; g.font = `800 ${H * 0.075}px ${FONTS.latin}`;
    g.fillText(st.msg, W * 0.05, H * 0.86 - H * 0.1);
  }
  if (st.grade) { g.fillStyle = '#' + new THREE.Color(NOZZLE_COL[st.grade]).getHexString(); g.fillRect(W * 0.05, H * 0.3, W * 0.05, H * 0.08); g.fillStyle = '#d7efe4'; g.font = `700 ${H * 0.06}px ${FONTS.latin}`; g.fillText(GRADE_INFO[st.grade]?.short || '', W * 0.12, H * 0.31); }
}

function drawTop(g, W, H, d) {
  const grd = g.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, BRAND.psoBlue); grd.addColorStop(1, '#0b3a78');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = BRAND.psoGreen; g.fillRect(0, H - H * 0.08, W, H * 0.08);
  drawLogo(g, 'roundel', W * 0.02, H * 0.1, H * 0.78, H * 0.78);
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `800 ${H * 0.5}px ${FONTS.latin}`;
  g.fillText(String(d.no), W * 0.2, H * 0.48);
  g.font = `600 ${H * 0.17}px ${FONTS.latin}`;
  const grades = d.kind === 'moto' ? ['premier'] : GRADE_ORDER;
  grades.forEach((k, i) => { g.fillStyle = '#fff'; g.fillText(`${GRADE_INFO[k].short}  ${PRICES[k].toFixed(2)}`, W * 0.36, H * (0.22 + i * 0.25)); });
  g.font = `600 ${H * 0.1}px ${FONTS.latin}`; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText('PKR/L · indicative', W * 0.36, H * 0.88);
  if (d.fast) { g.fillStyle = BRAND.psoYellow; g.font = `800 ${H * 0.16}px ${FONTS.latin}`; g.textAlign = 'right'; g.fillText('FAST LANE', W * 0.98, H * 0.84); g.textAlign = 'left'; }
}

function staticPlate() {
  const c = mkCanvas(256, 512), g = c.getContext('2d');
  g.fillStyle = '#ffd400'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#111'; g.font = `800 34px ${FONTS.latin}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('FOR YOUR', 128, 40); g.fillText('SAFETY', 128, 78);
  g.font = `600 20px ${FONTS.latin}`; g.fillText('Touch here to discharge', 128, 112); g.fillText('static before fuelling', 128, 136);
  // hand on a disc
  g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(128, 250, 82, 0, 7); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.ellipse(128, 270, 34, 40, 0, 0, 7); g.fill();
  for (const [dx, h] of [[-30, 50], [-11, 64], [8, 62], [26, 52]]) { g.beginPath(); g.roundRect(128 + dx - 8, 262 - h - 6, 16, h, 8); g.fill(); }
  g.beginPath(); g.ellipse(84, 270, 10, 26, -0.7, 0, 7); g.fill();
  g.font = `400 30px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText('اپنی حفاظت کے لیے یہاں چھوئیں', 128, 382);
  g.font = `400 26px ${FONTS.naskh}`; g.fillText('پنهنجي حفاظت لاءِ هتي هٿ لايو', 128, 440);
  g.direction = 'ltr'; g.font = `600 16px ${FONTS.latin}`; g.fillText('No phones · Engine off · No smoking', 128, 490);
  return canvasTexture(c);
}
function numberTile(n, bg) {
  const c = mkCanvas(128, 128), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = `800 92px ${FONTS.latin}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70);
  return canvasTexture(c);
}
function plaqueTexture() {
  const c = mkCanvas(512, 256), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256); g.fillStyle = BRAND.psoGreen; g.fillRect(0, 0, 512, 54);
  g.fillStyle = '#fff'; g.font = `800 30px ${FONTS.latin}`; g.textBaseline = 'middle'; g.fillText('QUALITY & QUANTITY TESTED', 18, 28);
  g.fillStyle = '#12233d'; g.font = `600 22px ${FONTS.latin}`;
  g.fillText('Zero-check · Calibrated nozzles · Density on request', 18, 84);
  g.fillText('Ask the attendant for a density check (free)', 18, 116);
  g.font = `400 28px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText('معیار اور مقدار کی جانچ شدہ', 494, 168);
  g.font = `400 24px ${FONTS.naskh}`; g.fillText('معيار ۽ مقدار جي جانچ ٿيل', 494, 222);
  return canvasTexture(c);
}
function hazardTexture() {
  const c = mkCanvas(128, 32), g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#f4c400'; for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
  const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}

/** Nozzle geometry (handle + spout + coloured boot), local origin at the grip, spout along -Y/forward. */
function nozzleGeo() {
  const parts = [];
  const handle = new THREE.BoxGeometry(0.05, 0.16, 0.07); handle.translate(0, 0, 0); parts.push(handle);
  const body = new THREE.BoxGeometry(0.07, 0.07, 0.2); body.translate(0, 0.08, 0.06); parts.push(body);
  const spout = new THREE.CylinderGeometry(0.012, 0.014, 0.2, 8); spout.rotateX(Math.PI / 2); spout.rotateX(0.35); spout.translate(0, 0.04, 0.24); parts.push(spout);
  const guard = new THREE.TorusGeometry(0.05, 0.008, 6, 12, Math.PI); guard.rotateY(Math.PI / 2); guard.translate(0, -0.02, 0.02); parts.push(guard);
  return mergeNonIndexed(parts);
}
function mergeNonIndexed(list) {
  const pos = [], nor = [];
  for (const g of list) { const n = g.index ? g.toNonIndexed() : g; pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
/** Holstered hose: a droop from the header down past the knee and back up to the holster (local, +Z = face normal). */
function hoseGeo() {
  const pts = [[0, 2.05, 0.02], [0.05, 1.3, 0.12], [0.02, 0.55, 0.2], [0, 0.62, 0.16], [0, 0.98, 0.1]].map((p) => new THREE.Vector3(...p));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 6, false);
}

export function buildIslands(ctx, parent) {
  const M = materials();
  const grp = new THREE.Group(); grp.name = 'islands'; parent.add(grp);
  const B = createBatch('islands');
  const hz = std({ map: hazardTexture(), roughness: 0.6 }); hz.name = 'hazard';
  const red = M.red, gold = M.gold, chrome = M.chrome, pink = M.shaheenPink;
  // ----- kerbs -----
  const kerbs = [
    ...ISLANDS.map((i) => ({ x0: -ISLAND_LEN / 2, x1: ISLAND_LEN / 2, z: i.z, w: ISLAND_W, fender: i.fast ? chrome : gold, no: i.id, fast: !!i.fast })),
    { x0: MOTO_ISLAND.x0, x1: MOTO_ISLAND.x1, z: MOTO_ISLAND.z, w: 1.2, fender: chrome, no: 'M' },
    { x0: SHAHEEN_ISLAND.x0, x1: SHAHEEN_ISLAND.x1, z: SHAHEEN_ISLAND.z, w: ISLAND_W, fender: pink, no: 'S' },
  ];
  for (const k of kerbs) {
    const len = k.x1 - k.x0, cx = (k.x0 + k.x1) / 2;
    B.box(len, KERB_H, k.w, M.kerb, [cx, KERB_H / 2, k.z]);
    // bullnose ends + hazard bands
    for (const s of [-1, 1]) {
      B.add(new THREE.CylinderGeometry(k.w / 2, k.w / 2, KERB_H, 20, 1, false, 0, Math.PI), M.kerb, { pos: [s < 0 ? k.x0 : k.x1, KERB_H / 2, k.z], rot: [0, s < 0 ? Math.PI : 0, 0] });
      B.box(0.6, KERB_H + 0.004, k.w + 0.004, hz, [s < 0 ? k.x0 + 0.3 : k.x1 - 0.3, KERB_H / 2, k.z]);
      // fender: U-loop impact guard around the nose
      const fx = s < 0 ? k.x0 - 0.15 : k.x1 + 0.15;
      for (const dz of [-1, 1]) B.cyl(0.055, 0.055, 0.95, k.fender, [fx - s * 0.5, KERB_H + 0.47, k.z + dz * (k.w / 2 - 0.12)]);
      const arc = new THREE.TorusGeometry(k.w / 2 - 0.12, 0.055, 8, 20, Math.PI); arc.rotateX(Math.PI / 2); arc.rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2);
      B.add(arc, k.fender, { pos: [fx - s * 0.5, KERB_H + 0.95, k.z] });
      B.add(new THREE.SphereGeometry(0.075, 10, 8), k.fender, { pos: [fx - s * 0.5 + s * (k.w / 2 - 0.12), KERB_H + 0.95, k.z] });
    }
    ctx.colliders.addBox(k.x0 - 0.7, k.z - k.w / 2, k.x1 + 0.7, k.z + k.w / 2, { y1: KERB_H, tag: 'island' });
    // number tiles on both ends, facing the approach lanes (east end faces +X, west end faces -X)
    const tile = std({ map: numberTile(k.no, k.fender === pink ? BRAND.shaheenPink : BRAND.psoBlue), roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.0 }); tile.name = 'tile' + k.no;
    for (const s of [-1, 1]) B.add(new THREE.PlaneGeometry(0.34, 0.34), tile, { pos: [(s < 0 ? k.x0 : k.x1) - s * 0.65 + s * (k.w / 2 + 0.05), KERB_H + 1.2, k.z], rot: [0, s * Math.PI / 2, 0] });
    for (const s of [-1, 1]) B.box(0.05, 0.4, 0.4, k.fender, [(s < 0 ? k.x0 : k.x1) - s * 0.65 + s * (k.w / 2 + 0.02), KERB_H + 1.2, k.z]);
  }
  // ----- dispensers -----
  const disp = {};
  const plateMat = std({ map: staticPlate(), roughness: 0.5 }); plateMat.name = 'staticPlate';
  const plaqueMat = std({ map: plaqueTexture(), roughness: 0.5 }); plaqueMat.name = 'plaque';
  const glassBand = std({ color: 0x0f1820, roughness: 0.15, metalness: 0.4 }); glassBand.name = 'mpdGlass';
  const estopMat = std({ color: 0xd81e1e, roughness: 0.35, physical: true, clearcoat: 1 }); estopMat.name = 'estop';
  const hoseList = [], nozzleList = { premier: [], hioctane: [], diesel: [] };
  for (const d of DISPENSERS) {
    const small = d.kind === 'moto', sc = small ? 0.82 : 1, trim = d.kind === 'shaheen' ? pink : M.psoBlue;
    const w = 1.25 * sc, dep = 0.56, y0 = KERB_H;
    B.box(w + 0.2, 0.12, dep + 0.2, M.steel, [d.x, y0 + 0.06, d.z]);
    B.box(w, 1.05 * sc, dep, M.white, [d.x, y0 + 0.12 + 0.525 * sc, d.z]);
    B.box(w + 0.02, 0.5 * sc, dep + 0.02, trim, [d.x, y0 + 0.12 + 1.05 * sc + 0.25 * sc, d.z]);
    B.box(w * 0.92, 0.22 * sc, dep * 0.7, glassBand, [d.x, y0 + 0.12 + 1.55 * sc + 0.11 * sc, d.z]);
    const headY = y0 + 0.12 + 1.77 * sc;
    B.box(w + 0.05, 0.5 * sc, dep * 0.8, M.white, [d.x, headY + 0.25 * sc, d.z]);
    B.box(w + 0.06, 0.05, dep * 0.82, d.kind === 'shaheen' ? pink : M.psoGreen, [d.x, headY + 0.02, d.z]);
    // nozzle boots on both faces
    for (const side of [-1, 1]) B.box(w * 0.85, 0.12, 0.08, M.darkPanel, [d.x, y0 + 0.95 * sc, d.z + side * (dep / 2 + 0.04)]);
    ctx.colliders.addBox(d.x - w / 2 - 0.1, d.z - dep / 2 - 0.1, d.x + w / 2 + 0.1, d.z + dep / 2 + 0.1, { y1: headY + 0.5, tag: 'mpd' });
    // static pole + e-stop on the outer end of each dispenser (island end side)
    const px = d.x + (d.kind === 'car' ? Math.sign(d.x) : (d.x < (small ? -42 : 52) ? -1 : 1)) * (w / 2 + 0.55);
    B.cyl(0.04, 0.04, 1.35, M.steel, [px, y0 + 0.675, d.z]);
    for (const side of [-1, 1]) {
      B.add(new THREE.PlaneGeometry(0.2, 0.4), plateMat, { pos: [px, y0 + 1.15, d.z + side * 0.045], rot: [0, side < 0 ? Math.PI : 0, 0] });
      B.box(0.12, 0.12, 0.04, M.psoYellow, [px, y0 + 0.82, d.z + side * 0.05]);
      B.cyl(0.035, 0.035, 0.03, estopMat, [px, y0 + 0.82, d.z + side * 0.075], [Math.PI / 2, 0, 0], 14);
    }
    B.box(0.16, 0.42, 0.08, M.steel, [px, y0 + 1.15, d.z]);
    const padPos = new THREE.Vector3(px, y0 + 1.15, d.z);
    // display screens and header screens
    const dispScreens = {};
    for (const side of [-1, 1]) {
      const st = { no: d.no, amount: '0.00', litres: '0.00', price: PRICES.premier.toFixed(2), msg: '', grade: null, test: false, estop: false };
      const s = ctx.screens.create({ id: `${d.id}-${side < 0 ? 'N' : 'S'}`, w: 0.62 * sc, h: 0.4 * sc, px: 256, hz: 6, emissive: 1.1, maxDist: 35, state: st, draw: (g, W, H, t, s) => drawDisplay(g, W, H, s.state) });
      s.mesh.position.set(d.x, y0 + 0.12 + 1.3 * sc, d.z + side * (dep / 2 + 0.012)); s.mesh.rotation.y = side < 0 ? Math.PI : 0; grp.add(s.mesh);
      dispScreens[side] = s;
    }
    const top = ctx.screens.create({ id: `${d.id}-top`, w: (w + 0.03) * 0.96, h: 0.42 * sc, px: 384, hz: 1, emissive: 1.3, maxDist: 70, state: { d }, draw: (g, W, H) => drawTop(g, W, H, d) });
    top.mesh.position.set(d.x, headY + 0.25 * sc, d.z - dep * 0.4 - 0.012); top.mesh.rotation.y = Math.PI; grp.add(top.mesh);
    const back = new THREE.Mesh(top.mesh.geometry, top.mat); back.position.set(d.x, headY + 0.25 * sc, d.z + dep * 0.4 + 0.012); grp.add(back);
    // nozzles: 3 per face (moto: 1 per face). Holster local frame per face.
    const grades = small ? ['premier'] : GRADE_ORDER;
    const nozzles = [];
    for (const side of [-1, 1]) grades.forEach((gk, i) => {
      const lx = small ? 0 : (i - 1) * 0.36 * sc;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(d.x + lx, y0 + 0.98 * sc, d.z + side * (dep / 2 + 0.1)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5 * side, side < 0 ? Math.PI : 0, 0)), new THREE.Vector3(1, 1, 1));
      const hm = new THREE.Matrix4().compose(new THREE.Vector3(d.x + lx, y0 - KERB_H * 0 , d.z + side * (dep / 2 - 0.06)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side < 0 ? Math.PI : 0, 0)), new THREE.Vector3(1, sc, 1));
      const nz = { grade: gk, side, mpd: d.id, home: m, hoseHome: hm, nIdx: nozzleList[gk].length, hIdx: hoseList.length, anchor: new THREE.Vector3(d.x + lx, headY - 0.05, d.z + side * (dep / 2)) };
      nozzleList[gk].push(m); hoseList.push(hm); nozzles.push(nz);
    });
    // Quality plaque on car dispensers (on the island-centre side)
    if (d.kind === 'car') for (const side of [-1, 1]) B.add(new THREE.PlaneGeometry(0.5, 0.25), plaqueMat, { pos: [d.x - Math.sign(d.x) * (w / 2 + 0.01), y0 + 0.7, d.z + side * 0.12], rot: [0, -Math.sign(d.x) * Math.PI / 2, 0] });
    disp[d.id] = { ...d, small, headY, padPos, screens: dispScreens, top, nozzles, totaliser: { premier: 182340.5 + d.no * 1031, hioctane: 40211.2 + d.no * 377, diesel: 90210.8 + d.no * 501 }, lastSide: 1 };
  }
  // extinguishers + stand at each island (by the column), plus spill bucket
  for (const k of kerbs) {
    const xs = k.no === 'M' ? [-46.2] : k.no === 'S' ? [52] : [-1.6, 1.6];
    for (const x of xs) {
      B.cyl(0.09, 0.09, 0.55, red, [x, KERB_H + 0.32, k.z]);
      B.cyl(0.03, 0.04, 0.08, M.black, [x, KERB_H + 0.64, k.z]);
      B.box(0.3, 0.05, 0.3, M.steel, [x, KERB_H + 0.03, k.z]);
    }
    if (k.no !== 'M' && k.no !== 'S') { B.cyl(0.2, 0.17, 0.4, red, [0.9, KERB_H + 0.2, k.z + 0.35]); }
  }
  B.flush(grp);
  // instanced nozzles and holstered hoses
  const nozzleGeom = nozzleGeo();
  const inst = {};
  for (const gk of GRADE_ORDER) {
    const mat = std({ color: NOZZLE_COL[gk], roughness: 0.4, metalness: 0.2 }); mat.name = 'nozzle-' + gk;
    const im = new THREE.InstancedMesh(nozzleGeom, mat, nozzleList[gk].length);
    nozzleList[gk].forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.name = 'nozzles:' + gk; grp.add(im); inst[gk] = im;
  }
  const hoseIm = new THREE.InstancedMesh(hoseGeo(), M.hose, hoseList.length); hoseList.forEach((m, i) => hoseIm.setMatrixAt(i, m)); hoseIm.name = 'hoses'; hoseIm.castShadow = true; grp.add(hoseIm);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const setHolstered = (nz, on) => {
    inst[nz.grade].setMatrixAt(nz.nIdx, on ? nz.home : ZERO); inst[nz.grade].instanceMatrix.needsUpdate = true;
    hoseIm.setMatrixAt(nz.hIdx, on ? nz.hoseHome : ZERO); hoseIm.instanceMatrix.needsUpdate = true;
  };
  // the "live" nozzle and hose (one per active transaction)
  const makeLive = (grade) => {
    const mat = inst[grade].material;
    const nozzle = new THREE.Mesh(nozzleGeom, mat); nozzle.castShadow = true;
    const hose = new THREE.Mesh(new THREE.BufferGeometry(), M.hose); hose.castShadow = true;
    grp.add(nozzle, hose);
    return {
      nozzle, hose,
      update(anchor, tip) {
        const mid1 = anchor.clone().lerp(tip, 0.35); mid1.y = Math.min(anchor.y, tip.y) - 0.55;
        const mid2 = anchor.clone().lerp(tip, 0.75); mid2.y = tip.y - 0.25;
        hose.geometry.dispose(); hose.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([anchor, mid1, mid2, tip]), 20, 0.016, 6, false);
      },
      dispose() { grp.remove(nozzle, hose); hose.geometry.dispose(); },
    };
  };
  return { group: grp, disp, setHolstered, makeLive, kerbs };
}
