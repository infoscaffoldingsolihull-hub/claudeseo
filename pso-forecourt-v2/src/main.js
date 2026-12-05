// BOOT — title + real progress bar, time-sliced world build, main loop.
import * as THREE from 'three';
import { loadSettings, saveSettings } from './core/settings.js';
import { guard, guardAsync, diag, report } from './core/guard.js';
import { createContext } from './core/context.js';
import { createRenderer, watchContext } from './engine/renderer.js';
import { TIERS, detectTier } from './engine/quality.js';
import { TEX, setAnisotropy, pregenTextures } from './engine/textures.js';
import { materials, U } from './engine/materials.js';
import { createPost } from './engine/post.js';
import { createWeather } from './engine/weather.js';
import { createInput } from './engine/input.js';
import { createHud, createPanels, checkLayout } from './ui/hud.js';
import { installBudget } from './engine/budget.js';
import { installPanels } from './ui/panels.js';
import { loadFonts } from './ui/fonts.js';
import { loadLogos } from './ui/brandassets.js';
import { createTitle } from './ui/title.js';
import { installPlayer, installInteraction } from './player/player.js';
import { installGround } from './world/ground.js';
import { INSTALLERS } from './install.js';
import { createScreens } from './digital/screens.js';
import { createOrderBook } from './sim/orders.js';

const LITE = typeof __LITE__ !== 'undefined' && __LITE__;
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261204;

addEventListener('error', (e) => report('window', e.error || e.message));
addEventListener('unhandledrejection', (e) => report('promise', e.reason));

async function boot() {
  const settings = loadSettings();
  document.body.classList.toggle('large-text', settings.largeText);
  const title = createTitle(settings);
  title.progress(0.02, 'Loading fonts and official logos');
  await Promise.all([loadFonts(), loadLogos()]);
  title.ready1();
  const canvas = document.getElementById('gl');
  let renderer;
  try { renderer = createRenderer(canvas); } catch (e) {
    title.fail('This computer could not start WebGL. Try Chrome or Edge, enable hardware acceleration, or use the Lite build.'); report('webgl', e); return;
  }
  setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const ctx = createContext({ renderer, settings, seed });
  ctx.lite = LITE;
  window.__pso = ctx; // test hook (e2e and diagnostics)
  // actions registry
  const actions = new Map();
  ctx.act = (name, arg) => { const fns = actions.get(name); if (!fns) return false; for (const f of fns) guard(`action:${name}`, f, arg); return true; };
  ctx.act.on = (name, fn) => { if (!actions.has(name)) actions.set(name, []); actions.get(name).push(fn); };
  ctx.actions = actions;
  ctx.yield = () => new Promise((r) => setTimeout(r, 0));
  ctx.mode = 'foot';
  ctx.saveSettings = () => saveSettings(settings);

  const tierId = settings.tier !== 'auto' && TIERS[settings.tier] ? settings.tier : detectTier(renderer, LITE);
  ctx.tier = TIERS[tierId];
  const post = createPost(ctx);
  const input = createInput(ctx, canvas);
  ctx.input = input;
  const hud = createHud(ctx); ctx.hud = hud;
  hud.root.classList.add('booting');
  const panels = createPanels(ctx); ctx.panels = panels;

  // ---- time-sliced build with a real progress bar
  const steps = [];
  const texKeys = Object.keys(TEX);
  // all textures in parallel worker threads first; any that fail are generated below on the main thread
  steps.push(['Painting textures (parallel)', () => pregenTextures(texKeys, (d, n) => title.progress(0.05 + 0.3 * (d / n), `Textures ${d}/${n}`))]);
  for (const k of texKeys) steps.push([`Texture: ${k}`, () => TEX[k]()]);
  steps.push(['Material library', () => materials()]);
  steps.push(['Sky, weather and wind', () => { ctx.services.weather = createWeather(ctx); }]);
  steps.push(['Screens and the order pipeline', () => {
    ctx.screens = createScreens(ctx);
    ctx.services.orders = createOrderBook({ now: () => ctx.time, emit: (n, o) => ctx.bus.emit(n, o) });
    ctx.addSystem('orders', () => ctx.services.orders.tick(), { hz: 2 });
  }]);
  steps.push(['Forecourt paving and the road', () => installGround(ctx)]);
  for (const [id, label, fn] of INSTALLERS) steps.push([label, async () => { const api = await guardAsync(id, () => fn(ctx)); if (api) { const t = ctx.services[id] || (ctx.services[id] = {}); Object.defineProperties(t, Object.getOwnPropertyDescriptors(api)); } }]);
  steps.push(['Player', () => { installPlayer(ctx, input); ctx.interaction = installInteraction(ctx, input, hud); }]);
  steps.push(['Menus', () => installPanels(ctx)]);
  let i = 0;
  for (const [label, fn] of steps) {
    title.progress(0.05 + 0.93 * (i / steps.length), label);
    await ctx.yield();
    const t0 = performance.now();
    await guardAsync(`boot:${label}`, async () => fn());
    const ms = performance.now() - t0; if (ms > 250) diag.lines.push(`boot ${label}: ${ms.toFixed(0)} ms`);
    i++;
  }
  applyTier(ctx, post);
  installBudget(ctx);
  // the title shows the night canopy fly-in
  const W = ctx.services.weather;
  W?.set('night', { instant: true });
  // Compile every visible material's GPU program now, in parallel where the browser supports it
  // (KHR_parallel_shader_compile), instead of stalling the first frames one program at a time.
  title.progress(0.99, 'Preparing shaders');
  await ctx.yield();
  await guardAsync('boot:shaders', async () => {
    const t0 = performance.now();
    guard('weather', () => W?.update(0));
    ctx.scene.updateMatrixWorld(true);
    await renderer.compileAsync(ctx.scene, ctx.camera);
    diag.lines.push(`boot shaders: ${(performance.now() - t0).toFixed(0)} ms, ${renderer.info.programs.length} programs`);
  });
  title.progress(1, 'Ready');

  // ---- loop
  let last = performance.now(), layoutT = 0, fpsAcc = 0, fpsN = 0;
  ctx.fps = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (ctx.paused) { last = now; return; }
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (ctx.timeScale) dt *= ctx.timeScale;
    ctx.dt = dt; ctx.time += dt; ctx.frame++;
    U.uTime.value = ctx.time;
    fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { ctx.fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
    if (title.active) title.update(ctx, dt);
    ctx.runSystems(dt, ctx.time);
    guard('weather', () => W?.update(dt));
    renderer.info.reset();
    guard('render', () => post.render(dt));
    if (ctx.onAfterRender) { const f = ctx.onAfterRender; ctx.onAfterRender = null; guard('capture', f, canvas); }
    layoutT += dt;
    if (layoutT > 2 && !title.active) { layoutT = 0; const probs = checkLayout(); if (probs.length) ctx.bus.emit('layout:overflow', probs); ctx.layoutProblems = probs; }
  }
  const resize = () => {
    const pr = Math.min(devicePixelRatio || 1, 2) * ctx.tier.px * settings.renderScale;
    ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix();
    post.setSize(innerWidth, innerHeight, Math.max(0.5, Math.min(pr, 2)));
    W?.resize();
  };
  ctx.resize = resize; ctx.applyTier = () => { applyTier(ctx, post); resize(); };
  addEventListener('resize', resize); resize();
  watchContext(canvas, () => { ctx.paused = true; hud.toast('Graphics context lost — restoring…', 'warn'); }, () => { ctx.paused = false; hud.toast('Graphics restored', 'good'); });
  requestAnimationFrame(frame);
  ctx.bus.emit('boot:done');
  title.choose(ctx, (choice) => start(ctx, choice));
  if (params.get('autostart')) start(ctx, params.get('autostart'));
}

function applyTier(ctx, post) {
  const t = ctx.tier;
  ctx.services.weather?.setTier(t);
  post.setTier(t, ctx.settings);
  ctx.bus.emit('tier:change', t);
}

function start(ctx, choice) {
  ctx.started = true;
  document.getElementById('title')?.classList.add('fadeout');
  setTimeout(() => document.getElementById('title')?.remove(), 1300);
  ctx.hud.root.classList.remove('booting');
  const W = ctx.services.weather;
  const preset = new URLSearchParams(location.search).get('weather') || 'golden';
  W?.set(preset, { duration: 6, instant: !!new URLSearchParams(location.search).get('weather') });
  { const s = ctx.player.spawn; ctx.player.teleport(s.x, s.z, s.yaw); } // just inside the IN gate (player.js SPAWN, from plan.js)
  ctx.bus.emit('game:start', { choice });
  if (choice === 'drive') ctx.act('startDrive');
  if (choice === 'exhibition') ctx.act('tour');
  if (choice !== 'exhibition') ctx.toast('Welcome to PSO Hyderabad Flagship. <b>Click</b> to look around · <b>WASD</b> to walk · <b>F1</b> help', 'good', 7);
}

boot().catch((e) => { report('boot', e); const t = document.querySelector('#title .ptext'); if (t) t.textContent = 'Boot error: ' + e.message; });
