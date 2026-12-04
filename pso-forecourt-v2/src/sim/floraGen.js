// FLORA GEOMETRY GENERATOR — pure (no THREE, no DOM): typed arrays only, so
// node:test can check crown sizes and triangle budgets.
//
// A tree is grown once as a skeleton (seeded), then emitted per LOD:
//   LOD0 near  : tapered generalized-cylinder bark (per-level radial detail,
//                root flare + buttresses) + alpha-tested leaf/flower cards
//   LOD1 mid   : coarse bark folded into the foliage stream (one draw call),
//                one large card per cluster
//   impostor   : captured on the GPU by the renderer from LOD0
//
// Per-vertex wind attribute aWind = (bend, sway, phase, flutter):
//   bend   metres of whole-tree bend at full wind (grows with height^1.5)
//   sway   metres of branch sway (accumulates down the hierarchy)
//   phase  0..1, shared by a scaffold limb and all its children (coherent motion)
//   flutter 0..1 leaf-card flutter weight (0 at the card base, 1 at the tip)
import { mulberry32, hashStr } from '../core/rng.js';
import { SPECIES, tileRect, TILE } from './floraSpecies.js';

// ---------------------------------------------------------------- vector helpers
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const DEG = Math.PI / 180;
const GOLD = 2.39996323;
const UP = [0, 1, 0];
function perp(d) { const a = Math.abs(d[1]) < 0.9 ? UP : [1, 0, 0]; return norm(cross(d, a)); }
function randUnit(r) { const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; }

// ---------------------------------------------------------------- output stream
function stream() { return { pos: [], nrm: [], uv: [], wind: [], col: [], idx: [], n: 0 }; }
function vtx(s, p, n, u, v, w, c) {
  s.pos.push(p[0], p[1], p[2]); s.nrm.push(n[0], n[1], n[2]); s.uv.push(u, v);
  s.wind.push(w[0], w[1], w[2], w[3]); s.col.push(c[0], c[1], c[2]);
  return s.n++;
}
function pack(s) {
  return {
    position: new Float32Array(s.pos), normal: new Float32Array(s.nrm), uv: new Float32Array(s.uv),
    wind: new Float32Array(s.wind), color: new Float32Array(s.col),
    index: s.n > 65535 ? new Uint32Array(s.idx) : new Uint16Array(s.idx),
    vertexCount: s.n, triCount: s.idx.length / 3,
  };
}

// ---------------------------------------------------------------- skeleton
function makeBranch(r, o) {
  const { start, dir, length, r0, r1, level, segs, trop, gnarl, phase, w0, gain, droop = 0 } = o;
  const pts = [start.slice()], rad = [r0], w = [w0];
  let d = norm(dir), p = start.slice();
  const step = length / segs;
  for (let i = 1; i <= segs; i++) {
    const g = randUnit(r);
    d = norm(add(add(d, mul(UP, trop * 0.35)), add(mul(g, gnarl * 0.35), [0, -droop * 0.3 * (i / segs), 0])));
    p = add(p, mul(d, step));
    pts.push(p); rad.push(lerp(r0, r1, Math.pow(i / segs, 0.85))); w.push(w0 + gain * (i / segs));
  }
  return { pts, rad, w, level, phase, length };
}
function sampleBranch(b, t) {
  const f = clamp(t, 0, 1) * (b.pts.length - 1), i = Math.min(b.pts.length - 2, Math.floor(f)), k = f - i;
  return {
    p: lerp3(b.pts[i], b.pts[i + 1], k), r: lerp(b.rad[i], b.rad[i + 1], k), w: lerp(b.w[i], b.w[i + 1], k),
    d: norm(sub(b.pts[i + 1], b.pts[i])),
  };
}
/** Distance from interior point p along unit d to the ellipsoid envelope. */
function rayEnv(env, p, d) {
  const q = [(p[0] - env.c[0]) / env.r[0], (p[1] - env.c[1]) / env.r[1], (p[2] - env.c[2]) / env.r[2]];
  const e = [d[0] / env.r[0], d[1] / env.r[1], d[2] / env.r[2]];
  const a = dot(e, e), b = dot(q, e), c = dot(q, q) - 1;
  const disc = b * b - a * c;
  if (disc < 0) return Math.max(0.4, len(sub(env.c, p)) * 0.8);
  const t = (-b + Math.sqrt(disc)) / a;
  return Math.max(0.4, t);
}

const SWAY_GAIN = [0, 0.06, 0.12, 0.2];

function growBroadleaf(sp, r) {
  const B = [], L = [], extra = { props: [], lanterns: [] };
  const env = { c: [0, sp.cy, 0], r: [sp.R, sp.ry, sp.R] };
  const la = r() * Math.PI * 2, lean = sp.lean * (0.4 + r());
  const tDir = norm([Math.sin(la) * lean, 1, Math.cos(la) * lean]);
  const trunkLen = sp.leader ? sp.H * sp.leaderK : sp.trunkH * (0.95 + 0.15 * r());
  const trunk = makeBranch(r, { start: [0, 0, 0], dir: tDir, length: trunkLen, r0: sp.trunkR, r1: sp.leader ? sp.trunkR * 0.16 : sp.trunkR * 0.66,
    level: 0, segs: sp.leader ? 12 : 7, trop: 0.05, gnarl: sp.gnarl * 0.35, phase: r(), w0: 0, gain: 0 });
  trunk.isTrunk = true;
  B.push(trunk);
  const twig = (b) => { // leaf clusters along a terminal branch
    const n = Math.max(1, Math.round(b.length * 0.65 / sp.spacing));
    for (let k = 0; k <= n; k++) {
      const t = 0.35 + 0.65 * (k / Math.max(1, n));
      const s = sampleBranch(b, t);
      L.push({ p: s.p, d: s.d, w: s.w + 0.04, phase: b.phase, flower: r() < sp.flowerRatio, h: r() });
    }
  };
  const grow = (parent, level) => {
    const n = level === 2 ? sp.n2 : sp.n3;
    for (let k = 0; k < n; k++) {
      const t = (level === 2 ? 0.22 : 0.3) + (level === 2 ? 0.78 : 0.7) * ((k + 0.3 + 0.5 * r()) / n);
      const s = sampleBranch(parent, t);
      const ang = (level === 2 ? lerp(28, 55, r()) : lerp(30, 62, r())) * DEG;
      const roll = k * GOLD + r() * 0.8;
      const p1 = perp(s.d), p2 = cross(s.d, p1);
      const side = add(mul(p1, Math.cos(roll)), mul(p2, Math.sin(roll)));
      let d = norm(add(mul(s.d, Math.cos(ang)), mul(side, Math.sin(ang))));
      const out = norm([s.p[0] + 1e-3, 0, s.p[2] + 1e-3]);
      d = norm(add(d, mul(out, 0.35)));
      const L0 = Math.min(rayEnv(env, s.p, d) * sp.len[level - 1] * (0.8 + 0.4 * r()), parent.length * 0.85);
      if (L0 < 0.25) continue;
      const r0 = Math.min(s.r * 0.78, s.r * 0.45 + 0.012);
      const b = makeBranch(r, { start: s.p, dir: d, length: L0, r0, r1: r0 * 0.3, level, segs: level === 2 ? 4 : 3,
        trop: sp.trop[level - 1], gnarl: sp.gnarl, phase: parent.phase, w0: s.w, gain: SWAY_GAIN[level], droop: Math.max(0, -sp.trop[level - 1]) });
      B.push(b);
      if (level < 3) { grow(b, level + 1); if (r() < 0.5) twig(b); } else twig(b);
    }
  };
  for (let k = 0; k < sp.limbs; k++) {
    let t;
    if (sp.leader) {
      const t0 = sp.trunkH / trunkLen;
      if (sp.whorls) { const tiers = Math.ceil(sp.limbs / 3); const tier = Math.floor(k / 3); t = lerp(t0, 0.9, tier / Math.max(1, tiers - 1)) + r() * 0.02; }
      else t = lerp(t0, 0.93, (k + 0.6 * r()) / sp.limbs);
    } else t = 0.84 + 0.16 * r();
    const s = sampleBranch(trunk, t);
    const a = lerp(sp.limbAngle[0], sp.limbAngle[1], r()) * DEG * (sp.leader ? lerp(1, 0.75, t) : 1);
    const az = k * GOLD + r() * 0.5 + (sp.whorls ? (Math.floor(k / 3) * 1.1) : 0);
    const d = [Math.sin(a) * Math.cos(az), Math.cos(a), Math.sin(a) * Math.sin(az)];
    const L0 = Math.max(0.8, rayEnv(env, s.p, d) * sp.len[0] * (0.85 + 0.3 * r()));
    const r0 = sp.leader ? Math.min(s.r * 0.85, sp.trunkR * 0.55 * (1 - t * 0.45)) : s.r * 0.78;
    const limb = makeBranch(r, { start: s.p, dir: d, length: L0, r0, r1: r0 * 0.32, level: 1, segs: 6, trop: sp.trop[0], gnarl: sp.gnarl,
      phase: r(), w0: 0, gain: SWAY_GAIN[1] });
    B.push(limb);
    grow(limb, 2);
  }
  if (sp.leader) twig(trunk);
  return { B, L, extra };
}

function fitAndRoots(sp, sk, r) {
  // scale so nothing exceeds the nominal crown radius / height (cards included)
  let maxR = 0, maxY = 0;
  const cs = (sp.card || 0.6) * 1.15;
  for (const b of sk.B) for (let i = 0; i < b.pts.length; i++) { const p = b.pts[i]; maxR = Math.max(maxR, Math.hypot(p[0], p[2]) + b.rad[i]); maxY = Math.max(maxY, p[1]); }
  for (const l of sk.L) { maxR = Math.max(maxR, Math.hypot(l.p[0], l.p[2]) + cs); maxY = Math.max(maxY, l.p[1] + cs * 0.8); }
  const sx = clamp((sp.R * 0.97) / maxR, 0.5, 1.3), sy = clamp((sp.H * 0.98) / maxY, 0.6, 1.4);
  const T = (p) => [p[0] * sx, p[1] * sy, p[2] * sx];
  for (const b of sk.B) b.pts = b.pts.map(T);
  for (const l of sk.L) l.p = T(l.p);
  // banyan aerial roots: thin hanging curtains + pillar (prop) roots to the ground
  if (sp.aerialRoots) {
    const cands = [];
    for (const b of sk.B) if (b.level >= 1 && b.level <= 2) for (let i = 1; i < b.pts.length; i++) { const p = b.pts[i]; const h = Math.hypot(p[0], p[2]); if (p[1] > 3.4 && h > 2.2) cands.push({ p, w: b.w[i], phase: b.phase, h }); }
    const pick = () => cands[Math.floor(r() * cands.length)];
    for (let k = 0; k < sp.aerialRoots + sp.propRoots && cands.length; k++) {
      const c = pick(), prop = k < sp.propRoots;
      const bottom = prop ? 0 : Math.max(0.25, c.p[1] * lerp(0.05, 0.75, r()));
      const pts = [], rad = [], w = [];
      const segs = prop ? 6 : 4, r0 = prop ? lerp(0.1, 0.22, r()) * (c.h > 6 ? 1.2 : 1) : lerp(0.012, 0.035, r());
      const wob = randUnit(r);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; const y = lerp(c.p[1], bottom, t);
        pts.push([c.p[0] + wob[0] * 0.15 * Math.sin(t * 3), y, c.p[2] + wob[2] * 0.15 * Math.sin(t * 3)]);
        rad.push(prop ? r0 * (0.55 + 0.45 * t) * (1 + (t > 0.85 ? (t - 0.85) * 3 : 0)) : r0 * (1 - t * 0.5));
        w.push(prop ? c.w * (1 - t) : c.w + t * 0.25);
      }
      sk.B.push({ pts, rad, w, level: prop ? 1 : 3, phase: c.phase, length: c.p[1] - bottom, root: true, prop });
      if (prop) sk.extra.props.push({ x: c.p[0], z: c.p[2], r: r0 * 1.3 });
    }
  }
  if (sp.lanterns) {
    const cands = [];
    for (const b of sk.B) if (b.level === 2) { const s = sampleBranch(b, 0.6); if (s.p[1] > 2.2 && s.p[1] < 4.5) cands.push(s.p); }
    for (let k = 0; k < 4 && cands.length; k++) sk.extra.lanterns.push(cands.splice(Math.floor(r() * cands.length), 1)[0]);
  }
  sk.extra.crownC = [0, (sp.cy || sp.H * 0.6) * sy, 0];
}

// ---------------------------------------------------------------- palms, bamboo, shrubs
function growPalm(sp, r) {
  const B = [], fronds = [];
  const Ht = sp.H - 1.5 - r() * 0.8;
  const la = r() * Math.PI * 2, lean = sp.lean * (0.5 + r());
  const pts = [], rad = [], w = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, y = t * Ht;
    pts.push([Math.cos(la) * lean * y * t, y, Math.sin(la) * lean * y * t]);
    rad.push(sp.trunkR * (1.12 - 0.22 * t + (t > 0.94 ? 0.25 : 0)));
    w.push(0);
  }
  B.push({ pts, rad, w, level: 0, phase: r(), length: Ht, isTrunk: true, palm: true });
  const top = pts[12];
  const n = sp.fronds;
  for (let i = 0; i < n + 6; i++) {
    const dead = i >= n;
    const az = i * GOLD + r() * 0.3;
    const el = dead ? lerp(-62, -82, r()) * DEG : (lerp(72, -28, Math.pow(i / n, 0.85)) + (r() - 0.5) * 14) * DEG;
    const L0 = dead ? lerp(2.0, 2.6, r()) : lerp(sp.frondLen[0], sp.frondLen[1], r()) * (el < 0 ? 0.92 : 1);
    fronds.push({ base: add(top, [Math.cos(az) * 0.12, -0.15 - (dead ? 0.6 : r() * 0.3), Math.sin(az) * 0.12]), az, el, L: L0, dead, phase: r() });
  }
  return { B, L: [], fronds, extra: { props: [], lanterns: [], crownC: top } };
}
function growBamboo(sp, r) {
  const B = [], L = [];
  for (let k = 0; k < sp.culms; k++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.45;
    const base = [Math.cos(a) * rr, 0, Math.sin(a) * rr];
    const out = norm([base[0] + (r() - 0.5) * 0.3, 0, base[2] + (r() - 0.5) * 0.3]);
    const h = sp.H * lerp(0.62, 1, r()), lean = lerp(0.05, 0.24, r());
    const pts = [], rad = [], w = [];
    const r0 = sp.culmR * lerp(0.75, 1.2, r()), ph = r();
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, y = t * h;
      pts.push([base[0] + out[0] * lean * y * t * 1.4, y, base[2] + out[2] * lean * y * t * 1.4]);
      rad.push(r0 * (1 - t * 0.55)); w.push(t * t * 0.5);
    }
    const b = { pts, rad, w, level: 1, phase: ph, length: h, bamboo: true };
    B.push(b);
    for (let y = h * 0.38; y < h; y += 0.32) {
      const s = sampleBranch(b, y / h);
      L.push({ p: s.p, d: norm(add(mul(out, 0.8), [0, -0.25, 0])), w: s.w + 0.08, phase: ph, flower: false, h: r() });
    }
  }
  return { B, L, extra: { props: [], lanterns: [], crownC: [0, sp.H * 0.65, 0] } };
}
function growShrub(sp, r) {
  const B = [], L = [];
  for (let k = 0; k < 5; k++) {
    const d = randUnit(r); d[1] = Math.abs(d[1]) * 0.7 + 0.5;
    const end = [d[0] * sp.R * 0.6, sp.H * lerp(0.5, 0.8, r()), d[2] * sp.R * 0.6];
    const pts = [[0, 0, 0], lerp3([0, 0, 0], end, 0.5).map((v, i) => (i === 1 ? v : v * 0.7)), end];
    B.push({ pts, rad: [0.018, 0.012, 0.006], w: [0, 0.02, 0.05], level: 2, phase: r(), length: len(end) });
  }
  for (let k = 0; k < sp.n; k++) {
    const d = randUnit(r); d[1] = Math.abs(d[1]) * 0.9 + 0.08;
    const rr = lerp(0.7, 1.0, r());
    const p = [d[0] * sp.R * rr * 0.85, Math.max(0.05, d[1] * sp.H * rr * 0.82), d[2] * sp.R * rr * 0.85];
    L.push({ p, d: norm(add(d, [0, 0.4, 0])), w: 0.03, phase: r(), flower: r() < sp.flowerRatio && d[1] > 0.3, h: r(), shrub: true });
  }
  return { B, L, extra: { props: [], lanterns: [], crownC: [0, sp.H * 0.35, 0] } };
}

// ---------------------------------------------------------------- emitters
function emitTube(s, b, radial, o) {
  const { H, bendK, uvMode, tile, color } = o;
  const n = b.pts.length;
  const T = [];
  for (let i = 0; i < n; i++) T.push(norm(sub(b.pts[Math.min(n - 1, i + 1)], b.pts[Math.max(0, i - 1)])));
  let N = perp(T[0]);
  const circ0 = 2 * Math.PI * b.rad[0];
  const uRep = Math.max(1, Math.round(circ0 / 0.9));
  let acc = 0;
  const base = s.n;
  for (let i = 0; i < n; i++) {
    if (i > 0) { acc += len(sub(b.pts[i], b.pts[i - 1])); N = norm(sub(N, mul(T[i], dot(N, T[i])))); }
    const Bv = cross(T[i], N);
    const p = b.pts[i];
    const bend = Math.pow(clamp(p[1] / H, 0, 1), 1.5) * H * bendK;
    const ao = b.isTrunk ? lerp(0.72, 1, clamp(p[1] / 2.5, 0, 1)) : 1;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const dir = add(mul(N, Math.cos(a)), mul(Bv, Math.sin(a)));
      let rr = b.rad[i];
      if (b.isTrunk && o.flare) {
        const f = Math.exp(-p[1] / 0.45);
        rr *= 1 + o.flare * f + o.buttress * f * Math.max(0, Math.sin(a * 5 + 0.7)) ** 2;
      }
      if (b.prop && i === n - 1) rr *= 1.3;
      const pp = add(p, mul(dir, rr));
      let u, v;
      if (uvMode === 'atlas') { const R = tileRect(tile); u = R.u0 + R.du * (j / radial); v = R.v0 + R.dv * clamp(acc / Math.max(1, b.length), 0, 1); }
      else { u = (j / radial) * uRep; v = acc / (o.vScale || 1); }
      vtx(s, pp, dir, u, v, [bend, b.w[i], b.phase, 0], [color[0] * ao, color[1] * ao, color[2] * ao]);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = base + i * (radial + 1) + j, c = a + radial + 1;
    s.idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
}

function emitCard(s, base, vAx, uAx, size, tile, o, w, col, flutterBase = 0) {
  const R = tileRect(tile);
  const hw = size * 0.5;
  const b0 = sub(base, mul(vAx, size * 0.12));
  const P = [sub(b0, mul(uAx, hw)), add(b0, mul(uAx, hw)), add(add(b0, mul(uAx, hw)), mul(vAx, size)), add(sub(b0, mul(uAx, hw)), mul(vAx, size))];
  const UV = [[R.u0, R.v0], [R.u0 + R.du, R.v0], [R.u0 + R.du, R.v0 + R.dv], [R.u0, R.v0 + R.dv]];
  const cn = norm(cross(uAx, vAx));
  const i0 = s.n;
  for (let k = 0; k < 4; k++) {
    const p = P[k];
    const sph = norm(sub(p, o.centre));
    const nn = norm(add(mul(sph, 0.75), add(mul(cn, dot(cn, sph) >= 0 ? 0.25 : -0.25), [0, 0.15, 0])));
    const bend = Math.pow(clamp(p[1] / o.H, 0, 1), 1.5) * o.H * o.bendK;
    // ambient occlusion: deeper inside the crown and lower down = darker
    const dc = len(sub(p, o.centre)) / o.crownR;
    const ao = lerp(0.5, 1.0, clamp((dc - 0.25) / 0.75, 0, 1)) * lerp(0.85, 1.0, clamp(p[1] / o.H, 0, 1));
    vtx(s, p, nn, UV[k][0], UV[k][1], [bend, w + (k >= 2 ? 0.04 : 0), o.phase, k >= 2 ? 1 : flutterBase], [col[0] * ao, col[1] * ao, col[2] * ao]);
  }
  s.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
}

/** Emit one LOD of a grown model. */
function emit(sp, sk, lod, rr) {
  const bark = stream(), leaf = stream();
  const bendK = sp.kind === 'bamboo' ? 0.08 : sp.kind === 'palm' ? 0.055 : sp.kind === 'shrub' || sp.kind === 'drape' || sp.kind === 'hedge' ? 0.02 : 0.042;
  const H = sp.H;
  const barkStream = lod.merged ? leaf : bark;
  const barkTile = sp.bark === 'palm' || sp.bark === 'cherry' || sp.bark === 'neem' ? TILE.barkBrown : TILE.barkGrey;
  const barkCol = sp.bark === 'bamboo' ? [0.9, 1.0, 0.75] : [1, 1, 1];
  for (const b of sk.B) {
    const radial = lod.radial[Math.min(3, b.level)] || 0;
    if (!radial) continue;
    if (b.root && !b.prop && lod.id > 0) continue;
    emitTube(barkStream, b, b.isTrunk ? Math.max(radial, lod.trunkRadial || radial) : radial, {
      H, bendK, uvMode: lod.merged ? 'atlas' : 'repeat', tile: barkTile, color: lod.merged ? [0.55, 0.5, 0.45] : barkCol,
      flare: b.isTrunk ? sp.flare || 0 : 0, buttress: sp.buttress || 0, vScale: sp.bark === 'bamboo' ? 0.42 : 1,
    });
  }
  const centre = sk.extra.crownC;
  const crownR = Math.max(1, sp.R);
  const tint = sp.tint || [1, 1, 1];
  const cardO = { centre, crownR, H, bendK, phase: 0 };
  const umbrella = sp === SPECIES.gulmohar || sp === SPECIES.banyan;
  for (const l of sk.L) {
    if (l.h > lod.leafKeep) continue;
    cardO.phase = l.phase;
    const nCards = lod.id === 0 ? sp.cards || 2 : 1;
    const size = (sp.card || 0.6) * lod.cardScale;
    const tile = l.flower ? sp.flower : sp.leaf;
    const hue = 0.9 + 0.2 * rr();
    const col = l.flower ? [1, 1, 1] : [tint[0] * hue, tint[1] * (0.95 + 0.1 * rr()), tint[2] * hue];
    for (let c = 0; c < nCards; c++) {
      const out = norm(sub(l.p, centre));
      let v = norm(add(add(mul(l.d, 0.6), mul(out, 0.55)), mul(randUnit(rr), 0.5)));
      if (umbrella) v = norm([v[0], v[1] * 0.45 + 0.05, v[2]]);
      if (l.shrub) v = norm(add(l.d, mul(randUnit(rr), 0.5)));
      const u = norm(cross(v, randUnit(rr)));
      emitCard(leaf, l.p, v, u, size * lerp(0.8, 1.15, rr()), tile, cardO, l.w, col);
    }
  }
  if (sk.fronds) emitFronds(leaf, sp, sk, lod, rr, bendK);
  if (sk.hedge) emitHedge(leaf, sp, sk, rr);
  return { bark: pack(bark), leaf: pack(leaf) };
}

function emitFronds(s, sp, sk, lod, rr, bendK) {
  const R = tileRect(TILE.palm);
  const segs = lod.id === 0 ? 9 : 4;
  for (const f of sk.fronds) {
    if (lod.id > 0 && f.dead) continue;
    let d = [Math.cos(f.el) * Math.cos(f.az), Math.sin(f.el), Math.cos(f.el) * Math.sin(f.az)];
    let p = f.base.slice();
    const spine = [p.slice()], dirs = [d];
    for (let i = 1; i <= segs; i++) {
      d = norm(add(d, [0, -(f.dead ? 0.05 : 0.11) * f.L / segs * 2.2, 0]));
      p = add(p, mul(d, f.L / segs)); spine.push(p.slice()); dirs.push(d);
    }
    const col = f.dead ? [0.62, 0.5, 0.33] : [sp.tint[0] * (0.92 + 0.1 * rr()), sp.tint[1], sp.tint[2]];
    for (const sideSign of [-1, 1]) {
      const base = s.n;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, q = spine[i], dd = dirs[i];
        const side = norm(cross(dd, UP));
        const upv = norm(cross(side, dd));
        const wdt = (0.08 + 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.04)), 0.6)) * (f.dead ? 0.6 : 1) * (lod.id > 0 ? 1.15 : 1);
        const fold = (f.dead ? -0.2 : 0.42);
        const edge = add(q, add(mul(side, sideSign * wdt * Math.cos(fold)), mul(upv, wdt * Math.sin(fold))));
        const bend = Math.pow(clamp(q[1] / sp.H, 0, 1), 1.5) * sp.H * bendK;
        const sw = 0.03 + t * 0.32;
        const nn = norm(add(mul(upv, 0.7), mul(norm(sub(q, sk.extra.crownC)), 0.5)));
        const v = R.v0 + R.dv * t;
        const ao = lerp(0.7, 1, t);
        vtx(s, q, nn, R.u0 + R.du * 0.5, v, [bend, sw, f.phase, 0.15], mul(col, ao));
        vtx(s, edge, nn, R.u0 + R.du * (sideSign < 0 ? 0 : 1), v, [bend, sw + 0.05, f.phase, 1], mul(col, ao));
      }
      for (let i = 0; i < segs; i++) { const a = base + i * 2; s.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
}

function emitHedge(s, sp, sk, rr) {
  const Lh = sp.len, H = sp.H * 0.94, D = sp.R * 0.85;
  const R = tileRect(sp.core);
  const col = sp.tint;
  const face = (o, ua, va, nU, nV, n) => {
    for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) {
      const i0 = s.n;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = add(o, add(mul(ua, (i + a) / nU), mul(va, (j + b) / nV)));
        const ao = lerp(0.65, 1, clamp(p[1] / H, 0, 1));
        vtx(s, p, norm(add(n, [0, 0.35, 0])), R.u0 + R.du * a, R.v0 + R.dv * b, [0, 0.01, rr(), 0.2], mul(col, ao));
      }
      s.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
  };
  const nU = Math.round(Lh / 0.6);
  face([-Lh / 2, 0, D], [Lh, 0, 0], [0, H, 0], nU, 1, [0, 0, 1]);
  face([Lh / 2, 0, -D], [-Lh, 0, 0], [0, H, 0], nU, 1, [0, 0, -1]);
  face([-Lh / 2, H, D], [Lh, 0, 0], [0, 0, -2 * D], nU, 2, [0, 1, 0]);
  face([-Lh / 2, 0, -D], [0, 0, 2 * D], [0, H, 0], 2, 1, [-1, 0, 0]);
  face([Lh / 2, 0, D], [0, 0, -2 * D], [0, H, 0], 2, 1, [1, 0, 0]);
  // fuzz cards breaking the clipped silhouette
  const o = { centre: [0, H * 0.3, 0], crownR: 1.2, H: sp.H, bendK: 0.01, phase: 0 };
  for (let k = 0; k < Lh * 14; k++) {
    const onTop = rr() < 0.45;
    const x = (rr() - 0.5) * Lh * 0.98;
    const sideZ = rr() < 0.5 ? -1 : 1;
    const p = onTop ? [x, H * 0.97, (rr() - 0.5) * 2 * D] : [x, H * lerp(0.1, 0.95, rr()), sideZ * D * 0.97];
    const n = onTop ? [0, 1, 0] : [0, 0, sideZ];
    const v = norm(add(add(n, mul(randUnit(rr), 0.6)), [0, 0.3, 0]));
    const u = norm(cross(v, randUnit(rr)));
    o.phase = rr();
    emitCard(s, p, v, u, 0.28, sp.leaf, o, 0.01, col, 0.3);
  }
}

function growHedge(sp) { return { B: [], L: [], hedge: true, extra: { props: [], lanterns: [], crownC: [0, sp.H * 0.4, 0] } }; }

function growDrape(sp, r) {
  // bougainvillea trained on a wall: wall face at local z = 0, plant on +z, wall top ~2.4 m
  const B = [], L = [];
  for (let k = 0; k < 4; k++) {
    const x0 = (k / 3 - 0.5) * sp.len * 0.8;
    const pts = [], rad = [], w = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x0 + Math.sin(t * 5 + k) * 0.3, t * 2.55, 0.25 - t * 0.12 + (t > 0.9 ? -0.25 : 0)]); rad.push(0.045 * (1 - t * 0.6)); w.push(t * 0.05); }
    B.push({ pts, rad, w, level: 1, phase: r(), length: 2.6 });
  }
  const n = Math.round(sp.len * 26);
  for (let k = 0; k < n; k++) {
    const y = 0.35 + Math.pow(r(), 0.6) * 2.45;
    const over = y > 2.35 && r() < 0.55;
    const p = [(r() - 0.5) * sp.len * 0.95, over ? 2.45 + r() * 0.35 : y, over ? lerp(-0.25, 0.35, r()) : lerp(0.08, 0.5, r())];
    const d = norm([(r() - 0.5), over ? -0.6 : (r() - 0.3), 1]);
    L.push({ p, d, w: 0.02 + (p[1] / 2.8) * 0.1, phase: r(), flower: r() < sp.flowerRatio, h: r(), shrub: true });
  }
  return { B, L, extra: { props: [], lanterns: [], crownC: [0, 1.4, -0.4] } };
}

// ---------------------------------------------------------------- public API
/** Triangle budget for LOD0 by tier.treeLOD (falls back to 8 k). */
export const LOD_DEFAULTS = {
  lod0: { id: 0, radial: [10, 7, 5, 3], trunkRadial: 12, leafKeep: 1, cardScale: 1 },
  lod1: { id: 1, radial: [5, 4, 3, 0], trunkRadial: 6, leafKeep: 0.3, cardScale: 1.75, merged: true },
};

/**
 * Build a model: grow the skeleton for (species, variant) and emit LOD0 and LOD1.
 * budget: max triangles for LOD0 (tier.treeLOD). Returns typed arrays + meta.
 */
export function buildModel(speciesId, variant = 0, { budget = 8000, seed = 1 } = {}) {
  const sp = SPECIES[speciesId];
  if (!sp) throw new Error('unknown species ' + speciesId);
  const r = mulberry32((hashStr(speciesId) ^ (variant * 7919 + seed * 104729)) >>> 0);
  let sk;
  if (sp.kind === 'palm') sk = growPalm(sp, r);
  else if (sp.kind === 'bamboo') sk = growBamboo(sp, r);
  else if (sp.kind === 'shrub') sk = growShrub(sp, r);
  else if (sp.kind === 'hedge') sk = growHedge(sp, r);
  else if (sp.kind === 'drape') sk = growDrape(sp, r);
  else sk = growBroadleaf(sp, r);
  if (sp.kind === 'broadleaf' || sp.kind === 'bamboo') fitAndRoots(sp, sk, r);
  const isTree = ['broadleaf', 'palm', 'bamboo'].includes(sp.kind);
  // LOD0 within budget: drop bark detail first, then thin + enlarge cards
  const tries = [[10, 7, 5, 3], [8, 6, 4, 3], [7, 5, 4, 0], [6, 4, 3, 0], [5, 4, 0, 0]];
  let lod0 = null;
  for (let i = 0; i < tries.length; i++) {
    const L0 = { ...LOD_DEFAULTS.lod0, radial: tries[i], trunkRadial: Math.max(tries[i][0], i < 2 ? 12 : 8) };
    const out = emit(sp, sk, L0, mulberry32(77 + variant));
    const total = out.bark.triCount + out.leaf.triCount;
    if (total <= budget || !isTree) { lod0 = out; break; }
    if (out.bark.triCount <= budget * 0.45 || i === tries.length - 1) {
      const keep = clamp((budget - out.bark.triCount) / Math.max(1, out.leaf.triCount), 0.12, 1);
      lod0 = emit(sp, sk, { ...L0, leafKeep: keep, cardScale: Math.pow(1 / keep, 0.42) }, mulberry32(77 + variant));
      break;
    }
  }
  const lod1 = isTree ? emit(sp, sk, LOD_DEFAULTS.lod1, mulberry32(99 + variant)) : null;
  // exact extents (the placement rules use R; guarantee the geometry respects it)
  const ext = (g) => { let r2 = 0, h = 0; for (const s of [g.bark, g.leaf]) for (let i = 0; i < s.position.length; i += 3) { r2 = Math.max(r2, s.position[i] ** 2 + s.position[i + 2] ** 2); h = Math.max(h, s.position[i + 1]); } return { r: Math.sqrt(r2), h }; };
  const clampTo = (g) => {
    if (!g || sp.kind === 'hedge' || sp.kind === 'drape') return;
    const e = ext(g);
    if (e.r > sp.R) { const k = sp.R / e.r; for (const s of [g.bark, g.leaf]) for (let i = 0; i < s.position.length; i += 3) { s.position[i] *= k; s.position[i + 2] *= k; } }
  };
  clampTo(lod0); clampTo(lod1);
  const e0 = ext(lod0);
  return {
    species: speciesId, variant, kind: sp.kind, H: e0.h, R: e0.r, nominalR: sp.R, nominalH: sp.H,
    lod0, lod1, props: sk.extra.props, lanterns: sk.extra.lanterns,
    tris0: lod0.bark.triCount + lod0.leaf.triCount, tris1: lod1 ? lod1.leaf.triCount + lod1.bark.triCount : 0,
  };
}
