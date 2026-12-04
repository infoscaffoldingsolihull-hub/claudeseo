// AMBIENCE (R9) — wind layers, leaves by species, rain by surface, thunder, insects
// (cicadas by day, crickets at night via Dolbear's law), frogs after rain, the lake,
// the city bed and horns, passing vehicles with Doppler, the forecourt (pumps,
// nozzles, hoses, printers, AutoWash, AutoCare, VIBE) and the player's footsteps.
import { ZONES, DISPENSERS, GATES, ROAD, inRect } from '../site/plan.js';
import { indoorZone, underRoof, reverbZone, surfaceAt, dolbearChirpsPerMin, dopplerFactor } from './mixmath.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const LEAF = { neem: 'leavesNeem', eucalyptus: 'leavesNeem', gulmohar: 'leavesGulmohar', cherry: 'leavesGulmohar', blossom: 'leavesGulmohar', kachnar: 'leavesGulmohar', amaltas: 'leavesGulmohar', peepal: 'leavesPeepal', banyan: 'leavesPeepal', palm: 'leavesPalm', date: 'leavesPalm', bamboo: 'leavesBamboo' };
export function leafRecipe(species = '') { const s = String(species).toLowerCase(); for (const k in LEAF) if (s.includes(k)) return LEAF[k]; return 'leavesGulmohar'; }

/** Trees for leaves and bird perches: flora service if present, else a plausible fallback set. */
export function getTrees(ctx) {
  const t = ctx.services.flora?.trees;
  if (Array.isArray(t) && t.length) return t;
  if (getTrees.fallback) return getTrees.fallback;
  const out = []; const sp = ['neem', 'gulmohar', 'peepal', 'neem', 'palm', 'gulmohar', 'bamboo'];
  let i = 0;
  for (let x = -64; x <= 64; x += 12) { out.push({ x, z: 43.5, species: sp[i++ % sp.length] }); out.push({ x: x + 6, z: 62, species: sp[i++ % sp.length] }); }
  for (let x = -80; x <= 80; x += 20) if (Math.abs(x - GATES.in.x) > 12 && Math.abs(x - GATES.out.x) > 12) out.push({ x, z: -60, species: 'neem' });
  getTrees.fallback = out; return out;
}

export function createAmbience(ctx, E) {
  const rng = ctx.rng('audio-ambience');
  const L = E.listener;
  const W = () => ctx.services.weather;
  const S = {};// loop handles
  const mk = (name, o) => (S[name] = S[name] || E.loop(name, o));
  let t = 0, nextHorn = 6, nextCafe = 5, nextCompressor = 0, compressorOn = false, crickets = [], cricketAt = null, frogNext = 3;
  const lakeEdge = (a) => ({ x: ZONES.lake.cx + Math.cos(a) * (ZONES.lake.rx + 0.5), y: 0.3, z: ZONES.lake.cz + Math.sin(a) * (ZONES.lake.rz + 0.5) });
  const waterfallPos = () => ctx.services.park?.waterfall?.pos || { x: ZONES.lake.cx + ZONES.lake.rx - 3, y: 1.2, z: ZONES.lake.cz - ZONES.lake.rz + 1.5 };
  const vibeCounter = { x: 6, y: 1.2, z: 14 };
  const autocare = { x: (ZONES.autocare.x0 + ZONES.autocare.x1) / 2, y: 1.5, z: (ZONES.autocare.z0 + ZONES.autocare.z1) / 2 };
  const autowash = { x: (ZONES.autowash.x0 + ZONES.autowash.x1) / 2, y: 2, z: (ZONES.autowash.z0 + ZONES.autowash.z1) / 2 };

  // ------------------------------------------------ forecourt events
  const dispPos = (p) => {
    if (!p) return null;
    if (p.pos && Number.isFinite(p.pos.x)) return { x: p.pos.x, y: p.pos.y ?? 1, z: p.pos.z };
    const id = p.mpd ?? p.mpdId ?? p.dispenser;
    const fs = ctx.services.forecourt?.dispenserPos?.(id);
    if (fs && Number.isFinite(fs.x)) return { x: fs.x, y: 1, z: fs.z };
    const d = DISPENSERS.find((q) => q.id === id || q.no === id);
    if (d) return { x: d.x, y: 1, z: d.z + (p.side === 'N' || p.side === -1 ? -0.9 : p.side ? 0.9 : 0) };
    return null;
  };
  const hums = new Map();
  const on = (n, f) => ctx.bus.on(n, (p) => { if (E.ready) f(p || {}); });
  on('static:touch', (p) => E.play('uiClick', { pos: dispPos(p), bus: 'forecourt', gain: 0.6 }));
  on('pump:lift', (p) => { const pos = dispPos(p); E.play('nozzleClick', { pos }); E.play('hoseDrag', { pos, when: E.now() + 0.35, gain: 0.6 }); });
  on('pump:start', (p) => {
    const pos = dispPos(p); if (!pos) return; const key = `${p.mpd}:${p.side}`;
    let h = hums.get(key); if (!h) { h = E.loop('pumpHum', { pos, prio: 3 }); hums.set(key, h); }
    h.set({ gain: 0.7, pos, rate: 0.97 + rng() * 0.06 }, 0.4);
  });
  on('pump:stop', (p) => {
    const key = `${p.mpd}:${p.side}`, h = hums.get(key); if (h) { h.stop(); hums.delete(key); }
    const auto = /auto|full|shut|target|preset|limit/i.test(String(p.reason || ''));
    E.play(auto ? 'shutoffClick' : 'nozzleClick', { pos: dispPos(p), gain: auto ? 1 : 0.6 });
    if (auto) ctx.caption?.('Click — automatic shut-off', '♪');
  });
  on('pump:hangup', (p) => { const pos = dispPos(p); E.play('hoseDrag', { pos, gain: 0.5 }); E.play('nozzleClick', { pos, when: E.now() + 0.5 }); });
  on('receipt:print', (p) => E.play('receiptPrinter', { pos: dispPos(p) || (p.isPlayer ? null : undefined), gain: 0.8 }));
  on('helmet:cleaned', (p) => E.play('washSpray', { pos: dispPos(p), gain: 0.25, duration: 0.7 }));
  on('density:check', () => E.play('kioskBeep', { gain: 0.4 }));
  on('ui:beep', (p) => E.play('kioskBeep', { pos: p.pos, gain: 0.8 }));
  on('order:placed', () => E.play('kioskBeep', { gain: 0.5 }));
  on('order:status', (p) => {
    const s = String(p.status || p.state || p.order?.status || '');
    if (/prep|making|brew/i.test(s)) { E.play('espressoGrinder', { pos: vibeCounter }); E.play('espressoSteam', { pos: vibeCounter, when: E.now() + 3.5 }); }
    if (/ready/i.test(s)) E.play('uiChime', { pos: vibeCounter, bus: 'forecourt', gain: 0.8 });
  });
  on('ev:session', (p) => E.play('evChime', { pos: p.pos || { x: 56, y: 1.2, z: 2 } }));
  on('gate:entry', () => E.play('gateChime', { pos: { x: GATES.in.x, y: 4, z: GATES.in.gantryZ } }));
  on('gate:exit', () => E.play('gateChime', { pos: { x: GATES.out.x, y: 4, z: GATES.out.gantryZ } }));
  const washLoops = {};
  on('wash:stage', (p) => {
    const st = String(p.stage || p.name || p.state || '').toLowerCase(), pos = p.pos || autowash;
    const want = { washBrushes: /brush|scrub|wash/.test(st), washDryer: /dry|blow/.test(st), washSpray: /spray|rinse|foam|soap|pre|wax/.test(st) };
    for (const k in want) { washLoops[k] = washLoops[k] || E.loop(k, { pos, prio: 2 }); washLoops[k].set({ gain: want[k] ? 0.8 : 0, pos }, 0.6); }
  });
  on('care:stage', (p) => {
    const st = String(p.stage || p.name || '').toLowerCase();
    if (/wheel|tyre|tire|nut|wrench|rotat/.test(st) || rng() < 0.4) E.play('impactWrench', { pos: p.pos || autocare });
    if (/air|pressure|inflat/.test(st)) compressorOn = true;
  });
  on('traffic:horn', (p) => {
    const k = String(p.kind || p.type || '').toLowerCase();
    const name = /moto|scoot|bike/.test(k) ? 'hornMoto' : /bus|truck|tanker|coaster/.test(k) ? 'hornBus' : /rick|ching/.test(k) ? 'hornRickshaw' : 'hornCar';
    const pos = p.pos ? { x: p.pos.x, y: 1, z: p.pos.z } : null; if (pos) E.play(name, { pos, prio: 1 });
  });
  on('weather:thunder', (p) => {
    const d = Math.max(200, p.dist || 2000), near = d < 1800, inside = !!indoorZone(L.x, L.z);
    const freq = Math.max(220, Math.min(9000, 9e6 / (d * d / 100 + 1000)));
    E.play(near ? 'thunderNear' : 'thunderFar', { bus: 'ambience', gain: Math.max(0.25, Math.min(1, 1600 / d)) * (inside ? 0.6 : 1), filter: { freq: inside ? Math.min(freq, 500) : freq } });
    if (near && ctx.settings.captions) ctx.caption?.('Thunder', '♪');
  });

  // ------------------------------------------------ vehicles with Doppler
  const vehLoops = new Map(); // vehicle -> {h, last:{x,z}, vel}
  const engineFor = (type = '') => { const s = String(type).toLowerCase(); if (/bicycle|donkey|escoot|cycle$/.test(s)) return null; if (/moto|scooter/.test(s)) return 'engineMoto'; if (/rickshaw|ching/.test(s)) return 'engineRickshaw'; if (/bus|truck|tanker|minibus|coaster|ambulance/.test(s)) return 'engineDiesel'; return 'engineCar'; };
  function vehicles(dt) {
    const list = ctx.services.traffic?.vehicles; if (!Array.isArray(list)) return false;
    const near = [];
    for (const v of list) { const p = v?.root?.position; if (!p) continue; const d = Math.hypot(p.x - L.x, p.z - L.z); if (d < 70) near.push([d, v]); }
    near.sort((a, b) => a[0] - b[0]); const keep = new Set(near.slice(0, ctx.tier?.id === 'low' ? 3 : 5).map((a) => a[1]));
    for (const [v, o] of vehLoops) if (!keep.has(v)) { o.h.stop(); vehLoops.delete(v); }
    for (const v of keep) {
      const p = v.root.position; let o = vehLoops.get(v);
      if (!o) { const name = engineFor(v.type || v.kind); if (!name) continue; o = { h: E.loop(name, { pos: p, prio: 2 }), last: { x: p.x, z: p.z }, vel: { x: 0, y: 0, z: 0 } }; vehLoops.set(v, o); }
      if (dt > 0) { o.vel.x = o.vel.x * 0.5 + 0.5 * (p.x - o.last.x) / dt; o.vel.z = o.vel.z * 0.5 + 0.5 * (p.z - o.last.z) / dt; }
      o.last.x = p.x; o.last.z = p.z;
      const sp = Number.isFinite(v.speed) ? Math.abs(v.speed) : Math.hypot(o.vel.x, o.vel.z);
      const dop = dopplerFactor({ x: p.x, y: 0.6, z: p.z }, o.vel, L, E.listenerVel);
      o.h.set({ gain: (0.35 + Math.min(0.65, sp / 20)) * (ctx.settings.calm ? 0.7 : 1), rate: (0.85 + Math.min(1.1, sp / 18)) * dop, pos: { x: p.x, y: 0.6, z: p.z } }, 0.08);
    }
    return true;
  }
  // player's own vehicle (only if the vehicles module does not voice it itself)
  let ownEngine = null, ownLast = null;
  function playerVehicle(dt) {
    const V = ctx.services.vehicles; const cur = ctx.mode === 'vehicle' && !V?.hasAudio ? V?.current?.() : null;
    const p = cur?.position || cur?.root?.position;
    if (!p) { if (ownEngine) ownEngine.set({ gain: 0 }, 0.3); ownLast = null; return; }
    ownEngine = ownEngine || E.loop('engineCar', { bus: 'player' });
    const sp = ownLast && dt > 0 ? Math.hypot(p.x - ownLast.x, p.z - ownLast.z) / dt : 0; ownLast = { x: p.x, z: p.z };
    const type = String(cur.type || cur.userData?.type || '');
    ownEngine.set({ gain: 0.35, rate: 0.8 + Math.min(1.4, sp / 14) * (/moto|scoot/.test(type) ? 1.3 : 1), freq: 3000 }, 0.15);
  }

  // ------------------------------------------------ crickets (Dolbear), frogs
  function placeCrickets() {
    const n = ctx.tier?.id === 'low' ? 2 : 4; crickets = [];
    for (let i = 0; i < 40 && crickets.length < n; i++) {
      const a = rng() * Math.PI * 2, r = 6 + rng() * 20, x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r;
      if (surfaceAt(x, z) === 'grass') crickets.push({ pos: { x, y: 0.1, z }, next: E.now() + rng() * 2, phase: rng() });
    }
    cricketAt = { x: L.x, z: L.z };
  }
  function scheduleCrickets(on, temp) {
    if (!on) return;
    if (!cricketAt || Math.hypot(L.x - cricketAt.x, L.z - cricketAt.z) > 18) placeCrickets();
    const perMin = dolbearChirpsPerMin(temp); if (perMin <= 0) return;
    const period = 60 / perMin, horizon = E.now() + 0.6;
    for (const c of crickets) {
      if (c.next < E.now() - 1) c.next = E.now() + rng() * period;
      while (c.next < horizon) { E.play('cricket', { pos: c.pos, when: c.next, prio: 0, rate: 0.97 + c.phase * 0.06, gain: 0.8 }); c.next += period * (0.92 + rng() * 0.16) * (rng() < 0.08 ? 3 : 1); }
    }
  }

  // ------------------------------------------------ footsteps (per frame)
  let stepAcc = 0, stepSide = 1;
  function footsteps(dt) {
    const P = ctx.player; if (!P || ctx.mode !== 'foot' || !P.enabled) { stepAcc = 0; return; }
    const sp = Math.abs(P.speed || 0); if (sp < 0.2) { stepAcc = Math.min(stepAcc, 0.3); return; }
    const stride = sp > 3.4 ? 1.25 : 0.72; stepAcc += sp * dt;
    if (stepAcc < stride) return; stepAcc -= stride;
    const pos = P.pos || ctx.playerPos, wx = W()?.get?.().wet ?? 0;
    const wet = underRoof(pos.x, pos.z) ? 0 : wx;
    const surf = surfaceAt(pos.x, pos.z, wet);
    const name = 'step' + surf[0].toUpperCase() + surf.slice(1);
    stepSide = -stepSide;
    E.play(name, { bus: 'player', gain: (P.crouch ? 0.4 : 0.6 + Math.min(0.5, sp / 8)), rate: 0.94 + rng() * 0.12, pan: stepSide * 0.08 });
  }

  // ------------------------------------------------ 10 Hz bed update
  function update(dt) {
    t += dt;
    const w = W(); const st = w?.get?.() || { hour: 17, rain: 0, storm: 0, temp: 30, wet: 0, night: 0, sunEl: 10 };
    const inside = !!indoorZone(L.x, L.z), roofed = underRoof(L.x, L.z, L.y), calm = ctx.settings.calm ? 0.7 : 1;
    const zone = reverbZone(L.x, L.z, L.y); E.setZone(zone);
    const muffle = inside ? 900 : 20000, outdoorG = inside ? 0.25 : 1;
    // wind (driven by the same field the trees use)
    const ws = w?.wind ? w.wind.sample(L.x, L.z, w.state?.time ?? t).speed : 2;
    const height = clamp01((L.y - 2) / 40); // drone altitude: windier
    const s = ws * (1 + height * 0.8);
    mk('windRumble').set({ gain: Math.pow(clamp01((s - 2.5) / 14), 1.2) * 0.8 * outdoorG, freq: muffle }, 0.5);
    mk('windWhoosh').set({ gain: (0.08 + clamp01((s - 0.5) / 12) * 0.6) * outdoorG, rate: 0.9 + Math.min(0.3, s * 0.02), freq: Math.min(muffle, 700 + s * 180) }, 0.4);
    const C = ZONES.canopy, dCan = Math.hypot(Math.max(C.x0 - L.x, 0, L.x - C.x1), Math.max(C.z0 - L.z, 0, L.z - C.z1));
    mk('windWhistle').set({ gain: clamp01((s - 5) / 9) * 0.55 * clamp01(1 - dCan / 40) * outdoorG, freq: muffle }, 0.6);
    // leaves near the listener, by species (two strongest)
    const acc = {};
    for (const tr of getTrees(ctx)) { const d2 = (tr.x - L.x) ** 2 + (tr.z - L.z) ** 2; if (d2 > 900) continue; const k = leafRecipe(tr.species); const a = acc[k] || (acc[k] = { w: 0, x: 0, z: 0 }); const wt = 1 / (1 + d2 / 60); a.w += wt; a.x += tr.x * wt; a.z += tr.z * wt; }
    const top = Object.entries(acc).sort((a, b) => b[1].w - a[1].w).slice(0, 2).map((e) => e[0]);
    for (const k of ['leavesNeem', 'leavesGulmohar', 'leavesPeepal', 'leavesPalm', 'leavesBamboo']) {
      const a = acc[k], g = a && top.includes(k) ? Math.min(1, a.w) * (0.12 + clamp01(s / 10) * 0.7) * outdoorG : 0;
      if (g > 0 || S[k]) mk(k, { pos: a ? { x: a.x / a.w, y: 5, z: a.z / a.w } : null, prio: 1 }).set({ gain: g, pos: a ? { x: a.x / a.w, y: 5, z: a.z / a.w } : undefined }, 0.6);
    }
    // rain by location and surface
    const r = st.rain || 0, leafW = Object.values(acc).reduce((m, a) => m + a.w, 0);
    const underC = zone === 'canopy', parking = inRect(ZONES.parking, L.x, L.z);
    mk('rainCanopy').set({ gain: r * (underC ? 0.95 : inside ? 0.18 : roofed ? 0.6 : 0.08), freq: inside ? 700 : 20000 }, 0.8);
    mk('rainGround').set({ gain: r * (inside ? 0.05 : roofed ? 0.35 : 0.7), freq: inside ? 600 : 20000 }, 0.8);
    mk('rainLeaves').set({ gain: r * clamp01(leafW) * 0.6 * outdoorG }, 0.8);
    mk('rainRoof').set({ gain: r * (parking ? 0.55 : 0.12) * outdoorG }, 0.8);
    mk('rainGlass').set({ gain: r * (inside ? 0.45 : 0), freq: 3500 }, 0.8);
    const lakeP = { x: ZONES.lake.cx, y: 0.2, z: ZONES.lake.cz };
    mk('rainLake', { pos: lakeP, ref: 10 }).set({ gain: r * 0.7, pos: lakeP }, 0.8);
    // lake and waterfall
    const lakeA = Math.atan2((L.z - lakeP.z) / ZONES.lake.rz, (L.x - lakeP.x) / ZONES.lake.rx);
    mk('lakeLap', { pos: lakeEdge(lakeA) }).set({ gain: 0.6 * (1 + clamp01(s / 12)), pos: lakeEdge(lakeA) }, 0.6);
    mk('waterfall', { pos: waterfallPos() }).set({ gain: 0.55, pos: waterfallPos() }, 0.6);
    // insects
    const temp = st.temp ?? 30, day = (st.sunEl ?? 10) > 6, dry = r < 0.1;
    const nearGreen = clamp01(0.3 + leafW);
    mk('cicadas').set({ gain: day && dry ? clamp01((temp - 27) / 10) * 0.45 * nearGreen * outdoorG * calm : 0, freq: muffle }, 1.5);
    const night = (st.night ?? 0) > 0.5 || (st.sunEl ?? 10) < -4;
    scheduleCrickets(night && r < 0.3 && temp > 10 && !inside, temp);
    // frogs after rain near the lake (evening/night or while the ground is wet)
    const dLake = Math.hypot(L.x - lakeP.x, L.z - lakeP.z);
    if ((st.wet ?? 0) > 0.3 && r < 0.35 && dLake < 70 && t > frogNext) { E.play('frog', { pos: lakeEdge(rng() * Math.PI * 2), gain: 0.8 * calm, rate: 0.9 + rng() * 0.2 }); frogNext = t + 2 + rng() * 5 / (night ? 2 : 1); }
    // city bed and murmur
    const dRoad = Math.max(0, L.z - ROAD.south.z1), hourF = st.hour ?? 17, busy = hourF > 6 && hourF < 23 ? 1 : 0.45;
    const haveTraffic = Array.isArray(ctx.services.traffic?.vehicles);
    mk('trafficBed', { pos: { x: L.x, y: 1, z: -74 } }).set({ gain: busy * (haveTraffic ? 0.45 : 0.8) * calm, pos: { x: L.x, y: 1, z: -74 } }, 0.8);
    const inCafe = inRect(ZONES.vibe, L.x, L.z) || inRect(ZONES.shopStop, L.x, L.z);
    mk('cityMurmur').set({ gain: (inCafe ? 0.3 : clamp01(1 - dRoad / 90) * 0.22 * busy) * calm, freq: inCafe ? 2500 : 1800 }, 1);
    if (!haveTraffic && t > nextHorn && busy > 0.5) { const names = ['hornCar', 'hornMoto', 'hornRickshaw', 'hornCar', 'hornBus']; E.play(names[Math.floor(rng() * names.length)], { pos: { x: L.x + (rng() - 0.5) * 160, y: 1, z: -73 + (rng() - 0.5) * 8 }, prio: 0 }); nextHorn = t + (8 + rng() * 22) / calm; }
    vehicles(dt); playerVehicle(dt);
    // café life and AutoCare compressor
    if (Math.hypot(L.x - vibeCounter.x, L.z - vibeCounter.z) < 22 && t > nextCafe) { const k = rng(); E.play(k < 0.3 ? 'espressoGrinder' : k < 0.55 ? 'espressoSteam' : 'cupClink', { pos: { x: vibeCounter.x + (rng() - 0.5) * 6, y: 1, z: vibeCounter.z + (rng() - 0.5) * 3 } }); nextCafe = t + 8 + rng() * 20; }
    if (t > nextCompressor) { compressorOn = !compressorOn; nextCompressor = t + (compressorOn ? 10 + rng() * 10 : 25 + rng() * 40); }
    mk('compressor', { pos: { x: ZONES.autocare.x1 - 3, y: 1, z: ZONES.autocare.z0 + 3 } }).set({ gain: compressorOn ? 0.5 : 0 }, 0.4);
    // keep pump hums positioned (stolen slots re-acquire)
    for (const h of hums.values()) h.set({}, 0.3);
    for (const k in washLoops) washLoops[k].set({}, 0.6);
  }
  return { update, footsteps, loops: S };
}
