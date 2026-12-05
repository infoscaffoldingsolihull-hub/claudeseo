// CAPSTONE EXHIBITION LAYER: Insight cards (I) + floating "i" markers, the 14-chapter
// Guided Tour (T), Live KPI board with What-if (K), Baseline vs PSO Standard (X),
// attract mode after 90 s idle. Keys while touring: ← → skip, Space pause, 1–9/0 jump, T or Esc stop.
import * as THREE from 'three';
import { el } from '../ui/hud.js';
import { CARDS, cardById, fmt, CAP } from './cards.js';
import { kpis, FEATURES } from '../sim/kpi.js';
import { ZONES, ISLANDS, ISLAND_LEN, DISPENSERS, QR_PANELS, SCREEN_WALL, SHAHEEN_ISLAND, MOTO_ISLAND, ROAD, SITE } from '../site/plan.js';

// Chapter cameras, derived from the plan: [fromPos, fromLook, toPos, toLook] for each chapter.
const C = ZONES.canopy, cxr = (r) => (r.x0 + r.x1) / 2, czr = (r) => (r.z0 + r.z1) / 2;
const CC = [cxr(C), 4, czr(C)];
const mpd3 = DISPENSERS.find((d) => d.id === 'mpd3'), qr = QR_PANELS[1], W = ZONES.washrooms, SC = ZONES.shaheenCanopy;
const shIsl = [(SHAHEEN_ISLAND.x0 + SHAHEEN_ISLAND.x1) / 2, 1.5, SHAHEEN_ISLAND.z], moIsl = [(MOTO_ISLAND.x0 + MOTO_ISLAND.x1) / 2, 1, MOTO_ISLAND.z];
const RW = ZONES.rainwater, AW = ZONES.autowash, EV = ZONES.ev, LK = ZONES.lake;
export const CAMS = {
  commodity: [[SITE.x1 + 20, 34, ROAD.north.z0 - 12], CC, [SITE.x1 - 10, 22, ROAD.south.z0], CC],
  survey: [[C.x1 + 12, 9, ZONES.frontage.z0 - 3], [CC[0], 3, CC[2]], [C.x1 + 2, 7, ZONES.frontage.z0 + 1], [CC[0], 3, CC[2]]],
  trust: [[mpd3.x + 3.5, 1.8, mpd3.z - 5.5], [mpd3.x, 1.3, mpd3.z], [mpd3.x + 6, 1.7, mpd3.z - 4.5], [mpd3.x, 1.3, mpd3.z]],
  window: [[C.x1 - 6, 3, ISLANDS[1].z + 9], [0, 1.4, ISLANDS[1].z], [C.x1 - 10, 2.4, ISLANDS[1].z + 5], [mpd3.x - 0.5, 1.2, ISLANDS[1].z]],
  qr: [[qr.x + 4.2, 2.2, qr.z - 3], [qr.x, 1.3, qr.z], [qr.x + 3.2, 1.8, qr.z + 2.2], [qr.x, 1.2, qr.z]],
  washroom: [[W.x1 + 3, 2.2, W.z0 - 7], [cxr(W), 1.8, W.z0], [cxr(W) - 2, 2, W.z0 - 6.5], [cxr(W), 1.6, W.z0]],
  complaints: [[SCREEN_WALL.x + 4, 3, C.z1 + 0.5], [SCREEN_WALL.x, 3, ZONES.building.z0], [SCREEN_WALL.x - 4, 3, C.z1 + 0.5], [SCREEN_WALL.x, 3, ZONES.building.z0]],
  shaheen: [[SC.x0 - 6, 5, SC.z1 + 8], shIsl, [SC.x0 - 2, 3.5, SC.z1 + 4], shIsl],
  riders: [[ZONES.moto.x1 + 6, 3, ZONES.moto.z0 - 4], moIsl, [ZONES.moto.x1 + 3, 2.4, ZONES.moto.z1 + 2], moIsl],
  ev: [[EV.x0 + 2, 9, EV.z0 - 6], [cxr(EV), 2, czr(EV)], [EV.x0 + 1, 6, EV.z1 + 2], [cxr(EV), 2, czr(EV)]],
  safety: [[-2, 16, ZONES.frontage.z0 - 6], [-4, 0, CC[2] - 2], [C.x1, 18, ZONES.frontage.z0 - 4], [-6, 0, ISLANDS[2].z]],
  water: [[RW.x1 + 6, 5, RW.z0 - 4], [(RW.x0 + AW.x1) / 2, 2, czr(RW) + 6], [RW.x1 + 5, 8, AW.z1 - 2], [(RW.x0 + AW.x1) / 2, 2, czr(RW) + 6]],
  family: [[LK.cx - 18, 9, ZONES.park.z0 + 0.5], [LK.cx, 0.5, LK.cz], [LK.cx + 15, 7, ZONES.park.z0 + 0.5], [LK.cx - 2, 0.5, LK.cz]],
  recs: [[CC[0], 30, ROAD.north.z0 - 14], [CC[0], 4, CC[2] + 1.5], [CC[0], 14, ROAD.south.z0 - 2], [CC[0], 5, CC[2] - 6]],
};
/** Attract-mode orbit: around the forecourt, over the plot, never beyond the district's roofline. */
export const ATTRACT = { c: [cxr(SITE), (SITE.z0 + SITE.z1) / 2 - 12], r: 50, rz: 0.8, y: 24, look: [CC[0], 4, CC[2] + 3] };
import { materials, std } from '../engine/materials.js';
import { DISCLAIMER } from '../ui/title.js';

const v = (a) => new THREE.Vector3(...a);
const stat = (ref, suffix = '%') => fmt({ ref, suffix });

export const CHAPTERS = () => [
  { t: 'The commodity problem', w: 'golden', cam: CAMS.commodity, text: `Same fuel, same price: experience and brand decide. A customer spends about ${stat('dwell.seconds', ' seconds')} on a forecourt (§1.2). This flagship shows what PSO can do with them.` },
  { t: 'What customers told us', w: 'golden', cam: CAMS.survey, card: 'satisfaction', text: `${stat('survey.N', '')} customers in Hyderabad. Satisfaction ${stat('satisfaction.mean', '')} of 5: ${stat('satisfaction.satisfiedPct')} satisfied, ${stat('satisfaction.neutralPct')} neutral (§4.4). The neutral group is the audience for every upgrade.` },
  { t: 'Trust you can see', w: 'sunlight', cam: CAMS.trust, act: 'demoFuel', card: 'fuel-trust', text: `${stat('whyPSO.fuelQualityTrustPct')} choose PSO for fuel quality and trust, and trust builds brand reputation (β = ${stat('h1.beta', '')}, §4.13). Zero-check, a Quality-tested panel and a density check on request.` },
  { t: 'Bring the store to the car', w: 'evening', cam: CAMS.window, act: 'demoWindow', card: 'car-window', text: `${stat('store.rarelyOrNeverPct')} rarely or never visit the store; ${stat('store.dontWantToLeaveVehiclePct')} of them don’t want to leave the car. Non-fuel retail is the strongest driver of satisfaction (β = ${stat('h6.beta', '')}). Order in the lane; the runner brings it to the window.` },
  { t: 'A reason to choose PSO oil', w: 'morning', cam: CAMS.qr, card: 'qr-offer', text: `${stat('lubes.competitorLubePct')} buy another company’s oil. PSO oil use is ${stat('lubes.trustDrivenPsoLubePct')} among trust-driven customers vs ${stat('lubes.locationDrivenPsoLubePct')} among location-driven ones (not significant, p = .280). A QR bundle at the pump and an on-the-spot oil change (Rec. b, g).` },
  { t: 'Clean, every time', w: 'noon', cam: CAMS.washroom, card: 'washroom', text: `Cleanliness and washrooms are the top improvement asked for: ${stat('improve.cleanlinessWashroomsPct')} (§4.12). A live cleaning log, QR feedback on every door and mystery audits (Rec. d).` },
  { t: 'Heard within a published time', w: 'noon', cam: CAMS.complaints, card: 'complaints', text: `Complaint handling is the lowest-rated service item (SQ2 = ${stat('complaints.mean', '')}). An in-app ticket with a published 24-hour response clock (Rec. e).` },
  { t: 'PSO Shaheen', w: 'golden', cam: CAMS.shaheen, card: 'shaheen', text: `${stat('survey.female')} of respondents are women. Shaheen is a women-staffed island with its own lane, a lounge and direct washroom access.` },
  { t: 'Riders first', w: 'morning', cam: CAMS.riders, card: 'helmet', text: `${stat('survey.motorcycle')} of customers ride motorcycles. A dedicated island, free helmet visor care and essentials in the store.` },
  { t: 'The EV future', w: 'evening', cam: CAMS.ev, card: 'ev', text: `EV awareness is the lowest-scored item (EV1 = ${stat('ev.mean', '')}). Drivers want an AC lounge with Wi-Fi (${stat('ev.acLoungeWifiPct')}) and coffee (${stat('ev.coffeeSnackPct')}) while they charge (Rec. f).` },
  { t: 'Safe by design', w: 'night', cam: CAMS.safety, act: 'xrayOn', card: 'static', text: 'Static pads at every dispenser, hazardous-area zones kept free of ignition sources, an escape route to the assembly point, and a strict tanker decanting procedure. Press Z for the X-ray, Y for the drill.' },
  { t: 'Water and sun', w: 'rainy', cam: CAMS.water, act: 'xrayOff', card: 'water', text: `Rainwater harvesting and a wash-water recycling loop; solar on the canopy and the carport (savings SIMULATED). PSO's own solar target is ${stat('company.solarMWtarget', ' MW')} (§1.6).` },
  { t: 'A stop for the family', w: 'golden', cam: CAMS.family, card: 'park', text: `${stat('survey.age18to24')} of respondents are aged 18–24. PSO Bagh gives families and young people a reason to stay: a family garden with a pond, trees and gentle animals.` },
  { t: 'Recommendations', w: 'night', cam: CAMS.recs, text: `Rec. a–g (§5.3): bring the store to the car · QR offers at the pump · fuel-trust as the brand · a washroom standard · a published complaint clock · EV with lounges · on-the-spot oil change. ${CAP.team.group}, ${CAP.team.university}: ${CAP.team.members.join(', ')}. Supervisor ${CAP.team.supervisor}. Client ${CAP.team.client}.` },
];

export async function installExhibit(ctx) {
  const root = document.getElementById('ui') || document.body;
  // ---------------- Insight card panel ----------------
  ctx.panels.register('card', {
    title: 'Capstone Insight', cls: 'card',
    render(b, id) {
      const c = cardById(id) || CARDS[0];
      b.append(el('h3', { style: 'margin:0 0 4px' }, c.name));
      b.append(el('div', { class: 'lbl' }, `Problem · report §${c.sec}`), el('p', {}, c.problem));
      if (c.evidence.length) {
        b.append(el('div', { class: 'lbl' }, 'Evidence (survey, N = ' + CAP.survey.N + ')'));
        const g = el('div', { class: 'kpis' });
        for (const e of c.evidence) g.append(el('div', { class: 'kpi', title: `capstone.json: ${e.ref}` }, el('div', { class: 'stat' }, fmt(e)), el('div', {}, e.label)));
        b.append(g);
      }
      if (c.rec.length) { b.append(el('div', { class: 'lbl' }, 'Recommendation (§5.3)')); for (const r of c.rec) b.append(el('p', {}, `(${r}) ${CAP.recommendations[r]}`)); }
      b.append(el('div', { class: 'lbl' }, 'How it works here'), el('p', {}, c.how));
      b.append(el('div', { class: 'lbl' }, 'Affordability'), el('p', {}, el('span', { class: `capex ${c.capex[0]}` }, `${c.capex[0]} capex`), ' ' + c.capex[1]));
      const row = el('div', { class: 'row', style: 'margin-top:10px;display:flex;gap:8px;flex-wrap:wrap' });
      row.append(el('button', { class: 'btn primary', onclick: () => showMe(c) }, '▶ Show me'));
      row.append(el('button', { class: 'btn', onclick: () => ctx.panels.open('insightIndex') }, '☰ All cards'));
      b.append(row, el('p', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, DISCLAIMER));
      ctx.bus.emit('exhibit:card', { id: c.id });
    },
  });
  ctx.panels.register('insightIndex', {
    title: 'All Capstone Insight cards',
    render(b) { const g = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px' }); for (const c of CARDS) g.append(el('button', { class: 'btn', style: 'text-align:left', onclick: () => ctx.panels.open('card', c.id) }, c.name)); b.append(g); },
  });
  function showMe(c) {
    ctx.panels.close();
    const s = c.show || {};
    if (s.panel) ctx.panels.open(s.panel);
    else if (s.act) ctx.act(s.act);
    else if (s.travel) ctx.travel?.(s.travel[0], s.travel[1]);
  }
  ctx.act.on('insight', () => {
    const p = ctx.focusPoint || ctx.camera.position; let best = null, bd = 28;
    for (const m of ctx.insights) { const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z); if (d < bd) { bd = d; best = m; } }
    if (ctx.panels.isOpen('card')) ctx.panels.close(); else ctx.panels.open(best ? 'card' : 'insightIndex', best?.cardId);
  });
  ctx.act.on('insightIndex', () => ctx.panels.open('insightIndex'));
  ctx.act.on('demoFuel', () => {
    const f = ctx.services.forecourt; if (!f) return;
    const spawn = ctx.services.traffic?.spawnCustomer;
    if (spawn) { try { spawn({ kind: 'car', point: 'mpd3N', grade: 'premier', preset: { amount: 3000 } }); return; } catch { /* fall back */ } }
    const p = f.points.find((q) => q.id === 'mpd3N' && !q.busy) || f.claimPoint('car');
    if (p) { p.busy = true; f.requestFuel(p.id, { grade: 'premier', preset: { amount: 3000 }, payment: 'Raast QR', vehicle: { plate: 'QHD-214' } }).finally(() => f.releasePoint(p.id)); }
  });
  ctx.act.on('demoWindow', () => { const d = ctx.services.digital; if (d?.demoWindowDelivery) d.demoWindowDelivery(); else ctx.toast('Car-window delivery: order on the in-lane kiosk or the app; a VIBE runner brings it to the driver’s window.', 'info'); });
  ctx.act.on('xrayOn', () => { if (!ctx.services.forecourt?.safety?.xray.visible) ctx.act('xray'); });
  ctx.act.on('xrayOff', () => { if (ctx.services.forecourt?.safety?.xray.visible) ctx.act('xray'); });

  // ---------------- floating "i" markers ----------------
  const layer = el('div', { id: 'imarks', 'aria-hidden': 'true' }); root.append(layer);
  const marks = new Map(); const pv = new THREE.Vector3();
  ctx.addSystem('exhibit:markers', () => {
    const on = ctx.settings.insightMarkers !== false && ctx.started && !tour && !attract && ctx.mode !== 'drone';
    layer.style.display = on ? '' : 'none'; if (!on) return;
    for (const m of ctx.insights) {
      let d = marks.get(m);
      if (!d) { d = el('div', { class: 'imark', title: cardById(m.cardId)?.name || '', onclick: () => ctx.panels.open('card', m.cardId) }, 'i'); layer.append(d); marks.set(m, d); }
      pv.set(m.pos.x, m.pos.y, m.pos.z);
      const dist = pv.distanceTo(ctx.camera.position);
      pv.project(ctx.camera);
      const vis = dist < 32 && pv.z < 1 && Math.abs(pv.x) < 1 && Math.abs(pv.y) < 1;
      d.style.display = vis ? '' : 'none';
      if (vis) { d.style.left = `${(pv.x * 0.5 + 0.5) * innerWidth}px`; d.style.top = `${(-pv.y * 0.5 + 0.5) * innerHeight}px`; d.style.opacity = String(Math.min(1, (32 - dist) / 8)); }
    }
  }, { hz: 20, order: 90 });

  // ---------------- KPI board + What-if ----------------
  const feat = { carWindow: true, qrOffers: true, fastLane: true };
  const live = { vphCount: 0, t0: 0 };
  ctx.bus.on('gate:entry', () => { live.vphCount++; });
  let kpiTimer = null;
  ctx.panels.register('kpi', {
    title: 'Live KPI board (SIMULATED)', cls: 'kpi-panel',
    render(b) {
      const grid = el('div', { class: 'kpis' }); b.append(grid);
      const wf = el('div', { style: 'margin-top:12px;display:flex;gap:14px;flex-wrap:wrap;align-items:center' }, el('b', {}, 'What-if:'));
      const names = { carWindow: 'Car-window delivery', qrOffers: 'QR offers at the pump', fastLane: 'Fast Lane' };
      for (const f of FEATURES) { const cb = el('input', { type: 'checkbox', id: 'wf-' + f, onchange: (e) => { feat[f] = e.target.checked; draw(); ctx.bus.emit('exhibit:whatif', { ...feat }); } }); cb.checked = feat[f]; wf.append(el('label', { for: 'wf-' + f }, cb, ' ' + names[f])); }
      b.append(wf, el('p', { class: 'muted', style: 'font-size:12px' }, 'All tiles are SIMULATED and show the mechanism of each feature, not a forecast. Hover a tile for its assumption. Survey figures appear only on Insight cards.'));
      const draw = () => {
        grid.innerHTML = '';
        const k = kpis(feat, ctx.time, {});
        for (const x of Object.values(k)) grid.append(el('div', { class: 'kpi', title: x.note }, el('div', { class: 'stat' }, `${x.v}`, el('small', { style: 'font-size:13px;font-weight:600;margin-left:4px' }, x.unit)), el('div', {}, x.label), el('div', { class: 'muted', style: 'font-size:10px' }, 'SIMULATED')));
      };
      draw(); clearInterval(kpiTimer); kpiTimer = setInterval(() => { if (!ctx.panels.isOpen('kpi')) { clearInterval(kpiTimer); return; } draw(); }, 1000);
    },
  });
  ctx.act.on('kpi', () => ctx.panels.toggle('kpi'));

  // ---------------- Baseline vs PSO Standard ----------------
  const M = materials();
  let baseGrp = null, baseline = false;
  function buildBaseline() {
    const g = new THREE.Group(); g.name = 'baselineSite'; g.visible = false; ctx.scene.add(g);
    const C = ZONES.canopy;
    const roofMat = std({ color: 0xdcdcd4, roughness: 0.7 }), fascia = std({ color: 0x2f7d3a, roughness: 0.6 }), col = std({ color: 0xc9c9c0, roughness: 0.8 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(C.x1 - C.x0, 0.9, C.z1 - C.z0), roofMat); roof.position.set((C.x0 + C.x1) / 2, 6.2, (C.z0 + C.z1) / 2); roof.castShadow = true; g.add(roof);
    const f = new THREE.Mesh(new THREE.BoxGeometry(C.x1 - C.x0 + 0.1, 0.7, C.z1 - C.z0 + 0.1), fascia); f.position.set((C.x0 + C.x1) / 2, 6.25, (C.z0 + C.z1) / 2); g.add(f);
    for (const i of ISLANDS) for (const x of [-(ISLAND_LEN / 2 + 0.5), ISLAND_LEN / 2 + 0.5]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.8, 0.5), col); c.position.set(x, 2.9, i.z); c.castShadow = true; g.add(c); }
    const tubes = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xf2f6ff }));
    const im = new THREE.InstancedMesh(tubes.geometry, tubes.material, 24); let k = 0; const m4 = new THREE.Matrix4();
    for (const i of ISLANDS) for (let n = 0; n < 6; n++) { const x = C.x0 + 3 + n * (C.x1 - C.x0 - 6) / 5; if (k < 24) im.setMatrixAt(k++, m4.makeTranslation(x, 5.72, i.z + 3.7)); }
    g.add(im);
    return g;
  }
  const wipe = el('div', { style: 'position:fixed;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(5,12,24,.92) 40%,rgba(5,12,24,.92) 60%,transparent);transform:translateX(-110%);transition:transform .6s ease-in-out;z-index:8' }); root.append(wipe);
  const banner = el('div', { style: 'position:fixed;top:64px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:10px;background:rgba(10,20,30,.8);color:#fff;font-weight:700;display:none;z-index:6' }); root.append(banner);
  function setBaseline(on) {
    baseline = on;
    if (!baseGrp) baseGrp = buildBaseline();
    wipe.style.transform = 'translateX(0)';
    setTimeout(() => {
      const fc = ctx.services.forecourt;
      baseGrp.visible = on;
      for (const o of [fc?.canopy?.group, fc?.moto?.group]) if (o) o.visible = !on;
      ctx.scene.traverse((o) => { if (o.userData?.standardOnly) o.visible = !on; if (o.userData?.baselineOnly) o.visible = on; });
      ctx.bus.emit('exhibit:baseline', { on });
      banner.textContent = on ? 'BASELINE: a typical dealer-run station today (press X for the PSO Standard)' : ''; banner.style.display = on ? '' : 'none';
      wipe.style.transform = 'translateX(110%)'; setTimeout(() => { wipe.style.transition = 'none'; wipe.style.transform = 'translateX(-110%)'; void wipe.offsetWidth; wipe.style.transition = 'transform .6s ease-in-out'; }, 650);
    }, 600);
  }
  ctx.act.on('baseline', () => setBaseline(!baseline));

  // ---------------- Guided tour ----------------
  const bar = el('div', { id: 'tourbar', style: 'display:none', role: 'status', 'aria-live': 'polite' }); root.append(bar);
  let tour = null, attract = null;
  const W = () => ctx.services.weather;
  const say = (text) => { try { if (ctx.settings.tourVoice === false || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/β/g, 'beta').replace(/§/g, 'section ')); u.rate = 1; speechSynthesis.speak(u); } catch { /* no voice */ } };
  function camTo(cam, k) {
    const e = k * k * (3 - 2 * k);
    const p = v(cam[0]).lerp(v(cam[2]), e), l = v(cam[1]).lerp(v(cam[3]), e);
    ctx.camera.position.copy(p); ctx.camera.lookAt(l); ctx.focusPoint?.set(l.x, 0, l.z);
  }
  function startTour(at = 0) {
    stopAttract(false);
    const chs = CHAPTERS();
    tour = { chs, i: -1, t: 0, dur: 28, paused: false, prevW: W()?.state.preset, prevPlayer: ctx.player?.enabled };
    if (ctx.player) ctx.player.enabled = false;
    document.body.classList.add('letterbox');
    go(at);
  }
  function go(i) {
    if (!tour) return;
    i = Math.max(0, Math.min(tour.chs.length - 1, i)); tour.i = i; tour.t = 0;
    const c = tour.chs[i];
    W()?.set(c.w, { duration: 4 });
    if (c.act) ctx.act(c.act);
    bar.style.display = '';
    bar.innerHTML = '';
    bar.append(el('h3', {}, `${i + 1}/${tour.chs.length} · ${c.t}`), el('p', {}, c.text),
      el('div', { class: 'nav' }, el('button', { class: 'btn', 'aria-label': 'Previous', onclick: () => go(tour.i - 1) }, '←'), el('button', { class: 'btn', 'aria-label': 'Pause', onclick: () => { tour.paused = !tour.paused; } }, '⏯'), el('button', { class: 'btn', 'aria-label': 'Next', onclick: () => go(tour.i + 1) }, '→'), c.card ? el('button', { class: 'btn', onclick: () => ctx.panels.open('card', c.card) }, 'ⓘ') : '', el('button', { class: 'btn', 'aria-label': 'Stop tour', onclick: () => stopTour() }, '✕')));
    say(`${c.t}. ${c.text}`);
    ctx.bus.emit('exhibit:chapter', { i, title: c.t });
  }
  function stopTour() {
    if (!tour) return;
    try { speechSynthesis?.cancel(); } catch { /* */ }
    if (ctx.services.forecourt?.safety?.xray.visible) ctx.act('xray');
    if (tour.prevW) W()?.set(tour.prevW, { duration: 3 });
    if (ctx.player) ctx.player.enabled = tour.prevPlayer ?? true;
    tour = null; bar.style.display = 'none'; document.body.classList.remove('letterbox');
    ctx.bus.emit('exhibit:chapter', { i: -1 });
  }
  ctx.act.on('tour', () => (tour ? stopTour() : startTour(0)));
  ctx.tourState = () => (tour ? { i: tour.i, n: tour.chs.length, title: tour.chs[tour.i].t } : null);
  ctx.tourGo = (i) => go(i);

  // ---------------- Attract mode ----------------
  const ATTRACT_W = ['golden', 'evening', 'night', 'rainy', 'morning'];
  const headlines = () => [
    `${stat('whyPSO.fuelQualityTrustPct')} choose PSO for fuel quality and trust`,
    `${stat('store.rarelyOrNeverPct')} rarely visit the store: bring the store to the car`,
    `${stat('improve.cleanlinessWashroomsPct')} want cleaner washrooms`,
    `${stat('survey.female')} of respondents are women: PSO Shaheen`,
    `Non-fuel retail is the strongest driver of satisfaction (β = ${stat('h6.beta', '')})`,
  ];
  const veil = el('div', { style: 'position:fixed;left:0;right:0;bottom:12vh;text-align:center;color:#fff;text-shadow:0 2px 12px #000;display:none;z-index:6;pointer-events:none' }); root.append(veil);
  let lastInput = performance.now();
  ctx.bus.on('input:any', () => { lastInput = performance.now(); if (attract) stopAttract(true); });
  function startAttract() {
    if (attract || tour) return;
    ctx.panels.close();
    attract = { t: 0, i: 0, prevW: W()?.state.preset, prevPlayer: ctx.player?.enabled, cam: ctx.camera.position.clone(), q: ctx.camera.quaternion.clone() };
    if (ctx.player) ctx.player.enabled = false;
    document.body.classList.add('hud-off', 'letterbox'); veil.style.display = '';
    W()?.set(ATTRACT_W[0], { duration: 3 });
    ctx.bus.emit('exhibit:attract', { on: true });
  }
  function stopAttract(restore) {
    if (!attract) return;
    const a = attract; attract = null;
    veil.style.display = 'none'; document.body.classList.remove('hud-off', 'letterbox');
    if (restore) { if (a.prevW) W()?.set(a.prevW, { duration: 2 }); ctx.camera.position.copy(a.cam); ctx.camera.quaternion.copy(a.q); }
    if (ctx.player) ctx.player.enabled = a.prevPlayer ?? true;
    ctx.bus.emit('exhibit:attract', { on: false });
  }
  ctx.act.on('attract', () => { lastInput = performance.now(); startAttract(); });
  ctx.exhibitKey = (e) => {
    if (attract) { stopAttract(true); return true; }
    if (!tour) return false;
    if (e.code === 'ArrowRight') go(tour.i + 1); else if (e.code === 'ArrowLeft') go(tour.i - 1);
    else if (e.code === 'Space') tour.paused = !tour.paused;
    else if (/^Digit\d$/.test(e.code)) { const n = Number(e.code.slice(5)); go(n === 0 ? 9 : n - 1); }
    else if (e.code === 'KeyT') stopTour();
    else return false;
    return true;
  };
  ctx.exhibitEsc = () => { if (attract) { stopAttract(true); return true; } if (tour) { stopTour(); return true; } return false; };

  ctx.addSystem('exhibit', (dt) => {
    if (tour) {
      if (!tour.paused) tour.t += dt;
      camTo(tour.chs[tour.i].cam, Math.min(1, tour.t / tour.dur));
      if (tour.t > tour.dur) { if (tour.i < tour.chs.length - 1) go(tour.i + 1); else stopTour(); }
    } else if (attract) {
      attract.t += dt;
      const ang = attract.t * 0.05, A = ATTRACT;
      ctx.camera.position.set(A.c[0] + Math.cos(ang) * A.r, A.y + Math.sin(attract.t * 0.03) * 5, A.c[1] + Math.sin(ang) * A.r * A.rz);
      ctx.camera.lookAt(A.look[0], A.look[1], A.look[2]); ctx.focusPoint?.set(A.look[0], 0, A.look[2]);
      const seg = Math.floor(attract.t / 18);
      if (seg !== attract.i) { attract.i = seg; W()?.set(ATTRACT_W[seg % ATTRACT_W.length], { duration: 5 }); }
      const h = headlines(); const line = h[Math.floor(attract.t / 9) % h.length];
      if (veil.dataset.line !== line) { veil.dataset.line = line; veil.innerHTML = ''; veil.append(el('div', { style: 'font-size:clamp(20px,2.6vw,38px);font-weight:800' }, line), el('div', { style: 'margin-top:10px;font-size:clamp(14px,1.4vw,20px);opacity:.85' }, 'Press any key to explore · PSO Future Forecourt'), el('div', { style: 'margin-top:6px;font-size:12px;opacity:.7' }, DISCLAIMER)); }
    } else if (ctx.started && !ctx.panels.isOpen() && ctx.mode !== 'drone' && performance.now() - lastInput > 90000) startAttract();
  }, { order: 95 });
  return { cards: CARDS, startTour, stopTour, setBaseline, startAttract, stopAttract, get touring() { return !!tour; }, get attracting() { return !!attract; }, get baseline() { return baseline; } };
}
