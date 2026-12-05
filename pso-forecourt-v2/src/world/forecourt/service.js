// FORECOURT SERVICE: attendants, fuelling jobs (the full procedure), receipts,
// zero-check prompts, density check, helmet care, windscreen. Implements the
// `ctx.services.forecourt` contract in docs/ARCHITECTURE.md.
import * as THREE from 'three';
import { createHumanoid } from '../../people/humanoid.js';
import { POINTS, ISLANDS, ISLAND_W, KERB_H, MOTO_ISLAND, SHAHEEN_ISLAND, HELMET_CARE } from '../../site/plan.js';
import { createTransaction, GRADES } from '../../sim/dispense.js';
import { makeReceipt, checkReceipt } from '../../sim/receipt.js';
import { PRICES, GRADE_INFO, densityCheck, sampleReading, loyaltyPoints } from '../../sim/fuel.js';
import { el } from '../../ui/hud.js';

const ATT_NAMES = ['Imran', 'Saeed', 'Asif', 'Jawad', 'Rafiq', 'Kashif', 'Naveed', 'Shahid', 'Zubair', 'Bilal'];
const UNIFORM = { top: 0x1d56a6, bottom: 0x1b2a44 };

/** Generator job runner: a job yields a number (seconds to wait), a function (wait until true) or 0 (next frame). */
export function createJobs() {
  const list = [];
  return {
    list,
    start(gen, onEnd) { const j = { gen, wait: 0, until: null, onEnd }; list.push(j); return j; },
    tick(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const j = list[i];
        if (j.wait > 0) { j.wait -= dt; if (j.wait > 0) continue; }
        if (j.until && !j.until()) continue;
        j.until = null;
        let r;
        try { r = j.gen.next(dt); } catch (e) { list.splice(i, 1); j.onEnd?.(e); continue; }
        if (r.done) { list.splice(i, 1); j.onEnd?.(null, r.value); continue; }
        if (typeof r.value === 'number') j.wait = r.value; else if (typeof r.value === 'function') j.until = r.value;
      }
    },
  };
}

export function installService(ctx, isl, grp) {
  const rng = ctx.rng('forecourt');
  const jobs = createJobs();
  const points = POINTS.map((p) => ({ ...p, busy: false }));
  const byId = Object.fromEntries(points.map((p) => [p.id, p]));
  const kerbs = isl.kerbs;
  const groundY = (x, z) => { for (const k of kerbs) if (Math.abs(z - k.z) < k.w / 2 && x > k.x0 - 0.4 && x < k.x1 + 0.4) return KERB_H; return 0; };
  // ---------- attendants ----------
  const attendants = [];
  const mkAtt = (home, face, opts = {}) => {
    const h = createHumanoid({ rng, gender: 'm', outfit: { ...UNIFORM, accent: 0xcfff3d }, cap: 0x12509e, vest: 0xcfff3d, kameez: false, ...opts });
    h.name = opts.name || ATT_NAMES[attendants.length % ATT_NAMES.length];
    h.home = home.clone(); h.homeFace = face; h.busy = false; h.queue = [];
    h.root.position.copy(home); h.root.rotation.y = face; h.setAnim('idle');
    h.root.traverse((o) => { o.castShadow = true; });
    grp.add(h.root); attendants.push(h);
    return h;
  };
  const attFor = {};
  for (const [id, d] of Object.entries(isl.disp)) {
    if (d.kind === 'car') { const x = d.x - Math.sign(d.x) * 1.15; attFor[id] = mkAtt(new THREE.Vector3(x, KERB_H, d.z), Math.PI / 2); }
  }
  const motoAtt = mkAtt(new THREE.Vector3(-41.1, KERB_H, MOTO_ISLAND.z), Math.PI / 2);
  attFor.mpd9 = attFor.mpd10 = motoAtt;
  const helmetAtt = mkAtt(new THREE.Vector3(HELMET_CARE.x + 1.2, 0, HELMET_CARE.z + 0.9), Math.PI, { name: 'Faisal' });
  let shaheenFallback = null;
  const shaheenAtt = (i) => {
    const list = ctx.services.shaheen?.attendants;
    if (list?.length) return list[i % list.length];
    if (!shaheenFallback) shaheenFallback = [0, 1].map((k) => mkAtt(new THREE.Vector3(SHAHEEN_ISLAND.x0 + 3 + k * 6.5, KERB_H, SHAHEEN_ISLAND.z), Math.PI / 2, { gender: 'f', hijab: true, outfit: { top: 0xf0538a, bottom: 0x1b2a44 }, cap: null, vest: null, name: ['Sana', 'Ayesha'][k] }));
    return shaheenFallback[i % 2];
  };
  const attendantOf = (mpd) => attFor[mpd] || (mpd === 'mpd11' ? shaheenAtt(0) : shaheenAtt(1));
  // ---------- movement helpers ----------
  const tmp = new THREE.Vector3();
  function* walkTo(h, x, z, speed = 1.45) {
    h.setAnim('walk');
    for (;;) {
      const dt = yield 0;
      const p = h.root.position; tmp.set(x - p.x, 0, z - p.z); const d = tmp.length();
      if (d < 0.06) break;
      const step = Math.min(d, speed * (dt || 0.016));
      p.x += tmp.x / d * step; p.z += tmp.z / d * step; p.y = groundY(p.x, p.z);
      h.speed = speed; h.root.rotation.y = Math.atan2(tmp.x, tmp.z);
    }
    h.speed = 0; h.setAnim('idle');
  }
  const face = (h, x, z) => { const p = h.root.position; h.root.rotation.y = Math.atan2(x - p.x, z - p.z); };
  ctx.addSystem('forecourt:jobs', (dt) => { jobs.tick(dt); for (const a of attendants) a.update(dt); }, { order: 20 });
  // ---------- display helpers ----------
  const show = (d, side, patch) => { const s = d.screens[side]; Object.assign(s.state, patch); s.redraw(); };
  let estop = false, txSeq = 1;
  const playerCaption = (o, text, who) => { if (o.vehicle?.isPlayer) { ctx.services.audio?.voice ? ctx.services.audio.voice(text, { speaker: who }) : ctx.caption(text, who); } };
  // ---------- the fuelling procedure ----------
  function* fuelJob(point, o, out) {
    const d = isl.disp[point.mpd], side = point.side, h = attendantOf(point.mpd);
    const grade = d.small ? 'premier' : (o.grade || 'premier');
    yield () => !h.busy; h.busy = true;
    const veh = o.vehicle || {}; const isPlayer = !!veh.isPlayer;
    const nz = d.nozzles.find((n) => n.side === side && n.grade === grade) || d.nozzles.find((n) => n.side === side);
    // greet
    face(h, point.x + 1, point.z); h.setAnim('wave'); playerCaption(o, `Assalam-o-Alaikum! ${GRADE_INFO[grade].name}? Please switch off the engine and keep your phone away.`, h.name);
    yield 1.2;
    // 1. static discharge pad
    yield* walkTo(h, d.padPos.x, d.padPos.z + side * 0.5);
    face(h, d.padPos.x, d.padPos.z); h.setAnim('point'); ctx.bus.emit('static:touch', { mpd: d.id, by: h.name });
    yield 1.0;
    // 2. lift nozzle; display self-test then zero
    const holster = nz.home.elements; const hx = holster[12], hz = holster[14];
    yield* walkTo(h, hx, d.z + side * 0.95);
    face(h, hx, d.z); h.setAnim('crouch'); yield 0.5;
    const T = createTransaction({ mpd: d.id, price: PRICES[grade], grade, flowLpm: d.small ? 22 : 38, tankFreeL: veh.tankFreeL ?? (d.small ? 6 + rng() * 4 : 25 + rng() * 25), totaliser: d.totaliser[grade], now: () => ctx.time });
    T.touchStatic(); isl.setHolstered(nz, false);
    const live = isl.makeLive(grade);
    const hand = h.hand ? h.hand('R') : null;
    const tip = new THREE.Vector3();
    const placeNozzle = (pos, yaw) => { live.nozzle.position.copy(pos); live.nozzle.rotation.set(0, yaw, 0); live.update(nz.anchor, pos); };
    const followHand = () => { if (hand) hand.getWorldPosition(tip); else tip.copy(h.root.position).add(new THREE.Vector3(0, 1.0, 0)); placeNozzle(tip, h.root.rotation.y); };
    followHand();
    show(d, side, { test: true, msg: '', grade, price: PRICES[grade].toFixed(2), estop: false });
    ctx.bus.emit('pump:lift', { mpd: d.id, side, grade, point: point.id });
    h.setAnim('nozzle');
    for (let t = 0; t < 0.7; t += (yield 0) || 0.016) followHand();
    T.lift(); const t0 = ctx.time;
    show(d, side, { test: false, amount: '0.00', litres: '0.00', msg: 'CHECK ZERO' });
    if (isPlayer) { ctx.toast('<b>Zero-check:</b> the meter reads <b>0.00</b> before fuelling. Always check it.', 'info'); }
    playerCaption(o, 'Please check, the meter is at zero.', h.name);
    while (ctx.time - t0 < 2.0) { yield 0; followHand(); }
    T.zeroDone();
    T.setPreset(o.preset || null);
    show(d, side, { msg: o.preset?.amount ? `PRESET PKR ${o.preset.amount}` : o.preset?.litres ? `PRESET ${o.preset.litres} L` : 'FILL' });
    // 3. to the filler
    const filler = new THREE.Vector3();
    if (veh.root && veh.fillerOffset) { veh.root.updateMatrixWorld(); filler.set(veh.fillerOffset.x, veh.fillerOffset.y, veh.fillerOffset.z); veh.root.localToWorld(filler); }
    else filler.set(point.x + (d.small ? 0.1 : -0.9), d.small ? 0.85 : 0.9, d.z + side * (d.small ? 1.5 : 1.45));
    const standZ = d.z + side * (d.small ? 0.95 : 0.9);
    const standX = THREE.MathUtils.clamp(filler.x + 0.45, d.x - 3, d.x + 3);
    const w = walkTo(h, standX, standZ, 1.1);
    for (let r = w.next(); !r.done; r = w.next(yield 0)) followHand();
    face(h, filler.x, filler.z);
    placeNozzle(filler, side > 0 ? 0 : Math.PI);
    T.insert(); T.trigger();
    ctx.bus.emit('pump:start', { mpd: d.id, side, grade, point: point.id, plate: veh.plate });
    show(d, side, { msg: '' });
    let pAcc = 0;
    while (T.tx.step === 'flowing') {
      const dt = yield 0;
      if (estop) { T.meter.state.running = false; T.meter.state.stopReason = 'emergency-stop'; }
      T.tick(dt || 0.016);
      const disp = T.meter.display();
      d.screens[side].state.amount = disp.amount; d.screens[side].state.litres = disp.litres;
      pAcc += dt || 0.016; if (pAcc > 0.25) { pAcc = 0; ctx.bus.emit('fuel:progress', { mpd: d.id, side, litres: T.meter.state.litres, amount: T.meter.state.amount, isPlayer }); }
    }
    const reason = estop ? 'emergency-stop' : T.tx.stopReason;
    ctx.bus.emit('pump:stop', { mpd: d.id, side, reason, litres: T.meter.state.litres });
    if (reason === 'auto-shutoff' && isPlayer) ctx.toast('Click — <b>automatic shut-off</b>: the tank is full.', 'info');
    d.screens[side].redraw(); d.screens[side].state.msg = estop ? 'EMERGENCY STOP' : '';
    d.screens[side].state.estop = estop;
    yield 0.6;
    // 4. hang up
    const back = walkTo(h, hx, d.z + side * 0.95, 1.1);
    for (let r = back.next(); !r.done; r = back.next(yield 0)) followHand();
    face(h, hx, d.z); h.setAnim('crouch'); yield 0.4;
    live.dispose(); isl.setHolstered(nz, true);
    T.hangup(); d.totaliser[grade] = T.tx.totaliser;
    ctx.bus.emit('pump:hangup', { mpd: d.id, side, totaliser: T.tx.totaliser });
    // 5. extras: helmet visor (moto) or windscreen
    if (o.helmetCare || o.windscreen) {
      yield* walkTo(h, point.x + (d.small ? 0.4 : -1.6), d.z + side * (d.small ? 1.05 : 1.2));
      face(h, point.x - 1, point.z); h.setAnim('wipe'); yield 3.5;
      if (o.helmetCare) { ctx.bus.emit('helmet:cleaned', { mpd: d.id, plate: veh.plate }); if (isPlayer) ctx.toast('Visor cleaned — <b>free helmet care</b> (anti-fog wipe).', 'ok'); }
    }
    // 6. receipt (always offered; the meter, the board and the receipt must agree)
    const amount = T.meter.state.amount, litres = Math.round(T.meter.state.litres * 100) / 100;
    const offers = (() => { try { return ctx.services.digital?.redeemedOffers?.(veh.plate) || []; } catch { return []; } })();
    const receipt = makeReceipt({ date: ctx.services.weather?.clockDate?.() || new Date(2026, 3, 26, 18, 0), mpdNo: d.no, nozzleNo: d.nozzles.indexOf(nz) + 1, gradeName: GRADES[grade].name, litres, rate: PRICES[grade], amount, payment: o.payment || 'Cash', points: veh.optedIn === false ? 0 : loyaltyPoints(amount), attendant: h.name, invoiceSeq: txSeq++, offers });
    receipt.check = checkReceipt(receipt, T.meter.display(), PRICES[grade]);
    yield* walkTo(h, point.x - (d.small ? 0.3 : 0.9), point.z - side * (d.small ? 0.7 : 1.05) + side * 0, 1.3);
    face(h, point.x - 1.5, point.z); h.setAnim('point');
    ctx.bus.emit('receipt:print', { mpd: d.id, receipt, plate: veh.plate, isPlayer, vehicle: { isPlayer, plate: veh.plate }, grade, helmetCare: !!o.helmetCare });
    if (isPlayer) ctx.panels.open('receipt', receipt);
    yield 1.0;
    show(d, side, { msg: '' });
    // home
    yield* walkTo(h, h.home.x, h.home.z);
    h.root.rotation.y = h.homeFace; h.busy = false;
    out.result = { litres, amount, grade, receipt, stopReason: reason };
  }
  function requestFuel(pointId, o = {}) {
    const point = byId[pointId]; if (!point) return Promise.reject(new Error('no point ' + pointId));
    point.busy = true;
    return new Promise((resolve, reject) => {
      const out = {};
      jobs.start(fuelJob(point, o, out), (err) => { if (err) { ctx.diag.errors.push({ name: 'forecourt:fuel', msg: String(err.message) }); reject(err); } else resolve(out.result); });
    });
  }
  function claimPoint(kind = 'car', { fast = false } = {}) {
    const free = points.filter((p) => !p.busy && p.kind === kind && (kind !== 'car' || p.fast === !!fast));
    const pool = free.length ? free : points.filter((p) => !p.busy && p.kind === kind);
    if (!pool.length) return null;
    const p = pool[Math.floor(rng() * pool.length)]; p.busy = true; return p;
  }
  const releasePoint = (id) => { if (byId[id]) byId[id].busy = false; };
  // ---------- idle life ----------
  const idleAcc = new Map();
  ctx.addSystem('forecourt:idle', (dt) => {
    for (const h of attendants) {
      if (h.busy) continue;
      const a = (idleAcc.get(h) || rng() * 6) - dt;
      if (a <= 0) { const r = rng(); h.setAnim(r < 0.55 ? 'idle' : r < 0.75 ? 'talk' : r < 0.9 ? 'wipe' : 'idle'); idleAcc.set(h, 4 + rng() * 8); }
      else idleAcc.set(h, a);
    }
  }, { hz: 4 });
  // ---------- receipt panel ----------
  ctx.panels.register('receipt', {
    title: 'Your receipt', cls: 'receipt-panel',
    render(body, r) {
      if (!r) { body.append(el('p', {}, 'No receipt yet. Fuel at any dispenser to get one.')); return; }
      const paper = el('pre', { class: 'receipt-paper', style: 'background:#fbfaf5;color:#111;font:13px/1.35 ui-monospace,Consolas,monospace;padding:14px 16px;border-radius:6px;max-width:340px;white-space:pre-wrap' }, r.lines.join('\n'));
      body.append(paper);
      const ok = r.check?.ok;
      body.append(el('p', { style: `margin-top:10px;font-weight:600;color:${ok ? '#38d27a' : '#ff8a7a'}` }, ok ? '✓ Receipt check: litres, rate and amount match the pump display and the price board.' : '✗ Receipt check: ' + (r.check?.issues || []).join('; ')));
      body.append(el('p', { class: 'muted' }, 'Invoice numbers and points are SIMULATED for the exhibition.'));
      ctx.lastReceipt = r;
    },
  });
  ctx.bus.on?.('receipt:print', (e) => { if (e.isPlayer) ctx.lastReceipt = e.receipt; });
  // ---------- density check ----------
  ctx.panels.register('density', {
    title: 'Density check (hydrometer)',
    render(body, grade = 'premier') {
      const temp = ctx.services.weather?.state?.cond?.temp ?? 32;
      const obs = sampleReading(grade, temp, rng);
      const r = densityCheck(grade, obs, temp);
      body.append(el('p', {}, `Grade: ${GRADE_INFO[grade].name}. A sample is drawn into a clear jar; the hydrometer and thermometer are read, then corrected to 15 °C.`));
      const tbl = el('table', { class: 'kv' });
      for (const [k, v] of [['Observed density', `${r.observed.toFixed(1)} kg/m³`], ['Sample temperature', `${temp.toFixed(1)} °C`], ['Density at 15 °C', `${r.rho15.toFixed(1)} kg/m³`], ['Acceptable band', `${r.lo}–${r.hi} kg/m³`], ['Result', r.pass ? 'PASS' : 'FAIL']]) tbl.append(el('tr', {}, el('td', {}, k), el('td', {}, v)));
      body.append(tbl);
      const row = el('div', { class: 'row' });
      for (const g of ['premier', 'hioctane', 'diesel']) row.append(el('button', { class: 'btn', onclick: () => ctx.panels.open('density', g) }, GRADE_INFO[g].short));
      body.append(row, el('p', { class: 'muted' }, 'Readings are SIMULATED. Customers may ask for a density check at any time; it is free.'));
      ctx.bus.emit('density:check', { grade, pass: r.pass });
    },
  });
  for (const k of kerbs) if (typeof k.no === 'number') {
    ctx.addInteractable({ id: 'density' + k.no, pos: new THREE.Vector3(0, 1, k.z + ISLAND_W / 2 + 0.4), r: 2.2, label: 'Ask for a density check (free)', use: () => ctx.panels.open('density', 'premier'), kind: 'service' });
  }
  for (const d of Object.values(isl.disp)) {
    ctx.addInteractable({ id: 'mpdinfo' + d.no, pos: new THREE.Vector3(d.x, 1.3, d.z), r: 1.6, label: `MPD ${d.no}: read the display and seal`, kind: 'info',
      use: () => ctx.toast(`<b>MPD ${d.no}</b> · totaliser ${d.totaliser.premier.toFixed(1)} L (Premier) · Weights &amp; Measures seal intact · last calibrated 12 Nov 2026 <i>(SIMULATED)</i>. Zero-check before every sale.`, 'info') });
  }
  ctx.addInteractable({ id: 'lastReceipt', pos: new THREE.Vector3(0, 1, -29), r: 0, enabled: () => false, label: '', use: () => {} });
  ctx.act.on('receipt', () => ctx.panels.open('receipt', ctx.lastReceipt));
  return {
    points, claimPoint, releasePoint, requestFuel, attendants, helmetAtt, jobs,
    dispenserPos: (id) => { const d = isl.disp[id]; return d ? new THREE.Vector3(d.x, 0, d.z) : null; },
    setEstop(on) {
      estop = on;
      for (const d of Object.values(isl.disp)) for (const s of [-1, 1]) { d.screens[s].state.estop = on; d.screens[s].state.msg = on ? 'EMERGENCY STOP' : ''; d.screens[s].redraw(); }
    },
    get estop() { return estop; },
    walkTo, face,
  };
}
