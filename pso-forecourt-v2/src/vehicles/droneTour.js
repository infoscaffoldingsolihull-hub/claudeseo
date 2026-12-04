// STATION TOUR — the authored drone flight over the whole site (pure data).
// Reused by the drone's Station Tour autopilot and by the exhibition's attract
// mode: ctx.services.vehicles.drone.tour(points?, { onCaption }).
// Each point: p = [x, y, z] (flight path, metres), look = [x, y, z] (where the
// gimbal points), caption (shown when the drone reaches the point), area id.
// Altitudes keep >= 6 m above every roof (canopy roof 7.6 m) and clear of the
// 14 m pylon and the frontage trees.
import { ZONES, PYLON } from '../site/plan.js';

const pad = ZONES.roofPad;
export const droneTour = [
  { p: [pad.x, pad.y + 0.2, pad.z], look: [0, 4, -30] },
  { p: [pad.x, pad.y + 12, pad.z - 2], look: [0, 4, -30], area: 'roof', caption: 'Lift-off from the roof pad above Shop Stop and VIBE Café.' },
  { p: [10, 26, -14], look: [0, 4, -32], area: 'canopy', caption: 'The dendriform canopy: steel trees branching into a lattice of lit coffers.' },
  { p: [34, 30, -84], look: [10, 4, -40], area: 'road', caption: 'The Hyderabad road. Traffic keeps left, so the IN gate is upstream, in the east.' },
  { p: [64, 22, -74], look: [72, 3, -57], area: 'entry', caption: 'Entry gantry: plate recognition and a personalised welcome for opted-in customers.' },
  { p: [PYLON.x - 18, 20, PYLON.z + 14], look: [52, 3, -31], area: 'shaheen', caption: 'PSO Shaheen: the women’s island, e-scooty charging and a private lounge.' },
  { p: [82, 20, -6], look: [56, 2, 2], area: 'ev', caption: 'Electro EV hub under the solar carport, with an AC lounge and coffee bar.' },
  { p: [36, 17, -30], look: [0, 3, -30], area: 'forecourt', caption: 'Sixteen fuelling points on four islands; island 1 is the prepaid Fast Lane.' },
  { p: [0, 15, -53], look: [0, 2, -31], area: 'forecourt' },
  { p: [-28, 15, -50], look: [-42, 2, -31], area: 'moto', caption: 'The motorcycle island with free helmet care: visors cleaned while you fuel.' },
  { p: [-62, 19, -48], look: [-76, 2, -26], area: 'wash', caption: 'AutoWash, with the rainwater-harvesting and water-recycling corner beside it.' },
  { p: [-30, 19, -24], look: [-14, 0, -9], area: 'tanker', caption: 'Tanker bay and tank farm: a drive-through path, never reversing; spill-contained fill points.' },
  { p: [-58, 18, -12], look: [-56, 2, 8], area: 'autocare', caption: 'AutoCare: three service bays, oil change, tyres and batteries.' },
  { p: [-48, 24, 30], look: [0, 2, 50], area: 'park', caption: 'Parking, then the family mini park, PSO Bagh, behind its wall.' },
  { p: [2, 16, 44], look: [18, 0, 52], area: 'lake', caption: 'The lake: ducks, waves and a quiet bench walk.' },
  { p: [46, 22, 56], look: [12, 2, 40], area: 'park' },
  { p: [30, 22, 24], look: [pad.x, pad.y, pad.z], area: 'roof', caption: 'Back to the roof pad. Thank you for flying the PSO Hyderabad Flagship.' },
  { p: [pad.x + 3, pad.y + 10, pad.z + 4], look: [pad.x, pad.y, pad.z] },
  { p: [pad.x, pad.y + 4, pad.z], look: [0, 4, -30] },
];
export const droneTourPoints = droneTour.map((t) => t.p);
export const droneTourCaptions = droneTour.map((t, i) => (t.caption ? { index: i, area: t.area, text: t.caption } : null)).filter(Boolean);

/** Default waypoint loop (used when the player has not clicked any). */
export const DEFAULT_WAYPOINTS = [[40, 18, -50], [-40, 18, -50], [-40, 20, 30], [40, 20, 30]];
export const ORBITS = [
  { id: 'canopy', name: 'the canopy', c: [0, 4, -30], r: 42, h: 22 },
  { id: 'shaheen', name: 'the Shaheen island', c: [52, 3, -31], r: 26, h: 15 },
  { id: 'park', name: 'PSO Bagh park', c: [0, 1, 52], r: 46, h: 24 },
];
