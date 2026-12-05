// SAFETY SHOWCASE: underground tank farm (manholes, dip points), vent stacks, fill-point
// cabinet, spill kit, trilingual HSE signage, helmet-care station with UV cabinet,
// tanker decanting procedure (act 'decant'), Safety X-ray (Z) and Safety drill (Y).
import * as THREE from 'three';
import { materials, std, BRAND, U } from '../../engine/materials.js';
import { mkCanvas, canvasTexture, FONTS } from '../../engine/textures.js';
import { TANKS, VENTS, FILL_POINTS, TANKER_STOP, HELMET_CARE, DISPENSERS, ZONES, hazardZones, ROUTES, ASSEMBLY, LANES } from '../../site/plan.js';
import { GRADE_INFO } from '../../sim/fuel.js';
import { createBatch } from './batch.js';

export { ASSEMBLY };
const VX = VENTS.reduce((a, v) => a + v.x, 0) / VENTS.length; // vent stack group centre
const GRADE_COL = { premier: '#00A65A', hioctane: '#12509E', diesel: '#FFD520' };

/** Trilingual sign texture. rows: [{en, ur, sd}] with an optional pictogram painter. */
export function hseSign({ en, ur, sd, bg = '#ffffff', fg = '#111111', band = '#c81e1e', icon = null, w = 512, h = 640 }) {
  const c = mkCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = band; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
  if (icon) icon(g, w / 2, h * 0.3, h * 0.2);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${h * 0.068}px ${FONTS.latin}`; g.fillText(en, w / 2, h * 0.6, w - 40);
  g.direction = 'rtl';
  g.font = `400 ${h * 0.06}px ${FONTS.nastaliq}`; g.fillText(ur, w / 2, h * 0.74, w - 40);
  g.font = `400 ${h * 0.055}px ${FONTS.naskh}`; g.fillText(sd, w / 2, h * 0.88, w - 40);
  return canvasTexture(c);
}
const noIcon = (draw) => (g, x, y, r) => { g.save(); draw(g, x, y, r); g.strokeStyle = '#c81e1e'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.7, y - r * 0.7); g.lineTo(x + r * 0.7, y + r * 0.7); g.stroke(); g.restore(); };
const cig = (g, x, y, r) => { g.fillStyle = '#222'; g.fillRect(x - r * 0.6, y - r * 0.1, r * 1.1, r * 0.2); g.fillStyle = '#e66'; g.fillRect(x + r * 0.5, y - r * 0.1, r * 0.12, r * 0.2); };
const phone = (g, x, y, r) => { g.fillStyle = '#222'; g.fillRect(x - r * 0.28, y - r * 0.5, r * 0.56, r); g.fillStyle = '#9bd'; g.fillRect(x - r * 0.2, y - r * 0.38, r * 0.4, r * 0.66); };
const engine = (g, x, y, r) => { g.fillStyle = '#222'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${r * 0.4}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('OFF', x, y); };
export const SIGNS = {
  noSmoking: { en: 'NO SMOKING', ur: 'سگریٹ نوشی منع ہے', sd: 'سگريٽ ڇڪڻ منع آهي', icon: noIcon(cig) },
  noPhone: { en: 'NO MOBILE PHONES', ur: 'موبائل فون کا استعمال منع ہے', sd: 'موبائل فون جو استعمال منع آهي', icon: noIcon(phone) },
  engineOff: { en: 'SWITCH OFF ENGINE', ur: 'انجن بند کریں', sd: 'انجڻ بند ڪريو', icon: engine },
};

export function buildSafety(ctx, parent, svc) {
  const M = materials();
  const grp = new THREE.Group(); grp.name = 'safety'; parent.add(grp);
  const B = createBatch('safety');
  // ---- tank farm (manholes + dip caps; tanks are underground) ----
  for (const t of TANKS) {
    for (const dx of [-2.2, 0, 2.2]) B.cyl(0.42, 0.42, 0.03, M.gunmetal, [t.x + dx * 0 , 0.015, t.z + dx], [0, 0, 0], 20);
    const lid = std({ color: GRADE_COL[t.grade], roughness: 0.5 }); lid.name = 'lid' + t.id;
    B.cyl(0.18, 0.18, 0.04, lid, [t.x, 0.035, t.z]);
  }
  B.box(ZONES.tankFarm.x1 - ZONES.tankFarm.x0, 0.012, 0.15, M.psoYellow, [(ZONES.tankFarm.x0 + ZONES.tankFarm.x1) / 2, 0.006, ZONES.tankFarm.z0]);
  B.box(ZONES.tankFarm.x1 - ZONES.tankFarm.x0, 0.012, 0.15, M.psoYellow, [(ZONES.tankFarm.x0 + ZONES.tankFarm.x1) / 2, 0.006, ZONES.tankFarm.z1]);
  // ---- vents: three stacks with flame arrestor caps, on a frame, above roof-line distance ----
  for (const v of VENTS) { B.cyl(0.05, 0.05, v.h, M.steel, [v.x, v.h / 2, v.z]); B.cyl(0.09, 0.07, 0.22, M.gunmetal, [v.x, v.h + 0.1, v.z]); B.add(new THREE.ConeGeometry(0.14, 0.12, 12), M.gunmetal, { pos: [v.x, v.h + 0.3, v.z] }); }
  B.box(2.6, 0.08, 0.08, M.steel, [VX, 3.2, VENTS[0].z]); B.box(2.6, 0.08, 0.08, M.steel, [VX, 1.2, VENTS[0].z]);
  ctx.colliders.addBox(VX - 1.5, VENTS[0].z - 0.3, VX + 1.5, VENTS[0].z + 0.3, { y1: 5, tag: 'vents' });
  // ---- fill-point cabinet (locked, colour-coded couplings), spill kit, earthing reel ----
  const fx = (FILL_POINTS[0].x + FILL_POINTS[2].x) / 2, fz = FILL_POINTS[0].z - 0.6;
  B.box(3.4, 1.0, 0.7, M.white, [fx, 0.5, fz]); B.box(3.42, 0.08, 0.72, M.psoGreen, [fx, 1.0, fz]);
  for (const f of FILL_POINTS) { const c = std({ color: GRADE_COL[f.grade], roughness: 0.4 }); c.name = 'coupling-' + f.grade; B.cyl(0.08, 0.08, 0.16, c, [f.x, 0.75, fz + 0.36], [Math.PI / 2, 0, 0]); }
  ctx.colliders.addBox(fx - 1.7, fz - 0.35, fx + 1.7, fz + 0.35, { y1: 1, tag: 'fill' });
  B.box(0.8, 0.9, 0.6, M.psoYellow, [fx + 2.6, 0.45, fz]); // spill kit
  B.cyl(0.25, 0.25, 0.4, M.red, [fx + 3.5, 0.2, fz]); // sand bucket
  B.cyl(0.22, 0.22, 0.08, M.psoYellow, [fx - 2.2, 0.9, fz], [Math.PI / 2, 0, 0]); B.box(0.08, 0.9, 0.08, M.steel, [fx - 2.2, 0.45, fz]); // earthing reel
  // ---- HSE signs: at each island end post, by the vents and fill point ----
  const signMats = Object.fromEntries(Object.entries(SIGNS).map(([k, s]) => { const m = std({ map: hseSign(s), roughness: 0.6 }); m.name = 'sign-' + k; return [k, m]; }));
  const post = (x, z, key, yaw = 0, h = 2.2) => { B.cyl(0.04, 0.04, h, M.steel, [x, h / 2, z]); B.add(new THREE.PlaneGeometry(0.5, 0.62), signMats[key], { pos: [x + Math.sin(yaw) * 0.05, h - 0.3, z + Math.cos(yaw) * 0.05], rot: [0, yaw, 0] }); B.add(new THREE.PlaneGeometry(0.5, 0.62), signMats[key], { pos: [x - Math.sin(yaw) * 0.05, h - 0.3, z - Math.cos(yaw) * 0.05], rot: [0, yaw + Math.PI, 0] }); ctx.colliders.addCircle(x, z, 0.1, { y1: h }); };
  (() => { const C = ZONES.canopy, Mo = ZONES.moto, Sc = ZONES.shaheenCanopy; return [[C.x1 + 1.5, C.z0 - 2, 'engineOff', Math.PI / 2], [C.x1 + 1.5, C.z1, 'noSmoking', Math.PI / 2], [C.x0 - 1.5, C.z0 - 2, 'noPhone', -Math.PI / 2], [VX + 3, VENTS[0].z - 1.4, 'noSmoking', 0], [FILL_POINTS[0].x - 2.5, FILL_POINTS[0].z + 1.2, 'noPhone', Math.PI], [Mo.x0 - 1, Mo.z0 - 1, 'engineOff', Math.PI / 2], [Sc.x1 + 1.5, Sc.z0 - 1, 'noPhone', Math.PI / 2]]; })().forEach(([x, z, k, y]) => post(x, z, k, y));
  // ---- assembly point ----
  const ap = mkCanvas(256, 320), g = ap.getContext('2d'); g.fillStyle = '#0a8a3a'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#fff'; g.font = `800 30px ${FONTS.latin}`; g.textAlign = 'center'; g.fillText('ASSEMBLY', 128, 230); g.fillText('POINT', 128, 264); g.font = `400 26px ${FONTS.nastaliq}`; g.fillText('جمع ہونے کی جگہ', 128, 298);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.arc(128 + Math.cos(a) * 55, 110 + Math.sin(a) * 55, 14, 0, 7); g.fill(); }
  const apm = std({ map: canvasTexture(ap), roughness: 0.6 }); apm.name = 'assembly';
  B.cyl(0.05, 0.05, 2.4, M.steel, [ASSEMBLY.x, 1.2, ASSEMBLY.z]); B.add(new THREE.PlaneGeometry(0.7, 0.88), apm, { pos: [ASSEMBLY.x - 0.06, 2.0, ASSEMBLY.z], rot: [0, -Math.PI / 2, 0] });
  // ---- helmet-care station with UV cabinet ----
  const hc = HELMET_CARE;
  B.box(1.6, 1.0, 0.6, M.white, [hc.x, 0.5, hc.z + 0.6]); B.box(1.62, 0.1, 0.62, M.psoBlue, [hc.x, 1.02, hc.z + 0.6]);
  B.box(0.7, 0.6, 0.5, M.darkPanel, [hc.x + 0.4, 1.4, hc.z + 0.6]);
  const hcs = hseSign({ en: 'FREE HELMET VISOR CARE', ur: 'ہیلمٹ وائزر کی مفت صفائی', sd: 'هيلمٽ وائزر جي مفت صفائي', bg: '#12509E', fg: '#fff', band: '#00A65A', w: 512, h: 400, icon: (g2, x, y, r) => { g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(x, y + r * 0.2, r, Math.PI, 0); g2.fill(); g2.fillStyle = '#79c3ff'; g2.fillRect(x - r * 0.2, y - r * 0.1, r * 1.1, r * 0.35); } });
  const hcm = std({ map: hcs, roughness: 0.5 }); hcm.name = 'helmetSign';
  B.box(0.06, 2.2, 0.06, M.steel, [hc.x - 0.75, 1.1, hc.z + 0.35]);
  B.add(new THREE.PlaneGeometry(0.9, 0.7), hcm, { pos: [hc.x - 0.75, 2.0, hc.z + 0.31], rot: [0, Math.PI, 0] });
  ctx.colliders.addBox(hc.x - 0.8, hc.z + 0.3, hc.x + 0.8, hc.z + 0.9, { y1: 1.7 });
  B.flush(grp);
  const uvMat = new THREE.MeshBasicMaterial({ color: 0x5a2bff }); const uv = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42), uvMat); uv.position.set(hc.x + 0.4, 1.4, hc.z + 0.34); uv.rotation.y = Math.PI; grp.add(uv);
  let uvOn = 0;
  ctx.addInteractable({ id: 'helmetCare', pos: new THREE.Vector3(hc.x, 1.1, hc.z), r: 2.2, label: 'Free helmet visor care', kind: 'service',
    use: () => { uvOn = 20; svc.helmetAtt.setAnim('wipe'); ctx.toast('Visor wiped with anti-fog cleaner; the helmet liner goes into the <b>UV cabinet</b> for 20 s. Free for every rider.', 'ok'); ctx.bus.emit('helmet:cleaned', { station: true }); setTimeout(() => svc.helmetAtt.setAnim('idle'), 4000); } });
  ctx.addSystem('safety:uv', (dt) => { uvOn = Math.max(0, uvOn - dt); const k = uvOn > 0 ? 1 : 0.08; uvMat.color.setRGB(0.35 * k, 0.17 * k, 1 * k); }, { hz: 8 });

  // ================= SAFETY X-RAY (Z) =================
  const xr = new THREE.Group(); xr.name = 'xray'; xr.visible = false; grp.add(xr);
  const xmat = (c, o = 0.35) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false });
  const lineMat = new THREE.LineBasicMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.9, depthTest: false });
  for (const t of TANKS) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(t.r, t.len - 2 * t.r, 6, 16), xmat(GRADE_COL[t.grade], 0.45));
    m.rotation.x = Math.PI / 2; m.position.set(t.x, -2.4, t.z); m.renderOrder = 10; xr.add(m);
    xr.add(label(`${t.id} · ${GRADE_INFO[t.grade].short} · 45 kL (SIMULATED)`, t.x, 0.9, t.z, GRADE_COL[t.grade]));
  }
  // product lines: each tank to each dispenser that sells it (simplified manifold), vent lines, fill lines
  const pts = [];
  for (const t of TANKS) for (const d of DISPENSERS) {
    if (d.kind === 'moto' && t.grade !== 'premier') continue;
    pts.push(new THREE.Vector3(t.x, -1.0, t.z), new THREE.Vector3(t.x, -0.6, d.z + 1), new THREE.Vector3(t.x, -0.6, d.z + 1), new THREE.Vector3(d.x, -0.6, d.z + 1), new THREE.Vector3(d.x, -0.6, d.z + 1), new THREE.Vector3(d.x, 0.2, d.z));
  }
  for (const v of VENTS) { const t = TANKS[VENTS.indexOf(v)]; pts.push(new THREE.Vector3(t.x, -1.0, t.z), new THREE.Vector3(v.x, -0.5, v.z), new THREE.Vector3(v.x, -0.5, v.z), new THREE.Vector3(v.x, v.h, v.z)); }
  for (const f of FILL_POINTS) { const t = TANKS.find((k) => k.grade === f.grade); pts.push(new THREE.Vector3(f.x, 0.6, f.z), new THREE.Vector3(f.x, -0.8, f.z), new THREE.Vector3(f.x, -0.8, f.z), new THREE.Vector3(t.x, -1.0, t.z)); }
  const ls = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat); ls.renderOrder = 11; xr.add(ls);
  // hazardous-area zones
  const ZC = { 'dispenser-housing': 0xff3b30, 'dispenser-ground': 0xffb020, vent: 0xff3b30, 'fill-point': 0xff7a00, 'tanker-bay': 0xffd520 };
  for (const z of hazardZones()) {
    let m;
    if (z.shape === 'cyl') { m = new THREE.Mesh(new THREE.CylinderGeometry(z.r, z.r, z.h, 40, 1, true), xmat(ZC[z.kind], 0.16)); m.position.set(z.x, z.h / 2, z.z); const disc = new THREE.Mesh(new THREE.CircleGeometry(z.r, 40), xmat(ZC[z.kind], 0.12)); disc.rotation.x = -Math.PI / 2; disc.position.set(z.x, 0.03, z.z); disc.renderOrder = 9; xr.add(disc); }
    else if (z.shape === 'box') { m = new THREE.Mesh(new THREE.BoxGeometry(z.hx * 2, z.h, z.hz * 2), xmat(ZC[z.kind], 0.18)); m.position.set(z.x, z.h / 2, z.z); }
    else { m = new THREE.Mesh(new THREE.SphereGeometry(z.r, 20, 12), xmat(ZC[z.kind], 0.22)); m.position.set(z.x, z.y, z.z); }
    m.renderOrder = 9; xr.add(m);
  }
  xr.add(label('Zone 1: inside dispenser housing + 0.5 m', DISPENSERS[0].x, 3.0, DISPENSERS[0].z, '#ff3b30'));
  xr.add(label('Zone 2: 6 m ground ring — no ignition sources', DISPENSERS[0].x, 2.2, DISPENSERS[0].z - 6.2, '#ffb020'));
  xr.add(label('Vent stacks: 1.5 m sphere around the tips', VX, 6.6, VENTS[0].z, '#ff3b30'));
  xr.add(label('Fill point: 3 m ring while decanting', FILL_POINTS[1].x, 2.4, FILL_POINTS[1].z - 3, '#ff7a00'));
  xr.add(label('Assembly point', ASSEMBLY.x, 3.2, ASSEMBLY.z, '#22e06b'));
  // escape route arrows (polyline to the assembly point)
  // forecourt -> east of the canopy -> past the building's east end -> parking lane -> park-wall gate -> garden
  const ex = ZONES.building.x1 + 2.5;
  const esc = [[0, (ZONES.canopy.z0 + ZONES.canopy.z1) / 2], [ZONES.canopy.x1 + 2, (ZONES.canopy.z0 + ZONES.canopy.z1) / 2], [ex, LANES.service], [ex, LANES.parking], [ZONES.parkWall.gateX, LANES.parking], [ZONES.parkWall.gateX, ZONES.parkWall.z + 1], [ASSEMBLY.x, ASSEMBLY.z]].map(([x, z]) => new THREE.Vector3(x, 0.08, z));
  const el2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(esc), new THREE.LineBasicMaterial({ color: 0x22e06b, depthTest: false })); el2.renderOrder = 12; xr.add(el2);
  const setXray = (on) => { xr.visible = on; const fc = ctx.services.forecourt; for (const g of [fc?.canopy?.group, fc?.moto?.group]) if (g) g.visible = !on && !ctx.services.exhibit?.baseline; ctx.bus.emit('xray', { on }); ctx.toast(on ? '<b>Safety X-ray</b>: underground tanks, product/vent/fill lines, hazardous-area zones and the escape route. Press Z to close.' : 'Safety X-ray off', 'info'); };
  ctx.act.on('xray', () => setXray(!xr.visible));

  // ================= SAFETY DRILL (Y) =================
  let drill = null;
  const steps = [
    [0, 'Drill: a small petrol spill at MPD 3. The attendant presses the EMERGENCY STOP — every dispenser is isolated.'],
    [5, 'Nozzles are hung up; customers are asked to switch off engines and stay out of the spill.'],
    [10, 'A second attendant brings the dry-powder extinguisher and stands up-wind; the spill kit and sand contain the petrol.'],
    [17, 'Everyone else walks calmly to the ASSEMBLY POINT in the family garden, through the park gate (green arrow in the X-ray).'],
    [24, 'The manager calls Rescue 1122 and the fire brigade (16) in a real fire, and keeps the entry gate closed.'],
    [32, 'Spill absorbed and bagged; area checked with the gas detector. ALL CLEAR — pumps reset one by one.'],
  ];
  function* drillJob() {
    ctx.bus.emit('drill:start', {}); ctx.services.audio?.play?.('alarm', { bus: 'forecourt' });
    let i = 0; const t0 = ctx.time;
    svc.setEstop(true);
    const walkers = svc.attendants.filter((a) => !a.busy).slice(0, 6);
    for (;;) {
      yield 0.25;
      const t = ctx.time - t0;
      while (i < steps.length && t >= steps[i][0]) { ctx.caption(steps[i][1], 'Safety drill'); ctx.bus.emit('drill:step', { i, text: steps[i][1] }); i++; if (i === 4) for (const [k, a] of walkers.entries()) svc.jobs.start((function* () { a.busy = true; yield* svc.walkTo(a, ASSEMBLY.x - 2 - (k % 3) * 0.9, ASSEMBLY.z - 3 - Math.floor(k / 3) * 0.9, 1.6); a.root.rotation.y = 0; a.setAnim('idle'); })()); }
      if (t > 40) break;
    }
    svc.setEstop(false);
    for (const a of walkers) svc.jobs.start((function* () { yield* svc.walkTo(a, a.home.x, a.home.z); a.root.rotation.y = a.homeFace; a.busy = false; })());
    ctx.bus.emit('drill:end', {}); drill = null;
  }
  ctx.act.on('drill', () => { if (drill) { ctx.toast('The safety drill is already running.', 'info'); return; } drill = svc.jobs.start(drillJob()); if (!xr.visible) setXray(true); });

  // ================= TANKER DECANTING =================
  const cones = [];
  const coneGeo = new THREE.ConeGeometry(0.18, 0.7, 12); coneGeo.translate(0, 0.35, 0);
  const coneMat = std({ color: 0xff6a00, roughness: 0.6 });
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(coneGeo, coneMat); c.visible = false; c.castShadow = true; grp.add(c); cones.push(c); }
  const TB = ZONES.tankerBay; // cone off the bay's open sides (north edge and both ends)
  const conePos = [[TB.x0, TB.z0 - 0.7], [TB.x0 + (TB.x1 - TB.x0) / 3, TB.z0 - 0.7], [TB.x0 + 2 * (TB.x1 - TB.x0) / 3, TB.z0 - 0.7], [TB.x1, TB.z0 - 0.7], [TB.x1 + 0.7, (TB.z0 + TB.z1) / 2], [TB.x0 - 0.7, (TB.z0 + TB.z1) / 2]];
  let decanting = false;
  function* decantJob() {
    decanting = true;
    const say = (t) => { ctx.caption(t, 'Tanker decanting'); ctx.bus.emit('tanker:decant', { text: t }); };
    let tanker = null;
    try { tanker = ctx.services.traffic?.spawnTanker?.(); } catch { tanker = null; }
    say('A PSO tanker arrives through the entry gate and follows the marked tanker route to the bay.');
    if (tanker?.arrived) { const t0 = performance.now(); yield () => tanker.arrived() || performance.now() - t0 > 20000; } else yield 3; // never stall the demo on a blocked route
    say('Engine off, handbrake on, wheel chocks placed. Cones close the bay; no vehicles may pass.');
    conePos.forEach(([x, z], i) => { cones[i].position.set(x, 0, z); cones[i].visible = true; }); yield 4;
    say('The earthing (bonding) clamp goes on first and stays on until the very end.'); yield 4;
    say('Product settles for 15 minutes (shortened here). The tanker seals and the delivery note are checked.'); yield 5;
    say('Dip the underground tank and the tanker compartments; check the water-finding paste; record the readings.'); yield 5;
    say('Hoses are connected grade-to-grade at the colour-coded fill point (green Premier, blue Hi-Octane, yellow Diesel).'); yield 4;
    say('Unloading by gravity. The driver and the manager stay with the hoses; spill kit and extinguisher ready. Fuelling continues only outside the 3 m fill-point zone.'); yield 8;
    say('Compartments empty: hoses drained and disconnected, caps back on, earthing clamp removed last. Final dips recorded.'); yield 5;
    cones.forEach((c) => (c.visible = false));
    say('Decanting complete. The tanker leaves by the exit gate.');
    tanker?.leave?.();
    decanting = false;
  }
  ctx.act.on('decant', () => { if (!decanting) svc.jobs.start(decantJob()); });
  ctx.addInteractable({ id: 'decant', pos: new THREE.Vector3(fx, 1, fz + 1), r: 2.5, label: 'Watch the tanker decanting procedure', kind: 'info', enabled: () => !decanting, use: () => ctx.act('decant') });
  return { group: grp, xray: xr, setXray, get decanting() { return decanting; } };
}

function label(text, x, y, z, col = '#fff') {
  const c = mkCanvas(512, 96), g = c.getContext('2d');
  g.fillStyle = 'rgba(6,14,24,0.82)'; g.beginPath(); g.roundRect(2, 2, 508, 92, 18); g.fill();
  g.fillStyle = col; g.fillRect(14, 20, 10, 56);
  g.fillStyle = '#fff'; g.font = `700 30px ${FONTS.latin}`; g.textBaseline = 'middle'; g.fillText(text, 38, 49, 460);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(c), depthTest: false, transparent: true, sizeAttenuation: false }));
  s.scale.set(0.3, 0.056, 1); s.position.set(x, y, z); s.renderOrder = 20; return s;
}
