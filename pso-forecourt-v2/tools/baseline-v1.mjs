// Boots V1 headless (SwiftShader) and records the baseline in docs/BASELINE.md (§ M0 step 2).
// Usage: node tools/baseline-v1.mjs   → docs/baseline/v1-*.png + out/baseline-v1.json
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs'; import path from 'node:path';
const file = 'file://' + path.resolve('reference/v1/PSOFutureForecourt.html');
const outDir = 'docs/baseline'; fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync('out', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const res = { shots: [], errors: [] };
async function open(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => res.errors.push(String(e.message).slice(0, 200)));
  const t0 = Date.now(); await page.goto(file);
  await page.waitForFunction(() => window.PSO2035 && window.PSO2035.stats().bootMs > 0 && window.PSO2035.stats().drawCalls > 0, null, { timeout: 240000 });
  res.wallBootMs ??= Date.now() - t0;
  await page.mouse.click(w / 2, h / 2).catch(() => {}); await page.keyboard.press('Escape').catch(() => {});
  return page;
}
const settle = (p, ms = 4000) => p.waitForTimeout(ms);
const stats = (p) => p.evaluate(() => { const s = window.PSO2035.stats(); delete s.materialNames; delete s.interactableNames; s.heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null; return s; });
async function shot(p, name, setup) {
  if (setup) await p.evaluate(setup); await settle(p);
  const f = `${outDir}/v1-${name}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 82 }); const s = await stats(p);
  res.shots.push({ name, file: f, drawCalls: s.drawCalls, triangles: s.triangles });
  return s;
}
const page = await open(1366, 768);
res.spawn = await shot(page, 'spawn');
await shot(page, 'canopy', () => PSO2035.goView(0));
await shot(page, 'shop-interior', () => PSO2035.goView(2));
await shot(page, 'autowash', () => PSO2035.goView(3));
await shot(page, 'plaza-helmet-care', () => PSO2035.goView(4));
await shot(page, 'shaheen', () => { const P = PSO2035.PL, s = PSO2035.D.sh; P.fly = false; P.pos.set((s.x0 + s.x1) / 2, P.pos.y, s.z0 - 9); P.yaw = Math.PI; P.pitch = 0.02; /* V1 has no Shaheen view: 9 m north of the island (D.sh), looking south */ });
await shot(page, 'night', () => { PSO2035.goView(0); PSO2035.setTime(22 * 60); });
await shot(page, 'rain', () => { PSO2035.setTime(15 * 60); PSO2035.setRain(true); });
await shot(page, 'hud-1366x768', () => { PSO2035.setRain(false); PSO2035.setTime(12 * 60); });
await page.close();
const p2 = await open(1280, 720); await shot(p2, 'hud-1280x720'); await p2.close();
await browser.close();
fs.writeFileSync('out/baseline-v1.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify({ wallBootMs: res.wallBootMs, spawn: res.spawn, shots: res.shots.map((s) => [s.name, s.drawCalls, s.triangles]), errors: res.errors.slice(0, 5) }));
