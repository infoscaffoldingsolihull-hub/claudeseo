// Headless screenshot harness (SwiftShader WebGL). Usage:
//   node tools/shots.mjs [--file dist/PSO_Future_Forecourt_V2.html] [--out out/shots] [--w 1280 --h 720] [--q low] shots.json|default
// Each shot: { name, weather, hour?, pos:[x,y,z], look:[x,y,z], wait:seconds, eval?: "js" }
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const file = resolve(opt('file', 'dist/PSO_Future_Forecourt_V2.html'));
const out = resolve(opt('out', 'out/shots'));
const W = Number(opt('w', 1280)), H = Number(opt('h', 720));
const q = opt('q', 'low');
const spec = args.find((a) => a.endsWith('.json'));
const DEFAULT = [
  { name: 'golden-entry', weather: 'golden', pos: [50, 1.7, -50], look: [0, 3, -24] },
  { name: 'night-canopy', weather: 'night', pos: [26, 4, -46], look: [0, 4, -22] },
];
const shots = spec && existsSync(spec) ? JSON.parse(readFileSync(spec, 'utf8')) : DEFAULT;
mkdirSync(out, { recursive: true });

export async function launch() {
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'] });
}
export async function openGame(browser, { w = W, h = H, quality = q, extra = '' } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(pathToFileURL(file).href + `?quality=${quality}&autostart=explore&weather=golden${extra}`);
  await page.waitForFunction(() => window.__pso && window.__pso.started, null, { timeout: 180000 });
  return { page, errors, bootMs: Date.now() - t0 };
}
export async function placeCamera(page, s) {
  await page.evaluate((s) => {
    const c = window.__pso;
    if (s.weather) c.services.weather.set(s.weather, { instant: true });
    if (s.hour !== undefined) c.services.weather.setClock(s.hour);
    c.freeCam = s.pos ? { pos: s.pos, look: s.look } : null;
    if (s.pos) { c.player.enabled = false; c.camera.position.set(...s.pos); c.camera.lookAt(...s.look); c.focusPoint.set(s.pos[0], 0, s.pos[2]); }
    if (s.eval) (0, eval)(s.eval);
  }, s);
}
if (process.argv[1] && resolve(process.argv[1]) === resolve('tools/shots.mjs')) {
  const browser = await launch();
  const { page, errors, bootMs } = await openGame(browser);
  console.log(`booted in ${bootMs} ms`);
  for (const s of shots) {
    await placeCamera(page, s);
    await page.waitForTimeout((s.wait ?? 3) * 1000);
    await page.screenshot({ path: `${out}/${s.name}.png` });
    const info = await page.evaluate(() => { const r = window.__pso.renderer.info.render; return { calls: r.calls, tris: r.triangles, fps: window.__pso.fps }; });
    console.log(s.name, JSON.stringify(info));
  }
  const diag = await page.evaluate(() => window.__pso.diag.errors.map((e) => e.msg));
  console.log('console errors:', errors.length, errors.slice(0, 8));
  console.log('guarded errors:', diag);
  await browser.close();
}
