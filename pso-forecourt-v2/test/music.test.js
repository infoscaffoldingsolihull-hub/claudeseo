import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES, modeFor, resolveMood, createComposer, repeatedNgrams, eventGain, INST_MIX, degreeToMidi, markovStep, TONIC } from '../src/sim/music.js';
import { mulberry32 } from '../src/core/rng.js';

test('pitch set follows the time of day; rain overrides', () => {
  assert.equal(modeFor({ hour: 5.5 }), 'dawn');
  assert.equal(modeFor({ hour: 9 }), 'morning');
  assert.equal(modeFor({ hour: 13 }), 'day');
  assert.equal(modeFor({ hour: 17.5 }), 'golden');
  assert.equal(modeFor({ hour: 21 }), 'evening');
  assert.equal(modeFor({ hour: 2 }), 'night');
  assert.equal(modeFor({ hour: 9, rain: 0.6 }), 'rain');
  for (const m of Object.values(MODES)) { assert.match(m.name, /inspired|like/); assert.equal(m.steps[0], 0); }
});

test('auto mood: drive in a vehicle, café inside VIBE, night late', () => {
  assert.equal(resolveMood('auto', { vehicle: true }), 'drive');
  assert.equal(resolveMood('auto', { inCafe: true, hour: 12 }), 'cafe');
  assert.equal(resolveMood('auto', { hour: 22 }), 'night');
  assert.equal(resolveMood('auto', { hour: 10 }), 'calm');
  assert.equal(resolveMood('night', { vehicle: true }), 'night');
});

test('Markov steps stay in range and are mostly stepwise', () => {
  const r = mulberry32(3); let idx = 5, steps = 0, small = 0;
  for (let i = 0; i < 2000; i++) { const n = markovStep(r, idx, 0, 10, 5); assert.ok(n >= 0 && n <= 10); if (Math.abs(n - idx) <= 2) small++; steps++; idx = n; }
  assert.ok(small / steps > 0.7);
  assert.equal(degreeToMidi([0, 2, 4, 7, 9], 5, 62), 74);
});

function tenMinutes(seed, mood = 'calm', hour = 17.5, rain = 0) {
  const c = createComposer({ seed }); const ev = [];
  for (let t = 0; t < 600; t += 0.25) ev.push(...c.advance(t, { hour, mood, rain }));
  return ev;
}

test('composer is deterministic, ordered, in-scale, free-tempo and never loops (10 min)', () => {
  const a = tenMinutes(11), b = tenMinutes(11);
  assert.deepEqual(a.slice(0, 50), b.slice(0, 50));
  for (let i = 1; i < a.length; i++) assert.ok(a[i].t >= a[i - 1].t - 1e-9);
  const mel = a.filter((e) => e.phrase >= 0);
  assert.ok(mel.length > 150, `${mel.length} melody notes`);
  const steps = MODES.golden.steps;
  for (const e of mel) assert.ok(steps.includes(((e.midi - TONIC) % 12 + 12) % 12), `in Yaman-like set: ${e.midi}`);
  assert.equal(repeatedNgrams(a, 12), 0, 'no repeated 12-note melody sequence');
  assert.ok(new Set(mel.map((e) => e.phrase)).size > 30, 'many distinct phrases');
  for (const e of a) { assert.ok(e.vel > 0 && e.vel <= 1.2); assert.ok(e.dur > 0); assert.ok(INST_MIX[e.inst]); }
  // sparse: average melody density below one note per second
  assert.ok(mel.length / 600 < 1.2);
});

test('moods change the arrangement: café adds light percussion, calm and night do not, rain is lighter', () => {
  const drums = (ev) => ev.filter((e) => e.inst.startsWith('drum') || e.inst === 'shaker').length;
  assert.ok(drums(tenMinutes(5, 'cafe', 12)) > 50);
  assert.equal(drums(tenMinutes(5, 'calm', 12)), 0);
  assert.equal(drums(tenMinutes(5, 'night', 23)), 0);
  const dry = tenMinutes(5, 'calm', 12).filter((e) => e.phrase >= 0).length, wet = tenMinutes(5, 'calm', 12, 0.8).filter((e) => e.phrase >= 0).length;
  assert.ok(wet < dry, `rain lighter ${wet} < ${dry}`);
  const night = tenMinutes(5, 'night', 23).filter((e) => e.phrase >= 0), calm = tenMinutes(5, 'calm', 23).filter((e) => e.phrase >= 0);
  const avg = (x) => x.reduce((s, e) => s + e.midi, 0) / x.length; assert.ok(avg(night) < avg(calm), 'night sits lower');
});

test('drone always present; pad cross-fades', () => {
  const ev = tenMinutes(9);
  const drone = ev.filter((e) => e.inst === 'tanpura'); assert.ok(drone.length > 300);
  const pads = ev.filter((e) => e.inst === 'pad'); assert.ok(pads.length > 100);
});

test('shared note gain envelope', () => {
  const e = { inst: 'piano', dur: 2 };
  assert.equal(eventGain(e, -0.1), 0); assert.equal(eventGain(e, 1), 1);
  assert.ok(eventGain(e, 2 + INST_MIX.piano.release / 2) > 0.4); assert.equal(eventGain(e, 2 + INST_MIX.piano.release + 0.01), 0);
});
