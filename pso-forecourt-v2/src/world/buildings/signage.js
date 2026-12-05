// 3D DIMENSIONAL SIGNAGE (client request, round 2): AUTOCARE, VIBE CAFÉ and
// SHOP STOP as hologram-like extruded channel letters. No typeface JSON is
// bundled, so text is rasterised on a canvas with the embedded Inter 800,
// traced into contours with marching squares, simplified (Ramer-Douglas-Peucker),
// sorted into outlines and holes, and extruded with THREE.ExtrudeGeometry.
// Faces are emissive in the brand colours with a subtle holographic shimmer
// (static scanlines + a slow diagonal sheen + a soft rising scan band); the
// returns (sides and bevels) are brushed metal. Geometry is merged per sign and
// per material. ctx.settings.photoSafe damps the shimmer, reducedMotion freezes it.
import * as THREE from 'three';
import { FONTS } from '../../engine/textures.js';
import { U } from '../../engine/materials.js';
import { createKit } from './common.js';

/* ---------------------------------------------------------------- tracing */

/**
 * Trace text into closed contours (pixel space, y down).
 * Returns { loops: [[x,y]...][], minX, maxX, minY, maxY }.
 */
export function traceText(text, { px = 180, weight = 800, font = FONTS.latin, spacing = 0, dilate = 0, tol = 0.45 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const f = `${weight} ${px}px ${font}`;
  g.font = f;
  if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
  const tw = Math.ceil(g.measureText(text).width + Math.abs(spacing) * text.length);
  const pad = 28; // constant, so traces of the same text with different dilation share pixel coordinates
  c.width = tw + pad * 2; c.height = Math.ceil(px * 1.35) + pad * 2;
  g.font = f; if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textBaseline = 'alphabetic';
  const base = pad + Math.round(px * 1.0);
  g.fillText(text, pad, base);
  if (dilate > 0) { g.lineWidth = dilate * 2; g.lineJoin = 'round'; g.strokeText(text, pad, base); }
  const W = c.width, H = c.height;
  const data = g.getImageData(0, 0, W, H).data;
  const val = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) val[i] = data[i * 4 + 3] / 255;
  const loops = marchingSquares(val, W, H, 0.5).map((l) => rdpClosed(l, tol)).filter((l) => l.length >= 3 && Math.abs(area(l)) > 2);
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const l of loops) for (const [x, y] of l) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  return { loops, minX, maxX, minY, maxY, base };
}

/** Marching squares with linear interpolation and consistent orientation; returns closed loops. */
function marchingSquares(v, W, H, thr) {
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : v[y * W + x]);
  const ins = (x, y) => at(x, y) >= thr;
  // edge ids: top edge of cell (x,y) = horizontal edge at row y; left edge = vertical edge at column x
  const hKey = (x, y) => (y * (W + 3) + x) * 2, vKey = (x, y) => (y * (W + 3) + x) * 2 + 1;
  const pts = new Map(); // key -> [x, y]
  const pt = (key, ax, ay, bx, by) => {
    if (!pts.has(key)) { const va = at(ax, ay), vb = at(bx, by); const t = Math.abs(vb - va) < 1e-6 ? 0.5 : (thr - va) / (vb - va); pts.set(key, [ax + (bx - ax) * t, ay + (by - ay) * t]); }
    return key;
  };
  const next = new Map(); // start key -> end key
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const tl = ins(x, y), tr = ins(x + 1, y), br = ins(x + 1, y + 1), bl = ins(x, y + 1);
    const n = tl + tr + br + bl; if (n === 0 || n === 4) continue;
    const E = {
      T: () => pt(hKey(x + 1, y + 1), x, y, x + 1, y), R: () => pt(vKey(x + 2, y + 1), x + 1, y, x + 1, y + 1),
      B: () => pt(hKey(x + 1, y + 2), x, y + 1, x + 1, y + 1), L: () => pt(vKey(x + 1, y + 1), x, y, x, y + 1),
    };
    // corner order clockwise (y down): tl, tr, br, bl; edges between consecutive corners: T, R, B, L
    const C = [tl, tr, br, bl], EN = ['T', 'R', 'B', 'L'];
    // walking clockwise round the cell, an edge where inside -> outside starts a segment that
    // ends at the next edge where outside -> inside; that keeps "inside" on the right.
    const segs = [];
    const saddle = n === 2 && tl === br;
    if (saddle) {
      const centre = (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) / 4 >= thr;
      // cut off the corners whose state differs from the centre
      for (let i = 0; i < 4; i++) if (C[i] !== centre) {
        const eIn = EN[(i + 3) % 4], eOut = EN[i]; // edges adjacent to corner i: before (i-1) and after (i)
        if (C[i]) segs.push([eOut, eIn]); else segs.push([eIn, eOut]);
      }
    } else {
      let from = null, to = null;
      for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; if (a && !b) from = EN[i]; if (!a && b) to = EN[i]; }
      segs.push([from, to]);
    }
    for (const [a, b] of segs) {
      // orientation: for an isolated inside corner we go from its leaving edge back to its entering edge
      next.set(E[a](), E[b]());
    }
  }
  const loops = [];
  const used = new Set();
  for (const start of next.keys()) {
    if (used.has(start)) continue;
    const loop = []; let k = start, guard = 0;
    while (!used.has(k) && guard++ < 1e6) { used.add(k); loop.push(pts.get(k)); k = next.get(k); if (k === undefined) break; }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

function area(l) { let a = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) a += (l[j][0] + l[i][0]) * (l[j][1] - l[i][1]); return a / 2; }
function rdp(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function rdpClosed(l, tol) {
  if (l.length < 8) return l;
  let far = 0, fd = -1; for (let i = 1; i < l.length; i++) { const d = Math.hypot(l[i][0] - l[0][0], l[i][1] - l[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = rdp(l.slice(0, far + 1), tol), b = rdp(l.slice(far).concat([l[0]]), tol);
  return a.slice(0, -1).concat(b.slice(0, -1));
}
function inside(p, l) {
  let c = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const [xi, yi] = l[i], [xj, yj] = l[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * Traced text -> THREE.Shape[] in metres. Cap height (bbox of the traced glyphs) = heightM;
 * origin at the centre-bottom of the bbox, unless `anchor` ('left' | 'centre' | 'right').
 */
export function textShapes(text, heightM, opt = {}) {
  const t = traceText(text, opt);
  const s = opt.ref ? opt.ref.scale : heightM / Math.max(1, t.maxY - t.minY);
  const ax = opt.ref ? opt.ref.ax : opt.anchor === 'left' ? t.minX : opt.anchor === 'right' ? t.maxX : (t.minX + t.maxX) / 2;
  const ay = opt.ref ? opt.ref.ay : t.maxY;
  const toV = ([x, y]) => new THREE.Vector2((x - ax) * s, (ay - y) * s);
  // classify: depth = number of loops containing this loop's first point
  const L = t.loops.map((l) => ({ l, a: Math.abs(area(l)) })).sort((p, q) => q.a - p.a);
  const shapes = [];
  L.forEach((o, i) => {
    let depth = 0, parent = null;
    for (let j = 0; j < i; j++) if (inside(o.l[0], L[j].l)) { depth++; parent = L[j]; }
    o.depth = depth;
    if (depth % 2 === 0) { o.shape = new THREE.Shape(o.l.map(toV)); shapes.push(o.shape); }
    else if (parent?.shape) parent.shape.holes.push(new THREE.Path(o.l.map(toV)));
  });
  return { shapes, width: (t.maxX - t.minX) * s, height: heightM, scale: s, ax, ay, trace: t };
}

/* ---------------------------------------------------------------- materials */

const HOLO = { uHoloT: { value: 0 }, uHoloAmp: { value: 1 } };
let holoSystem = false;
/** Keep the shimmer clock ticking (frozen with reduced motion, damped when photo-safe). */
export function installHolo(ctx) {
  if (holoSystem) return; holoSystem = true;
  ctx.addSystem('holo-signs', (dt) => {
    const s = ctx.settings || {};
    if (!s.reducedMotion) HOLO.uHoloT.value += dt;
    HOLO.uHoloAmp.value = s.reducedMotion ? 0.25 : s.photoSafe ? 0.45 : 1;
  }, { hz: 30 });
}

/**
 * Emissive face material with holographic shimmer. day/night emissive strength
 * is driven by updateNight() through the shared night list.
 */
export function holoFace(nightList, color, { day = 0.9, night = 3.2, base = null, roughness = 0.3, metalness = 0.1, sheen = 1, name = 'holo-face' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: base ?? color, emissive: color, emissiveIntensity: day, roughness, metalness });
  m.userData.night = { day, night }; nightList.push(m); m.name = name;
  m.userData.sheen = sheen;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHoloT = HOLO.uHoloT; sh.uniforms.uHoloAmp = HOLO.uHoloAmp; sh.uniforms.uNightH = U.uNight; sh.uniforms.uSheen = { value: sheen };
    sh.vertexShader = 'varying vec3 vHoloW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vHoloW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uHoloT; uniform float uHoloAmp; uniform float uNightH; uniform float uSheen; varying vec3 vHoloW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        // fine static scanlines (4 mm pitch at 1 m letter height), never animated
        float scan = 0.86 + 0.14 * smoothstep(0.15, 0.85, abs(fract(vHoloW.y * 26.0) - 0.5) * 2.0);
        // slow diagonal sheen sweeping across the sign every ~9 s
        float ph = fract((vHoloW.x * 0.11 + vHoloW.y * 0.07 + vHoloW.z * 0.11) - uHoloT * 0.11);
        float sw = (ph - 0.5) * 9.0; float sweep = exp(-sw * sw);   // x*x, not pow(): pow() of a negative base is undefined (NaN on some GPUs, which bloom then smears over the frame)
        // soft scan band rising through the letters
        float bd = (fract(vHoloW.y * 0.42 - uHoloT * 0.23) - 0.5) * 12.0; float band = exp(-bd * bd);
        // iridescent tint drifting with position (the "hologram" colour play)
        vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + dot(vHoloW, vec3(0.09, 0.13, 0.07)) + uHoloT * 0.03));
        float k = uHoloAmp * uSheen;
        totalEmissiveRadiance *= mix(1.0, scan, 0.35 + 0.65 * k);
        totalEmissiveRadiance += totalEmissiveRadiance * (sweep * 0.55 + band * 0.3) * k;
        totalEmissiveRadiance += irid * (0.05 + 0.25 * uNightH) * sweep * k * length(emissive);
      }`);
  };
  m.customProgramCacheKey = () => 'holo-face';
  return m;
}

let RET = null;
/** Brushed-metal returns (sides and bevels of every letter). */
export function returnMat() {
  if (RET) return RET;
  RET = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 1, roughness: 0.24, envMapIntensity: 1.3 });
  RET.name = 'sign-return';
  return RET;
}

/* ---------------------------------------------------------------- geometry */

/** Extrude shapes and split into [caps, sides] geometries (ExtrudeGeometry group 0 / group 1). */
export function extrudeSplit(shapes, depth, bevel = 0.008) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, curveSegments: 4, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelOffset: 0, bevelSegments: 1 });
  const out = [];
  for (const mi of [0, 1]) {
    const ranges = g.groups.filter((gr) => gr.materialIndex === mi);
    let n = 0; for (const r of ranges) n += r.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const r of ranges) {
      pos.set(g.attributes.position.array.subarray(r.start * 3, (r.start + r.count) * 3), o * 3);
      nor.set(g.attributes.normal.array.subarray(r.start * 3, (r.start + r.count) * 3), o * 3);
      uv.set(g.attributes.uv.array.subarray(r.start * 2, (r.start + r.count) * 2), o * 2);
      o += r.count;
    }
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.BufferAttribute(pos, 3)); s.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); s.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.push(s);
  }
  g.dispose();
  return out;
}

/** Rounded rectangle shape (metres), origin bottom-left. */
function roundRect(w, h, r, skew = 0) {
  const s = new THREE.Shape();
  s.moveTo(r, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w + skew * 0, r);
  s.lineTo(w + skew, h - r); s.quadraticCurveTo(w + skew, h, w + skew - r, h);
  s.lineTo(r + skew, h); s.quadraticCurveTo(skew, h, skew, h - r);
  s.lineTo(0, r); s.quadraticCurveTo(0, 0, r, 0);
  return s;
}

/**
 * A sign builder: parts are added in sign-local metres (x right, y up, z out of the wall);
 * build() merges per material into one Group.
 */
function signKit(name) {
  const k = createKit(name);
  const M = new THREE.Matrix4();
  return {
    kit: k,
    /** extrude shapes at (x, y, z0) with depth, face material and return material */
    letters(shapes, x, y, z0, depth, face, ret = returnMat(), bevel = 0.008) {
      const [caps, sides] = extrudeSplit(shapes, depth, bevel);
      M.makeTranslation(x, y, z0);
      k.add(face, caps, { matrix: M }); k.add(ret, sides, { matrix: M });
    },
    build(group) { return k.build(group, { cast: true, receive: false }); },
  };
}

/* ---------------------------------------------------------------- the three signs */

/**
 * SHOP STOP: two extruded brand blocks (green #00A651 / yellow #F5E400 faces)
 * with white channel letters standing proud of them. Local origin: centre-bottom,
 * letters face +Z. Returns { group, width, height }.
 */
export function shopStopSign(nightList, { height = 1.5 } = {}) {
  const grp = new THREE.Group(); grp.name = 'sign3d-shopstop';
  const kit = signKit('sign-shopstop');
  const green = holoFace(nightList, 0x00a651, { day: 0.55, night: 2.2, name: 'holo-ss-green' });
  const yellow = holoFace(nightList, 0xf5e400, { day: 0.5, night: 1.9, name: 'holo-ss-yellow' });
  const white = holoFace(nightList, 0xffffff, { day: 0.9, night: 2.0, base: 0xffffff, name: 'holo-white' });
  const capH = height * 0.5;
  const shop = textShapes('SHOP', capH, { spacing: 4, anchor: 'left' });
  const stop = textShapes('STOP', capH, { spacing: 4, anchor: 'left' });
  const padX = capH * 0.36, gap = capH * 0.12;
  const w1 = shop.width + padX * 2, w2 = stop.width + padX * 2;
  const total = w1 + gap + w2, x0 = -total / 2;
  const blockH = height * 0.82, y1 = height * 0.1, y2 = 0;
  // blocks: the yellow one is set a little lower and taller like the logo's offset boxes
  kit.letters([roundRect(w1, blockH, 0.06)], x0, y1, 0, 0.12, green);
  kit.letters([roundRect(w2, blockH + y1, 0.06)], x0 + w1 + gap, y2, 0, 0.12, yellow);
  const ty1 = y1 + (blockH - capH) / 2, ty2 = y2 + (blockH + y1 - capH) / 2;
  kit.letters(shop.shapes, x0 + padX, ty1, 0.12, 0.07, white);
  kit.letters(stop.shapes, x0 + w1 + gap + padX, ty2, 0.12, 0.07, white);
  kit.build(grp);
  return { group: grp, width: total, height };
}

/**
 * VIBE CAFÉ: black (#0E0E10) "vibe" channel letters, halo-lit by a glowing
 * outline (a dilated trace set behind them), the logo's red dot over the i with
 * its pixel scatter, and smaller white "café" letters. Origin centre-bottom.
 */
export function vibeSign(nightList, { height = 1.25 } = {}) {
  const grp = new THREE.Group(); grp.name = 'sign3d-vibe';
  const kit = signKit('sign-vibe');
  const black = holoFace(nightList, 0x0e0e10, { day: 0.0, night: 0.0, base: 0x0e0e10, roughness: 0.18, metalness: 0.3, sheen: 0, name: 'vibe-black' });
  black.emissive.setHex(0x000000);
  const halo = holoFace(nightList, 0xeaf4ff, { day: 1.1, night: 2.4, base: 0xffffff, name: 'holo-vibe-halo' });
  const red = holoFace(nightList, 0xe0161b, { day: 0.8, night: 2.4, name: 'holo-vibe-red' });
  const white = holoFace(nightList, 0xffffff, { day: 0.9, night: 2.2, base: 0xffffff, name: 'holo-white-2' });
  const xH = height * 0.78;            // ascender height of "vibe"
  const opt = { spacing: -2, anchor: 'centre', px: 200 };
  const word = textShapes('vibe', xH, opt);
  // halo: the same text traced with a dilated stroke, mapped with the word's own px->m transform
  const glow = textShapes('vibe', xH, { ...opt, dilate: 6, ref: word });
  const cafe = textShapes('café', height * 0.26, { anchor: 'left', px: 160, weight: 600 });
  const wordX = -(cafe.width + xH * 0.18) / 2;
  kit.letters(glow.shapes, wordX, 0, -0.01, 0.035, halo, halo, 0);
  kit.letters(word.shapes, wordX, 0, 0.03, 0.11, black, returnMat(), 0.006);
  const s = word.scale, t = word.trace;
  // the red dot over the i, with the pixel scatter (first letter 'v' then 'i'): find the i's dot by the trace
  // the i's tittle is the loop whose centroid is highest; put the red dot there (or estimate)
  let dotX = wordX - word.width / 2 + word.width * 0.33, dotY = xH * 0.9;
  const small = t.loops.map((l) => { let x = 0, y = 0; for (const p of l) { x += p[0]; y += p[1]; } return { x: x / l.length, y: y / l.length, a: Math.abs(area(l)) }; }).sort((p, q) => p.y - q.y)[0];
  if (small) { dotX = wordX + (small.x - word.ax) * s; dotY = (word.ay - small.y) * s; }
  const disc = new THREE.Shape(); disc.absarc(0, 0, xH * 0.13, 0, Math.PI * 2, false);
  kit.letters([disc], dotX, dotY, 0.06, 0.1, red, returnMat(), 0.01);
  const ring = new THREE.Shape(); ring.absarc(0, 0, xH * 0.2, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, xH * 0.14, 0, Math.PI * 2, true); ring.holes.push(hole);
  kit.letters([ring], dotX, dotY, 0.03, 0.1, black, returnMat(), 0.005);
  const px = xH * 0.055;
  const scatter = [[-1.2, 1.6], [-2.2, 2.4], [-1.5, 3.0], [-3.0, 1.2], [-2.6, 3.4], [-0.6, 2.9], [-3.6, 2.3], [-1.9, 4.0], [-0.2, 3.9], [-4.2, 3.1], [-3.1, 4.4]];
  const sq = scatter.map(([a, b]) => { const r = new THREE.Shape(); const cx = (a - 1.6) * px * 1.7, cy = (b + 1.2) * px * 1.7; r.moveTo(cx, cy); r.lineTo(cx + px, cy); r.lineTo(cx + px, cy + px); r.lineTo(cx, cy + px); r.closePath(); return r; });
  kit.letters(sq, dotX, dotY, 0.03, 0.06, black, returnMat(), 0);
  // "café" in white channel letters to the right of the word, on the baseline
  kit.letters(cafe.shapes, wordX + word.width / 2 + xH * 0.18, 0, 0.03, 0.06, white);
  kit.build(grp);
  return { group: grp, width: word.width + cafe.width + xH * 0.18, height };
}

/**
 * AUTOCARE: orange (#F26522) emissive channel letters with brushed returns,
 * a thin orange underline bar. Origin centre-bottom.
 */
export function autocareSign(nightList, { height = 0.95 } = {}) {
  const grp = new THREE.Group(); grp.name = 'sign3d-autocare';
  const kit = signKit('sign-autocare');
  const orange = holoFace(nightList, 0xf26522, { day: 0.75, night: 2.4, name: 'holo-orange' });
  const white = holoFace(nightList, 0xffffff, { day: 0.9, night: 1.8, base: 0xffffff, name: 'holo-white-3' });
  const auto = textShapes('AUTO', height, { spacing: 6, anchor: 'left' });
  const care = textShapes('CARE', height, { spacing: 6, anchor: 'left' });
  const gap = height * 0.16, total = auto.width + gap + care.width, x0 = -total / 2;
  kit.letters(auto.shapes, x0, height * 0.14, 0, 0.12, white);
  kit.letters(care.shapes, x0 + auto.width + gap, height * 0.14, 0, 0.12, orange);
  kit.letters([roundRect(total, height * 0.07, 0.02)], x0, 0, 0, 0.06, orange);
  kit.build(grp);
  return { group: grp, width: total, height: height * 1.14 };
}
