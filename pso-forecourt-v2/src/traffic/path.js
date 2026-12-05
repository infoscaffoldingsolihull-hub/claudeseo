// Polyline paths with arc-length parameterisation (no THREE). Used by road lanes and site routes.
export function chaikin(pts, iters = 2, keepEnds = true) {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    const o = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      o.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    o.push(p[p.length - 1]); p = keepEnds ? o : o.slice(1, -1);
  }
  return p;
}
let PID = 0;
/** createPath(points, {name, vmax, smooth}) -> path. vmax: number or (s)=>number. */
export function createPath(points, o = {}) {
  const pts = o.smooth ? chaikin(dedupe(points), o.smooth) : dedupe(points);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = cum[cum.length - 1];
  const path = {
    id: ++PID, name: o.name || 'path' + PID, pts, cum, length, next: [], stops: [], users: new Set(), vmax: o.vmax ?? 13.9, prio: o.prio ?? 1, group: null, lane: 0, kind: o.kind || 'road',
    /** Sample at arc length s: writes {x,z,tx,tz} into out. */
    at(s, out = {}) {
      s = Math.max(0, Math.min(length, s));
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
      const seg = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / seg;
      const [ax, az] = pts[lo], [bx, bz] = pts[hi];
      out.x = ax + (bx - ax) * t; out.z = az + (bz - az) * t;
      const l = Math.hypot(bx - ax, bz - az) || 1; out.tx = (bx - ax) / l; out.tz = (bz - az) / l;
      return out;
    },
    /** Arc length of the closest point to (x,z). */
    project(x, z) {
      let best = 1e18, bs = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); const px = ax + dx * t, pz = az + dz * t; const d = (px - x) ** 2 + (pz - z) ** 2;
        if (d < best) { best = d; bs = cum[i] + Math.sqrt(L2) * t; }
      }
      return bs;
    },
    speedAt(s) { return typeof path.vmax === 'function' ? path.vmax(s) : path.vmax; },
  };
  return path;
}
function dedupe(p) { const o = [p[0]]; for (let i = 1; i < p.length; i++) if (Math.hypot(p[i][0] - o[o.length - 1][0], p[i][1] - o[o.length - 1][1]) > 0.05) o.push(p[i]); return o; }
export function arc(cx, cz, r, a0, a1, n = 12) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return o; }
