// Small, fast, seeded noise for texture and geometry generation (CPU side).
export function makeNoise2(seed = 1) {
  const p = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
  /** Periodic Perlin noise in [-1,1]; period (px,py) makes tiles seamless. */
  function noise(x, y, px = 256, py = 256) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X0 = ((xi % px) + px) % px, Y0 = ((yi % py) + py) % py;
    const X1 = (X0 + 1) % px, Y1 = (Y0 + 1) % py;
    const a = p[p[X0 & 255] + (Y0 & 255)], b = p[p[X1 & 255] + (Y0 & 255)];
    const c = p[p[X0 & 255] + (Y1 & 255)], d = p[p[X1 & 255] + (Y1 & 255)];
    const u = fade(xf), v = fade(yf);
    const x1 = grad(a, xf, yf) + u * (grad(b, xf - 1, yf) - grad(a, xf, yf));
    const x2 = grad(c, xf, yf - 1) + u * (grad(d, xf - 1, yf - 1) - grad(c, xf, yf - 1));
    return (x1 + v * (x2 - x1)) * 1.41;
  }
  function fbm(x, y, oct = 5, px = 256, py = 256, lac = 2, gain = 0.5) {
    let a = 1, f = 1, sum = 0, n = 0;
    for (let i = 0; i < oct; i++) { sum += a * noise(x * f, y * f, px * f, py * f); n += a; a *= gain; f *= lac; }
    return sum / n;
  }
  return { noise, fbm };
}
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
