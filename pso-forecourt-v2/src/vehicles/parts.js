// Shared helpers for the procedural player vehicles: a disposal bag, tubes
// between points, tyre/rim builders, plate and lamp materials.
import * as THREE from 'three';
import { canvasTexture, FONTS } from '../engine/textures.js';

/** Collects geometries/materials/textures so a model can dispose everything. */
export function bag() {
  const items = new Set();
  const b = {
    g(geo) { items.add(geo); return geo; },
    m(mat) { items.add(mat); return mat; },
    t(tex) { items.add(tex); return tex; },
    mesh(geo, mat, { shadow = true, recv = false } = {}) { b.g(geo); b.m(mat); const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = recv; return m; },
    dispose() { for (const i of items) i.dispose?.(); items.clear(); },
  };
  return b;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
/** A cylinder from point a to point b (local coordinates). */
export function tube(B, a, b, r, mat, seg = 8) {
  _a.set(...a); _b.set(...b);
  const len = _a.distanceTo(_b);
  const m = B.mesh(new THREE.CylinderGeometry(r, r, len, seg, 1), mat);
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  _q.setFromUnitVectors(_up, _b.sub(_a).normalize()); m.quaternion.copy(_q);
  return m;
}

/** A tyre (lathe profile, axis along X) with sidewall bulge. */
export function tyreGeo(r, w, seg = 28) {
  const pts = [];
  const rin = r * 0.66;
  pts.push(new THREE.Vector2(rin, -w / 2));
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; pts.push(new THREE.Vector2(r - w * 0.18 + Math.cos(a) * w * 0.18, Math.sin(a) * w / 2)); }
  pts.push(new THREE.Vector2(rin, w / 2));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateZ(Math.PI / 2);
  return g;
}

/** A 5-spoke alloy rim group (axis along X), facing +X on the outer side. */
export function rim(B, r, w, mat, darkMat, side = 1) {
  const g = new THREE.Group();
  const barrel = B.mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w * 0.86, 20, 1, true), darkMat, { shadow: false });
  barrel.rotation.z = Math.PI / 2; g.add(barrel);
  const face = B.mesh(new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.02, 20), mat, { shadow: false });
  face.rotation.z = Math.PI / 2; face.position.x = side * (w * 0.36); g.add(face);
  const hub = B.mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.18, 0.05, 12), mat, { shadow: false });
  hub.rotation.z = Math.PI / 2; hub.position.x = side * (w * 0.4); g.add(hub);
  // recessed dark pockets between spokes are faked with dark wedges behind spokes
  const back = B.mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.01, 20), darkMat, { shadow: false });
  back.rotation.z = Math.PI / 2; back.position.x = side * (w * 0.37 + 0.004); g.add(back);
  for (let i = 0; i < 5; i++) {
    const sp = B.mesh(new THREE.BoxGeometry(0.035, r * 0.5, 0.06), mat, { shadow: false });
    const a = (i / 5) * Math.PI * 2;
    sp.position.set(side * (w * 0.39 + 0.012), Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
    sp.rotation.x = a; g.add(sp);
  }
  return g;
}

/** Number plate canvas (invented Q-series, Sindh style: white, black letters, a small province band). */
export function plateTexture(plate, { w = 512, h = 128, moto = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
  // ajrak-inspired band on the left (pattern only)
  g.fillStyle = '#8a1b1b'; g.fillRect(8, 8, w * 0.13, h - 16);
  g.fillStyle = '#1d2a5a';
  for (let y = 14; y < h - 14; y += 16) for (let x = 14; x < 8 + w * 0.13 - 6; x += 16) { g.beginPath(); g.arc(x + 3, y + 3, 3.4, 0, 7); g.fill(); }
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.round(h * 0.2)}px ${FONTS.latin}`; g.fillText(moto ? 'SINDH · MOTORCYCLE' : 'SINDH', w * 0.57, h * 0.2);
  g.font = `800 ${Math.round(h * 0.52)}px ${FONTS.latin}`; g.fillText(plate.text, w * 0.57, h * 0.6, w * 0.8);
  g.font = `600 ${Math.round(h * 0.13)}px ${FONTS.latin}`; g.fillText(String(plate.year || ''), w * 0.93, h * 0.86);
  const t = canvasTexture(c, { repeat: [1, 1] });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Lamp material whose emissive intensity the owner drives per frame. */
export function lampMat(B, color, base = 0.05) {
  const m = B.m(new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.35), emissive: color, emissiveIntensity: base, roughness: 0.2, metalness: 0.1 }));
  m.userData.base = base;
  return m;
}

/** Soft additive ground pool for headlights (cheap on every tier). */
export function lightPoolTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 40, 4, 64, 120, 140);
  gr.addColorStop(0, 'rgba(255,244,220,0.9)'); gr.addColorStop(0.45, 'rgba(255,240,210,0.35)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
