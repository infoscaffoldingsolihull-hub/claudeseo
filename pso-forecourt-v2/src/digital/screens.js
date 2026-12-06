// SCREEN MANAGER (core, used by every workstream). Canvas-texture screens redrawn
// at low Hz (never per frame), only when near/visible, round-robin to cap cost.
//   const s = ctx.screens.create({ id, w: 3, h: 1.7, px: 512, draw(g, W, H, t, s){...}, hz: 4, emissive: 1.6, mesh?: existing })
//   s.mesh (PlaneGeometry facing +Z), s.setDraw(fn), s.state (free object), s.dispose()
// Playlists: s.setPlaylist([{ dur: 8, draw }...]) rotates with a 0.5 s wipe.
// Photo-safe: drawing code must not flash; the manager clamps changes to >= 0.35 s.
import * as THREE from 'three';
import { U } from '../engine/materials.js';

export function createScreens(ctx) {
  const srng = ctx.rng('screens');
  const list = [];
  let budgetMs = 2.5, rr = 0;
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), tmp = new THREE.Vector3();
  const api = {
    list,
    create(o) {
      const pxW = o.px || 512, pxH = Math.round(pxW * (o.h / o.w));
      const c = document.createElement('canvas'); c.width = pxW; c.height = pxH;
      const g = c.getContext('2d');
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.emissive ?? 1.4, roughness: 0.25, metalness: 0.1 });
      mat.toneMapped = true;
      const mesh = o.mesh || new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat);
      if (o.mesh) o.mesh.material = mat;
      mesh.name = `screen:${o.id}`;
      const s = {
        id: o.id, mesh, canvas: c, g, tex, mat, hz: o.hz || 4, acc: srng(), draw: o.draw || null, state: o.state || {}, W: pxW, H: pxH,
        playlist: null, pi: 0, pt: 0, maxDist: o.maxDist || 90, alwaysOn: !!o.alwaysOn, base: o.emissive ?? 1.4,
        setDraw(fn) { s.draw = fn; s.acc = 99; },
        setPlaylist(items) { s.playlist = items; s.pi = 0; s.pt = 0; s.acc = 99; },
        redraw() { s.acc = 99; },
        dispose() { tex.dispose(); mat.dispose(); if (!o.mesh) mesh.geometry.dispose(); const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); },
      };
      list.push(s);
      return s;
    },
    setBudget(ms) { budgetMs = ms; },
  };
  // Draw distance for small screens (draw calls): a screen under ~1.8 m across stops being drawn once it is only a few
  // pixels tall; the device housing behind it stays. Distance per metre of screen radius scales with the tier.
  let visAcc = 0; const visK = () => ({ low: 70, medium: 100 }[ctx.tier?.id] ?? 150);
  ctx.addSystem('screens:vis', (dt) => {
    visAcc += dt; if (visAcc < 0.25) return; visAcc = 0;
    const cam = ctx.camera.position, k = visK();
    for (const s of list) {
      if (s.alwaysOn || !s.mesh.parent) continue;
      if (s.visR === undefined) { const g = s.mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); s.mesh.getWorldScale(tmp); s.visR = g.boundingSphere ? g.boundingSphere.radius * Math.max(tmp.x, tmp.y, tmp.z) : 9; }
      if (s.visR > 0.9) continue;
      s.mesh.getWorldPosition(tmp); const d = tmp.distanceTo(cam), lim = 18 + k * s.visR;
      if (!s._far && d > lim + 2) { if (s.mesh.visible) { s.mesh.visible = false; s._far = true; } }
      else if (s._far && d < lim) { s.mesh.visible = true; s._far = false; }
    }
  }, { order: 49 });
  ctx.addSystem('screens', (dt, t) => {
    pm.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    const t0 = performance.now(); const n = list.length;
    for (let k = 0; k < n; k++) {
      const s = list[(rr + k) % n];
      s.acc += dt;
      if (s.playlist) { s.pt += dt; const cur = s.playlist[s.pi]; if (cur && s.pt > (cur.dur || 8)) { s.pt = 0; s.pi = (s.pi + 1) % s.playlist.length; s.acc = 99; } }
      // night: screens dim slightly to stay calm; day: brighter for sunlight readability
      s.mat.emissiveIntensity = s.base * (1.25 - U.uNight.value * 0.45);
      if (s.acc < 1 / s.hz) continue;
      if (!s.alwaysOn) {
        s.mesh.getWorldPosition(tmp);
        if (tmp.distanceTo(ctx.camera.position) > s.maxDist) continue;
        if (s.mesh.geometry && !s.mesh.geometry.boundingSphere) s.mesh.geometry.computeBoundingSphere();
        if (!frustum.intersectsObject(s.mesh)) continue;
      }
      if (performance.now() - t0 > budgetMs) { rr = (rr + k) % n; return; }
      s.acc = 0;
      const fn = s.playlist ? s.playlist[s.pi]?.draw : s.draw;
      if (!fn) continue;
      try { fn(s.g, s.W, s.H, t, s, s.playlist ? s.pt : 0); s.tex.needsUpdate = true; } catch (e) { s.draw = null; s.playlist = null; ctx.diag.errors.push({ name: 'screen:' + s.id, msg: String(e.message) }); }
    }
    rr = (rr + 1) % Math.max(1, n);
  }, { order: 50 });
  return api;
}
