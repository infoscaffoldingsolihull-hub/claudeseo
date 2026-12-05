// SOUND RECIPES — pure, deterministic parameter recipes for every bird, animal,
// weather, ambience, forecourt, footstep and music-instrument sound. No DOM, no
// Web Audio, no THREE: each recipe renders to a Float32Array with a tiny DSP kit,
// so the SAME code runs in the browser (rendered lazily into AudioBuffers) and in
// Node (tools/render-audio.mjs writes WAVs + spectrograms and runs the checks).
//
// Frequency bands ("band") are the documented dominant-energy ranges used by the
// spectral sanity check. They are approximate values from field-guide and
// bioacoustics descriptions (see docs/AUDIO_DESIGN.md); a human ear still has to
// review the results. Nothing here is a recording and nothing here is religious
// audio: the adhan, Quranic recitation and any religious sound are never made.
import { mulberry32, hashStr } from '../core/rng.js';

export const SR = 32000;        // one-shots and loops
export const MUSIC_SR = 22050;  // music instrument notes (content < 8 kHz)
export const LOOP_SR = 24000;   // ambience loops and long beds (memory)

// ------------------------------------------------------------------ DSP kit
const TAB_N = 4096;
const TAB = new Float32Array(TAB_N + 1);
for (let i = 0; i <= TAB_N; i++) TAB[i] = Math.sin((i / TAB_N) * Math.PI * 2);
/** Table sine of a phase in CYCLES. */
export function fsin(c) { c -= Math.floor(c); const x = c * TAB_N, i = x | 0; return TAB[i] + (TAB[i + 1] - TAB[i]) * (x - i); }
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => u * u * (3 - 2 * u);

/** Piecewise-linear envelope over normalised time: pts [[u, v], ...] sorted by u. */
export function env(pts) {
  return (u) => {
    if (u <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return v0 + (v1 - v0) * ((u - u0) / Math.max(1e-9, u1 - u0)); }
    }
    return pts[pts.length - 1][1];
  };
}
/** RBJ biquad, applied in place. type: lp | hp | bp | peak | notch. */
export function biquad(x, type, f, q, sr, gainDb = 0) {
  f = clamp(f, 5, sr * 0.49);
  const w = (2 * Math.PI * f) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'notch') { b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]; const y = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xi; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
export const filt = (x, type, f, q, sr, g) => biquad(Float32Array.from(x), type, f, q, sr, g);
/** Time-varying state-variable filter (TPT). fc: number or fn(u) -> Hz. mode: lp|bp|hp. bp is unity-gain at fc. */
export function svf(x, sr, fc, q, mode = 'bp') {
  const n = x.length, k = 1 / q, out = new Float32Array(n);
  let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      const f = clamp(typeof fc === 'function' ? fc(i / n) : fc, 5, sr * 0.45);
      const g = Math.tan((Math.PI * f) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    out[i] = mode === 'lp' ? v2 : mode === 'hp' ? x[i] - k * v1 - v2 : v1 * k;
  }
  return out;
}
export function white(rng, n) { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = rng() * 2 - 1; return o; }
export function pink(rng, n) {
  const o = new Float32Array(n); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rng() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    o[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
  }
  return o;
}
export function brown(rng, n) { const o = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++) { v = (v + (rng() * 2 - 1) * 0.02) * 0.998; o[i] = v * 3.5; } return o; }
export function mixInto(dst, src, at, gain = 1) {
  const o = Math.round(at); for (let i = 0; i < src.length; i++) { const j = o + i; if (j >= 0 && j < dst.length) dst[j] += src[i] * gain; }
  return dst;
}
export function peakOf(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
export function normalize(x, peak = 0.8) { const p = peakOf(x); if (p > 1e-9) { const g = peak / p; for (let i = 0; i < x.length; i++) x[i] *= g; } return x; }
export function removeDC(x) { let m = 0; for (let i = 0; i < x.length; i++) m += x[i]; m /= x.length || 1; for (let i = 0; i < x.length; i++) x[i] -= m; return x; }
export function fade(x, sr, inMs = 3, outMs = 8) {
  const a = Math.min(x.length, Math.round((sr * inMs) / 1000)), b = Math.min(x.length, Math.round((sr * outMs) / 1000));
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
}
/** Make a seamless loop: render len+xf seconds, crossfade the tail over the head. */
export function loopify(x, sr, xfSec) {
  const xf = Math.round(xfSec * sr), n = x.length - xf; const o = x.slice(0, n);
  for (let i = 0; i < xf; i++) { const k = i / xf; o[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); }
  return o;
}
const secs = (sr, s) => new Float32Array(Math.max(1, Math.round(sr * s)));
/** Add a (decaying) sine partial with a recursive rotation oscillator: fast, no per-sample sin/exp. */
export function partial(o, f, amp, tau, sr, phase = 0) {
  const w = (2 * Math.PI * f) / sr, d = tau > 0 && Number.isFinite(tau) ? Math.exp(-1 / (tau * sr)) : 1;
  const cr = Math.cos(w) * d, ci = Math.sin(w) * d; let re = Math.cos(phase * 2 * Math.PI) * amp, im = Math.sin(phase * 2 * Math.PI) * amp;
  for (let i = 0; i < o.length; i++) { o[i] += im; const t = re * cr - im * ci; im = re * ci + im * cr; re = t; if ((i & 1023) === 1023 && d === 1) { const m = Math.hypot(re, im) || 1; re = re / m * amp; im = im / m * amp; } }
  return o;
}

/**
 * Harmonic voice synth: pitch contour, harmonic amplitudes, vibrato (FM), AM,
 * roughness (subharmonic), breath noise, and time-varying formant filters.
 *  o = { dur, f0:(u,t)=>Hz, harm:[a1,a2..], env:(u)=>amp, vib:{rate,depth}, am:{rate,depth},
 *        rough, noise, jitter, formants:[[f|fn, q, gain]], direct, hp, lp }
 */
export function tone(sr, o, rng) {
  const n = Math.max(1, Math.round(o.dur * sr)), out = new Float32Array(n);
  const H = o.harm || [1], nh = H.length;
  const vr = o.vib ? o.vib.rate : 0, vd = o.vib ? o.vib.depth : 0, ar = o.am ? o.am.rate : 0, ad = o.am ? o.am.depth : 0;
  const rough = o.rough || 0, nz = o.noise || 0, jt = o.jitter || 0, e = o.env || (() => 1);
  let ph = 0, jit = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, t = i / sr;
    if (jt) jit = jit * 0.995 + (rng() - 0.5) * jt * 0.1;
    const f = o.f0(u, t) * (1 + vd * fsin(vr * t)) * (1 + jit);
    ph += f / sr;
    let s = 0;
    for (let k = 0; k < nh; k++) { if (f * (k + 1) > sr * 0.45) break; s += H[k] * fsin(ph * (k + 1)); }
    if (rough) s *= 1 + rough * fsin(ph * 0.5 + 0.25);
    if (nz) s += nz * (rng() * 2 - 1);
    let a = e(u, t); if (ad) a *= 1 - ad * 0.5 * (1 + fsin(ar * t));
    out[i] = s * a;
  }
  let y = out;
  if (o.formants) {
    y = new Float32Array(n); const d = o.direct ?? 0;
    if (d) for (let i = 0; i < n; i++) y[i] = out[i] * d;
    for (const [f, q, g] of o.formants) { const b = svf(out, sr, f, q, 'bp'); for (let i = 0; i < n; i++) y[i] += b[i] * g; }
  }
  if (o.hp) biquad(y, 'hp', o.hp, 0.707, sr);
  if (o.lp) biquad(y, 'lp', o.lp, 0.707, sr);
  return y;
}
/** Shaped noise burst: band-passed (static or swept) noise with an envelope. */
function noiseBurst(sr, rng, { dur, lo, hi, env: e = (u) => 1 - u, kind = 'white', fc, q = 1.2, am }) {
  const n = Math.max(1, Math.round(dur * sr));
  let x = kind === 'pink' ? pink(rng, n) : kind === 'brown' ? brown(rng, n) : white(rng, n);
  if (fc) x = svf(x, sr, fc, q, 'bp');
  else { if (hi) biquad(x, 'lp', hi, 0.707, sr); if (lo) biquad(x, 'hp', lo, 0.707, sr); }
  for (let i = 0; i < n; i++) { const u = i / n; let a = e(u); if (am) a *= 1 - am.depth * 0.5 * (1 + fsin(am.rate * i / sr)); x[i] *= a; }
  return x;
}
/** Decaying resonant ping (modal hit). */
function ping(sr, { f, dur, decay, harm = [1], ratios, phase = 0 }) {
  const n = Math.round(dur * sr), o = new Float32Array(n);
  const R = ratios || harm.map((_, k) => k + 1);
  for (let k = 0; k < R.length; k++) { if (f * R[k] > sr * 0.45) continue; partial(o, f * R[k], harm[k], decay / (1 + k * 0.6), sr, phase); }
  return o;
}
/** Sequence helper: place parts [{at (s), buf, gain}] into one buffer. */
function seq(sr, total, parts) { const o = secs(sr, total); for (const p of parts) mixInto(o, p.buf, p.at * sr, p.gain ?? 1); return o; }
const rr = (rng, a, b) => a + (b - a) * rng();
const harmRoll = (n, p) => Array.from({ length: n }, (_, k) => 1 / Math.pow(k + 1, p));
/** Soft attack/decay envelope for calls (attack/release fractions). */
const callEnv = (a = 0.08, r = 0.25, shape = 1) => (u) => (u < a ? smooth(u / a) : u > 1 - r ? Math.pow(smooth((1 - u) / r), shape) : 1);

// ------------------------------------------------------------------ BIRDS
function koel(rng, sr) {
  // Male Asian koel: "ko-el" (second syllable up-slurred) repeated in a bout that
  // climbs in pitch, speeds up and gets louder and shriller ("ko-EL, ko-EL…").
  const N = 6 + Math.floor(rng() * 4), parts = []; let t = 0.05;
  for (let i = 0; i < N; i++) {
    const p = i / (N - 1), base = 820 * (1 + 0.55 * p) * rr(rng, 0.98, 1.02), amp = 0.45 + 0.55 * p;
    const ko = tone(sr, { dur: 0.09, f0: (u) => base * (0.92 + 0.04 * u), harm: [1, 0.22, 0.06], env: callEnv(0.2, 0.4) }, rng);
    const el = tone(sr, { dur: 0.3 - 0.06 * p, f0: (u) => base * (1 + (0.32 + 0.1 * p) * smooth(Math.min(1, u * 1.4))), harm: [1, 0.25 + 0.2 * p, 0.08 + 0.08 * p], vib: { rate: 22, depth: 0.004 }, env: callEnv(0.12, 0.3) }, rng);
    parts.push({ at: t, buf: ko, gain: amp * 0.8 }, { at: t + 0.12, buf: el, gain: amp });
    t += 0.78 - 0.42 * p + rr(rng, -0.03, 0.03);
  }
  return seq(sr, t + 0.4, parts);
}
function cuckoo(rng, sr) {
  // Common cuckoo: falling two-note "cu-ckoo" (about a minor/major third), repeated.
  const N = 3 + Math.floor(rng() * 3), hi = rr(rng, 650, 720), lo = hi * rr(rng, 0.8, 0.84), parts = [];
  for (let i = 0; i < N; i++) {
    const a = tone(sr, { dur: 0.16, f0: (u) => hi * (1.01 - 0.02 * u), harm: [1, 0.1, 0.03], env: callEnv(0.15, 0.4) }, rng);
    const b = tone(sr, { dur: 0.3, f0: (u) => lo * (1.0 - 0.025 * u), harm: [1, 0.1, 0.03], env: callEnv(0.1, 0.5) }, rng);
    parts.push({ at: 0.05 + i * 0.95, buf: a }, { at: 0.05 + i * 0.95 + 0.27, buf: b, gain: 0.85 });
  }
  return seq(sr, N * 0.95 + 0.3, parts);
}
function hawkCuckoo(rng, sr) {
  // Common hawk-cuckoo ("brain-fever bird"): 3-note "pee-pee-ah", series rise in pitch and urgency.
  const N = 4 + Math.floor(rng() * 2), parts = []; let t = 0.05;
  for (let i = 0; i < N; i++) {
    const base = 1250 * (1 + 0.12 * i);
    const notes = [[1.0, 0.16], [1.22, 0.26], [1.1, 0.34]]; let tt = t;
    for (const [r, d] of notes) { parts.push({ at: tt, buf: tone(sr, { dur: d, f0: (u) => base * r * (1 + 0.05 * u), harm: [1, 0.15], env: callEnv(0.1, 0.25) }, rng), gain: 0.6 + 0.1 * i }); tt += d + 0.06; }
    t = tt + 0.55 - 0.06 * i;
  }
  return seq(sr, t + 0.2, parts);
}
function parakeet(rng, sr) {
  // Rose-ringed parakeet: harsh, screeching "kee-ak", high and noisy, in short series.
  const N = 3 + Math.floor(rng() * 4), parts = [];
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 2600, 3300), d = rr(rng, 0.11, 0.18);
    parts.push({ at: 0.04 + i * rr(rng, 0.2, 0.3), buf: tone(sr, { dur: d, f0: (u) => f * (1 + 0.25 * Math.sin(Math.PI * u) - 0.15 * u), harm: [1, 0.55, 0.3, 0.15], vib: { rate: 90, depth: 0.04 }, noise: 0.35, rough: 0.4, env: callEnv(0.05, 0.3) }, rng) });
  }
  return seq(sr, N * 0.3 + 0.25, parts);
}
function crow(rng, sr) {
  // House crow: nasal, harsh "kaa-kaa"; low fundamental, rich harmonics and noise.
  const N = 2 + Math.floor(rng() * 3), parts = [];
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 560, 660), d = rr(rng, 0.28, 0.4);
    parts.push({ at: 0.04 + i * rr(rng, 0.5, 0.65), buf: tone(sr, { dur: d, f0: (u) => f * (1.05 - 0.12 * u), harm: harmRoll(10, 0.7), rough: 0.5, noise: 0.35, jitter: 0.05, formants: [[1250, 3, 1], [2000, 4, 0.6], [650, 3, 0.6]], env: callEnv(0.06, 0.35) }, rng) });
  }
  return seq(sr, N * 0.65 + 0.4, parts);
}
function myna(rng, sr) {
  // Common myna: varied gurgles, whistles and croaks in a rambling series.
  const N = 6 + Math.floor(rng() * 5), parts = []; let t = 0.04;
  for (let i = 0; i < N; i++) {
    const k = rng(); let buf;
    if (k < 0.45) { const f = rr(rng, 1500, 2900), up = rng() < 0.5; buf = tone(sr, { dur: rr(rng, 0.1, 0.22), f0: (u) => f * (up ? 0.8 + 0.35 * u : 1.15 - 0.35 * u), harm: [1, 0.2], env: callEnv(0.1, 0.3) }, rng); }
    else if (k < 0.8) { const f = rr(rng, 700, 1100); buf = tone(sr, { dur: rr(rng, 0.12, 0.2), f0: () => f, harm: harmRoll(5, 1), am: { rate: 45, depth: 0.8 }, noise: 0.15, env: callEnv(0.05, 0.3) }, rng); }
    else buf = noiseBurst(sr, rng, { dur: 0.04, fc: rr(rng, 1800, 3200), q: 3, env: (u) => 1 - u });
    parts.push({ at: t, buf, gain: rr(rng, 0.6, 1) }); t += buf.length / sr + rr(rng, 0.05, 0.22);
  }
  return seq(sr, t + 0.2, parts);
}
function bulbul(rng, sr) {
  // Red-vented bulbul: cheery liquid 3–5 note phrase ("be-care-ful"), slurred whistles.
  const N = 3 + Math.floor(rng() * 3), parts = []; let t = 0.04;
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 1500, 2700), d = rr(rng, 0.08, 0.2), dir = rr(rng, -0.3, 0.35);
    parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * (1 + dir * u + 0.08 * Math.sin(u * Math.PI)), harm: [1, 0.25, 0.05], env: callEnv(0.15, 0.3) }, rng) });
    t += d + rr(rng, 0.03, 0.12);
  }
  return seq(sr, t + 0.2, parts);
}
function magpieRobin(rng, sr) {
  // Oriental magpie-robin: rich, varied, melodious whistles and quick trills.
  const N = 8 + Math.floor(rng() * 7), parts = []; let t = 0.04;
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 2000, 4300), d = rr(rng, 0.06, 0.22), trill = rng() < 0.3, dir = rr(rng, -0.4, 0.4);
    parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * (1 + dir * u), harm: [1, 0.12], am: trill ? { rate: 32, depth: 0.9 } : null, env: callEnv(0.1, 0.3) }, rng), gain: rr(rng, 0.6, 1) });
    t += d + rr(rng, 0.02, 0.15);
  }
  return seq(sr, t + 0.2, parts);
}
function sparrow(rng, sr) {
  // House sparrow: repeated "cheep/chirp" notes, quick down-up contour, 3–5 kHz.
  const N = 4 + Math.floor(rng() * 5), parts = []; let t = 0.03;
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 3300, 4400), d = rr(rng, 0.07, 0.12);
    parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * (1.15 - 0.5 * u + 0.45 * u * u), harm: [1, 0.35, 0.1], env: callEnv(0.12, 0.35) }, rng), gain: rr(rng, 0.7, 1) });
    t += d + rr(rng, 0.08, 0.28);
  }
  return seq(sr, t + 0.15, parts);
}
function laughingDove(rng, sr) {
  // Laughing dove: soft bubbling "coo-coo-rru-coo-coo", low and gentle.
  const pattern = [0.17, 0.17, 0.3, 0.2, 0.22], parts = []; let t = 0.05;
  for (let i = 0; i < pattern.length; i++) {
    const f = (i === 2 ? 520 : 470) * rr(rng, 0.97, 1.03), d = pattern[i];
    parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * (1 + 0.05 * Math.sin(Math.PI * u)), harm: [1, 0.08], am: i === 2 ? { rate: 28, depth: 0.7 } : null, env: callEnv(0.25, 0.35) }, rng) });
    t += d + 0.05;
  }
  return seq(sr, t + 0.2, parts);
}
function hoopoe(rng, sr) {
  // Eurasian hoopoe: soft, hollow "oop-oop-oop" (usually 3, sometimes 2–4), around 0.5 kHz.
  const series = 2, parts = []; let t = 0.05;
  for (let s = 0; s < series; s++) {
    const n = 2 + Math.floor(rng() * 3), f = rr(rng, 480, 560);
    for (let i = 0; i < n; i++) { parts.push({ at: t, buf: tone(sr, { dur: 0.12, f0: (u) => f * (1 + 0.04 * u), harm: [1, 0.1, 0.02], env: callEnv(0.25, 0.4) }, rng) }); t += 0.2; }
    t += 0.9;
  }
  return seq(sr, t, parts);
}
function peafowl(rng, sr) {
  // Indian peafowl: loud, far-carrying, trumpeting "may-AWE" / "kee-ow".
  const N = 2 + Math.floor(rng() * 2), parts = [];
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 520, 600), d = rr(rng, 0.5, 0.65);
    parts.push({ at: 0.05 + i * 0.95, buf: tone(sr, { dur: d, f0: (u) => f * (u < 0.3 ? 1 + 0.45 * smooth(u / 0.3) : 1.45 - 0.35 * (u - 0.3)), harm: harmRoll(8, 0.8), noise: 0.06, vib: { rate: 9, depth: 0.01 }, formants: [[1150, 3, 1], [2100, 4, 0.5], [700, 3, 0.6]], env: callEnv(0.08, 0.3) }, rng) });
  }
  return seq(sr, N * 0.95 + 0.3, parts);
}
function owlet(rng, sr) {
  // Spotted owlet (dusk): harsh chattering "chirurr-chirurr-chirurr" and screeches.
  const N = 4 + Math.floor(rng() * 4), parts = []; let t = 0.04;
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 1600, 2400), d = rr(rng, 0.16, 0.28);
    parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * (1.08 - 0.15 * u), harm: [1, 0.45, 0.2], am: { rate: 34, depth: 0.85 }, noise: 0.18, env: callEnv(0.08, 0.3) }, rng) });
    t += d + rr(rng, 0.06, 0.14);
  }
  return seq(sr, t + 0.2, parts);
}
function kite(rng, sr) {
  // Black kite: thin, whinnying whistle "peee-errr" that falls and warbles.
  const d = rr(rng, 1.1, 1.5);
  return tone(sr, { dur: d, f0: (u) => 3300 * (1 - 0.28 * smooth(u)), harm: [1, 0.08], vib: { rate: 16, depth: 0.025 }, am: { rate: 16, depth: 0.5 }, env: callEnv(0.06, 0.3) }, rng);
}
function pigeon(rng, sr) {
  // Rock pigeon: low throaty "oo-roo-coo", soft and rolling.
  const parts = [], f = rr(rng, 370, 420);
  const segs = [[0.25, 1.0, null], [0.35, 1.12, { rate: 24, depth: 0.6 }], [0.45, 0.95, null]]; let t = 0.05;
  for (const [d, r, am] of segs) { parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * r * (1 + 0.06 * Math.sin(Math.PI * u)), harm: [1, 0.3, 0.1], am, noise: 0.02, env: callEnv(0.2, 0.4) }, rng) }); t += d + 0.04; }
  return seq(sr, t + 0.2, parts);
}
function duck(rng, sr) {
  // Mallard (female): descending series of nasal "quaack" notes.
  const N = 3 + Math.floor(rng() * 4), parts = [];
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 380, 440) * (1 - 0.03 * i);
    parts.push({ at: 0.04 + i * 0.32, gain: 1 - 0.1 * i, buf: tone(sr, { dur: 0.22, f0: (u) => f * (1.05 - 0.15 * u), harm: harmRoll(12, 0.6), rough: 0.25, noise: 0.08, formants: [[1150, 2.5, 1], [2100, 4, 0.4], [600, 3, 0.4]], env: callEnv(0.05, 0.35) }, rng) });
  }
  return seq(sr, N * 0.32 + 0.3, parts);
}
function swan(rng, sr) {
  // Swan: soft, trumpet-like "whoop/honk" (mute swans are mostly quiet; calls kept soft).
  const N = 2 + Math.floor(rng() * 2), parts = [];
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 470, 560);
    parts.push({ at: 0.05 + i * 0.6, buf: tone(sr, { dur: 0.38, f0: (u) => f * (0.92 + 0.15 * Math.sin(Math.PI * u)), harm: harmRoll(8, 0.9), noise: 0.05, formants: [[1000, 3, 1], [1700, 4, 0.5]], direct: 0.2, env: callEnv(0.12, 0.35) }, rng) });
  }
  return seq(sr, N * 0.6 + 0.3, parts);
}

// ------------------------------------------------------------------ ANIMALS
/** Generic bark: quick rise-fall pitch, rich harmonics, noise and roughness, size-specific formants. */
function bark(rng, sr, { f, dur, formants, rough = 0.35, noise = 0.25, rise = 0.25 }) {
  return tone(sr, { dur, f0: (u) => f * (1 + rise * Math.sin(Math.PI * Math.min(1, u * 1.6)) - 0.15 * u), harm: harmRoll(14, 0.75), rough, noise, jitter: 0.08, formants, direct: 0.15, env: (u) => (u < 0.06 ? u / 0.06 : Math.pow(1 - (u - 0.06) / 0.94, 1.6)) }, rng);
}
function barks(rng, sr, n, gap, opts) { const parts = []; for (let i = 0; i < n; i++) parts.push({ at: 0.03 + i * gap * rr(rng, 0.9, 1.1), buf: bark(rng, sr, { ...opts, f: opts.f * rr(rng, 0.95, 1.05) }), gain: 1 - 0.08 * i }); return seq(sr, n * gap + opts.dur + 0.1, parts); }
const dogChow = (rng, sr) => {
  const growl = tone(sr, { dur: 0.45, f0: () => 120, harm: harmRoll(16, 0.8), rough: 0.8, noise: 0.4, am: { rate: 22, depth: 0.6 }, formants: [[450, 3, 1], [1000, 4, 0.5]], env: callEnv(0.2, 0.3) }, rng);
  const b = barks(rng, sr, 2, 0.55, { f: 250, dur: 0.24, rough: 0.55, noise: 0.35, formants: [[480, 3, 1], [1050, 4, 0.7], [1650, 5, 0.3]] });
  return seq(sr, 0.5 + b.length / sr, [{ at: 0, buf: growl, gain: 0.5 }, { at: 0.4, buf: b }]);
};
const dogHuskyHowl = (rng, sr) => tone(sr, { dur: rr(rng, 2.2, 2.8), f0: (u) => 400 + 230 * smooth(Math.min(1, u * 2.5)) - 160 * smooth(Math.max(0, (u - 0.55) / 0.45)), harm: [1, 0.45, 0.2, 0.1, 0.05], vib: { rate: 5.2, depth: 0.012 }, noise: 0.02, formants: [[480, 3, 1], [950, 4, 0.5]], direct: 0.3, env: callEnv(0.15, 0.25) }, rng);
function dogHuskyTalk(rng, sr) {
  // Husky "talking": a run of "awoo-wa-wa-roo" with wide pitch swings and vowel changes.
  const N = 4 + Math.floor(rng() * 3), parts = []; let t = 0.04;
  for (let i = 0; i < N; i++) {
    const f = rr(rng, 380, 720), d = rr(rng, 0.18, 0.42), up = rng() < 0.5, fo = rr(rng, 650, 1100);
    parts.push({ at: t, buf: tone(sr, { dur: d, f0: (u) => f * (up ? 0.85 + 0.35 * u : 1.15 - 0.35 * u), harm: [1, 0.5, 0.25, 0.1], noise: 0.04, rough: 0.15, formants: [[(u) => fo * (0.7 + 0.5 * Math.sin(Math.PI * u)), 3, 1], [1400, 4, 0.4]], direct: 0.25, env: callEnv(0.12, 0.3) }, rng) });
    t += d + rr(rng, 0.03, 0.12);
  }
  return seq(sr, t + 0.2, parts);
}
const dogCorgi = (rng, sr) => barks(rng, sr, 3, 0.26, { f: 620, dur: 0.13, rough: 0.2, noise: 0.2, rise: 0.3, formants: [[1250, 3, 1], [2400, 4, 0.6], [700, 3, 0.5]] });
function dogPug(rng, sr) {
  // Pug: snorts and snuffles (brachycephalic airway), fluttery nasal noise.
  const N = 3, parts = [];
  for (let i = 0; i < N; i++) parts.push({ at: 0.04 + i * 0.45, buf: noiseBurst(sr, rng, { dur: rr(rng, 0.18, 0.3), fc: (u) => 550 + 350 * u, q: 1.5, kind: 'pink', am: { rate: 38, depth: 0.8 }, env: (u) => Math.sin(Math.PI * Math.min(1, u * 1.2)) }) });
  parts.push({ at: 1.4, buf: tone(sr, { dur: 0.25, f0: () => 180, harm: harmRoll(10, 0.9), rough: 0.6, noise: 0.5, formants: [[600, 2, 1], [1100, 3, 0.4]], env: callEnv(0.1, 0.5) }, rng), gain: 0.6 });
  return seq(sr, 1.75, parts);
}
const dogRetriever = (rng, sr) => barks(rng, sr, 2, 0.6, { f: 300, dur: 0.26, rough: 0.15, noise: 0.15, rise: 0.15, formants: [[520, 3, 1], [1000, 4, 0.5]] });
const dogBeagle = (rng, sr) => {
  // Beagle bay: long, melodic, baying "aroooo" with a strong vibrato and a gruff onset.
  const d = rr(rng, 1.2, 1.6);
  return tone(sr, { dur: d, f0: (u) => 430 + 110 * smooth(Math.min(1, u * 3)) - 70 * u, harm: [1, 0.55, 0.3, 0.15, 0.07], vib: { rate: 6.2, depth: 0.025 }, rough: 0.2, noise: 0.05, formants: [[620, 3, 1], [1200, 4, 0.5]], direct: 0.3, env: callEnv(0.06, 0.3) }, rng);
};
const dogGSD = (rng, sr) => barks(rng, sr, 4, 0.3, { f: 380, dur: 0.2, rough: 0.4, noise: 0.3, rise: 0.3, formants: [[700, 3, 1], [1500, 4, 0.7], [2300, 5, 0.3]] });
const dogLab = (rng, sr) => barks(rng, sr, 2, 0.45, { f: 320, dur: 0.22, rough: 0.25, noise: 0.22, rise: 0.25, formants: [[560, 3, 1], [1100, 4, 0.6]] });
function catMeow(rng, sr) {
  // Domestic cat "mi-a-ow": rising-falling F0 with vowel formants moving i -> a -> u.
  const d = rr(rng, 0.6, 0.85), f = rr(rng, 520, 620);
  return tone(sr, { dur: d, f0: (u) => f * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, u * 1.3)) - 0.1 * u), harm: [1, 0.6, 0.35, 0.2, 0.1], vib: { rate: 7, depth: 0.01 }, noise: 0.02,
    formants: [[(u) => (u < 0.4 ? 900 + 300 * (u / 0.4) : 1200 - 650 * ((u - 0.4) / 0.6)), 2.5, 1], [(u) => 2200 - 900 * u, 4, 0.4]], direct: 0.25, env: callEnv(0.08, 0.3) }, rng);
}
const catChirp = (rng, sr) => tone(sr, { dur: 0.16, f0: (u) => 600 * (1 + 0.6 * u), harm: [1, 0.5, 0.2], am: { rate: 28, depth: 0.4 }, formants: [[1100, 3, 1]], direct: 0.4, env: callEnv(0.1, 0.4) }, rng);
const catTrill = (rng, sr) => tone(sr, { dur: 0.45, f0: (u) => 480 * (1 + 0.25 * u), harm: [1, 0.4, 0.15], am: { rate: 26, depth: 0.9 }, formants: [[500, 2, 1], [1000, 3, 0.4]], direct: 0.3, env: callEnv(0.12, 0.35) }, rng);
function catPurr(rng, sr) {
  // Purr: ~25 Hz laryngeal pulses on both inhale and exhale (breath cycle ~2 s),
  // heard as a rhythmic low texture. Pulse train x low-passed noise + harmonic buzz.
  const d = 4.2, n = Math.round(d * sr), o = new Float32Array(n), f = rr(rng, 23, 27);
  const nz = pink(rng, n); biquad(nz, 'lp', 650, 0.707, sr);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; ph += f / sr; const c = ph - Math.floor(ph);
    const pulse = Math.exp(-c * 9); // sharp onset each cycle
    const br = (t % 2.0) < 0.85 ? 0.7 : 1.0; // inhale softer than exhale
    const gap = Math.min(1, Math.abs((t % 2.0) - 0.85) / 0.06); // tiny pause at turnaround
    let buzz = 0; for (let k = 1; k <= 14; k++) buzz += fsin(ph * k) / k;
    o[i] = (nz[i] * 1.4 + buzz * 0.25) * pulse * br * gap;
  }
  biquad(o, 'lp', 700, 0.707, sr); biquad(o, 'hp', 18, 0.707, sr);
  return fade(o, sr, 200, 300);
}
function horseWhinny(rng, sr) {
  // Horse whinny/neigh: high, tremulous start that descends into lower "huh-huh" pulses.
  const d = rr(rng, 1.3, 1.6);
  return tone(sr, { dur: d, f0: (u) => (u < 0.55 ? 1000 - 250 * u : 860 - 520 * (u - 0.55)), harm: harmRoll(8, 0.8), vib: { rate: 12, depth: 0.05 }, am: { rate: 11, depth: 0.55 }, rough: 0.25, noise: 0.12, formants: [[1000, 3, 1], [2200, 4, 0.5], [600, 3, 0.4]], direct: 0.2, env: callEnv(0.04, 0.3) }, rng);
}
const horseNicker = (rng, sr) => tone(sr, { dur: 0.9, f0: () => rr(rng, 95, 115), harm: harmRoll(16, 0.9), am: { rate: 12, depth: 0.9 }, noise: 0.25, formants: [[300, 2, 1], [800, 3, 0.5]], direct: 0.2, env: callEnv(0.1, 0.3) }, rng);
const horseSnort = (rng, sr) => noiseBurst(sr, rng, { dur: rr(rng, 0.45, 0.6), fc: (u) => 900 - 400 * u, q: 1, kind: 'pink', am: { rate: 58, depth: 0.8 }, env: (u) => (u < 0.1 ? u / 0.1 : Math.pow(1 - (u - 0.1) / 0.9, 1.4)) });
function hoofs(rng, sr, hard) {
  // Four-beat walk (~1.8 s): hard ground = clop (resonant knock + grit), soft = dull thud.
  const parts = []; const times = [0, 0.42, 0.9, 1.32];
  for (const t of times) {
    const buf = hard
      ? (() => { const k = ping(sr, { f: rr(rng, 650, 900), dur: 0.12, decay: 0.025, harm: [1, 0.5, 0.25], ratios: [1, 2.3, 3.9] }); const g = noiseBurst(sr, rng, { dur: 0.03, lo: 1200, hi: 4000, env: (u) => 1 - u }); return mixInto(k, g, 0, 0.6); })()
      : (() => { const k = ping(sr, { f: rr(rng, 90, 140), dur: 0.15, decay: 0.04, harm: [1, 0.3] }); const g = noiseBurst(sr, rng, { dur: 0.08, lo: 100, hi: 700, kind: 'pink', env: (u) => 1 - u }); return mixInto(k, g, 0, 0.7); })();
    parts.push({ at: 0.03 + t + rr(rng, -0.02, 0.02), buf, gain: rr(rng, 0.7, 1) });
  }
  return seq(sr, 1.9, parts);
}
const deerBleat = (rng, sr) => tone(sr, { dur: rr(rng, 0.35, 0.5), f0: (u) => rr(rng, 480, 560) * (1 + 0.15 * Math.sin(Math.PI * u)), harm: harmRoll(8, 0.9), vib: { rate: 8, depth: 0.03 }, noise: 0.06, formants: [[900, 3, 1], [1800, 4, 0.5]], direct: 0.3, env: callEnv(0.1, 0.35) }, rng);
const fawnMew = (rng, sr) => tone(sr, { dur: rr(rng, 0.3, 0.4), f0: (u) => rr(rng, 850, 980) * (1 + 0.12 * Math.sin(Math.PI * u) - 0.1 * u), harm: [1, 0.35, 0.12], noise: 0.04, formants: [[1300, 3, 1], [2400, 4, 0.4]], direct: 0.4, env: callEnv(0.12, 0.35) }, rng);
function parrotSquawk(rng, sr) {
  const N = 2 + Math.floor(rng() * 2), parts = [];
  for (let i = 0; i < N; i++) parts.push({ at: 0.03 + i * 0.35, buf: tone(sr, { dur: rr(rng, 0.18, 0.28), f0: (u) => rr(rng, 1300, 1700) * (1 + 0.2 * Math.sin(Math.PI * u)), harm: harmRoll(6, 0.6), rough: 0.6, noise: 0.35, jitter: 0.1, formants: [[2200, 2, 1], [3400, 3, 0.6]], direct: 0.2, env: callEnv(0.05, 0.3) }, rng) });
  return seq(sr, N * 0.35 + 0.3, parts);
}
function parrotWhistle(rng, sr) {
  // Two-part whistle "fweet - fwee-oo" (learned whistle, a common pet-parrot sound).
  const a = tone(sr, { dur: 0.22, f0: (u) => 1600 + 1200 * smooth(u), harm: [1, 0.06], env: callEnv(0.1, 0.25) }, rng);
  const b = tone(sr, { dur: 0.45, f0: (u) => 2900 - 1200 * smooth(Math.max(0, (u - 0.2) / 0.8)), harm: [1, 0.06], vib: { rate: 6, depth: 0.01 }, env: callEnv(0.1, 0.3) }, rng);
  return seq(sr, 1.0, [{ at: 0.03, buf: a }, { at: 0.38, buf: b }]);
}
function parrotMimic(rng, sr) {
  // Simple mimicry: the parrot copies the kiosk's two-tone beep, slightly warbly.
  const a = tone(sr, { dur: 0.1, f0: () => 1800 * rr(rng, 0.97, 1.03), harm: [1, 0.15], vib: { rate: 30, depth: 0.01 }, noise: 0.03, env: callEnv(0.1, 0.3) }, rng);
  const b = tone(sr, { dur: 0.14, f0: () => 2400 * rr(rng, 0.97, 1.03), harm: [1, 0.15], vib: { rate: 30, depth: 0.012 }, noise: 0.03, env: callEnv(0.1, 0.3) }, rng);
  return seq(sr, 0.5, [{ at: 0.03, buf: a }, { at: 0.17, buf: b }]);
}
const goatBleat = (rng, sr) => tone(sr, { dur: rr(rng, 0.6, 0.85), f0: (u) => rr(rng, 360, 430) * (1 + 0.1 * Math.sin(Math.PI * u)), harm: harmRoll(10, 0.8), am: { rate: 8, depth: 0.7 }, vib: { rate: 8, depth: 0.03 }, noise: 0.05, formants: [[750, 3, 1], [1700, 4, 0.5]], direct: 0.3, env: callEnv(0.08, 0.3) }, rng);
function rabbitThump(rng, sr) {
  const t1 = ping(sr, { f: 85, dur: 0.18, decay: 0.05, harm: [1, 0.3] }), t2 = ping(sr, { f: 80, dur: 0.18, decay: 0.05, harm: [1, 0.3] });
  for (const t of [t1, t2]) mixInto(t, noiseBurst(sr, rng, { dur: 0.03, lo: 60, hi: 350, kind: 'pink' }), 0, 0.4);
  return seq(sr, 0.6, [{ at: 0.02, buf: t1 }, { at: 0.28, buf: t2, gain: 0.8 }]);
}

// ------------------------------------------------------------------ WEATHER + AMBIENCE (loops)
function windRumble(rng, sr) { const x = brown(rng, Math.round(sr * 9)); biquad(x, 'lp', 140, 0.707, sr); biquad(x, 'hp', 22, 0.707, sr); return loopify(x, sr, 1); }
function windWhoosh(rng, sr) {
  const n = Math.round(sr * 9), seeds = [rng(), rng(), rng()];
  const y = svf(pink(rng, n), sr, (u) => 420 + 380 * Math.sin(u * 6.28 * 2 + seeds[0] * 6) + 180 * Math.sin(u * 6.28 * 5 + seeds[1] * 6), 0.9, 'bp');
  for (let i = 0; i < n; i++) y[i] *= 0.65 + 0.35 * Math.sin((i / n) * 6.28 * 3 + seeds[2] * 6);
  return loopify(y, sr, 1);
}
function windWhistle(rng, sr) {
  // Whistle around canopy ribs and cables: narrow resonances excited by noise.
  const n = Math.round(sr * 9), src = white(rng, n), o = new Float32Array(n);
  for (const [f, g] of [[880, 1], [1320, 0.7], [2050, 0.45]]) { const ph = rng() * 6.28; const b = svf(src, sr, (u) => f * (1 + 0.04 * Math.sin(u * 6.28 * 2 + ph)), 40, 'bp'); for (let i = 0; i < n; i++) o[i] += b[i] * g * (0.4 + 0.6 * Math.max(0, Math.sin((i / n) * 6.28 * 2 + ph))); }
  return loopify(o, sr, 1);
}
function leaves(rng, sr, kind) {
  // Leaf rustle by species: neem fine/high, gulmohar soft, peepal flutter/ticks, palm clatter, bamboo clack.
  const d = 7, n = Math.round(sr * d); let o;
  const P = { neem: [3000, 9000, 0], gulmohar: [1500, 5000, 0], peepal: [1000, 4500, 1], palm: [700, 3200, 2], bamboo: [900, 3500, 3] }[kind];
  o = pink(rng, n); biquad(o, 'hp', P[0], 0.707, sr); biquad(o, 'lp', P[1], 0.707, sr);
  const ph = rng() * 6.28;
  for (let i = 0; i < n; i++) { const u = i / n; o[i] *= 0.5 + 0.5 * Math.max(0, Math.sin(u * 6.28 * 3 + ph) * 0.6 + Math.sin(u * 6.28 * 7 + ph * 2) * 0.4); }
  if (P[2] === 1) for (let i = 0; i < n; i++) o[i] *= 0.6 + 0.4 * fsin(i / sr * 11);
  const ticks = P[2] === 1 ? 140 : P[2] === 2 ? 70 : P[2] === 3 ? 18 : 0;
  for (let k = 0; k < ticks; k++) {
    const at = rng() * (d - 0.2) * sr;
    const b = P[2] === 3 ? ping(sr, { f: rr(rng, 650, 1150), dur: 0.12, decay: 0.03, harm: [1, 0.4], ratios: [1, 2.7] }) : noiseBurst(sr, rng, { dur: P[2] === 2 ? 0.03 : 0.012, fc: rr(rng, P[0], P[1]), q: 4 });
    mixInto(o, b, at, P[2] === 3 ? 0.25 : 0.5);
  }
  return loopify(o, sr, 1);
}
function rainLoop(rng, sr, kind) {
  // Rain textures: dense impulses through surface resonances plus a hiss bed.
  const d = 7, n = Math.round(sr * d), o = new Float32Array(n);
  const P = {
    canopy: { rate: 900, lo: 1200, hi: 4200, q: 9, bed: 0.25, bedHi: 6000, body: 170 },   // drumming on the metal canopy roof
    leaves: { rate: 1400, lo: 2000, hi: 6500, q: 3, bed: 0.35, bedHi: 8000 },
    roof: { rate: 500, lo: 2500, hi: 5200, q: 12, bed: 0.15, bedHi: 7000 },                 // car roofs: tinny pings
    glass: { rate: 350, lo: 4000, hi: 9000, q: 5, bed: 0.18, bedHi: 10000 },
    ground: { rate: 1800, lo: 800, hi: 5000, q: 2, bed: 0.6, bedHi: 7000 },
    lake: { rate: 1200, lo: 600, hi: 2500, q: 6, bed: 0.3, bedHi: 4000 },
  }[kind];
  const bed = pink(rng, n); biquad(bed, 'lp', P.bedHi, 0.707, sr); biquad(bed, 'hp', 300, 0.707, sr);
  for (let i = 0; i < n; i++) o[i] = bed[i] * P.bed;
  const drops = Math.round(P.rate * d), len = Math.round(sr * 0.03);
  const imp = new Float32Array(n);
  for (let k = 0; k < drops; k++) imp[Math.floor(rng() * (n - 1))] += (rng() * 0.8 + 0.2) * (rng() < 0.5 ? -1 : 1);
  // two resonator banks across the band give the drop colour
  for (const f of [P.lo, Math.sqrt(P.lo * P.hi), P.hi]) { const b = svf(imp, sr, f, P.q, 'bp'); for (let i = 0; i < n; i++) o[i] += b[i] * 0.9; }
  if (P.body) { const b = svf(imp, sr, P.body, 6, 'bp'); for (let i = 0; i < n; i++) o[i] += b[i] * 1.5; }
  void len;
  return loopify(o, sr, 1);
}
function thunder(rng, sr, near) {
  const d = near ? 7 : 8, n = Math.round(sr * d), o = brown(rng, n);
  biquad(o, 'lp', near ? 420 : 160, 0.707, sr); biquad(o, 'hp', 25, 0.707, sr);
  const bursts = Array.from({ length: 6 }, () => [rng() * 0.6 + 0.05, rng() * 0.6 + 0.4]);
  for (let i = 0; i < n; i++) { const u = i / n; let a = 0; for (const [c, g] of bursts) a += g * Math.exp(-Math.pow((u - c) / 0.08, 2)); o[i] *= (0.25 + a) * Math.pow(1 - u, 1.2) * Math.min(1, u * 40); }
  if (near) mixInto(o, noiseBurst(sr, rng, { dur: 0.35, lo: 400, hi: 7000, env: (u) => Math.pow(1 - u, 3) }), 0.01 * sr, 1.4);
  return fade(o, sr, 5, 400);
}
function cicadas(rng, sr) {
  // Several cicadas: 4–6 kHz carriers pulsed at 100–180 Hz with slow swells.
  const d = 8, n = Math.round(sr * d), o = new Float32Array(n);
  for (let c = 0; c < 4; c++) {
    const f = rr(rng, 4200, 6000), pr = rr(rng, 100, 180), sw = rr(rng, 0.2, 0.6), ph = rng() * 6.28;
    for (let i = 0; i < n; i++) { const t = i / sr; const pulse = Math.max(0, fsin(pr * t)); const swell = 0.4 + 0.6 * Math.max(0, Math.sin(t * sw * 6.28 + ph)); o[i] += fsin(f * t) * pulse * pulse * swell * 0.3; }
  }
  return loopify(o, sr, 1);
}
function cricketChirp(rng, sr) {
  // One field-cricket chirp: 3 syllables of a ~4.5 kHz tone, 15 ms each, 15 ms apart.
  const f = rr(rng, 4300, 4800), parts = [];
  for (let k = 0; k < 3; k++) parts.push({ at: 0.005 + k * 0.03, buf: tone(sr, { dur: 0.016, f0: () => f, harm: [1, 0.05], env: (u) => Math.sin(Math.PI * u) }, rng) });
  return seq(sr, 0.12, parts);
}
function frog(rng, sr) {
  // Frog chorus element: pulsed low croaks (bullfrog-like), 3–5 per bout.
  const N = 3 + Math.floor(rng() * 3), parts = [];
  for (let i = 0; i < N; i++) parts.push({ at: 0.03 + i * rr(rng, 0.38, 0.5), buf: tone(sr, { dur: rr(rng, 0.22, 0.3), f0: () => rr(rng, 210, 280), harm: harmRoll(10, 0.7), am: { rate: rr(rng, 60, 80), depth: 0.9 }, noise: 0.05, formants: [[600, 3, 1], [1200, 4, 0.4]], direct: 0.3, env: callEnv(0.1, 0.3) }, rng) });
  return seq(sr, N * 0.5 + 0.3, parts);
}
function lakeLap(rng, sr) {
  const d = 7, n = Math.round(sr * d), o = new Float32Array(n);
  let t = 0; while (t < d - 0.6) { mixInto(o, noiseBurst(sr, rng, { dur: rr(rng, 0.3, 0.6), fc: rr(rng, 250, 700), q: 1.5, kind: 'pink', env: (u) => Math.sin(Math.PI * u) * (1 - u * 0.4) }), t * sr, rr(rng, 0.5, 1)); t += rr(rng, 0.25, 0.8); }
  for (let k = 0; k < 14; k++) mixInto(o, ping(sr, { f: rr(rng, 500, 1100), dur: 0.08, decay: 0.02 }), rng() * (d - 0.2) * sr, 0.15);
  return loopify(o, sr, 1);
}
function waterfall(rng, sr) { const n = Math.round(sr * 7); const o = pink(rng, n); biquad(o, 'lp', 3500, 0.707, sr); biquad(o, 'hp', 120, 0.707, sr); const g = white(rng, n); biquad(g, 'bp', 1800, 2, sr); for (let i = 0; i < n; i++) o[i] += g[i] * 0.3 * (0.5 + 0.5 * fsin(i / sr * 3.3)); return loopify(o, sr, 1); }
function cityMurmur(rng, sr) {
  // "Walla": many overlapping indistinct syllables (no words), low-passed, plus distant hum.
  const d = 9, n = Math.round(sr * d), o = brown(rng, n); for (let i = 0; i < n; i++) o[i] *= 0.15;
  for (let k = 0; k < 60; k++) {
    const f = rr(rng, 110, 240), dur = rr(rng, 0.12, 0.3), v = [[700, 1200], [400, 2000], [300, 900], [600, 1700]][Math.floor(rng() * 4)];
    mixInto(o, tone(sr, { dur, f0: (u) => f * (1 + 0.15 * Math.sin(Math.PI * u)), harm: harmRoll(6, 1), formants: [[v[0], 4, 1], [v[1], 5, 0.5]], env: (u) => Math.sin(Math.PI * u) }, rng), rng() * (d - 0.4) * sr, rr(rng, 0.1, 0.3));
  }
  biquad(o, 'lp', 2200, 0.707, sr);
  return loopify(o, sr, 1);
}
function trafficBed(rng, sr) {
  const d = 9, n = Math.round(sr * d), o = pink(rng, n); biquad(o, 'lp', 900, 0.707, sr); biquad(o, 'hp', 50, 0.707, sr);
  const passes = Array.from({ length: 5 }, () => [rng(), rr(rng, 0.05, 0.12)]);
  for (let i = 0; i < n; i++) { const u = i / n; let a = 0.45; for (const [c, w] of passes) a += 0.7 * Math.exp(-Math.pow((u - c) / w, 2)); o[i] *= a; }
  for (let i = 0; i < n; i++) o[i] += 0.12 * fsin(i / sr * 46) * (0.5 + 0.5 * fsin(i / sr * 0.3));
  return loopify(o, sr, 1);
}
function horn(rng, sr, kind) {
  // Short courtesy taps, the way horns are actually used on Pakistani roads.
  const P = { car: [[415, 520], 0.16, 2], moto: [[620], 0.12, 2], bus: [[290, 350], 0.28, 1], rickshaw: [[700, 880], 0.1, 3] }[kind];
  const parts = [];
  for (let k = 0; k < P[2]; k++) {
    const b = tone(sr, { dur: P[1], f0: () => P[0][0], harm: harmRoll(12, 0.9), env: callEnv(0.05, 0.15) }, rng);
    if (P[0][1]) mixInto(b, tone(sr, { dur: P[1], f0: () => P[0][1], harm: harmRoll(12, 0.9), env: callEnv(0.05, 0.15) }, rng), 0, 0.8);
    biquad(b, 'peak', 2000, 1, sr, 6); parts.push({ at: 0.02 + k * (P[1] + 0.09), buf: b });
  }
  return seq(sr, P[2] * (P[1] + 0.09) + 0.1, parts);
}
function engine(rng, sr, kind) {
  // Engine loops at idle firing frequency; pitch follows speed and Doppler at play time.
  const P = { car: [42, 0.7, 0.25, 1600], moto: [28, 0.4, 0.5, 2500], rickshaw: [58, 0.3, 0.7, 3000], diesel: [31, 0.9, 0.55, 1200] }[kind];
  const d = 3, n = Math.round(sr * d), o = new Float32Array(n), nz = pink(rng, n); biquad(nz, 'lp', P[3], 0.707, sr);
  const W = 1024, wave = new Float32Array(W + 1);
  for (let j = 0; j <= W; j++) { let s = 0; for (let k = 1; k <= 14; k++) s += Math.sin(2 * Math.PI * k * j / W) * Math.pow(k, -P[1]); wave[j] = s; }
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const f = P[0] * (1 + 0.01 * fsin(i / sr * 0.7)); ph += f / sr; const c = ph - Math.floor(ph);
    const x = c * W, j = x | 0, s = wave[j] + (wave[j + 1] - wave[j]) * (x - j);
    const knock = Math.exp(-c * 12) * P[2];
    o[i] = s * 0.25 + nz[i] * (0.4 + knock * 2);
  }
  biquad(o, 'hp', 25, 0.707, sr);
  return loopify(o, sr, 0.5);
}

// ------------------------------------------------------------------ STATION SOUNDSCAPE (round 2)
// Layered road traffic (near tyre hiss / far rumble / distant city), rickshaw and
// motorcycle pass-bys with a built-in Doppler sweep, the forecourt's small sounds
// (keypad beeps, idling engines), the canopy's LED-driver hum, the AutoWash plant
// idling, and the shop/café room tone (HVAC). Mains is 50 Hz in Pakistan, so
// transformer and driver hum sits on 100 Hz and its harmonics.
/** Near road layer: tyre-on-asphalt hiss of individual vehicles swelling past, with their engine body underneath. */
function trafficNear(rng, sr) {
  const d = 10, n = Math.round(sr * d), hiss = pink(rng, n), body = brown(rng, n);
  biquad(hiss, 'hp', 260, 0.707, sr); biquad(hiss, 'lp', 3600, 0.707, sr); biquad(hiss, 'peak', 1100, 0.8, sr, 4);
  biquad(body, 'lp', 220, 0.707, sr); biquad(body, 'hp', 35, 0.707, sr);
  const passes = Array.from({ length: 9 }, () => [rng(), rr(rng, 0.025, 0.06), rr(rng, 0.5, 1)]);
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / n; let a = 0.18;
    for (const [c, w, g] of passes) { const du = Math.min(Math.abs(u - c), 1 - Math.abs(u - c)); a += g * Math.exp(-(du / w) * (du / w)); }
    o[i] = hiss[i] * a + body[i] * 0.55 * a;
  }
  return loopify(o, sr, 1);
}
/** Far road layer: the low, continuous rumble of a busy dual carriageway (no single vehicle stands out). */
function trafficFar(rng, sr) {
  const d = 12, n = Math.round(sr * d), o = brown(rng, n); biquad(o, 'lp', 320, 0.707, sr); biquad(o, 'hp', 28, 0.707, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] *= 0.75 + 0.25 * fsin(t / d * 2) * fsin(t / d * 3 + 0.2); o[i] += 0.05 * fsin(t * 61) * (0.6 + 0.4 * fsin(t / d)); }
  return loopify(o, sr, 1.5);
}
/** Distant city bed: Hyderabad beyond the district, a soft low wash with far-off horn taps. */
function cityDistant(rng, sr) {
  const d = 12, n = Math.round(sr * d), o = pink(rng, n); biquad(o, 'lp', 520, 0.707, sr); biquad(o, 'hp', 45, 0.707, sr);
  for (let i = 0; i < n; i++) o[i] *= 0.8 + 0.2 * fsin(i / sr / d * 2);
  for (let k = 0; k < 4; k++) { const h = horn(rng, sr, ['car', 'moto', 'rickshaw', 'bus'][k]); biquad(h, 'lp', 900, 0.707, sr); mixInto(o, h, (0.5 + k * 2.8 + rng() * 1.5) * sr, 0.04); }
  return loopify(o, sr, 1.5);
}
/**
 * A vehicle passing on the road: engine buzz rising as it approaches, a Doppler
 * pitch drop as it goes by (about ±6 % at 40 km/h), and the high end opening up
 * at closest approach (air absorption and the kerb reflection).
 */
function passBy(rng, sr, kind) {
  const P = { rickshaw: { f: 62, dur: 5.2, h: 0.45, lp: 3200, nz: 0.5, doppler: 0.055 }, moto: { f: 36, dur: 4.2, h: 0.6, lp: 2600, nz: 0.35, doppler: 0.065 } }[kind];
  const n = Math.round(sr * P.dur), o = new Float32Array(n), nz = pink(rng, n);
  biquad(nz, 'bp', kind === 'rickshaw' ? 900 : 600, 0.7, sr);
  const W = 1024, wave = new Float32Array(W + 1);
  for (let j = 0; j <= W; j++) { let sum = 0; for (let k = 1; k <= 18; k++) sum += Math.sin(2 * Math.PI * k * j / W + k * 0.7) * Math.pow(k, -P.h); wave[j] = sum; }
  const mid = rr(rng, 0.45, 0.55), wob = rr(rng, 3, 6);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, x = (u - mid) / 0.16;
    const dop = 1 + P.doppler * (-Math.tanh(x * 1.6));
    const f = P.f * rr(rng, 0.999, 1.001) * dop * (1 + 0.02 * fsin(i / sr * wob));
    ph += f / sr; const c = ph - Math.floor(ph), xi = c * W, j = xi | 0;
    const s = wave[j] + (wave[j + 1] - wave[j]) * (xi - j);
    const knock = Math.exp(-c * 10);
    const a = 1 / (1 + x * x);
    o[i] = (s * 0.3 + nz[i] * P.nz * (0.5 + knock)) * a;
  }
  biquad(o, 'lp', P.lp, 0.707, sr); biquad(o, 'hp', 60, 0.707, sr);
  return o;
}
/** Dispenser keypad: a few short 2.7 kHz key beeps at human typing speed (preset entry). */
function dispenserBeep(rng, sr) {
  const k = 2 + Math.floor(rng() * 3), parts = []; let at = 0.01;
  for (let i = 0; i < k; i++) { parts.push({ at, buf: tone(sr, { dur: 0.055, f0: () => 2700, harm: [1, 0.03], env: callEnv(0.04, 0.2) }, rng), gain: 0.9 }); at += rr(rng, 0.16, 0.34); }
  parts.push({ at: at + 0.12, buf: tone(sr, { dur: 0.16, f0: () => 2150, harm: [1, 0.03], env: callEnv(0.03, 0.25) }, rng), gain: 0.8 });
  return seq(sr, at + 0.35, parts);
}
/** A car idling while it waits for a fuelling point (engines go off at the pump). 4-cylinder at ~750 rpm = 25 Hz firing. */
function engineIdle(rng, sr) {
  const d = 3, n = Math.round(sr * d), o = new Float32Array(n), nz = brown(rng, n); biquad(nz, 'lp', 400, 0.707, sr);
  let ph = 0, jit = 0;
  for (let i = 0; i < n; i++) {
    jit = jit * 0.999 + (rng() - 0.5) * 0.002;
    const f = 25 * (1 + jit); ph += f / sr; const c = ph - Math.floor(ph);
    const pulse = Math.exp(-c * 9);
    o[i] = pulse * 0.5 + 0.28 * fsin(ph * 2) + 0.16 * fsin(ph * 4) + 0.07 * fsin(ph * 6) + nz[i] * (0.5 + pulse);
  }
  biquad(o, 'lp', 700, 0.707, sr); biquad(o, 'hp', 22, 0.707, sr);
  return loopify(o, sr, 0.5);
}
/** LED drivers and the canopy's lighting transformer at night: 100 Hz hum with odd harmonics and a faint buzz. */
function canopyHum(rng, sr) {
  const d = 4, n = Math.round(sr * d), o = new Float32Array(n), nz = pink(rng, n); biquad(nz, 'bp', 300, 2, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] = 0.5 * fsin(100 * t) + 0.22 * fsin(200 * t) + 0.16 * fsin(300 * t) + 0.06 * fsin(500 * t) + 0.12 * nz[i] * (0.8 + 0.2 * fsin(t * 0.5)); }
  return loopify(o, sr, 0.5);
}
/** Shop / café room tone: air handling (broadband low hiss), fridge compressors (100 Hz) and a faint chiller fan. */
function roomTone(rng, sr) {
  const d = 8, n = Math.round(sr * d), o = pink(rng, n); biquad(o, 'lp', 380, 0.707, sr); biquad(o, 'hp', 40, 0.707, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] = o[i] * 0.9 + 0.12 * fsin(100 * t) + 0.05 * fsin(147 * t) * (0.6 + 0.4 * fsin(t * 0.25)); }
  return loopify(o, sr, 1);
}
/** AutoWash plant between cars: recirculation pumps humming and water dripping off the gantry. */
function washIdle(rng, sr) {
  const d = 6, n = Math.round(sr * d), o = new Float32Array(n), nz = pink(rng, n); biquad(nz, 'bp', 260, 1, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] = 0.25 * fsin(100 * t) + 0.12 * fsin(150 * t) + 0.08 * fsin(300 * t) + nz[i] * 0.6; }
  for (let k = 0; k < 26; k++) mixInto(o, ping(sr, { f: rr(rng, 700, 1800), dur: 0.06, decay: 0.012 }), rng() * (d - 0.1) * sr, rr(rng, 0.05, 0.18));
  return loopify(o, sr, 0.5);
}

// ------------------------------------------------------------------ FORECOURT
function pumpHum(rng, sr) {
  const d = 4, n = Math.round(sr * d), o = new Float32Array(n), nz = pink(rng, n); biquad(nz, 'bp', 500, 0.8, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] = 0.35 * fsin(100 * t) + 0.18 * fsin(200 * t) + 0.08 * fsin(300 * t) + 0.03 * fsin(1190 * t) + nz[i] * (0.5 + 0.2 * fsin(t * 7.3)); }
  return loopify(o, sr, 0.5);
}
function click(rng, sr, f = 3200, dur = 0.05, extra = 0) {
  const a = ping(sr, { f, dur, decay: dur / 4, harm: [1, 0.6, 0.3], ratios: [1, 1.71, 2.93] });
  mixInto(a, noiseBurst(sr, rng, { dur: 0.008, lo: 2000, hi: 9000, env: (u) => 1 - u }), 0, 0.8);
  if (extra) mixInto(a, ping(sr, { f: 180, dur: 0.08, decay: 0.02 }), 0.012 * sr, extra);
  return a;
}
const nozzleClick = (rng, sr) => seq(sr, 0.25, [{ at: 0.01, buf: click(rng, sr, 2900, 0.06, 0.6) }, { at: 0.09, buf: click(rng, sr, 3600, 0.04), gain: 0.5 }]);
const shutoffClick = (rng, sr) => seq(sr, 0.3, [{ at: 0.01, buf: click(rng, sr, 2400, 0.09, 1.0) }]);
const hoseDrag = (rng, sr) => noiseBurst(sr, rng, { dur: 1.3, fc: (u) => 700 + 300 * Math.sin(u * 9), q: 1.4, kind: 'pink', am: { rate: 17, depth: 0.6 }, env: (u) => Math.sin(Math.PI * u) });
function receiptPrinter(rng, sr) {
  const d = 2.4, n = Math.round(sr * d), o = new Float32Array(n);
  for (let i = 0; i < n * 0.78; i++) { const t = i / sr; const step = Math.exp(-((t * 480) % 1) * 6); o[i] = step * (fsin(2100 * t) * 0.4 + (rng() * 2 - 1) * 0.5) * (0.85 + 0.15 * fsin(t * 3)); }
  mixInto(o, noiseBurst(sr, rng, { dur: 0.25, lo: 1500, hi: 7000, am: { rate: 70, depth: 0.7 }, env: (u) => Math.sin(Math.PI * u) }), 0.82 * n, 0.9); // tear-off
  biquad(o, 'hp', 300, 0.707, sr);
  return o;
}
const kioskBeep = (rng, sr) => seq(sr, 0.3, [{ at: 0.01, buf: tone(sr, { dur: 0.08, f0: () => 1800, harm: [1, 0.05], env: callEnv(0.05, 0.2) }, rng) }, { at: 0.12, buf: tone(sr, { dur: 0.1, f0: () => 2400, harm: [1, 0.05], env: callEnv(0.05, 0.3) }, rng) }]);
function washBrushes(rng, sr) {
  const d = 5, n = Math.round(sr * d), o = pink(rng, n); biquad(o, 'bp', 1400, 0.6, sr);
  const spray = white(rng, n); biquad(spray, 'hp', 3000, 0.707, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] = o[i] * (0.4 + 0.6 * Math.pow(Math.max(0, fsin(t * 2.6)), 2)) + spray[i] * 0.25 + 0.06 * fsin(100 * t); }
  return loopify(o, sr, 0.5);
}
function washDryer(rng, sr) {
  const d = 4, n = Math.round(sr * d), o = pink(rng, n); biquad(o, 'lp', 3200, 0.707, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; o[i] = o[i] * 1.2 + 0.15 * fsin(185 * t) + 0.08 * fsin(370 * t) + 0.05 * fsin(555 * t); }
  return loopify(o, sr, 0.5);
}
function washSpray(rng, sr) { const n = Math.round(sr * 4); const o = white(rng, n); biquad(o, 'hp', 1800, 0.707, sr); biquad(o, 'lp', 9000, 0.707, sr); for (let i = 0; i < n; i++) o[i] *= 0.8 + 0.2 * fsin(i / sr * 5); return loopify(o, sr, 0.5); }
function compressor(rng, sr) {
  const d = 3, n = Math.round(sr * d), o = new Float32Array(n), nz = pink(rng, n); biquad(nz, 'lp', 1800, 0.707, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; const c = (t * 19) % 1; o[i] = Math.exp(-c * 7) * (0.6 * fsin(70 * t) + nz[i] * 0.6) + 0.2 * fsin(100 * t) + 0.08 * fsin(200 * t); }
  return loopify(o, sr, 0.5);
}
function impactWrench(rng, sr) {
  const d = 1.4, n = Math.round(sr * d), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / sr; if (t > 1.1) break; const c = (t * 26) % 1; o[i] = Math.exp(-c * 14) * (fsin(2900 * t) * 0.6 + fsin(4300 * t) * 0.3 + (rng() * 2 - 1) * 0.5); }
  const hiss = noiseBurst(sr, rng, { dur: 0.5, lo: 3000, hi: 10000, env: (u) => 1 - u }); mixInto(o, hiss, 1.05 * sr, 0.4);
  return fade(o, sr, 5, 50);
}
function espressoGrinder(rng, sr) {
  const d = 3, n = Math.round(sr * d), o = new Float32Array(n), cr = white(rng, n); biquad(cr, 'bp', 2500, 0.8, sr);
  for (let i = 0; i < n; i++) { const t = i / sr, u = i / n; const f = 310 - 40 * Math.min(1, u * 3); let s = 0; for (let k = 1; k <= 6; k++) s += fsin(f * k * t) / k; o[i] = (s * 0.3 + cr[i] * (0.6 + 0.4 * ((rng() < 0.02) ? 1 : 0))) * Math.min(1, u * 12) * Math.min(1, (1 - u) * 8); }
  return o;
}
function espressoSteam(rng, sr) {
  const d = 3.2, n = Math.round(sr * d), o = white(rng, n); biquad(o, 'hp', 2200, 0.707, sr);
  for (let i = 0; i < n; i++) { const u = i / n; o[i] *= (0.7 + 0.3 * (u > 0.4 ? Math.max(0, fsin(i / sr * 23)) : 0)) * Math.min(1, u * 20) * Math.min(1, (1 - u) * 10); }
  return o;
}
const cupClink = (rng, sr) => seq(sr, 0.7, [{ at: 0.01, buf: ping(sr, { f: rr(rng, 2600, 3200), dur: 0.6, decay: 0.12, harm: [1, 0.5, 0.3], ratios: [1, 2.32, 4.25] }) }]);
const evChime = (rng, sr) => seq(sr, 1.3, [0, 4, 7].map((s, i) => ({ at: 0.02 + i * 0.16, buf: ping(sr, { f: 660 * Math.pow(2, s / 12), dur: 0.9, decay: 0.3, harm: [1, 0.2] }), gain: 0.8 })));
const gateChime = (rng, sr) => seq(sr, 1.2, [7, 4, 0].map((s, i) => ({ at: 0.02 + i * 0.18, buf: ping(sr, { f: 587 * Math.pow(2, s / 12), dur: 0.8, decay: 0.25, harm: [1, 0.25] }), gain: 0.8 })));
const uiClick = (rng, sr) => seq(sr, 0.08, [{ at: 0.002, buf: click(rng, sr, 3800, 0.03) }]);
const uiChime = (rng, sr) => seq(sr, 0.7, [{ at: 0.01, buf: ping(sr, { f: 1318, dur: 0.6, decay: 0.15, harm: [1, 0.2] }) }]);
function babble(rng, sr) {
  // Indistinct, wordless speech-like murmur used under captioned voice lines.
  const d = 3.2, parts = []; let t = 0.03;
  while (t < d - 0.3) {
    const f = rr(rng, 120, 200), dur = rr(rng, 0.09, 0.2), v = [[700, 1200], [400, 2000], [300, 900], [600, 1700], [500, 1500]][Math.floor(rng() * 5)];
    parts.push({ at: t, buf: tone(sr, { dur, f0: (u) => f * (1 + 0.12 * Math.sin(Math.PI * u)), harm: harmRoll(12, 1), noise: 0.05, formants: [[v[0], 4, 1], [v[1], 5, 0.6]], env: (u) => Math.sin(Math.PI * u) }, rng) });
    t += dur + rr(rng, 0.01, 0.12) + (rng() < 0.12 ? 0.25 : 0);
  }
  const o = seq(sr, d, parts); biquad(o, 'lp', 3000, 0.707, sr); return o;
}

// ------------------------------------------------------------------ FOOTSTEPS
function step(rng, sr, surf) {
  let o;
  if (surf === 'pavers') { o = click(rng, sr, rr(rng, 1300, 1800), 0.05); mixInto(o, noiseBurst(sr, rng, { dur: 0.09, lo: 800, hi: 5000, env: (u) => 1 - u }), 0.02 * sr, 0.35); }
  else if (surf === 'asphalt') { o = noiseBurst(sr, rng, { dur: 0.1, lo: 300, hi: 2500, kind: 'pink', env: (u) => Math.pow(1 - u, 2) }); mixInto(o, ping(sr, { f: 140, dur: 0.06, decay: 0.015 }), 0, 0.5); }
  else if (surf === 'grass') { o = noiseBurst(sr, rng, { dur: 0.18, lo: 1500, hi: 7000, env: (u) => Math.sin(Math.PI * u) }); mixInto(o, ping(sr, { f: 90, dur: 0.08, decay: 0.02 }), 0, 0.4); }
  else if (surf === 'gravel') { o = secs(sr, 0.2); for (let k = 0; k < 40; k++) mixInto(o, noiseBurst(sr, rng, { dur: 0.006, fc: rr(rng, 2000, 6000), q: 3 }), rng() * 0.16 * sr, rr(rng, 0.3, 1)); }
  else if (surf === 'tile') { o = click(rng, sr, rr(rng, 2200, 2800), 0.09); mixInto(o, ping(sr, { f: 3600, dur: 0.12, decay: 0.03 }), 0.003 * sr, 0.3); }
  else if (surf === 'wood') { o = ping(sr, { f: rr(rng, 180, 240), dur: 0.15, decay: 0.035, harm: [1, 0.5, 0.25], ratios: [1, 2.6, 4.1] }); mixInto(o, click(rng, sr, 1500, 0.03), 0, 0.3); }
  else if (surf === 'carpet') { o = ping(sr, { f: 110, dur: 0.1, decay: 0.02 }); mixInto(o, noiseBurst(sr, rng, { dur: 0.06, lo: 200, hi: 1200, kind: 'pink' }), 0, 0.3); }
  else { o = noiseBurst(sr, rng, { dur: 0.22, fc: (u) => 1800 - 900 * u, q: 1.2, env: (u) => Math.pow(1 - u, 1.5) }); for (let k = 0; k < 6; k++) mixInto(o, ping(sr, { f: rr(rng, 700, 1500), dur: 0.05, decay: 0.012 }), rng() * 0.12 * sr, 0.2); } // wet: splash + droplets
  biquad(o, 'hp', 40, 0.707, sr);
  return fade(o, sr, 1, 10);
}

// ------------------------------------------------------------------ MUSIC INSTRUMENTS (rendered per pitch at MUSIC_SR)
export const INSTRUMENTS = {
  piano: { label: 'Felt piano', len: 4.5 },
  flute: { label: 'Bansuri-like flute (breath + vibrato)', len: 5.5 },
  pad: { label: 'Soft pad', len: 11 },
  tanpura: { label: 'Tanpura-like drone pluck', len: 5.5 },
  rabab: { label: 'Rabab-like pluck', len: 2.6 },
  handpan: { label: 'Handpan bell', len: 4.5 },
  drumLo: { label: 'Soft frame drum (low)', len: 0.8 },
  drumHi: { label: 'Soft frame drum (high)', len: 0.4 },
  shaker: { label: 'Shaker', len: 0.25 },
};
export function renderNote(inst, midi, seed = 1, sr = MUSIC_SR) {
  const rng = mulberry32((hashStr(inst) ^ (midi * 7919) ^ (seed * 104729)) >>> 0);
  const f = mtof(midi), L = INSTRUMENTS[inst].len, n = Math.round(L * sr), o = new Float32Array(n);
  if (inst === 'piano') {
    // Felt piano: inharmonic partials, 3 detuned strings, soft hammer, faster HF decay, low-passed.
    const B = 0.00035, det = [0.9995, 1.0006];
    for (let k = 1; k <= 10; k++) {
      const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > sr * 0.42) break;
      const a = Math.pow(k, -1.3) * (k === 1 ? 1 : 0.8), tau = 2.6 / (1 + 0.35 * (k - 1)) * (midi > 72 ? 0.7 : 1);
      for (const d of det) partial(o, fk * d, a / 2, tau, sr, rng());
    }
    for (let i = 0; i < n; i++) { const t = i / sr; o[i] *= Math.min(1, t / 0.006); }
    mixInto(o, noiseBurst(sr, rng, { dur: 0.03, lo: 100, hi: 1200, kind: 'pink', env: (u) => 1 - u }), 0, 0.05);
    biquad(o, 'lp', Math.min(3000, f * 6), 0.6, sr);
  } else if (inst === 'flute') {
    // Bansuri-like: near-sine fundamental, weak 2nd/3rd, breath noise, pitch scoop, delayed vibrato.
    let ph = 0; const br = white(rng, n); const breath = svf(br, sr, f * 2, 2, 'bp'); const hiss = filt(br, 'hp', 4000, 0.7, sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr; const vib = 1 + 0.006 * Math.min(1, Math.max(0, t - 0.45) / 0.6) * fsin(5.1 * t); const scoop = 1 - 0.02 * Math.exp(-t / 0.08);
      ph += (f * vib * scoop) / sr;
      const a = Math.min(1, t / 0.12) * (0.85 + 0.15 * fsin(0.4 * t));
      o[i] = a * (fsin(ph) + 0.12 * fsin(ph * 2) + 0.05 * fsin(ph * 3)) + a * (breath[i] * 0.18 + hiss[i] * 0.04) + Math.exp(-t / 0.05) * br[i] * 0.15;
    }
  } else if (inst === 'pad') {
    // Soft pad: detuned additive saw voices, slow attack, gently low-passed and chorused.
    for (const d of [0.996, 1, 1.004, 2.002]) {
      const g = d > 2 ? 0.25 : 1; const ph0 = rng();
      for (let k = 1; k <= 10; k++) { const fk = f * d * k; if (fk > 2400) break; partial(o, fk, g / Math.pow(k, 1.6), Infinity, sr, ph0 * k); }
    }
    for (let i = 0; i < n; i++) { const t = i / sr; o[i] *= Math.min(1, t / 2.5) * Math.min(1, (L - t) / 2.5) * (0.85 + 0.15 * fsin(0.23 * t)); }
    biquad(o, 'lp', 1400, 0.5, sr);
  } else if (inst === 'tanpura') {
    // Tanpura-like: rich harmonic pluck with a moving "jawari" spectral peak and long decay.
    for (let k = 1; k <= 26; k++) {
      const fk = f * k; if (fk > sr * 0.42) break;
      const tmp = partial(new Float32Array(n), fk, Math.pow(k, -0.7), 3.2 / (1 + 0.04 * k), sr, rng());
      let j = 1;
      for (let i = 0; i < n; i++) { if ((i & 255) === 0) { const kc = 18 - 12 * Math.min(1, i / sr / 3.5); j = 1 + 1.8 * Math.exp(-Math.pow((k - kc) / 3, 2)); } o[i] += tmp[i] * j; }
    }
    for (let i = 0; i < n; i++) o[i] *= Math.min(1, i / (sr * 0.01));
  } else if (inst === 'rabab') {
    // Rabab-like: Karplus-Strong plucked string with a resonant skin/body.
    const D = sr / f, len = Math.ceil(D) + 2, line = new Float32Array(len); for (let i = 0; i < len; i++) line[i] = rng() * 2 - 1;
    let w = 0, last = 0; const fb = 0.996 - Math.max(0, midi - 60) * 0.0006;
    for (let i = 0; i < n; i++) {
      const rp = (w - D + len * 4) % len, i0 = Math.floor(rp), fr = rp - i0, y = line[i0 % len] * (1 - fr) + line[(i0 + 1) % len] * fr;
      const v = fb * (0.5 * y + 0.5 * last); last = y; line[w] = v; w = (w + 1) % len; o[i] = y;
    }
    const body = filt(o, 'bp', 280, 2, sr), body2 = filt(o, 'bp', 950, 3, sr);
    for (let i = 0; i < n; i++) o[i] = o[i] * 0.6 + body[i] * 0.8 + body2[i] * 0.4;
    biquad(o, 'lp', 4500, 0.7, sr);
  } else if (inst === 'handpan') {
    // Handpan: fundamental, octave and compound fifth (tuned), faint inharmonic shimmer, soft strike.
    const P = [[1, 1, 3.2], [2, 0.45, 2.2], [3, 0.22, 1.5], [4.17, 0.05, 0.6], [5.3, 0.03, 0.4]];
    for (const [r, a, tau] of P) { const fk = f * r; if (fk > sr * 0.42) continue; partial(o, fk, a, tau, sr); }
    for (let i = 0; i < n; i++) o[i] *= 1 + 0.04 * fsin(4.5 * i / sr);
    for (let i = 0; i < n; i++) o[i] *= Math.min(1, i / (sr * 0.004));
    mixInto(o, noiseBurst(sr, rng, { dur: 0.02, lo: 80, hi: 900, kind: 'pink' }), 0, 0.08);
  } else if (inst === 'drumLo' || inst === 'drumHi') {
    const lo = inst === 'drumLo', f0 = lo ? 95 : 320;
    for (let i = 0; i < n; i++) { const t = i / sr; o[i] = fsin(f0 * (1 + (lo ? 0.5 : 0.2) * Math.exp(-t / 0.03)) * t) * Math.exp(-t / (lo ? 0.22 : 0.07)); }
    mixInto(o, noiseBurst(sr, rng, { dur: lo ? 0.05 : 0.03, lo: lo ? 200 : 900, hi: lo ? 1500 : 5000, env: (u) => 1 - u }), 0, lo ? 0.2 : 0.35);
  } else if (inst === 'shaker') {
    const s = noiseBurst(sr, rng, { dur: L, lo: 4500, hi: 10000, env: (u) => Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u) }); o.set(s.subarray(0, n));
  }
  removeDC(o);
  return normalize(fade(o, sr, 1, 60), 0.8);
}

// ------------------------------------------------------------------ REGISTRY
// cat: bird | animal | weather | ambience | forecourt | player | ui | voice
// bus: mixer bus. band: [lo, hi] Hz documented dominant range (spectral check).
// ref: distance (m) at which the sound plays at its nominal level; range: cull beyond.
// loop: true for seamless loops. vars: number of seeded variants. gain: relative level.
const R = (cat, bus, label, render, o = {}) => ({ cat, bus, label, render, vars: o.loop ? 1 : 3, ref: 3, range: 60, gain: 1, sr: o.loop || o.heavy ? LOOP_SR : SR, ...o });
export const RECIPES = {
  // birds (R10)
  koel: R('bird', 'nature', 'Asian koel — rising "ko-el" bouts', koel, { band: [700, 2600], ref: 6, range: 160, gain: 0.9, info: 'Male call: "ko-el", second syllable up-slurred; a bout of 6–9 notes climbs and accelerates. Dominant 0.8–2.2 kHz.' }),
  cuckoo: R('bird', 'nature', 'Common cuckoo — falling "cu-ckoo"', cuckoo, { band: [450, 900], ref: 6, range: 150, gain: 0.85, info: 'Two hooting notes, the second about a third lower (≈ 0.7 → 0.56 kHz), repeated ~1 per second.' }),
  hawkCuckoo: R('bird', 'nature', 'Common hawk-cuckoo — "pee-pee-ah"', hawkCuckoo, { band: [1000, 3300], ref: 5, range: 140, gain: 0.8, info: '"Brain-fever" 3-note phrase, series climbing in pitch (≈ 1.2–2.2 kHz).' }),
  parakeet: R('bird', 'nature', 'Rose-ringed parakeet — screech', parakeet, { band: [1500, 9000], ref: 4, range: 110, gain: 0.7, info: 'Harsh "kee-ak" screeches, fundamental ≈ 2.5–3.5 kHz with harmonics and noise.' }),
  crow: R('bird', 'nature', 'House crow — "kaa"', crow, { band: [400, 3200], ref: 4, range: 120, gain: 0.7, info: 'Nasal, harsh caw, F0 ≈ 0.55–0.65 kHz, energy up to ~3 kHz.' }),
  myna: R('bird', 'nature', 'Common myna — gurgles and whistles', myna, { band: [600, 4500], ref: 3, range: 80, gain: 0.7, info: 'Varied whistles (1.5–3 kHz), gurgles (0.7–1.1 kHz) and clicks.' }),
  bulbul: R('bird', 'nature', 'Red-vented bulbul — cheery phrase', bulbul, { band: [1000, 4200], ref: 3, range: 80, gain: 0.7, info: 'Liquid 3–5 note "be-care-ful" phrase, ≈ 1.5–2.7 kHz.' }),
  magpieRobin: R('bird', 'nature', 'Oriental magpie-robin — song', magpieRobin, { band: [1500, 6500], ref: 3, range: 90, gain: 0.7, info: 'Rich, varied whistled song with trills, ≈ 2–4.5 kHz.' }),
  sparrow: R('bird', 'nature', 'House sparrow — chirps', sparrow, { band: [2400, 8000], ref: 2, range: 50, gain: 0.6, info: 'Repeated "cheep" notes with a quick down-up contour, ≈ 3–5 kHz.' }),
  laughingDove: R('bird', 'nature', 'Laughing dove — soft "coo-coo-rru"', laughingDove, { band: [300, 800], ref: 3, range: 60, gain: 0.7, info: 'Soft bubbling 5-note coo, ≈ 0.45–0.55 kHz.' }),
  hoopoe: R('bird', 'nature', 'Hoopoe — "oop-oop-oop"', hoopoe, { band: [350, 800], ref: 4, range: 90, gain: 0.8, info: 'Hollow "oop-oop-oop", usually 3 notes, ≈ 0.5 kHz.' }),
  peafowl: R('bird', 'animals', 'Indian peafowl — "may-awe"', peafowl, { band: [400, 3000], ref: 8, range: 200, gain: 0.9, info: 'Loud trumpeting call rising then falling, F0 ≈ 0.5–0.85 kHz with strong harmonics.' }),
  owlet: R('bird', 'nature', 'Spotted owlet — dusk chatter', owlet, { band: [1000, 4500], ref: 3, range: 90, gain: 0.7, info: 'Harsh chattering "chirurr-chirurr", ≈ 1.6–2.4 kHz.' }),
  kite: R('bird', 'nature', 'Black kite — whinnying whistle', kite, { band: [1500, 4500], ref: 8, range: 200, gain: 0.6, info: 'Thin descending whistle with a whinnying warble, ≈ 3.3 → 2.4 kHz.' }),
  pigeon: R('bird', 'nature', 'Rock pigeon — "oo-roo-coo"', pigeon, { band: [200, 1300], ref: 2, range: 45, gain: 0.7, info: 'Low throaty coo, F0 ≈ 0.37–0.47 kHz.' }),
  duck: R('bird', 'animals', 'Mallard duck — quack series', duck, { band: [300, 2800], ref: 3, range: 70, gain: 0.8, info: 'Descending nasal "quaack" series, F0 ≈ 0.38–0.44 kHz, nasal formant ≈ 1.1 kHz.' }),
  swan: R('bird', 'animals', 'Swan — soft honk', swan, { band: [350, 2400], ref: 4, range: 80, gain: 0.7, info: 'Soft trumpet-like honk, F0 ≈ 0.47–0.56 kHz.' }),
  // animals (R17)
  dogChow: R('animal', 'animals', 'Chow Chow — deep gruff bark', dogChow, { band: [100, 1900], ref: 4, range: 90, info: 'Low growl (~120 Hz) then deep, rough "woof", F0 ≈ 250 Hz.' }),
  dogHuskyHowl: R('animal', 'animals', 'Siberian Husky — howl', dogHuskyHowl, { band: [250, 1600], ref: 5, range: 140, info: 'Smooth rising-falling howl, F0 ≈ 400–630 Hz, slow vibrato.' }),
  dogHuskyTalk: R('animal', 'animals', 'Siberian Husky — "talking"', dogHuskyTalk, { band: [250, 2200], ref: 4, range: 90, info: '"Awoo-wa-wa" vocal run with wide pitch swings (0.38–0.72 kHz) and vowel changes.' }),
  dogCorgi: R('animal', 'animals', 'Pembroke Corgi — sharp bark', dogCorgi, { band: [400, 3200], ref: 3, range: 80, info: 'High, sharp, short barks, F0 ≈ 0.6 kHz, bright formants.' }),
  dogPug: R('animal', 'animals', 'Pug — snorts', dogPug, { band: [100, 1600], ref: 2, range: 35, info: 'Nasal fluttery snorts and a short grunt.' }),
  dogRetriever: R('animal', 'animals', 'Golden Retriever — soft woof', dogRetriever, { band: [150, 1500], ref: 3, range: 70, info: 'Soft, rounded woof, F0 ≈ 0.3 kHz.' }),
  dogBeagle: R('animal', 'animals', 'Beagle — bay', dogBeagle, { band: [300, 1900], ref: 5, range: 130, info: 'Long melodic "aroooo" bay with strong vibrato, F0 ≈ 0.43–0.54 kHz.' }),
  dogGSD: R('animal', 'animals', 'German Shepherd — alert bark', dogGSD, { band: [250, 2600], ref: 4, range: 110, info: 'Strong, rapid alert barks, F0 ≈ 0.38 kHz.' }),
  dogLab: R('animal', 'animals', 'Labrador — woof', dogLab, { band: [200, 1900], ref: 4, range: 90, info: 'Medium woof, F0 ≈ 0.32 kHz.' }),
  catMeow: R('animal', 'animals', 'Cat — meow', catMeow, { band: [400, 2600], ref: 2, range: 35, info: '"Mi-a-ow", F0 ≈ 0.5–0.8 kHz, vowel formants moving i → a → u.' }),
  catChirp: R('animal', 'animals', 'Cat — chirp', catChirp, { band: [400, 2800], ref: 2, range: 25, info: 'Short up-slurred "mrrp", ≈ 0.6–1 kHz.' }),
  catTrill: R('animal', 'animals', 'Cat — trill', catTrill, { band: [250, 1600], ref: 2, range: 25, info: 'Rolled closed-mouth "brrrp", F0 ≈ 0.5 kHz, 26 Hz flutter.' }),
  catPurr: R('animal', 'animals', 'Cat — purr (~25 Hz)', catPurr, { band: [15, 800], ref: 1, range: 8, gain: 1.2, purr: true, info: 'Laryngeal pulses at ≈ 25 Hz on inhale and exhale; heard as a rhythmic low texture.' }),
  horseWhinny: R('animal', 'animals', 'Horse — whinny', horseWhinny, { band: [300, 3600], ref: 6, range: 150, info: 'High tremulous start (~1 kHz) descending to ~0.35 kHz.' }),
  horseNicker: R('animal', 'animals', 'Horse — nicker', horseNicker, { band: [60, 1000], ref: 2, range: 30, info: 'Low pulsed "huh-huh-huh", F0 ≈ 0.1 kHz.' }),
  horseSnort: R('animal', 'animals', 'Horse — snort', horseSnort, { band: [80, 2600], ref: 3, range: 45, info: 'Fluttering nostril snort, noise 0.3–1.5 kHz.' }),
  hoofHard: R('animal', 'animals', 'Hoofbeats — paving', (r, s) => hoofs(r, s, true), { band: [200, 4500], ref: 3, range: 50, info: 'Four-beat walk; resonant clop with grit on hard surfaces.' }),
  hoofSoft: R('animal', 'animals', 'Hoofbeats — grass/earth', (r, s) => hoofs(r, s, false), { band: [40, 1200], ref: 3, range: 35, info: 'Four-beat walk; dull thuds on soft ground.' }),
  deerBleat: R('animal', 'animals', 'Deer — bleat', deerBleat, { band: [300, 2600], ref: 3, range: 60, info: 'Nasal bleat, F0 ≈ 0.5 kHz.' }),
  fawnMew: R('animal', 'animals', 'Fawn — mew', fawnMew, { band: [500, 3200], ref: 2, range: 40, info: 'Higher, softer mew, F0 ≈ 0.85–1 kHz.' }),
  parrotSquawk: R('animal', 'animals', 'Parrot — squawk', parrotSquawk, { band: [900, 5500], ref: 3, range: 90, info: 'Harsh broadband squawk, F0 ≈ 1.3–1.7 kHz.' }),
  parrotWhistle: R('animal', 'animals', 'Parrot — whistle', parrotWhistle, { band: [1400, 3600], ref: 3, range: 70, info: 'Learned two-part whistle, 1.6–2.9 kHz.' }),
  parrotMimic: R('animal', 'animals', 'Parrot — mimics the kiosk beep', parrotMimic, { band: [1400, 3600], ref: 3, range: 60, info: 'Simple mimicry of a two-tone beep.' }),
  goatBleat: R('animal', 'animals', 'Goat — bleat', goatBleat, { band: [250, 2600], ref: 3, range: 70, info: 'Tremulous "meh-eh-eh", F0 ≈ 0.36–0.43 kHz, 8 Hz tremolo.' }),
  rabbitThump: R('animal', 'animals', 'Rabbit — thump', rabbitThump, { band: [30, 500], ref: 1, range: 15, info: 'Hind-foot thump, energy below ~0.3 kHz.' }),
  // weather & nature beds (R9)
  windRumble: R('weather', 'ambience', 'Wind — low rumble', windRumble, { loop: true }),
  windWhoosh: R('weather', 'ambience', 'Wind — gust whoosh', windWhoosh, { loop: true }),
  windWhistle: R('weather', 'ambience', 'Wind — whistle in canopy ribs', windWhistle, { loop: true, ref: 6, range: 80 }),
  leavesNeem: R('weather', 'nature', 'Leaves — neem (fine)', (r, s) => leaves(r, s, 'neem'), { loop: true, ref: 4, range: 40 }),
  leavesGulmohar: R('weather', 'nature', 'Leaves — gulmohar (soft)', (r, s) => leaves(r, s, 'gulmohar'), { loop: true, ref: 4, range: 40 }),
  leavesPeepal: R('weather', 'nature', 'Leaves — peepal (flutter)', (r, s) => leaves(r, s, 'peepal'), { loop: true, ref: 4, range: 40 }),
  leavesPalm: R('weather', 'nature', 'Leaves — palm (clatter)', (r, s) => leaves(r, s, 'palm'), { loop: true, ref: 4, range: 40 }),
  leavesBamboo: R('weather', 'nature', 'Leaves — bamboo (clack)', (r, s) => leaves(r, s, 'bamboo'), { loop: true, ref: 4, range: 40 }),
  rainCanopy: R('weather', 'ambience', 'Rain — drumming on the metal canopy', (r, s) => rainLoop(r, s, 'canopy'), { loop: true }),
  rainLeaves: R('weather', 'ambience', 'Rain — on leaves', (r, s) => rainLoop(r, s, 'leaves'), { loop: true }),
  rainRoof: R('weather', 'ambience', 'Rain — on car roofs', (r, s) => rainLoop(r, s, 'roof'), { loop: true }),
  rainGlass: R('weather', 'ambience', 'Rain — on glass', (r, s) => rainLoop(r, s, 'glass'), { loop: true }),
  rainGround: R('weather', 'ambience', 'Rain — on paving', (r, s) => rainLoop(r, s, 'ground'), { loop: true }),
  rainLake: R('weather', 'ambience', 'Rain — on the lake', (r, s) => rainLoop(r, s, 'lake'), { loop: true, ref: 8, range: 70 }),
  thunderNear: R('weather', 'ambience', 'Thunder — near crack and roll', (r, s) => thunder(r, s, true), { vars: 2, heavy: true }),
  thunderFar: R('weather', 'ambience', 'Thunder — distant rumble', (r, s) => thunder(r, s, false), { vars: 2, heavy: true }),
  cicadas: R('weather', 'nature', 'Cicadas — daytime heat', cicadas, { loop: true, ref: 8, range: 60 }),
  cricket: R('weather', 'nature', 'Cricket chirp (rate by temperature)', cricketChirp, { band: [3500, 6000], ref: 2, range: 30, gain: 0.5 }),
  frog: R('weather', 'nature', 'Frogs — after rain by the lake', frog, { band: [150, 1500], ref: 3, range: 60, gain: 0.7 }),
  lakeLap: R('ambience', 'nature', 'Lake — lapping water', lakeLap, { loop: true, ref: 6, range: 40 }),
  waterfall: R('ambience', 'nature', 'Lake — small waterfall', waterfall, { loop: true, ref: 4, range: 50 }),
  cityMurmur: R('ambience', 'city', 'City — crowd murmur (walla)', cityMurmur, { loop: true }),
  trafficBed: R('ambience', 'city', 'City — traffic bed', trafficBed, { loop: true, ref: 15, range: 250 }),
  hornCar: R('ambience', 'city', 'Horn tap — car', (r, s) => horn(r, s, 'car'), { ref: 8, range: 200, gain: 0.5 }),
  hornMoto: R('ambience', 'city', 'Horn tap — motorcycle', (r, s) => horn(r, s, 'moto'), { ref: 8, range: 160, gain: 0.45 }),
  hornBus: R('ambience', 'city', 'Horn tap — bus', (r, s) => horn(r, s, 'bus'), { ref: 10, range: 250, gain: 0.5 }),
  hornRickshaw: R('ambience', 'city', 'Horn tap — rickshaw', (r, s) => horn(r, s, 'rickshaw'), { ref: 8, range: 150, gain: 0.45 }),
  engineCar: R('ambience', 'city', 'Engine — car (Doppler)', (r, s) => engine(r, s, 'car'), { loop: true, ref: 5, range: 90 }),
  engineMoto: R('ambience', 'city', 'Engine — 70 cc motorcycle', (r, s) => engine(r, s, 'moto'), { loop: true, ref: 4, range: 90 }),
  engineRickshaw: R('ambience', 'city', 'Engine — two-stroke rickshaw', (r, s) => engine(r, s, 'rickshaw'), { loop: true, ref: 4, range: 110 }),
  engineDiesel: R('ambience', 'city', 'Engine — bus/truck diesel', (r, s) => engine(r, s, 'diesel'), { loop: true, ref: 8, range: 150 }),
  // road and city layers (round 2): see trafficNear / trafficFar / cityDistant / passBy
  trafficNear: R('ambience', 'city', 'Road — near tyre hiss and pass swells', trafficNear, { loop: true, ref: 12, range: 220, band: [30, 4000] }),
  trafficFar: R('ambience', 'city', 'Road — far rumble', trafficFar, { loop: true, band: [20, 400] }),
  cityDistant: R('ambience', 'city', 'Distant city bed', cityDistant, { loop: true, band: [30, 1200] }),
  passRickshaw: R('ambience', 'city', 'Rickshaw passing (two-stroke, Doppler)', (r, s) => passBy(r, s, 'rickshaw'), { vars: 2, ref: 6, range: 160, band: [60, 2500], info: 'Two-stroke buzz, firing ≈ 60 Hz with strong harmonics; ≈ 5.5 % Doppler drop at closest approach.' }),
  passMoto: R('ambience', 'city', '70 cc motorcycle passing (Doppler)', (r, s) => passBy(r, s, 'moto'), { vars: 2, ref: 5, range: 140, band: [60, 2000], info: 'Four-stroke single, firing ≈ 36 Hz at cruise; ≈ 6.5 % Doppler drop.' }),
  // forecourt
  dispenserBeep: R('forecourt', 'forecourt', 'Dispenser keypad beeps', dispenserBeep, { band: [1900, 3200], ref: 1.5, range: 22, gain: 0.45 }),
  engineIdle: R('forecourt', 'forecourt', 'Car idling in the lane', engineIdle, { loop: true, band: [20, 400], ref: 3, range: 35 }),
  canopyHum: R('forecourt', 'forecourt', 'Canopy LED-driver hum at night', canopyHum, { loop: true, band: [80, 600], ref: 5, range: 30 }),
  washIdle: R('forecourt', 'forecourt', 'AutoWash plant idling', washIdle, { loop: true, band: [60, 2500], ref: 4, range: 40 }),
  roomTone: R('ambience', 'ambience', 'Shop / café room tone (HVAC, chillers)', roomTone, { loop: true, band: [30, 500] }),
  pumpHum: R('forecourt', 'forecourt', 'Dispenser pump motor hum', pumpHum, { loop: true, ref: 2, range: 30 }),
  nozzleClick: R('forecourt', 'forecourt', 'Nozzle lift / hang-up click', nozzleClick, { ref: 2, range: 25 }),
  shutoffClick: R('forecourt', 'forecourt', 'Nozzle auto shut-off click', shutoffClick, { ref: 2, range: 30 }),
  hoseDrag: R('forecourt', 'forecourt', 'Hose dragging on paving', hoseDrag, { ref: 2, range: 20 }),
  receiptPrinter: R('forecourt', 'forecourt', 'Receipt printer', receiptPrinter, { ref: 1.5, range: 18, vars: 1 }),
  kioskBeep: R('forecourt', 'ui', 'Kiosk beep', kioskBeep, { ref: 1.5, range: 20, vars: 1, gain: 0.6 }),
  washBrushes: R('forecourt', 'forecourt', 'AutoWash — brushes', washBrushes, { loop: true, ref: 4, range: 50 }),
  washDryer: R('forecourt', 'forecourt', 'AutoWash — dryers', washDryer, { loop: true, ref: 4, range: 60 }),
  washSpray: R('forecourt', 'forecourt', 'AutoWash — spray arches', washSpray, { loop: true, ref: 4, range: 45 }),
  compressor: R('forecourt', 'forecourt', 'Air compressor', compressor, { loop: true, ref: 3, range: 40 }),
  impactWrench: R('forecourt', 'forecourt', 'AutoCare — impact wrench', impactWrench, { ref: 3, range: 60 }),
  espressoGrinder: R('forecourt', 'forecourt', 'VIBE — espresso grinder', espressoGrinder, { ref: 2, range: 25, vars: 2 }),
  espressoSteam: R('forecourt', 'forecourt', 'VIBE — steam wand', espressoSteam, { ref: 2, range: 25, vars: 2 }),
  cupClink: R('forecourt', 'forecourt', 'VIBE — cup clink', cupClink, { ref: 1.5, range: 15 }),
  evChime: R('forecourt', 'ui', 'EV charger chime', evChime, { ref: 2, range: 25, vars: 1, gain: 0.5 }),
  gateChime: R('forecourt', 'ui', 'Gate welcome chime', gateChime, { ref: 4, range: 40, vars: 1, gain: 0.5 }),
  // player
  stepPavers: R('player', 'player', 'Footstep — pavers', (r, s) => step(r, s, 'pavers'), { vars: 4, gain: 0.35 }),
  stepAsphalt: R('player', 'player', 'Footstep — asphalt', (r, s) => step(r, s, 'asphalt'), { vars: 4, gain: 0.35 }),
  stepGrass: R('player', 'player', 'Footstep — grass', (r, s) => step(r, s, 'grass'), { vars: 4, gain: 0.3 }),
  stepGravel: R('player', 'player', 'Footstep — gravel', (r, s) => step(r, s, 'gravel'), { vars: 4, gain: 0.35 }),
  stepTile: R('player', 'player', 'Footstep — tile', (r, s) => step(r, s, 'tile'), { vars: 4, gain: 0.3 }),
  stepWood: R('player', 'player', 'Footstep — wood deck', (r, s) => step(r, s, 'wood'), { vars: 4, gain: 0.35 }),
  stepCarpet: R('player', 'player', 'Footstep — carpet', (r, s) => step(r, s, 'carpet'), { vars: 4, gain: 0.3 }),
  stepWet: R('player', 'player', 'Footstep — wet', (r, s) => step(r, s, 'wet'), { vars: 4, gain: 0.35 }),
  // ui + voice
  uiClick: R('ui', 'ui', 'UI click', uiClick, { vars: 1, gain: 0.4 }),
  uiChime: R('ui', 'ui', 'UI chime', uiChime, { vars: 1, gain: 0.35 }),
  babble: R('voice', 'voice', 'Wordless speech murmur (under captions)', babble, { vars: 4, gain: 0.45 }),
};
export const RECIPE_NAMES = Object.keys(RECIPES);

/** Render a recipe variant. Deterministic for (name, variant). Returns { sr, data }. */
export function renderRecipe(name, variant = 0, srIn) {
  const r = RECIPES[name]; if (!r) throw new Error(`unknown recipe ${name}`);
  const sr = srIn || r.sr;
  const rng = mulberry32((hashStr(name) ^ Math.imul(variant + 1, 0x9E3779B1)) >>> 0);
  let data = r.render(rng, sr);
  removeDC(data);
  if (!r.loop) data = fade(data, sr, 1, 15);
  normalize(data, 0.8);
  return { sr, data };
}

// ------------------------------------------------------------------ IMPULSE RESPONSES (reverb zones)
export const REVERB_ZONES = {
  open: { label: 'Open park', rt60: 0.5, er: [[0.011, 0.25]], bright: 0.5, wet: 0.06 },
  canopy: { label: 'Under the metal canopy', rt60: 0.95, er: [[0.037, 0.5], [0.074, 0.25], [0.019, 0.2]], bright: 0.85, wet: 0.16 },
  cafe: { label: 'VIBE café', rt60: 0.75, er: [[0.009, 0.35], [0.017, 0.3], [0.029, 0.2]], bright: 0.4, wet: 0.18 },
  store: { label: 'Shop Stop', rt60: 0.85, er: [[0.012, 0.3], [0.023, 0.3], [0.041, 0.2]], bright: 0.55, wet: 0.17 },
  washroom: { label: 'Washroom tiles', rt60: 1.4, er: [[0.006, 0.5], [0.011, 0.4], [0.017, 0.35]], bright: 0.95, wet: 0.3 },
  tunnel: { label: 'AutoWash tunnel', rt60: 1.8, er: [[0.012, 0.5], [0.024, 0.4], [0.036, 0.35], [0.048, 0.3]], bright: 0.8, wet: 0.32 },
  lounge: { label: 'Lounge', rt60: 0.5, er: [[0.008, 0.3], [0.015, 0.2]], bright: 0.35, wet: 0.12 },
  quiet: { label: 'Musalla (carpeted, quiet)', rt60: 0.55, er: [[0.008, 0.2]], bright: 0.25, wet: 0.08 },
};
/** Stereo IR: early reflections + exponentially decaying noise with HF damping. */
export function impulseResponse(kind, sr = 32000, seed = 7) {
  const Z = REVERB_ZONES[kind] || REVERB_ZONES.open, rng = mulberry32((hashStr(kind) ^ seed) >>> 0);
  const len = Math.round(sr * Math.min(3, Z.rt60 * 1.3 + 0.05)), out = [];
  for (let ch = 0; ch < 2; ch++) {
    const o = white(rng, len), tau = Z.rt60 / 6.91;
    const lo = filt(o, 'lp', 900 + 5000 * Z.bright, 0.7, sr);
    for (let i = 0; i < len; i++) { const t = i / sr; const hfK = Math.exp(-t / (tau * (0.35 + 0.5 * Z.bright))); o[i] = (lo[i] * (1 - hfK) + o[i] * hfK) * Math.exp(-t / tau) * Math.min(1, t / 0.004); }
    for (const [d, g] of Z.er) { const j = Math.round((d * (ch ? 1.07 : 1)) * sr); if (j < len) o[j] += g * (ch ? -1 : 1); }
    normalize(o, 0.6); out.push(o);
  }
  return out;
}

// ------------------------------------------------------------------ ANALYSIS (used by tests and tools/render-audio.mjs)
/** In-place iterative radix-2 FFT on re/im arrays (length power of two). */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k], br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi; re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
/** Welch-averaged power spectrum (Hann). Returns Float64Array of nfft/2 bins. */
export function powerSpectrum(x, nfft = 2048) {
  const hop = nfft / 2, P = new Float64Array(nfft / 2), re = new Float64Array(nfft), im = new Float64Array(nfft); let frames = 0;
  for (let s = 0; s + nfft <= Math.max(nfft, x.length); s += hop) {
    for (let i = 0; i < nfft; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (nfft - 1)); re[i] = (x[s + i] || 0) * w; im[i] = 0; }
    fft(re, im); for (let k = 0; k < nfft / 2; k++) P[k] += re[k] * re[k] + im[k] * im[k]; frames++;
  }
  for (let k = 0; k < P.length; k++) P[k] /= frames || 1;
  return P;
}
/** Spectral sanity check: share of energy inside [lo, hi] and the spectral peak. */
export function spectralCheck(x, sr, band, { minFrac = 0.6, nfft = 2048 } = {}) {
  const P = powerSpectrum(x, nfft), bin = sr / nfft; let tot = 0, inb = 0, pk = 0, pkK = 0, cen = 0;
  for (let k = 1; k < P.length; k++) { const f = k * bin; tot += P[k]; cen += f * P[k]; if (f >= band[0] && f <= band[1]) inb += P[k]; if (P[k] > pk) { pk = P[k]; pkK = k; } }
  const frac = tot > 0 ? inb / tot : 0, peak = pkK * bin, centroid = tot > 0 ? cen / tot : 0;
  return { ok: frac >= minFrac && peak >= band[0] && peak <= band[1], frac, peak, centroid };
}
/** Dominant periodicity (Hz) of the amplitude envelope between fmin and fmax (purr check). */
export function envelopeRate(x, sr, fmin = 10, fmax = 60) {
  const dec = 16, n = Math.floor(x.length / dec), e = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { let m = 0; for (let j = 0; j < dec; j++) m = Math.max(m, Math.abs(x[i * dec + j])); a = a * 0.6 + m * 0.4; e[i] = a; }
  let mean = 0; for (let i = 0; i < n; i++) mean += e[i]; mean /= n || 1; for (let i = 0; i < n; i++) e[i] -= mean;
  const esr = sr / dec; let best = 0, bestLag = 0;
  for (let lag = Math.floor(esr / fmax); lag <= Math.ceil(esr / fmin); lag++) { let s = 0; for (let i = 0; i + lag < n; i++) s += e[i] * e[i + lag]; if (s > best) { best = s; bestLag = lag; } }
  return bestLag ? esr / bestLag : 0;
}
