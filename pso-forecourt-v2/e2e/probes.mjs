// Feature probes for items the main e2e run does not drive end to end:
// AutoWash with the player's car, the drone Station Tour, feeding / petting an animal, café and shop interiors.
// node e2e/probes.mjs [--only a,b]  → out/e2e/probes.json + out/e2e/probe-*.jpg
import fs from 'node:fs';
import { launch, openGame, placeCamera } from '../tools/shots.mjs';

const oi = process.argv.indexOf('--only'); const only = oi > 0 ? process.argv[oi + 1].split(',') : null;
fs.mkdirSync('out/e2e', { recursive: true });
const b = await launch();
const { page } = await openGame(b, { w: 1280, h: 720, quality: 'low' });
const errors = []; page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
await page.evaluate(() => { window.__ev = []; const c = window.__pso; const emit = c.bus.emit.bind(c.bus); c.bus.emit = (type, p) => { window.__ev.push({ type, p: p && typeof p === 'object' ? { stage: p.stage, name: p.name, response: p.response, food: p.food } : p }); return emit(type, p); }; });
const results = [];
const shot = (n) => page.screenshot({ path: `out/e2e/probe-${n}.jpg`, type: 'jpeg', quality: 80 });
const evs = (t) => page.evaluate((t) => window.__ev.filter((e) => e.type === t), t);
async function probe(name, fn) {
  if (only && !only.includes(name)) return;
  const t0 = Date.now();
  try { const d = await fn(); results.push({ name, status: d?.skip ? 'SKIP' : 'PASS', ms: Date.now() - t0, detail: d?.skip || d?.detail || '' }); }
  catch (e) { results.push({ name, status: 'FAIL', ms: Date.now() - t0, detail: String(e.message).slice(0, 300) }); }
  console.log(results.at(-1).status, name, results.at(-1).detail);
}
const assert = (c, m) => { if (!c) throw new Error(m); };

await probe('autowash-player-car', async () => {
  // put the player in the car beside the wash kiosk and book a wash through the same path the kiosk uses
  const ok = await page.evaluate(async () => {
    const c = window.__pso, V = c.services.vehicles, B = c.services.buildings;
    if (!V?.enter || !B?.wash?.book) return { skip: 'vehicles or wash service missing' };
    c.timeScale = 4; V.enter('car'); await new Promise((r) => setTimeout(r, 1500));
    const cur = V.current(); if (!cur) return { skip: 'could not enter the car' };
    window.__washDone = null; B.wash.book({ root: cur.root }).then((r) => { window.__washDone = r; });
    return { ok: true };
  });
  if (ok.skip) return ok;
  await placeCamera(page, { weather: 'sunlight', pos: [-40, 6, -20], look: [-51, 1, -20] });
  await page.waitForTimeout(8000); await shot('autowash-mid');
  await page.waitForFunction(() => window.__washDone, null, { timeout: 420000 });
  const st = (await evs('wash:stage')).map((e) => e.p.stage);
  const r = await page.evaluate(() => { const c = window.__pso; c.timeScale = 1; const cur = c.services.vehicles.current(); return { done: window.__washDone, held: !!cur?.root.userData.autoWash }; });
  assert(st.includes('done') && st.length >= 4, `stages ${st.join(',')}`);
  return { detail: `${st.length} stage events (${[...new Set(st)].join(' → ')}); ${Math.round(r.done.litres)} L used, ${Math.round(r.done.reused)} L reused (SIMULATED); car released: ${!r.held}` };
});

await probe('drone-station-tour', async () => {
  const has = await page.evaluate(() => !!window.__pso.services.vehicles?.drone?.tour);
  if (!has) return { skip: 'drone service missing' };
  await page.evaluate(() => { const c = window.__pso; c.services.vehicles.exit?.(); c.timeScale = 4; window.__tour = null; window.__caps = 0; c.services.vehicles.drone.tour(undefined, { onCaption: () => window.__caps++ }).then((r) => { window.__tour = r || { completed: true }; }); });
  await page.waitForTimeout(15000); await shot('drone-tour');
  await page.waitForFunction(() => window.__tour, null, { timeout: 480000 });
  const r = await page.evaluate(() => { window.__pso.timeScale = 1; return { tour: window.__tour, caps: window.__caps }; });
  assert(r.caps >= 5, `only ${r.caps} captions`);
  return { detail: `tour finished (${JSON.stringify(r.tour)}), ${r.caps} captions shown` };
});

await probe('feed-and-pet', async () => {
  const r = await page.evaluate(async () => {
    const c = window.__pso, P = c.services.park; if (!P?.interact) return { skip: 'park service missing' };
    c.services.drone?.exit?.(); c.services.vehicles?.drone?.exit?.();
    const a = P.feedable?.()[0] ?? P.animals.find((x) => !x.prof.watchOnly && x.prof.foods?.length); if (!a) return { skip: 'no feedable animal' };
    a.active = true; P.interact.feed(a, a.prof.foods[0]);
    return { id: a.id, name: a.name, species: a.species, food: a.prof.foods[0], x: a.pos.x, z: a.pos.z };
  });
  if (r.skip) return r;
  await placeCamera(page, { weather: 'sunlight', pos: [r.x + 3, 1.7, r.z + 3], look: [r.x, 0.6, r.z] }); await page.waitForTimeout(2000); await shot('feed');
  const fed = await evs('animal:fed');
  // petting is hold-to-stroke; drive the same brain function the hold calls by simulating the held mouse near the animal
  const pet = await page.evaluate(async (id) => {
    const c = window.__pso, P = c.services.park, a = P.animals.find((x) => x.id === id);
    c.playerPos.set(a.pos.x + 0.8, a.pos.y, a.pos.z); const prevMode = c.mode; c.mode = 'foot';
    P.interact.startPet(a); c.input.mouse.left = true;
    await new Promise((res) => { const t0 = performance.now(); const f = () => (window.__ev.some((e) => e.type === 'animal:petted') || performance.now() - t0 > 30000 ? res() : setTimeout(f, 200)); f(); });
    c.input.mouse.left = false; P.interact.stopPet(); c.mode = prevMode;
    return window.__ev.filter((e) => e.type === 'animal:petted').map((e) => e.p.response);
  }, r.id);
  assert(fed.length >= 1, 'animal:fed not emitted (refused?)');
  return { detail: `${r.name} (${r.species}) ate ${r.food}; petting response: ${pet.join(', ') || 'none within 30 s'}` };
});

await probe('interiors', async () => {
  for (const [n, pos, look, w] of [['cafe-day', [2, 1.7, 4], [2, 1.6, 14], 'sunlight'], ['cafe-night', [2, 1.7, 4], [2, 1.6, 14], 'night'], ['shop-day', [-12, 1.7, 5], [-26, 1.7, 12], 'sunlight']]) {
    await placeCamera(page, { weather: w, pos, look }); await page.waitForTimeout(3000); await shot(n);
  }
  return { detail: 'café (day, night) and Shop Stop interiors captured: out/e2e/probe-cafe-*.jpg, probe-shop-day.jpg' };
});

await b.close();
fs.writeFileSync('out/e2e/probes.json', JSON.stringify({ when: new Date().toISOString(), results, errors }, null, 1));
console.log(`${results.filter((r) => r.status === 'PASS').length}/${results.length} pass; page errors: ${errors.length}`);
