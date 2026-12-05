// CAR-WINDOW DELIVERY (WS8.3; capstone §4.3: 43 % rarely visit the store, 37 % of them
// don't want to leave the vehicle). When a car order becomes 'ready' we emit
// `runner:dispatch`; the people workstream's runner delivers it. If no people runner
// exists (20 s after boot), this fallback VIBE runner walks a safe path from the café
// door, waits while a nozzle at the target dispenser is in use, hands the order through
// the driver's window ("Shukriya!") and walks back.
import * as THREE from 'three';
import { createHumanoid } from '../people/humanoid.js';
import { ZONES, ISLAND_LEN } from '../site/plan.js';

// VIBE's front door (centre of the café front) and the walkway just east of the island ends
const DOOR = { x: (ZONES.vibe.x0 + ZONES.vibe.x1) / 2, z: ZONES.vibe.z0 - 0.8 };
const WALK_X = ISLAND_LEN / 2 + 3.6;
export function installRunner(ctx, app) {
  const orders = () => ctx.services.orders;
  const jobs = []; let runner = null, job = null;
  const bootT = ctx.time;
  const ownRunner = () => !ctx.services.people?.runner && ctx.time - bootT > 20;
  function make() {
    const h = createHumanoid({ rng: ctx.rng('vibe-runner'), outfit: { top: 0x0e0e10, bottom: 0x23262b }, cap: 0x0e0e10, kameez: false, gender: 'm' });
    // VIBE apron: a thin dark panel with a yellow band
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.02), new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.8 }));
    apron.position.set(0, 0.88, 0.13); h.root.add(apron);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.022), new THREE.MeshStandardMaterial({ color: 0xffd520, roughness: 0.6 })); band.position.set(0, 1.05, 0.131); h.root.add(band);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.12), new THREE.MeshStandardMaterial({ color: 0xc99d63, roughness: 0.9 })); bag.position.set(0, -0.12, 0);
    h.hand('R').add(bag); h.bag = bag; bag.visible = false;
    h.root.position.set(DOOR.x, 0, DOOR.z + 0.6); h.root.visible = false; ctx.scene.add(h.root);
    return h;
  }
  function pathTo(tg) {
    const P = [[DOOR.x, DOOR.z]];
    if (tg.z < ZONES.canopy.z1 + 3) { P.push([WALK_X, ZONES.canopy.z1 - 1.5], [WALK_X, tg.z]); P.push([tg.x, tg.z]); }
    else { P.push([tg.x, Math.min(DOOR.z - 1.5, tg.z)], [tg.x, tg.z]); }
    return P;
  }
  function dispatch(o) {
    const target = app.targetOf(o.id) || app.defaultTarget();
    ctx.bus.emit('runner:dispatch', { order: o, target });
    jobs.push({ o, target, t: ctx.time });
  }
  ctx.bus.on('order:status', (o) => { if (o.status === 'ready' && o.deliverTo === 'car') setTimeout(() => dispatch(o), 1200); });
  const tmp = new THREE.Vector3();
  ctx.addSystem('vibe-runner', (dt) => {
    // hand over jobs nobody picked up
    if (!job && jobs.length) {
      const j = jobs[0];
      if (j.o.status !== 'ready') { jobs.shift(); return; } // the people runner took it
      if (ownRunner() || ctx.time - j.t > 30) {
        jobs.shift(); runner = runner || make();
        job = { ...j, path: pathTo(j.target), i: 1, phase: 'out', wait: 0 };
        orders().set(j.o, 'out-to-car');
        runner.root.visible = true; runner.root.position.set(DOOR.x, 0, DOOR.z); runner.bag.visible = true;
      }
    }
    if (!job || !runner) return;
    const h = runner, r = h.root.position;
    if (job.phase === 'hand') {
      job.wait += dt; h.setAnim('point'); h.speed = 0; h.update(dt);
      if (job.wait > 1.6) {
        h.bag.visible = false; orders().set(job.o, 'delivered');
        ctx.caption?.(`Shukriya! Order #${job.o.no} — enjoy.`, 'VIBE runner'); ctx.bus.emit('runner:handover', { order: job.o });
        job.phase = 'back'; job.path = job.path.slice().reverse(); job.i = 1;
      }
      return;
    }
    const [tx, tz] = job.path[job.i];
    // safety: wait at the island end while a nozzle at the target dispenser is in use
    if (job.phase === 'out' && job.i === job.path.length - 1 && job.target.mpd && app.pumpActive.has(job.target.mpd) && job.wait < 40) {
      job.wait += dt; h.setAnim('idle'); h.speed = 0; h.update(dt);
      if (!job.told) { job.told = true; ctx.caption?.('Waiting until the nozzle is hung up…', 'VIBE runner'); }
      return;
    }
    const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
    const sp = 1.45;
    if (d < 0.05) {
      job.i++;
      if (job.i >= job.path.length) {
        if (job.phase === 'out') { job.phase = 'hand'; job.wait = 0; const ty = job.target.face; if (ty !== undefined) h.root.rotation.y = ty; }
        else { h.root.visible = false; job = null; }
      }
      return;
    }
    const step = Math.min(d, sp * dt);
    r.x += dx / d * step; r.z += dz / d * step; r.y = ctx.groundAt(r.x, r.z);
    h.root.rotation.y = Math.atan2(dx, dz); h.speed = sp; h.setAnim('walk'); h.update(dt);
  });
  return {
    pos(orderId) { if (job && job.o.id === orderId && runner) { runner.root.getWorldPosition(tmp); return { x: tmp.x, z: tmp.z }; } return null; },
    busy: () => !!job,
  };
}
