// Weather presets and interpolation. Three independent axes (§WS1.1):
// clock (hour + day of year), condition, wind. Pure; no THREE.
import { solarPosition, dateFromDoy } from './solar.js';

export const DEFAULT_DOY = 116; // 26 April: neem and gulmohar in flower, waxing gibbous moon in the evening

/** Condition parameter vector. All presets fully specify it so transitions are total. */
export const KEYS = ['cover', 'cloudType', 'cloudDensity', 'cirrus', 'rain', 'storm', 'haze', 'dust', 'mist', 'beaufort', 'windDir', 'gustiness', 'wetTarget', 'temp'];

// hour may be a number or { sunEl, side:'am'|'pm' } solved against the date
export const PRESETS = [
  { id: 'golden', name: 'Golden Hour', icon: '🌇', hour: { sunEl: 6.5, side: 'pm' }, cover: 0.22, cloudType: 1, cloudDensity: 0.7, cirrus: 0.35, rain: 0, storm: 0, haze: 1.25, dust: 0.15, mist: 0, beaufort: 2, windDir: 225, gustiness: 0.3, wetTarget: 0, temp: 33 },
  { id: 'morning', name: 'Morning', icon: '🌤️', hour: { sunEl: 19, side: 'am' }, cover: 0.18, cloudType: 1, cloudDensity: 0.6, cirrus: 0.25, rain: 0, storm: 0, haze: 1.4, dust: 0.05, mist: 0.15, beaufort: 1.5, windDir: 200, gustiness: 0.2, wetTarget: 0.08, temp: 27 },
  { id: 'dawn', name: 'Dawn', icon: '🌅', hour: { sunEl: -3.5, side: 'am' }, cover: 0.12, cloudType: 1, cloudDensity: 0.5, cirrus: 0.4, rain: 0, storm: 0, haze: 1.3, dust: 0, mist: 0.45, beaufort: 0.8, windDir: 190, gustiness: 0.15, wetTarget: 0.1, temp: 24 },
  { id: 'sunlight', name: 'Sunlight', icon: '☀️', hour: 13.2, cover: 0.32, cloudType: 1, cloudDensity: 0.85, cirrus: 0.2, rain: 0, storm: 0, haze: 1.0, dust: 0.1, mist: 0, beaufort: 4.5, windDir: 230, gustiness: 0.55, wetTarget: 0, temp: 36 },
  { id: 'evening', name: 'Evening', icon: '🌆', hour: { sunEl: -4.5, side: 'pm' }, cover: 0.18, cloudType: 1, cloudDensity: 0.6, cirrus: 0.45, rain: 0, storm: 0, haze: 1.2, dust: 0.1, mist: 0, beaufort: 1.5, windDir: 225, gustiness: 0.25, wetTarget: 0, temp: 31 },
  { id: 'night', name: 'Night', icon: '🌙', hour: 22.5, cover: 0.08, cloudType: 1, cloudDensity: 0.45, cirrus: 0.15, rain: 0, storm: 0, haze: 1.0, dust: 0, mist: 0, beaufort: 1, windDir: 220, gustiness: 0.2, wetTarget: 0, temp: 27 },
  { id: 'windy', name: 'Windy', icon: '🌬️', hour: 15.6, cover: 0.38, cloudType: 1, cloudDensity: 0.75, cirrus: 0.5, rain: 0, storm: 0, haze: 1.6, dust: 0.55, mist: 0, beaufort: 6.5, windDir: 245, gustiness: 0.7, wetTarget: 0, temp: 34 },
  { id: 'rainy', name: 'Rainy', icon: '🌧️', hour: 16.2, cover: 0.95, cloudType: 0, cloudDensity: 1.0, cirrus: 0, rain: 0.6, storm: 0, haze: 2.2, dust: 0, mist: 0.35, beaufort: 3, windDir: 210, gustiness: 0.4, wetTarget: 1, temp: 26 },
  { id: 'stormy', name: 'Stormy', icon: '⛈️', hour: 17.0, cover: 1.0, cloudType: 2, cloudDensity: 1.25, cirrus: 0, rain: 0.9, storm: 1, haze: 2.6, dust: 0, mist: 0.3, beaufort: 7.5, windDir: 250, gustiness: 0.85, wetTarget: 1, temp: 25 },
  { id: 'monsoon', name: 'Monsoon Downpour', icon: '🌊', hour: 14.0, cover: 1.0, cloudType: 0, cloudDensity: 1.35, cirrus: 0, rain: 1.0, storm: 0.35, haze: 3.0, dust: 0, mist: 0.55, beaufort: 4.5, windDir: 225, gustiness: 0.6, wetTarget: 1, temp: 28 },
  { id: 'dust', name: 'Dust Haze', icon: '🌫️', hour: 15.0, cover: 0.12, cloudType: 1, cloudDensity: 0.4, cirrus: 0.6, rain: 0, storm: 0, haze: 3.6, dust: 1, mist: 0.2, beaufort: 4, windDir: 260, gustiness: 0.5, wetTarget: 0, temp: 43 },
  { id: 'mist', name: 'Misty Winter Morning', icon: '🌁', hour: { sunEl: 7, side: 'am' }, cover: 0.55, cloudType: 0, cloudDensity: 0.6, cirrus: 0.1, rain: 0, storm: 0, haze: 2.4, dust: 0, mist: 1, beaufort: 0.5, windDir: 180, gustiness: 0.1, wetTarget: 0.25, temp: 12, doy: 15 },
  { id: 'noon', name: 'Clear Noon', icon: '🔆', hour: 'noon', cover: 0.06, cloudType: 1, cloudDensity: 0.5, cirrus: 0.1, rain: 0, storm: 0, haze: 1.0, dust: 0, mist: 0, beaufort: 2, windDir: 225, gustiness: 0.3, wetTarget: 0, temp: 37 },
];
export const PRESET_IDS = PRESETS.map((p) => p.id);
export const byId = (id) => PRESETS.find((p) => p.id === id);

/** Solve the local clock hour for a preset's hour spec on a given day. */
export function resolveHour(spec, doy = DEFAULT_DOY, loc = { lat: 25.39, lon: 68.37, tz: 5 }) {
  const date = dateFromDoy(doy);
  if (typeof spec === 'number') return spec;
  const noon = solarPosition({ ...date, hour: 12, ...loc }).solarNoon;
  if (spec === 'noon') return noon;
  // bisection on the requested side of solar noon
  let a = spec.side === 'am' ? noon - 9 : noon, b = spec.side === 'am' ? noon : noon + 9;
  const f = (h) => solarPosition({ ...date, hour: h, lat: loc.lat, lon: loc.lon, tz: loc.tz }).elevation - spec.sunEl;
  for (let i = 0; i < 48; i++) {
    const m = (a + b) / 2;
    const fm = f(m), fa = f(a);
    if ((fa < 0) === (fm < 0)) a = m; else b = m;
  }
  return (a + b) / 2;
}

const lerp = (a, b, t) => a + (b - a) * t;
/** Shortest signed difference between angles in degrees. */
export function angleDelta(a, b) { return ((((b - a) % 360) + 540) % 360) - 180; }
/** Clock interpolation always moves forward (time never runs backwards on screen). */
export function hourLerp(a, b, t) { let d = ((b - a) % 24 + 24) % 24; return (a + d * t) % 24; }

/** Interpolate condition vectors. t in [0,1] is eased by the caller. */
export function mixConditions(A, B, t) {
  const o = {};
  for (const k of KEYS) {
    if (k === 'windDir') o[k] = (A[k] + angleDelta(A[k], B[k]) * t + 360) % 360;
    else o[k] = lerp(A[k], B[k], t);
  }
  return o;
}
export const smootherstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };

/** Simple 6-hour forecast text for screens (in-game model, labelled as such). */
export function forecast(cur) {
  const r = cur.rain > 0.05 ? (cur.storm > 0.5 ? 'Thunderstorms' : 'Rain') : cur.dust > 0.5 ? 'Dusty, hazy' : cur.mist > 0.5 ? 'Mist clearing' : cur.cover > 0.5 ? 'Cloudy' : 'Clear';
  return { summary: r, temp: Math.round(cur.temp), wind: Math.round(cur.beaufort) };
}
