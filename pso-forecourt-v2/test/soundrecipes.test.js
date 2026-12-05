import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES, renderRecipe, spectralCheck, envelopeRate, impulseResponse, REVERB_ZONES, INSTRUMENTS, renderNote, peakOf, powerSpectrum } from '../src/sim/soundrecipes.js';
import { dopplerFactor, occlusion, reverbZone, surfaceAt, dolbearChirpsPerMin, birdActivity, recipeForAnimal, inverseGain, underRoof, sizeRate, roadDistance, trafficDensity, roadLayers, passInterval, canopyHumGain, rectDistance } from '../src/audio/mixmath.js';
import { ZONES, ROAD, GATES, SITE } from '../src/site/plan.js';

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

const mid = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
test('reverb zones and surfaces from plan zones', () => {
  const [cx, cz] = mid(ZONES.canopy);
  assert.equal(reverbZone(cx, cz), 'canopy');
  assert.equal(reverbZone(cx, cz, ZONES.canopy.roof + 12), 'open'); // drone above the canopy
  assert.equal(reverbZone(...mid(ZONES.vibe)), 'cafe');
  assert.equal(reverbZone(...mid(ZONES.shopStop)), 'store');
  assert.equal(reverbZone(...mid(ZONES.washrooms)), 'washroom');
  assert.equal(reverbZone(...mid(ZONES.musalla)), 'quiet');
  assert.equal(reverbZone(...mid(ZONES.evLounge)), 'lounge');
  assert.equal(reverbZone(...mid(ZONES.autowash)), 'tunnel');
  assert.equal(reverbZone(...mid(ZONES.moto)), 'canopy');
  assert.equal(reverbZone(...mid(ZONES.park)), 'open');
  assert.equal(surfaceAt(...mid(ZONES.vibe)), 'wood');
  assert.equal(surfaceAt(...mid(ZONES.washrooms)), 'tile');
  assert.equal(surfaceAt(...mid(ZONES.musalla)), 'carpet');
  assert.equal(surfaceAt(cx, cz), 'pavers');
  assert.equal(surfaceAt(cx, cz, 1), 'wet');
  assert.equal(surfaceAt(0, (ROAD.south.z0 + ROAD.south.z1) / 2), 'asphalt');
  assert.equal(surfaceAt(0, (ROAD.footSouth.z0 + ROAD.footSouth.z1) / 2), 'pavers'); // roadside footpath
  assert.equal(surfaceAt(GATES.in.x, ZONES.frontage.z0 + 1), 'pavers');
  const grassX = ZONES.park.x0 + 3, grassZ = (ZONES.park.z0 + ZONES.park.z1) / 2;
  assert.equal(surfaceAt(grassX, grassZ), 'grass');
  assert.equal(surfaceAt(grassX, grassZ, 1), 'grass');
  assert.equal(surfaceAt(ZONES.lake.cx, ZONES.lake.cz + ZONES.lake.rz + 1.5), 'wood'); // pond-side deck
  assert.ok(underRoof(cx, cz) && !underRoof(...mid(ZONES.park)));
  // every zone named in the plan lies inside the 20-kanal plot
  for (const k of ['canopy', 'moto', 'shaheen', 'ev', 'building', 'autocare', 'autowash', 'parking', 'park']) { const r = ZONES[k]; assert.ok(r.x0 >= SITE.x0 && r.x1 <= SITE.x1 && r.z0 >= SITE.z0 && r.z1 <= SITE.z1, k); }
});

test('road bed follows proximity to the road, the traffic density and indoors', () => {
  const onRoad = roadDistance(0, ROAD.south.lanes[0]), canopy = roadDistance(...mid(ZONES.canopy)), garden = roadDistance(...mid(ZONES.park));
  assert.equal(onRoad, 0); assert.ok(canopy > 0 && garden > canopy);
  const at = (d, dens, o) => roadLayers(d, dens, o);
  assert.ok(at(canopy, 0.8).near > at(garden, 0.8).near, 'near layer falls with distance');
  assert.ok(at(canopy, 0.8).far > at(garden, 0.8).far, 'far layer falls with distance');
  assert.ok(at(canopy, 0.9).near > at(canopy, 0.2).near && at(canopy, 0.9).far > at(canopy, 0.2).far, 'denser traffic is louder');
  assert.ok(at(garden, 0.8).city > 0.1, 'the distant city never disappears');
  const ins = at(canopy, 0.8, { inside: true }), out = at(canopy, 0.8);
  assert.ok(ins.near < out.near * 0.3 && ins.far < out.far * 0.5 && ins.city < out.city, 'indoors ducks the road');
  const calm = at(canopy, 0.8, { calm: true }); assert.ok(calm.near < out.near && calm.far < out.far);
  assert.ok(at(canopy, 0.8, { height: 40 }).far > out.far, 'the drone hears more road');
  // rush hours are busier than the small hours; live counts are blended in
  assert.ok(trafficDensity(9) > 0.9 && trafficDensity(18.5) > 0.9 && trafficDensity(3) < 0.2 && trafficDensity(13.5) > trafficDensity(3));
  assert.ok(trafficDensity(3, 1) > trafficDensity(3) && trafficDensity(9, 0) < trafficDensity(9));
  assert.ok(passInterval(0.9, 10) < passInterval(0.2, 10) && passInterval(0.9, 10) < passInterval(0.9, 100) && passInterval(0.9, 200) === Infinity);
  assert.ok(passInterval(0.9, 10, true) > passInterval(0.9, 10), 'calm mode thins the passes');
  // canopy hum: night only, near the canopy only
  assert.equal(canopyHumGain(0, 0), 0); assert.ok(canopyHumGain(1, 0) > 0.3 && canopyHumGain(1, 30) === 0);
  assert.equal(rectDistance(ZONES.canopy, ...mid(ZONES.canopy)), 0);
});

test('rickshaw and motorcycle passes carry a Doppler pitch drop', () => {
  for (const [n, f0] of [['passRickshaw', 62], ['passMoto', 36]]) {
    const { sr, data } = renderRecipe(n, 0), q = Math.floor(data.length / 4);
    // dominant pitch (3rd–6th harmonic region) in the approach and recede quarters
    const pk = (seg) => { const P = powerSpectrum(seg, 16384), bin = sr / 16384; let b = 0, bk = 0; for (let k = Math.floor(f0 * 2.5 / bin); k < f0 * 6.5 / bin; k++) if (P[k] > b) { b = P[k]; bk = k; } return bk * bin; };
    const a = pk(data.subarray(0, q * 1.6)), r = pk(data.subarray(data.length - q * 1.6));
    assert.ok(a > r * 1.04 && a < r * 1.25, `${n}: approach ${a.toFixed(1)} Hz vs recede ${r.toFixed(1)} Hz`);
    // loudest at closest approach (middle)
    const rms = (x) => Math.sqrt(x.reduce((m, v) => m + v * v, 0) / x.length);
    assert.ok(rms(data.subarray(q * 1.5, q * 2.5)) > 2 * rms(data.subarray(0, q / 2)), `${n}: swells at closest approach`);
  }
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
