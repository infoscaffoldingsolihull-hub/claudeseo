// DENDRIFORM CANOPY (image 4 look): white tree columns that branch into the roof,
// a soffit of glowing LED coffers in a triangulated lattice, a blue/green fascia
// with the PSO roundel, gentle "breathing" of the lattice (<= 0.2 Hz, off with reduced motion).
import * as THREE from 'three';
import { materials, std, BRAND, U } from '../../engine/materials.js';
import { mkCanvas, canvasTexture } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { createBatch } from './batch.js';

function latticeTexture() {
  const S = 512, c = mkCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#05070a'; g.fillRect(0, 0, S, S);
  // triangulated lattice: cells glow warm-white in the middle, bright lines on the ribs
  const n = 4, cw = S / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * cw, y = j * cw;
    const grd = g.createRadialGradient(x + cw / 2, y + cw / 2, 4, x + cw / 2, y + cw / 2, cw * 0.62);
    grd.addColorStop(0, '#fffaf0'); grd.addColorStop(0.55, '#d9e6f2'); grd.addColorStop(1, '#2a3440');
    g.fillStyle = grd; g.fillRect(x + 6, y + 6, cw - 12, cw - 12);
  }
  g.strokeStyle = '#0a0d12'; g.lineWidth = 10;
  for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * cw, 0); g.lineTo(k * cw, S); g.stroke(); g.beginPath(); g.moveTo(0, k * cw); g.lineTo(S, k * cw); g.stroke(); }
  g.lineWidth = 6; g.beginPath();
  for (let k = -n; k <= n; k++) { g.moveTo(k * cw, 0); g.lineTo(k * cw + S, S); }
  g.stroke();
  g.strokeStyle = 'rgba(160,220,255,0.9)'; g.lineWidth = 2; g.beginPath();
  for (let k = -n; k <= n; k++) { g.moveTo(k * cw, 0); g.lineTo(k * cw + S, S); }
  g.stroke();
  return canvasTexture(c, { srgb: true });
}

/** Fascia texture for one face: white cap, PSO blue band, green underline, roundels. */
function fasciaTexture(lenM, hM, { logos = true, text = '' } = {}) {
  const pxm = 48, W = Math.min(4096, Math.round(lenM * pxm)), H = Math.round(hM * pxm * (W / (lenM * pxm)));
  const c = mkCanvas(W, Math.max(32, H)), g = c.getContext('2d'), h = c.height;
  g.fillStyle = '#f4f6f6'; g.fillRect(0, 0, W, h * 0.12);
  g.fillStyle = BRAND.psoBlue; g.fillRect(0, h * 0.12, W, h * 0.7);
  g.fillStyle = BRAND.psoGreen; g.fillRect(0, h * 0.82, W, h * 0.12);
  g.fillStyle = '#ffffff'; g.fillRect(0, h * 0.94, W, h * 0.06);
  if (logos) {
    const s = h * 0.62, step = Math.max(s * 6, W / Math.max(1, Math.round(lenM / 18)));
    for (let x = step / 2; x < W; x += step) {
      drawLogo(g, 'roundel', x - s / 2, h * 0.16, s, s);
      if (text) { g.font = `800 ${Math.round(h * 0.34)}px Inter, Arial`; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, x + s * 0.7, h * 0.47); }
    }
  }
  return canvasTexture(c, { srgb: true });
}

/** Build a canopy over rect r = {x0,x1,z0,z1,soffit,roof}. trees: [{x,z}] trunk positions. */
export function buildCanopy(ctx, parent, r, trees, { name = 'canopy', fasciaText = 'PSO', branchSpread = 1, lights = true } = {}) {
  const M = materials();
  const grp = new THREE.Group(); grp.name = name; parent.add(grp);
  const white = std({ color: 0xf3f5f4, roughness: 0.32, metalness: 0.05, physical: true, clearcoat: 0.7, clearcoatRoughness: 0.15 }); white.name = 'treeWhite';
  const B = createBatch(name);
  const W = r.x1 - r.x0, D = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const roofT = r.roof - r.soffit;
  // roof slab (white top, edges get fascia below)
  B.box(W, roofT * 0.4, D, M.whiteMatte, [cx, r.roof - roofT * 0.2, cz]);
  // soffit structure: deep ribs every 3 m in both directions (coffers)
  const ribH = 0.35, ribMat = white;
  for (let x = r.x0 + 3; x < r.x1 - 0.1; x += 3) B.box(0.12, ribH, D - 0.4, ribMat, [x, r.soffit + ribH / 2, cz]);
  for (let z = r.z0 + 3; z < r.z1 - 0.1; z += 3) B.box(W - 0.4, ribH, 0.12, ribMat, [cx, r.soffit + ribH / 2, z]);
  // tree columns: trunk -> 4 primary branches -> 2 secondary each, ending at nodes on the soffit
  const nodes = [];
  for (const t of trees) {
    const base = [t.x, 0, t.z], fork = [t.x, 2.9, t.z];
    B.add(new THREE.CylinderGeometry(0.36, 0.48, 0.5, 16), M.concrete, { pos: [t.x, 0.25, t.z] }); // plinth
    B.strut(base, fork, 0.34, 0.26, white, 16);
    B.add(new THREE.SphereGeometry(0.3, 14, 10), white, { pos: fork });
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const mid = [t.x + sx * 3.6 * branchSpread, 4.9, t.z + sz * 1.7];
      B.strut(fork, mid, 0.22, 0.15, white, 12);
      B.add(new THREE.SphereGeometry(0.17, 12, 8), white, { pos: mid });
      for (const k of [0, 1]) {
        const tip = [mid[0] + sx * (k ? 5.2 : 2.2) * branchSpread, r.soffit, mid[2] + sz * (k ? 0.6 : 2.2)];
        tip[0] = THREE.MathUtils.clamp(tip[0], r.x0 + 0.6, r.x1 - 0.6); tip[2] = THREE.MathUtils.clamp(tip[2], r.z0 + 0.6, r.z1 - 0.6);
        B.strut(mid, tip, 0.14, 0.1, white, 10);
        B.add(new THREE.CylinderGeometry(0.32, 0.12, 0.12, 12), white, { pos: [tip[0], r.soffit - 0.04, tip[2]] }); // flared node
        nodes.push(tip);
      }
    }
  }
  B.flush(grp);
  // soffit LED lattice (one plane facing down)
  const tex = latticeTexture(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(W / 12, D / 12);
  const soffitMat = new THREE.MeshStandardMaterial({ color: 0x20262c, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.2, roughness: 0.6, metalness: 0.1 });
  soffitMat.name = 'soffitLED';
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(W, D), soffitMat);
  soffit.rotation.x = Math.PI / 2; soffit.position.set(cx, r.soffit, cz); soffit.name = name + ':soffit'; soffit.receiveShadow = false;
  grp.add(soffit);
  // fascia on four faces (the street face gets roundels + text)
  const fH = roofT;
  const faces = [
    { len: W, pos: [cx, r.soffit + fH / 2, r.z0 - 0.06], ry: Math.PI, logos: true },
    { len: W, pos: [cx, r.soffit + fH / 2, r.z1 + 0.06], ry: 0, logos: true },
    { len: D, pos: [r.x1 + 0.06, r.soffit + fH / 2, cz], ry: Math.PI / 2, logos: true },
    { len: D, pos: [r.x0 - 0.06, r.soffit + fH / 2, cz], ry: -Math.PI / 2, logos: true },
  ];
  const fasciaMats = [];
  for (const f of faces) {
    const t = fasciaTexture(f.len, fH, { logos: f.logos, text: fasciaText });
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05, roughness: 0.35, metalness: 0.05 });
    fasciaMats.push(m);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(f.len + 0.12, fH), m);
    mesh.position.set(...f.pos); mesh.rotation.y = f.ry; mesh.name = name + ':fascia'; grp.add(mesh);
  }
  // light: down-lights, count scaled by tier (no shadows; the sun owns shadows)
  const spots = [];
  if (lights) {
    const n = Math.max(1, Math.min(trees.length * 2, (ctx.tier?.maxLights || 4) - 2));
    for (let i = 0; i < n; i++) {
      const t = trees[i % trees.length], sx = i < trees.length ? -1 : 1;
      const L = new THREE.SpotLight(0xfff4e6, 0, 26, 1.15, 0.7, 1.4);
      L.position.set(t.x + sx * W * 0.22, r.soffit - 0.1, t.z); L.target.position.set(t.x + sx * W * 0.22, 0, t.z);
      grp.add(L, L.target); spots.push(L);
    }
  }
  const reduced = () => ctx.settings.reducedMotion;
  ctx.addSystem(name + ':light', (dt, time) => {
    const night = U.uNight.value;
    const breathe = reduced() ? 1 : 0.93 + 0.07 * Math.sin(time * Math.PI * 2 * 0.1); // 0.1 Hz
    soffitMat.emissiveIntensity = (0.75 - 0.47 * night) * breathe; // night exposure is ~4x day: keep LEDs from blowing out
    for (const m of fasciaMats) m.emissiveIntensity = 0.03 + 0.1 * night;
    for (const L of spots) L.intensity = night * 12;
  }, { hz: 15 });
  ctx.colliders.addBox && trees.forEach((t) => ctx.colliders.addCircle(t.x, t.z, 0.5, { y1: 7, tag: 'column' }));
  return { group: grp, nodes, soffit, spots };
}
