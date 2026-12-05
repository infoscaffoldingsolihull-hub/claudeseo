// Soak + stability probe (G12 journeys, G21 heap growth / long tasks / context loss).
// node e2e/soak.mjs [minutes=15] [timeScale=2]  → out/e2e/soak.json
// Headless SwiftShader: heap and errors are meaningful; frame timings are not (CPU rasteriser).
import fs from 'node:fs';
import { launch, openGame } from '../tools/shots.mjs';

const minutes = +(process.argv[2] || 15), scale = +(process.argv[3] || 2);
fs.mkdirSync('out/e2e', { recursive: true });
const b = await launch();
const { page } = await openGame(b, { w: 1280, h: 720, quality: 'low' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await page.evaluate((s) => {
  window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ type: 'longtask' }); } catch { /* */ }
  const c = window.__pso; c.timeScale = s;
  // an aerial camera over the forecourt so traffic, people and screens are all live
  c.services.weather?.set?.('sunlight', { instant: true });
}, scale);
const heap = () => page.evaluate(() => { if (window.gc) window.gc(); return performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null; });
const snap = () => page.evaluate(() => { const c = window.__pso, j = c.services.people?.journeys; return { t: +c.time.toFixed(1), frame: c.frame, journeys: j ? { started: j.count, completed: j.completed } : null, errorsGuarded: c.diag.errors.length }; });
await page.waitForTimeout(60000);
const h0 = await heap(), s0 = await snap();
const samples = [{ min: 1, heapMB: +h0.toFixed(1), ...s0 }];
for (let m = 2; m <= minutes; m++) {
  await page.waitForTimeout(60000);
  const h = await heap(); samples.push({ min: m, heapMB: +h.toFixed(1), ...(await snap()) });
  console.log(JSON.stringify(samples.at(-1)));
}
const h1 = samples.at(-1).heapMB;
// context loss → restore
const ctxLoss = await page.evaluate(async () => {
  const c = window.__pso, gl = c.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) return { tested: false, reason: 'WEBGL_lose_context unavailable' };
  const f0 = c.frame; ext.loseContext(); await new Promise((r) => setTimeout(r, 1500)); ext.restoreContext();
  await new Promise((r) => setTimeout(r, 6000));
  return { tested: true, lost: gl.isContextLost(), framesAfter: c.frame - f0 };
});
const long = await page.evaluate(() => ({ n: window.__long.length, over50: window.__long.filter((d) => d > 50).length, max: Math.round(Math.max(0, ...window.__long)) }));
await b.close();
const out = { minutes, timeScale: scale, heapStartMB: +h0.toFixed(1), heapEndMB: h1, heapGrowthPct: +(((h1 - h0) / h0) * 100).toFixed(1), samples, ctxLoss, longTasks: long, errors: errors.slice(0, 20) };
fs.writeFileSync('out/e2e/soak.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ heapGrowthPct: out.heapGrowthPct, journeys: samples.at(-1).journeys, ctxLoss, longTasks: long, errors: errors.length }));
