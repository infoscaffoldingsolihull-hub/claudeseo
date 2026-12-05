// PSO BAGH STRUCTURES — wall, hedge and the lantern-lit gate arch, flagstone
// walk and pond loop with brick edging, the pony-ring track and rail, pond rim,
// deck, falls rocks and a two-tier fountain, the petting-corner fence, the
// walk-in aviary, play corner, picnic lawn, sundial, the banyan's chabutra,
// kachnar tunnel hoops, bougainvillea arches, pony stable, benches and
// trilingual signs. Everything is merged per material (a few
// dozen draw calls) and every wall/fence/edge has a collider.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { materials, std, emissive } from '../../engine/materials.js';
import { mkCanvas, canvasTexture, FONTS, TEX } from '../../engine/textures.js';
import { rectGeo, boxGeo } from '../ground.js';
import { SITE } from '../../site/plan.js';
import {
  PARK, WALL, WATER_Y, DECK, ROCKS, FOUNTAIN, ENCLOSURES, PLAYGROUND, PICNIC, SUNDIAL, TUNNEL, STABLE, RING, BANYAN, CHABUTRA,
  GATE_PLAZA, WALK, POND_LOOP, PATHS, BENCHES, ARCHES, lakePoint, inRect,
} from './layout.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Material buckets → one merged mesh per material. */
function buckets() {
  const b = new Map();
  return {
    add(mat, geo) { if (!b.has(mat)) b.set(mat, []); b.get(mat).push(geo.index ? geo.toNonIndexed() : geo); if (geo.index) geo.dispose(); },
    build(group, { cast = true, receive = true } = {}) {
      const out = [];
      for (const [mat, list] of b) {
        // normalise attribute sets (position, normal, uv)
        for (const g of list) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); }
        const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = receive; m.name = 'park-' + (mat.name || 'mat');
        list.forEach((g) => g.dispose()); group.add(m); out.push(m);
      }
      b.clear(); return out;
    },
  };
}
function tube(a, b, r0, r1 = r0, seg = 8) { const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); const g = new THREE.CylinderGeometry(r1, r0, L, seg); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z); return g; }
function box(cx, cy, cz, sx, sy, sz, yaw = 0, tile = 1) { const g = boxGeo(-sx / 2, -sy / 2, -sz / 2, sx / 2, sy / 2, sz / 2, tile); if (yaw) g.rotateY(yaw); g.translate(cx, cy, cz); return g; }
/** Flat ribbon along a polyline at height y with world-metre UVs. */
function ribbon(pts, w, y, tile = 2, closed = false) {
  const P = [], I = [], UV = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    let dx, dz;
    if (!closed && i === 0) { dx = c[0] - b[0]; dz = c[1] - b[1]; } else if (!closed && i === n - 1) { dx = b[0] - a[0]; dz = b[1] - a[1]; } else { dx = c[0] - a[0]; dz = c[1] - a[1]; }
    const l = Math.hypot(dx, dz) || 1; const nx = -dz / l * w / 2, nz = dx / l * w / 2;
    P.push(b[0] + nx, y, b[1] + nz, b[0] - nx, y, b[1] - nz);
    UV.push((b[0] + nx) / tile, (b[1] + nz) / tile, (b[0] - nx) / tile, (b[1] - nz) / tile);
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) { const j = (i + 1) % n; I.push(i * 2, j * 2, i * 2 + 1, i * 2 + 1, j * 2, j * 2 + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  g.computeVertexNormals();
  // make sure the ribbon faces up
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); g.computeVertexNormals(); }
  return g;
}
/** Pointed (Mughal) arch frame: outer rectangle with a pointed opening, extruded depth d. */
function archGeo(w, h, spring, t, d) {
  const s = new THREE.Shape(); s.moveTo(-w / 2 - t, 0); s.lineTo(w / 2 + t, 0); s.lineTo(w / 2 + t, h); s.lineTo(-w / 2 - t, h); s.closePath();
  const hole = new THREE.Path(); hole.moveTo(-w / 2, 0); hole.lineTo(-w / 2, spring);
  const apex = h - t * 0.9; hole.quadraticCurveTo(-w / 2, apex - (apex - spring) * 0.25, 0, apex); hole.quadraticCurveTo(w / 2, apex - (apex - spring) * 0.25, w / 2, spring); hole.lineTo(w / 2, 0); hole.closePath();
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -d / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.8, uv.getY(i) * 0.8);
  return g;
}

/* ---------------- textures */
function hedgeTex() {
  const c = mkCanvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#2c4a1e'; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256; g.fillStyle = `hsl(${88 + r() * 30},${35 + r() * 25}%,${16 + r() * 22}%)`; g.beginPath(); g.ellipse(x, y, 3 + r() * 3, 1.5 + r() * 2, r() * 3, 0, Math.PI * 2); g.fill(); }
  return canvasTexture(c, { repeat: [1, 1] });
}
function netTex() {
  const c = mkCanvas(64, 64), g = c.getContext('2d'); g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(40,44,46,0.95)'; g.lineWidth = 2.2;
  for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  const t = canvasTexture(c); return t;
}
function rubberTex() {
  const c = mkCanvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#2f7d5a'; g.fillRect(0, 0, 512, 512);
  const cols = ['#e8b830', '#2b6cb0', '#d8553a', '#3a9a6a'];
  for (let i = 0; i < 7; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.arc(60 + (i * 157) % 400, 70 + (i * 233) % 380, 34 + (i % 3) * 16, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#f0e8d8'; g.lineWidth = 10; g.beginPath(); g.moveTo(40, 470); for (let x = 40; x < 480; x += 20) g.lineTo(x, 470 - Math.sin(x / 40) * 30); g.stroke();
  const img = g.getImageData(0, 0, 512, 512); let s = 3;
  for (let i = 0; i < img.data.length; i += 4) { s = (s * 16807) % 2147483647; const k = (s / 2147483647 - 0.5) * 50; img.data[i] += k; img.data[i + 1] += k; img.data[i + 2] += k; }
  g.putImageData(img, 0, 0);
  return canvasTexture(c);
}
function rilliTex(seed) {
  // Sindhi rilli: appliqué patchwork of squares, triangles and borders
  const c = mkCanvas(256, 256), g = c.getContext('2d');
  const pals = [['#9e1b1b', '#f2e6cc', '#1d3c6e', '#e2a52a', '#1e1e1e'], ['#1d3c6e', '#f2e6cc', '#b8321e', '#2f7d4a', '#e2a52a'], ['#f2e6cc', '#8a1a3a', '#1e1e1e', '#d8762a', '#2a6a8a']][seed % 3];
  g.fillStyle = pals[0]; g.fillRect(0, 0, 256, 256);
  for (let b = 0; b < 3; b++) { g.strokeStyle = pals[(b + 1) % 5]; g.lineWidth = 8; g.strokeRect(8 + b * 14, 8 + b * 14, 240 - b * 28, 240 - b * 28); }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const X = 56 + x * 36, Y = 56 + y * 36; g.fillStyle = pals[(x + y + seed) % 5]; g.fillRect(X, Y, 34, 34);
    g.fillStyle = pals[(x + y + 2) % 5]; g.beginPath(); g.moveTo(X + 17, Y + 3); g.lineTo(X + 31, Y + 17); g.lineTo(X + 17, Y + 31); g.lineTo(X + 3, Y + 17); g.closePath(); g.fill();
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = '#fff'; g.fillRect(20 + (i * 37) % 216, 30 + (i * 53) % 200, 2, 2); }
  return canvasTexture(c);
}
function dialTex() {
  const c = mkCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#b8924a'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4a3518'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#3a2810'; g.font = `700 16px ${FONTS.latin}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  // hour lines for a horizontal dial at latitude 25.4 N: tan(H) = sin(lat) tan(15 h); noon points north (up)
  const lat = 25.39 * Math.PI / 180;
  for (let h = -6; h <= 6; h++) {
    const a = Math.atan(Math.sin(lat) * Math.tan(h * 15 * Math.PI / 180)) + (Math.abs(h) === 6 ? Math.sign(h) * 0 : 0);
    const ang = Math.abs(h) === 6 ? Math.sign(h) * Math.PI / 2 : a;
    const x = Math.sin(ang), y = -Math.cos(ang);
    g.beginPath(); g.moveTo(128 + x * 30, 128 + y * 30); g.lineTo(128 + x * 108, 128 + y * 108); g.stroke();
    const n = 12 + h; g.fillText(String(n > 12 ? n - 12 : n), 128 + x * 118 * 0.86, 128 + y * 118 * 0.86);
  }
  g.font = `400 13px ${FONTS.latin}`; g.fillText('PSO BAGH · 25.39° N', 128, 190);
  return canvasTexture(c);
}
/** Trilingual sign canvas: title (EN), Urdu (Nastaliq), Sindhi (Naskh), body lines EN. */
export function parkSignTexture({ en, ur, sd, body = [], w = 1024, h = 640, bg = '#12509E', accent = '#FFD520' }) {
  const c = mkCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 4; g.strokeRect(24, 30, w - 48, h - 60);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  let y = h * 0.17;
  g.font = `800 ${Math.round(h * 0.11)}px ${FONTS.latin}`; g.fillText(en, w / 2, y, w - 80); y += h * 0.15;
  g.direction = 'rtl'; g.font = `400 ${Math.round(h * 0.085)}px ${FONTS.nastaliq}`; g.fillText(ur, w / 2, y, w - 80); y += h * 0.13;
  g.font = `400 ${Math.round(h * 0.075)}px ${FONTS.naskh}`; g.fillText(sd, w / 2, y, w - 80); y += h * 0.12;
  g.direction = 'ltr'; g.fillStyle = '#dbe7f5'; g.font = `500 ${Math.round(h * 0.045)}px ${FONTS.latin}`;
  for (const l of body) { g.fillText(l, w / 2, y, w - 90); y += h * 0.065; }
  return canvasTexture(c);
}


/**
 * Build all static garden structures. trees: [{x,z,species}], track: [[x,z]...] (pony ring centreline).
 * Returns { group, lanternSpots, stringRuns, benches, signs, flowerSpots, perches, chabutra, swings, ... }
 */
export async function buildStructures(ctx, trees, track) {
  const M = materials();
  const group = new THREE.Group(); group.name = 'park-structures'; ctx.scene.add(group);
  const B = buckets();
  const col = ctx.colliders;
  const rockMat = std({ ...texSet(TEX.concrete(), 1.5), color: 0x9a9080, roughness: 0.95 }); rockMat.name = 'rock';
  const hedgeT = hedgeTex(); hedgeT.repeat.set(0.5, 0.5);
  const hedgeMat = std({ map: hedgeT, roughness: 0.95, color: 0xffffff }); hedgeMat.name = 'hedge';
  const whiteWood = std({ color: 0xe8e4da, roughness: 0.6 }); whiteWood.name = 'whitewood';
  const ironMat = std({ color: 0x1e2224, roughness: 0.45, metalness: 0.6 }); ironMat.name = 'iron';
  const net = netTex(); net.repeat.set(1, 1);
  const netMat = new THREE.MeshStandardMaterial({ map: net, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3, depthWrite: true }); netMat.name = 'aviary-net';
  const rubber = std({ map: rubberTex(), roughness: 0.92, color: 0xffffff }); rubber.name = 'soft-flooring';
  const brass = std({ color: 0xc8a050, roughness: 0.3, metalness: 0.9 }); brass.name = 'brass';
  const bright = { red: std({ color: 0xd8402a, roughness: 0.45 }), yellow: std({ color: 0xf0c030, roughness: 0.45 }), blue: std({ color: 0x2a6ac8, roughness: 0.45 }) };
  const thatch = std({ map: (() => { const c = mkCanvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#9a7a44'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 700; i++) { g.strokeStyle = `rgba(${70 + (i % 9) * 12},${55 + (i % 7) * 9},30,0.7)`; const x = (i * 37) % 128; g.beginPath(); g.moveTo(x, (i * 11) % 128); g.lineTo(x + 3, (i * 11) % 128 + 18); g.stroke(); } return canvasTexture(c); })(), roughness: 1 }); thatch.name = 'thatch';
  const tooClose = (x, z, r = 2) => trees.some((t) => Math.hypot(t.x - x, t.z - z) < r);
  const lanternSpots = [], stringRuns = [], benchSpots = [], signs = [], flowerSpots = [];

  /* ---------- wall (the full plot width), garden-side hedge, gate */
  const wz = WALL.z, gx0 = WALL.gateX - WALL.gateW / 2, gx1 = WALL.gateX + WALL.gateW / 2;
  for (const [a, b] of [[SITE.x0, gx0 - 0.5], [gx1 + 0.5, SITE.x1]]) {
    B.add(M.brick, boxGeo(a, 0, wz - 0.2, b, WALL.h, wz + 0.2, 2.4));
    B.add(M.plaster, boxGeo(a - 0.05, WALL.h, wz - 0.28, b + 0.05, WALL.h + 0.12, wz + 0.28, 1.2));
    col.addBox(a, wz - 0.2, b, wz + 0.2, { y0: 0, y1: WALL.h, tag: 'park-wall' });
    for (let x = a; x <= b; x += 5.8) B.add(M.plaster, boxGeo(x - 0.25, 0, wz - 0.3, x + 0.25, WALL.h + 0.08, wz + 0.3, 1.2));
    // clipped hedge on the garden side
    const h0 = Math.max(a, PARK.x0), h1 = Math.min(b, PARK.x1);
    if (h1 > h0) {
      B.add(hedgeMat, boxGeo(h0, 0, wz + 0.28, h1, 0.95, wz + 0.88, 1.6));
      B.add(hedgeMat, (() => { const g = new THREE.CylinderGeometry(0.3, 0.3, h1 - h0, 8, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.translate((h0 + h1) / 2, 0.95, wz + 0.58); return g; })());
      col.addBox(h0, wz + 0.28, h1, wz + 0.88, { y0: 0, y1: 1.3, tag: 'hedge' });
    }
  }
  // gate piers with Hala-tile panels and the pointed arch
  for (const s of [-1, 1]) {
    const x = WALL.gateX + s * (WALL.gateW / 2 + 0.45);
    B.add(M.plaster, boxGeo(x - 0.45, 0, wz - 0.45, x + 0.45, 3.6, wz + 0.45, 1));
    B.add(M.hala, boxGeo(x - 0.3, 0.6, wz - 0.46, x + 0.3, 2.7, wz + 0.46, 0.6));
    B.add(M.plaster, boxGeo(x - 0.55, 3.6, wz - 0.55, x + 0.55, 3.8, wz + 0.55, 1));
    B.add(M.plaster, (() => { const g = new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 1.4, 1); g.translate(x, 3.8, wz); return g; })());
    B.add(brass, tube(V(x, 4.2, wz), V(x, 4.55, wz), 0.03, 0.005, 6));
    col.addBox(x - 0.45, wz - 0.45, x + 0.45, wz + 0.45, { y0: 0, y1: 3.8, tag: 'park-gate' });
    lanternSpots.push({ x, y: 2.9, z: wz - 0.6, hang: true }, { x, y: 2.9, z: wz + 0.6, hang: true });
    // open iron gate leaves folded back against the hedge
    for (let i = 0; i <= 6; i++) B.add(ironMat, tube(V(x + s * 0.5 + s * i * 0.27, 0.05, wz + 0.98), V(x + s * 0.5 + s * i * 0.27, 1.8 + Math.sin(i / 6 * Math.PI) * 0.22, wz + 1.0), 0.018, 0.018, 5));
    B.add(ironMat, box(x + s * 1.31, 0.3, wz + 0.99, 1.65, 0.05, 0.05)); B.add(ironMat, box(x + s * 1.31, 1.55, wz + 0.99, 1.65, 0.05, 0.05));
  }
  const arch = archGeo(WALL.gateW, 1.5, 0.15, 0.35, 0.7); arch.translate(WALL.gateX, 3.0, wz); B.add(M.plaster, arch);
  const archInlay = archGeo(WALL.gateW - 0.2, 1.3, 0.1, 0.12, 0.74); archInlay.translate(WALL.gateX, 3.05, wz); B.add(M.hala, archInlay);
  const gateSign = parkSignTexture({ en: 'PSO BAGH', ur: 'پی ایس او باغ', sd: 'پي ايس او باغ', body: ['Family garden · Pond · Petting corner'], w: 1024, h: 420 });
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4), std({ map: gateSign, roughness: 0.5, emissive: 0xffffff, emissiveMap: gateSign, emissiveIntensity: 0.12 }));
  gs.position.set(WALL.gateX, 3.15 + 0.7 + 0.95, wz - 0.37); gs.rotation.y = Math.PI; gs.name = 'park-gate-sign'; group.add(gs);
  const gs2 = gs.clone(); gs2.position.z = wz + 0.37; gs2.rotation.y = 0; group.add(gs2);
  B.add(M.plaster, boxGeo(WALL.gateX - 1.85, 4.0, wz - 0.34, WALL.gateX + 1.85, 5.6, wz + 0.34, 1));
  signs.push(gs, gs2);

  /* ---------- paths: gate plaza, the walk, the pond loop, spurs, the pony ring track */
  B.add(M.flagstone, rectGeo(GATE_PLAZA.x0, GATE_PLAZA.z0, GATE_PLAZA.x1, GATE_PLAZA.z1, 0.018, 2.2));
  B.add(M.flagstone, rectGeo(WALK.x0, WALK.z - WALK.w / 2, WALK.x1, WALK.z + WALK.w / 2, 0.016, 2.2));
  B.add(M.flagstone, rectGeo(POND_LOOP.x0, POND_LOOP.z - POND_LOOP.w / 2, POND_LOOP.x1, POND_LOOP.z + POND_LOOP.w / 2, 0.017, 2.2));
  // brick-on-edge borders along the walk and the loop (the classic Pakistani garden edging)
  for (const [x0, x1, z] of [[WALK.x0, WALK.x1, WALK.z - WALK.w / 2], [WALK.x0, WALK.x1, WALK.z + WALK.w / 2], [POND_LOOP.x0, POND_LOOP.x1, POND_LOOP.z - POND_LOOP.w / 2], [POND_LOOP.x0, POND_LOOP.x1, POND_LOOP.z + POND_LOOP.w / 2]]) {
    for (let x = x0; x < x1 - 0.01; x += 6) { const xe = Math.min(x1, x + 6); const g = new THREE.BoxGeometry(xe - x, 0.08, 0.11); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.035 + Math.abs(Math.sin(p.getX(i) * 0.3)) * 0); g.translate((x + xe) / 2, 0, z); B.add(M.brick, g); }
  }
  for (const p of PATHS) B.add(M.flagstone, ribbon(smoothLine(p), 1.4, 0.017, 2.2));
  B.add(M.soil, ribbon(track, RING.w, 0.012, 2.5, true));

  /* ---------- pond: rim stones, edge colliders, deck, falls rocks, fountain */
  const rimStone = (x, z, s, rng) => { const g = new THREE.DodecahedronGeometry(s, 0); g.scale(1.3, 0.55, 1); g.rotateY(rng * 6.28); g.translate(x, WATER_Y + s * 0.12, z); return g; };
  let k = 0;
  for (let a = 0; a < Math.PI * 2; a += 0.045) {
    k++; const [x, z] = lakePoint(a, 0.12 + (k % 3) * 0.08);
    if (inRect(DECK, x, z, 0.25)) continue;
    if (Math.hypot(x - ROCKS.x, z - ROCKS.z) < ROCKS.rz + 0.4) continue;
    B.add(rockMat, rimStone(x, z, 0.22 + ((k * 7) % 5) * 0.035, k * 1.3));
  }
  for (let a = 0; a < Math.PI * 2; a += 0.06) {
    const [x, z] = lakePoint(a, -0.3);
    if (inRect(DECK, x, z, -0.05)) continue;
    col.addCircle(x, z, 0.4, { y0: -1, y1: 0.2, tag: 'lake' });
  }
  // deck: boards on joists, rails on the three water sides
  B.add(M.wood, boxGeo(DECK.x0, DECK.y - 0.08, DECK.z0, DECK.x1, DECK.y, DECK.z1, 1.6));
  for (let x = DECK.x0 + 0.2; x < DECK.x1; x += 1.6) for (const z of [DECK.z0 + 0.15, DECK.z1 - 0.15]) B.add(M.wood, box(x, -0.1, z, 0.14, 0.75, 0.14));
  for (const [x0, z0, x1, z1] of [[DECK.x0 + 2.2, DECK.z0, DECK.x1, DECK.z0], [DECK.x1, DECK.z0, DECK.x1, DECK.z1], [DECK.x1, DECK.z1, DECK.x0 + 2.2, DECK.z1]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    B.add(M.wood, box((x0 + x1) / 2, DECK.y + 0.95, (z0 + z1) / 2, 0.1, 0.08, L, yaw));
    B.add(M.wood, box((x0 + x1) / 2, DECK.y + 0.5, (z0 + z1) / 2, 0.06, 0.06, L, yaw));
    for (let t = 0; t <= 1.001; t += 1 / Math.max(1, Math.round(L / 1.3))) B.add(M.wood, box(x0 + (x1 - x0) * t, DECK.y + 0.48, z0 + (z1 - z0) * t, 0.1, 0.96, 0.1));
  }
  col.addBox(DECK.x1, DECK.z0, DECK.x1 + 0.1, DECK.z1, { y0: -1, y1: 1.3, tag: 'deck-rail' });
  col.addBox(DECK.x0 + 2.2, DECK.z0 - 0.1, DECK.x1, DECK.z0, { y0: -1, y1: 1.3, tag: 'deck-rail' });
  col.addBox(DECK.x0 + 2.2, DECK.z1, DECK.x1, DECK.z1 + 0.1, { y0: -1, y1: 1.3, tag: 'deck-rail' });
  stringRuns.push([[DECK.x0 + 2.2, 2.3, DECK.z0], [DECK.x1, 2.3, DECK.z0]], [[DECK.x0 + 2.2, 2.3, DECK.z1], [DECK.x1, 2.3, DECK.z1]]);
  for (const [x, z] of [[DECK.x0 + 2.2, DECK.z0], [DECK.x1, DECK.z0], [DECK.x0 + 2.2, DECK.z1], [DECK.x1, DECK.z1]]) B.add(M.wood, box(x, DECK.y + 1.15, z, 0.1, 2.3, 0.1));
  // falls: a rock pile in the east tip, the sheet falls west into the pond
  for (let i = 0; i < 20; i++) {
    const a = i * 2.39, r = Math.sqrt((i % 10) / 10);
    const x = ROCKS.x + Math.cos(a) * ROCKS.rx * r * 0.85 + 0.25, z = ROCKS.z + Math.sin(a) * ROCKS.rz * r;
    const h = (1 - r) * 1.2 + 0.15; const s = 0.34 + ((i * 5) % 7) * 0.06;
    const g = new THREE.DodecahedronGeometry(s, 0); g.scale(1.2, 0.9 + (i % 3) * 0.2, 1.1); g.rotateY(i); g.translate(x, h * 0.75, z); B.add(rockMat, g);
  }
  B.add(rockMat, (() => { const g = new THREE.DodecahedronGeometry(0.8, 1); g.scale(1.1, 1.45, 1.5); g.translate(ROCKS.x + 0.55, 0.72, ROCKS.z); return g; })());
  col.addCircle(ROCKS.x + 0.3, ROCKS.z, 1.3, { y1: 1.6, tag: 'rocks' });
  // fountain: a carved stone basin with two tiers (the water sheets are in decor)
  const F = FOUNTAIN;
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  { const g = lathe([[F.r - 0.12, WATER_Y - 0.25], [F.r, WATER_Y - 0.25], [F.r + 0.04, WATER_Y + 0.28], [F.r - 0.04, WATER_Y + 0.34], [F.r - 0.16, WATER_Y + 0.3], [F.r - 0.16, WATER_Y + 0.05]]); g.translate(F.x, 0, F.z); B.add(M.plaster, g); }
  B.add(rockMat, tube(V(F.x, 0, F.z), V(F.x, 0.95, F.z), 0.16, 0.11, 12));
  { const g = lathe([[0.1, 0.92], [0.5, 0.98], [0.62, 1.08], [0.6, 1.12], [0.5, 1.06], [0.08, 1.04]]); g.translate(F.x, 0, F.z); B.add(M.plaster, g); }
  B.add(rockMat, tube(V(F.x, 1.05, F.z), V(F.x, 1.45, F.z), 0.07, 0.05, 10));
  { const g = lathe([[0.05, 1.42], [0.24, 1.47], [0.3, 1.53], [0.28, 1.56], [0.2, 1.51], [0.04, 1.5]]); g.translate(F.x, 0, F.z); B.add(M.plaster, g); }
  B.add(brass, (() => { const g = new THREE.SphereGeometry(0.06, 10, 8); g.translate(F.x, 1.6, F.z); return g; })());

  /* ---------- fences: petting corner (low timber), pony ring (white rail) */
  const fence = (r, kind, gates = []) => {
    const H = kind === 'picket' ? 1.0 : 0.85;
    const mat = kind === 'picket' ? whiteWood : M.wood;
    const sides = [['z0', r.x0, r.z0, r.x1, r.z0], ['x1', r.x1, r.z0, r.x1, r.z1], ['z1', r.x1, r.z1, r.x0, r.z1], ['x0', r.x0, r.z1, r.x0, r.z0]];
    for (const [name, ax, az, bx, bz] of sides) {
      const L = Math.hypot(bx - ax, bz - az); const dx = (bx - ax) / L, dz = (bz - az) / L;
      const gts = gates.filter((g) => g.side === name).map((g) => { const t = name[0] === 'z' ? (g.at - ax) * Math.sign(bx - ax) : (g.at - az) * Math.sign(bz - az); return [t - g.w / 2, t + g.w / 2]; });
      let runs = [[0, L]];
      for (const [g0, g1] of gts) runs = runs.flatMap(([a, b]) => (g1 <= a || g0 >= b ? [[a, b]] : [[a, g0], [g1, b]].filter(([p, q]) => q - p > 0.05)));
      for (const [a, b] of runs) {
        const x0 = ax + dx * a, z0 = az + dz * a, x1 = ax + dx * b, z1 = az + dz * b, len = b - a, yaw = Math.atan2(dx, dz);
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        col.addBox(Math.min(x0, x1) - 0.06, Math.min(z0, z1) - 0.06, Math.max(x0, x1) + 0.06, Math.max(z0, z1) + 0.06, { y0: 0, y1: H + 0.2, tag: 'fence-' + kind });
        for (let t = 0; t <= len + 0.001; t += 1.6) { const px = x0 + dx * t, pz = z0 + dz * t; B.add(mat, box(px, H / 2 + 0.05, pz, 0.11, H + 0.1, 0.11, yaw)); }
        for (const y of [0.3, 0.72]) B.add(mat, box(cx, y, cz, 0.05, 0.09, len, yaw));
        // wire mesh so rabbits and guinea pigs stay in
        { const g = new THREE.PlaneGeometry(len, 0.55); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 6, uv.getY(i) * 0.55 * 6); g.rotateY(yaw + Math.PI / 2); g.translate(cx, 0.3, cz); B.add(netMat, g); }
      }
      for (const [g0] of gts) { const px = ax + dx * g0, pz = az + dz * g0, yaw = Math.atan2(dx, dz) + 1.2; B.add(mat, box(px + Math.sin(yaw) * 0.6, H * 0.45, pz + Math.cos(yaw) * 0.6, 0.05, H * 0.8, 1.15, yaw)); }
    }
  };
  fence(ENCLOSURES.petting, 'low', ENCLOSURES.petting.gates);
  const pc = ENCLOSURES.petting;
  // hutch house with thatch, hay rack, water trough, a low log pile for the goats
  B.add(M.wood, box(pc.x1 - 1.3, 0.45, pc.z1 - 1.0, 1.8, 0.9, 1.3)); B.add(thatch, (() => { const g = new THREE.ConeGeometry(1.35, 0.6, 4); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.8); g.translate(pc.x1 - 1.3, 1.2, pc.z1 - 1.0); return g; })());
  B.add(M.wood, box(pc.x0 + 1.4, 0.3, pc.z1 - 0.6, 1.6, 0.3, 0.4)); B.add(M.steel, box(pc.x0 + 3.4, 0.12, pc.z1 - 0.55, 1.0, 0.24, 0.4));
  for (let i = 0; i < 3; i++) B.add(M.wood, tube(V(pc.x0 + 6 + i * 0.05, 0.18 + i * 0.32, pc.z0 + 1.2 - 0.9), V(pc.x0 + 6 + i * 0.05, 0.18 + i * 0.32, pc.z0 + 1.2 + 0.9), 0.16, 0.16, 8));
  col.addBox(pc.x1 - 2.2, pc.z1 - 1.65, pc.x1 - 0.4, pc.z1 - 0.35, { y1: 1.4, tag: 'hutch' });
  // pony ring: white post-and-rail on an ellipse outside the track, gap on the walk side
  const RF = { rx: RING.rx + RING.w / 2 + 0.3, rz: RING.rz + RING.w / 2 + 0.3 };
  const ringPt = (a) => [RING.cx + Math.cos(a) * RF.rx, RING.cz + Math.sin(a) * RF.rz];
  const gapA = -Math.PI / 2, gapW = 0.22; // the gate faces the walk (north)
  const nR = 30;
  for (let i = 0; i < nR; i++) {
    const a0 = (i / nR) * Math.PI * 2, a1 = ((i + 1) / nR) * Math.PI * 2;
    const da = Math.atan2(Math.sin((a0 + a1) / 2 - gapA), Math.cos((a0 + a1) / 2 - gapA));
    const [x0, z0] = ringPt(a0), [x1, z1] = ringPt(a1);
    B.add(whiteWood, box(x0, 0.6, z0, 0.1, 1.2, 0.1));
    if (Math.abs(da) < gapW) continue;
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    for (const y of [0.55, 1.05]) B.add(whiteWood, box((x0 + x1) / 2, y, (z0 + z1) / 2, 0.05, 0.1, L, yaw));
    col.addCircle((x0 + x1) / 2, (z0 + z1) / 2, 0.3, { y1: 1.2, tag: 'ring-rail' });
  }
  // mounting block at the gate
  { const [mx, mz] = ringPt(gapA + 0.5); B.add(M.wood, box(mx, 0.2, mz + 0.6, 0.7, 0.4, 0.6)); B.add(M.wood, box(mx, 0.1, mz + 1.0, 0.7, 0.2, 0.3)); }

  /* ---------- aviary (walk-in, double door) */
  const av = ENCLOSURES.aviary; const AH = av.h;
  const postsX = [], postsZ = [];
  for (let x = av.x0; x <= av.x1 + 0.01; x += (av.x1 - av.x0) / 4) postsX.push(x);
  for (let z = av.z0; z <= av.z1 + 0.01; z += (av.z1 - av.z0) / 4) postsZ.push(z);
  const archY = (z) => AH + Math.sin((z - av.z0) / (av.z1 - av.z0) * Math.PI) * 1.2;
  for (const x of postsX) for (const z of [av.z0, av.z1]) B.add(ironMat, tube(V(x, 0, z), V(x, AH, z), 0.05));
  for (const z of postsZ) for (const x of [av.x0, av.x1]) B.add(ironMat, tube(V(x, 0, z), V(x, AH, z), 0.05));
  for (const x of postsX) { let pv = V(x, AH, av.z0); for (let i = 1; i <= 10; i++) { const z = av.z0 + (av.z1 - av.z0) * i / 10; const p = V(x, archY(z), z); B.add(ironMat, tube(pv, p, 0.04)); pv = p; } }
  for (const y of [0.15, AH]) { B.add(ironMat, box((av.x0 + av.x1) / 2, y, av.z0, av.x1 - av.x0, 0.07, 0.07)); B.add(ironMat, box((av.x0 + av.x1) / 2, y, av.z1, av.x1 - av.x0, 0.07, 0.07)); B.add(ironMat, box(av.x0, y, (av.z0 + av.z1) / 2, 0.07, 0.07, av.z1 - av.z0)); B.add(ironMat, box(av.x1, y, (av.z0 + av.z1) / 2, 0.07, 0.07, av.z1 - av.z0)); }
  const door = av.gates[0]; const dz0 = door.at - door.w / 2, dz1 = door.at + door.w / 2;
  const netWall = (x0, z0, x1, z1, h) => { const L = Math.hypot(x1 - x0, z1 - z0); const g = new THREE.PlaneGeometry(L, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L * 3, uv.getY(i) * h * 3); g.rotateY(Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2 + Math.PI); g.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2); B.add(netMat, g); };
  netWall(av.x0, av.z0, av.x1, av.z0, AH); netWall(av.x0, av.z1, av.x1, av.z1, AH); netWall(av.x1, av.z0, av.x1, av.z1, AH);
  netWall(av.x0, av.z0, av.x0, dz0, AH); netWall(av.x0, dz1, av.x0, av.z1, AH);
  { const g = new THREE.PlaneGeometry(door.w, AH - 2.3); g.rotateY(Math.PI / 2); g.translate(av.x0, 2.3 + (AH - 2.3) / 2, door.at); B.add(netMat, g); }
  {
    const nx = 10, nz = 12, P = [], UVs = [], I = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = av.x0 + (av.x1 - av.x0) * i / nx, z = av.z0 + (av.z1 - av.z0) * j / nz; P.push(x, archY(z), z); UVs.push(x * 3, z * 3); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UVs, 2)); g.setIndex(I); g.computeVertexNormals(); B.add(netMat, g);
    for (const x of [av.x0, av.x1]) { const s = new THREE.Shape(); s.moveTo(av.z0, AH); for (let i = 0; i <= 10; i++) { const z = av.z0 + (av.z1 - av.z0) * i / 10; s.lineTo(z, archY(z)); } s.lineTo(av.z1, AH); s.closePath(); const g2 = new THREE.ShapeGeometry(s); const uv = g2.attributes.uv; const p = g2.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 3, p.getY(i) * 3); g2.rotateY(-Math.PI / 2); g2.translate(x, 0, 0); B.add(netMat, g2); }
  }
  col.addBox(av.x0, av.z0 - 0.06, av.x1, av.z0 + 0.06, { y1: AH, tag: 'aviary' }); col.addBox(av.x0, av.z1 - 0.06, av.x1, av.z1 + 0.06, { y1: AH, tag: 'aviary' });
  col.addBox(av.x1 - 0.06, av.z0, av.x1 + 0.06, av.z1, { y1: AH, tag: 'aviary' });
  col.addBox(av.x0 - 0.06, av.z0, av.x0 + 0.06, dz0, { y1: AH, tag: 'aviary' }); col.addBox(av.x0 - 0.06, dz1, av.x0 + 0.06, av.z1, { y1: AH, tag: 'aviary' });
  // vestibule (double-door airlock) outside the door
  for (const z of [dz0 - 0.1, dz1 + 0.1]) { B.add(ironMat, tube(V(av.x0 - 1.3, 0, z), V(av.x0 - 1.3, 2.4, z), 0.04)); netWall(av.x0 - 1.3, z, av.x0, z, 2.4); col.addBox(av.x0 - 1.3, z - 0.05, av.x0, z + 0.05, { y1: 2.4, tag: 'aviary' }); }
  B.add(ironMat, box(av.x0 - 0.65, 2.4, door.at, 1.3, 0.06, door.w + 0.3)); { const g = new THREE.PlaneGeometry(1.3, door.w + 0.2); g.rotateX(-Math.PI / 2); g.translate(av.x0 - 0.65, 2.42, door.at); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 6); B.add(netMat, g); }
  // inside: gravel path, perch trees, nest boxes, feeder, water dish
  B.add(M.flagstone, ribbon([[av.x0 + 0.2, door.at], [av.x0 + 2.6, door.at + 0.6], [(av.x0 + av.x1) / 2, (av.z0 + av.z1) / 2 + 1.2], [av.x1 - 1.6, av.z1 - 1.4]], 1.2, 0.018, 2.2));
  const perches = [];
  const branch = (a, b, r = 0.045) => { B.add(M.wood, tube(a, b, r, r * 0.7, 6)); perches.push([a.clone(), b.clone()]); };
  branch(V(av.x0 + 1.6, 0, av.z1 - 1.6), V(av.x0 + 1.8, 2.9, av.z1 - 1.8), 0.09); branch(V(av.x0 + 1.8, 2.2, av.z1 - 1.8), V(av.x0 + 3.4, 2.4, av.z1 - 1.1)); branch(V(av.x0 + 1.75, 1.5, av.z1 - 1.75), V(av.x0 + 0.6, 1.8, av.z1 - 2.8));
  branch(V(av.x1 - 1.8, 0, av.z0 + 1.8), V(av.x1 - 2.0, 3.2, av.z0 + 1.7), 0.09); branch(V(av.x1 - 2.0, 2.6, av.z0 + 1.7), V(av.x1 - 3.7, 2.8, av.z0 + 1.2)); branch(V(av.x1 - 1.9, 1.8, av.z0 + 1.75), V(av.x1 - 0.8, 2.1, av.z0 + 3.0));
  branch(V(av.x1 - 1.6, 0, av.z1 - 1.2), V(av.x1 - 1.5, 2.4, av.z1 - 1.3), 0.07); branch(V(av.x1 - 2.6, 2.1, av.z1 - 1.3), V(av.x1 - 0.5, 2.1, av.z1 - 1.2));
  for (const [x, z] of [[av.x0 + 1.6, av.z1 - 1.6], [av.x1 - 1.8, av.z0 + 1.8], [av.x1 - 1.6, av.z1 - 1.2]]) col.addCircle(x, z, 0.12, { tag: 'perch' });
  for (let i = 0; i < 3; i++) { const x = av.x1 - 0.25, z = av.z0 + 2.4 + i * 1.8; B.add(M.wood, box(x, 2.4 + (i % 2) * 0.5, z, 0.35, 0.4, 0.35)); }
  B.add(M.steel, (() => { const g = new THREE.CylinderGeometry(0.42, 0.38, 0.1, 18); g.translate(av.x0 + 4.4, 0.05, av.z0 + 1.6); return g; })());
  B.add(M.wood, box(av.x0 + 5.6, 1.1, av.z1 - 2.6, 0.08, 2.2, 0.08)); B.add(M.wood, box(av.x0 + 5.6, 2.2, av.z1 - 2.6, 0.7, 0.05, 0.5));

  /* ---------- play corner with soft flooring */
  const pg = PLAYGROUND;
  B.add(rubber, rectGeo(pg.x0, pg.z0, pg.x1, pg.z1, 0.03, 8));
  B.add(M.concrete, ribbon([[pg.x0, pg.z0], [pg.x1, pg.z0], [pg.x1, pg.z1], [pg.x0, pg.z1]], 0.16, 0.06, 1, true));
  const sx = pg.x0 + 2.0, sz = pg.z0 + 3.4;
  for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { B.add(bright.blue, tube(V(sx + dx, 0, sz + dz), V(sx + dx, 2.6, sz + dz), 0.05)); col.addCircle(sx + dx, sz + dz, 0.08, { tag: 'play' }); }
  B.add(M.wood, box(sx, 1.4, sz, 1.3, 0.08, 1.3)); B.add(bright.red, (() => { const g = new THREE.ConeGeometry(1.0, 0.8, 4); g.rotateY(Math.PI / 4); g.translate(sx, 3.0, sz); return g; })());
  for (let i = 0; i < 6; i++) B.add(bright.yellow, box(sx, 0.2 + i * 0.22, sz - 0.65 - 0.12 * i, 0.6, 0.04, 0.08));
  { const len = 2.6, ang = 0.55; const g = new THREE.CylinderGeometry(0.42, 0.42, len, 12, 1, true, Math.PI / 2, Math.PI); g.rotateZ(Math.PI / 2); g.rotateY(-Math.PI / 2); g.rotateX(ang); g.translate(sx, 1.4 - Math.sin(ang) * len / 2 + 0.05, sz + 0.65 + Math.cos(ang) * len / 2); B.add(bright.yellow, g); }
  const swx = pg.x1 - 2.4, swz = pg.z0 + 2.0;
  for (const s of [-1, 1]) { B.add(bright.red, tube(V(swx + s * 1.6, 0, swz - 0.7), V(swx + s * 1.6, 2.4, swz), 0.05)); B.add(bright.red, tube(V(swx + s * 1.6, 0, swz + 0.7), V(swx + s * 1.6, 2.4, swz), 0.05)); col.addCircle(swx + s * 1.6, swz - 0.7, 0.08, { tag: 'play' }); col.addCircle(swx + s * 1.6, swz + 0.7, 0.08, { tag: 'play' }); }
  B.add(bright.red, tube(V(swx - 1.7, 2.4, swz), V(swx + 1.7, 2.4, swz), 0.055));
  B.add(bright.blue, box(pg.x1 - 2.6, 0.25, pg.z1 - 1.4, 0.25, 0.5, 0.25)); B.add(bright.yellow, box(pg.x1 - 2.6, 0.48, pg.z1 - 1.4, 3.0, 0.06, 0.25, 0.1));
  for (const [x, c] of [[pg.x0 + 5.2, bright.yellow], [pg.x0 + 6.6, bright.blue]]) { B.add(M.steel, tube(V(x, 0, pg.z1 - 1.2), V(x, 0.4, pg.z1 - 1.2), 0.05)); B.add(c, (() => { const g = new THREE.SphereGeometry(0.28, 10, 8); g.scale(0.7, 0.8, 1.3); g.translate(x, 0.6, pg.z1 - 1.2); return g; })()); }
  { const g = new THREE.SphereGeometry(1.0, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2); const w = new THREE.WireframeGeometry(g); g.dispose(); const pa = w.attributes.position; const cx = (pg.x0 + pg.x1) / 2 + 0.3, cz = pg.z0 + 3.6; for (let i = 0; i < pa.count; i += 2) B.add(bright.blue, tube(V(pa.getX(i) + cx, pa.getY(i), pa.getZ(i) + cz), V(pa.getX(i + 1) + cx, pa.getY(i + 1), pa.getZ(i + 1) + cz), 0.025, 0.025, 4)); w.dispose(); col.addCircle(cx, cz, 0.9, { y1: 1.0, tag: 'play' }); }
  // sand pit
  { const g = new THREE.CylinderGeometry(1.1, 1.1, 0.05, 20); g.translate(pg.x0 + 2.2, 0.045, pg.z1 - 1.6); B.add(M.soil, g); B.add(M.wood, ribbon(Array.from({ length: 20 }, (_, i) => [pg.x0 + 2.2 + Math.cos(i / 20 * 6.283) * 1.15, pg.z1 - 1.6 + Math.sin(i / 20 * 6.283) * 1.15]), 0.14, 0.12, 1, true)); }

  /* ---------- picnic lawn quilts, sundial */
  const pcx = (PICNIC.x0 + PICNIC.x1) / 2;
  const mats = [[PICNIC.x0 + 2.6, PICNIC.z0 + 2.6, 0.3], [pcx + 2.4, PICNIC.z0 + 4.2, -0.2]];
  mats.forEach(([x, z, r], i) => { if (tooClose(x, z, 1.6)) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.6).rotateX(-Math.PI / 2), std({ map: rilliTex(i), roughness: 0.95 })); m.position.set(x, 0.025, z); m.rotation.y = r; m.receiveShadow = true; m.name = 'rilli-quilt'; group.add(m); });
  B.add(M.wood, (() => { const g = new THREE.CylinderGeometry(0.2, 0.16, 0.25, 10); g.translate(PICNIC.x0 + 3.1, 0.15, PICNIC.z0 + 2.9); return g; })());
  B.add(M.flagstone, (() => { const g = new THREE.CylinderGeometry(1.3, 1.4, 0.08, 24); g.translate(SUNDIAL.x, 0.04, SUNDIAL.z); return g; })());
  B.add(M.plaster, tube(V(SUNDIAL.x, 0, SUNDIAL.z), V(SUNDIAL.x, 0.95, SUNDIAL.z), 0.2, 0.15, 10));
  col.addCircle(SUNDIAL.x, SUNDIAL.z, 0.3, { tag: 'sundial' });
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 32), [brass, std({ map: dialTex(), roughness: 0.35, metalness: 0.7 }), brass]);
  dial.position.set(SUNDIAL.x, 0.97, SUNDIAL.z); dial.rotation.y = Math.PI; dial.name = 'sundial'; group.add(dial);
  {
    const lat = 25.39 * Math.PI / 180; const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.32, 0); s.lineTo(0, 0.32 * Math.tan(lat)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); g.translate(0, 0, -0.006); g.rotateY(Math.PI / 2); g.translate(SUNDIAL.x, 0.99, SUNDIAL.z + 0.16); B.add(brass, g);
  }

  /* ---------- chabutra: raised round brick platform around the banyan (elders' seat), fairy lights in the crown */
  const banyan = trees.find((t) => t.species === 'banyan') || { x: BANYAN.x, z: BANYAN.z, fallback: true };
  const ch = { x: banyan.x, z: banyan.z, r: CHABUTRA.r, h: CHABUTRA.h };
  { const g = new THREE.CylinderGeometry(ch.r, ch.r + 0.05, ch.h - 0.06, 28, 1, true); g.translate(ch.x, (ch.h - 0.06) / 2, ch.z); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * ch.r * 6.283 / 2.4); B.add(M.brick, g); }
  { const g = new THREE.RingGeometry(0.55, ch.r + 0.08, 28, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 1.2); g.translate(ch.x, ch.h, ch.z); B.add(M.plaster, g); }
  { const g = new THREE.TorusGeometry(ch.r + 0.03, 0.05, 6, 40); g.rotateX(Math.PI / 2); g.translate(ch.x, ch.h - 0.02, ch.z); B.add(M.plaster, g); }
  // two steps on the walk side
  for (let i = 0; i < 2; i++) B.add(M.plaster, box(ch.x + 1.0, (i + 1) * 0.15 - 0.075, ch.z - ch.r - 0.32 + i * 0.3, 1.4, 0.15, 0.3));
  for (let a = 0; a < Math.PI * 2; a += 0.12) col.addCircle(ch.x + Math.cos(a) * (ch.r - 0.15), ch.z + Math.sin(a) * (ch.r - 0.15), 0.18, { y1: ch.h - 0.05, tag: 'chabutra-edge' });
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, a2 = (i + 1) / 10 * Math.PI * 2; stringRuns.push([[ch.x + Math.cos(a) * 3.6, 3.4, ch.z + Math.sin(a) * 3.6], [ch.x + Math.cos(a2) * 3.6, 3.4, ch.z + Math.sin(a2) * 3.6]]); }

  /* ---------- kachnar tunnel over the walk, stone arches with bougainvillea */
  for (let x = TUNNEL.x0; x <= TUNNEL.x1 + 0.01; x += 1.7) {
    let pv = null;
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; const p = V(x, Math.sin(a) > 0 ? 1.2 * Math.min(1, Math.sin(a) * 4) + Math.sin(a) * (TUNNEL.h - 1.2) : 0, TUNNEL.z + Math.cos(a) * TUNNEL.w / 2); if (pv) B.add(ironMat, tube(pv, p, 0.03, 0.03, 5)); pv = p; }
    flowerSpots.push({ kind: 'hoop', x, z: TUNNEL.z, w: TUNNEL.w, h: TUNNEL.h });
    for (const s of [-1, 1]) col.addCircle(x, TUNNEL.z + s * TUNNEL.w / 2, 0.05, { tag: 'tunnel' });
  }
  for (let x = TUNNEL.x0; x < TUNNEL.x1 - 0.1; x += 1.7) stringRuns.push([[x, TUNNEL.h - 0.05, TUNNEL.z], [x + 1.7, TUNNEL.h - 0.05, TUNNEL.z]]);
  for (const [x, z, yaw] of ARCHES) {
    const g = archGeo(1.9, 3.0, 2.0, 0.35, 0.5); g.rotateY(yaw); g.translate(x, 0, z); B.add(M.plaster, g);
    for (const s of [-1, 1]) { const [px, pz] = yaw ? [x, z + s * 1.12] : [x + s * 1.12, z]; col.addBox(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, { y1: 3, tag: 'arch' }); }
    flowerSpots.push({ kind: 'arch', x, z, yaw, w: 1.9, h: 3.0 });
  }

  /* ---------- pony stable: open timber shelter with a thatched lean-to roof */
  const st = STABLE;
  B.add(M.wood, boxGeo(st.x0, 0, st.z1 - 0.12, st.x1, 2.3, st.z1, 1.2));
  B.add(M.wood, boxGeo(st.x1 - 0.12, 0, st.z0, st.x1, 2.3, st.z1, 1.2));
  for (const z of [st.z0 + 0.06, (st.z0 + st.z1) / 2]) B.add(M.wood, box(st.x0 + 0.06, 1.2, z, 0.12, 2.4, 0.12));
  { const g = boxGeo(st.x0 - 0.35, 0, st.z0 - 0.3, st.x1 + 0.2, 0.1, st.z1 + 0.25, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 2.25 + (p.getX(i) - st.x0) * 0.18); g.computeVertexNormals(); B.add(thatch, g); }
  col.addBox(st.x0, st.z1 - 0.12, st.x1, st.z1, { y1: 2.3, tag: 'stable' }); col.addBox(st.x1 - 0.12, st.z0, st.x1, st.z1, { y1: 2.3, tag: 'stable' });
  B.add(M.wood, box(st.x1 - 0.45, 0.35, (st.z0 + st.z1) / 2, 0.5, 0.35, 2.0)); // hay trough
  B.add(M.steel, box(st.x0 + 0.6, 0.2, st.z1 - 0.45, 0.8, 0.4, 0.45)); // water trough
  B.add(M.soil, rectGeo(st.x0, st.z0, st.x1, st.z1, 0.014, 2));

  /* ---------- benches (Hala tile sides, timber seat) */
  for (const [x, z, yaw] of BENCHES) {
    if (tooClose(x, z, 1.4)) continue;
    const y0 = inRect(DECK, x, z) ? DECK.y : 0;
    const add = (mat, g) => { g.rotateY(yaw); g.translate(x, y0, z); B.add(mat, g); };
    add(M.hala, boxGeo(-0.85, 0, -0.25, -0.7, 0.45, 0.25, 0.4)); add(M.hala, boxGeo(0.7, 0, -0.25, 0.85, 0.45, 0.25, 0.4));
    add(M.wood, boxGeo(-0.9, 0.42, -0.25, 0.9, 0.48, 0.25, 1)); add(M.wood, boxGeo(-0.9, 0.55, -0.3, 0.9, 0.85, -0.25, 1));
    col.addCircle(x, z, 0.55, { y1: 0.5, tag: 'bench' });
    benchSpots.push({ x, z, yaw, seatY: 0.48 + y0 });
  }
  // the chabutra rim is a bench too (cats like it)
  benchSpots.push({ x: ch.x + ch.r - 0.35, z: ch.z + 0.6, yaw: Math.PI / 2, seatY: ch.h });

  /* ---------- signs */
  const signDefs = [
    { x: GATE_PLAZA.x1 + 0.6, z: GATE_PLAZA.z1 - 0.2, yaw: Math.PI * 0.12, en: 'Welcome to PSO Bagh', ur: 'پی ایس او باغ میں خوش آمدید', sd: 'پي ايس او باغ ۾ ڀليڪار', body: ['Part of the PSO family-stop idea:', 'rest, play and meet the animals while you refuel.', 'Please be gentle · feed only the food provided', 'Animals choose when to come to you.'] },
    { x: pc.x0 + 6.6, z: pc.z0 - 0.35, yaw: Math.PI, en: 'Petting Corner', ur: 'پیار کا کونا', sd: 'پيار جو ڪنڊ', body: ['Goats, rabbits, guinea pigs and a tortoise.', 'Sit low and let them come to you.'] },
    { x: RING.cx - 2.2, z: RING.cz - RING.rz - RING.w / 2 - 0.55, yaw: Math.PI, en: 'Pony Rides', ur: 'ٹٹو کی سواری', sd: 'ٽٽوءَ جي سواري', body: ['Led walk and trot in the ring only · No whips, ever.', 'Helmets for children · Staff on hand.'] },
    { x: av.x0 - 2.0, z: door.at + 1.4, yaw: -Math.PI / 2, en: 'Walk-in Aviary', ur: 'پرندوں کا گھر', sd: 'پکين جو گهر', body: ['Close the first door before opening the second.', 'Birds-of-paradise are watch-only.'] },
    { x: DECK.x0 - 1.4, z: DECK.z0 - 0.4, yaw: Math.PI / 2, en: 'Duck Pond', ur: 'بطخوں کا تالاب', sd: 'بدڪن جو تلاءُ', body: ['Grain or lettuce from the kiosk only, never bread.', 'Recycled rainwater from the station roof.'] },
  ];
  for (const s of signDefs) {
    const tex = parkSignTexture({ ...s, w: 1024, h: 640 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.78), std({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.08 }));
    m.position.set(s.x, 1.35, s.z); m.rotation.y = s.yaw; m.name = 'park-sign'; group.add(m); signs.push(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.33, 0.86, 0.05), M.wood); back.position.set(s.x, 1.35, s.z); back.rotation.y = s.yaw; back.translateZ(-0.03); group.add(back);
    for (const d of [-0.5, 0.5]) { const p = new THREE.Vector3(d, 0, -0.03).applyAxisAngle(UP, s.yaw); B.add(M.wood, box(s.x + p.x, 0.5, s.z + p.z, 0.07, 1.0, 0.07)); }
    col.addCircle(s.x, s.z, 0.35, { tag: 'sign' });
  }

  /* ---------- lantern posts along the walk (wall side) and the pond loop */
  for (let x = WALK.x0 + 3; x <= WALK.x1 - 2; x += 7) { if (Math.abs(x - WALL.gateX) < 3.5 || (x > TUNNEL.x0 - 0.8 && x < TUNNEL.x1 + 0.8)) continue; lanternSpots.push({ x, y: 2.5, z: WALK.z - WALK.w / 2 - 0.45 + 0.3, post: 2.5 }); }
  for (let x = POND_LOOP.x0 + 1.5; x <= POND_LOOP.x1 - 1; x += 6.5) lanternSpots.push({ x, y: 2.2, z: POND_LOOP.z + POND_LOOP.w / 2 + 0.3, post: 2.2 });
  for (const sp of lanternSpots) if (sp.post) col.addCircle(sp.x, sp.z, 0.1, { tag: 'lamp' });

  const meshes = B.build(group);
  return { group, meshes, lanternSpots, stringRuns, benches: benchSpots, signs, flowerSpots, perches, chabutra: ch, treehouse: ch, swings: { x: swx, z: swz }, rockMat, hedgeMat, mats: { ironMat, netMat, rubber, brass, thatch, whiteWood, hedgeT } };
}


function texSet(set, rep) { const c = (t) => { const x = t.clone(); x.repeat.set(rep, rep); x.needsUpdate = true; return x; }; return { map: c(set.map), normalMap: c(set.normalMap), roughnessMap: c(set.roughnessMap) }; }
/** Catmull-Rom-ish densify of a short polyline (for curved paths). */
function smoothLine(p) {
  if (p.length < 3) return p;
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t;
      out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
  }
  out.push(p[p.length - 1]); return out;
}
export { emissive };
