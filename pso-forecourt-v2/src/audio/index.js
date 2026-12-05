// AUDIO (C10, WS12: R9 ambience, R10 birds, R11 music, R17 animal sounds).
// Everything is procedural Web Audio synthesis rendered from the pure recipes in
// src/sim/soundrecipes.js and the composer in src/sim/music.js. The AudioContext is
// created on the first user gesture (input:any / input:click / game:start); if Web
// Audio is unavailable every call is a silent no-op. Never synthesises or plays
// the adhan, Quranic recitation or any religious audio.
import { createEngine, BUSES } from './engine.js';
import { createAmbience } from './ambience.js';
import { createWildlife } from './wildlife.js';
import { createMusic } from './musicplayer.js';
import { installSoundTest } from './soundtest.js';
import { RECIPES } from '../sim/soundrecipes.js';

const PREWARM = ['windWhoosh', 'windRumble', 'nozzleClick', 'shutoffClick', 'kioskBeep', 'stepPavers', 'stepAsphalt', 'stepGrass', 'stepTile', 'trafficNear', 'trafficFar', 'cityDistant', 'cityMurmur', 'lakeLap', 'waterfall', 'koel', 'cuckoo', 'bulbul', 'sparrow', 'pumpHum', 'cricket', 'cicadas', 'rainGround', 'rainCanopy'];

export async function installAudio(ctx) {
  const E = createEngine(ctx);
  const amb = createAmbience(ctx, E);
  const wild = createWildlife(ctx, E);
  const music = createMusic(ctx, E);

  // public API (merged into ctx.services.audio by the boot loader; `ctx`/`ready` are refreshed on start)
  const api = {
    ctx: null, ready: false, buses: E.buses, engine: E,
    /** play(name, {pos, bus, gain, rate, when}) — name is any recipe id (see RECIPES); returns a handle or null. */
    play(name, opts = {}) { try { if (!E.ready) E.ensure(); return E.play(name, opts); } catch { return null; } },
    loop(name, opts) { return E.loop(name, opts); },
    /** voice(text, {speaker, pos, female}) — always captions; a soft wordless murmur stands in for speech. */
    voice(text, { speaker = '', pos = null, female = false, secs } = {}) {
      ctx.caption?.(text, speaker);
      const dur = Math.max(0.8, Math.min(3.1, String(text).length * 0.055));
      try {
        if (!E.ready) return;
        E.duckUntil = Math.max(E.duckUntil, E.now() + (secs || dur) + 0.6); music.tick();
        E.play('babble', { pos, bus: 'voice', duration: dur, rate: female ? 1.22 : 0.96, gain: 0.9 });
      } catch { /* never throw from a caption */ }
    },
    music: {
      set: (on) => music.set(typeof on === 'string' ? (music.setMood(on), true) : on),
      mood: (m) => music.setMood(m),
      toggle: () => music.set(!music.on),
      get on() { return music.on; },
      state: () => ({ on: music.on, mood: music.mood, mode: music.mode }),
    },
    recipes: Object.keys(RECIPES),
    stats: () => ({ ready: E.ready, state: E.ac?.state || 'none', spatial: E.activeSpatial?.() || 0, loops: E.loops.size, cached: E.cache.size, notes: E.noteCache.size, ...E.stats, zone: E.zone }),
  };

  function start() {
    if (E.ready && E.ac.state === 'running') return;
    if (!E.ensure()) return;
    const svc = ctx.services.audio || api; svc.ctx = E.ac; svc.ready = true;
    api.ctx = E.ac; api.ready = true;
    E.prewarm(PREWARM);
    music.tick();
  }
  for (const ev of ['input:any', 'input:click', 'game:start']) ctx.bus.on(ev, start);
  if (typeof document !== 'undefined') document.addEventListener('pointerdown', start, { once: false, passive: true });

  ctx.act.on('audioVolumes', () => { E.applyVolumes(); ctx.saveSettings?.(); });
  ctx.bus.on('a11y:change', () => E.applyVolumes());
  ctx.act.on('music', () => {
    start();
    const on = music.set(!music.on);
    ctx.toast?.(on ? '♪ Music <b>on</b> — press <b>U</b> to turn it off' : 'Music <b>off</b> — press <b>U</b> to turn it on', '', 2.5);
  });
  ctx.act.on('musicApply', () => { start(); music.apply(); });
  installSoundTest(ctx, E, music);

  // per frame: listener follows the camera, footsteps
  ctx.addSystem('audio:listener', (dt) => { E.updateListener(dt); if (E.ready) amb.footsteps(dt); }, { order: 50 });
  // 10 Hz scheduler: ambience beds, birds, animals, occlusion, render queue
  ctx.addSystem('audio:scheduler', (dt) => {
    if (!E.ready) return;
    amb.update(dt); wild.update(dt); E.updateOcclusion(); E.pump();
  }, { hz: 10 });

  return api;
}
export { BUSES };
