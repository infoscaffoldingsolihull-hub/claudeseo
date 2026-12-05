// INTELLIGENT DRIVER MODEL (Treiber, Hennecke & Helbing 2000). Pure: no THREE, no DOM.
// a = a_max * [ 1 - (v/v0)^delta - (s*(v, dv)/s)^2 ],  s* = s0 + max(0, v*T + v*dv / (2*sqrt(a_max*b)))
// v: own speed (m/s); gap: bumper-to-bumper distance to the leader (m, Infinity if none); dv = v - vLeader (closing speed).
export const IDM = {
  car: { v0: 13.9, T: 1.4, a: 1.3, b: 2.2, s0: 2.2, delta: 4 },
  moto: { v0: 13.0, T: 1.0, a: 1.8, b: 2.8, s0: 1.4, delta: 4 },
  three: { v0: 10.5, T: 1.3, a: 1.1, b: 2.2, s0: 1.8, delta: 4 },
  bus: { v0: 11.5, T: 1.7, a: 0.8, b: 1.8, s0: 3.0, delta: 4 },
  truck: { v0: 11.0, T: 1.8, a: 0.7, b: 1.7, s0: 3.0, delta: 4 },
  cycle: { v0: 4.5, T: 1.2, a: 0.8, b: 2.0, s0: 1.2, delta: 4 },
  cart: { v0: 2.2, T: 1.5, a: 0.4, b: 1.5, s0: 2.0, delta: 4 },
  site: { v0: 4.2, T: 1.2, a: 1.0, b: 2.0, s0: 1.6, delta: 4 }, // inside the forecourt (walking-pace safety)
};
export const B_MAX = 8; // physical emergency deceleration cap (m/s^2)

export function desiredGap(v, dv, p) {
  return p.s0 + Math.max(0, v * p.T + (v * dv) / (2 * Math.sqrt(p.a * p.b)));
}
/** IDM acceleration. v0 may be overridden (speed limits, rain, curves). */
export function idmAccel(v, gap, dv, p, v0 = p.v0) {
  const free = 1 - Math.pow(Math.max(0, v) / Math.max(0.1, v0), p.delta);
  if (!(gap < Infinity)) return p.a * free;
  const s = Math.max(0.05, gap);
  const ss = desiredGap(v, dv, p);
  return Math.max(-B_MAX, p.a * (free - (ss / s) * (ss / s)));
}
/** Ballistic update that never reverses and never overshoots a stop: returns {v, ds}. */
export function integrate(v, acc, dt) {
  let nv = v + acc * dt;
  if (nv < 0) { const t = v / Math.max(1e-6, -acc); return { v: 0, ds: Math.max(0, v * t / 2) }; }
  return { v: nv, ds: (v + nv) / 2 * dt };
}
/** Stop-line treated as a standing leader at distance d (with zero length). */
export const stopAccel = (v, d, p, v0) => idmAccel(v, d, v, { ...p, s0: 0.5 }, v0);
/** Comfortable stopping distance — used to decide whether an amber light / zebra can still be stopped for. */
export const brakingDistance = (v, p) => (v * v) / (2 * p.b);
