// Offline audio renderer and checker (WS12.5 / G15). Pure Node, no browser.
//   node tools/render-audio.mjs [--no-wav] [--only koel,cuckoo] [--minutes 10]
// Renders every recipe in src/sim/soundrecipes.js to docs/audio/sfx/<name>.wav and a
// spectrogram PNG (docs/audio/spectrograms/<name>.png), runs the spectral sanity check
// for every bird/animal recipe against its documented band, renders the generative
// score for N minutes (default 10) and checks: peak < -1 dBFS, no DC offset, no exact
// repetition. Writes docs/audio/report.md and report.json. Exit code 1 on any failure.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECIPES, renderRecipe, renderNote, spectralCheck, envelopeRate, fft, MUSIC_SR, INSTRUMENTS } from '../src/sim/soundrecipes.js';
import { createComposer, eventGain, INST_MIX, MUSIC_MASTER, repeatedNgrams, MODES, modeFor } from '../src/sim/music.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'docs/audio');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const WAV = !args.includes('--no-wav');
const only = opt('only', '') ? opt('only').split(',') : null;
const MINUTES = Number(opt('minutes', 10));
for (const d of ['', 'sfx', 'spectrograms']) mkdirSync(resolve(OUT, d), { recursive: true });

// ---------------------------------------------------------------- WAV + PNG writers
function wav(path, chans, sr) {
  const n = chans[0].length, nc = chans.length, b = Buffer.alloc(44 + n * nc * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * nc * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(nc, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * nc * 2, 28); b.writeUInt16LE(nc * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * nc * 2, 40);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chans[c][i] * 32767))), o); o += 2; }
  writeFileSync(path, b);
}
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const x of buf) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
// 3x5 bitmap font for labels
const FONT = { A: '7d7d5', B: '6d6d6', C: '74447', D: '65556', E: '74747', F: '74744', G: '74557', H: '55755', I: '72227', J: '11157', K: '55655', L: '44447', M: '57755', N: '75555', O: '75557', P: '75744', Q: '7557f', R: '75765', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71111', 8: '75757', 9: '75711', ' ': '00000', '-': '00700', '.': '00002', k: '44655', H2: '' };
function text(rgb, w, h, x0, y0, s, col = [255, 255, 255], scale = 2) {
  let x = x0;
  for (const ch of String(s).toUpperCase()) {
    const g = FONT[ch] || FONT[' '];
    for (let r = 0; r < 5; r++) { const bits = parseInt(g[r], 16); for (let c = 0; c < 3; c++) if (bits & (4 >> c)) for (let a = 0; a < scale; a++) for (let b = 0; b < scale; b++) { const px = x + c * scale + a, py = y0 + r * scale + b; if (px < w && py < h && px >= 0 && py >= 0) { const i = (py * w + px) * 3; rgb[i] = col[0]; rgb[i + 1] = col[1]; rgb[i + 2] = col[2]; } } }
    x += 4 * scale;
  }
}
function colour(v) { // dark blue -> magenta -> orange -> pale yellow
  const r = Math.min(1, Math.max(0, v * 1.7 - 0.2)), g = Math.min(1, Math.max(0, v * 1.6 - 0.65)), b = Math.min(1, Math.max(0, 0.25 + v * 1.4 - Math.max(0, v - 0.55) * 2.4));
  return [r * 255, g * 255, b * 255];
}
/** Spectrogram image: log-magnitude STFT, 0..fmax Hz, with 1 kHz grid, band markers and a label. */
function spectrogram(x, sr, { w = 520, h = 200, fmax = 8000, label = '', band = null } = {}) {
  const nfft = 1024, frames = w, hop = Math.max(1, Math.floor((x.length - nfft) / frames)), rgb = Buffer.alloc(w * h * 3);
  const re = new Float64Array(nfft), im = new Float64Array(nfft), col = new Float64Array(h); let gmax = -1e9; const mags = [];
  for (let f = 0; f < frames; f++) {
    const s = f * hop; for (let i = 0; i < nfft; i++) { const v = x[s + i] || 0; re[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (nfft - 1))); im[i] = 0; }
    fft(re, im);
    for (let y = 0; y < h; y++) { const fr = (1 - y / (h - 1)) * fmax, k = Math.round(fr / sr * nfft); col[y] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-12); if (col[y] > gmax) gmax = col[y]; }
    mags.push(Float64Array.from(col));
  }
  for (let f = 0; f < frames; f++) for (let y = 0; y < h; y++) { const v = Math.max(0, (mags[f][y] - gmax + 70) / 70); const [r, g, b] = colour(v); const i = (y * w + f) * 3; rgb[i] = r; rgb[i + 1] = g; rgb[i + 2] = b; }
  for (let k = 1000; k < fmax; k += 1000) { const y = Math.round((1 - k / fmax) * (h - 1)); for (let xx = 0; xx < w; xx += 3) { const i = (y * w + xx) * 3; rgb[i] = rgb[i + 1] = rgb[i + 2] = 90; } }
  if (band) for (const fb of band) { const y = Math.round((1 - Math.min(fb, fmax) / fmax) * (h - 1)); for (let xx = 0; xx < 12; xx++) { const i = (y * w + xx) * 3; rgb[i] = 80; rgb[i + 1] = 255; rgb[i + 2] = 120; } }
  if (label) text(rgb, w, h, 16, 6, label);
  return { w, h, rgb };
}

// ---------------------------------------------------------------- 1. recipes
const results = []; let failures = 0;
const sheet = [];
for (const name of Object.keys(RECIPES)) {
  if (only && !only.includes(name)) continue;
  const r = RECIPES[name]; const t0 = performance.now();
  const { sr, data } = renderRecipe(name, 0); const ms = performance.now() - t0;
  const row = { name, cat: r.cat, label: r.label, seconds: +(data.length / sr).toFixed(2), renderMs: Math.round(ms), sr };
  let finite = true; for (const v of data) if (!Number.isFinite(v)) { finite = false; break; }
  row.finite = finite; if (!finite) failures++;
  if (r.band) {
    const checks = [0, 1, 2].slice(0, Math.max(1, Math.min(3, r.vars))).map((v) => spectralCheck(v ? renderRecipe(name, v).data : data, sr, r.band));
    const c = checks[0];
    row.band = r.band; row.frac = +c.frac.toFixed(3); row.peak = Math.round(c.peak); row.centroid = Math.round(c.centroid); row.ok = checks.every((q) => q.ok);
    if (r.purr) { row.envelopeHz = +envelopeRate(data, sr, 12, 60).toFixed(1); row.ok = row.ok && row.envelopeHz > 21 && row.envelopeHz < 30; }
    if (!row.ok) failures++;
  }
  if (WAV) { const clip = r.loop ? data.subarray(0, Math.min(data.length, sr * 4)) : data; wav(resolve(OUT, 'sfx', `${name}.wav`), [clip], sr); }
  if (r.band || ['weather', 'forecourt'].includes(r.cat)) {
    const fmax = r.band ? (r.band[1] > 6000 ? 12000 : r.band[1] > 3000 ? 8000 : r.band[1] > 1200 ? 4000 : 2000) : 8000;
    const sp = spectrogram(data.subarray(0, Math.min(data.length, sr * 6)), sr, { fmax: Math.min(fmax, sr / 2), label: `${name} ${fmax / 1000}k`, band: r.band });
    png(resolve(OUT, 'spectrograms', `${name}.png`), sp.w, sp.h, sp.rgb);
    if (r.band) sheet.push(sp);
  }
  results.push(row);
  process.stdout.write(`${row.ok === false ? 'FAIL' : 'ok  '} ${name.padEnd(16)} ${row.seconds}s ${row.renderMs}ms${row.band ? ` band ${row.band.join('-')} in-band ${(row.frac * 100).toFixed(0)}% peak ${row.peak}${row.envelopeHz ? ' env ' + row.envelopeHz + ' Hz' : ''}` : ''}\n`);
}
// contact sheet of bird/animal spectrograms (4 columns)
if (sheet.length) {
  const cols = 4, sw = 260, sh = 100, rows = Math.ceil(sheet.length / cols), W = cols * sw, H = rows * sh, rgb = Buffer.alloc(W * H * 3);
  sheet.forEach((sp, i) => { const ox = (i % cols) * sw, oy = Math.floor(i / cols) * sh; for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const sx = Math.floor(x * sp.w / sw), sy = Math.floor(y * sp.h / sh), s = (sy * sp.w + sx) * 3, d = ((oy + y) * W + ox + x) * 3; rgb[d] = sp.rgb[s]; rgb[d + 1] = sp.rgb[s + 1]; rgb[d + 2] = sp.rgb[s + 2]; } });
  png(resolve(OUT, 'spectrograms', '_contact_sheet.png'), W, H, rgb);
}

// ---------------------------------------------------------------- 2. music: N minutes offline
let music = null;
if (!only || only.includes('music')) {
  const sr = MUSIC_SR, total = Math.round(MINUTES * 60 * sr), L = new Float32Array(total), R = new Float32Array(total);
  const comp = createComposer({ seed: 20261204 }); const events = [];
  // a realistic journey through moods and times: calm golden hour -> café -> drive -> night -> rain
  const plan = (t) => { const f = t / (MINUTES * 60); return f < 0.3 ? { hour: 17.6, mood: 'calm' } : f < 0.5 ? { hour: 18.3, mood: 'cafe', golden: true } : f < 0.65 ? { hour: 19.5, mood: 'drive' } : f < 0.85 ? { hour: 22.5, mood: 'night' } : { hour: 16, mood: 'calm', rain: 0.7 }; };
  for (let t = 0; t < MINUTES * 60; t += 0.25) events.push(...comp.advance(t, plan(t)));
  const cache = new Map(); const t0 = performance.now();
  for (const e of events) {
    const key = `${e.inst}:${e.midi}`; let buf = cache.get(key); if (!buf) { buf = renderNote(e.inst, e.midi); cache.set(key, buf); }
    const mix = INST_MIX[e.inst], g = e.vel * mix.gain * MUSIC_MASTER, start = Math.round(e.t * sr), end = Math.min(buf.length, Math.round((e.dur + mix.release) * sr));
    const pan = Math.max(-1, Math.min(1, e.pan)), gl = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, gr = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let i = 0; i < end && start + i < total; i++) { const v = buf[i] * g * eventGain(e, i / sr); L[start + i] += v * gl; R[start + i] += v * gr; }
  }
  let peak = 0, sumL = 0, sumR = 0; for (let i = 0; i < total; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); sumL += L[i]; sumR += R[i]; }
  const peakDb = 20 * Math.log10(peak + 1e-12), dc = Math.max(Math.abs(sumL / total), Math.abs(sumR / total));
  // exact-repetition check: 2-second blocks fingerprinted (quantised) must never repeat (silent blocks excluded)
  const blk = sr * 2, seen = new Map(); let dupBlocks = 0;
  for (let s = 0; s + blk <= total; s += blk) { let e2 = 0; const q = []; for (let i = 0; i < blk; i += 64) { e2 += L[s + i] * L[s + i]; q.push(Math.round(L[s + i] * 2000)); } if (e2 < 1e-6) continue; const k = q.join(','); if (seen.has(k)) dupBlocks++; else seen.set(k, s); }
  const ngr = repeatedNgrams(events, 12);
  music = { minutes: MINUTES, events: events.length, melodyNotes: events.filter((e) => e.phrase >= 0).length, phrases: new Set(events.filter((e) => e.phrase >= 0).map((e) => e.phrase)).size, distinctNoteBuffers: cache.size, peakDbfs: +peakDb.toFixed(2), dcOffset: +dc.toExponential(2), repeatedBlocks: dupBlocks, repeated12grams: ngr, renderMs: Math.round(performance.now() - t0) };
  music.ok = peakDb < -1 && dc < 1e-3 && dupBlocks === 0 && ngr === 0;
  if (!music.ok) failures++;
  console.log(`${music.ok ? 'ok  ' : 'FAIL'} music ${MINUTES} min: peak ${music.peakDbfs} dBFS, DC ${music.dcOffset}, repeated blocks ${dupBlocks}, repeated 12-grams ${ngr}, ${music.phrases} phrases, ${music.events} events`);
  if (WAV) { const n = Math.min(total, sr * 60); wav(resolve(OUT, 'music_excerpt_60s.wav'), [L.subarray(0, n), R.subarray(0, n)], sr); const n2 = Math.round(0.65 * MINUTES * 60 * sr); wav(resolve(OUT, 'music_night_excerpt_30s.wav'), [L.subarray(n2, n2 + sr * 30), R.subarray(n2, n2 + sr * 30)], sr); }
  const sp = spectrogram(L.subarray(0, sr * 60), sr, { w: 900, h: 220, fmax: 5000, label: 'music 60 s calm golden hour' }); png(resolve(OUT, 'spectrograms', '_music_60s.png'), sp.w, sp.h, sp.rgb);
  for (const inst of Object.keys(INSTRUMENTS)) { const d = renderNote(inst, inst.startsWith('drum') || inst === 'shaker' ? 0 : 62); if (WAV) wav(resolve(OUT, 'sfx', `music_${inst}.wav`), [d], sr); }
}

// ---------------------------------------------------------------- report
const lines = ['# Audio render report (generated by `node tools/render-audio.mjs`)', '', `Generated ${new Date().toISOString().slice(0, 16)}. Spectral check: at least 60 % of the energy inside the documented band and the spectral peak inside it, for every variant rendered.`, '', '| recipe | category | length s | band Hz | in band | peak Hz | centroid Hz | result |', '|---|---|---|---|---|---|---|---|'];
for (const r of results) lines.push(`| ${r.name} | ${r.cat} | ${r.seconds} | ${r.band ? r.band.join('–') : '—'} | ${r.frac !== undefined ? (r.frac * 100).toFixed(0) + ' %' : '—'} | ${r.peak ?? '—'} | ${r.centroid ?? '—'} | ${r.band ? (r.ok ? 'pass' : 'FAIL') : r.finite ? 'rendered' : 'NaN!'}${r.envelopeHz ? ` (envelope ${r.envelopeHz} Hz)` : ''} |`);
if (music) lines.push('', '## Music', '', `${music.minutes} minutes rendered offline through calm → café → drive → night → rain: peak **${music.peakDbfs} dBFS** (limit −1), DC offset ${music.dcOffset}, ${music.repeatedBlocks} repeated 2-s blocks, ${music.repeated12grams} repeated 12-note melody sequences, ${music.phrases} phrases, ${music.events} note events, ${music.distinctNoteBuffers} distinct note buffers. Result: **${music.ok ? 'pass' : 'FAIL'}**.`, '', `Pitch sets: ${Object.entries(MODES).map(([k, m]) => `${k} — ${m.name}`).join('; ')}. (Raga-inspired colours, not authentic ragas.)`);
if (!only) { writeFileSync(resolve(OUT, 'report.md'), lines.join('\n') + '\n'); writeFileSync(resolve(OUT, 'report.json'), JSON.stringify({ results, music }, null, 1)); }
console.log(failures ? `\n${failures} FAILURE(S)` : '\nall audio checks passed');
process.exitCode = failures ? 1 : 0;
void modeFor;
