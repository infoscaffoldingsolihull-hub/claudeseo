// Pure audio maths for the mixer (no DOM, no Web Audio) so it can be unit-tested
// on synthetic geometry: Doppler, occlusion, reverb zone, footstep surface,
// Dolbear's cricket law, bird activity by time/weather, distance gain.
import { ZONES, pavedRects, inRect, ROAD } from '../site/plan.js';

export const SPEED_OF_SOUND = 343;
/** Indoor zones: being inside one while the source is outside (or vice versa) occludes. */
export const INDOOR = ['shopStop', 'vibe', 'washrooms', 'musalla', 'shaheenLounge', 'evLounge'];
export function indoorZone(x, z) { for (const id of INDOOR) if (inRect(ZONES[id], x, z)) return id; return null; }

/**
 * Doppler pitch factor for a source moving with velocity vs and a listener with vl
 * (both {x,y,z} m/s). Positive closing speed raises pitch. Clamped to 0.5..2.
 */
export function dopplerFactor(src, vs, lis, vl = { x: 0, y: 0, z: 0 }, c = SPEED_OF_SOUND) {
  const dx = lis.x - src.x, dy = (lis.y || 0) - (src.y || 0), dz = lis.z - src.z, d = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / d, uy = dy / d, uz = dz / d; // unit vector source -> listener
  const vsr = vs.x * ux + (vs.y || 0) * uy + vs.z * uz; // source speed toward listener
  const vlr = -(vl.x * ux + (vl.y || 0) * uy + vl.z * uz); // listener speed toward source
  const f = (c + Math.max(-c * 0.5, Math.min(c * 0.5, vlr))) / (c - Math.max(-c * 0.5, Math.min(c * 0.5, vsr)));
  return Math.max(0.5, Math.min(2, f));
}
/** Occlusion between listener and source: { cutoff Hz, gain }. Different indoor/outdoor zones -> muffled. */
export function occlusion(lis, src) {
  const a = indoorZone(lis.x, lis.z), b = indoorZone(src.x, src.z);
  if (a === b) return { cutoff: 20000, gain: 1, occluded: false };
  if (a && b) return { cutoff: 450, gain: 0.3, occluded: true }; // two walls
  return { cutoff: 800, gain: 0.5, occluded: true };
}
/** Reverb zone id for a listener position (see REVERB_ZONES in soundrecipes.js). */
export function reverbZone(x, z, y = 1.6) {
  if (inRect(ZONES.washrooms, x, z)) return 'washroom';
  if (inRect(ZONES.musalla, x, z)) return 'quiet';
  if (inRect(ZONES.vibe, x, z)) return 'cafe';
  if (inRect(ZONES.shopStop, x, z)) return 'store';
  if (inRect(ZONES.shaheenLounge, x, z) || inRect(ZONES.evLounge, x, z)) return 'lounge';
  if (inRect(ZONES.autowash, x, z) && y < 5) return 'tunnel';
  const under = (r) => inRect(r, x, z) && y < (r.soffit || 6);
  if (under(ZONES.canopy) || under(ZONES.moto) || under(ZONES.shaheenCanopy)) return 'canopy';
  return 'open';
}
/** True when the point is under a roof (rain drums on it rather than on you). */
export function underRoof(x, z, y = 1.6) {
  const under = (r) => inRect(r, x, z) && y < (r.soffit || 7);
  return under(ZONES.canopy) || under(ZONES.moto) || under(ZONES.shaheenCanopy) || !!indoorZone(x, z) || inRect(ZONES.building, x, z) || (inRect(ZONES.autowash, x, z) && y < 5);
}
/** Footstep surface at a position. wet>0.35 on outdoor hard surfaces becomes 'wet'. */
export function surfaceAt(x, z, wet = 0) {
  const ind = indoorZone(x, z);
  if (ind === 'vibe') return 'wood';
  if (ind === 'musalla') return 'carpet';
  if (ind) return 'tile';
  if (inRect(ZONES.building, x, z)) return 'tile';
  const L = ZONES.lake; const lx = (x - L.cx) / (L.rx + 2.5), lz = (z - L.cz) / (L.rz + 2.5);
  if (inRect(ZONES.park, x, z) && lx * lx + lz * lz < 1) return 'wood'; // lakeside deck
  let s = null;
  if (z < ROAD.footSouth.z0 + 0.0001 && z > ROAD.north.z0) s = 'asphalt';
  else if (z <= ZONES.frontage.z1 && z >= ROAD.footSouth.z0 - 0.0001) s = 'pavers'; // frontage lane, gates and the roadside footpath
  else if (pavedRects().some((r) => inRect(r, x, z))) s = 'pavers';
  else if (inRect(ZONES.park, x, z) && Math.abs(x - ZONES.parkWall.gateX) < 2) s = 'gravel';
  else s = 'grass';
  if (wet > 0.35 && s !== 'grass') return 'wet';
  return s;
}
/** Distance (m) from a point to the nearest edge of the main road's carriageways (0 when on the road). */
export function roadDistance(x, z) {
  const z0 = ROAD.north.z0, z1 = ROAD.south.z1;
  return z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
}
/**
 * Traffic density 0..1 on the Hyderabad road by hour: a morning peak (~9:00), a long evening
 * peak (~18:30), a softer midday plateau and quiet small hours. `live` (0..1, from the traffic
 * service's vehicle count) is blended in when known so the bed follows what you can see.
 */
export function trafficDensity(hour, live = null) {
  const h = ((hour % 24) + 24) % 24, g = (c, w) => Math.exp(-Math.pow((h - c) / w, 2));
  let d = 0.12 + 0.88 * Math.max(g(9, 1.6), g(18.5, 2.2), 0.7 * g(13.5, 3.2), 0.45 * g(22, 1.5));
  if (h < 5) d = Math.min(d, 0.12 + 0.05 * h / 5);
  if (Number.isFinite(live)) d = 0.5 * d + 0.5 * Math.max(0, Math.min(1, live));
  return Math.max(0, Math.min(1, d));
}
/**
 * Gains of the layered road bed for a listener `d` metres from the carriageway.
 *  near: tyre hiss and pass swells (played positionally at the kerb lane, so distance also rolls it off);
 *  far:  the continuous low rumble, falling with distance more slowly; rises with height (a drone hears more road);
 *  city: the distant Hyderabad bed, always present, a little louder by day.
 * Indoors every layer is ducked (the engine also low-passes it); calm mode trims all three.
 */
export function roadLayers(d, density, { inside = false, calm = false, height = 0, hour = 12 } = {}) {
  const k = calm ? 0.7 : 1, dn = Math.max(0, Math.min(1, density));
  const lift = 1 + Math.min(1, Math.max(0, height - 2) / 40) * 0.6;
  let near = dn * 0.9 * Math.pow(Math.max(0, 1 - d / 160), 1.3);
  let far = dn * 0.6 * lift / (1 + d / 70);
  const h = ((hour % 24) + 24) % 24, day = h > 6 && h < 23 ? 1 : 0.6;
  let city = (0.16 + 0.12 * dn) * day;
  if (inside) { near *= 0.2; far *= 0.35; city *= 0.4; }
  return { near: near * k, far: far * k, city: city * k };
}
/** Mean seconds between audible rickshaw / motorcycle passes at a traffic density (none beyond ~140 m). */
export function passInterval(density, d, calm = false) {
  if (d > 140) return Infinity;
  const dn = Math.max(0.05, Math.min(1, density));
  return (5 + 16 * (1 - dn)) * (calm ? 1.8 : 1) * (1 + d / 90);
}
/** Night factor for the canopy's LED-driver hum (0 by day, 1 deep at night), heard only near the canopy. */
export function canopyHumGain(night, distToCanopy, calm = false) {
  const n = Math.max(0, Math.min(1, night));
  return n * 0.5 * Math.max(0, 1 - distToCanopy / 25) * (calm ? 0.6 : 1);
}
/** Distance from a point to a rectangle (0 inside). */
export function rectDistance(r, x, z) { return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)); }

/**
 * Dolbear's law (1897), Celsius form for the snowy tree cricket, used here as an
 * APPROXIMATE rule for generic field crickets: chirps per minute N = 7·T − 30.
 * Clamped to [0, 220]; below ~6 °C crickets are silent.
 */
export function dolbearChirpsPerMin(tempC) { return Math.max(0, Math.min(220, 7 * tempC - 30)); }
/** Inverse-distance gain like the Web Audio 'inverse' model (for culling and tests). */
export function inverseGain(d, ref = 1, roll = 1) { return ref / (ref + roll * (Math.max(d, ref) - ref)); }

/** Bird activity 0..1 by species group, hour and weather. Dawn peak, silent in storms. */
export function birdActivity(kind, hour, { storm = 0, rain = 0, calm = false } = {}) {
  const h = ((hour % 24) + 24) % 24;
  const g = (c, w) => Math.exp(-Math.pow((h - c) / w, 2));
  let a;
  if (kind === 'night') a = Math.max(g(19.3, 0.9), g(23.5, 2.5) * 0.6, g(4.2, 1) * 0.7); // owlet: dusk and night
  else if (kind === 'cuckoo') a = Math.max(g(6.2, 1.2), 0.55 * g(10, 3.5), 0.35 * g(16.5, 2)); // koel/cuckoo: dawn peak, morning/daytime
  else if (kind === 'kite') a = g(13, 3.5) * 0.8;
  else if (kind === 'roost') a = Math.max(g(6.5, 1.3), g(18.3, 1.1)) * 0.9 + 0.15 * g(12, 5); // crows, parakeets at dawn and dusk
  else a = Math.max(g(6.3, 1.4), 0.45 * g(11, 4), 0.6 * g(17.8, 1.2)); // songbirds
  if (kind !== 'night' && (h < 4.8 || h > 20)) a *= 0.03;
  a *= 1 - Math.min(1, storm * 1.2);
  a *= 1 - Math.min(0.85, rain * 0.9);
  if (calm) a *= 0.6;
  return Math.max(0, Math.min(1, a));
}
/** Which species group a bird belongs to for activity. */
export const BIRD_GROUP = {
  koel: 'cuckoo', cuckoo: 'cuckoo', hawkCuckoo: 'cuckoo', owlet: 'night', kite: 'kite', crow: 'roost', parakeet: 'roost',
  myna: 'song', bulbul: 'song', magpieRobin: 'song', sparrow: 'song', laughingDove: 'song', hoopoe: 'song', pigeon: 'song', peafowl: 'roost', duck: 'song', swan: 'song',
};
/** Map loose species/breed strings from other modules to recipe names. */
export function recipeForAnimal(species = '', breed = '', vocal = '') {
  const s = `${species} ${breed}`.toLowerCase(), v = String(vocal || '').toLowerCase();
  if (/chow/.test(s)) return 'dogChow';
  if (/husky/.test(s)) return /talk/.test(v) ? 'dogHuskyTalk' : /howl/.test(v) ? 'dogHuskyHowl' : 'dogHuskyTalk';
  if (/corgi/.test(s)) return 'dogCorgi';
  if (/pug/.test(s)) return 'dogPug';
  if (/retriever|golden/.test(s)) return 'dogRetriever';
  if (/beagle/.test(s)) return 'dogBeagle';
  if (/shepherd|gsd|alsatian/.test(s)) return 'dogGSD';
  if (/labrador|lab\b/.test(s)) return 'dogLab';
  if (/dog/.test(s)) return 'dogLab';
  if (/cat|kitten/.test(s)) return /purr/.test(v) ? 'catPurr' : /chirp/.test(v) ? 'catChirp' : /trill/.test(v) ? 'catTrill' : 'catMeow';
  if (/horse|pony|marwari|arabian/.test(s)) return /nicker/.test(v) ? 'horseNicker' : /snort/.test(v) ? 'horseSnort' : /hoof|step|walk/.test(v) ? 'hoofSoft' : 'horseWhinny';
  if (/fawn/.test(s)) return 'fawnMew';
  if (/deer|chital|stag/.test(s)) return /mew/.test(v) ? 'fawnMew' : 'deerBleat';
  if (/parrot|macaw|cockatoo|lorikeet/.test(s)) return /whistle/.test(v) ? 'parrotWhistle' : /mimic/.test(v) ? 'parrotMimic' : 'parrotSquawk';
  if (/parakeet/.test(s)) return 'parakeet';
  if (/peafowl|peacock|peahen/.test(s)) return 'peafowl';
  if (/duck|mallard/.test(s)) return 'duck';
  if (/swan/.test(s)) return 'swan';
  if (/goat/.test(s)) return 'goatBleat';
  if (/rabbit|bunny/.test(s)) return 'rabbitThump';
  if (/koel/.test(s)) return 'koel';
  if (/hawk.?cuckoo/.test(s)) return 'hawkCuckoo';
  if (/cuckoo/.test(s)) return 'cuckoo';
  if (/crow/.test(s)) return 'crow';
  if (/myna/.test(s)) return 'myna';
  if (/bulbul/.test(s)) return 'bulbul';
  if (/magpie|robin/.test(s)) return 'magpieRobin';
  if (/sparrow/.test(s)) return 'sparrow';
  if (/dove/.test(s)) return 'laughingDove';
  if (/hoopoe/.test(s)) return 'hoopoe';
  if (/owl/.test(s)) return 'owlet';
  if (/kite/.test(s)) return 'kite';
  if (/pigeon/.test(s)) return 'pigeon';
  return null;
}
/** Size (0.3 small .. 2 large) -> playback-rate factor; mood -> gain. */
export function sizeRate(size = 1) { return Math.max(0.75, Math.min(1.35, Math.pow(1 / Math.max(0.3, size), 0.18))); }
export function moodGain(mood) {
  if (typeof mood === 'number') return 0.6 + 0.5 * Math.max(0, Math.min(1, mood));
  return { happy: 1, excited: 1.15, alert: 1.1, calm: 0.7, sleepy: 0.45, content: 0.8 }[mood] ?? 0.85;
}
