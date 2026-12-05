// BUILD KIT shared by PSO Shaheen and the EV hub (owner C6).
//  * createBatcher(): collect geometry per material, merge once -> one draw call per material.
//  * geometry helpers with metre UVs (boxG, rboxG, cylG, tubeAlong, quadXY).
//  * createAtlas(): one canvas atlas for every static sign of an area -> one draw call for all signs.
//  * canvas helpers: trilingual text, icons (bolt, wifi, help, baby, cup, locker, cctv, arrow).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FONTS, genPBR } from '../../engine/textures.js';
import { U } from '../../engine/materials.js';

const _o = new THREE.Object3D();
/** Matrix from position / yaw / pitch / roll / scale. */
export function T(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz, 'YXZ'); _o.scale.set(sx, sy, sz); _o.updateMatrix();
  return _o.matrix.clone();
}

function norm(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g.index ? g.toNonIndexed() : g;
}

export function createBatcher() {
  const buckets = new Map();
  return {
    add(geo, mat, m4) {
      if (!mat) throw new Error('batcher: missing material');
      const g = norm(geo.clone());
      if (m4) g.applyMatrix4(m4);
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(g);
      return g;
    },
    count: () => buckets.size,
    flush(parent, { cast = true, receive = true, name = 'batch', noShadow = [] } = {}) {
      const out = [];
      for (const [mat, list] of buckets) {
        const merged = mergeGeometries(list, false);
        for (const g of list) g.dispose();
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, mat);
        m.name = `${name}:${mat.name || 'mat'}`;
        m.castShadow = cast && !mat.transparent && !noShadow.includes(mat); m.receiveShadow = receive;
        m.matrixAutoUpdate = false; m.updateMatrix();
        parent.add(m); out.push(m);
      }
      buckets.clear();
      return out;
    },
  };
}

/** Box centred at origin with metre UVs on every face. */
export function boxG(w, h, d, tile = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [a, b] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, uv.getX(i) * a / tile, uv.getY(i) * b / tile);
  }
  return g;
}
/** Axis-aligned box from corners (world). */
export function boxAt(x0, y0, z0, x1, y1, z1, tile = 1) {
  const g = boxG(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), tile);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g;
}
/** Rounded box: rounded rect (w x h) in XY extruded d along Z, centred. */
export function rboxG(w, h, d, r = 0.05, bevel = 0.012) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}
export function cylG(rt, rb, h, seg = 16, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * Math.max(rt, rb), uv.getY(i) * h);
  return g;
}
/** Cylinder between two points (rods, struts, tubes). */
export function rodBetween(a, b, r, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const L = A.distanceTo(B); const g = cylG(r, r, L, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
/** Plane in XY facing +Z (w x h), centred. */
export function quadXY(w, h) { return new THREE.PlaneGeometry(w, h); }
/** Flat decal rectangle on the ground (y), metre UVs. */
export function groundRect(x0, z0, x1, z1, y = 0.004) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
  return g;
}

/* ---------------- sign atlas ---------------- */
/**
 * createAtlas(w,h): add(pxW, pxH, draw(g,W,H)) -> region; quad(region, w, h) -> PlaneGeometry (facing +Z)
 * with UVs into the region. materials(): { lit, painted } share one CanvasTexture.
 */
export function createAtlas(W = 2048, H = 2048, name = 'atlas') {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  let x = 0, y = 0, rowH = 0; const pad = 6;
  let tex = null, mats = null;
  const A = {
    canvas: c,
    add(pw, ph, draw) {
      if (x + pw > W) { x = 0; y += rowH + pad; rowH = 0; }
      if (y + ph > H) throw new Error(`${name}: atlas full`);
      const r = { x, y, w: pw, h: ph, u0: (x + 0.5) / W, u1: (x + pw - 0.5) / W, v1: 1 - (y + 0.5) / H, v0: 1 - (y + ph - 0.5) / H };
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, pw, ph); g.clip(); draw(g, pw, ph); g.restore();
      // bleed the border pixels into the padding (mip safety)
      x += pw + pad; rowH = Math.max(rowH, ph);
      return r;
    },
    quad(r, w, h) {
      const q = new THREE.PlaneGeometry(w, h); const uv = q.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
      return q;
    },
    texture() {
      if (!tex) { tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; }
      return tex;
    },
    materials() {
      if (mats) return mats;
      const t = A.texture();
      const lit = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.05 });
      lit.name = `${name}-lit`; lit.userData.night = [0.22, 1.05];
      const painted = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2 });
      painted.name = `${name}-painted`;
      const decal = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      decal.name = `${name}-decal`;
      mats = { lit, painted, decal };
      return mats;
    },
    dispose() { tex?.dispose(); if (mats) for (const m of Object.values(mats)) m.dispose(); },
  };
  return A;
}

/** Glow materials that brighten at night: register [material, dayIntensity, nightIntensity]. */
export function nightGlow(ctx, list, name) {
  ctx.addSystem(name, () => {
    const n = U.uNight.value;
    for (const [m, d, k] of list) m.emissiveIntensity = d + (k - d) * n;
  }, { hz: 4 });
}

/* ---------------- canvas helpers ---------------- */
export const F = FONTS;
export function font(g, size, weight = 700, fam = F.latin, italic = false) { g.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${fam}`; }
export function text(g, s, x, y, { size = 40, weight = 700, color = '#fff', align = 'center', fam = F.latin, maxW, base = 'middle', italic = false, rtl = false, track = 0 } = {}) {
  font(g, size, weight, fam, italic); g.fillStyle = color; g.textAlign = align; g.textBaseline = base; g.direction = rtl ? 'rtl' : 'ltr';
  if (track && 'letterSpacing' in g) g.letterSpacing = `${track}px`;
  if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
  if (track && 'letterSpacing' in g) g.letterSpacing = '0px';
  g.direction = 'ltr';
}
export const ur = (g, s, x, y, o = {}) => text(g, s, x, y, { fam: F.nastaliq, weight: 400, rtl: true, ...o });
export const sd = (g, s, x, y, o = {}) => text(g, s, x, y, { fam: F.naskh, weight: 700, rtl: true, ...o });
export function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/** Simple vector icons, centred at (x,y), size s. */
export function icon(g, kind, x, y, s, color = '#fff') {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  switch (kind) {
    case 'bolt': g.beginPath(); g.moveTo(10, -50); g.lineTo(-30, 8); g.lineTo(-2, 8); g.lineTo(-12, 50); g.lineTo(30, -10); g.lineTo(2, -10); g.closePath(); g.fill(); break;
    case 'wifi': g.lineWidth = 9; for (const r of [18, 36, 54]) { g.beginPath(); g.arc(0, 28, r, -Math.PI * 0.78, -Math.PI * 0.22); g.stroke(); } g.beginPath(); g.arc(0, 28, 7, 0, 7); g.fill(); break;
    case 'help': g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); g.font = '800 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 4); break;
    case 'cup': g.lineWidth = 8; g.beginPath(); g.moveTo(-32, -18); g.lineTo(-26, 34); g.lineTo(18, 34); g.lineTo(24, -18); g.closePath(); g.fill(); g.beginPath(); g.arc(30, 4, 14, -Math.PI / 2, Math.PI / 2); g.stroke();
      g.globalAlpha = 0.8; g.lineWidth = 5; for (const dx of [-14, 0, 14]) { g.beginPath(); g.moveTo(dx - 4, -30); g.quadraticCurveTo(dx + 6, -40, dx - 2, -50); g.stroke(); } break;
    case 'baby': g.beginPath(); g.arc(-12, -26, 16, 0, 7); g.fill(); g.beginPath(); g.ellipse(4, 16, 30, 22, 0, 0, 7); g.fill(); g.beginPath(); g.arc(22, -20, 10, 0, 7); g.fill(); break;
    case 'woman': g.beginPath(); g.arc(0, -36, 13, 0, 7); g.fill(); g.beginPath(); g.moveTo(-8, -20); g.lineTo(8, -20); g.lineTo(26, 26); g.lineTo(-26, 26); g.closePath(); g.fill(); g.fillRect(-13, 26, 8, 26); g.fillRect(5, 26, 8, 26); break;
    case 'locker': g.lineWidth = 6; g.strokeRect(-34, -44, 68, 88); g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.stroke(); g.fillRect(14, -26, 8, 8); g.fillRect(14, 18, 8, 8); break;
    case 'cctv': g.save(); g.rotate(0.25); g.fillRect(-40, -14, 60, 26); g.fillRect(20, -8, 12, 14); g.restore(); g.fillRect(-36, 10, 8, 34); g.fillRect(-48, 40, 32, 6); break;
    case 'arrowR': g.beginPath(); g.moveTo(-40, -10); g.lineTo(10, -10); g.lineTo(10, -32); g.lineTo(44, 0); g.lineTo(10, 32); g.lineTo(10, 10); g.lineTo(-40, 10); g.closePath(); g.fill(); break;
    case 'arrowL': g.rotate(Math.PI); icon(g, 'arrowR', 0, 0, 100, color); break;
    case 'arrowU': g.rotate(-Math.PI / 2); icon(g, 'arrowR', 0, 0, 100, color); break;
    case 'car': g.beginPath(); g.moveTo(-46, 14); g.lineTo(-40, -6); g.lineTo(-22, -10); g.lineTo(-10, -28); g.lineTo(20, -28); g.lineTo(34, -10); g.lineTo(46, -4); g.lineTo(46, 14); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(-24, 16, 12, 0, 7); g.arc(26, 16, 12, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(-24, 16, 8, 0, 7); g.fill(); g.beginPath(); g.arc(26, 16, 8, 0, 7); g.fill(); break;
    case 'plug': g.fillRect(-18, -10, 36, 40); g.fillRect(-12, -36, 7, 26); g.fillRect(5, -36, 7, 26); g.fillRect(-4, 30, 8, 22); break;
    case 'scooter': g.lineWidth = 8; g.beginPath(); g.arc(-30, 26, 14, 0, 7); g.stroke(); g.beginPath(); g.arc(32, 26, 14, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-30, 26); g.lineTo(-10, 10); g.lineTo(24, 10); g.lineTo(32, 26); g.stroke(); g.beginPath(); g.moveTo(24, 10); g.lineTo(18, -34); g.lineTo(30, -34); g.stroke(); g.fillRect(-24, -6, 30, 12); break;
    case 'shield': g.beginPath(); g.moveTo(0, -46); g.lineTo(38, -32); g.quadraticCurveTo(36, 20, 0, 46); g.quadraticCurveTo(-36, 20, -38, -32); g.closePath(); g.fill(); break;
    case 'book': g.fillRect(-40, -30, 36, 60); g.fillRect(4, -30, 36, 60); break;
    default: break;
  }
  g.restore();
}

/** Falcon-wing swoosh mark (the Shaheen emblem), drawn in a box. */
export function drawFalcon(g, x, y, w, h, color = '#F0538A', accent = '#E8C46A') {
  g.save(); g.translate(x, y); g.scale(w / 200, h / 120);
  g.fillStyle = color;
  // three swept feathers forming a wing, a crescent below
  for (let i = 0; i < 3; i++) {
    g.beginPath(); const o = i * 16;
    g.moveTo(20 + o, 92 - o * 0.6); g.bezierCurveTo(70 + o, 40 - o, 140 + o * 0.5, 14 - o * 0.4, 196, 6 + o * 0.9);
    g.bezierCurveTo(150 + o * 0.4, 30 + o * 0.6, 96 + o, 66 - o * 0.2, 34 + o, 100 - o * 0.5); g.closePath(); g.fill();
  }
  g.fillStyle = accent; g.beginPath(); g.arc(60, 76, 40, Math.PI * 0.62, Math.PI * 1.55); g.arc(70, 70, 34, Math.PI * 1.5, Math.PI * 0.66, true); g.closePath(); g.fill();
  g.restore();
}

/** A seeded little QR-like pattern (decorative "scan to pay" tile; not a real code). */
export function qrPattern(g, x, y, s, rng, dark = '#0e0e10', light = '#fff') {
  const n = 21, c = s / n; g.fillStyle = light; g.fillRect(x - c, y - c, s + 2 * c, s + 2 * c); g.fillStyle = dark;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const finder = (i < 7 && j < 7) || (i > 13 && j < 7) || (i < 7 && j > 13);
    if (finder) { const a = i % 14, b = j % 14; const ring = Math.max(Math.abs(a - 3), Math.abs(b - 3)); if (ring !== 2) g.fillRect(x + i * c, y + j * c, c + 0.5, c + 0.5); }
    else if (rng() > 0.52) g.fillRect(x + i * c, y + j * c, c + 0.5, c + 0.5);
  }
}

/** Standard footer for any screen that shows simulated values. */
export function simTag(g, W, H, extra = '') {
  const s = Math.max(12, H * 0.045);
  text(g, `SIMULATED${extra ? ' · ' + extra : ''}`, W - s * 0.6, H - s * 0.9, { size: s, weight: 800, color: '#FFD520', align: 'right' });
}

/** Solar module texture: 6 x 10 mono cells with busbars on a light backsheet (shared by both areas). */
let _pv = null;
export function pvTexture() {
  if (_pv) return _pv;
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#dfe3e6'; g.fillRect(0, 0, 256, 512);
  const cw = 256 / 6, ch = 512 / 10;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) {
    const x = i * cw + 2, y = j * ch + 2, w = cw - 4, h = ch - 4;
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#16243a'); gr.addColorStop(1, '#0d1626');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(200,210,220,.55)'; for (const f of [0.25, 0.5, 0.75]) g.fillRect(x + w * f, y, 1, h);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, y, w, 1);
  }
  _pv = new THREE.CanvasTexture(c); _pv.colorSpace = THREE.SRGBColorSpace; _pv.anisotropy = 8; return _pv;
}

/**
 * Terrazzo floor PBR set (map / normal / roughness) via the shared genPBR, flecked in the given palette.
 * key must be unique per palette. Polished: low roughness on the matrix, chips a touch rougher.
 */
export function terrazzo(key, base, chips, size = 256) {
  const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const cell = 14, flecks = [];
  for (let cy = 0; cy < size / cell; cy++) for (let cx = 0; cx < size / cell; cx++) {
    const k = cy * 97 + cx;
    for (let m = 0; m < 2; m++) flecks.push({ x: (cx + rnd(k * 3 + m)) * cell, y: (cy + rnd(k * 7 + m + 1)) * cell, r: 1.2 + rnd(k * 11 + m) * 3.6, c: chips[Math.floor(rnd(k * 13 + m) * chips.length)] });
  }
  const grid = new Map();
  for (const f of flecks) { const gk = `${Math.floor(f.x / cell)},${Math.floor(f.y / cell)}`; if (!grid.has(gk)) grid.set(gk, []); grid.get(gk).push(f); }
  return genPBR(key, size, (u, v, x, y) => {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = grid.get(`${(gx + a + size / cell) % (size / cell)},${(gy + b + size / cell) % (size / cell)}`); if (!l) continue;
      for (const f of l) {
        let dx = Math.abs(x - f.x); dx = Math.min(dx, size - dx); let dy = Math.abs(y - f.y); dy = Math.min(dy, size - dy);
        if (dx * dx + dy * dy < f.r * f.r) return [f.c[0], f.c[1], f.c[2], 0.55, 0.32, 0];
      }
    }
    const n = rnd(x * 0.37 + y * 13.1) * 6;
    return [base[0] - n, base[1] - n, base[2] - n, 0.5, 0.16, 0];
  }, { normalStrength: 0.8 });
}
