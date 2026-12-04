// Moon position and phase (Meeus ch. 47, truncated low-precision series). Pure.
import { equToHor, localSiderealDeg } from './solar.js';
const rad = Math.PI / 180, deg = 180 / Math.PI;
export const SYNODIC = 29.530588853;
const NEW_MOON_JD = 2451550.25972; // 2000-01-06 18:14 UTC

/** Age in days since new moon, illuminated fraction 0..1, waxing flag. */
export function moonPhase(jd) {
  const age = (((jd - NEW_MOON_JD) % SYNODIC) + SYNODIC) % SYNODIC;
  const angle = (age / SYNODIC) * 2 * Math.PI;
  return { age, fraction: (1 - Math.cos(angle)) / 2, waxing: age < SYNODIC / 2, phaseAngle: angle };
}

export function moonEquatorial(jd) {
  const T = (jd - 2451545) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mp = 134.9633964 + 477198.8675055 * T;
  const F = 93.2720950 + 483202.0175233 * T;
  const s = (x) => Math.sin(x * rad);
  const lon = Lp + 6.288774 * s(Mp) + 1.274027 * s(2 * D - Mp) + 0.658314 * s(2 * D) + 0.213618 * s(2 * Mp) - 0.185116 * s(M) - 0.114332 * s(2 * F)
    + 0.058793 * s(2 * D - 2 * Mp) + 0.057066 * s(2 * D - M - Mp) + 0.053322 * s(2 * D + Mp) + 0.045758 * s(2 * D - M);
  const lat = 5.128122 * s(F) + 0.280602 * s(Mp + F) + 0.277693 * s(Mp - F) + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - Mp + F);
  const eps = 23.439291 - 0.0130042 * T;
  const l = lon * rad, b = lat * rad, e = eps * rad;
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) * deg;
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) * deg;
  return { ra: (ra + 360) % 360, dec, eclLon: ((lon % 360) + 360) % 360 };
}

export function moonPosition(jd, lat, lon) {
  const { ra, dec } = moonEquatorial(jd);
  return { ...equToHor(ra, dec, lat, localSiderealDeg(jd, lon)), ...moonPhase(jd), ra, dec };
}
