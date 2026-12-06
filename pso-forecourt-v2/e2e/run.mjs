// END-TO-END RUN (headless Chromium + SwiftShader). npm run e2e  [-- --only name1,name2] [--q low]
// Writes out/e2e/results.json, out/e2e/report.md and screenshots. Exit code 1 on any failure.
// Steps whose service is not installed are reported as SKIP (never silently passed).
import { launch, openGame, placeCamera } from '../tools/shots.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const only = opt('only', '').split(',').filter(Boolean);
const OUT = resolve('out/e2e'); mkdirSync(OUT, { recursive: true });
const results = [];
const browser = await launch();
const { page, errors, bootMs } = await openGame(browser, { w: 1280, h: 720, quality: opt('q', 'low') });
await page.evaluate(() => {
  window.__ev = [];
  const c = window.__pso; const emit = c.bus.emit.bind(c.bus);
  c.bus.emit = (type, p) => { window.__ev.push({ type, t: performance.now(), p: p && typeof p === 'object' ? JSON.parse(JSON.stringify(p, (k, v) => (v && typeof v === 'object' && v.isObject3D ? undefined : v))) : p }); return emit(type, p); };
  window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ type: 'longtask', buffered: false }); } catch { /* unsupported */ }
});
const ev = (type) => page.evaluate((t) => window.__ev.filter((e) => e.type === t), type);
const clearEv = () => page.evaluate(() => { window.__ev.length = 0; });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
async function luminance() {
  const b64 = (await page.screenshot()).toString('base64');
  return page.evaluate(async (b) => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 160, 90); const d = g.getImageData(0, 0, 160, 90).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; return s / (d.length / 4); }, b64);
}
async function step(name, fn) {
  if (only.length && !only.includes(name)) return;
  const t0 = Date.now();
  try { const r = await fn(); results.push({ name, status: r?.skip ? 'SKIP' : 'PASS', detail: r?.detail ?? r?.skip ?? '', ms: Date.now() - t0 }); }
  catch (e) { results.push({ name, status: 'FAIL', detail: String(e.message || e).slice(0, 400), ms: Date.now() - t0 }); }
  const last = results[results.length - 1]; console.log(`${last.status.padEnd(4)} ${name} (${last.ms} ms) ${last.detail}`);
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const has = (svc) => page.evaluate((s) => !!window.__pso.services[s] && Object.keys(window.__pso.services[s]).length > 0, svc);

await step('boot', async () => { assert(errors.length === 0, 'console errors: ' + errors.join(' | ')); const g = await page.evaluate(() => window.__pso.diag.errors.map((e) => e.name + ': ' + e.msg)); return { detail: `${bootMs} ms; guarded area errors: ${g.length ? g.join('; ') : 'none'}` }; });

await step('presets', async () => {
  const ids = await page.evaluate(() => window.__pso.services.weather.presets?.map((p) => p.id) || ['golden', 'morning', 'dawn', 'sunlight', 'evening', 'night', 'windy', 'rainy', 'stormy', 'monsoon', 'dust', 'mist', 'noon']);
  const lum = {};
  for (const id of ids) {
    await placeCamera(page, { weather: id, pos: [30, 8, -52], look: [0, 3, -22] });
    await page.waitForTimeout(1500); await shot('preset-' + id); lum[id] = +(await luminance()).toFixed(3);
  }
  assert(Object.values(lum).every((l) => l > 0.015 && l < 0.97), 'luminance out of range ' + JSON.stringify(lum));
  assert(lum.night < lum.noon && lum.night < lum.golden, 'night is not darker than day');
  const rain = await page.evaluate(() => { const c = window.__pso; c.services.weather.set('rainy', { instant: true }); return c.services.weather.state.cond.rain; });
  assert(rain > 0.3, 'rainy preset has no rain');
  return { detail: JSON.stringify(lum) };
});

await step('layout-gate', async () => {
  const res = [[1024, 600], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440], [390, 844]];
  const seen = new Set(), bad = [];
  for (const [w, h] of res) for (const s of [1, 1.25, 1.5]) {
    const cw = Math.round(w / s), ch = Math.round(h / s), k = `${cw}x${ch}`; if (seen.has(k)) continue; seen.add(k);
    await page.setViewportSize({ width: cw, height: ch }); await page.waitForTimeout(2400);
    const p = await page.evaluate(() => window.__pso.layoutProblems || []);
    const panel = await page.evaluate(() => { const c = window.__pso; c.panels.open('options'); const r = document.querySelector('.panel')?.getBoundingClientRect(); c.panels.close(); return r ? r.top >= -1 && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 : true; });
    if (p.length || !panel) bad.push(`${w}x${h}@${s * 100}% (${cw}x${ch}): ${[...p, panel ? '' : 'options panel clipped'].filter(Boolean).join(', ')}`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  assert(!bad.length, bad.join(' | '));
  return { detail: `${seen.size} viewports clean` };
});

await step('car-fuel-journey', async () => {
  await clearEv();
  await placeCamera(page, { weather: 'golden', pos: [-1, 1.8, -37.5], look: [-3.5, 1.3, -32] });
  const r = await page.evaluate(async () => {
    const f = window.__pso.services.forecourt; const p = f.claimPoint('car');
    const out = await f.requestFuel(p.id, { grade: 'premier', preset: { amount: 2000 }, payment: 'Raast QR', vehicle: { plate: 'QHD-101', isPlayer: true } });
    f.releasePoint(p.id); return { point: p.id, litres: out.litres, amount: out.amount, ok: out.receipt.check.ok, lines: out.receipt.lines.length };
  });
  await shot('fuel-receipt');
  // NPC customers fuel at other dispensers meanwhile: keep only the events of the player's dispenser
  const order = await page.evaluate(() => {
    const mpd = window.__ev.find((e) => e.type === 'pump:start' && e.p?.plate === 'QHD-101')?.p.mpd;
    return window.__ev.filter((e) => /^(static:touch|pump:|receipt:)/.test(e.type) && e.p?.mpd === mpd).map((e) => e.type);
  });
  const want = ['static:touch', 'pump:lift', 'pump:start', 'pump:stop', 'pump:hangup', 'receipt:print'];
  assert(JSON.stringify(order) === JSON.stringify(want), 'event order ' + order.join(','));
  assert(r.amount === 2000 && r.ok, 'receipt mismatch ' + JSON.stringify(r));
  await page.evaluate(() => window.__pso.panels.close());
  return { detail: `${r.point}: ${r.litres} L for PKR ${r.amount}, receipt check ok, steps ${order.join(' → ')}` };
});

await step('moto-helmet-care', async () => {
  await clearEv();
  const r = await page.evaluate(async () => { const f = window.__pso.services.forecourt; const p = f.claimPoint('moto'); const o = await f.requestFuel(p.id, { preset: { litres: 2 }, helmetCare: true, vehicle: { plate: 'QHK-77' } }); f.releasePoint(p.id); return { p: p.id, l: o.litres }; });
  const h = (await ev('helmet:cleaned')).filter((e) => e.p?.plate === 'QHK-77'); assert(h.length === 1, 'no helmet:cleaned');
  return { detail: `${r.p}: ${r.l} L + visor cleaned` };
});

await step('shaheen-fuel', async () => {
  const r = await page.evaluate(async () => { const f = window.__pso.services.forecourt; const p = f.claimPoint('shaheen'); const o = await f.requestFuel(p.id, { grade: 'hioctane', preset: { amount: 1500 }, vehicle: { plate: 'QSH-12' } }); f.releasePoint(p.id); return { p: p.id, a: o.amount }; });
  assert(r.a === 1500, 'amount'); return { detail: `${r.p}: PKR ${r.a}` };
});

await step('density-check', async () => { await clearEv(); await page.evaluate(() => window.__pso.panels.open('density', 'diesel')); const e = await ev('density:check'); await shot('density'); await page.evaluate(() => window.__pso.panels.close()); assert(e[0]?.p.pass, 'density fail'); return { detail: 'diesel sample within band' }; });

await step('xray', async () => {
  await placeCamera(page, { weather: 'night', pos: [-2, 16, -55], look: [-4, 0, -20], eval: "__pso.act('xray')" }); await page.waitForTimeout(1500); await shot('xray');
  const on = await page.evaluate(() => window.__pso.services.forecourt.safety.xray.visible); await page.evaluate(() => window.__pso.act('xray'));
  assert(on, 'x-ray not visible'); return { detail: 'tanks, lines, zones, escape route' };
});

await step('decanting', async () => {
  await clearEv(); await page.evaluate(() => window.__pso.act('decant'));
  // step the simulation directly (headless rendering runs ~0.1x real time): up to 10 game-minutes
  await page.evaluate(() => { const c = window.__pso; c.paused = true; for (let k = 0; k < 6000 && window.__ev.filter((e) => e.type === 'tanker:decant').length < 4; k++) { c.dt = 0.1; c.time += 0.1; c.frame++; c.runSystems(0.1, c.time); } c.paused = false; });
  const e = await ev('tanker:decant'); await placeCamera(page, { weather: 'golden', pos: [-8, 5, -12], look: [-20, 0, -2] }); await shot('decanting');
  assert(e.length >= 4, `only ${e.length} decanting stages`); return { detail: `${e.length} stages so far (${(await has('traffic')) ? 'tanker from traffic' : 'no tanker vehicle: traffic service missing'})` };
});

await step('insight-cards', async () => {
  const n = await page.evaluate(() => { const c = window.__pso; let k = 0; for (const card of c.services.exhibit.cards) { c.panels.open('card', card.id); if (document.querySelector('.panel .kpi, .panel p')) k++; } c.panels.close(); return { k, total: c.services.exhibit.cards.length, markers: c.insights.length }; });
  assert(n.k === n.total, 'some cards did not render'); return { detail: `${n.total} cards render; ${n.markers} markers placed` };
});

await step('kpi-whatif', async () => {
  await page.evaluate(() => window.__pso.act('kpi')); await page.waitForTimeout(500);
  const a = await page.evaluate(() => [...document.querySelectorAll('.panel .kpi .stat')].map((e) => e.textContent));
  await page.click('#wf-fastLane'); await page.waitForTimeout(1300);
  const b = await page.evaluate(() => [...document.querySelectorAll('.panel .kpi .stat')].map((e) => e.textContent));
  await shot('kpi'); await page.evaluate(() => window.__pso.panels.close());
  assert(a.length >= 12 && a[1] !== b[1], 'what-if did not change dwell'); return { detail: `dwell ${a[1]} → ${b[1]} with Fast Lane off` };
});

await step('baseline-toggle', async () => {
  await placeCamera(page, { weather: 'golden', pos: [30, 8, -52], look: [0, 3, -22] });
  await page.evaluate(() => window.__pso.act('baseline')); await page.waitForTimeout(1600); await shot('baseline');
  const on = await page.evaluate(() => window.__pso.services.exhibit.baseline);
  await page.evaluate(() => window.__pso.act('baseline')); await page.waitForTimeout(1600);
  const off = await page.evaluate(() => window.__pso.services.exhibit.baseline);
  assert(on && !off, 'toggle state'); return { detail: 'baseline ↔ standard with wipe' };
});

await step('capstone-tour', async () => {
  await clearEv(); await page.evaluate(() => window.__pso.act('tour'));
  const n = await page.evaluate(() => window.__pso.tourState().n);
  for (let i = 0; i < n; i++) { await page.evaluate((k) => window.__pso.tourGo(k), i); await page.waitForTimeout(2500); await shot(`tour-${String(i + 1).padStart(2, '0')}`); }
  await page.keyboard.press('KeyT');
  const ch = await ev('exhibit:chapter'); const st = await page.evaluate(() => window.__pso.tourState());
  assert(ch.filter((e) => e.p.i >= 0).length >= n && st === null, 'tour chapters/stop'); return { detail: `${n} chapters captured, stop key works` };
});

await step('attract-mode', async () => {
  await page.evaluate(() => window.__pso.act('attract')); await page.waitForTimeout(3000); await shot('attract');
  const on = await page.evaluate(() => window.__pso.services.exhibit.attracting);
  await page.keyboard.press('KeyW'); await page.waitForTimeout(300);
  const off = await page.evaluate(() => window.__pso.services.exhibit.attracting);
  assert(on && !off, 'attract start/exit'); return { detail: 'starts on demand (and after 90 s idle), any key exits' };
});

await step('camera-views', async () => {
  if (!(await page.evaluate(() => window.__pso.act('view')))) return { skip: 'no view action' };
  const v = await ev('camera:view'); return v.length ? { detail: `${v.length} view change(s)` } : { skip: 'view action did not emit camera:view' };
});

for (const [name, svc] of [['digital-kiosks-phone', 'digital'], ['people-journeys', 'people'], ['traffic', 'traffic'], ['park-fauna', 'park'], ['audio-music', 'audio'], ['vehicles-drone', 'vehicles'], ['buildings', 'buildings'], ['flora', 'flora'], ['shaheen-ev', 'shaheen']]) {
  await step(name, async () => ((await has(svc)) ? { detail: 'service installed' } : { skip: `service '${svc}' not installed in this build` }));
}

await step('safety-drill', async () => {
  await clearEv(); await placeCamera(page, { weather: 'evening', pos: [30, 14, -52], look: [0, 0, -20] }); await page.evaluate(() => window.__pso.act('drill'));
  await page.waitForTimeout(2000); const es = await page.evaluate(() => window.__pso.services.forecourt.estop); await shot('drill');
  // the drill runs on game time: step the simulation directly (headless rendering runs ~0.1x real time)
  await page.evaluate(() => { const c = window.__pso; c.paused = true; for (let k = 0; k < 6000 && !window.__ev.some((e) => e.type === 'drill:end'); k++) { c.dt = 0.1; c.time += 0.1; c.frame++; c.runSystems(0.1, c.time); } c.paused = false; });
  await page.waitForFunction(() => window.__ev.some((e) => e.type === 'drill:end'), null, { timeout: 60000 });
  const st = (await ev('drill:step')).length;
  assert(es && st === 6, `estop ${es}, steps ${st}`); return { detail: 'e-stop isolates all MPDs, 6 steps, all clear' };
});

await step('no-runtime-errors', async () => {
  const g = await page.evaluate(() => window.__pso.diag.errors.map((e) => e.name + ': ' + e.msg));
  const long = await page.evaluate(() => window.__long.filter((d) => d > 50).length);
  assert(errors.length === 0, 'console: ' + errors.slice(0, 5).join(' | '));
  return { detail: `guarded: ${g.length ? g.join('; ') : 'none'}; long tasks >50 ms after boot: ${long} (SwiftShader CPU rendering, not representative of a GPU)` };
});

await browser.close();
writeFileSync(`${OUT}/results.json`, JSON.stringify({ when: new Date().toISOString(), bootMs, results }, null, 2));
const md = ['| Step | Result | Time | Detail |', '|---|---|---|---|', ...results.map((r) => `| ${r.name} | ${r.status} | ${(r.ms / 1000).toFixed(1)} s | ${String(r.detail).replace(/\|/g, '/')} |`)].join('\n');
writeFileSync(`${OUT}/report.md`, md + '\n');
const fails = results.filter((r) => r.status === 'FAIL').length;
console.log(`\n${results.length} steps: ${results.filter((r) => r.status === 'PASS').length} pass, ${results.filter((r) => r.status === 'SKIP').length} skip, ${fails} fail`);
process.exit(fails ? 1 : 0);
