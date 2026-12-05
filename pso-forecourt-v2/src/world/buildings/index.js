// BUILDINGS & INTERIORS installer (C5 · WS5, R13/R24/R25). Composes the shell
// (image-4 shopfront, solar roof, mang), the walk-in Shop Stop, VIBE café,
// washrooms + musalla + sabeel, back office CCTV, the AutoWash hero set piece,
// PSO AutoCare and the rainwater corner; runs the station clock, the water model
// and the washroom cleaning round; registers interactions, insights and areas.
// Returns ctx.services.buildings = { washroom, wash, care, water, doors, stationRate, clock }.
import * as THREE from 'three';
import { ZONES } from '../../site/plan.js';
import { U } from '../../engine/materials.js';
import { el } from '../../ui/hud.js';
import { createHumanoid } from '../../people/humanoid.js';
import { createCleaningLog, fmtMin, JOB_TYPES, JOB_IDS, nextService } from '../../sim/care.js';
import { createWaterModel, rainToMmPerH, annualEstimate } from '../../sim/water.js';
import { WASH_STAGES, LITRES_PER_CAR, RECLAIM_SHARE, SOFT_SHARE } from '../../sim/wash.js';
import { itemsIn, toOrderItems, priceCart, addToCart, fmtPKR, PRICE_LABEL } from '../../sim/menu.js';
import { createLOD, updateNight, fitText } from './common.js';
import { palette } from './props.js';
import { buildShell, updateDoors, FL, FRONT, BACK } from './shell.js';
import { buildShop, createCCTV, CHECKOUT, CHILL, OFFICE, SHOP } from './shop.js';
import { buildCafe, ORDER_SPOT, PICKUP_SPOT, STATIONS } from './cafe.js';
import { buildWashrooms, LOG_SCREEN, SABEEL, ROUND, ROOMS } from './washroom.js';
import { buildAutoWash } from './autowash.js';
import { buildAutoCare, BOARD } from './autocare.js';
import { buildRainwater, RW_INSIGHT } from './rainwater.js';

const STATION_RATE = 12;               // game seconds per real second when the weather clock is not auto-cycling
const WASH_EVERY = 86400 / 120;        // background throughput: ~120 cars/day (game seconds per car)
const COUNTER_PAY = ['Card', 'Raast QR', 'Fuelink', 'DIGICASH'];

export async function installBuildings(ctx) {
  const root = new THREE.Group(); root.name = 'buildings'; ctx.scene.add(root);
  const rng = ctx.rng('buildings');
  const nightList = [];
  palette();
  const lod = createLOD(ctx);
  const W = () => ctx.services.weather;

  // ---------- station clock (game minutes since midnight) + water model
  const water = createWaterModel();
  const wHour = () => W()?.get?.().hour ?? 10;
  let clockMin = wHour() * 60, lastHour = wHour();
  const stationRate = () => { const a = W()?.state?.autoSpeed || 0; return a > 0 ? a * 60 : STATION_RATE; };

  // ---------- build
  const shell = buildShell(ctx, root, nightList, rng);
  await ctx.yield();
  const shop = buildShop(ctx, root, nightList, rng);
  await ctx.yield();
  const cafe = buildCafe(ctx, root, nightList, rng);
  await ctx.yield();
  const wc = buildWashrooms(ctx, root, nightList, rng);
  await ctx.yield();
  const wash = buildAutoWash(ctx, root, nightList, rng, { water });
  await ctx.yield();
  const care = buildAutoCare(ctx, root, nightList, rng);
  await ctx.yield();
  const rain = buildRainwater(ctx, root, nightList, rng, water);
  const cctv = createCCTV(ctx, shop.group);
  await ctx.yield();

  const mid = (z) => [(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2];
  const B = ZONES.building;
  lod.add(shop.detail, ...mid(ZONES.shopStop), 45);
  lod.add(cafe.detail, ...mid(ZONES.vibe), 45);
  lod.add(wc.detail, ...mid(ZONES.washrooms), 45);
  if (care.detail) lod.add(care.detail, ...mid(ZONES.autocare), 50);

  // ---------- people
  const npcs = [];
  const human = (opts, x, z, yaw, parent, anim = 'idle') => {
    const h = createHumanoid({ rng, ...opts });
    h.root.position.set(x, FL, z); h.root.rotation.y = yaw; h.setAnim(anim); parent.add(h.root);
    const n = { h, near: { x, z }, r: 40 }; npcs.push(n); return n;
  };
  // café: barista (moves between stations) and cashier
  const barista = human({ outfit: { top: 0x1b1b1b, bottom: 0x2a2a2a }, cap: 0x00a65a, gender: 'm' }, STATIONS.espresso.x, STATIONS.espresso.z, Math.PI, cafe.detail);
  const baristaStops = [[STATIONS.espresso, 'wipe', 6], [STATIONS.grinder, 'idle', 3], [STATIONS.chai, 'wipe', 6], [STATIONS.pickup, 'carry', 3], [STATIONS.pastry, 'wipe', 4], [STATIONS.sink, 'wipe', 5]];
  barista.walker = walker(barista.h, baristaStops.map(([s, a, t]) => [s.x, s.z, a, t, Math.PI]), true);
  const cafeCashier = human({ outfit: { top: 0x1b1b1b, bottom: 0x2a2a2a }, hijab: true, gender: 'f' }, STATIONS.pos.x, STATIONS.pos.z, Math.PI, cafe.detail);
  const shopCashier = human({ outfit: { top: 0x12509e, bottom: 0x1d2530 }, gender: 'm', beard: true }, CHECKOUT.cashier.x, CHECKOUT.cashier.z, CHECKOUT.cashier.yaw, shop.detail);
  // café customers (count scales with the quality tier)
  const nCust = Math.max(2, Math.min(7, Math.round((ctx.tier?.npc || 24) / 5)));
  const freeSeats = cafe.seats.filter((s) => s.h < 0.5);
  const taken = new Set();
  for (let i = 0; i < nCust && freeSeats.length; i++) {
    const s = freeSeats.splice(Math.floor(rng() * freeSeats.length), 1)[0]; taken.add(s.id);
    const f = rng() < 0.45;
    const c = human({ gender: f ? 'f' : 'm', hijab: f && rng() < 0.6, kameez: rng() < 0.5 }, s.x, s.z, s.yaw, cafe.detail, 'sit');
    c.h.setSeat?.({ hip: s.h + 0.06, feet: null, hands: null });
    if (rng() < 0.6) c.h.prop?.('cup', 'R');
    c.upperT = 2 + rng() * 6;
  }
  // AutoWash hand-finish staff wiping mirrors
  for (const sd of [-1, 1]) {
    const fp = wash.api.finishPos;
    const n = human({ outfit: { top: 0x00a65a, bottom: 0x1d2530 }, cap: 0x12509e, gender: 'm' }, fp.x + sd * 1.45, fp.z + 0.4, sd > 0 ? -Math.PI / 2 : Math.PI / 2, root, 'wipe');
    n.near = { x: fp.x, z: fp.z }; n.r = 55; n.h.prop?.('squeegee', 'R');
  }
  // washroom cleaner on the 30-minute round
  const cleaner = human({ outfit: { top: 0x2c6e6a, bottom: 0x2c6e6a }, hijab: true, gender: 'f' }, ROUND[0][0], ROUND[0][1], Math.PI, wc.detail);
  cleaner.h.prop?.('squeegee', 'R');
  cleaner.walker = walker(cleaner.h, ROUND.map(([x, z, a, t]) => [x, z, a || null, t || 0, null]), false);
  cleaner.walker.stop();

  // ---------- washroom cleanliness log
  const log = createCleaningLog({ rng: ctx.rng('washroom-log'), nowMin: Math.round(clockMin), staff: ['Nadia', 'Imran'] });
  let roundReason = null, nextVisitor = clockMin + 8;
  const dispatchCleaner = (reason = 'requested') => {
    const p = log.dispatch(reason, clockMin);
    if (!roundReason) startRound(p.reason);
    ctx.bus.emit('washroom:dispatch', { reason: p.reason, at: fmtMin(clockMin) });
    return p;
  };
  function startRound(reason) { roundReason = reason; cleaner.walker.start(); ctx.bus.emit('washroom:round', { reason, at: fmtMin(clockMin) }); }
  cleaner.walker.onDone = () => {
    const e = log.clean(Math.round(clockMin), 'Nadia', { reason: roundReason || 'scheduled round' });
    roundReason = null; ctx.bus.emit('washroom:cleaned', e);
  };
  let logScreen = null;
  if (ctx.screens) {
    logScreen = ctx.screens.create({ id: 'washroom-log', w: 1.5, h: 0.84, px: 384, hz: 1, emissive: 1.2, maxDist: 30, draw: (g, w, h) => drawLog(g, w, h, log, clockMin, roundReason) });
    logScreen.mesh.position.set(LOG_SCREEN.x, LOG_SCREEN.y, LOG_SCREEN.z); logScreen.mesh.rotation.y = Math.PI; wc.group.add(logScreen.mesh);
  }

  // ---------- per-frame systems
  let washAcc = 0, lastClock = clockMin;
  ctx.addSystem('station-clock', (dt) => {
    const rate = stationRate(), gdt = dt * rate;
    const h = wHour(); const auto = (W()?.state?.autoSpeed || 0) > 0;
    let dh = h - lastHour; if (dh < -12) dh += 24; if (dh > 12) dh -= 24;
    const expect = auto ? gdt / 3600 : 0;
    if (Math.abs(dh - expect) > 0.1) { const delta = Math.round(dh * 60); log.rebase(delta); nextVisitor += delta; clockMin += delta; }
    lastHour = h;
    clockMin += gdt / 60;
    if (clockMin >= 1440) { clockMin -= 1440; log.rebase(-1440); nextVisitor -= 1440; water.newDay(); }
    if (clockMin < 0) { clockMin += 1440; log.rebase(1440); nextVisitor += 1440; }
    lastClock = clockMin;
    water.tick(gdt, { rainMmPerH: rainToMmPerH(W()?.get?.().rain || 0) });
    washAcc += gdt; if (washAcc > WASH_EVERY) { washAcc -= WASH_EVERY; if (!wash.api.busy) water.wash(WASH_STAGES); }
    if (!roundReason && log.due(clockMin)) startRound(log.pending?.reason || 'scheduled round');
    if (clockMin > nextVisitor) { nextVisitor = clockMin + 9 + rng() * 10; log.visitorRating(Math.round(clockMin)); }
  }, { order: 2 });

  const tmp = new THREE.Vector3();
  ctx.addSystem('buildings', (dt, t) => {
    const c = ctx.camera.position, n = U.uNight.value;
    // NPCs: logic always (cheap), animation only when the camera is near
    for (const p of npcs) {
      p.walker?.update(dt);
      const near = Math.hypot(c.x - (p.walker ? p.h.root.position.x : p.near.x), c.z - (p.walker ? p.h.root.position.z : p.near.z)) < p.r;
      if (p.upperT !== undefined) { p.upperT -= dt; if (p.upperT < 0) { const r = rng(); p.h.setUpper?.(r < 0.4 ? 'drink' : r < 0.7 ? 'talk' : null); p.upperT = 3 + rng() * 7; } }
      if (near) p.h.update(dt);
    }
    // cashiers talk when the player is at their counter
    const pp = ctx.playerPos;
    cafeCashier.h.setAnim(Math.hypot(pp.x - ORDER_SPOT.x, pp.z - ORDER_SPOT.z) < 2.2 ? 'talk' : 'idle');
    shopCashier.h.setAnim(Math.hypot(pp.x - CHECKOUT.x, pp.z - CHECKOUT.z) < 2.6 ? 'talk' : 'idle');
    updateDoors(ctx, shell.doors, dt, [cleaner.h.root.position, barista.h.root.position]);
    shop.chiller?.update(dt);
    // interior fill lights: constant count, intensity by proximity + night
    const nearB = Math.hypot(c.x - (B.x0 + B.x1) / 2, c.z - (B.z0 + B.z1) / 2) < 55;
    shop.light.intensity = nearB ? 30 + 20 * n : 0;
    cafe.light.intensity = nearB ? 30 + 18 * n : 0;
    void t; void tmp;
  }, { order: 12, near: { x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2, r: 140 } });
  ctx.addSystem('buildings-night', () => updateNight(nightList), { hz: 4 });

  // ---------- sitting (first-person seated camera until a move key)
  const sit = { on: false, seat: null, yaw: 0, pitch: -0.15, t: 0, cup: null };
  const cupMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.11, 12), new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.4 }));
  cupMesh.name = 'player-cup'; cupMesh.visible = false; cafe.detail.add(cupMesh);
  const fwd = new THREE.Vector3();
  function sitDown(s) {
    const p = ctx.player; if (!p) return;
    sit.on = true; sit.seat = s; sit.yaw = s.yaw + Math.PI; sit.pitch = -0.12; sit.t = 0;
    p.enabled = false; ctx.camera.rotation.set(sit.pitch, sit.yaw, 0, 'YXZ');
    cupMesh.visible = true; cupMesh.position.set(s.table.x + (s.x - s.table.x) * 0.45, s.table.y + 0.055, s.table.z + (s.z - s.table.z) * 0.45);
    ctx.toast('Seated · move the mouse to look around · press a move key to stand up');
  }
  function standUp() {
    const p = ctx.player, s = sit.seat; sit.on = false; cupMesh.visible = false;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    p.teleport(s.x - fx * 0.6, s.z - fz * 0.6, sit.yaw); p.pitch = sit.pitch; p.enabled = true;
  }
  ctx.addSystem('sit', (dt) => {
    if (!sit.on) return;
    const inp = ctx.input;
    if (ctx.mode !== 'foot' || ['forward', 'back', 'left', 'right'].some((k) => inp.down(k))) { standUp(); return; }
    const m = inp.consumeMouse(); const sens = 0.0022 * (ctx.settings.sensitivity || 1);
    sit.yaw -= m.dx * sens; sit.pitch = Math.max(-1.2, Math.min(1.0, sit.pitch - m.dy * sens));
    const s = sit.seat; ctx.camera.position.set(s.x, FL + s.h + 0.78, s.z); ctx.camera.rotation.set(sit.pitch, sit.yaw, 0, 'YXZ');
    ctx.focusPoint.set(s.x, 0, s.z);
    // a sip every ~9 s: the cup rises into view and back to the table
    sit.t += dt; const ph = sit.t % 9, k = ph < 2.4 ? Math.sin(Math.min(1, ph / 2.4) * Math.PI) : 0;
    const base = { x: s.table.x + (s.x - s.table.x) * 0.45, y: s.table.y + 0.055, z: s.table.z + (s.z - s.table.z) * 0.45 };
    ctx.camera.getWorldDirection(fwd);
    cupMesh.position.set(base.x + (ctx.camera.position.x + fwd.x * 0.32 - base.x) * k, base.y + (ctx.camera.position.y - 0.12 - base.y) * k, base.z + (ctx.camera.position.z + fwd.z * 0.32 - base.z) * k);
  }, { order: 11 });
  for (const s of cafe.seats) if (!taken.has(s.id)) ctx.addInteractable({ id: `seat-${s.id}`, pos: { x: s.x, y: FL + s.h + 0.3, z: s.z }, r: 1.0, modes: ['foot'], label: `Sit down (${s.kind})`, enabled: () => !sit.on, use: () => sitDown(s) });

  // ---------- counter ordering (VIBE + Shop Stop) through the shared order pipeline
  const my = { cafe: null };
  function orderPanel(id, title, cats, { pickup }) {
    const cart = []; let cat = cats[0];
    ctx.panels.register(id, {
      title,
      render(body) {
        const tabs = el('div', { class: 'tabs', role: 'tablist' });
        for (const c of cats) tabs.append(el('button', { class: c === cat ? 'on' : '', role: 'tab', onclick: () => { cat = c; ctx.panels.refresh(); } }, CAT_NAMES[c] || c));
        body.append(tabs);
        const list = el('div', { class: 'row', style: 'flex-wrap:wrap;gap:6px' });
        for (const it of itemsIn(cat)) list.append(el('button', { class: 'btn', onclick: () => { addToCart(cart, { id: it.id }); ctx.panels.refresh(); } }, `${it.en} · ${fmtPKR(it.price)}`));
        body.append(list);
        const pc = priceCart(cart);
        const tbl = el('table', { class: 'kv' });
        for (const l of pc.lines) tbl.append(el('tr', {}, el('td', {}, `${l.qty} × ${l.name}`), el('td', {}, fmtPKR(l.total))));
        body.append(el('h4', {}, 'Your order'), pc.lines.length ? tbl : el('p', { class: 'small' }, 'Tap items to add them.'), el('p', {}, el('b', {}, `Total ${fmtPKR(pc.total)}`), el('span', { class: 'small' }, ` · ${PRICE_LABEL}`)));
        const pay = el('div', { class: 'row', style: 'flex-wrap:wrap;gap:6px' });
        for (const m of COUNTER_PAY) pay.append(el('button', { class: 'btn primary', disabled: !cart.length, onclick: () => place(m) }, `Pay · ${m}`));
        pay.append(el('button', { class: 'btn', disabled: !cart.length, onclick: () => { cart.length = 0; ctx.panels.refresh(); } }, 'Clear'));
        body.append(pay);
      },
    });
    function place(method) {
      const orders = ctx.services.orders;
      if (!orders) { ctx.toast('The till is starting up — try again in a moment.', 'warn'); return; }
      const o = orders.create({ channel: 'counter', items: toOrderItems(cart), customer: 'You', deliverTo: 'counter' });
      orders.pay(o.id, method); cart.length = 0; ctx.panels.close();
      if (pickup) { my.cafe = o.id; ctx.toast(`VIBE order <b>${o.id}</b> paid by ${method} · ${fmtPKR(o.total)} — ready in about ${Math.max(1, Math.ceil(o.eta / 60))} min at the pickup point. <small>SIMULATED</small>`, 'good'); }
      else { for (const s of ['preparing', 'ready', 'at-counter', 'delivered']) orders.set(o, s); ctx.toast(`Shop Stop receipt <b>${o.id}</b> · ${fmtPKR(o.total)} paid by ${method}. Thank you! <small>SIMULATED</small>`, 'good'); }
    }
  }
  orderPanel('vibe-counter', 'VIBE café · order at the counter', ['hot', 'cold', 'bites'], { pickup: true });
  orderPanel('shopstop-checkout', 'Shop Stop · checkout', ['grab', 'snacks', 'carcare', 'moto', 'lubes'], { pickup: false });
  ctx.bus.on('order:status', (o) => { if (o.id === my.cafe && o.status === 'ready') { ctx.services.orders.set(o, 'at-counter'); ctx.toast(`Order <b>${o.id}</b> is ready at the VIBE pickup point.`, 'good'); } });
  const myOrder = () => (my.cafe ? ctx.services.orders?.get(my.cafe) : null);
  ctx.addInteractable({ id: 'vibe-order', pos: { x: ORDER_SPOT.x, y: 1.1, z: ORDER_SPOT.z + 0.9 }, r: 2.0, modes: ['foot'], label: 'Order at the VIBE counter', use: () => ctx.panels.open('vibe-counter') });
  ctx.addInteractable({ id: 'vibe-pickup', pos: { x: PICKUP_SPOT.x, y: 1.1, z: PICKUP_SPOT.z + 0.9 }, r: 2.0, modes: ['foot'],
    label: () => { const o = myOrder(); return o?.status === 'at-counter' ? `Collect order ${o.id}` : o && o.status !== 'delivered' ? `Order ${o.id}: ${o.status} · about ${Math.ceil(ctx.services.orders.etaLeft(o) / 60)} min` : 'VIBE pickup point'; },
    use: () => { const o = myOrder(); if (o?.status === 'at-counter') { ctx.services.orders.set(o, 'delivered'); my.cafe = null; ctx.toast(`Enjoy! Find a seat and press E to sit down with your order.`, 'good'); } else if (!o) ctx.toast('Order at the counter first — your number appears here when it is ready.'); } });
  ctx.addInteractable({ id: 'shop-checkout', pos: { x: CHECKOUT.x - 0.9, y: 1.1, z: CHECKOUT.z }, r: 2.2, modes: ['foot'], label: 'Shop Stop checkout', use: () => ctx.panels.open('shopstop-checkout') });

  // ---------- washroom: log panel, QR feedback, sabeel
  ctx.panels.register('washroom-log', {
    title: 'Washroom cleanliness log',
    render(body) {
      const s = log.summary(clockMin);
      body.append(el('p', {}, s.line), el('p', { class: 'small' }, roundReason ? `Cleaner on the round now (${roundReason}).` : s.overdue ? 'Round overdue — cleaner alerted.' : `Next 30-minute round at ${s.next}.`));
      const tbl = el('table', { class: 'kv' });
      for (const e of log.entries.slice(-8).reverse()) tbl.append(el('tr', {}, el('td', {}, fmtMin(e.at)), el('td', {}, e.by), el('td', {}, e.reason)));
      body.append(tbl, el('p', { class: 'small' }, `${s.n} ratings today · average ${s.rating.toFixed(1)}/5 · a rating of 2★ or less sends the cleaner straight away. SIMULATED`));
      body.append(el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => ctx.panels.open('washroom-feedback', 'Washrooms') }, 'Rate the washrooms')));
    },
  });
  ctx.panels.register('washroom-feedback', {
    title: 'How clean is it? · صفائی کیسی ہے؟',
    render(body, room = 'Washrooms') {
      body.append(el('p', {}, `${room}: tap a rating. Your feedback goes straight to the duty cleaner.`));
      const row = el('div', { class: 'row', style: 'gap:6px' });
      for (let s = 1; s <= 5; s++) row.append(el('button', { class: s >= 4 ? 'btn primary' : 'btn', onclick: () => rate(s, room) }, `${'★'.repeat(s)}`));
      body.append(row, el('p', { class: 'small' }, 'Anonymous · SIMULATED'));
    },
  });
  function rate(stars, room) {
    const r = log.rate(stars, Math.round(clockMin), { source: `QR · ${room}` });
    ctx.panels.close();
    if (r.dispatch) { dispatchCleaner(`low rating (${stars}★) · ${room}`); ctx.toast(`Thanks — Nadia has been sent to ${room} now. The log will show the clean.`, 'warn'); }
    else ctx.toast(`Thanks for rating ${room} ${stars}★. Today's average ${log.ratingToday().toFixed(1)}/5.`, 'good');
  }
  ctx.addInteractable({ id: 'washroom-log', pos: { x: LOG_SCREEN.x, y: LOG_SCREEN.y, z: LOG_SCREEN.z - 0.3 }, r: 2.4, modes: ['foot'], label: 'Read the cleanliness log', use: () => ctx.panels.open('washroom-log') });
  for (const q of wc.qrSpots) ctx.addInteractable({ id: `wc-qr-${q.room}`, pos: { x: q.x, y: q.y, z: q.z }, r: 1.6, modes: ['foot'], label: `Scan feedback QR · ${q.label}`, use: () => ctx.panels.open('washroom-feedback', q.label) });
  let cups = 0;
  ctx.addInteractable({ id: 'sabeel', pos: { x: SABEEL.x, y: 1.0, z: SABEEL.z - 0.5 }, r: 1.8, modes: ['foot'], label: 'Take a cup of chilled water (sabeel)',
    use: () => { cups++; const av = ctx.player?.avatar; av?.setAnim?.('drink'); ctx.toast(`Free chilled water from the sabeel — ${cups === 1 ? 'stay cool!' : `cup ${cups}.`} Filtered, chilled to 12 °C.`, 'good'); } });

  // ---------- chiller doors
  ctx.addInteractable({ id: 'chiller', pos: () => ({ x: Math.max(CHILL.x0 + 0.4, Math.min(CHILL.x1 - 0.4, ctx.playerPos.x)), y: 1.2, z: CHILL.z - 0.4 }), r: 1.7, modes: ['foot'], label: 'Open the chiller door',
    enabled: () => !!shop.chiller && ctx.playerPos.x > CHILL.x0 - 0.9 && ctx.playerPos.x < CHILL.x1 + 0.9 && ctx.playerPos.z > FRONT && ctx.playerPos.z < BACK, use: () => { const i = shop.chiller.doorAt(ctx.playerPos.x); shop.chiller.open(i); ctx.toast('Door open — the condensation clears; it closes itself after 6 s to save energy.'); } });

  // ---------- AutoCare board + booking
  ctx.panels.register('autocare', {
    title: 'PSO AutoCare · job board',
    render(body) {
      const tbl = el('table', { class: 'kv' });
      for (const b of care.api.board()) tbl.append(el('tr', {}, el('td', {}, b.text), el('td', {}, b.step || '')));
      body.append(tbl, el('p', { class: 'small' }, `Queue: ${care.api.shop.queue.length} waiting · times are game minutes · SIMULATED`));
      const row = el('div', { class: 'row', style: 'flex-wrap:wrap;gap:6px' });
      for (const id of JOB_IDS) row.append(el('button', { class: id === 'oil' ? 'btn primary' : 'btn', onclick: () => book(id) }, id === 'oil' ? 'Book oil change with Carient' : `Book ${JOB_TYPES[id].name}`));
      body.append(row);
      const ns = nextService(42000, 340, 2026);
      body.append(el('p', { class: 'small' }, `Next-service sticker example: ${ns.km.toLocaleString('en-US')} km or ${ns.date}, whichever comes first.`));
    },
  });
  function book(type) {
    const r = care.api.book({ type, customer: 'You', source: 'board' }); ctx.panels.close();
    ctx.toast(`${JOB_TYPES[type].name} booked (${r.job.id}) · about ${Math.max(1, Math.round(r.eta))} game min · watch the board. <small>SIMULATED</small>`, 'good');
  }
  ctx.addInteractable({ id: 'autocare-board', pos: { x: BOARD.x, y: 2.0, z: BOARD.z - 1.6 }, r: 3.0, modes: ['foot'], label: 'Watch the AutoCare job board', use: () => ctx.panels.open('autocare') });

  // ---------- AutoWash kiosk
  ctx.addInteractable({ id: 'autowash-kiosk', pos: wash.api.kioskPos, r: 3.2, modes: ['foot', 'vehicle'],
    label: () => (wash.api.busy ? `AutoWash busy — ${WASH_STAGES.find((s) => s.id === wash.api.stage())?.name || 'in use'}` : ctx.mode === 'vehicle' ? 'Pay and drive into the AutoWash' : 'AutoWash kiosk'),
    use: () => {
      const cur = ctx.mode === 'vehicle' ? ctx.services.vehicles?.current?.() : null;
      const v = cur?.isObject3D ? cur : cur?.root; // vehicles.current() returns { root, … }
      if (v && v.isObject3D && cur?.kind !== 'bike') {
        wash.api.start(v, { plate: cur?.plate || 'Your car' }).then((r) => ctx.toast(`Wash complete · ${Math.round(r.litres)} L used, ${Math.round(r.reused)} L of it recycled or rainwater. <small>SIMULATED</small>`, 'good')).catch((e) => ctx.toast(`AutoWash: ${e.message}`, 'warn'));
        ctx.toast('Paid · hands off the wheel — the conveyor takes over.', 'good');
      } else ctx.toast(`AutoWash: about ${LITRES_PER_CAR} L per car — up to ${Math.round(RECLAIM_SHARE * 100)} % comes back through the reclaim tanks and ${Math.round(SOFT_SHARE * 100)} % (the spot-free rinse) from harvested rain when the tank has water. Drive in by car, or watch the demo car. <small>SIMULATED</small>`);
    } });

  // ---------- insights + areas
  const I = (id, x, y, z) => ctx.addInsight(id, { x, y, z });
  I('washroom', LOG_SCREEN.x, 2.6, LOG_SCREEN.z - 0.4); I('complaints', LOG_SCREEN.x + 1.6, 2.6, LOG_SCREEN.z - 0.4); /* QR feedback → 24 h complaint clock */ I('vibe', ORDER_SPOT.x, 2.6, ORDER_SPOT.z); I('shopstop', (SHOP.x0 + SHOP.x1) / 2, 2.8, FRONT - 3.2);
  I('oil-change', BOARD.x, 3.2, BOARD.z - 1.6); I('water', RW_INSIGHT.x, RW_INSIGHT.y, RW_INSIGHT.z);
  ctx.addArea('shopstop', 'Shop Stop', ZONES.shopStop); ctx.addArea('vibe', 'VIBE café', ZONES.vibe);
  ctx.addArea('washrooms', 'Washrooms', ZONES.washrooms); ctx.addArea('musalla', 'Musalla and wudu', ZONES.musalla);
  ctx.addArea('office', 'Back office', OFFICE); ctx.addArea('autowash', 'PSO AutoWash', ZONES.autowash);

  return {
    root,
    washroom: { log, dispatchCleaner, rate: (stars, room = 'Washrooms') => rate(stars, room), summary: () => log.summary(clockMin), cleaner: cleaner.h, rooms: ROOMS, screen: logScreen },
    wash: Object.assign(wash.api, { book: (info = {}) => { let v = info.vehicle || info.root || (ctx.mode === 'vehicle' ? ctx.services.vehicles?.current?.() : null); if (v && !v.isObject3D) v = v.root; return v?.isObject3D ? wash.api.start(v, info) : Promise.resolve({ queued: false, reason: 'no vehicle' }); } }), care: care.api,
    water: Object.assign(water, { annual: () => annualEstimate(water.opts), screen: rain.screen }),
    doors: shell.doors, cctv, stationRate, clock: () => clockMin,
    seats: cafe.seats, sit: { active: () => sit.on, stand: () => sit.on && standUp() },
  };
}

const CAT_NAMES = { hot: 'Hot drinks', cold: 'Cold drinks', bites: 'Fresh bites', grab: 'Grab & Go', snacks: 'Snacks', carcare: 'Car care', moto: 'Motorcycle', lubes: 'PSO lubricants' };

/** Walk a list of [x, z, anim|null, seconds, faceYaw|null] at a natural pace; loop or stop at the end. */
function walker(h, pts, loop) {
  let i = 0, wait = 0, running = true;
  const r = h.root, SPEED = 1.15;
  const w = {
    onDone: null,
    start() { i = 0; wait = 0; running = true; },
    stop() { running = false; h.speed = 0; h.setAnim('idle'); },
    update(dt) {
      if (!running) return;
      const [x, z, anim, secs, face] = pts[i];
      const dx = x - r.position.x, dz = z - r.position.z, d = Math.hypot(dx, dz);
      if (d > 0.05) {
        const step = Math.min(d, SPEED * dt); r.position.x += dx / d * step; r.position.z += dz / d * step;
        h.speed = SPEED; h.setAnim('walk');
        let dy = Math.atan2(dx, dz) - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rotation.y += dy * Math.min(1, dt * 8);
        return;
      }
      if (wait === 0 && secs > 0) { wait = secs; h.speed = 0; h.setAnim(anim || 'idle'); if (face !== null && face !== undefined) r.rotation.y = face; }
      if (wait > 0) { wait -= dt; if (wait > 0) return; wait = 0; }
      i++;
      if (i >= pts.length) { if (loop) i = 0; else { w.stop(); i = 0; w.onDone?.(); } }
    },
  };
  return w;
}

function drawLog(g, W, H, log, now, roundReason) {
  const s = log.summary(now);
  g.fillStyle = '#f5f8fb'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#12509E'; g.fillRect(0, 0, W, H * 0.2);
  fitText(g, 'Cleanliness log · صفائی ریکارڈ', W / 2, H * 0.1, W * 0.92, 22);
  fitText(g, `Last cleaned ${s.last} by ${s.by}`, W / 2, H * 0.31, W * 0.92, 22, { color: '#0d2238' });
  fitText(g, roundReason ? 'Cleaner on the round now' : `Next check ${s.next}${s.overdue ? ' · due' : ''}`, W / 2, H * 0.44, W * 0.92, 18, { color: roundReason ? '#00A651' : '#33475b', weight: 600 });
  const stars = Math.round(s.rating);
  fitText(g, `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}  ${s.rating.toFixed(1)}/5 today (${s.n})`, W / 2, H * 0.57, W * 0.92, 20, { color: '#c98a00' });
  const rows = log.entries.slice(-3).reverse();
  rows.forEach((e, i) => fitText(g, `${fmtMin(e.at)}  ${e.by}  ·  ${e.reason}`, W / 2, H * (0.69 + i * 0.075), W * 0.9, 13, { color: '#4d5b69', weight: 500 }));
  fitText(g, 'Scan the QR on any door to rate · SIMULATED', W / 2, H * 0.94, W * 0.92, 12, { color: '#6a7a8a', weight: 500 });
}
