// PSO EV HUB (WS7, Rec. f). Owner C6.
// A solar carport (real PV module grid, inverters on a wall, cable tray) over four
// "Electro" DC fast chargers and four AC posts, animated cables with plugs, a live
// SIMULATED session screen per charger (src/sim/charging.js), green EV bays, the AC
// lounge with Wi-Fi and a VIBE coffee bar (the survey's top EV wishes), a big
// "PSO EV network" map of the 9 Karachi–Peshawar stations, and parked EVs charging.
import * as THREE from 'three';
import { materials, std, emissive, BRAND, U } from '../engine/materials.js';
import { ZONES } from '../site/plan.js';
import { createBatcher, createAtlas, T, boxG, boxAt, rboxG, cylG, rodBetween, groundRect, nightGlow, text, ur, sd, rrect, icon, simTag } from './ev/kit.js';
import { createChargerKit, drawElectro } from './ev/chargers.js';
import { createFleet } from './ev/fleet.js';
import { buildPavilion, interiorMats, sofa, armchair, table, plant, counter } from './ev/furniture.js';
import { drawLogo } from '../ui/brandassets.js';
import { createSession, stepSession, stopSession, sessionCard, snapshot, TIME_SCALE, CHARGER_TYPES } from '../sim/charging.js';
import { makePlate } from '../sim/plates.js';
import capstone from '../data/capstone.json';

const EVL = ZONES.evLounge;
const LANE_Z = -7.2, BAY_Z0 = -4.6, BAY_Z1 = 1.0, CHG_Z = 1.8, CAR_Z = -1.6;
const BAYS = Array.from({ length: 8 }, (_, i) => ({ id: `E${i + 1}`, kind: i < 4 ? 'dc' : 'ac', type: i < 4 ? 'dc' : 'ac', x: 43.1 + i * 3 }));
const PORT = { x0: 41.2, x1: 66.0, zs: 3.4, zn: -5.8, ys: 3.62 };
const roofY = (z) => PORT.ys + (PORT.zs - z) * Math.tan(Math.atan2(1.62, PORT.zs - PORT.zn));
const MAP = { x: 69.2, z: -1.2, w: 5.2, h: 3.0, y: 3.6 };
const GREEN = '#1FA84E';

export async function installEVHub(ctx) {
  const M = materials();
  const rng = ctx.rng('evhub');
  const group = new THREE.Group(); group.name = 'evhub'; ctx.scene.add(group);
  const B = createBatcher();
  const glow = [];
  const em = {
    bay: std({ color: 0x1f9a52, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 }),
    line: std({ color: 0xeeeeea, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
    strip: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xf4fbff, emissiveIntensity: 0.3 }),
    galv: std({ color: 0xb9bec2, roughness: 0.45, metalness: 0.9 }),
    backsheet: std({ color: 0xd9dcdf, roughness: 0.8 }),
    alu: std({ color: 0xc8ccd0, roughness: 0.3, metalness: 1 }),
  };
  for (const [k, m] of Object.entries(em)) m.name = `ev-${k}`;
  glow.push([em.strip, 0.25, 1.7]);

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
  BAYS.forEach((b, i) => { R[`bay${i}`] = atlas.add(256, 384, (g, W, H) => { g.clearRect(0, 0, W, H); icon(g, b.kind === 'dc' ? 'bolt' : 'plug', W / 2, 100, 150, '#fff'); text(g, b.kind.toUpperCase(), W / 2, 225, { size: 70, weight: 800 }); text(g, b.id, W / 2, 318, { size: 72, weight: 800 }); }); });
  const AM = atlas.materials(); glow.push([AM.lit, 0.22, 0.42]);
  const sign = (r, w, h, x, y, z, yaw = 0, mat = AM.lit) => B.add(atlas.quad(r, w, h), mat, T(x, y, z, yaw));

  // ---------- bays, kerb island, chargers
  const kit = createChargerKit(ctx, { B, M, group, name: 'ev-chg', atlasRegion: { quad: (w, h) => atlas.quad(R.electro, w, h) }, atlasMat: AM.lit });
  B.add(boxAt(41.4, 0, 1.15, 65.8, 0.15, 2.5, 1), M.kerb);
  ctx.groundFns.push((x, z) => (x > 41.4 && x < 65.8 && z > 1.15 && z < 2.5 ? 0.15 : undefined));
  for (const [i, b] of BAYS.entries()) {
    B.add(groundRect(b.x - 1.35, BAY_Z0, b.x + 1.35, BAY_Z1 - 0.1, 0.006), em.bay);
    for (const dx of [-1.5, 1.4]) B.add(groundRect(b.x + dx, BAY_Z0, b.x + dx + 0.1, BAY_Z1, 0.008), em.line);
    B.add(atlas.quad(R[`bay${i}`], 1.4, 2.1), AM.decal, T(b.x, 0.012, -2.4, Math.PI, -Math.PI / 2));
    B.add(rboxG(1.6, 0.12, 0.18, 0.05), M.rubber, T(b.x, 0.06, 0.6));
    for (const dx of [-1.15, 1.15]) { B.add(cylG(0.09, 0.09, 0.95, 14), M.psoGreen, T(b.x + dx, 0.62, 1.3)); B.add(cylG(0.095, 0.095, 0.08, 14), M.psoYellow, T(b.x + dx, 0.9, 1.3)); ctx.colliders.addCircle(b.x + dx, 1.3, 0.12, { tag: 'bollard' }); }
    const T0 = CHARGER_TYPES[b.type];
    b.rec = b.kind === 'dc' ? kit.addDC({ id: b.id, x: b.x, z: CHG_Z, yaw: Math.PI, label: b.id, kw: T0.kw, connector: T0.connector, tariff: T0.tariff, rng })
      : kit.addAC({ id: b.id, x: b.x, z: CHG_Z, yaw: Math.PI, title: 'Electro AC', label: b.id, kw: T0.kw, connector: T0.connector, tariff: T0.tariff, rng });
    ctx.colliders.addCircle(b.x, CHG_Z, b.rec.colliderR, { y1: 2.9, tag: 'charger' });
    if (b.kind === 'dc') sign(R.hv, 0.25, 0.16, b.x - 0.08, 0.62, CHG_Z - 0.226, Math.PI);
  }
  // lane arrows / EV ONLY text in the lane is left to C0's markings; add a green lane edge line
  B.add(groundRect(41.4, BAY_Z0 - 0.12, 65.8, BAY_Z0, 0.008), em.line);
  kit.finish();
  await ctx.yield();

  // ---------- solar carport: columns, rafters, purlins, PV modules, LED strips, cable tray
  const slope = Math.atan2(1.62, PORT.zs - PORT.zn);
  const colX = [41.6, 47.6, 53.6, 59.6, 65.6], colZ = 3.0;
  for (const x of colX) {
    B.add(boxAt(x - 0.35, 0, colZ - 0.35, x + 0.35, 0.3, colZ + 0.35), M.concrete);
    B.add(boxAt(x - 0.13, 0.3, colZ - 0.13, x + 0.13, roofY(colZ) - 0.3, colZ + 0.13), M.gunmetal);
    // rafter (I-beam approximated by a deep box) along the slope
    const a = [x, roofY(PORT.zs + 0.1) - 0.3, PORT.zs + 0.1], b = [x, roofY(PORT.zn - 0.1) - 0.3, PORT.zn - 0.1];
    const len = Math.hypot(b[1] - a[1], b[2] - a[2]);
    B.add(boxG(0.16, 0.36, len), M.gunmetal, T(x, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0, slope));
    B.add(boxG(0.06, 0.02, len - 0.6), em.strip, T(x + 0.0, (a[1] + b[1]) / 2 - 0.19, (a[2] + b[2]) / 2, 0, slope));
    B.add(rodBetween([x, 2.9, colZ], [x, roofY(-0.6) - 0.45, -0.6], 0.07, 8), M.gunmetal);
    ctx.colliders.addBox(x - 0.18, colZ - 0.18, x + 0.18, colZ + 0.18, { y1: 4, tag: 'carport-column' });
  }
  for (let k = 0; k < 6; k++) {
    const z = PORT.zs - 0.4 - k * (PORT.zs - PORT.zn - 0.8) / 5;
    B.add(boxG(PORT.x1 - PORT.x0, 0.14, 0.08), em.galv, T((PORT.x0 + PORT.x1) / 2, roofY(z) - 0.1, z, 0, slope));
  }
  // fascia beam at the high north edge with the hub header sign
  B.add(boxAt(PORT.x0, roofY(PORT.zn) - 0.55, PORT.zn - 0.2, PORT.x1, roofY(PORT.zn) + 0.05, PORT.zn), M.white);
  sign(R.header, 9.6, 1.12 * 0.5, (PORT.x0 + PORT.x1) / 2, roofY(PORT.zn) - 0.25, PORT.zn - 0.205, Math.PI);
  B.add(boxAt(PORT.x0, roofY(PORT.zn) - 0.6, PORT.zn - 0.21, PORT.x1, roofY(PORT.zn) - 0.55, PORT.zn), em.strip);
  // PV modules (portrait, 1.13 x 2.28 m, 21 x 4 grid)
  const cellTex = pvTexture();
  const pv = std({ map: cellTex, roughness: 0.18, metalness: 0.35, color: 0xffffff, envMapIntensity: 1.5 }); pv.name = 'ev-pv';
  const MW = 1.13, MH = 2.28, ncol = Math.floor((PORT.x1 - PORT.x0) / (MW + 0.02)), nrow = 4;
  const x0 = (PORT.x0 + PORT.x1) / 2 - ncol * (MW + 0.02) / 2;
  const top = new THREE.PlaneGeometry(MW - 0.04, MH - 0.04); top.rotateX(-Math.PI / 2);
  for (let c = 0; c < ncol; c++) for (let r = 0; r < nrow; r++) {
    const s = 0.1 + r * (MH + 0.02) + MH / 2; // distance along slope from the south edge
    const z = PORT.zs - s * Math.cos(slope), y = PORT.ys + s * Math.sin(slope) + 0.02, x = x0 + c * (MW + 0.02) + MW / 2;
    B.add(top, pv, T(x, y + 0.021, z, 0, slope));
    B.add(boxG(MW, 0.035, MH), em.alu, T(x, y, z, 0, slope));
    B.add(boxG(MW - 0.02, 0.01, MH - 0.02), em.backsheet, T(x, y - 0.02, z, 0, slope));
  }
  // cable tray along the column line, down to the inverter wall
  const trayY = 3.2;
  const tray = (xa, xb, z, y) => { B.add(boxAt(xa, y, z - 0.2, xb, y + 0.02, z + 0.2), em.galv); B.add(boxAt(xa, y, z - 0.2, xb, y + 0.1, z - 0.18), em.galv); B.add(boxAt(xa, y, z + 0.18, xb, y + 0.1, z + 0.2), em.galv); for (const dz of [-0.1, 0, 0.1]) B.add(rodBetween([xa, y + 0.045, z + dz], [xb, y + 0.045, z + dz], 0.025, 6), M.rubber); };
  tray(41.4, 65.8, colZ + 0.32, trayY);
  B.add(boxAt(41.8, 0.3, colZ + 0.12, 42.2, trayY, colZ + 0.52), em.galv);
  for (const x of colX) B.add(rodBetween([x, trayY + 0.1, colZ + 0.32], [x, roofY(colZ) - 0.3, colZ + 0.1], 0.03, 6), M.rubber);
  await ctx.yield();

  // ---------- inverter building (wall faces north into the carport)
  const IW = { x0: 41.6, x1: 52.0, z0: 4.3, z1: 8.3, h: 3.2 };
  B.add(boxAt(IW.x0, 0, IW.z0, IW.x1, IW.h, IW.z1, 1.5), M.plaster);
  B.add(boxAt(IW.x0 - 0.1, IW.h, IW.z0 - 0.1, IW.x1 + 0.1, IW.h + 0.25, IW.z1 + 0.1), M.psoGreen);
  ctx.colliders.addBox(IW.x0, IW.z0, IW.x1, IW.z1, { y1: IW.h, tag: 'inverter-room' });
  for (let i = 0; i < 4; i++) {
    const x = 42.8 + i * 1.45;
    B.add(rboxG(0.62, 0.82, 0.24, 0.04), M.white, T(x, 1.75, IW.z0 - 0.13));
    B.add(boxG(0.16, 0.08, 0.01), emissive(0x22e06b, 1.6), T(x - 0.15, 1.95, IW.z0 - 0.255));
    sign(R[`inv${i + 1}`], 0.5, 0.16, x, 1.5, IW.z0 - 0.252, Math.PI);
    B.add(rboxG(0.22, 0.3, 0.14, 0.03), M.steel, T(x, 0.9, IW.z0 - 0.08));
    B.add(rodBetween([x, 2.16, IW.z0 - 0.1], [x, trayY - 0.4, IW.z0 - 0.1], 0.025, 6), em.galv);
    B.add(rodBetween([x, 1.34, IW.z0 - 0.08], [x, 1.05, IW.z0 - 0.08], 0.02, 6), em.galv);
  }
  B.add(boxAt(42.2, trayY - 0.42, IW.z0 - 0.3, 48.5, trayY - 0.38, IW.z0 - 0.02), em.galv);
  B.add(rodBetween([42.0, trayY - 0.4, IW.z0 - 0.16], [42.0, trayY, colZ + 0.52], 0.04, 6), em.galv);
  B.add(boxAt(48.9, 0.4, IW.z0 - 0.3, 50.1, 1.6, IW.z0), M.steel);                // AC combiner / meter panel
  sign(R.hv, 0.4, 0.25, 49.5, 1.3, IW.z0 - 0.305, Math.PI);
  B.add(boxAt(50.6, 0, IW.z0 - 0.04, 51.6, 2.2, IW.z0), M.darkPanel);              // service door
  const solar = { kw: 0, today: 160 + rng() * 40 };
  const solarScreen = ctx.screens.create({ id: 'ev-solar', w: 1.2, h: 0.68, px: 384, hz: 1, emissive: 1.1, draw: (g, W, H) => drawSolar(g, W, H, solar, ncol * nrow) });
  solarScreen.mesh.position.set(49.5, 2.35, IW.z0 - 0.02); solarScreen.mesh.rotation.y = Math.PI; group.add(solarScreen.mesh);

  // ---------- PSO EV network map totem
  B.add(boxAt(MAP.x - MAP.w / 2 - 0.15, MAP.y - MAP.h / 2 - 0.15, MAP.z - 0.15, MAP.x + MAP.w / 2 + 0.15, MAP.y + MAP.h / 2 + 0.15, MAP.z + 0.2), M.darkPanel);
  B.add(boxAt(MAP.x - MAP.w / 2 - 0.15, MAP.y + MAP.h / 2 + 0.15, MAP.z - 0.17, MAP.x + MAP.w / 2 + 0.15, MAP.y + MAP.h / 2 + 0.25, MAP.z + 0.22), M.psoGreen);
  for (const dx of [-2.2, 2.2]) { B.add(boxAt(MAP.x + dx - 0.15, 0, MAP.z - 0.1, MAP.x + dx + 0.15, MAP.y - MAP.h / 2, MAP.z + 0.15), M.gunmetal); ctx.colliders.addBox(MAP.x + dx - 0.2, MAP.z - 0.15, MAP.x + dx + 0.2, MAP.z + 0.2, { tag: 'map-leg' }); }
  B.add(boxAt(MAP.x - 2.6, 0, MAP.z - 0.6, MAP.x + 2.6, 0.45, MAP.z + 0.7), M.concrete);
  ctx.colliders.addBox(MAP.x - 2.6, MAP.z - 0.6, MAP.x + 2.6, MAP.z + 0.7, { y1: 0.45, tag: 'map-planter' });
  sign(R.header, 5.2, 0.61, MAP.x, MAP.y, MAP.z + 0.205, 0);
  const mapScreen = ctx.screens.create({ id: 'ev-network-map', w: MAP.w, h: MAP.h, px: 1024, hz: 2, emissive: 1.2, maxDist: 110, draw: (g, W, H, t) => drawNetworkMap(g, W, H, t) });
  mapScreen.mesh.position.set(MAP.x, MAP.y, MAP.z - 0.16); mapScreen.mesh.rotation.y = Math.PI; group.add(mapScreen.mesh);

  // ---------- EV lounge
  const I = interiorMats(ctx, 'ev-lounge');
  const lm = { floor: I.mk('floor', { color: 0xcfd6d2, roughness: 0.4 }, 0.16), roof: M.white, fascia: M.psoGreen, frame: M.gunmetal, glass: M.glass, frosted: M.frosted, light: emissive(0xf3f7ff, 0.6) };
  lm.light.name = 'ev-ceiling'; glow.push([lm.light, 0.7, 1.6]);
  buildPavilion(ctx, B, { x0: EVL.x0, x1: EVL.x1, z0: EVL.z0, z1: EVL.z1, h: 3.6, frost: false, tag: 'ev-lounge', mats: lm,
    doors: [{ side: 'w', a: 5.0, b: 6.8 }, { side: 'n', a: 66.2, b: 68.0 }] });
  sign(R.lounge, 4.2, 0.82, 67.5, 4.4, EVL.z0 - 0.82, Math.PI);
  const fm = {
    fabric: I.mk('fabric', { color: 0x3c5a50, roughness: 0.95 }), cushion: I.mk('cushion', { color: 0xdfe6e1, roughness: 0.95 }), accent: I.mk('accent', { color: 0xffd520, roughness: 0.9 }),
    metal: M.steel, top: I.mk('top', { color: 0xf2f2ee, roughness: 0.3 }), pot: I.mk('pot', { color: 0x2b2f33, roughness: 0.6 }), soil: M.soil,
    leaf: I.mk('leaf', { color: 0x3f7a3a, roughness: 0.8, flatShading: true }, 0.12), stem: I.mk('stem', { color: 0x5a4632 }), front: I.mk('front', { color: 0x0e0e10, roughness: 0.5 }), glow: emissive(0x22e06b, 1.4),
  };
  const Y0 = 0.06;
  const ctr = counter(B, fm, 71.4, 9.0, -Math.PI / 2, { len: 3.2, y: Y0 });
  B.add(boxAt(72.35, Y0, 6.8, 72.95, Y0 + 0.95, 11.2), fm.front); B.add(boxAt(72.3, Y0 + 0.95, 6.75, 73.0, Y0 + 1.0, 11.25), fm.top);
  B.add(rboxG(0.5, 0.5, 0.45, 0.05), M.steel, T(72.6, Y0 + 1.25, 8.4)); B.add(rboxG(0.3, 0.4, 0.3, 0.04), M.chrome, T(72.6, Y0 + 1.2, 9.6));
  sign(R.menu, 1.65, 1.1, 72.93, 2.45, 9.0, -Math.PI / 2);
  ctx.colliders.addBox(71.0, 7.3, 73.0, 10.7, { y1: 1.1, tag: 'counter' });
  sofa(B, fm, 66.2, 13.0, Math.PI, 2.2); armchair(B, fm, 64.4, 11.6, Math.PI / 2); armchair(B, fm, 68.0, 11.6, -Math.PI / 2);
  table(B, fm, 66.2, 11.6, { r: 0.5 });
  ctx.colliders.addBox(65.0, 12.6, 67.4, 13.5, { y1: 1, tag: 'sofa' });
  // workstation bench along the west wall (laptops + sockets)
  B.add(boxAt(62.3, Y0 + 1.0, 8.2, 62.95, Y0 + 1.05, 13.4), fm.top);
  for (const z of [8.6, 13.0]) B.add(boxAt(62.4, Y0, z - 0.04, 62.48, Y0 + 1.0, z + 0.04), M.steel);
  for (const z of [9.2, 10.6, 12.0]) { B.add(boxG(0.3, 0.02, 0.4), M.darkPanel, T(62.7, Y0 + 1.06, z)); B.add(boxG(0.02, 0.24, 0.38), M.darkPanel, T(62.52, Y0 + 1.18, z, 0, 0, -0.25)); B.add(cylG(0.2, 0.2, 0.05, 16), fm.fabric, T(63.35, Y0 + 0.75, z)); B.add(cylG(0.03, 0.03, 0.72, 8), M.steel, T(63.35, Y0 + 0.36, z)); }
  ctx.colliders.addBox(62.1, 8.2, 63.0, 13.4, { y1: 1.1, tag: 'bench' });
  for (const [x, z] of [[62.6, 4.5], [72.5, 13.5], [69.6, 13.4], [72.5, 4.6]]) plant(B, fm, x, z, { s: 1.1, rng, y: Y0 });
  sign(R.wifi, 1.0, 0.39, 64.6, 2.7, EVL.z0 + 0.06, 0);
  // session board inside (south wall panel facing north)
  B.add(boxAt(68.0, 0.9, 13.6, 71.0, 2.9, 13.85), M.white);
  const board = ctx.screens.create({ id: 'ev-lounge-board', w: 2.6, h: 1.5, px: 768, hz: 2, emissive: 1.0, draw: (g, W, H) => drawBoard(g, W, H, BAYS) });
  board.mesh.position.set(69.5, 1.9, 13.58); board.mesh.rotation.y = Math.PI; group.add(board.mesh);
  ctx.colliders.addBox(68.0, 13.55, 71.0, 13.9, { tag: 'board' });

  B.flush(group, { name: 'evhub', noShadow: [em.strip, AM.lit, AM.decal, em.bay, em.line, lm.light] });
  nightGlow(ctx, glow, 'evhub-glow'); nightGlow(ctx, I.list, 'evhub-interior');
  const portLight = new THREE.PointLight(0xf2f6ff, 0, 30, 1.3); portLight.position.set(53.6, 3.0, -1.5); group.add(portLight);
  let loungeLight = null; if ((ctx.tier.maxLights || 4) >= 6) { loungeLight = new THREE.PointLight(0xfff1e0, 0, 12, 1.5); loungeLight.position.set(67.5, 3.2, 9); group.add(loungeLight); }
  await ctx.yield();

  // ---------- fleet + sessions
  const cars = createFleet(ctx, group, { kind: 'car', count: 10, rng, name: 'evhub-ev' });
  for (const b of BAYS) { b.slot = null; b.session = null; b.timer = 0; b.external = null; }
  const sessions = [];
  const bayOf = (bay) => (typeof bay === 'number' ? BAYS[bay] : BAYS.find((b) => b.id === bay));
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
    await cars.drive(slot.i, [[72.5, -9.0], [b.x + 5.5, LANE_Z], [b.x + 1.8, -6.0], [b.x, -3.6], [b.x, CAR_Z]]);
    slot.claimed = false;
    return startOn(b, { soc: opts.soc ?? 0.15 + rng() * 0.45, plate: opts.plate || makePlate(rng).text, slot: slot.i, vehicle: b.kind === 'dc' ? (rng() < 0.5 ? 'suvEV' : 'sedanEV') : 'hatchEV' });
  }
  async function leave(b) {
    const i = b.slot; endOn(b); b.slot = null; if (i === null) return;
    cars.slots[i].claimed = true;
    await new Promise((r) => setTimeout(r, 1800));
    await cars.drive(i, [[b.x, -5.6]], { reverse: true, speed: 1.6 });
    await cars.drive(i, [[b.x - 3, LANE_Z], [40.0, LANE_Z], [37.4, -4.5], [36.3, 3]]);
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
      if (vehicle.root) {
        const p = new THREE.Vector3(); vehicle.root.getWorldPosition(p);
        const tgt = new THREE.Vector3(p.x, 0.85, p.z).lerp(new THREE.Vector3(b.x, 0.85, CHG_Z), 0.4);
        b.external = vehicle;
        return snapshot(startOn(b, { soc: vehicle.soc ?? 0.3, plate: vehicle.plate || null, target: tgt, dir: new THREE.Vector3(p.x - b.x, 0, p.z - CHG_Z).normalize() }));
      }
      arrive(b, { soc: vehicle.soc, plate: vehicle.plate, who: vehicle.driverName });
      return { bay: b.id, state: 'arriving', simulated: true };
    },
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
  it('ev-wifi', { x: 64.6, y: 1.6, z: EVL.z0 + 0.8 }, 1.8, 'Connect to the EV lounge Wi-Fi', () => ctx.toast('Connected to <b>PSO-EV-Lounge</b> (free while you charge).', 'good'));
  it('ev-solar', { x: 49.5, y: 1.6, z: IW.z0 - 1.0 }, 2.0, 'Read the solar carport meter', () => ctx.toast(`Solar carport: ${ncol * nrow} PV modules, ${solar.kw.toFixed(1)} kW now, ${solar.today.toFixed(0)} kWh today <small>SIMULATED</small>. PSO's own target: ${capstone.company.solarMWtarget} MW of solar (report §${capstone.company.section}).`));

  ctx.addInsight('ev', { x: MAP.x, y: MAP.y + MAP.h / 2 + 0.9, z: MAP.z }, { stat: `EV awareness EV1 mean ${capstone.ev.mean} — lowest item (report §${capstone.ev.section}); Rec. f` });
  ctx.addArea('ev-lounge', 'EV lounge', EVL);
  ctx.addArea('ev', 'PSO EV hub (Electro)', ZONES.ev);

  let spawnT = 25 + rng() * 20;
  ctx.addSystem('evhub', (dt, t) => {
    const n = U.uNight.value;
    portLight.intensity = n * 7; if (loungeLight) loungeLight.intensity = n * 3 + 1;
    solar.kw = Math.max(0, 1 - n * 1.15) * ncol * nrow * 0.55 * 0.78; solar.today += solar.kw * dt * TIME_SCALE / 3600;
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
      const free = BAYS.filter((b) => b.rec.state === 'free' && b.slot === null);
      if (free.length > 2) arrive(free[Math.floor(rng() * free.length)]);
    }
  }, { near: { x: 56, z: 2, r: 95 } });

  api.dispose = () => { kit.dispose?.(); cars.dispose(); atlas.dispose(); mapScreen.dispose(); board.dispose(); solarScreen.dispose(); cellTex.dispose(); pv.dispose(); group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry?.dispose(); }); ctx.scene.remove(group); };
  ctx.track?.(api);
  return api;
}

function pvTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#dfe3e6'; g.fillRect(0, 0, 256, 512);
  const cw = 256 / 6, ch = 512 / 10;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) {
    const x = i * cw + 2, y = j * ch + 2, w = cw - 4, h = ch - 4;
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#16243a'); gr.addColorStop(1, '#0d1626');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(200,210,220,.55)'; for (const f of [0.25, 0.5, 0.75]) g.fillRect(x + w * f, y, 1, h);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, y, w, 1);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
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
