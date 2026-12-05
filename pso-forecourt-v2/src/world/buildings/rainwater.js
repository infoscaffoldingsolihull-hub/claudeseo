// RAINWATER HARVESTING & WATER-SAVING CORNER (WS5.6). A cutaway exhibit beside
// the AutoWash: roof downpipes → first-flush diverter → leaf screen + sand/carbon
// filter → storage tank behind glass (the "underground" tank shown in a section
// through a landscaped berm; its level follows the SIMULATED water model) → pump
// → spot-free rinse. Second row: the wash reclaim (settling tanks, oil separator,
// filtration, clear-water tank) → reuse. Forecourt run-off goes to the
// oil-water interceptor and never to harvesting (§3.4).
import * as THREE from 'three';
import { ZONES } from '../../site/plan.js';
import { U } from '../../engine/materials.js';
import { annualEstimate } from '../../sim/water.js';
import { createKit, canvasTex, fitText, istd, nightEmissive } from './common.js';
import { palette, bollard, bench } from './props.js';

const Z = ZONES.rainwater;
export const RW_SCREEN = { x: -61.2, y: 2.0, z: -15.2 };

export function buildRainwater(ctx, root, nightList, rng, water) {
  const P = palette();
  const grp = new THREE.Group(); grp.name = 'rainwater-corner'; root.add(grp);
  const k = createKit('rainwater'), glassK = createKit('rainwater-glass');
  const C = ctx.colliders;
  const blue = istd({ color: 0x1e6fd0, roughness: 0.35, metalness: 0.2, wet: 1 }); blue.name = 'pipe-rain';
  const green = istd({ color: 0x139a52, roughness: 0.35, metalness: 0.2, wet: 1 }); green.name = 'pipe-reclaim';
  const grey = istd({ color: 0x777b80, roughness: 0.5, wet: 1 }); grey.name = 'pipe-runoff';
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x3a9ad8, roughness: 0.08, transparent: true, opacity: 0.72, envMapIntensity: 1.2 }); waterMat.name = 'tank-water';
  const murky = new THREE.MeshPhysicalMaterial({ color: 0x7a6a48, roughness: 0.2, transparent: true, opacity: 0.8 }); murky.name = 'murky';
  const clearish = new THREE.MeshPhysicalMaterial({ color: 0x6aa0a8, roughness: 0.1, transparent: true, opacity: 0.7 }); clearish.name = 'clearish';
  // ---------- exhibit floor + kerb + bollards on the vehicle side
  k.box(P.concrete, Z.x0, 0, Z.z0, Z.x1, 0.05, Z.z1, 2);
  k.box(P.coping, Z.x1, 0, Z.z0, Z.x1 + 0.25, 0.18, Z.z1, 1);
  for (let z = Z.z0 + 1; z < Z.z1; z += 2.5) bollard(k, P, Z.x1 + 0.6, z, 0.9);
  C.addBox(Z.x1, Z.z0, Z.x1 + 0.25, Z.z1, { y1: 0.2, tag: 'kerb' });
  // ---------- 1. downpipe from the wash-tunnel roof (blue = harvested rainwater)
  k.strut(blue, [-71.2, 5.3, -18.4], [-64.6, 4.0, -18.4], 0.07);
  k.strut(blue, [-64.6, 4.0, -18.4], [-64.6, 2.75, -18.4], 0.07);
  // ---------- 2. first-flush diverter (clear chamber with a float ball)
  const ffx = -64.6, ffz = -18.4;
  glassK.add(P.glass, new THREE.CylinderGeometry(0.13, 0.13, 2.4, 16, 1, true), { pos: [ffx, 1.4, ffz] });
  k.cyl(blue, ffx, 0.05, ffz, 0.16, 0.15, 14); k.cyl(blue, ffx, 2.6, ffz, 0.16, 0.15, 14);
  const ffWater = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 14).translate(0, 0.5, 0), murky); ffWater.position.set(ffx, 0.2, ffz); grp.add(ffWater);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), istd({ color: 0xf26522, roughness: 0.4 })); ball.position.set(ffx, 0.3, ffz); grp.add(ball);
  k.strut(blue, [ffx, 2.65, ffz], [-62.5, 2.65, ffz], 0.06);
  // ---------- 3. leaf screen + sand/carbon filter vessel (cutaway)
  const fx = -62.5, fz = -18.4;
  glassK.add(P.glass, new THREE.CylinderGeometry(0.45, 0.45, 1.9, 20, 1, true), { pos: [fx, 1.0, fz] });
  const layer = (y0, h, color, name) => { const m = istd({ color, roughness: 0.95 }); m.name = name; k.cyl(m, fx, y0, fz, 0.43, h, 20); };
  layer(0.06, 0.35, 0x8a8f94, 'gravel'); layer(0.41, 0.5, 0xd9c08a, 'sand'); layer(0.91, 0.3, 0x1b1b1b, 'carbon');
  const leaf = istd({ color: 0x2e7d32, roughness: 0.7, wireframe: true }); leaf.name = 'leaf-screen';
  k.add(leaf, new THREE.CircleGeometry(0.43, 16), { pos: [fx, 1.75, fz], rot: [-Math.PI / 2, 0, 0] });
  k.cyl(P.steel, fx, 1.95, fz, 0.47, 0.06, 20);
  const filterWater = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 20).translate(0, 0.5, 0), waterMat); filterWater.position.set(fx, 1.21, fz); grp.add(filterWater);
  k.strut(blue, [fx, 0.3, fz - 0.45], [fx, 0.3, -19.0], 0.06); k.strut(blue, [fx, 0.3, -19.0], [-60.0, 1.7, -19.3], 0.06);
  // ---------- 4. storage tank in a landscaped berm, glass-fronted section
  const bx0 = -61.0, bx1 = -56.6, bz0 = -27.0, bz1 = -19.6, bh = 1.6;
  k.box(P.soil, bx0, 0, bz0, bx1, bh - 0.05, bz1 - 0.05, 2);
  k.box(P.M.lawnSoil, bx0, bh - 0.05, bz0, bx1, bh, bz1, 2);
  k.box(P.concrete, bx0 + 0.25, 0.05, bz0 + 0.3, bx0 + 0.45, bh - 0.25, bz1 - 0.1, 1);   // tank walls
  k.box(P.concrete, bx1 - 0.45, 0.05, bz0 + 0.3, bx1 - 0.25, bh - 0.25, bz1 - 0.1, 1);
  k.box(P.concrete, bx0 + 0.25, bh - 0.3, bz0 + 0.3, bx1 - 0.25, bh - 0.2, bz1 - 0.1, 1);
  const cut = istd({ color: 0x5a4632, roughness: 1 }); cut.name = 'soil-section';
  k.box(cut, bx0, 0.05, bz1 - 0.06, bx0 + 0.25, bh, bz1 - 0.05, 1); k.box(cut, bx1 - 0.25, 0.05, bz1 - 0.06, bx1, bh, bz1 - 0.05, 1);
  glassK.add(P.glass, new THREE.PlaneGeometry(bx1 - bx0, bh - 0.05), { pos: [(bx0 + bx1) / 2, (bh + 0.05) / 2, bz1] });
  k.box(P.gunmetal, bx0 - 0.05, 0, bz1 - 0.02, bx1 + 0.05, 0.08, bz1 + 0.05, 1);
  const tankWater = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0 - 0.7, 1, bz1 - bz0 - 0.45).translate(0, 0.5, 0), waterMat); tankWater.position.set((bx0 + bx1) / 2, 0.06, (bz0 + bz1) / 2 + 0.1); grp.add(tankWater);
  const TANK_H = bh - 0.4;
  // level gauge on the glass
  const gaugeTex = canvasTex(64, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i <= 10; i++) { const y = h - 8 - i * (h - 16) / 10; g.fillRect(0, y, i % 5 ? 20 : 36, 3); if (i % 5 === 0) { g.font = '700 18px Arial'; g.fillText(`${i * 10}%`, 6, y - 6); } } });
  k.add(istd({ map: gaugeTex, transparent: true }), new THREE.PlaneGeometry(0.16, TANK_H), { pos: [bx0 + 0.6, 0.06 + TANK_H / 2, bz1 + 0.01] });
  // pump on the berm + delivery to the spot-free rinse
  k.box(blue, -58.6, bh, -24.5, -57.8, bh + 0.45, -23.9, 1); k.cyl(P.steel, -58.2, bh + 0.45, -24.2, 0.1, 0.2, 10);
  k.strut(blue, [-58.2, bh + 0.6, -24.2], [-58.2, 2.9, -24.2], 0.05); k.strut(blue, [-58.2, 2.9, -24.2], [-71.2, 2.9, -24.2], 0.05);
  C.addBox(bx0, bz0, bx1, bz1, { y1: 1.8, tag: 'berm' });
  // ---------- 5. wash reclaim row: settling tanks → oil separator → filtration → clear tank → reuse
  const rz = -28.6;
  for (let i = 0; i < 3; i++) {
    const x0 = -65.6 + i * 1.15;
    glassK.add(P.glass, new THREE.BoxGeometry(1.0, 1.3, 1.2), { pos: [x0 + 0.5, 0.7, rz] });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.95 - i * 0.05, 1.16).translate(0, (0.95 - i * 0.05) / 2, 0), i === 0 ? murky : i === 1 ? clearish : waterMat); m.position.set(x0 + 0.5, 0.06, rz); grp.add(m);
    const silt = istd({ color: 0x4d3b26, roughness: 1 }); silt.name = 'silt';
    k.box(silt, x0 + 0.03, 0.06, rz - 0.57, x0 + 0.97, 0.06 + 0.18 - i * 0.05, rz + 0.57, 1);
  }
  k.box(P.psoYellow, -62.0, 0.05, rz - 0.6, -60.9, 1.3, rz + 0.6, 1);       // oil separator
  const oil = istd({ color: 0x2b1a08, roughness: 0.1 }); oil.name = 'skimmed-oil';
  k.box(oil, -61.95, 1.3, rz - 0.55, -60.95, 1.32, rz + 0.55, 1);
  for (let i = 0; i < 2; i++) { k.cyl(P.white, -60.2 + i * 0.6, 0.05, rz, 0.24, 1.5, 16); k.cyl(P.steel, -60.2 + i * 0.6, 1.55, rz, 0.26, 0.06, 16); }
  k.cyl(green, -58.0, 0.05, rz, 0.6, 1.4, 20);
  k.strut(green, [-71.2, 0.3, -28.6], [-65.6, 0.3, rz], 0.06);
  k.strut(green, [-58.0, 1.5, rz], [-58.0, 3.3, rz], 0.05); k.strut(green, [-58.0, 3.3, rz], [-71.2, 3.3, rz], 0.05);
  C.addBox(-65.7, rz - 0.65, -57.3, rz + 0.65, { y1: 1.6, tag: 'tanks' });
  // ---------- forecourt run-off → interceptor (never harvested)
  k.cyl(P.darkOut, -57.4, 0.05, -15.2, 0.4, 0.03, 18);
  k.strut(grey, [-57.4, 0.08, -15.2], [-55.9, 0.08, -15.2], 0.05);
  // ---------- step plaques
  const steps = [
    [ffx, -17.9, '1', 'Roof & canopy downpipes', 'Clean roofs only'], [ffx + 0.9, -17.9, '2', 'First-flush diverter', 'First 1 mm of each storm dumped'],
    [fx + 0.7, -17.9, '3', 'Leaf screen + sand/carbon', 'Filters leaves, dust, odour'], [-58.8, -19.45, '4', 'Storage tank 50 m³', 'Level = SIMULATED model'],
    [-57.6, -19.45, '5', 'Pump → spot-free rinse', 'Soft rainwater feeds the RO'], [-64.2, -27.9, '6', 'Settling tanks', 'Wash water, grit settles out'],
    [-61.4, -27.9, '7', 'Oil separator', 'Skims oil from wash water'], [-59.3, -27.9, '8', 'Filtration → reuse', 'Back to the wash arches'],
    [-57.4, -14.7, 'X', 'Forecourt run-off', 'To the oil-water interceptor, never harvested'],
  ];
  for (const [x, z, n, en, sub] of steps) {
    const tex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = n === 'X' ? '#5a5f66' : '#12509E'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFD520'; g.beginPath(); g.arc(30, 30, 22, 0, 7); g.fill(); fitText(g, n, 30, 31, 30, 28, { color: '#12509E', weight: 900 }); fitText(g, en, 140, 30, 160, 22); fitText(g, sub, w / 2, 88, w - 16, 18, { weight: 500, color: '#dbe9ff' }); });
    const m = istd({ map: tex, roughness: 0.5 }); m.name = 'plaque';
    k.cyl(P.steel, x, 0, z, 0.025, 0.85, 6);
    k.add(m, new THREE.PlaneGeometry(0.5, 0.25), { pos: [x, 0.95, z + 0.03], rot: [-0.5, 0, 0] });
  }
  bench(k, P, -62.5, -14.6, 0, 1.8);
  // ---------- main screen
  const est = annualEstimate();
  let screen = null;
  if (ctx.screens) {
    screen = ctx.screens.create({ id: 'rainwater', w: 2.6, h: 1.46, px: 512, hz: 2, emissive: 1.2, maxDist: 60, draw: (g, W, H) => drawWater(g, W, H, water, est, ctx) });
    screen.mesh.position.set(RW_SCREEN.x, RW_SCREEN.y, RW_SCREEN.z); grp.add(screen.mesh);
    k.box(P.darkOut, RW_SCREEN.x - 1.38, RW_SCREEN.y - 0.8, RW_SCREEN.z - 0.08, RW_SCREEN.x + 1.38, RW_SCREEN.y + 0.8, RW_SCREEN.z - 0.02, 1);
    k.box(P.darkOut, RW_SCREEN.x - 0.06, 0, RW_SCREEN.z - 0.08, RW_SCREEN.x + 0.06, RW_SCREEN.y - 0.8, RW_SCREEN.z - 0.02, 1);
  }
  const glow = nightEmissive(nightList, 0x6fd0ff, 0.3, 1.6, { name: 'tank-glow' });
  k.box(glow, bx0 + 0.45, 0.06, bz1 - 0.12, bx1 - 0.45, 0.1, bz1 - 0.1, 1);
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
  }, { hz: 15, near: { x: -61, z: -22, r: 80 } });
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
