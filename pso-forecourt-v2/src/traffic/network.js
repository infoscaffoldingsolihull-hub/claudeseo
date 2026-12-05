// ROAD NETWORK — lane graph for the district (left-hand traffic). Built from plan.js ROAD.
//  * Main dual carriageway: 3 westbound lanes (south) and 3 eastbound lanes (north), median between.
//  * Signalised T-junction at x = -150 with a side street to the north (signal phases A main / B side+peds).
//  * Side street at x = +150 north to the "Mehran Chowk" roundabout (R = 10 m, clockwise as in LHT), arms N/E/W.
//  * Zebra crossings: 'z-mid' just west of the OUT gate (ground.js paints it) and 'z-junction' (signal phase B).
// All z values derive from ROAD (FN = the north footpath's back edge); x values are district positions.
import { ROAD, GATES } from '../site/plan.js';
import { createPath, arc } from './path.js';

const FN = ROAD.footNorth.z0; // -74: side streets start here and run north (-z)
export const JUNCTION = { x: -150, sideNB: -151.75, sideSB: -148.25, stopWB: -129, stopEB: -160, stopSide: FN - 2, zebra: { x0: -136, x1: -132 } };
export const CHOWK = { x: 150, z: FN - 45, R: 10, island: 6.2, armNB: 148.25, armSB: 151.75 };
export const ZEBRAS = [
  { id: 'z-mid', x0: GATES.out.x0 - 18, x1: GATES.out.x0 - 14, z0: ROAD.north.z0, z1: ROAD.south.z1, signal: false },
  { id: 'z-junction', x0: JUNCTION.zebra.x0, x1: JUNCTION.zebra.x1, z0: ROAD.north.z0, z1: ROAD.south.z1, signal: true },
];
export const X0 = ROAD.x0 + 2, X1 = ROAD.x1 - 2;

export function buildNetwork() {
  const paths = [], entries = [];
  const P = (pts, o) => { const p = createPath(pts, o); paths.push(p); return p; };
  const link = (a, ...b) => { a.next.push(...b.map((p) => ({ path: p, w: 1 }))); };
  // westbound lanes (straight, s = X1 - x)
  const WB = ROAD.south.lanes.map((z, k) => { const p = P([[X1, z], [X0, z]], { name: `WB${k}`, vmax: 13.9 - k * -0.8 }); p.group = 'WB'; p.lane = k; entries.push({ path: p, w: k === 0 ? 1.2 : 1, side: 'WB' }); return p; });
  // eastbound lane 0 is split for the junction/chowk turns; lanes 1,2 straight
  const ez = ROAD.north.lanes;
  const EB0 = [[X0, -158], [-158, -140], [-140, 144], [144, 160], [160, X1]].map(([a, b], i) => { const p = P([[a, ez[0]], [b, ez[0]]], { name: `EB0${'abcde'[i]}`, vmax: 13.9 }); p.group = 'EB0'; p.lane = 0; return p; });
  for (let i = 0; i < EB0.length - 1; i++) link(EB0[i], EB0[i + 1]);
  entries.push({ path: EB0[0], w: 1.2, side: 'EB' });
  const EB = [EB0, ...ez.slice(1).map((z, k) => { const p = P([[X0, z], [X1, z]], { name: `EB${k + 1}`, vmax: 14.7 }); p.group = 'EB'; p.lane = k + 1; entries.push({ path: p, w: 1, side: 'EB' }); return [p]; })];
  // junction side street (north of the road)
  const sideN = P([[-158, ez[0]], [-155, ez[0] - 0.4], [-152.6, ez[0] - 2.2], [JUNCTION.sideNB, FN - 1], [JUNCTION.sideNB, FN - 105]], { name: 'J-north-out', vmax: (s) => (s < 12 ? 6 : 9.5), smooth: 2 });
  const sideS = P([[JUNCTION.sideSB, FN - 105], [JUNCTION.sideSB, FN - 3], [-147.5, FN + 1], [-144.5, ez[0] + 0.2], [-140, ez[0]]], { name: 'J-north-in', vmax: (s) => (s > 95 ? 6 : 9.5), smooth: 2, prio: 0 });
  link(EB0[0], EB0[1], sideN); EB0[0].next[1].w = 0.25;
  link(sideS, EB0[2]);
  entries.push({ path: sideS, w: 0.35, side: 'J' });
  // ---- chowk
  const C = CHOWK, d = 0.26;
  const arms = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // N, E, S, W (clockwise = increasing angle)
  const far = { [-Math.PI / 2]: 60, 0: 85, [Math.PI / 2]: 0, [Math.PI]: 48 };
  const ring = (a0, a1, name) => P(arc(C.x, C.z, C.R, a0, a1, Math.max(3, Math.round((a1 - a0) * 8))), { name, vmax: 6.5, prio: 2, kind: 'ring' });
  const Q = [], PS = [], IN = [], OUT = [];
  arms.forEach((phi, k) => {
    const nphi = arms[(k + 1) % 4] + (k === 3 ? Math.PI * 2 : 0);
    Q[k] = ring(phi + d, nphi - d, `ring-Q${k}`);
    PS[k] = ring(phi - d, phi + d, `ring-P${k}`);
    const ux = Math.cos(phi), uz = Math.sin(phi);
    const li = [-uz, ux], lo = [uz, -ux];
    const E = [C.x + C.R * Math.cos(phi + d), C.z + C.R * Math.sin(phi + d)], X = [C.x + C.R * Math.cos(phi - d), C.z + C.R * Math.sin(phi - d)];
    const near = C.R + 7;
    if (phi === Math.PI / 2) { // south arm = side street to the main road
      IN[k] = P([[144, ez[0]], [146.6, ez[0] - 0.5], [C.armNB, ez[0] - 3.5], [C.armNB, C.z + near], [E[0] - 0.2, E[1] + 2.5], E], { name: 'chowk-S-in', vmax: (s) => (s < 10 ? 6 : 8), smooth: 2, prio: 0 });
      OUT[k] = P([X, [X[0] + 0.2, X[1] + 2.5], [C.armSB, C.z + near], [C.armSB, FN - 1.5], [152.8, ez[0] - 2], [156, ez[0]], [160, ez[0]]], { name: 'chowk-S-out', vmax: 8, smooth: 2, prio: 0 });
      link(EB0[2], EB0[3], IN[k]); EB0[2].next[1].w = 0.3;
      link(OUT[k], EB0[4]);
    } else {
      const L = far[phi];
      const inStart = [C.x + ux * (C.R + L) + li[0] * 1.75, C.z + uz * (C.R + L) + li[1] * 1.75];
      const inNear = [C.x + ux * near + li[0] * 1.75, C.z + uz * near + li[1] * 1.75];
      IN[k] = P([inStart, inNear, E], { name: `chowk-${'NESW'[k]}-in`, vmax: 8, smooth: 2, prio: 0 });
      OUT[k] = P([X, [C.x + ux * near + lo[0] * 1.75, C.z + uz * near + lo[1] * 1.75], [C.x + ux * (C.R + L) + lo[0] * 1.75, C.z + uz * (C.R + L) + lo[1] * 1.75]], { name: `chowk-${'NESW'[k]}-out`, vmax: 8, smooth: 2 });
      entries.push({ path: IN[k], w: 0.18, side: 'chowk' });
    }
    IN[k].armIndex = k; OUT[k].armIndex = k; IN[k].yieldAt = { x: E[0], z: E[1] };
  });
  arms.forEach((_, k) => { link(IN[k], Q[k]); link(PS[k], Q[k]); const n = (k + 1) % 4; link(Q[k], PS[n], OUT[n]); Q[k].exitArm = n; });
  return { paths, entries, WB, EB, EB0, sideN, sideS, chowk: { Q, PS, IN, OUT }, zebras: ZEBRAS.map((z) => ({ ...z, busy: 0, waiting: 0 })) };
}
