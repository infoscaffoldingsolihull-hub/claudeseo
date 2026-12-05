// PURE LAYOUT (no THREE, no DOM) for PSO Shaheen and the EV hub (owner C6).
// Every position is derived from src/site/plan.js (zone edges, the Shaheen island, the
// dispensers and ROUTES); only offsets relative to a zone are literal here, so the areas
// follow the master plan when it changes. test/charging.test.js checks that everything
// stays inside its zone and clear of the routes.
import { ZONES, SHAHEEN_ISLAND, DISPENSERS, ROUTES, LANES } from '../../site/plan.js';

const S = ZONES.shaheen, SC = ZONES.shaheenCanopy, SL = ZONES.shaheenLounge, E = ZONES.ev, EL = ZONES.evLounge;

/** x of a polyline route where it crosses depth z (first crossing), or null. */
export function routeXAt(route, z) {
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i];
    if ((z - az) * (z - bz) <= 0 && az !== bz) return ax + (bx - ax) * (z - az) / (bz - az);
  }
  return null;
}

/** Shortest distance from point (x,z) to a polyline. */
export function distToRoute(route, x, z) {
  let best = Infinity;
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

/* ------------------------------------------------------------------ PSO Shaheen */
const shDisp = DISPENSERS.filter((d) => d.kind === 'shaheen');
const shBayZ1 = S.z1 - 2.8;              // nose (south) end of the women's EV bays; the charger kerb lies beyond
const shBayZ0 = shBayZ1 - 5.2;           // 5.2 m bays (a 4.6 m EV + walk-round)
const archZ = S.z0 + 0.5;
const archX = routeXAt(ROUTES.toShaheen, archZ) ?? (SC.x1 + 2);
export const SHAHEEN = {
  zone: S, canopy: SC, lounge: SL, island: SHAHEEN_ISLAND, dispensers: shDisp,
  // canopy columns on the island: both ends and between the two MPDs
  columns: [SHAHEEN_ISLAND.x0 + 0.45, (shDisp[0].x + shDisp[shDisp.length - 1].x) / 2, SHAHEEN_ISLAND.x1 - 0.45],
  // women attendants stand on the island just west of each MPD, facing east
  attendantHomes: shDisp.map((d) => ({ x: d.x - 1.25, z: SHAHEEN_ISLAND.z, yaw: Math.PI / 2 })),
  arch: { z: archZ, cx: archX, x0: archX - 2.55, x1: archX + 2.55, h: 5.3 },
  // drive-up check-in screen on the driver's side (right-hand drive -> west of a south-bound car)
  checkin: { x: archX - 1.95, z: archZ + 1.25, yaw: Math.PI / 2 },
  bayZ0: shBayZ0, bayZ1: shBayZ1, carZ: shBayZ1 - 2.6, chgZ: shBayZ1 + 0.75,
  kerb: { z0: shBayZ1, z1: shBayZ1 + 1.3 },
  bays: ['ac', 'ac', 'dc'].map((kind, i) => ({ id: `S${i + 1}`, kind, type: kind === 'dc' ? 'dcShaheen' : 'acShaheen', x: S.x0 + 3.8 + i * 3.0 })),
  docks: [0, 1, 2].map((i) => ({ id: `D${i + 1}`, x: SL.x0 - 2.4 + i * 0.9 })),
  dockZ: shBayZ1 + 0.6, scooterZ: shBayZ1 - 0.45,
  dockKerb: { x0: SL.x0 - 3.1, x1: SL.x0 - 0.05, z0: shBayZ1 + 0.2, z1: shBayZ1 + 1.3 },
  // battery-swap cabinet on the lounge's west wall, facing west
  cab: { x0: SL.x0 - 0.62, x1: SL.x0 - 0.05, z0: SL.z0 + 1.3, z1: SL.z0 + 3.5 },
  help: { x: S.x0 + 1.6, z: shBayZ0 + 1.5 },
  laneZ: shBayZ0 - 1.9,                  // arrival line between the island's south fuelling lane and the bays
  poles: [{ x: S.x0 + 1.4, z: shBayZ1 + 1.55 }, { x: SL.x0 - 3.35, z: shBayZ1 + 1.55 }, { x: S.x1 - 0.5, z: SL.z0 - 1.6 }],
  loungeDoors: { n: [SL.x0 + 0.7, SL.x0 + 2.3], s: [SL.x0 + 0.8, SL.x0 + 2.4] },
};

/* ------------------------------------------------------------------ EV hub */
const evBayZ0 = E.z0 + 5.2, evBayZ1 = evBayZ0 + 5.2;
const evBays = Array.from({ length: 8 }, (_, i) => ({ id: `E${i + 1}`, kind: i < 4 ? 'dc' : 'ac', type: i < 4 ? 'dc' : 'ac', x: E.x0 + 4.5 + i * 3.0 }));
export const EV = {
  zone: E, lounge: EL,
  laneZ: E.z0 + 2.6, bayZ0: evBayZ0, bayZ1: evBayZ1, carZ: evBayZ1 - 2.6, chgZ: evBayZ1 + 0.8,
  kerb: { x0: evBays[0].x - 1.55, x1: evBays[7].x + 1.55, z0: evBayZ1, z1: evBayZ1 + 2.0 },
  bays: evBays,
  // dendriform columns on the charger kerb, between every second pair of chargers
  trees: [0, 2, 4, 6].map((i) => ({ x: evBays[i].x + 1.5, z: evBayZ1 + 1.45 })),
  canopy: { x0: evBays[0].x - 1.9, x1: evBays[7].x + 1.9, z0: evBayZ0 + 0.2, z1: evBayZ1 + 3.8, soffit: 5.5, roof: 6.6 },
  power: { x0: E.x0 + 3.0, x1: E.x0 + 10.0, z0: E.z1 - 3.4, z1: E.z1 - 0.2, h: 3.2 },
  transformer: { x0: E.x0 + 10.8, x1: E.x0 + 14.6, z0: E.z1 - 3.0, z1: E.z1 - 0.2 },
  map: { x: E.x0 + 14.0, z: E.z0 + 17.0, w: 4.2, h: 2.4, y: 3.0 },
  loungeDoors: { w: [EL.z0 + 1.0, EL.z0 + 2.6], n: [EL.x0 + 1.2, EL.x0 + 2.8] },
};

/* ------------------------------------------------------------------ covered walkway: Shaheen lounge -> women's washroom */
const W = ZONES.washrooms;
const wx0 = E.x0 + 0.2, wx1 = E.x0 + 2.0;
export const WALK = {
  h: 2.95,
  doorZ: W.z1 - 1.5,                     // the washroom block's east "women" door
  roofs: [
    { x0: SL.x0 + 0.7, z0: SL.z1, x1: SL.x0 + 2.5, z1: E.z0 - 0.1 },                 // out of the lounge's south door
    { x0: wx0, z0: S.z1 + 0.1, x1: SL.x0 + 2.5, z1: E.z0 - 0.1 },                    // west between the two zones
    { x0: wx0, z0: evBayZ0, x1: wx1, z1: W.z1 - 1.5 - 0.9 },                          // south along the EV hub's west edge
  ],
  // zebra crossings: over the EV exit lane (traffic along x) and over the drive-thru / parking lane (traffic along z)
  zebraLane: { x0: wx0, x1: wx1, z0: E.z0 - 0.1, z1: evBayZ0 },
  zebraDoor: { x0: W.x1 + 0.1, x1: wx0, z0: W.z1 - 1.5 - 0.9, z1: W.z1 - 1.5 + 0.9 },
  x0: wx0, x1: wx1,
};

/* ------------------------------------------------------------------ vehicle paths */
const entryToGate = ROUTES.entry;
export function shaheenArrival(bx) {
  const L = SHAHEEN;
  return [...entryToGate, ...ROUTES.toShaheen.slice(1, -1), [SL.x0 + 1.6, SHAHEEN_ISLAND.z + 0.4], [SL.x0 + 0.6, L.laneZ - 1.3],
    [bx + 3.6, L.laneZ], [bx + 1.3, L.laneZ + 1.0], [bx, L.bayZ0 + 1.0], [bx, L.carZ]];
}
export function shaheenDeparture(bx) {
  const L = SHAHEEN;
  return [[bx - 2.4, L.laneZ - 0.4], [S.x0 + 1.4, L.laneZ - 1.5], ...ROUTES.shaheenExit.slice(1), ...ROUTES.exit.slice(1)];
}
export function evArrival(bx) {
  const L = EV, ax = Math.min(bx + 4.5, E.x1 - 1.2);
  const toEV = ROUTES.toEV;
  return [...entryToGate.slice(0, -1), ...toEV.slice(1, -1), [toEV[toEV.length - 2][0] - 0.4, E.z0 + 0.4],
    [ax, L.laneZ], [bx + 1.4, L.laneZ + 1.7], [bx, L.bayZ0 + 0.6], [bx, L.carZ]];
}
export function evDeparture(bx) {
  const L = EV, svc = LANES.service, ec = LANES.eastCorridor;
  return [[bx - 3, L.laneZ], [E.x0 + 1.0, L.laneZ], [ec + 3.2, svc - 2.6], [ec + 0.3, svc - 0.3], [0, svc],
    ...ROUTES.tankerExit, ...ROUTES.exit.slice(1)];
}
