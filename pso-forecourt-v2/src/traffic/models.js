// VEHICLE MODELS (C8) — original, unbranded Pakistani street vehicles.
// createVehicle(type, {rng, color, plate, driver=true, passengers=0, lod=true}) ->
//   { root, type, kind, length, width, height, wheels[], fillerSide:+1|-1, fillerOffset:{x,y,z}, driverSeat:{x,y,z},
//     seats:[{x,y,z,anim}], occupants[], setLights({head,brake,left,right,hazard,beacon}), setWipers(on), setWindow(open),
//     setEngine(on), update(dt, speed, steer), dispose(), plate:{text,year} }
// Local frame: root at road level, FORWARD = +Z, vehicle's LEFT = +X (driver sits on the RIGHT, -X: right-hand drive).
// fillerSide = sign of fillerOffset.x (+1 = filler on the vehicle's left).  head: true|false|'auto' ('auto' = on at
// dusk/night/rain from U.uNight / U.uWet). Indicators blink at 1.5 Hz (photo-safe). Wheels: array of Object3Ds that
// spin about local X; .userData.steer marks steerable ones, .userData.r the radius, .steerPivot the steering Group.
// NOTE: never name it .pivot: three.js r17x+ reads Object3D.pivot as a Vector3 in updateMatrix(), and a Group there
// writes NaN into the wheel matrix, which poisons the sun's shadow map (scenes washed out white).
// Geometry is built once per type and shared; materials are shared (state swaps materials, never clones them);
// only the plate is per-vehicle (a slot in a shared atlas). Near LOD ≈ 15–24 draw calls, mid 4, far 2.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std, wetify, U, BRAND } from '../engine/materials.js';
import { makePlate } from '../sim/plates.js';
import { createHumanoid } from '../people/humanoid.js';
import { randomPerson } from '../people/persons.js';
import { dirtTexture, allocPlate, truckArtTexture, psoTankerTexture, liveryTexture, canopyTexture, lightPoolTexture } from './vtex.js';

export const VEHICLE_TYPES = ['hatch800', 'sedan', 'midsedan', 'suv', 'pickup', 'van', 'minibus', 'bus', 'truckArt', 'waterTanker', 'psoTanker', 'rickshaw', 'chingchi', 'moto70', 'moto125', 'scooter', 'escooty', 'bicycle', 'donkeyCart', 'ambulance'];
export const CAR_COLORS = [0xf2f2f0, 0xf2f2f0, 0xe9e9e6, 0xb9bcc0, 0x8d9196, 0x1b1d20, 0x5a1a22, 0x1f2f55, 0xc9bfa6, 0xa01f1f, 0x2e4d5a, 0x6e6e70, 0xd8d0c0];
const KIND = { hatch800: 'car', sedan: 'car', midsedan: 'car', suv: 'car', pickup: 'car', van: 'car', ambulance: 'car', minibus: 'bus', bus: 'bus', truckArt: 'truck', waterTanker: 'truck', psoTanker: 'truck', rickshaw: 'three', chingchi: 'three', moto70: 'moto', moto125: 'moto', scooter: 'moto', escooty: 'moto', bicycle: 'cycle', donkeyCart: 'cart' };
export const vehicleKind = (t) => KIND[t] || 'car';

/* ---------------- shared materials ---------------- */
let M = null;
function mats() {
  if (M) return M;
  const em = (c, i, base = 0x000000) => { const m = new THREE.MeshStandardMaterial({ color: base, emissive: c, emissiveIntensity: i, roughness: 0.25 }); return m; };
  M = {
    trim: std({ color: 0x17181a, roughness: 0.55 }),
    rubber: std({ color: 0x151515, roughness: 0.92 }),
    rim: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.9 }),
    rimSteel: std({ color: 0x3a3d40, roughness: 0.5, metalness: 0.6 }),
    chrome: std({ color: 0xe6e8ea, roughness: 0.1, metalness: 1 }),
    interior: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.85 }),
    glass: wetify(new THREE.MeshPhysicalMaterial({ color: 0x1c262c, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.7, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false })),
    glassFar: std({ color: 0x1a2328, roughness: 0.1, metalness: 0.3 }),
    headOff: new THREE.MeshStandardMaterial({ color: 0xdfe6ec, roughness: 0.08, metalness: 0.3 }),
    headOn: em(0xfff2dc, 3.2, 0xffffff),
    tailOff: new THREE.MeshStandardMaterial({ color: 0x6a0c0c, roughness: 0.15, emissive: 0x300000, emissiveIntensity: 1 }),
    tailOn: em(0xff1a10, 1.6, 0x400000),
    brake: em(0xff2014, 5, 0x500000),
    indOff: new THREE.MeshStandardMaterial({ color: 0x8a5a14, roughness: 0.15 }),
    indOn: em(0xffa21a, 4.5, 0x603000),
    beaconR: em(0xff2020, 5), beaconB: em(0x2050ff, 5), beaconOff: new THREE.MeshStandardMaterial({ color: 0x552222, roughness: 0.2 }),
    lampsMid: new THREE.MeshBasicMaterial({ vertexColors: true }),
    pool: new THREE.MeshBasicMaterial({ map: lightPoolTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    canvasBlack: std({ map: canopyTexture('rickshaw'), roughness: 0.9 }),
    canvasRed: std({ map: canopyTexture('chingchi'), roughness: 0.9 }),
    truckArt: std({ map: truckArtTexture(5), roughness: 0.45, physical: true, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    psoTank: std({ map: psoTankerTexture(), roughness: 0.3, metalness: 0.2, physical: true, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    liveryBus: std({ map: liveryTexture('bus'), roughness: 0.4, physical: true, clearcoat: 0.6 }),
    liveryMini: std({ map: liveryTexture('minibus'), roughness: 0.4, physical: true, clearcoat: 0.6 }),
    liveryAmb: std({ map: liveryTexture('ambulance'), roughness: 0.4, physical: true, clearcoat: 0.6 }),
    liveryWater: std({ map: liveryTexture('water'), roughness: 0.4, metalness: 0.2 }),
    wood: std({ color: 0x8a5a32, roughness: 0.85 }),
    metal: std({ color: 0x6d7175, roughness: 0.5, metalness: 0.7 }),
    engine: std({ color: 0x55585c, roughness: 0.55, metalness: 0.6 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.75 }),
    donkey: std({ color: 0x77706a, roughness: 0.95 }), donkeyDark: std({ color: 0x3a3532, roughness: 0.9 }),
    harness: std({ color: 0x8c1c24, roughness: 0.7 }),
  };
  for (const [k, m] of Object.entries(M)) m.name = 'veh-' + k;
  return M;
}
const paintCache = new Map();
/** Clear-coat car paint (shared per colour) with the road-dust gradient map. */
export function paintMaterial(color) {
  const key = color >>> 0;
  if (paintCache.has(key)) return paintCache.get(key);
  const c = new THREE.Color(color); const hsl = {}; c.getHSL(hsl);
  const metallic = hsl.s < 0.25 && hsl.l > 0.3 && hsl.l < 0.85;
  const m = std({ physical: true, color, map: dirtTexture(), roughness: metallic ? 0.32 : 0.42, metalness: metallic ? 0.55 : 0.05, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
  m.name = 'paint-' + key.toString(16); paintCache.set(key, m); return m;
}
let nightFrame = -1;
function tickShared() { // once per frame: headlight pool fades with night
  if (nightFrame === U.uTime.value) return; nightFrame = U.uTime.value;
  const n = U.uNight.value, mm = mats();
  mm.pool.opacity = 0.02 + 0.16 * n; // soft road spill; bright cones washed out the night road
  mm.lampsMid.color.setScalar(0.25 + 1.6 * n);
}

/* ---------------- geometry helpers ---------------- */
const tmpM = new THREE.Matrix4();
function norm(g) { // non-indexed, position+normal+uv only
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}
function merge(list) { const g = mergeGeometries(list.map(norm), false); list.forEach((x) => x.dispose?.()); return g; }
function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(tmpM.makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); return g; }
function rbox(w, h, d, r, x, y, z) { // rounded box via extruded rounded rect
  const s = new THREE.Shape(); const hw = w / 2 - r, hh = h / 2 - r;
  s.moveTo(-hw, -h / 2); s.lineTo(hw, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh); s.lineTo(w / 2, hh); s.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  s.lineTo(-hw, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh); s.lineTo(-w / 2, -hh); s.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 }); g.translate(x, y, z - d / 2); return g;
}
function cyl(r1, r2, h, x, y, z, axis = 'y', seg = 12) { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; }
/** Side profile [z,y] polygon extruded across the width (X), with rounded bevels. */
function extrudeProfile(pts, width, bevel = 0.05, seg = 3) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  const depth = Math.max(0.01, width - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 6 });
  g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); // shape x(length) -> +Z, extrude -> X
  return g;
}
/** Bottom edge with wheel arches, from rear (z=-L/2) to front. */
function archBottom(L, sill, axles, R) {
  const pts = [[-L / 2, sill]];
  for (const az of [...axles].sort((a, b) => a - b)) {
    pts.push([az - R, sill]); for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; pts.push([az + R * Math.cos(a), Math.max(sill, R * 0.78 + R * Math.sin(a))]); }
    pts.push([az + R, sill]);
  }
  pts.push([L / 2, sill]); return pts;
}
function setBodyUV(g, L, H) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / L + 0.5, Math.min(1, Math.max(0, p.getY(i) / H))); return g; }
function wheelGeo(r, w, steel) {
  const rimR = r * (steel ? 0.6 : 0.66);
  const prof = [[rimR, -w / 2], [r - 0.03, -w / 2], [r, -w / 2 + 0.03], [r, w / 2 - 0.03], [r - 0.03, w / 2], [rimR, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  const tyre = new THREE.LatheGeometry(prof, 20); tyre.rotateZ(Math.PI / 2);
  const parts = [cyl(rimR, rimR, w * 0.85, 0, 0, 0, 'x', 16), cyl(rimR * 0.28, rimR * 0.28, w * 0.95, 0, 0, 0, 'x', 8)];
  const sp = steel ? 0 : 5;
  for (let i = 0; i < sp; i++) { const a = i / sp * Math.PI * 2; parts.push(box(0.02, rimR * 0.9, rimR * 0.2, w * 0.44, Math.cos(a) * rimR * 0.45, Math.sin(a) * rimR * 0.45, a, 0, 0)); }
  return { tyre: norm(tyre), rim: merge(parts) };
}

/* ---------------- specs for the generic body builder ---------------- */
// d = distance from the front bumper. belt = beltline, ws = windscreen base d, rf/rr = roof front/rear d, rb = rear glass base d.
const SPECS = {
  hatch800: { L: 3.4, W: 1.48, H: 1.42, clr: 0.16, r: 0.27, fo: 0.62, ro: 0.6, belt: 0.86, nose: 0.66, ws: 1.05, rf: 1.65, rr: 3.0, rb: 3.32, tail: 0.84, seats: 4, filler: -1 },
  sedan: { L: 4.3, W: 1.7, H: 1.47, clr: 0.16, r: 0.31, fo: 0.85, ro: 0.95, belt: 0.92, nose: 0.72, ws: 1.35, rf: 2.0, rr: 3.1, rb: 3.55, tail: 0.95, trunk: true, seats: 5, filler: -1 },
  midsedan: { L: 4.6, W: 1.78, H: 1.46, clr: 0.15, r: 0.32, fo: 0.9, ro: 1.0, belt: 0.93, nose: 0.74, ws: 1.45, rf: 2.15, rr: 3.3, rb: 3.82, tail: 0.97, trunk: true, seats: 5, filler: 1 },
  suv: { L: 4.7, W: 1.86, H: 1.8, clr: 0.22, r: 0.37, fo: 0.88, ro: 0.95, belt: 1.12, nose: 0.98, ws: 1.25, rf: 1.85, rr: 4.45, rb: 4.62, tail: 1.1, seats: 5, filler: -1, rails: true },
  pickup: { L: 5.3, W: 1.85, H: 1.8, clr: 0.24, r: 0.37, fo: 0.9, ro: 1.3, belt: 1.12, nose: 0.98, ws: 1.35, rf: 1.95, rr: 3.0, rb: 3.1, tail: 1.1, bed: 3.2, seats: 5, filler: -1 },
  van: { L: 4.4, W: 1.69, H: 1.92, clr: 0.18, r: 0.3, fo: 0.55, ro: 0.75, belt: 1.05, nose: 0.92, ws: 0.6, rf: 1.05, rr: 4.3, rb: 4.36, tail: 1.05, seats: 8, filler: -1 },
  ambulance: { L: 4.9, W: 1.75, H: 2.25, clr: 0.18, r: 0.31, fo: 0.6, ro: 0.85, belt: 1.08, nose: 0.95, ws: 0.65, rf: 1.15, rr: 4.8, rb: 4.86, tail: 1.08, seats: 2, filler: -1, livery: 'liveryAmb', beacon: true, noRearGlass: true },
  minibus: { L: 6.2, W: 2.0, H: 2.6, clr: 0.22, r: 0.36, fo: 0.95, ro: 1.5, belt: 1.35, nose: 1.15, ws: 0.95, rf: 1.4, rr: 6.1, rb: 6.15, tail: 1.3, seats: 12, filler: -1, livery: 'liveryMini', dualRear: true },
  bus: { L: 11.0, W: 2.5, H: 3.15, clr: 0.3, r: 0.5, fo: 2.2, ro: 3.0, belt: 1.55, nose: 1.4, ws: 0.15, rf: 0.45, rr: 10.9, rb: 10.95, tail: 1.5, seats: 30, filler: -1, livery: 'liveryBus', dualRear: true },
};

const geoCache = new Map();
/** Build (once per type) the shared geometry sets for a profile-bodied vehicle. */
function carGeometry(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const S = SPECS[type]; const { L, W, H, clr, r, fo, ro, belt, nose, ws, rf, rr, rb, tail } = S;
  const Z = (d) => L / 2 - d; // distance from front -> local z
  const axF = Z(fo), axR = -L / 2 + ro;
  const R = r + 0.05;
  // lower body profile (z,y)
  const top = [[Z(0), nose - 0.06], [Z(0.06), nose], [Z(ws * 0.55), (nose + belt) / 2 + 0.02], [Z(ws), belt]];
  if (S.trunk) top.push([Z(rb), belt], [Z(rb + 0.15), tail + 0.02], [Z(L - 0.06), tail], [Z(L), tail - 0.08]);
  else if (S.bed) top.push([Z(S.rb), belt], [Z(S.rb), tail], [Z(L - 0.04), tail], [Z(L), tail - 0.06]);
  else top.push([Z(rb), belt], [Z(L), tail - 0.04]);
  const bottom = archBottom(L, clr + 0.12, [axF, axR], R);
  const lower = extrudeProfile([...top, [-L / 2, clr + 0.14], ...bottom.slice(1, -1), [L / 2, clr + 0.14]], W, Math.min(0.08, W * 0.05));
  // greenhouse (glass) with tumblehome
  const tg = type === 'bus' || type === 'minibus' ? 0.04 : 0.12;
  const gh = [[Z(ws), belt - 0.02], [Z(rf), H - 0.04], [Z(rr), H - 0.04], [Z(rb), belt - 0.02]];
  const glass = extrudeProfile(gh, W - tg, 0.03, 2);
  // roof + pillars in paint
  const paint = [lower, extrudeProfile([[Z(rf - 0.06), H - 0.06], [Z(rf + 0.1), H + 0.005], [Z(rr - 0.1), H + 0.005], [Z(rr + 0.06), H - 0.06]], W - tg + 0.03, 0.025, 2)];
  const sideX = (W - tg) / 2 + 0.006;
  const pillar = (d0, y0, d1, y1, wdt = 0.07) => { const z0 = Z(d0), z1 = Z(d1); const len = Math.hypot(z1 - z0, y1 - y0); const ang = Math.atan2(y1 - y0, z1 - z0);
    for (const sx of [-1, 1]) paint.push(box(0.03, wdt, len, sx * sideX, (y0 + y1) / 2, (z0 + z1) / 2, -ang, 0, 0)); };
  pillar(ws, belt, rf, H - 0.04);
  if (!S.noRearGlass) pillar(rb, belt, rr, H - 0.04, 0.12); else for (const sx of [-1, 1]) paint.push(box(0.03, H - belt, 0.25, sx * sideX, (H + belt) / 2, Z(rr) + 0.12));
  const doors = []; // door split positions (d from front)
  if (type === 'bus' || type === 'minibus') { const n = type === 'bus' ? 8 : 4; for (let i = 1; i < n; i++) { const d = rf + (rr - rf) * i / n; pillar(d, belt, d, H - 0.04, 0.08); } }
  else if (type === 'van' || type === 'ambulance') { pillar(ws + 0.8, belt, ws + 0.8, H - 0.04, 0.1); doors.push(ws + 0.02, ws + 0.8); if (type === 'ambulance') { for (const sx of [-1, 1]) paint.push(box(0.03, H - belt - 0.05, rr - ws - 1.3, sx * sideX, (H + belt) / 2, Z((ws + 1.0 + rr) / 2))); } }
  else { const bp = (rf + rr) / 2 - (S.trunk ? 0.05 : 0.15); pillar(bp, belt, bp + 0.04, H - 0.04, 0.09); doors.push(ws + 0.05, bp); if (S.seats >= 5 && type !== 'pickup' || type === 'pickup') doors.push(Math.min(rb, bp + 0.95)); }
  if (S.rails) for (const sx of [-1, 1]) paint.push(box(0.04, 0.04, rr - rf - 0.2, sx * (W / 2 - 0.2), H + 0.04, Z((rf + rr) / 2)));
  // mirrors
  for (const sx of [-1, 1]) paint.push(rbox(0.07, 0.11, 0.16, 0.03, sx * (W / 2 + 0.07), belt + 0.08, Z(ws + 0.12)));
  const paintGeo = setBodyUV(merge(paint), L, H);
  // trim: bumpers, grille, belt mouldings, panel gaps, door handles (chrome separately), wheel-arch liners, window seals
  const trim = [];
  const bw = W - 0.04;
  trim.push(rbox(bw, 0.2, 0.12, 0.05, 0, clr + 0.18, L / 2 - 0.02), rbox(bw, 0.2, 0.12, 0.05, 0, clr + 0.18, -L / 2 + 0.02));
  trim.push(box(W * 0.45, Math.max(0.1, (nose - clr) * 0.3), 0.02, 0, (nose + clr) / 2 + 0.06, L / 2 + 0.005)); // grille
  for (const sx of [-1, 1]) {
    trim.push(box(0.012, 0.03, (rb - ws), sx * (W / 2 + 0.002), belt - 0.03, Z((ws + rb) / 2))); // belt moulding
    for (const d of doors) trim.push(box(0.006, belt - clr - 0.22, 0.008, sx * (W / 2 + 0.003), (belt + clr + 0.15) / 2, Z(d)));
    trim.push(box(0.006, 0.006, rb - ws, sx * (W / 2 + 0.003), clr + 0.2, Z((ws + rb) / 2))); // sill line
  }
  trim.push(box(W - 0.3, 0.006, 0.006, 0, nose + 0.002, Z(0.35)), box(0.006, 0.006, ws - 0.35, W / 2 - 0.15, (nose + belt) / 2 + 0.015, Z(ws / 2 + 0.17)), box(0.006, 0.006, ws - 0.35, -(W / 2 - 0.15), (nose + belt) / 2 + 0.015, Z(ws / 2 + 0.17)));
  if (S.bed) { const bz0 = Z(S.rb), bz1 = -L / 2 + 0.05; trim.push(box(W - 0.2, 0.05, bz0 - bz1, 0, tail - 0.35, (bz0 + bz1) / 2)); }
  const chrome = [];
  for (const sx of [-1, 1]) for (const d of doors) chrome.push(box(0.02, 0.025, 0.12, sx * (W / 2 + 0.012), belt - 0.1, Z(d + 0.25)));
  chrome.push(box(W * 0.42, 0.015, 0.02, 0, (nose + clr) / 2 + 0.1, L / 2 + 0.012));
  // interior: dash + seats + steering wheel
  const inner = [box(W - 0.3, 0.18, 0.4, 0, belt - 0.05, Z(ws + 0.3))];
  const rows = type === 'bus' ? 0 : type === 'minibus' ? 3 : S.seats >= 8 ? 3 : S.seats > 2 ? 2 : 1;
  const seatPos = [];
  for (let i = 0; i < rows; i++) {
    const zz = Z(ws + 0.95 + i * 0.85); const fl = clr + 0.1;
    for (const sx of i === 0 ? [-1, 1] : [-1, 0, 1]) {
      if (i === 0) { inner.push(box(0.48, 0.12, 0.48, sx * W * 0.22, fl + 0.18, zz), box(0.48, 0.6, 0.1, sx * W * 0.22, fl + 0.5, zz - 0.25)); }
      seatPos.push({ x: sx * W * (i === 0 ? 0.22 : 0.27), y: fl, z: zz, anim: i === 0 && sx < 0 ? 'drive' : 'sit', hip: 0.25 });
    }
    if (i > 0) inner.push(box(W - 0.3, 0.12, 0.5, 0, fl + 0.18, zz), box(W - 0.3, 0.6, 0.1, 0, fl + 0.5, zz - 0.27));
  }
  if (type === 'bus') { for (let i = 0; i < 8; i++) { const zz = Z(1.8 + i * 1.05); inner.push(box(W - 0.3, 0.12, 0.45, 0, clr + 0.6, zz), box(W - 0.3, 0.55, 0.08, 0, clr + 0.95, zz - 0.25)); } seatPos.push({ x: -W * 0.3, y: clr + 0.4, z: Z(1.0), anim: 'drive', hip: 0.45 }); }
  const sw = new THREE.TorusGeometry(0.18, 0.02, 6, 18); sw.rotateX(-0.9); const drv = seatPos.find((s) => s.anim === 'drive');
  if (drv) { sw.translate(drv.x, drv.y + 0.62, drv.z + 0.48); inner.push(sw); }
  // lights
  const lw = Math.min(0.3, W * 0.17), hy = nose - 0.1;
  const head = [], tailL = [], indL = [], indR = [];
  for (const sx of [-1, 1]) {
    head.push(rbox(lw, 0.11, 0.05, 0.03, sx * (W / 2 - lw / 2 - 0.08), hy, L / 2 + 0.005));
    tailL.push(rbox(lw * 0.9, 0.12, 0.05, 0.03, sx * (W / 2 - lw / 2 - 0.05), tail - 0.14, -L / 2 - 0.005));
    const ind = sx > 0 ? indL : indR;
    ind.push(box(0.07, 0.06, 0.04, sx * (W / 2 - 0.05), hy, L / 2 - 0.01), box(0.07, 0.06, 0.04, sx * (W / 2 - 0.06), tail - 0.28, -L / 2 - 0.005), box(0.01, 0.03, 0.07, sx * (W / 2 + 0.006), belt - 0.15, Z(Math.min(ws, 0.9) * 0.8)));
  }
  const res = {
    S, axF, axR, paint: paintGeo, glass: norm(glass), trim: merge(trim), chrome: merge(chrome), inner: merge(inner),
    head: merge(head), tail: merge(tailL), indL: merge(indL), indR: merge(indR), wheel: wheelGeo(r, type === 'bus' ? 0.3 : W * 0.115, type === 'bus' || type === 'minibus' || type === 'van'), seatPos,
    plateF: [0, clr + 0.2, L / 2 + 0.075], plateR: [0, tail - 0.32, -L / 2 - 0.02],
    wsBase: [Z(ws) - 0.03, belt + 0.02], wsAngle: Math.atan2(H - belt, rf - ws),
    far: merge([extrudeProfile([...top, [-L / 2, clr + 0.14], [L / 2, clr + 0.14]], W, 0, 1)]),
    farGlass: norm(extrudeProfile(gh, W - tg, 0, 1)),
  };
  setBodyUV(res.far, L, H);
  res.lamps = lampsGeo([res.head, res.tail], [0xfff4e0, 0xff2010]);
  geoCache.set(type, res);
  return res;
}
function lampsGeo(geos, cols) {
  const out = geos.map((g, i) => { const c = g.clone(); const n = c.attributes.position.count; const col = new THREE.Color(cols[i]); const a = new Float32Array(n * 3); for (let k = 0; k < n; k++) col.toArray(a, k * 3); c.setAttribute('color', new THREE.BufferAttribute(a, 3)); return c; });
  return mergeGeometries(out, false);
}

/* ---------------- vehicle assembly ---------------- */
function mesh(g, m, cast = true) { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = false; return x; }

/** Common wrapper: LOD, wheels, lights, suspension, occupants. */
function assemble(type, parts, o) {
  const MM = mats();
  const root = new THREE.Group(); root.name = 'vehicle-' + type;
  const lod = new THREE.LOD(); root.add(lod);
  const near = new THREE.Group(), mid = new THREE.Group(), far = new THREE.Group();
  const body = new THREE.Group(); near.add(body); // sprung mass
  lod.addLevel(near, 0); if (parts.mid) lod.addLevel(mid, parts.nearDist || 45); if (parts.far) lod.addLevel(far, parts.midDist || 120); lod.addLevel(new THREE.Group(), parts.cullDist || 320);
  for (const c of parts.body) body.add(c);
  for (const c of parts.mid || []) mid.add(c);
  for (const c of parts.far || []) far.add(c);
  const wheels = parts.wheels || [];
  for (const w of wheels) near.add(w.steerPivot || w);
  const v = {
    root, type, kind: vehicleKind(type), length: parts.L, width: parts.W, height: parts.H, wheels, body,
    fillerSide: Math.sign(parts.filler.x) || 1, fillerOffset: parts.filler, driverSeat: parts.seats[0] || { x: 0, y: 0, z: 0 }, seats: parts.seats,
    occupants: [], plate: o.plateInfo, lights: { head: 'auto', brake: false, left: false, right: false, hazard: false, beacon: false },
    engine: true, wipers: false, window: false, speed: 0,
  };
  const lightMeshes = parts.lightMeshes || {};
  let wipeT = 0, pitch = 0, pitchV = 0, lastV = 0, t = o.rng() * 10, roll = 0;
  const wiperObjs = parts.wipers || [];
  const swayers = parts.swayers || [];
  v.setLights = (s = {}) => { Object.assign(v.lights, s); };
  v.setWipers = (on) => { v.wipers = !!on; };
  v.setWindow = (open) => { v.window = !!open; if (parts.windowGlass) parts.windowGlass.visible = !open; };
  v.setEngine = (on) => { v.engine = !!on; };
  v.headOn = () => (v.lights.head === 'auto' ? U.uNight.value > 0.35 || U.uWet.value > 0.35 : !!v.lights.head);
  v.addOccupant = (h, seatIdx) => {
    const st = parts.seats[seatIdx]; if (!st) return null;
    h.root.position.set(st.x, st.y, st.z); h.root.rotation.y = st.yaw || 0;
    h.setAnim(st.anim || 'sit'); h.setSeat({ hip: st.hip ?? 0.3, feet: st.feet || null, hands: st.hands || null });
    body.add(h.root); v.occupants.push(h); h.update(0.016); return h;
  };
  v.update = (dt, speed = 0, steer = 0, cheap = false) => {
    tickShared();
    t += dt; v.speed = speed;
    // wheels
    for (const w of wheels) { const r = w.userData.r || 0.3; w.rotation.x += speed * dt / r; if (w.userData.steer && w.steerPivot) w.steerPivot.rotation.y = steer; }
    // suspension: pitch from acceleration, idle shake, roll from cornering
    const acc = dt > 0 ? (speed - lastV) / dt : 0; lastV = speed;
    const k = parts.soft ?? 1;
    pitchV += (-(acc * 0.006 * k) - pitch) * 60 * dt - pitchV * 8 * dt; pitch += pitchV * dt;
    pitch = Math.max(-0.05, Math.min(0.05, pitch));
    roll += ((-steer * speed * speed * 0.0016 * k) - roll) * Math.min(1, dt * 4);
    const idle = v.engine ? Math.sin(t * 55) * 0.0012 * k : 0;
    body.rotation.x = pitch; body.rotation.z = Math.max(-0.05, Math.min(0.05, roll));
    body.position.y = idle + (speed > 0.5 ? Math.sin(t * 9 + speed) * 0.003 * k : 0);
    // lights
    const L2 = lightMeshes;
    const head = v.headOn();
    if (L2.head) L2.head.material = head ? MM.headOn : MM.headOff;
    if (L2.pool) L2.pool.visible = head && U.uNight.value > 0.2;
    if (L2.tail) L2.tail.material = v.lights.brake ? MM.brake : head ? MM.tailOn : MM.tailOff;
    const blinkOn = (U.uTime.value % 0.66) < 0.33;
    const lOn = (v.lights.left || v.lights.hazard) && blinkOn, rOn = (v.lights.right || v.lights.hazard) && blinkOn;
    if (L2.indL) L2.indL.material = lOn ? MM.indOn : MM.indOff;
    if (L2.indR) L2.indR.material = rOn ? MM.indOn : MM.indOff;
    if (L2.beacon) { const ph = (U.uTime.value * (o.photoSafe ? 0.5 : 2.5)) % 1; L2.beacon[0].material = v.lights.beacon && ph < 0.5 ? MM.beaconR : MM.beaconOff; L2.beacon[1].material = v.lights.beacon && ph >= 0.5 ? MM.beaconB : MM.beaconOff; }
    // wipers
    if (wiperObjs.length && !cheap) { if (v.wipers || wipeT % 1 > 0.02) wipeT += dt * 0.9; const a = Math.sin((wipeT % 1) * Math.PI) * 1.45; for (const w of wiperObjs) w.rotation.y = a; }
    for (const s of swayers) s.rotation.x = Math.sin(t * 2.3 + s.id) * (0.08 + Math.min(0.25, Math.abs(acc) * 0.06)) - pitch * 3;
    if (parts.anim) parts.anim(dt, speed, t);
    if (!cheap) for (const h of v.occupants) if (h.root.visible) h.update(dt);
  };
  v.dispose = () => { for (const h of v.occupants) h.dispose(); o.plateSlot?.release(); for (const g of parts.ownGeos || []) g.dispose(); root.removeFromParent(); };
  return v;
}

function plateMeshes(o, spots, size = [0.52, 0.12]) {
  const g = []; const [u0, v0, u1, v1] = o.plateSlot.uv;
  for (const [x, y, z, back] of spots) {
    const p = new THREE.PlaneGeometry(size[0], size[1]); const uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
    if (back) p.rotateY(Math.PI); p.translate(x, y, z); g.push(p);
  }
  const geo = merge(g); const m = mesh(geo, o.plateSlot.mat, false); return { mesh: m, geo };
}

function carWheels(G, S, MM) {
  const wx = S.W / 2 - S.W * 0.06;
  const wheels = [];
  const rimMat = S.L > 5.5 || G.S === SPECS.van ? MM.rimSteel : MM.rim;
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * wx, S.r, G.axF);
    const w = new THREE.Group(); const t1 = mesh(G.wheel.tyre, MM.rubber), t2 = mesh(G.wheel.rim, rimMat, false);
    if (sx < 0) { t2.scale.x = -1; } w.add(t1, t2); piv.add(w);
    w.userData = { r: S.r, steer: true }; w.steerPivot = piv; wheels.push(w);
  }
  // rear axle(s): both wheels on one rotating group (dual rear for buses, tandem for the big bus)
  const axles = S.L > 9 ? [G.axR, G.axR + 1.3] : [G.axR];
  for (const az of axles) {
    const rear = new THREE.Group(); rear.position.set(0, S.r, az);
    for (const sx of [-1, 1]) for (const dual of S.dualRear ? [0, 1] : [0]) {
      const t1 = mesh(G.wheel.tyre, MM.rubber), t2 = mesh(G.wheel.rim, rimMat, false);
      const x = sx * (wx - dual * S.W * 0.12); t1.position.x = x; t2.position.x = x; if (sx < 0) t2.scale.x = -1; rear.add(t1, t2);
    }
    rear.userData = { r: S.r, steer: false }; rear.steerPivot = rear; wheels.push(rear);
  }
  return wheels;
}

function buildCar(type, o) {
  const MM = mats(); const G = carGeometry(type); const S = G.S;
  const paint = S.livery ? MM[S.livery] : paintMaterial(o.color);
  const body = [];
  const pm = mesh(G.paint, paint); body.push(pm);
  const gl = mesh(G.glass, MM.glass, false); body.push(gl);
  body.push(mesh(G.trim, MM.trim), mesh(G.chrome, MM.chrome, false), mesh(G.inner, MM.interior, false));
  const lm = { head: mesh(G.head, MM.headOff, false), tail: mesh(G.tail, MM.tailOff, false), indL: mesh(G.indL, MM.indOff, false), indR: mesh(G.indR, MM.indOff, false) };
  body.push(lm.head, lm.tail, lm.indL, lm.indR);
  const pool = mesh(poolGeo(S), MM.pool, false); pool.visible = false; pool.renderOrder = 2; lm.pool = pool; body.push(pool);
  const pl = plateMeshes(o, [[G.plateF[0], G.plateF[1], G.plateF[2], false], [G.plateR[0], G.plateR[1], G.plateR[2], true]]); body.push(pl.mesh);
  // wipers on the windscreen plane
  const wipers = [];
  const n = new THREE.Vector3(0, Math.cos(G.wsAngle), Math.sin(G.wsAngle));
  for (const x of [S.W * 0.12, -S.W * 0.28]) {
    const piv = new THREE.Group(); piv.position.set(x, G.wsBase[1] + 0.015, G.wsBase[0] + 0.01);
    piv.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    const arm = mesh(wiperGeo(Math.min(0.55, S.W * 0.32)), MM.trim, false); const sp = new THREE.Group(); sp.add(arm); piv.add(sp); body.push(piv); wipers.push(sp);
  }
  if (type === 'ambulance') { // light bar
    const bar = [rbox(0.9, 0.1, 0.25, 0.04, 0.25, S.H + 0.06, S.L / 2 - S.rf - 0.1), rbox(0.9, 0.1, 0.25, 0.04, -0.25, S.H + 0.06, S.L / 2 - S.rf - 0.1)];
    lm.beacon = [mesh(bar[0], MM.beaconOff, false), mesh(bar[1], MM.beaconOff, false)]; body.push(...lm.beacon);
  }
  const wheels = carWheels(G, S, MM);
  const seats = G.seatPos.map((s) => ({ ...s, hands: s.anim === 'drive' ? [[s.x + 0.17, s.y + 0.62, s.z + 0.42], [s.x - 0.17, s.y + 0.62, s.z + 0.42]] : null, feet: s.anim === 'drive' ? [0, 0.12, s.z + 0.75] : null }));
  // seat feet are model-space relative to the occupant root, convert
  for (const s of seats) { if (s.hands) s.hands = s.hands.map(([x, y, z]) => [x - s.x, y - s.y, z - s.z]); if (s.feet) s.feet = [0, 0.1, 0.72]; }
  const mid = [mesh(G.paint, paint, false), mesh(G.glass, MM.glassFar, false), mesh(G.trim, MM.trim, false), mesh(G.lamps, MM.lampsMid, false)];
  const farM = [mesh(G.far, paint, false), mesh(G.farGlass, MM.glassFar, false), mesh(G.lamps, MM.lampsMid, false)];
  const filler = { x: (S.filler || -1) * (S.W / 2 + 0.01), y: S.belt - 0.12, z: -S.L / 2 + S.ro + 0.15 };
  return { L: S.L, W: S.W, H: S.H, body, mid, far: farM, wheels, lightMeshes: lm, wipers, windowGlass: null, seats, filler, ownGeos: [pl.geo], soft: type === 'bus' ? 0.6 : 1, nearDist: type === 'bus' ? 70 : 45 };
}
const poolGeo = (S) => { const g = new THREE.PlaneGeometry(S.W * 2.2, 14); g.rotateX(-Math.PI / 2); g.translate(0, 0.04, S.L / 2 + 7.2); return g; };
const wiperGeoCache = new Map();
function wiperGeo(len) { if (!wiperGeoCache.has(len)) { const g = merge([box(len, 0.012, 0.02, -len / 2, 0, 0), box(0.04, 0.03, 0.04, 0, 0, 0)]); wiperGeoCache.set(len, g); } return wiperGeoCache.get(len); }

/* ---------------- trucks (cab + body) ---------------- */
function buildTruck(type, o) {
  const MM = mats(); const k = 'truck-' + type;
  const L = type === 'psoTanker' ? 9.6 : type === 'waterTanker' ? 7.8 : 8.6, W = 2.45, r = 0.52;
  if (!geoCache.has(k)) {
    const cabL = 2.4, cabH = 2.65, belt = 1.65, frontZ = L / 2;
    const cabProf = type === 'truckArt' // classic bonnet truck with high wooden crown ("taj")
      ? [[frontZ, 0.75], [frontZ, 1.45], [frontZ - 1.1, 1.55], [frontZ - 1.25, 2.55], [frontZ - 2.6, 2.65], [frontZ - 2.6, 0.75]]
      : [[frontZ, 0.7], [frontZ, 2.0], [frontZ - 0.25, 2.85], [frontZ - cabL, 2.9], [frontZ - cabL, 0.7]];
    const cab = extrudeProfile(cabProf, W, 0.08);
    const ghZ = type === 'truckArt' ? [frontZ - 1.18, frontZ - 1.3, frontZ - 2.0, frontZ - 2.1] : [frontZ - 0.05, frontZ - 0.28, frontZ - 1.6, frontZ - 1.6];
    const glass = extrudeProfile([[ghZ[0], belt], [ghZ[1], type === 'truckArt' ? 2.4 : 2.65], [ghZ[2], type === 'truckArt' ? 2.4 : 2.65], [ghZ[3], belt]], W + 0.02, 0.0, 1);
    const trim = [rbox(W + 0.05, 0.3, 0.25, 0.06, 0, 0.62, frontZ + 0.05), box(W - 0.4, 0.22, L - 0.5, 0, 0.75, 0), box(W * 0.5, 0.5, 0.04, 0, 1.15, frontZ + 0.01)];
    const art = []; const tank = [];
    const bodyZ1 = frontZ - (type === 'truckArt' ? 2.7 : 2.55), bodyZ0 = -L / 2;
    if (type === 'truckArt') {
      // tall decorated cargo body; UVs: sides use top half of the atlas, rear the bottom-left, crown bottom-right
      const side = (sx) => { const p = new THREE.PlaneGeometry(bodyZ1 - bodyZ0, 2.2); p.rotateY(sx * Math.PI / 2); p.translate(sx * (W / 2 + 0.01), 2.0, (bodyZ0 + bodyZ1) / 2); const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (sx > 0 ? 0 : 0.5) + uv.getX(i) * 0.5, 0.5 + uv.getY(i) * 0.5); return p; };
      art.push(side(1), side(-1));
      const rear = new THREE.PlaneGeometry(W, 2.2); rear.rotateY(Math.PI); rear.translate(0, 2.0, bodyZ0 - 0.01); { const uv = rear.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5); } art.push(rear);
      const crown = new THREE.PlaneGeometry(W, 0.9); crown.rotateX(-0.12); crown.translate(0, 3.05, frontZ - 1.2); { const uv = crown.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) * 0.5, 0.25 + uv.getY(i) * 0.25); } art.push(crown);
      for (const sx of [-1, 1]) { const d = new THREE.PlaneGeometry(1.0, 0.75); d.rotateY(sx * Math.PI / 2); d.translate(sx * (W / 2 + 0.07), 1.2, frontZ - 1.85); const uv = d.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) * 0.5, uv.getY(i) * 0.25); art.push(d); }
      trim.push(box(W, 0.12, bodyZ1 - bodyZ0, 0, 0.95, (bodyZ0 + bodyZ1) / 2), box(W + 0.06, 0.1, bodyZ1 - bodyZ0 + 0.06, 0, 3.1, (bodyZ0 + bodyZ1) / 2));
      tank.push(box(W, 2.2, bodyZ1 - bodyZ0, 0, 2.0, (bodyZ0 + bodyZ1) / 2)); // wooden box behind the art
      tank.push(box(W - 0.2, 0.9, 0.12, 0, 3.0, frontZ - 1.25));
    } else {
      const tl = bodyZ1 - bodyZ0 - 0.2, tr = type === 'psoTanker' ? 1.15 : 1.0;
      const t = new THREE.CylinderGeometry(tr, tr, tl, 32, 1, false); t.scale(1.05, 1, 0.92); t.rotateX(Math.PI / 2); t.rotateZ(Math.PI); t.translate(0, 1.0 + tr + 0.05, (bodyZ0 + bodyZ1) / 2);
      { const p = t.attributes.position, uv = t.attributes.uv; for (let i = 0; i < uv.count; i++) { const a = Math.atan2(p.getY(i) - (1.05 + tr), p.getX(i)); uv.setXY(i, (p.getZ(i) - bodyZ0) / (bodyZ1 - bodyZ0), (a / (Math.PI * 2) + 1.25) % 1); } }
      tank.push(t);
      for (const zc of [bodyZ0 + 0.1, bodyZ1 - 0.1]) { const e = new THREE.SphereGeometry(tr, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); e.scale(1.05, 0.12, 0.92); e.rotateX(zc > 0 ? Math.PI / 2 : -Math.PI / 2); e.translate(0, 1.05 + tr, zc); tank.push(e); }
      trim.push(box(0.6, 0.1, tl * 0.9, 0, 1.05 + tr * 2 + 0.04, (bodyZ0 + bodyZ1) / 2)); // catwalk
      for (let i = 0; i < 3; i++) trim.push(cyl(0.18, 0.18, 0.12, 0, 1.05 + tr * 2 + 0.06, bodyZ0 + 1 + i * (tl - 1.5) / 2, 'y', 12));
      trim.push(box(0.35, 0.3, 0.3, -W / 2 + 0.25, 0.85, bodyZ0 + 0.6)); // valve cabinet
    }
    const chrome = [box(W - 0.2, 0.06, 0.04, 0, 1.0, frontZ + 0.02), cyl(0.07, 0.07, 1.2, -W / 2 - 0.05, 2.1, frontZ - 2.45, 'y', 10)];
    if (type === 'truckArt') for (let i = 0; i < 7; i++) chrome.push(cyl(0.05, 0.05, 0.12, -0.9 + i * 0.3, 0.45, frontZ + 0.18, 'y', 8));
    const head = [], tail = [], indL = [], indR = [];
    for (const sx of [-1, 1]) {
      head.push(type === 'truckArt' ? cyl(0.13, 0.13, 0.06, sx * 0.85, 1.25, frontZ + 0.02, 'z', 16) : rbox(0.35, 0.16, 0.05, 0.04, sx * 0.85, 0.95, frontZ + 0.04));
      tail.push(rbox(0.25, 0.15, 0.05, 0.03, sx * 0.95, 0.9, -L / 2 - 0.02));
      (sx > 0 ? indL : indR).push(box(0.1, 0.08, 0.05, sx * 1.12, type === 'truckArt' ? 1.25 : 0.95, frontZ + 0.03), box(0.1, 0.08, 0.05, sx * 1.12, 0.9, -L / 2 - 0.02));
    }
    const inner = [box(W - 0.3, 0.2, 0.4, 0, belt - 0.1, ghZ[0] - 0.4), box(0.6, 0.5, 0.5, -0.5, 1.4, ghZ[0] - 1.1), box(0.6, 0.5, 0.5, 0.5, 1.4, ghZ[0] - 1.1)];
    const wheel = wheelGeo(r, 0.3, true);
    const g = { cab: setBodyUV(norm(cab), L, 3), glass: norm(glass), trim: merge(trim), art: art.length ? merge(art) : null, tank: tank.length ? merge(tank) : null, chrome: merge(chrome), head: merge(head), tail: merge(tail), indL: merge(indL), indR: merge(indR), inner: merge(inner), wheel, frontZ, ghZ };
    g.lamps = lampsGeo([g.head, g.tail], [0xfff4e0, 0xff2010]);
    g.farBody = merge([box(W, 2.7, L, 0, 1.75, 0)]);
    geoCache.set(k, g);
  }
  const g = geoCache.get(k);
  const cabCol = type === 'truckArt' ? 0xd8a21a : type === 'psoTanker' ? 0xf2f4f2 : 0x1d6fd1;
  const cabMat = type === 'truckArt' ? paintMaterial(cabCol) : paintMaterial(cabCol);
  const tankMat = type === 'truckArt' ? MM.wood : type === 'psoTanker' ? MM.psoTank : MM.liveryWater;
  const body = [mesh(g.cab, cabMat), mesh(g.glass, MM.glass, false), mesh(g.trim, MM.trim), mesh(g.chrome, MM.chrome, false), mesh(g.inner, MM.interior, false)];
  if (g.tank) body.push(mesh(g.tank, tankMat));
  if (g.art) body.push(mesh(g.art, MM.truckArt, false));
  const lm = { head: mesh(g.head, MM.headOff, false), tail: mesh(g.tail, MM.tailOff, false), indL: mesh(g.indL, MM.indOff, false), indR: mesh(g.indR, MM.indOff, false) };
  body.push(lm.head, lm.tail, lm.indL, lm.indR);
  const S = { W, L, r };
  const pool = mesh(poolGeo({ W, L }), MM.pool, false); pool.visible = false; lm.pool = pool; body.push(pool);
  const pl = plateMeshes(o, [[0, 0.62, L / 2 + 0.2, false], [0, 0.7, -L / 2 - 0.03, true]]); body.push(pl.mesh);
  const swayers = [];
  if (type === 'truckArt') { // chains with little bells along the front bumper and the rear: sway with motion
    const chainGeo = chainGeometry();
    for (const [z, flip] of [[g.frontZ + 0.17, 1], [-L / 2 - 0.06, -1]]) { const c = mesh(chainGeo, MM.chrome, false); c.position.set(0, flip > 0 ? 0.48 : 0.62, z); c.id = o.rng(); swayers.push(c); body.push(c); }
  }
  const wheels = []; const wx = W / 2 - 0.2;
  for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(sx * wx, r, g.frontZ - 1.2); const w = new THREE.Group(); w.add(mesh(g.wheel.tyre, MM.rubber), mesh(g.wheel.rim, MM.rimSteel, false)); piv.add(w); w.userData = { r, steer: true }; w.steerPivot = piv; wheels.push(w); }
  for (const az of [-L / 2 + 1.6, -L / 2 + 2.9]) { const rear = new THREE.Group(); rear.position.set(0, r, az); for (const sx of [-1, 1]) for (const d of [0, 0.32]) { const a = mesh(g.wheel.tyre, MM.rubber), b = mesh(g.wheel.rim, MM.rimSteel, false); a.position.x = b.position.x = sx * (wx - d); rear.add(a, b); } rear.userData = { r, steer: false }; rear.steerPivot = rear; wheels.push(rear); }
  const seatZ = g.ghZ[0] - 1.1;
  const seats = [{ x: -0.5, y: 1.25, z: seatZ, anim: 'drive', hip: 0.3, hands: [[0.17, 0.95, 0.45], [-0.17, 0.95, 0.45]], feet: [0, 0.1, 0.7] }, { x: 0.5, y: 1.25, z: seatZ, anim: 'sit', hip: 0.3 }];
  const mid = [mesh(g.cab, cabMat, false), mesh(g.tank || g.farBody, g.tank ? tankMat : MM.trim, false), mesh(g.lamps, MM.lampsMid, false)];
  if (g.art) mid.push(mesh(g.art, MM.truckArt, false));
  const farM = [mesh(g.farBody, type === 'psoTanker' ? cabMat : type === 'truckArt' ? MM.truckArt : MM.liveryWater, false), mesh(g.lamps, MM.lampsMid, false)];
  const filler = { x: -(W / 2 + 0.05), y: 0.85, z: -L / 2 + 0.6 }; // tanker: discharge valve cabinet (rear, right side)
  return { L, W, H: 3.2, body, mid, far: farM, wheels, lightMeshes: lm, wipers: [], seats, filler, swayers, ownGeos: [pl.geo], soft: 0.5, nearDist: 70, midDist: 160 };
}
let CHAIN = null;
function chainGeometry() {
  if (CHAIN) return CHAIN;
  const parts = [];
  for (let i = 0; i < 11; i++) { const x = -1.0 + i * 0.2; const sag = 0.12 + Math.sin(i * 1.7) * 0.03; for (let j = 0; j < 5; j++) parts.push(new THREE.SphereGeometry(0.012, 5, 4).translate(x, -sag * j / 5, 0)); parts.push(new THREE.SphereGeometry(0.03, 8, 6).translate(x, -sag - 0.03, 0)); }
  CHAIN = merge(parts); return CHAIN;
}

/* ---------------- two-wheelers, three-wheelers, cart ---------------- */
function tubeBetween(a, b, r) { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)); const len = d.length(); const g = new THREE.CylinderGeometry(r, r, len, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }
function thinWheel(r, w, spokes) {
  const k = `tw-${r}-${w}-${spokes}`; if (geoCache.has(k)) return geoCache.get(k);
  const tyre = new THREE.TorusGeometry(r - w / 2, w / 2, 8, 24); tyre.rotateY(Math.PI / 2);
  const rim = [new THREE.TorusGeometry(r - w * 1.1, 0.012, 5, 24).rotateY(Math.PI / 2), cyl(0.04, 0.04, 0.1, 0, 0, 0, 'x', 10)];
  const n = spokes || 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI; rim.push(box(0.01, (r - w) * 2, spokes ? 0.004 : 0.03, 0, 0, 0, a, 0, 0)); }
  const res = { tyre: norm(tyre), rim: merge(rim) }; geoCache.set(k, res); return res;
}
function buildTwoWheeler(type, o) {
  const MM = mats(); const k = 'tw-' + type;
  const cyc = type === 'bicycle', scoot = type === 'scooter' || type === 'escooty';
  const r = cyc ? 0.34 : scoot ? 0.23 : 0.3, wb = cyc ? 1.05 : scoot ? 1.3 : 1.25, L = wb + r * 2 + 0.1;
  if (!geoCache.has(k)) {
    const fz = wb / 2, rz = -wb / 2;
    const frame = [], color = [], seat = [], engine = [], chrome = [];
    const head = [cyl(0.075, 0.075, 0.07, 0, (cyc ? 0.95 : scoot ? 0.95 : 1.02), fz + 0.12, 'z', 14)];
    const tail = [box(0.12, 0.05, 0.04, 0, cyc ? 0.7 : 0.78, rz - 0.25)];
    const indL = cyc ? [] : [box(0.04, 0.04, 0.05, 0.16, 0.98, fz + 0.06), box(0.04, 0.04, 0.05, 0.12, 0.75, rz - 0.28)];
    const indR = cyc ? [] : [box(0.04, 0.04, 0.05, -0.16, 0.98, fz + 0.06), box(0.04, 0.04, 0.05, -0.12, 0.75, rz - 0.28)];
    if (cyc) {
      frame.push(tubeBetween([0, r, rz], [0, 0.85, -0.12], 0.018), tubeBetween([0, 0.85, -0.12], [0, 0.88, fz - 0.15], 0.018), tubeBetween([0, r + 0.1, 0.05], [0, 0.88, fz - 0.15], 0.02), tubeBetween([0, r + 0.1, 0.05], [0, 0.85, -0.12], 0.02), tubeBetween([0, r, rz], [0, r + 0.1, 0.05], 0.015), tubeBetween([0, 0.88, fz - 0.15], [0, r, fz], 0.018), tubeBetween([-0.25, 1.05, fz - 0.2], [0.25, 1.05, fz - 0.2], 0.012), tubeBetween([0, 0.88, fz - 0.15], [0, 1.05, fz - 0.2], 0.015));
      seat.push(rbox(0.12, 0.05, 0.25, 0.02, 0, 0.9, -0.14));
      engine.push(cyl(0.09, 0.09, 0.02, 0.05, r + 0.1, 0.05, 'x', 16));
    } else if (scoot) {
      color.push(rbox(0.36, 0.5, 0.8, 0.12, 0, 0.6, rz + 0.25), rbox(0.3, 0.75, 0.22, 0.08, 0, 0.62, fz - 0.15), rbox(0.3, 0.08, 0.55, 0.03, 0, 0.32, 0.12), rbox(0.24, 0.22, 0.3, 0.08, 0, 1.02, fz - 0.1), rbox(0.18, 0.08, 0.4, 0.04, 0, r + 0.2, fz));
      seat.push(rbox(0.3, 0.1, 0.62, 0.05, 0, 0.85, rz + 0.3));
      frame.push(tubeBetween([0, r, fz], [0, 0.98, fz - 0.12], 0.025), tubeBetween([-0.33, 1.06, fz - 0.15], [0.33, 1.06, fz - 0.15], 0.014));
      engine.push(rbox(0.16, 0.22, 0.45, 0.05, 0.1, 0.3, rz + 0.15));
      if (type === 'escooty') engine.push(rbox(0.12, 0.12, 0.3, 0.03, -0.12, 0.28, rz + 0.1));
    } else {
      const big = type === 'moto125';
      frame.push(tubeBetween([0, 0.95, fz - 0.1], [0, 0.55, -0.1], 0.03), tubeBetween([0, 0.55, -0.1], [0, r, rz], 0.025), tubeBetween([0, 0.8, -0.15], [0.1, r, rz], 0.02), tubeBetween([0, 0.8, -0.15], [-0.1, r, rz], 0.02));
      chrome.push(tubeBetween([0.09, r, fz], [0.08, 1.0, fz - 0.14], 0.022), tubeBetween([-0.09, r, fz], [-0.08, 1.0, fz - 0.14], 0.022), tubeBetween([-0.36, 1.08, fz - 0.2], [0.36, 1.08, fz - 0.2], 0.013), tubeBetween([-0.1, 0.35, -0.2], [-0.15, 0.42, rz - 0.15], 0.035));
      color.push(rbox(0.26, 0.2, 0.45, 0.08, 0, 0.88, fz - 0.42), rbox(0.2, 0.18, 0.3, 0.05, 0, 0.66, -0.25), rbox(0.14, 0.03, 0.45, 0.01, 0, r + 0.18, fz - 0.02), rbox(0.16, 0.03, 0.45, 0.01, 0, r + 0.2, rz - 0.1));
      if (big) color.push(rbox(0.2, 0.12, 0.16, 0.04, 0, 1.06, fz - 0.08));
      seat.push(rbox(0.24, 0.09, 0.62, 0.04, 0, 0.82, -0.25));
      engine.push(rbox(0.22, 0.25, 0.32, 0.06, 0, 0.4, 0.05), cyl(0.06, 0.06, 0.24, 0, 0.55, 0.12, 'y', 10));
    }
    const g = { frame: frame.length ? merge(frame) : null, color: color.length ? merge(color) : null, seat: seat.length ? merge(seat) : null, engine: merge(engine), chrome: chrome.length ? merge(chrome) : null, head: merge(head), tail: merge(tail), indL: indL.length ? merge(indL) : null, indR: indR.length ? merge(indR) : null, wheel: thinWheel(r, cyc ? 0.035 : 0.08, cyc ? 9 : 0), fz, rz };
    g.lamps = lampsGeo([g.head, g.tail], [0xfff4e0, 0xff2010]);
    geoCache.set(k, g);
  }
  const g = geoCache.get(k);
  const col = paintMaterial(o.color ?? (type === 'moto70' ? 0xb3191f : type === 'escooty' ? 0xf4f4f4 : 0x1b1d20));
  const body = [];
  if (g.frame) body.push(mesh(g.frame, cyc ? col : MM.trim));
  if (g.color) body.push(mesh(g.color, col)); if (g.seat) body.push(mesh(g.seat, MM.seat)); body.push(mesh(g.engine, MM.engine)); if (g.chrome) body.push(mesh(g.chrome, MM.chrome, false));
  const lm = { head: mesh(g.head, MM.headOff, false), tail: mesh(g.tail, MM.tailOff, false) }; body.push(lm.head, lm.tail);
  if (g.indL) { lm.indL = mesh(g.indL, MM.indOff, false); lm.indR = mesh(g.indR, MM.indOff, false); body.push(lm.indL, lm.indR); }
  let own = [];
  if (!cyc) { const pl = plateMeshes(o, [[0, 0.68, g.rz - 0.31, true]], [0.26, 0.07]); body.push(pl.mesh); own.push(pl.geo); }
  const wheels = [];
  for (const [z, st] of [[g.fz, true], [g.rz, false]]) { const piv = new THREE.Group(); piv.position.set(0, r, z); const w = new THREE.Group(); w.add(mesh(g.wheel.tyre, MM.rubber), mesh(g.wheel.rim, cyc ? MM.chrome : MM.rim, false)); piv.add(w); w.userData = { r, steer: st }; w.steerPivot = piv; wheels.push(w); }
  const seatY = cyc ? 0.9 : scoot ? 0.88 : 0.84;
  const seats = [{ x: 0, y: 0, z: cyc ? -0.2 : -0.12, anim: 'ride', hip: seatY + 0.02, feet: [0, cyc ? 0.35 : 0.3, cyc ? 0.25 : 0.2], hands: [[0.3, 1.08, g.fz - 0.2 + 0.12], [-0.3, 1.08, g.fz - 0.2 + 0.12]] },
    { x: 0, y: 0, z: -0.52, anim: 'ridePillion', hip: seatY + 0.05, feet: [0, 0.3, 0.05] }];
  for (const s of seats) if (s.hands) s.hands = s.hands.map(([x, y, z]) => [x, y, z - s.z]);
  return { L, W: 0.75, H: 1.2, body, mid: [mesh(g.color || g.frame, col, false), mesh(g.lamps, MM.lampsMid, false)], far: null, wheels, lightMeshes: lm, seats, filler: { x: 0.0, y: 0.98, z: g.fz - 0.42 }, ownGeos: own, soft: 1.4, nearDist: 35, midDist: 100, cullDist: 180 };
}

function buildThree(type, o) {
  const MM = mats(); const k = 'three-' + type; const ching = type === 'chingchi';
  const L = ching ? 3.6 : 2.7, W = ching ? 1.4 : 1.3, r = ching ? 0.28 : 0.2;
  if (!geoCache.has(k)) {
    const fz = L / 2 - 0.35, rz = -L / 2 + 0.55;
    const color = [], trim = [], canopy = [], seat = [], chrome = [];
    if (ching) { // motorcycle front + rear passenger carriage
      color.push(rbox(0.26, 0.2, 0.45, 0.08, 0, 0.88, fz - 0.4), rbox(W, 0.12, 1.9, 0.03, 0, 0.62, rz + 0.45));
      trim.push(tubeBetween([0, 0.95, fz - 0.1], [0, 0.55, -0.1], 0.03), rbox(0.22, 0.25, 0.32, 0.06, 0, 0.4, fz - 0.6), box(W, 0.4, 0.04, 0, 0.84, rz - 0.5), box(0.04, 0.35, 1.9, W / 2, 0.82, rz + 0.45), box(0.04, 0.35, 1.9, -W / 2, 0.82, rz + 0.45));
      chrome.push(tubeBetween([0.09, r + 0.05, fz], [0.08, 1.0, fz - 0.14], 0.022), tubeBetween([-0.09, r + 0.05, fz], [-0.08, 1.0, fz - 0.14], 0.022), tubeBetween([-0.36, 1.08, fz - 0.2], [0.36, 1.08, fz - 0.2], 0.013));
      for (const sx of [-1, 1]) for (const zz of [rz - 0.48, rz + 1.38]) chrome.push(tubeBetween([sx * (W / 2 - 0.03), 0.65, zz], [sx * (W / 2 - 0.03), 1.95, zz], 0.018));
      canopy.push(box(W + 0.1, 0.04, 2.0, 0, 1.97, rz + 0.45), box(0.02, 0.18, 2.0, W / 2 + 0.05, 1.88, rz + 0.45), box(0.02, 0.18, 2.0, -W / 2 - 0.05, 1.88, rz + 0.45));
      seat.push(rbox(0.24, 0.09, 0.6, 0.04, 0, 0.82, fz - 0.95), box(0.35, 0.1, 1.7, W / 2 - 0.22, 0.95, rz + 0.45), box(0.35, 0.1, 1.7, -W / 2 + 0.22, 0.95, rz + 0.45));
    } else { // auto-rickshaw: rounded front shell, open sides, canvas roof
      color.push(extrudeProfile([[L / 2, 0.35], [L / 2, 1.0], [L / 2 - 0.25, 1.35], [L / 2 - 0.5, 1.45], [L / 2 - 0.55, 0.35]], W, 0.1), extrudeProfile([[-L / 2, 0.35], [-L / 2, 0.95], [-L / 2 + 0.9, 0.95], [-L / 2 + 0.9, 0.35]], W, 0.06));
      trim.push(box(W - 0.05, 0.08, L - 0.2, 0, 0.32, 0), box(0.35, 0.2, 0.06, 0, 0.65, L / 2 + 0.02));
      for (const sx of [-1, 1]) chrome.push(tubeBetween([sx * (W / 2 - 0.05), 0.95, -L / 2 + 0.85], [sx * (W / 2 - 0.05), 1.75, -L / 2 + 0.85], 0.02), tubeBetween([sx * (W / 2 - 0.08), 1.42, L / 2 - 0.5], [sx * (W / 2 - 0.05), 1.75, L / 2 - 0.7], 0.02));
      canopy.push(extrudeProfile([[L / 2 - 0.45, 1.4], [L / 2 - 0.75, 1.8], [-L / 2 + 0.15, 1.82], [-L / 2 - 0.02, 1.45], [-L / 2 - 0.02, 1.0], [-L / 2 + 0.1, 1.0], [-L / 2 + 0.1, 1.7], [L / 2 - 0.7, 1.72], [L / 2 - 0.5, 1.4]], W + 0.04, 0.03, 2));
      seat.push(box(W - 0.15, 0.14, 0.45, 0, 0.72, -L / 2 + 0.6), box(W - 0.15, 0.45, 0.1, 0, 1.0, -L / 2 + 0.38), rbox(0.35, 0.1, 0.4, 0.04, 0, 0.75, L / 2 - 0.95));
    }
    const head = [cyl(0.08, 0.08, 0.06, 0, ching ? 1.0 : 0.85, L / 2 + (ching ? -0.22 : 0.02), 'z', 14)];
    const tail = [box(0.15, 0.06, 0.04, 0.45, 0.5, -L / 2 - 0.02), box(0.15, 0.06, 0.04, -0.45, 0.5, -L / 2 - 0.02)];
    const indL = [box(0.05, 0.05, 0.04, W / 2 - 0.1, 0.9, L / 2 - 0.05), box(0.05, 0.05, 0.04, W / 2 - 0.1, 0.6, -L / 2 - 0.02)];
    const indR = [box(0.05, 0.05, 0.04, -W / 2 + 0.1, 0.9, L / 2 - 0.05), box(0.05, 0.05, 0.04, -W / 2 + 0.1, 0.6, -L / 2 - 0.02)];
    const g = { color: merge(color), trim: merge(trim), canopy: merge(canopy), seat: merge(seat), chrome: merge(chrome), head: merge(head), tail: merge(tail), indL: merge(indL), indR: merge(indR), wheel: ching ? thinWheel(r, 0.09, 0) : wheelGeo(r, 0.12, true), fz, rz };
    // canvas UVs (u along length)
    { const p = g.canopy.attributes.position, uv = g.canopy.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getZ(i) / L + 0.5, (p.getY(i) - 1.0) / 1.0); }
    g.lamps = lampsGeo([g.head, g.tail], [0xfff4e0, 0xff2010]);
    geoCache.set(k, g);
  }
  const g = geoCache.get(k);
  const col = paintMaterial(o.color ?? (ching ? 0x1565c0 : [0x1a8a3a, 0x1565c0, 0xe0b020][Math.floor((o.rng || Math.random)() * 3)]));
  const body = [mesh(g.color, col), mesh(g.trim, MM.trim), mesh(g.canopy, ching ? MM.canvasRed : MM.canvasBlack), mesh(g.seat, MM.seat), mesh(g.chrome, MM.chrome, false)];
  const lm = { head: mesh(g.head, MM.headOff, false), tail: mesh(g.tail, MM.tailOff, false), indL: mesh(g.indL, MM.indOff, false), indR: mesh(g.indR, MM.indOff, false) };
  body.push(lm.head, lm.tail, lm.indL, lm.indR);
  const pl = plateMeshes(o, [[0, 0.55, -L / 2 - 0.03, true]], [0.32, 0.08]); body.push(pl.mesh);
  const wheels = [];
  { const piv = new THREE.Group(); piv.position.set(0, r, ching ? g.fz : L / 2 - 0.3); const w = new THREE.Group(); w.add(mesh(g.wheel.tyre, MM.rubber), mesh(g.wheel.rim, MM.rimSteel, false)); piv.add(w); w.userData = { r, steer: true }; w.steerPivot = piv; wheels.push(w); }
  { const rear = new THREE.Group(); rear.position.set(0, r, ching ? g.rz - 0.3 : -L / 2 + 0.55); for (const sx of [-1, 1]) { const a = mesh(g.wheel.tyre, MM.rubber), b = mesh(g.wheel.rim, MM.rimSteel, false); a.position.x = b.position.x = sx * (W / 2 - 0.05); rear.add(a, b); } rear.userData = { r, steer: false }; rear.steerPivot = rear; wheels.push(rear); }
  const seats = ching
    ? [{ x: 0, y: 0, z: g.fz - 0.95, anim: 'ride', hip: 0.86, feet: [0, 0.3, 0.25], hands: [[0.3, 1.08, 0.88], [-0.3, 1.08, 0.88]] },
      ...[0, 1, 2].flatMap((i) => [{ x: W / 2 - 0.22, y: 0.5, z: g.rz - 0.1 + i * 0.55, yaw: -Math.PI / 2, anim: 'sit', hip: 0.5 }, { x: -W / 2 + 0.22, y: 0.5, z: g.rz - 0.1 + i * 0.55, yaw: Math.PI / 2, anim: 'sit', hip: 0.5 }])]
    : [{ x: 0, y: 0.3, z: L / 2 - 1.05, anim: 'ride', hip: 0.5, feet: [0, 0.05, 0.4], hands: [[0.3, 0.85, 0.6], [-0.3, 0.85, 0.6]] }, { x: 0.3, y: 0.4, z: -L / 2 + 0.55, anim: 'sit', hip: 0.38 }, { x: -0.3, y: 0.4, z: -L / 2 + 0.55, anim: 'sit', hip: 0.38 }];
  return { L, W, H: 1.9, body, mid: [mesh(g.color, col, false), mesh(g.canopy, ching ? MM.canvasRed : MM.canvasBlack, false), mesh(g.lamps, MM.lampsMid, false)], far: null, wheels, lightMeshes: lm, seats, filler: { x: 0.3, y: 0.7, z: -0.4 }, ownGeos: [pl.geo], soft: 1.3, nearDist: 40, midDist: 120, cullDist: 220 };
}

function buildDonkeyCart(type, o) {
  const MM = mats(); const k = 'donkeyCart';
  if (!geoCache.has(k)) {
    const cart = [box(1.4, 0.08, 2.0, 0, 0.72, -0.6), box(1.4, 0.25, 0.05, 0, 0.85, -1.6), box(0.05, 0.25, 2.0, 0.7, 0.85, -0.6), box(0.05, 0.25, 2.0, -0.7, 0.85, -0.6), tubeBetween([0.35, 0.7, 0.4], [0.3, 0.75, 1.6], 0.035), tubeBetween([-0.35, 0.7, 0.4], [-0.3, 0.75, 1.6], 0.035), box(1.2, 0.06, 0.06, 0, 0.62, -0.6)];
    const load = [box(1.2, 0.3, 1.2, 0, 0.92, -0.9), box(0.9, 0.25, 0.6, 0.1, 1.2, -1.0)];
    // donkey: body + neck + head + ears + tail (legs are separate swinging pieces)
    const dk = [new THREE.CapsuleGeometry(0.22, 0.6, 6, 12).rotateX(Math.PI / 2).translate(0, 0.95, 2.1), new THREE.CapsuleGeometry(0.1, 0.35, 4, 8).rotateX(-0.7).translate(0, 1.2, 2.55), new THREE.CapsuleGeometry(0.09, 0.28, 4, 8).rotateX(-1.9).translate(0, 1.32, 2.78), new THREE.CapsuleGeometry(0.03, 0.18, 3, 6).rotateZ(0.25).translate(0.06, 1.55, 2.68), new THREE.CapsuleGeometry(0.03, 0.18, 3, 6).rotateZ(-0.25).translate(-0.06, 1.55, 2.68), new THREE.CylinderGeometry(0.015, 0.01, 0.4, 5).rotateX(0.3).translate(0, 0.82, 1.6)];
    const dark = [new THREE.SphereGeometry(0.06, 8, 6).scale(1, 0.8, 1).translate(0, 1.24, 2.95), new THREE.BoxGeometry(0.05, 0.04, 0.5).rotateX(-0.7).translate(0, 1.33, 2.52)];
    const harness = [new THREE.TorusGeometry(0.15, 0.025, 6, 14).rotateX(-0.5).translate(0, 1.12, 2.45), box(0.48, 0.06, 0.08, 0, 1.0, 2.0)];
    const leg = norm(new THREE.CylinderGeometry(0.04, 0.03, 0.72, 6).translate(0, -0.36, 0));
    geoCache.set(k, { cart: merge(cart), load: merge(load), donkey: merge(dk), dark: merge(dark), harness: merge(harness), leg, wheel: wheelGeo(0.33, 0.14, true) });
  }
  const g = geoCache.get(k);
  const body = [mesh(g.cart, MM.wood), mesh(g.load, MM.canvasRed), mesh(g.donkey, MM.donkey), mesh(g.dark, MM.donkeyDark, false), mesh(g.harness, MM.harness, false)];
  const legs = [];
  for (const [x, z, ph] of [[0.12, 2.4, 0], [-0.12, 2.4, 0.5], [0.12, 1.82, 0.5], [-0.12, 1.82, 0]]) { const l = mesh(g.leg, MM.donkey, false); l.position.set(x, 0.75, z); l.userData.ph = ph; legs.push(l); body.push(l); }
  const pl = plateMeshes(o, [[0, 0.85, -1.63, true]], [0.3, 0.07]); body.push(pl.mesh);
  const rear = new THREE.Group(); rear.position.set(0, 0.33, -0.6); for (const sx of [-1, 1]) { const a = mesh(g.wheel.tyre, MM.rubber), b = mesh(g.wheel.rim, MM.rimSteel, false); a.position.x = b.position.x = sx * 0.78; rear.add(a, b); } rear.userData = { r: 0.33, steer: false }; rear.steerPivot = rear;
  let gait = 0;
  const lm = { tail: null };
  return { L: 4.6, W: 1.6, H: 1.6, body, mid: [mesh(g.cart, MM.wood, false), mesh(g.donkey, MM.donkey, false)], far: null, wheels: [rear], lightMeshes: lm,
    seats: [{ x: 0.2, y: 0.76, z: 0.1, anim: 'sit', hip: 0.06, feet: [0, -0.35, 0.45] }], filler: { x: 0.7, y: 0.8, z: -0.6 }, ownGeos: [pl.geo], soft: 1.5, nearDist: 40, midDist: 120, cullDist: 200,
    anim(dt, speed) { gait += speed * dt / 0.9; for (const l of legs) l.rotation.x = Math.sin((gait + l.userData.ph) * Math.PI * 2) * Math.min(0.45, speed * 0.3); } };
}

/* ---------------- public factory ---------------- */
/** Create a vehicle. opts: { rng, color, plate:{text,year}|string, driver: true|false|humanoidOpts, passengers: n, photoSafe } */
export function createVehicle(type, opts = {}) {
  if (!VEHICLE_TYPES.includes(type)) type = 'sedan';
  const rng = opts.rng || Math.random;
  const kind = vehicleKind(type);
  const plateInfo = typeof opts.plate === 'string' ? { text: opts.plate, year: 2024 } : opts.plate || makePlate(rng, kind);
  const o = { ...opts, rng, color: opts.color ?? CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)], plateInfo };
  o.plateSlot = type === 'bicycle' ? null : allocPlate(plateInfo.text, plateInfo.year, ['bus', 'truck', 'three'].includes(kind) || type === 'pickup' ? 'commercial' : 'car');
  let parts;
  if (SPECS[type]) parts = buildCar(type, o);
  else if (type === 'truckArt' || type === 'waterTanker' || type === 'psoTanker') parts = buildTruck(type, o);
  else if (type === 'rickshaw' || type === 'chingchi') parts = buildThree(type, o);
  else if (type === 'donkeyCart') parts = buildDonkeyCart(type, o);
  else parts = buildTwoWheeler(type, o);
  const v = assemble(type, parts, o);
  // occupants
  if (opts.driver !== false) {
    const role = kind === 'moto' || kind === 'cycle' ? 'rider' : 'driver';
    const dOpts = typeof opts.driver === 'object' ? opts.driver : randomPerson(rng, { role, gender: type === 'escooty' && rng() < 0.7 ? 'f' : undefined });
    if (kind === 'moto' && (dOpts.style === 'kameezW' || dOpts.style === 'abaya') && type !== 'escooty' && type !== 'scooter') dOpts.gender = 'm';
    const d = createHumanoid({ rng, ...dOpts, height: (dOpts.height || 1.7) * (kind === 'car' ? 0.96 : 1) });
    v.addOccupant(d, 0); v.driver = d;
  }
  const nP = Math.min(opts.passengers || 0, v.seats.length - 1);
  for (let i = 0; i < nP; i++) v.addOccupant(createHumanoid({ rng, ...randomPerson(rng, { role: rng() < 0.15 ? 'child' : 'customer' }) }), i + 1);
  v.update(0, 0, 0);
  return v;
}
