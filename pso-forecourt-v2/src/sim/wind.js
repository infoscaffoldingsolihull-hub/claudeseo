// Shared wind field: mean wind from Beaufort plus advected gusts. Pure.
// wind.sample(x, z, t) is used on the CPU (drone, flags, animals, audio) and the
// same parameters drive the shader uniform uWind (trees, grass, rain slant).
export const BEAUFORT_MS = [0, 1, 2.6, 4.4, 6.7, 9.3, 12.3, 15.5, 18.9, 22.6];
export function beaufortToMs(b) {
  const i = Math.max(0, Math.min(8.999, b)); const f = Math.floor(i);
  return BEAUFORT_MS[f] + (BEAUFORT_MS[f + 1] - BEAUFORT_MS[f]) * (i - f);
}
function h1(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }
function vnoise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a, b) => h1(a * 57 + b * 131);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

export function createWind({ beaufort = 2, dirDeg = 225, gustiness = 0.35 } = {}) {
  const w = { beaufort, dirDeg, gustiness };
  return {
    state: w,
    set(p) { Object.assign(w, p); },
    meanSpeed() { return beaufortToMs(w.beaufort); },
    /** Unit vector the wind blows TOWARD (dirDeg = direction it comes FROM, meteorological). */
    dir() { const a = (w.dirDeg + 180) * Math.PI / 180; return { x: Math.sin(a), z: -Math.cos(a) }; },
    /** Gust multiplier field 0.5..1.6 advected with the mean wind. */
    gust(x, z, t) {
      const d = this.dir(), U = Math.max(1, this.meanSpeed());
      const ax = x - d.x * U * t, az = z - d.z * U * t;
      const n = vnoise2(ax / 38, az / 38) * 0.65 + vnoise2(ax / 13, az / 13) * 0.35;
      return 1 + (n - 0.5) * 2 * w.gustiness;
    },
    sample(x, z, t) {
      const d = this.dir(), s = this.meanSpeed() * this.gust(x, z, t);
      const veer = (vnoise(t * 0.05 + 3) - 0.5) * 0.4;
      const c = Math.cos(veer), sn = Math.sin(veer);
      return { x: (d.x * c - d.z * sn) * s, z: (d.x * sn + d.z * c) * s, speed: s };
    },
  };
}
