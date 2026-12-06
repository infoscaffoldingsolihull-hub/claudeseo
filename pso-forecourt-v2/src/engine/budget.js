// DRAW-CALL BUDGET (§7). After boot: small props stop casting shadows (the shadow pass
// otherwise doubles their cost) and are distance-culled in proportion to their size.
// Thresholds scale by tier. Objects can opt out with userData.noCull / userData.keepShadow.
import * as THREE from 'three';

const CFG = {
  low: { shadowR: 2.5, cullK: 30, minD: 16, maxR: 7, interiorD: 12 },
  medium: { shadowR: 0.9, cullK: 70, minD: 22, maxR: 5, interiorD: 18 },
  exhibition: { shadowR: 0.4, cullK: 110, minD: 30 },
  high: { shadowR: 0.25, cullK: 160, minD: 40 },
  ultra: { shadowR: 0.12, cullK: 240, minD: 60 },
};

export function installBudget(ctx) {
  const items = []; // {o, r, c: Vector3 local centre}
  const interiors = []; // whole '*-interior' groups: drawn only when the camera is near or inside the building
  const sphere = new THREE.Sphere(), wp = new THREE.Vector3();
  let cfg = CFG[ctx.tier?.id] || CFG.exhibition;
  const radius = (o) => { const g = o.geometry; if (!g) return 99; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere) return 99; const s = o.getWorldScale(wp); return g.boundingSphere.radius * Math.max(s.x, s.y, s.z); };
  let seen = new WeakSet();
  function scan(fresh = true) {
    if (fresh) { items.length = 0; seen = new WeakSet(); interiors.length = 0; }
    ctx.scene.updateMatrixWorld(true);
    let shadowOff = 0;
    ctx.scene.traverse((o) => {
      if (seen.has(o)) return; seen.add(o);
      if (/-interior$/.test(o.name) && o.name !== 'car-interior') interiors.push({ o, box: new THREE.Box3().setFromObject(o) });
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.noCull) return;
      if (o.name.startsWith('screen:')) return; // screens manage themselves
      const r = radius(o);
      if (r < cfg.shadowR && o.castShadow && !o.userData.keepShadow) { o.castShadow = false; o.userData._budgetShadow = true; shadowOff++; }
      if (r < (cfg.maxR || 4)) { sphere.copy(o.geometry.boundingSphere); items.push({ o, r, c: sphere.center.clone(), base: o.visible }); }
    });
    if (fresh) ctx.diag.lines.push(`budget: ${shadowOff} small meshes no longer cast shadows; ${items.length} size-culled`);
  }
  let k = 0;
  ctx.addSystem('budget:cull', () => {
    const cam = ctx.camera.position, n = items.length; if (!n) return;
    const near = cfg.interiorD ?? 22;
    // Cull an interior by hiding its non-light children only: hiding the group would also hide its fill light, and a
    // changing light count forces every lit material in view to recompile (the café front flashing blank/white).
    const setKids = (o, v) => { for (const c of o.children) { if (c.isLight) continue; if (!v) { c.userData._ivis = c.visible; c.visible = false; } else if (c.userData._ivis !== undefined) { c.visible = c.userData._ivis; delete c.userData._ivis; } } };
    for (const it of interiors) { const far = it.box.distanceToPoint(cam) > near; if (far) { if (!it.o.userData._culled) { setKids(it.o, false); it.o.userData._culled = true; } } else if (it.o.userData._culled) { setKids(it.o, true); it.o.userData._culled = false; } }
    const per = Math.ceil(n / 4); // whole list every 4 ticks
    for (let j = 0; j < per; j++) {
      const it = items[(k + j) % n]; const o = it.o;
      if (!o.parent) continue;
      wp.copy(it.c).applyMatrix4(o.matrixWorld);
      const far = wp.distanceTo(cam) > Math.max(cfg.minD, it.r * cfg.cullK);
      if (far) { if (o.visible) { o.visible = false; o.userData._culled = true; } }
      else if (o.userData._culled) { o.visible = true; o.userData._culled = false; }
    }
    k = (k + per) % n;
  }, { hz: 16, order: 98 });
  ctx.bus.on('boot:done', () => setTimeout(scan, 0));
  // props built lazily after boot (player vehicles, spawned NPCs) join the list every few seconds
  ctx.addSystem('budget:rescan', () => { if (items.length) scan(false); }, { hz: 1, order: 97 });
  ctx.bus.on('tier:change', () => { cfg = CFG[ctx.tier?.id] || cfg; for (const it of items) if (it.o.userData._budgetShadow) { it.o.castShadow = true; it.o.userData._budgetShadow = false; } setTimeout(scan, 0); });
  return { scan, items };
}
