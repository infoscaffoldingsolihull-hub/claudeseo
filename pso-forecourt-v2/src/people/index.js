// PEOPLE (WS10.5, R8) — pedestrians on the district footpaths (zebra crossings with the traffic signals),
// forecourt walkway shoppers, café terrace and dhaba sitters, a family selfie at the park, a tyre-pressure
// check, the security guard waving cars in at the IN gate, and the VIBE café runner who takes
// `runner:dispatch` jobs and walks orders to car windows. Pump attendants belong to the forecourt (C0).
// LOD: the nearest ctx.tier.npc characters within ~25 m animate every frame; others at a low rate; far ones are culled.
import * as THREE from 'three';
import { createHumanoid } from './humanoid.js';
import { randomPerson, HEROES, heroOpts, createPerson } from './persons.js';
import { createAgent, setPath, stepCrowd } from '../sim/crowd.js';
import { ROAD, ZONES, GATES } from '../site/plan.js';

const LINES = {
  guard: ['Aaiye, aaiye — left lane, please.', 'Welcome to PSO — follow the lane guide.', 'Slowly please, 10 km/h on site.'],
  runner: ['Your order, sir — enjoy!', 'Karak chai, fresh — shukriya!', 'Here you go, have a safe drive.'],
  selfie: ['Sab log smile!', 'One more — the lantern behind us!'],
  tyre: ['Thirty-two front, thirty back.', 'Free air, nice.'],
};

export async function installPeople(ctx) {
  const rng = ctx.rng('people');
  const group = new THREE.Group(); group.name = 'people'; ctx.scene.add(group);
  const all = []; // { h, ag?, kind, tick }
  const calm = () => (ctx.settings.calm ? 0.5 : 1);
  const add = (h, kind, extra = {}) => { group.add(h.root); const p = { h, kind, acc: 0, ...extra }; all.push(p); return p; };
  const mk = (opts) => createHumanoid({ rng, ...opts });

  // ---------- footpath walkers (district) and forecourt walkway shoppers
  const FS = (ROAD.footSouth.z0 + ROAD.footSouth.z1) / 2, FN = (ROAD.footNorth.z0 + ROAD.footNorth.z1) / 2;
  const walkers = [];
  const ZEB = [{ id: 'mid', x: -108 }, { id: 'junction', x: -134 }];
  function footRoute(side) {
    const z = side < 0 ? FS : FN, dir = rng() < 0.5 ? 1 : -1, x0 = (rng() * 2 - 1) * 230;
    const keep = dir > 0 ? -0.6 : 0.6; // keep-left lanes on the footpath
    return { start: [x0, z + keep * (side < 0 ? 1 : -1)], pts: [[dir * 245, z + keep * (side < 0 ? 1 : -1)]] };
  }
  const WALK_ZONE = [[-33, -1.6], [30, -1.6]];
  function walkwayRoute() { const a = rng() < 0.5; const z = -1.6 + (rng() - 0.5) * 0.8; return { start: [a ? -33 : 30, z], pts: [[-18 + rng() * 30, z], [a ? 30 : -33, z]] }; }
  const nFoot = Math.round((ctx.tier?.npc >= 40 ? 34 : 18) * calm()), nWalk = Math.round(10 * calm());
  function spawnWalker(kind) {
    const r = kind === 'walkway' ? walkwayRoute() : footRoute(rng() < 0.6 ? -1 : 1);
    const spec = randomPerson(rng, { role: rng() < 0.12 ? 'student' : rng() < 0.08 ? 'elder' : 'customer' });
    const h = mk(spec);
    const ag = createAgent({ x: r.start[0], z: r.start[1], speed: (spec.role === 'elder' ? 0.95 : 1.2) + rng() * 0.35, path: r.pts });
    h.root.position.set(ag.x, 0, ag.z);
    if (rng() < 0.2) h.prop(rng() < 0.5 ? 'phone' : 'bag');
    const p = add(h, kind, { ag, base: ag.speed, spec, cross: null });
    walkers.push(p); return p;
  }
  for (let i = 0; i < nFoot; i++) spawnWalker('foot');
  for (let i = 0; i < nWalk; i++) spawnWalker('walkway');
  // zebra crossings: a footpath walker sometimes crosses when the traffic service says it is clear
  function tryCross(p) {
    const z = ZEB.find((q) => Math.abs(q.x - p.ag.x) < 1.2); if (!z || p.cross || rng() < 0.6) return;
    const T = ctx.services.traffic; if (!T?.zebraClear?.(z.id)) { p.ag.wait = 1.5; return; }
    const from = p.ag.z, to = from > -80 ? FN : FS;
    T.zebraEnter(z.id); p.cross = z.id; p.resume = p.ag.path.slice(p.ag.i);
    setPath(p.ag, [[z.x, from], [z.x, to], [z.x + (p.resume[0]?.[0] > z.x ? 2 : -2), to]]); p.ag.speed = p.base * 1.25;
  }

  // ---------- static vignettes
  const statics = [];
  const st = (spec, x, z, yaw, anim, extra = {}) => { const h = mk(spec); h.root.position.set(x, extra.y || 0, z); h.root.rotation.y = yaw; h.setAnim(anim); const p = add(h, 'static', extra); statics.push(p); return p; };
  // café terrace (VIBE front) and family park picnic
  const sitSpecs = ['saima', 'bilal', 'nazia', 'amna', 'hamza', 'zara'];
  for (let i = 0; i < Math.round(6 * calm()); i++) { const x = -2 + i * 2.6, z = -3.4 - (i % 2) * 1.2; const p = st(heroOpts(sitSpecs[i]) || randomPerson(rng), x, z, i % 2 ? 0 : Math.PI, 'sit'); p.h.setSeat?.({ hip: 0.46 }); if (i % 3 === 0) p.h.prop('cup'); }
  // family selfie at the lake
  const fam = [st(heroOpts('imran'), 12, 44.5, Math.PI, 'selfie'), st(heroOpts('fatima'), 12.7, 44.6, Math.PI, 'idle'), st({ ...randomPerson(rng, { role: 'child' }) }, 11.4, 44.3, Math.PI, 'wave')];
  fam[0].h.prop('phone'); fam[0].say = LINES.selfie;
  // tyre-pressure check at AutoCare
  const tyre = st(heroOpts('kashif'), -44.5, -4.5, Math.PI / 2, 'tyre'); tyre.say = LINES.tyre;
  // chai dhaba across the road
  const D = ctx.services.traffic?.district?.dhaba || { x: -62, z: -96.5 };
  for (let i = 0; i < 4; i++) { const p = st(randomPerson(rng, { role: i === 0 ? 'elder' : 'customer', gender: 'm' }), D.x - 2 + i * 1.4, D.z - 1.2 - (i % 2) * 0.6, i % 2 ? 0 : Math.PI, i === 0 ? 'drink' : 'talk'); if (i !== 1) p.h.prop('cup'); }
  // bus-stop waiters
  for (const b of ctx.services.traffic?.district?.busStops || []) for (let i = 0; i < 2; i++) st(randomPerson(rng), b.x - 1 + i * 1.6, b.z, b.z > -80 ? Math.PI : 0, i ? 'phone' : 'idle');
  // security guard at the IN gate: beckons when a customer car approaches
  const guard = st(heroOpts('khalid') || randomPerson(rng, { role: 'guard' }), GATES.in.x - 4.2, GATES.in.gantryZ + 1.5, Math.PI * 0.75, 'idle');
  guard.say = LINES.guard; let guardT = 0;

  // ---------- VIBE café runner (takes runner:dispatch jobs; digital/runner.js falls back to its own runner otherwise)
  const DOOR = { x: 6, z: -0.8 };
  const runner = add(mk(heroOpts('hina') || randomPerson(rng, { role: 'runner' })), 'runner', { jobs: [], job: null });
  runner.h.root.position.set(DOOR.x, 0, DOOR.z); runner.h.root.visible = false;
  const vehPos = (order) => { const v = (ctx.services.traffic?.siteVehicles?.() || []).find((s) => s.plate && s.plate === order.plate); return v ? { x: v.pos.x, z: v.pos.z + (v.pos.z > -30 ? 1.6 : -1.6) } : null; };
  ctx.bus.on('runner:dispatch', ({ order, target }) => { if (order) runner.jobs.push({ order, target }); });
  function startJob(j) {
    const tg = vehPos(j.order) || (j.target ? { x: j.target.x, z: j.target.z } : null); if (!tg) return;
    const P = [[DOOR.x, DOOR.z - 0.6]];
    if (tg.z < ZONES.canopy.z1 + 3) P.push([10.6, -12.5], [10.6, tg.z], [tg.x, tg.z]); else P.push([tg.x, Math.min(DOOR.z - 1.5, tg.z)], [tg.x, tg.z]);
    try { ctx.services.orders?.set(j.order, 'out-to-car'); } catch (e) { /* order already moved on */ }
    runner.job = { ...j, tg, out: true }; runner.h.root.visible = true; runner.h.root.position.set(DOOR.x, 0, DOOR.z);
    runner.ag = createAgent({ x: DOOR.x, z: DOOR.z, speed: 1.9, path: P }); runner.h.prop('tray');
  }
  function runnerTick(dt) {
    const R = runner;
    if (!R.job) { const j = R.jobs.shift(); if (j && j.order.status === 'ready') startJob(j); return; }
    stepCrowd([R.ag], dt);
    const H = R.h; H.root.position.set(R.ag.x, 0, R.ag.z); if (R.ag.v > 0.05) H.root.rotation.y = R.ag.yaw; H.speed = R.ag.v; H.setAnim(R.ag.v > 0.05 ? 'walk' : 'idle'); H.setUpper?.(R.job.out ? 'tray' : null);
    if (R.ag.done && R.job.out) {
      try { ctx.services.orders?.set(R.job.order, 'delivered'); } catch (e) { /* ignore */ }
      ctx.bus.emit('order:handover', { order: R.job.order, by: 'runner' });
      ctx.caption?.(LINES.runner[Math.floor(rng() * LINES.runner.length)], 'Hina (VIBE runner)');
      R.h.clearProps(); R.job.out = false; const back = R.ag.path.slice().reverse(); back.push([DOOR.x, DOOR.z]); setPath(R.ag, back); R.ag.wait = 2.5; H.setAnim('wave');
    } else if (R.ag.done && !R.job.out) { R.job = null; H.root.visible = false; }
  }

  // ---------- update: weather reactions, LOD, crowd stepping
  const cam = new THREE.Vector3(); let frame = 0;
  const blocked = (x, z) => (z < -68 && z > -91.5 && !ZEB.some((q) => Math.abs(x - q.x) < 2.2)) || (z < -4 && z > -60 && x > -85 && x < 85);
  ctx.addSystem('people', (dt) => {
    frame++;
    const W = ctx.services.weather?.get?.() || {}; const rain = (W.rain || 0) > 0.3, storm = (W.storm || 0) > 0.5;
    const ags = walkers.map((p) => p.ag);
    stepCrowd(ags, dt, { blocked });
    for (const p of walkers) {
      const a = p.ag;
      if (p.kind === 'foot') {
        if (!p.cross) tryCross(p);
        if (p.cross && a.done) { ctx.services.traffic?.zebraLeave?.(p.cross); p.cross = null; setPath(a, p.resume?.length ? p.resume : [[a.x > 0 ? -245 : 245, a.z]]); a.speed = p.base; }
        if (a.done || Math.abs(a.x) > 244) { const r = footRoute(rng() < 0.6 ? -1 : 1); a.x = r.start[0]; a.z = r.start[1]; setPath(a, r.pts); }
      } else if (a.done) { const r = walkwayRoute(); setPath(a, r.pts); a.wait = 2 + rng() * 6; }
      a.speed = p.base * (storm ? 1.45 : rain ? 1.15 : 1);
      p.h.root.position.set(a.x, 0, a.z); if (a.v > 0.05) p.h.root.rotation.y = a.yaw;
      p.h.speed = a.v; p.h.setAnim(a.v < 0.05 ? 'idle' : storm ? 'jog' : 'walk');
      if (rain !== !!p.umb) { p.umb = rain; if (rain) p.h.prop(rng() < 0.5 ? 'umbrella' : 'umbrellaRed'); else p.h.clearProps(); p.h.setUpper?.(rain ? 'umbrella' : null); }
    }
    runnerTick(dt);
    // guard beckons approaching customers
    guardT -= dt;
    const near = (ctx.services.traffic?.siteVehicles?.() || []).some((v) => Math.abs(v.pos.x - GATES.in.x) < 10 && v.pos.z < GATES.in.gantryZ + 3 && v.pos.z > -72);
    guard.h.setAnim(near ? 'beckon' : 'idle');
    if (near && guardT < 0 && cam.distanceTo(guard.h.root.position) < 22) { guardT = 25; ctx.caption?.(LINES.guard[Math.floor(rng() * LINES.guard.length)], 'Khalid (security)'); }
    // LOD and animation budget
    cam.copy(ctx.camera.position);
    const budget = ctx.tier?.npc || 24; let full = 0;
    const order = all.filter((p) => p.h.root.visible || p.kind !== 'runner');
    for (const p of order) p.d = p.h.root.position.distanceTo(cam);
    order.sort((a, b) => a.d - b.d);
    for (const p of order) {
      if (p.kind === 'runner' && !runner.job) continue;
      const vis = p.d < 140; p.h.root.visible = vis; if (!vis) continue;
      p.acc += dt;
      if (p.d < 25 && full < budget) { full++; p.h.update(p.acc); p.acc = 0; }
      else if (p.acc > (p.d < 60 ? 0.1 : 0.25)) { p.h.update(p.acc); p.acc = 0; }
    }
  }, { order: 20 });

  const api = {
    createHumanoid, randomPerson, HEROES, heroOpts, createPerson: (o) => createPerson(rng, o),
    runner: true, crowd: () => all.length,
    stats: () => ({ people: all.length, walkers: walkers.length, runnerBusy: !!runner.job, runnerQueue: runner.jobs.length }),
    dispose() { for (const p of all) p.h.dispose?.(); ctx.scene.remove(group); },
  };
  return { ...(ctx.services.people || {}), ...api };
}
