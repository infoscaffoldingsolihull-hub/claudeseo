// MUSIC PLAYER (R11) — schedules the pure generative composer (src/sim/music.js)
// against the AudioContext clock. Runs from a setInterval (not the render loop)
// so it keeps playing when the tab is hidden; nothing suspends on visibilitychange.
// Ducks under voice lines and presenter narration; silent inside the musalla.
import { createComposer, resolveMood, modeFor, MODES, INST_MIX, MUSIC_MASTER, MOODS, TONIC, degreeToMidi } from '../sim/music.js';
import { ZONES, inRect } from '../site/plan.js';
import { report } from '../core/guard.js';

const LOOKAHEAD = 4.0;

export function createMusic(ctx, E) {
  const M = { on: !!ctx.settings.music, mood: 'calm', mode: 'golden', comp: null, base: 0, pending: [], timer: null, preview: null };
  const params = () => {
    const w = ctx.services.weather?.get?.() || { hour: 17, rain: 0, id: 'golden' };
    const L = E.listener;
    const mood = M.preview || resolveMood(ctx.settings.musicMood, { vehicle: ctx.mode === 'vehicle', inCafe: inRect(ZONES.vibe, L.x, L.z), hour: w.hour });
    return { hour: w.hour ?? 17, rain: w.rain || 0, mood, golden: w.id === 'golden' || (w.hour > 16.5 && w.hour < 19 && (w.sunEl ?? 5) > -2) };
  };
  function emit() { ctx.bus.emit('music:state', { on: M.on, mood: M.mood, mode: M.mode, modeName: MODES[M.mode]?.name }); }
  function start() {
    if (!E.ready) return;
    M.comp = createComposer({ seed: (ctx.seed ^ Math.floor(E.now() * 1000)) >>> 0 }); // a fresh piece each time music starts
    M.base = E.now() + 0.4; M.pending = [];
    prewarm();
  }
  function prewarm() {
    const p = params(), mode = MODES[modeFor(p)], mood = MOODS[p.mood] || MOODS.calm;
    const base = TONIC + mood.oct + (p.rain > 0.25 ? 5 : 0);
    for (const inst of Object.keys(mood.inst)) for (let i = 0; i <= mode.steps.length * 2; i++) E.noteBuffer(inst, degreeToMidi(mode.steps, i, base));
  }
  function tick() {
    try {
      if (!E.ready) return;
      const now = E.now();
      // duck: voice lines, presenter narration, the musalla (quiet room), music off
      const L = E.listener; const p = params();
      const narr = !!ctx.services.exhibit?.narrating || now < E.duckUntil;
      const musalla = inRect(ZONES.musalla, L.x, L.z);
      const audition = now < (E.auditionUntil || 0);
      const target = (M.on || audition ? 1 : 0) * (narr ? 0.3 : 1) * (musalla ? 0 : 1) * MUSIC_MASTER * (p.rain > 0.25 ? 0.85 : 1);
      E.duck?.gain.setTargetAtTime(target, now, M.on || audition ? 0.15 : 0.8);
      if (p.mood !== M.mood || modeFor(p) !== M.mode) { M.mood = p.mood; M.mode = modeFor(p); emit(); }
      if (!M.on) { M.comp = null; M.pending = []; return; }
      if (!M.comp) start();
      const evs = M.comp.advance(now - M.base + LOOKAHEAD, p);
      if (evs.length) M.pending.push(...evs);
      const keep = [];
      for (const e of M.pending) {
        const when = M.base + e.t; if (when < now + 0.02) continue; // too late: skip, never pile up
        const buf = E.noteBuffer(e.inst, e.midi);
        if (!buf) { keep.push(e); continue; }
        const mix = INST_MIX[e.inst], warm = p.golden && (e.inst === 'pad' || e.inst === 'piano') ? 1.12 : 1;
        E.playNote(buf, { when, gain: e.vel * mix.gain * warm, dur: e.dur, release: mix.release, pan: e.pan });
      }
      M.pending = keep;
      E.pump();
    } catch (err) { report('audio:music', err); }
  }
  M.timer = setInterval(tick, 250);
  M.tick = tick;
  M.set = (on) => { M.on = !!on; ctx.settings.music = M.on; ctx.saveSettings?.(); if (M.on) E.ensure(); tick(); emit(); return M.on; };
  M.setMood = (m) => { if (['auto', 'calm', 'cafe', 'drive', 'night'].includes(m)) { ctx.settings.musicMood = m; ctx.saveSettings?.(); M.preview = null; tick(); emit(); } return ctx.settings.musicMood; };
  M.apply = () => { M.on = !!ctx.settings.music; M.preview = null; tick(); emit(); };
  M.dispose = () => clearInterval(M.timer);
  return M;
}
