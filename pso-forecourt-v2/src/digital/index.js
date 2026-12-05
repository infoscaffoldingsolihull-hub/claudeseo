// DIGITAL EXPERIENCE (C7): kiosks, car-window delivery, the in-game phone (PSO app +
// Fuelink concept mock-ups), QR pump offers, entry/exit recognition screens, the LED
// screen network and the companion-phone bridge. See docs/ORDERING_AND_APP.md, docs/SCREENS.md.
import { POINTS, DISPENSERS, ISLANDS, IN_LANE_KIOSKS, GATES, SCREEN_WALL, ZONES, ISLAND_LEN } from '../site/plan.js';
import { createRecognizer, welcomeMessage, farewellMessage } from '../sim/recognition.js';
import { createLoyalty } from '../sim/loyalty.js';
import { createComplaintDesk } from '../sim/complaints.js';
import { createFuelink } from '../sim/fuelink.js';
import { toOrderItems, priceCart, fmtPKR } from '../sim/menu.js';
import { forecast as wxSummary } from '../sim/weathermodel.js';
import PRICES from '../data/prices.json';
import { installKiosks } from './kiosks.js';
import { installNetwork } from './network.js';
import { installPhone } from './phone.js';
import { installOffers } from './offers.js';
import { installRunner } from './runner.js';

const PLAYER_PLATE = 'QPL-247';
const fmtClock = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

export async function installDigital(ctx) {
  const bus = ctx.bus; const now = () => ctx.time;
  const rnd = ctx.rng('digital');
  const W = () => ctx.services.weather;
  const orders = () => ctx.services.orders;
  const rec = createRecognizer({ now, seed: ctx.seed });
  const loyalty = createLoyalty({ points: 1240, now, emit: (n, p) => bus.emit(n, p) });
  const complaints = createComplaintDesk({ now, emit: (n, k) => bus.emit(n, k), rnd });
  const doy = Math.round(W()?.state?.doy ?? 116); const d0 = new Date(Date.UTC(2026, 0, doy));
  const fuelink = createFuelink({ seed: ctx.seed & 0xffff, today: { y: 2026, m: d0.getUTCMonth() + 1, d: d0.getUTCDate() }, rates: Object.fromEntries(PRICES.grades.map((g) => [g.id, g.price])), plates: [PLAYER_PLATE, 'QBR-417', 'QKH-902'], holder: ctx.settings.playerName || 'Guest' });
  const pumpActive = new Set();
  const targets = new Map(); // orderId -> {x,z,mpd,face}
  const myOrders = new Set();
  const visits = new Map(); // plate -> last fuelling
  let playerOptIn = true;
  rec.enroll(PLAYER_PLATE, { name: ctx.settings.playerName || 'Guest', optedIn: true, via: 'app', psoOil: false, points: loyalty.points, favourite: 'karak chai', lastServiceDays: 170, visits: 6 });

  /* ---------- shared info for screens ---------- */
  const mpdOf = (v) => (typeof v === 'number' ? `mpd${v}` : String(v?.mpd ?? v?.id ?? v ?? ''));
  function weather() {
    const w = W(); const s = w?.state; const c = s?.cond || { temp: 30, rain: 0, storm: 0, dust: 0, mist: 0, cover: 0.2, beaufort: 2 };
    const f = wxSummary(c);
    return { temp: f.temp, summary: f.summary, wind: f.wind, clock: fmtClock(s?.hour ?? 12), hour: s?.hour ?? 12, night: s?.night ?? 0, openClock: '06:00' };
  }
  function forecast() {
    const w = weather(); const c = W()?.state?.cond || { rain: 0, dust: 0, mist: 0, cover: 0.2, temp: 30 };
    const out = [];
    for (let i = 1; i <= 6; i++) {
      const h = (w.hour + i) % 24; const diurnal = 4 * Math.cos(((h - 15) / 24) * Math.PI * 2) - 4 * Math.cos(((w.hour - 15) / 24) * Math.PI * 2);
      const rain = c.rain * Math.max(0, 1 - i / 3); const sum = rain > 0.08 ? (c.storm > 0.5 && i < 2 ? 'Thunderstorms' : 'Rain') : c.dust > 0.5 && i < 4 ? 'Dusty, hazy' : c.mist > 0.5 && i < 2 ? 'Mist clearing' : c.cover > 0.5 || c.rain > 0.05 ? 'Cloudy' : 'Clear';
      out.push({ label: `${String(Math.floor(h)).padStart(2, '0')}:00`, summary: sum, temp: Math.round(c.temp + diurnal), night: h < 6.3 || h > 18.8 });
    }
    return out;
  }
  function lanes() {
    const pts = ctx.services.forecourt?.points || POINTS.map((p) => ({ ...p, busy: false }));
    const isl = ISLANDS.map((i) => { const ds = DISPENSERS.filter((d) => d.island === i.id).map((d) => d.id); const ps = pts.filter((p) => ds.includes(p.mpd)); return { id: i.id, fast: !!i.fast, total: ps.length, free: ps.filter((p) => !p.busy).length }; });
    const grp = (k) => { const ps = pts.filter((p) => p.kind === k); return { total: ps.length, free: ps.filter((p) => !p.busy).length }; };
    const ev = ctx.services.evhub?.status?.() || { total: 6, free: 6 };
    const cand = isl.filter((l) => !l.fast).sort((a, b) => b.free - a.free || a.id - b.id);
    return { islands: isl, moto: grp('moto'), shaheen: grp('shaheen'), ev: { total: ev.total ?? 6, free: ev.free ?? 6 }, recommended: cand[0]?.id ?? 2, recommendedFree: (cand[0]?.free ?? 1) > 0 };
  }
  const recentOrders = () => (orders()?.orders || []).filter((o) => o.status !== 'cancelled' && (o.status !== 'delivered' || now() - o.history.at(-1)[1] < 30));

  /* ---------- player helpers ---------- */
  const veh = () => ctx.services.vehicles?.current?.();
  const playerPlate = () => { const pp = ctx.services.vehicles?.playerPlate; return (typeof pp === 'function' ? pp() : pp) || veh()?.plate || veh()?.userData?.plate || PLAYER_PLATE; };
  const refPos = () => (ctx.mode === 'vehicle' && veh()?.position) || ctx.playerPos;
  function nearestPoint(p, r = 6) { let best = null, bd = r; for (const q of POINTS) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } } return best; }
  function carTarget() {
    const p = refPos(); const pt = nearestPoint(p, 6);
    if (ctx.mode === 'vehicle') return { x: p.x + 0.3, z: p.z - 1.3, mpd: pt?.mpd, bay: pt?.id, face: 0 };
    if (pt) return { x: p.x, z: p.z + (p.z > pt.z ? 0.9 : -0.9), mpd: pt.mpd, bay: pt.id, face: p.z > pt.z ? Math.PI : 0 };
    return { x: p.x + 0.8, z: p.z + 0.8, mpd: null, bay: null, face: Math.PI };
  }
  const canDeliverToCar = (ui) => ctx.mode === 'vehicle' || !!nearestPoint(ctx.playerPos, 4) || (ui && ui.kind === 'in-lane');
  const bayLabel = () => { const pt = nearestPoint(refPos(), 6); return pt ? `bay ${pt.id.replace('mpd', '')}` : playerPlate(); };

  /* ---------- order placement (every channel) ---------- */
  let phone = null;
  function placeOrder({ channel, cart, payment, deliverTo = 'counter', kiosk = null, plate = null, target = null, customer = null }) {
    const items = toOrderItems(cart); if (!items.length) return null;
    const pc = priceCart(cart);
    const car = deliverTo === 'car';
    const tg = car ? target || carTarget() : null;
    let o;
    try { o = orders().create({ channel, items: items.map((i) => ({ name: i.name, price: i.price, prep: i.prep, qty: i.qty })), plate: car ? plate || playerPlate() : null, bay: tg?.bay || null, customer: customer || ctx.settings.playerName || 'Guest', deliverTo }); }
    catch (e) { return null; }
    myOrders.add(o.id); if (tg) targets.set(o.id, tg);
    orders().pay(o.id, payment);
    if (channel !== 'companion') {
      const pts = loyalty.earnShop(pc.total - pc.fuel, o.id); if (pc.fuel) loyalty.earnFuel(pc.fuel, o.id);
      if (pc.fuel) setFastLane({ amount: pc.fuel, grade: 'premier', payment, code: `FL-${o.no}` });
      phone?.addReceipt({ kind: 'order', title: `Order #${o.no}`, sub: `${channel} · ${payment}`, amount: o.total, lines: ['PSO · VIBE / Shop Stop', `Order #${o.no} · ${channel}`, '--------------------------------', ...o.items.map((i) => `${i.qty} × ${i.name}  ${fmtPKR(i.price * i.qty)}`), '--------------------------------', `TOTAL ${fmtPKR(o.total)}`, `Paid by ${payment} (SIMULATED)`, `Points +${pts}`, car ? `Deliver to ${o.plate} ${o.bay || ''}` : 'Collect at the counter', 'Shukriya · شکریہ'], qr: `PSO-ORDER-SIM:${o.id}` });
      phone?.notify('PSO', `Order #${o.no} received · ETA ${Math.ceil(o.eta / 60)} min`, 'pso', { toast: false });
    }
    ctx.caption?.(`Order #${o.no} received — ${car ? 'we’ll bring it to your window' : 'collect at the counter'}.`, 'VIBE');
    return o;
  }
  function setFastLane(fl) { api.fastLane = fl; bus.emit('fastlane:prepay', fl); ctx.services.forecourt?.setPrepay?.(fl); }
  const activeOrder = () => [...myOrders].map((id) => orders()?.get(id)).filter((o) => o && o.channel !== 'companion' && (o.status !== 'delivered' || now() - o.history.at(-1)[1] < 25)).at(-1) || null;

  // counter orders: ready → at-counter → collected when no café worker claims them
  ctx.addSystem('digital-orders', () => {
    for (const id of myOrders) {
      const o = orders()?.get(id); if (!o || o.deliverTo !== 'counter') continue;
      const tLast = o.history.at(-1)[1];
      if (o.status === 'ready' && now() - tLast > 12) orders().set(o, 'at-counter');
      else if (o.status === 'at-counter' && now() - tLast > 30) { orders().set(o, 'delivered'); }
    }
    complaints.tick(now());
  }, { hz: 2 });
  bus.on('order:status', (o) => {
    if (!myOrders.has(o.id) || o.channel === 'companion') return;
    if (['ready', 'out-to-car', 'at-counter', 'delivered'].includes(o.status)) phone?.notify('PSO', `Order #${o.no}: ${o.status === 'out-to-car' ? 'the runner is on the way to your car' : o.status === 'delivered' ? 'delivered — Shukriya!' : o.status === 'at-counter' ? 'ready at the counter' : 'ready'}`, 'pso');
  });

  /* ---------- recognition at the gates ---------- */
  const pendingReads = [];
  function handleGate(which, payload = {}) {
    const v0 = payload.vehicle || {};
    const v = { ...v0 };
    if (v.isPlayer) { v.plate = v.plate || playerPlate(); if (!playerOptIn) { v.isPlayer = false; v.optedIn = false; } }
    const read = rec.read(v, { gate: which, lane: payload.lane ?? null, rnd });
    const L = lanes();
    let msg;
    if (which === 'in') {
      const fast = v.optedIn && (api.fastLane || rnd() < 0.3) && L.islands[0].free > 0;
      const lane = fast ? 1 : L.recommended;
      msg = welcomeMessage(read, { lane, laneFree: fast ? true : L.recommendedFree, playerName: ctx.settings.playerName });
      msg.lane = lane;
    } else {
      const vis = visits.get(v.plate) || null;
      const fc = forecast(); const rainH = fc.find((f) => f.summary === 'Rain' || f.summary === 'Thunderstorms');
      const k = v0.isPlayer ? complaints.latestFor(PLAYER_PLATE) : null;
      msg = farewellMessage(read, vis, { playerName: ctx.settings.playerName, rainLater: rainH ? `Rain expected near Qasimabad around ${rainH.label}.` : null, complaint: k ? { id: k.id, status: k.status, clock: `${complaints.clock(k)} left on the 24 h clock` } : null });
      visits.delete(v.plate);
    }
    net.show(which, read, msg);
    pendingReads.push({ read, which, payload, due: now() + read.duration, msg });
  }
  bus.on('gate:entry', (p) => handleGate('in', p));
  bus.on('gate:exit', (p) => handleGate('out', p));
  ctx.addSystem('digital-reads', () => {
    for (let i = pendingReads.length - 1; i >= 0; i--) {
      const r = pendingReads[i]; if (now() < r.due) continue; pendingReads.splice(i, 1);
      bus.emit('plate:read', { plate: r.read.plate, kind: r.read.kind, gate: r.which, lane: r.msg.lane ?? r.payload.lane ?? null, optedIn: r.read.optedIn, confidence: r.read.confidence, personal: r.msg.personal, vehicle: r.payload.vehicle });
      if (r.which === 'in' && r.msg.lane) { ctx.services.laneDots?.pulse?.(r.msg.lane); ctx.services.forecourt?.pulseLane?.(r.msg.lane); }
      if (r.payload.vehicle?.isPlayer) ctx.caption?.(r.msg.title + ' ' + (r.msg.lines[0] || ''), r.which === 'in' ? 'Welcome screen' : 'Farewell screen');
    }
  }, { hz: 10 });

  /* ---------- pumps and receipts ---------- */
  bus.on('pump:start', (p) => pumpActive.add(mpdOf(p)));
  bus.on('pump:stop', (p) => pumpActive.delete(mpdOf(p)));
  bus.on('pump:hangup', (p) => pumpActive.delete(mpdOf(p)));
  bus.on('receipt:print', (p = {}) => {
    const r = p.receipt || p; const plate = p.plate || p.vehicle?.plate || r.plate || null;
    const isPlayer = !!(p.vehicle?.isPlayer || p.isPlayer || plate === playerPlate());
    const gradeId = p.grade || r.grade || (PRICES.grades.find((g) => g.name === r.gradeName)?.id) || 'premier';
    const litres = Number(r.litres) || 0, amount = Number(r.amount) || 0;
    const points = isPlayer ? loyalty.earnFuel(amount, r.invoice) : Math.floor(amount / 100);
    if (plate) visits.set(plate, { amount, litres, grade: PRICES.grades.find((g) => g.id === gradeId)?.name.split(' Euro')[0] || r.gradeName, points, helmet: !!(p.helmetCare || p.helmet) });
    if (!isPlayer) return;
    const { alert } = fuelink.recordFuelling({ amount, litres, grade: gradeId, plate: plate || PLAYER_PLATE, no: r.invoice });
    phone?.addReceipt({ kind: 'fuel', title: `Fuel · ${litres.toFixed(2)} L`, sub: `${r.gradeName || gradeId} · ${r.payment || ''}`, amount, lines: r.lines || [`${litres.toFixed(2)} L`, fmtPKR(amount)], qr: r.qr || null });
    phone?.notify('Fuelink', alert.text, 'fuelink');
  });

  /* ---------- complaints / washroom / bookings ---------- */
  bus.on('complaint:resolved', (k) => { if (k.source === 'app') phone?.notify('PSO Care', `Ticket ${k.id} answered in ${Math.round((k.resolved - k.opened) / 60)} min: ${k.reply}`, 'pso'); });
  bus.on('complaint:update', (k) => { if (k.source === 'app') phone?.notify('PSO Care', `Ticket ${k.id}: a supervisor picked it up`, 'pso', { toast: false }); });
  const bookings = { wash: null, care: null };
  const stageNames = { wash: ['Booked', 'Queue at the tunnel', 'Pre-soak & foam', 'Brushes & rinse (recycled water)', 'Dry & finish', 'Ready'], care: ['Booked', 'Bay assigned', 'Technician checking', 'Work in progress', 'Quality check', 'Ready'] };
  bus.on('wash:stage', (s) => { if (bookings.wash) bookings.wash.liveStage = s; });
  bus.on('care:stage', (s) => { if (bookings.care) bookings.care.liveStage = s; });
  function book(kind, pkg) {
    const svc = kind === 'wash' ? ctx.services.buildings?.wash : ctx.services.buildings?.care;
    let ext = null; try { ext = svc?.book?.({ plate: playerPlate(), pkg, source: 'app' }) ?? svc?.request?.({ plate: playerPlate(), pkg }) ?? null; } catch { ext = null; }
    const b = { kind, pkg, code: `${kind === 'wash' ? 'AW' : 'AC'}-${Math.floor(200 + now() % 700)}`, t0: now(), stages: stageNames[kind], ext, note: ext ? 'Live progress from the bay.' : 'Progress SIMULATED in the app timeline.' };
    bookings[kind] = b; bus.emit(kind === 'wash' ? 'wash:booked' : 'care:booked', b); return b;
  }
  function bookingStage(kind) {
    const b = bookings[kind]; if (!b) return -1;
    if (b.liveStage !== undefined) { const s = b.liveStage; const i = typeof s === 'number' ? s : s?.index ?? s?.i; if (Number.isFinite(i)) return Math.min(b.stages.length - 1, i + 1); }
    return Math.min(b.stages.length - 1, Math.floor((now() - b.t0) / 25));
  }
  function washroomFeedback(rating, issues) {
    const W2 = ctx.services.buildings?.washroom;
    try { W2?.rate?.(rating, issues); if (rating <= 3 || issues.length) W2?.dispatchCleaner?.({ rating, issues, source: 'app' }); } catch { /* optional */ }
    bus.emit('washroom:feedback', { rating, issues });
    return rating <= 3 || issues.length ? 'Thank you — a cleaner has been dispatched and the cleaning log updated.' : 'Thank you for the rating!';
  }
  function reserveShaheen(slot, when) {
    let ext = null; try { ext = ctx.services.shaheen?.reserve?.({ slot, when, plate: playerPlate(), name: ctx.settings.playerName }) ?? null; } catch { ext = null; }
    return { slot, when, code: ext?.code || `SH-${Math.floor(100 + now() % 800)}`, note: ext?.note || (ext ? 'Confirmed by the Shaheen island.' : 'Reservation held for 15 minutes (SIMULATED).') };
  }
  function evStatus() {
    const s = ctx.services.evhub?.status?.();
    return { text: s ? `${s.free ?? '?'} of ${s.total ?? '?'} chargers free now` : 'DC fast and AC chargers · solar carport (live status when you are on site)' };
  }

  let offers = null, runner = null, companion = { url: null };
  /* ---------- the app object shared by all parts ---------- */
  const app = {
    info: { weather, forecast, orders: recentOrders, lanes },
    orders, loyalty, complaints, fuelink, pumpActive,
    placeOrder, canDeliverToCar, bayLabel, activeOrder, setFastLane, playerPlate,
    targetOf: (id) => targets.get(id) || null,
    defaultTarget: () => carTarget(),
    runnerPos: (id) => runner?.pos(id) || null,
    playerProfile: () => ({ psoOil: false, ...(rec.profiles.get(PLAYER_PLATE) || {}) }),
    redeem(id, where) { const r = loyalty.redeem(id, where); if (r) { api.offers.push(r); bus.emit('offer:redeem', r); } return r; },
    openComplaint(cat, text) { return complaints.open({ category: cat, text, plate: PLAYER_PLATE, source: 'app' }); },
    washroomFeedback, reserveShaheen, evStatus, book, bookingStage, cancelBooking: (k) => { bookings[k] = null; },
    nearActivePump(r = 6) { const p = ctx.playerPos; for (const id of pumpActive) { const d = DISPENSERS.find((x) => x.id === id); if (d && Math.hypot(d.x - p.x, d.z - p.z) < r) return true; } return false; },
    nearestQRPanel: (r) => offers?.nearest(r) || null,
    scanPanel: (id) => offers?.scan(id),
    playerOptedIn: () => playerOptIn,
    setPlayerOptIn(v) { playerOptIn = v; if (!v) rec.optOut(PLAYER_PLATE); else rec.enroll(PLAYER_PLATE, { optedIn: true }); },
    companionURL: () => companion.url,
    extraPickables: () => offers?.pickables() || [],
    onPick(h) { const p = offers?.panelOf(h.object); if (p) { offers.scan(p.id); return true; } return false; },
    insightKiosk: () => {},
    lastScanOffer: null,
  };
  const api = {
    recognition: rec, loyalty, complaints, fuelink, offers: [], fastLane: null,
    redeemedOffers(plate) { if (plate && plate !== playerPlate() && plate !== PLAYER_PLATE) return []; return api.offers.map((o) => `${o.title} (${o.code})`); },
    placeOrder, forecast, lanes,
  };

  const net = installNetwork(ctx, app); await ctx.yield();
  const kiosks = installKiosks(ctx, app); await ctx.yield();
  phone = installPhone(ctx, app); app.phone = phone;
  offers = installOffers(ctx, app);
  runner = installRunner(ctx, app);
  companion = installCompanion(ctx, app, placeOrder);
  // insight markers
  // insight markers (positions from the plan)
  const k2 = IN_LANE_KIOSKS.find((k) => k.island === ISLANDS[1].id) || IN_LANE_KIOSKS[0];
  ctx.addInsight?.('kiosk', { x: k2.x - 2, y: 2.2, z: ISLANDS[1].z });
  ctx.addInsight?.('car-window', { x: ISLAND_LEN / 2 + 3.6, y: 2.2, z: ISLANDS[ISLANDS.length - 1].z - 2 });
  ctx.addInsight?.('recognition', { x: GATES.in.x, y: 6.5, z: GATES.in.gantryZ });
  ctx.addInsight?.('fuelink', { x: SCREEN_WALL.x + SCREEN_WALL.w / 2 + 1, y: 2.4, z: ZONES.canopy.z1 + 1 });

  Object.assign(api, {
    phone, kiosks, network: net, offersPanels: offers, runner, companion,
    openPhone: (appId, page, arg) => phone.open(appId, page, arg), closePhone: () => phone.close(), phoneOpen: () => phone.isOpen(),
    focusKiosk: (id) => kiosks.focus(id),
    /** Simulate a vehicle passing a gantry (exhibition / tests). */
    gateRead: (which = 'in', vehicle = { plate: 'QAB-123', kind: 'car', optedIn: true, driverName: 'Sana' }) => handleGate(which, { vehicle, lane: null }),
    /** "Show me" demo: a karak chai ordered to a car at a pump bay, delivered by the runner. */
    demoWindowDelivery(pointId) {
      const pts = ctx.services.forecourt?.points || POINTS;
      const pt = pts.find((p) => p.id === pointId) || pts.find((p) => p.busy && p.kind === 'car') || POINTS.find((p) => p.id === 'mpd3S');
      const tg = { x: pt.x + 0.3, z: pt.z - 1.3, mpd: pt.mpd, bay: pt.id, face: 0 };
      const o = placeOrder({ channel: 'app', cart: [{ kind: 'item', id: 'karak', opts: { sugar: 'normal', strength: 'strong', size: 'M' }, qty: 1 }], payment: 'Raast QR', deliverTo: 'car', plate: pt.plate || 'QDM-204', target: tg, customer: 'Demo customer' });
      if (o) { o.prep = 8; o.eta = 8 + 45; }
      return o;
    },
  });
  return api;
}

/* ---------- companion phone bridge (only when served by tools/exhibit-server.mjs) ---------- */
function installCompanion(ctx, app, placeOrder) {
  const st = { url: null, connected: false, ws: null };
  const cfg = typeof window !== 'undefined' ? window.__EXHIBIT__ : null;
  if (!cfg || !/^https?:$/.test(location.protocol) || typeof WebSocket === 'undefined') return st;
  const refs = new Map(); // order id -> companion ref
  function connect() {
    let ws; try { ws = new WebSocket(`ws://${location.host}${cfg.ws || '/ws'}`); } catch { return; }
    st.ws = ws;
    ws.onopen = () => { st.connected = true; st.url = cfg.lan || null; ws.send(JSON.stringify({ type: 'hello', role: 'game' })); };
    ws.onclose = () => { st.connected = false; st.url = null; setTimeout(connect, 5000); };
    ws.onerror = () => {};
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.type === 'order' && Array.isArray(m.items) && m.items.length) {
        const cart = m.items.slice(0, 8).map((i) => ({ kind: 'item', id: String(i.id), opts: i.opts || {}, qty: Math.max(1, Math.min(5, i.qty | 0 || 1)) }));
        const pts = ctx.services.forecourt?.points || [];
        const pt = pts.find((p) => p.busy && p.kind === 'car');
        const fb = POINTS.find((p) => p.id === 'mpd6N');
        const tg = pt ? { x: pt.x + 0.3, z: pt.z - 1.3, mpd: pt.mpd, bay: pt.id, face: 0 } : { x: fb.x + 0.3, z: fb.z - 1.3, mpd: fb.mpd, bay: fb.id, face: 0 };
        const o = placeOrder({ channel: 'companion', cart, payment: ['Card', 'Raast QR', 'Fuelink', 'DIGICASH', 'Cash at window'].includes(m.payment) ? m.payment : 'Raast QR', deliverTo: 'car', plate: 'QVS-' + (100 + (m.ref | 0) % 900), target: tg, customer: String(m.name || 'Visitor').slice(0, 16) });
        if (o) { refs.set(o.id, m.ref); ws.send(JSON.stringify({ type: 'status', ref: m.ref, no: o.no, status: o.status, eta: o.eta })); ctx.toast(`📲 Companion order #${o.no} from ${o.customer} — watch the runner!`, 'good', 6); }
      }
    };
  }
  ctx.bus.on('order:status', (o) => { const ref = refs.get(o.id); if (ref !== undefined && st.ws?.readyState === 1) st.ws.send(JSON.stringify({ type: 'status', ref, no: o.no, status: o.status, eta: ctx.services.orders.etaLeft(o) })); });
  connect();
  return st;
}
