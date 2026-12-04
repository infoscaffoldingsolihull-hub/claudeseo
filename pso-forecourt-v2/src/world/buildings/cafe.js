// VIBE CAFÉ interior (WS5.2, R13, R24): barista counter with an espresso machine
// (steam), karak-chai station with a brass patila, pastry display with warm
// light, hot-food warmer, menu boards and a pickup board (ctx.screens), window
// bar facing the canopy, booths, family table, high table with charging sockets,
// pendant lights, the VIBE black feature wall with the logo on a white lit
// panel, plants. All-electric kitchen (§3.4).
import * as THREE from 'three';
import { ZONES } from '../../site/plan.js';
import { FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { createKit, canvasTex, fitText, nightEmissive, istd } from './common.js';
import { palette, pot, chair, stool, table, cup, extinguisher } from './props.js';
import { packagingAtlas, atlasMaterial, productGeos, createShelfStock, CAT } from './products.js';
import { FL, CEIL } from './shell.js';

export const CAFE = { x0: ZONES.vibe.x0, x1: ZONES.vibe.x1, z0: 0, z1: 14 };
export const COUNTER = { z0: 10.4, z1: 11.2, x0: 0, x1: 15.2, back: 13.3 };
export const STATIONS = {
  pos: { x: 7.0, z: 11.9 }, espresso: { x: 8.6, z: 11.9 }, grinder: { x: 9.8, z: 11.9 }, chai: { x: 13.4, z: 12.6 },
  pastry: { x: 2.5, z: 11.9 }, warmer: { x: 5.0, z: 11.9 }, pickup: { x: 14.6, z: 11.9 }, sink: { x: 11.4, z: 12.6 },
};
export const ORDER_SPOT = { x: 7.0, z: 9.7 };
export const PICKUP_SPOT = { x: 14.6, z: 9.7 };

export function buildCafe(ctx, root, nightList, rng) {
  const P = palette();
  const grp = new THREE.Group(); grp.name = 'vibe-interior'; root.add(grp);
  const detail = new THREE.Group(); detail.name = 'vibe-detail'; grp.add(detail);
  const k = createKit('vibe'), kd = createKit('vibe-detail');
  const C = ctx.colliders;
  const seats = [];

  // ---------- ceiling: warm timber slats over a dark plenum
  k.box(P.blackIn, CAFE.x0, CEIL + 0.2, 0, CAFE.x1, CEIL + 0.25, 20, 2);
  for (let x = CAFE.x0 + 0.15; x < CAFE.x1; x += 0.3) k.box(P.wood, x, CEIL - 0.12, 0.2, x + 0.08, CEIL + 0.18, 13.9, 1.2);
  // ---------- walls: washroom-block wall (x = 18), kitchen feature wall (z = 14)
  k.box(P.plasterIn, 17.85, FL, 0.2, 18.15, CEIL + 0.2, 20, 3);
  C.addBox(17.85, 0.2, 18.15, 20, { tag: 'wall' });
  k.box(P.blackIn, CAFE.x0, FL, 13.9, CAFE.x1 - 0.15, CEIL + 0.2, 14.15, 2);
  C.addBox(CAFE.x0, 13.9, 17.85, 14.15, { tag: 'wall' });
  // feature-wall detail: vertical brass fins + logo panel + staff-only door
  for (let x = -5.6; x < -0.2; x += 0.45) k.box(P.brass, x, 0.4, 13.86, x + 0.03, 3.6, 13.9, 1);
  const logoTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); drawLogo(g, 'vibe', w * 0.1, h * 0.05, w * 0.8, h * 0.9); });
  const logoMat = new THREE.MeshStandardMaterial({ map: logoTex, emissiveMap: logoTex, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.3 });
  logoMat.userData.night = { day: 0.7, night: 1.1 }; nightList.push(logoMat); logoMat.name = 'vibe-wall-logo';
  k.add(logoMat, new THREE.PlaneGeometry(2.4, 1.2), { pos: [-2.9, 2.35, 13.84], rot: [0, Math.PI, 0] });
  k.box(P.brass, -4.15, 1.7, 13.82, -1.65, 1.74, 13.86, 1); k.box(P.brass, -4.15, 2.96, 13.82, -1.65, 3.0, 13.86, 1);
  k.box(P.woodDark, 16.2, FL, 13.85, 17.3, 2.1, 13.9, 1);
  const staffTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#222'; g.fillRect(0, 0, w, h); fitText(g, 'Staff only · صرف عملہ', w / 2, h / 2, w - 16, 28, { color: '#ddd' }); });
  k.add(istd({ map: staffTex }), new THREE.PlaneGeometry(0.7, 0.18), { pos: [16.75, 1.6, 13.84], rot: [0, Math.PI, 0] });

  // ---------- barista counter (front) + back bar
  const cz0 = COUNTER.z0, cz1 = COUNTER.z1;
  k.box(P.woodDark, COUNTER.x0, FL, cz0, COUNTER.x1, 1.0, cz1, 1);
  k.box(P.blackIn, COUNTER.x0 - 0.05, 1.0, cz0 - 0.08, COUNTER.x1 + 0.05, 1.05, cz1 + 0.05, 1);   // stone top
  const glow = nightEmissive(nightList, 0xffb766, 0.6, 1.8, { name: 'counter-underglow' });
  k.box(glow, COUNTER.x0, 0.06, cz0 - 0.02, COUNTER.x1, 0.09, cz0, 1);
  for (let x = COUNTER.x0 + 0.1; x < COUNTER.x1; x += 0.16) k.box(P.wood, x, 0.12, cz0 - 0.05, x + 0.1, 0.96, cz0, 1);   // fluted front
  k.box(P.blackIn, 0, FL, COUNTER.back, 15.5, 0.95, 13.9, 1);
  k.box(P.steelIn, 0, 0.95, COUNTER.back - 0.02, 15.5, 0.98, 13.9, 1);
  // open shelves over the back bar with jars and cups
  for (const y of [1.6, 2.0]) k.box(P.wood, 0.2, y, 13.55, 15.2, y + 0.04, 13.88, 1);
  const jar = istd({ color: 0xd8c9a8, roughness: 0.2, transparent: true, opacity: 0.85 }); jar.name = 'jar';
  for (let i = 0; i < 26; i++) { const x = 0.5 + i * 0.57; kd.cyl(i % 3 ? P.ceramic : jar, x, i % 2 ? 1.64 : 2.04, 13.7, 0.06, 0.16, 10); }
  C.addBox(COUNTER.x0 - 0.05, cz0 - 0.1, COUNTER.x1 + 0.05, cz1 + 0.05, { y1: 1.1, tag: 'counter' });
  C.addBox(0, COUNTER.back, 15.5, 13.9, { y1: 1.0, tag: 'counter' });
  C.addBox(15.2, cz0 - 0.1, 17.85, cz0 + 0.1, { y1: 1.0, tag: 'counter-gate' }); // staff gate: barista side is staff only
  k.box(P.woodDark, 15.25, FL, cz0 - 0.05, 17.8, 1.0, cz0 + 0.05, 1);
  C.addBox(CAFE.x0, cz0 - 0.1, COUNTER.x0, cz0 + 0.1, { y1: 1.0, tag: 'counter-gate' });
  k.box(P.woodDark, -0.2, FL, cz0, 0, 1.0, 13.3, 1);

  // espresso machine (twin group) + grinder + knock box
  const ex = STATIONS.espresso.x, ez = cz0 + 0.45;
  k.box(P.steelIn, ex - 0.4, 1.05, ez - 0.25, ex + 0.4, 1.47, ez + 0.25, 1);
  k.box(P.blackIn, ex - 0.42, 1.47, ez - 0.27, ex + 0.42, 1.52, ez + 0.27, 1);
  k.box(P.brass, ex - 0.42, 1.2, ez + 0.25, ex + 0.42, 1.24, ez + 0.27, 1);
  for (const dx of [-0.18, 0.18]) { k.cyl(P.steelIn, ex + dx, 1.17, ez + 0.3, 0.04, 0.06, 10); k.add(P.blackIn, new THREE.BoxGeometry(0.03, 0.03, 0.16), { pos: [ex + dx, 1.17, ez + 0.42] }); }
  k.add(P.steelIn, new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), { pos: [ex + 0.36, 1.25, ez + 0.32], rot: [0.4, 0, 0] });   // steam wand
  k.cyl(P.ceramic, ex - 0.25, 1.52, ez, 0.045, 0.06, 10); k.cyl(P.ceramic, ex - 0.12, 1.52, ez, 0.045, 0.06, 10); k.cyl(P.ceramic, ex + 0.05, 1.52, ez, 0.045, 0.06, 10);
  const gx = STATIONS.grinder.x;
  k.box(P.blackIn, gx - 0.12, 1.05, ez - 0.12, gx + 0.12, 1.42, ez + 0.12, 1);
  k.cyl(P.glass, gx, 1.42, ez, 0.08, 0.22, 12, 0.11);
  k.box(P.blackIn, gx + 0.22, 1.05, ez - 0.08, gx + 0.4, 1.2, ez + 0.08, 1);   // knock box
  // karak-chai station: induction hob + brass patila on the back bar
  const cx = STATIONS.chai.x, cz = COUNTER.back + 0.3;
  k.box(P.blackIn, cx - 0.45, 0.98, cz - 0.25, cx + 0.45, 1.0, cz + 0.25, 1);
  k.add(P.brass, new THREE.CylinderGeometry(0.22, 0.17, 0.26, 18, 1, true), { pos: [cx - 0.18, 1.13, cz] });
  k.add(P.brass, new THREE.TorusGeometry(0.22, 0.012, 6, 18), { pos: [cx - 0.18, 1.26, cz], rot: [Math.PI / 2, 0, 0] });
  const chaiLiquid = istd({ color: 0xa8743f, roughness: 0.2 }); chaiLiquid.name = 'karak';
  k.add(chaiLiquid, new THREE.CircleGeometry(0.205, 18), { pos: [cx - 0.18, 1.22, cz], rot: [-Math.PI / 2, 0, 0] });
  k.add(P.brass, new THREE.CylinderGeometry(0.08, 0.06, 0.14, 12), { pos: [cx + 0.25, 1.07, cz] });   // pouring jug
  const chaiTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#5b2a12'; g.fillRect(0, 0, w, h); fitText(g, 'KARAK CHAI  ·  کڑک چائے', w / 2, 50, w - 20, 46, { color: '#ffd9a8' }); fitText(g, 'brewed fresh · cardamom · all-electric', w / 2, 100, w - 20, 24, { color: '#fff', weight: 500 }); });
  k.add(istd({ map: chaiTex, roughness: 0.6 }), new THREE.PlaneGeometry(1.6, 0.4), { pos: [cx, 1.38, 13.86], rot: [0, Math.PI, 0] });
  // pastry display (glass, warm light) and hot-food warmer on the front counter
  const warm = nightEmissive(nightList, 0xffc27a, 1.5, 2.0, { name: 'display-warm' });
  const pastry = istd({ color: 0xd59a52, roughness: 0.65 }); pastry.name = 'pastry';
  const pastryDark = istd({ color: 0x6b3b1d, roughness: 0.6 }); pastryDark.name = 'pastry-dark';
  for (const [x0, x1, label] of [[1.2, 3.9, 'pastry'], [4.2, 5.9, 'warmer']]) {
    k.box(P.steelIn, x0, 1.05, cz0 + 0.02, x1, 1.08, cz1 - 0.02, 1);
    k.box(warm, x0 + 0.05, 1.52, cz0 + 0.06, x1 - 0.05, 1.53, cz1 - 0.06, 1);
    k.box(P.blackIn, x0, 1.53, cz0, x1, 1.56, cz1, 1);
    kd.add(P.glass, new THREE.PlaneGeometry(x1 - x0, 0.45), { pos: [(x0 + x1) / 2, 1.3, cz0 - 0.005], rot: [0, Math.PI, 0] });
    kd.add(P.glass, new THREE.PlaneGeometry(cz1 - cz0, 0.45), { pos: [x0, 1.3, (cz0 + cz1) / 2], rot: [0, -Math.PI / 2, 0] });
    kd.add(P.glass, new THREE.PlaneGeometry(cz1 - cz0, 0.45), { pos: [x1, 1.3, (cz0 + cz1) / 2], rot: [0, Math.PI / 2, 0] });
    for (let i = 0; i < 12; i++) {
      const px = x0 + 0.2 + (i % 6) * ((x1 - x0 - 0.4) / 5), pz = cz0 + 0.25 + Math.floor(i / 6) * 0.32;
      if (label === 'pastry') { if (i % 3 === 0) kd.add(pastry, new THREE.TorusGeometry(0.05, 0.025, 6, 10), { pos: [px, 1.11, pz], rot: [Math.PI / 2, 0, 0] }); else kd.add(i % 3 === 1 ? pastryDark : pastry, new THREE.SphereGeometry(0.06, 8, 6), { pos: [px, 1.12, pz], scale: [1.3, 0.6, 1] }); }
      else if (i % 2) kd.add(pastry, new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), { pos: [px, 1.12, pz], rot: [0, 0.3, Math.PI / 2] });
      else kd.add(P.whiteIn, new THREE.ConeGeometry(0.08, 0.06, 3), { pos: [px, 1.12, pz], rot: [Math.PI / 2, 0, 0.5] });
    }
  }
  // POS + card terminal + tip jar + napkins
  k.boxC(P.darkIn, STATIONS.pos.x, 1.22, cz0 + 0.35, 0.34, 0.26, 0.05, Math.PI, 0.35);
  k.boxC(P.darkIn, STATIONS.pos.x + 0.35, 1.1, cz0 + 0.12, 0.08, 0.06, 0.16, 0);
  kd.cyl(P.glass, STATIONS.pos.x - 0.4, 1.05, cz0 + 0.15, 0.06, 0.16, 10);
  // pickup shelf
  k.box(P.brass, 14.1, 1.05, cz0 - 0.25, 15.1, 1.08, cz0, 1);
  // sink + fridge under the back bar, cups stack, milk jugs
  k.box(P.steelIn, STATIONS.sink.x - 0.3, 0.92, COUNTER.back + 0.08, STATIONS.sink.x + 0.3, 0.95, COUNTER.back + 0.5, 1);
  for (let i = 0; i < 8; i++) kd.cyl(P.whiteIn, 0.5 + i * 0.12, 1.08, cz0 + 0.6, 0.04, 0.12 + (i % 3) * 0.06, 10, 0.035);

  // ---------- window bar facing the canopy
  const bars = [[-5.6, 4.2], [8.0, 17.4]];
  for (const [a, b] of bars) {
    k.box(P.wood, a, 1.02, 0.3, b, 1.06, 0.78, 1);
    k.box(P.blackIn, a, FL, 0.3, b, 1.02, 0.36, 1);
    C.addBox(a, 0.2, b, 0.8, { y1: 1.1, tag: 'bar' });
    for (let x = a + 0.45; x < b - 0.2; x += 0.8) {
      stool(k, P, x, 1.1, 0.75);
      seats.push({ id: `bar${seats.length}`, kind: 'window bar', x, z: 1.15, yaw: Math.PI, h: 0.75, table: { x, z: 0.55, y: 1.06 } });
      if (rng() < 0.3) cup(kd, P, x + 0.1, 1.06, 0.55);
    }
  }
  // ---------- booths by the partition (fabric seats, high backs)
  for (const bz of [9.4, 11.8]) {
    const tz = bz + 0.85;
    for (const [sz, dir] of [[bz, 1], [bz + 1.7, -1]]) {
      k.box(P.fabric, -5.85, FL, sz - 0.25, -3.9, 0.46, sz + 0.25, 1);
      k.box(P.fabric, -5.85, 0.46, sz + (dir > 0 ? -0.3 : 0.15), -3.9, 1.25, sz + (dir > 0 ? -0.15 : 0.3), 1);
      seats.push({ id: `booth${seats.length}`, kind: 'booth', x: -4.4, z: sz + dir * 0.02, yaw: dir > 0 ? 0 : Math.PI, h: 0.46, table: { x: -4.9, z: tz, y: 0.75 } });
    }
    table(k, P, -4.9, tz, { w: 1.7, d: 0.75, top: P.woodDark });
    C.addBox(-5.85, bz - 0.3, -3.9, bz + 2.0, { y1: 1.2, tag: 'booth' });
    cup(kd, P, -4.6, 0.75, tz - 0.1); cup(kd, P, -5.2, 0.75, tz + 0.15);
  }
  // ---------- family table (6)
  table(k, P, 0.9, 7.6, { w: 2.2, d: 0.95, top: P.woodDark });
  k.cyl(P.blackIn, 0.1, FL, 7.6, 0.035, 0.72, 8); k.cyl(P.blackIn, 1.7, FL, 7.6, 0.035, 0.72, 8);
  for (const dx of [-0.7, 0, 0.7]) for (const side of [-1, 1]) {
    chair(k, P, 0.9 + dx, 7.6 + side * 0.75, side > 0 ? Math.PI : 0, P.wood, P.blackIn);
    seats.push({ id: `family${seats.length}`, kind: 'family table', x: 0.9 + dx, z: 7.6 + side * 0.72, yaw: side > 0 ? Math.PI : 0, h: 0.46, table: { x: 0.9 + dx, z: 7.6, y: 0.75 } });
  }
  C.addBox(-0.25, 7.1, 2.05, 8.1, { y1: 0.8, tag: 'table' });
  // ---------- two-tops
  for (const [tx, tz] of [[2.6, 3.4], [10.0, 3.4], [10.0, 6.8], [12.8, 3.4]]) {
    table(k, P, tx, tz, { round: true, w: 0.75, top: P.white });
    chair(k, P, tx, tz - 0.62, 0, P.fabricTeal, P.blackIn); chair(k, P, tx, tz + 0.62, Math.PI, P.fabricTeal, P.blackIn);
    seats.push({ id: `two${seats.length}`, kind: 'table', x: tx, z: tz - 0.6, yaw: 0, h: 0.46, table: { x: tx, z: tz, y: 0.75 } });
    seats.push({ id: `two${seats.length}`, kind: 'table', x: tx, z: tz + 0.6, yaw: Math.PI, h: 0.46, table: { x: tx, z: tz, y: 0.75 } });
    C.addCircle(tx, tz, 0.4, { y1: 0.8, tag: 'table' });
  }
  // ---------- high table with charging sockets
  const hx = 14.8, hz = 7.2;
  k.box(P.woodDark, hx - 1.3, 1.02, hz - 0.4, hx + 1.3, 1.06, hz + 0.4, 1);
  k.box(P.blackIn, hx - 1.2, FL, hz - 0.05, hx + 1.2, 1.02, hz + 0.05, 1);
  const sock = nightEmissive(nightList, 0x5ad1ff, 0.8, 1.2, { name: 'usb-led' });
  for (let i = -2; i <= 2; i++) { k.boxC(P.whiteIn, hx + i * 0.5, 1.07, hz, 0.12, 0.03, 0.08); k.boxC(sock, hx + i * 0.5 + 0.03, 1.086, hz, 0.02, 0.004, 0.01); }
  for (const dx of [-0.9, -0.3, 0.3, 0.9]) for (const side of [-1, 1]) {
    stool(k, P, hx + dx, hz + side * 0.65, 0.75);
    seats.push({ id: `high${seats.length}`, kind: 'high table', x: hx + dx, z: hz + side * 0.65, yaw: side > 0 ? Math.PI : 0, h: 0.75, table: { x: hx + dx, z: hz, y: 1.06 } });
  }
  C.addBox(hx - 1.3, hz - 0.4, hx + 1.3, hz + 0.4, { y1: 1.1, tag: 'table' });
  const phone = istd({ color: 0x111, roughness: 0.2 }); phone.name = 'phone';
  kd.boxC(phone, hx - 0.25, 1.07, hz + 0.1, 0.07, 0.008, 0.15, 0.3);
  // ---------- pendant lights (warm), sparing real lights
  const bulb = nightEmissive(nightList, 0xffc078, 1.2, 3.0, { name: 'pendant-bulb' });
  const shadeM = istd({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }); shadeM.name = 'pendant-shade';
  const pend = [[2, 10.8], [4.5, 10.8], [7, 10.8], [9.5, 10.8], [12, 10.8], [14.5, 10.8], [0.2, 7.6], [1.6, 7.6], [2.6, 3.4], [10, 3.4], [10, 6.8], [12.8, 3.4], [14.0, 7.2], [15.6, 7.2], [-4.9, 10.25], [-4.9, 12.65]];
  for (const [x, z] of pend) {
    const y = z > 10 && x > 0 ? 2.45 : 2.2;
    kd.add(P.blackIn, new THREE.CylinderGeometry(0.004, 0.004, CEIL - y, 4), { pos: [x, (CEIL + y) / 2, z] });
    kd.add(shadeM, new THREE.ConeGeometry(0.17, 0.22, 16, 1, true), { pos: [x, y, z] });
    kd.add(bulb, new THREE.SphereGeometry(0.055, 10, 8), { pos: [x, y - 0.1, z] });
  }
  // plants, fire blanket, extinguisher
  pot(kd, P, 17.4, 13.3, 1.3, rng); pot(kd, P, -5.5, 1.3, 1.1, rng); pot(kd, P, 17.4, 1.4, 1.2, rng); pot(kd, P, 4.6, 13.4, 0.6, rng, 0.98);
  k.boxC(P.red, 15.9, 1.6, 13.86, 0.3, 0.38, 0.06, 0);
  extinguisher(k, P, 17.82, 9.0, -Math.PI / 2);
  // grab & go mini fridge by the pickup end
  const stock = createShelfStock('vibe-stock');
  k.box(P.blackIn, 16.0, FL, 11.25, 17.8, 1.0, 11.7, 1);
  stock.row('bottle', CAT.water.concat(CAT.juice), 16.1, 11.5, 17.7, 11.5, 1.0, Math.PI, rng, { width: 0.08, deep: 1 });
  stock.build(detail, atlasMaterial(packagingAtlas(), { name: 'vibe-pack' }), productGeos());

  // ---------- screens: three menu boards + pickup board
  const screens = [];
  const menus = [
    { title: 'Coffee & chai', ur: 'کافی اور چائے', items: [['VIBE Karak Chai', 180], ['Doodh Patti', 160], ['VIBE Cappuccino', 420], ['Green Kahwa', 150], ['VIBE Iced Coffee', 450]] },
    { title: 'Fresh bites', ur: 'تازہ کھانا', items: [['Chicken Paratha Roll', 390], ['Hyderabadi Bun Kabab', 260], ['Club Sandwich', 450], ['Aloo Samosa (2)', 120], ['Fresh Fruit Cup', 240]] },
    { title: 'Cold & sweet', ur: 'ٹھنڈا اور میٹھا', items: [['Sweet Lassi', 220], ['Mint Lemonade', 260], ['Mineral Water', 70], ['Chocolate Bar', 150], ['Dates & Nuts', 350]] },
  ];
  if (ctx.screens) {
    menus.forEach((mnu, i) => {
      const s = ctx.screens.create({ id: `vibe-menu-${i}`, w: 2.6, h: 1.46, px: 512, hz: 1, emissive: 1.1, maxDist: 40, draw: (g, W, H, t) => drawMenu(g, W, H, t, mnu, i) });
      s.mesh.position.set(3.6 + i * 3.0, 2.75, 13.84); s.mesh.rotation.y = Math.PI; grp.add(s.mesh); screens.push(s);
      k.box(P.blackIn, 3.6 + i * 3.0 - 1.36, 2.0, 13.85, 3.6 + i * 3.0 + 1.36, 3.5, 13.88, 1);
    });
  }
  k.build(grp, { cast: false });
  kd.build(detail, { cast: false });
  const light = new THREE.PointLight(0xffc68a, 0, 20, 1.6); light.position.set(6, 3.3, 7); light.name = 'vibe-fill'; grp.add(light);
  return { group: grp, detail, seats, screens, light };
}

function drawMenu(g, W, H, t, mnu, idx) {
  g.fillStyle = '#0E0E10'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1b1b1f'; g.fillRect(0, 0, W, H * 0.2);
  fitText(g, mnu.title, W * 0.06, H * 0.1, W * 0.55, 40, { align: 'left', color: '#fff' });
  fitText(g, mnu.ur, W * 0.94, H * 0.1, W * 0.35, 30, { align: 'right', color: '#c9a050', font: FONTS.nastaliq, weight: 400, rtl: true });
  const hi = Math.floor(t / 3 + idx) % mnu.items.length;
  mnu.items.forEach(([n, p], i) => {
    const y = H * (0.3 + i * 0.13);
    if (i === hi) { g.fillStyle = 'rgba(201,160,80,0.18)'; g.fillRect(W * 0.03, y - H * 0.055, W * 0.94, H * 0.11); }
    fitText(g, n, W * 0.07, y, W * 0.6, 28, { align: 'left', color: '#f4efe6', weight: 600 });
    fitText(g, `${p}`, W * 0.93, y, W * 0.2, 30, { align: 'right', color: '#FFD520', weight: 800 });
  });
  fitText(g, 'PKR · indicative prices · SIMULATED', W / 2, H * 0.95, W * 0.9, 16, { color: '#8a8a8a', weight: 500 });
}
