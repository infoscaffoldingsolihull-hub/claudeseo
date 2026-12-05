// CROWD STEERING (pure). Agents follow polyline paths at a preferred speed and keep personal space
// with a simple reciprocal separation (RVO-lite): each agent takes half the avoidance, speed is
// reduced rather than letting agents overlap. Positions are {x,z}; no THREE.
export function createAgent(o) { return { x: o.x, z: o.z, vx: 0, vz: 0, r: o.r || 0.3, speed: o.speed || 1.3, path: o.path || [], i: 0, wait: 0, done: !o.path?.length, yaw: 0, v: 0, id: o.id }; }
export function setPath(a, path) { a.path = path; a.i = 0; a.done = !path.length; }
/** Advance all agents by dt. blocked(x,z) optional: returns true where agents may not step (e.g. driving lanes). */
export function stepCrowd(agents, dt, { blocked = null, cell = 2 } = {}) {
  const grid = new Map();
  const key = (x, z) => ((Math.floor(x / cell) * 73856093) ^ (Math.floor(z / cell) * 19349663));
  for (const a of agents) { const k = key(a.x, a.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(a); }
  for (const a of agents) {
    if (a.done || a.wait > 0) { a.wait = Math.max(0, a.wait - dt); a.v = 0; continue; }
    const tgt = a.path[a.i];
    let dx = tgt[0] - a.x, dz = tgt[1] - a.z; const d = Math.hypot(dx, dz);
    if (d < 0.35) { a.i++; if (a.i >= a.path.length) { a.done = true; a.v = 0; } continue; }
    dx /= d; dz /= d;
    // separation from neighbours in front
    let sx = 0, sz = 0, slow = 1;
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const list = grid.get(key(a.x + gx * cell, a.z + gz * cell)); if (!list) continue;
      for (const b of list) {
        if (b === a) continue;
        const ox = b.x - a.x, oz = b.z - a.z, od = Math.hypot(ox, oz), R = a.r + b.r + 0.25;
        if (od < 1e-4 || od > R * 2.2) continue;
        const ahead = (ox * dx + oz * dz) / od;
        if (od < R * 2.2) { const k = (R * 2.2 - od) / (R * 2.2); sx -= ox / od * k * 0.9; sz -= oz / od * k * 0.9; }
        if (ahead > 0.3 && od < R * 3) { const k = (R * 3 - od) / (R * 3); sx += dz * k * 1.2; sz += -dx * k * 1.2; } // keep left when passing
        if (ahead > 0.7 && od < R * 1.1) slow = Math.min(slow, Math.max(0.2, (od - R * 0.8) / (R * 0.3)));
      }
    }
    let mx = dx + sx, mz = dz + sz; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const v = Math.min(a.speed, d / Math.max(dt, 1e-3)) * slow;
    let nx = a.x + mx * v * dt, nz = a.z + mz * v * dt;
    if (blocked && blocked(nx, nz)) { nx = a.x + dx * v * dt; nz = a.z + dz * v * dt; }
    a.vx = (nx - a.x) / dt; a.vz = (nz - a.z) / dt; a.v = Math.hypot(a.vx, a.vz);
    a.x = nx; a.z = nz;
    if (a.v > 0.05) a.yaw = Math.atan2(a.vx, a.vz);
  }
  return agents;
}
