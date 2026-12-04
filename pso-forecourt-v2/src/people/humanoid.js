// HUMANOID — shared character for NPCs, staff, drivers and the player avatar.
// CONTRACT (other modules rely on it; unchanged from v1):
//   const h = createHumanoid(opts)
//   h.root   Object3D at the feet, faces +Z local
//   h.height metres, h.speed (m/s; drives the gait so planted feet never skate: move root at exactly this speed)
//   h.setAnim(name)  'idle'|'walk'|'run'|'jog'|'sit'|'talk'|'phone'|'call'|'carry'|'wipe'|'nozzle'|'point'|'wave'|'beckon'|
//                    'drink'|'crouch'|'tyre'|'selfie'|'umbrella'|'tablet'|'drive'|'ride'|'ridePillion'|'stick'
//   h.anim (getter), h.lookAt(worldVec3|null), h.hand('L'|'R') -> Object3D (bone) to parent props to,
//   h.head (Object3D, the head bone), h.update(dt), h.dispose()
// Extra (optional) API:
//   h.setUpper(name|null)  upper-body overlay layered on the locomotion ('phone','call','carry','drink','talk','umbrella','tablet',...)
//   h.setSeat({hip, feet:[x,y,z]|null, hands:[[x,y,z],[x,y,z]]|null})  seat geometry for sit/drive/ride (model-space metres)
//   h.prop(kind, side='R') -> Mesh  attach a shared prop: phone, bag, cup, umbrella, tablet, stick, squeegee, box, tray, helmet
//   h.clearProps(), h.say(on) (jaw motion), h.mesh (the SkinnedMesh), h.spec (resolved look)
// The body is ONE procedural SkinnedMesh (one draw call, one shared material with an
// atlas for ajrak / topi / embroidery patterns) on a 22-bone skeleton. Legs use
// analytic two-bone IK with stance feet locked to the ground; arms use FK or IK.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SKINS = [0x8d5524, 0xa0673a, 0xc68642, 0xb07040, 0x7a4a2a, 0xd1a074, 0x5c3a21, 0xe0b48a, 0x9a6440];
export const HAIR_COLS = [0x141010, 0x1d1512, 0x2a1c14, 0x3b2a1e, 0x0e0c0c, 0x6b6b6b, 0xbdbdbd];

/* ---------------- shared material + pattern atlas ---------------- */
let SHARED = null;
function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  // (0,0)-(256,256) top-left: plain white (canvas y down; with flipY the top-left maps to u 0..0.5, v 0.5..1)
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  // top-right: AJRAK — deep crimson + indigo with white motifs
  const ax = 256, ay = 0;
  g.fillStyle = '#8c1222'; g.fillRect(ax, ay, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = ax + i * 32 + 16, y = ay + j * 32 + 16;
    g.fillStyle = '#16245a'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = k % 2 ? 7 : 14; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill();
    g.fillStyle = '#f3ecdc'; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.78; g.beginPath(); g.arc(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 1.6, 0, 7); g.fill(); }
  }
  g.fillStyle = '#16245a'; g.fillRect(ax, ay, 256, 8); g.fillRect(ax, ay + 248, 256, 8);
  // bottom-left: SINDHI TOPI — mirror work and geometric embroidery
  const tx = 0, ty = 256;
  g.fillStyle = '#9c1a1a'; g.fillRect(tx, ty, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = tx + i * 32 + 16, y = ty + j * 32 + 16;
    g.fillStyle = ['#f4c430', '#1e8a3c', '#1c3f94', '#ffffff'][(i + j) % 4];
    g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 12, y); g.lineTo(x, y + 12); g.lineTo(x - 12, y); g.fill();
    g.fillStyle = '#e8eef4'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); // mirror
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x - 1.5, y - 1.5, 1.6, 0, 7); g.fill();
  }
  // bottom-right: fine check / embroidery for kameez cuffs, dupatta borders, school uniform checks
  const ex = 256, ey = 256;
  g.fillStyle = '#ffffff'; g.fillRect(ex, ey, 256, 256);
  for (let i = 0; i < 256; i += 16) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(ex + i, ey, 6, 256); g.fillRect(ex, ey + i, 256, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4;
  return t;
}
export function humanMaterial() {
  if (SHARED) return SHARED;
  const map = atlas();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.78, metalness: 0, side: THREE.DoubleSide });
  mat.name = 'human';
  SHARED = { mat, map };
  return SHARED;
}
const UVR = { plain: [0.02, 0.52, 0.48, 0.98], ajrak: [0.5, 0.5, 1, 1], topi: [0, 0, 0.5, 0.5], check: [0.5, 0, 1, 0.5] };

/* ---------------- skeleton definition (bind pose, model space, s = 1) ---------------- */
// name, parent, bind position (model space for a 1.72 m adult)
const BONES = [
  ['hips', -1, [0, 0.95, 0]], ['spine', 0, [0, 1.07, 0]], ['chest', 1, [0, 1.25, 0]], ['neck', 2, [0, 1.46, 0]], ['head', 3, [0, 1.55, 0]],
  ['jaw', 4, [0, 1.585, 0.02]], ['eyes', 4, [0, 1.625, 0.08]],
  ['upperArmL', 2, [0.19, 1.42, 0]], ['foreArmL', 7, [0.19, 1.13, 0]], ['handL', 8, [0.19, 0.87, 0]],
  ['upperArmR', 2, [-0.19, 1.42, 0]], ['foreArmR', 10, [-0.19, 1.13, 0]], ['handR', 11, [-0.19, 0.87, 0]],
  ['thighL', 0, [0.09, 0.9, 0]], ['shinL', 13, [0.09, 0.47, 0]], ['footL', 14, [0.09, 0.07, 0]],
  ['thighR', 0, [-0.09, 0.9, 0]], ['shinR', 16, [-0.09, 0.47, 0]], ['footR', 17, [-0.09, 0.07, 0]],
  ['cloth', 2, [0, 1.4, -0.12]], ['hemF', 0, [0, 0.86, 0.06]], ['hemB', 0, [0, 0.86, -0.06]],
];
const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

/* ---------------- geometry assembly helpers ---------------- */
const _c = new THREE.Color();
function finishPart(geo, color, uvRect, weights) {
  if (geo.index) geo = geo.toNonIndexed();
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3); _c.set(color);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const uv = geo.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2);
  const [u0, v0, u1, v1] = uvRect || UVR.plain;
  for (let i = 0; i < n; i++) { const u = uv.getX(i) % 1.0001, v = uv.getY(i) % 1.0001; uv.setXY(i, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v); }
  geo.setAttribute('uv', uv);
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const p = geo.attributes.position;
  for (let i = 0; i < n; i++) {
    const w = weights(p.getX(i), p.getY(i), p.getZ(i));
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = w[k] ? w[k][0] : 0; sw[i * 4 + k] = w[k] ? w[k][1] : 0; }
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].includes(k)) geo.deleteAttribute(k);
  return geo;
}
const rigid = (b) => () => [[b, 1]];
/** Blend from bone a (above yHi) to bone b (below yLo) — smooth joints. */
const blendY = (a, b, yHi, yLo) => (x, y) => { const t = Math.min(1, Math.max(0, (yHi - y) / (yHi - yLo))); return t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]; };
/** Limb blend: parent weight 0.5 at the joint fading to 0 over len below it. */
const limb = (parent, bone, jointY, len) => (x, y) => { const t = Math.min(1, Math.max(0, (jointY - y) / len)); const wp = 0.5 * (1 - t); return wp > 0.001 ? [[bone, 1 - wp], [parent, wp]] : [[bone, 1]]; };

function cylAlong(rTop, rBot, len, seg = 12, open = false) { const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 3, open); g.translate(0, -len / 2, 0); return g; }
function ell(rx, ry, rz, ws = 14, hs = 10) { const g = new THREE.SphereGeometry(1, ws, hs); g.scale(rx, ry, rz); return g; }
function lathe(profile, seg = 18) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); }

/* ---------------- props (shared geometry + material) ---------------- */
let PROPS = null;
function props() {
  if (PROPS) return PROPS;
  const m = (c, r = 0.5, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const bagGeo = (() => { const b = new THREE.BoxGeometry(0.26, 0.3, 0.1); b.translate(0, -0.2, 0); const h = new THREE.TorusGeometry(0.06, 0.008, 6, 12, Math.PI); h.translate(0, -0.05, 0); return mergeGeometries([b.toNonIndexed(), h.toNonIndexed()]); })();
  const umb = (() => { const c = new THREE.ConeGeometry(0.55, 0.22, 12, 1, true); c.translate(0, 0.78, 0); const s = new THREE.CylinderGeometry(0.008, 0.008, 0.85, 6); s.translate(0, 0.38, 0); return mergeGeometries([c.toNonIndexed(), s.toNonIndexed()]); })();
  const cup = new THREE.CylinderGeometry(0.035, 0.028, 0.1, 10); cup.translate(0, -0.06, 0.02);
  const phone = new THREE.BoxGeometry(0.07, 0.14, 0.01); phone.translate(0, -0.08, 0.03);
  const tablet = new THREE.BoxGeometry(0.2, 0.27, 0.012); tablet.translate(0, -0.1, 0.05);
  const stick = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6); stick.translate(0, -0.42, 0.03);
  const sq = (() => { const h = new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6); h.translate(0, -0.15, 0); const b = new THREE.BoxGeometry(0.25, 0.04, 0.03); b.translate(0, -0.33, 0); return mergeGeometries([h.toNonIndexed(), b.toNonIndexed()]); })();
  const box = new THREE.BoxGeometry(0.3, 0.22, 0.25); box.translate(0, -0.08, 0.12);
  const tray = new THREE.BoxGeometry(0.34, 0.02, 0.26); tray.translate(0.0, -0.06, 0.12);
  const helmet = ell(0.135, 0.14, 0.15, 14, 10);
  PROPS = {
    phone: [phone, m(0x15171a, 0.25, 0.3)], bag: [bagGeo, m(0xf1e6c8, 0.8)], bagGreen: [bagGeo, m(0x00a651, 0.7)], cup: [cup, m(0xf4f2ee, 0.4)],
    umbrella: [umb, m(0x1d2a52, 0.6)], umbrellaRed: [umb, m(0x8c1c24, 0.6)], tablet: [tablet, m(0x1b1e22, 0.3, 0.2)], stick: [stick, m(0x5a3a22, 0.7)],
    squeegee: [sq, m(0x1565c0, 0.5)], box: [box, m(0xb08a5a, 0.85)], tray: [tray, m(0x2b2b2b, 0.5)], helmet: [helmet, m(0x20242a, 0.3, 0.2)],
  };
  for (const [k, v] of Object.entries(PROPS)) v[1].name = 'prop-' + k;
  return PROPS;
}

/* ---------------- look resolution (back-compat with v1 opts) ---------------- */
function resolve(opts) {
  const rng = opts.rng || Math.random;
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const g = opts.gender || (opts.hijab || opts.dupatta ? 'f' : 'm');
  const age = opts.age || 'adult';
  const baseH = age === 'child' ? 1.15 + rng() * 0.2 : age === 'teen' ? 1.5 + rng() * 0.15 : (g === 'f' ? 1.58 : 1.72) * (0.95 + rng() * 0.1);
  const top = opts.outfit?.top ?? opts.colors?.top ?? new THREE.Color().setHSL(rng(), 0.35, 0.5).getHex();
  return {
    gender: g, age,
    height: opts.height || baseH,
    build: opts.build || (0.92 + rng() * 0.2),
    skin: opts.skin ?? pick(SKINS),
    hair: { style: opts.hair?.style || (g === 'f' ? (opts.hijab ? 'covered' : pick(['long', 'bun', 'ponytail', 'long'])) : pick(['short', 'side', 'short', 'crop', 'bald'])), color: opts.hair?.color ?? (age === 'elder' ? pick([0x9a9a9a, 0xd0d0d0]) : pick(HAIR_COLS.slice(0, 5))) },
    beard: opts.beard === true ? 'full' : opts.beard || 'none',
    glasses: !!opts.glasses,
    outfit: opts.style || (opts.kameez === false ? 'jeans' : (g === 'f' ? 'kameezW' : 'shalwar')),
    top, bottom: opts.outfit?.bottom ?? opts.colors?.bottom ?? top,
    accent: opts.outfit?.accent ?? opts.colors?.accent ?? 0xffffff,
    waistcoat: opts.waistcoat ?? null, ajrak: !!opts.ajrak, topi: !!opts.topi, cap: opts.cap ?? null,
    hijab: opts.hijab ?? null, dupatta: opts.dupatta ?? null, vest: opts.vest ?? null, helmet: !!opts.helmet,
    shoes: opts.shoes ?? (opts.vest || opts.uniform ? 0x1a1a1a : pick([0x1d1a18, 0x5a3a22, 0x7a5a3a, 0x2a2a2a, 0xf2f2f2])),
    sleeves: opts.sleeves || (opts.style === 'polo' || opts.style === 'jeansT' ? 'short' : 'long'),
    nose: 0.9 + rng() * 0.25, jaw: 0.92 + rng() * 0.16, face: rng(),
    belly: opts.belly ?? (age === 'adult' || age === 'elder' ? rng() * 0.6 : 0),
  };
}

/* ---------------- body builder ---------------- */
function buildBody(L, s) {
  const parts = [];
  const add = (geo, color, w, uv) => parts.push(finishPart(geo, color, uv, w));
  const B = BI;
  const f = L.gender === 'f', bw = L.build;
  const skin = L.skin;
  const outfit = L.outfit;
  const longTop = ['shalwar', 'kameezW', 'abaya', 'staff', 'guard'].includes(outfit);
  const topCol = outfit === 'abaya' ? 0x15151a : L.top;
  const legCol = outfit === 'abaya' ? 0x15151a : outfit === 'jeans' || outfit === 'jeansT' ? (L.bottom === L.top ? 0x2d3f66 : L.bottom) : L.bottom;
  const baggy = ['shalwar', 'kameezW', 'staff'].includes(outfit);
  // ---- torso (lathe, weighted hips -> spine -> chest)
  const hipR = (f ? 0.175 : 0.16) * bw, waistR = (f ? 0.13 : 0.145) * bw * (1 + L.belly * 0.18), chestR = (f ? 0.16 : 0.175) * bw;
  const torso = lathe([[0.001, 0.83], [hipR * 0.9, 0.84], [hipR, 0.93], [waistR, 1.06], [waistR * 1.03 + L.belly * 0.02, 1.14], [chestR, 1.3], [chestR * 0.98, 1.38], [0.15 * bw, 1.43], [0.07, 1.47], [0.055, 1.49]], 18);
  torso.scale(1.12, 1, f ? 0.7 : 0.66);
  add(torso, topCol, (x, y) => (y < 1.0 ? blendY(B.spine, B.hips, 1.02, 0.94)(x, y) : blendY(B.chest, B.spine, 1.2, 1.1)(x, y)));
  // shoulders (rounded caps so arms join cleanly)
  for (const sd of [1, -1]) { const g = ell(0.07 * bw, 0.065, 0.07); g.translate(sd * 0.185 * bw, 1.405, 0); add(g, topCol, rigid(B.chest)); }
  // ---- neck + head
  { const g = cylAlong(0.048, 0.055, 0.12, 12); g.translate(0, 1.56, 0); add(g, L.hijab ? L.hijab : skin, blendY(B.head, B.neck, 1.53, 1.47)); }
  const headC = [0, 1.63, 0.0];
  { const g = ell(0.093, 0.112, 0.103, 20, 14); g.translate(headC[0], headC[1], headC[2]); add(g, skin, rigid(B.head)); }
  { const g = ell(0.072 * L.jaw, 0.06, 0.08, 16, 10); g.translate(0, 1.575, 0.022); add(g, skin, rigid(B.jaw)); } // jaw/chin
  for (const sd of [1, -1]) { const g = ell(0.014, 0.028, 0.018, 8, 6); g.translate(sd * 0.093, 1.625, -0.005); add(g, skin, rigid(B.head)); } // ears
  { const g = new THREE.ConeGeometry(0.017 * L.nose, 0.05, 8); g.rotateX(Math.PI * 0.42); g.translate(0, 1.612, 0.107); add(g, new THREE.Color(skin).multiplyScalar(0.96).getHex(), rigid(B.head)); }
  // eyes: sclera + iris + highlight-ish dark pupil, on the 'eyes' bone for blinks
  for (const sd of [1, -1]) {
    const e = ell(0.0135, 0.0105, 0.008, 10, 8); e.translate(sd * 0.034, 1.632, 0.093); add(e, 0xf2ede6, rigid(B.eyes));
    const ir = ell(0.0075, 0.0075, 0.004, 8, 6); ir.translate(sd * 0.034, 1.632, 0.1); add(ir, 0x2a1a10, rigid(B.eyes));
    const br = new THREE.BoxGeometry(0.03, 0.006, 0.008); br.rotateZ(sd * -0.12); br.translate(sd * 0.036, 1.654, 0.097); add(br, L.age === 'elder' ? 0x8a8a8a : 0x15100c, rigid(B.head));
  }
  // lips
  { const g = ell(0.022, 0.006, 0.01, 10, 6); g.translate(0, 1.582, 0.098); add(g, new THREE.Color(skin).multiplyScalar(0.72).getHex(), rigid(B.head)); }
  { const g = ell(0.02, 0.006, 0.01, 10, 6); g.translate(0, 1.571, 0.094); add(g, new THREE.Color(skin).multiplyScalar(0.75).getHex(), rigid(B.jaw)); }
  // ---- hair / headwear
  const hc = L.hair.color, st = L.hair.style;
  if (!L.hijab && !L.helmet) {
    if (st !== 'bald') {
      const g = new THREE.SphereGeometry(0.1, 18, 10, 0, Math.PI * 2, 0, st === 'crop' ? Math.PI * 0.42 : Math.PI * 0.5);
      g.scale(0.99, st === 'side' ? 1.18 : 1.1, 1.07); g.rotateX(-0.22); g.translate(0, 1.645, -0.008); add(g, hc, rigid(B.head));
      const back = new THREE.SphereGeometry(0.098, 14, 8, Math.PI * 0.6, Math.PI * 0.8, Math.PI * 0.3, Math.PI * 0.35); back.translate(0, 1.63, -0.012); add(back, hc, rigid(B.head));
    } else { const g = new THREE.SphereGeometry(0.096, 14, 6, Math.PI * 0.55, Math.PI * 0.9, Math.PI * 0.42, Math.PI * 0.18); g.translate(0, 1.63, -0.004); add(g, hc, rigid(B.head)); }
    if (st === 'side') { const q = ell(0.06, 0.02, 0.05, 10, 6); q.translate(0.02, 1.74, 0.045); add(q, hc, rigid(B.head)); }
    if (st === 'long' || st === 'ponytail' || st === 'bun') {
      const fr = new THREE.SphereGeometry(0.104, 18, 8, -Math.PI * 0.15, Math.PI * 1.3, 0.25, 1.0); fr.scale(1, 1.12, 1.06); fr.rotateY(Math.PI); fr.translate(0, 1.64, -0.01); add(fr, hc, rigid(B.head));
      if (st === 'long') { // hair cards down the back over the shoulders
        const g = cylAlong(0.1, 0.13, 0.32, 14, true); g.scale(1, 1, 0.6); g.translate(0, 1.66, -0.045);
        add(g, hc, (x, y) => (y > 1.5 ? [[B.head, 1]] : [[B.chest, 0.6], [B.head, 0.4]]));
      } else if (st === 'ponytail') { const g = cylAlong(0.03, 0.015, 0.26, 8); g.rotateX(0.35); g.translate(0, 1.66, -0.1); add(g, hc, (x, y) => (y > 1.55 ? [[B.head, 1]] : [[B.cloth, 0.5], [B.head, 0.5]])); }
      else { const g = ell(0.05, 0.045, 0.05); g.translate(0, 1.7, -0.09); add(g, hc, rigid(B.head)); }
    }
  }
  if (L.beard !== 'none' && L.gender === 'm') {
    if (L.beard === 'full' || L.beard === 'trim') {
      const g = new THREE.SphereGeometry(0.082 * L.jaw, 14, 8, -Math.PI * 0.1, Math.PI * 1.2, Math.PI * 0.42, Math.PI * 0.4); g.rotateY(-Math.PI * 0.6 + Math.PI * 0.5 + Math.PI); g.rotateY(Math.PI);
      g.scale(1, L.beard === 'full' ? 1.25 : 1, 1.05); g.translate(0, 1.6, 0.02); add(g, hc, rigid(B.jaw));
    }
    const m = ell(0.028, 0.007, 0.012, 8, 6); m.translate(0, 1.592, 0.1); add(m, hc, rigid(B.head));
  }
  if (L.glasses) { for (const sd of [1, -1]) { const g = new THREE.TorusGeometry(0.019, 0.0025, 5, 14); g.translate(sd * 0.034, 1.632, 0.107); add(g, 0x161616, rigid(B.head)); } const br = new THREE.BoxGeometry(0.02, 0.003, 0.003); br.translate(0, 1.636, 0.108); add(br, 0x161616, rigid(B.head)); }
  if (L.topi) { // Sindhi topi: embroidered cylinder with the characteristic front arch cut-out
    const g = new THREE.CylinderGeometry(0.104, 0.104, 0.085, 22, 1, true, Math.PI * 0.18, Math.PI * 1.64); g.translate(0, 1.72, -0.005); add(g, 0xffffff, rigid(B.head), UVR.topi);
    const top = new THREE.CircleGeometry(0.104, 22); top.rotateX(-Math.PI / 2); top.translate(0, 1.762, -0.005); add(top, 0xffffff, rigid(B.head), UVR.topi);
  }
  if (L.cap && !L.helmet) { const g = new THREE.SphereGeometry(0.108, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.45); g.translate(0, 1.66, -0.005); add(g, L.cap, rigid(B.head)); const b = new THREE.CylinderGeometry(0.08, 0.08, 0.008, 14, 1, false, -Math.PI * 0.5, Math.PI); b.scale(1, 1, 0.9); b.translate(0, 1.705, 0.07); add(b, L.cap, rigid(B.head)); }
  if (L.hijab) { // hijab wraps head, frames the face, and drapes to the shoulders
    const g = new THREE.SphereGeometry(0.118, 20, 12, Math.PI * 0.68, Math.PI * 1.64, 0, Math.PI * 0.78); g.scale(1, 1.12, 1.1); g.translate(0, 1.64, -0.005); add(g, L.hijab, rigid(B.head));
    const c = lathe([[0.075, 1.57], [0.1, 1.5], [0.19 * bw, 1.42], [0.2 * bw, 1.34]], 18); c.scale(1.05, 1, 0.75); add(c, L.hijab, (x, y) => (y > 1.5 ? [[B.head, 0.6], [B.neck, 0.4]] : [[B.chest, 1]]));
  }
  if (L.helmet) { const g = ell(0.13, 0.135, 0.142, 16, 10); g.translate(0, 1.65, 0); add(g, 0x22262c, rigid(B.head)); const v = new THREE.SphereGeometry(0.135, 14, 6, -0.9, 1.8, 1.1, 0.6); v.rotateY(Math.PI / 2 - Math.PI / 2); v.translate(0, 1.64, 0.01); add(v, 0x111418, rigid(B.head)); }
  // ---- arms
  const sleeveLong = L.sleeves === 'long' || outfit === 'abaya';
  for (const [sd, ua, fa, ha] of [[1, B.upperArmL, B.foreArmL, B.handL], [-1, B.upperArmR, B.foreArmR, B.handR]]) {
    const x = sd * 0.19 * (bw * 0.5 + 0.5);
    const up = cylAlong(0.05 * bw, 0.042 * bw, 0.3, 12); up.translate(x, 1.43, 0); add(up, sleeveLong || L.sleeves === 'short' ? topCol : skin, limb(B.chest, ua, 1.43, 0.12));
    const fo = cylAlong(0.041 * bw, 0.032, 0.26, 12); fo.translate(x, 1.13, 0); add(fo, sleeveLong ? topCol : skin, limb(ua, fa, 1.13, 0.08));
    if (sleeveLong && ['shalwar', 'kameezW'].includes(outfit)) { const cuff = cylAlong(0.036, 0.036, 0.03, 12, true); cuff.translate(x, 0.9, 0); add(cuff, L.accent, rigid(fa), UVR.check); }
    // hand: palm + finger mitten + thumb
    const palm = ell(0.026, 0.045, 0.014, 10, 8); palm.translate(x, 0.84, 0.004); add(palm, skin, rigid(ha));
    const fing = new THREE.CapsuleGeometry(0.018, 0.045, 4, 8); fing.scale(1.2, 1, 0.6); fing.translate(x, 0.775, 0.012); add(fing, skin, rigid(ha));
    const th = new THREE.CapsuleGeometry(0.009, 0.03, 3, 6); th.rotateZ(sd * 0.5); th.translate(x - sd * 0.022, 0.82, 0.02); add(th, skin, rigid(ha));
  }
  // ---- legs
  for (const [sd, th, sh, ft] of [[1, B.thighL, B.shinL, B.footL], [-1, B.thighR, B.shinR, B.footR]]) {
    const x = sd * 0.09;
    const tr = baggy ? 0.09 : 0.075, sr = baggy ? 0.075 : 0.055;
    const tg = cylAlong(tr * bw, (baggy ? 0.08 : 0.055) * bw, 0.43, 12); tg.translate(x, 0.9, 0); add(tg, legCol, limb(B.hips, th, 0.9, 0.12));
    const sg = cylAlong(sr, baggy ? 0.045 : 0.045, 0.4, 12); sg.translate(x, 0.47, 0); add(sg, outfit === 'abaya' ? 0x15151a : legCol, limb(th, sh, 0.47, 0.08));
    if (outfit !== 'abaya' && !baggy) { const sk = cylAlong(0.036, 0.034, 0.04, 10); sk.translate(x, 0.1, 0); add(sk, skin, rigid(sh)); }
    // shoe
    const sho = ell(0.047, 0.04, 0.125, 12, 8); sho.translate(x, 0.04, 0.045); add(sho, L.shoes, rigid(ft));
    const sole = new THREE.BoxGeometry(0.09, 0.015, 0.25); sole.translate(x, 0.008, 0.045); add(sole, 0x111111, rigid(ft));
  }
  // ---- long top: kameez / abaya skirt, hem follows the thighs
  if (longTop) {
    const bottomY = outfit === 'abaya' ? 0.08 : outfit === 'guard' || outfit === 'staff' ? 0.78 : f ? 0.5 : 0.48;
    const g = lathe([[hipR * 1.12, 0.97], [hipR * 1.2, 0.86], [hipR * 1.35 + 0.02, (0.86 + bottomY) / 2], [hipR * 1.5 + 0.04 + (outfit === 'abaya' ? 0.06 : 0), bottomY]], 22);
    g.scale(1.1, 1, 0.85);
    add(g, topCol, (x, y, z) => {
      if (y > 0.9) return [[B.hips, 1]];
      const t = Math.min(1, (0.9 - y) / 0.4) * 0.75;
      const side = x >= 0 ? B.thighL : B.thighR;
      const fb = z >= 0 ? B.hemF : B.hemB;
      return [[B.hips, 1 - t], [side, t * 0.55], [fb, t * 0.45]];
    });
    if (outfit === 'kameezW' || outfit === 'shalwar') { // embroidered neckline / placket
      const pl = new THREE.PlaneGeometry(0.05, f ? 0.12 : 0.2); pl.translate(0, f ? 1.4 : 1.33, (f ? 0.7 : 0.66) * chestR * 1.02 + 0.004); add(pl, L.accent, rigid(B.chest), UVR.check);
    }
  } else {
    // belt line + collar for jeans/office/polo
    const belt = cylAlong(hipR * 1.03, hipR * 1.03, 0.04, 18, true); belt.scale(1.12, 1, 0.68); belt.translate(0, 0.98, 0); add(belt, 0x2a1e16, rigid(B.hips));
    const col = new THREE.TorusGeometry(0.065, 0.014, 6, 14); col.rotateX(Math.PI / 2); col.translate(0, 1.47, 0.005); add(col, outfit === 'office' ? 0xffffff : topCol, rigid(B.chest));
  }
  if (L.waistcoat) { // open-front waistcoat
    const g = lathe([[hipR * 1.1, 0.98], [waistR * 1.12, 1.06], [chestR * 1.07, 1.3], [0.155 * bw, 1.43]], 22);
    g.scale(1.13, 1, 0.71);
    const pos = g.attributes.position; // open the front: pull front vertices slightly apart
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); if (z > 0.08 && Math.abs(x) < 0.04) pos.setX(i, Math.sign(x || 1) * 0.04); }
    add(g, L.waistcoat, (x, y) => blendY(B.chest, B.spine, 1.2, 1.1)(x, y));
  }
  if (L.vest) { const g = lathe([[hipR * 1.12, 0.96], [waistR * 1.14, 1.06], [chestR * 1.08, 1.3], [0.155 * bw, 1.43]], 20); g.scale(1.13, 1, 0.71); add(g, L.vest, (x, y) => blendY(B.chest, B.spine, 1.2, 1.1)(x, y));
    for (const yy of [1.12, 1.24]) { const r = cylAlong(chestR * 1.13, chestR * 1.13, 0.03, 20, true); r.scale(1.13, 1, 0.71); r.translate(0, yy, 0); add(r, 0xd8dde0, rigid(B.chest)); } }
  if (L.ajrak) { // ajrak shawl around the shoulders with hanging ends
    const g = new THREE.TorusGeometry(0.17 * bw, 0.045, 8, 22); g.rotateX(Math.PI / 2); g.scale(1.05, 1, 0.8); g.translate(0, 1.44, -0.01); add(g, 0xffffff, rigid(B.chest), UVR.ajrak);
    for (const sd of [1, -1]) { const e = new THREE.PlaneGeometry(0.12, 0.42); e.translate(sd * 0.1, 1.22, 0.135); add(e, 0xffffff, (x, y) => (y > 1.3 ? [[B.chest, 1]] : [[B.chest, 0.7], [B.cloth, 0.3]]), UVR.ajrak); }
  }
  if (L.dupatta) { // dupatta over the shoulders, a tail down the back
    const g = new THREE.TorusGeometry(0.165 * bw, 0.035, 8, 22, Math.PI * 1.3); g.rotateX(Math.PI / 2); g.rotateY(Math.PI * 0.85); g.scale(1.05, 1, 0.82); g.translate(0, 1.43, -0.01); add(g, L.dupatta, rigid(B.chest));
    const tail = new THREE.PlaneGeometry(0.28, 0.75, 1, 6); tail.translate(0.02, 1.05, -0.14); add(tail, L.dupatta, (x, y) => (y > 1.3 ? [[B.chest, 1]] : [[B.cloth, Math.min(1, (1.3 - y) * 2)], [B.chest, 1 - Math.min(1, (1.3 - y) * 2)]]));
    const border = new THREE.PlaneGeometry(0.28, 0.06); border.translate(0.02, 0.69, -0.141); add(border, L.accent, rigid(B.cloth), UVR.check);
  }
  const geo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  geo.scale(s, s, s);
  geo.computeBoundingBox();
  return geo;
}

/* ---------------- math helpers (allocation-free) ---------------- */
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Two-bone IK: root P, target T, lengths a,b, pole direction -> writes elbow/knee into E, clamps T into reach. */
function solve2(P, T, a, b, pole, E) {
  _v.subVectors(T, P); let d = _v.length();
  const maxD = (a + b) * 0.999, minD = Math.abs(a - b) + 1e-3;
  if (d > maxD) { _v.multiplyScalar(maxD / d); T.copy(P).add(_v); d = maxD; }
  if (d < minD) { _v.multiplyScalar(minD / Math.max(d, 1e-6)); T.copy(P).add(_v); d = minD; }
  const dir = _v.normalize();
  const x = (a * a - b * b + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, a * a - x * x));
  _v2.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (_v2.lengthSq() < 1e-8) _v2.set(0, 0, 1); _v2.normalize();
  E.copy(P).addScaledVector(dir, x).addScaledVector(_v2, h);
}

let uid = 0;
export function createHumanoid(opts = {}) {
  const rng = opts.rng || Math.random;
  const L = resolve(opts);
  const H = L.height; const s = H / 1.72;
  const { mat } = humanMaterial();
  const geo = buildBody(L, s);
  // skeleton
  const bones = BONES.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; });
  BONES.forEach(([, parent, p], i) => {
    const pp = parent >= 0 ? BONES[parent][2] : [0, 0, 0];
    bones[i].position.set((p[0] - pp[0]) * s, (p[1] - pp[1]) * s, (p[2] - pp[2]) * s);
    if (parent >= 0) bones[parent].add(bones[i]);
  });
  const root = new THREE.Group(); root.name = 'humanoid';
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.name = 'human-body'; mesh.castShadow = true; mesh.receiveShadow = false;
  root.add(bones[0]); root.add(mesh);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85 * s, 0.1), 1.25 * s);
  mesh.frustumCulled = true;
  // bind joint positions (model space) and limb lengths
  const J = BONES.map(([, , p]) => new THREE.Vector3(p[0] * s, p[1] * s, p[2] * s));
  const A_UP = 0.29 * s, A_FO = 0.26 * s, L_TH = 0.43 * s, L_SH = 0.4 * s, ANK = 0.07 * s, HIP0 = 0.95 * s;
  const Qw = bones.map(() => new THREE.Quaternion());
  const Pw = bones.map(() => new THREE.Vector3());

  let anim = 'idle', upper = null, phase = rng(), t = rng() * 10, look = null, talkOn = false;
  let blink = 2 + rng() * 3, blinkT = 0, idleLookT = 0, idleYaw = 0, idleYawT = 0;
  let clothV = 0, clothA = 0, lastSpeed = 0, moveW = 0, runW = 0, sitW = 0;
  const seat = { hip: 0.46 * s, feet: null, hands: null };
  const propsOn = [];
  const footT = [new THREE.Vector3(), new THREE.Vector3()], handT = [new THREE.Vector3(), new THREE.Vector3()];
  const tmpE = new THREE.Vector3(), poleLeg = new THREE.Vector3(), poleArm = new THREE.Vector3();
  const id = ++uid;

  // world-quaternion helpers -------------------------------------------------
  const setQ = (i, q) => { Qw[i].copy(q); };
  const fk = (i) => { // position of bone i in model space from its parent's world rotation
    const p = BONES[i][1];
    if (p < 0) return;
    _v3.subVectors(J[i], J[p]).applyQuaternion(Qw[p]); Pw[i].copy(Pw[p]).add(_v3);
  };
  const quatEuler = (x, y, z, order = 'YXZ') => _q.setFromEuler(_e.set(x, y, z, order));
  const aimBone = (i, from, to) => { _v.subVectors(to, from).normalize(); Qw[i].setFromUnitVectors(DOWN, _v); };
  const applyLocal = () => {
    for (let i = 0; i < bones.length; i++) {
      const p = BONES[i][1];
      if (p < 0) { bones[i].quaternion.copy(Qw[i]); continue; }
      _q2.copy(Qw[p]).invert().multiply(Qw[i]); bones[i].quaternion.copy(_q2);
    }
  };
  const armIK = (side, target, elbowOut = 0.6) => {
    const ua = side === 'L' ? BI.upperArmL : BI.upperArmR, fa = ua + 1, ha = ua + 2, sd = side === 'L' ? 1 : -1;
    poleArm.set(sd * elbowOut, -0.4, -0.8);
    const T = _v3.copy(target);
    solve2(Pw[ua], T, A_UP, A_FO, poleArm, tmpE);
    aimBone(ua, Pw[ua], tmpE); Pw[fa].copy(tmpE);
    aimBone(fa, tmpE, T); Qw[ha].copy(Qw[fa]); fk(ha);
  };
  const armFK = (side, fwd, out, elbow, twist = 0) => {
    const ua = side === 'L' ? BI.upperArmL : BI.upperArmR, fa = ua + 1, ha = ua + 2, sd = side === 'L' ? 1 : -1;
    Qw[ua].copy(Qw[BI.chest]).multiply(quatEuler(-fwd, twist * sd, sd * out, 'ZXY'));
    Qw[fa].copy(Qw[ua]).multiply(quatEuler(-elbow, 0, 0)); fk(fa);
    Qw[ha].copy(Qw[fa]); fk(ha);
  };
  const legIK = (side, target, pitch, outward = 0) => {
    const th = side === 'L' ? BI.thighL : BI.thighR, sh = th + 1, ft = th + 2, sd = side === 'L' ? 1 : -1;
    poleLeg.set(sd * outward, 0.15, 1);
    const T = _v3.copy(target);
    solve2(Pw[th], T, L_TH, L_SH, poleLeg, tmpE);
    aimBone(th, Pw[th], tmpE); Pw[sh].copy(tmpE);
    aimBone(sh, tmpE, T); Pw[ft].copy(T);
    Qw[ft].copy(quatEuler(pitch, 0, 0));
  };

  const h = {
    root, mesh, skeleton, spec: L, id,
    height: H, speed: 0,
    setAnim(a) { anim = a || 'idle'; },
    get anim() { return anim; },
    setUpper(u) { upper = u; },
    get upper() { return upper; },
    setSeat(o = {}) { if (o.hip !== undefined) seat.hip = o.hip; seat.feet = o.feet || null; seat.hands = o.hands || null; },
    lookAt(v) { look = v; },
    say(on) { talkOn = !!on; },
    hand: (side) => (side === 'L' ? bones[BI.handL] : bones[BI.handR]),
    head: bones[BI.head],
    bones,
    prop(kind, side = 'R') {
      const P = props()[kind]; if (!P) return null;
      const m = new THREE.Mesh(P[0], P[1]); m.castShadow = true; m.name = 'prop-' + kind;
      if (kind === 'helmet') { bones[BI.head].add(m); m.position.set(0, 0.1 * s, 0); }
      else h.hand(side).add(m);
      if (kind === 'umbrella') m.position.set(0, -0.06, 0.02);
      propsOn.push(m); return m;
    },
    clearProps() { for (const m of propsOn) m.parent?.remove(m); propsOn.length = 0; },
    update(dt) {
      if (dt <= 0) return;
      t += dt;
      const v = Math.max(0, h.speed);
      const locomotion = anim === 'walk' || anim === 'run' || anim === 'jog' || (v > 0.05 && !['sit', 'drive', 'ride', 'ridePillion', 'crouch', 'tyre'].includes(anim));
      const wantRun = anim === 'run' || anim === 'jog' || v > 2.6;
      moveW += ((locomotion && v > 0.05 ? 1 : 0) - moveW) * Math.min(1, dt * 6);
      runW += ((wantRun ? 1 : 0) - runW) * Math.min(1, dt * 4);
      const seated = anim === 'sit' || anim === 'drive' || anim === 'ride' || anim === 'ridePillion';
      sitW += ((seated ? 1 : 0) - sitW) * Math.min(1, dt * 5);
      const crouch = anim === 'crouch' || anim === 'tyre' ? 1 : 0;
      // ---- gait phase locked to speed: one cycle covers `stride` metres
      const stride = s * (runW > 0.5 ? 1.2 + 0.45 * v : 0.9 + 0.38 * v);
      if (locomotion) phase = (phase + (v / Math.max(0.3, stride)) * dt) % 1;
      const duty = 0.6 - 0.22 * runW;
      const acc = (v - lastSpeed) / dt; lastSpeed = v;
      // ---- pelvis
      Pw[0].set(0, HIP0, 0);
      const stepD = stride * duty * moveW; // foot travel during stance
      const foot = (ph, sd, out) => {
        let z, y = ANK, pitch = 0;
        if (ph < duty) { const u = ph / duty; z = stepD * (0.5 - u); pitch = smooth(0.75, 1, u) * 0.45 * moveW; y += smooth(0.8, 1, u) * 0.04 * s * moveW; }
        else { const u = (ph - duty) / (1 - duty); const e = u * u * (3 - 2 * u); z = stepD * (-0.5 + e); y += Math.sin(Math.PI * u) * (0.09 + 0.12 * runW) * s * moveW; pitch = (0.35 - u * 0.6) * moveW; }
        out.set(sd * (0.095 - 0.01 * moveW) * s, y, z + 0.02 * s);
        return pitch;
      };
      const phL = phase, phR = (phase + 0.5) % 1;
      let pL = foot(phL, 1, footT[0]), pR = foot(phR, -1, footT[1]);
      // pelvis height from the stance leg reach (natural bob), plus run flight
      const reach = (L_TH + L_SH) * (0.975 - 0.02 * runW);
      const stZ = phL < duty ? footT[0].z : phR < duty ? footT[1].z : 0;
      let hipY = Math.min(HIP0, ANK + Math.sqrt(Math.max(0.01, reach * reach - stZ * stZ)));
      hipY = HIP0 + (hipY - HIP0) * moveW + (runW * moveW) * (Math.sin(phase * Math.PI * 4) * 0.025 * s - 0.04 * s);
      // idle weight shift
      const sway = (1 - moveW) * Math.sin(t * 0.45 + id) * 0.018 * s;
      Pw[0].x = sway + moveW * Math.sin(phase * Math.PI * 2) * 0.018 * s;
      if (crouch) hipY = 0.48 * s;
      // seated
      if (sitW > 0.01) hipY += (seat.hip + 0.03 * s - hipY) * sitW;
      Pw[0].y = hipY;
      const twist = moveW * Math.sin(phase * Math.PI * 2) * (0.1 + 0.05 * runW);
      Qw[0].copy(quatEuler(0, twist, -sway * 1.5));
      fk(BI.thighL); fk(BI.thighR);
      // ---- spine (lean with speed/acceleration, counter-twist)
      const lean = 0.03 + moveW * (0.04 + 0.16 * runW) + clamp(acc * 0.02, -0.06, 0.08) + crouch * 0.35 + (anim === 'drive' ? -0.12 : 0) + (anim === 'ride' ? 0.18 : 0) + (anim === 'tyre' ? 0.2 : 0);
      const breath = Math.sin(t * (1.4 + runW * 1.6)) * 0.012;
      Qw[1].copy(Qw[0]).multiply(quatEuler(lean * 0.5 + breath, -twist * 0.6, 0)); fk(1);
      Qw[2].copy(Qw[1]).multiply(quatEuler(lean * 0.5 - breath, -twist * 0.6, 0)); fk(2);
      bones[2].scale.setScalar(1 + breath * 0.3);
      // ---- head look
      let yaw = 0, pitchH = -lean * 0.8;
      if (look) {
        root.updateWorldMatrix(true, false);
        _v.copy(look); root.worldToLocal(_v);
        yaw = clamp(Math.atan2(_v.x, _v.z), -1.15, 1.15);
        pitchH += clamp(-Math.atan2(_v.y - 1.6 * s, Math.hypot(_v.x, _v.z)), -0.5, 0.6);
      } else if (!moveW || moveW < 0.5) {
        idleLookT -= dt; if (idleLookT < 0) { idleLookT = 2 + rng() * 5; idleYawT = (rng() - 0.5) * 1.1; }
        idleYaw += (idleYawT - idleYaw) * Math.min(1, dt * 2); yaw = idleYaw * (1 - moveW);
      }
      if (upper === 'phone' || anim === 'phone' || anim === 'tablet' || upper === 'tablet') pitchH += 0.45;
      Qw[3].copy(Qw[2]).multiply(quatEuler(pitchH * 0.4, yaw * 0.4, 0)); fk(3);
      Qw[4].copy(Qw[3]).multiply(quatEuler(pitchH * 0.6, yaw * 0.6, 0)); fk(4);
      // jaw (talk visemes) and blinks
      const talking = talkOn || anim === 'talk' || upper === 'talk' || anim === 'call' || upper === 'call';
      const jaw = talking ? Math.max(0, Math.sin(t * 11) * Math.sin(t * 3.7)) * 0.22 : 0;
      Qw[5].copy(Qw[4]).multiply(quatEuler(jaw, 0, 0)); fk(5);
      blink -= dt; if (blink < 0) { blinkT = 0.13; blink = 2.5 + rng() * 4; }
      if (blinkT > 0) blinkT -= dt;
      bones[6].scale.set(1, blinkT > 0 ? 0.15 : 1, 1);
      Qw[6].copy(Qw[4]); fk(6);
      // ---- legs
      if (sitW > 0.5 || crouch) {
        const fs = seat.feet;
        if (anim === 'ride' || anim === 'ridePillion') {
          footT[0].set(0.2 * s, (fs ? fs[1] : 0.32) , fs ? fs[2] : 0.12 * s); footT[1].set(-0.2 * s, footT[0].y, footT[0].z); pL = pR = 0.15;
        } else if (anim === 'drive') {
          footT[0].set(0.14 * s, fs ? fs[1] : ANK + 0.02, fs ? fs[2] : 0.72 * s); footT[1].set(-0.14 * s, footT[0].y, footT[0].z); pL = pR = -0.5;
        } else if (crouch) {
          footT[0].set(0.13 * s, ANK, 0.18 * s); footT[1].set(-0.13 * s, ANK, anim === 'tyre' ? -0.15 * s : 0.12 * s); pL = 0; pR = anim === 'tyre' ? 0.5 : 0;
        } else {
          footT[0].set(0.12 * s, fs ? fs[1] : ANK, fs ? fs[2] : 0.44 * s); footT[1].set(-0.12 * s, footT[0].y, footT[0].z); pL = pR = 0;
        }
      }
      const ride = anim === 'ride' || anim === 'ridePillion';
      legIK('L', footT[0], pL, ride ? 0.9 : 0.12); legIK('R', footT[1], pR, ride ? 0.9 : 0.12);
      // kameez hem swing (front/back) and cloth spring (dupatta tail / ajrak ends / ponytail)
      const hemSw = moveW * Math.sin(phase * Math.PI * 2) * 0.12;
      Qw[BI.hemF].copy(Qw[0]).multiply(quatEuler(-0.08 * moveW - 0.25 * sitW + hemSw, 0, 0)); fk(BI.hemF);
      Qw[BI.hemB].copy(Qw[0]).multiply(quatEuler(0.06 * moveW + 0.3 * sitW - hemSw, 0, 0)); fk(BI.hemB);
      const clothTarget = clamp(v * 0.18 + Math.max(0, acc) * 0.05, 0, 0.9) * (1 - sitW * 0.6) + Math.sin(t * 1.7 + id) * 0.04;
      clothV += ((clothTarget - clothA) * 40 - clothV * 7) * dt; clothA += clothV * dt;
      Qw[BI.cloth].copy(Qw[2]).multiply(quatEuler(clothA, 0, 0)); fk(BI.cloth);
      // ---- arms
      fk(BI.upperArmL); fk(BI.upperArmR);
      const sw = Math.sin(phase * Math.PI * 2) * moveW;
      const ampA = 0.35 + 0.45 * runW, elb = 0.18 + moveW * (0.15 + 0.9 * runW);
      armFK('L', -sw * ampA, 0.1, elb + Math.max(0, -sw) * 0.25);
      armFK('R', sw * ampA, 0.1, elb + Math.max(0, sw) * 0.25);
      const U = upper || anim;
      const tt = t;
      const at = (x, y, z, o) => o.set(x * s, y * s, z * s);
      switch (U) {
        case 'phone': at(0.06, 1.12, 0.3, handT[0]); at(-0.06, 1.13, 0.3, handT[1]); armIK('L', handT[0]); armIK('R', handT[1]); break;
        case 'call': armIK('R', at(-0.09, 1.6, 0.06, handT[1]), 1.0); break;
        case 'talk': armFK('R', 0.35 + Math.sin(tt * 2.3) * 0.25, 0.15, 1.1 + Math.sin(tt * 3.1) * 0.3, 0.3); armFK('L', 0.15 + Math.sin(tt * 1.7 + 1) * 0.15, 0.12, 0.6 + Math.sin(tt * 2.6) * 0.25); break;
        case 'carry': armFK('R', 0.04 + sw * 0.1, 0.2, 0.08); break;
        case 'carryBoth': at(0.16, 1.05, 0.32, handT[0]); at(-0.16, 1.05, 0.32, handT[1]); armIK('L', handT[0]); armIK('R', handT[1]); break;
        case 'tray': at(-0.12, 1.12, 0.36, handT[1]); armIK('R', handT[1], 0.9); at(0.1, 1.1, 0.34, handT[0]); armIK('L', handT[0], 0.9); break;
        case 'drink': { const k = Math.max(0, Math.sin(tt * 0.9)); at(-0.12 + k * 0.08, 1.18 + k * 0.36, 0.26 - k * 0.12, handT[1]); armIK('R', handT[1], 0.8); break; }
        case 'wipe': at(-0.15 + Math.sin(tt * 4) * 0.15, 1.3 + Math.cos(tt * 4) * 0.12, 0.55, handT[1]); armIK('R', handT[1], 0.7); break;
        case 'nozzle': at(-0.2, 1.0, 0.45, handT[1]); armIK('R', handT[1], 0.6); break;
        case 'point': armFK('R', 1.45, 0.15, 0.05); break;
        case 'wave': armFK('R', 0.4, 2.4, 0.5 + Math.sin(tt * 7) * 0.35); break;
        case 'beckon': { const k = Math.sin(tt * 2.6); at(-0.35 - k * 0.25, 1.35, 0.35 + k * 0.2, handT[1]); armIK('R', handT[1], 1.0); break; } // guard waving cars through
        case 'umbrella': at(-0.1, 1.42, 0.16, handT[1]); armIK('R', handT[1], 0.9); break;
        case 'tablet': at(0.08, 1.12, 0.3, handT[0]); armIK('L', handT[0]); at(-0.05, 1.18, 0.32, handT[1]); armIK('R', handT[1]); break;
        case 'selfie': at(-0.28, 1.68, 0.55, handT[1]); armIK('R', handT[1], 0.8); armFK('L', 0.1, 0.5, 0.4); break;
        case 'stick': at(-0.2, 0.92, 0.22 + moveW * Math.sin(phase * Math.PI * 2) * 0.1, handT[1]); armIK('R', handT[1], 0.6); break;
        case 'sit': at(0.14, seat.hip / s + 0.1, 0.32, handT[0]); at(-0.14, seat.hip / s + 0.1, 0.32, handT[1]); armIK('L', handT[0]); armIK('R', handT[1]); break;
        case 'drive': case 'ride': case 'ridePillion': {
          const hs = seat.hands;
          if (hs) { handT[0].set(hs[0][0], hs[0][1], hs[0][2]); handT[1].set(hs[1][0], hs[1][1], hs[1][2]); }
          else if (anim === 'drive') { at(0.17, seat.hip / s + 0.42, 0.42, handT[0]); at(-0.17, seat.hip / s + 0.42, 0.42, handT[1]); }
          else if (anim === 'ridePillion') { at(0.2, seat.hip / s + 0.12, 0.12, handT[0]); at(-0.2, seat.hip / s + 0.12, 0.12, handT[1]); }
          else { at(0.32, seat.hip / s + 0.32, 0.5, handT[0]); at(-0.32, seat.hip / s + 0.32, 0.5, handT[1]); }
          armIK('L', handT[0], 0.8); armIK('R', handT[1], 0.8); break;
        }
        case 'crouch': case 'tyre': at(0.1, 0.45, 0.42, handT[0]); at(-0.12, 0.42, 0.45, handT[1]); armIK('L', handT[0]); armIK('R', handT[1]); break;
        default: break;
      }
      if (U !== 'carryBoth' && U !== 'tray' && U === upper && ['phone', 'call', 'drink', 'umbrella', 'tablet', 'carry', 'selfie'].includes(U) && moveW > 0.1 && U !== 'phone' && U !== 'tablet') {
        // free arm keeps swinging while the other holds something
        armFK('L', -sw * ampA, 0.1, elb);
      }
      applyLocal();
      // root offset for sitting/riding: nothing (callers place the root at the floor/ground)
    },
    dispose() { root.remove(mesh); geo.dispose(); skeleton.dispose(); h.clearProps(); },
  };
  h.update(0.016);
  return h;
}
