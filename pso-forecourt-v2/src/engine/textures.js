// TEXTURE FACTORY — seeded procedural PBR sets drawn on the CPU at boot.
// Each set: { map (sRGB albedo), normalMap, roughnessMap (G = roughness, B = metal) }.
import * as THREE from 'three';
import { makeNoise2, clamp, lerp } from './noise.js';

const cache = new Map();
let anisotropy = 4;
export function setAnisotropy(a) { anisotropy = a; }

function mkCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
export function canvasTexture(canvas, { srgb = true, repeat = [1, 1], mips = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}

/**
 * Generic per-pixel PBR generator. fn(u, v, x, y) -> [r,g,b, height(0..1), rough(0..1), metal(0..1)]
 * u,v in [0,1). Normal map is derived from height with wrap-around Sobel.
 */
// In the texture worker (see pregenTextures) genPBR returns the raw arrays instead of textures.
let rawMode = false;
export function setRawMode(v) { rawMode = v; }
export function genPBR(key, size, fn, { normalStrength = 2.0, repeat = [1, 1] } = {}) {
  if (cache.has(key)) return cache.get(key);
  const N = size;
  const alb = new Uint8ClampedArray(N * N * 4), orm = new Uint8ClampedArray(N * N * 4), hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const o = fn(x / N, y / N, x, y);
      const i = y * N + x, j = i * 4;
      alb[j] = o[0]; alb[j + 1] = o[1]; alb[j + 2] = o[2]; alb[j + 3] = 255;
      hgt[i] = o[3];
      orm[j] = 255; orm[j + 1] = clamp(o[4]) * 255; orm[j + 2] = clamp(o[5] || 0) * 255; orm[j + 3] = 255;
    }
  }
  const nrm = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const h = (xx, yy) => hgt[((yy + N) % N) * N + ((xx + N) % N)];
      const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      let nx = -dx * normalStrength, ny = dy * normalStrength, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const j = (y * N + x) * 4;
      nrm[j] = (nx * 0.5 + 0.5) * 255; nrm[j + 1] = (ny * 0.5 + 0.5) * 255; nrm[j + 2] = (nz * 0.5 + 0.5) * 255; nrm[j + 3] = 255;
    }
  }
  if (rawMode) return { key, N, repeat, alb, nrm, orm };
  return wrapPBR({ key, N, repeat, alb, nrm, orm });
}
function wrapPBR({ key, N, repeat, alb, nrm, orm }) {
  const put = (data) => { const c = mkCanvas(N, N); c.getContext('2d').putImageData(new ImageData(data, N, N), 0, 0); return c; };
  const set = {
    map: canvasTexture(put(alb), { srgb: true, repeat }),
    normalMap: canvasTexture(put(nrm), { srgb: false, repeat }),
    roughnessMap: canvasTexture(put(orm), { srgb: false, repeat }),
  };
  cache.set(key, set);
  return set;
}

/**
 * Generate the TEX library in parallel Web Workers (the pixel + Sobel work is pure JS), so boot is not
 * serialised on one core. Results are wrapped exactly as genPBR would, so the textures are identical.
 * Falls back silently (the caller's TEX[k]() then generates on the main thread).
 * onEach(doneCount, total) reports progress.
 */
export async function pregenTextures(keys, onEach = () => {}) {
  // eslint-disable-next-line no-undef
  const src = typeof __TEXWORKER__ !== 'undefined' ? __TEXWORKER__ : null;
  if (!src || typeof Worker === 'undefined' || typeof Blob === 'undefined') { console.info('textures: no worker build, generating on the main thread'); return false; }
  const t0 = performance.now();
  let url;
  try { url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); } catch { return false; }
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, keys.length));
  const queue = keys.slice(); let done = 0; const workers = [];
  try {
    await Promise.all(Array.from({ length: n }, () => new Promise((res, rej) => {
      const w = new Worker(url); workers.push(w);
      const next = () => { const k = queue.shift(); if (k === undefined) { res(); return; } w.postMessage(k); };
      w.onmessage = (e) => { if (e.data.error) { rej(new Error(e.data.error)); return; } if (!cache.has(e.data.key)) wrapPBR(e.data); onEach(++done, keys.length); next(); };
      w.onerror = (e) => rej(e instanceof Error ? e : new Error(e.message || 'texture worker failed'));
      next();
    })));
    console.info(`textures: ${done} sets in ${n} workers, ${Math.round(performance.now() - t0)} ms`);
    return true;
  } catch (e) { console.warn('texture workers unavailable, generating on the main thread:', e?.message || e); return false; } finally { for (const w of workers) w.terminate(); URL.revokeObjectURL(url); }
}

const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ---------- the library ---------- */
export const TEX = {
  asphalt: () => {
    const n = makeNoise2(11);
    return genPBR('asphalt', 512, (u, v) => {
      const base = n.fbm(u * 8, v * 8, 4, 8, 8) * 0.5 + 0.5;
      const grit = n.noise(u * 180, v * 180, 180, 180) * 0.5 + 0.5;
      const stone = grit > 0.78 ? (grit - 0.78) * 3 : 0;
      const crack = Math.abs(n.fbm(u * 3 + 7, v * 3, 4, 3, 3)) < 0.018 ? 1 : 0;
      const c = 46 + base * 16 + stone * 60 - crack * 18;
      return [c, c * 1.01, c * 1.04, 0.5 + stone * 0.4 - crack * 0.4 + grit * 0.1, 0.86 - stone * 0.25 + crack * 0.1, 0];
    }, { normalStrength: 3 });
  },
  // Dark grey stretcher-bond pavers (image 4 forecourt floor). Tile = 2.4 m.
  pavers: () => {
    const n = makeNoise2(23);
    const bw = 0.1, bh = 0.05; // in tile units: 0.24 m x 0.12 m bricks on a 2.4 m tile
    return genPBR('pavers', 1024, (u, v) => {
      const row = Math.floor(v / bh);
      const off = (row % 2) * bw * 0.5;
      const col = Math.floor((u + off) / bw);
      const fu = ((u + off) / bw) % 1, fv = (v / bh) % 1;
      const edge = Math.min(fu, 1 - fu) * bw * 2400 / 2.4, edgeV = Math.min(fv, 1 - fv) * bh * 2400 / 2.4; // mm-ish
      const joint = Math.min(edge, edgeV) < 3.5;
      const bevel = clamp(Math.min(edge, edgeV) / 9);
      const id = (row * 73 + col * 151) % 97;
      const tone = 0.85 + ((id * 37) % 23) / 23 * 0.3;
      const spot = n.noise(u * 300, v * 300, 300, 300);
      const grime = n.fbm(u * 6, v * 6, 4, 6, 6) * 0.5 + 0.5;
      const gum = spot > 0.83 ? 1 : 0;
      let c = joint ? 34 : (64 * tone + spot * 6) * (0.9 + grime * 0.15);
      if (gum) c *= 0.75;
      return [c, c * 1.02, c * 1.06, joint ? 0.0 : 0.35 + bevel * 0.5 + spot * 0.03, joint ? 0.95 : 0.62 + grime * 0.2 - bevel * 0.05, 0];
    }, { normalStrength: 2.5, repeat: [1, 1] });
  },
  concrete: () => {
    const n = makeNoise2(31);
    return genPBR('concrete', 512, (u, v) => {
      const b = n.fbm(u * 5, v * 5, 5, 5, 5) * 0.5 + 0.5;
      const pores = n.noise(u * 220, v * 220, 220, 220) > 0.72 ? 1 : 0;
      const c = 168 + b * 30 - pores * 40;
      return [c, c * 0.985, c * 0.95, 0.5 + b * 0.2 - pores * 0.3, 0.78 + pores * 0.1, 0];
    }, { normalStrength: 1.5 });
  },
  lawnSoil: () => {
    const n = makeNoise2(41);
    return genPBR('lawnSoil', 512, (u, v) => {
      const a = n.fbm(u * 10, v * 10, 5, 10, 10) * 0.5 + 0.5;
      const g = n.noise(u * 140, v * 140, 140, 140) * 0.5 + 0.5;
      const green = mix3(rgb(0x3d5a22), rgb(0x6f7a37), a);
      const col = mix3(green, rgb(0x5a4630), clamp((g - 0.7) * 3));
      return [col[0], col[1], col[2], g, 0.95, 0];
    }, { normalStrength: 2 });
  },
  soil: () => {
    const n = makeNoise2(43);
    return genPBR('soil', 256, (u, v) => {
      const a = n.fbm(u * 8, v * 8, 5, 8, 8) * 0.5 + 0.5;
      const pebble = n.noise(u * 90, v * 90, 90, 90) > 0.6;
      const col = pebble ? [130, 116, 98] : mix3(rgb(0x4a3826), rgb(0x6d5539), a);
      return [col[0], col[1], col[2], a * 0.5 + (pebble ? 0.4 : 0), 0.96, 0];
    }, { normalStrength: 3 });
  },
  gunmetal: () => {
    const n = makeNoise2(51);
    return genPBR('gunmetal', 256, (u, v) => {
      const brush = n.noise(u * 2, v * 220, 2, 220) * 0.5 + 0.5;
      const c = 58 + brush * 10;
      return [c, c * 1.03, c * 1.07, brush * 0.08, 0.36 + brush * 0.12, 0.92];
    }, { normalStrength: 0.6 });
  },
  brushed: () => {
    const n = makeNoise2(52);
    return genPBR('brushed', 256, (u, v) => {
      const brush = n.noise(u * 1, v * 300, 1, 300) * 0.5 + 0.5;
      const c = 196 + brush * 20;
      return [c, c, c * 1.01, brush * 0.04, 0.22 + brush * 0.1, 1];
    }, { normalStrength: 0.4 });
  },
  plaster: () => {
    const n = makeNoise2(61);
    return genPBR('plaster', 512, (u, v) => {
      const a = n.fbm(u * 6, v * 6, 6, 6, 6) * 0.5 + 0.5;
      const stain = clamp((n.fbm(u * 2, v * 1.5 + 3, 4, 2, 2) + 0.2) * 1.5);
      const c = 222 - a * 22 - stain * 30;
      return [c, c * 0.96, c * 0.88, a * 0.6, 0.9, 0];
    }, { normalStrength: 1.2 });
  },
  tileFloor: () => {
    const n = makeNoise2(71);
    return genPBR('tileFloor', 512, (u, v) => {
      const fu = (u * 4) % 1, fv = (v * 4) % 1; // 4x4 tiles per texture -> 0.6 m tiles on 2.4 m
      const grout = Math.min(fu, 1 - fu, fv, 1 - fv) < 0.008;
      const vein = Math.abs(n.fbm(u * 3, v * 3, 5, 3, 3)) < 0.03 ? 1 : 0;
      const c = grout ? 170 : 232 - vein * 30 + n.noise(u * 50, v * 50, 50, 50) * 4;
      return [c, c * 0.99, c * 0.97, grout ? 0 : 0.6, grout ? 0.8 : 0.12, 0];
    }, { normalStrength: 1.5 });
  },
  hala: () => genPBR('hala', 256, (u, v) => {
    // Hala-style blue-and-white tile: eight-point star in a cobalt field.
    const fu = (u * 2) % 1 - 0.5, fv = (v * 2) % 1 - 0.5;
    const r = Math.hypot(fu, fv), a = Math.atan2(fv, fu);
    const star = r < 0.28 + 0.08 * Math.cos(a * 8);
    const ring = Math.abs(r - 0.42) < 0.025;
    const grout = Math.min(0.5 - Math.abs(fu), 0.5 - Math.abs(fv)) < 0.012;
    let col = star ? [240, 238, 228] : ring ? [36, 160, 190] : [22, 64, 150];
    if (star && r < 0.1) col = [30, 140, 180];
    if (grout) col = [200, 200, 195];
    return [col[0], col[1], col[2], grout ? 0 : 0.6, grout ? 0.7 : 0.1, 0];
  }, { normalStrength: 1 }),
  wood: () => {
    const n = makeNoise2(81);
    return genPBR('wood', 512, (u, v) => {
      const plank = Math.floor(u * 6); const fu = (u * 6) % 1;
      const grain = Math.sin((v * 40 + n.fbm(u * 6, v * 2, 3, 6, 2) * 3 + plank * 3) * 6.28) * 0.5 + 0.5;
      const gap = Math.min(fu, 1 - fu) < 0.02;
      const tone = 0.85 + (plank * 37 % 11) / 11 * 0.3;
      const c = gap ? [50, 36, 25] : mix3([150, 100, 62], [118, 76, 44], grain).map((x) => x * tone);
      return [c[0], c[1], c[2], gap ? 0 : 0.5 + grain * 0.1, 0.68, 0];
    }, { normalStrength: 1.5 });
  },
  flagstone: () => {
    const n = makeNoise2(91);
    return genPBR('flagstone', 512, (u, v) => {
      // Voronoi-ish flagstones for park paths
      let best = 9, second = 9, id = 0;
      const cx = Math.floor(u * 5), cy = Math.floor(v * 5);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const gx = (cx + i + 5) % 5, gy = (cy + j + 5) % 5;
        const h = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453; const r1 = h - Math.floor(h);
        const h2 = Math.sin(gx * 269.5 + gy * 183.3) * 43758.5453; const r2 = h2 - Math.floor(h2);
        const px = (cx + i + 0.2 + r1 * 0.6) / 5, py = (cy + j + 0.2 + r2 * 0.6) / 5;
        const d = Math.hypot(u - px, v - py);
        if (d < best) { second = best; best = d; id = gx * 7 + gy; } else if (d < second) second = d;
      }
      const joint = second - best < 0.012;
      const t = 0.8 + (id * 31 % 13) / 13 * 0.35;
      const s = n.fbm(u * 12, v * 12, 4, 12, 12) * 0.5 + 0.5;
      const c = joint ? [80, 74, 60] : [178 * t + s * 18, 160 * t + s * 14, 128 * t + s * 10];
      return [c[0], c[1], c[2], joint ? 0 : 0.5 + s * 0.3, joint ? 0.98 : 0.8, 0];
    }, { normalStrength: 2.5 });
  },
  brick: () => {
    const n = makeNoise2(93);
    return genPBR('brick', 512, (u, v) => {
      const rows = 16, cols = 8;
      const row = Math.floor(v * rows); const off = (row % 2) * 0.5 / cols;
      const fu = ((u + off) * cols) % 1, fv = (v * rows) % 1;
      const mortar = fu < 0.04 || fv < 0.08;
      const id = (row * 13 + Math.floor((u + off) * cols) * 7) % 17;
      const t = 0.82 + id / 17 * 0.3;
      const s = n.noise(u * 120, v * 120, 120, 120) * 0.5 + 0.5;
      const c = mortar ? [176, 168, 150] : [168 * t + s * 14, 92 * t + s * 8, 62 * t];
      return [c[0], c[1], c[2], mortar ? 0.1 : 0.6 + s * 0.2, 0.9, 0];
    }, { normalStrength: 2 });
  },
};

/* ---------- text and sign canvases ---------- */
export const FONTS = {
  latin: '"Inter","Segoe UI",Arial,sans-serif',
  naskh: '"Noto Naskh Arabic","Segoe UI",Tahoma,serif',
  nastaliq: '"Noto Nastaliq Urdu","Noto Naskh Arabic","Jameel Noori Nastaleeq",serif',
};
export { mkCanvas };

/** A lit sign texture: background, then lines [{text, font, size, color, align}] */
export function signTexture({ w = 1024, h = 256, bg = '#12509E', lines = [], border = null, padding = 30 } = {}) {
  const c = mkCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }
  let y = 0;
  const total = lines.reduce((s, l) => s + (l.size || 64) * 1.25, 0);
  y = (h - total) / 2;
  for (const l of lines) {
    const size = l.size || 64;
    g.font = `${l.weight || 700} ${size}px ${l.font || FONTS.latin}`;
    g.fillStyle = l.color || '#fff';
    g.textBaseline = 'middle';
    g.direction = l.rtl ? 'rtl' : 'ltr';
    g.textAlign = l.align || 'center';
    const x = g.textAlign === 'center' ? w / 2 : g.textAlign === 'left' ? padding : w - padding;
    g.fillText(l.text, x, y + size * 0.62, w - padding * 2);
    y += size * 1.25;
  }
  return canvasTexture(c, { srgb: true });
}
