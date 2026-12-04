// PSO SHAHEEN — the women's island (WS6, R22). Owner C6.
// Builds: the crescent-and-falcon canopy (pink, white, soft gold; pink coffers at night),
// the PSO Shaheen wordmark beside the official roundel, the entry arch with the check-in
// screen, two women attendants (exposed for C0's fuelling), e-scooty docks + battery-swap
// cabinet, two AC and one DC car charger with live screens, the women's lounge pavilion
// (AC glass box, frosted band, VIBE coffee & juice counter, Wi-Fi, phone lockers,
// mothers' & baby room, reading shelf, plants), a covered signed walkway toward the
// women's washroom, CCTV, help points and bright, even lighting.
// Dispensers and the island kerb are built by C0 (forecourt).
import * as THREE from 'three';
import { materials, std, emissive, BRAND, U } from '../engine/materials.js';
import { ZONES, SHAHEEN_ISLAND, DISPENSERS } from '../site/plan.js';
import { createBatcher, createAtlas, T, boxG, boxAt, rboxG, cylG, rodBetween, groundRect, nightGlow, text, ur, sd, rrect, icon, simTag, drawFalcon } from './ev/kit.js';
import { createChargerKit } from './ev/chargers.js';
import { createFleet } from './ev/fleet.js';
import { buildPavilion, interiorMats, sofa, armchair, table, plant, shelf, lockers, counter } from './ev/furniture.js';
import { buildCanopy, buildArch, CANOPY } from './shaheen/canopy.js';
import { drawSigns } from './shaheen/signs.js';
import { createHumanoid } from '../people/humanoid.js';
import { createSession, stepSession, stopSession, sessionCard, snapshot, createSwapCabinet, stepCabinet, slotState, slotMinutes, swapPack, reservePack, TIME_SCALE, CHARGER_TYPES } from '../sim/charging.js';
import { makePlate } from '../sim/plates.js';
import capstone from '../data/capstone.json';

const PINK = BRAND.shaheenPink, NAVY = BRAND.navy;
const L = ZONES.shaheenLounge;
const BAY_Z0 = -22.6, BAY_Z1 = -17.2, CHG_Z = -16.4, CAR_Z = -19.9;
const BAYS = [
  { id: 'S1', kind: 'ac', type: 'acShaheen', x: 42.8 },
  { id: 'S2', kind: 'ac', type: 'acShaheen', x: 45.8 },
  { id: 'S3', kind: 'dc', type: 'dcShaheen', x: 48.8 },
];
const DOCKS = [{ id: 'D1', x: 51.6 }, { id: 'D2', x: 52.5 }, { id: 'D3', x: 53.4 }];
const DOCK_Z = -16.2, SCOOTER_Z = -17.25;
const CAB = { x0: 53.38, x1: 53.95, z0: -21.7, z1: -19.5 };
const HELP = { x: 51.0, z: -23.4 };

export async function installShaheen(ctx) {
  const M = materials();
  const rng = ctx.rng('shaheen');
  const group = new THREE.Group(); group.name = 'shaheen'; ctx.scene.add(group);
  const B = createBatcher();
  const glow = [];
  const sm = {
    pink: M.shaheenPink,
    roofTop: std({ color: 0xf3f1ee, roughness: 0.6 }),
    led: new THREE.MeshStandardMaterial({ color: 0x220a12, emissive: 0xffd6e6, emissiveIntensity: 0.4 }),
    cctv: std({ color: 0x15181c, roughness: 0.08, metalness: 0.6 }),
    bayPink: std({ color: 0xc94a7a, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 }),
    line: std({ color: 0xeeeeea, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
    walk: std({ color: 0xd9c9bd, roughness: 0.85 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff2f6, emissiveIntensity: 0.3 }),
  };
  sm.roofTop.name = 'shaheen-rooftop'; sm.led.name = 'shaheen-led'; sm.cctv.name = 'cctv-glass'; sm.bayPink.name = 'shaheen-bay'; sm.line.name = 'shaheen-lines'; sm.walk.name = 'shaheen-walk'; sm.lamp.name = 'shaheen-lamp';
  glow.push([sm.led, 0.35, 2.4], [sm.lamp, 0.2, 3.2]);

  // ---------- signs atlas
  const atlas = createAtlas(2048, 2048, 'shaheen-signs');
  const R = drawSigns(atlas);
  const AM = atlas.materials(); glow.push([AM.lit, 0.22, 1.0]);
  const sign = (r, w, h, x, y, z, yaw = 0, mat = AM.lit) => B.add(atlas.quad(r, w, h), mat, T(x, y, z, yaw));
  const signBox = (r, w, h, x, y, z, yaw, back = r, frameMat = M.white, d = 0.14) => {
    B.add(rboxG(w + 0.12, h + 0.12, d, 0.04), frameMat, T(x, y, z, yaw));
    const c = Math.sin(yaw), s = Math.cos(yaw);
    sign(r, w, h, x + c * (d / 2 + 0.004), y, z + s * (d / 2 + 0.004), yaw);
    if (back) sign(back, w, h, x - c * (d / 2 + 0.004), y, z - s * (d / 2 + 0.004), yaw + Math.PI);
  };

  // ---------- canopy and arch
  const can = buildCanopy(ctx, B, M, sm);
  glow.push([can.soffit, 0.08, 2.2]);
  await ctx.yield();
  // wordmark sign boxes standing on the roof (north face for the forecourt, south face for the lounge)
  const yTop = CANOPY.soffit + CANOPY.k * 4.6 + CANOPY.thick;
  for (const [z, yaw] of [[CANOPY.cz - 4.6, Math.PI]]) {
    B.add(boxG(0.12, 0.7, 0.12), M.white, T(CANOPY.cx - 2.6, yTop + 0.2, z + 0.3)); B.add(boxG(0.12, 0.7, 0.12), M.white, T(CANOPY.cx + 2.6, yTop + 0.2, z + 0.3));
    signBox(R.wordmark, 7.2, 1.8, CANOPY.cx, yTop + 1.4, z, yaw, R.wordmarkDark);
  }
  // under-canopy hanging lane sign at the island west end
  const arch = buildArch(ctx, B, M, sm);
  signBox(R.arch, 4.4, 0.86, arch.cx, 5.0, -40.6, Math.PI, R.priority, M.white, 0.12);

  // ---------- check-in screen on a pedestal by the arch's west foot (faces arriving drivers, north)
  const ck = { x: 60.9, z: -41.4 };
  B.add(rboxG(1.5, 2.3, 0.3, 0.08), M.shaheenPink, T(ck.x, 1.15 + 0.05, ck.z));
  B.add(boxG(1.56, 0.06, 0.36), M.gold, T(ck.x, 2.33, ck.z));
  B.add(boxAt(ck.x - 0.85, 0, ck.z - 0.3, ck.x + 0.85, 0.1, ck.z + 0.3), M.concrete);
  ctx.colliders.addBox(ck.x - 0.8, ck.z - 0.2, ck.x + 0.8, ck.z + 0.2, { tag: 'shaheen-checkin' });
  const checkState = { name: null, plate: null, optedIn: false, t: -99 };
  const checkScreen = ctx.screens.create({ id: 'shaheen-checkin', w: 1.3, h: 1.0, px: 512, hz: 3, emissive: 1.3,
    draw: (g, W, H, t) => drawCheckin(g, W, H, t, ctx, checkState, api) });
  checkScreen.mesh.position.set(ck.x, 1.45, ck.z - 0.16); checkScreen.mesh.rotation.y = Math.PI; group.add(checkScreen.mesh);

  // ---------- ground: bays, markings, kerbs, walkway
  const kit = createChargerKit(ctx, { B, M, group, name: 'shaheen-chg', pink: true, atlasRegion: { quad: (w, h) => atlas.quad(R.electro, w, h) }, atlasMat: AM.lit, accentMat: M.shaheenPink });
  // charger kerb island
  B.add(boxAt(41.2, 0, -17.05, 50.4, 0.15, -15.75, 1), M.kerb);
  B.add(boxAt(50.9, 0, -16.6, 54.0, 0.15, -15.75, 1), M.kerb);
  ctx.groundFns.push((x, z) => ((x > 41.2 && x < 50.4 && z > -17.05 && z < -15.75) || (x > 50.9 && x < 54 && z > -16.6 && z < -15.75) ? 0.15 : undefined));
  for (const b of BAYS) {
    B.add(groundRect(b.x - 1.35, BAY_Z0, b.x + 1.35, BAY_Z1 - 0.1, 0.006), sm.bayPink);
    B.add(groundRect(b.x - 1.5, BAY_Z0, b.x - 1.4, BAY_Z1, 0.008), sm.line);
    B.add(groundRect(b.x + 1.4, BAY_Z0, b.x + 1.5, BAY_Z1, 0.008), sm.line);
    const dg = atlas.quad(R[`bay${BAYS.indexOf(b) + 1}`], 1.4, 2.1); B.add(dg, AM.decal, T(b.x, 0.012, -20.4, Math.PI, -Math.PI / 2));
    B.add(rboxG(1.6, 0.12, 0.18, 0.05), M.rubber, T(b.x, 0.06, -17.6));
    for (const dx of [-1.1, 1.1]) { B.add(cylG(0.09, 0.09, 0.95, 14), M.white, T(b.x + dx, 0.15 + 0.47, -16.95)); B.add(cylG(0.095, 0.095, 0.12, 14), M.shaheenPink, T(b.x + dx, 0.15 + 0.75, -16.95)); ctx.colliders.addCircle(b.x + dx, -16.95, 0.12, { tag: 'bollard' }); }
    const rec = b.kind === 'dc'
      ? kit.addDC({ id: b.id, x: b.x, z: CHG_Z, yaw: Math.PI, title: 'Shaheen DC', label: b.id, kw: CHARGER_TYPES[b.type].kw, connector: 'CCS2', tariff: CHARGER_TYPES[b.type].tariff, rng })
      : kit.addAC({ id: b.id, x: b.x, z: CHG_Z, yaw: Math.PI, title: 'Shaheen AC', label: b.id, kw: CHARGER_TYPES[b.type].kw, connector: 'Type 2', tariff: CHARGER_TYPES[b.type].tariff, rng });
    b.rec = rec; ctx.colliders.addCircle(b.x, CHG_Z, rec.colliderR, { y1: 2.8, tag: 'charger' });
  }
  for (const d of DOCKS) {
    B.add(groundRect(d.x - 0.42, -18.5, d.x + 0.42, -16.65, 0.006), sm.bayPink);
    B.add(atlas.quad(R.dockDecal, 0.7, 0.7), AM.decal, T(d.x, 0.012, -17.9, Math.PI, -Math.PI / 2));
    d.rec = kit.addDock({ id: d.id, x: d.x, z: DOCK_Z, yaw: Math.PI, label: d.id, kw: CHARGER_TYPES.scooter.kw, connector: '3-pin', tariff: CHARGER_TYPES.scooter.tariff, rng });
    ctx.colliders.addCircle(d.x, DOCK_Z, 0.2, { y1: 1.2, tag: 'dock' });
  }
  // the EV tag sign on a post at the bay row's west end
  B.add(cylG(0.05, 0.05, 2.4, 10), M.steel, T(41.0, 1.2, -16.4));
  signBox(R.evTag, 1.6, 0.4, 41.0, 2.55, -16.4, Math.PI, R.evTag, M.white, 0.08);
  kit.finish();
  await ctx.yield();

  // ---------- battery-swap cabinet against the lounge's west wall (faces west)
  {
    const cx = (CAB.x0 + CAB.x1) / 2, cz = (CAB.z0 + CAB.z1) / 2, w = CAB.z1 - CAB.z0, d = CAB.x1 - CAB.x0;
    B.add(rboxG(w, 1.95, d, 0.05), M.white, T(cx, 0.06 + 0.975, cz, -Math.PI / 2));
    B.add(boxG(d + 0.02, 1.95, 0.06), M.shaheenPink, T(cx, 1.035, CAB.z0 + 0.03));
    B.add(boxG(d + 0.02, 1.95, 0.06), M.shaheenPink, T(cx, 1.035, CAB.z1 - 0.03));
    B.add(boxG(d + 0.06, 0.06, w + 0.06), M.gold, T(cx, 2.03, cz));
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const z = CAB.z0 + 0.2 + c * 0.45 + 0.2, y = 0.3 + r * 0.62;
      B.add(rboxG(0.4, 0.56, 0.02, 0.03), M.darkPanel, T(CAB.x0 - 0.005, y, z, -Math.PI / 2));
      B.add(boxG(0.012, 0.03, 0.14), M.steel, T(CAB.x0 - 0.02, y + 0.2, z));
    }
    sign(R.swap, 2.1, 0.33, CAB.x0 - 0.01, 2.25, cz, -Math.PI / 2);
    ctx.colliders.addBox(CAB.x0 - 0.05, CAB.z0, CAB.x1, CAB.z1, { y1: 2.1, tag: 'swap-cabinet' });
  }
  const cabinet = createSwapCabinet({ slots: 8, rng });
  const cabScreen = ctx.screens.create({ id: 'shaheen-swap', w: 1.4, h: 0.5, px: 512, hz: 2, emissive: 1.2, draw: (g, W, H) => drawCabinet(g, W, H, cabinet) });
  cabScreen.mesh.position.set(CAB.x0 - 0.012, 1.66, (CAB.z0 + CAB.z1) / 2); cabScreen.mesh.rotation.y = -Math.PI / 2; group.add(cabScreen.mesh);
  // per-slot LEDs (instanced, coloured by state)
  const ledGeo = new THREE.BoxGeometry(0.01, 0.025, 0.25);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); ledMat.name = 'swap-leds';
  const leds = new THREE.InstancedMesh(ledGeo, ledMat, 8); leds.name = 'shaheen:swap-leds';
  for (let i = 0; i < 8; i++) { const r = i < 4 ? 0 : 1, c = i % 4; leds.setMatrixAt(i, T(CAB.x0 - 0.02, 0.3 + r * 0.62 - 0.22, CAB.z0 + 0.4 + c * 0.45)); leds.setColorAt(i, new THREE.Color(0x22e06b)); }
  group.add(leds);
  const LEDCOL = { ready: new THREE.Color(0x22ff77).multiplyScalar(1.5), charging: new THREE.Color(0xff5c9a).multiplyScalar(1.4), reserved: new THREE.Color(0xffffff).multiplyScalar(1.5), empty: new THREE.Color(0x151515) };

  // ---------- help point pillar (SOS intercom + camera)
  {
    const { x, z } = HELP;
    B.add(cylG(0.32, 0.36, 0.1, 20), M.concrete, T(x, 0.05, z));
    B.add(rboxG(0.42, 2.5, 0.3, 0.1), M.white, T(x, 1.3, z));
    sign(R.help, 0.38, 0.76, x, 1.55, z - 0.153, Math.PI);
    sign(R.help, 0.38, 0.76, x, 1.55, z + 0.153, 0);
    B.add(cylG(0.07, 0.07, 0.05, 20), M.red, T(x, 1.05, z - 0.17, 0, Math.PI / 2));
    B.add(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), sm.cctv, T(x, 2.55, z));
    B.add(cylG(0.25, 0.25, 0.06, 20), sm.led, T(x, 2.6, z));
    ctx.colliders.addCircle(x, z, 0.32, { tag: 'help-point' });
  }

  // ---------- lounge pavilion
  const I = interiorMats(ctx, 'shaheen-lounge');
  const lm = {
    floor: I.mk('floor', { ...texOf(M.wood, [0.5, 0.5]), color: 0xe9d6c4, roughness: 0.5 }, 0.18),
    roof: M.white, fascia: M.shaheenPink, frame: M.gold, glass: M.glass, frosted: std({ color: 0xfff4f8, roughness: 0.9, transparent: true, opacity: 0.82, wet: 0, side: THREE.DoubleSide }),
    light: emissive(0xfff1e6, 0.6),
  };
  lm.frosted.name = 'shaheen-frost'; lm.light.name = 'shaheen-ceiling';
  glow.push([lm.light, 0.7, 2.6]);
  buildPavilion(ctx, B, { x0: L.x0, x1: L.x1, z0: L.z0, z1: L.z1, h: 3.6, frost: true, tag: 'shaheen-lounge', mats: lm,
    doors: [{ side: 'n', a: 57.0, b: 58.8 }, { side: 's', a: 55.0, b: 56.6 }] });
  // lounge sign over the north entrance + over the fascia south side
  signBox(R.lounge, 4.0, 0.78, 59.0, 4.45, L.z0 - 0.82, Math.PI, null, M.white, 0.1);
  sign(R.lounge, 4.0, 0.78, 59.5, 4.45, L.z1 + 0.86, 0);
  // interior furniture
  const fm = {
    fabric: I.mk('fabric', { color: 0xead9d2, roughness: 0.95 }), cushion: I.mk('cushion', { color: 0xf6ece6, roughness: 0.95 }),
    accent: I.mk('accent', { color: 0xe0628f, roughness: 0.9 }), metal: M.gold, top: I.mk('top', { color: 0xf2efe9, roughness: 0.3 }),
    pot: I.mk('pot', { color: 0xe8e2da, roughness: 0.6 }), soil: M.soil, leaf: I.mk('leaf', { color: 0x3f7a3a, roughness: 0.8, flatShading: true }, 0.12), stem: I.mk('stem', { color: 0x5a4632, roughness: 0.9 }),
    wood: I.mk('wood', { ...texOf(M.wood, [1, 1]), color: 0xc9a47e, roughness: 0.55 }),
    books: [I.mk('b1', { color: 0x1b2a44 }), I.mk('b2', { color: 0xc94a7a }), I.mk('b3', { color: 0xe8c46a }), I.mk('b4', { color: 0x4f7f74 }), I.mk('b5', { color: 0xf2ede4 })],
    body: I.mk('locker', { color: 0xf4f2ef, roughness: 0.4 }), door: I.mk('lockerdoor', { color: 0xf7d6e2, roughness: 0.35 }),
    ledGreen: emissive(0x22e06b, 1.6), ledPink: emissive(0xff5c9a, 1.6),
    front: I.mk('counter', { color: 0x1b2a44, roughness: 0.5 }), glow: emissive(0xff8ab4, 1.4),
    rug: I.mk('rug', { color: 0xd8b8b8, roughness: 1 }), partition: std({ color: 0xfbeef3, roughness: 0.85, transparent: true, opacity: 0.9, wet: 0 }),
  };
  fm.partition.name = 'shaheen-partition';
  const Y0 = 0.06;
  B.add(boxAt(55.8, Y0, -19.9, 60.6, Y0 + 0.012, -15.9), fm.rug);
  sofa(B, fm, 58.2, -18.7, 0, 2.2);
  armchair(B, fm, 56.3, -17.2, Math.PI / 2); armchair(B, fm, 60.1, -17.2, -Math.PI / 2);
  table(B, fm, 58.2, -17.2, { r: 0.5 });
  armchair(B, fm, 59.4, -22.2, Math.PI / 2); armchair(B, fm, 59.4, -20.9, Math.PI / 2);
  table(B, fm, 60.3, -21.55, { r: 0.3, h: 0.5 });
  ctx.colliders.addBox(57.0, -19.2, 59.4, -18.2, { y1: 1, tag: 'sofa' });
  ctx.colliders.addCircle(58.2, -17.2, 0.5, { y1: 0.6, tag: 'table' });
  for (const [x, z] of [[54.7, -22.5], [60.9, -15.55], [55.3, -15.5], [56.6, -22.55]]) plant(B, fm, x, z, { s: 1.1, rng, y: Y0 });
  // reading shelf + phone lockers (west wall, facing east)
  shelf(B, fm, 54.32, -16.75, Math.PI / 2, { w: 1.6, rng, y: Y0 });
  sign(R.reading, 1.0, 0.25, 54.5, 2.2, -16.75, Math.PI / 2);
  lockers(B, fm, 54.36, -21.7, Math.PI / 2, { cols: 4, rows: 4, y: Y0 });
  sign(R.lockers, 1.4, 0.35, 54.6, 2.35, -21.7, Math.PI / 2);
  ctx.colliders.addBox(54.0, -22.6, 54.6, -20.8, { tag: 'lockers' }); ctx.colliders.addBox(54.0, -17.6, 54.5, -15.9, { tag: 'shelf' });
  // help plate inside (west wall)
  B.add(rboxG(0.3, 0.6, 0.04, 0.03), M.white, T(54.1, 1.45, -19.6, Math.PI / 2));
  sign(R.help, 0.26, 0.52, 54.13, 1.45, -19.6, Math.PI / 2);
  // VIBE coffee & juice counter (east wall, faces west) + back counter + menu + juice fridge
  const ctrFront = counter(B, fm, 63.3, -17.4, -Math.PI / 2, { len: 2.4, y: Y0 });
  B.add(boxAt(64.35, Y0, -18.8, 64.95, Y0 + 0.95, -16.0), fm.front);
  B.add(boxAt(64.3, Y0 + 0.95, -18.85, 65.0, Y0 + 1.0, -15.95), fm.top);
  B.add(rboxG(0.38, 0.45, 0.4, 0.04), M.steel, T(64.6, Y0 + 1.25, -17.9)); // espresso machine
  B.add(rboxG(0.3, 0.5, 0.3, 0.04), M.chrome, T(64.6, Y0 + 1.25, -17.0)); // juicer
  sign(R.menu, 1.5, 1.0, 64.93, 2.4, -17.4, -Math.PI / 2);
  B.add(boxAt(64.25, Y0, -15.95, 64.95, Y0 + 1.9, -15.25), M.steel);
  B.add(new THREE.PlaneGeometry(0.66, 1.6), std({ color: 0xffd9e6, emissive: 0xffe0ea, emissiveIntensity: 0.9, roughness: 0.1, wet: 0 }), T(64.24, Y0 + 1.0, -15.6, -Math.PI / 2));
  ctx.colliders.addBox(62.95, -18.7, 65.0, -16.1, { y1: 1.1, tag: 'counter' }); ctx.colliders.addBox(64.25, -15.95, 65, -15.2, { tag: 'fridge' });
  // mothers' & baby room (NE corner) with frosted partitions
  B.add(boxAt(61.45, Y0, -23.0, 61.55, 3.5, -20.5), fm.partition);
  B.add(boxAt(61.5, Y0, -19.55, 65.0, 3.5, -19.45), fm.partition);
  B.add(boxAt(61.45, 2.2, -20.5, 61.55, 3.5, -19.5), fm.partition);
  B.add(boxAt(61.43, Y0, -20.52, 61.57, 2.2, -20.46), M.gold); B.add(boxAt(61.43, Y0, -19.56, 61.57, 2.2, -19.5), M.gold);
  ctx.colliders.addBox(61.4, -23.0, 61.6, -20.5, { tag: 'partition' }); ctx.colliders.addBox(61.5, -19.6, 65.0, -19.4, { tag: 'partition' });
  sign(R.mothers, 0.95, 0.37, 61.42, 2.5, -20.05, -Math.PI / 2);
  B.add(boxAt(63.9, Y0, -22.9, 64.95, Y0 + 0.9, -21.6), fm.body);             // changing table
  B.add(boxAt(63.95, Y0 + 0.9, -22.85, 64.9, Y0 + 1.0, -21.65), fm.accent);  // pad
  armchair(B, fm, 62.4, -22.2, 0);                                            // nursing chair
  B.add(boxAt(64.4, Y0, -20.9, 64.95, Y0 + 0.85, -20.0), fm.top);             // sink unit
  plant(B, fm, 62.0, -20.0, { s: 0.8, rng, y: Y0 });
  // Wi-Fi sign hung inside the north glass (faces south) and AC cassettes
  B.add(rodBetween([59.6, 3.55, -22.85], [59.6, 2.9, -22.85], 0.01, 4), M.steel); B.add(rodBetween([60.6, 3.55, -22.85], [60.6, 2.9, -22.85], 0.01, 4), M.steel);
  sign(R.wifi, 1.1, 0.55, 60.1, 2.65, -22.84, 0);
  for (const [x, z] of [[57.0, -19.0], [61.0, -17.5]]) { B.add(boxAt(x - 0.42, 3.5, z - 0.42, x + 0.42, 3.59, z + 0.42), M.whiteMatte); B.add(boxAt(x - 0.3, 3.49, z - 0.3, x + 0.3, 3.5, z + 0.3), M.darkPanel); }
  // CCTV domes on the lounge corners
  for (const [x, z] of [[L.x0 + 0.2, L.z0 - 0.5], [L.x1 - 0.2, L.z0 - 0.5], [L.x0 + 0.2, L.z1 + 0.5]]) B.add(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), sm.cctv, T(x, 3.58, z));
  sign(R.cctv, 0.8, 0.4, L.x0 - 0.005, 2.6, -16.2, -Math.PI / 2);
  // planters along the north façade
  for (const [a, b] of [[59.2, 64.6], [54.4, 56.6]]) {
    B.add(boxAt(a, 0, L.z0 - 1.0, b, 0.5, L.z0 - 0.35), M.concrete);
    for (let x = a + 0.4; x < b - 0.2; x += 0.7) B.add(new THREE.IcosahedronGeometry(0.34, 0), fm.leaf, T(x, 0.68, L.z0 - 0.68, rng() * 6, 0, 0, 1, 0.8 + rng() * 0.4, 1));
    ctx.colliders.addBox(a, L.z0 - 1.0, b, L.z0 - 0.35, { y1: 0.6, tag: 'planter' });
  }
  // the lounge live-card screen (on the mothers' room partition, faces west)
  const lastRes = { r: null };
  const loungeScreen = ctx.screens.create({ id: 'shaheen-lounge-card', w: 1.3, h: 0.74, px: 512, hz: 2, emissive: 1.1, draw: (g, W, H) => drawLoungeCard(g, W, H, api, lastRes) });
  loungeScreen.mesh.position.set(61.42, 1.7, -22.05); loungeScreen.mesh.rotation.y = -Math.PI / 2; group.add(loungeScreen.mesh);
  B.add(rboxG(0.06, 0.84, 1.4, 0.02), M.black, T(61.4, 1.7, -22.05));
  await ctx.yield();

  // ---------- covered walkway toward the women's washroom (lounge -> west along z -13 -> south along x 39.7 -> zebra to x 32)
  const WZ = -13, WX = 39.7, WH = 2.95;
  const walkRoof = (x0, z0, x1, z1) => {
    B.add(boxAt(x0, 0, z0, x1, 0.03, z1, 1.2), sm.walk);
    B.add(boxAt(x0, WH, z0, x1, WH + 0.14, z1), M.white);
    const horiz = x1 - x0 > z1 - z0;
    if (horiz) { B.add(boxAt(x0, WH + 0.02, z0 - 0.04, x1, WH + 0.16, z0), M.shaheenPink); B.add(boxAt(x0, WH + 0.02, z1, x1, WH + 0.16, z1 + 0.04), M.shaheenPink); B.add(boxAt(x0, WH - 0.01, (z0 + z1) / 2 - 0.05, x1, WH, (z0 + z1) / 2 + 0.05), sm.led); }
    else { B.add(boxAt(x0 - 0.04, WH + 0.02, z0, x0, WH + 0.16, z1), M.shaheenPink); B.add(boxAt(x1, WH + 0.02, z0, x1 + 0.04, WH + 0.16, z1), M.shaheenPink); B.add(boxAt((x0 + x1) / 2 - 0.05, WH - 0.01, z0, (x0 + x1) / 2 + 0.05, WH, z1), sm.led); }
    const Ln = horiz ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(Ln / 3.6));
    for (let i = 0; i <= n; i++) {
      const u = (horiz ? x0 : z0) + Ln * i / n;
      for (const side of [0, 1]) {
        const px = horiz ? u : side ? x1 - 0.08 : x0 + 0.08, pz = horiz ? (side ? z1 - 0.08 : z0 + 0.08) : u;
        B.add(boxAt(px - 0.05, 0.03, pz - 0.05, px + 0.05, WH, pz + 0.05), M.gold);
        ctx.colliders.addCircle(px, pz, 0.08, { y1: WH, tag: 'walkway-post' });
      }
    }
  };
  walkRoof(54.6, -14.2, L.x0 + 3.0, -11.9);   // from the lounge's south-west door overhang
  walkRoof(42.0, WZ - 1.1, 54.6, WZ + 1.1);
  walkRoof(WX - 0.9, WZ - 1.1, 42.0, WZ + 1.1);
  walkRoof(WX - 0.9, WZ + 1.1, WX + 0.9, -9.7);
  walkRoof(WX - 0.9, -4.3, WX + 0.9, 0.4);
  // zebra across the EV exit lane (traffic along x) and across the parking lane (traffic along z)
  for (let z = -9.5; z < -4.5; z += 1.0) B.add(groundRect(WX - 0.9, z, WX + 0.9, z + 0.5, 0.007), sm.line);
  for (let x = 32.6; x < 38.6; x += 1.0) B.add(groundRect(x, 0.6, x + 0.5, 2.6, 0.007), sm.line);
  B.add(groundRect(32.2, 0.4, 38.8, 0.5, 0.007), sm.line); B.add(groundRect(32.2, 2.7, 38.8, 2.8, 0.007), sm.line);
  // hanging trilingual signs under the walkway roof + a post sign at the washroom block
  const hang = (r, x, z, yaw, back) => { B.add(rodBetween([x - 0.7, WH, z], [x - 0.7, WH - 0.35, z], 0.012, 4), M.steel); B.add(rodBetween([x + 0.7, WH, z], [x + 0.7, WH - 0.35, z], 0.012, 4), M.steel); signBox(r, 1.9, 0.37, x, WH - 0.55, z, yaw, back, M.white, 0.05); };
  hang(R.washU, 50, WZ, Math.PI / 2, R.toLounge);
  hang(R.washL, 43.2, WZ, Math.PI / 2, R.toLounge);
  // signs across the south leg: the face that a walker heading south sees looks north (yaw = π)
  { const c = WX; for (const [z, r] of [[-11.0, R.washU], [-1.0, R.washR]]) { B.add(rodBetween([c, WH, z - 0.7], [c, WH - 0.35, z - 0.7], 0.012, 4), M.steel); signBox(r, 1.6, 0.31, c, WH - 0.5, z, Math.PI, R.toLounge, M.white, 0.05); } }
  B.add(cylG(0.05, 0.05, 2.6, 10), M.steel, T(33.0, 1.3, 3.4));
  signBox(R.washU, 1.5, 0.29, 33.0, 2.45, 3.4, Math.PI / 2, R.washU, M.white, 0.06);
  ctx.colliders.addCircle(33.0, 3.4, 0.08, { tag: 'sign-post' });

  // ---------- lighting poles with CCTV (bright, even light at the chargers)
  for (const [x, z] of [[40.6, -19.6], [50.6, -14.9], [44.5, -12.0]]) {
    B.add(cylG(0.08, 0.12, 6.2, 12), M.gunmetal, T(x, 3.1, z));
    B.add(rboxG(1.1, 0.1, 0.36, 0.04), M.gunmetal, T(x + 0.45, 6.2, z));
    B.add(boxG(0.95, 0.02, 0.28), sm.lamp, T(x + 0.45, 6.14, z));
    B.add(boxG(0.18, 0.12, 0.28), M.white, T(x, 4.6, z - 0.15)); B.add(boxG(0.1, 0.08, 0.04), sm.cctv, T(x, 4.6, z - 0.31));
    ctx.colliders.addCircle(x, z, 0.15, { y1: 6, tag: 'light-pole' });
  }
  // litter bin by the lounge door
  B.add(cylG(0.25, 0.22, 0.9, 16), M.shaheenPink, T(56.0, 0.45, -24.3)); B.add(cylG(0.27, 0.27, 0.06, 16), M.gold, T(56.0, 0.9, -24.3));
  ctx.colliders.addCircle(56.0, -24.3, 0.27, { tag: 'bin' });

  B.flush(group, { name: 'shaheen', noShadow: [sm.led, sm.lamp, AM.lit, AM.decal, sm.bayPink, sm.line, lm.light] });
  nightGlow(ctx, glow, 'shaheen-glow');
  nightGlow(ctx, I.list, 'shaheen-interior');
  await ctx.yield();

  // ---------- lights (canopy always; lounge interior only on tiers with light budget)
  const canopyLight = new THREE.PointLight(0xffe3ee, 0, 26, 1.4); canopyLight.position.set(CANOPY.cx, 4.6, CANOPY.cz); group.add(canopyLight);
  let loungeLight = null;
  if ((ctx.tier.maxLights || 4) >= 6) { loungeLight = new THREE.PointLight(0xffe7d6, 0, 12, 1.5); loungeLight.position.set(59.5, 3.2, -19); group.add(loungeLight); }

  // ---------- attendants (women, pink-and-navy uniforms, optional hijab); C0 drives them for fuelling
  const attendants = [];
  const homes = [{ x: 47.0, z: -30.45, yaw: 0 }, { x: 56.9, z: -31.55, yaw: Math.PI }];
  homes.forEach((hm, i) => {
    const h = createHumanoid({ rng: ctx.rng(`shaheen-att-${i}`), gender: 'f', height: 1.6 + i * 0.03, outfit: { top: 0xe0487f, bottom: 0x1b2a44 }, vest: 0x1b2a44, hijab: i === 0 ? 0x1b2a44 : null, uniform: 'shaheen', skin: i ? 0xc68642 : 0xa0673a });
    h.root.position.set(hm.x, SHAHEEN_ISLAND ? 0.15 : 0, hm.z); h.root.rotation.y = hm.yaw; h.setAnim('idle');
    h.home = hm; h.busy = false; h.name = i ? 'Sana' : 'Ayesha'; h.role = 'Shaheen attendant';
    group.add(h.root); attendants.push(h);
  });
  // optional calm lounge guest (reading) on richer tiers
  const guests = [];
  if ((ctx.tier.npc || 0) >= 24 && !ctx.settings.calm) {
    const g = createHumanoid({ rng: ctx.rng('shaheen-guest'), gender: 'f', outfit: { top: 0x7fb3c8, bottom: 0xf2ede4 }, hijab: 0xe9d7c9 });
    g.root.position.set(58.7, Y0, -18.55); g.setAnim('sit'); group.add(g.root); guests.push(g);
  }

  // ---------- fleets
  const cars = createFleet(ctx, group, { kind: 'car', count: 4, rng, name: 'shaheen-ev' });
  const scooters = createFleet(ctx, group, { kind: 'scooter', count: 3, rng, name: 'shaheen-scooty' });

  // ---------- sessions
  const sessions = [];
  const all = [...BAYS.map((b) => ({ ...b, fleet: 'car' })), ...DOCKS.map((d) => ({ ...d, kind: 'scooter', type: 'scooter', fleet: 'scooter' }))];
  for (const b of all) { b.slot = null; b.timer = 0; b.player = false; }
  const recOf = (id) => all.find((b) => b.id === id);
  function startOn(b, { soc = 0.3, plate = null, label = null, slot = null, player = false } = {}) {
    const vehicle = b.fleet === 'scooter' ? 'escooty' : b.kind === 'dc' ? 'hatchEV' : 'sedanEV';
    const s = createSession({ bay: b.id, charger: b.type, vehicle, soc, plate, label, now: ctx.time });
    b.rec.session = s; b.rec.state = 'charging'; b.rec.plate = plate; b.session = s; b.player = player;
    sessions.push(s);
    if (slot !== null) { const F = b.fleet === 'car' ? cars : scooters; b.slot = slot; F.setPort(slot, 'charging'); kit.setPlug(b.rec, F.portWorld(slot), F.portDir(slot)); }
    ctx.bus.emit('ev:session', { phase: 'start', area: 'shaheen', session: snapshot(s) });
    return s;
  }
  function endOn(b) {
    if (b.session) { if (b.session.state === 'charging') stopSession(b.session); ctx.bus.emit('ev:session', { phase: 'end', area: 'shaheen', session: snapshot(b.session) }); }
    kit.setPlug(b.rec, null); b.rec.state = 'free'; b.rec.session = null; b.session = null; b.rec.plate = null; b.player = false;
    if (b.slot !== null) (b.fleet === 'car' ? cars : scooters).setPort(b.slot, 'off');
  }
  const carIn = (b) => [[63.5, -26.6], [b.x + 5, -26.6], [b.x + 1.8, -25.6], [b.x, -23.5], [b.x, CAR_Z]];
  async function arriveCar(b, opts = {}) {
    const slot = cars.free(); if (!slot) return null;
    slot.claimed = true; b.slot = slot.i; b.rec.state = 'reserved'; b.rec.reservedFor = opts.who || 'Arriving';
    cars.recolour(slot.i);
    await cars.drive(slot.i, carIn(b));
    slot.claimed = false;
    return startOn(b, { soc: opts.soc ?? 0.2 + rng() * 0.4, plate: opts.plate || makePlate(rng).text, slot: slot.i, ...opts });
  }
  async function leaveCar(b) {
    const i = b.slot; endOn(b); b.slot = null; if (i === null) return;
    cars.slots[i].claimed = true;
    await new Promise((r) => setTimeout(r, 1800));
    await cars.drive(i, [[b.x, -24.6]], { reverse: true, speed: 1.6 });
    await cars.drive(i, [[b.x - 2.5, -26.7], [40.4, -26.9], [38.3, -21.5], [36.6, -14]]);
    cars.hide(i); cars.slots[i].claimed = false;
  }
  function dockScooter(b, soc) {
    const slot = scooters.free(); if (!slot) return null;
    scooters.place(slot.i, b.x, SCOOTER_Z, 0); scooters.recolour(slot.i);
    return startOn(b, { soc, slot: slot.i, plate: null });
  }
  // initial state: S1 charging, D1 and D2 charging (D2 at 64 %), cabinet partially full
  cars.place(0, BAYS[0].x, CAR_Z, 0); startOn(BAYS[0], { soc: 0.58, plate: makePlate(rng).text, slot: 0 });
  dockScooter(recOf('D1'), 0.41);
  const demo = dockScooter(recOf('D2'), 0.64);
  lastRes.r = { id: 'R-demo', bay: 'D2', kind: 'scooter', session: demo, who: 'Hina (app)', demo: true };

  // ---------- public API
  const camPos = new THREE.Vector3();
  const unseen = (x, z) => { camPos.copy(ctx.camera.position); return Math.hypot(camPos.x - x, camPos.z - z) > 35; };
  const api = {
    attendants,
    island: SHAHEEN_ISLAND,
    dispensers: DISPENSERS.filter((d) => d.kind === 'shaheen').map((d) => d.id),
    bays: all.map((b) => ({ id: b.id, kind: b.kind, x: b.x, z: b.fleet === 'car' ? CAR_Z : SCOOTER_Z })),
    sessions: () => sessions.filter((s) => s.state === 'charging' || all.some((b) => b.session === s)).map(snapshot),
    cabinet: () => cabinet.slots.map((s) => ({ slot: s.no, state: slotState(s), soc: s.soc, minutes: slotMinutes(cabinet, s) })),
    /**
     * Reserve a charger from the app. kind: 'scooter' | 'ac' | 'dc'. Returns
     * { id, bay, kind, who, card() -> {pct, minutes, text}, cancel() } or null when all are busy.
     * Scooters are docked and start charging at once (the demo flow); car bays are held as
     * "RESERVED" and a car arrives to use them unless { arrive:false }.
     */
    reserve({ kind = 'scooter', who = 'PSO app user', soc, arrive = true } = {}) {
      const b = all.find((x) => x.kind === kind && x.rec.state === 'free' && x.slot === null);
      if (!b) return null;
      const id = `R${Math.floor(100 + rng() * 900)}`;
      const r = { id, bay: b.id, kind, who, session: null };
      if (kind === 'scooter') r.session = dockScooter(b, soc ?? 0.3 + rng() * 0.4);
      else { b.rec.state = 'reserved'; b.rec.reservedFor = who; if (arrive) arriveCar(b, { who, soc }).then((s) => { r.session = s; }); }
      r.card = () => (r.session ? sessionCard(r.session, kind === 'scooter' ? 'scooter' : 'car') : { pct: 0, minutes: 0, text: `bay ${b.id} is reserved for you`, state: 'reserved', simulated: true });
      r.cancel = () => { if (!r.session && b.rec.state === 'reserved') b.rec.state = 'free'; };
      lastRes.r = r;
      ctx.bus.emit('ev:session', { phase: 'reserved', area: 'shaheen', bay: b.id, reservation: { id, bay: b.id, kind, who } });
      return r;
    },
    card: () => (lastRes.r ? lastRes.r.card ? lastRes.r.card() : sessionCard(lastRes.r.session, 'scooter') : null),
    checkin: (info = {}) => checkin(info),
    help: () => help(),
    swap: (soc) => doSwap(soc),
    group,
  };

  function checkin(e = {}) {
    const v = e.vehicle || {};
    checkState.optedIn = !!(e.optedIn ?? v.optedIn);
    checkState.name = checkState.optedIn ? (e.driverName || v.driverName || e.name || null) : null;
    checkState.plate = e.plate || v.plate || null;
    checkState.t = ctx.time;
    checkScreen.redraw();
    ctx.bus.emit('shaheen:checkin', { plate: checkState.plate, name: checkState.name, optedIn: checkState.optedIn, at: ctx.time });
  }
  ctx.bus.on('gate:entry', (e) => { if (e && (e.lane === 'shaheen' || e.vehicle?.toShaheen || e.toShaheen)) checkin(e); });
  function help() {
    ctx.toast('Help requested — the duty supervisor is on the way', 'good');
    ctx.caption?.('Help requested. The duty supervisor is on the way.', 'PSO Shaheen');
    ctx.bus.emit('shaheen:help', { at: ctx.time, pos: { x: HELP.x, z: HELP.z } });
    const a = attendants.find((h) => !h.busy); if (a) { a.setAnim('wave'); setTimeout(() => { if (!a.busy) a.setAnim('idle'); }, 2500); }
  }
  function doSwap(soc = 0.08 + rng() * 0.12) {
    const r = swapPack(cabinet, soc);
    cabScreen.redraw();
    if (!r.ok) { ctx.toast(`Battery swap: ${r.reason}. Please dock to charge instead.`, 'warn'); return r; }
    ctx.toast(`Battery swap: slot ${r.out.slot} released a <b>${Math.round(r.out.soc * 100)} %</b> pack. Your ${Math.round(r.in.soc * 100)} % pack is charging in slot ${r.in.slot}. <small>SIMULATED</small>`, 'good');
    ctx.bus.emit('ev:session', { phase: 'swap', area: 'shaheen', swap: r });
    return r;
  }

  // ---------- interactables
  const dist2 = (x, z) => { const p = ctx.playerPos; return (p.x - x) ** 2 + (p.z - z) ** 2; };
  for (const b of all) {
    const isCar = b.fleet === 'car';
    ctx.addInteractable({
      id: `shaheen-${b.id}`, pos: { x: b.x, y: isCar ? 1.2 : 0.8, z: isCar ? CHG_Z - 0.6 : DOCK_Z - 0.4 }, r: isCar ? 2.8 : 1.6, modes: ['foot', 'vehicle'],
      label: () => {
        const st = b.rec.state;
        if (st === 'charging') return `Check ${isCar ? 'car' : 'e-scooty'} charging at ${b.id} — ${sessionCard(b.session).text}`;
        if (st === 'complete') return `Unplug at ${b.id} — charge complete`;
        if (st === 'reserved') return `${b.id} is reserved for ${b.rec.reservedFor || 'an app booking'}`;
        return isCar ? `Plug in an EV at ${b.id} (${b.kind.toUpperCase()} ${CHARGER_TYPES[b.type].kw} kW)` : `Dock and charge an e-scooty at ${b.id}`;
      },
      use: () => {
        const st = b.rec.state;
        if (st === 'charging') { const c = sessionCard(b.session); ctx.toast(`<b>${b.id}</b>: ${c.text} · ${c.kwh} kWh · PKR ${c.cost} · ${c.kw} kW <small>SIMULATED</small>`); return; }
        if (st === 'complete') { if (isCar) { if (b.player) endOn(b); else leaveCar(b); } else { endOn(b); if (b.slot !== null) scooters.hide(b.slot); b.slot = null; } ctx.toast(`${b.id}: unplugged. Thank you for charging at PSO Shaheen.`); return; }
        if (st === 'reserved') { ctx.toast(`${b.id} is held for an app booking.`); return; }
        if (!isCar) { dockScooter(b, 0.25 + rng() * 0.3); ctx.toast(`E-scooty docked at ${b.id}. ${sessionCard(b.session).text}. <small>SIMULATED</small>`, 'good'); return; }
        const pv = ctx.mode === 'vehicle' ? ctx.services.vehicles?.current?.() : null;
        if (pv && pv.position) {
          const tgt = new THREE.Vector3(pv.position.x, 0.85, pv.position.z).lerp(new THREE.Vector3(b.x, 0.85, CHG_Z), 0.35);
          startOn(b, { soc: 0.35, plate: 'Your car', player: true }); kit.setPlug(b.rec, tgt, new THREE.Vector3(pv.position.x - b.x, 0, pv.position.z - CHG_Z).normalize());
          ctx.toast(`Plugged in at ${b.id}. ${sessionCard(b.session).text}. <small>SIMULATED</small>`, 'good');
        } else { arriveCar(b, { who: 'Walk-up demo' }); ctx.toast(`A customer's EV is pulling into ${b.id} — watch the plug go in.`); }
      },
    });
  }
  const it = (id, pos, r, label, use) => ctx.addInteractable({ id, pos, r, label, use, modes: ['foot'] });
  it('shaheen-swap', { x: CAB.x0 - 0.6, y: 1.2, z: (CAB.z0 + CAB.z1) / 2 }, 1.8, 'Swap an e-scooty battery', () => doSwap());
  it('shaheen-help', { x: HELP.x, y: 1.2, z: HELP.z }, 1.8, 'Press the help button', help);
  it('shaheen-help-lounge', { x: 54.4, y: 1.4, z: -19.6 }, 1.6, 'Press the help button', help);
  it('shaheen-checkin', { x: ck.x, y: 1.4, z: ck.z - 0.6 }, 2.2, 'Check in at PSO Shaheen', () => { checkin({ plate: 'Walk-in', optedIn: false }); ctx.toast('Checked in. A woman attendant will guide you to the Shaheen island.', 'good'); });
  it('shaheen-reserve', { x: 60.6, y: 1.5, z: -22.05 }, 2.0, () => 'Reserve an e-scooty charger (PSO app)', () => {
    const r = api.reserve({ kind: 'scooter', who: 'You (app)' }) || api.reserve({ kind: 'ac', who: 'You (app)' });
    if (!r) { ctx.toast('All Shaheen chargers are busy right now; the app will notify you when one frees up.', 'warn'); return; }
    ctx.toast(`Reserved ${r.bay}: <b>${r.card().text}</b> <small>SIMULATED</small>`, 'good');
  });
  it('shaheen-counter', ctrFront, 1.9, 'Order coffee or juice at the VIBE counter', () => {
    const menu = [['Rose latte', 450, 120], ['Karak chai', 180, 90], ['Fresh orange juice', 380, 100], ['Mango smoothie', 420, 120]];
    const [name, price, prep] = menu[Math.floor(rng() * menu.length)];
    const orders = ctx.services.orders;
    if (!orders) { ctx.toast('The VIBE till is starting up — try again in a moment.', 'warn'); return; }
    const o = orders.create({ channel: 'counter', items: [{ name, price, prep }], customer: 'Shaheen lounge guest' });
    orders.pay(o.id, 'DIGICASH');
    ctx.toast(`VIBE order <b>${o.id}</b>: ${name} · PKR ${price} (SIMULATED) — ready in about ${Math.ceil(o.eta / 60)} min at the Shaheen counter.`, 'good');
  });
  it('shaheen-lockers', { x: 55.0, y: 1.2, z: -21.7 }, 1.6, 'Use a phone-charging locker', () => ctx.toast(`Locker ${1 + Math.floor(rng() * 16)} is charging your phone. Your PIN is in the PSO app. <small>SIMULATED</small>`, 'good'));
  it('shaheen-mothers', { x: 61.0, y: 1.2, z: -20.0 }, 1.6, "Mothers' & baby room", () => ctx.toast("Mothers' & baby room: private, lockable, with a changing table, nursing chair and sink. Cleaned every hour.", 'good'));
  it('shaheen-wifi', { x: 60.1, y: 1.6, z: -22.2 }, 1.8, 'Connect to the lounge Wi-Fi', () => ctx.toast('Connected to <b>PSO-Shaheen-Guest</b> (free, women\'s lounge).', 'good'));
  it('shaheen-books', { x: 54.9, y: 1.2, z: -16.75 }, 1.5, 'Pick a book from the reading corner', () => ctx.toast('You pick up a collection of Sindhi poetry. Take it with you — please return it on your next visit.'));

  // ---------- insight, areas
  ctx.addInsight('shaheen', { x: 58.0, y: 3.0, z: L.z0 - 1.4 }, { stat: `${capstone.survey.female} % of respondents were female (report §${capstone.survey.section})` });
  ctx.addArea('shaheen-lounge', 'PSO Shaheen women\'s lounge', L);
  ctx.addArea('shaheen', 'PSO Shaheen', ZONES.shaheen);

  // ---------- systems
  const SIM = TIME_SCALE;
  let spawnT = 30 + rng() * 20, look = new THREE.Vector3(), greet = 0;
  const lc = new THREE.Color();
  ctx.addSystem('shaheen', (dt, t) => {
    const n = U.uNight.value;
    canopyLight.intensity = n * 26; if (loungeLight) loungeLight.intensity = n * 8 + 1.5;
    kit.update(dt, t); cars.update(dt, t); scooters.update(dt, t);
    stepCabinet(cabinet, dt * SIM);
    for (let i = 0; i < 8; i++) { leds.setColorAt(i, lc.copy(LEDCOL[slotState(cabinet.slots[i])])); }
    leds.instanceColor.needsUpdate = true;
    for (const b of all) {
      if (!b.session) continue;
      if (b.rec.state === 'charging' && stepSession(b.session, dt * SIM)) {
        b.rec.state = 'complete'; if (b.slot !== null) (b.fleet === 'car' ? cars : scooters).setPort(b.slot, 'done');
        ctx.bus.emit('ev:session', { phase: 'complete', area: 'shaheen', session: snapshot(b.session) }); b.timer = 0;
      }
      if (b.rec.state === 'complete' && !b.player) {
        b.timer += dt;
        if (b.fleet === 'car' && b.timer > 25 && b.slot !== null) { leaveCar(b); }
        else if (b.fleet === 'scooter' && b.timer > 40 && unseen(b.x, SCOOTER_Z)) { const s = b.slot; endOn(b); if (s !== null) scooters.hide(s); b.slot = null; }
      }
    }
    // ambient arrivals (fewer in calm mode)
    spawnT -= dt;
    if (spawnT < 0) {
      spawnT = (ctx.settings.calm ? 90 : 45) + rng() * 40;
      const freeCar = all.filter((b) => b.fleet === 'car' && b.rec.state === 'free' && b.slot === null);
      const freeDock = all.filter((b) => b.fleet === 'scooter' && b.rec.state === 'free' && b.slot === null);
      if (freeDock.length && rng() < 0.5 && unseen(freeDock[0].x, SCOOTER_Z)) dockScooter(freeDock[0], 0.2 + rng() * 0.4);
      else if (freeCar.length) arriveCar(freeCar[Math.floor(rng() * freeCar.length)]);
    }
    // attendants: idle with a natural glance toward the player when near; a polite wave once
    for (const h of attendants) {
      if (h.busy) continue;
      const d = dist2(h.home.x, h.home.z);
      if (d < 36) { look.set(ctx.playerPos.x, 1.6, ctx.playerPos.z); h.lookAt(look); if (greet <= 0 && d < 16) { h.setAnim('wave'); greet = 40; setTimeout(() => { if (!h.busy) h.setAnim('idle'); }, 1800); } }
      else h.lookAt(null);
      h.update(dt);
    }
    greet -= dt;
    for (const g of guests) g.update(dt);
  }, { near: { x: 54, z: -26, r: 90 } });

  api.dispose = () => {
    kit.dispose?.(); cars.dispose(); scooters.dispose(); atlas.dispose(); checkScreen.dispose(); cabScreen.dispose(); loungeScreen.dispose();
    ledGeo.dispose(); ledMat.dispose(); for (const h of [...attendants, ...guests]) h.dispose?.();
    group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry?.dispose(); });
    ctx.scene.remove(group);
  };
  ctx.track?.(api);
  return api;
}

function texOf(mat, rep) { const o = {}; if (mat.map) { o.map = mat.map.clone(); o.map.repeat.set(rep[0], rep[1]); o.map.needsUpdate = true; } return o; }

/* ---------------- screen drawings ---------------- */
function drawCheckin(g, W, H, t, ctx, st, api) {
  g.fillStyle = '#fff7fa'; g.fillRect(0, 0, W, H);
  g.fillStyle = PINK; g.fillRect(0, 0, W, H * 0.16);
  drawFalcon(g, 14, H * 0.02, H * 0.2, H * 0.12, '#fff', '#E8C46A');
  text(g, 'PSO Shaheen check-in', H * 0.26, H * 0.08, { size: H * 0.06, weight: 800, align: 'left' });
  const fresh = ctx.time - st.t < 45;
  const hello = fresh && st.name ? `Welcome back, ${st.name}` : 'Welcome to PSO Shaheen';
  text(g, hello, W / 2, H * 0.25, { size: H * 0.065, weight: 800, color: NAVY, maxW: W * 0.94 });
  ur(g, 'خوش آمدید', W / 2, H * 0.34, { size: H * 0.05, color: PINK });
  text(g, fresh && st.plate ? `Vehicle ${st.plate} · a woman attendant will guide you` : 'A woman attendant will guide you to the island', W / 2, H * 0.42, { size: H * 0.036, weight: 600, color: '#333', maxW: W * 0.94 });
  // availability
  const fc = ctx.services.forecourt;
  const pts = fc?.points ? fc.points.filter((p) => p.kind === 'shaheen') : null;
  const freeFuel = pts ? pts.filter((p) => !p.busy).length : 4;
  const bays = api.bays || [];
  const ch = api.sessions ? api.sessions() : [];
  const busy = (id) => ch.some((s) => s.bay === id && s.state === 'charging');
  const rows = [['Fuelling points free', `${freeFuel} / ${pts ? pts.length : 4}`], ['AC chargers free', `${bays.filter((b) => b.kind === 'ac' && !busy(b.id)).length} / 2`],
    ['DC charger', busy('S3') ? 'in use' : 'free'], ['E-scooty docks free', `${bays.filter((b) => b.kind === 'scooter' && !busy(b.id)).length} / 3`]];
  rows.forEach(([k, v], i) => {
    const y = H * 0.52 + i * H * 0.075;
    g.fillStyle = i % 2 ? '#fff' : '#fde6ef'; g.fillRect(W * 0.05, y - H * 0.035, W * 0.9, H * 0.07);
    text(g, k, W * 0.08, y, { size: H * 0.038, weight: 600, color: '#333', align: 'left' });
    text(g, v, W * 0.92, y, { size: H * 0.042, weight: 800, color: NAVY, align: 'right' });
  });
  text(g, `${capstone.survey.female} % of survey respondents were women (report §${capstone.survey.section})`, W / 2, H * 0.86, { size: H * 0.032, weight: 700, color: PINK, maxW: W * 0.94 });
  text(g, 'Plate recognition in use, data kept 24 h, opt out in the app', W / 2, H * 0.93, { size: H * 0.028, weight: 600, color: '#666', maxW: W * 0.94 });
}

function drawCabinet(g, W, H, cab) {
  g.fillStyle = '#14080e'; g.fillRect(0, 0, W, H);
  text(g, 'Battery swap', 14, H * 0.13, { size: H * 0.11, weight: 800, align: 'left' });
  text(g, `swaps today: ${cab.swaps + 23}`, W - 14, H * 0.13, { size: H * 0.08, weight: 600, align: 'right', color: '#ffd0e0' });
  const n = cab.slots.length, cw = (W - 20) / 4, chh = H * 0.36;
  cab.slots.forEach((s, i) => {
    const c = i % 4, r = Math.floor(i / 4), x = 10 + c * cw, y = H * 0.24 + r * (chh + H * 0.02);
    const st = slotState(s);
    g.fillStyle = 'rgba(255,255,255,.06)'; rrect(g, x + 4, y, cw - 8, chh, 8); g.fill();
    const col = st === 'ready' ? '#22e06b' : st === 'charging' ? '#ff5c9a' : st === 'reserved' ? '#ffffff' : '#444';
    // battery glyph
    const bx = x + 12, by = y + chh * 0.22, bw = cw * 0.38, bh = chh * 0.56;
    g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(bx, by, bw, bh); g.fillStyle = col; g.fillRect(bx + bw / 2 - 6, by - 6, 12, 6);
    if (s.soc !== null) { const f = s.soc; g.fillRect(bx + 3, by + 3 + (bh - 6) * (1 - f), bw - 6, (bh - 6) * f); }
    text(g, `${s.no}`, x + cw * 0.62, y + chh * 0.28, { size: chh * 0.2, weight: 800, color: 'rgba(255,255,255,.55)' });
    text(g, s.soc === null ? 'empty' : `${Math.round(s.soc * 100)}%`, x + cw * 0.68, y + chh * 0.55, { size: chh * 0.24, weight: 800, color: col });
    const sub = st === 'charging' ? `${slotMinutes(cab, s)} min` : st;
    text(g, sub, x + cw * 0.68, y + chh * 0.8, { size: chh * 0.16, weight: 600, color: 'rgba(255,255,255,.7)' });
  });
  simTag(g, W, H);
}

function drawLoungeCard(g, W, H, api, lastRes) {
  g.fillStyle = '#fff8fb'; g.fillRect(0, 0, W, H);
  g.fillStyle = NAVY; g.fillRect(0, 0, W, H * 0.15);
  text(g, 'PSO Shaheen · your charging', 16, H * 0.075, { size: H * 0.07, weight: 800, align: 'left' });
  icon(g, 'wifi', W - 30, H * 0.085, H * 0.09, '#ffd0e0');
  const r = lastRes.r; const c = r ? (r.card ? r.card() : sessionCard(r.session, 'scooter')) : null;
  if (c) {
    rrect(g, 16, H * 0.2, W - 32, H * 0.42, 16); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = PINK; g.lineWidth = 3; g.stroke();
    icon(g, r.kind === 'scooter' ? 'scooter' : 'car', 70, H * 0.37, H * 0.2, PINK);
    const line = c.text.charAt(0).toUpperCase() + c.text.slice(1);
    text(g, line, 130, H * 0.31, { size: H * 0.065, weight: 800, color: NAVY, align: 'left', maxW: W - 160 });
    text(g, `${r.who || 'App booking'} · dock ${r.bay}${c.kwh ? ` · ${c.kwh} kWh · PKR ${c.cost}` : ''}`, 130, H * 0.41, { size: H * 0.042, weight: 600, color: '#555', align: 'left', maxW: W - 160 });
    const bx = 130, by = H * 0.48, bw = W - 170, bh = H * 0.06;
    g.fillStyle = '#f3d5e1'; rrect(g, bx, by, bw, bh, bh / 2); g.fill();
    g.fillStyle = PINK; rrect(g, bx, by, Math.max(bh, bw * c.pct / 100), bh, bh / 2); g.fill();
  }
  const ss = api.sessions();
  const ids = ['S1', 'S2', 'S3', 'D1', 'D2', 'D3'];
  ids.forEach((id, i) => {
    const s = ss.find((x) => x.bay === id && x.state !== 'stopped');
    const x = 16 + (i % 3) * ((W - 32) / 3), y = H * 0.68 + Math.floor(i / 3) * H * 0.1;
    const col = !s ? '#22a05a' : s.state === 'complete' ? '#1b7f4a' : PINK;
    g.fillStyle = col; g.beginPath(); g.arc(x + 10, y, 7, 0, 7); g.fill();
    text(g, `${id}  ${!s ? 'free' : s.state === 'complete' ? 'ready' : Math.round(s.soc * 100) + ' %'}`, x + 24, y, { size: H * 0.045, weight: 700, color: '#333', align: 'left' });
  });
  text(g, 'Reserve a charger in the PSO app · Wi-Fi: PSO-Shaheen-Guest', 16, H * 0.92, { size: H * 0.038, weight: 600, color: '#666', align: 'left' });
  simTag(g, W, H);
}
