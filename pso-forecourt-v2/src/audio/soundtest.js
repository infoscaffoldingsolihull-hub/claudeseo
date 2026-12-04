// SOUND TEST panel (Options → Audio → Sound Test): audition every bird, animal,
// weather, ambience, forecourt and music element, with a live spectrogram.
import { RECIPES, INSTRUMENTS } from '../sim/soundrecipes.js';
import { MODES, modeFor, degreeToMidi, INST_MIX, TONIC } from '../sim/music.js';

const GROUPS = [
  ['bird', 'Birds (R10)'], ['animal', 'Animals — breed-specific (R17)'], ['weather', 'Weather and nature (R9)'],
  ['ambience', 'Water and city'], ['forecourt', 'Forecourt, AutoWash, AutoCare, VIBE'], ['player', 'Footsteps by surface'], ['ui', 'Interface'], ['voice', 'Voice'],
];

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v); }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}

export function installSoundTest(ctx, E, music) {
  let raf = 0, active = [];
  const stopAll = () => { for (const h of active) h?.stop?.(0.05); active = []; };
  function playRecipe(name) {
    E.ensure(); if (!E.ready) { ctx.toast('Audio is not available in this browser.', 'warn'); return; }
    const r = RECIPES[name];
    const h = E.play(name, { bus: r.bus, gain: 1, duration: r.loop ? 5 : undefined }) || (E.pump(), E.play(name, { bus: r.bus, duration: r.loop ? 5 : undefined }));
    if (h) active.push(h); else ctx.toast('Preparing that sound… press Play again in a moment.', '', 2);
    if (r.cat === 'bird' || r.cat === 'animal') ctx.caption(r.label, '♪');
  }
  function playInstrument(inst) {
    E.ensure(); if (!E.ready) return;
    const w = ctx.services.weather?.get?.() || { hour: 17 }; const mode = MODES[modeFor(w)];
    const now = E.now() + 0.1, seqIdx = inst === 'pad' || inst === 'tanpura' ? [0, 4] : [0, 1, 2, 4, 3, 2, 1, 0];
    let t = 0, ok = true;
    for (const i of seqIdx) {
      const midi = inst.startsWith('drum') || inst === 'shaker' ? 0 : degreeToMidi(mode.steps, i, inst === 'tanpura' ? TONIC : TONIC + 12);
      const buf = E.noteBuffer(inst, midi, true); if (!buf) { ok = false; break; }
      const d = inst === 'pad' ? 4 : inst === 'tanpura' ? 1.4 : 0.55;
      E.playNote(buf, { when: now + t, gain: 0.9 * INST_MIX[inst].gain / 0.3, dur: d, release: INST_MIX[inst].release, pan: 0 });
      t += d;
    }
    // the music bus may be ducked to zero when music is off: lift it for the audition
    if (ok) { E.auditionUntil = now + t + 2.5; music.tick(); }
  }
  ctx.panels.register('soundtest', {
    title: 'Sound Test', cls: 'soundtest',
    render(body) {
      E.ensure();
      const cv = el('canvas', { width: 560, height: 120, 'aria-label': 'Live spectrogram', style: 'width:100%;height:120px;background:#05080d;border-radius:6px;display:block' });
      body.append(el('p', { class: 'small' }, 'Every sound is synthesised live in your browser (no recordings). Frequency ranges are approximate; see docs/AUDIO_DESIGN.md. No religious audio is ever played.'), cv);
      const bar = el('div', { class: 'row' },
        el('button', { class: 'btn', onclick: () => { stopAll(); E.duck && music.tick(); } }, 'Stop all'),
        el('button', { class: 'btn', onclick: () => { ctx.act('music'); } }, 'Music on/off (U)'));
      body.append(bar);
      // music moods and instruments
      const mus = el('div');
      mus.append(el('h3', {}, 'Music (R11)'));
      const moods = el('div', { class: 'row' }, el('label', {}, 'Mood'));
      for (const m of ['auto', 'calm', 'cafe', 'drive', 'night']) moods.append(el('button', { class: 'btn', onclick: () => { music.setMood(m); if (!music.on) music.set(true); ctx.toast(`Music mood: <b>${m}</b>`, '', 2); } }, m[0].toUpperCase() + m.slice(1)));
      mus.append(moods);
      for (const inst of Object.keys(INSTRUMENTS)) mus.append(el('div', { class: 'row' }, el('label', {}, INSTRUMENTS[inst].label), el('button', { class: 'btn', 'aria-label': `Play ${INSTRUMENTS[inst].label}`, onclick: () => playInstrument(inst) }, '▶ Play')));
      body.append(mus);
      for (const [cat, title] of GROUPS) {
        const names = Object.keys(RECIPES).filter((n) => RECIPES[n].cat === cat); if (!names.length) continue;
        const sec = el('div'); sec.append(el('h3', {}, title));
        for (const n of names) {
          const r = RECIPES[n];
          const lab = el('label', { title: r.info || '' }, r.label, r.band ? el('span', { class: 'small', style: 'opacity:.7' }, `  ${r.band[0] >= 1000 ? (r.band[0] / 1000).toFixed(1) + ' k' : r.band[0]}–${(r.band[1] / 1000).toFixed(1)} kHz`) : null);
          sec.append(el('div', { class: 'row' }, lab, el('button', { class: 'btn', 'aria-label': `Play ${r.label}`, onclick: () => playRecipe(n) }, '▶ Play')));
        }
        body.append(sec);
      }
      // live spectrogram (scrolling) from the master analyser
      const g = cv.getContext('2d'); const bins = new Uint8Array(1024);
      const draw = () => {
        raf = requestAnimationFrame(draw);
        if (!E.analyser) return;
        E.analyser.getByteFrequencyData(bins);
        g.drawImage(cv, -2, 0);
        const H = cv.height, nyq = E.ac.sampleRate / 2, maxBin = Math.min(bins.length, Math.floor(10000 / nyq * bins.length));
        for (let y = 0; y < H; y++) {
          const b = Math.floor(Math.pow(1 - y / H, 1.6) * maxBin); const v = bins[b] / 255;
          g.fillStyle = `rgb(${Math.floor(255 * Math.min(1, v * 1.6))},${Math.floor(255 * v * v)},${Math.floor(120 + 135 * v * (1 - v))})`;
          g.fillRect(cv.width - 2, y, 2, 1);
        }
      };
      cancelAnimationFrame(raf); draw();
    },
    onClose() { cancelAnimationFrame(raf); raf = 0; },
  });
  ctx.act.on('soundTest', () => { E.ensure(); ctx.panels.open('soundtest'); });
}
