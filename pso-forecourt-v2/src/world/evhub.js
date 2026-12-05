// PSO EV HUB (WS7, Rec. f). Owner C6.
// A solar carport (real PV module grid, inverters on a wall, cable tray) over four
// "Electro" DC fast chargers and four AC posts, animated cables with plugs, a live
// SIMULATED session screen per charger (src/sim/charging.js), green EV bays, the AC
// lounge with Wi-Fi and a VIBE coffee bar (the survey's top EV wishes), a big
// "PSO EV network" map of the 9 Karachi–Peshawar stations, and parked EVs charging.
import * as THREE from 'three';
import { materials, std, emissive, BRAND, U } from '../engine/materials.js';
import { ZONES, ROUTES } from '../site/plan.js';
import { EV, evArrival, evDeparture } from './ev/layout.js';
import { buildCanopy } from './forecourt/canopy.js';
import { createBatcher, createAtlas, T, boxG, boxAt, rboxG, cylG, rodBetween, groundRect, nightGlow, text, ur, sd, rrect, icon, simTag, terrazzo } from './ev/kit.js';
import { createChargerKit, drawElectro } from './ev/chargers.js';
import { createFleet } from './ev/fleet.js';
import { buildPavilion, interiorMats, sofa, armchair, table, plant, counter } from './ev/furniture.js';
import { drawLogo } from '../ui/brandassets.js';
import { createSession, stepSession, stopSession, sessionCard, snapshot, TIME_SCALE, CHARGER_TYPES } from '../sim/charging.js';
import { makePlate } from '../sim/plates.js';
import capstone from '../data/capstone.json';

// every position comes from src/site/plan.js through the pure layout module
const LY = EV;
const EVL = ZONES.evLounge;
const BAY_Z0 = LY.bayZ0, BAY_Z1 = LY.bayZ1, CHG_Z = LY.chgZ, CAR_Z = LY.carZ;
const BAYS = LY.bays.map((b) => ({ ...b }));

const MAP = LY.map;
const ROUTES_TOEV_END = ROUTES.toEV[ROUTES.toEV.length - 1];
const GREEN = '#1FA84E';

export async function installEVHub(ctx) {
  const M = materials();
  const rng = ctx.rng('evhub');
  const group = new THREE.Group(); group.name = 'evhub'; ctx.scene.add(group);
  const B = createBatcher();
  const glow = [];
  const em = {
    bay: std({ ...texOf(M.concrete, [0.6, 0.6]), color: 0x2fae5f, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1 }),
    resin: std({ ...texOf(M.concrete, [1.5, 1.5]), color: 0x6f7a76, roughness: 0.9 }),
    trafo: std({ color: 0x5f6e66, roughness: 0.55, metalness: 0.4 }),
    mesh: new THREE.MeshStandardMaterial({ color: 0x9aa2a8, metalness: 0.8, roughness: 0.4, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
    leaf: std({ color: 0x3f7a3a, roughness: 0.8, flatShading: true }),
    wood: std({ ...texOf(M.wood, [1, 1]), color: 0xb98a5e, roughness: 0.55 }),
    pendant: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xffd9a8, emissiveIntensity: 0.4, roughness: 0.4 }),
    ledG: new THREE.MeshStandardMaterial({ color: 0x062010, emissive: 0x22e06b, emissiveIntensity: 1.6 }),
    line: std({ color: 0xeeeeea, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
    strip: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xf4fbff, emissiveIntensity: 0.3 }),
    galv: std({ color: 0xb9bec2, roughness: 0.45, metalness: 0.9 }),
    backsheet: std({ color: 0xd9dcdf, roughness: 0.8 }),
    alu: std({ color: 0xc8ccd0, roughness: 0.3, metalness: 1 }),
  };
  for (const [k, m] of Object.entries(em)) m.name = `ev-${k}`;
  glow.push([em.strip, 0.25, 1.7], [em.pendant, 0.4, 2.2]);

  // ---------- atlas
  const atlas = createAtlas(2080, 2048, 'ev-signs');
  const R = {};
  R.electro = atlas.add(512, 168, (g, W, H) => drawElectro(g, W, H));
  R.header = atlas.add(1536, 180, (g, W, H) => {
    g.fillStyle = BRAND.psoBlue; g.fillRect(0, 0, W, H); g.fillStyle = GREEN; g.fillRect(0, H - 14, W, 14);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(H * 0.5, H * 0.46, H * 0.4, 0, 7); g.fill(); drawLogo(g, 'roundel', H * 0.14, H * 0.1, H * 0.72, H * 0.72);
    text(g, 'PSO EV hub · Electro fast charging · solar powered', H * 1.05, H * 0.36, { size: 62, weight: 800, align: 'left', maxW: W - H * 1.2 });
    ur(g, 'برقی گاڑی چارجنگ', H * 1.05, H * 0.74, { size: 44, align: 'left', rtl: false, color: '#d8ffe6' });
    sd(g, 'بجلي گاڏي چارجنگ', W - 30, H * 0.74, { size: 42, align: 'right', color: '#d8ffe6' });
  });
  R.lounge = atlas.add(1024, 200, (g, W, H) => {
    g.fillStyle = '#0e2a1a'; g.fillRect(0, 0, W, H); g.fillStyle = GREEN; g.fillRect(0, H - 12, W, 12);
    icon(g, 'bolt', 80, H / 2 - 6, 120, BRAND.psoYellow);
    text(g, 'EV Lounge', 160, 60, { size: 64, weight: 800, align: 'left' });
    text(g, 'air-conditioned · free Wi-Fi · coffee bar', 162, 120, { size: 32, weight: 600, align: 'left', color: '#bff5d2' });
    ur(g, 'ای وی لاؤنج', W - 28, 70, { size: 40, align: 'right' }); sd(g, 'اي وي لائونج', W - 28, 150, { size: 34, align: 'right' });
  });
  R.menu = atlas.add(768, 512, (g, W, H) => {
    g.fillStyle = '#0E0E10'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; rrect(g, 24, 22, 220, 120, 14); g.fill(); drawLogo(g, 'vibe', 34, 30, 200, 104);
    text(g, 'Coffee bar', 270, 62, { size: 50, weight: 800, align: 'left' }); text(g, 'while you charge', 270, 112, { size: 30, weight: 600, color: '#bff5d2', align: 'left' });
    [['Espresso', 350], ['Flat white', 450], ['Karak chai', 180], ['Chicken tikka wrap', 590], ['Brownie', 300]].forEach(([n, p], i) => { const y = 190 + i * 50; text(g, n, 40, y, { size: 32, weight: 600, align: 'left' }); text(g, `PKR ${p}`, W - 40, y, { size: 32, weight: 800, align: 'right', color: '#FFD520' }); });
    text(g, 'prices SIMULATED · orders go to VIBE', W / 2, H - 22, { size: 20, weight: 600, color: 'rgba(255,255,255,.6)' });
  });
  R.wifi = atlas.add(512, 200, (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); icon(g, 'wifi', 80, 96, 110, GREEN);
    text(g, 'Free Wi-Fi', 160, 70, { size: 48, weight: 800, color: '#0e2a1a', align: 'left' }); text(g, 'PSO-EV-Lounge', 160, 120, { size: 30, weight: 600, color: '#555', align: 'left' });
    ur(g, 'مفت وائی فائی', W - 24, 168, { size: 28, color: GREEN, align: 'right' });
  });
  R.hv = atlas.add(256, 160, (g, W, H) => { g.fillStyle = '#FFD520'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.beginPath(); g.moveTo(W / 2, 14); g.lineTo(W / 2 + 50, 96); g.lineTo(W / 2 - 50, 96); g.closePath(); g.fill(); icon(g, 'bolt', W / 2, 66, 50, '#FFD520'); text(g, 'DC HIGH VOLTAGE', W / 2, 124, { size: 22, weight: 800, color: '#111' }); ur(g, 'خطرہ', W / 2, 148, { size: 18, color: '#111' }); });
  for (let i = 1; i <= 4; i++) R[`inv${i}`] = atlas.add(256, 80, (g, W, H) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, W, H); text(g, `PV INVERTER ${i}`, W / 2, 28, { size: 26, weight: 800, color: '#333' }); text(g, '12 kW · 3-phase', W / 2, 58, { size: 20, weight: 600, color: '#666' }); });
  R.laneEV = atlas.add(256, 512, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(W / 2, 12); g.lineTo(W * 0.86, 150); g.lineTo(W * 0.62, 150); g.lineTo(W * 0.62, 250); g.lineTo(W * 0.38, 250); g.lineTo(W * 0.38, 150); g.lineTo(W * 0.14, 150); g.closePath(); g.fill(); text(g, 'EV', W / 2, 330, { size: 96, weight: 800, color: 'rgba(255,255,255,.92)' }); text(g, 'ONLY', W / 2, 440, { size: 80, weight: 800, color: 'rgba(255,255,255,.92)' }); });
  R.bess = atlas.add(384, 120, (g, W, H) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, W, H); icon(g, 'bolt', 50, H / 2, 70, '#1FA84E'); text(g, 'BATTERY STORAGE', 100, 42, { size: 30, weight: 800, color: '#222', align: 'left' }); text(g, '500 kWh · peak shaving', 100, 84, { size: 24, weight: 600, color: '#666', align: 'left' }); });
  BAYS.forEach((b, i) => { R[`bay${i}`] = atlas.add(256, 384, (g, W, H) => { g.clearRect(0, 0, W, H); icon(g, b.kind === 'dc' ? 'bolt' : 'plug', W / 2, 100, 150, '#fff'); text(g, b.kind.toUpperCase(), W / 2, 225, { size: 70, weight: 800 }); text(g, b.id, W / 2, 318, { size: 72, weight: 800 }); }); });
  const AM = atlas.materials(); glow.push([AM.lit, 0.22, 0.42]);
  const sign = (r, w, h, x, y, z, yaw = 0, mat = AM.lit) => B.add(atlas.quad(r, w, h), mat, T(x, y, z, yaw));

  // ---------- bays, kerb island, chargers
  const kit = createChargerKit(ctx, { B, M, group, name: 'ev-chg', atlasRegion: { quad: (w, h) => atlas.quad(R.electro, w, h) }, atlasMat: AM.lit });
  const K = LY.kerb;
  B.add(boxAt(K.x0, 0, K.z0, K.x1, 0.15, K.z1, 1), M.kerb);
  B.add(boxAt(K.x0 - 0.02, 0.15, K.z0 - 0.02, K.x1 + 0.02, 0.16, K.z0 + 0.12), em.line);
  B.add(boxAt(K.x0 + 0.1, 0.15, K.z0 + 0.15, K.x1 - 0.1, 0.152, K.z1 - 0.1), em.resin);    // anti-slip resin top
  ctx.groundFns.push((x, z) => (x > K.x0 && x < K.x1 && z > K.z0 && z < K.z1 ? 0.15 : undefined));
  // buried cable duct covers along the kerb (one per charger) + a duct-run trench cover to the power room
  for (const [i, b] of BAYS.entries()) {
    B.add(groundRect(b.x - 1.35, BAY_Z0, b.x + 1.35, BAY_Z1 - 0.1, 0.006), em.bay);
    for (const dx of [-1.5, 1.4]) B.add(groundRect(b.x + dx, BAY_Z0, b.x + dx + 0.1, BAY_Z1, 0.008), em.line);
    B.add(atlas.quad(R[`bay${i}`], 1.4, 2.1), AM.decal, T(b.x, 0.012, CAR_Z - 0.4, Math.PI, -Math.PI / 2));
    B.add(rboxG(1.6, 0.12, 0.18, 0.05), M.rubber, T(b.x, 0.06, BAY_Z1 - 0.45));
    for (const dx of [-1.15, 1.15]) { const bz = BAY_Z1 + 0.25; B.add(cylG(0.09, 0.09, 0.95, 14), M.psoGreen, T(b.x + dx, 0.62, bz)); B.add(cylG(0.095, 0.095, 0.08, 14), M.psoYellow, T(b.x + dx, 0.9, bz)); ctx.colliders.addCircle(b.x + dx, bz, 0.12, { tag: 'bollard' }); }
    B.add(boxAt(b.x - 0.35, 0.15, CHG_Z + 0.5, b.x + 0.35, 0.165, K.z1 - 0.05), M.steel); // chequer-plate duct cover
    const T0 = CHARGER_TYPES[b.type];
    b.rec = b.kind === 'dc' ? kit.addDC({ id: b.id, x: b.x, z: CHG_Z, yaw: Math.PI, label: b.id, kw: T0.kw, connector: T0.connector, tariff: T0.tariff, rng })
      : kit.addAC({ id: b.id, x: b.x, z: CHG_Z, yaw: Math.PI, title: 'Electro AC', label: b.id, kw: T0.kw, connector: T0.connector, tariff: T0.tariff, rng });
    ctx.colliders.addCircle(b.x, CHG_Z, b.rec.colliderR, { y1: 2.9, tag: 'charger' });
    if (b.kind === 'dc') sign(R.hv, 0.25, 0.16, b.x - 0.08, 0.62, CHG_Z - 0.226, Math.PI);
  }
  // lane: edge line at the bay mouths, EV-only text + arrows (westbound)
  B.add(groundRect(K.x0, BAY_Z0 - 0.12, K.x1, BAY_Z0, 0.008), em.line);
  for (const x of [BAYS[1].x, BAYS[5].x]) B.add(atlas.quad(R.laneEV, 1.5, 3.0), AM.decal, T(x, 0.012, LY.laneZ, Math.PI / 2, -Math.PI / 2));
  kit.finish();
  await ctx.yield();

  // ---------- canopy: the main-canopy family (white coffers, PSO LED rings, dark tree columns, PV roof, green LED border)
  const canopy = buildCanopy(ctx, group, LY.canopy, LY.trees, { name: 'evCanopy', fasciaText: 'PSO Electro', branchSpread: 0.6, lights: true, solar: true, ledBorder: true, ledPalette: 'pso' });
  const pvModules = canopy.solar?.count || Math.round((LY.canopy.x1 - LY.canopy.x0 - 1.2) * (LY.canopy.z1 - LY.canopy.z0 - 1.2) / 1.85 / 1.04 * 0.85);
  // cable tray hung under the soffit along the charger line, with drops to each DC unit
  const trayY = LY.canopy.soffit - 0.9, trayZ = CHG_Z + 0.55;
  const tray = (xa, xb, z, y) => { B.add(boxAt(xa, y, z - 0.2, xb, y + 0.02, z + 0.2), em.galv); B.add(boxAt(xa, y, z - 0.2, xb, y + 0.1, z - 0.18), em.galv); B.add(boxAt(xa, y, z + 0.18, xb, y + 0.1, z + 0.2), em.galv); for (const dz of [-0.1, 0, 0.1]) B.add(rodBetween([xa, y + 0.045, z + dz], [xb, y + 0.045, z + dz], 0.025, 6), M.rubber); };
  tray(K.x0 + 0.4, K.x1 - 0.4, trayZ, trayY);
  for (let x = K.x0 + 1.5; x < K.x1 - 0.4; x += 3) for (const dz of [-0.2, 0.2]) B.add(rodBetween([x, trayY, trayZ + dz], [x, LY.canopy.soffit, trayZ + dz], 0.008, 4), M.steel);
  for (const b of BAYS) if (b.kind === 'dc') B.add(rodBetween([b.x + 0.32, trayY, trayZ], [b.x + 0.32, 2.1, CHG_Z + 0.05], 0.03, 6), M.rubber);
  await ctx.yield();

  // ---------- power room (inverters, DC power cabinets, LV panel); its open face looks north
  const IW = LY.power;
  B.add(boxAt(IW.x0, 0, IW.z0, IW.x1, IW.h, IW.z1, 1.5), M.plaster);
  B.add(boxAt(IW.x0 - 0.1, IW.h, IW.z0 - 0.1, IW.x1 + 0.1, IW.h + 0.25, IW.z1 + 0.1), M.psoGreen);
  B.add(boxAt(IW.x0 - 0.12, 0, IW.z0 - 0.12, IW.x1 + 0.12, 0.25, IW.z1 + 0.12), M.concrete);
  ctx.colliders.addBox(IW.x0, IW.z0, IW.x1, IW.z1, { y1: IW.h, tag: 'power-room' });
  for (let i = 0; i < 4; i++) {
    const x = IW.x0 + 0.9 + i * 1.2;
    B.add(rboxG(0.62, 0.82, 0.24, 0.04), M.white, T(x, 1.75, IW.z0 - 0.13));
    B.add(boxG(0.16, 0.08, 0.01), em.ledG, T(x - 0.15, 1.95, IW.z0 - 0.255));
    sign(R[`inv${i + 1}`], 0.5, 0.16, x, 1.5, IW.z0 - 0.252, Math.PI);
    B.add(rboxG(0.22, 0.3, 0.14, 0.03), M.steel, T(x, 0.9, IW.z0 - 0.08));
    B.add(rodBetween([x, 2.16, IW.z0 - 0.1], [x, IW.h - 0.4, IW.z0 - 0.1], 0.025, 6), em.galv);
    B.add(rodBetween([x, 1.34, IW.z0 - 0.08], [x, 1.05, IW.z0 - 0.08], 0.02, 6), em.galv);
  }
  B.add(boxAt(IW.x0 + 0.5, IW.h - 0.42, IW.z0 - 0.3, IW.x0 + 5.0, IW.h - 0.38, IW.z0 - 0.02), em.galv);
  const LV = IW.x1 - 1.6;
  B.add(boxAt(LV - 0.6, 0.25, IW.z0 - 0.3, LV + 0.6, 1.9, IW.z0), M.steel);                 // AC combiner / meter panel
  sign(R.hv, 0.4, 0.25, LV, 1.5, IW.z0 - 0.305, Math.PI);
  B.add(boxAt(IW.x1 - 0.7, 0, IW.z0 - 0.04, IW.x1 - 0.1, 2.2, IW.z0), M.darkPanel);        // service door
  for (let k = 0; k < 4; k++) B.add(boxAt(IW.x1 - 0.66, 0.4 + k * 0.45, IW.z0 - 0.05, IW.x1 - 0.14, 0.43 + k * 0.45, IW.z0 - 0.04), em.galv); // louvres
  const solar = { kw: 0, today: 160 + rng() * 40 };
  const solarScreen = ctx.screens.create({ id: 'ev-solar', w: 1.2, h: 0.68, px: 384, hz: 1, emissive: 1.1, draw: (g, W, H) => drawSolar(g, W, H, solar, pvModules) });
  solarScreen.mesh.position.set(LV, 2.45, IW.z0 - 0.02); solarScreen.mesh.rotation.y = Math.PI; group.add(solarScreen.mesh);
  // transformer + battery storage pad behind a mesh fence
  const TR = LY.transformer;
  B.add(boxAt(TR.x0, 0, TR.z0, TR.x1, 0.2, TR.z1), M.concrete);
  B.add(rboxG(1.4, 1.7, 1.2, 0.04), em.trafo, T(TR.x0 + 1.0, 0.2 + 0.85, (TR.z0 + TR.z1) / 2));
  for (let k = 0; k < 7; k++) for (const fx of [TR.x0 + 0.18, TR.x0 + 1.82]) B.add(boxG(0.26, 1.2, 0.03), em.trafo, T(fx, 0.95, (TR.z0 + TR.z1) / 2 - 0.45 + k * 0.15)); // radiator fins
  B.add(rboxG(1.6, 2.1, 1.3, 0.04), M.white, T(TR.x1 - 1.0, 0.2 + 1.05, (TR.z0 + TR.z1) / 2));
  B.add(boxG(1.62, 0.12, 1.32), M.psoGreen, T(TR.x1 - 1.0, 1.9, (TR.z0 + TR.z1) / 2));
  sign(R.bess, 1.1, 0.34, TR.x1 - 1.0, 1.45, (TR.z0 + TR.z1) / 2 - 0.66, Math.PI);
  { // fence on the north face with a gate
    const fz = TR.z0 - 0.35;
    for (let x = TR.x0; x <= TR.x1 + 0.01; x += (TR.x1 - TR.x0) / 4) B.add(cylG(0.035, 0.035, 2.0, 8), em.galv, T(x, 1.0, fz));
    B.add(boxAt(TR.x0, 0.1, fz - 0.01, TR.x1, 1.95, fz + 0.01), em.mesh);
    B.add(rodBetween([TR.x0, 1.98, fz], [TR.x1, 1.98, fz], 0.025, 6), em.galv);
    sign(R.hv, 0.4, 0.25, (TR.x0 + TR.x1) / 2, 1.4, fz - 0.03, Math.PI);
    ctx.colliders.addBox(TR.x0, fz - 0.1, TR.x1, TR.z1, { y1: 2, tag: 'transformer' });
  }
  ctx.colliders.addBox(TR.x0, TR.z0, TR.x1, TR.z1, { y1: 2.2, tag: 'bess' });

  // ---------- PSO EV network map totem (faces north, toward the chargers and the lane)
  B.add(boxAt(MAP.x - MAP.w / 2 - 0.15, MAP.y - MAP.h / 2 - 0.15, MAP.z - 0.15, MAP.x + MAP.w / 2 + 0.15, MAP.y + MAP.h / 2 + 0.15, MAP.z + 0.2), M.darkPanel);
  B.add(boxAt(MAP.x - MAP.w / 2 - 0.15, MAP.y + MAP.h / 2 + 0.15, MAP.z - 0.17, MAP.x + MAP.w / 2 + 0.15, MAP.y + MAP.h / 2 + 0.25, MAP.z + 0.22), M.psoGreen);
  const legX = MAP.w / 2 - 0.4;
  for (const dx of [-legX, legX]) { B.add(boxAt(MAP.x + dx - 0.15, 0, MAP.z - 0.1, MAP.x + dx + 0.15, MAP.y - MAP.h / 2, MAP.z + 0.15), M.gunmetal); ctx.colliders.addBox(MAP.x + dx - 0.2, MAP.z - 0.15, MAP.x + dx + 0.2, MAP.z + 0.2, { tag: 'map-leg' }); }
  B.add(boxAt(MAP.x - MAP.w / 2 - 0.2, 0, MAP.z - 0.6, MAP.x + MAP.w / 2 + 0.2, 0.45, MAP.z + 0.7), M.concrete);
  for (let x = MAP.x - MAP.w / 2 + 0.2; x < MAP.x + MAP.w / 2; x += 0.6) B.add(new THREE.IcosahedronGeometry(0.3, 0), em.leaf, T(x, 0.58, MAP.z + 0.35, rng() * 6, 0, 0, 1, 0.7 + rng() * 0.4, 1));
  ctx.colliders.addBox(MAP.x - MAP.w / 2 - 0.2, MAP.z - 0.6, MAP.x + MAP.w / 2 + 0.2, MAP.z + 0.7, { y1: 0.45, tag: 'map-planter' });
  sign(R.header, MAP.w, MAP.w * 0.1172, MAP.x, MAP.y, MAP.z + 0.205, 0);
  const mapScreen = ctx.screens.create({ id: 'ev-network-map', w: MAP.w, h: MAP.h, px: 1024, hz: 2, emissive: 1.2, maxDist: 110, draw: (g, W, H, t) => drawNetworkMap(g, W, H, t) });
  mapScreen.mesh.position.set(MAP.x, MAP.y, MAP.z - 0.16); mapScreen.mesh.rotation.y = Math.PI; group.add(mapScreen.mesh);
  // pedestrian apron between the charger kerb and the lounge: benches and planters
  B.add(boxAt(LY.zone.x0 + 2.2, 0, K.z1, LY.zone.x1 - 0.3, 0.02, EVL.z0, 1), M.pavers);
  for (const x of [BAYS[0].x + 1.5, BAYS[2].x + 1.5]) {
    const bz = K.z1 + 1.2;
    B.add(boxAt(x - 0.9, 0.42, bz - 0.22, x + 0.9, 0.47, bz + 0.22), em.wood); for (const dx of [-0.7, 0.7]) B.add(boxAt(x + dx - 0.05, 0, bz - 0.2, x + dx + 0.05, 0.42, bz + 0.2), M.gunmetal);
    ctx.colliders.addBox(x - 0.9, bz - 0.22, x + 0.9, bz + 0.22, { y1: 0.5, tag: 'bench' });
  }

  // ---------- EV lounge (8 x 8 m, ZONES.evLounge)
  const X0 = EVL.x0, X1 = EVL.x1, Z0 = EVL.z0, Z1 = EVL.z1;
  const I = interiorMats(ctx, 'ev-lounge');
  const tz = terrazzo('terrazzo-ev', [214, 220, 218], [[40, 60, 56], [0, 150, 80], [240, 240, 236], [150, 156, 160], [230, 200, 60]]);
  const tzRep = (t) => { const c = t.clone(); c.repeat.set(1, 1); c.needsUpdate = true; return c; };
  const lm = { floor: I.mk('floor', { map: tzRep(tz.map), normalMap: tzRep(tz.normalMap), roughnessMap: tzRep(tz.roughnessMap), color: 0xffffff, roughness: 1, envMapIntensity: 1.3 }, 0.14), roof: M.white, fascia: M.psoGreen, frame: M.gunmetal, glass: M.glass, frosted: M.frosted, light: emissive(0xf3f7ff, 0.6) };
  lm.light.name = 'ev-ceiling'; glow.push([lm.light, 0.7, 1.6]);
  buildPavilion(ctx, B, { x0: X0, x1: X1, z0: Z0, z1: Z1, h: 3.6, frost: false, tag: 'ev-lounge', mats: lm,
    doors: [{ side: 'w', a: LY.loungeDoors.w[0], b: LY.loungeDoors.w[1] }, { side: 'n', a: LY.loungeDoors.n[0], b: LY.loungeDoors.n[1] }] });
  sign(R.lounge, 4.2, 0.82, (X0 + X1) / 2, 4.4, Z0 - 0.82, Math.PI);
  const fm = {
    fabric: I.mk('fabric', { color: 0x3c5a50, roughness: 0.95 }), cushion: I.mk('cushion', { color: 0xdfe6e1, roughness: 0.95 }), accent: I.mk('accent', { color: 0xffd520, roughness: 0.9 }),
    metal: M.steel, top: I.mk('top', { color: 0xf2f2ee, roughness: 0.25 }), pot: I.mk('pot', { color: 0x2b2f33, roughness: 0.6 }), soil: M.soil,
    leaf: I.mk('leaf', { color: 0x3f7a3a, roughness: 0.8, flatShading: true }, 0.12), stem: I.mk('stem', { color: 0x5a4632 }),
    front: I.mk('front', { ...texOf(M.wood, [1, 1]), color: 0x4a3a30, roughness: 0.45 }), glow: emissive(0x22e06b, 1.4),
    oak: I.mk('oak', { ...texOf(M.wood, [1, 1]), color: 0xc9a47e, roughness: 0.5 }), rug: I.mk('rug', { color: 0x5d6b66, roughness: 1 }),
  };
  const Y0 = 0.06;
  // coffee bar on the east wall
  const CZ = Z0 + 3.4;
  const ctr = counter(B, fm, X1 - 1.6, CZ, -Math.PI / 2, { len: 2.6, y: Y0 });
  B.add(boxAt(X1 - 0.65, Y0, CZ - 1.6, X1 - 0.05, Y0 + 0.9, CZ + 1.6), fm.front); B.add(boxAt(X1 - 0.7, Y0 + 0.9, CZ - 1.65, X1 - 0.02, Y0 + 0.95, CZ + 1.65), fm.top);
  B.add(rboxG(0.5, 0.5, 0.45, 0.05), M.steel, T(X1 - 0.35, Y0 + 1.2, CZ - 0.6)); B.add(rboxG(0.3, 0.4, 0.3, 0.04), M.chrome, T(X1 - 0.35, Y0 + 1.15, CZ + 0.6));
  B.add(cylG(0.08, 0.1, 0.36, 14), M.black, T(X1 - 0.35, Y0 + 1.13, CZ + 0.05));
  for (const dz of [-1.2, -1.0, -0.8]) B.add(cylG(0.045, 0.035, 0.1, 10), fm.top, T(X1 - 0.5, Y0 + 1.0, CZ + dz));
  sign(R.menu, 1.65, 1.1, X1 - 0.07, 2.45, CZ, -Math.PI / 2);
  // pendant lamps over the bar
  for (const dz of [-0.8, 0, 0.8]) { B.add(rodBetween([X1 - 1.6, 3.6, CZ + dz], [X1 - 1.6, 2.6, CZ + dz], 0.006, 4), M.black); B.add(cylG(0.06, 0.16, 0.2, 14), em.pendant, T(X1 - 1.6, 2.5, CZ + dz)); }
  ctx.colliders.addBox(X1 - 2.0, CZ - 1.4, X1, CZ + 1.4, { y1: 1.1, tag: 'counter' });
  for (const dz of [-0.9, 0, 0.9]) { B.add(cylG(0.19, 0.19, 0.05, 16), fm.fabric, T(X1 - 2.35, Y0 + 0.75, CZ + dz)); B.add(cylG(0.03, 0.03, 0.72, 8), M.steel, T(X1 - 2.35, Y0 + 0.36, CZ + dz)); B.add(cylG(0.2, 0.22, 0.02, 14), M.steel, T(X1 - 2.35, Y0 + 0.01, CZ + dz)); }
  // lounge seating on a rug (south half)
  const SOFA = { x: (X0 + X1) / 2 - 0.6, z: Z1 - 0.75 };
  B.add(boxAt(SOFA.x - 2.0, Y0, Z1 - 3.4, SOFA.x + 2.0, Y0 + 0.012, Z1 - 0.3), fm.rug);
  sofa(B, fm, SOFA.x, SOFA.z, Math.PI, 2.2); armchair(B, fm, SOFA.x - 1.7, SOFA.z - 1.5, Math.PI / 2); armchair(B, fm, SOFA.x + 1.7, SOFA.z - 1.5, -Math.PI / 2);
  table(B, fm, SOFA.x, SOFA.z - 1.5, { r: 0.5 });
  ctx.colliders.addBox(SOFA.x - 1.1, SOFA.z - 0.45, SOFA.x + 1.1, SOFA.z + 0.45, { y1: 1, tag: 'sofa' });
  // workstation bench along the west wall (laptops + sockets), north of the sofa group
  const bz0 = LY.loungeDoors.w[1] + 0.3, bz1 = Z1 - 3.6;
  B.add(boxAt(X0 + 0.3, Y0 + 1.0, bz0, X0 + 0.95, Y0 + 1.05, bz1), fm.oak);
  for (const z of [bz0 + 0.3, bz1 - 0.3]) B.add(boxAt(X0 + 0.4, Y0, z - 0.04, X0 + 0.48, Y0 + 1.0, z + 0.04), M.steel);
  for (let z = bz0 + 0.55; z < bz1 - 0.3; z += 1.1) { B.add(boxG(0.3, 0.02, 0.4), M.darkPanel, T(X0 + 0.7, Y0 + 1.06, z)); B.add(boxG(0.02, 0.24, 0.38), M.darkPanel, T(X0 + 0.52, Y0 + 1.18, z, 0, 0, -0.25)); B.add(boxG(0.06, 0.04, 0.1), em.ledG, T(X0 + 0.34, Y0 + 1.07, z + 0.3)); B.add(cylG(0.2, 0.2, 0.05, 16), fm.fabric, T(X0 + 1.35, Y0 + 0.75, z)); B.add(cylG(0.03, 0.03, 0.72, 8), M.steel, T(X0 + 1.35, Y0 + 0.36, z)); }
  ctx.colliders.addBox(X0 + 0.1, bz0, X0 + 1.0, bz1, { y1: 1.1, tag: 'bench' });
  for (const [x, z] of [[X1 - 0.45, Z1 - 0.45], [X0 + 0.45, Z1 - 0.45], [X1 - 0.45, Z0 + 0.45], [X0 + 3.4, Z0 + 0.45]]) plant(B, fm, x, z, { s: 1.0, rng, y: Y0 });
  sign(R.wifi, 1.0, 0.39, X0 + 4.6, 2.7, Z0 + 0.06, 0);
  // session board inside (east part of the south wall, facing north)
  const BRD = { x: X1 - 1.4, z: Z1 - 0.15 };
  B.add(boxAt(BRD.x - 1.1, 1.0, BRD.z - 0.12, BRD.x + 1.1, 2.4, BRD.z + 0.05), M.white);
  const board = ctx.screens.create({ id: 'ev-lounge-board', w: 2.0, h: 1.2, px: 768, hz: 2, emissive: 1.0, draw: (g, W, H) => drawBoard(g, W, H, BAYS) });
  board.mesh.position.set(BRD.x, 1.7, BRD.z - 0.13); board.mesh.rotation.y = Math.PI; group.add(board.mesh);
  ctx.colliders.addBox(BRD.x - 1.1, BRD.z - 0.15, BRD.x + 1.1, Z1, { tag: 'board' });
  for (const [x, z] of [[X0 + 2.2, Z0 + 2.2], [X1 - 2.6, Z1 - 2.4]]) { B.add(boxAt(x - 0.42, 3.5, z - 0.42, x + 0.42, 3.59, z + 0.42), M.whiteMatte); B.add(boxAt(x - 0.3, 3.49, z - 0.3, x + 0.3, 3.5, z + 0.3), M.darkPanel); }

  B.flush(group, { name: 'evhub', noShadow: [em.strip, AM.lit, AM.decal, em.bay, em.line, lm.light, em.pendant, em.ledG] });
  nightGlow(ctx, glow, 'evhub-glow'); nightGlow(ctx, I.list, 'evhub-interior');
  const portLight = new THREE.PointLight(0xf2f6ff, 0, 22, 1.3); portLight.position.set((K.x0 + K.x1) / 2, 3.0, CAR_Z + 1.2); group.add(portLight);
  let loungeLight = null; if ((ctx.tier.maxLights || 4) >= 6) { loungeLight = new THREE.PointLight(0xfff1e0, 0, 12, 1.5); loungeLight.position.set((X0 + X1) / 2, 3.2, (Z0 + Z1) / 2); group.add(loungeLight); }
  await ctx.yield();

  // ---------- fleet + sessions
  const cars = createFleet(ctx, group, { kind: 'car', count: 10, rng, name: 'evhub-ev' });
  for (const b of BAYS) { b.slot = null; b.session = null; b.timer = 0; b.external = null; }
  const sessions = [];
  const bayOf = (bay) => (typeof bay === 'number' ? BAYS[bay] : BAYS.find((b) => b.id === bay));
  const reserved = new Set(); // bays held for a customer EV on its way (see api.reserve)
  const isFreeBay = (b) => b.rec.state === 'free' && b.slot === null && !b.session && !reserved.has(b.id);
  function startOn(b, { soc = 0.3, plate = null, slot = null, target = null, dir = null, vehicle = 'sedanEV' } = {}) {
    const s = createSession({ bay: b.id, charger: b.type, vehicle, soc, plate, now: ctx.time });
    b.session = s; b.rec.session = s; b.rec.state = 'charging'; b.rec.plate = plate; sessions.push(s);
    if (slot !== null) { b.slot = slot; cars.setPort(slot, 'charging'); kit.setPlug(b.rec, cars.portWorld(slot), cars.portDir(slot)); }
    else if (target) kit.setPlug(b.rec, target, dir);
    ctx.bus.emit('ev:session', { phase: 'start', area: 'ev', session: snapshot(s) });
    return s;
  }
  function endOn(b) {
    if (b.session) { if (b.session.state === 'charging') stopSession(b.session); ctx.bus.emit('ev:session', { phase: 'end', area: 'ev', session: snapshot(b.session) }); }
    kit.setPlug(b.rec, null); b.rec.state = 'free'; b.rec.session = null; b.rec.plate = null; b.session = null; b.external = null;
    if (b.slot !== null) cars.setPort(b.slot, 'off');
  }
  async function arrive(b, opts = {}) {
    const slot = cars.free(); if (!slot) return null;
    slot.claimed = true; b.slot = slot.i; b.rec.state = 'reserved'; b.rec.reservedFor = opts.who || 'Arriving'; cars.recolour(slot.i);
    await cars.drive(slot.i, evArrival(b.x));
    slot.claimed = false;
    return startOn(b, { soc: opts.soc ?? 0.15 + rng() * 0.45, plate: opts.plate || makePlate(rng).text, slot: slot.i, vehicle: b.kind === 'dc' ? (rng() < 0.5 ? 'suvEV' : 'sedanEV') : 'hatchEV' });
  }
  async function leave(b) {
    const i = b.slot; endOn(b); b.slot = null; if (i === null) return;
    cars.slots[i].claimed = true;
    await new Promise((r) => setTimeout(r, 1800));
    await cars.drive(i, [[b.x, LY.laneZ + 1.4]], { reverse: true, speed: 1.6 });
    await cars.drive(i, evDeparture(b.x));
    cars.hide(i); cars.slots[i].claimed = false;
  }
  [[0, 0.45], [2, 0.72], [4, 0.3], [5, 0.88], [7, 0.55]].forEach(([bi, soc], k) => { const b = BAYS[bi]; cars.place(k, b.x, CAR_Z, 0); startOn(b, { soc, plate: makePlate(rng).text, slot: k, vehicle: b.kind === 'dc' ? 'sedanEV' : 'hatchEV' }); });

  const api = {
    bays: BAYS.map((b) => ({ id: b.id, kind: b.kind, x: b.x, z: CAR_Z, kw: CHARGER_TYPES[b.type].kw })),
    sessions: () => BAYS.filter((b) => b.session).map((b) => snapshot(b.session)),
    /** Start a session at bay ('E1'..'E8' or index). vehicle: { root?: Object3D, plate?, soc?, kind? }.
     *  With a root (an external car already parked) the plug goes to it; without, an EV arrives and plugs in. */
    startSession(bay, vehicle = {}) {
      const b = bayOf(bay); if (!b || b.rec.state !== 'free' || b.slot !== null) return null;
      reserved.delete(b.id); // the reserving vehicle has arrived
      if (vehicle.root) {
        const p = new THREE.Vector3(); vehicle.root.getWorldPosition(p);
        const tgt = new THREE.Vector3(p.x, 0.85, p.z).lerp(new THREE.Vector3(b.x, 0.85, CHG_Z), 0.4);
        b.external = vehicle;
        return snapshot(startOn(b, { soc: vehicle.soc ?? 0.3, plate: vehicle.plate || null, target: tgt, dir: new THREE.Vector3(p.x - b.x, 0, p.z - CHG_Z).normalize() }));
      }
      arrive(b, { soc: vehicle.soc, plate: vehicle.plate, who: vehicle.driverName });
      return { bay: b.id, state: 'arriving', simulated: true };
    },
    /** Availability summary for the phone app / digital signage. */
    status() { const free = BAYS.filter((b) => b.rec.state === 'free' && b.slot === null && !b.session && !reserved.has(b.id)); return { total: BAYS.length, free: free.length, dcFree: free.filter((b) => b.kind === 'dc').length, acFree: free.filter((b) => b.kind === 'ac').length, simulated: true }; },
    customerStop: { x: ROUTES_TOEV_END[0], z: ROUTES_TOEV_END[1] },
    /** Hold a bay for a vehicle on its way (customer EVs), so the hub's own arrivals never take it. */
    reserve(bay) { const b = bayOf(bay); if (!b || !isFreeBay(b)) return false; reserved.add(b.id); return true; },
    release(bay) { const b = bayOf(bay); if (b) reserved.delete(b.id); },
    isFree(bay) { const b = bayOf(bay); return !!b && isFreeBay(b); },
    stopSession(bay) { const b = bayOf(bay); if (!b?.session) return false; if (b.slot !== null) leave(b); else endOn(b); return true; },
    group,
  };

  // ---------- interactables
  for (const b of BAYS) {
    ctx.addInteractable({
      id: `ev-${b.id}`, pos: { x: b.x, y: 1.2, z: CHG_Z - 0.7 }, r: 2.8, modes: ['foot', 'vehicle'],
      label: () => {
        const st = b.rec.state;
        if (st === 'charging') return `Check session at ${b.id} — ${sessionCard(b.session).text}`;
        if (st === 'complete') return `Unplug at ${b.id} — charge complete`;
        if (st === 'reserved') return `${b.id}: an EV is pulling in`;
        return `Plug in at ${b.id} (Electro ${b.kind.toUpperCase()} ${CHARGER_TYPES[b.type].kw} kW)`;
      },
      use: () => {
        const st = b.rec.state;
        if (st === 'charging') { const c = sessionCard(b.session); ctx.toast(`<b>${b.id}</b> ${c.pct} % · ${c.kw} kW · ${c.kwh} kWh · PKR ${c.cost} · ${c.minutes} min left <small>SIMULATED</small>`); return; }
        if (st === 'complete') { if (b.slot !== null) leave(b); else endOn(b); ctx.toast(`${b.id}: unplugged — thank you for charging with PSO Electro.`); return; }
        if (st === 'reserved') return;
        const pv = ctx.mode === 'vehicle' ? ctx.services.vehicles?.current?.() : null;
        if (pv && pv.position) { api.startSession(b.id, { root: pv, plate: 'Your car', soc: 0.3 }); ctx.toast(`Plugged in at ${b.id}. ${sessionCard(b.session).text}. <small>SIMULATED</small>`, 'good'); }
        else { arrive(b, { who: 'Walk-up demo' }); ctx.toast(`An EV is pulling into ${b.id} — watch the plug go in.`); }
      },
    });
  }
  const it = (id, pos, r, label, use) => ctx.addInteractable({ id, pos, r, label, use, modes: ['foot'] });
  it('ev-coffee', ctr, 2.0, 'Buy a coffee at the EV lounge bar', () => {
    const orders = ctx.services.orders; if (!orders) { ctx.toast('The VIBE till is starting up — try again in a moment.', 'warn'); return; }
    const menu = [['Flat white', 450, 120], ['Espresso', 350, 60], ['Karak chai', 180, 90]];
    const [name, price, prep] = menu[Math.floor(rng() * menu.length)];
    const o = orders.create({ channel: 'counter', items: [{ name, price, prep }], customer: 'EV lounge guest' }); orders.pay(o.id, 'Fuelink');
    ctx.toast(`VIBE order <b>${o.id}</b>: ${name} · PKR ${price} (SIMULATED) — ready in about ${Math.ceil(o.eta / 60)} min. Your car keeps charging.`, 'good');
  });
  it('ev-map', { x: MAP.x, y: 1.6, z: MAP.z - 1.2 }, 3.2, 'Find a charger — PSO EV network', () => ctx.toast(`PSO lists <b>${capstone.company.evChargersKhiPew} EV chargers</b> on the Karachi–Peshawar route (report §${capstone.company.section}). The PSO app shows the nearest one and lets you reserve it. Map positions are illustrative.`, 'good'));
  it('ev-wifi', { x: EVL.x0 + 4.6, y: 1.6, z: EVL.z0 + 0.8 }, 1.8, 'Connect to the EV lounge Wi-Fi', () => ctx.toast('Connected to <b>PSO-EV-Lounge</b> (free while you charge).', 'good'));
  it('ev-solar', { x: LV, y: 1.6, z: IW.z0 - 1.0 }, 2.0, 'Read the solar carport meter', () => ctx.toast(`Solar canopy: ${pvModules} PV modules, ${solar.kw.toFixed(1)} kW now, ${solar.today.toFixed(0)} kWh today <small>SIMULATED</small>. PSO's own target: ${capstone.company.solarMWtarget} MW of solar (report §${capstone.company.section}).`));

  ctx.addInsight('ev', { x: MAP.x, y: MAP.y + MAP.h / 2 + 0.9, z: MAP.z }, { stat: `EV awareness EV1 mean ${capstone.ev.mean} — lowest item (report §${capstone.ev.section}); Rec. f` });
  ctx.addArea('ev-lounge', 'EV lounge', EVL);
  ctx.addArea('ev', 'PSO EV hub (Electro)', ZONES.ev);

  let spawnT = 25 + rng() * 20;
  ctx.addSystem('evhub', (dt, t) => {
    const n = U.uNight.value;
    portLight.intensity = n * 22; if (loungeLight) loungeLight.intensity = n * 40 + 2;
    solar.kw = Math.max(0, 1 - n * 1.15) * pvModules * 0.45 * 0.78; solar.today += solar.kw * dt * TIME_SCALE / 3600;
    kit.update(dt, t); cars.update(dt, t);
    for (const b of BAYS) {
      if (!b.session) continue;
      if (b.rec.state === 'charging' && stepSession(b.session, dt * TIME_SCALE)) {
        b.rec.state = 'complete'; b.timer = 0; if (b.slot !== null) cars.setPort(b.slot, 'done');
        ctx.bus.emit('ev:session', { phase: 'complete', area: 'ev', session: snapshot(b.session) });
      }
      if (b.rec.state === 'complete' && b.slot !== null) { b.timer += dt; if (b.timer > 22) leave(b); }
    }
    spawnT -= dt;
    if (spawnT < 0) {
      spawnT = (ctx.settings.calm ? 80 : 35) + rng() * 30;
      const free = BAYS.filter((b) => isFreeBay(b));
      if (free.length > 2) arrive(free[Math.floor(rng() * free.length)]);
    }
  }, { near: { x: (LY.zone.x0 + LY.zone.x1) / 2, z: (LY.zone.z0 + LY.zone.z1) / 2, r: 85 } });

  api.dispose = () => { kit.dispose?.(); cars.dispose(); atlas.dispose(); mapScreen.dispose(); board.dispose(); solarScreen.dispose(); group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry?.dispose(); }); ctx.scene.remove(group); };
  ctx.track?.(api);
  return api;
}

/* ---------------- screen drawings ---------------- */
const CITIES = [['Karachi', 0.2, 0.9], ['Hyderabad', 0.3, 0.8], ['Sukkur', 0.36, 0.58], ['Multan', 0.52, 0.4], ['Lahore', 0.72, 0.3], ['Islamabad', 0.6, 0.13], ['Peshawar', 0.42, 0.1]];
function drawNetworkMap(g, W, H, t) {
  g.fillStyle = '#071a2e'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = BRAND.psoBlue; g.fillRect(0, 0, W, H * 0.12); g.fillStyle = GREEN; g.fillRect(0, H * 0.12, W, 4);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(H * 0.06, H * 0.06, H * 0.05, 0, 7); g.fill(); drawLogo(g, 'roundel', H * 0.015, H * 0.015, H * 0.09, H * 0.09);
  text(g, 'PSO EV network · Karachi → Peshawar', H * 0.13, H * 0.062, { size: H * 0.06, weight: 800, align: 'left' });
  // map area (left 60 %)
  const mx = W * 0.03, my = H * 0.16, mw = W * 0.55, mh = H * 0.8;
  const P = CITIES.map(([n, u, v]) => [n, mx + u * mw, my + v * mh]);
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 16; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); P.forEach(([, x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.strokeStyle = '#2bd46d'; g.lineWidth = 5; g.stroke();
  // evenly spaced stops by arc length
  const seg = []; let tot = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); seg.push(l); tot += l; }
  const at = (d) => { for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const f = d / seg[i]; return [P[i][1] + (P[i + 1][1] - P[i][1]) * f, P[i][2] + (P[i + 1][2] - P[i][2]) * f]; } d -= seg[i]; } return [P[P.length - 1][1], P[P.length - 1][2]]; };
  const N = capstone.company.evChargersKhiPew;
  for (const [n, x, y] of P) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); text(g, n, x + 14, y - 14, { size: H * 0.034, weight: 700, align: 'left', color: '#dfe9f5' }); }
  for (let k = 0; k < N; k++) {
    const [x, y] = at(tot * (k + 0.5) / N);
    g.fillStyle = GREEN; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    icon(g, 'bolt', x, y, 20, BRAND.psoYellow);
    text(g, 'PSO EV', x - 20, y + 4, { size: H * 0.024, weight: 800, align: 'right', color: '#9ff0bf' });
  }
  const [cx, cy] = at((t * 18) % tot); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 6 + Math.sin(t * 2) * 1.5, 0, 7); g.fill();
  // right panel
  const rx = W * 0.62;
  text(g, String(N), rx, H * 0.3, { size: H * 0.22, weight: 800, align: 'left', color: '#2bd46d' });
  text(g, 'PSO EV charging stations', rx + H * 0.15, H * 0.26, { size: H * 0.045, weight: 800, align: 'left', maxW: W - rx - H * 0.18 });
  text(g, 'on the Karachi–Peshawar route', rx + H * 0.15, H * 0.32, { size: H * 0.036, weight: 600, align: 'left', color: '#cfe0f2', maxW: W - rx - H * 0.18 });
  text(g, `(capstone report §${capstone.company.section})`, rx, H * 0.42, { size: H * 0.032, weight: 600, align: 'left', color: '#8fb0d0' });
  rrect(g, rx, H * 0.5, W - rx - W * 0.03, H * 0.2, 12); g.fillStyle = 'rgba(255,213,32,.12)'; g.fill();
  text(g, `EV awareness scored lowest: ${capstone.ev.mean} / 5`, rx + 16, H * 0.565, { size: H * 0.036, weight: 800, align: 'left', color: '#FFD520', maxW: W - rx - W * 0.06 });
  text(g, `(${capstone.ev.item}, report §${capstone.ev.section}) — Rec. f: promote it`, rx + 16, H * 0.63, { size: H * 0.03, weight: 600, align: 'left', color: '#fff', maxW: W - rx - W * 0.06 });
  text(g, 'Find a charger and reserve it in the PSO app', rx, H * 0.78, { size: H * 0.036, weight: 700, align: 'left', color: '#fff', maxW: W - rx - W * 0.03 });
  text(g, 'Stop positions are illustrative positions', rx, H * 0.86, { size: H * 0.03, weight: 600, align: 'left', color: '#8fb0d0' });
}

function drawSolar(g, W, H, s, n) {
  g.fillStyle = '#0b1a10'; g.fillRect(0, 0, W, H); g.fillStyle = GREEN; g.fillRect(0, 0, W, H * 0.16);
  text(g, 'Solar carport', 12, H * 0.08, { size: H * 0.1, weight: 800, align: 'left' });
  text(g, `${n} modules`, W - 12, H * 0.08, { size: H * 0.07, weight: 600, align: 'right' });
  text(g, `${s.kw.toFixed(1)} kW`, W / 2, H * 0.4, { size: H * 0.2, weight: 800, color: '#FFD520' });
  text(g, 'generating now', W / 2, H * 0.55, { size: H * 0.07, weight: 600, color: '#cfe' });
  text(g, `${s.today.toFixed(0)} kWh today`, W / 2, H * 0.7, { size: H * 0.09, weight: 700 });
  text(g, `PSO solar target ${capstone.company.solarMWtarget} MW (§${capstone.company.section})`, W / 2, H * 0.82, { size: H * 0.055, weight: 600, color: '#9fd' });
  simTag(g, W, H);
}

function drawBoard(g, W, H, bays) {
  g.fillStyle = '#081510'; g.fillRect(0, 0, W, H);
  g.fillStyle = GREEN; g.fillRect(0, 0, W, H * 0.12);
  text(g, 'Your EV — live charging', 16, H * 0.06, { size: H * 0.06, weight: 800, align: 'left' });
  text(g, 'Wi-Fi: PSO-EV-Lounge', W - 16, H * 0.06, { size: H * 0.045, weight: 600, align: 'right' });
  bays.forEach((b, i) => {
    const c = i % 4, r = Math.floor(i / 4), cw = (W - 24) / 4, x = 12 + c * cw, y = H * 0.16 + r * H * 0.3;
    rrect(g, x + 4, y, cw - 8, H * 0.27, 10); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
    text(g, `${b.id} · ${b.kind.toUpperCase()}`, x + 16, y + H * 0.04, { size: H * 0.04, weight: 800, align: 'left', color: '#9ff0bf' });
    const s = b.session;
    if (!s) { text(g, 'available', x + cw / 2, y + H * 0.15, { size: H * 0.05, weight: 700, color: '#7dffb0' }); return; }
    const card = sessionCard(s);
    text(g, `${card.pct}%`, x + 16, y + H * 0.13, { size: H * 0.075, weight: 800, align: 'left' });
    text(g, s.state === 'complete' ? 'done' : `${card.minutes} min`, x + cw - 16, y + H * 0.13, { size: H * 0.045, weight: 700, align: 'right', color: '#FFD520' });
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x + 16, y + H * 0.2, cw - 40, 8); g.fillStyle = GREEN; g.fillRect(x + 16, y + H * 0.2, (cw - 40) * s.soc, 8);
    text(g, `${card.kwh} kWh · PKR ${card.cost}`, x + 16, y + H * 0.245, { size: H * 0.034, weight: 600, align: 'left', color: 'rgba(255,255,255,.7)' });
  });
  text(g, `Survey: ${capstone.ev.acLoungeWifiPct} % want an AC lounge & Wi-Fi, ${capstone.ev.coffeeSnackPct} % want coffee & snacks at EV charging (report §${capstone.ev.section})`, W / 2, H * 0.84, { size: H * 0.036, weight: 700, color: '#fff', maxW: W - 24 });
  simTag(g, W, H, `time ×${TIME_SCALE}`);
}

function texOf(mat, rep) { const o = {}; for (const k of ['map', 'normalMap', 'roughnessMap']) if (mat[k]) { o[k] = mat[k].clone(); o[k].repeat.set(rep[0], rep[1]); o[k].needsUpdate = true; } return o; }
