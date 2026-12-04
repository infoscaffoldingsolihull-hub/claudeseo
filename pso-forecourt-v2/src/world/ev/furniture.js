// GLASS PAVILIONS AND FURNITURE (owner C6) — shared by the PSO Shaheen women's
// lounge and the EV lounge. Everything goes through a batcher (merged per material).
import * as THREE from 'three';
import { T, boxG, boxAt, rboxG, cylG, rodBetween } from './kit.js';
import { std, U } from '../../engine/materials.js';

/** Interior material: no rain, gently self-lit at night so interiors read through the glass. */
export function interiorMats(ctx, name) {
  const list = [];
  const mk = (key, o, night = 0.22) => {
    const m = std({ wet: 0, ...o }); m.name = `${name}-${key}`;
    if (o.map) m.emissiveMap = o.map;
    m.emissive = new THREE.Color(o.color ?? 0xffffff); m.emissiveIntensity = 0; list.push([m, 0.0, night]);
    return m;
  };
  return { list, mk };
}

/**
 * Glass pavilion: floor, slim roof slab with deep overhang, mullions, glass, optional frosted
 * band at seated eye level (0.9–1.5 m), door gaps. Adds colliders for the walls (not doors).
 * opts: { x0,x1,z0,z1,h, doors:[{side:'n'|'s'|'e'|'w', a, b}], frost, mats:{floor,roof,fascia,frame,glass,frosted,ceiling,light}, overhang }
 */
export function buildPavilion(ctx, B, o) {
  const { x0, x1, z0, z1, h = 3.6, mats: m, overhang = 0.8 } = o;
  B.add(boxAt(x0, 0, z0, x1, 0.06, z1, 1.2), m.floor);
  // roof slab + fascia band + soffit light panels
  B.add(boxAt(x0 - overhang, h, z0 - overhang, x1 + overhang, h + 0.32, z1 + overhang, 2), m.roof);
  const f = 0.04;
  B.add(boxAt(x0 - overhang - f, h + 0.06, z0 - overhang - f, x1 + overhang + f, h + 0.26, z0 - overhang, 1), m.fascia);
  B.add(boxAt(x0 - overhang - f, h + 0.06, z1 + overhang, x1 + overhang + f, h + 0.26, z1 + overhang + f, 1), m.fascia);
  B.add(boxAt(x0 - overhang - f, h + 0.06, z0 - overhang, x0 - overhang, h + 0.26, z1 + overhang, 1), m.fascia);
  B.add(boxAt(x1 + overhang, h + 0.06, z0 - overhang, x1 + overhang + f, h + 0.26, z1 + overhang, 1), m.fascia);
  // ceiling panels (inside) — calm, even light
  const nx = Math.max(1, Math.floor((x1 - x0) / 2.4)), nz = Math.max(1, Math.floor((z1 - z0) / 2.4));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = x0 + (i + 0.5) * (x1 - x0) / nx, cz = z0 + (j + 0.5) * (z1 - z0) / nz;
    const g = new THREE.PlaneGeometry(1.2, 1.2); g.rotateX(Math.PI / 2); g.translate(cx, h - 0.005, cz); B.add(g, m.light);
  }
  // perimeter: sill, head beam, mullions, glass, frosted band
  const sides = [
    { side: 'n', ax: x0, az: z0, bx: x1, bz: z0 }, { side: 's', ax: x0, az: z1, bx: x1, bz: z1 },
    { side: 'w', ax: x0, az: z0, bx: x0, bz: z1 }, { side: 'e', ax: x1, az: z0, bx: x1, bz: z1 },
  ];
  const t = 0.08;
  for (const s of sides) {
    const horiz = s.az === s.bz; const L = horiz ? s.bx - s.ax : s.bz - s.az;
    const doors = (o.doors || []).filter((d) => d.side === s.side);
    const at = (u) => (horiz ? [s.ax + u, s.az] : [s.ax, s.az + u]);
    // segments between doors
    const cuts = [0]; for (const d of doors) cuts.push(d.a - (horiz ? s.ax : s.az), d.b - (horiz ? s.ax : s.az)); cuts.push(L);
    for (let k = 0; k < cuts.length; k += 2) {
      const ua = cuts[k], ub = cuts[k + 1]; if (ub - ua < 0.05) continue;
      const [pax, paz] = at(ua), [pbx, pbz] = at(ub);
      const box = (y0, y1, mat, th = t) => B.add(horiz ? boxAt(pax, y0, paz - th / 2, pbx, y1, paz + th / 2) : boxAt(pax - th / 2, y0, paz, pax + th / 2, y1, pbz), mat);
      box(0.06, 0.16, m.frame, 0.14);
      // glass
      const gw = ub - ua; const g = new THREE.PlaneGeometry(gw, h - 0.3); const mid = (ua + ub) / 2; const [cx, cz] = at(mid);
      B.add(g, m.glass, T(cx, 0.16 + (h - 0.3) / 2, cz, horiz ? 0 : Math.PI / 2));
      if (o.frost) { const fg = new THREE.PlaneGeometry(gw, 0.6); for (const off of [-0.012, 0.012]) B.add(fg, m.frosted, T(cx + (horiz ? 0 : off), 1.2, cz + (horiz ? off : 0), horiz ? 0 : Math.PI / 2)); }
      // mullions every ~1.5 m
      const n = Math.max(1, Math.round(gw / 1.5));
      for (let i = 0; i <= n; i++) { const [mx, mz] = at(ua + gw * i / n); B.add(boxAt(mx - 0.035, 0.06, mz - 0.035, mx + 0.035, h, mz + 0.035), m.frame); }
      ctx.colliders.addBox(horiz ? pax : pax - 0.12, horiz ? paz - 0.12 : paz, horiz ? pbx : pax + 0.12, horiz ? paz + 0.12 : pbz, { y1: h, tag: o.tag || 'pavilion' });
    }
    // head beam over the whole side (door transoms included)
    B.add(horiz ? boxAt(s.ax, h - 0.14, s.az - 0.06, s.bx, h, s.az + 0.06) : boxAt(s.ax - 0.06, h - 0.14, s.az, s.ax + 0.06, h, s.bz), m.frame);
    // door frames (open sliding doors parked to one side)
    for (const d of doors) {
      const [ax, az] = horiz ? [d.a, s.az] : [s.ax, d.a], [bx, bz] = horiz ? [d.b, s.az] : [s.ax, d.b];
      B.add(horiz ? boxAt(ax, 2.2, az - 0.07, bx, 2.32, az + 0.07) : boxAt(ax - 0.07, 2.2, az, ax + 0.07, 2.32, bz), m.frame);
      // threshold strip
      B.add(horiz ? boxAt(ax, 0.0, az - 0.3, bx, 0.065, az + 0.3) : boxAt(ax - 0.3, 0.0, az, ax + 0.3, 0.065, bz), m.frame);
    }
  }
}

/* ---------------- furniture (all origin at floor, local +Z = facing) ---------------- */
const put = (B, geo, mat, x, y, z, yaw, lx = 0, lz = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); B.add(geo, mat, T(x + lx * c + lz * s, y, z - lx * s + lz * c, yaw)); };

export function sofa(B, m, x, z, yaw, len = 2.1, y = 0.06) {
  put(B, rboxG(len, 0.22, 0.85, 0.06), m.fabric, x, y + 0.3, z, yaw);           // seat base
  put(B, rboxG(len - 0.3, 0.14, 0.62, 0.07), m.cushion, x, y + 0.47, z, yaw, 0, 0.08); // cushions
  put(B, rboxG(len, 0.5, 0.2, 0.08), m.fabric, x, y + 0.62, z, yaw, 0, -0.33);  // back
  for (const sx of [-1, 1]) put(B, rboxG(0.16, 0.36, 0.85, 0.06), m.fabric, x, y + 0.48, z, yaw, sx * (len / 2 - 0.08), 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(B, cylG(0.025, 0.02, 0.2, 8), m.metal, x, y + 0.1, z, yaw, sx * (len / 2 - 0.12), sz * 0.33);
  // scatter cushion
  put(B, rboxG(0.38, 0.36, 0.12, 0.06), m.accent, x, y + 0.66, z, yaw + 0.1, -len / 2 + 0.45, -0.18);
}
export function armchair(B, m, x, z, yaw, y = 0.06) { sofa(B, m, x, z, yaw, 0.95, y); }
export function table(B, m, x, z, { r = 0.45, h = 0.42, y = 0.06 } = {}) {
  B.add(cylG(r, r, 0.04, 28), m.top, T(x, y + h, z)); B.add(cylG(0.05, 0.05, h, 10), m.metal, T(x, y + h / 2, z)); B.add(cylG(0.25, 0.28, 0.03, 20), m.metal, T(x, y + 0.015, z));
}
export function plant(B, m, x, z, { s = 1, y = 0.06, rng = Math.random } = {}) {
  B.add(cylG(0.24 * s, 0.18 * s, 0.5 * s, 16), m.pot, T(x, y + 0.25 * s, z));
  B.add(cylG(0.21 * s, 0.21 * s, 0.02, 16), m.soil, T(x, y + 0.49 * s, z));
  const leaf = new THREE.IcosahedronGeometry(0.26 * s, 0);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + rng(), r = 0.12 * s + rng() * 0.1 * s;
    B.add(leaf, m.leaf, T(x + Math.cos(a) * r, y + (0.75 + rng() * 0.6) * s, z + Math.sin(a) * r, rng() * 6, rng(), rng(), 0.7 + rng() * 0.5, 1.1 + rng() * 0.6, 0.6 + rng() * 0.4));
  }
  B.add(rodBetween([x, y + 0.5 * s, z], [x, y + 1.2 * s, z], 0.02 * s, 6), m.stem);
}
/** Bookshelf against a wall; books as small boxes in a few colours. */
export function shelf(B, m, x, z, yaw, { w = 1.8, h = 1.8, rng = Math.random, y = 0.06 } = {}) {
  put(B, boxG(w, h, 0.34), m.wood, x, y + h / 2, z, yaw, 0, 0);
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const yy = y + 0.12 + r * (h - 0.16) / rows;
    let u = -w / 2 + 0.08;
    while (u < w / 2 - 0.12) {
      const bw = 0.03 + rng() * 0.04, bh = 0.2 + rng() * 0.12;
      const mat = m.books[Math.floor(rng() * m.books.length)];
      put(B, boxG(bw, bh, 0.22), mat, x, yy + bh / 2 + 0.02, z, yaw, u + bw / 2, 0.1);
      u += bw + 0.004 + (rng() < 0.08 ? 0.12 : 0);
    }
  }
}
/** Phone-charging lockers: grid of small doors with status LEDs. */
export function lockers(B, m, x, z, yaw, { cols = 4, rows = 4, y = 0.06 } = {}) {
  const w = cols * 0.42 + 0.06, h = rows * 0.42 + 0.3;
  put(B, boxG(w, h, 0.45), m.body, x, y + h / 2, z, yaw);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const lx = -w / 2 + 0.03 + 0.21 + c * 0.42, ly = y + 0.24 + 0.21 + r * 0.42;
    put(B, boxG(0.39, 0.39, 0.02), m.door, x, ly, z, yaw, lx, 0.23);
    put(B, boxG(0.05, 0.012, 0.01), (c + r) % 3 ? m.ledGreen : m.ledPink, x, ly + 0.14, z, yaw, lx + 0.12, 0.245);
    put(B, boxG(0.015, 0.08, 0.02), m.metal, x, ly, z, yaw, lx - 0.15, 0.245);
  }
}
/** Café counter with a stone top and front panel; returns front-centre world point. */
export function counter(B, m, x, z, yaw, { len = 2.6, y = 0.06 } = {}) {
  put(B, boxG(len, 1.0, 0.65), m.front, x, y + 0.5, z, yaw);
  put(B, boxG(len + 0.1, 0.05, 0.75), m.top, x, y + 1.02, z, yaw, 0, 0.03);
  put(B, boxG(len, 0.08, 0.02), m.glow, x, y + 0.12, z, yaw, 0, 0.33);
  return new THREE.Vector3(x + Math.sin(yaw) * 0.8, 1.1, z + Math.cos(yaw) * 0.8);
}
export const _unused = U;
