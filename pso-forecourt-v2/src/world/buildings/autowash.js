// PSO AUTOWASH hero set piece (WS5.6). Tunnel along ROUTES.washTunnel inside
// ZONES.autowash: cars come in along ROUTES.toWash, enter at the south end
// heading north (-Z), and leave through the hand-finish bay onto ROUTES.washExit.
// Pure state machine in src/sim/wash.js; this file moves the car, deforms the
// foam curtains and cloth brushes around it, fades dirt decals, runs spray /
// foam / droplet particles, stage lights, the stage display and the water meter.
import * as THREE from 'three';
import { ZONES, ROUTES } from '../../site/plan.js';
import { WASH_STAGES, createWashMachine, stageById, TUNNEL_END, FINISH_S } from '../../sim/wash.js';
import { surfaces, SPAN } from './surfaces.js';
import { createKit, canvasTex, fitText, nightEmissive, istd, smooth } from './common.js';
import { palette, extinguisher, bins, bollard } from './props.js';
import { createParticles } from './fx.js';
import { createDemoCar } from './democar.js';

const AW = ZONES.autowash;
const TX = ROUTES.washTunnel[0][0];       // tunnel centre line x
const Z0 = ROUTES.washTunnel[0][1] - 3;   // conveyor load point: s = -3 is the tunnel entry point
const zAt = (s) => Z0 - s;                // zAt(FINISH_S) is the washTunnel exit = washExit[0]
const ARCH = { presoak: 1.2, highpressure: 4, wax: 14.2, rinse: 16.5, dryer: 19 };
const CURTAINS = [6.3, 7.0, 7.7];          // s of the three foam curtains
const SIDE_BRUSH_S = 9.6, TOP_BRUSH_S = 11.6;
const T0 = zAt(TUNNEL_END + 0.6), T1 = zAt(-1.5);   // tunnel shell z range
const HALF = Math.min(3.3, (AW.x1 - AW.x0) / 2 - 2.1); // inner half-width (equipment strip west of the wall)
export const KIOSK = { x: TX + 1.7, z: zAt(-2) };
const FOAM_COLS = [[1, 0.42, 0.7], [0.35, 0.62, 1], [1, 0.86, 0.3]];

export function buildAutoWash(ctx, root, nightList, rng, { water } = {}) {
  const P = palette(), SF = surfaces();
  const grp = new THREE.Group(); grp.name = 'autowash'; root.add(grp);
  const k = createKit('wash-tunnel'), glassK = createKit('wash-glass');
  const C = ctx.colliders;
  const wx0 = TX - HALF, wx1 = TX + HALF, H = 5.2;
  const zIn = zAt(-3), zSlab = Math.min(AW.z1 - 0.2, zIn + 0.8);
  // ---------- shell: floor, west wall, glazed east wall (visitors watch from the rainwater corner), roof
  k.box(SF.epoxy, wx0, -0.05, T0, wx1, 0.02, zSlab, SPAN.epoxy);
  k.box(P.concrete, wx0, -0.05, AW.z0, wx1, 0.015, T0, 3);
  const trench = istd({ color: 0x2b2e31, roughness: 0.5, metalness: 0.7 }); trench.name = 'trench-grate';
  k.box(trench, TX - 0.25, 0.02, T0, TX + 0.25, 0.025, T1, 0.25);
  k.box(SF.render, wx0 - 0.3, 0, T0, wx0, H, T1, SPAN.render);
  k.box(P.psoBlue, wx0 - 0.32, 3.4, T0, wx0 - 0.3, 4.6, T1, 1);
  k.box(P.darkOut, wx1, 0, T0, wx1 + 0.25, 0.5, T1, 1);
  for (let z = T0; z <= T1 + 0.01; z += 2.75) k.box(P.gunmetal, wx1, 0.5, z - 0.06, wx1 + 0.2, H, z + 0.06, 1);
  glassK.add(P.glass, new THREE.PlaneGeometry(T1 - T0, H - 0.5), { pos: [wx1 + 0.1, 0.5 + (H - 0.5) / 2, (T0 + T1) / 2], rot: [0, Math.PI / 2, 0] });
  k.box(P.membrane, wx0 - 0.4, H, T0 - 0.3, wx1 + 0.4, H + 0.3, T1 + 0.3, 2);
  const sky = istd({ color: 0xd8eef8, roughness: 0.3, transparent: true, opacity: 0.7, wet: 0 }); sky.name = 'polycarbonate';
  for (let z = T0 + 3; z < T1 - 2; z += 6) k.box(sky, TX - 1.5, H + 0.3, z, TX + 1.5, H + 0.35, z + 2, 1);
  // portals with branding
  for (const [z, title] of [[T1, 'AutoWash'], [T0, 'Hand finish']]) {
    k.box(P.psoBlue, wx0 - 0.4, H - 1.2, z - 0.3, wx1 + 0.4, H + 0.35, z + 0.3, 1);
    const tex = canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#12509E'; g.fillRect(0, 0, w, h); g.fillStyle = '#00A65A'; g.fillRect(0, h - 16, w, 8); g.fillStyle = '#FFD520'; g.fillRect(0, h - 8, w, 8); fitText(g, `PSO ${title}`, w * 0.36, h * 0.48, w * 0.6, 92); fitText(g, title === 'AutoWash' ? 'آٹو واش · water recycled' : 'ہاتھ سے فنش', w * 0.82, h * 0.48, w * 0.32, 44, { weight: 500 }); });
    const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3 }); m.userData.night = { day: 0.3, night: 1.1 }; nightList.push(m); m.name = 'wash-portal';
    k.add(m, new THREE.PlaneGeometry(9.4, 1.47), { pos: [TX, H - 0.5, z + (z === T1 ? 0.31 : -0.31)], rot: [0, z === T1 ? 0 : Math.PI, 0] });
  }
  C.addBox(wx0 - 0.3, T0, wx0, T1, { tag: 'wall' });
  C.addBox(wx1, T0, wx1 + 0.25, T1, { tag: 'glass' });
  // conveyor channel + guide rails (left wheels)
  const cx = TX - 0.8;
  const rollerTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#1a1c1e'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = '#7d8388'; g.fillRect(8, y + 4, w - 16, 10); g.fillStyle = '#3a3e42'; g.fillRect(8, y + 14, w - 16, 4); } });
  rollerTex.wrapS = rollerTex.wrapT = THREE.RepeatWrapping; rollerTex.repeat.set(1, (T1 - T0) / 2);
  const roller = istd({ map: rollerTex, roughness: 0.5, metalness: 0.6 }); roller.name = 'conveyor';
  const conv = new THREE.Mesh(new THREE.PlaneGeometry(0.34, zIn - T0), roller); conv.rotation.x = -Math.PI / 2; conv.position.set(cx, 0.03, (T0 + zIn) / 2); grp.add(conv);
  for (const dx of [-0.32, 0.32]) k.box(P.psoYellow, cx + dx - 0.04, 0.02, T0, cx + dx + 0.04, 0.14, zIn, 1);
  // ---------- arches with nozzles and stage LED strips
  const stageMats = {};
  const arch = (s, id, col) => {
    const z = zAt(s);
    k.box(P.steel, TX - 2.4, 0, z - 0.12, TX - 2.15, 3.1, z + 0.12, 1); k.box(P.steel, TX + 2.15, 0, z - 0.12, TX + 2.4, 3.1, z + 0.12, 1);
    k.box(P.steel, TX - 2.4, 3.1, z - 0.15, TX + 2.4, 3.35, z + 0.15, 1);
    for (let y = 0.4; y < 2.9; y += 0.35) { k.cyl(P.darkOut, TX - 2.1, y, z, 0.03, 0.05, 6, 0.03, [0, 0, Math.PI / 2]); k.cyl(P.darkOut, TX + 2.1, y, z, 0.03, 0.05, 6, 0.03, [0, 0, Math.PI / 2]); }
    for (let x = -1.8; x <= 1.8; x += 0.3) k.cyl(P.darkOut, TX + x, 3.03, z, 0.025, 0.07, 6);
    const m = stageMats[id] || (stageMats[id] = nightEmissive(nightList, col, 0.4, 0.9, { name: `stage-${id}` }));
    k.box(m, TX - 2.4, 3.2, z - 0.17, TX + 2.4, 3.3, z - 0.15, 1); k.box(m, TX - 2.43, 0.3, z - 0.05, TX - 2.41, 3.0, z + 0.05, 1); k.box(m, TX + 2.41, 0.3, z - 0.05, TX + 2.43, 3.0, z + 0.05, 1);
    return z;
  };
  for (const st of WASH_STAGES) if (ARCH[st.id] !== undefined) arch(ARCH[st.id], st.id, st.color);
  arch(CURTAINS[1], 'foam', stageById('foam').color);
  arch(SIDE_BRUSH_S, 'brushes', stageById('brushes').color); arch(TOP_BRUSH_S, 'brushes', stageById('brushes').color);
  // dryer: three big blowers on the arch
  const dz = zAt(ARCH.dryer);
  for (const [x, y, rz] of [[-1.9, 1.4, -Math.PI / 2], [1.9, 1.4, Math.PI / 2], [0, 2.8, 0]]) {
    k.add(P.white, new THREE.CylinderGeometry(0.45, 0.45, 0.6, 16), { pos: [TX + x, y, dz + 0.4], rot: [Math.PI / 2, 0, rz] });
    k.add(P.darkOut, new THREE.BoxGeometry(x ? 0.12 : 2.6, x ? 2.2 : 0.12, 0.25), { pos: [TX + x * 0.9, x ? 1.2 : 2.35, dz + 0.4] });
  }
  // equipment room on the west outside wall: pumps, chemical drums (labelled), reclaim tanks feed
  const drum = istd({ color: 0x1b6fb8, roughness: 0.5, wet: 1 }); drum.name = 'chem-drum';
  for (let i = 0; i < 4; i++) k.cyl(i % 2 ? drum : P.psoGreen, (wx0 - 0.3 + AW.x0) / 2, 0, T1 - 2 - i * 0.8, 0.3, 0.9, 14);
  // ---------- pay kiosk at the entrance (driver's side = right = +X for a north-bound car)
  const kx = KIOSK.x, kz = KIOSK.z;
  k.box(P.psoBlue, kx - 0.25, 0, kz - 0.3, kx + 0.25, 1.35, kz + 0.3, 1);
  const kTex = canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#0d1b2e'; g.fillRect(0, 0, w, h); fitText(g, 'PSO AutoWash', w / 2, 34, w - 20, 30); WASH_STAGES.slice(2, 9).forEach((s, i) => fitText(g, s.name, w / 2, 76 + i * 30, w - 30, 18, { color: s.color, weight: 600 })); fitText(g, 'Tap card · Raast QR · Fuelink', w / 2, 300, w - 20, 16, { color: '#9fb4c8', weight: 500 }); });
  const kMat = new THREE.MeshStandardMaterial({ map: kTex, emissiveMap: kTex, emissive: 0xffffff, emissiveIntensity: 0.9 }); kMat.name = 'wash-kiosk';
  k.add(kMat, new THREE.PlaneGeometry(0.42, 0.52), { pos: [kx - 0.26, 1.05, kz], rot: [0, -Math.PI / 2, 0] });
  C.addBox(kx - 0.25, kz - 0.3, kx + 0.25, kz + 0.3, { y1: 1.4, tag: 'kiosk' });
  bollard(k, P, kx - 0.4, kz + 0.6, 1.0);
  // ---------- hand-finish bay (open canopy at the north exit)
  const fz0 = AW.z0 + 0.3, fz1 = T0;
  for (const [x, z] of [[wx0, fz0], [wx1, fz0], [wx0, fz1 - 0.3], [wx1, fz1 - 0.3]]) k.cyl(P.steel, x, 0, z, 0.12, 3.6, 10);
  k.box(P.psoBlue, wx0 - 0.3, 3.6, fz0 - 0.3, wx1 + 0.3, 3.85, fz1, 1);
  const finishLed = nightEmissive(nightList, 0xffffff, 0.5, 2.2, { name: 'finish-led' });
  k.box(finishLed, TX - 3, 3.58, fz0 + 1, TX + 3, 3.6, fz1 - 1, 1);
  k.box(P.steel, wx1 - 0.6, 0, fz0 + 0.4, wx1 - 0.3, 1.4, fz0 + 3.0, 1);          // towel rack
  const towel = istd({ color: 0x1e88e5, roughness: 0.95 }); towel.name = 'towel';
  for (let i = 0; i < 5; i++) k.box(i % 2 ? towel : P.psoYellow, wx1 - 0.62, 0.9 + (i % 2) * 0.2, fz0 + 0.6 + i * 0.5, wx1 - 0.28, 1.25, fz0 + 0.9 + i * 0.5, 1);
  extinguisher(k, P, wx1 + 0.15, T1 - 0.8, -Math.PI / 2); bins(k, P, Math.min(AW.x1 - 0.5, wx1 + 1.0), fz0 + 0.8, Math.PI / 2);
  // ---------- foam curtains + brushes (CPU-deformed around the car)
  const curtains = CURTAINS.map((s, i) => makeCurtain(grp, zAt(s), FOAM_COLS[i]));
  const brushes = [makeSideBrush(grp, -1), makeSideBrush(grp, 1), makeTopBrush(grp)];
  // ---------- particles
  const fx = createParticles(grp, { max: 900, name: 'wash-spray' });
  // ---------- screens: stage display (entrance) + water meter (glass wall, facing the rainwater corner)
  const machine = createWashMachine();
  let current = null; // { job, car, decals, resolve }
  const meter = { litres: 0, reused: 0, cars: 0 };
  let stageDisplay = null, meterScreen = null;
  if (ctx.screens) {
    stageDisplay = ctx.screens.create({ id: 'wash-stage', w: 3.2, h: 1.0, px: 512, hz: 3, emissive: 1.3, maxDist: 70, draw: (g, W, Hh) => drawStages(g, W, Hh, current?.job) });
    stageDisplay.mesh.position.set(TX, H - 1.75, T1 + 0.35); grp.add(stageDisplay.mesh);
    meterScreen = ctx.screens.create({ id: 'wash-water-meter', w: 2.0, h: 1.2, px: 400, hz: 2, emissive: 1.2, maxDist: 50, draw: (g, W, Hh) => drawMeter(g, W, Hh, meter, water, current?.job) });
    const mz = T0 + 2.2;   // opposite the rainwater exhibit
    meterScreen.mesh.position.set(wx1 + 0.3, 2.3, mz); meterScreen.mesh.rotation.y = Math.PI / 2; grp.add(meterScreen.mesh);
    k.box(P.darkOut, wx1 + 0.22, 1.65, mz - 1.05, wx1 + 0.28, 2.95, mz + 1.05, 1);
  }
  k.build(grp, { cast: true });
  glassK.build(grp, { cast: false, receive: false });

  // ---------- dirt / foam decals on any vehicle root
  const dirtTex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 220; i++) { const x = (i * 71.3) % w, y = h * 0.35 + ((i * 37.7) % (h * 0.65)); g.fillStyle = `rgba(${96 + (i % 5) * 8},${74 + (i % 4) * 6},${48},${0.12 + (i % 7) * 0.05})`; g.beginPath(); g.ellipse(x, y, 4 + (i % 9) * 3, 2 + (i % 5) * 2, 0, 0, 7); g.fill(); } const gr = g.createLinearGradient(0, h, 0, h * 0.4); gr.addColorStop(0, 'rgba(110,86,56,0.55)'); gr.addColorStop(1, 'rgba(110,86,56,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const foamTex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = (i * 53.1) % w, y = (i * 91.7) % h; const r = 5 + (i % 7) * 3; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  function addDecals(car) {
    const box = new THREE.Box3();
    const rot = car.rotation.y; car.rotation.y = 0; car.updateMatrixWorld(true);
    box.setFromObject(car); car.rotation.y = rot; car.updateMatrixWorld(true);
    const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()).sub(car.position);
    const ok = (v) => Number.isFinite(v) && v > 0.3 && v < 12;
    if (![sz.x, sz.y, sz.z, c.x, c.z].every(Number.isFinite)) c.set(0, 0, 0);
    const L = car.userData.washLength || (ok(sz.z) ? sz.z : 4.2), W = car.userData.washWidth || (ok(sz.x) ? sz.x : 1.75), Hh = car.userData.washHeight || (ok(sz.y) ? sz.y : 1.5);
    const dirt = new THREE.MeshStandardMaterial({ map: dirtTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 });
    const foam = new THREE.MeshStandardMaterial({ map: foamTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -6 });
    const g = new THREE.Group(); g.name = 'wash-decals';
    const side = (mat, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.98, Hh * 0.7), mat); m.position.set(c.x + s * (W / 2 + 0.02), Hh * 0.38, c.z); m.rotation.y = s * Math.PI / 2; g.add(m); };
    const top = (mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.92, L * 0.9), mat); m.rotation.x = -Math.PI / 2; m.position.set(c.x, Hh + 0.03, c.z); g.add(m); };
    side(dirt, -1); side(dirt, 1); side(foam, -1); side(foam, 1); top(foam);
    car.add(g);
    return { g, dirt, foam, L, W, H: Hh, dispose() { g.removeFromParent(); g.traverse((o) => o.geometry?.dispose()); dirt.dispose(); foam.dispose(); } };
  }

  // ---------- demo car when nobody else is washing (keeps the set piece alive)
  let demo = null, demoT = 6;
  const demoRng = ctx.rng('autowash-demo');
  const fxr = ctx.rng('autowash-fx');
  const vec = new THREE.Vector3();
  function startJob(carRoot, info = {}) {
    const job = machine.start({ id: info.id, plate: info.plate });
    if (!job) return null;
    return new Promise((resolve) => {
      const entry = { job, car: carRoot, decals: null, resolve, info, from: carRoot.position.clone(), fromYaw: carRoot.rotation.y };
      job.entry = entry;
      queue.push(entry);
    });
  }
  const queue = [];
  const api = {
    machine, meter,
    /** Send a car through. Returns a Promise resolved at the end of the hand finish (car left at the finish bay). */
    start(vehicleRoot, info = {}) {
      if (!vehicleRoot) return Promise.reject(new Error('no vehicle'));
      vehicleRoot.userData.autoWash = true;
      return startJob(vehicleRoot, info) || Promise.reject(new Error('AutoWash queue full'));
    },
    get busy() { return machine.busy(); },
    stage: () => current?.job?.stage || null,
    finishPos: { x: TX, z: zAt(FINISH_S) },
    entryPos: { x: TX, z: zAt(-3) },
    kioskPos: { x: KIOSK.x, y: 1.1, z: KIOSK.z },
  };

  ctx.addSystem('autowash', (dt, t) => {
    const near = Math.hypot(ctx.camera.position.x - TX, ctx.camera.position.z - (AW.z0 + AW.z1) / 2) < 80;
    // demo loop
    if (!machine.busy() && !queue.length && !current && near && !demo) { demoT -= dt; if (demoT <= 0) spawnDemo(); }
    if (demo && demo.approach) {
      demo.u += dt * 3.2 / demo.len;
      const p = along(APPROACH, Math.min(1, demo.u));
      demo.car.root.position.set(p[0], 0, p[1]); demo.car.root.rotation.y = Math.atan2(p[2], p[3]);
      for (const w of demo.car.wheels || []) w.rotation.x -= dt * 3.2 / 0.32;
      if (demo.u >= 1) { demo.approach = false; startJob(demo.car.root, { id: 'demo', plate: null })?.catch(() => {}); }
    }
    if (demo && demo.exiting) {
      demo.u += dt * 0.12;
      const p = along(ROUTES.washExit, Math.min(1, demo.u));
      demo.car.root.position.set(p[0], 0, p[1]); demo.car.root.rotation.y = Math.atan2(p[2], p[3]);
      if (demo.u >= 1) { demo.car.root.removeFromParent(); demo.car.dispose(); demo = null; demoT = 10; }
    }
    const ev = machine.tick(dt);
    for (const e of ev) {
      if (e.type === 'stage') {
        if (e.stage === 'pay') { current = queue.find((q) => q.job === e.job) || current; if (current) { queue.splice(queue.indexOf(current), 1); current.decals = addDecals(current.car); } }
        meter.litres += 0;
        ctx.bus.emit('wash:stage', { stage: e.stage, name: stageById(e.stage).name, prev: e.prev, job: e.job.id, plate: current?.info?.plate || null });
      }
      if (e.type === 'done' && current) {
        const w = water?.wash(WASH_STAGES);
        meter.cars++; if (w) { meter.litres += w.applied; meter.reused += w.reclaimed + w.rain; }
        const cur = current; current = null;
        cur.decals?.dispose(); cur.car.userData.autoWash = false;
        ctx.bus.emit('wash:stage', { stage: 'done', name: 'Complete', job: e.job.id });
        cur.resolve({ job: e.job.id, litres: w?.applied || 0, reused: w ? w.reclaimed + w.rain : 0 });
        if (demo && cur.car === demo.car.root) { demo.exiting = true; demo.u = 0; }
      }
    }
    // move the current car
    const j = current?.job;
    for (const st of Object.keys(stageMats)) stageMats[st].userData.mul = j && j.stage === st ? 4 : 1;
    if (j && current) {
      const car = current.car;
      if (j.stage === 'pay') { const k2 = smooth(j.k * 1.4); car.position.set(lerpN(current.from.x, TX, k2), 0, lerpN(current.from.z, zAt(-3), k2)); car.rotation.y = lerpA(current.fromYaw, Math.PI, k2); }
      else { car.position.set(TX, 0, zAt(j.s)); car.rotation.y = Math.PI; }
      const d = current.decals;
      if (d) { d.dirt.opacity = j.dirt; d.foam.opacity = j.foam * 0.95; d.foam.color.setRGB(...(j.stage === 'foam' ? FOAM_COLS[Math.min(2, Math.floor(j.k * 3))] : [1, 1, 1])); }
      for (const w of current.car.userData.wheels || []) w.rotation.x -= dt * machine.speed / 0.32;
    }
    if (!near) return;
    // deform curtains and brushes
    const carInfo = j && current?.decals ? { z: current.car.position.z, x: current.car.position.x, L: current.decals.L, W: current.decals.W, H: current.decals.H, profile: current.car.userData.profile } : null;
    curtains.forEach((c) => c.update(dt, t, carInfo));
    brushes.forEach((b) => b.update(dt, t, carInfo, j && (j.stage === 'brushes' || (j.s > SIDE_BRUSH_S - 3 && j.s < TOP_BRUSH_S + 3))));
    // particles per active stage
    if (j && current) emitStage(j, carInfo, dt, t);
    fx.update(dt, ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)));
    conv.material.map.offset.y -= j && j.stage !== 'pay' && j.stage !== 'finish' ? dt * machine.speed / 2 : 0;
  }, { order: 30 });

  function emitStage(j, car, dt) {
    const r = fxr;
    const rate = (n) => Math.floor(n * dt + r());
    const zArch = (s) => zAt(s);
    if (j.stage === 'presoak') for (let i = rate(120); i > 0; i--) { const sd = r() < 0.5 ? -1 : 1; fx.emit(TX + sd * 2.1, 0.5 + r() * 2.3, zArch(ARCH.presoak) + (r() - 0.5) * 0.2, -sd * (2 + r()), (r() - 0.3), (r() - 0.5) * 0.5, 0.8, 0.12, 0.75, 0.9, 1, 0.45, 3, 0.5, 2); }
    if (j.stage === 'highpressure') for (let i = rate(260); i > 0; i--) { const top = r() < 0.4; const sd = r() < 0.5 ? -1 : 1; fx.emit(top ? TX + (r() - 0.5) * 3.6 : TX + sd * 2.1, top ? 3.0 : 0.4 + r() * 2.4, zArch(ARCH.highpressure), top ? 0 : -sd * (6 + r() * 2), top ? -7 : (r() - 0.5), (r() - 0.5) * 0.6, 0.35, 0.06, 0.85, 0.95, 1, 0.7, 6, 0.2, 3); }
    if (j.stage === 'foam') { const col = FOAM_COLS[Math.min(2, Math.floor(j.k * 3))]; for (let i = rate(90); i > 0; i--) fx.emit(TX + (r() - 0.5) * 3.4, 3.0, zArch(CURTAINS[Math.min(2, Math.floor(j.k * 3))]) + (r() - 0.5) * 0.4, 0, -1.2, 0, 1.6, 0.16, col[0], col[1], col[2], 0.9, 2.5, 0.8, 1.5); }
    if (j.stage === 'wax') for (let i = rate(100); i > 0; i--) fx.emit(TX + (r() - 0.5) * 3.6, 3.0, zArch(ARCH.wax), 0, -3, 0, 0.6, 0.08, 1, 0.85, 0.45, 0.5, 4, 0.5, 2);
    if (j.stage === 'rinse') for (let i = rate(200); i > 0; i--) fx.emit(TX + (r() - 0.5) * 3.8, 3.0, zArch(ARCH.rinse) + (r() - 0.5) * 0.3, 0, -4, 0, 0.6, 0.05, 0.8, 0.95, 1, 0.6, 6, 0.1, 0);
    if (j.stage === 'dryer' && car) for (let i = rate(150); i > 0; i--) { const sd = r() < 0.5 ? -1 : 1; const onTop = r() < 0.5; fx.emit(car.x + (onTop ? (r() - 0.5) * car.W : sd * car.W / 2), onTop ? car.H : 0.4 + r() * car.H * 0.6, zArch(ARCH.dryer) + 0.3 + r() * 0.8, onTop ? (r() - 0.5) : sd * (2 + r() * 2), onTop ? 1.5 + r() : (r() - 0.2), 3 + r() * 3, 0.8, 0.045, 0.85, 0.95, 1, 0.8, 9.8, 0.4, 0); }
  }

  function spawnDemo() {
    const kinds = ['sedan', 'hatch', 'suv'];
    let car = null;
    const make = ctx.services.traffic?.createVehicle || ctx.services.traffic?.models?.createVehicle;
    if (make) { try { const v = make(['sedan', 'hatch800', 'suv'][Math.floor(demoRng() * 3)], { rng: demoRng }); car = { root: v.root, dispose: () => v.dispose?.(), wheels: v.wheels, profile: v.profile }; if (v.length) { v.root.userData.washLength = v.length; v.root.userData.washWidth = v.width; v.root.userData.washHeight = v.height; } } catch { car = null; } }
    if (!car) car = createDemoCar(demoRng, kinds[Math.floor(demoRng() * 3)]);
    car.root.userData.wheels = car.wheels;
    car.root.userData.profile = car.profile;
    const p0 = along(APPROACH, 0);
    car.root.position.set(p0[0], 0, p0[1]); car.root.rotation.y = Math.atan2(p0[2], p0[3]);
    grp.add(car.root);
    demo = { car, started: true, approach: true, u: 0, len: polyLen(APPROACH) };
  }
  return { group: grp, api };
}

// demo cars drive in along the last legs of ROUTES.toWash (off the service lane, into the queue lane)
const APPROACH = ROUTES.toWash.slice(1);
function polyLen(pts) { let L = 0; for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return L; }
function lerpN(a, b, t) { return a + (b - a) * t; }
function lerpA(a, b, t) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }
/** Point along a polyline at fraction u; returns [x, z, dx, dz]. */
function along(pts, u) {
  let L = 0; const seg = [];
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); L += l; }
  let d = u * L;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) { const t = Math.min(1, d / seg[i]); const a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, b[0] - a[0], b[1] - a[1]]; }
    d -= seg[i];
  }
  return [pts[0][0], pts[0][1], 0, -1];
}

/** Height of the car body at world z (car heading -Z). */
function carTopAt(car, z) {
  const t = (z - (car.z - car.L / 2)) / car.L; // 0 front .. 1 rear
  if (t < 0 || t > 1) return 0;
  if (car.profile) { const v = car.profile(t); if (Number.isFinite(v)) return v; }
  return t < 0.22 ? car.H * 0.62 : t < 0.62 ? car.H : car.H * 0.7;
}

/** Hanging foam curtain: 26 strips, deformed over the car's profile. */
function makeCurtain(parent, z, col) {
  const n = 26, segs = 6, w = 3.8, y0 = 3.0, len = 2.5;
  const pos = new Float32Array(n * (segs + 1) * 2 * 3); const idx = [];
  const geo = new THREE.BufferGeometry();
  const rest = [];
  let v = 0;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    for (let s = 0; s <= segs; s++) {
      const y = y0 - len * s / segs;
      for (const dx of [-0.055, 0.055]) { pos.set([TX + x + dx, y, z], v * 3); rest.push([TX + x + dx, y, z]); v++; }
      if (s < segs) { const a = v - 2, b = v - 1, c = v, d = v + 1; idx.push(a, c, b, b, c, d); }
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = istd({ color: new THREE.Color(...col), roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }); mat.name = 'foam-curtain';
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'foam-curtain'; mesh.frustumCulled = false; parent.add(mesh);
  let idle = false;
  return {
    update(dt, t, car) {
      if (!car && idle) return;
      idle = !car;
      for (let i = 0; i < rest.length; i++) {
        let [x, y, zz] = rest[i];
        const sway = Math.sin(t * 1.7 + x * 3) * 0.02 * (y0 - y);
        zz += sway;
        if (car && Math.abs(x - car.x) < car.W / 2 + 0.15) {
          const top = Math.max(carTopAt(car, z), carTopAt(car, z + 0.4));
          if (top > 0 && y < top + 0.05) { const under = top + 0.05 - y; y = top + 0.05 + under * 0.08; zz += under * 0.75; }
        }
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = zz;
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}

/** Vertical cloth brush: strips around a hub that swings in and flattens against the car side. */
function makeSideBrush(parent, side) {
  const n = 36, r0 = 0.1, r1 = 0.62, yb = 0.25, yt = 2.1;
  const pos = new Float32Array(n * 6 * 3), col = new Float32Array(n * 6 * 3);
  const geo = new THREE.BufferGeometry(); const idx = [];
  for (let i = 0; i < n; i++) { const b = i * 6; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4); const c = i % 3 === 0 ? [0.07, 0.31, 0.62] : i % 3 === 1 ? [0, 0.65, 0.35] : [0.9, 0.9, 0.92]; for (let k = 0; k < 6; k++) col.set(c, (b + k) * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mat = istd({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }); mat.name = 'brush-cloth';
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.name = 'side-brush'; parent.add(mesh);
  const z = zAt(SIDE_BRUSH_S);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 10), palette().steel); parent.add(hub);
  let spin = 0, hx = TX + side * 1.9;
  const write = (car) => {
    for (let i = 0; i < n; i++) {
      const a = spin + i * Math.PI * 2 / n;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let s = 0; s < 3; s++) {
        const rr = r0 + (r1 - r0) * s / 2;
        let x = hx + ca * rr, zz = z + sa * rr;
        if (car && Math.abs(zz - car.z) < car.L / 2 + 0.05) {
          const plane = car.x + side * (car.W / 2 + 0.02);
          if ((x - plane) * side < 0) { const over = (plane - x) * side; x = plane; zz += Math.sign(sa || 1) * over * 0.8; }
        }
        for (const [yy, o] of [[yb, 0], [yt, 1]]) { const vi = i * 6 + s * 2 + o; pos[vi * 3] = x; pos[vi * 3 + 1] = yy + (o ? 0 : Math.sin(a * 3) * 0.04); pos[vi * 3 + 2] = zz; }
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  write(null);
  return {
    update(dt, t, car, active) {
      const want = active && car ? car.x + side * (car.W / 2 + 0.45) : TX + side * 1.9;
      hx += (want - hx) * Math.min(1, dt * 2.5);
      spin += dt * (active ? 6 : 0.4) * side;
      hub.position.set(hx, 1.3, z);
      write(active ? car : null);
    },
  };
}

/** Horizontal top brush: rides the car's profile, strips flatten on the roof. */
function makeTopBrush(parent) {
  const n = 30, r0 = 0.1, r1 = 0.6, half = 1.7;
  const pos = new Float32Array(n * 6 * 3), col = new Float32Array(n * 6 * 3);
  const geo = new THREE.BufferGeometry(); const idx = [];
  for (let i = 0; i < n; i++) { const b = i * 6; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4); const c = i % 2 ? [0.07, 0.31, 0.62] : [0, 0.65, 0.35]; for (let k = 0; k < 6; k++) col.set(c, (b + k) * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mat = istd({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }); mat.name = 'brush-cloth-top';
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.name = 'top-brush'; parent.add(mesh);
  const z = zAt(TOP_BRUSH_S);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 10), palette().steel); axle.rotation.z = Math.PI / 2; parent.add(axle);
  let spin = 0, hy = 2.4;
  const write = (car) => {
    const top = car ? carTopAt(car, z) : 0;
    for (let i = 0; i < n; i++) {
      const a = spin + i * Math.PI * 2 / n; const ca = Math.cos(a), sa = Math.sin(a);
      for (let s = 0; s < 3; s++) {
        const rr = r0 + (r1 - r0) * s / 2;
        let y = hy + sa * rr, zz = z + ca * rr;
        if (top > 0 && y < top + 0.02) { const under = top + 0.02 - y; y = top + 0.02; zz += Math.sign(ca || 1) * under * 0.8; }
        for (const [xx, o] of [[-half, 0], [half, 1]]) { const vi = i * 6 + s * 2 + o; pos[vi * 3] = TX + xx; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = zz; }
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  write(null);
  return {
    update(dt, t, car, active) {
      const top = active && car ? carTopAt(car, z) : 0;
      const want = top > 0 ? top + 0.4 : 2.4;
      hy += (want - hy) * Math.min(1, dt * 3);
      spin += dt * (active ? 5 : 0.3);
      axle.position.set(TX, hy, z);
      write(active ? car : null);
    },
  };
}

function drawStages(g, W, H, job) {
  g.fillStyle = '#071526'; g.fillRect(0, 0, W, H);
  const st = WASH_STAGES.filter((s) => s.id !== 'pay');
  const w = W / st.length;
  const cur = job ? WASH_STAGES.findIndex((s) => s.id === job.stage) : -1;
  st.forEach((s, i) => {
    const idx = WASH_STAGES.indexOf(s);
    const on = idx === cur, done = cur > idx;
    g.fillStyle = on ? s.color : done ? 'rgba(0,166,90,0.35)' : 'rgba(255,255,255,0.06)'; g.fillRect(i * w + 3, H * 0.18, w - 6, H * 0.5);
    fitText(g, s.name.replace('Triple-foam curtains', 'Triple foam').replace('Soft-cloth brushes', 'Brushes').replace('High-pressure jets', 'High pressure').replace('Conveyor loading', 'Conveyor'), i * w + w / 2, H * 0.43, w - 10, 20, { color: on ? '#081018' : '#e6f0fa', weight: 700 });
    fitText(g, s.urdu, i * w + w / 2, H * 0.82, w - 8, 16, { color: '#9fb4c8', weight: 400 });
  });
  fitText(g, job ? `Now: ${WASH_STAGES[cur]?.name || ''}` : 'Ready · pay at the kiosk', W / 2, H * 0.09, W * 0.9, 18, { color: '#FFD520' });
}
function drawMeter(g, W, H, meter, water, job) {
  g.fillStyle = '#04121f'; g.fillRect(0, 0, W, H);
  fitText(g, 'Water meter · AutoWash', W / 2, H * 0.09, W * 0.9, 26, { color: '#7fd3ff' });
  let curL = 0; if (job) { for (const s of WASH_STAGES) { if (s.id === job.stage) { curL += s.litres * job.k; break; } curL += s.litres; } }
  const st = water?.state;
  const rows = [['This car', `${Math.round(curL)} L`], ['Cars washed', `${(st?.carsToday ?? meter.cars)}`], ['Water used today', `${Math.round(st?.demandToday ?? meter.litres).toLocaleString('en-US')} L`],
    ['Reused today', `${Math.round(st ? st.reclaimedToday + st.rainUsedToday : meter.reused).toLocaleString('en-US')} L`], ['Fresh water saved', `${(st?.freshSavedPct ?? 0).toFixed(0)} %`]];
  rows.forEach(([a, b], i) => { const y = H * (0.25 + i * 0.13); fitText(g, a, W * 0.06, y, W * 0.5, 22, { align: 'left', color: '#cfe3f5', weight: 500 }); fitText(g, b, W * 0.94, y, W * 0.4, 26, { align: 'right', color: i === 4 ? '#3cff8f' : '#fff', weight: 800 }); });
  fitText(g, 'SIMULATED · see the rainwater corner', W / 2, H * 0.93, W * 0.9, 15, { color: '#7a8a9a', weight: 500 });
}
export const WASH_ZONE = ZONES.autowash;
