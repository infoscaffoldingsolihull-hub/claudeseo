// TRAFFIC + DISTRICT (C8, WS10.1–10.4). installTraffic(ctx) builds the district, the lane graph, signals and
// zebras, runs IDM traffic (pooled, density by time/weather/Calm), the ambulance, horns, and the customer journeys.
// API (ctx.services.traffic):
//   createVehicle(type, opts), VEHICLE_TYPES, vehicles (array of live models: {root, type, ...}),
//   siteVehicles() -> customer vehicles on the forecourt, agents, network, signals:{main, side, ped},
//   zebraClear(id), zebraEnter(id), zebraLeave(id), spawnCustomer({kind, lane, point, grade, preset}),
//   spawnTanker() -> {arrived():bool, leave(), vehicle}, journeys (stats), followCustomer(), density()
import * as THREE from 'three';
import { createVehicle, VEHICLE_TYPES, vehicleKind } from './models.js';
import { buildDistrict } from './district.js';
import { buildNetwork, JUNCTION, CHOWK, X0, X1 } from './network.js';
import { ROAD } from '../site/plan.js';
import { createSim } from './sim.js';
import { IDM, brakingDistance } from '../sim/idm.js';
import { installCustomers } from './customers.js';

const MIX = [
  { moto70: 22, moto125: 8, scooter: 4, escooty: 2, bicycle: 4, rickshaw: 12, chingchi: 7, donkeyCart: 2, hatch800: 12, sedan: 8, van: 5, pickup: 5, waterTanker: 2, minibus: 3, truckArt: 3 },
  { hatch800: 15, sedan: 15, midsedan: 10, suv: 8, pickup: 6, van: 6, moto70: 15, moto125: 6, rickshaw: 6, minibus: 5, bus: 4, truckArt: 4 },
  { sedan: 25, midsedan: 20, suv: 20, hatch800: 10, pickup: 8, moto125: 7, bus: 5, van: 5 },
];
const SIDE_MIX = { moto70: 25, rickshaw: 15, hatch800: 15, sedan: 12, chingchi: 8, moto125: 8, suv: 5, van: 5, bicycle: 4, pickup: 3 };
const kindParam = (type) => { const k = vehicleKind(type); return k === 'three' ? IDM.three : k === 'moto' ? (type === 'escooty' || type === 'scooter' ? { ...IDM.moto, v0: 11 } : IDM.moto) : k === 'cycle' ? IDM.cycle : k === 'cart' ? IDM.cart : k === 'bus' ? IDM.bus : k === 'truck' ? IDM.truck : IDM.car; };
const pickW = (rng, mix) => { let t = 0; for (const k in mix) t += mix[k]; let r = rng() * t; for (const k in mix) if ((r -= mix[k]) <= 0) return k; return Object.keys(mix)[0]; };

export async function installTraffic(ctx) {
  const rng = ctx.rng('traffic');
  const district = await buildDistrict(ctx);
  await ctx.yield();
  const net = buildNetwork();
  const group = new THREE.Group(); group.name = 'traffic'; ctx.scene.add(group);
  const live = []; // models currently visible
  const pool = new Map();
  const sim = createSim({ rng, onEnd: (a) => despawn(a) });
  const animalFree = () => !!ctx.settings.animalFree;

  // ---------- signals: phase A main green 26 s, amber 3, all-red 2; phase B side + pedestrians 14 s, amber 3, all-red 2
  const CYCLE = [['A', 'green', 26], ['A', 'amber', 3], ['A', 'allred', 2], ['B', 'green', 14], ['B', 'amber', 3], ['B', 'allred', 2]];
  const sig = { main: 'green', side: 'red', ped: 'red', t: 0, i: 0 };
  const applySignals = () => {
    const [ph, st] = CYCLE[sig.i];
    sig.main = ph === 'A' ? (st === 'allred' ? 'red' : st) : 'red';
    sig.side = ph === 'B' ? (st === 'allred' ? 'red' : st) : 'red';
    sig.ped = ph === 'B' && st === 'green' ? 'green' : 'red';
    district.setSignal('main', sig.main); district.setSignal('side', sig.side); district.setSignal('ped', sig.ped);
  };
  applySignals();
  const mustStopSignal = (state) => (a, sAbs) => { const s = state(); if (s === 'green') return false; if (s === 'amber') { const d = sAbs - a.s - a.L / 2; return d > brakingDistance(a.v, a.p) + 1; } return true; };
  const addStop = (path, s, kind, test) => { const st = { s, kind, test: null }; st.test = (a) => test(a, s); path.stops.push(st); return st; };
  const zebra = Object.fromEntries(net.zebras.map((z) => [z.id, z]));
  const zebraTest = (z) => (a, sAbs) => z.busy > 0 && (sAbs - a.s - a.L / 2) > Math.min(2, brakingDistance(a.v, a.p) * 0.6);
  const mainState = () => sig.main, sideState = () => sig.side;
  for (const p of net.WB) { addStop(p, X1 - JUNCTION.stopWB, 'signal', mustStopSignal(mainState)); addStop(p, X1 - (zebra['z-mid'].x1 + 2), 'zebra', zebraTest(zebra['z-mid'])); }
  for (const lane of net.EB.slice(1)) { const p = lane[0]; addStop(p, JUNCTION.stopEB - X0, 'signal', mustStopSignal(mainState)); addStop(p, zebra['z-junction'].x0 - 1.5 - X0, 'zebra', zebraTest(zebra['z-junction'])); addStop(p, zebra['z-mid'].x0 - 2 - X0, 'zebra', zebraTest(zebra['z-mid'])); }
  addStop(net.EB0[0], JUNCTION.stopEB - X0, 'signal', mustStopSignal(mainState));
  // EB0 segment c runs from x = JUNCTION.x + 10 eastwards: zebras on it
  for (const zid of ['z-junction', 'z-mid']) { const zx = zebra[zid].x0 - (zid === 'z-mid' ? 2 : 1.5); const p = net.EB0[2]; const s0 = p.pts[0][0]; if (zx > s0 && zx < p.pts.at(-1)[0]) addStop(p, zx - s0, 'zebra', zebraTest(zebra[zid])); }
  addStop(net.sideS, net.sideS.project(JUNCTION.sideSB, JUNCTION.stopSide), 'signal', mustStopSignal(sideState));
  // roundabout give-way: entering vehicles yield to circulating traffic arriving from the left (upstream)
  for (const IN of net.chowk.IN) {
    const E = IN.yieldAt; const thE = Math.atan2(E.z - CHOWK.z, E.x - CHOWK.x);
    addStop(IN, IN.length - 0.3, 'yield', (a) => sim.near(E.x, E.z, 13, (b) => b !== a && b.path !== IN && (b.path.kind === 'ring') && (() => { const th = Math.atan2(b.z - CHOWK.z, b.x - CHOWK.x); const d = ((thE - th) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return d < 1.3 || d > Math.PI * 2 - 0.12; })()).length > 0);
  }
  const southOut = net.chowk.OUT[2];
  addStop(southOut, southOut.project(CHOWK.armSB, ROAD.footNorth.z0 - 1.5), 'yield', (a) => sim.near(CHOWK.armSB - 11.75, ROAD.north.lanes[0], 22, (b) => b !== a && b.path.group === 'EB0' && b.x < CHOWK.armSB + 5.25 && (b.v > 1 || b.x > CHOWK.x)).length > 0);

  // ---------- spawning, pooling, despawning
  const hourNow = () => ctx.services.weather?.get?.().hour ?? 17;
  function density() {
    const h = hourNow(); const W = ctx.services.weather?.get?.() || {};
    const base = h < 5 ? 0.3 : h < 7 ? 0.55 : h < 10.5 ? 1.0 : h < 16.5 ? 0.8 : h < 21.5 ? 1.0 : 0.6;
    return base * (W.rain > 0.5 ? 0.8 : 1) * (W.storm > 0.5 ? 0.75 : 1) * (ctx.settings.calm ? 0.5 : 1);
  }
  const target = () => Math.round((ctx.tier?.traffic || 40) * density());
  function getModel(type) {
    const list = pool.get(type);
    if (list?.length) { const m = list.pop(); m.root.visible = true; return m; }
    const m = createVehicle(type, { rng, passengers: ['rickshaw', 'chingchi', 'minibus', 'bus'].includes(type) ? 1 + Math.floor(rng() * 3) : vehicleKind(type) === 'car' && rng() < 0.4 ? 1 : 0, photoSafe: ctx.settings.photoSafe });
    group.add(m.root); return m;
  }
  function release(m) { m.root.visible = false; m.setLights({ left: false, right: false, hazard: false, brake: false, beacon: false }); if (!pool.has(m.type)) pool.set(m.type, []); pool.get(m.type).push(m); }
  function spawnAgent(type, path, s = 0, opts = {}) {
    const m = opts.model || getModel(type);
    const a = sim.add({ path, s, v: opts.v ?? Math.min(9, path.speedAt(s) * 0.7), L: m.length + 0.3, W: m.width, kind: vehicleKind(type) === 'three' ? 'three' : vehicleKind(type), p: kindParam(type), prio: opts.prio ?? path.prio, ctrl: opts.ctrl || driver, ambulance: type === 'ambulance' });
    a.model = m; a.type = type; a.yaw = Math.atan2(a.hx, a.hz); a.hornT = 0; a.lcT = 2 + rng() * 6; a.ind = null; a.indT = 0;
    m.root.position.set(a.x, 0, a.z); m.root.rotation.y = a.yaw;
    if (!live.includes(m)) live.push(m);
    return a;
  }
  function despawn(a) { sim.remove(a); const i = live.indexOf(a.model); if (i >= 0) live.splice(i, 1); if (a.model && !a.keepModel) release(a.model); a.onGone?.(); }
  const clearAt = (path, s, r = 18) => { for (const b of path.users) if (Math.abs(b.s - s) < r) return false; return true; };
  function spawnRandom(initial = false) {
    const entries = initial ? net.entries.filter((e) => e.side === 'WB' || e.side === 'EB') : net.entries;
    let tot = 0; for (const e of entries) tot += e.w; let r = rng() * tot; let e = entries[0]; for (const x of entries) if ((r -= x.w) <= 0) { e = x; break; }
    const lane = e.path.lane || 0;
    let type = pickW(rng, e.side === 'WB' || e.side === 'EB' ? MIX[lane] : SIDE_MIX);
    if (type === 'donkeyCart' && animalFree()) type = 'rickshaw';
    const s = initial ? 20 + rng() * (e.path.length - 60) : 0;
    if (!clearAt(e.path, s, initial ? 22 : 16)) return null;
    if (!initial) { const c = ctx.camera.position, p = e.path.at(0, {}); if (Math.hypot(p.x - c.x, p.z - c.z) < 35) return null; } // never pop in under the camera
    return spawnAgent(type, e.path, s);
  }

  // ---------- generic driver behaviour: lane changes, motorcycle filtering, indicators, horns, ambulance yielding
  const groups = { WB: net.WB, EB: [net.EB0[0], net.EB[1][0], net.EB[2][0]] };
  let hornGlobal = 0;
  const driver = {
    pre(a, dt) {
      a.lcT -= dt;
      const grp = a.path.group === 'WB' ? groups.WB : (a.path === net.EB0[0] || a.path.group === 'EB') ? groups.EB : null;
      // motorcycles filter between lanes at low speed (never on the median side)
      if (a.kind === 'moto') { const slowQ = a.v < 3.5 && a.gapAhead < 10 && a.leaderRef && a.leaderRef.kind !== 'moto'; if (slowQ && grp && a.path.lane < 2) a.filter = 1; else if (a.v > 5 || !grp) a.filter = 0; }
      if (grp && a.lcT < 0 && !a.ambulance && a.kind !== 'cart' && a.kind !== 'cycle' && a.pull <= 0) {
        a.lcT = 1.5 + rng() * 2;
        const k = grp.indexOf(a.path);
        const vmax = a.path.speedAt(a.s) * a.vmaxK;
        if (k >= 0 && a.gapAhead < 35 && a.leaderRef && a.leaderRef.v < vmax * 0.7 && a.path.length - a.s > 80) {
          const opts = [k + 1, k - 1].filter((j) => j >= 0 && j < grp.length && (j > 0 || a.kind !== 'bus'));
          for (const j of opts) {
            const tp = grp[j]; if (tp === net.EB0[0] && a.s > 90) continue;
            let ok = true;
            for (const b of tp.users) { const ds = b.s - a.s; if (ds > -(a.L + b.L) / 2 - Math.max(8, (b.v - a.v) * 2.5 + 6) && ds < (a.L + b.L) / 2 + Math.max(14, a.v * 1.2)) { ok = false; break; } }
            if (!ok) continue;
            for (const st of tp.stops) if (st.s > a.s && st.s - a.s < 40) ok = false;
            if (!ok) continue;
            const ox = a.x, oz = a.z; sim.setPath(a, tp, a.s); const p = tp.at(a.s, {});
            a.lat = (ox - p.x) * p.tz - (oz - p.z) * p.tx; a.ind = j < k ? 'L' : 'R'; a.indT = 3; break;
          }
        }
      }
      // indicators before turns
      if (a.path.length - a.s < 40 && a.nextPath && a.nextPath !== a.path) { const nn = a.nextPath.name; if (/J-north-out|chowk-S-in/.test(nn)) { a.ind = 'L'; a.indT = 2; } }
      if (/^chowk-.-out$|J-north-in/.test(a.path.name) && a.s < 15) { a.ind = 'L'; a.indT = 1; }
      if (a.indT > 0) a.indT -= dt; else a.ind = null;
      // short polite horn taps when the vehicle ahead dawdles at a green / when filtering
      a.hornT -= dt; hornGlobal -= dt;
      const L = a.leaderRef;
      if (a.hornT < 0 && hornGlobal < 0 && L && a.gapAhead < 9 && L.v < 0.3 && L.stillT > 3.5 && !L.waiting && !a.waiting && L.ctrl === driver) { tap(a); }
      else if (a.hornT < 0 && hornGlobal < 0 && a.kind === 'moto' && a.filter > 0.5 && rng() < dt * 0.05) tap(a);
    },
  };
  function tap(a) { a.hornT = 15 + rng() * 15; hornGlobal = 2.5; ctx.bus.emit('traffic:horn', { pos: { x: a.x, y: 1, z: a.z }, kind: a.type }); }

  // ---------- ambulance (every few minutes): others pull left, it overtakes on the right
  let ambT = 60 + rng() * 120, amb = null;
  function ambulanceTick(dt) {
    ambT -= dt;
    if (!amb && ambT < 0) { ambT = 180 + rng() * 180; const p = net.WB[2]; if (clearAt(p, 0, 25)) { amb = spawnAgent('ambulance', p, 0, { v: 10, prio: 5 }); amb.latBias = -0.6; amb.model.setLights({ beacon: true, head: true }); amb.vmaxK = 1.1; amb.onGone = () => { amb = null; }; amb.sirenT = 0; } }
    if (!amb) { for (const a of sim.agents) if (a.pull > 0) a.pull = 0; return; }
    amb.model.setLights({ beacon: true });
    amb.sirenT -= dt;
    if (amb.sirenT < 0) { amb.sirenT = 4; ctx.bus.emit('traffic:siren', { pos: { x: amb.x, y: 1, z: amb.z } }); const c = ctx.camera.position; if (Math.hypot(c.x - amb.x, c.z - amb.z) < 70) ctx.caption?.('(ambulance siren — traffic pulls to the left)', 'Road'); }
    for (const a of sim.agents) {
      if (a === amb) continue;
      if (a.path.group === 'WB') { const ds = a.s - amb.s; a.pull = ds > -6 && ds < 90 ? (a.path.lane === 2 ? 1.5 : a.path.lane === 1 ? 1.1 : 0.6) : 0; } else a.pull = 0;
    }
  }

  // ---------- stuck detector: agents stationary > 45 s without a legitimate reason are removed out of view
  let stuckCount = 0;
  const inView = (() => { const fr = new THREE.Frustum(), m = new THREE.Matrix4(), sp = new THREE.Sphere(); return (x, z) => { m.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); fr.setFromProjectionMatrix(m); sp.center.set(x, 1, z); sp.radius = 5; return fr.intersectsSphere(sp) && ctx.camera.position.distanceTo(sp.center) < 160; }; })();
  function stuckTick() {
    for (const a of [...sim.agents]) {
      if (a.ctrl !== driver) continue;
      if (a.stillT > 45 && a.waiting !== 'signal' && !(a.leaderRef && a.leaderRef.waiting)) {
        if (!inView(a.x, a.z)) { stuckCount++; despawn(a); } else if (a.stillT > 70) { a.ignoreT = 3; a.stillT = 40; }
      }
    }
  }

  // ---------- initial population (spread along the main road), then steady state
  for (let i = 0; i < target() * 1.5 && sim.agents.length < target(); i++) spawnRandom(true);
  await ctx.yield();
  let spawnAcc = 0;
  const tmpV = new THREE.Vector3();
  const playerObs = { id: -1, x: 0, z: 9999, hx: 1, hz: 0, L: 4.5, W: 1.8, v: 0, kind: 'car', prio: 9, path: { kind: 'player' }, ghost: false };
  ctx.addSystem('traffic', (dt) => {
    if (dt <= 0) return;
    sig.t += dt; if (sig.t > CYCLE[sig.i][2]) { sig.t = 0; sig.i = (sig.i + 1) % CYCLE.length; applySignals(); }
    const W = ctx.services.weather?.get?.() || {};
    sim.rainFactor = 1 - Math.min(0.25, (W.rain || 0) * 0.3) - (W.mist || 0) * 0.15;
    // the player's car is an obstacle every AI vehicle respects
    const pv = ctx.services.vehicles?.current?.();
    if (pv?.root) { const p = pv.root.position; playerObs.x = p.x; playerObs.z = p.z; const hd = pv.heading ?? pv.root.rotation.y; playerObs.hx = Math.sin(hd); playerObs.hz = Math.cos(hd); playerObs.v = Math.abs(pv.speed || 0); sim.extra = [playerObs]; } else sim.extra = [];
    // spawn towards the target
    spawnAcc += dt;
    const N = target(), road = sim.agents.filter((a) => a.ctrl === driver).length;
    if (spawnAcc > 0.4) { spawnAcc = 0; if (road < N) spawnRandom(false); else if (road > N + 6) { const a = sim.agents.find((x) => x.ctrl === driver && !inView(x.x, x.z)); if (a) despawn(a); } }
    ambulanceTick(dt);
    sim.step(Math.min(dt, 0.05));
    // models follow the agents
    const cam = ctx.camera.position;
    for (const a of sim.agents) {
      const m = a.model; if (!m) continue;
      const yawT = Math.atan2(a.hx, a.hz) + (a.reverse ? Math.PI : 0) * 0;
      let dy = yawT - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const yawRate = dy * Math.min(1, dt * 8) / Math.max(dt, 1e-3);
      a.yaw += dy * Math.min(1, dt * 8);
      const y = ctx.groundAt(a.x, a.z);
      m.root.position.set(a.x, y > 0.3 ? 0 : y, a.z); m.root.rotation.y = a.yaw;
      const d2 = (cam.x - a.x) ** 2 + (cam.z - a.z) ** 2;
      if (d2 > 260 * 260) { m.root.visible = !a.parked && d2 < 330 * 330; continue; }
      m.root.visible = true;
      m.setLights({ brake: a.brake, left: a.ind === 'L', right: a.ind === 'R' });
      if (m.wheels.length) { const wb = m.length * 0.6; const steer = Math.max(-0.6, Math.min(0.6, Math.atan(yawRate * wb / Math.max(1, a.v)) * (a.reverse ? -1 : 1))); m.update(dt, a.reverse ? -a.v : a.v, steer, d2 > 70 * 70); }
      if (m.setWipers) m.setWipers((W.rain || 0) > 0.15);
    }
  }, { order: 5 });
  ctx.addSystem('traffic-stuck', () => stuckTick(), { hz: 1 });

  // ---------- pedestrian crossings (used by the people module)
  const zebraClear = (id) => {
    const z = zebra[id]; if (!z) return false;
    if (z.signal) return sig.ped === 'green';
    const xm = (z.x0 + z.x1) / 2;
    for (const a of sim.agents) {
      if (Math.abs(a.z - (z.z0 + z.z1) / 2) > 14) continue;
      const toward = (xm - a.x) * a.hx; if (toward < 0 || toward > 40) continue;
      if (toward - a.L / 2 < brakingDistance(a.v, a.p) + 3 || toward < 6) return false;
    }
    return true;
  };
  const customers = await installCustomers(ctx, { sim, spawnAgent, despawn, net, rng, group, live, density, driverCtrl: driver });
  const tanker = customers.spawnTanker;
  return {
    createVehicle, VEHICLE_TYPES, vehicles: live, agents: sim.agents, network: net, district, signals: sig,
    siteVehicles: customers.siteVehicles, spawnCustomer: customers.spawnCustomer, spawnTanker: tanker, followCustomer: customers.followCustomer,
    zebraClear, zebraEnter: (id) => { if (zebra[id]) zebra[id].busy++; }, zebraLeave: (id) => { if (zebra[id]) zebra[id].busy = Math.max(0, zebra[id].busy - 1); }, zebras: zebra,
    density, stats: () => ({ active: sim.agents.length, road: sim.agents.filter((a) => a.ctrl === driver).length, target: target(), stuckRemoved: stuckCount, pooled: [...pool.values()].reduce((s, l) => s + l.length, 0) }),
  };
}
