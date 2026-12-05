// SITE TRAFFIC LAYOUT (pure, no THREE). Every customer route, the parking layout and the gate hand-over points,
// derived from src/site/plan.js. Shared by customers.js (driving), ground.js (bay markings, arrows, LED lane
// dots) and test/journey.test.js (routes stay on paved ground and clear of buildings and islands).
import { ROUTES, GATES, ISLANDS, ROAD, ZONES, LANES, SITE, MOTO_ISLAND, SHAHEEN_ISLAND, POINTS, TANKER_STOP, ISLAND_W } from '../site/plan.js';
import { EV as EVL, evArrival, evDeparture } from '../world/ev/layout.js';

export const LANE0 = ROAD.south.lanes[0];
/** Road x where a private customer route starts (upstream, east) and where it is handed back to the WB lane. */
export const ROAD_START_X = ROAD.x1 - 4;
export const HANDOVER_X = GATES.out.x0 - 4;
/** Centre line of the island lanes (both sides of each island). */
export const laneZ = (islandZ, side) => islandZ + side * 2.3;
/** East service corridor: southbound to the parking past the drive-thru, northbound back from it. */
export const EAST = {
  south: LANES.eastCorridor,                                  // southbound turn-down (plan) x 23
  driveThru: ZONES.building.x1 + 1.4,                         // southbound past the drive-thru window, x 25.4
  north: ZONES.ev.x0 - 1.2,                                   // northbound beside the EV hub, x 28.8
  northFwd: ZONES.shaheen.x0 + 0.4,                           // northbound beside the Shaheen zone, x 25.4
};
/** Parking: aisle A is the plan's parking lane (westbound); drive-through bays; aisle B (eastbound) behind them. */
export const PARK = (() => {
  const P = ZONES.parking, bayW = 2.6, bayZ0 = P.z0, bayZ1 = P.z0 + 5.5;
  const backZ = (bayZ1 + P.z1) / 2;
  const bays = [];
  for (let x = P.x0 + 1.6; x <= EAST.north - 9; x += bayW) bays.push({ x: +x.toFixed(2), z: (bayZ0 + bayZ1) / 2, kind: 'car' });
  // two accessible bays nearest the shop door, two EV-ready bays by the café
  const near = (tx) => bays.reduce((b, c) => (Math.abs(c.x - tx) < Math.abs(b.x - tx) ? c : b));
  const shopX = (ZONES.shopStop.x0 + ZONES.shopStop.x1) / 2, vibeX = (ZONES.vibe.x0 + ZONES.vibe.x1) / 2;
  near(shopX).kind = 'accessible'; bays[bays.indexOf(near(shopX)) + 1].kind = 'accessible';
  near(vibeX + 6).kind = 'ev'; bays[bays.indexOf(near(vibeX + 6)) + 1].kind = 'ev';
  return { aisleZ: LANES.parking, bayZ0, bayZ1, backZ, bayW, bays, x0: P.x0, x1: P.x1 };
})();
export const DOORS = [
  { x: (ZONES.shopStop.x0 + ZONES.shopStop.x1) / 2, z: ZONES.building.z1 + 0.5, label: 'Shop Stop' },
  { x: (ZONES.vibe.x0 + ZONES.vibe.x1) / 2, z: ZONES.building.z1 + 0.5, label: 'VIBE Café' },
  { x: ZONES.parkWall.gateX, z: ZONES.parkWall.z + 1.5, label: 'the family garden' },
];

const exitTail = () => [...ROUTES.exit.filter(([x]) => x >= HANDOVER_X), [HANDOVER_X, LANE0]].filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
const roadIn = () => [[ROAD_START_X, LANE0]];
/** Frontage exit from the northbound corridor (Shaheen, EV, parking) merging west onto the frontage lane. */
const northToFrontage = () => [[EAST.northFwd, ZONES.shaheen.z0 + 2], [EAST.northFwd - 1.2, LANES.frontage + 2.2], [EAST.south - 3, LANES.frontage], [-30, LANES.frontage], [-44, LANES.frontage]];
export const MERGE = { x: EAST.northFwd - 0.6, z: LANES.frontage + 1.5 }; // conflict point with southbound turners

/** Car route through an island lane. extras: 'none'|'kiosk'|'wash'. */
export function carRoute(island, side, extras = 'none') {
  const isl = ISLANDS.find((i) => i.id === island); const lz = laneZ(isl.z, side);
  const pts = [...roadIn(), ...ROUTES.entry, ...ROUTES.toIslands(isl.z, side).slice(1), [-8, lz]];
  if (extras === 'wash') pts.push([-19, lz], [-22.6, lz + 2.6], [-25.5, LANES.service], ...ROUTES.toWash.slice(1), ...ROUTES.washTunnel.slice(1), ...ROUTES.washExit.slice(1), ...exitTail().slice(1));
  else pts.push(...ROUTES.islandExit(isl.z, side).slice(1), ...exitTail().slice(1));
  return pts;
}
/** Park-first visit: road -> east corridor -> parking aisle -> bay. */
export function parkInRoute(bay) {
  const A = PARK.aisleZ;
  return [...roadIn(), ...ROUTES.entry, [26, LANES.frontage], [EAST.south, LANES.frontage + 4.5], [EAST.south, LANES.service - 1], [EAST.driveThru, LANES.service + 4],
    [EAST.driveThru, ZONES.building.z1 + 0.6], [EAST.driveThru - 1.2, A - 0.2], [EAST.driveThru - 4, A], [bay.x + 3.6, A], [bay.x + 0.6, A + 1.0], [bay.x, PARK.bayZ0 + 0.4], [bay.x, bay.z]];
}
/** From the bay (drive-through forward) to island 4 (side) then out. */
export function parkOutRoute(bay, island, side) {
  const isl = ISLANDS.find((i) => i.id === island); const lz = laneZ(isl.z, side); const B = PARK.backZ;
  return [[bay.x, bay.z], [bay.x, PARK.bayZ1 - 0.4], [bay.x + 1.6, B], [EAST.north - 3, B], [EAST.north, B - 2.6], [EAST.north, lz + 4], [EAST.north - 2.5, lz + 0.6], [EAST.south - 1, lz], [20, lz], [8, lz], [-8, lz],
    ...ROUTES.islandExit(isl.z, side).slice(1), ...exitTail().slice(1)];
}
export function motoRoute() {
  return [...roadIn(), ...ROUTES.entry, ...ROUTES.toMoto.slice(1), [-29, MOTO_ISLAND.z + 1.5], ROUTES.motoExit[0], [MOTO_ISLAND.x0 - 3.2, MOTO_ISLAND.z + 1.5], ...ROUTES.motoExit.slice(1), ...exitTail().slice(1)];
}
export function shaheenRoute() {
  const sz = SHAHEEN_ISLAND.z + 2.3; const [, a, b] = ROUTES.toShaheen;
  return [...roadIn(), ...ROUTES.entry, a, [b[0] + 0.3, sz - 3], [b[0] - 1.2, sz], [SHAHEEN_ISLAND.x1 - 0.5, sz], [ZONES.shaheenCanopy.x0 - 0.5, sz], [EAST.northFwd + 0.4, sz - 2.5], ...northToFrontage(), ...exitTail().slice(1)];
}
// EV hub (bays and lane from src/world/ev/layout.js): drive in along EV.laneZ, nose into a charger bay,
// reverse out swinging the tail east (nose west), then leave by evDeparture() (service lane, tanker exit).
export const EV_BAYS = EVL.bays.map((b) => ({ id: b.id, kind: b.kind, x: b.x, z: EVL.carZ }));
export const evStop = (bx) => ({ x: bx, z: EVL.carZ });
export function evRoute(bx = EV_BAYS[0].x) { return [...roadIn(), ...evArrival(bx)]; }
const evSwing = (bx) => Math.max(1.2, Math.min(3, ZONES.ev.x1 - 1.2 - bx));
/** Reverse-out path (driven with the vehicle facing backwards along it). */
export function evBackOut(bx) { const d = evSwing(bx); return [[bx, EVL.carZ], [bx, EVL.bayZ0 + 0.4], [bx + d * 0.45, EVL.laneZ + 1.1], [bx + d, EVL.laneZ]]; }
export function evExitRoute(bx = EV_BAYS[0].x) {
  const dep = evDeparture(bx); const n = ROUTES.exit.length - 1;
  return [[bx + evSwing(bx), EVL.laneZ], ...dep.slice(0, dep.length - n), ...exitTail().slice(1)];
}
/** Where EV-hub leavers give way to southbound east-corridor traffic turning onto the service lane. */
export const EV_MERGE = { x: LANES.eastCorridor + 3.2, z: LANES.service - 2.6 };
export function tankerRoute() { return [...roadIn(), ...ROUTES.entry.slice(0, -1), ...ROUTES.tanker.slice(1)]; }
export function tankerExitRoute(from) { return [[from.x, from.z], ...ROUTES.tankerExit.slice(1), ...exitTail().slice(1)]; }
/** Where a parked car leaves (reverse out is not needed: bays are drive-through). */
export const SERVICE_HOLD_X = ZONES.tankerBay.x1 + 4; // service-lane users wait here while the tanker unloads
export { TANKER_STOP, POINTS, ISLAND_W, SITE };

/** Footprints vehicles must never enter (used by the route test). */
export function solidRects() {
  const r = (o, what, pad = 0) => ({ x0: o.x0 - pad, x1: o.x1 + pad, z0: o.z0 - pad, z1: o.z1 + pad, what });
  const out = [r(ZONES.building, 'building'), r(ZONES.autocare, 'autocare'), r(ZONES.evLounge, 'EV lounge'), r(ZONES.shaheenLounge, 'Shaheen lounge')];
  for (const i of ISLANDS) out.push({ x0: i.x0, x1: i.x1, z0: i.z - ISLAND_W / 2, z1: i.z + ISLAND_W / 2, what: `island ${i.id}` });
  out.push({ x0: MOTO_ISLAND.x0, x1: MOTO_ISLAND.x1, z0: MOTO_ISLAND.z - 0.8, z1: MOTO_ISLAND.z + 0.8, what: 'moto island' });
  out.push({ x0: SHAHEEN_ISLAND.x0, x1: SHAHEEN_ISLAND.x1, z0: SHAHEEN_ISLAND.z - 0.8, z1: SHAHEEN_ISLAND.z + 0.8, what: 'Shaheen island' });
  return out;
}

/** Street-light spots (~30 m): both footpaths (single arm over the road) and the median (double arm).
 *  { x, z, arm: -1|+1 (arm points to -z or +z) | 0 (double), h }. Skips gate mouths and the zebra. */
export function streetLightSpots(ZEB) {
  const out = []; const F = ROAD.footSouth, N = ROAD.footNorth, M = ROAD.median;
  const clear = (x, r = 3) => ![GATES.in, GATES.out].some((g) => x > g.x0 - 4 - r && x < g.x1 + 4 + r) && !(ZEB && x > ZEB.x0 - r && x < ZEB.x1 + r);
  for (let x = ROAD.x0 + 20; x <= ROAD.x1 - 10; x += 30) {
    if (clear(x)) out.push({ x, z: F.z0 + 0.45, arm: -1, h: 9 });
    if (clear(x + 15)) out.push({ x: x + 15, z: N.z1 - 0.45, arm: 1, h: 9 });
    if (clear(x - 15, 2)) out.push({ x: x - 15, z: (M.z0 + M.z1) / 2, arm: 0, h: 10 });
  }
  return out;
}
