// Persistent settings (display, audio, controls, accessibility). Simulation
// state is never auto-saved. Every storage access is wrapped: private mode or
// file:// quirks must never break boot.
const KEY = 'pso-v2-settings';
export const DEFAULTS = {
  tier: 'auto', renderScale: 1, fov: 72, headBob: true, sensitivity: 1, invertY: false,
  captions: true, largeText: false, colourBlind: 'none', reducedMotion: false, photoSafe: false,
  calm: false, animalFree: false, language: 'en', insightMarkers: true,
  music: true, musicMood: 'auto', vol: { master: 0.9, music: 0.45, ambience: 0.8, nature: 0.8, animals: 0.8, forecourt: 0.8, city: 0.7, ui: 0.6, voice: 0.9 },
  rainOnLens: true, playerName: 'Guest', keys: {}, autoWeather: false,
  volumetricClouds: true, grass: true, shadows: true, bloom: true, ssao: false, reflections: true,
};
export function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { s = {}; }
  return deepMerge(structuredClone(DEFAULTS), s);
}
export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
function deepMerge(a, b) {
  for (const k of Object.keys(b || {})) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]);
    else if (k in a) a[k] = b[k];
  }
  return a;
}
