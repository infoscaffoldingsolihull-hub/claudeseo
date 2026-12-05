// TRAFFIC RUNTIME — moves agents along lane-graph paths with IDM car-following.
// Leaders come from (1) the same path and the chosen next path, (2) a world-space forward cone over a
// spatial hash (merges, lane changes, filtering motorcycles, customers on private routes), with a
// priority tie-break so two vehicles that see each other never deadlock; (3) virtual stop lines:
// signals, zebras, give-way lines, queue slots and pump stops. Vehicles never reverse into each other;
// a stuck detector reports agents that have not moved for 45 s while not legitimately waiting.
import { IDM, idmAccel, integrate, brakingDistance } from '../sim/idm.js';

const tmp = {}, tmp2 = {};
let VID = 0;
export function createSim({ rng, onEnd, heading = true } = {}) {
  const agents = [];
  const grid = new Map(); const CELL = 16;
  const key = (cx, cz) => cx * 100003 + cz;
  const sim = {
    agents, grid, extra: [], time: 0, rainFactor: 1, signals: null,
    add(o) {
      const a = { id: ++VID, path: o.path, s: o.s || 0, v: o.v ?? 0, lat: o.lat || 0, L: o.L || 4.3, W: o.W || 1.7, kind: o.kind || 'car', p: o.p || IDM[o.kind] || IDM.car, x: 0, z: 0, hx: 1, hz: 0,
        prio: o.prio ?? 1, stopS: null, stillT: 0, alive: true, nextPath: null, ctrl: o.ctrl || null, filter: 0, pull: 0, ambulance: !!o.ambulance, reverse: false, vmaxK: o.vmaxK || (0.85 + rng() * 0.25),
        waiting: '', acc: 0, brake: false, blockedT: 0, ignoreT: 0, user: o.user || null, laneChangeT: 0, gapAhead: Infinity };
      a.path.users.add(a); sim.pose(a); agents.push(a); return a;
    },
    remove(a) { a.alive = false; a.path.users.delete(a); a.nextPath?.users?.delete?.(a); const i = agents.indexOf(a); if (i >= 0) agents.splice(i, 1); },
    setPath(a, path, s = 0) { a.path.users.delete(a); a.path = path; a.s = s; a.nextPath = null; path.users.add(a); },
    pose(a) {
      a.path.at(a.s, tmp); a.hx = tmp.tx; a.hz = tmp.tz;
      // left normal of the heading (LHT: "pull left" = positive lat)
      a.x = tmp.x + tmp.tz * a.lat; a.z = tmp.z - tmp.tx * a.lat;
      if (a.reverse) { a.hx = -a.hx; a.hz = -a.hz; }
    },
    chooseNext(a) {
      const nx = a.path.next; if (!nx.length) return null;
      let tot = 0; for (const n of nx) tot += n.w * (a.ctrlAvoid?.(n.path) ? 0 : 1);
      if (tot <= 0) return nx[0].path;
      let r = rng() * tot; for (const n of nx) { const w = n.w * (a.ctrlAvoid?.(n.path) ? 0 : 1); if ((r -= w) <= 0) return n.path; }
      return nx[nx.length - 1].path;
    },
    rebuildGrid() {
      grid.clear();
      for (const a of agents.concat(sim.extra)) { const k = key(Math.floor(a.x / CELL), Math.floor(a.z / CELL)); let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(a); }
    },
    /** Agents within r of (x,z) (excluding `not`), optional filter. */
    near(x, z, r, fn) {
      const out = []; const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), d0 = Math.floor((z - r) / CELL), d1 = Math.floor((z + r) / CELL);
      for (let cx = c0; cx <= c1; cx++) for (let cz = d0; cz <= d1; cz++) { const c = grid.get(key(cx, cz)); if (c) for (const b of c) if ((b.x - x) ** 2 + (b.z - z) ** 2 < r * r && (!fn || fn(b))) out.push(b); }
      return out;
    },
    /** Is b inside a's forward cone? returns longitudinal gap or Infinity. */
    cone(a, b, range = 32) {
      const dx = b.x - a.x, dz = b.z - a.z;
      const f = dx * a.hx + dz * a.hz; if (f <= 0 || f > range) return Infinity;
      const l = Math.abs(-dx * a.hz + dz * a.hx);
      const halfW = (a.W + b.W) / 2 + (a.kind === 'moto' || b.kind === 'moto' ? 0.25 : 0.4) - (a.ambulance || b.ambulance ? 0.25 : 0);
      if (l > halfW) return Infinity;
      return f - (a.L + b.L) / 2;
    },
    /** Leader gap & speed for a (path + cone). */
    leader(a) {
      let gap = Infinity, lv = 0, who = null;
      const look = Math.max(30, a.v * 3.5 + 12);
      for (const b of a.path.users) if (b !== a && b.s > a.s && !(a.ambulance && b.pull > 0) && !b.parked) { const g = b.s - a.s - (a.L + b.L) / 2; if (g < gap && !(a.kind === 'moto' && a.filter > 0.5 && b.kind !== 'moto')) { gap = g; lv = b.v; who = b; } }
      const rem = a.path.length - a.s;
      if (rem < look) {
        if (!a.nextPath) { a.nextPath = sim.chooseNext(a); }
        if (a.nextPath) for (const b of a.nextPath.users) { if (a.ambulance && b.pull > 0) continue; const g = rem + b.s - (a.L + b.L) / 2; if (g < gap) { gap = g; lv = b.v; who = b; } }
      }
      if (a.ignoreT <= 0) for (const b of sim.near(a.x, a.z, 34)) {
        if (b === a || b === who || b.ghost) continue;
        const g = sim.cone(a, b); if (g >= gap) continue;
        // mutual sighting (converging): the lower priority (then the later id) yields
        if (sim.cone(b, a) < Infinity) { if (a.prio > b.prio || (a.prio === b.prio && a.id < b.id)) continue; }
        gap = g; lv = Math.max(0, b.v * (a.hx * b.hx + a.hz * b.hz)); who = b;
      }
      a.gapAhead = gap; a.leaderRef = who;
      return { gap, lv };
    },
    step(dt) {
      sim.time += dt;
      sim.rebuildGrid();
      for (let i = agents.length - 1; i >= 0; i--) {
        const a = agents[i]; if (!a.alive) continue;
        if (a.ignoreT > 0) a.ignoreT -= dt;
        if (a.ctrl?.pre) a.ctrl.pre(a, dt);
        if (a.parked) { a.v = 0; a.acc = 0; continue; }
        const vmax = a.path.speedAt(a.s) * a.vmaxK * sim.rainFactor * (a.pull > 0 ? 0.25 : 1);
        const { gap, lv } = sim.leader(a);
        let acc = idmAccel(a.v, gap, a.v - lv, a.p, vmax);
        // stop constraints (path stops + controller stop)
        a.waiting = '';
        const stopAt = (sAbs, why) => { const d = sAbs - a.s - a.L / 2; if (d < -0.5) return; const ac = idmAccel(a.v, Math.max(0.05, d), a.v, a.p, vmax); if (ac < acc) { acc = ac; a.waiting = why; } };
        for (const st of a.path.stops) if (st.s > a.s - 0.5 && st.s - a.s < 70 && st.test(a)) stopAt(st.s, st.kind);
        if (a.nextPath && a.path.length - a.s < 70) for (const st of a.nextPath.stops) if (st.s < 30 && st.test(a)) stopAt(a.path.length + st.s, st.kind);
        if (a.stopS !== null) stopAt(a.stopS + a.L / 2 + a.p.s0 * 0.92, 'stop'); // controller stops are exact (the clamp below catches)
        a.acc = acc; a.brake = acc < -0.6 || (a.v < 0.2 && a.waiting !== '');
        const r = integrate(a.v, acc, dt); a.v = r.v;
        let ds = r.ds;
        if (a.stopS !== null && a.s + ds > a.stopS) { ds = Math.max(0, a.stopS - a.s); if (ds < 0.01) a.v = 0; }
        a.s += ds;
        // lateral offset relaxes (lane change, pull-left, filtering)
        const latT = a.pull > 0 ? a.pull : a.kind === 'moto' && a.filter > 0.5 ? -1.75 : (a.latBias || 0);
        a.lat += (latT - a.lat) * Math.min(1, dt * (a.pull > 0 ? 1.2 : 0.7));
        // path transitions
        while (a.s >= a.path.length && a.alive) {
          const rest = a.s - a.path.length;
          const nxt = a.nextPath || sim.chooseNext(a);
          if (!nxt) { if (a.ctrl?.end) { a.s = a.path.length; a.v = 0; a.ctrl.end(a); } else { onEnd?.(a); } break; }
          sim.setPath(a, nxt, rest);
          a.ctrl?.enter?.(a, nxt);
        }
        if (!a.alive) continue;
        sim.pose(a);
        a.stillT = a.v < 0.15 ? a.stillT + dt : 0;
      }
    },
  };
  return sim;
}
export { brakingDistance };
