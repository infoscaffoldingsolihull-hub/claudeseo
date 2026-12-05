// FLORA TEXTURES — the foliage/flower atlas (alpha-tested cards) drawn with
// canvas paths, and bark PBR sets (albedo + normal + roughness) from genPBR.
import * as THREE from 'three';
import { genPBR, mkCanvas } from '../../engine/textures.js';
import { makeNoise2, clamp, lerp } from '../../engine/noise.js';
import { mulberry32 } from '../../core/rng.js';
import { ATLAS, TILE } from '../../sim/floraSpecies.js';

// ---------------------------------------------------------------- drawing helpers
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function leafPath(g, len, wid, tip = 0.5, base = 0.3) {
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(wid * base * 2, -len * 0.25, wid, -len * (1 - tip) * 0.9, 0, -len);
  g.bezierCurveTo(-wid, -len * (1 - tip) * 0.9, -wid * base * 2, -len * 0.25, 0, 0);
  g.closePath();
}
function leaf(g, x, y, ang, len, wid, col, o = {}) {
  g.save(); g.translate(x, y); g.rotate(ang);
  leafPath(g, len, wid, o.tip ?? 0.5, o.base ?? 0.3);
  const gr = g.createLinearGradient(-wid, 0, wid, 0);
  gr.addColorStop(0, col[0]); gr.addColorStop(0.5, col[1]); gr.addColorStop(1, col[2] || col[0]);
  g.fillStyle = gr; g.fill();
  if (o.rib !== false && len > 6) { g.strokeStyle = o.ribCol || 'rgba(225,240,190,0.45)'; g.lineWidth = Math.max(0.6, wid * 0.08); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.92); g.stroke(); }
  if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = Math.max(0.5, wid * 0.06); leafPath(g, len, wid, o.tip ?? 0.5, o.base ?? 0.3); g.stroke(); }
  g.restore();
}
function stem(g, pts, w, col) {
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}
const greenCols = (r, h = 95, s = 45, l = 30) => { const dl = (r() - 0.5) * 10, dh = (r() - 0.5) * 14; return [hsl(h + dh, s, l + dl - 6), hsl(h + dh - 4, s + 6, l + dl + 8), hsl(h + dh, s, l + dl - 2)]; };

/** A compound pinnate leaf (neem): rachis from (x,y) at angle with paired serrated leaflets. */
function pinnate(g, r, x, y, ang, L, lw, h = 95, s = 48, l = 30, serr = true) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const n = 7 + Math.floor(r() * 4);
  const curve = (r() - 0.5) * 0.3;
  stem(g, [[0, 0], [L * curve * 0.5, -L * 0.5], [L * curve, -L]], Math.max(1, L * 0.012), hsl(h - 20, 30, 28));
  for (let i = 0; i < n; i++) {
    const t = 0.15 + 0.85 * i / n;
    const px = L * curve * t, py = -L * t;
    const ll = L * 0.2 * (1 - t * 0.35);
    for (const sgn of [-1, 1]) leaf(g, px, py, sgn * (0.9 + r() * 0.35) + curve * 0.5, ll, ll * 0.22, greenCols(r, h, s, l), { tip: 0.55, base: 0.25, edge: serr ? 'rgba(20,40,10,0.35)' : null });
  }
  leaf(g, L * curve, -L, curve, L * 0.18, L * 0.04, greenCols(r, h, s, l), { tip: 0.55 });
  g.restore();
}
/** Bipinnate feathery leaf (gulmohar). */
function bipinnate(g, r, x, y, ang, L, h = 100, l = 36) {
  g.save(); g.translate(x, y); g.rotate(ang);
  stem(g, [[0, 0], [0, -L]], Math.max(1, L * 0.012), hsl(90, 25, 30));
  const pinnae = 9;
  for (let i = 0; i < pinnae; i++) {
    const t = 0.12 + 0.88 * i / pinnae;
    for (const sgn of [-1, 1]) {
      const pl = L * 0.32 * (1 - t * 0.4), a = sgn * (1.0 + r() * 0.2);
      g.save(); g.translate(0, -L * t); g.rotate(a);
      stem(g, [[0, 0], [0, -pl]], Math.max(0.6, L * 0.005), hsl(95, 30, 32));
      const nl = 14;
      for (let k = 0; k < nl; k++) {
        const tt = 0.08 + 0.92 * k / nl;
        const c = greenCols(r, h, 52, l);
        for (const s2 of [-1, 1]) leaf(g, 0, -pl * tt, s2 * 1.25, pl * 0.13, pl * 0.045, c, { rib: false });
      }
      g.restore();
    }
  }
  g.restore();
}
function flower5(g, x, y, R, petal, centre, o = {}) {
  g.save(); g.translate(x, y); g.rotate(o.rot || 0);
  const n = o.n || 5;
  for (let i = 0; i < n; i++) {
    g.save(); g.rotate((i / n) * Math.PI * 2);
    g.beginPath(); g.moveTo(0, 0);
    const w = R * (o.w || 0.55);
    g.bezierCurveTo(w, -R * 0.3, w * 1.1, -R * 0.9, o.notch ? w * 0.2 : 0, -R);
    if (o.notch) { g.lineTo(0, -R * 0.85); g.lineTo(-w * 0.2, -R); }
    g.bezierCurveTo(-w * 1.1, -R * 0.9, -w, -R * 0.3, 0, 0);
    const col = Array.isArray(petal) ? petal[i % petal.length] : petal;
    const gr = g.createRadialGradient(0, 0, 0, 0, -R * 0.5, R);
    gr.addColorStop(0, o.inner || col); gr.addColorStop(1, col);
    g.fillStyle = gr; g.fill();
    if (o.vein) { g.strokeStyle = o.vein; g.lineWidth = Math.max(0.5, R * 0.03); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * 0.8); g.stroke(); }
    g.restore();
  }
  if (centre) { g.fillStyle = centre; g.beginPath(); g.arc(0, 0, R * 0.16, 0, Math.PI * 2); g.fill(); }
  if (o.stamens) { g.strokeStyle = o.stamens; g.lineWidth = Math.max(0.5, R * 0.03); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, Math.cos(a) * R * 1.15, Math.sin(a) * R * 1.15); g.stroke(); } }
  g.restore();
}

// ---------------------------------------------------------------- tile painters (T = tile size px, origin top-left of tile)
const P = {};
P[TILE.neem] = (g, T, r) => { for (let i = 0; i < 9; i++) pinnate(g, r, T * (0.5 + (r() - 0.5) * 0.3), T * 0.97, (i / 8 - 0.5) * 1.9 + (r() - 0.5) * 0.25, T * (0.6 + r() * 0.3), 0, 98, 46, 27); };
P[TILE.gulLeaf] = (g, T, r) => { for (let i = 0; i < 7; i++) bipinnate(g, r, T * (0.5 + (r() - 0.5) * 0.3), T * 0.97, (i / 6 - 0.5) * 1.8, T * (0.62 + r() * 0.28)); };
P[TILE.gulFlower] = (g, T, r) => {
  for (let i = 0; i < 3; i++) bipinnate(g, r, T * 0.5, T * 0.98, (i - 1) * 0.9, T * 0.55, 100, 34);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * T * 0.36;
    const x = T * 0.5 + Math.cos(a) * d, y = T * 0.45 + Math.sin(a) * d * 0.85;
    const reds = [hsl(4 + r() * 8, 92, 47), hsl(8 + r() * 8, 95, 52), hsl(2, 88, 42)];
    flower5(g, x, y, T * (0.06 + r() * 0.025), [reds[0], reds[1], reds[2], reds[0], i % 3 ? reds[1] : 'hsl(45,85%,88%)'], null, { rot: r() * 6.28, w: 0.62, inner: hsl(0, 80, 35), stamens: 'rgba(150,20,10,0.9)' });
  }
};
P[TILE.peepal] = (g, T, r) => {
  for (let i = 0; i < 16; i++) {
    const x = T * (0.18 + r() * 0.64), y = T * (0.3 + r() * 0.62), L = T * (0.25 + r() * 0.12);
    stem(g, [[T * 0.5, T * 0.99], [x, y]], 1.2, hsl(80, 25, 35));
    leaf(g, x, y, (r() - 0.5) * 2.2, L, L * 0.52, greenCols(r, 92, 48, 30), { tip: 0.18, base: 0.85, ribCol: 'rgba(240,245,200,0.6)' });
  }
};
P[TILE.maple] = (g, T, r) => {
  for (let i = 0; i < 24; i++) {
    const x = T * (0.15 + r() * 0.7), y = T * (0.15 + r() * 0.75), R = T * (0.07 + r() * 0.04);
    const hue = r() * 14 - 4, li = 30 + r() * 14;
    g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 1.2);
    for (let k = 0; k < 7; k++) leaf(g, 0, 0, (k - 3) * 0.42, R * (k === 3 ? 1.05 : 0.85 - Math.abs(k - 3) * 0.12), R * 0.22, [hsl(hue, 85, li - 6), hsl(hue + 4, 90, li + 8), hsl(hue, 80, li)], { tip: 0.6, rib: false });
    g.restore();
  }
};
P[TILE.cherry] = (g, T, r) => {
  for (let i = 0; i < 5; i++) stem(g, [[T * 0.5, T], [T * (0.2 + r() * 0.6), T * (0.2 + r() * 0.4)]], T * 0.012, hsl(10, 35, 25));
  for (let i = 0; i < 4; i++) leaf(g, T * (0.3 + r() * 0.4), T * (0.6 + r() * 0.3), (r() - 0.5) * 2, T * 0.16, T * 0.05, greenCols(r, 100, 40, 34));
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * T * 0.4;
    const pink = hsl(340 + r() * 15, 70 + r() * 20, 82 + r() * 10);
    flower5(g, T * 0.5 + Math.cos(a) * d, T * 0.45 + Math.sin(a) * d, T * (0.045 + r() * 0.02), pink, hsl(330, 60, 55), { rot: r() * 6.28, notch: true, w: 0.6, inner: hsl(335, 70, 70) });
  }
};
P[TILE.kachnar] = (g, T, r) => {
  for (let i = 0; i < 9; i++) { // bilobed "camel-foot" leaves
    const x = T * (0.2 + r() * 0.6), y = T * (0.45 + r() * 0.45), L = T * 0.16;
    g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 1.6);
    for (const s of [-1, 1]) leaf(g, 0, 0, s * 0.32, L, L * 0.45, greenCols(r, 92, 40, 32), { tip: 0.3, base: 0.8 });
    g.restore();
  }
  for (let i = 0; i < 14; i++) {
    const x = T * (0.18 + r() * 0.64), y = T * (0.12 + r() * 0.6);
    flower5(g, x, y, T * (0.075 + r() * 0.03), [hsl(318, 55, 72), hsl(310, 50, 78), hsl(320, 60, 70), hsl(315, 45, 80), hsl(300, 60, 45)], null, { rot: r() * 6.28, w: 0.7, vein: 'rgba(130,40,110,0.55)', stamens: 'rgba(240,230,240,0.9)' });
  }
};
P[TILE.semal] = (g, T, r) => {
  const tw = [];
  for (let i = 0; i < 6; i++) { const ex = T * (0.1 + r() * 0.8), ey = T * (0.08 + r() * 0.4); tw.push([ex, ey]); stem(g, [[T * 0.5, T], [T * 0.5 + (ex - T * 0.5) * 0.4, T * 0.7], [ex, ey]], T * 0.018, hsl(25, 18, 30)); }
  for (const [x, y] of tw) for (let k = 0; k < 2; k++) {
    const fx = x + (r() - 0.5) * T * 0.12, fy = y + r() * T * 0.2;
    flower5(g, fx, fy, T * (0.08 + r() * 0.03), [hsl(2, 85, 42), hsl(6, 90, 48), hsl(0, 80, 38)], hsl(40, 70, 40), { rot: r() * 6.28, w: 0.75, inner: hsl(355, 80, 30), stamens: 'rgba(250,220,120,0.9)' });
  }
};
P[TILE.whiteFl] = (g, T, r) => {
  for (let i = 0; i < 4; i++) pinnate(g, r, T * 0.5, T, (i - 1.5) * 0.6, T * 0.55, 0, 100, 40, 30, false);
  for (let i = 0; i < 26; i++) { // long white tubular flowers hanging in clusters
    const x = T * (0.2 + r() * 0.6), y = T * (0.12 + r() * 0.45), a = (r() - 0.5) * 1.2;
    g.save(); g.translate(x, y); g.rotate(a);
    g.strokeStyle = 'rgba(250,250,240,1)'; g.lineWidth = T * 0.012; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, T * 0.09); g.stroke();
    flower5(g, 0, T * 0.09, T * 0.03, 'hsl(55,40%,96%)', 'hsl(50,60%,80%)', { w: 0.7, rot: r() });
    g.restore();
  }
};
P[TILE.smallLeaf] = (g, T, r) => {
  for (let i = 0; i < 6; i++) {
    const ex = T * (0.12 + r() * 0.76), ey = T * (0.06 + r() * 0.35);
    stem(g, [[T * 0.5, T], [ex, ey]], T * 0.008, hsl(30, 25, 30));
    for (let k = 0; k < 16; k++) { const t = 0.15 + 0.85 * k / 16; const x = lerp(T * 0.5, ex, t), y = lerp(T, ey, t); leaf(g, x, y, (k % 2 ? 1 : -1) * (0.8 + r() * 0.5) + Math.atan2(ex - T * 0.5, T - ey) * 0.5, T * (0.07 + r() * 0.03), T * 0.03, greenCols(r, 92, 40, 33), { tip: 0.4, rib: false }); }
  }
};
P[TILE.palm] = (g, T, r) => {
  // rachis up the middle, leaflets to both edges (tile axis = frond axis, u across)
  stem(g, [[T * 0.5, T], [T * 0.5, 0]], T * 0.02, hsl(60, 20, 45));
  for (let i = 0; i < 34; i++) {
    const t = i / 34, y = T * (1 - t * 0.98);
    const ln = T * 0.5 * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.1)));
    for (const s of [-1, 1]) {
      g.save(); g.translate(T * 0.5, y); g.rotate(s * (1.05 + r() * 0.12));
      leaf(g, 0, 0, 0, ln, T * 0.018, [hsl(85, 22, 34), hsl(80, 28, 46), hsl(85, 22, 38)], { tip: 0.7, base: 0.2, rib: false });
      g.restore();
    }
  }
};
P[TILE.bamboo] = (g, T, r) => {
  for (let i = 0; i < 7; i++) {
    const ex = T * (0.12 + r() * 0.76), ey = T * (0.1 + r() * 0.3);
    stem(g, [[T * 0.5, T], [ex, ey]], T * 0.007, hsl(70, 35, 35));
    for (let k = 0; k < 5; k++) { const t = 0.4 + 0.6 * k / 5; leaf(g, lerp(T * 0.5, ex, t), lerp(T, ey, t), (r() - 0.5) * 2.4, T * (0.22 + r() * 0.08), T * 0.035, greenCols(r, 88, 45, 36), { tip: 0.7, base: 0.2 }); }
  }
};
P[TILE.bougain] = (g, T, r) => {
  for (let i = 0; i < 10; i++) leaf(g, T * (0.1 + r() * 0.8), T * (0.3 + r() * 0.65), (r() - 0.5) * 3, T * 0.13, T * 0.06, greenCols(r, 100, 42, 28), { tip: 0.35 });
  for (let i = 0; i < 34; i++) {
    const x = T * (0.12 + r() * 0.76), y = T * (0.1 + r() * 0.75);
    g.save(); g.translate(x, y); g.rotate(r() * 6.28);
    for (let k = 0; k < 3; k++) leaf(g, 0, 0, k * 2.09, T * 0.075, T * 0.05, [hsl(318 + r() * 10, 78, 44), hsl(322, 85, 58), hsl(318, 78, 48)], { tip: 0.4, base: 0.6, ribCol: 'rgba(255,190,230,0.4)' });
    g.fillStyle = 'hsl(50,60%,92%)'; g.beginPath(); g.arc(0, 0, T * 0.008, 0, 6.28); g.fill();
    g.restore();
  }
};
P[TILE.marigold] = (g, T, r) => {
  for (let i = 0; i < 12; i++) pinnate(g, r, T * (0.2 + r() * 0.6), T, (r() - 0.5) * 1.6, T * 0.35, 0, 105, 40, 30, true);
  for (let i = 0; i < 9; i++) {
    const x = T * (0.18 + r() * 0.64), y = T * (0.12 + r() * 0.5), R = T * (0.07 + r() * 0.025);
    const h = r() < 0.6 ? 30 + r() * 6 : 45;
    for (let k = 0; k < 4; k++) { // ruffled pompom
      const rr = R * (1 - k * 0.22);
      for (let p = 0; p < 18; p++) { const a = p / 18 * 6.28 + k; g.fillStyle = hsl(h + k * 2, 95, 48 + k * 5 + r() * 6); g.beginPath(); g.ellipse(x + Math.cos(a) * rr * 0.6, y + Math.sin(a) * rr * 0.6, rr * 0.42, rr * 0.25, a, 0, 6.28); g.fill(); }
    }
  }
};
P[TILE.rose] = (g, T, r) => {
  for (let i = 0; i < 16; i++) leaf(g, T * (0.12 + r() * 0.76), T * (0.35 + r() * 0.6), (r() - 0.5) * 3, T * 0.12, T * 0.06, greenCols(r, 110, 38, 24), { tip: 0.45, edge: 'rgba(10,30,10,0.4)' });
  for (let i = 0; i < 6; i++) {
    const x = T * (0.2 + r() * 0.6), y = T * (0.15 + r() * 0.5), R = T * (0.07 + r() * 0.02);
    const h = r() < 0.6 ? 352 : 335, s = 75, l0 = r() < 0.6 ? 38 : 62;
    for (let k = 0; k < 9; k++) { const a = k * 2.4, rr = R * (1 - k * 0.09); g.fillStyle = hsl(h, s, l0 - k * 2 + (k % 2) * 6); g.beginPath(); g.ellipse(x + Math.cos(a) * rr * 0.25, y + Math.sin(a) * rr * 0.25, rr, rr * 0.75, a, 0, 6.28); g.fill(); g.strokeStyle = hsl(h, s, l0 - 15, 0.5); g.lineWidth = 1; g.stroke(); }
  }
};
P[TILE.jasmine] = (g, T, r) => {
  for (let i = 0; i < 22; i++) leaf(g, T * (0.1 + r() * 0.8), T * (0.2 + r() * 0.75), (r() - 0.5) * 3, T * 0.12, T * 0.055, greenCols(r, 105, 50, 26), { tip: 0.45, ribCol: 'rgba(200,240,180,0.5)' });
  for (let i = 0; i < 20; i++) flower5(g, T * (0.12 + r() * 0.76), T * (0.1 + r() * 0.6), T * (0.035 + r() * 0.015), 'hsl(60,30%,97%)', 'hsl(55,60%,80%)', { n: 6 + Math.floor(r() * 3), w: 0.45, rot: r() * 6 });
};
const barkTile = (g, T, r, base, dark) => {
  g.fillStyle = base; g.fillRect(0, 0, T, T);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? dark : 'rgba(255,255,255,0.07)'; g.fillRect(r() * T, r() * T, T * 0.01 + r() * 3, T * (0.05 + r() * 0.15)); }
};
P[TILE.barkGrey] = (g, T, r) => barkTile(g, T, r, 'rgb(112,104,94)', 'rgba(40,34,28,0.35)');
P[TILE.barkBrown] = (g, T, r) => barkTile(g, T, r, 'rgb(92,72,58)', 'rgba(30,20,14,0.4)');
P[TILE.banyan] = (g, T, r) => {
  for (let i = 0; i < 14; i++) {
    const x = T * (0.15 + r() * 0.7), y = T * (0.35 + r() * 0.6), L = T * (0.24 + r() * 0.1);
    stem(g, [[T * 0.5, T], [x, y]], 1.5, hsl(60, 20, 32));
    leaf(g, x, y, (r() - 0.5) * 2.4, L, L * 0.34, greenCols(r, 100, 42, 24), { tip: 0.35, base: 0.55, ribCol: 'rgba(225,235,180,0.65)' });
  }
};
P[TILE.wildflower] = (g, T, r) => {
  for (let i = 0; i < 9; i++) {
    const x = T * (0.1 + r() * 0.8), y = T * (0.1 + r() * 0.35);
    stem(g, [[x + (r() - 0.5) * T * 0.1, T], [x, y]], T * 0.008, hsl(95, 35, 32));
    leaf(g, x, T * 0.85, (r() - 0.5) * 1.5, T * 0.12, T * 0.025, greenCols(r, 95, 40, 32));
    const kind = r();
    if (kind < 0.4) flower5(g, x, y, T * 0.05, 'hsl(55,25%,96%)', 'hsl(45,90%,55%)', { n: 11, w: 0.28, rot: r() });
    else if (kind < 0.7) flower5(g, x, y, T * 0.045, hsl(48, 95, 58), hsl(35, 90, 40), { n: 6, w: 0.5, rot: r() });
    else flower5(g, x, y, T * 0.04, hsl(270 + r() * 20, 55, 62), hsl(50, 80, 70), { n: 5, w: 0.55, rot: r() });
  }
};
const petals = (g, T, r, h, s, l) => { for (let i = 0; i < 120; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * T * 0.48; g.save(); g.translate(T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d); g.rotate(r() * 6.28); g.fillStyle = hsl(h + (r() - 0.5) * 12, s, l + (r() - 0.5) * 16, 1); g.beginPath(); g.ellipse(0, 0, T * 0.018, T * 0.011, 0, 0, 6.28); g.fill(); g.restore(); } };
P[TILE.petalRed] = (g, T, r) => petals(g, T, r, 4, 85, 45);
P[TILE.petalPink] = (g, T, r) => petals(g, T, r, 340, 70, 86);
P[TILE.hedge] = (g, T, r) => {
  g.fillStyle = 'rgb(40,62,22)'; g.fillRect(0, 0, T, T);
  for (let i = 0; i < 900; i++) leaf(g, r() * T, r() * T, r() * 6.28, T * (0.05 + r() * 0.03), T * 0.022, greenCols(r, 80 + r() * 15, 55, 34 + r() * 8), { tip: 0.4, rib: false });
};
P[TILE.croton] = (g, T, r) => {
  for (let i = 0; i < 18; i++) {
    const x = T * (0.15 + r() * 0.7), y = T * (0.3 + r() * 0.65), L = T * (0.22 + r() * 0.08);
    const k = r();
    const c = k < 0.33 ? [hsl(40, 85, 45), hsl(48, 90, 58), hsl(30, 80, 45)] : k < 0.66 ? [hsl(8, 75, 40), hsl(25, 85, 52), hsl(355, 70, 35)] : greenCols(r, 100, 45, 24);
    leaf(g, x, y, (r() - 0.5) * 2.6, L, L * 0.2, c, { tip: 0.5, ribCol: 'rgba(255,230,90,0.85)' });
  }
};

P[TILE.amaltasLeaf] = (g, T, r) => { // pinnate leaves with 4-8 pairs of large glossy oval leaflets
  for (let i = 0; i < 6; i++) {
    g.save(); g.translate(T * (0.5 + (r() - 0.5) * 0.3), T * 0.97); g.rotate((i / 5 - 0.5) * 1.8 + (r() - 0.5) * 0.2);
    const L = T * (0.62 + r() * 0.28); stem(g, [[0, 0], [0, -L]], Math.max(1, L * 0.012), hsl(80, 25, 30));
    for (let k = 0; k < 5; k++) { const t = 0.2 + 0.8 * k / 5; for (const sg of [-1, 1]) leaf(g, 0, -L * t, sg * (1.05 + r() * 0.2), L * 0.2, L * 0.075, greenCols(r, 88, 52, 31), { tip: 0.45, base: 0.45, ribCol: 'rgba(230,245,190,0.5)' }); }
    leaf(g, 0, -L, 0, L * 0.18, L * 0.07, greenCols(r, 88, 52, 31), { tip: 0.45 });
    g.restore();
  }
};
P[TILE.amaltasFl] = (g, T, r) => { // pendulous racemes of yellow five-petal flowers
  for (let i = 0; i < 2; i++) leaf(g, T * (0.3 + r() * 0.4), T * 0.3, (r() - 0.5) * 1.4, T * 0.2, T * 0.07, greenCols(r, 88, 50, 32));
  for (let k = 0; k < 7; k++) {
    const x0 = T * (0.12 + k * 0.12 + (r() - 0.5) * 0.05), y0 = T * (0.04 + r() * 0.08), L = T * (0.55 + r() * 0.35);
    stem(g, [[x0, y0], [x0 + (r() - 0.5) * T * 0.04, y0 + L]], Math.max(1, T * 0.005), hsl(70, 40, 35));
    for (let j = 0; j < 14; j++) {
      const t = j / 14, R = T * (0.026 + 0.018 * (1 - t));
      const x = x0 + (r() - 0.5) * T * 0.05, y = y0 + L * (0.04 + t * 0.94);
      flower5(g, x, y, R, [hsl(48 + r() * 6, 95, 55 + t * 10), hsl(52, 98, 62), hsl(45, 92, 50)], hsl(40, 90, 40), { rot: r() * 6.28, w: 0.62, stamens: 'rgba(160,110,20,0.9)' });
    }
  }
};
P[TILE.petalYellow] = (g, T, r) => petals(g, T, r, 50, 95, 58);

/**
 * Draw the atlas into an RGBA DataTexture (sRGB, mipmapped). Transparent texels
 * carry their tile's mean leaf colour so mip levels do not halo dark.
 */
export function buildAtlas(tilePx = 512, seed = 5) {
  const { COLS, ROWS } = ATLAS;
  const W = COLS * tilePx, H = ROWS * tilePx;
  const cv = mkCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, W, H);
  for (let t = 0; t < COLS * ROWS; t++) {
    const col = t % COLS, row = Math.floor(t / COLS);
    g.save(); g.translate(col * tilePx, row * tilePx);
    g.beginPath(); g.rect(0, 0, tilePx, tilePx); g.clip();
    const pad = tilePx * 0.03; g.translate(pad, pad); g.scale((tilePx - 2 * pad) / tilePx, (tilePx - 2 * pad) / tilePx);
    P[t]?.(g, tilePx, mulberry32(seed * 131 + t * 977));
    g.restore();
  }
  const img = g.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 4);
  for (let t = 0; t < COLS * ROWS; t++) {
    const cx = (t % COLS) * tilePx, cy = Math.floor(t / COLS) * tilePx;
    let sr = 0, sg = 0, sb = 0, n = 0;
    for (let y = cy; y < cy + tilePx; y += 2) for (let x = cx; x < cx + tilePx; x += 2) { const i = (y * W + x) * 4; if (img[i + 3] > 128) { sr += img[i]; sg += img[i + 1]; sb += img[i + 2]; n++; } }
    const m = n ? [sr / n, sg / n, sb / n] : [60, 80, 40];
    for (let y = cy; y < cy + tilePx; y++) for (let x = cx; x < cx + tilePx; x++) {
      const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4; // flip rows: v = 0 at the bottom
      const a = img[i + 3];
      if (a < 100) { out[o] = m[0]; out[o + 1] = m[1]; out[o + 2] = m[2]; out[o + 3] = a; }
      else { out[o] = img[i]; out[o + 1] = img[i + 1]; out[o + 2] = img[i + 2]; out[o + 3] = a; }
    }
  }
  const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4; tex.flipY = false; tex.needsUpdate = true;
  tex.userData.size = [W, H];
  return tex;
}

/** Bark PBR sets keyed by species bark id (1 m x 1 m tiles, u around the stem). */
export function barkSet(id) {
  const n = makeNoise2(300 + id.length * 17 + id.charCodeAt(0));
  const S = 256;
  const F = {
    neem: (u, v) => { const r = n.fbm(u * 7, v * 1.6, 4, 7, 2); const f = Math.abs(r); const fis = clamp(1 - f / 0.12); const c = 92 - fis * 50 + n.noise(u * 60, v * 60, 60, 60) * 8; return [c, c * 0.93, c * 0.84, 1 - fis * 0.9, 0.92, 0]; },
    gulmohar: (u, v) => { const w = Math.sin(v * 60 + n.noise(u * 4, v * 4, 4, 4) * 4) * 0.5 + 0.5; const lich = clamp((n.fbm(u * 5, v * 5, 4, 5, 5) - 0.25) * 4); const c = 128 + w * 10; return [lerp(c, 150, lich), lerp(c * 0.95, 156, lich), lerp(c * 0.88, 130, lich), 0.5 + w * 0.15 + lich * 0.1, 0.78, 0]; },
    cherry: (u, v) => { const len = Math.abs(n.noise(u * 3, v * 22, 3, 22)) < 0.06 && (n.noise(u * 9, v * 9, 9, 9) > 0); const c = 86 + n.fbm(u * 6, v * 6, 3, 6, 6) * 12; return len ? [150, 120, 100, 0.25, 0.8, 0] : [c * 1.15, c * 0.66, c * 0.56, 0.6, 0.45, 0]; },
    semal: (u, v) => { const cell = n.noise(u * 16, v * 16, 16, 16); const pr = clamp((cell - 0.55) * 6); const c = 120 + n.fbm(u * 4, v * 3, 4, 4, 3) * 14; return [c - pr * 30, c * 0.96 - pr * 34, c * 0.9 - pr * 38, 0.4 + pr * 0.6, 0.85, 0]; },
    peepal: (u, v) => { const m = n.fbm(u * 4, v * 2.5, 5, 4, 5) * 0.5 + 0.5; const c = 108 + m * 40; return [c, c * 0.98, c * 0.93, 0.4 + m * 0.2, 0.75, 0]; },
    maple: (u, v) => { const st = Math.abs(n.noise(u * 14, v * 1.2, 14, 2)); const c = 100 + n.fbm(u * 5, v * 5, 3, 5, 5) * 14 - (st < 0.05 ? 25 : 0); return [c, c * 0.9, c * 0.8, st < 0.05 ? 0.2 : 0.6, 0.8, 0]; },
    generic: (u, v) => { const r = Math.abs(n.fbm(u * 10, v * 2.5, 4, 10, 3)); const c = 100 - clamp(1 - r / 0.1) * 40 + n.noise(u * 80, v * 80, 80, 80) * 10; return [c, c * 0.9, c * 0.8, clamp(r * 4), 0.9, 0]; },
    palm: (u, v) => {
      const a = u * 6 + v * 6, b = u * 6 - v * 6; const fa = a - Math.floor(a), fb = b - Math.floor(b);
      const edge = Math.min(fa, 1 - fa, fb, 1 - fb); const ridge = clamp(edge * 6);
      const c = 70 + ridge * 55 + n.noise(u * 40, v * 40, 40, 40) * 10;
      return [c * 1.05, c * 0.88, c * 0.65, ridge, 0.9, 0];
    },
    bamboo: (u, v) => { const node = Math.exp(-Math.pow((v - 0.03) / 0.02, 2)) + Math.exp(-Math.pow((v - 1.03) / 0.02, 2)); const st = n.noise(u * 30, v * 2, 30, 2) * 0.5 + 0.5; const c = [92 + st * 16, 128 + st * 18, 52]; return [c[0] + node * 40, c[1] + node * 10, c[2] + node * 10, 0.5 + node * 0.4, 0.35 + node * 0.3, 0]; },
  };
  const set = genPBR(`flora-bark-${id}`, S, F[id] || F.generic, { normalStrength: id === 'neem' ? 4 : 2.5 });
  return set;
}
