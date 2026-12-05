// LED SCREEN NETWORK (WS9) + ENTRY/EXIT RECOGNITION SCREENS (WS4.2–4.4).
// Builds the canopy-edge screens and the five-panel screen wall; binds content to
// the orchestrator's gate-in / gate-out / pylon-price / mpd<N>-top screens lazily
// (looked up once a second until they exist; never fails if absent).
import * as THREE from 'three';
import { CANOPY_SCREENS, SCREEN_WALL, DISPENSERS, ISLANDS } from '../site/plan.js';
import { materials, emissive, BRAND } from '../engine/materials.js';
import { drawLogo } from '../ui/brandassets.js';
import { C, box, text, ur, wrap, weatherGlyph, ease, clamp01 } from './draw.js';
import { SCHEDULE, drawScheduled, slideOrders, slideWeather } from './slides.js';
import { PRIVACY_NOTICE } from '../sim/recognition.js';
import { drawQR, encodeQR } from './qr.js';
import FACTS from '../data/facts.json';
import PRICES from '../data/prices.json';

/** Positive modulo (screen clocks can start below zero or be fractional). */
const pmod = (a, n) => { const r = (Number.isFinite(a) ? a : 0) % n; return r < 0 ? r + n : r; };
const SINDHI_NAME = 'پي ايس او حيدرآباد فليگ شپ';

export function installNetwork(ctx, app) {
  const M = materials();
  const info = app.info;
  const frameMat = M.gunmetal;
  const group = new THREE.Group(); group.name = 'led-network'; ctx.scene.add(group);
  const rimMat = emissive(BRAND.psoBlue, 1.4);

  /* ---------- canopy-edge screens ---------- */
  for (const c of CANOPY_SCREENS) {
    const g = new THREE.Group(); g.position.set(c.x, c.y, c.z); g.rotation.y = c.yaw;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.16, c.h + 0.16, 0.14), frameMat); fr.position.z = -0.08; g.add(fr);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.18, 0.03, 0.02), rimMat); rim.position.set(0, -c.h / 2 - 0.08, 0); g.add(rim);
    for (const sx of [-c.w * 0.35, c.w * 0.35]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 8), M.steel); rod.position.set(sx, c.h / 2 + 0.6, -0.08); g.add(rod); }
    const off = c.id === 'cs-east' ? 6.5 : 0;
    const s = ctx.screens.create({ id: c.id, w: c.w, h: c.h, px: 640, hz: 5, emissive: 1.3, maxDist: 110, draw: (gg, W, H, t) => drawScheduled(gg, W, H, t, info, schedule(), off) });
    s.mesh.position.z = 0.002; g.add(s.mesh); group.add(g);
  }
  const schedule = () => (info.weather().night > 0.5 ? SCHEDULE.night : SCHEDULE.day);

  /* ---------- five-panel screen wall on the building front ---------- */
  const SW = SCREEN_WALL, n = SW.panels, gap = 0.05, pw = (SW.w - gap * (n - 1)) / n, ph = SW.h;
  const wallG = new THREE.Group(); wallG.position.set(SW.x, SW.y, SW.z); wallG.rotation.y = SW.yaw; group.add(wallG);
  const back = new THREE.Mesh(new THREE.BoxGeometry(SW.w + 0.3, SW.h + 0.3, 0.18), frameMat); back.position.z = -0.1; wallG.add(back);
  for (const y of [-1, 1]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(SW.w + 0.3, 0.035, 0.02), emissive(BRAND.ledGreen, 1.8)); strip.position.set(0, y * (SW.h / 2 + 0.16), 0.0); wallG.add(strip); }
  const PX = 384, PH = Math.round(PX * ph / pw), BW = PX * n;
  const big = document.createElement('canvas'); big.width = BW; big.height = PH; const bg2 = big.getContext('2d');
  let wallKey = -1;
  const sub = document.createElement('canvas'); sub.width = PX * 3; sub.height = PH - 64; const sg = sub.getContext('2d');
  const subO = document.createElement('canvas'); subO.width = PX; subO.height = PH - 64; const og = subO.getContext('2d');
  let tick = 0;
  function renderWall(t) {
    const key = Math.floor(t * 6); if (key === wallKey) return; wallKey = key;
    const g = bg2; const night = info.weather().night > 0.5;
    g.fillStyle = '#05080e'; g.fillRect(0, 0, BW, PH);
    // panel 1: clock, weather, 6-hour forecast
    const W0 = info.weather();
    const gr = g.createLinearGradient(0, 0, 0, PH); gr.addColorStop(0, night ? '#0a1830' : '#12509E'); gr.addColorStop(1, '#061020'); g.fillStyle = gr; g.fillRect(0, 0, PX, PH - 64);
    drawLogo(g, 'roundel', 20, 18, 86, 86);
    text(g, W0.clock, 120, 62, 64, { weight: 900, maxW: 250 });
    weatherGlyph(g, W0.summary, 80, 170, 110, t, night); text(g, `${W0.temp}°C`, 150, 158, 54, { weight: 900 }); text(g, W0.summary, 150, 200, 20, { color: '#cfe1f4', maxW: 220 });
    const fc = info.forecast();
    fc.forEach((f, i) => { const y = 250 + i * ((PH - 64 - 262) / 6); text(g, f.label, 30, y + 14, 18, { color: '#cfe1f4' }); weatherGlyph(g, f.summary, 150, y + 14, 34, t, f.night); text(g, `${f.temp}°`, 250, y + 14, 20); text(g, f.summary, 290, y + 14, 12, { color: '#9fb0c4', weight: 500, maxW: 90 }); });
    text(g, 'In-game forecast', 30, PH - 76, 12, { color: '#7f93ab', weight: 500 });
    // panels 2–4: scheduled slide spanning three panels
    sg.clearRect(0, 0, sub.width, sub.height);
    drawScheduled(sg, sub.width, sub.height, t, info, schedule(), 3);
    g.drawImage(sub, PX, 0);
    // panel 5: order pickup board, or companion QR when the exhibit server is connected
    og.clearRect(0, 0, PX, subO.height);
    const comp = app.companionURL?.();
    if (comp && Math.floor(t / 15) % 2 === 1) drawCompanion(og, PX, subO.height, comp);
    else slideOrders(og, PX, subO.height, t, 5, info);
    g.drawImage(subO, PX * 4, 0);
    // ticker band across all five panels
    g.fillStyle = '#0b1a33'; g.fillRect(0, PH - 64, BW, 64); g.fillStyle = C.green; g.fillRect(0, PH - 64, BW, 4);
    g.fillStyle = C.blue; g.fillRect(0, PH - 60, 250, 60); text(g, 'PSO UPDATES', 125, PH - 30, 26, { align: 'center', weight: 900 });
    g.save(); g.beginPath(); g.rect(250, PH - 60, BW - 250, 60); g.clip();
    const items = [...FACTS.updates.map((u) => `${u.en} (${u.attr})`), ...FACTS.notices.map((u) => u.en)];
    g.font = `700 26px "Inter","Segoe UI",Arial,sans-serif`;
    const full = items.join('   ◆   ') + '   ◆   '; const fw = g.measureText(full).width;
    const x = 260 - ((t * 60) % fw);
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(full, x, PH - 30); g.fillText(full, x + fw, PH - 30);
    g.restore();
    if (night) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, BW, PH); }
    // panel seams are physical gaps; nothing to draw
    tick++;
  }
  for (let i = 0; i < n; i++) {
    const s = ctx.screens.create({ id: `wall-${i + 1}`, w: pw, h: ph, px: PX, hz: 6, emissive: 1.35, maxDist: 120,
      draw: (g, W, H, t) => { renderWall(t); g.drawImage(big, i * PX, 0, PX, PH, 0, 0, W, H); } });
    s.mesh.position.set(-SW.w / 2 + pw / 2 + i * (pw + gap), 0, 0.001); wallG.add(s.mesh);
  }
  ctx.addInsight?.('fuel-trust', { x: SW.x, y: SW.y + SW.h / 2 + 0.6, z: SW.z - 0.4 });

  /* ---------- orchestrator screens: gates, pylon, dispenser tops ---------- */
  const bound = new Set();
  const gate = { in: mkGate('in'), out: mkGate('out') };
  const pumpActive = app.pumpActive; // Set of mpd ids
  function bind() {
    const L = ctx.screens.list;
    for (const s of L) {
      if (bound.has(s)) continue;
      if (s.id === 'gate-in' || s.id === 'gate-out') { const gs = gate[s.id === 'gate-in' ? 'in' : 'out']; gs.screen = s; s.hz = 8; s.alwaysOn = true; s.setDraw((g, W, H, t) => gs.draw(g, W, H, t)); bound.add(s); }
      else if (s.id === 'pylon-price') { s.setDraw((g, W, H, t) => drawPylon(g, W, H, t, info)); s.hz = 1; s.maxDist = Math.max(s.maxDist, 200); bound.add(s); }
      else if (/^mpd\d+-top$/.test(s.id)) { const d = DISPENSERS.find((x) => `${x.id}-top` === s.id); if (d) { s.setDraw((g, W, H, t) => drawMpdTop(g, W, H, t, d, pumpActive.has(d.id), info)); s.hz = 2; bound.add(s); } }
    }
  }
  bind();
  ctx.addSystem('led-bind', bind, { hz: 1 });

  function mkGate(which) {
    const st = { which, screen: null, queue: [], cur: null, phase: 'idle', t0: 0, msg: null, shown: 0 };
    st.show = (read, msg) => { st.queue.push({ read, msg }); if (st.screen) st.screen.redraw(); };
    st.draw = (g, W, H, t) => {
      // advance state
      if (st.phase === 'idle' && st.queue.length) { st.cur = st.queue.shift(); st.phase = 'scan'; st.t0 = t; }
      if (st.phase === 'scan' && t - st.t0 > st.cur.read.duration) { st.phase = 'msg'; st.t0 = t; st.shown++; app.onGateShown?.(which, st.cur.read); }
      if (st.phase === 'msg' && (t - st.t0 > 9 || (st.queue.length && t - st.t0 > 1.2))) { st.phase = 'idle'; st.cur = null; if (st.queue.length) { st.cur = st.queue.shift(); st.phase = 'scan'; st.t0 = t; } }
      const k = W / 960; g.save(); g.scale(k, k); const w = 960, h = H / k;
      if (st.phase === 'scan') drawScan(g, w, h, t - st.t0, st.cur.read, which);
      else if (st.phase === 'msg') drawMsg(g, w, h, t, t - st.t0, st.cur.msg, which);
      else drawGateIdle(g, w, h, t, which);
      // privacy notice (always visible)
      g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillRect(0, h - 46, w, 46);
      g.fillStyle = C.yellow; g.beginPath(); g.arc(26, h - 23, 9, 0, 7); g.fill(); g.fillStyle = '#111'; g.fillRect(23, h - 28, 6, 3);
      text(g, PRIVACY_NOTICE.en, 46, h - 23, 20, { color: '#e8eef5', weight: 600, maxW: 560 });
      ur(g, PRIVACY_NOTICE.ur, w - 14, h - 22, 18, { align: 'right', color: '#cfe1f4', maxW: 340 });
      g.restore();
    };
    return st;
  }
  function header(g, w, which, t) {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, C.blue); gr.addColorStop(1, '#0b3a78'); g.fillStyle = gr; g.fillRect(0, 0, w, 86);
    g.fillStyle = C.green; g.fillRect(0, 86, w, 5);
    drawLogo(g, 'roundel', 12, 8, 70, 70);
    text(g, 'PSO Hyderabad Flagship', 96, 30, 30, { maxW: 430 }); ur(g, SINDHI_NAME, 96 + 430, 64, 22, { align: 'right', color: '#d8ffe9', maxW: 430 });
    const W0 = info.weather();
    weatherGlyph(g, W0.summary, w - 210, 43, 58, t, W0.night > 0.5);
    text(g, `${W0.temp}°C`, w - 170, 30, 30, { maxW: 90 }); text(g, W0.clock, w - 170, 64, 22, { color: '#cfe1f4' });
    text(g, which === 'in' ? 'ENTRY' : 'EXIT', w - 18, 43, 22, { align: 'right', color: C.yellow });
  }
  function laneStrip(g, w, y, t, rec) {
    const lanes = info.lanes();
    const chips = [...lanes.islands.map((l) => ({ label: l.fast ? `${l.id} FAST` : `Lane ${l.id}`, free: l.free, total: l.total, id: l.id })), { label: 'Moto M', free: lanes.moto.free, total: lanes.moto.total }, { label: 'Shaheen', free: lanes.shaheen.free, total: lanes.shaheen.total, pink: true }, { label: 'EV', free: lanes.ev.free, total: lanes.ev.total }];
    const cw = (w - 24) / chips.length;
    chips.forEach((c, i) => {
      const x = 12 + i * cw; const ok = c.free > 0; const hl = rec && c.id === rec;
      const pulse = hl ? 0.5 + 0.5 * Math.sin(t * 2.4) : 0;
      box(g, x + 3, y, cw - 6, 64, 10, hl ? `rgba(34,224,107,${0.25 + pulse * 0.2})` : 'rgba(255,255,255,0.07)', c.pink ? C.pink : ok ? C.led : '#f0a33a', hl ? 4 : 2);
      text(g, c.label, x + cw / 2, y + 20, 18, { align: 'center', maxW: cw - 14 });
      text(g, ok ? `${c.free}/${c.total} free` : 'busy', x + cw / 2, y + 46, 16, { align: 'center', color: ok ? C.led : '#f0a33a', weight: 600, maxW: cw - 14 });
    });
  }
  function drawGateIdle(g, w, h, t, which) {
    const cyc = pmod(Math.floor(t / 10), 3); const pt = pmod(t, 10);
    if (cyc === 2) { slideWeather(g, w, h - 46, t, pt, info); return; }
    g.fillStyle = '#071226'; g.fillRect(0, 0, w, h);
    header(g, w, which, t);
    const a = clamp01(Math.min(pt / 0.5, (10 - pt) / 0.5)); g.globalAlpha = a;
    if (which === 'in') {
      if (cyc === 0) {
        const lanes = info.lanes(); const rec = lanes.recommended;
        text(g, 'Welcome to PSO!', 30, 150, 58, { weight: 900, maxW: w - 60 }); ur(g, 'پی ایس او میں خوش آمدید', w - 30, 152, 40, { align: 'right', color: '#d8ffe9', maxW: 380 });
        text(g, `Lane ${rec} is free — follow the green lights.`, 30, 222, 32, { color: C.led, maxW: w - 60 });
        text(g, 'Order from your car: in-lane kiosk or the PSO app.', 30, 270, 26, { color: '#cfe1f4', weight: 500, maxW: w - 60 });
        laneStrip(g, w, 318, t, rec);
      } else {
        const it = FACTS.updates[pmod(Math.floor(t / 10 / 3), FACTS.updates.length)];
        text(g, 'PSO Updates', 30, 140, 26, { color: C.yellow });
        wrap(g, it.en, 30, 170, w - 60, 46, { weight: 800, maxLines: 2 });
        ur(g, it.ur, w - 30, 300, 32, { align: 'right', color: '#d8ffe9', maxW: w - 60 });
        text(g, `Source: ${it.attr}`, 30, 350, 18, { color: '#9fb0c4', weight: 500, maxW: w - 60 });
      }
    } else {
      text(g, 'Shukriya! Drive safe.', 30, 150, 58, { weight: 900, maxW: w - 60 }); ur(g, 'شکریہ! محفوظ سفر کریں', w - 30, 152, 40, { align: 'right', color: '#d8ffe9', maxW: 380 });
      const nt = FACTS.notices[pmod(Math.floor(t / 10), FACTS.notices.length)];
      text(g, cyc === 0 ? 'Give way to traffic on Autobahn Road · seat belt on' : nt.en, 30, 226, 30, { color: C.yellow, maxW: w - 60 });
      text(g, 'Rate today’s visit in the PSO app — every rating is read.', 30, 276, 24, { color: '#cfe1f4', weight: 500, maxW: w - 60 });
      const fc = info.forecast()[2]; text(g, `Next hours: ${fc.summary.toLowerCase()}, ${fc.temp}°C (in-game forecast)`, 30, 330, 22, { color: '#9fb0c4', weight: 500, maxW: w - 60 });
    }
    g.globalAlpha = 1;
  }
  function drawScan(g, w, h, el, read, which) {
    g.fillStyle = '#02060c'; g.fillRect(0, 0, w, h);
    header(g, w, which, el);
    // camera view: stylised vehicle rear with plate, IR tint
    const cx = w * 0.36, cy = h * 0.55;
    g.fillStyle = '#0c1a22'; g.fillRect(40, 110, w * 0.62, h - 180);
    g.strokeStyle = 'rgba(120,255,200,0.15)'; g.lineWidth = 1; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(40, 110 + i * (h - 180) / 12); g.lineTo(40 + w * 0.62, 110 + i * (h - 180) / 12); g.stroke(); }
    g.fillStyle = '#1d3340'; box(g, cx - 170, cy - 110, 340, 200, 40, '#1d3340');
    box(g, cx - 140, cy - 90, 280, 70, 16, '#0f2029');
    g.fillStyle = '#c0392b'; g.fillRect(cx - 160, cy - 2, 50, 18); g.fillRect(cx + 110, cy - 2, 50, 18);
    box(g, cx - 80, cy + 30, 160, 44, 6, '#f2f2f2', '#111', 2); text(g, read.plate, cx, cy + 53, 30, { align: 'center', color: '#111', weight: 900, maxW: 150 });
    // sweeping bounding box
    const p = clamp01(el / read.duration);
    const bw = 220 - 50 * ease(p), bh = 80 - 26 * ease(p);
    g.strokeStyle = C.led; g.lineWidth = 3; g.strokeRect(cx - bw / 2, cy + 52 - bh / 2, bw, bh);
    g.fillStyle = 'rgba(34,224,107,0.18)'; g.fillRect(cx - bw / 2, cy + 52 - bh / 2 + bh * ((el * 2.2) % 1), bw, 3);
    // panel: confidence
    const px = w * 0.68;
    text(g, which === 'in' ? 'Reading plate…' : 'Checking out…', px, 150, 30, { maxW: w - px - 20 });
    text(g, `Vehicle: ${read.kind}`, px, 200, 20, { color: '#cfe1f4', weight: 500, maxW: w - px - 20 });
    text(g, 'Confidence', px, 250, 18, { color: '#9fb0c4', weight: 500 });
    box(g, px, 268, w - px - 30, 22, 11, 'rgba(255,255,255,0.12)'); box(g, px, 268, (w - px - 30) * read.confidence * ease(p), 22, 11, C.led);
    text(g, `${(read.confidence * 100 * ease(p)).toFixed(1)} %`, px, 316, 26, { color: C.led });
    text(g, 'Invented plates only · SIMULATED ANPR', px, 360, 14, { color: '#7f93ab', weight: 500, maxW: w - px - 20 });
  }
  function drawMsg(g, w, h, t, el, msg, which) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b2a55'); gr.addColorStop(1, '#040b17'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    header(g, w, which, t);
    const a = ease(clamp01(el / 0.45));
    g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 16);
    text(g, msg.title, 30, 142, msg.personal ? 50 : 54, { weight: 900, maxW: w * 0.66 });
    ur(g, msg.ur, w - 30, 146, 34, { align: 'right', color: '#d8ffe9', maxW: w * 0.3 });
    let y = 196;
    msg.lines.slice(0, which === 'in' ? 3 : 5).forEach((l, i) => { const k = ease(clamp01((el - 0.3 - i * 0.25) / 0.45)); g.globalAlpha = a * k; text(g, l, 30, y, i === 0 ? 28 : 24, { color: i === 0 ? '#fff' : '#d7e4f2', weight: i === 0 ? 700 : 600, maxW: w - 60 }); y += which === 'in' ? 38 : 34; });
    g.globalAlpha = a;
    if (which === 'in') {
      if (msg.lines[3]) text(g, msg.lines[3], w - 30, 196, 22, { align: 'right', color: C.yellow, maxW: 300 });
      if (msg.offer) { box(g, 30, y + 2, w - 60, 44, 10, 'rgba(255,213,32,0.14)', C.yellow, 2); text(g, '★ ' + msg.offer.text, 46, y + 24, 21, { color: C.yellow, maxW: w - 90 }); y += 52; }
      laneStrip(g, w, Math.max(y + 6, h - 46 - 74), t, msg.lane);
    }
    g.restore();
  }

  return {
    gate,
    /** Queue a recognition read on a gate screen. */
    show(which, read, msg) { gate[which].show(read, msg); },
    gateBound: (which) => !!gate[which].screen,
  };
}

function drawCompanion(g, w, h, url) {
  g.fillStyle = '#0b1a33'; g.fillRect(0, 0, w, h);
  text(g, 'Order from your phone', w / 2, 36, 26, { align: 'center', maxW: w - 20 });
  const q = app_qr(url); const s = Math.min(w - 60, h - 150); drawQR(g, q, (w - s) / 2, 64, s);
  text(g, 'Scan · PSO app concept', w / 2, 64 + s + 26, 18, { align: 'center', color: C.yellow, maxW: w - 20 });
  text(g, 'Same Wi-Fi as this laptop', w / 2, 64 + s + 52, 14, { align: 'center', color: '#9fb0c4', weight: 500, maxW: w - 20 });
}
let _q = null, _qu = '';
function app_qr(url) { if (url !== _qu) { _qu = url; _q = encodeQR(url); } return _q; }

/* ---------- pylon price board ---------- */
function drawPylon(g, W, H, t, info) {
  g.fillStyle = '#05080e'; g.fillRect(0, 0, W, H);
  const portrait = H > W * 1.1; const grades = PRICES.grades;
  if (portrait) {
    const u = W / 100;
    drawLogo(g, 'roundel', W * 0.2, u * 4, W * 0.6, W * 0.6);
    let y = W * 0.7;
    const rowH = (H - y - u * 16) / grades.length;
    grades.forEach((gr, i) => {
      const yy = y + i * rowH;
      box(g, u * 3, yy + u, W - u * 6, rowH - u * 2, u * 2, '#0b1220', gr.colour, u * 0.8);
      text(g, gr.short, u * 7, yy + rowH * 0.3, Math.min(u * 7, rowH * 0.2), { color: gr.colour === '#FFD520' ? C.yellow : '#fff', maxW: W - u * 14 });
      text(g, gr.price.toFixed(2), W - u * 7, yy + rowH * 0.66, Math.min(u * 17, rowH * 0.42), { align: 'right', color: '#ffb000', weight: 900, maxW: W - u * 14 });
    });
    wrap(g, `${PRICES.label} · PKR/L · ${PRICES.lookupNote}`, u * 4, H - u * 14, W - u * 8, u * 3.3, { color: '#9fb0c4', maxLines: 4 });
  } else {
    const u = H / 100;
    drawLogo(g, 'roundel', u * 4, u * 6, u * 50, u * 50);
    grades.forEach((gr, i) => {
      const y = u * 6 + i * u * 26;
      text(g, gr.short, u * 60, y + u * 10, u * 9, { color: '#fff', maxW: W * 0.4 });
      text(g, gr.price.toFixed(2), W - u * 4, y + u * 12, u * 20, { align: 'right', color: '#ffb000', weight: 900, maxW: W * 0.35 });
    });
    text(g, `${PRICES.label} · PKR/L · ${PRICES.lookupDate}`, u * 4, H - u * 6, u * 5, { color: '#9fb0c4', weight: 500, maxW: W - u * 8 });
  }
}

/* ---------- dispenser-top roundel screens ---------- */
function drawMpdTop(g, W, H, t, d, busy, info) {
  const night = info.weather().night > 0.5;
  const grd = g.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, night ? '#0d3f7f' : C.blue); grd.addColorStop(1, '#0b3a78'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = d.kind === 'shaheen' ? C.pink : C.green; g.fillRect(0, H * 0.9, W, H * 0.1);
  // idle animation: a slow ring orbiting the roundel (no flashing)
  const r = H * 0.39, cx = H * 0.45, cy = H * 0.45;
  if (!busy) { g.strokeStyle = 'rgba(255,213,32,0.85)'; g.lineWidth = H * 0.03; const a0 = t * 0.9; g.beginPath(); g.arc(cx, cy, r + H * 0.02, a0, a0 + 1.6); g.stroke(); }
  drawLogo(g, 'roundel', cx - r * 0.9, cy - r * 0.9, r * 1.8, r * 1.8);
  text(g, String(d.no), H * 0.95, H * 0.42, H * 0.5, { weight: 900 });
  const grades = d.kind === 'moto' ? PRICES.grades.slice(0, 1) : PRICES.grades;
  grades.forEach((gr, i) => text(g, `${gr.short}  ${gr.price.toFixed(2)}`, W * 0.37, H * (0.2 + i * 0.2), H * 0.13, { color: '#fff', weight: 700, maxW: W * 0.4 }));
  const fast = d.fast;
  const st = busy ? 'IN USE' : fast ? 'FAST LANE · FREE' : 'LANE FREE';
  const col = busy ? '#ffb347' : C.led;
  box(g, W * 0.78, H * 0.18, W * 0.2, H * 0.5, H * 0.08, 'rgba(0,0,0,0.35)', col, H * 0.025);
  text(g, st, W * 0.88, H * 0.43, H * 0.13, { align: 'center', color: col, maxW: W * 0.18 });
  text(g, 'PKR/L · indicative', W * 0.37, H * 0.8, H * 0.09, { color: 'rgba(255,255,255,0.7)', weight: 600, maxW: W * 0.38 });
}
