// Menus and core actions: weather wheel, options, help, map, capstone menu,
// Esc menu, diagnostics, photo, HUD hide, status chip.
import { el } from './hud.js';
import { TIERS, TIER_ORDER } from '../engine/quality.js';
import { FOOT, VEHICLE, LABELS, keyName } from '../core/keymap.js';
import { DISCLAIMER } from './title.js';
import { ZONES, SITE, ISLANDS, GATES, inRect } from '../site/plan.js';
import { diag } from '../core/guard.js';
import { DEFAULTS } from '../core/settings.js';

const fmtClock = (h) => { const H = Math.floor(h) % 24, M = Math.floor((h % 1) * 60); return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; };
export { fmtClock };

export function installPanels(ctx) {
  const { panels, hud, settings } = ctx;
  const W = () => ctx.services.weather;
  const on = ctx.act.on;

  // ---------------- weather wheel (R2)
  let wheelEl = null;
  function closeWheel() { wheelEl?.remove(); wheelEl = null; hud.setDockOn('weather', false); }
  function openWheel() {
    if (wheelEl) { closeWheel(); return; }
    panels.close(); document.exitPointerLock?.();
    const w = W(); if (!w) return;
    const ps = w.presets;
    wheelEl = el('div', { id: 'wheel', role: 'dialog', 'aria-label': 'Weather wheel' }, el('div', { class: 'ring' }));
    ps.forEach((p, i) => {
      const a = (i / ps.length) * Math.PI * 2 - Math.PI / 2;
      const b = el('button', { class: `w ${w.state.preset === p.id ? 'on' : ''}`, style: `left:${50 + Math.cos(a) * 40}%;top:${50 + Math.sin(a) * 40}%`, 'aria-label': p.name,
        onclick: () => { w.set(p.id); closeWheel(); } }, el('em', {}, p.icon), p.name, i < 10 ? el('sup', {}, String((i + 1) % 10)) : null);
      wheelEl.append(b);
    });
    const clock = el('input', { type: 'range', min: 0, max: 24, step: 0.05, value: w.state.hour, 'aria-label': 'Time of day', oninput: (e) => w.setClock(Number(e.target.value)) });
    const auto = el('input', { type: 'checkbox', 'aria-label': 'Auto-cycle time', onchange: (e) => w.autoCycle(e.target.checked ? 2 : 0) }); auto.checked = !!w.state.autoSpeed;
    const rain = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: w.state.cond.rain, 'aria-label': 'Rain', oninput: (e) => w.setRain(Number(e.target.value)) });
    const wind = el('input', { type: 'range', min: 0, max: 9, step: 0.5, value: w.state.cond.beaufort, 'aria-label': 'Wind (Beaufort)', oninput: (e) => w.setWind(Number(e.target.value)) });
    wheelEl.append(el('div', { class: 'centre' }, el('b', {}, 'Weather & time'), el('div', { class: 'small' }, 'Keys: G · [ ] · 1–0'),
      el('label', {}, 'Time ', clock), el('label', {}, auto, ' auto-cycle'), el('label', {}, 'Rain ', rain), el('label', {}, 'Wind ', wind),
      el('button', { class: 'btn', onclick: () => { w.setRain(null); w.setWind(null); closeWheel(); } }, 'Reset sliders')));
    document.getElementById('ui').append(wheelEl);
    hud.setDockOn('weather', true);
  }
  on('weatherWheel', openWheel);
  on('weatherPrev', () => { const id = W()?.cycle(-1); toastWeather(id); });
  on('weatherNext', () => { const id = W()?.cycle(1); toastWeather(id); });
  function toastWeather(id) { const p = W()?.presets.find((x) => x.id === id); if (p) hud.toast(`${p.icon} ${p.name}`); }
  on('digit', (n) => { if (!wheelEl) return; const ps = W().presets; const i = n === 0 ? 9 : n - 1; if (ps[i]) { W().set(ps[i].id); toastWeather(ps[i].id); closeWheel(); } });

  // ---------------- options (R11 audio lives here too)
  const tabs = ['Graphics', 'Weather & Time', 'Audio', 'Controls', 'Camera', 'Accessibility', 'Language', 'About'];
  let tab = 'Graphics';
  const row = (label, input, note) => el('div', { class: 'row' }, el('label', {}, label, note ? el('div', { class: 'small' }, note) : null), input);
  const check = (key, after) => { const c = el('input', { type: 'checkbox', 'aria-label': key, onchange: (e) => { settings[key] = e.target.checked; ctx.saveSettings(); after?.(); } }); c.checked = !!settings[key]; return c; };
  const slider = (get, set, min, max, step, label) => { const r = el('input', { type: 'range', min, max, step, value: get(), 'aria-label': label, oninput: (e) => { set(Number(e.target.value)); ctx.saveSettings(); } }); return r; };
  panels.register('options', {
    title: 'Options', render(body) {
      const tb = el('div', { class: 'tabs', role: 'tablist' });
      tabs.forEach((t) => tb.append(el('button', { class: t === tab ? 'on' : '', role: 'tab', onclick: () => { tab = t; panels.refresh(); } }, t)));
      body.append(tb);
      const B = el('div'); body.append(B);
      if (tab === 'Graphics') {
        const sel = el('select', { 'aria-label': 'Quality tier', onchange: (e) => { settings.tier = e.target.value; ctx.saveSettings(); ctx.tier = TIERS[e.target.value] || ctx.tier; ctx.applyTier(); hud.toast(`Quality: ${ctx.tier.name}`); } });
        sel.append(el('option', { value: 'auto' }, 'Auto'));
        for (const id of TIER_ORDER) { const o = el('option', { value: id }, TIERS[id].name + (id === 'exhibition' ? ' (recommended for the exhibition laptop)' : '')); if (settings.tier === id) o.selected = true; sel.append(o); }
        B.append(row('Quality tier', sel, `Active: ${ctx.tier.name}`));
        B.append(row('Render scale', slider(() => settings.renderScale, (v) => { settings.renderScale = v; ctx.resize(); }, 0.5, 1.5, 0.05, 'Render scale')));
        for (const [k, l] of [['volumetricClouds', 'Volumetric clouds'], ['shadows', 'Shadows'], ['bloom', 'Bloom'], ['ssao', 'Ambient occlusion (High+)'], ['grass', 'Grass'], ['reflections', 'Reflections']]) B.append(row(l, check(k, () => ctx.applyTier())));
        B.append(row('Diagnostics overlay', el('button', { class: 'btn', onclick: () => ctx.act('diagnostics') }, 'Toggle (F3)')));
        B.append(row('Copy diagnostics', el('button', { class: 'btn primary', onclick: () => copyDiag(ctx) }, 'Copy'), 'Run this on the exhibition laptop and paste the result to the team: real-GPU frame rate cannot be measured on the build machine.'));
      } else if (tab === 'Weather & Time') {
        const w = W();
        const sel = el('select', { 'aria-label': 'Weather preset', onchange: (e) => w.set(e.target.value) });
        for (const p of w.presets) { const o = el('option', { value: p.id }, `${p.icon} ${p.name}`); if (p.id === w.state.preset) o.selected = true; sel.append(o); }
        B.append(row('Preset', sel));
        B.append(row('Time of day', slider(() => w.state.hour, (v) => w.setClock(v), 0, 24, 0.05, 'Time')));
        B.append(row('Day of year', slider(() => w.state.doy, (v) => w.setDoy(v), 1, 365, 1, 'Day of year'), 'Sun and moon use real astronomy for 25.39° N, 68.37° E'));
        B.append(row('Auto-cycle time', check('autoWeather', () => w.autoCycle(settings.autoWeather ? 2 : 0))));
        B.append(row('Rain on the camera lens', check('rainOnLens')));
        B.append(row('Live Hyderabad weather (online only)', el('button', { class: 'btn', onclick: () => ctx.act('liveWeather') }, 'Fetch'), 'Optional; fails quietly offline'));
      } else if (tab === 'Audio') {
        B.append(row('Music', check('music', () => ctx.act('musicApply'))));
        const mood = el('select', { 'aria-label': 'Music mood', onchange: (e) => { settings.musicMood = e.target.value; ctx.saveSettings(); ctx.act('musicApply'); } });
        for (const m of ['auto', 'calm', 'cafe', 'drive', 'night']) { const o = el('option', { value: m }, m[0].toUpperCase() + m.slice(1)); if (settings.musicMood === m) o.selected = true; mood.append(o); }
        B.append(row('Music mood', mood, 'Auto follows the time of day and where you are'));
        for (const bus of Object.keys(DEFAULTS.vol)) B.append(row(bus[0].toUpperCase() + bus.slice(1), slider(() => settings.vol[bus], (v) => { settings.vol[bus] = v; ctx.act('audioVolumes'); }, 0, 1, 0.01, bus)));
        B.append(row('Sound Test', el('button', { class: 'btn', onclick: () => ctx.act('soundTest') }, 'Open'), 'Audition every bird, animal, weather and music element'));
      } else if (tab === 'Controls') {
        const tbl = el('div');
        for (const [a, c] of Object.entries({ ...FOOT, ...(settings.keys.foot || {}) })) {
          const b = el('button', { class: 'btn', 'aria-label': `Rebind ${LABELS[a] || a}`, onclick: () => { b.textContent = 'press a key…'; const h = (e) => { e.preventDefault(); e.stopPropagation(); settings.keys.foot = { ...(settings.keys.foot || {}), [a]: e.code }; ctx.saveSettings(); ctx.input.remap(); removeEventListener('keydown', h, true); panels.refresh(); }; addEventListener('keydown', h, true); } }, keyName(c));
          tbl.append(row(LABELS[a] || a, b));
        }
        tbl.append(el('h3', {}, 'In a vehicle'));
        for (const [a, c] of Object.entries(VEHICLE)) tbl.append(row(a.replace(/([A-Z])/g, ' $1').toLowerCase(), el('span', {}, keyName(c))));
        tbl.append(row('Reset all bindings', el('button', { class: 'btn', onclick: () => { settings.keys = {}; ctx.saveSettings(); ctx.input.remap(); panels.refresh(); } }, 'Reset')));
        B.append(tbl);
      } else if (tab === 'Camera') {
        B.append(row('Field of view', slider(() => settings.fov, (v) => { settings.fov = v; }, 60, 110, 1, 'FOV')));
        B.append(row('Mouse sensitivity', slider(() => settings.sensitivity, (v) => { settings.sensitivity = v; }, 0.2, 3, 0.05, 'Sensitivity')));
        B.append(row('Invert Y', check('invertY')));
        B.append(row('Head bob', check('headBob')));
      } else if (tab === 'Accessibility') {
        B.append(row('Captions', check('captions')));
        B.append(row('Large text', check('largeText', () => document.body.classList.toggle('large-text', settings.largeText))));
        const cb = el('select', { 'aria-label': 'Colour-blind mode', onchange: (e) => { settings.colourBlind = e.target.value; ctx.saveSettings(); ctx.bus.emit('a11y:change'); } });
        for (const m of ['none', 'protanopia', 'deuteranopia', 'tritanopia']) { const o = el('option', { value: m }, m); if (settings.colourBlind === m) o.selected = true; cb.append(o); }
        B.append(row('Colour-blind-safe UI states', cb, 'UI states also use icons and text, never colour alone'));
        B.append(row('Reduced motion', check('reducedMotion', () => ctx.bus.emit('a11y:change'))));
        B.append(row('Photo-safe (no flashes; WCAG 2.3.1)', check('photoSafe', () => ctx.bus.emit('a11y:change'))));
        B.append(row('Calm mode (fewer crowds, less traffic, quieter)', check('calm', () => ctx.bus.emit('a11y:change'))));
        B.append(row('Animal-free mode', check('animalFree', () => ctx.bus.emit('a11y:change'))));
        B.append(row('Insight "i" markers', check('insightMarkers')));
      } else if (tab === 'Language') {
        const sel = el('select', { 'aria-label': 'UI language', onchange: (e) => { settings.language = e.target.value; ctx.saveSettings(); ctx.bus.emit('lang:change'); } });
        for (const [v, l] of [['en', 'English'], ['ur', 'اردو (Urdu)']]) { const o = el('option', { value: v }, l); if (settings.language === v) o.selected = true; sel.append(o); }
        B.append(row('Interface language', sel, 'Signage in the world is always trilingual: English, Urdu, Sindhi'));
      } else if (tab === 'About') {
        B.append(el('p', {}, el('b', {}, 'PSO Future Forecourt V2 — Hyderabad Flagship')));
        B.append(el('p', { class: 'small' }, DISCLAIMER));
        B.append(el('p', { class: 'small' }, 'Capstone: “Enhancing Customer Experience & Restructuring Fuel Retail Experience at Pakistan State Oil Through Digital Marketing Frameworks”. Group 7A: Arisha Arif Bhurguri, Shan E Zainab, Sania Sohail, Saqlain Ali Rid, Balach Mastoi. Supervisor: Dr Mehwish Jawed. Client acknowledgement: Mr Tahir Nawaz, PSO Hyderabad.'));
        B.append(el('p', { class: 'small' }, 'Logos: PSO, Shop Stop and VIBE artwork supplied by the team for this student concept. Fonts: Inter and Noto (SIL Open Font License). three.js (MIT). All other models, textures and sounds are procedural. See LICENSES.md.'));
        B.append(el('p', { class: 'small' }, `Build ${typeof __BUILD__ !== 'undefined' ? __BUILD__ : ''} · seed ${ctx.seed}`));
      }
    },
  });
  on('options', () => panels.toggle('options'));

  // ---------------- help
  panels.register('help', {
    title: 'Help', render(b) {
      const keys = [['WASD + mouse', 'Walk and look (click the view first)'], ['Shift / C / Space', 'Run / crouch / jump'], ['E', 'Interact (shown next to the crosshair)'], ['F', 'Enter or exit a vehicle'], ['V', 'Camera view: POV, POV + body, third person, shoulder'],
        ['G, [ ]', 'Weather wheel, previous/next weather'], ['P', 'Phone: PSO app, Fuelink, camera, music, map'], ['B', 'Drone'], ['M', 'Site map with fast travel'], ['T / I / K', 'Capstone Tour / Insight card / KPI board'],
        ['X / Z / Y', 'Baseline vs Standard / Safety X-ray / Safety drill'], ['J', 'Journey Cam'], ['U', 'Music on/off'], ['H (Ctrl+H when driving)', 'Hide HUD'], ['O', 'Options'], ['Esc', 'Menu, release the mouse']];
      for (const [k, d] of keys) b.append(el('div', { class: 'row' }, el('label', {}, d), el('b', {}, k)));
      b.append(el('p', { class: 'small' }, DISCLAIMER));
    },
  });
  on('help', () => panels.toggle('help'));

  // ---------------- map with fast travel
  const PLACES = [
    ['Entry gantry (IN)', 72, -52, Math.PI], ['Main canopy', 20, -30, Math.PI / 2], ['Motorcycle island & helmet care', -36, -27, Math.PI / 2], ['PSO Shaheen', 50, -20, 0],
    ['EV hub', 58, -2, Math.PI / 2], ['Shop Stop', -20, -3, 0], ['VIBE Café', 6, -3, 0], ['Washrooms & musalla', 25, -3, 0], ['AutoCare', -50, -10, 0], ['AutoWash & rainwater corner', -62, -20, Math.PI / 2],
    ['Tanker bay', -12, -16, 0], ['Parking', 0, 30, Math.PI], ['PSO Bagh park', 0, 44, Math.PI], ['Exit gantry (OUT)', -60, -50, 0],
  ];
  ctx.places = PLACES;
  panels.register('map', {
    title: 'Site map — click a place to travel there', render(b) {
      const c = el('canvas', { width: 680, height: 520, style: 'width:100%;max-width:680px;border-radius:12px;background:#0b1220;cursor:pointer' });
      b.append(c);
      const g = c.getContext('2d'); const sx = 680 / 180, sz = 520 / 140; const X = (x) => (x + 90) * sx, Z = (z) => (z + 70) * sz;
      const R = (r, f, label) => { g.fillStyle = f; g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * sx, (r.z1 - r.z0) * sz); if (label) { g.fillStyle = '#fff'; g.font = '11px Inter'; g.fillText(label, X(r.x0) + 3, Z(r.z0) + 12); } };
      g.fillStyle = '#2a2d33'; g.fillRect(0, 0, 680, Z(-65));
      R({ x0: -85, x1: 85, z0: -65, z1: 65 }, '#1a2433');
      R(ZONES.park, '#1d4d2b', 'PSO Bagh'); R(ZONES.parking, '#26303d', 'Parking'); R(ZONES.canopy, '#12509E', 'Main canopy');
      R(ZONES.moto, '#3a6d9e', 'Moto'); R(ZONES.shaheen, '#F0538A', 'Shaheen'); R(ZONES.ev, '#0e6b46', 'EV hub'); R(ZONES.shopStop, '#00A651', 'Shop Stop'); R(ZONES.vibe, '#222', 'VIBE');
      R(ZONES.washrooms, '#5a6d82', 'WC'); R(ZONES.musalla, '#6d5a82', 'Musalla'); R(ZONES.autocare, '#F26522', 'AutoCare'); R(ZONES.autowash, '#2a7bbd', 'AutoWash'); R(ZONES.tankFarm, '#aa8a20', 'Tanks');
      g.beginPath(); g.ellipse(X(ZONES.lake.cx), Z(ZONES.lake.cz), ZONES.lake.rx * sx, ZONES.lake.rz * sz, 0, 0, Math.PI * 2); g.fillStyle = '#2b6f9a'; g.fill();
      for (const isl of ISLANDS) { g.fillStyle = '#ddd'; g.fillRect(X(isl.x0), Z(isl.z - 0.8), (isl.x1 - isl.x0) * sx, 1.6 * sz); }
      g.fillStyle = '#7CFC9A'; g.font = 'bold 12px Inter'; g.fillText('IN ▼', X(GATES.in.x) - 10, Z(-66)); g.fillStyle = '#ffb86b'; g.fillText('OUT ▲', X(GATES.out.x) - 14, Z(-66));
      g.fillStyle = '#ccc'; g.fillText('◀ traffic flows west (drive on the left)', X(-40), Z(-70) + 4);
      const pp = ctx.player.pos; g.fillStyle = '#FFD520'; g.beginPath(); g.arc(X(pp.x), Z(pp.z), 6, 0, 7); g.fill();
      const list = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-top:10px' });
      for (const [n, x, z, yaw] of PLACES) list.append(el('button', { class: 'btn', onclick: () => { travel(x, z, yaw); } }, n));
      b.append(list);
      c.addEventListener('click', (e) => { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * 680 / sx - 90, z = (e.clientY - r.top) / r.height * 520 / sz - 70; if (inRect(SITE, x, z) || z > -100) travel(x, z); });
    },
  });
  function travel(x, z, yaw) {
    if (ctx.mode === 'vehicle') ctx.act('vehicle:enterExit');
    if (ctx.mode === 'drone') ctx.act('drone:exit');
    const r = ctx.colliders.resolve(x, z, 0.4, 0.5); ctx.player.teleport(r.x, r.z, yaw); panels.close(); ctx.bus.emit('player:travel', { x, z });
  }
  ctx.travel = travel;
  on('map', () => panels.toggle('map'));

  // ---------------- capstone menu (dock)
  panels.register('capstone', {
    title: 'Capstone exhibition', render(b) {
      b.append(el('p', { class: 'small' }, 'Every feature here answers a finding in the Group 7A survey of 100 PSO customers in Hyderabad. Numbers marked SIMULATED come from the simulation, not the survey.'));
      const items = [['tour', '▶ Guided Capstone Tour (T)'], ['insight', 'ⓘ Insight card for the nearest feature (I)'], ['insightIndex', '☰ All Insight cards'], ['kpi', '📊 Live KPI board (K)'], ['baseline', '⇄ Baseline vs PSO Standard (X)'], ['xray', '🛡 Safety X-ray (Z)'], ['drill', '🧯 Safety drill (Y)'], ['journeyCam', '🎬 Journey Cam (J)'], ['attract', '⏵ Start attract mode']];
      const box = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px' });
      for (const [a, l] of items) box.append(el('button', { class: 'btn', onclick: () => { panels.close(); ctx.act(a); } }, l));
      b.append(box);
    },
  });
  on('capstone', () => panels.toggle('capstone'));

  // ---------------- Esc menu
  panels.register('menu', {
    title: 'Paused', render(b) {
      const box = el('div', { style: 'display:grid;gap:8px;max-width:320px' });
      for (const [a, l] of [['resume', 'Resume'], ['options', 'Options'], ['map', 'Map'], ['avatar', 'Avatar…'], ['capstone', 'Capstone exhibition'], ['help', 'Help']]) box.append(el('button', { class: 'btn', onclick: () => { if (a === 'resume') panels.close(); else ctx.act(a); } }, l));
      b.append(box, el('p', { class: 'small' }, DISCLAIMER));
    },
  });
  on('menu', () => {
    if (wheelEl) { closeWheel(); return; }
    if (ctx.exhibitEsc?.()) return;
    if (panels.isOpen()) { panels.close(); return; }
    if (ctx.input.mouse.locked) { document.exitPointerLock(); return; }
    if (ctx.started) panels.open('menu');
  });

  // ---------------- simple actions
  on('hideHud', () => hud.hide(!hud.isHidden()));
  on('view', () => { if (ctx.mode === 'foot') ctx.player.cycleView(); });
  on('interact', () => ctx.interaction?.use());
  on('photo', () => { ctx.onAfterRender = (cv) => cv.toBlob((bl) => { if (!bl) return; const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `PSO_Flagship_${Date.now()}.png`; a.click(); hud.toast('📸 Photo saved'); }); });
  on('liveWeather', async () => {
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=25.39&longitude=68.37&current=temperature_2m,precipitation,cloud_cover,wind_speed_10m', { signal: AbortSignal.timeout(5000) });
      const j = await r.json(); const c = j.current;
      ctx.liveWeather = c; hud.toast(`Live Hyderabad (Open-Meteo): ${c.temperature_2m} °C, cloud ${c.cloud_cover}%, wind ${c.wind_speed_10m} km/h`, 'good', 6);
      const id = c.precipitation > 2 ? 'rainy' : c.precipitation > 0 ? 'rainy' : c.cloud_cover > 70 ? 'mist' : c.wind_speed_10m > 30 ? 'windy' : null;
      if (id) W().set(id);
    } catch { hud.toast('Live weather is unavailable offline — the in-game forecast is used.', 'warn'); }
  });

  // ---------------- diagnostics (F3)
  let diagEl = null;
  on('diagnostics', () => { if (diagEl) { diagEl.remove(); diagEl = null; return; } diagEl = el('div', { id: 'diag' }); document.getElementById('ui').append(diagEl); });
  ctx.addSystem('diag-overlay', () => { if (diagEl) diagEl.textContent = diagText(ctx); }, { hz: 2 });

  // ---------------- status chip
  ctx.addSystem('status-chip', () => {
    const w = W(); if (!w) return;
    const p = w.presets.find((x) => x.id === w.state.preset);
    const pp = ctx.mode === 'drone' ? ctx.services.vehicles?.drone?.pos || ctx.playerPos : ctx.playerPos;
    const area = ctx.areas.find((a) => inRect(a.rect, pp.x, pp.z))?.name || (pp.z < -65 ? 'Hyderabad road' : 'PSO Hyderabad Flagship');
    if (area !== ctx.currentArea) { ctx.currentArea = area; ctx.bus.emit('area:enter', { name: area }); }
    hud.setStatus(`<span>${fmtClock(w.state.hour)}</span><span class="sep">|</span><span title="${p?.name}">${p?.icon || ''} <span class="opt">${p?.name || ''}</span></span><span class="sep">|</span><span>${area}</span>${settings.music ? '<span class="sep">|</span><span title="Music on (U)">♪</span>' : ''}`);
  }, { hz: 4 });
}

export function diagText(ctx) {
  const r = ctx.renderer.info;
  const top = [...ctx.systems].sort((a, b) => b.ms - a.ms).slice(0, 5).map((s) => `${s.name} ${s.ms.toFixed(2)}ms`).join(', ');
  const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB heap` : 'heap n/a';
  let gpu = ''; try { const gl = ctx.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch { /* */ }
  return `FPS ${ctx.fps.toFixed(1)} · frame ${(1000 / Math.max(1, ctx.fps)).toFixed(1)} ms\nDraw calls ${r.render.calls} · triangles ${(r.render.triangles / 1000).toFixed(0)}k\nGeometries ${r.memory.geometries} · textures ${r.memory.textures} · ${mem}\nTier ${ctx.tier.name} · ${innerWidth}×${innerHeight} @${ctx.renderer.getPixelRatio().toFixed(2)}\nGPU ${gpu}\nTop systems: ${top}\nDisabled: ${[...diag.disabled].join(', ') || 'none'}\nFallbacks: ${diag.fallbacks.join('; ') || 'none'}\nErrors: ${diag.errors.slice(-3).map((e) => e.msg).join(' | ') || 'none'}`;
}
function copyDiag(ctx) {
  const t = diagText(ctx) + `\nUA ${navigator.userAgent}`;
  navigator.clipboard?.writeText(t).then(() => ctx.toast('Diagnostics copied', 'good'), () => ctx.toast('Copy failed — open F3 and photograph it', 'warn'));
}
