// SKY FLOCKS — pigeons over the forecourt and park (boids), rose-ringed
// parakeets at dawn/dusk, cattle egrets crossing in a V, black kites
// thermalling high. One instanced mesh (one draw call) for all of them.
// A low drone scatters the boid flocks (src/sim/boids.js scatterFrom).
import { createFlock, stepFlock, scatterFrom, vSlot, thermalPos } from '../sim/boids.js';
import { createBirdPool } from './instanced.js';

export function createFlocks(ctx, { centre = [0, 0, 20], roost = [-48, 14, 38] } = {}) {
  const rng = ctx.rng('flocks');
  const N_PIG = 22, N_PAR = 10, N_EGR = 7, N_KITE = 3;
  const total = N_PIG + N_PAR + N_EGR + N_KITE;
  const pool = createBirdPool(total, 'sky-flocks');
  ctx.scene.add(pool.mesh);
  const bounds = { x0: -110, x1: 110, z0: -90, z1: 90 };
  const pigeons = createFlock({ n: N_PIG, rng, centre: [centre[0] - 10, 22, centre[2]], spread: 25, speed: [6, 11], radius: 9, sep: 2.2, alt: [12, 40], bounds, weights: { home: 0.6 } });
  const parakeets = createFlock({ n: N_PAR, rng, centre: [roost[0], roost[1] + 4, roost[2]], spread: 14, speed: [9, 15], radius: 8, sep: 1.8, alt: [10, 30], bounds, weights: { coh: 1.1, home: 0.7 } });
  for (let i = 0; i < N_PIG; i++) pool.colours(i, 0x8a8e98, 0x6a6e78, 0x5a6a78);
  for (let i = 0; i < N_PAR; i++) pool.colours(N_PIG + i, 0x3ab84a, 0x2a9a3a, 0x48c858);
  for (let i = 0; i < N_EGR; i++) pool.colours(N_PIG + N_PAR + i, 0xf4f2ea, 0xf0eee6, 0xf2e8c8);
  for (let i = 0; i < N_KITE; i++) pool.colours(N_PIG + N_PAR + N_EGR + i, 0x5a4636, 0x4a3828, 0x6a5444);
  // egret V: a leader crossing the sky on a long straight pass every ~70 s
  const egret = { t: 20, dur: 26, x0: 0, z0: 0, dx: 1, dz: 0, y: 34 };
  const startEgrets = () => { const a = rng() * Math.PI * 2; egret.dx = Math.cos(a); egret.dz = Math.sin(a); egret.x0 = 20 - egret.dx * 140; egret.z0 = 30 - egret.dz * 140; egret.y = 30 + rng() * 15; egret.t = 0; egret.dur = 280 / 11; };
  const kites = Array.from({ length: N_KITE }, (_, i) => ({ cx: -60 + i * 40 + rng() * 15, cz: 20 + rng() * 60, r: 18 + rng() * 14, ph: rng() * 6.28, base: 45 + rng() * 25 }));
  const out = [0, 0, 0];
  let parVis = 0; let enabled = true; let scatterCd = 0;
  function update(dt, t, { hour = 12, drone = null, storm = 0 } = {}) {
    pool.mesh.visible = enabled;
    if (!enabled) return;
    // drone scatter (low = below 25 m and within 30 m horizontally)
    scatterCd -= dt;
    if (drone && scatterCd < 0) {
      for (const f of [pigeons, parakeets]) {
        const cx = f.pos[0], cz = f.pos[2];
        if (Math.hypot(drone.x - cx, drone.z - cz) < 35 && drone.y < 40) { scatterFrom(f, drone.x, drone.y, drone.z, 1); scatterCd = 2; }
      }
    }
    // storms push flocks low and home
    pigeons.alt[1] = storm > 0.5 ? 18 : 40;
    stepFlock(pigeons, dt);
    const flap = (i, f, k, fast) => { const vx = f.vel[k * 3], vy = f.vel[k * 3 + 1], vz = f.vel[k * 3 + 2]; const sp = Math.hypot(vx, vz); const glide = vy < -0.6 && f.panic[k] < 0.1; return { yaw: Math.atan2(vx, vz), pitch: -Math.atan2(vy, sp) * 0.6, amp: glide ? 0.05 : fast ? 1 : 0.8 }; };
    for (let k = 0; k < N_PIG; k++) { const o = flap(k, pigeons, k, pigeons.panic[k] > 0.2); pool.set(k, pigeons.pos[k * 3], pigeons.pos[k * 3 + 1], pigeons.pos[k * 3 + 2], o.yaw, o.pitch, 0.55, o.amp, 0, k * 1.9, 16); }
    // parakeets: noisy fast flocks at dawn (5:30-8) and dusk (17-19:30)
    const wantPar = (hour > 5.5 && hour < 8) || (hour > 17 && hour < 19.5) ? 1 : 0;
    parVis += (wantPar - parVis) * Math.min(1, dt * 0.5);
    if (parVis > 0.02) {
      stepFlock(parakeets, dt);
      for (let k = 0; k < N_PAR; k++) { const i = N_PIG + k; const o = flap(i, parakeets, k, true); pool.set(i, parakeets.pos[k * 3], parakeets.pos[k * 3 + 1], parakeets.pos[k * 3 + 2], o.yaw, o.pitch, 0.42 * parVis, 1, 0, k * 2.3, 22); }
    } else for (let k = 0; k < N_PAR; k++) pool.hide(N_PIG + k);
    // egrets
    egret.t += dt;
    if (egret.t > egret.dur + 45) startEgrets();
    const eBase = N_PIG + N_PAR;
    if (egret.t < egret.dur) {
      const lx = egret.x0 + egret.dx * 11 * egret.t, lz = egret.z0 + egret.dz * 11 * egret.t; const yaw = Math.atan2(egret.dx, egret.dz);
      for (let k = 0; k < N_EGR; k++) { const [r, b] = vSlot(k, 2.6, 32); const x = lx + Math.cos(yaw) * r - egret.dx * b, z = lz - Math.sin(yaw) * r - egret.dz * b; pool.set(eBase + k, x, egret.y + Math.sin(t * 0.7 + k) * 0.4, z, yaw, 0, 0.95, 0.55, 0, k * 0.6 + t * 0, 7); }
    } else for (let k = 0; k < N_EGR; k++) pool.hide(eBase + k);
    // black kites: slow high circles, wings held flat (glide) with a rare flap
    const kBase = eBase + N_EGR;
    const day = hour > 6.5 && hour < 18.5 && storm < 0.6;
    for (let k = 0; k < N_KITE; k++) {
      if (!day) { pool.hide(kBase + k); continue; }
      const K = kites[k]; thermalPos(K.cx, K.cz, K.base, K.r, t, K.ph, 0.25, out);
      const a = t * (6 / K.r) + K.ph; const yaw = Math.atan2(-Math.sin(a), Math.cos(a));
      pool.set(kBase + k, out[0], out[1], out[2], yaw, 0, 1.35, Math.sin(t * 0.3 + k) > 0.92 ? 0.5 : 0.04, 0, k, 5);
    }
    pool.commit();
  }
  return {
    pool, pigeons, parakeets, kites, egret, update,
    scatter: (x, y, z, s = 1) => { scatterFrom(pigeons, x, y, z, s); scatterFrom(parakeets, x, y, z, s); },
    setEnabled(on) { enabled = on; pool.mesh.visible = on; },
    dispose() { ctx.scene.remove(pool.mesh); pool.dispose(); },
  };
}
