// COATS AND PLUMAGE — per-breed side-view coat textures painted on a canvas.
// The rig projects UVs from the side (u along the body, v up), so a coat is
// painted like a side portrait: saddle on the back, white belly, masks on the
// face, socks on the legs, spots in rows. Seeded; cached per breed id.
import * as THREE from 'three';
import { canvasTexture, mkCanvas } from '../engine/textures.js';
import { makeNoise2 } from '../engine/noise.js';

const W = 256, H = 128;

/** spec.coat: { base, pattern, a, b, c, belly } ; map: from buildQuadruped. */
export function paintCoat(spec, map, rng) {
  const c = mkCanvas(W, H), g = c.getContext('2d');
  const C = spec.coat || { base: '#8a6a4a' };
  const X = (z) => map.u(z) * W, Y = (y) => (1 - map.v(y)) * H;
  const rect = (z0, z1, y0, y1, col, blur = 0) => {
    g.save(); if (blur) g.filter = `blur(${blur}px)`; g.fillStyle = col;
    g.fillRect(X(Math.min(z0, z1)), Y(Math.max(y0, y1)), Math.abs(X(z1) - X(z0)), Math.abs(Y(y1) - Y(y0))); g.restore();
  };
  const blob = (z, y, rz, ry, col, blur = 1.5) => { g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath(); g.ellipse(X(z), Y(y), Math.max(0.5, rz / (map.zMax - map.zMin) * W * 0.95), Math.max(0.5, ry / map.yMax * H * 0.93), 0, 0, Math.PI * 2); g.fill(); g.restore(); };
  const { yB, cd, sh, len } = map;
  const zT = map.zMin, zH = map.zMax;
  // base
  g.fillStyle = C.base; g.fillRect(0, 0, W, H);
  // shading: darker back, lighter belly by default
  const grad = g.createLinearGradient(0, Y(sh * 1.05), 0, Y(yB - cd * 0.5));
  grad.addColorStop(0, 'rgba(0,0,0,0.12)'); grad.addColorStop(0.6, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(255,255,255,0.08)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const belly = C.belly;
  const legsY = yB - cd * 0.45;
  switch (C.pattern) {
    case 'saddle': // German Shepherd / Beagle-like dark saddle
      blob((map.hipZ + map.shoulderZ) / 2, sh * 1.0, len * 0.55, cd * 0.45, C.a, 3);
      if (C.muzzle) blob(map.headZ, map.cranY - cd * 0.05, len * 0.12, cd * 0.2, C.muzzle, 2);
      break;
    case 'tricolor': // beagle
      blob((map.hipZ + map.shoulderZ) / 2 - len * 0.05, sh * 0.98, len * 0.5, cd * 0.4, C.a, 2);
      rect(zT, zT + (map.tailZ - zT) * 0.3, 0, sh * 2, C.b); // white tail tip handled by tailTipCol
      rect(zT, zH, 0, legsY, C.b, 2);
      blob(map.headZ, map.cranY - cd * 0.25, len * 0.12, cd * 0.3, C.b, 2);
      break;
    case 'mask': // husky: dark top, white below + face
      rect(zT, zH, yB + cd * 0.05, sh * 3, C.a, 3);
      rect(zT, zH, 0, yB - cd * 0.1, C.b, 3);
      blob(map.headZ - len * 0.04, map.cranY - cd * 0.15, len * 0.18, cd * 0.32, C.b, 2.5);
      blob(map.cranZ + len * 0.05, map.cranY + cd * 0.1, len * 0.03, cd * 0.06, C.b, 1);
      break;
    case 'blaze': // corgi: white chest, legs, muzzle
      rect(zT, zH, 0, legsY + cd * 0.15, C.b, 3);
      blob(map.shoulderZ + len * 0.25, yB, len * 0.18, cd * 0.45, C.b, 3);
      blob(map.headZ, map.cranY - cd * 0.2, len * 0.12, cd * 0.25, C.b, 2);
      break;
    case 'blackMask': // pug
      blob(map.headZ, map.cranY - cd * 0.1, len * 0.22, cd * 0.42, C.a, 2.5);
      break;
    case 'points': // siamese: dark face, ears, legs, tail
      blob(map.headZ, map.cranY, len * 0.25, cd * 0.55, C.a, 4);
      rect(zT, zH, 0, legsY - cd * 0.3, C.a, 4);
      rect(zT, map.tailZ, 0, sh * 3, C.a, 3);
      break;
    case 'tabby': {
      for (let z = map.tailZ; z < map.neckZ + len * 0.2; z += len * 0.09) {
        g.save(); g.filter = 'blur(1.4px)'; g.strokeStyle = C.a; g.lineWidth = 3.2; g.beginPath();
        g.moveTo(X(z), Y(sh * 1.05)); g.quadraticCurveTo(X(z + len * 0.05), Y(yB), X(z - len * 0.02), Y(yB - cd * 0.42)); g.stroke(); g.restore();
      }
      for (let y = 0.02; y < legsY; y += cd * 0.16) rect(zT, zH, y, y + cd * 0.05, C.a, 1);
      for (let z = zT; z < map.tailZ; z += (map.tailZ - zT) / 5) rect(z, z + (map.tailZ - zT) / 10, 0, sh * 3, C.a, 1);
      blob(map.headZ, map.cranY - cd * 0.25, len * 0.1, cd * 0.2, C.b || '#f1e2c8', 2);
      break;
    }
    case 'calico':
      for (let i = 0; i < 9; i++) blob(zT + rng() * (zH - zT), legsY + rng() * (sh - legsY + cd * 0.6), len * (0.06 + rng() * 0.12), cd * (0.15 + rng() * 0.25), i % 2 ? C.a : C.b, 2);
      break;
    case 'spots': { // chital: white spots in rows, dark dorsal stripe, white belly
      rect(zT, zH, 0, yB - cd * 0.25, C.b, 3);
      rect(map.tailZ, map.neckZ, sh * 0.98, sh * 1.1, C.c || 'rgba(60,30,10,0.55)', 2);
      for (let row = 0; row < 4; row++) {
        const y = sh * 0.95 - row * cd * 0.17;
        for (let z = map.hipZ - len * 0.12; z < map.shoulderZ + len * 0.1; z += len * (0.07 + rng() * 0.02)) blob(z + rng() * 0.02, y + (rng() - 0.5) * 0.02, len * 0.017, cd * 0.05, C.b, 0.6);
      }
      blob(map.headZ, map.cranY - cd * 0.2, len * 0.05, cd * 0.12, C.b, 1.5);
      break;
    }
    case 'pinto':
      for (let i = 0; i < 5; i++) blob(map.hipZ + rng() * (map.shoulderZ - map.hipZ), yB - cd * 0.3 + rng() * cd * 0.8, len * (0.1 + rng() * 0.12), cd * (0.25 + rng() * 0.25), C.b, 2.5);
      blob(map.headZ, map.cranY, len * 0.04, cd * 0.4, C.b, 1.5);
      break;
    case 'dapple': { // grey Arabian
      const n = makeNoise2(7);
      const img = g.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = n.noise(x / 9, y / 9, 64, 64); const k = (v > 0.15 ? -18 : 6) * (y / H < 0.75 ? 1 : 0.3);
        const j = (y * W + x) * 4; img.data[j] += k; img.data[j + 1] += k; img.data[j + 2] += k;
      }
      g.putImageData(img, 0, 0);
      blob(map.headZ, map.cranY - cd * 0.2, len * 0.06, cd * 0.15, C.a || '#3a3436', 2);
      break;
    }
    case 'pied':
      blob(map.hipZ, yB, len * 0.25, cd * 0.6, C.a, 3); blob(map.headZ - len * 0.1, map.cranY, len * 0.15, cd * 0.4, C.a, 3);
      break;
    case 'stripes3': // palm squirrel: three pale stripes along the back
      for (let k = 0; k < 3; k++) rect(map.hipZ - len * 0.15, map.shoulderZ + len * 0.1, sh * (0.98 - k * 0.12), sh * (1.02 - k * 0.12), C.b, 0.8);
      rect(zT, zH, 0, yB - cd * 0.3, C.c || '#cdbb9a', 2);
      break;
    case 'agouti': {
      const n = makeNoise2(9); const img = g.getImageData(0, 0, W, H);
      for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; const k = n.noise(x / 2.2, y / 2.2, 128, 128) * 22; img.data[i * 4] += k; img.data[i * 4 + 1] += k; img.data[i * 4 + 2] += k * 0.8; }
      g.putImageData(img, 0, 0); rect(zT, zH, 0, yB - cd * 0.3, C.b || '#e8dcc8', 3);
      break;
    }
    case 'patches':
      for (let i = 0; i < 6; i++) blob(zT + rng() * (zH - zT), rng() * sh * 1.2, len * (0.1 + rng() * 0.15), cd * (0.25 + rng() * 0.3), i % 2 ? C.a : (C.b || C.a), 2);
      break;
    case 'star': { // Indian star tortoise: yellow rays on dark scutes (shell) ; skin olive-yellow
      g.fillStyle = C.a; g.fillRect(0, 0, W, Y(yB - cd * 0.1));
      for (let i = 0; i < 7; i++) {
        const cz = map.hipZ + (i / 6) * (map.shoulderZ - map.hipZ) * 1.2 - len * 0.05, cy = yB + cd * (0.25 + (i % 2) * 0.3);
        g.strokeStyle = C.b; g.lineWidth = 1.6;
        for (let r = 0; r < 8; r++) { const a = (r / 8) * Math.PI * 2; g.beginPath(); g.moveTo(X(cz), Y(cy)); g.lineTo(X(cz) + Math.cos(a) * 9, Y(cy) + Math.sin(a) * 7); g.stroke(); }
      }
      break;
    }
    default: break;
  }
  if (belly) rect(zT, zH, 0, yB - cd * 0.32, belly, 4);
  // fur grain: short darker/lighter strokes
  const r2 = makeNoise2(Math.floor(rng() * 1000));
  g.globalAlpha = 0.18;
  for (let i = 0; i < 900; i++) {
    const x = rng() * W, y = rng() * H; const l = r2.noise(x / 30, y / 30) * 0.5 + 0.5;
    g.strokeStyle = l > 0.5 ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2.5, y + 1.2); g.stroke();
  }
  g.globalAlpha = 1;
  // flat white patch for vertex-coloured parts (eyes, nose, hooves, tack)
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, 6);
  const t = canvasTexture(c, { srgb: true });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

let furN = null;
/** Shared fine fur normal map (short strands). */
export function furNormalMap() {
  if (furN) return furN;
  const N = 128, c = mkCanvas(N, N), g = c.getContext('2d');
  const n = makeNoise2(77); const img = g.createImageData(N, N);
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = n.noise(x / 1.3, y / 5, N / 1.3 | 0, N / 5 | 0) * 0.6 + n.noise(x / 4, y / 9, 32, 14) * 0.4;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const l = Math.hypot(dx * 2, dy * 2, 1); const j = (y * N + x) * 4;
    img.data[j] = (-dx * 2 / l * 0.5 + 0.5) * 255; img.data[j + 1] = (dy * 2 / l * 0.5 + 0.5) * 255; img.data[j + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[j + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  furN = canvasTexture(c, { srgb: false, repeat: [6, 6] });
  return furN;
}

/** Simple plumage canvas for instanced birds: not needed (instance colours) — kept for the peacock train eye-spots. */
export function peacockTrainTexture() {
  const c = mkCanvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#1d4a2a'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 300; i++) { g.strokeStyle = `rgba(${90 + (i % 5) * 20},${140 + (i % 7) * 10},60,0.5)`; g.beginPath(); const x = (i * 37) % 128; g.moveTo(64, 256); g.lineTo(x, 0); g.stroke(); }
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4 + r; k++) {
    const x = 16 + (k + 0.5) * (96 / (4 + r)), y = 30 + r * 52;
    const e = (rad, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rad * 0.8, rad, 0, 0, Math.PI * 2); g.fill(); };
    e(13, '#c9a227'); e(10, '#2f8f6a'); e(7, '#1c3c8a'); e(4, '#0b0d1c');
  }
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, 10); // flat patch for the vertex-coloured body parts
  const t = canvasTexture(c, { srgb: true }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
