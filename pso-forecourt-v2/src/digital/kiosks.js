// KIOSK HARDWARE + WORLD INTERACTION (WS8.2). Builds in-lane kiosks (car-window
// height, every island), freestanding totems, the drive-thru speaker post and menu
// board; wires raycast clicks (centre ray when the pointer is locked, mouse ray
// otherwise) and an "E — Use kiosk" focus mode that frames the screen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { IN_LANE_KIOSKS, FREE_KIOSKS, DRIVE_THRU, KERB_H } from '../site/plan.js';
import { materials, emissive, BRAND } from '../engine/materials.js';
import { mkCanvas, FONTS } from '../engine/textures.js';
import { drawLogo } from '../ui/brandassets.js';
import { createKioskUI } from './kioskui.js';
import { CATEGORIES, itemsIn, fmtPKR, PRICE_LABEL } from '../sim/menu.js';
import { C, box, text, ur, drawItemArt } from './draw.js';

export function installKiosks(ctx, app) {
  const M = materials();
  const batches = new Map(); // material -> geometries (world space)
  const add = (mat, geo, m4) => { geo.applyMatrix4(m4); if (!batches.has(mat)) batches.set(mat, []); batches.get(mat).push(geo); };
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const local = (base, x, y, z, rx = 0) => base.clone().multiply(tmpM.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, 0, 0)), one));
  const ledMat = emissive(BRAND.ledGreen, 2.2); ledMat.name = 'kiosk-led';
  const blackGloss = M.black;
  const headerTex = (() => {
    const c = mkCanvas(512, 160), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, BRAND.psoBlue); gr.addColorStop(1, '#0b3a78'); g.fillStyle = gr; g.fillRect(0, 0, 512, 160);
    g.fillStyle = BRAND.psoGreen; g.fillRect(0, 148, 512, 12);
    drawLogo(g, 'roundel', 12, 14, 120, 120);
    g.fillStyle = '#fff'; g.font = `800 50px ${FONTS.latin}`; g.textBaseline = 'middle'; g.fillText('ORDER HERE', 146, 52);
    g.font = `600 40px ${FONTS.naskh}`; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText('یہاں آرڈر کریں', 500, 112); g.direction = 'ltr';
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const headerMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: headerTex, emissiveIntensity: 1.2, roughness: 0.4 });
  const kiosks = [];

  function makeScreen(k, w, h, px, ui) {
    const s = ctx.screens.create({ id: `kiosk-${k.id}`, w, h, px, hz: 4, emissive: 1.05, maxDist: 40, draw: (g, W, H, t) => ui.draw(g, W, H, t) });
    return s;
  }
  function inLane(a, { channel = 'in-lane-kiosk', kind = 'in-lane', label, y0 = KERB_H, h = a.height || 1.25 }) {
    const base = new THREE.Matrix4().compose(new THREE.Vector3(a.x, y0, a.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a.yaw, 0)), one);
    add(M.gunmetal, new THREE.BoxGeometry(0.5, 0.08, 0.34), local(base, 0, 0.04, 0));
    add(M.psoBlue, new THREE.BoxGeometry(0.16, h - 0.5, 0.13), local(base, 0, 0.08 + (h - 0.5) / 2, -0.01));
    add(M.darkPanel, new THREE.BoxGeometry(0.58, 0.9, 0.12), local(base, 0, h, 0));
    add(M.white, new THREE.BoxGeometry(0.6, 0.1, 0.13), local(base, 0, h + 0.47, 0));
    add(M.psoGreen, new THREE.BoxGeometry(0.6, 0.025, 0.135), local(base, 0, h + 0.41, 0));
    add(ledMat, new THREE.BoxGeometry(0.5, 0.012, 0.005), local(base, 0, h + 0.47, 0.066));
    add(blackGloss, new THREE.BoxGeometry(0.16, 0.07, 0.05), local(base, 0.14, h - 0.39, 0.075)); // card reader
    add(M.steel, new THREE.BoxGeometry(0.1, 0.05, 0.02), local(base, -0.15, h - 0.39, 0.065)); // speaker grille
    if (kind === 'drive') { add(M.psoBlue, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 18), local(base, 0, h + 0.6, 0.02, Math.PI / 2)); add(M.steel, new THREE.CylinderGeometry(0.09, 0.09, 0.09, 18), local(base, 0, h + 0.6, 0.03, Math.PI / 2)); }
    const ui = createKioskUI({ id: a.id, kind, channel, label: label || `In-lane kiosk · island ${a.island}`, app });
    const s = makeScreen(a, 0.42, 0.672, 420, ui);
    s.mesh.position.set(0, h + 0.01, 0.062); const grp = new THREE.Group(); grp.position.set(a.x, y0, a.z); grp.rotation.y = a.yaw; grp.add(s.mesh); ctx.scene.add(grp);
    ctx.colliders.addCircle(a.x, a.z, 0.3, { y1: h + 0.6, tag: 'kiosk' });
    return { id: a.id, a, ui, s, kind, grp, standY: y0, h };
  }
  function totem(a) {
    const base = new THREE.Matrix4().compose(new THREE.Vector3(a.x, 0, a.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a.yaw, 0)), one);
    add(M.gunmetal, new THREE.BoxGeometry(0.8, 0.06, 0.4), local(base, 0, 0.03, 0));
    add(M.psoBlue, new THREE.BoxGeometry(0.72, 1.9, 0.3), local(base, 0, 1.01, 0));
    add(M.white, new THREE.BoxGeometry(0.62, 1.0, 0.02), local(base, 0, 1.38, 0.155));
    add(M.psoGreen, new THREE.BoxGeometry(0.73, 0.05, 0.31), local(base, 0, 0.3, 0));
    add(M.psoYellow, new THREE.BoxGeometry(0.73, 0.02, 0.31), local(base, 0, 0.34, 0));
    add(blackGloss, new THREE.BoxGeometry(0.2, 0.09, 0.06), local(base, 0.16, 0.74, 0.17));
    add(M.steel, new THREE.BoxGeometry(0.4, 0.04, 0.12), local(base, 0, 0.66, 0.2)); // shelf
    add(ledMat, new THREE.BoxGeometry(0.012, 1.7, 0.012), local(base, 0.355, 1.05, 0.15));
    add(ledMat, new THREE.BoxGeometry(0.012, 1.7, 0.012), local(base, -0.355, 1.05, 0.15));
    const hdr = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.225), headerMat); hdr.position.set(0, 2.08, 0.152);
    add(M.darkPanel, new THREE.BoxGeometry(0.74, 0.25, 0.3), local(base, 0, 2.08, 0));
    const ui = createKioskUI({ id: a.id, kind: 'free', channel: 'kiosk', label: 'Freestanding kiosk · canopy edge', app });
    const s = makeScreen(a, 0.52, 0.832, 460, ui);
    s.mesh.position.set(0, 1.38, 0.168); s.mesh.rotation.x = -0.0;
    const grp = new THREE.Group(); grp.position.set(a.x, 0, a.z); grp.rotation.y = a.yaw; grp.add(s.mesh, hdr); ctx.scene.add(grp);
    ctx.colliders.addBox(a.x - 0.4, a.z - 0.25, a.x + 0.4, a.z + 0.25, { y1: 2.3, tag: 'kiosk' });
    return { id: a.id, a, ui, s, kind: 'free', grp, standY: 0, h: 1.38 };
  }
  for (const a of IN_LANE_KIOSKS) kiosks.push(inLane(a, {}));
  for (const a of FREE_KIOSKS) kiosks.push(totem(a));
  // drive-thru: speaker post kiosk on the driver side facing the lane (east) + wall-mounted menu board
  const sp = { id: 'kdt', x: DRIVE_THRU.speaker.x, z: DRIVE_THRU.speaker.z, yaw: DRIVE_THRU.speaker.yaw, island: 'drive-thru', height: 1.3 };
  kiosks.push(inLane(sp, { channel: 'drive-thru', kind: 'drive', label: 'Drive-thru · speak or tap', y0: 0, h: 1.3 }));
  {
    const b = DRIVE_THRU.board; const base = new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.yaw, 0)), one);
    for (const sx of [-0.95, 0.95]) add(M.gunmetal, new THREE.BoxGeometry(0.12, 1.1, 0.12), local(base, sx, 0.55, -0.05));
    add(M.darkPanel, new THREE.BoxGeometry(2.24, 1.6, 0.16), local(base, 0, 1.9, -0.05));
    add(M.psoBlue, new THREE.BoxGeometry(2.3, 0.22, 0.2), local(base, 0, 2.8, -0.05));
    add(ledMat, new THREE.BoxGeometry(2.2, 0.015, 0.01), local(base, 0, 2.69, 0.05));
    const s = ctx.screens.create({ id: 'drive-thru-board', w: 2.1, h: 1.46, px: 640, hz: 2, emissive: 1.1, maxDist: 60 });
    const slides = CATEGORIES.filter((c) => ['hot', 'cold', 'bites', 'grab'].includes(c.id)).map((c) => ({ dur: 9, draw: (g, W, H, t, sc, pt) => drawMenuBoard(g, W, H, t, c, pt) }));
    s.setPlaylist(slides);
    s.mesh.position.set(0, 1.9, 0.035);
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.2), headerMat); lb.position.set(0, 2.8, 0.052);
    const grp = new THREE.Group(); grp.position.set(b.x, 0, b.z); grp.rotation.y = b.yaw; grp.add(s.mesh, lb); ctx.scene.add(grp);
  }
  // merge static housings (one draw call per material)
  const housing = new THREE.Group(); housing.name = 'kiosk-housings';
  for (const [mat, geos] of batches) { const m = new THREE.Mesh(mergeGeometries(geos.map((g0) => g0.index ? g0.toNonIndexed() : g0)), mat); m.castShadow = true; m.receiveShadow = true; housing.add(m); geos.forEach((g0) => g0.dispose()); }
  ctx.scene.add(housing);

  /* ---------------- interaction ---------------- */
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  const screenMeshes = () => kiosks.map((k) => k.s.mesh);
  let focus = null; const camGoal = { pos: new THREE.Vector3(), look: new THREE.Vector3() }; const look = new THREE.Vector3(); let focusT = 0;
  const canvas = ctx.renderer.domElement;
  function pick(ev) {
    if (document.pointerLockElement) ndc.set(0, 0);
    else { const r = canvas.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); }
    ray.setFromCamera(ndc, ctx.camera); ray.far = focus ? 3 : 4.5;
    const hits = ray.intersectObjects([...screenMeshes(), ...(app.extraPickables?.() || [])], false);
    return hits[0] || null;
  }
  function onClick(ev) {
    if (ev.target !== canvas || ctx.panels?.isOpen?.() || !ctx.started) return;
    const h = pick(ev);
    const k = h && kiosks.find((x) => x.s.mesh === h.object);
    if (k && h.uv) {
      k.ui.click(h.uv.x * k.s.W, (1 - h.uv.y) * k.s.H); k.s.redraw();
      ctx.bus.emit('kiosk:tap', { id: k.id, page: k.ui.st.page });
      ev.stopPropagation(); return;
    }
    if (h && app.onPick?.(h)) { ev.stopPropagation(); return; }
    if (focus) ev.stopPropagation(); // stay in kiosk mode (no pointer lock)
  }
  addEventListener('click', onClick, true);

  function enterFocus(k) {
    focus = k; focusT = 0; k.ui.focused = true; if (k.ui.st.page === 'attract') k.ui.go('home');
    const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), k.a.yaw);
    const c = new THREE.Vector3(); k.s.mesh.getWorldPosition(c);
    const dist = ctx.mode === 'vehicle' ? 1.05 : 0.78;
    camGoal.pos.copy(c).addScaledVector(n, dist); camGoal.look.copy(c);
    look.copy(ctx.camera.position).add(ctx.camera.getWorldDirection(new THREE.Vector3()));
    if (ctx.player && ctx.mode === 'foot') ctx.player.enabled = false;
    document.exitPointerLock?.();
    ctx.toast('Kiosk: <b>click</b> the screen to order · <b>E</b>, <b>Esc</b> or move to leave', 'good', 5);
    ctx.bus.emit('kiosk:focus', { id: k.id });
    app.insightKiosk?.();
  }
  function exitFocus() {
    if (!focus) return; focus.ui.focused = false; focus = null;
    if (ctx.player && ctx.mode === 'foot') ctx.player.enabled = true;
    ctx.bus.emit('kiosk:focus', { id: null });
  }
  ctx.act.on('menu', exitFocus);
  for (const k of kiosks) {
    const c = new THREE.Vector3(); k.s.mesh.getWorldPosition(c);
    ctx.addInteractable({ id: 'kiosk-' + k.id, pos: { x: c.x, y: c.y, z: c.z }, r: k.kind === 'free' ? 2.2 : 3.4, modes: k.kind === 'free' ? ['foot'] : ['foot', 'vehicle'],
      label: () => (focus === k ? 'Leave kiosk' : k.kind === 'drive' ? 'Use drive-thru kiosk' : 'Use kiosk'), use: () => (focus === k ? exitFocus() : enterFocus(k)) });
  }
  ctx.addSystem('kiosk-focus', (dt) => {
    for (const k of kiosks) { k.ui.tick(dt); k.s.hz = focus === k ? 8 : k.ui.st.page === 'attract' ? 3 : 5; }
    if (!focus) return;
    focusT += dt;
    const inp = ctx.input;
    if (focusT > 0.5 && inp && ['forward', 'back', 'left', 'right', 'throttle', 'brake'].some((a) => inp.down(a))) { exitFocus(); return; }
    const kk = 1 - Math.exp(-dt * 6);
    ctx.camera.position.lerp(camGoal.pos, kk); look.lerp(camGoal.look, kk); ctx.camera.lookAt(look);
  }, { order: 95 });

  return { kiosks, focus: (id) => { const k = kiosks.find((x) => x.id === id); if (k) enterFocus(k); return !!k; }, unfocus: exitFocus, focused: () => focus?.id || null, get: (id) => kiosks.find((x) => x.id === id) };
}

function drawMenuBoard(g, W, H, t, cat, pt) {
  const k = W / 640; g.save(); g.scale(k, k);
  const h = H / k;
  g.fillStyle = '#0b0f14'; g.fillRect(0, 0, 640, h);
  g.fillStyle = cat.colour; g.fillRect(0, 0, 640, 70);
  drawLogo(g, 'vibe', 14, 8, 120, 54);
  text(g, cat.en, 150, 36, 34, { maxW: 300 }); ur(g, cat.ur, 626, 38, 30, { align: 'right', maxW: 170 });
  const items = itemsIn(cat.id);
  items.slice(0, 4).forEach((it, i) => {
    const x = 16 + (i % 2) * 312, y = 86 + Math.floor(i / 2) * 170; const a = Math.min(1, Math.max(0, (pt - i * 0.25) / 0.5));
    g.globalAlpha = a;
    box(g, x, y, 300, 158, 14, '#162033');
    drawItemArt(g, it.icon, x + 70, y + 80, 120, t + i, cat.colour + '44');
    text(g, it.en, x + 140, y + 50, 21, { maxW: 150 }); ur(g, it.ur, x + 290, y + 90, 18, { align: 'right', maxW: 150, color: '#cfe1f4' });
    text(g, fmtPKR(it.price), x + 140, y + 128, 24, { color: C.yellow, maxW: 150 });
    g.globalAlpha = 1;
  });
  text(g, `${PRICE_LABEL} · order at the speaker post or in the PSO app`, 320, h - 16, 14, { align: 'center', color: '#8fa2b8', weight: 500, maxW: 610 });
  g.restore();
}
