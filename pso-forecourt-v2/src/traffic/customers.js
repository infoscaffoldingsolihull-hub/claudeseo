// CUSTOMER JOURNEYS (WS10.4, R27) — NPC customers leave the westbound kerb lane, pass the IN gantry, follow
// the lane guide to a car island (Fast Lane = island 1 for prepaid), the motorcycle island, PSO Shaheen or the
// EV hub, queue, get fuelled by C0's attendants (ctx.services.forecourt.requestFuel), pay, take extras (in-lane
// kiosk order delivered to the window, a park-and-walk visit, AutoWash) and merge back via the OUT gantry.
// The state machine and KPIs are pure (src/sim/journey.js); this file moves vehicles and people.
import * as THREE from 'three';
import { GATES, ISLANDS, POINTS, ROAD, ZONES, LANES } from '../site/plan.js';
import { planVisit, createJourney, createJourneyStats, fallbackServiceTime, STEP_LABEL, STEPS } from '../sim/journey.js';
import { createQueue } from '../sim/queue.js';
import { createPath } from './path.js';
import { createVehicle } from './models.js';
import { ITEMS, defaultOpts, toOrderItems } from '../sim/menu.js';
import { X1 } from './network.js';
import { LANE0, HANDOVER_X, laneZ, carRoute, parkInRoute, parkOutRoute, motoRoute, shaheenRoute, evRoute, evExitRoute, evBackOut, evStop, EV_BAYS, EV_MERGE, tankerRoute, tankerExitRoute,
  PARK, DOORS, EAST, MERGE, SERVICE_HOLD_X, TANKER_STOP } from './layout.js';

const NAMES_M = ['Ahmed Raza', 'Bilal Memon', 'Imran Soomro', 'Kashif Shaikh', 'Farhan Qureshi', 'Usman Abro', 'Jamal Bhutto', 'Sohail Channa', 'Zahid Jatoi', 'Faisal Talpur'];
const NAMES_F = ['Saima Baloch', 'Nazia Memon', 'Ayesha Siddiqui', 'Sana Laghari', 'Hina Shah', 'Rubina Khoso', 'Mehwish Junejo', 'Fatima Pirzada'];
const CAR_TYPES = { hatch800: 5, sedan: 5, midsedan: 3, suv: 3, pickup: 1.5, van: 1.5 };
const MOTO_TYPES = { moto70: 6, moto125: 3, scooter: 1, escooty: 1 };
const pickW = (rng, mix) => { let t = 0; for (const k in mix) t += mix[k]; let r = rng() * t; for (const k in mix) if ((r -= mix[k]) <= 0) return k; return Object.keys(mix)[0]; };
const SPAWN_NEAR_X = GATES.in.x1 + 85; // where "spawn near" customers appear on the kerb lane (upstream of IN)

export async function installCustomers(ctx, T) {
  const { sim, spawnAgent, despawn, net, rng } = T;
  const stats = createJourneyStats(() => ctx.time);
  const customers = new Set();
  const F = () => ctx.services.forecourt;
  const pointById = (id) => (F()?.points || POINTS).find((p) => p.id === id) || POINTS.find((p) => p.id === id);
  // ---------- lanes (queues per island side, moto, Shaheen, EV). Two pumps per lane; the queue fits between the
  // east pump and the corridor (x 20), so a lane takes at most 2 at pumps + 2 waiting.
  const lanes = {};
  for (const isl of ISLANDS) for (const side of [-1, 1]) {
    const k = isl.id * 2 - 1, L = side < 0 ? 'N' : 'S';
    lanes[`i${isl.id}${L}`] = { id: `i${isl.id}${L}`, island: isl.id, side, z: laneZ(isl.z, side), type: isl.fast ? 'fast' : 'car', west: `mpd${k}${L}`, east: `mpd${k + 1}${L}`, members: [], q: createQueue({ id: `i${isl.id}${L}`, capacity: 2, serviceTime: 170 }), cap: 4 };
  }
  lanes.moto = { id: 'moto', type: 'moto', west: 'mpd9S', east: 'mpd10S', members: [], q: createQueue({ id: 'moto', capacity: 3, spacing: 2.8, serviceTime: 80 }), cap: 5 };
  lanes.shaheen = { id: 'shaheen', type: 'shaheen', west: 'mpd11S', east: 'mpd12S', members: [], q: createQueue({ id: 'shaheen', capacity: 1, serviceTime: 170 }), cap: 3 };
  lanes.ev = { id: 'ev', type: 'ev', members: [], q: createQueue({ id: 'ev', capacity: 3, serviceTime: 300 }), cap: 3 };
  // EV hub bays: ours (reserved by a customer on its way) or busy in the hub's own session list
  const evMine = new Set();
  const evFreeBay = () => {
    const hub = ctx.services.evhub; const busy = new Set((hub?.sessions?.() || []).map((x) => x.bay));
    if (hub?.status && hub.status().free - evMine.size <= 1) return null; // leave the hub's own arrivals some room
    const free = EV_BAYS.filter((b) => !evMine.has(b.id) && !busy.has(b.id) && (hub?.isFree ? hub.isFree(b.id) : true));
    return free.length ? free[Math.floor(rng() * free.length)] : null;
  };
  const laneLoad = (l) => l.members.length;
  function chooseLane(laneType, only) {
    if (laneType === 'ev') { const l = lanes.ev; return laneLoad(l) < l.cap && evFreeBay() ? l : null; }
    if (laneType === 'moto' || laneType === 'shaheen') { const l = lanes[laneType]; return laneLoad(l) < l.cap ? l : null; }
    const list = Object.values(lanes).filter((l) => l.type === laneType && (!only || only.includes(l.id)));
    list.sort((a, b) => laneLoad(a) - laneLoad(b) + (rng() - 0.5) * 0.5);
    return list[0] && laneLoad(list[0]) < list[0].cap ? list[0] : null;
  }
  // ---------- shared hazards on the private routes
  let tankerAgent = null;
  const tankerBlocking = () => !!tankerAgent && tankerAgent.alive && tankerAgent.x < ZONES.tankerBay.x1 + 6 && tankerAgent.x > ZONES.tankerBay.x0 - 8 && tankerAgent.z > ZONES.canopy.z1;
  const addStopAt = (path, x, z, kind, test, maxD = 3) => { const s = path.project(x, z); const p = path.at(s, {}); if (Math.hypot(p.x - x, p.z - z) > maxD) return; path.stops.push({ s, kind, test }); };
  // give-way before the northbound corridor merges onto the frontage lane (southbound turners have priority)
  const mergeBusy = (a) => sim.near(MERGE.x, MERGE.z, 8, (b) => b !== a && b !== a.leaderRef && b.v > 0.2 && b.hz > -0.4 && !(b.hx < -0.8 && b.x < MERGE.x - 2)).length > 0;
  const crossBusy = (a, z) => sim.near(EAST.south, z, 10, (b) => b !== a && b.hz > 0.5 && b.v > 0.3 && b.z < z + 2).length > 0 || sim.near(EAST.south - 1.5, z, 2.6, (b) => b !== a).length > 0;
  const exitYield = (a) => a.cust && a.cust.phase !== 'leaving' && a.cust.phase !== 'exiting' ? false : sim.near(GATES.out.x, LANE0, 26, (b) => b !== a && b.path.group === 'WB' && b.path.lane === 0 && b.x > GATES.out.x - 22 && b.x < GATES.out.x + 22 && (b.v > 0.8 || b.x < GATES.out.x - 9)).length > 0;
  /** Finalise a private path: speed profile, OUT-gate give-way, merge/tanker holds. */
  function finalise(path, { slow0 = -1, slow1 = -1 } = {}) {
    const sSite = path.project(GATES.in.x1 + 5, LANE0);
    const sOutGate = path.project(GATES.out.x - 1.2, ROAD.footSouth.z0 + 0.4);
    const onRoadEnd = path.pts.at(-1)[1] === LANE0;
    path.vmax = (s) => (s < sSite ? 13.9 : s > slow0 && s < slow1 ? 0.7 : onRoadEnd && s > sOutGate + 3 ? 6.5 : 4.2);
    path.sOutGate = onRoadEnd ? sOutGate : Infinity; path.sSite = sSite;
    if (onRoadEnd) path.stops.push({ s: sOutGate, kind: 'yield', test: exitYield });
    addStopAt(path, MERGE.x + 1, ZONES.shaheen.z0 + 2.5, 'yield', (a) => mergeBusy(a), 1.5);
    return path;
  }
  const P = (pts, o = {}) => createPath(pts, { name: 'customer', smooth: 2, prio: 0, kind: 'site', ...o });
  function routeFor(lane, extras, bay, evBay) {
    let path;
    if (lane.type === 'car' || lane.type === 'fast') {
      if (extras === 'park' && bay) return finalise(P(parkInRoute(bay)));
      const pts = carRoute(lane.island, lane.side, extras === 'wash' ? 'wash' : 'none');
      path = P(pts);
      const t0 = extras === 'wash' ? path.project(-51.5, ZONES.autowash.z1 - 1) : -1, t1 = extras === 'wash' ? path.project(-51.5, ZONES.autowash.z0 + 1.5) : -1;
      finalise(path, { slow0: t0, slow1: t1 });
      if (extras === 'wash') addStopAt(path, -19, lane.z, 'hold', () => tankerBlocking());
    } else if (lane.type === 'moto') { path = finalise(P(motoRoute())); addStopAt(path, SERVICE_HOLD_X, LANES.service, 'hold', () => tankerBlocking()); }
    else if (lane.type === 'shaheen') path = finalise(P(shaheenRoute()));
    else path = finalise(P(evRoute(evBay.x)));
    return path;
  }
  // ---------- spawning
  let nextT = 8;
  const freeBays = () => PARK.bays.filter((b) => !b.used && b.kind !== 'ev');
  function spawnCustomer(force = {}) {
    let kind = force.kind || (rng() < 0.3 ? 'moto' : rng() < 0.12 ? 'ev' : 'car');
    const gender = force.gender || (rng() < 0.33 ? 'f' : 'm');
    const capacity = { fast: !!chooseLane('fast'), car: !!chooseLane('car'), moto: !!chooseLane('moto'), shaheen: !!chooseLane('shaheen'), ev: !!chooseLane('ev'), parking: freeBays().length > 0, wash: true };
    const plan = planVisit(rng, { kind, gender, capacity, hour: ctx.services.weather?.get?.().hour });
    if (!plan) return null;
    if (force.lane) plan.lane = force.lane; if (force.grade) plan.grade = force.grade; if (force.preset) plan.preset = force.preset; if (force.extras) plan.extras = force.extras;
    if (plan.kind === 'moto' && plan.extras === 'park') plan.extras = 'none';
    let lane = force.point ? Object.values(lanes).find((l) => l.west === force.point || l.east === force.point) : null;
    // park-first and AutoWash visits use island 4 (the lanes nearest the service lane and the parking corridor)
    if (!lane && (plan.extras === 'park' || plan.extras === 'wash') && (plan.lane === 'car' || plan.lane === 'fast')) {
      lane = chooseLane('car', plan.extras === 'wash' ? ['i4S'] : ['i4N', 'i4S']);
      if (!lane) plan.extras = 'none'; else plan.lane = 'car';
    }
    if (!lane) lane = chooseLane(plan.lane);
    if (!lane) return null;
    let bay = null;
    if (plan.extras === 'park') { const fb = freeBays(); if (!fb.length) plan.extras = 'none'; else { bay = fb[Math.floor(rng() * fb.length)]; } }
    const type = force.type || (kind === 'moto' ? (gender === 'f' ? 'escooty' : pickW(rng, MOTO_TYPES)) : kind === 'ev' ? (rng() < 0.5 ? 'midsedan' : 'suv') : pickW(rng, CAR_TYPES));
    const name = (gender === 'f' ? NAMES_F : NAMES_M)[Math.floor(rng() * (gender === 'f' ? NAMES_F.length : NAMES_M.length))];
    const evBay = lane.type === 'ev' ? evFreeBay() : null; if (lane.type === 'ev' && !evBay) return null;
    const path = routeFor(lane, plan.extras, bay, evBay);
    const sStart = force.near ? path.project(typeof force.near === 'number' ? force.near : SPAWN_NEAR_X, LANE0) : 0;
    const p0 = path.at(sStart, {});
    if ([...sim.agents].some((b) => Math.hypot(b.x - p0.x, b.z - p0.z) < 14)) return null;
    const model = createVehicle(type, { rng, color: kind === 'ev' ? 0xf2f4f6 : undefined, passengers: kind === 'car' && rng() < 0.45 ? 1 + Math.floor(rng() * 2) : 0, photoSafe: ctx.settings.photoSafe,
      driver: { ...(ctx.services.people?.randomPerson?.(rng, { role: kind === 'moto' ? 'rider' : 'driver', gender }) || { gender }), gender } });
    T.group.add(model.root);
    if (bay) bay.used = true; if (evBay) { evMine.add(evBay.id); ctx.services.evhub?.reserve?.(evBay.id); } // the hub's own fleet now skips this bay
    const a = spawnAgent(type, path, sStart, { model, ctrl: CTRL, v: 9, prio: 0 });
    const j = createJourney(plan, ctx.time, { kind: type, plate: model.plate.text, name });
    a.keepModel = true; a.cust = { j, lane, plan, model, name, phase: 'approach', point: null, t: 0, svcStart: 0, still: 0, walker: null, order: null, bay, evBay };
    lane.members.push(a); if (!bay && !evBay) lane.q.join(a.id, ctx.time, model.length);
    customers.add(a); stats.start(j); logStep(a, 'decide', `${name} decides to stop for ${plan.lane === 'fast' ? 'the Fast Lane' : plan.lane}${bay ? ' (parks first)' : ''}`);
    return { journey: j, agent: a, vehicle: model };
  }
  const logStep = (a, step, info = '') => { if (a.cust.j.to(step, ctx.time, info)) stats.step(a.cust.j, step, info); };
  const vehInfo = (a) => ({ plate: a.cust.model.plate.text, kind: a.cust.plan.kind === 'ev' ? 'ev' : a.cust.model.kind, color: '#' + new THREE.Color(a.cust.model.body?.children?.[0]?.material?.color || 0xffffff).getHexString(), optedIn: a.cust.plan.optedIn, driverName: a.cust.name, type: a.type });
  const laneLabel = (l) => (l.type === 'fast' ? 'Fast Lane (island 1)' : l.type === 'car' ? `Island ${l.island}` : l.type === 'moto' ? 'Motorcycle island' : l.type === 'shaheen' ? 'PSO Shaheen' : 'EV hub');

  // ---------- per-vehicle controller
  const stopAtPoint = (a, pt) => { const fz = a.cust.model.fillerOffset?.z || 0; const x = a.cust.lane.type === 'moto' ? pt.x : pt.x - fz; return a.path.project(x, pt.z); };
  const CTRL = {
    pre(a, dt) {
      const c = a.cust; const m = c.model; c.t += dt;
      // ---- road: indicator, slow, turn in
      if (c.phase === 'approach') {
        if (a.x < GATES.in.x1 + 85 && c.j.step === 'decide') { logStep(a, 'indicate', 'Left indicator on, slows for the IN gate'); }
        a.ind = a.x < GATES.in.x1 + 85 && a.z < GATES.in.z ? 'L' : null;
        if (a.x < GATES.in.x1 + 8 && c.j.step === 'indicate') logStep(a, 'turnIn', 'Turns in at the IN gate');
        if (a.z > GATES.in.z + 1 && a.x > GATES.in.x0 - 6 && c.j.step === 'turnIn') {
          logStep(a, 'recognise', c.plan.optedIn ? `Welcome back, ${c.name.split(' ')[0]}! (opted in)` : 'Plate recognised — generic welcome');
          ctx.bus.emit('gate:entry', { vehicle: vehInfo(a), lane: c.lane.id, laneLabel: laneLabel(c.lane) });
          if (c.bay) { logStep(a, 'lane', `Lane guide: Parking first (Shop Stop / VIBE), then ${laneLabel(c.lane)}`); c.phase = 'parking'; c.pstep = 'in'; a.stopS = a.path.length - 0.2; }
          else { logStep(a, 'lane', `Lane guide: ${laneLabel(c.lane)}`); c.phase = 'queue'; logStep(a, 'queue', 'Joins the lane queue'); }
        }
      }
      // ---- queue: wait for a free pump (westmost reachable), creep through the queue slots
      if (c.phase === 'queue') {
        const l = c.lane; const idx = l.q.indexOf(a.id);
        if (l.type === 'ev') {
          const st = evStop(c.evBay.x); a.stopS = a.path.project(st.x, st.z);
          if (Math.abs(a.s - a.stopS) < 0.6 && a.v < 0.1) {
            c.phase = 'service'; c.svcStart = ctx.time; c.svcDur = 220 + rng() * 160; m.setEngine(false);
            logStep(a, 'pump', `Noses into Electro bay ${c.evBay.id} and plugs in (${c.evBay.kind.toUpperCase()})`); logStep(a, 'fuel', 'Charging (SIMULATED kWh)');
            const hub = ctx.services.evhub; c.evSession = hub?.startSession ? hub.startSession(c.evBay.id, { root: m.root, plate: m.plate.text, soc: 0.2 + rng() * 0.3, driverName: c.name }) : null;
            if (!c.evSession) ctx.bus.emit('ev:session', { phase: 'start', area: 'ev', pos: { x: st.x, y: 1, z: st.z }, plate: m.plate.text });
          }
        } else {
          const W = pointById(l.west), E = pointById(l.east);
          const takenW = W.busy || W.byCust, takenE = E.busy || E.byCust;
          if (idx === 0 && !c.point) {
            let pick = null;
            if (!takenW && !takenE) pick = W; else if (!takenE && takenW) pick = E;
            if (pick) { pick.busy = true; pick.byCust = a.id; c.point = pick; a.stopS = stopAtPoint(a, pick); l.q.leave(a.id); }
          }
          if (!c.point) { const sE = stopAtPoint(a, E); const sp = l.type === 'moto' ? 3.2 : 6.8; a.stopS = sE - sp * (1 + Math.max(0, idx)); }
          c.still = a.v < 0.05 ? c.still + dt : 0; m.setEngine(!(l.q.engineOff(a.id, c.still)));
          if (c.point && Math.abs(a.s - a.stopS) < 0.6 && a.v < 0.08) arriveAtPump(a);
        }
      }
      if (c.phase === 'service' && c.lane.type === 'ev' && ctx.time - c.svcStart > c.svcDur) {
        logStep(a, 'pay', 'Pays in the Electro app');
        if (c.evSession) ctx.services.evhub?.stopSession?.(c.evBay.id); else ctx.bus.emit('ev:session', { phase: 'end', area: 'ev', pos: { ...evStop(c.evBay.x), y: 1 }, plate: m.plate.text });
        if (c.plan.extras === 'lounge') logStep(a, 'extras', 'Coffee in the EV lounge while charging');
        leave(a); m.setEngine(true); c.phase = 'evReverse'; a.reverse = true; sim.setPath(a, P(evBackOut(c.evBay.x), { smooth: 1 }), 0); a.path.vmax = () => 1.6; a.stopS = a.path.length - 0.05;
      }
      if (c.phase === 'evReverse' && a.s > a.path.length - 0.4 && a.v < 0.15) {
        a.reverse = false; evMine.delete(c.evBay.id); ctx.services.evhub?.release?.(c.evBay.id); c.phase = 'leaving';
        const p = finalise(P(evExitRoute(c.evBay.x)));
        addStopAt(p, EV_MERGE.x, EV_MERGE.z, 'yield', (b) => sim.near(EAST.south, LANES.service - 7, 7, (o) => o !== b && o.hz > 0.5 && o.v > 0.3).length > 0 || sim.near(EAST.south - 1, LANES.service, 3, (o) => o !== b).length > 0, 2);
        addStopAt(p, SERVICE_HOLD_X, LANES.service, 'hold', () => tankerBlocking());
        sim.setPath(a, p, 0); a.stopS = null;
      }
      if (c.phase === 'extras') {
        if (c.order && (c.order.status === 'delivered' || ctx.time - c.extraT > 150)) { if (c.order.status === 'delivered') { stats.delivered(); ctx.caption?.('Shukriya! — window delivery received', c.name); } leave(a); }
      }
      if (c.phase === 'parking') parkTick(a, dt);
      // ---- exit gantry, merge
      if (c.phase === 'leaving') {
        if (!c.gOut && a.x < GATES.out.x1 + 2 && a.z < GATES.out.z + 1.5) { c.gOut = true; logStep(a, 'exit', 'Passes the OUT gantry — farewell message'); ctx.bus.emit('gate:exit', { vehicle: vehInfo(a), lane: c.lane.id }); }
        a.ind = a.s > a.path.sOutGate - 12 && a.z > LANE0 + 0.6 ? 'L' : null;
        if (c.gOut && a.z < ROAD.footSouth.z0 && c.j.step === 'exit') logStep(a, 'merge', 'Indicator on, merges westbound');
      }
    },
    end(a) { // end of the private route (just west of the OUT gate): hand over to the road network as normal traffic
      const c = a.cust; if (!c) return;
      finish(a);
      const wb = net.WB[0];
      sim.setPath(a, wb, Math.max(0, X1 - a.x)); a.ctrl = T.driverCtrl || null; a.prio = 1; a.keepModel = false; a.cust = null; a.stopS = null;
      if (!a.ctrl) despawn(a);
    },
  };
  function finish(a) {
    const c = a.cust; if (c.finished) return; c.finished = true;
    if (!c.gOut) { c.gOut = true; logStep(a, 'exit', 'Passes the OUT gantry'); ctx.bus.emit('gate:exit', { vehicle: vehInfo(a), lane: c.lane.id }); }
    if (c.j.step === 'exit') logStep(a, 'merge', 'Merges');
    logStep(a, 'done', `Journey complete in ${Math.round(ctx.time - c.j.t0)} s`);
    stats.finish(c.j); customers.delete(a);
  }
  function arriveAtPump(a) {
    const c = a.cust, m = c.model; c.phase = 'service'; m.setEngine(false); m.setWindow(true);
    logStep(a, 'pump', `At ${c.point.id}: engine off, window down`);
    const f = F();
    const vehicle = { root: m.root, kind: c.lane.type === 'moto' ? 'moto' : 'car', plate: m.plate.text, driverName: c.name, optedIn: c.plan.optedIn, model: m };
    if (c.plan.extras === 'kiosk' && ctx.services.orders) {
      try {
        const pool = ITEMS.filter((i) => i.prep && i.price); const it = pool[Math.floor(rng() * pool.length)];
        const items = toOrderItems([{ kind: 'item', id: it.id, qty: 1, opts: defaultOpts(it) }]);
        c.order = ctx.services.orders.create({ channel: 'in-lane-kiosk', items, plate: m.plate.text, bay: c.point.id, deliverTo: 'car', customer: c.name });
        ctx.services.orders.pay(c.order.id, c.plan.payment === 'Cash' ? 'Card' : c.plan.payment === 'Raast QR' ? 'Raast QR' : 'Card');
        stats.order('in-lane-kiosk');
      } catch (e) { c.order = null; }
    }
    const done = (res) => { if (c.phase !== 'service') return; logStep(a, 'pay', `Paid by ${c.plan.payment}${res?.litres ? ` · ${res.litres} L` : ''} · receipt`); c.payAt = ctx.time + 5; };
    logStep(a, 'fuel', `Attendant fuels ${c.plan.grade}${c.plan.helmetCare ? ' + helmet care' : ''}`);
    let p = null;
    try { p = f?.requestFuel ? f.requestFuel(c.point.id, { vehicle, grade: c.plan.grade, preset: c.plan.preset, payment: c.plan.payment, helmetCare: c.plan.helmetCare }) : null; } catch (e) { p = null; }
    if (p && p.then) { p.then(done, () => { c.svcTimer = ctx.time + fallbackServiceTime(c.plan, rng); }); c.svcGuard = ctx.time + 420; }
    else c.svcTimer = ctx.time + fallbackServiceTime(c.plan, rng);
    c.donefn = done;
  }
  function afterPay(a) {
    const c = a.cust; if (!c || c.phase !== 'service') return;
    if (c.order) { c.phase = 'extras'; c.extraT = ctx.time; logStep(a, 'extras', `Waits for order #${c.order.no} at the window`); return; }
    if (c.plan.extras === 'wash') logStep(a, 'extras', 'Drives on to AutoWash');
    if (c.plan.extras === 'park') logStep(a, 'extras', `Shopped at ${c.door?.label || 'Shop Stop'} before fuelling`);
    leave(a);
  }
  function leave(a) {
    const c = a.cust; m_on(c.model);
    if (c.point) { c.point.busy = false; c.point.byCust = null; F()?.releasePoint?.(c.point.id); c.point = null; }
    const i = c.lane.members.indexOf(a); if (i >= 0) c.lane.members.splice(i, 1); c.lane.q.leave(a.id);
    a.stopS = null; c.phase = 'leaving';
  }
  const m_on = (m) => { m.setEngine(true); m.setWindow(false); };
  // timed fall-backs (no forecourt service) and safety guards
  ctx.addSystem('customers-timers', () => {
    for (const a of customers) { const c = a.cust; if (!c) continue;
      if (c.phase === 'service' && c.svcTimer && ctx.time > c.svcTimer) { c.svcTimer = 0; c.donefn?.(null); }
      if (c.phase === 'service' && c.svcGuard && ctx.time > c.svcGuard) { c.svcGuard = 0; c.donefn?.(null); }
      if (c.phase === 'service' && c.payAt && ctx.time > c.payAt) { c.payAt = 0; afterPay(a); }
    }
    stats.queues[1] = stats.queues[2] = stats.queues[3] = stats.queues[4] = 0;
    for (const l of Object.values(lanes)) if (l.island) stats.queues[l.island] += l.q.length;
  }, { hz: 2 });

  // ---------- park-first visit: drive to a drive-through bay -> walk to a door -> inside -> back -> drive on to island 4
  function parkTick(a, dt) {
    const c = a.cust, m = c.model;
    if (c.pstep === 'in' && a.v < 0.05 && a.s > a.path.length - 0.6) { // parked: driver walks to a door
      m.setEngine(false); c.pstep = 'walk'; a.parked = true;
      const d = m.driver; const door = DOORS[Math.floor(rng() * DOORS.length)]; c.door = door;
      const sideX = c.bay.x - 1.3; // driver's door (right-hand drive, car facing +z): the -x side
      if (d) { m.body.remove(d.root); ctx.scene.add(d.root); d.root.position.set(sideX, 0, c.bay.z - 0.6); d.setAnim('walk'); c.walker = { h: d, pts: [[sideX, PARK.bayZ0 - 0.6], [door.x, PARK.aisleZ - 1.2], [door.x, door.z]], i: 0, back: false }; }
      c.inside = 0; logStep(a, 'lane', `${c.name.split(' ')[0]} parks and walks to ${door.label}`);
    }
    if (c.pstep === 'walk' && c.walker) {
      const w = c.walker, h = w.h, Pp = h.root.position; const tgt = w.pts[w.i];
      const dx = tgt[0] - Pp.x, dz = tgt[1] - Pp.z, d = Math.hypot(dx, dz);
      if (d < 0.3) { w.i++; if (w.i >= w.pts.length) { if (!w.back) { h.root.visible = false; c.pstep = 'inside'; c.inside = c.plan.parkFor; } else { h.root.visible = true; m.body.add(h.root); const st = m.seats[0]; h.root.position.set(st.x, st.y, st.z); h.root.rotation.y = 0; h.setAnim(st.anim); h.speed = 0; c.pstep = 'out'; } } }
      else { h.speed = 1.3; h.root.rotation.y = Math.atan2(dx, dz); Pp.x += dx / d * 1.3 * dt; Pp.z += dz / d * 1.3 * dt; h.setUpper(w.back ? 'carry' : null); }
      h.update(dt);
    }
    if (c.pstep === 'inside') { c.inside -= dt; if (c.inside < 0) { const w = c.walker; w.back = true; w.pts = [[c.door.x, PARK.aisleZ - 1.2], [c.bay.x - 1.3, PARK.bayZ0 - 0.6], [c.bay.x - 1.3, c.bay.z - 0.6]]; w.i = 0; w.h.root.visible = true; c.pstep = 'walk'; } }
    if (c.pstep === 'walk' && !c.walker) { c.inside = (c.inside || c.plan.parkFor) - dt; if (c.inside < 0) c.pstep = 'out'; else return; }
    if (c.pstep === 'out') { // drive forward out of the bay into the back aisle, round to island 4
      m.setEngine(true); a.parked = false; c.bay.used = false;
      const p = finalise(P(parkOutRoute(c.bay, c.lane.island, c.lane.side)));
      const lz = c.lane.z; addStopAt(p, EAST.north, lz + 4, 'yield', (b) => crossBusy(b, lz), 2);
      sim.setPath(a, p, 0); a.stopS = null; c.pstep = 'done'; c.phase = 'queue'; c.lane.q.join(a.id, ctx.time, m.length); logStep(a, 'queue', `Back from ${c.door?.label || 'the shop'} — joins the ${laneLabel(c.lane)} queue`);
    }
  }

  // ---------- the PSO fuel tanker for the decanting demo (enter at IN, stop at the tanker bay, leave at OUT; never reverses)
  function spawnTanker() {
    const model = createVehicle('psoTanker', { rng, driver: { gender: 'm', style: 'shalwar', outfit: { top: 0x12509e }, cap: 0x12509e }, photoSafe: ctx.settings.photoSafe });
    T.group.add(model.root);
    const p = createPath(tankerRoute(), { smooth: 2, prio: 3, kind: 'site' }); const sSite = p.project(GATES.in.x1 + 5, LANE0); p.vmax = (s) => (s < sSite ? 11 : 3.5);
    const a = spawnAgent('psoTanker', p, 0, { model, ctrl: { pre() {}, end() {} }, v: 9, prio: 3 });
    a.keepModel = true; a.stopS = p.project(TANKER_STOP.x, TANKER_STOP.z); tankerAgent = a;
    let entered = false;
    const t = {
      vehicle: model, agent: a,
      arrived: () => a.alive && a.v < 0.05 && Math.abs(a.s - a.stopS) < 0.5,
      leave() {
        const q = createPath(tankerExitRoute({ x: a.x, z: a.z }), { smooth: 2, prio: 3, kind: 'site' }); const sOut = q.project(GATES.out.x - 1.2, ROAD.footSouth.z0 + 0.4);
        q.vmax = (s) => (s > sOut + 3 ? 6.5 : 3.5); q.stops.push({ s: sOut, kind: 'yield', test: (b) => exitYield({ ...b, cust: { phase: 'leaving' } }) });
        sim.setPath(a, q, 0); a.stopS = null;
        a.ctrl = { pre() {}, end: (b) => { if (tankerAgent === b) tankerAgent = null; sim.setPath(b, net.WB[0], Math.max(0, X1 - b.x)); b.ctrl = T.driverCtrl || null; b.keepModel = false; if (!b.ctrl) despawn(b); } };
      },
    };
    a.ctrl.pre = (b) => { b.model.setLights({ hazard: b.v < 0.5 && b.s > sSite }); if (!entered && b.z > GATES.in.z + 1 && b.x > GATES.in.x0 - 6) { entered = true; ctx.bus.emit('gate:entry', { vehicle: { plate: model.plate.text, kind: 'tanker', optedIn: false, driverName: 'PSO tanker crew', type: 'psoTanker' }, lane: 'tanker' }); } };
    return t;
  }

  // ---------- spawn schedule (≈ one customer every 25–45 s, scaled by road density)
  ctx.addSystem('customers', (dt) => {
    nextT -= dt;
    if (nextT < 0) { nextT = (24 + rng() * 22) / Math.max(0.4, T.density()); spawnCustomer(); }
  }, { hz: 4 });
  for (let i = 0; i < 3; i++) spawnCustomer({ near: SPAWN_NEAR_X - 15 + i * 40 });
  ctx.bus.on('order:delivered', () => {});

  // ---------- Journey Cam (key J): follows a random customer through every step with a timeline strip
  const cam = { on: false, a: null, j: null, el: null, yaw: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), prevEnabled: true };
  function hud() {
    if (cam.el) return cam.el;
    const el = document.createElement('div'); el.id = 'journey-cam'; el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;top:150px;left:50%;transform:translateX(-50%);z-index:12;display:none;max-width:min(860px,92vw);padding:8px 12px;border-radius:14px;background:rgba(10,14,20,.72);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(8px);font:12px/1.35 Inter,Segoe UI,sans-serif;color:#fff;pointer-events:none';
    (document.getElementById('ui') || document.body).appendChild(el); cam.el = el; return el;
  }
  function render() {
    const el = hud(); const j = cam.j; if (!j) return;
    const idx = STEPS.indexOf(j.step);
    const steps = STEPS.filter((s) => s !== 'done').map((s, i) => `<span style="display:inline-block;margin:2px 3px;padding:2px 7px;border-radius:8px;${i < idx ? 'background:rgba(0,166,90,.35)' : i === idx ? 'background:#ffd520;color:#111;font-weight:700' : 'background:rgba(255,255,255,.08);opacity:.6'}">${i + 1}. ${STEP_LABEL[s].split(':')[0]}</span>`).join('');
    const last = j.log[j.log.length - 1];
    el.innerHTML = `<div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:4px"><b>🎬 Journey Cam · ${j.who.name || ''} · ${j.who.plate || ''} · ${j.plan.lane}</b><span>⏱ ${Math.round(ctx.time - j.t0)} s · SIMULATED · <kbd>J</kbd>/<kbd>Esc</kbd> exit</span></div><div>${steps}</div><div style="opacity:.85;margin-top:3px">${last?.info || ''}</div>`;
  }
  function pickCustomer(prefer) {
    const list = [...customers].filter((a) => a.cust && a.cust.phase !== 'leaving');
    if (!list.length) { const r = spawnCustomer({ near: true }); return r?.agent || null; }
    return prefer || list.sort((x, y) => x.cust.j.t0 - y.cust.j.t0)[Math.floor(rng() * Math.min(3, list.length))];
  }
  function startCam(prefer) {
    const a = pickCustomer(prefer); if (!a) { ctx.toast?.('No customer to follow yet — one is arriving.', 'warn'); return false; }
    cam.on = true; cam.a = a; cam.j = a.cust.j; cam.prevEnabled = ctx.player?.enabled ?? true; if (ctx.player) ctx.player.enabled = false;
    cam.pos.copy(ctx.camera.position); hud().style.display = 'block'; ctx.bus.emit('camera:view', { view: 'journey' }); render(); return true;
  }
  function stopCam() { if (!cam.on) return; cam.on = false; hud().style.display = 'none'; if (ctx.player) ctx.player.enabled = cam.prevEnabled !== false; ctx.bus.emit('camera:view', { view: 'player' }); }
  ctx.act?.on?.('journeyCam', () => (cam.on ? stopCam() : startCam()));
  addEventListener('keydown', (e) => { if (cam.on && e.code === 'Escape') stopCam(); });
  ctx.addSystem('journey-cam', (dt) => {
    if (!cam.on) return;
    const a = cam.a;
    if (!a || !a.alive || !a.cust || a.cust.j !== cam.j) { if (cam.j && cam.j.step === 'done') { // follow the next customer
        const n = pickCustomer(); if (!n) { stopCam(); return; } cam.a = n; cam.j = n.cust.j; } else if (!a?.alive) { stopCam(); return; } }
    const A = cam.a; const c = A.cust;
    let tx = A.x, tz = A.z, hx = A.hx, hz = A.hz, back = 9, up = 4.2;
    if (c?.walker && c.walker.h.root.visible && (c.pstep === 'walk')) { const p = c.walker.h.root.position; tx = p.x; tz = p.z; hx = Math.sin(c.walker.h.root.rotation.y); hz = Math.cos(c.walker.h.root.rotation.y); back = 4.5; up = 2.4; }
    else if (c?.phase === 'service') { back = 7; up = 3.4; hx = -A.hx * 0.3 + 0.7; hz = 0.6; }
    const want = new THREE.Vector3(tx - hx * back, up, tz - hz * back);
    cam.pos.lerp(want, Math.min(1, dt * 2.2)); cam.look.lerp(new THREE.Vector3(tx, 1.2, tz), Math.min(1, dt * 4));
    ctx.camera.position.copy(cam.pos); ctx.camera.lookAt(cam.look); ctx.focusPoint.set(tx, 0, tz);
    render();
  }, { order: 50 });
  function followCustomer() { return startCam(); }

  const journeys = {
    get count() { return stats.done.length + stats.active.size; },
    get completed() { return stats.done.length; },
    stats: () => stats.stats(), active: () => [...stats.active], log: () => stats.stats().log, steps: STEPS, labels: STEP_LABEL, camera: cam,
  };
  ctx.services.people = { ...(ctx.services.people || {}), journeys, followCustomer };
  return {
    stats, journeys, followCustomer, stopJourneyCam: stopCam, spawnCustomer: (o = {}) => spawnCustomer({ near: true, ...o }), spawnTanker,
    siteVehicles: () => [...customers].map((a) => ({ root: a.cust.model.root, pos: a.cust.model.root.position, type: a.type, plate: a.cust.model.plate.text, journey: a.cust.j, phase: a.cust.phase })),
  };
}
