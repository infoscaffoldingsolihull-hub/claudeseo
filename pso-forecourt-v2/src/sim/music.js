// GENERATIVE MUSIC — pure music theory and a seeded composer. No DOM, no Web Audio.
// Modal / pentatonic pitch sets with raga-INSPIRED colours chosen by time of day
// (these are colours, never claimed as authentic ragas), a free tempo that drifts
// between 50 and 70 bpm, long sparse phrases from a seeded Markov melody, a
// tanpura-like drone, a soft pad and optional light percussion. The composer
// streams events forever without a loop: every phrase is drawn fresh.
import { mulberry32, hashStr } from '../core/rng.js';

/** Pitch sets (semitones above the tonic). `stable` = degrees a phrase may rest on. */
export const MODES = {
  dawn: { name: 'Dawn — Bhairav-inspired colour (flat 2nd and 6th)', steps: [0, 1, 4, 5, 7, 8, 11], stable: [0, 7, 4] },
  morning: { name: 'Morning — Bhupali-like major pentatonic', steps: [0, 2, 4, 7, 9], stable: [0, 7, 4] },
  day: { name: 'Afternoon — Khamaj-like (flat 7th)', steps: [0, 2, 4, 5, 7, 9, 10], stable: [0, 7, 4] },
  golden: { name: 'Golden hour — Yaman-inspired (raised 4th), warm', steps: [0, 2, 4, 6, 7, 9, 11], stable: [0, 7, 4] },
  evening: { name: 'Evening — Bageshree-like (minor 3rd, major 6th)', steps: [0, 2, 3, 5, 7, 9, 10], stable: [0, 5, 7] },
  night: { name: 'Late night — Malkauns-like pentatonic', steps: [0, 3, 5, 8, 10], stable: [0, 5, 3] },
  rain: { name: 'Rain — Megh-like pentatonic', steps: [0, 2, 5, 7, 10], stable: [0, 7, 5] },
};
export const TONIC = 50; // D3: drone; melody sits an octave above

/** Pick the pitch set from the hour (0–24) and weather. */
export function modeFor({ hour = 12, rain = 0 } = {}) {
  if (rain > 0.25) return 'rain';
  const h = ((hour % 24) + 24) % 24;
  if (h >= 4.5 && h < 7) return 'dawn';
  if (h >= 7 && h < 11) return 'morning';
  if (h >= 11 && h < 16.5) return 'day';
  if (h >= 16.5 && h < 19) return 'golden';
  if (h >= 19 && h < 23) return 'evening';
  return 'night';
}
/** Resolve the 'auto' mood setting from where the player is and the time. */
export function resolveMood(setting, { vehicle = false, inCafe = false, hour = 12 } = {}) {
  if (setting && setting !== 'auto') return setting;
  if (vehicle) return 'drive';
  if (inCafe) return 'cafe';
  const h = ((hour % 24) + 24) % 24;
  return h >= 20 || h < 5 ? 'night' : 'calm';
}
/** Instrument weights, density and register per mood. */
export const MOODS = {
  calm: { inst: { flute: 0.35, piano: 0.35, handpan: 0.15, rabab: 0.15 }, rest: [3, 8], perc: 0, padGain: 0.55, oct: 12 },
  cafe: { inst: { piano: 0.35, rabab: 0.35, handpan: 0.2, flute: 0.1 }, rest: [2, 5], perc: 1, padGain: 0.4, oct: 12 },
  drive: { inst: { rabab: 0.4, piano: 0.3, flute: 0.2, handpan: 0.1 }, rest: [2, 5], perc: 0.6, padGain: 0.45, oct: 12 },
  night: { inst: { piano: 0.45, flute: 0.35, handpan: 0.2 }, rest: [4, 10], perc: 0, padGain: 0.6, oct: 0 },
};
/** Per-instrument mix gain, stereo position and the release (s) applied after a note's duration. */
export const INST_MIX = {
  piano: { gain: 0.34, pan: -0.25, release: 1.2 },
  flute: { gain: 0.3, pan: 0.2, release: 0.5 },
  pad: { gain: 0.16, pan: 0, release: 3 },
  tanpura: { gain: 0.14, pan: 0, release: 1.5 },
  rabab: { gain: 0.3, pan: 0.3, release: 0.4 },
  handpan: { gain: 0.26, pan: -0.35, release: 1.5 },
  drumLo: { gain: 0.22, pan: 0.1, release: 0.1 },
  drumHi: { gain: 0.14, pan: 0.15, release: 0.05 },
  shaker: { gain: 0.08, pan: 0.4, release: 0.05 },
};
export const MUSIC_MASTER = 0.9;

function weighted(rng, w) { let s = 0; for (const k in w) s += w[k]; let r = rng() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; }

/** Markov step over scale-degree indices: mostly steps, some skips, rare leaps, gravity to the centre. */
export function markovStep(rng, idx, lo, hi, centre) {
  const r = rng(); let d;
  if (r < 0.5) d = rng() < 0.5 ? -1 : 1;
  else if (r < 0.75) d = rng() < 0.5 ? -2 : 2;
  else if (r < 0.82) d = 0;
  else d = (rng() < 0.5 ? -1 : 1) * (3 + Math.floor(rng() * 2));
  if (rng() < 0.3) d += Math.sign(centre - idx); // gravity
  return Math.max(lo, Math.min(hi, idx + d));
}
/** Map a scale-degree index (can exceed one octave) to MIDI. */
export function degreeToMidi(steps, idx, base) { const n = steps.length; const o = Math.floor(idx / n); return base + 12 * o + steps[((idx % n) + n) % n]; }

const RHYTHMS = [0.5, 1, 1, 1, 1.5, 2, 2, 3];

/**
 * Streaming composer. params(t) is read at each phrase: { hour, rain, mood, golden }.
 * advance(until) returns the events with start time < until, each:
 *   { t, inst, midi, vel (0..1), dur (s), pan, phrase }
 */
export function createComposer({ seed = 1 } = {}) {
  const rng = mulberry32((hashStr('music') ^ seed) >>> 0);
  const st = { bpm: 58, tMel: 1.5, tDrone: 0, tPad: 0, tPerc: 4, phrase: 0, last: null, lastIdx: 7, modeId: null, mood: 'calm', events: [] };
  const queue = [];
  const push = (e) => queue.push(e);

  function phrase(p) {
    const mood = MOODS[p.mood] || MOODS.calm, mode = MODES[modeFor(p)]; st.modeId = modeFor(p); st.mood = p.mood;
    st.bpm = Math.max(50, Math.min(70, st.bpm + (rng() - 0.5) * 4));
    const beat = 60 / st.bpm, n = mode.steps.length;
    const inst = weighted(rng, mood.inst);
    // register: melody around the octave above the tonic (night lower, rain lighter = higher)
    const base = TONIC + mood.oct + (p.rain > 0.25 ? 5 : 0) + (inst === 'flute' ? 0 : inst === 'handpan' ? -0 : 0);
    const lo = 0, hi = n * 2, centre = Math.round(n * (p.mood === 'night' ? 0.8 : 1.1));
    let len = 3 + Math.floor(rng() * 6); if (p.rain > 0.25) len = Math.max(3, len - 2);
    // call-and-response: sometimes reuse the previous phrase's rhythm, transposed
    const reuse = st.last && rng() < 0.3 ? st.last.rhythm : null;
    let idx = st.lastIdx, t = st.tMel; const rhythm = [];
    for (let i = 0; i < len; i++) {
      idx = markovStep(rng, idx, lo, hi, centre);
      let dBeats = reuse ? reuse[i % reuse.length] : RHYTHMS[Math.floor(rng() * RHYTHMS.length)];
      if (i === len - 1) { // cadence: long note on a stable degree
        const stable = mode.stable[Math.floor(rng() * mode.stable.length)];
        const si = mode.steps.indexOf(stable); const oct = Math.floor(idx / n); idx = Math.max(lo, Math.min(hi, oct * n + si));
        dBeats = 3 + Math.floor(rng() * 2);
      }
      rhythm.push(dBeats);
      const dur = dBeats * beat * (inst === 'flute' ? 1 : 0.95);
      const vel = 0.55 + 0.3 * Math.sin(Math.PI * (i + 0.5) / len) + (rng() - 0.5) * 0.1;
      push({ t, inst, midi: degreeToMidi(mode.steps, idx, base), vel: Math.max(0.2, Math.min(1, vel * (p.rain > 0.25 ? 0.8 : 1))), dur, pan: INST_MIX[inst].pan + (rng() - 0.5) * 0.2, phrase: st.phrase });
      // piano / handpan sometimes add a soft fifth or octave below at the cadence
      if (i === len - 1 && (inst === 'piano' || inst === 'handpan') && rng() < 0.6) push({ t: t + 0.03, inst, midi: degreeToMidi(mode.steps, idx, base) - 12, vel: 0.4, dur, pan: INST_MIX[inst].pan, phrase: st.phrase });
      t += dBeats * beat * (0.92 + rng() * 0.16); // free, breathing time
    }
    st.last = { rhythm }; st.lastIdx = idx; st.phrase++;
    const rest = mood.rest[0] + rng() * (mood.rest[1] - mood.rest[0]) + (p.rain > 0.25 ? 1.5 : 0);
    st.tMel = t + rest * beat;
  }
  function drone(p) {
    // tanpura-like cycle: Pa(or Ma) – Sa – Sa – Sa(low), ~1.3 s apart, then a breath
    const mode = MODES[modeFor(p)], fifth = mode.steps.includes(7) ? 7 : 5;
    const notes = [TONIC + fifth - 12, TONIC, TONIC, TONIC - 12]; let t = st.tDrone;
    for (const m of notes) { push({ t, inst: 'tanpura', midi: m, vel: 0.7 + rng() * 0.15, dur: 2.6, pan: (rng() - 0.5) * 0.3, phrase: -1 }); t += 1.25 + rng() * 0.15; }
    st.tDrone = t + 0.3 + rng() * 0.4;
  }
  function pad(p) {
    const mood = MOODS[p.mood] || MOODS.calm, mode = MODES[modeFor(p)];
    const third = mode.steps.find((s) => s === 3 || s === 4) ?? mode.steps[2];
    const fifth = mode.steps.includes(7) ? 7 : 5;
    const colour = [mode.steps[Math.floor(rng() * mode.steps.length)], 0, fifth];
    const chord = [0, fifth, third + 12, colour[0] + 12].filter((v, i, a) => a.indexOf(v) === i);
    const dur = 9 + rng() * 5, warm = p.golden ? 1.15 : 1;
    for (const s of chord) push({ t: st.tPad, inst: 'pad', midi: TONIC + 12 + s - (s > 12 ? 12 : 0), vel: mood.padGain * warm * (p.rain > 0.25 ? 0.7 : 1), dur, pan: (rng() - 0.5) * 0.6, phrase: -2 });
    st.tPad += dur - 2.5; // overlapping cross-fade
  }
  function perc(p) {
    const mood = MOODS[p.mood] || MOODS.calm; const beat = 60 / st.bpm;
    if (!mood.perc || p.rain > 0.5) { st.tPerc += 8 * beat; return; }
    // light 8-beat cycle (keherwa-like feel), varied each bar, with gaps
    let t = st.tPerc; const bars = 2;
    for (let b = 0; b < bars; b++) {
      for (let i = 0; i < 8; i++) {
        const r = rng();
        if (i === 0 || (i === 5 && r < 0.7)) push({ t, inst: 'drumLo', midi: 0, vel: (i === 0 ? 0.8 : 0.55) * mood.perc, dur: 0.6, pan: 0.1, phrase: -3 });
        else if ((i === 3 || i === 6) && r < 0.8) push({ t, inst: 'drumHi', midi: 0, vel: 0.5 * mood.perc, dur: 0.3, pan: 0.15, phrase: -3 });
        if (r < 0.55) push({ t: t + beat * 0.5, inst: 'shaker', midi: 0, vel: 0.4 * mood.perc, dur: 0.2, pan: 0.4, phrase: -3 });
        t += beat * (0.97 + rng() * 0.06);
      }
    }
    st.tPerc = t + (rng() < 0.3 ? 8 * beat : 0); // occasional bar of silence
  }
  return {
    state: st,
    /** Generate and return all events starting before `until`, given params at that moment. */
    advance(until, p) {
      const P = { hour: 12, rain: 0, mood: 'calm', golden: false, ...p };
      while (st.tMel < until) phrase(P);
      while (st.tDrone < until) drone(P);
      while (st.tPad < until) pad(P);
      while (st.tPerc < until) perc(P);
      queue.sort((a, b) => a.t - b.t);
      let i = 0; while (i < queue.length && queue[i].t < until) i++;
      return queue.splice(0, i);
    },
    /** Shift the timeline (used when the engine restarts at a new clock time). */
    rebase(t) { const d = t - Math.min(st.tMel, st.tDrone, st.tPad, st.tPerc); st.tMel += d; st.tDrone += d; st.tPad += d; st.tPerc += d; for (const e of queue) e.t += d; },
    clear() { queue.length = 0; },
  };
}

/** Gain envelope for an event at time t (s since its start) — shared by the browser and the offline renderer. */
export function eventGain(e, t) {
  const rel = INST_MIX[e.inst].release;
  if (t < 0) return 0;
  if (t <= e.dur) return 1;
  return Math.max(0, 1 - (t - e.dur) / rel);
}

/** Longest repeated n-gram of melody notes (inst, midi, rounded duration) — the "no audible loop" check. */
export function repeatedNgrams(events, n = 12) {
  const mel = events.filter((e) => e.phrase >= 0).map((e) => `${e.inst}:${e.midi}:${e.dur.toFixed(2)}`);
  const seen = new Set(); let dup = 0;
  for (let i = 0; i + n <= mel.length; i++) { const k = mel.slice(i, i + n).join('|'); if (seen.has(k)) dup++; else seen.add(k); }
  return dup;
}
