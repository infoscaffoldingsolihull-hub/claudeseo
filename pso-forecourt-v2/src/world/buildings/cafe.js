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
import { FL, CEIL, DOOR_X } from './shell.js';
import { surfaces, SPAN } from './surfaces.js';

const V = ZONES.vibe, F = V.z0, BK = V.z1;
const WALL = F + 10.1;                       // kitchen / feature wall (kitchen + store behind it)
export const CAFE = { x0: V.x0, x1: V.x1, z0: F, z1: WALL };
export const COUNTER = { z0: F + 7.6, z1: F + 8.4, x0: V.x0 + 6.4, x1: V.x0 + 18.4, back: F + 9.4 };
const SZ = (COUNTER.z1 + COUNTER.back) / 2;   // barista lane
export const STATIONS = {
  pos: { x: V.x0 + 11.2, z: SZ }, espresso: { x: V.x0 + 12.8, z: SZ }, grinder: { x: V.x0 + 14.0, z: SZ }, chai: { x: V.x0 + 16.6, z: SZ + 0.05 },
  pastry: { x: V.x0 + 7.5, z: SZ }, warmer: { x: V.x0 + 9.6, z: SZ }, pickup: { x: V.x0 + 17.9, z: SZ }, sink: { x: V.x0 + 15.3, z: SZ + 0.05 },
};
export const ORDER_SPOT = { x: STATIONS.pos.x, z: COUNTER.z0 - 0.6 };
export const PICKUP_SPOT = { x: STATIONS.pickup.x, z: COUNTER.z0 - 0.6 };

export function buildCafe(ctx, root, nightList, rng) {
  const P = palette(), SF = surfaces();
  const grp = new THREE.Group(); grp.name = 'vibe-interior'; root.add(grp);
  const detail = new THREE.Group(); detail.name = 'vibe-detail'; grp.add(detail);
  const k = createKit('vibe'), kd = createKit('vibe-detail');
  const C = ctx.colliders;
  const seats = [];
  const X0 = V.x0 + 0.15, X1 = V.x1 - 0.15;   // inside faces of the partition and the washroom wall

  // ---------- ceiling: warm timber slats over a dark plenum
  k.box(P.blackIn, V.x0, CEIL + 0.2, F, V.x1, CEIL + 0.25, BK, 2);
  for (let x = V.x0 + 0.15; x < V.x1; x += 0.3) k.box(P.wood, x, CEIL - 0.12, F + 0.2, x + 0.08, CEIL + 0.18, WALL - 0.1, 1.2);
  // ---------- walls: washroom-block wall (x = V.x1, glazed-tile wainscot), kitchen feature wall (z = WALL)
  k.box(P.plasterIn, V.x1 - 0.15, FL, F + 0.22, V.x1 + 0.15, CEIL + 0.2, BK, 3);
  k.box(SF.wallTileGreen, X1 - 0.02, FL, F + 0.3, X1, 1.2, WALL, SPAN.wallTile);
  C.addBox(V.x1 - 0.15, F + 0.2, V.x1 + 0.15, BK, { tag: 'wall' });
  k.box(P.blackIn, X0, FL, WALL, X1, CEIL + 0.2, WALL + 0.25, 2);
  C.addBox(X0, WALL, X1, WALL + 0.25, { tag: 'wall' });
  k.box(SF.wallTileGreen, X0, FL, F + 0.3, X0 + 0.02, 1.2, F + 7.4, SPAN.wallTile);
  // feature-wall detail: vertical brass fins + logo panel + staff-only door
  const fx0 = X0 + 0.4, fx1 = COUNTER.x0 - 0.4;
  for (let x = fx0; x < fx1; x += 0.45) k.box(P.brass, x, 0.4, WALL - 0.04, x + 0.03, 3.6, WALL, 1);
  const logoTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); drawLogo(g, 'vibe', w * 0.1, h * 0.05, w * 0.8, h * 0.9); });
  const logoMat = new THREE.MeshStandardMaterial({ map: logoTex, emissiveMap: logoTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.3 });
  logoMat.userData.night = { day: 0.55, night: 0.9 }; nightList.push(logoMat); logoMat.name = 'vibe-wall-logo';
  const lcx = (fx0 + fx1) / 2;
  k.add(logoMat, new THREE.PlaneGeometry(2.4, 1.2), { pos: [lcx, 2.35, WALL - 0.06], rot: [0, Math.PI, 0] });
  k.box(P.brass, lcx - 1.25, 1.7, WALL - 0.08, lcx + 1.25, 1.74, WALL - 0.04, 1); k.box(P.brass, lcx - 1.25, 2.96, WALL - 0.08, lcx + 1.25, 3.0, WALL - 0.04, 1);
  k.box(P.woodDark, X1 - 1.15, FL, WALL - 0.05, X1 - 0.1, 2.1, WALL, 1);
  const staffTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#222'; g.fillRect(0, 0, w, h); fitText(g, 'Staff only · صرف عملہ', w / 2, h / 2, w - 16, 28, { color: '#ddd' }); });
  k.add(istd({ map: staffTex }), new THREE.PlaneGeometry(0.7, 0.18), { pos: [X1 - 0.62, 1.6, WALL - 0.06], rot: [0, Math.PI, 0] });

  // ---------- barista counter (front, fluted timber under a Ziarat marble top) + back bar
  const cz0 = COUNTER.z0, cz1 = COUNTER.z1;
  k.box(P.woodDark, COUNTER.x0, FL, cz0, COUNTER.x1, 1.0, cz1, 1);
  k.box(SF.marble, COUNTER.x0 - 0.05, 1.0, cz0 - 0.08, COUNTER.x1 + 0.05, 1.05, cz1 + 0.05, SPAN.marble);
  const glow = nightEmissive(nightList, 0xffb766, 0.6, 1.8, { name: 'counter-underglow' });
  k.box(glow, COUNTER.x0, 0.06, cz0 - 0.08, COUNTER.x1, 0.09, cz0 - 0.06, 1);
  for (let x = COUNTER.x0 + 0.1; x < COUNTER.x1; x += 0.16) k.box(P.wood, x, 0.12, cz0 - 0.05, x + 0.1, 0.96, cz0, 1);
  k.box(P.blackIn, COUNTER.x0, FL, COUNTER.back, X1, 0.95, WALL, 1);
  k.box(SF.marbleDark, COUNTER.x0, 0.95, COUNTER.back - 0.02, X1, 0.98, WALL, SPAN.marble);
  const shX1 = STATIONS.chai.x - 1.0;
  for (const y of [1.45, 1.8]) k.box(P.wood, COUNTER.x0 + 0.2, y, WALL - 0.33, shX1, y + 0.04, WALL, 1);
  const jar = istd({ color: 0xd8c9a8, roughness: 0.2, transparent: true, opacity: 0.85 }); jar.name = 'jar';
  for (let x = COUNTER.x0 + 0.5, i = 0; x < shX1 - 0.1; x += 0.57, i++) kd.cyl(i % 3 ? P.ceramic : jar, x, i % 2 ? 1.49 : 1.84, WALL - 0.16, 0.06, 0.16, 10);
  C.addBox(COUNTER.x0 - 0.05, cz0 - 0.1, COUNTER.x1 + 0.05, cz1 + 0.05, { y1: 1.1, tag: 'counter' });
  C.addBox(COUNTER.x0, COUNTER.back, X1, WALL, { y1: 1.0, tag: 'counter' });
  C.addBox(COUNTER.x1, cz0 - 0.1, X1, cz0 + 0.1, { y1: 1.0, tag: 'counter-gate' }); // staff gate: barista side is staff only
  k.box(P.woodDark, COUNTER.x1 + 0.05, FL, cz0 - 0.05, X1, 1.0, cz0 + 0.05, 1);
  // west end: a low timber screen closes the back zone behind the booths (tray return + condiments on top)
  C.addBox(X0, cz0 - 0.1, COUNTER.x0, cz0 + 0.1, { y1: 1.0, tag: 'counter-gate' });
  k.box(P.woodDark, X0, FL, cz0 - 0.05, COUNTER.x0, 1.0, cz0 + 0.05, 1);
  k.box(SF.marble, X0, 1.0, cz0 - 0.15, COUNTER.x0, 1.04, cz0 + 0.15, SPAN.marble);
  for (let i = 0; i < 6; i++) kd.cyl(i % 2 ? P.whiteIn : P.steelIn, X0 + 0.4 + i * 0.3, 1.04, cz0, 0.05, 0.12 + (i % 3) * 0.04, 10);
  k.box(P.blackIn, X0, FL, cz1 + 0.3, COUNTER.x0 - 0.4, 0.9, WALL - 0.05, 1);          // store cupboards behind

  // espresso machine (twin group) + grinder + knock box
  const ex = STATIONS.espresso.x, ez = cz0 + 0.45;
  k.box(P.steelIn, ex - 0.4, 1.05, ez - 0.25, ex + 0.4, 1.47, ez + 0.25, 1);
  k.box(P.blackIn, ex - 0.42, 1.47, ez - 0.27, ex + 0.42, 1.52, ez + 0.27, 1);
  k.box(P.brass, ex - 0.42, 1.2, ez + 0.25, ex + 0.42, 1.24, ez + 0.27, 1);
  for (const dx of [-0.18, 0.18]) { k.cyl(P.steelIn, ex + dx, 1.17, ez + 0.3, 0.04, 0.06, 10); k.add(P.blackIn, new THREE.BoxGeometry(0.03, 0.03, 0.16), { pos: [ex + dx, 1.17, ez + 0.42] }); }
  k.add(P.steelIn, new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), { pos: [ex + 0.36, 1.25, ez + 0.32], rot: [0.4, 0, 0] });
  k.cyl(P.ceramic, ex - 0.25, 1.52, ez, 0.045, 0.06, 10); k.cyl(P.ceramic, ex - 0.12, 1.52, ez, 0.045, 0.06, 10); k.cyl(P.ceramic, ex + 0.05, 1.52, ez, 0.045, 0.06, 10);
  const gx = STATIONS.grinder.x;
  k.box(P.blackIn, gx - 0.12, 1.05, ez - 0.12, gx + 0.12, 1.42, ez + 0.12, 1);
  k.cyl(P.glass, gx, 1.42, ez, 0.08, 0.22, 12, 0.11);
  k.box(P.blackIn, gx + 0.22, 1.05, ez - 0.08, gx + 0.4, 1.2, ez + 0.08, 1);
  // karak-chai station: induction hob + brass patila on the back bar
  const cx = STATIONS.chai.x, cz = COUNTER.back + 0.3;
  k.box(P.blackIn, cx - 0.45, 0.98, cz - 0.25, cx + 0.45, 1.0, cz + 0.25, 1);
  k.add(P.brass, new THREE.CylinderGeometry(0.22, 0.17, 0.26, 18, 1, true), { pos: [cx - 0.18, 1.13, cz] });
  k.add(P.brass, new THREE.TorusGeometry(0.22, 0.012, 6, 18), { pos: [cx - 0.18, 1.26, cz], rot: [Math.PI / 2, 0, 0] });
  const chaiLiquid = istd({ color: 0xa8743f, roughness: 0.2 }); chaiLiquid.name = 'karak';
  k.add(chaiLiquid, new THREE.CircleGeometry(0.205, 18), { pos: [cx - 0.18, 1.22, cz], rot: [-Math.PI / 2, 0, 0] });
  k.add(P.brass, new THREE.CylinderGeometry(0.08, 0.06, 0.14, 12), { pos: [cx + 0.25, 1.07, cz] });
  const chaiTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#5b2a12'; g.fillRect(0, 0, w, h); fitText(g, 'KARAK CHAI  ·  کڑک چائے', w / 2, 50, w - 20, 46, { color: '#ffd9a8' }); fitText(g, 'brewed fresh · cardamom · all-electric', w / 2, 100, w - 20, 24, { color: '#fff', weight: 500 }); });
  k.add(istd({ map: chaiTex, roughness: 0.6 }), new THREE.PlaneGeometry(1.6, 0.4), { pos: [cx, 1.38, WALL - 0.06], rot: [0, Math.PI, 0] });
  // pastry display (glass, warm light) and hot-food warmer on the front counter
  const warm = nightEmissive(nightList, 0xffc27a, 1.5, 2.0, { name: 'display-warm' });
  const pastry = istd({ color: 0xd59a52, roughness: 0.65 }); pastry.name = 'pastry';
  const pastryDark = istd({ color: 0x6b3b1d, roughness: 0.6 }); pastryDark.name = 'pastry-dark';
  for (const [x0, x1, label] of [[STATIONS.pastry.x - 1.05, STATIONS.pastry.x + 1.05, 'pastry'], [STATIONS.warmer.x - 0.75, STATIONS.warmer.x + 0.75, 'warmer']]) {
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
  k.boxC(P.darkIn, STATIONS.pos.x, 1.22, cz0 + 0.35, 0.34, 0.26, 0.05, Math.PI, 0.35);
  k.boxC(P.darkIn, STATIONS.pos.x + 0.35, 1.1, cz0 + 0.12, 0.08, 0.06, 0.16, 0);
  kd.cyl(P.glass, STATIONS.pos.x - 0.4, 1.05, cz0 + 0.15, 0.06, 0.16, 10);
  k.box(P.brass, STATIONS.pickup.x - 0.5, 1.05, cz0 - 0.25, STATIONS.pickup.x + 0.45, 1.08, cz0, 1);   // pickup shelf
  k.box(P.steelIn, STATIONS.sink.x - 0.3, 0.92, COUNTER.back + 0.08, STATIONS.sink.x + 0.3, 0.95, COUNTER.back + 0.5, 1);
  for (let i = 0; i < 8; i++) kd.cyl(P.whiteIn, COUNTER.x0 + 4.2 + i * 0.12, 1.08, cz0 + 0.6, 0.04, 0.12 + (i % 3) * 0.06, 10, 0.035);

  // ---------- window bar facing the canopy (either side of the door)
  const door = DOOR_X.vibe;
  const bars = [[X0 + 0.2, door - 1.45], [door + 1.45, X1 - 0.1]];
  for (const [a, b] of bars) {
    if (b - a < 1.2) continue;
    k.box(P.wood, a, 1.02, F + 0.3, b, 1.06, F + 0.78, 1);
    k.box(P.blackIn, a, FL, F + 0.3, b, 1.02, F + 0.36, 1);
    C.addBox(a, F + 0.2, b, F + 0.8, { y1: 1.1, tag: 'bar' });
    for (let x = a + 0.45; x < b - 0.2; x += 0.8) {
      stool(k, P, x, F + 1.1, 0.75);
      seats.push({ id: `bar${seats.length}`, kind: 'window bar', x, z: F + 1.15, yaw: Math.PI, h: 0.75, table: { x, z: F + 0.55, y: 1.06 } });
      if (rng() < 0.3) cup(kd, P, x + 0.1, 1.06, F + 0.55);
    }
  }
  // ---------- two back-to-back booths on the partition (fabric seats, high backs)
  for (const bz of [F + 2.9, F + 5.25]) {
    const tz = bz + 0.85;
    for (const [sz, dir] of [[bz, 1], [bz + 1.7, -1]]) {
      k.box(P.fabric, X0, FL, sz - 0.25, X0 + 1.95, 0.46, sz + 0.25, 1);
      k.box(P.fabric, X0, 0.46, sz + (dir > 0 ? -0.3 : 0.15), X0 + 1.95, 1.25, sz + (dir > 0 ? -0.15 : 0.3), 1);
      seats.push({ id: `booth${seats.length}`, kind: 'booth', x: X0 + 1.45, z: sz + dir * 0.02, yaw: dir > 0 ? 0 : Math.PI, h: 0.46, table: { x: X0 + 0.95, z: tz, y: 0.75 } });
    }
    table(k, P, X0 + 0.95, tz, { w: 1.7, d: 0.75, top: P.woodDark });
    C.addBox(X0, bz - 0.3, X0 + 1.95, bz + 2.0, { y1: 1.2, tag: 'booth' });
    cup(kd, P, X0 + 1.25, 0.75, tz - 0.1); cup(kd, P, X0 + 0.65, 0.75, tz + 0.15);
  }
  // ---------- family table (6)
  const fX = V.x0 + 4.8, fZ = F + 5.6;
  table(k, P, fX, fZ, { w: 2.2, d: 0.95, top: P.woodDark });
  k.cyl(P.blackIn, fX - 0.8, FL, fZ, 0.035, 0.72, 8); k.cyl(P.blackIn, fX + 0.8, FL, fZ, 0.035, 0.72, 8);
  for (const dx of [-0.7, 0, 0.7]) for (const side of [-1, 1]) {
    chair(k, P, fX + dx, fZ + side * 0.75, side > 0 ? Math.PI : 0, P.wood, P.blackIn);
    seats.push({ id: `family${seats.length}`, kind: 'family table', x: fX + dx, z: fZ + side * 0.72, yaw: side > 0 ? Math.PI : 0, h: 0.46, table: { x: fX + dx, z: fZ, y: 0.75 } });
  }
  C.addBox(fX - 1.15, fZ - 0.5, fX + 1.15, fZ + 0.5, { y1: 0.8, tag: 'table' });
  // ---------- two-tops (the door-to-counter path stays clear)
  const twos = [[V.x0 + 4.8, F + 2.9], [V.x0 + 8.2, F + 3.1], [V.x0 + 18.2, F + 2.9], [V.x0 + 8.2, F + 5.9]];
  for (const [tx, tz] of twos) {
    table(k, P, tx, tz, { round: true, w: 0.75, top: P.white });
    chair(k, P, tx, tz - 0.62, 0, P.fabricTeal, P.blackIn); chair(k, P, tx, tz + 0.62, Math.PI, P.fabricTeal, P.blackIn);
    seats.push({ id: `two${seats.length}`, kind: 'table', x: tx, z: tz - 0.6, yaw: 0, h: 0.46, table: { x: tx, z: tz, y: 0.75 } });
    seats.push({ id: `two${seats.length}`, kind: 'table', x: tx, z: tz + 0.6, yaw: Math.PI, h: 0.46, table: { x: tx, z: tz, y: 0.75 } });
    C.addCircle(tx, tz, 0.4, { y1: 0.8, tag: 'table' });
  }
  // ---------- high table with charging sockets
  const hx = V.x0 + 17.7, hz = F + 5.4;
  k.box(P.woodDark, hx - 1.2, 1.02, hz - 0.4, hx + 1.2, 1.06, hz + 0.4, 1);
  k.box(P.blackIn, hx - 1.1, FL, hz - 0.05, hx + 1.1, 1.02, hz + 0.05, 1);
  const sock = nightEmissive(nightList, 0x5ad1ff, 0.8, 1.2, { name: 'usb-led' });
  for (let i = -2; i <= 2; i++) { k.boxC(P.whiteIn, hx + i * 0.45, 1.07, hz, 0.12, 0.03, 0.08); k.boxC(sock, hx + i * 0.45 + 0.03, 1.086, hz, 0.02, 0.004, 0.01); }
  for (const dx of [-0.8, -0.27, 0.27, 0.8]) for (const side of [-1, 1]) {
    stool(k, P, hx + dx, hz + side * 0.65, 0.75);
    seats.push({ id: `high${seats.length}`, kind: 'high table', x: hx + dx, z: hz + side * 0.65, yaw: side > 0 ? Math.PI : 0, h: 0.75, table: { x: hx + dx, z: hz, y: 1.06 } });
  }
  C.addBox(hx - 1.2, hz - 0.4, hx + 1.2, hz + 0.4, { y1: 1.1, tag: 'table' });
  const phone = istd({ color: 0x111, roughness: 0.2 }); phone.name = 'phone';
  kd.boxC(phone, hx - 0.25, 1.07, hz + 0.1, 0.07, 0.008, 0.15, 0.3);
  // ---------- pendant lights (warm) over the counter and every table
  const bulb = nightEmissive(nightList, 0xffc078, 1.2, 3.0, { name: 'pendant-bulb' });
  const shadeM = istd({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }); shadeM.name = 'pendant-shade';
  const pend = [];
  for (let x = COUNTER.x0 + 0.8; x < COUNTER.x1; x += 2.4) pend.push([x, cz0 + 0.3, 2.45]);
  for (const [tx, tz] of twos) pend.push([tx, tz, 2.2]);
  pend.push([fX - 0.6, fZ, 2.2], [fX + 0.6, fZ, 2.2], [hx - 0.6, hz, 2.3], [hx + 0.6, hz, 2.3], [X0 + 0.95, F + 3.75, 2.1], [X0 + 0.95, F + 6.1, 2.1]);
  for (const [x, z, y] of pend) {
    kd.add(P.blackIn, new THREE.CylinderGeometry(0.004, 0.004, CEIL - y, 4), { pos: [x, (CEIL + y) / 2, z] });
    kd.add(shadeM, new THREE.ConeGeometry(0.17, 0.22, 16, 1, true), { pos: [x, y, z] });
    kd.add(bulb, new THREE.SphereGeometry(0.055, 10, 8), { pos: [x, y - 0.1, z] });
  }
  // plants, fire blanket, extinguisher
  pot(kd, P, X0 + 0.4, F + 1.4, 1.1, rng); pot(kd, P, X1 - 0.4, F + 1.4, 1.2, rng); pot(kd, P, X1 - 0.4, COUNTER.z0 - 1.6, 1.3, rng);
  k.boxC(P.red, X1 - 1.6, 1.6, WALL - 0.05, 0.3, 0.38, 0.06, 0);
  extinguisher(k, P, X1 - 0.03, F + 7.0, -Math.PI / 2);
  // grab & go mini fridge by the pickup end (customer side)
  const stock = createShelfStock('vibe-stock');
  k.box(P.blackIn, X1 - 1.3, FL, cz0 - 0.95, X1, 1.0, cz0 - 0.5, 1);
  stock.row('bottle', CAT.water.concat(CAT.juice), X1 - 1.2, cz0 - 0.72, X1 - 0.1, cz0 - 0.72, 1.0, Math.PI, rng, { width: 0.08, deep: 1 });
  C.addBox(X1 - 1.3, cz0 - 0.95, X1, cz0 - 0.5, { y1: 1.0, tag: 'fridge' });
  stock.build(detail, atlasMaterial(packagingAtlas(), { name: 'vibe-pack' }), productGeos());

  // ---------- screens: three menu boards above the back bar
  const screens = [];
  const menus = [
    { title: 'Coffee & chai', ur: 'کافی اور چائے', items: [['VIBE Karak Chai', 180], ['Doodh Patti', 160], ['VIBE Cappuccino', 420], ['Green Kahwa', 150], ['VIBE Iced Coffee', 450]] },
    { title: 'Fresh bites', ur: 'تازہ کھانا', items: [['Chicken Paratha Roll', 390], ['Hyderabadi Bun Kabab', 260], ['Club Sandwich', 450], ['Aloo Samosa (2)', 120], ['Fresh Fruit Cup', 240]] },
    { title: 'Cold & sweet', ur: 'ٹھنڈا اور میٹھا', items: [['Sweet Lassi', 220], ['Mint Lemonade', 260], ['Mineral Water', 70], ['Chocolate Bar', 150], ['Dates & Nuts', 350]] },
  ];
  if (ctx.screens) {
    const mx0 = COUNTER.x0 + 2.0;
    menus.forEach((mnu, i) => {
      const s = ctx.screens.create({ id: `vibe-menu-${i}`, w: 2.6, h: 1.46, px: 512, hz: 1, emissive: 1.0, maxDist: 40, draw: (g, W, H, t) => drawMenu(g, W, H, t, mnu, i) });
      s.mesh.position.set(mx0 + i * 3.0, 2.98, WALL - 0.06); s.mesh.rotation.y = Math.PI; grp.add(s.mesh); screens.push(s);
      k.box(P.blackIn, mx0 + i * 3.0 - 1.36, 2.21, WALL - 0.05, mx0 + i * 3.0 + 1.36, 3.75, WALL - 0.02, 1);
    });
  }
  k.build(grp, { cast: false });
  kd.build(detail, { cast: false });
  const light = new THREE.PointLight(0xffc68a, 0, 18, 1.6); light.position.set((V.x0 + V.x1) / 2, 3.3, F + 4.5); light.name = 'vibe-fill'; grp.add(light);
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
