// WEATHER SYSTEM — owns the clock, condition and wind axes, cross-fades
// presets over 6–10 s, and writes every dependent: sky uniforms, sun/moon
// light, hemisphere/IBL, fog, exposure, wetness, wind uniforms, rain, lightning.
import * as THREE from 'three';
import { solarPosition, dirFromElAz, localSiderealDeg, dateFromDoy, julianDay } from '../sim/solar.js';
import { moonPosition } from '../sim/lunar.js';
import { createWind } from '../sim/wind.js';
import { PRESETS, byId, resolveHour, mixConditions, hourLerp, smootherstep, DEFAULT_DOY, KEYS, forecast } from '../sim/weathermodel.js';
import { U } from './materials.js';
import { createSky } from './sky.js';
import { createStars } from './stars.js';
import { createPrecip } from './precip.js';
import { LOCATION } from '../site/plan.js';

const kelvinRGB = (k) => {
  const t = k / 100; let r, g, b;
  r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const c = (x) => Math.max(0, Math.min(255, x)) / 255;
  return new THREE.Color().setRGB(c(r) ** 2.2, c(g) ** 2.2, c(b) ** 2.2);
};

export function createWeather(ctx) {
  const { scene, bus } = ctx;
  const sky = createSky(ctx);
  const stars = createStars(ctx, sky.uniforms);
  const rnd = ctx.rng('weather');
  const wind = createWind();
  const precip = createPrecip(ctx, wind);

  // lights
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
  let shadowEvery = 1, shadowTick = 0; // Low: shadow map redrawn every 2nd frame (the sun barely moves)
  const sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 400;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x88aaff, 0x443322, 0.6);
  scene.add(hemi);
  scene.fog = new THREE.FogExp2(0xaabbcc, 0.0016);
  scene.background = sky.background;
  ctx.sunLight = sun; ctx.hemiLight = hemi;

  const p0 = byId('golden');
  const state = {
    preset: 'golden', doy: DEFAULT_DOY, hour: resolveHour(p0.hour, DEFAULT_DOY),
    cond: Object.fromEntries(KEYS.map((k) => [k, p0[k]])),
    trans: null, autoSpeed: 0, flash: 0, wet: 0, exposure: 1, night: 0, sunEl: 0, moonEl: 0, moonFrac: 0, time: 0,
    lightningCount: 0, lastFlashTimes: [], rainOverride: null, windOverride: null,
  };
  wind.set({ beaufort: state.cond.beaufort, dirDeg: state.cond.windDir, gustiness: state.cond.gustiness });

  const tmpV = new THREE.Vector3();
  const pending = []; // thunder events

  function set(id, { duration = 8, instant = false } = {}) {
    const p = byId(id); if (!p) return false;
    const doy = p.doy ?? DEFAULT_DOY;
    const to = { hour: resolveHour(p.hour, doy), doy, cond: Object.fromEntries(KEYS.map((k) => [k, p[k]])) };
    if (instant || ctx.settings.reducedMotion && duration > 0 && false) {
      state.hour = to.hour; state.doy = to.doy; state.cond = to.cond; state.trans = null;
    } else {
      state.trans = { from: { hour: state.hour, doy: state.doy, cond: { ...state.cond } }, to, t: 0, dur: Math.max(0.01, duration) };
    }
    state.preset = id;
    bus.emit('weather:change', { id, name: p.name, instant, duration });
    return true;
  }
  function cycle(d) {
    const i = PRESETS.findIndex((p) => p.id === state.preset);
    const n = (i + d + PRESETS.length) % PRESETS.length;
    set(PRESETS[n].id); return PRESETS[n].id;
  }

  function lightningStrike() {
    // photosensitivity: never more than 3 flashes in any 1 s window (WCAG 2.3.1)
    const now = state.time;
    state.lastFlashTimes = state.lastFlashTimes.filter((t) => now - t < (ctx.settings.photoSafe ? 3 : 1));
    if (state.lastFlashTimes.length >= 1) return false; // <= 1 strike per second, each at most a double flicker = 2 flashes/s
    state.lastFlashTimes.push(now);
    const ang = rnd() * Math.PI * 2, dist = 800 + rnd() * 5200;
    const pos = new THREE.Vector3(Math.cos(ang) * dist, 1800, Math.sin(ang) * dist);
    state.flash = ctx.settings.photoSafe ? 0.35 : 1;
    state.reflashAt = ctx.settings.photoSafe ? -1 : now + 0.13;
    state.flashPos = pos;
    state.lightningCount++;
    precip.bolt(pos, dist, ctx.settings.photoSafe);
    const delay = dist / 343; // speed of sound
    pending.push({ at: now + delay, dist });
    bus.emit('weather:lightning', { dist, delay, x: pos.x, z: pos.z });
    return true;
  }

  const fogCol = new THREE.Color();
  function apply(dt) {
    const c = state.cond;
    const date = dateFromDoy(state.doy);
    const sp = solarPosition({ ...date, hour: state.hour, lat: LOCATION.lat, lon: LOCATION.lon, tz: LOCATION.utc });
    const jd = julianDay(date.year, date.month, date.day) + (state.hour - LOCATION.utc) / 24;
    const mp = moonPosition(jd, LOCATION.lat, LOCATION.lon);
    state.sunEl = sp.elevation; state.sunAz = sp.azimuth; state.moonEl = mp.elevation; state.moonFrac = mp.fraction; state.moonAge = mp.age;
    const sd = dirFromElAz(sp.elevation, sp.azimuth), md = dirFromElAz(mp.elevation, mp.azimuth);
    const S = sky.uniforms;
    S.uSunDir.value.set(sd.x, sd.y, sd.z);
    S.uMoonDir.value.set(md.x, md.y, md.z);
    const el = sp.elevation;
    const day = THREE.MathUtils.smoothstep(el, -6, 4); // 0 night .. 1 day
    const nightK = 1 - THREE.MathUtils.smoothstep(el, -14, -2);
    state.night = 1 - day; U.uNight.value = state.night;
    // sun colour by air mass (Kasten–Young) through Rayleigh + Mie (haze/dust)
    const zen = Math.max(0, 90 - Math.max(el, -2));
    const am = 1 / (Math.cos(Math.min(zen, 90) * Math.PI / 180) + 0.50572 * Math.pow(96.07995 - Math.min(zen, 90), -1.6364));
    const tauR = [0.0098, 0.0222, 0.0563].map((x) => x * 4.1), tauM = 0.021 * c.haze * (1 + c.dust * 1.5);
    const sunCol = new THREE.Color(Math.exp(-(tauR[0] + tauM * (1 - c.dust * 0.1)) * am), Math.exp(-(tauR[1] + tauM) * am), Math.exp(-(tauR[2] + tauM * (1 + c.dust * 0.5)) * am));
    S.uSunCol.value.copy(sunCol).multiplyScalar(THREE.MathUtils.smoothstep(el, -1.5, 1.5));
    S.uSunVis.value = el > -1 ? 1 : 0;
    S.uMoonVis.value = THREE.MathUtils.smoothstep(mp.elevation, -1, 2);
    S.uMoonFrac.value = mp.fraction; S.uMoonWaxing.value = mp.waxing ? 1 : 0;
    S.uNightK.value = nightK;
    S.uStarRot.value = localSiderealDeg(jd, LOCATION.lon) * Math.PI / 180;
    S.uCover.value = c.cover; S.uCloudType.value = c.cloudType; S.uCloudDensity.value = c.cloudDensity; S.uCirrus.value = c.cirrus;
    S.uRain.value = c.rain; S.uHaze.value = c.haze; S.uDust.value = c.dust; S.uMist.value = c.mist; S.uTime.value = state.time;
    const wd = wind.dir(), ws = wind.meanSpeed();
    S.uWindOff.value.x += wd.x * (ws * 1.6 + 4) * dt; S.uWindOff.value.y += wd.z * (ws * 1.6 + 4) * dt;
    S.uRainbow.value = c.rain > 0.15 && c.rain < 0.8 && el > 1 && el < 40 ? Math.min(1, (c.rain - 0.15) * 3) * (1 - c.cover * 0.5) : 0;
    sky.setLutMoon(nightK * mp.fraction * 0.02 * S.uMoonVis.value);
    S.uFlash.value = state.flash; if (state.flashPos) S.uFlashPos.value.copy(state.flashPos).normalize();
    sky.update(dt);
    stars.update(dt, { night: nightK, cover: c.cover * Math.min(1, c.cloudDensity + 0.2), haze: c.haze, mist: c.mist, rain: c.rain, dust: c.dust, moon: mp.fraction * S.uMoonVis.value * 0.55 });
    const col = sky.colours;
    S.uSkyZenith.value.copy(col.zenith); S.uSkyHorizon.value.copy(col.horizon);
    const oc = THREE.MathUtils.clamp((c.cover - 0.5) / 0.5, 0, 1) * Math.min(1.3, c.cloudDensity);
    S.uAmbient.value.copy(col.zenith).lerp(col.horizon, 0.5).multiplyScalar(0.9);
    // directional light: sun by day, moon by night (one shadow-casting light)
    const useMoon = el < -3;
    if (!useMoon) {
      sun.position.set(sd.x, sd.y, sd.z).multiplyScalar(150);
      const sunI = 3.4 * THREE.MathUtils.smoothstep(el, -2, 8) * (1 - oc * 0.85) * (1 - c.mist * 0.35);
      sun.color.copy(sunCol); sun.intensity = sunI;
    } else {
      sun.position.set(md.x, Math.max(md.y, 0.05), md.z).multiplyScalar(150);
      sun.color.copy(kelvinRGB(4300)).lerp(new THREE.Color(0.55, 0.65, 1.0), 0.5);
      sun.intensity = 0.32 * mp.fraction * S.uMoonVis.value * (1 - oc * 0.9);
    }
    // keep the shadow frustum on the player, texel-snapped to stop shimmer
    const fp = ctx.focusPoint || tmpV.set(0, 0, -20);
    const snap = (sc.right * 2) / sun.shadow.mapSize.x;
    if (shadowEvery > 1) { ctx.renderer.shadowMap.autoUpdate = false; if (++shadowTick % shadowEvery === 0) ctx.renderer.shadowMap.needsUpdate = true; }
    sun.target.position.set(Math.round(fp.x / snap) * snap, 0, Math.round(fp.z / snap) * snap);
    sun.position.add(sun.target.position);
    sun.target.updateMatrixWorld();
    // hemisphere fill
    hemi.color.copy(col.zenith).multiplyScalar(day * 1.6 + 0.04).lerp(new THREE.Color(0.7, 0.72, 0.75), oc * 0.5);
    hemi.groundColor.setRGB(0.22, 0.19, 0.15).multiplyScalar(day * 0.9 + 0.03);
    // urban night: city sky-glow (cool, brighter under cloud) + moonlight from above, warm sodium/LED bounce from below,
    // so unlit corners read as deep blue-grey rather than pure black
    const nightFill = 1 - day, glow = 1 + oc * 0.8 + c.mist * 0.5;
    hemi.color.r += 0.055 * nightFill * glow + 0.03 * nightFill * mp.fraction * S.uMoonVis.value;
    hemi.color.g += 0.062 * nightFill * glow + 0.034 * nightFill * mp.fraction * S.uMoonVis.value;
    hemi.color.b += 0.085 * nightFill * glow + 0.045 * nightFill * mp.fraction * S.uMoonVis.value;
    hemi.groundColor.r += 0.05 * nightFill; hemi.groundColor.g += 0.04 * nightFill; hemi.groundColor.b += 0.03 * nightFill;
    hemi.intensity = 0.55 + oc * 0.6;
    scene.environmentIntensity = (0.45 + day * 0.65) * (1 - c.mist * 0.2);
    // fog / aerial perspective
    fogCol.copy(col.horizon).lerp(col.sunSide, 0.25);
    if (c.dust > 0) fogCol.lerp(new THREE.Color(0.75, 0.6, 0.42).multiplyScalar(day * 0.9 + 0.05), c.dust * 0.7);
    if (oc > 0) fogCol.lerp(col.zenith.clone().multiplyScalar(0.0).addScalar(0.35 * (day * 0.9 + 0.05) * (1 - c.rain * 0.4)), oc * 0.7);
    if (nightK > 0) fogCol.lerp(new THREE.Color(0.012, 0.016, 0.03), nightK * 0.85);
    scene.fog.color.copy(fogCol);
    scene.fog.density = 0.0009 + c.haze * 0.00045 + c.dust * 0.006 + c.mist * 0.011 + c.rain * 0.004;
    // exposure (eye adaptation model by sun elevation and cloud)
    const target = THREE.MathUtils.lerp(2.0, 0.6, THREE.MathUtils.smoothstep(el, -10, 12)) * (1 + oc * 0.55) * (1 + c.mist * 0.15) + (el < -1 ? (1 - mp.fraction) * 0.4 : 0);
    state.exposure += (target - state.exposure) * Math.min(1, dt * 1.5);
    ctx.renderer.toneMappingExposure = state.exposure * (ctx.exposureBias ?? 1); // ctx.exposureBias: per-view hook (cockpit interior)
    // wetness follows the rain with lag: wets fast, dries slowly
    const wetT = Math.max(c.wetTarget, c.rain);
    state.wet += (wetT - state.wet) * Math.min(1, dt * (wetT > state.wet ? 0.35 : 0.06));
    U.uWet.value = state.wet; U.uPuddle.value = Math.min(1, state.wet * 1.2 + c.rain * 0.3) * (c.rain > 0.02 || state.wet > 0.4 ? 1 : 0.3);
    U.uRainRipple.value = c.rain;
    U.uCloudShadow.value = sky.cloudShadow; U.uCloudExtent.value = sky.shadowExtent.value;
    U.uCloudShadowK.value = THREE.MathUtils.smoothstep(el, 2, 15) * Math.min(1, c.cover * 2.2) * (1 - oc * 0.7);
    // wind
    wind.set({ beaufort: state.windOverride ?? c.beaufort, dirDeg: c.windDir, gustiness: c.gustiness });
    U.uWind.value.set(wd.x, wd.z, Math.min(1, wind.meanSpeed() / 18), state.time);
    // precipitation
    precip.update(dt, { rain: state.rainOverride ?? c.rain, storm: c.storm, wind, night: state.night, sunCol: S.uSunCol.value });
    ctx.focusPoint && (ctx.windAtFocus = wind.sample(ctx.focusPoint.x, ctx.focusPoint.z, state.time));
  }

  return {
    state, wind, sky, precip, presets: PRESETS,
    set, cycle, get: () => ({ id: state.preset, name: byId(state.preset)?.name, hour: state.hour, doy: state.doy, ...state.cond, sunEl: state.sunEl, moonEl: state.moonEl, moonFrac: state.moonFrac, wet: state.wet, night: state.night }),
    setClock(h) { state.hour = ((h % 24) + 24) % 24; if (state.trans) state.trans.to.hour = state.hour; },
    setDoy(d) { state.doy = d; },
    autoCycle(speed) { state.autoSpeed = speed; },
    setRain(v) { state.rainOverride = v; }, setWind(b) { state.windOverride = b; },
    forecast: () => forecast(state.cond),
    strike: lightningStrike,
    setTier(t) { sky.setTier(t); { const e = t.id === 'low' ? 32 : t.id === 'medium' ? 44 : 55; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.updateProjectionMatrix(); shadowEvery = t.id === 'low' ? 2 : 1; if (shadowEvery === 1) ctx.renderer.shadowMap.autoUpdate = true; } precip.setTier(t); sun.shadow.mapSize.set(t.shadow, t.shadow); sun.castShadow = t.shadow > 0 && ctx.settings.shadows; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } },
    update(dt) {
      state.time += dt;
      if (state.trans) {
        const tr = state.trans; tr.t += dt / tr.dur; const k = smootherstep(tr.t);
        state.hour = hourLerp(tr.from.hour, tr.to.hour, k);
        state.doy = tr.from.doy + (tr.to.doy - tr.from.doy) * k;
        state.cond = mixConditions(tr.from.cond, tr.to.cond, k);
        if (tr.t >= 1) state.trans = null;
      } else if (state.autoSpeed) {
        state.hour = (state.hour + dt * state.autoSpeed / 3600 * 60) % 24; // speed = game minutes per real second
      }
      // lightning: Poisson by storm intensity, rate-capped
      if (state.cond.storm > 0.2 && rnd() < dt * state.cond.storm * 0.18) lightningStrike();
      state.flash *= Math.exp(-dt * (ctx.settings.photoSafe ? 2 : 7));
      if (state.reflashAt > 0 && state.time >= state.reflashAt) { state.flash = Math.max(state.flash, 0.75); state.reflashAt = -1; } // the double flicker
      for (let i = pending.length - 1; i >= 0; i--) if (state.time >= pending[i].at) { bus.emit('weather:thunder', { dist: pending[i].dist }); pending.splice(i, 1); }
      apply(dt);
      // lightning lights the world briefly
      if (state.flash > 0.02) { hemi.intensity += state.flash * 2.2; }
    },
    resize() { sky.resize(); },
    dispose() { sky.dispose(); precip.dispose(); },
  };
}
