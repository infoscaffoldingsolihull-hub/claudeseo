import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES, renderRecipe, spectralCheck, envelopeRate, impulseResponse, REVERB_ZONES, INSTRUMENTS, renderNote, peakOf, powerSpectrum } from '../src/sim/soundrecipes.js';
import { dopplerFactor, occlusion, reverbZone, surfaceAt, dolbearChirpsPerMin, birdActivity, recipeForAnimal, inverseGain, underRoof, sizeRate } from '../src/audio/mixmath.js';

const checked = Object.keys(RECIPES).filter((n) => RECIPES[n].band);

test('every bird and animal recipe has a documented band and passes the spectral sanity check (2 variants)', () => {
  const need = Object.keys(RECIPES).filter((n) => ['bird', 'animal'].includes(RECIPES[n].cat));
  for (const n of need) assert.ok(RECIPES[n].band, `${n} has a band`);
  for (const n of checked) for (const v of [0, 1]) {
    const { sr, data } = renderRecipe(n, v);
    const c = spectralCheck(data, sr, RECIPES[n].band);
    assert.ok(c.ok, `${n}#${v}: ${(c.frac * 100).toFixed(0)}% in band ${RECIPES[n].band}, peak ${c.peak.toFixed(0)} Hz`);
  }
});

test('all recipes render finite, normalised, DC-free audio deterministically', () => {
  for (const n of Object.keys(RECIPES)) {
    const a = renderRecipe(n, 0).data, b = renderRecipe(n, 0).data;
    assert.equal(a.length, b.length);
    assert.ok(a.every(Number.isFinite), `${n} finite`);
    assert.ok(Math.abs(peakOf(a) - 0.8) < 1e-3, `${n} peak 0.8`);
    let m = 0; for (const v of a) m += v; assert.ok(Math.abs(m / a.length) < 1e-3, `${n} DC`);
    for (let i = 0; i < a.length; i += 997) assert.equal(a[i], b[i], `${n} deterministic`);
  }
});

test('variants differ (no identical repeats)', () => {
  for (const n of ['koel', 'cuckoo', 'dogGSD', 'catMeow']) assert.notDeepEqual(renderRecipe(n, 0).data.slice(0, 4000), renderRecipe(n, 1).data.slice(0, 4000));
});

test('cat purr is a ~25 Hz rhythmic low texture', () => {
  const { sr, data } = renderRecipe('catPurr', 0);
  const r = envelopeRate(data, sr, 12, 60);
  assert.ok(r > 21 && r < 30, `purr envelope rate ${r}`);
  const c = spectralCheck(data, sr, [15, 800]); assert.ok(c.centroid < 500, `centroid ${c.centroid}`);
});

test('koel bout climbs in pitch; cuckoo falls between its two notes', () => {
  const { sr, data } = renderRecipe('koel', 0);
  const q = Math.floor(data.length / 4);
  const pk = (x) => { const P = powerSpectrum(x, 4096); let m = 0, k = 0; for (let i = 1; i < P.length; i++) if (P[i] > m) { m = P[i]; k = i; } return k * sr / 4096; };
  assert.ok(pk(data.subarray(data.length - q)) > pk(data.subarray(0, q)) * 1.15, 'last quarter higher than first');
  const c = renderRecipe('cuckoo', 0); const s = Math.round(0.05 * c.sr);
  const first = pk(c.data.subarray(s, s + Math.round(0.15 * c.sr))), second = pk(c.data.subarray(s + Math.round(0.3 * c.sr), s + Math.round(0.55 * c.sr)));
  assert.ok(second < first * 0.92 && second > first * 0.7, `cu ${first} -> ckoo ${second}`);
});

test('loops are seamless (small wrap discontinuity)', () => {
  for (const n of Object.keys(RECIPES).filter((k) => RECIPES[k].loop)) {
    const d = renderRecipe(n, 0).data; const jump = Math.abs(d[0] - d[d.length - 1]);
    let typ = 0; for (let i = 1; i < 2000; i++) typ = Math.max(typ, Math.abs(d[i] - d[i - 1]));
    assert.ok(jump <= typ * 1.5 + 1e-3, `${n} wrap ${jump} vs typical step ${typ}`);
  }
});

test('reverb impulse responses decay by their RT60', () => {
  for (const k of Object.keys(REVERB_ZONES)) {
    const [L] = impulseResponse(k, 16000); const n = L.length;
    const e = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += L[i] * L[i]; return s; };
    assert.ok(e(0, n / 4) > e(n * 3 / 4, n) * 50, `${k} decays`);
  }
  assert.ok(impulseResponse('washroom', 16000)[0].length > impulseResponse('lounge', 16000)[0].length);
});

test('music instrument notes render at the right pitch', () => {
  for (const inst of ['piano', 'flute', 'handpan', 'rabab']) {
    const d = renderNote(inst, 69); const P = powerSpectrum(d.subarray(0, 8192), 8192); let m = 0, k = 0;
    for (let i = 1; i < P.length; i++) if (P[i] > m) { m = P[i]; k = i; }
    const f = k * 22050 / 8192; assert.ok(Math.abs(f - 440) < 8, `${inst} A4 peak ${f}`);
  }
  for (const inst of Object.keys(INSTRUMENTS)) assert.ok(renderNote(inst, 62).every(Number.isFinite));
});

test('Doppler on synthetic geometry: approaching higher, receding lower, crossing ~1', () => {
  const lis = { x: 0, y: 1.6, z: 0 };
  const app = dopplerFactor({ x: -50, y: 0.6, z: 0 }, { x: 20, y: 0, z: 0 }, lis);
  const rec = dopplerFactor({ x: 50, y: 0.6, z: 0 }, { x: 20, y: 0, z: 0 }, lis);
  const cross = dopplerFactor({ x: 0, y: 0.6, z: -10 }, { x: 20, y: 0, z: 0 }, lis);
  assert.ok(Math.abs(app - 343 / 323) < 0.002, `approach ${app}`);
  assert.ok(Math.abs(rec - 343 / 363) < 0.002, `recede ${rec}`);
  assert.ok(Math.abs(cross - 1) < 0.005);
  assert.ok(dopplerFactor({ x: -5, y: 0, z: 0 }, { x: 1000, y: 0, z: 0 }, lis) <= 2);
});

test('occlusion: inside/outside muffles, same space does not', () => {
  assert.equal(occlusion({ x: 0, z: 10 }, { x: 2, z: 12 }).occluded, false); // both in VIBE
  const o = occlusion({ x: 0, z: 10 }, { x: 0, z: -30 }); assert.ok(o.occluded && o.cutoff < 1000 && o.gain < 1);
  assert.ok(occlusion({ x: 0, z: 10 }, { x: -20, z: 10 }).cutoff < o.cutoff, 'two walls darker');
  assert.equal(occlusion({ x: 0, z: -30 }, { x: 40, z: 50 }).occluded, false); // both outdoors
});

test('reverb zones and surfaces from plan zones', () => {
  assert.equal(reverbZone(0, -30), 'canopy');
  assert.equal(reverbZone(0, -30, 20), 'open'); // drone above the canopy
  assert.equal(reverbZone(5, 10), 'cafe');
  assert.equal(reverbZone(-20, 10), 'store');
  assert.equal(reverbZone(25, 5), 'washroom');
  assert.equal(reverbZone(-76, -25), 'tunnel');
  assert.equal(reverbZone(0, 55), 'open');
  assert.equal(surfaceAt(5, 10), 'wood');
  assert.equal(surfaceAt(25, 5), 'tile');
  assert.equal(surfaceAt(25, 16), 'carpet');
  assert.equal(surfaceAt(0, -30), 'pavers');
  assert.equal(surfaceAt(0, -30, 1), 'wet');
  assert.equal(surfaceAt(0, -74), 'asphalt');
  assert.equal(surfaceAt(-50, 50), 'grass');
  assert.equal(surfaceAt(-50, 50, 1), 'grass');
  assert.equal(surfaceAt(18, 52 + 9), 'wood'); // lakeside deck
  assert.ok(underRoof(0, -30) && !underRoof(0, 55));
});

test("Dolbear's law (approximate) and distance gain", () => {
  assert.equal(dolbearChirpsPerMin(20), 110);
  assert.ok(dolbearChirpsPerMin(30) > dolbearChirpsPerMin(25));
  assert.equal(dolbearChirpsPerMin(2), 0);
  assert.equal(inverseGain(1, 1), 1); assert.ok(Math.abs(inverseGain(10, 1) - 0.1) < 1e-9);
  assert.ok(sizeRate(0.4) > 1 && sizeRate(2) < 1);
});

test('bird activity: dawn peak for koel/cuckoo, silent in storms, owlet at night', () => {
  assert.ok(birdActivity('cuckoo', 6.2) > 0.9);
  assert.ok(birdActivity('cuckoo', 6.2) > birdActivity('cuckoo', 13));
  assert.ok(birdActivity('cuckoo', 10) > 0.3, 'daytime calls');
  assert.ok(birdActivity('cuckoo', 6.2, { storm: 1 }) === 0);
  assert.ok(birdActivity('night', 19.3) > 0.9 && birdActivity('night', 12) < 0.05);
  assert.ok(birdActivity('song', 23) < 0.05);
});

test('breed and species names map to their recipes', () => {
  const m = { 'dog Chow Chow': 'dogChow', 'dog Siberian Husky': 'dogHuskyTalk', 'dog Pembroke Corgi': 'dogCorgi', 'dog Pug': 'dogPug', 'dog Golden Retriever': 'dogRetriever', 'dog Beagle': 'dogBeagle', 'dog German Shepherd': 'dogGSD', 'dog Labrador': 'dogLab', 'cat Siamese': 'catMeow', 'horse Marwari': 'horseWhinny', 'deer ': 'deerBleat', 'parrot ': 'parrotSquawk', 'peafowl ': 'peafowl', 'duck ': 'duck', 'swan ': 'swan', 'goat ': 'goatBleat', 'rabbit ': 'rabbitThump' };
  for (const [k, v] of Object.entries(m)) { const [sp, ...br] = k.split(' '); assert.equal(recipeForAnimal(sp, br.join(' ')), v, k); }
  assert.equal(recipeForAnimal('cat', '', 'purr'), 'catPurr');
  assert.equal(recipeForAnimal('dog', 'Siberian Husky', 'howl'), 'dogHuskyHowl');
  assert.equal(recipeForAnimal('horse', 'pony', 'nicker'), 'horseNicker');
  for (const v of Object.values(m)) assert.ok(RECIPES[v], v);
});
