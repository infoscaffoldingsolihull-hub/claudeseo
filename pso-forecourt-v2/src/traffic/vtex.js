// VEHICLE TEXTURES — canvas-drawn liveries shared by every vehicle instance:
// road dust gradient, Sindh-style invented plates (atlas pages), respectful
// hand-painted truck art, the PSO tanker livery (official roundel via drawLogo),
// bus / ambulance / rickshaw / water-tanker liveries. All seeded, all cached.
import * as THREE from 'three';
import { canvasTexture, mkCanvas, FONTS } from '../engine/textures.js';
import { drawLogo } from '../ui/brandassets.js';
import { BRAND } from '../engine/materials.js';

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

/** Deterministic tiny PRNG for texture art (pure function of a seed). */
function prng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Paint grime: white at the top, road dust and splash marks towards the sills. u = along length, v = height. */
export function dirtTexture() {
  return once('dirt', () => {
    const c = mkCanvas(256, 256), g = c.getContext('2d'), r = prng(77);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    // canvas y=0 is the TOP of the texture; flipY puts v=1 at the top.
    const grd = g.createLinearGradient(0, 256, 0, 120);
    grd.addColorStop(0, 'rgba(120,104,84,0.85)'); grd.addColorStop(0.25, 'rgba(150,132,108,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { // splash speckles near the bottom
      const y = 256 - Math.pow(r(), 2.2) * 120, x = r() * 256, a = 0.1 + r() * 0.25;
      g.fillStyle = `rgba(${110 + r() * 30},${96 + r() * 20},${80},${a})`; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
    }
    for (let i = 0; i < 40; i++) { // dust streaks
      const x = r() * 256; g.strokeStyle = `rgba(140,124,100,${0.05 + r() * 0.08})`; g.lineWidth = 1 + r() * 3;
      g.beginPath(); g.moveTo(x, 150 + r() * 40); g.lineTo(x + (r() - 0.5) * 6, 256); g.stroke();
    }
    const t = canvasTexture(c, { repeat: [1, 1] }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}

/* ---------------- plates: atlas pages of 4 x 16 plates (256 x 64 each) ---------------- */
const PW = 256, PH = 64, COLS = 4, ROWS = 16;
const pages = [];
function newPage() {
  const c = mkCanvas(PW * COLS, PH * ROWS);
  const tex = canvasTexture(c, { repeat: [1, 1] }); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -1 });
  mat.name = 'plate-atlas';
  const p = { c, g: c.getContext('2d'), tex, mat, free: Array.from({ length: COLS * ROWS }, (_, i) => i) };
  pages.push(p); return p;
}
function drawAjrakStrip(g, x, y, w, h) {
  g.fillStyle = '#7a1420'; g.fillRect(x, y, w, h);
  g.fillStyle = '#10204a';
  for (let j = 0; j < h; j += 10) for (let i = 0; i < w; i += 10) { if (((i + j) / 10) % 2 === 0) g.fillRect(x + i + 2, y + j + 2, 6, 6); }
  g.fillStyle = '#f2ead8';
  for (let j = 5; j < h; j += 10) for (let i = 5; i < w; i += 10) { g.beginPath(); g.arc(x + i, y + j, 1.6, 0, 7); g.fill(); }
}
/** Allocate a plate slot, draw it, return { mat, uv:[u0,v0,u1,v1], release() }. kind: 'car'|'moto'|'commercial'|'gov' */
export function allocPlate(text, year, kind = 'car') {
  let p = pages.find((q) => q.free.length) || newPage();
  const slot = p.free.shift();
  const col = slot % COLS, row = Math.floor(slot / COLS);
  const x = col * PW, y = row * PH, g = p.g;
  const commercial = kind === 'commercial';
  g.fillStyle = commercial ? '#f6d21c' : '#f4f4ee'; g.fillRect(x, y, PW, PH);
  g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, PW - 4, PH - 4);
  drawAjrakStrip(g, x + 5, y + 5, 40, PH - 10);
  g.fillStyle = '#fff'; g.font = `700 9px ${FONTS.latin}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(x + 25, y + PH / 2); g.rotate(-Math.PI / 2); g.fillText('SINDH', 0, 0); g.restore();
  g.fillStyle = '#111'; g.font = `800 34px ${FONTS.latin}`; g.textAlign = 'center';
  g.fillText(text, x + 150, y + 30, 190);
  g.font = `600 11px ${FONTS.latin}`; g.fillText(`${year} · SIMULATED`, x + 150, y + 53);
  p.tex.needsUpdate = true;
  const u0 = x / (PW * COLS), u1 = (x + PW) / (PW * COLS);
  const v1 = 1 - y / (PH * ROWS), v0 = 1 - (y + PH) / (PH * ROWS);
  return { mat: p.mat, uv: [u0 + 0.002, v0 + 0.002, u1 - 0.002, v1 - 0.002], release: () => { if (!p.free.includes(slot)) p.free.push(slot); } };
}

/* ---------------- truck art (respectful, procedural, hand-painted look) ---------------- */
const TA = ['#e8262c', '#ffd21f', '#1aa34a', '#1565c0', '#ff7a00', '#e91e8c', '#12b5c9', '#ffffff', '#6a1b9a'];
function flower(g, x, y, r, petals, c1, c2) {
  g.fillStyle = c1;
  for (let i = 0; i < petals; i++) { const a = i / petals * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, r * 0.22, a, 0, 7); g.fill(); }
  g.fillStyle = c2; g.beginPath(); g.arc(x, y, r * 0.28, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(x - r * 0.08, y - r * 0.08, r * 0.08, 0, 7); g.fill();
}
function peacockEye(g, x, y, s) {
  const cols = ['#0b5', '#16c', '#fd2', '#0a3d8f'];
  cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s * (1 - i * 0.22), s * 1.4 * (1 - i * 0.22), 0, 0, 7); g.fill(); });
}
function borderBand(g, x, y, w, h, r) {
  g.fillStyle = '#1a1a40'; g.fillRect(x, y, w, h);
  const n = Math.max(4, Math.floor(w / h));
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * w / n; const c = TA[(i * 3 + Math.floor(r() * 2)) % TA.length];
    g.fillStyle = c; g.beginPath(); g.moveTo(cx - w / n / 2 + 2, y + h - 2); g.lineTo(cx, y + 2); g.lineTo(cx + w / n / 2 - 2, y + h - 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, y + h * 0.62, h * 0.12, 0, 7); g.fill();
  }
}
function chamakPatti(g, x, y, w, h, r) { // reflective mosaic tape
  for (let j = 0; j < h; j += 8) for (let i = 0; i < w; i += 8) {
    const c = TA[Math.floor(r() * TA.length)]; g.fillStyle = c; g.fillRect(x + i, y + j, 7, 7);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + i, y + j, 3, 3);
  }
}
function scene(g, x, y, w, h, r) { // a painted landscape panel: river, mountains, sun, a boat
  const sky = g.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#2a7de1'); sky.addColorStop(0.6, '#ffd27a'); sky.addColorStop(1, '#f08a2b');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(x + w * 0.75, y + h * 0.4, h * 0.14, 0, 7); g.fill();
  g.fillStyle = '#2c5b3a'; g.beginPath(); g.moveTo(x, y + h * 0.7); for (let i = 0; i <= 6; i++) g.lineTo(x + i * w / 6, y + h * (0.4 + r() * 0.25)); g.lineTo(x + w, y + h * 0.7); g.fill();
  g.fillStyle = '#1c7fc2'; g.fillRect(x, y + h * 0.7, w, h * 0.3);
  g.fillStyle = '#5a3418'; g.beginPath(); g.moveTo(x + w * 0.25, y + h * 0.78); g.lineTo(x + w * 0.45, y + h * 0.78); g.lineTo(x + w * 0.42, y + h * 0.86); g.lineTo(x + w * 0.28, y + h * 0.86); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * 0.35, y + h * 0.78); g.lineTo(x + w * 0.35, y + h * 0.58); g.stroke();
  g.fillStyle = '#fafafa'; g.beginPath(); g.moveTo(x + w * 0.35, y + h * 0.58); g.lineTo(x + w * 0.43, y + h * 0.74); g.lineTo(x + w * 0.35, y + h * 0.74); g.fill();
  g.strokeStyle = '#ffd21f'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
}
/** Truck-art atlas 1024x1024: [0..512)x[0..512) side panel A, [512..1024) side B, bottom half: rear panel, cab crown, doors. */
export function truckArtTexture(seed = 5) {
  return once('truckart' + seed, () => {
    const c = mkCanvas(1024, 1024), g = c.getContext('2d'), r = prng(seed);
    // side panels (top half, two variants): bands of flowers, peacock eyes, chamak patti, a landscape
    for (const ox of [0, 512]) {
      g.fillStyle = ox ? '#0f6b3a' : '#b0141e'; g.fillRect(ox, 0, 512, 512);
      borderBand(g, ox, 0, 512, 40, r); borderBand(g, ox, 472, 512, 40, r);
      chamakPatti(g, ox, 44, 512, 24, r);
      scene(g, ox + 20, 80, 230, 170, r);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) flower(g, ox + 300 + i * 70, 120 + j * 90, 30, 8, TA[(i + j * 2 + (ox ? 3 : 0)) % TA.length], '#ffd21f');
      for (let i = 0; i < 7; i++) peacockEye(g, ox + 36 + i * 72, 310, 18);
      chamakPatti(g, ox, 350, 512, 24, r);
      for (let i = 0; i < 9; i++) flower(g, ox + 28 + i * 56, 420, 22, 6, TA[(i * 2 + 1) % TA.length], '#fff');
    }
    // rear panel (bottom-left 512x512)
    g.fillStyle = '#152c6b'; g.fillRect(0, 512, 512, 512);
    borderBand(g, 0, 512, 512, 46, r);
    scene(g, 40, 580, 432, 200, r);
    for (let i = 0; i < 6; i++) flower(g, 48 + i * 83, 820, 30, 10, TA[i % TA.length], '#ffd21f');
    g.fillStyle = '#ffd21f'; g.font = `700 44px ${FONTS.nastaliq}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText('پھر ملیں گے', 256, 900); // "see you again"
    g.direction = 'ltr'; g.font = `800 24px ${FONTS.latin}`; g.fillStyle = '#fff'; g.fillText('USE DIPPER AT NIGHT', 256, 950);
    chamakPatti(g, 0, 976, 512, 48, r);
    // cab crown + doors (bottom-right 512x512)
    g.fillStyle = '#e8b21f'; g.fillRect(512, 512, 512, 256);
    for (let i = 0; i < 5; i++) peacockEye(g, 560 + i * 100, 600, 26);
    borderBand(g, 512, 690, 512, 40, r); chamakPatti(g, 512, 730, 512, 38, r);
    g.fillStyle = '#0e5e8a'; g.fillRect(512, 768, 512, 256);
    for (let i = 0; i < 4; i++) flower(g, 580 + i * 120, 840, 40, 12, TA[(i + 4) % TA.length], '#fff');
    borderBand(g, 512, 900, 512, 40, r);
    for (let i = 0; i < 8; i++) { g.fillStyle = TA[i % TA.length]; g.beginPath(); g.arc(544 + i * 64, 975, 22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(544 + i * 64, 975, 8, 0, 7); g.fill(); }
    return canvasTexture(c);
  });
}

/** PSO tanker tank wrap (u around the barrel length, v around circumference). */
export function psoTankerTexture() {
  return once('psotanker', () => {
    const c = mkCanvas(2048, 512), g = c.getContext('2d');
    g.fillStyle = '#f4f6f4'; g.fillRect(0, 0, 2048, 512);
    // bands: blue + green along the lower belt of both sides (v ~ 0.62..0.72 is the side at mid-height)
    const band = (y, h, col) => { g.fillStyle = col; g.fillRect(0, y, 2048, h); };
    band(300, 34, BRAND.psoBlue); band(336, 18, BRAND.psoGreen);
    band(44, 34, BRAND.psoBlue); band(80, 18, BRAND.psoGreen);
    // logos and lettering on both sides (side A around v=0.75 region drawn mirrored-safe: we draw upright twice)
    for (const [yy, flip] of [[160, false], [400, true]]) {
      g.save();
      if (flip) { g.translate(2048, yy); g.rotate(Math.PI); } else g.translate(0, yy);
      drawLogo(g, 'roundel', 160, -70, 140, 140);
      g.fillStyle = BRAND.psoBlue; g.font = `800 64px ${FONTS.latin}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('PAKISTAN STATE OIL', 330, -8);
      g.fillStyle = BRAND.psoGreen; g.font = `700 30px ${FONTS.latin}`; g.fillText('Bulk fuel delivery · Hyderabad depot', 334, 44);
      drawLogo(g, 'roundel', 1660, -70, 140, 140);
      // hazard placards
      g.fillStyle = '#f26b1d'; g.fillRect(1180, -60, 180, 110); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(1180, -60, 180, 110); g.beginPath(); g.moveTo(1180, -5); g.lineTo(1360, -5); g.stroke();
      g.fillStyle = '#111'; g.font = `800 40px ${FONTS.latin}`; g.textAlign = 'center'; g.fillText('33', 1270, -32); g.fillText('1203', 1270, 24);
      g.save(); g.translate(1460, -5); g.rotate(Math.PI / 4); g.fillStyle = '#d7231f'; g.fillRect(-48, -48, 96, 96); g.restore();
      g.fillStyle = '#fff'; g.font = `800 15px ${FONTS.latin}`; g.fillText('FLAMMABLE', 1460, 18);
      g.fillStyle = '#d7231f'; g.font = `700 32px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText('آتش گیر', 1560, -42); g.direction = 'ltr';
      g.restore();
    }
    return canvasTexture(c);
  });
}

/** Generic body-side livery strip for buses, minibuses, ambulance, water tanker. */
export function liveryTexture(kind) {
  return once('livery-' + kind, () => {
    const c = mkCanvas(1024, 256), g = c.getContext('2d'), r = prng(kind.length * 31);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 256);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'ambulance') {
      g.fillStyle = '#d7231f'; g.fillRect(0, 150, 1024, 40); g.fillStyle = '#1aa34a'; g.fillRect(0, 192, 1024, 14);
      g.fillStyle = '#d7231f'; g.font = `800 72px ${FONTS.latin}`; g.fillText('AMBULANCE', 512, 70);
      g.font = `700 40px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText('ایمبولینس · ايمبولينس', 512, 125); g.direction = 'ltr';
      g.fillStyle = '#fff'; g.font = `700 26px ${FONTS.latin}`; g.fillText('SHIFA CARE · Hyderabad', 512, 170);
      g.fillStyle = '#d7231f'; g.fillRect(70, 40, 24, 70); g.fillRect(47, 63, 70, 24); g.fillRect(930, 40, 24, 70); g.fillRect(907, 63, 70, 24);
    } else if (kind === 'water') {
      g.fillStyle = '#1d6fd1'; g.fillRect(0, 0, 1024, 256);
      g.fillStyle = '#fff'; g.font = `800 60px ${FONTS.latin}`; g.fillText('WATER SUPPLY', 380, 90);
      g.font = `700 48px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText('پینے کا پانی · پيئڻ جو پاڻي', 380, 170); g.direction = 'ltr';
      g.font = `700 26px ${FONTS.latin}`; g.fillText('Mehran Water Tankers · Latifabad', 800, 210);
    } else { // bus / minibus: bright Hyderabad stripes and route board text
      const cols = kind === 'bus' ? ['#f7c51b', '#e8262c', '#1565c0'] : ['#1aa34a', '#f7c51b', '#e8262c'];
      g.fillStyle = cols[0]; g.fillRect(0, 140, 1024, 50); g.fillStyle = cols[1]; g.fillRect(0, 190, 1024, 20); g.fillStyle = cols[2]; g.fillRect(0, 210, 1024, 12);
      for (let i = 0; i < 40; i++) { g.fillStyle = TA[Math.floor(r() * TA.length)]; g.beginPath(); g.arc(i * 26 + 13, 232, 7, 0, 7); g.fill(); }
      g.fillStyle = '#163a7a'; g.font = `800 40px ${FONTS.latin}`;
      g.fillText(kind === 'bus' ? 'QASIMABAD — LATIFABAD — SADDAR' : 'HALA NAKA — AUTOBAHN — KOHSAR', 512, 60);
      g.font = `700 36px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText(kind === 'bus' ? 'قاسم آباد · لطیف آباد · صدر' : 'ہالا ناکہ · آٹوبھان · کوہسار', 512, 110); g.direction = 'ltr';
    }
    return canvasTexture(c);
  });
}

/** Rickshaw / chingchi canopy fabric with fringe pattern. */
export function canopyTexture(kind) {
  return once('canopy-' + kind, () => {
    const c = mkCanvas(256, 128), g = c.getContext('2d'), r = prng(kind === 'chingchi' ? 9 : 4);
    g.fillStyle = kind === 'chingchi' ? '#7a1420' : '#1b1b1b'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 16; i++) { g.fillStyle = TA[Math.floor(r() * TA.length)]; g.fillRect(i * 16, 104, 14, 24); }
    for (let i = 0; i < 8; i++) flower(g, 16 + i * 32, 90, 9, 6, TA[(i * 2) % TA.length], '#fff');
    return canvasTexture(c);
  });
}

/** Radial gradient for the headlight pool on the road (additive). */
export function lightPoolTexture() {
  return once('lightpool', () => {
    const c = mkCanvas(128, 256), g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 250, 4, 64, 150, 120);
    grd.addColorStop(0, 'rgba(255,240,210,0.9)'); grd.addColorStop(0.5, 'rgba(255,230,190,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 256);
    const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}
