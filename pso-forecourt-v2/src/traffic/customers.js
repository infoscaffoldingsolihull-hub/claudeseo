// CUSTOMER JOURNEYS (WS10.4, R27) — NPC customers leave the westbound kerb lane, pass the IN gantry, follow
// the lane guide to a car island (Fast Lane = island 1 for prepaid), the motorcycle island, PSO Shaheen or the
// EV hub, queue, get fuelled by C0's attendants (ctx.services.forecourt.requestFuel), pay, take extras (in-lane
// kiosk order delivered to the window, a park-and-walk visit, AutoWash) and merge back via the OUT gantry.
// The state machine and KPIs are pure (src/sim/journey.js); this file moves vehicles and people.
import * as THREE from 'three';
import { ROUTES, GATES, ISLANDS, POINTS, TANKER_STOP, ROAD } from '../site/plan.js';
import { planVisit, createJourney, createJourneyStats, fallbackServiceTime, STEP_LABEL, STEPS } from '../sim/journey.js';
import { createQueue } from '../sim/queue.js';
import { createPath } from './path.js';
import { createVehicle } from './models.js';
import { ITEMS, defaultOpts, toOrderItems } from '../sim/menu.js';

const NAMES_M = ['Ahmed Raza', 'Bilal Memon', 'Imran Soomro', 'Kashif Shaikh', 'Farhan Qureshi', 'Usman Abro', 'Jamal Bhutto', 'Sohail Channa', 'Zahid Jatoi', 'Faisal Talpur'];
const NAMES_F = ['Saima Baloch', 'Nazia Memon', 'Ayesha Siddiqui', 'Sana Laghari', 'Hina Shah', 'Rubina Khoso', 'Mehwish Junejo', 'Fatima Pirzada'];
const CAR_TYPES = { hatch800: 5, sedan: 5, midsedan: 3, suv: 3, pickup: 1.5, van: 1.5 };
const MOTO_TYPES = { moto70: 6, moto125: 3, scooter: 1, escooty: 1 };
const pickW = (rng, mix) => { let t = 0; for (const k in mix) t += mix[k]; let r = rng() * t; for (const k in mix) if ((r -= mix[k]) <= 0) return k; return Object.keys(mix)[0]; };
const ROAD_X0 = 262, LANE0 = ROAD.south.lanes[0];

export async function installCustomers(ctx, T) {
  const { sim, spawnAgent, despawn, net, rng } = T;
  const stats = createJourneyStats(() => ctx.time);
  const customers = new Set();
  const F = () => ctx.services.forecourt;
  const pointById = (id) => (F()?.points || POINTS).find((p) => p.id === id) || POINTS.find((p) => p.id === id);
  // ---------- lanes (queues per island side, moto, Shaheen, EV)
  const lanes = {};
  for (const isl of ISLANDS) for (const side of [-1, 1]) {
    const k = isl.id * 2 - 1, L = side < 0 ? 'N' : 'S';
    lanes[`i${isl.id}${L}`] = { id: `i${isl.id}${L}`, island: isl.id, side, z: isl.z + side * 2.3, type: isl.fast ? 'fast' : 'car', west: `mpd${k}${L}`, east: `mpd${k + 1}${L}`, members: [], q: createQueue({ id: `i${isl.id}${L}`, capacity: 3, serviceTime: 170 }), cap: 5 };
  }
  lanes.moto = { id: 'moto', type: 'moto', z: -29.5, west: 'mpd9S', east: 'mpd10S', members: [], q: createQueue({ id: 'moto', capacity: 4, spacing: 2.8, serviceTime: 80 }), cap: 6 };
  lanes.shaheen = { id: 'shaheen', type: 'shaheen', z: -28.7, west: 'mpd11S', east: 'mpd12S', members: [], q: createQueue({ id: 'shaheen', capacity: 2, serviceTime: 170 }), cap: 4 };
  lanes.ev = { id: 'ev', type: 'ev', members: [], q: createQueue({ id: 'ev', capacity: 3, serviceTime: 300 }), cap: 3 };
  const laneLoad = (l) => l.members.length;
  function chooseLane(laneType) {
    if (laneType === 'moto' || laneType === 'shaheen' || laneType === 'ev') { const l = lanes[laneType]; return laneLoad(l) < l.cap ? l : null; }
    const list = Object.values(lanes).filter((l) => l.type === laneType || (laneType === 'car' && l.type === 'fast' && false));
    list.sort((a, b) => laneLoad(a) - laneLoad(b) + (rng() - 0.5) * 0.5);
    return list[0] && laneLoad(list[0]) < list[0].cap ? list[0] : null;
  }
  // ---------- route builder
  const roadIn = [[ROAD_X0, LANE0], [96, LANE0]];
  const exitTail = ROUTES.exit;
  function routeFor(lane, extras, m) {
    let pts;
    if (lane.type === 'car' || lane.type === 'fast') {
      const isl = ISLANDS.find((i) => i.id === lane.island);
      pts = [...roadIn, ...ROUTES.entry, ...ROUTES.toIslands(isl.z, lane.side).slice(1), [-12, lane.z], [-30, lane.z]];
      if (extras === 'wash') pts.push([-36, -12], ...ROUTES.toWash.slice(1), ...ROUTES.washTunnel.slice(1), ...ROUTES.washExit.slice(1), ...exitTail.slice(1));
      else if (extras === 'park') pts.push([-36, -12], [-36.2, -6], [-36.2, 18], [-33, 22.5]);
      else pts.push(...ROUTES.islandExit(isl.z, lane.side).slice(2), ...exitTail.slice(1));
    } else if (lane.type === 'moto') pts = [...roadIn, ...ROUTES.entry, ...ROUTES.toMoto.slice(1), [-37.2, -29.5], [-48, -29.5], [-52, -35], [-55, -42], ...exitTail];
    else if (lane.type === 'shaheen') pts = [...roadIn, ...ROUTES.entry, [63, -42], [62, -30], [60, -28.7], [40, -28.7], ...ROUTES.shaheenExit.slice(1), ...exitTail.slice(1)];
    else pts = [...roadIn, ...ROUTES.entry.slice(0, -1), ...ROUTES.toEV.slice(1), [60, -12], [36, -12], [-36, -12], [-50, -12], [-55, -30], ...exitTail];
    const path = createPath(pts, { name: 'customer', smooth: 2, prio: 0, kind: 'site' });
    const sSite = path.project(96, LANE0) + 2;
    const sTunnel0 = extras === 'wash' ? path.project(-76, -10) : -1, sTunnel1 = extras === 'wash' ? path.project(-76, -42) : -1;
    const sOutGate = path.project(-61, -63.5);
    path.vmax = (s) => (s < sSite ? 13.9 : s > sTunnel0 && s < sTunnel1 ? 0.7 : s > sOutGate + 3 ? 8 : 4.2);
    path.sOutGate = sOutGate; path.sSite = sSite;
    // merge give-way at the OUT gate: wait for a gap on the westbound kerb lane
    path.stops.push({ s: sOutGate, kind: 'yield', test: (a) => a.cust?.phase !== 'leaving' ? false : sim.near(-48, LANE0, 26, (b) => b !== a && b.path.group === 'WB' && b.path.lane === 0 && b.x > -70 && b.x < -25 && (b.v > 0.8 || b.x < -58)).length > 0 });
    return path;
  }
  // ---------- spawning
  let nextT = 8;
  function spawnCustomer(force = {}) {
    let kind = force.kind || (rng() < 0.3 ? 'moto' : rng() < 0.12 ? 'ev' : 'car');
    const gender = force.gender || (rng() < 0.33 ? 'f' : 'm');
    const capacity = { fast: !!chooseLane('fast'), car: !!chooseLane('car'), moto: !!chooseLane('moto'), shaheen: !!chooseLane('shaheen'), ev: !!chooseLane('ev'), parking: true, wash: true };
    const plan = planVisit(rng, { kind, gender, capacity, hour: ctx.services.weather?.get?.().hour });
    if (!plan) return null;
    if (force.lane) plan.lane = force.lane; if (force.grade) plan.grade = force.grade; if (force.preset) plan.preset = force.preset;
    const lane = force.point ? Object.values(lanes).find((l) => l.west === force.point || l.east === force.point) : chooseLane(plan.lane);
    if (!lane) return null;
    const type = kind === 'moto' ? (gender === 'f' ? 'escooty' : pickW(rng, MOTO_TYPES)) : kind === 'ev' ? (rng() < 0.5 ? 'midsedan' : 'suv') : pickW(rng, CAR_TYPES);
    const name = (gender === 'f' ? NAMES_F : NAMES_M)[Math.floor(rng() * (gender === 'f' ? NAMES_F.length : NAMES_M.length))];
    const model = createVehicle(type, { rng, color: kind === 'ev' ? 0xf2f4f6 : undefined, passengers: kind === 'car' && rng() < 0.45 ? 1 + Math.floor(rng() * 2) : 0, photoSafe: ctx.settings.photoSafe,
      driver: { ...(ctx.services.people?.randomPerson?.(rng, { role: kind === 'moto' ? 'rider' : 'driver', gender }) || { gender }), gender } });
    T.group.add(model.root);
    const path = routeFor(lane, plan.extras, model);
    const sStart = force.near ? path.project(typeof force.near === 'number' ? force.near : 140, LANE0) : 0;
    if ([...sim.agents].some((b) => Math.hypot(b.x - path.at(sStart, {}).x, b.z - LANE0) < 14)) { model.dispose(); return null; }
    const a = spawnAgent(type, path, sStart, { model, ctrl: CTRL, v: 9, prio: 0 });
    const j = createJourney(plan, ctx.time, { kind: type, plate: model.plate.text, name });
    a.keepModel = true; a.cust = { j, lane, plan, model, name, phase: 'approach', point: null, t: 0, svcStart: 0, still: 0, walker: null, order: null };
    lane.members.push(a); lane.q.join(a.id, ctx.time, model.length);
    customers.add(a); stats.start(j); logStep(a, 'decide', `${name} decides to stop for ${plan.lane === 'fast' ? 'the Fast Lane' : plan.lane}`);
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
        if (a.x < 140 && c.j.step === 'decide') { logStep(a, 'indicate', 'Left indicator on, slows for the IN gate'); }
        a.ind = a.x < 140 && a.z < GATES.in.z + 2 ? 'L' : null;
        if (a.x < 92 && c.j.step === 'indicate') logStep(a, 'turnIn', 'Turns in at the IN gate');
        if (a.z > GATES.in.gantryZ && a.x > 60 && c.j.step === 'turnIn') {
          logStep(a, 'recognise', c.plan.optedIn ? `Welcome back, ${c.name.split(' ')[0]}! (opted in)` : 'Plate recognised — generic welcome');
          ctx.bus.emit('gate:entry', { vehicle: vehInfo(a), lane: c.lane.id, laneLabel: laneLabel(c.lane) });
          logStep(a, 'lane', `Lane guide: ${laneLabel(c.lane)}`); c.phase = 'queue'; logStep(a, 'queue', 'Joins the lane queue');
        }
      }
      // ---- queue: wait for a free pump (westmost reachable), creep through the queue slots
      if (c.phase === 'queue') {
        const l = c.lane; const idx = l.q.indexOf(a.id);
        if (l.type === 'ev') {
          const sEnd = a.path.project(68, -8); a.stopS = sEnd - idx * 7;
          if (Math.abs(a.s - a.stopS) < 0.6 && a.v < 0.1) { c.phase = 'service'; c.svcStart = ctx.time; c.svcDur = 220 + rng() * 160; m.setEngine(false); logStep(a, 'pump', 'Plugs in at an Electro DC charger'); logStep(a, 'fuel', 'Charging (SIMULATED kWh)'); ctx.bus.emit('ev:session', { pos: { x: 68, y: 1, z: -8 }, plate: m.plate.text, state: 'start' }); }
        } else {
          const W = pointById(l.west), E = pointById(l.east);
          const takenW = W.busy || W.byCust, takenE = E.busy || E.byCust;
          if (idx === 0 && !c.point) {
            let pick = null;
            if (!takenW && !takenE) pick = W; else if (!takenE && takenW) pick = E;
            if (pick) { pick.busy = true; pick.byCust = a.id; c.point = pick; a.stopS = stopAtPoint(a, pick); l.q.leave(a.id); }
          }
          if (!c.point) { const sE = stopAtPoint(a, E); const sp = l.type === 'moto' ? 3.2 : 6.8; a.stopS = sE - sp * (1 + Math.max(0, idx)); }
          // engine off in long queues (fuel-saving, image of a calm forecourt)
          c.still = a.v < 0.05 ? c.still + dt : 0; m.setEngine(!(l.q.engineOff(a.id, c.still)));
          if (c.point && Math.abs(a.s - a.stopS) < 0.6 && a.v < 0.08) arriveAtPump(a);
        }
      }
      if (c.phase === 'service' && c.lane.type === 'ev' && ctx.time - c.svcStart > c.svcDur) { logStep(a, 'pay', 'Pays in the Electro app'); ctx.bus.emit('ev:session', { pos: { x: 68, y: 1, z: -8 }, plate: m.plate.text, state: 'end' }); leave(a); }
      if (c.phase === 'extras') {
        if (c.order && (c.order.status === 'delivered' || ctx.time - c.extraT > 150)) { if (c.order.status === 'delivered') { stats.delivered(); ctx.caption?.('Shukriya! — window delivery received', c.name); } leave(a); }
      }
      if (c.phase === 'parking') parkTick(a, dt);
      // ---- exit gantry, merge
      if (c.phase === 'leaving') {
        if (!c.gOut && a.x < -50 && a.z < GATES.out.gantryZ) { c.gOut = true; logStep(a, 'exit', 'Passes the OUT gantry — farewell message'); ctx.bus.emit('gate:exit', { vehicle: vehInfo(a), lane: c.lane.id }); }
        a.ind = a.s > a.path.sOutGate - 12 && a.z > -71 ? 'L' : null;
        if (c.gOut && a.z < -67 && c.j.step === 'exit') logStep(a, 'merge', 'Indicator on, merges westbound');
      }
    },
    end(a) { // end of the private route: hand over to the road network as normal traffic
      const c = a.cust; if (!c) return;
      finish(a);
      const wb = net.WB[0]; const s = 258 - a.x;
      sim.setPath(a, wb, Math.max(0, s)); a.ctrl = T.driverCtrl || null; a.prio = 1; a.keepModel = false; a.cust = null;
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
    if (c.plan.extras === 'park' || c.plan.extras === 'wash') logStep(a, 'extras', c.plan.extras === 'wash' ? 'Drives on to AutoWash' : 'Parks to visit Shop Stop / VIBE');
    leave(a);
  }
  function leave(a) {
    const c = a.cust; m_on(c.model);
    if (c.point) { c.point.busy = false; c.point.byCust = null; F()?.releasePoint?.(c.point.id); c.point = null; }
    const i = c.lane.members.indexOf(a); if (i >= 0) c.lane.members.splice(i, 1); c.lane.q.leave(a.id);
    a.stopS = null; c.phase = c.plan.extras === 'park' && !c.parked ? 'parking' : 'leaving';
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

  // ---------- park-and-walk: bay -> door -> inside -> back -> reverse out
  const BAYS = []; for (let x = -27; x <= 27; x += 3) BAYS.push({ x, z: 28.5, used: false });
  const DOORS = [{ x: -20, z: 21.5, label: 'Shop Stop' }, { x: 6, z: 21.5, label: 'VIBE Café' }, { x: 25, z: 13, label: 'washrooms' }, { x: 0, z: 39, label: 'the family park' }];
  function parkTick(a, dt) {
    const c = a.cust, m = c.model;
    if (!c.bay) {
      const free = BAYS.filter((b) => !b.used); if (!free.length) { c.parked = true; c.phase = 'leaving'; rerouteExit(a, [[-33, 22.5]]); return; }
      c.bay = free[Math.floor(rng() * free.length)]; c.bay.used = true;
      const p = createPath([[a.x, a.z], [-30, 22.5], [c.bay.x - 3.5, 22.5], [c.bay.x - 0.6, 24], [c.bay.x, 26], [c.bay.x, c.bay.z]], { smooth: 2, vmax: 3, prio: 0, kind: 'site' });
      sim.setPath(a, p, 0); a.stopS = p.length - 0.2; c.pstep = 'in'; return;
    }
    if (c.pstep === 'in' && a.v < 0.05 && a.s > a.path.length - 0.5) { // parked: driver walks to a door
      m.setEngine(false); c.pstep = 'walk'; a.parked = true; a.ghost = false;
      const d = m.driver; const door = DOORS[Math.floor(rng() * DOORS.length)]; c.door = door;
      if (d) { m.body.remove(d.root); ctx.scene.add(d.root); d.root.position.set(c.bay.x - 1.3, 0, c.bay.z - 1); d.setAnim('walk'); c.walker = { h: d, pts: [[c.bay.x - 1.3, 23], [door.x, door.z]], i: 0, back: false }; }
      c.inside = 0; logStep(a, 'extras', `${c.name.split(' ')[0]} walks to ${door.label}`);
    }
    if (c.pstep === 'walk' && c.walker) {
      const w = c.walker, h = w.h, P = h.root.position; const tgt = w.pts[w.i];
      const dx = tgt[0] - P.x, dz = tgt[1] - P.z, d = Math.hypot(dx, dz);
      if (d < 0.3) { w.i++; if (w.i >= w.pts.length) { if (!w.back) { h.root.visible = false; c.pstep = 'inside'; c.inside = c.plan.parkFor; } else { h.root.visible = true; m.body.add(h.root); const st = m.seats[0]; h.root.position.set(st.x, st.y, st.z); h.root.rotation.y = 0; h.setAnim(st.anim); h.speed = 0; c.pstep = 'out'; } } }
      else { h.speed = 1.3; h.root.rotation.y = Math.atan2(dx, dz); P.x += dx / d * 1.3 * dt; P.z += dz / d * 1.3 * dt; h.setUpper(w.back ? 'carry' : null); }
      h.update(dt);
    }
    if (c.pstep === 'inside') { c.inside -= dt; if (c.inside < 0) { const w = c.walker; w.back = true; w.pts = [[c.door.x, c.door.z + 0.5], [c.bay.x - 1.3, 23], [c.bay.x - 1.3, c.bay.z - 1]]; w.i = 0; w.h.root.visible = true; c.pstep = 'walk'; } }
    if (c.pstep === 'walk' && !c.walker) { c.pstep = 'out'; }
    if (c.pstep === 'out') { // reverse out of the bay, then drive to the exit
      m.setEngine(true); a.parked = false;
      const p = createPath([[c.bay.x, c.bay.z], [c.bay.x, 25.2], [c.bay.x + 1.2, 23.4], [c.bay.x + 3.2, 22.6]], { smooth: 2, vmax: 1.6, prio: 0, kind: 'site' });
      sim.setPath(a, p, 0); a.reverse = true; a.stopS = p.length - 0.1; c.pstep = 'rev';
    }
    if (c.pstep === 'rev' && a.v < 0.05 && a.s > a.path.length - 0.3) { a.reverse = false; c.bay.used = false; c.parked = true; c.phase = 'leaving'; rerouteExit(a, [[c.bay.x + 3.2, 22.6], [c.bay.x - 2, 22.2], [-33, 21.8], [-38.8, 18], [-38.8, -6], [-42, -12], [-50, -12], [-55, -30]]); }
  }
  function rerouteExit(a, head) {
    const p = createPath([[a.x, a.z], ...head, ...ROUTES.exit], { smooth: 2, prio: 0, kind: 'site' });
    const sOut = p.project(-61, -63.5); p.vmax = (s) => (s > sOut + 3 ? 8 : 4.2); p.sOutGate = sOut;
    p.stops.push({ s: sOut, kind: 'yield', test: (b) => sim.near(-48, LANE0, 26, (o) => o !== b && o.path.group === 'WB' && o.path.lane === 0 && o.x > -70 && o.x < -25 && (o.v > 0.8 || o.x < -58)).length > 0 });
    sim.setPath(a, p, 0); a.stopS = null;
  }

  // ---------- the PSO fuel tanker for the decanting demo (enter at IN, stop at the tanker bay, leave at OUT; never reverses)
  function spawnTanker() {
    const model = createVehicle('psoTanker', { rng, driver: { gender: 'm', style: 'shalwar', outfit: { top: 0x12509e }, cap: 0x12509e }, photoSafe: ctx.settings.photoSafe });
    T.group.add(model.root);
    const pts = [[ROAD_X0, LANE0], [96, LANE0], ...ROUTES.entry.slice(0, -1), ...ROUTES.tanker.slice(1)];
    const p = createPath(pts, { smooth: 2, prio: 3, kind: 'site' }); const sSite = p.project(96, LANE0); p.vmax = (s) => (s < sSite ? 11 : 3.5);
    const a = spawnAgent('psoTanker', p, 0, { model, ctrl: { pre() {}, end() {} }, v: 9, prio: 3 });
    a.keepModel = true; a.stopS = p.project(TANKER_STOP.x, TANKER_STOP.z);
    let entered = false;
    const t = {
      vehicle: model, agent: a,
      arrived: () => a.alive && a.v < 0.05 && Math.abs(a.s - a.stopS) < 0.5,
      leave() {
        const q = createPath([[a.x, a.z], ...ROUTES.tankerExit.slice(1), ...ROUTES.exit.slice(1)], { smooth: 2, prio: 3, kind: 'site' }); q.vmax = 3.5;
        sim.setPath(a, q, 0); a.stopS = null; a.ctrl = { pre() {}, end: (b) => { sim.setPath(b, net.WB[0], Math.max(0, 258 - b.x)); b.ctrl = T.driverCtrl || null; b.keepModel = false; if (!b.ctrl) despawn(b); } };
      },
    };
    a.ctrl.pre = (b) => { b.model.setLights({ hazard: b.v < 0.5 && b.s > sSite }); if (!entered && b.z > GATES.in.gantryZ && b.x > 60) { entered = true; ctx.bus.emit('gate:entry', { vehicle: { plate: model.plate.text, kind: 'tanker', optedIn: false, driverName: 'PSO tanker crew', type: 'psoTanker' }, lane: 'tanker' }); } };
    return t;
  }

  // ---------- spawn schedule (≈ one customer every 25–45 s, scaled by road density)
  ctx.addSystem('customers', (dt) => {
    nextT -= dt;
    if (nextT < 0) { nextT = (24 + rng() * 22) / Math.max(0.4, T.density()); spawnCustomer(); }
  }, { hz: 4 });
  for (let i = 0; i < 3; i++) spawnCustomer({ near: 125 + i * 40 });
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
