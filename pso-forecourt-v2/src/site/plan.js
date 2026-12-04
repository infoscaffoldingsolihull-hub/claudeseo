// SITE MASTER PLAN — pure data, no THREE, no DOM. Every builder, NPC route,
// hazard test and the top-down map read their coordinates from here.
// Metres. +X east, +Z south, origin at site centre, y up. Main road on the
// north edge. Pakistan drives on the LEFT: the carriageway beside the site
// flows WEST (-X), so the station is on the driver's left; IN is upstream
// (east) and OUT downstream (west). See docs/SITE_MASTER_PLAN.md.

export const LOCATION = { name: 'PSO Hyderabad Flagship', city: 'Hyderabad, Sindh', lat: 25.39, lon: 68.37, utc: 5 };

export const SITE = { x0: -85, x1: 85, z0: -65, z1: 65 };

export const ROAD = {
  // south (near) carriageway: westbound, 3 lanes, kerb lane nearest the site
  south: { z0: -78.5, z1: -68, dir: -1, lanes: [-69.75, -73.25, -76.75] },
  median: { z0: -81, z1: -78.5 },
  // north carriageway: eastbound; its kerb (left) lane is the northernmost
  north: { z0: -91.5, z1: -81, dir: +1, lanes: [-89.75, -86.25, -82.75] },
  footSouth: { z0: -68, z1: -65 },
  footNorth: { z0: -95, z1: -91.5 },
  x0: -260, x1: 260,
};

export const GATES = {
  in: { x: 72, x0: 66, x1: 78, z: -65, gantryZ: -57 },
  out: { x: -60, x0: -65, x1: -55, z: -65, gantryZ: -57 },
};

export const ZONES = {
  frontage: { x0: -85, x1: 85, z0: -65, z1: -55 },
  canopy: { x0: -30, x1: 30, z0: -45, z1: -15, soffit: 6.4, roof: 7.6 },
  moto: { x0: -50, x1: -34, z0: -40, z1: -22, soffit: 5.0 },
  shaheen: { x0: 40, x1: 66, z0: -44, z1: -14 },
  shaheenCanopy: { x0: 43, x1: 61, z0: -38, z1: -24, soffit: 5.4 },
  shaheenLounge: { x0: 54, x1: 65, z0: -23, z1: -15 },
  ev: { x0: 40, x1: 74, z0: -10, z1: 16 },
  evLounge: { x0: 62, x1: 73, z0: 4, z1: 14 },
  building: { x0: -35, x1: 32, z0: 0, z1: 20, h: 6.2 },
  shopStop: { x0: -35, x1: -6, z0: 0, z1: 20 },
  vibe: { x0: -6, x1: 18, z0: 0, z1: 20 },
  washrooms: { x0: 18, x1: 32, z0: 0, z1: 12 },
  musalla: { x0: 18, x1: 32, z0: 12, z1: 20 },
  driveThru: { x: 33, z: 15 },
  autocare: { x0: -72, x1: -40, z0: -6, z1: 20 },
  autowash: { x0: -84, x1: -68, z0: -44, z1: -8 },
  rainwater: { x0: -66, x1: -56, z0: -30, z1: -14 },
  tankFarm: { x0: -24, x1: -8, z0: -12, z1: -4 },
  tankerBay: { x0: -30, x1: 0, z0: -13.5, z1: -6.5 },
  parking: { x0: -70, x1: 70, z0: 24, z1: 38 },
  parkWall: { z: 39.5, h: 2.4, gateX: 0, gateW: 5 },
  park: { x0: -70, x1: 70, z0: 40, z1: 64 },
  lake: { cx: 18, cz: 52, rx: 22.5, rz: 8 },
  roofPad: { x: 8, z: 10, y: 6.4 },
};

// Main canopy: four E-W islands. Cars drive WEST along both sides.
export const ISLAND_LEN = 18, ISLAND_W = 1.6, KERB_H = 0.15;
export const ISLANDS = [
  { id: 1, z: -40.5, fast: true },
  { id: 2, z: -33.0 },
  { id: 3, z: -25.5 },
  { id: 4, z: -18.0 },
].map((i) => ({ ...i, x0: -ISLAND_LEN / 2, x1: ISLAND_LEN / 2 }));

export const MPD_XS = [-4.5, 4.5];
/** Every multi-product dispenser (MPD): 8 on the main canopy, 2 moto, 2 Shaheen. */
export const DISPENSERS = [];
let mpdNo = 1;
for (const isl of ISLANDS) for (const x of MPD_XS) DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x, z: isl.z, island: isl.id, kind: 'car', fast: !!isl.fast });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: -44.5, z: -31, island: 'M', kind: 'moto' });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: -39.5, z: -31, island: 'M', kind: 'moto' });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: 49, z: -31, island: 'S', kind: 'shaheen' });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: 55, z: -31, island: 'S', kind: 'shaheen' });

/** Fuelling points: one per dispenser side. Vehicles stop with filler beside it, facing west. */
export const POINTS = [];
for (const d of DISPENSERS) {
  for (const side of [-1, 1]) {
    const off = d.kind === 'moto' ? 1.5 : 2.3;
    POINTS.push({ id: `${d.id}${side < 0 ? 'N' : 'S'}`, mpd: d.id, mpdNo: d.no, side, kind: d.kind, fast: !!d.fast,
      x: d.x, z: d.z + side * off, heading: -Math.PI / 2 /* facing -X */ });
  }
}

export const MOTO_ISLAND = { z: -31, x0: -47, x1: -37 };
export const SHAHEEN_ISLAND = { z: -31, x0: 45.5, x1: 58.5 };
export const HELMET_CARE = { x: -42, z: -27.6 };
export const VENTS = [{ x: -28.5, z: -3.5, h: 4.6 }, { x: -27.5, z: -3.5, h: 4.6 }, { x: -26.5, z: -3.5, h: 4.6 }];
export const TANKS = [
  { id: 'T1', grade: 'premier', x: -20, z: -8, len: 7, r: 1.3 },
  { id: 'T2', grade: 'hioctane', x: -16, z: -8, len: 7, r: 1.3 },
  { id: 'T3', grade: 'diesel', x: -12, z: -8, len: 7, r: 1.3 },
];
export const FILL_POINTS = [
  { grade: 'premier', x: -7, z: -12.8 }, { grade: 'hioctane', x: -6, z: -12.8 }, { grade: 'diesel', x: -5, z: -12.8 },
];
export const TANKER_STOP = { x: -6, z: -10, heading: -Math.PI / 2 };

/** Routes are polylines [x,z]; vehicles follow them in order. */
export const ROUTES = {
  entry: [[95, -69.75], [80, -69.75], [74, -64], [72, -57], [72, -50], [64, -49]],
  toIslands: (islandZ, side) => [[64, -49], [38, -49], [35, islandZ + side * 2.3 - 2], [30, islandZ + side * 2.3], [12, islandZ + side * 2.3]],
  islandExit: (islandZ, side) => [[-12, islandZ + side * 2.3], [-30, islandZ + side * 2.3], [-36, -12], [-50, -12], [-55, -30], [-60, -50]],
  toMoto: [[64, -49], [-20, -49.5], [-34, -45], [-36, -28.5]],
  motoExit: [[-48, -28.5], [-52, -40], [-60, -50]],
  toShaheen: [[64, -49], [63, -42], [62, -28.7]],
  shaheenExit: [[40, -28.7], [36, -12], [-36, -12], [-52, -14], [-55, -30], [-60, -50]],
  toEV: [[72, -50], [74, -30], [74, -12], [68, -8]],
  toWash: [[-36, -12], [-62, -6], [-76, -4], [-76, -8]],
  washTunnel: [[-76, -8], [-76, -44]],
  washExit: [[-76, -44], [-70, -50], [-60, -52]],
  exit: [[-60, -50], [-60, -57], [-61, -64], [-66, -69.75], [-95, -69.75]],
  tanker: [[72, -50], [60, -48], [36, -47], [33, -10], [0, -10], [-6, -10]],
  tankerExit: [[-6, -10], [-36, -12], [-52, -14], [-55, -30], [-60, -50]],
  parkingLane: [[36, -12], [36, 22], [0, 22], [-60, 22]],
};

/** Hazardous-area volumes (illustrative, after NFPA 30A / EI model code / IEC 60079-10-1; stricter value used). */
export function hazardZones() {
  const z = [];
  for (const d of DISPENSERS) {
    z.push({ kind: 'dispenser-housing', shape: 'box', x: d.x, z: d.z, hx: 0.6 + 0.5, hz: 0.35 + 0.5, h: 1.2, ref: d.id });
    z.push({ kind: 'dispenser-ground', shape: 'cyl', x: d.x, z: d.z, r: 6, h: 0.5, ref: d.id });
  }
  for (const v of VENTS) z.push({ kind: 'vent', shape: 'sphere', x: v.x, z: v.z, y: v.h, r: 1.5 });
  for (const f of FILL_POINTS) z.push({ kind: 'fill-point', shape: 'cyl', x: f.x, z: f.z, r: 3, h: 1.0 });
  z.push({ kind: 'tanker-bay', shape: 'box', x: (ZONES.tankerBay.x0 + ZONES.tankerBay.x1) / 2, z: (ZONES.tankerBay.z0 + ZONES.tankerBay.z1) / 2,
    hx: (ZONES.tankerBay.x1 - ZONES.tankerBay.x0) / 2 + 3, hz: (ZONES.tankerBay.z1 - ZONES.tankerBay.z0) / 2 + 3, h: 1.0, whenUnloading: true });
  return z;
}

/** Points no tree canopy may come within 6 m of (§3.4). */
export function treeExclusionPoints() {
  return [
    ...DISPENSERS.map((d) => ({ x: d.x, z: d.z, r: 6, what: `dispenser ${d.no}` })),
    ...VENTS.map((v) => ({ x: v.x, z: v.z, r: 6, what: 'vent stack' })),
    ...FILL_POINTS.map((f) => ({ x: f.x, z: f.z, r: 6, what: `fill point ${f.grade}` })),
  ];
}
/** Rectangles no tree trunk or canopy may overhang (forecourt roofs, tanker path, tanks + 3 m). */
export function treeExclusionRects() {
  const r = [
    { ...ZONES.canopy, what: 'main canopy' },
    { ...ZONES.moto, what: 'motorcycle canopy' },
    { ...ZONES.shaheenCanopy, what: 'Shaheen canopy' },
    { x0: ZONES.tankFarm.x0 - 3, x1: ZONES.tankFarm.x1 + 3, z0: ZONES.tankFarm.z0 - 3, z1: ZONES.tankFarm.z1 + 3, what: 'tanks + 3 m' },
    { x0: ZONES.tankerBay.x0, x1: ZONES.tankerBay.x1, z0: ZONES.tankerBay.z0, z1: ZONES.tankerBay.z1, what: 'tanker bay' },
    { x0: ZONES.building.x0, x1: ZONES.building.x1, z0: ZONES.building.z0, z1: ZONES.building.z1, what: 'building' },
  ];
  // sight triangles at both gates (low planting only)
  for (const g of [GATES.in, GATES.out]) r.push({ x0: g.x0 - 10, x1: g.x1 + 10, z0: -65, z1: -55, what: 'gate sight triangle' });
  return r;
}

/** Rectangles that are drivable / paved (no grass, no trees). */
export function pavedRects() {
  return [
    { x0: -85, x1: 85, z0: -55, z1: 0 },            // forecourt apron
    { x0: GATES.in.x0, x1: GATES.in.x1, z0: -65, z1: -55 },
    { x0: GATES.out.x0, x1: GATES.out.x1, z0: -65, z1: -55 },
    { x0: -85, x1: 85, z0: 20, z1: 39 },             // parking + lane
    { x0: 32, x1: 85, z0: -14, z1: 20 },             // EV + east lane
    { x0: -85, x1: -35, z0: -8, z1: 24 },            // autocare yard
  ];
}

export function groundAt(x, z) {
  for (const i of ISLANDS) if (x > i.x0 && x < i.x1 && Math.abs(z - i.z) < ISLAND_W / 2) return KERB_H;
  if (x > MOTO_ISLAND.x0 && x < MOTO_ISLAND.x1 && Math.abs(z - MOTO_ISLAND.z) < 0.8) return KERB_H;
  if (x > SHAHEEN_ISLAND.x0 && x < SHAHEEN_ISLAND.x1 && Math.abs(z - SHAHEEN_ISLAND.z) < 0.8) return KERB_H;
  return 0;
}

export const inRect = (r, x, z, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;

/* ---------- digital anchors (built by the digital workstream at these spots) ---------- */
// In-lane kiosks at car-window height on each island end, facing the lane (driver's window is on the right of a west-facing car = north side)
export const IN_LANE_KIOSKS = [];
for (const isl of ISLANDS) for (const side of [-1, 1]) IN_LANE_KIOSKS.push({ id: `k${isl.id}${side < 0 ? 'N' : 'S'}`, island: isl.id, x: -7.6, z: isl.z + side * 0.55, yaw: side < 0 ? Math.PI : 0, height: 1.25 });
export const FREE_KIOSKS = [
  { id: 'kf1', x: -6, z: -14.0, yaw: Math.PI }, { id: 'kf2', x: 6, z: -14.0, yaw: Math.PI }, { id: 'kf3', x: -16, z: -1.2, yaw: Math.PI },
];
export const DRIVE_THRU = { board: { x: 36, z: 8, yaw: -Math.PI / 2 }, speaker: { x: 35, z: 9.5 }, window: { x: 32.5, z: 15 } };
export const QR_PANELS = ISLANDS.map((isl) => ({ id: `qr${isl.id}`, island: isl.id, x: 7.8, z: isl.z, yaw: 0 }));
export const CANOPY_SCREENS = [{ id: 'cs-west', x: -30.2, y: 5.2, z: -30, yaw: -Math.PI / 2, w: 4, h: 2.2 }, { id: 'cs-east', x: 30.2, y: 5.2, z: -30, yaw: Math.PI / 2, w: 4, h: 2.2 }];
export const SCREEN_WALL = { x: 0, y: 3.2, z: -0.6, w: 10, h: 2.6, panels: 5, yaw: Math.PI };
export const PYLON = { x: 80, z: -60, h: 14 };
