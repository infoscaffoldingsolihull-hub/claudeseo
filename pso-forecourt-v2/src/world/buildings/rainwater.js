// RAINWATER HARVESTING & WATER-SAVING CORNER (WS5.6). A cutaway exhibit beside
// the AutoWash: roof downpipes → first-flush diverter → leaf screen + sand/carbon
// filter → storage tank behind glass (the "underground" tank shown in a section
// through a landscaped berm; its level follows the SIMULATED water model) → pump
// → spot-free rinse. Second row: the wash reclaim (settling tanks, oil separator,
// filtration, clear-water tank) → reuse. Forecourt run-off goes to the
// oil-water interceptor and never to harvesting (§3.4).
import * as THREE from 'three';
import { ZONES, ROUTES } from '../../site/plan.js';
import { surfaces, SPAN } from './surfaces.js';
import { U } from '../../engine/materials.js';
import { annualEstimate } from '../../sim/water.js';
import { createKit, canvasTex, fitText, istd, nightEmissive } from './common.js';
import { palette, bollard, bench } from './props.js';

const Z = ZONES.rainwater;
const AW = ZONES.autowash;
// ROUTES.motoExit / tankerExit run north along x = -41 through the east half of the zone, so the
// exhibit keeps to a 2.5 m strip on its west side, kerbed and bollarded on the lane side.
// ZONES.rainwater sits in the NW plot corner beside the wash exit. A 1.4 m visitor walk runs along its west side (under a
// small demonstration canopy that is itself a clean catchment); the exhibit faces it, kerbed on the east (vehicle) side.
// The lane check stays so that a later plan change that puts a route through the zone shrinks the exhibit instead.
const XL = Math.min(Z.x1 - 0.3, Math.min(...[...ROUTES.motoExit, ...ROUTES.tankerExit].filter((p) => p[1] <= Z.z1 && p[1] >= Z.z0 - 4).map((p) => p[0])) - 1.5);
const XW = Z.x0 + 1.4;                              // exhibit edge facing the visitor walk
export const RW_SCREEN = { x: XL - 0.22, y: 1.9, z: Z.z1 - 1.05, ry: -Math.PI / 2 };
export const RW_INSIGHT = { x: RW_SCREEN.x - 0.7, y: 3.1, z: RW_SCREEN.z };

export function buildRainwater(ctx, root, nightList, rng, water) {
  const P = palette(), SF = surfaces();
  const grp = new THREE.Group(); grp.name = 'rainwater-corner'; root.add(grp);
  const k = createKit('rainwater'), glassK = createKit('rainwater-glass');
  const C = ctx.colliders;
  const blue = istd({ color: 0x1e6fd0, roughness: 0.35, metalness: 0.2, wet: 1 }); blue.name = 'pipe-rain';
  const green = istd({ color: 0x139a52, roughness: 0.35, metalness: 0.2, wet: 1 }); green.name = 'pipe-reclaim';
  const grey = istd({ color: 0x777b80, roughness: 0.5, wet: 1 }); grey.name = 'pipe-runoff';
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x3a9ad8, roughness: 0.08, transparent: true, opacity: 0.72, envMapIntensity: 1.2 }); waterMat.name = 'tank-water';
  const murky = new THREE.MeshPhysicalMaterial({ color: 0x7a6a48, roughness: 0.2, transparent: true, opacity: 0.8 }); murky.name = 'murky';
  const clearish = new THREE.MeshPhysicalMaterial({ color: 0x6aa0a8, roughness: 0.1, transparent: true, opacity: 0.7 }); clearish.name = 'clearish';
  // ---------- sandstone exhibit floor (+ the viewing strip along the wash glass), kerb + bollards on the lane side
  k.box(SF.stone, Z.x0, 0, Z.z0, XL, 0.05, Z.z1, SPAN.stone);
  // demonstration canopy over the visitor walk: a clean roof feeding the downpipe
  const cy = 3.0;
  for (const z of [Z.z1 - 0.3, (Z.z0 + Z.z1) / 2, Z.z0 + 0.3]) k.cyl(P.steel, Z.x0 + 0.2, 0, z, 0.06, cy, 10);
  k.box(P.membrane, Z.x0, cy, Z.z0 + 0.1, XW + 0.9, cy + 0.1, Z.z1 - 0.1, 2);
  k.box(blue, XW + 0.8, cy - 0.12, Z.z0 + 0.1, XW + 0.95, cy, Z.z1 - 0.1, 1);   // gutter
  C.addBox(Z.x0 + 0.1, Z.z0 + 0.2, Z.x0 + 0.3, Z.z1 - 0.2, { y1: cy, tag: 'canopy-posts' });
  k.box(P.coping, XL, 0, Z.z0, XL + 0.2, 0.18, Z.z1, 1);
  for (let z = Z.z1 - 0.6; z > Z.z0; z -= 2.1) bollard(k, P, XL + 0.1, z, 0.9);
  C.addBox(XL, Z.z0, XL + 0.2, Z.z1, { y1: 0.2, tag: 'kerb' });
  // component z bands (north = -z)
  const ffz = Z.z1 - 2.25, bz1 = Z.z1 - 2.85, bz0 = bz1 - 2.0, r1 = bz0 - 0.55, r2 = r1 - 1.05;
  // ---------- 1. downpipe from the canopy gutter (blue = harvested rainwater; the main roofs feed the tank underground)
  const ffx = XW + 0.65, fx = XW + 1.65;
  k.strut(blue, [XW + 0.87, cy - 0.1, ffz], [ffx, 2.9, ffz], 0.07);
  k.strut(blue, [ffx, 2.9, ffz], [ffx, 2.75, ffz], 0.07);
  // ---------- 2. first-flush diverter (clear chamber with a float ball)
  glassK.add(P.glass, new THREE.CylinderGeometry(0.13, 0.13, 2.4, 16, 1, true), { pos: [ffx, 1.4, ffz] });
  k.cyl(blue, ffx, 0.05, ffz, 0.16, 0.15, 14); k.cyl(blue, ffx, 2.6, ffz, 0.16, 0.15, 14);
  const ffWater = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 14).translate(0, 0.5, 0), murky); ffWater.position.set(ffx, 0.2, ffz); grp.add(ffWater);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), istd({ color: 0xf26522, roughness: 0.4 })); ball.position.set(ffx, 0.3, ffz); grp.add(ball);
  k.strut(blue, [ffx, 2.65, ffz], [fx, 2.65, ffz], 0.06);
  // ---------- 3. leaf screen + sand/carbon filter vessel (cutaway)
  const fz = ffz;
  glassK.add(P.glass, new THREE.CylinderGeometry(0.4, 0.4, 1.9, 20, 1, true), { pos: [fx, 1.0, fz] });
  const layer = (y0, h, color, name) => { const m = istd({ color, roughness: 0.95 }); m.name = name; k.cyl(m, fx, y0, fz, 0.38, h, 20); };
  layer(0.06, 0.35, 0x8a8f94, 'gravel'); layer(0.41, 0.5, 0xd9c08a, 'sand'); layer(0.91, 0.3, 0x1b1b1b, 'carbon');
  const leaf = istd({ color: 0x2e7d32, roughness: 0.7, wireframe: true }); leaf.name = 'leaf-screen';
  k.add(leaf, new THREE.CircleGeometry(0.38, 16), { pos: [fx, 1.75, fz], rot: [-Math.PI / 2, 0, 0] });
  k.cyl(P.steel, fx, 1.95, fz, 0.42, 0.06, 20);
  const filterWater = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 1, 20).translate(0, 0.5, 0), waterMat); filterWater.position.set(fx, 1.21, fz); grp.add(filterWater);
  k.strut(blue, [fx, 0.3, fz - 0.4], [fx, 0.3, bz1 + 0.1], 0.06); k.strut(blue, [fx, 0.3, bz1 + 0.1], [fx, 1.5, bz1 - 0.3], 0.06);
  // ---------- 4. storage tank in a landscaped berm, glass-fronted section facing the visitors (west)
  const bx0 = XW + 0.4, bx1 = XL - 0.15, bh = 1.6;
  k.box(P.soil, bx0, 0, bz0, bx1, bh - 0.05, bz1, 2);
  k.box(P.M.lawnSoil, bx0, bh - 0.05, bz0, bx1, bh, bz1, 2);
  k.box(P.concrete, bx0 + 0.1, 0.05, bz0 + 0.25, bx1 - 0.25, bh - 0.25, bz0 + 0.45, 1);   // tank walls
  k.box(P.concrete, bx0 + 0.1, 0.05, bz1 - 0.45, bx1 - 0.25, bh - 0.25, bz1 - 0.25, 1);
  k.box(P.concrete, bx0 + 0.1, bh - 0.3, bz0 + 0.25, bx1 - 0.25, bh - 0.2, bz1 - 0.25, 1);
  const cut = istd({ color: 0x5a4632, roughness: 1 }); cut.name = 'soil-section';
  k.box(cut, bx0 + 0.05, 0.05, bz0, bx0 + 0.06, bh, bz0 + 0.25, 1); k.box(cut, bx0 + 0.05, 0.05, bz1 - 0.25, bx0 + 0.06, bh, bz1, 1);
  glassK.add(P.glass, new THREE.PlaneGeometry(bz1 - bz0, bh - 0.05), { pos: [bx0, (bh + 0.05) / 2, (bz0 + bz1) / 2], rot: [0, -Math.PI / 2, 0] });
  k.box(P.gunmetal, bx0 - 0.05, 0, bz0 - 0.05, bx0 + 0.02, 0.08, bz1 + 0.05, 1);
  const tankWater = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0 - 0.4, 1, bz1 - bz0 - 0.75).translate(0, 0.5, 0), waterMat); tankWater.position.set((bx0 + bx1) / 2 - 0.05, 0.06, (bz0 + bz1) / 2); grp.add(tankWater);
  const TANK_H = bh - 0.4;
  // level gauge on the glass
  const gaugeTex = canvasTex(64, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i <= 10; i++) { const y = h - 8 - i * (h - 16) / 10; g.fillRect(0, y, i % 5 ? 20 : 36, 3); if (i % 5 === 0) { g.font = '700 18px Arial'; g.fillText(`${i * 10}%`, 6, y - 6); } } });
  k.add(istd({ map: gaugeTex, transparent: true }), new THREE.PlaneGeometry(0.16, TANK_H), { pos: [bx0 - 0.01, 0.06 + TANK_H / 2, bz1 - 0.55], rot: [0, -Math.PI / 2, 0] });
  // pump on the berm + delivery to the spot-free rinse arch (inside the tunnel)
  const px = bx1 - 0.6, pz = (bz0 + bz1) / 2;
  k.box(blue, px - 0.4, bh, pz - 0.3, px + 0.4, bh + 0.45, pz + 0.3, 1); k.cyl(P.steel, px, bh + 0.45, pz, 0.1, 0.2, 10);
  k.strut(blue, [px, bh + 0.6, pz], [XL - 0.1, bh + 0.6, pz], 0.05); k.strut(blue, [XL - 0.1, bh + 0.6, pz], [XL - 0.1, 0.05, pz], 0.05);   // to the RO rinse, underground
  C.addBox(bx0, bz0, bx1, bz1, { y1: 1.8, tag: 'berm' });
  // ---------- 5. wash reclaim cluster: settling tanks → oil separator → filtration → clear tank → reuse
  const silt = istd({ color: 0x4d3b26, roughness: 1 }); silt.name = 'silt';
  for (let i = 0; i < 3; i++) {
    const cx = XW + 0.65 + i * 0.65;
    glassK.add(P.glass, new THREE.BoxGeometry(0.58, 1.3, 0.8), { pos: [cx, 0.7, r1] });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.95 - i * 0.05, 0.76).translate(0, (0.95 - i * 0.05) / 2, 0), i === 0 ? murky : i === 1 ? clearish : waterMat); m.position.set(cx, 0.06, r1); grp.add(m);
    k.box(silt, cx - 0.27, 0.06, r1 - 0.38, cx + 0.27, 0.06 + 0.18 - i * 0.05, r1 + 0.38, 1);
  }
  const sx = XW + 0.6;
  k.box(P.psoYellow, sx - 0.3, 0.05, r2 - 0.3, sx + 0.3, 1.3, r2 + 0.3, 1);       // oil separator
  const oil = istd({ color: 0x2b1a08, roughness: 0.1 }); oil.name = 'skimmed-oil';
  k.box(oil, sx - 0.28, 1.3, r2 - 0.28, sx + 0.28, 1.32, r2 + 0.28, 1);
  for (let i = 0; i < 2; i++) { k.cyl(P.white, sx + 0.6 + i * 0.42, 0.05, r2, 0.17, 1.5, 16); k.cyl(P.steel, sx + 0.6 + i * 0.42, 1.55, r2, 0.19, 0.06, 16); }
  const ctx_ = XL - 0.45;
  k.cyl(green, ctx_, 0.05, r2, 0.3, 1.4, 20);
  k.strut(green, [XL - 0.1, 0.05, r1], [XL - 0.1, 0.3, r1], 0.06); k.strut(green, [XL - 0.1, 0.3, r1], [XW + 0.35 + 3 * 0.65, 0.3, r1], 0.06);   // wash drains in, underground
  k.strut(green, [ctx_, 1.5, r2], [ctx_, 1.8, r2], 0.05); k.strut(green, [ctx_, 1.8, r2], [XL - 0.1, 1.8, r2], 0.05); k.strut(green, [XL - 0.1, 1.8, r2], [XL - 0.1, 0.05, r2], 0.05);
  k.box(P.darkOut, XL - 0.3, 0, Z.z0 + 0.3, XL, 0.08, bz1, 1);   // service duct cover to the wash plant room
  C.addBox(XW + 0.3, r2 - 0.4, XL, r1 + 0.45, { y1: 1.6, tag: 'tanks' });
  // ---------- forecourt run-off → interceptor (never harvested), by the lane
  const ix = XL - 0.45, iz = Z.z1 - 0.45;
  k.cyl(P.darkOut, ix, 0.05, iz, 0.3, 0.03, 18);
  k.strut(grey, [ix, 0.08, iz], [XL + 0.18, 0.08, iz], 0.05);
  // ---------- step plaques along the visitor edge, facing west
  const px0 = XW + 0.08;
  const steps = [
    [ffz + 0.55, '1', 'Roof downpipes', 'Clean roofs only'], [ffz - 0.05, '2', 'First-flush diverter', 'First 1 mm of each storm dumped'],
    [ffz - 0.6, '3', 'Leaf screen + sand/carbon', 'Filters leaves, dust, odour'], [bz1 - 0.35, '4', 'Storage tank 50 m³', 'Level = SIMULATED model'],
    [bz0 + 0.35, '5', 'Pump → spot-free rinse', 'Soft rainwater feeds the RO'], [r1 + 0.1, '6', 'Settling tanks', 'Wash water, grit settles out'],
    [r2 + 0.45, '7', 'Oil separator', 'Skims oil from wash water'], [r2 - 0.25, '8', 'Filtration → reuse', 'Back to the wash arches'],
    [Z.z1 - 0.3, 'X', 'Forecourt run-off', 'To the oil-water interceptor, never harvested'],
  ];
  for (const [z, n, en, sub] of steps) {
    const tex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = n === 'X' ? '#5a5f66' : '#12509E'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFD520'; g.beginPath(); g.arc(30, 30, 22, 0, 7); g.fill(); fitText(g, n, 30, 31, 30, 28, { color: '#12509E', weight: 900 }); fitText(g, en, 140, 30, 160, 22); fitText(g, sub, w / 2, 88, w - 16, 18, { weight: 500, color: '#dbe9ff' }); });
    const m = istd({ map: tex, roughness: 0.5 }); m.name = 'plaque';
    k.cyl(P.steel, px0, 0, z, 0.025, 0.85, 6);
    k.add(m, new THREE.PlaneGeometry(0.46, 0.23), { pos: [px0 - 0.03, 0.95, z], rot: [0, -Math.PI / 2, 0.5], order: 'YXZ' });
  }
  bench(k, P, Z.x0 + 0.6, (bz0 + bz1) / 2, Math.PI / 2, 1.6);
  // ---------- main screen
  const est = annualEstimate();
  let screen = null;
  if (ctx.screens) {
    screen = ctx.screens.create({ id: 'rainwater', w: 2.0, h: 1.125, px: 512, hz: 2, emissive: 1.2, maxDist: 60, draw: (g, W, H) => drawWater(g, W, H, water, est, ctx) });
    screen.mesh.position.set(RW_SCREEN.x, RW_SCREEN.y, RW_SCREEN.z); screen.mesh.rotation.y = RW_SCREEN.ry; grp.add(screen.mesh);
    k.box(P.darkOut, RW_SCREEN.x + 0.02, RW_SCREEN.y - 0.62, RW_SCREEN.z - 1.06, RW_SCREEN.x + 0.08, RW_SCREEN.y + 0.62, RW_SCREEN.z + 1.06, 1);
    k.box(P.darkOut, RW_SCREEN.x + 0.02, 0, RW_SCREEN.z - 0.06, RW_SCREEN.x + 0.08, RW_SCREEN.y - 0.62, RW_SCREEN.z + 0.06, 1);
  }
  const glow = nightEmissive(nightList, 0x6fd0ff, 0.3, 1.6, { name: 'tank-glow' });
  k.box(glow, bx0 + 0.1, 0.06, bz0 + 0.45, bx0 + 0.12, 0.1, bz1 - 0.45, 1);
  k.build(grp, { cast: true }); glassK.build(grp, { cast: false, receive: false });

  // ---------- animation: tank level, first flush, filter wetness
  const surf = { level: water?.state.tankFrac ?? 0.12 };
  ctx.addSystem('rainwater', (dt, t) => {
    if (!water) return;
    const st = water.state;
    surf.level += (st.tankFrac - surf.level) * Math.min(1, dt * 2);
    tankWater.scale.y = Math.max(0.01, surf.level * TANK_H);
    const raining = st.rainMmPerH > 0;
    const flushFrac = 1 - st.flushLeftL / Math.max(1, water.opts.firstFlushMm * st.area);
    ffWater.scale.y = Math.max(0.01, flushFrac * 2.1); ball.position.y = 0.3 + flushFrac * 2.1;
    filterWater.scale.y = raining ? 0.5 + 0.03 * Math.sin(t * 6) : Math.max(0.01, filterWater.scale.y - dt * 0.05);
    waterMat.emissive.setRGB(0, 0.05 * U.uNight.value, 0.12 * U.uNight.value);
  }, { hz: 15, near: { x: (Z.x0 + Z.x1) / 2, z: (Z.z0 + Z.z1) / 2, r: 80 } });
  ctx.addArea('rainwater', 'Rainwater & water-saving corner', Z);
  return { group: grp, screen };
}

function drawWater(g, W, H, water, est, ctx) {
  g.fillStyle = '#031424'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0b4a80'; g.fillRect(0, 0, W, H * 0.16);
  fitText(g, 'Water saved today · پانی کی بچت', W / 2, H * 0.08, W * 0.9, 30);
  if (!water) return;
  const s = water.state;
  const tiles = [['Rain harvested', `${Math.round(s.harvestedToday).toLocaleString('en-US')} L`, '#7fd3ff'], ['Reused (wash + rain)', `${Math.round(s.reclaimedToday + s.rainUsedToday).toLocaleString('en-US')} L`, '#3cff8f'], ['Fresh water saved', `${s.freshSavedPct.toFixed(0)} %`, '#FFD520']];
  tiles.forEach(([a, b, c], i) => { const x = W * (0.03 + i * 0.325); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, H * 0.21, W * 0.3, H * 0.3); fitText(g, a, x + W * 0.15, H * 0.27, W * 0.28, 18, { color: '#b9d3ea', weight: 500 }); fitText(g, b, x + W * 0.15, H * 0.41, W * 0.28, 40, { color: c, weight: 800 }); });
  const rain = ctx.services.weather?.get?.().rain ?? 0;
  fitText(g, `Tank ${(s.tankFrac * 100).toFixed(0)} %  ·  rain now ${s.rainMmPerH.toFixed(1)} mm/h  ·  ${s.flow === 'first-flush' ? 'first flush diverting' : s.flow === 'filling' ? 'tank filling' : rain > 0 ? 'raining' : 'dry'}`, W / 2, H * 0.6, W * 0.92, 20, { color: '#e6f0fa', weight: 600 });
  fitText(g, `A typical year (Hyderabad ≈ ${water.opts.annualRainMm} mm rain): recycling covers ${est.recyclePct.toFixed(0)} % of wash water,`, W / 2, H * 0.72, W * 0.94, 17, { color: '#cfe3f5', weight: 500 });
  fitText(g, `harvested rain only ${est.rainPct.toFixed(0)} % — most of the saving comes from wash-water recycling.`, W / 2, H * 0.8, W * 0.94, 17, { color: '#cfe3f5', weight: 500 });
  fitText(g, 'SIMULATED · model and assumptions in docs/SIM_MODELS_WATER.md', W / 2, H * 0.92, W * 0.9, 15, { color: '#6a7d90', weight: 500 });
}
