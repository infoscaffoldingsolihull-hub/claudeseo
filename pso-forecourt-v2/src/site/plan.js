// SITE MASTER PLAN — pure data, no THREE, no DOM. Every builder, NPC route,
// hazard test and the top-down map read their coordinates from here.
// Metres. +X east, +Z south, origin at site centre, y up. Main road on the
// north edge. Pakistan drives on the LEFT: the carriageway beside the site
// flows WEST (-X), so the station is on the driver's left; IN is upstream
// (east) and OUT downstream (west). See docs/SITE_MASTER_PLAN.md.

export const LOCATION = { name: 'PSO Hyderabad Flagship', city: 'Hyderabad, Sindh', lat: 25.39, lon: 68.37, utc: 5 };

// 20-KANAL PLOT (client decision): 116 x 88 m = 10,208 m2 = 20.2 kanal (1 kanal = 20 marla = 5,445 sq ft = 505.86 m2)
// = 2.52 acres. Punjab/Sindh practice: a retail pump needs >= 1.5 kanal; major-road and highway flagships take
// 10-20+ kanal for multi-dispenser canopies and heavy-vehicle turning. The road and its footpaths lie OUTSIDE the plot.
export const SITE = { x0: -58, x1: 58, z0: -44, z1: 44 };
export const PLOT = (() => { const m2 = (SITE.x1 - SITE.x0) * (SITE.z1 - SITE.z0); return { w: SITE.x1 - SITE.x0, d: SITE.z1 - SITE.z0, m2, sqft: Math.round(m2 * 10.7639), kanal: +(m2 / 505.857).toFixed(1), acres: +(m2 / 4046.86).toFixed(2) }; })();

export const ROAD = {
  // south (near) carriageway: westbound, 3 lanes, kerb lane nearest the site
  south: { z0: -57.5, z1: -47, dir: -1, lanes: [-48.75, -52.25, -55.75] },
  median: { z0: -60, z1: -57.5 },
  // north carriageway: eastbound; its kerb (left) lane is the northernmost
  north: { z0: -70.5, z1: -60, dir: +1, lanes: [-68.75, -65.25, -61.75] },
  footSouth: { z0: -47, z1: -44 },
  footNorth: { z0: -74, z1: -70.5 },
  x0: -260, x1: 260,
};

export const GATES = {
  in: { x: 47, x0: 42, x1: 52, z: -44, gantryZ: -39 },
  out: { x: -47, x0: -52, x1: -42, z: -44, gantryZ: -39 },
};

// Circulation: one westbound frontage lane (z -40) from IN to OUT; island lanes run west under the canopy;
// a service lane (z -3.5) behind the canopy serves the tanker bay, motorcycle canopy, wash, care and parking.
export const LANES = { frontage: -40.5, service: -3.5, parking: 17.5, eastCorridor: 23 };

export const ZONES = {
  frontage: { x0: -58, x1: 58, z0: -44, z1: -37 },
  canopy: { x0: -20, x1: 20, z0: -36, z1: -7, soffit: 6.4, roof: 7.6 },
  moto: { x0: -38, x1: -27, z0: -24, z1: -10, soffit: 5.0 },
  shaheen: { x0: 25, x1: 47, z0: -36, z1: -14 },
  shaheenCanopy: { x0: 27, x1: 40, z0: -34, z1: -24, soffit: 5.4 },
  shaheenLounge: { x0: 40, x1: 47, z0: -23, z1: -15 },
  ev: { x0: 30, x1: 58, z0: -12, z1: 13 },
  evLounge: { x0: 49, x1: 57, z0: 4, z1: 12 },
  building: { x0: -32, x1: 24, z0: 2, z1: 15, h: 6.2 },
  shopStop: { x0: -32, x1: -8, z0: 2, z1: 15 },
  vibe: { x0: -8, x1: 12, z0: 2, z1: 15 },
  washrooms: { x0: 12, x1: 24, z0: 2, z1: 9.5 },
  musalla: { x0: 12, x1: 24, z0: 9.5, z1: 15 },
  driveThru: { x: 25, z: 12 },
  autocare: { x0: -57, x1: -36, z0: 0, z1: 15 },
  autowash: { x0: -57, x1: -46, z0: -34, z1: -4 },
  rainwater: { x0: -58, x1: -53, z0: -43, z1: -36 }, // NW corner, west of the OUT gate and clear of the moto/tanker exit lane at x -41
  tankFarm: { x0: -16, x1: 0, z0: -5.5, z1: 0.5 },
  tankerBay: { x0: -30, x1: -10, z0: -6.5, z1: -0.5 },
  parking: { x0: -50, x1: 40, z0: 19, z1: 30 },
  parkWall: { z: 31, h: 2.4, gateX: 0, gateW: 4 },
  park: { x0: -56, x1: 56, z0: 32, z1: 44 },
  lake: { cx: 18, cz: 38, rx: 9, rz: 3.6 },
  roofPad: { x: 0, z: 8.5, y: 6.4 },
};

// Main canopy: four E-W islands at 7 m centres. Cars drive WEST along both sides.
export const ISLAND_LEN = 14, ISLAND_W = 1.6, KERB_H = 0.15;
export const ISLANDS = [
  { id: 1, z: -32, fast: true },
  { id: 2, z: -25 },
  { id: 3, z: -18 },
  { id: 4, z: -11 },
].map((i) => ({ ...i, x0: -ISLAND_LEN / 2, x1: ISLAND_LEN / 2 }));

export const MPD_XS = [-3.5, 3.5];
/** Every multi-product dispenser (MPD): 8 on the main canopy, 2 moto, 2 Shaheen. */
export const DISPENSERS = [];
let mpdNo = 1;
for (const isl of ISLANDS) for (const x of MPD_XS) DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x, z: isl.z, island: isl.id, kind: 'car', fast: !!isl.fast });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: -34.5, z: -17, island: 'M', kind: 'moto' });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: -30.5, z: -17, island: 'M', kind: 'moto' });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: 31, z: -29, island: 'S', kind: 'shaheen' });
DISPENSERS.push({ id: `mpd${mpdNo}`, no: mpdNo++, x: 36, z: -29, island: 'S', kind: 'shaheen' });

/** Fuelling points: one per dispenser side. Vehicles stop with filler beside it, facing west. */
export const POINTS = [];
for (const d of DISPENSERS) {
  for (const side of [-1, 1]) {
    const off = d.kind === 'moto' ? 1.5 : 2.3;
    POINTS.push({ id: `${d.id}${side < 0 ? 'N' : 'S'}`, mpd: d.id, mpdNo: d.no, side, kind: d.kind, fast: !!d.fast,
      x: d.x, z: d.z + side * off, heading: -Math.PI / 2 /* facing -X */ });
  }
}

export const MOTO_ISLAND = { z: -17, x0: -36.5, x1: -28.5 };
export const SHAHEEN_ISLAND = { z: -29, x0: 28.5, x1: 38.5 };
export const HELMET_CARE = { x: -32.5, z: -13.6 };
export const VENTS = [{ x: -35, z: -1.2, h: 4.6 }, { x: -34, z: -1.2, h: 4.6 }, { x: -33, z: -1.2, h: 4.6 }];
export const TANKS = [
  { id: 'T1', grade: 'premier', x: -12, z: -2.5, len: 6, r: 1.2 },
  { id: 'T2', grade: 'hioctane', x: -8, z: -2.5, len: 6, r: 1.2 },
  { id: 'T3', grade: 'diesel', x: -4, z: -2.5, len: 6, r: 1.2 },
];
export const FILL_POINTS = [
  { grade: 'premier', x: -22, z: -0.2 }, { grade: 'hioctane', x: -21, z: -0.2 }, { grade: 'diesel', x: -20, z: -0.2 },
];
export const TANKER_STOP = { x: -19, z: -3.5, heading: -Math.PI / 2 };

/** Routes are polylines [x,z]; vehicles follow them in order. */
export const ROUTES = {
  entry: [[95, -48.75], [57, -48.75], [50, -46], [47, -42], [44, -40.5]],
  toIslands: (islandZ, side) => [[44, -40.5], [26, -40.5], [23, islandZ + side * 2.3 - 1.5], [20, islandZ + side * 2.3], [8, islandZ + side * 2.3]],
  islandExit: (islandZ, side) => [[-8, islandZ + side * 2.3], [-21, islandZ + side * 2.3], [-24, -37.5], [-30, -40.5], [-44, -40.5]],
  toMoto: [[44, -40.5], [26, -40.5], [23, -30], [23, -3.5], [-24, -3.5], [-26, -15.5]],
  motoExit: [[-38, -15.5], [-41, -22], [-41, -37], [-44, -40.5]],
  toShaheen: [[44, -40.5], [42, -36], [41.5, -26.7]],
  shaheenExit: [[26, -26.7], [23.5, -36], [20, -40.5], [-30, -40.5], [-44, -40.5]],
  toEV: [[47, -40.5], [49, -30], [49, -14], [46, -10]],
  toWash: [[-24, -3.5], [-40, -3.5], [-51.5, -2], [-51.5, -5]],
  washTunnel: [[-51.5, -5], [-51.5, -33]],
  washExit: [[-51.5, -33], [-49, -38], [-46, -40.5]],
  exit: [[-44, -40.5], [-47, -43], [-48, -45.5], [-52, -48.75], [-95, -48.75]],
  tanker: [[47, -40.5], [30, -40.5], [23, -36], [23, -4], [0, -3.5], [-19, -3.5]],
  tankerExit: [[-19, -3.5], [-36, -3.5], [-41, -12], [-41, -37], [-44, -40.5]],
  parkingLane: [[23, -4], [27, 17.5], [0, 17.5], [-46, 17.5]],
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
  for (const g of [GATES.in, GATES.out]) r.push({ x0: g.x0 - 6, x1: g.x1 + 6, z0: SITE.z0, z1: SITE.z0 + 7, what: 'gate sight triangle' });
  return r;
}

/** Rectangles that are drivable / paved (no grass, no trees). */
export function pavedRects() {
  return [
    { x0: SITE.x0, x1: SITE.x1, z0: SITE.z0, z1: 1.5 },   // frontage, forecourt apron, service lane
    { x0: 24, x1: SITE.x1, z0: -14, z1: 16 },               // drive-thru, EV hub and east lane
    { x0: SITE.x0, x1: -32, z0: -4, z1: 16 },               // autocare yard + wash approach
    { x0: SITE.x0, x1: SITE.x1, z0: 15, z1: 30.5 },         // parking lane + parking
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
for (const isl of ISLANDS) for (const side of [-1, 1]) IN_LANE_KIOSKS.push({ id: `k${isl.id}${side < 0 ? 'N' : 'S'}`, island: isl.id, x: -5.6, z: isl.z + side * 0.55, yaw: side < 0 ? Math.PI : 0, height: 1.25 });
export const FREE_KIOSKS = [
  { id: 'kf1', x: -6, z: -7.0, yaw: Math.PI }, { id: 'kf2', x: 6, z: -7.0, yaw: Math.PI }, { id: 'kf3', x: -16, z: 1.2, yaw: Math.PI },
];
// Driver side: RHD cars run southbound at x 25.4, so the driver sits on the west (building) side.
export const DRIVE_THRU = { board: { x: 24.14, z: 4.2, yaw: Math.PI / 2 }, speaker: { x: 24.38, z: 6.4, yaw: Math.PI / 2 }, window: { x: 24.5, z: 12 } };
export const QR_PANELS = ISLANDS.map((isl) => ({ id: `qr${isl.id}`, island: isl.id, x: 5.8, z: isl.z, yaw: 0 }));
export const CANOPY_SCREENS = [{ id: 'cs-west', x: -20.2, y: 5.2, z: -21.5, yaw: -Math.PI / 2, w: 4, h: 2.2 }, { id: 'cs-east', x: 20.2, y: 5.2, z: -21.5, yaw: Math.PI / 2, w: 4, h: 2.2 }];
export const SCREEN_WALL = { x: 0, y: 3.2, z: 1.4, w: 10, h: 2.6, panels: 5, yaw: Math.PI };
export const PYLON = { x: 55, z: -41, h: 12 };
/** Fire assembly point: open lawn in the family garden, just through the park-wall gate, far from every hazard zone. */
export const ASSEMBLY = { x: 4, z: 36 };
