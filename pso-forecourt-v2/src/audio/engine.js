// AUDIO ENGINE — AudioContext lifecycle, the mixer (buses, limiter, reverb zones),
// the spatial voice pool (HRTF panners, occlusion low-pass) and the buffer cache
// that renders pure recipes (src/sim/soundrecipes.js) lazily into AudioBuffers.
// Never throws: if Web Audio is unavailable everything becomes a silent no-op.
import { RECIPES, renderRecipe, renderNote, impulseResponse, REVERB_ZONES, MUSIC_SR } from '../sim/soundrecipes.js';
import { occlusion } from './mixmath.js';
import { report } from '../core/guard.js';

export const BUSES = ['music', 'ambience', 'nature', 'animals', 'forecourt', 'city', 'player', 'ui', 'voice'];
const SEND = { ambience: 0.6, nature: 0.8, animals: 0.9, forecourt: 1, city: 0.5, player: 1, voice: 0.8 };
const MAX_SPATIAL = 24;
const RENDER_BUDGET_MS = 18; // per scheduler tick / frame
const NOTE_CACHE_MAX = 140;

export function createEngine(ctx) {
  const E = {
    ac: null, ready: false, buses: {}, master: null, limiter: null, analyser: null,
    cache: new Map(), noteCache: new Map(), pending: new Set(), renderQueue: [], spent: 0, spentAt: 0,
    slots: [], loops: new Set(), listener: { x: 0, y: 1.6, z: 0 }, zone: 'open', duckUntil: 0, stats: { played: 0, culled: 0, stolen: 0, renders: 0 },
  };
  const now = () => (E.ac ? E.ac.currentTime : 0);
  const vr = ctx.rng('audio-variation');
  const perf = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // ------------------------------------------------ lifecycle
  E.ensure = function ensure() {
    try {
      if (E.ac) { if (E.ac.state === 'suspended') E.ac.resume().catch(() => {}); return E.ready; }
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return false;
      E.ac = new AC({ latencyHint: 'balanced' });
      build();
      E.ready = true;
      if (E.ac.state === 'suspended') E.ac.resume().catch(() => {});
      ctx.bus.emit('audio:ready', { sampleRate: E.ac.sampleRate });
      return true;
    } catch (e) { report('audio:init', e); E.ac = null; E.ready = false; return false; }
  };
  function build() {
    const ac = E.ac;
    E.master = ac.createGain();
    E.limiter = ac.createDynamicsCompressor();
    E.limiter.threshold.value = -6; E.limiter.knee.value = 2; E.limiter.ratio.value = 20; E.limiter.attack.value = 0.003; E.limiter.release.value = 0.25;
    E.post = ac.createGain(); E.post.gain.value = 0.9; // headroom after the limiter: peak below -1 dBFS
    E.analyser = ac.createAnalyser(); E.analyser.fftSize = 2048; E.analyser.smoothingTimeConstant = 0.6;
    E.master.connect(E.limiter); E.limiter.connect(E.post); E.post.connect(E.analyser); E.analyser.connect(ac.destination);
    // reverb: two convolvers cross-faded when the listener changes zone
    E.revIn = ac.createGain();
    E.rev = [0, 1].map(() => { const c = ac.createConvolver(); const g = ac.createGain(); g.gain.value = 0; E.revIn.connect(c); c.connect(g); g.connect(E.master); return { c, g, kind: null }; });
    E.revActive = 0;
    for (const id of BUSES) {
      const g = ac.createGain();
      let out = g;
      if (id === 'music') { E.duck = ac.createGain(); g.connect(E.duck); out = E.duck; }
      out.connect(E.master);
      const b = { id, input: g, send: null };
      if (SEND[id]) { b.send = ac.createGain(); b.send.gain.value = SEND[id]; g.connect(b.send); b.send.connect(E.revIn); }
      E.buses[id] = b;
    }
    E.applyVolumes();
    E.setZone('open', true);
  }
  E.applyVolumes = function applyVolumes() {
    if (!E.ready) return;
    const v = ctx.settings.vol || {}, t = now();
    const calm = ctx.settings.calm ? 0.6 : 1;
    E.master.gain.setTargetAtTime((v.master ?? 0.9) * calm, t, 0.08);
    for (const id of BUSES) {
      let g = v[id] ?? (id === 'player' ? v.ambience ?? 0.8 : 0.8);
      if (ctx.settings.calm && (id === 'city' || id === 'forecourt')) g *= 0.7;
      E.buses[id].input.gain.setTargetAtTime(g, t, 0.08);
    }
  };
  E.setZone = function setZone(kind, instant = false) {
    if (!E.ready || (kind === E.zone && !instant && E.rev[E.revActive].kind === kind)) return;
    E.zone = kind;
    const Z = REVERB_ZONES[kind] || REVERB_ZONES.open, t = now();
    const nextI = instant ? E.revActive : 1 - E.revActive, next = E.rev[nextI], prev = E.rev[1 - nextI];
    try {
      if (next.kind !== kind) { next.c.buffer = irBuffer(kind); next.kind = kind; }
      next.g.gain.setTargetAtTime(Z.wet * 2.2, t, 0.35);
      if (!instant) prev.g.gain.setTargetAtTime(0, t, 0.35);
      E.revActive = nextI;
    } catch (e) { report('audio:reverb', e); }
  };
  const irs = new Map();
  function irBuffer(kind) {
    if (irs.has(kind)) return irs.get(kind);
    const sr = E.ac.sampleRate, [L, R] = impulseResponse(kind, sr);
    const b = E.ac.createBuffer(2, L.length, sr); b.copyToChannel(L, 0); b.copyToChannel(R, 1);
    irs.set(kind, b); return b;
  }

  // ------------------------------------------------ buffers
  function budgetOk() { const t = perf(); if (t - E.spentAt > 40) { E.spent = 0; E.spentAt = t; } return E.spent < RENDER_BUDGET_MS; }
  function timed(fn) { const t0 = perf(); const r = fn(); E.spent += perf() - t0; E.stats.renders++; return r; }
  function toBuffer(data, sr) { const b = E.ac.createBuffer(1, data.length, sr); b.copyToChannel(data, 0); return b; }
  /** AudioBuffer for recipe variant, or null (queued) when the per-tick render budget is spent. */
  E.buffer = function buffer(name, variant = 0, force = false) {
    const key = `${name}#${variant}`; const c = E.cache.get(key);
    if (c) return c;
    if (!E.ready || !RECIPES[name]) return null;
    if (!force && !budgetOk()) { if (!E.pending.has(key)) { E.pending.add(key); E.renderQueue.push(() => E.buffer(name, variant, true)); } return null; }
    try { const { sr, data } = timed(() => renderRecipe(name, variant)); const b = toBuffer(data, sr); E.cache.set(key, b); E.pending.delete(key); return b; } catch (e) { report(`audio:render:${name}`, e); return null; }
  };
  E.noteBuffer = function noteBuffer(inst, midi, force = false) {
    const key = `${inst}:${midi}`; const c = E.noteCache.get(key);
    if (c) { E.noteCache.delete(key); E.noteCache.set(key, c); return c; } // LRU touch
    if (!E.ready) return null;
    if (!force && !budgetOk()) { if (!E.pending.has(key)) { E.pending.add(key); E.renderQueue.push(() => E.noteBuffer(inst, midi, true)); } return null; }
    try {
      const b = toBuffer(timed(() => renderNote(inst, midi)), MUSIC_SR); E.noteCache.set(key, b); E.pending.delete(key);
      while (E.noteCache.size > NOTE_CACHE_MAX) E.noteCache.delete(E.noteCache.keys().next().value);
      return b;
    } catch (e) { report(`audio:note:${inst}`, e); return null; }
  };
  /** Work through queued renders within the budget (called by the 10 Hz scheduler). */
  E.pump = function pump() {
    while (E.renderQueue.length && budgetOk()) { const f = E.renderQueue.shift(); f(); }
  };
  E.prewarm = function prewarm(names) { for (const n of names) { const key = `${n}#0`; if (!E.cache.has(key) && !E.pending.has(key)) { E.pending.add(key); E.renderQueue.push(() => E.buffer(n, 0, true)); } } };

  // ------------------------------------------------ spatial voice pool
  function panModel() { return ctx.tier?.id === 'low' ? 'equalpower' : 'HRTF'; }
  function newSlot() {
    const ac = E.ac;
    const s = { gain: ac.createGain(), filter: ac.createBiquadFilter(), panner: ac.createPanner(), src: null, busy: false, endAt: 0, prio: 0, pos: { x: 0, y: 0, z: 0 }, bus: null, loop: null, occ: 1, base: 1 };
    s.filter.type = 'lowpass'; s.filter.frequency.value = 20000; s.filter.Q.value = 0.5;
    const p = s.panner; p.panningModel = panModel(); p.distanceModel = 'inverse'; p.rolloffFactor = 1; p.maxDistance = 10000; p.refDistance = 3;
    s.gain.connect(s.filter); s.filter.connect(s.panner);
    E.slots.push(s); return s;
  }
  function dist2(p) { const dx = p.x - E.listener.x, dy = (p.y ?? 1) - E.listener.y, dz = p.z - E.listener.z; return dx * dx + dy * dy + dz * dz; }
  function acquire(prio, pos) {
    for (const s of E.slots) if (!s.busy) return s;
    if (E.slots.length < MAX_SPATIAL) return newSlot();
    // steal: lowest priority, then farthest, never a loop of higher priority
    let worst = null, wScore = Infinity; const d = dist2(pos);
    for (const s of E.slots) { const sc = s.prio * 1000 - Math.sqrt(dist2(s.pos)); if (sc < wScore) { wScore = sc; worst = s; } }
    if (!worst || worst.prio > prio || (worst.prio === prio && dist2(worst.pos) < d)) return null;
    release(worst, true); E.stats.stolen++;
    return worst;
  }
  function release(s, hard) {
    try { if (s.src) { s.src.onended = null; if (hard) s.src.stop(); s.src.disconnect(); } } catch { /* already stopped */ }
    s.src = null; s.busy = false; s.loop = null;
    try { s.panner.disconnect(); } catch { /* */ }
    s.bus = null;
  }
  function setPos(s, p, smooth) {
    s.pos.x = p.x; s.pos.y = p.y ?? 1; s.pos.z = p.z;
    const P = s.panner, t = now();
    if (P.positionX) {
      if (smooth) { P.positionX.setTargetAtTime(s.pos.x, t, 0.05); P.positionY.setTargetAtTime(s.pos.y, t, 0.05); P.positionZ.setTargetAtTime(s.pos.z, t, 0.05); }
      else { P.positionX.value = s.pos.x; P.positionY.value = s.pos.y; P.positionZ.value = s.pos.z; }
    } else P.setPosition(s.pos.x, s.pos.y, s.pos.z);
  }
  function applyOcclusion(s, smooth = true, cap = 20000) {
    const o = occlusion(E.listener, s.pos); s.occ = o.gain; const t = now();
    s.filter.frequency.setTargetAtTime(Math.min(cap, o.cutoff), t, smooth ? 0.1 : 0.001);
  }

  /**
   * Play a one-shot recipe. opts: { pos:{x,y,z}, bus, gain, rate, variant, when (ctx time), prio, offset, duration, filter:{freq} }.
   * Returns { stop(), src } or null (culled / not ready).
   */
  E.play = function play(name, opts = {}) {
    if (!E.ready) return null;
    const r = RECIPES[name]; if (!r) return null;
    const pos = opts.pos;
    if (pos && r.range && Math.sqrt(dist2(pos)) > r.range * (opts.rangeMul || 1)) { E.stats.culled++; return null; }
    const variant = opts.variant ?? Math.floor(vr() * r.vars);
    const buf = E.buffer(name, variant) || (variant ? E.buffer(name, 0) : null); if (!buf) return null;
    const ac = E.ac, src = ac.createBufferSource(); src.buffer = buf; src.playbackRate.value = opts.rate ?? 1;
    const bus = E.buses[opts.bus || r.bus] || E.buses.ambience;
    const when = Math.max(now(), opts.when ?? 0), g = (opts.gain ?? 1) * r.gain;
    E.stats.played++;
    if (pos) {
      const s = acquire(opts.prio ?? 1, pos); if (!s) { E.stats.culled++; return null; }
      s.busy = true; s.prio = opts.prio ?? 1; s.src = src; s.endAt = when + buf.duration / (opts.rate ?? 1);
      s.panner.refDistance = opts.ref ?? r.ref; s.panner.panningModel = panModel();
      setPos(s, pos, false); applyOcclusion(s, false);
      s.gain.gain.cancelScheduledValues(0); s.gain.gain.value = g * s.occ; s.base = g;
      s.panner.connect(bus.input); s.bus = bus;
      if (opts.filter) s.filter.frequency.value = Math.min(s.filter.frequency.value, opts.filter.freq);
      src.connect(s.gain);
      src.onended = () => { if (s.src === src) release(s, false); };
      src.start(when, opts.offset || 0, opts.duration);
      return { src, slot: s, stop: (fade = 0.05) => { try { s.gain.gain.setTargetAtTime(0, now(), fade); src.stop(now() + fade * 5); } catch { /* */ } } };
    }
    const gn = ac.createGain(); gn.gain.value = g; let tail = gn;
    if (opts.filter) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.filter.freq; gn.connect(f); tail = f; }
    if (opts.pan) { const p = ac.createStereoPanner(); p.pan.value = opts.pan; tail.connect(p); tail = p; }
    tail.connect(bus.input); src.connect(gn);
    if (opts.duration) { gn.gain.setValueAtTime(g, when + Math.max(0, opts.duration - 0.12)); gn.gain.linearRampToValueAtTime(0, when + opts.duration); }
    src.onended = () => { try { gn.disconnect(); tail.disconnect(); } catch { /* */ } };
    src.start(when, opts.offset || 0, opts.duration);
    return { src, gain: gn, stop: (fade = 0.05) => { try { gn.gain.setTargetAtTime(0, now(), fade); src.stop(now() + fade * 5); } catch { /* */ } } };
  };

  /** Play a music note buffer (non-spatial) with the shared gain envelope. */
  E.playNote = function playNote(buf, { when, gain, dur, release, pan = 0 }) {
    if (!E.ready || !buf) return false;
    const ac = E.ac, src = ac.createBufferSource(); src.buffer = buf;
    const g = ac.createGain(), p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    const end = Math.min(buf.duration, dur + release);
    g.gain.setValueAtTime(gain, when);
    if (dur < buf.duration) { g.gain.setValueAtTime(gain, when + dur); g.gain.linearRampToValueAtTime(0, when + end); }
    src.connect(g); g.connect(p); p.connect(E.buses.music.input);
    src.onended = () => { try { g.disconnect(); p.disconnect(); } catch { /* */ } };
    src.start(when, 0, end + 0.01);
    return true;
  };

  /**
   * Persistent loop with live gain/rate/position/filter. Starts the source only while
   * audible (saves CPU); spatial loops hold a pooled slot while playing.
   */
  E.loop = function loop(name, { bus, pos = null, prio = 2, ref, filterType = 'lowpass' } = {}) {
    const r = RECIPES[name];
    const h = { name, gain: 0, rate: 1, freq: 20000, pos: pos ? { ...pos } : null, src: null, gn: null, f: null, slot: null, playing: false, silentFor: 0 };
    function start() {
      const buf = E.buffer(name, 0); if (!buf) return false;
      const ac = E.ac, src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = h.rate;
      const busN = E.buses[bus || r.bus] || E.buses.ambience;
      if (h.pos) {
        const s = acquire(prio, h.pos); if (!s) return false;
        s.busy = true; s.prio = prio; s.src = src; s.loop = h; s.panner.refDistance = ref ?? r.ref; s.panner.panningModel = panModel();
        setPos(s, h.pos, false); applyOcclusion(s, false, h.freq); s.gain.gain.value = 0; s.panner.connect(busN.input); s.bus = busN;
        src.connect(s.gain); h.slot = s; h.gn = s.gain; h.f = s.filter;
      } else {
        h.gn = ac.createGain(); h.gn.gain.value = 0; h.f = ac.createBiquadFilter(); h.f.type = filterType; h.f.frequency.value = h.freq;
        src.connect(h.gn); h.gn.connect(h.f); h.f.connect(busN.input);
      }
      src.start(now(), vr() * buf.duration); // random phase
      h.src = src; h.playing = true; return true;
    }
    function stop() {
      if (!h.playing) return;
      try { h.src.stop(); h.src.disconnect(); } catch { /* */ }
      if (h.slot) { if (h.slot.src === h.src) release(h.slot, false); h.slot = null; } else { try { h.gn.disconnect(); h.f.disconnect(); } catch { /* */ } }
      h.src = null; h.playing = false;
    }
    /** set({gain, rate, pos, freq}, timeConstant) */
    h.set = function set(o = {}, tc = 0.3) {
      if (!E.ready) return;
      if (o.gain !== undefined) h.gain = o.gain;
      if (o.rate !== undefined) h.rate = o.rate;
      if (o.freq !== undefined) h.freq = o.freq;
      if (o.pos) { h.pos = h.pos || { x: 0, y: 1, z: 0 }; h.pos.x = o.pos.x; h.pos.y = o.pos.y ?? 1; h.pos.z = o.pos.z; }
      const audible = h.gain > 0.0015 && (!h.pos || Math.sqrt(dist2(h.pos)) < (r.range || 80) * 1.2);
      if (!h.playing) { if (!audible || !start()) return; }
      if (h.slot && h.slot.src !== h.src) { h.playing = false; h.slot = null; return; } // slot was stolen
      const t = now();
      if (!audible) { h.silentFor += 1; if (h.silentFor > 15) { stop(); return; } } else h.silentFor = 0;
      if (h.slot && h.pos) { setPos(h.slot, h.pos, true); applyOcclusion(h.slot, true, h.freq); } else h.f.frequency.setTargetAtTime(h.freq, t, tc);
      const occ = h.slot ? h.slot.occ : 1;
      h.gn.gain.setTargetAtTime(h.gain * r.gain * occ, t, tc);
      h.src.playbackRate.setTargetAtTime(h.rate, t, Math.min(tc, 0.15));
    };
    h.stop = () => { if (h.gn && h.playing) { try { h.gn.gain.setTargetAtTime(0, now(), 0.15); } catch { /* */ } } setTimeout(stop, 700); E.loops.delete(h); };
    E.loops.add(h);
    return h;
  };

  // ------------------------------------------------ listener
  const fwd = new ctx.THREE.Vector3(), up = new ctx.THREE.Vector3(), lastL = { x: 0, y: 0, z: 0 };
  E.listenerVel = { x: 0, y: 0, z: 0 };
  E.updateListener = function updateListener(dt) {
    const cam = ctx.camera; if (!cam) return;
    const p = cam.position; E.listener.x = p.x; E.listener.y = p.y; E.listener.z = p.z;
    if (dt > 0) { E.listenerVel.x = (p.x - lastL.x) / dt; E.listenerVel.y = (p.y - lastL.y) / dt; E.listenerVel.z = (p.z - lastL.z) / dt; }
    lastL.x = p.x; lastL.y = p.y; lastL.z = p.z;
    if (!E.ready) return;
    cam.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const L = E.ac.listener;
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z; L.upX.value = up.x; L.upY.value = up.y; L.upZ.value = up.z;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  };
  /** Re-evaluate occlusion of active one-shots (listener moved through a door). */
  E.updateOcclusion = function updateOcclusion() {
    if (!E.ready) return;
    for (const s of E.slots) if (s.busy && !s.loop) { const before = s.occ; applyOcclusion(s); if (before !== s.occ) s.gain.gain.setTargetAtTime(s.base * s.occ, now(), 0.1); }
  };
  E.activeSpatial = () => E.slots.filter((s) => s.busy).length;
  E.now = now;
  return E;
}
