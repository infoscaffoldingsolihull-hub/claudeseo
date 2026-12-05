// STATION TOUR — the authored drone flight over the whole site (pure data).
// Reused by the drone's Station Tour autopilot and by the exhibition's attract
// mode: ctx.services.vehicles.drone.tour(points?, { onCaption }).
// Each point: p = [x, y, z] (flight path, metres), look = [x, y, z] (where the
// gimbal points), caption (shown when the drone reaches the point), area id.
// Every position is derived from src/site/plan.js (the 20-kanal, 116 x 88 m plot).
// Cruise altitude keeps >= 6 m above every roof under the path (canopy roof
// 7.6 m -> >= 13.6 m), clear of the 12 m pylon, and inside the plot or over the
// road, so the district's buildings are never in the way.
import { ZONES, PYLON, GATES, ROAD, SITE } from '../site/plan.js';

const pad = ZONES.roofPad;
const C = ZONES.canopy;
const ctr = (r, y = 0) => [(r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2];
const canopyC = ctr(C, 3);
/** Minimum cruise height: 6 m above the highest roof in the plan (the main canopy). */
export const CRUISE_MIN = C.roof + 6;
const midRoad = (ROAD.south.z0 + ROAD.south.z1) / 2;

export const droneTour = [
  { p: [pad.x, pad.y + 0.2, pad.z], look: canopyC },
  { p: [pad.x, pad.y + 12, pad.z - 2], look: canopyC, area: 'roof', caption: 'Lift-off from the roof pad above Shop Stop and VIBE Café.' },
  { p: [C.x1 - 4, C.roof + 9, C.z1 + 3], look: [canopyC[0], 4, canopyC[2]], area: 'canopy', caption: 'The dendriform canopy: steel trees branching into a lattice of lit coffers, solar panels on the roof.' },
  { p: [canopyC[0] + 14, 24, midRoad], look: [canopyC[0], 3, ZONES.frontage.z0 + 2], area: 'road', caption: 'The Hyderabad road. Traffic keeps left, so the IN gate is upstream, in the east.' },
  { p: [GATES.in.x - 10, 19, ROAD.south.z1 - 3], look: [GATES.in.x, 3, GATES.in.gantryZ], area: 'entry', caption: 'Entry gantry: plate recognition and a personalised welcome for opted-in customers.' },
  { p: [ZONES.shaheen.x1 + 2, 18, ZONES.shaheen.z0 + 1], look: ctr(ZONES.shaheenCanopy, 2), area: 'shaheen', caption: 'PSO Shaheen: the women’s island, e-scooty charging and a private lounge.' },
  { p: [ZONES.ev.x0 + 4, 18, ZONES.ev.z0 - 4], look: ctr(ZONES.ev, 2), area: 'ev', caption: 'Electro EV hub under the solar carport, with an AC lounge and coffee bar.' },
  { p: [C.x1 + 8, 17, canopyC[2]], look: [canopyC[0], 3, canopyC[2]], area: 'forecourt', caption: 'Sixteen fuelling points on four islands; island 1 is the prepaid Fast Lane.' },
  { p: [canopyC[0], 17, ZONES.frontage.z0 - 2], look: [canopyC[0], 2, canopyC[2]], area: 'forecourt' },
  { p: [ZONES.moto.x1 + 4, 16, ZONES.moto.z0 - 8], look: ctr(ZONES.moto, 1), area: 'moto', caption: 'The motorcycle island with free helmet care: visors cleaned while you fuel.' },
  { p: [ZONES.rainwater.x1 + 3, 18, ZONES.autowash.z0 - 4], look: ctr(ZONES.autowash, 2), area: 'wash', caption: 'AutoWash, with the rainwater-harvesting and water-recycling corner beside it.' },
  { p: [ZONES.tankerBay.x0 - 4, 18, ZONES.tankerBay.z0 - 10], look: ctr(ZONES.tankFarm, 0), area: 'tanker', caption: 'Tanker bay and tank farm: a drive-through path, never reversing; spill-contained fill points.' },
  { p: [ZONES.autocare.x1 + 4, 18, ZONES.autocare.z0 - 6], look: ctr(ZONES.autocare, 2), area: 'autocare', caption: 'AutoCare: service bays for oil change, tyres and batteries.' },
  { p: [ZONES.parking.x0 + 6, 22, ZONES.parking.z0], look: ctr(ZONES.park, 2), area: 'park', caption: 'Parking, then the family garden behind its wall.' },
  { p: [ZONES.lake.cx - 16, 16, ZONES.parkWall.z + 1], look: [ZONES.lake.cx, 0, ZONES.lake.cz], area: 'lake', caption: 'The garden pond: ducks, ripples and a quiet bench walk.' },
  { p: [ZONES.park.x1 - 8, 20, ZONES.park.z0 + 4], look: [ZONES.lake.cx - 10, 2, ZONES.lake.cz], area: 'park' },
  { p: [ZONES.driveThru.x + 6, 20, ZONES.building.z1 + 4], look: [pad.x, pad.y, pad.z], area: 'roof', caption: 'Back to the roof pad. Thank you for flying the PSO Hyderabad Flagship.' },
  { p: [pad.x + 3, pad.y + 10, pad.z + 4], look: [pad.x, pad.y, pad.z] },
  { p: [pad.x, pad.y + 6, pad.z], look: canopyC },
];
export const droneTourPoints = droneTour.map((t) => t.p);
export const droneTourCaptions = droneTour.map((t, i) => (t.caption ? { index: i, area: t.area, text: t.caption } : null)).filter(Boolean);

/** Default waypoint loop (used when the player has not clicked any): the plot's perimeter. */
export const DEFAULT_WAYPOINTS = [
  [SITE.x1 - 14, 18, ZONES.frontage.z0 + 2], [SITE.x0 + 14, 18, ZONES.frontage.z0 + 2],
  [SITE.x0 + 14, 20, ZONES.parking.z1], [SITE.x1 - 14, 20, ZONES.parking.z1],
];
export const ORBITS = [
  { id: 'canopy', name: 'the canopy', c: canopyC, r: 30, h: 20 },
  { id: 'shaheen', name: 'the Shaheen island', c: ctr(ZONES.shaheenCanopy, 3), r: 18, h: Math.max(15, PYLON.h + 4) },
  { id: 'park', name: 'the family garden', c: ctr(ZONES.park, 1), r: 22, h: 24 },
];
