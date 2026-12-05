// SHOP STOP interior (WS5.3): a remodelled, bright store that answers "not
// attractive" (33 % of non-visitors): wide aisles, gondolas of invented brands,
// the PSO lubricants wall (Carient, Blaze 4T, DEO), glass-door chillers with
// condensation that clears when opened, Grab & Go wall, hot-food corner,
// emergency car-care bay, motorcycle essentials, PSO own-brand range, checkout
// with POS and customer display, CCTV domes, "Fresh today" board, back office
// with a live CCTV wall (low-res render targets, ≤ 2 Hz, only while you are in it).
import * as THREE from 'three';
import { ZONES, TANKER_STOP } from '../../site/plan.js';
import { U } from '../../engine/materials.js';
import { FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { createKit, canvasTex, fitText, nightEmissive, istd } from './common.js';
import { palette, pot, extinguisher, priceStripTex } from './props.js';
import { packagingAtlas, atlasMaterial, productGeos, createShelfStock, CAT } from './products.js';
import { FL, CEIL } from './shell.js';
import { surfaces, SPAN } from './surfaces.js';

const S = ZONES.shopStop;
const F = S.z0, BK = S.z1;
const ZB = BK - 3.0;                                   // back-of-house wall (office, staff room, store behind it)
export const SHOP = { x0: S.x0, x1: S.x1, z0: F, z1: ZB };
export const OFFICE = { x0: S.x0, x1: S.x0 + 5, z0: ZB + 0.2, z1: BK };
export const GONDOLAS = [
  { x: S.x0 + 2.4, cats: [CAT.chips, CAT.chips], title: 'Crisps & nimko', ur: 'چپس اور نمکو' },
  { x: S.x0 + 5.0, cats: [CAT.biscuits, CAT.sweets], title: 'Biscuits & sweets', ur: 'بسکٹ اور مٹھائی' },
  { x: S.x0 + 7.6, cats: [CAT.carcare, CAT.moto], title: 'Emergency car care · Bike essentials', ur: 'ایمرجنسی کار کیئر' },
  { x: S.x0 + 10.2, cats: [CAT.pso, CAT.juice], title: 'PSO own brand', ur: 'پی ایس او برانڈ' },
];
export const GZ0 = F + 2.4, GZ1 = F + 7.2, GW = 1.1;
/** Checkout counter runs along z; the cashier stands on its west side facing the door (+X). */
export const CHECKOUT = { x: S.x1 - 7.4, z: F + 2.6, cashier: { x: S.x1 - 8.4, z: F + 2.8, yaw: Math.PI / 2 }, customer: { x: S.x1 - 6.5, z: F + 2.6 } };
export const CHILL = { x0: S.x1 - 13.4, x1: S.x1 - 1.2, z: ZB - 0.75, n: 16 };

export function buildShop(ctx, root, nightList, rng) {
  const P = palette(), SF = surfaces();
  const grp = new THREE.Group(); grp.name = 'shopstop-interior'; root.add(grp);
  const detail = new THREE.Group(); detail.name = 'shopstop-detail'; grp.add(detail);
  const k = createKit('shop'), kd = createKit('shop-detail');
  const C = ctx.colliders;

  // ---------- ceiling with long LED panels (bright, even)
  k.box(P.whiteIn, S.x0, CEIL, F, S.x1, CEIL + 0.05, BK, 2);
  const panel = nightEmissive(nightList, 0xfff8ec, 1.6, 2.6, { name: 'shop-ceiling-led' });
  for (let x = S.x0 + 2; x <= S.x1 - 1.5; x += 4) for (let z = F + 1.5; z <= ZB - 0.8; z += 2.8) k.box(panel, x - 1.6, CEIL - 0.02, z - 0.15, x + 1.6, CEIL, z + 0.15, 1);
  // ---------- interior walls: back-of-house wall with office + store doors, partition to the café with a tiled arch
  const od0 = S.x0 + 3.6, od1 = S.x0 + 4.5, sd0 = CHILL.x0 - 1.2, sd1 = CHILL.x0 - 0.3;
  const wallZ = (x0, x1, y0 = FL) => { k.box(P.plasterIn, x0, y0, ZB, x1, CEIL, ZB + 0.2, 3); if (y0 === FL) C.addBox(x0, ZB, x1, ZB + 0.2, { tag: 'wall' }); };
  wallZ(S.x0, od0); wallZ(od1, sd0); wallZ(sd1, S.x1 - 0.15); wallZ(od0, od1, 2.1); wallZ(sd0, sd1, 2.1);
  const px = S.x1, a0 = F + 0.5, a1 = F + 2.5;
  k.box(P.plasterIn, px - 0.15, FL, F + 0.22, px + 0.15, CEIL, a0, 3); k.box(P.plasterIn, px - 0.15, FL, a1, px + 0.15, CEIL, BK, 3); k.box(P.plasterIn, px - 0.15, 2.6, a0, px + 0.15, CEIL, a1, 3);
  k.box(P.hala, px - 0.2, FL, a0 - 0.3, px + 0.2, 2.6, a0, 0.6); k.box(P.hala, px - 0.2, FL, a1, px + 0.2, 2.6, a1 + 0.3, 0.6); k.box(P.hala, px - 0.2, 2.6, a0 - 0.3, px + 0.2, 2.9, a1 + 0.3, 0.6);
  C.addBox(px - 0.15, F + 0.2, px + 0.15, a0, { tag: 'wall' }); C.addBox(px - 0.15, a1, px + 0.15, BK, { tag: 'wall' });
  k.box(P.plasterIn, OFFICE.x1 - 0.15, FL, ZB + 0.2, OFFICE.x1 + 0.15, CEIL, BK, 3); k.box(P.plasterIn, OFFICE.x1 + 3.85, FL, ZB + 0.2, OFFICE.x1 + 4.15, CEIL, BK, 3);
  C.addBox(OFFICE.x1 - 0.15, ZB + 0.2, OFFICE.x1 + 0.15, BK, { tag: 'wall' }); C.addBox(OFFICE.x1 + 3.85, ZB + 0.2, OFFICE.x1 + 4.15, BK, { tag: 'wall' });
  // back-of-house lining against the brick back wall
  k.box(P.plasterIn, S.x0, FL, BK - 0.03, S.x1, CEIL, BK, 3);
  // skirting + a PSO blue band at 2.9 m round the sales floor
  k.box(P.blueIn, S.x0 + 0.25, 2.8, F + 0.3, S.x0 + 0.27, 3.0, ZB, 1);
  k.box(P.blueIn, S.x0 + 0.25, 2.8, ZB - 0.02, S.x1 - 0.15, 3.0, ZB, 1);
  k.box(P.darkIn, S.x0 + 0.25, FL, F + 0.3, S.x0 + 0.27, 0.12, ZB, 1);

  // ---------- gondolas (two faces, four shelves, header boards, readable price strips)
  const stock = createShelfStock('shop-stock');
  const priceMat = istd({ map: priceStripTex(), roughness: 0.6 }); priceMat.name = 'price-strip';
  const levels = [0.14, 0.52, 0.9, 1.28];
  const midZ = (GZ0 + GZ1) / 2;
  for (const gd of GONDOLAS) {
    const x0 = gd.x - GW / 2, x1 = gd.x + GW / 2;
    k.box(P.whiteIn, x0, FL, GZ0, x1, 0.12, GZ1, 1);
    k.box(P.greyIn, gd.x - 0.04, FL, GZ0, gd.x + 0.04, 1.62, GZ1, 1);
    k.box(P.greenIn, x0, FL, GZ0 - 0.02, x1, 0.12, GZ0, 1); k.box(P.greenIn, x0, FL, GZ1, x1, 0.12, GZ1 + 0.02, 1);
    for (const y of levels) {
      k.box(P.whiteIn, x0, y, GZ0, x1, y + 0.025, GZ1, 1);
      for (const side of [-1, 1]) {
        const fx = side < 0 ? x0 : x1;
        const strip = new THREE.PlaneGeometry(GZ1 - GZ0, 0.05);
        const uv = strip.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (GZ1 - GZ0) / 1.6);
        k.add(priceMat, strip, { pos: [fx + side * 0.003, y + 0.012, midZ], rot: [0, side * Math.PI / 2, 0] });
      }
      gd.cats.forEach((tiles, si) => {
        const side = si === 0 ? -1 : 1;
        const fx = gd.x + side * 0.32;
        const shape = tiles === CAT.chips ? 'bag' : tiles === CAT.carcare || tiles === CAT.moto ? (rng() < 0.5 ? 'box' : 'pack') : tiles === CAT.juice ? 'box' : tiles === CAT.pso ? (y < 0.5 ? 'jug' : 'box') : 'box';
        stock.row(shape, tiles, fx, GZ0 + 0.1, fx, GZ1 - 0.1, y + 0.025, side < 0 ? -Math.PI / 2 : Math.PI / 2, rng, { width: shape === 'jug' ? 0.2 : 0.17, deep: 2, back: [-side, 0] });
      });
    }
    for (const end of [GZ0 - 0.02, GZ1 + 0.02]) {
      const tex = canvasTex(512, 160, (g, w, h) => { g.fillStyle = gd.title.startsWith('PSO') ? '#12509E' : '#00A651'; g.fillRect(0, 0, w, h); g.fillStyle = '#F5E400'; g.fillRect(0, h - 12, w, 12); fitText(g, gd.title, w / 2, 56, w - 30, 44); fitText(g, gd.ur, w / 2, 118, w - 30, 34, { font: FONTS.nastaliq, weight: 400, rtl: true }); });
      const m = istd({ map: tex, roughness: 0.5 }); m.name = 'gondola-header';
      const front = end < midZ;
      k.add(m, new THREE.PlaneGeometry(GW + 0.1, 0.34), { pos: [gd.x, 1.82, end + (front ? -0.01 : 0.01)], rot: [0, front ? Math.PI : 0, 0] });
      k.box(P.greyIn, gd.x - 0.02, 1.62, end - 0.01, gd.x + 0.02, 1.66, end + 0.01, 1);
    }
    C.addBox(x0, GZ0, x1, GZ1, { y1: 1.7, tag: 'gondola' });
  }

  // ---------- PSO lubricants wall (west wall): Carient, Blaze 4T, DEO
  const lx = S.x0 + 0.25, lz0 = F + 1.0, lz1 = ZB - 0.6, lm = (lz0 + lz1) / 2, lL = lz1 - lz0;
  k.box(P.darkIn, lx, FL, lz0, lx + 0.5, 2.45, lz1, 1);
  for (const y of [0.15, 0.6, 1.05, 1.5, 1.95]) {
    k.box(P.steelIn, lx, y, lz0, lx + 0.55, y + 0.03, lz1, 1);
    const tiles = y < 0.6 ? [CAT.lubes[5], CAT.lubes[0], CAT.lubes[1]] : y < 1.5 ? CAT.lubes : [CAT.lubes[3], CAT.lubes[4]];
    stock.row(y < 0.6 ? 'jug' : 'lube1', tiles, lx + 0.3, lz0 + 0.1, lx + 0.3, lz1 - 0.1, y + 0.03, Math.PI / 2, rng, { width: y < 0.6 ? 0.21 : 0.11, deep: 2, back: [-1, 0], fill: 0.97 });
    const strip = new THREE.PlaneGeometry(lL - 0.2, 0.05); const uv = strip.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (lL - 0.2) / 1.6);
    k.add(priceMat, strip, { pos: [lx + 0.553, y + 0.015, lm], rot: [0, Math.PI / 2, 0] });
  }
  const lubeTex = canvasTex(2048, 200, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#0d3f80'); gr.addColorStop(0.5, '#12509E'); gr.addColorStop(1, '#0d3f80'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#00A65A'; g.fillRect(0, h - 22, w, 11); g.fillStyle = '#FFD520'; g.fillRect(0, h - 11, w, 11);
    drawLogo(g, 'roundel', 30, 16, 150, 150); drawLogo(g, 'roundel', w - 180, 16, 150, 150);
    fitText(g, 'PSO Lubricants  ·  Carient  ·  Blaze 4T  ·  DEO', w / 2, 70, w - 440, 78);
    fitText(g, 'Ask about an on-the-spot oil change at PSO AutoCare  ·  پی ایس او آٹو کیئر پر فوری آئل چینج', w / 2, 145, w - 440, 38, { weight: 500, color: '#dbe9ff' });
  });
  const lubeSign = new THREE.MeshStandardMaterial({ map: lubeTex, emissiveMap: lubeTex, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 });
  lubeSign.userData.night = { day: 0.6, night: 1.0 }; nightList.push(lubeSign); lubeSign.name = 'lube-header';
  k.add(lubeSign, new THREE.PlaneGeometry(lL, lL * 0.0977), { pos: [lx + 0.52, 3.15, lm], rot: [0, Math.PI / 2, 0] });
  C.addBox(S.x0, lz0, lx + 0.55, lz1, { tag: 'shelf' });

  // ---------- chillers with glass doors (on the back-of-house wall)
  const cw = (CHILL.x1 - CHILL.x0) / CHILL.n;
  k.box(P.darkIn, CHILL.x0 - 0.1, FL, CHILL.z, CHILL.x1 + 0.1, 2.35, ZB, 1);
  const chillLight = nightEmissive(nightList, 0xeaf6ff, 1.4, 1.8, { name: 'chiller-back' });
  k.box(chillLight, CHILL.x0, 0.12, ZB - 0.16, CHILL.x1, 2.1, ZB - 0.14, 1);
  for (const y of [0.25, 0.65, 1.05, 1.45, 1.82]) {
    k.box(P.steelIn, CHILL.x0, y, CHILL.z + 0.1, CHILL.x1, y + 0.02, ZB - 0.16, 1);
    stock.row(y < 0.6 ? 'bottle' : y < 1.3 ? 'can' : 'bottle', y < 0.6 ? CAT.water : y < 1.0 ? CAT.drinks : y < 1.4 ? CAT.juice.concat(CAT.drinks) : CAT.dairy, CHILL.x0 + 0.05, CHILL.z + 0.32, CHILL.x1 - 0.05, CHILL.z + 0.32, y + 0.02, Math.PI, rng, { width: 0.075, gap: 0.01, deep: 3, back: [0, 1], depthStep: 0.08 });
  }
  for (let i = 0; i <= CHILL.n; i++) k.box(P.gunIn, CHILL.x0 + i * cw - 0.025, FL, CHILL.z - 0.02, CHILL.x0 + i * cw + 0.025, 2.35, CHILL.z + 0.05, 1);
  const chillSignTex = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#0a2f5e'; g.fillRect(0, 0, w, h); fitText(g, 'Chilled drinks  ·  ٹھنڈے مشروبات  ·  Water · Juice · Lassi', w / 2, h / 2, w - 40, 60, { color: '#bfe6ff' }); });
  const chillSign = new THREE.MeshStandardMaterial({ map: chillSignTex, emissiveMap: chillSignTex, emissive: 0xffffff, emissiveIntensity: 0.8 }); chillSign.name = 'chill-sign';
  k.add(chillSign, new THREE.PlaneGeometry(CHILL.x1 - CHILL.x0, 0.45), { pos: [(CHILL.x0 + CHILL.x1) / 2, 2.65, CHILL.z - 0.02], rot: [0, Math.PI, 0] });
  k.box(P.darkIn, CHILL.x0 - 0.1, 2.35, CHILL.z - 0.01, CHILL.x1 + 0.1, 2.9, ZB, 1);
  C.addBox(CHILL.x0 - 0.1, CHILL.z - 0.05, CHILL.x1 + 0.1, ZB, { tag: 'chiller' });
  const chiller = buildChillerDoors(detail, CHILL, cw);

  // ---------- Grab & Go open multideck (on the café partition, faces west)
  const gx = S.x1 - 0.15, gz0 = F + 6.2, gz1 = CHILL.z - 0.2, gm = (gz0 + gz1) / 2;
  k.box(P.blackIn, gx - 0.7, FL, gz0, gx, 2.3, gz1, 1);
  const ggLight = nightEmissive(nightList, 0xfff4e0, 1.2, 1.6, { name: 'grab-light' });
  k.box(ggLight, gx - 0.66, 0.3, gz0 + 0.05, gx - 0.64, 2.0, gz1 - 0.05, 1);
  for (const y of [0.35, 0.75, 1.15, 1.55]) {
    k.box(P.steelIn, gx - 0.7, y, gz0, gx - 0.1, y + 0.02, gz1, 1);
    stock.row(y > 1.3 ? 'cup' : 'pack', y > 1.3 ? CAT.dairy : CAT.grab, gx - 0.45, gz0 + 0.1, gx - 0.45, gz1 - 0.1, y + 0.02, -Math.PI / 2, rng, { width: y > 1.3 ? 0.11 : 0.21, deep: 2, back: [1, 0], depthStep: 0.12 });
  }
  const ggTex = canvasTex(1024, 192, (g, w, h) => { g.fillStyle = '#00A651'; g.fillRect(0, 0, w, h); g.fillStyle = '#F5E400'; g.fillRect(0, 0, w * 0.36, h); fitText(g, 'GRAB', w * 0.18, h / 2, w * 0.32, 110, { color: '#0a5e2e' }); fitText(g, '& GO  ·  گریب اینڈ گو', w * 0.68, h * 0.42, w * 0.6, 70); fitText(g, 'Fresh wraps, sandwiches, fruit — packed today', w * 0.68, h * 0.8, w * 0.6, 30, { weight: 500 }); });
  const ggSign = new THREE.MeshStandardMaterial({ map: ggTex, emissiveMap: ggTex, emissive: 0xffffff, emissiveIntensity: 0.6 }); ggSign.userData.night = { day: 0.6, night: 1 }; nightList.push(ggSign); ggSign.name = 'grab-sign';
  k.add(ggSign, new THREE.PlaneGeometry(gz1 - gz0, (gz1 - gz0) * 0.1875), { pos: [gx - 0.72, 2.8, gm], rot: [0, -Math.PI / 2, 0] });
  C.addBox(gx - 0.72, gz0, gx, gz1, { tag: 'chiller' });

  // ---------- hot-food corner (heated display on the partition, warm light, glass front faces west)
  const hx0 = S.x1 - 1.25, hx1 = S.x1 - 0.15, hz0 = a1 + 0.5, hz1 = gz0 - 0.3;
  k.box(P.blackIn, hx0, FL, hz0, hx1, 0.95, hz1, 1);
  k.box(P.steelIn, hx0, 0.95, hz0, hx1, 0.98, hz1, 1);
  const warm = nightEmissive(nightList, 0xffa23a, 1.6, 2.2, { name: 'hot-food-warm' });
  k.box(warm, hx0 + 0.1, 1.42, hz0 + 0.1, hx1 - 0.1, 1.45, hz1 - 0.1, 1);
  k.box(P.blackIn, hx0, 1.45, hz0, hx1, 1.48, hz1, 1);
  kd.add(P.glass, new THREE.PlaneGeometry(hz1 - hz0, 0.47), { pos: [hx0 - 0.005, 1.2, (hz0 + hz1) / 2], rot: [0, -Math.PI / 2, 0] });
  const food = istd({ color: 0xc98236, roughness: 0.7 }); food.name = 'food';
  for (let i = 0; i < 12; i++) { const fz = hz0 + 0.25 + (i % 6) * ((hz1 - hz0 - 0.5) / 5), fx = hx0 + 0.3 + Math.floor(i / 6) * 0.45; kd.add(food, new THREE.ConeGeometry(0.09, 0.1, 3), { pos: [fx, 1.03, fz], rot: [Math.PI / 2, 0, i] }); kd.add(food, new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), { pos: [fx + 0.15, 1.02, fz + 0.12], rot: [Math.PI / 2, 0, 0] }); }
  const hfTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#b5542a'; g.fillRect(0, 0, w, h); fitText(g, 'HOT FOOD  ·  گرم کھانا', w / 2, 46, w - 20, 44); fitText(g, 'Samosa · paratha roll · bun kabab', w / 2, 98, w - 20, 26, { weight: 500 }); });
  const hfSign = new THREE.MeshStandardMaterial({ map: hfTex, emissiveMap: hfTex, emissive: 0xffffff, emissiveIntensity: 0.7 }); hfSign.name = 'hotfood-sign';
  k.add(hfSign, new THREE.PlaneGeometry(2.2, 0.55), { pos: [S.x1 - 0.17, 2.55, (hz0 + hz1) / 2], rot: [0, -Math.PI / 2, 0] });
  C.addBox(hx0, hz0, hx1, hz1, { y1: 1.5, tag: 'counter' });

  // ---------- checkout: counter, POS, customer display, scanner, bag rack, back shelf with PSO own brand
  const cx = CHECKOUT.x, cz0 = F + 1.4, cz1 = F + 5.0;
  k.box(P.whiteIn, cx - 0.4, FL, cz0, cx + 0.4, 1.0, cz1, 1);
  k.box(P.blueIn, cx + 0.4, 0.15, cz0 - 0.02, cx + 0.42, 0.85, cz1 + 0.02, 1);
  k.box(SF.marbleDark, cx - 0.45, 1.0, cz0 - 0.05, cx + 0.45, 1.04, cz1 + 0.05, SPAN.marble);
  k.box(P.blackIn, cx - 0.2, 1.04, cz0 + 0.8, cx + 0.1, 1.06, cz0 + 1.7, 1);
  const scanGlow = nightEmissive(nightList, 0xff2a2a, 0.9, 1.2, { name: 'scanner' });
  k.box(scanGlow, cx - 0.12, 1.061, cz0 + 1.1, cx + 0.06, 1.064, cz0 + 1.3, 1);
  k.boxC(P.darkIn, cx - 0.25, 1.22, CHECKOUT.cashier.z + 0.1, 0.25, 0.3, 0.06, Math.PI / 2 - 0.3);
  k.boxC(P.darkIn, cx + 0.32, 1.2, CHECKOUT.cashier.z + 0.1, 0.04, 0.24, 0.2, 0);
  k.boxC(P.darkIn, cx + 0.12, 1.1, cz0 + 2.9, 0.12, 0.08, 0.18, 0);
  k.box(P.steelIn, cx - 0.2, 1.04, cz1 - 0.6, cx + 0.2, 1.25, cz1 - 0.1, 1);
  C.addBox(cx - 0.45, cz0 - 0.05, cx + 0.45, cz1 + 0.05, { y1: 1.2, tag: 'counter' });
  const bx = S.x1 - 9.5;
  k.box(P.darkIn, bx - 0.25, FL, cz0, bx + 0.25, 2.2, cz1 + 0.4, 1);
  for (const y of [0.3, 0.75, 1.2, 1.65]) { k.box(P.steelIn, bx - 0.25, y, cz0, bx + 0.28, y + 0.025, cz1 + 0.4, 1); stock.row(y < 0.7 ? 'jug' : 'box', CAT.pso, bx + 0.1, cz0 + 0.1, bx + 0.1, cz1 + 0.3, y + 0.025, Math.PI / 2, rng, { width: 0.2, deep: 1 }); }
  C.addBox(bx - 0.25, cz0, bx + 0.3, cz1 + 0.4, { tag: 'shelf' });
  // motorcycle essentials pegboard on the back-of-house wall
  const mx0 = od1 + 0.6, mx1 = od1 + 3.4;
  k.box(P.blueIn, mx0, FL, ZB - 0.1, mx1, 2.1, ZB, 1);
  stock.row('pack', CAT.moto, mx0 + 0.1, ZB - 0.22, mx1 - 0.1, ZB - 0.22, 1.5, Math.PI, rng, { width: 0.24, deep: 1 });
  stock.row('box', CAT.moto, mx0 + 0.1, ZB - 0.22, mx1 - 0.1, ZB - 0.22, 1.0, Math.PI, rng, { width: 0.2, deep: 1 });
  stock.row('lube1', [CAT.lubes[3], CAT.lubes[4]], mx0 + 0.1, ZB - 0.22, mx1 - 0.1, ZB - 0.22, 0.5, Math.PI, rng, { width: 0.13, deep: 1 });
  for (const y of [0.5, 1.0, 1.5]) k.box(P.steelIn, mx0 + 0.1, y - 0.02, ZB - 0.37, mx1 - 0.1, y, ZB - 0.1, 1);
  const motoTex = canvasTex(512, 96, (g, w, h) => { g.fillStyle = '#6a4fb3'; g.fillRect(0, 0, w, h); fitText(g, 'Motorcycle essentials · موٹر سائیکل', w / 2, h / 2, w - 20, 40); });
  const motoSign = istd({ map: motoTex, roughness: 0.5 }); motoSign.name = 'moto-sign';
  k.add(motoSign, new THREE.PlaneGeometry(mx1 - mx0, 0.5), { pos: [(mx0 + mx1) / 2, 2.35, ZB - 0.01], rot: [0, Math.PI, 0] });
  C.addBox(mx0, ZB - 0.4, mx1, ZB, { tag: 'shelf' });
  // promo table near the door
  const tx = S.x1 - 3.6, tz = F + 6.6;
  k.box(P.woodDark, tx - 0.6, FL, tz - 0.6, tx + 0.6, 0.8, tz + 0.6, 1);
  stock.row('box', CAT.biscuits, tx - 0.5, tz, tx + 0.5, tz, 0.8, Math.PI, rng, { width: 0.17, deep: 3, back: [0, 1], depthStep: 0.15 });
  C.addBox(tx - 0.6, tz - 0.6, tx + 0.6, tz + 0.6, { y1: 0.9, tag: 'table' });
  // CCTV domes + fire extinguishers + plants
  const domeMat = istd({ color: 0x111111, roughness: 0.1, metalness: 0.5 }); domeMat.name = 'cctv-dome';
  for (const [x, z] of [[S.x0 + 4, F + 2], [S.x0 + 12, F + 6], [S.x1 - 4, F + 3], [S.x0 + 7, ZB - 1.2]]) { kd.add(domeMat, new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), { pos: [x, CEIL, z], rot: [Math.PI, 0, 0] }); kd.cyl(P.whiteIn, x, CEIL - 0.01, z, 0.12, 0.02, 12); }
  extinguisher(k, P, S.x0 + 0.32, F + 0.6, Math.PI / 2); extinguisher(k, P, od0 - 0.5, ZB - 0.02, Math.PI);
  pot(kd, P, S.x0 + 1.1, ZB - 0.45, 1.2, rng); pot(kd, P, S.x1 - 0.6, F + 0.7, 1, rng);
  const estop = istd({ color: 0xd01818, roughness: 0.35 }); estop.name = 'estop';
  k.boxC(P.yellowIn, S.x1 - 0.7, 1.5, ZB - 0.01, 0.2, 0.2, 0.03); kd.cyl(estop, S.x1 - 0.7, 1.5, ZB - 0.05, 0.05, 0.04, 12, 0.05, [Math.PI / 2, 0, 0]);

  // ---------- back office (CCTV wall), staff room, store
  officeAndBOH(k, kd, P, rng, nightList, ctx, sd0);

  const atlas = packagingAtlas();
  stock.build(detail, atlasMaterial(atlas), productGeos());
  kd.build(detail, { cast: false });
  k.build(grp, { cast: false });

  // ---------- one fill light (always present so the light count never changes)
  const light = new THREE.PointLight(0xfff4e6, 0, 20, 1.6); light.position.set((S.x0 + S.x1) / 2, 3.6, (F + ZB) / 2); light.name = 'shop-fill'; grp.add(light);
  return { group: grp, detail, chiller, light, stockCount: stock.count() };
}

/** Instanced chiller glass doors with per-door frost; opening a door clears its frost. */
function buildChillerDoors(parent, CH, cw) {
  const n = CH.n;
  const geo = new THREE.PlaneGeometry(cw - 0.06, 2.15); geo.translate((cw - 0.06) / 2, 1.2, 0);
  const frost = new Float32Array(n).fill(0.75);
  geo.setAttribute('aFrost', new THREE.InstancedBufferAttribute(frost, 1));
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 });
  mat.name = 'chiller-glass';
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aFrost; varying float vFrost; varying vec2 vUvF;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vFrost = aFrost; vUvF = uv;');
    sh.fragmentShader = 'varying float vFrost; varying vec2 vUvF;\nfloat fh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      // condensation: fine mist thicker at the bottom and edges, with droplets
      vec2 q = vUvF * vec2(24.0, 60.0); vec2 id = floor(q); vec2 f = fract(q) - 0.5;
      float drop = step(0.82, fh(id)) * smoothstep(0.28, 0.12, length(f));
      float edge = smoothstep(0.35, 0.0, min(min(vUvF.x, 1.0 - vUvF.x), min(vUvF.y * 0.7, 1.0 - vUvF.y)));
      float mist = vFrost * (0.45 + 0.4 * (1.0 - vUvF.y) + 0.3 * edge);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 1.0), clamp(mist + drop * vFrost, 0.0, 1.0));
      diffuseColor.a = mix(diffuseColor.a, 0.78, clamp(mist * 0.9 + drop * vFrost * 0.6, 0.0, 1.0));`);
  };
  mat.customProgramCacheKey = () => 'chiller-frost';
  const im = new THREE.InstancedMesh(geo, mat, n); im.name = 'chiller-doors';
  const angle = new Float32Array(n), target = new Float32Array(n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const setM = (i) => { e.set(0, Math.PI + angle[i], 0); q.setFromEuler(e); p.set(CH.x0 + (i + 1) * cw - 0.03, 0, CH.z - 0.06); im.setMatrixAt(i, m4.compose(p, q, one)); };
  for (let i = 0; i < n; i++) setM(i);
  im.computeBoundingSphere();
  parent.add(im);
  const timers = new Float32Array(n);
  return {
    mesh: im, n, cw,
    doorAt(x) { return Math.max(0, Math.min(n - 1, Math.floor((x - CH.x0) / cw))); },
    open(i) { target[i] = 1; timers[i] = 6; },
    isOpen: (i) => target[i] > 0,
    update(dt) {
      let mDirty = false, fDirty = false;
      for (let i = 0; i < n; i++) {
        if (timers[i] > 0) { timers[i] -= dt; if (timers[i] <= 0) target[i] = 0; }
        const want = target[i] * 1.5;
        if (Math.abs(angle[i] - want) > 1e-3) { angle[i] += Math.sign(want - angle[i]) * Math.min(Math.abs(want - angle[i]), dt * 2.2); setM(i); mDirty = true; }
        // frost clears while open, slowly re-forms after the door closes
        const ft = target[i] > 0 ? 0 : 0.75;
        const nf = frost[i] + (ft - frost[i]) * Math.min(1, dt * (target[i] > 0 ? 1.8 : 0.05));
        if (Math.abs(nf - frost[i]) > 1e-4) { frost[i] = nf; fDirty = true; }
      }
      if (mDirty) im.instanceMatrix.needsUpdate = true;
      if (fDirty) geo.attributes.aFrost.needsUpdate = true;
    },
  };
}

function officeAndBOH(k, kd, P, rng, nightList, ctx, storeX) {
  const O = OFFICE, ox = O.x0, oz = O.z0;
  k.box(P.greyIn, O.x0, FL, O.z0, O.x1, FL + 0.005, O.z1, 1);
  k.box(P.whiteIn, O.x0 + 0.3, CEIL - 0.5, O.z0, BK > 0 ? S.x1 : O.x1, CEIL - 0.45, O.z1, 1);
  const desk = P.woodDark;
  k.box(desk, ox + 1.2, 0.72, oz + 1.6, ox + 4.0, 0.76, oz + 2.3, 1); k.box(P.darkIn, ox + 1.3, FL, oz + 1.65, ox + 1.4, 0.72, oz + 2.25, 1); k.box(P.darkIn, ox + 3.8, FL, oz + 1.65, ox + 3.9, 0.72, oz + 2.25, 1);
  k.boxC(P.darkIn, ox + 2.6, 0.95, oz + 2.15, 0.55, 0.36, 0.04, 0);
  k.boxC(P.darkIn, ox + 2.6, 0.78, oz + 2.15, 0.04, 0.06, 0.04, 0);
  k.boxC(P.leather, ox + 2.6, 0.48, oz + 1.15, 0.5, 0.08, 0.5, 0); k.boxC(P.leather, ox + 2.6, 0.85, oz + 0.9, 0.5, 0.6, 0.08, 0); k.cyl(P.steelIn, ox + 2.6, FL, oz + 1.15, 0.03, 0.44, 8);
  k.box(P.gunIn, ox + 0.3, FL, oz + 0.2, ox + 0.8, 1.2, oz + 0.9, 1);
  k.box(P.darkIn, ox + 0.25, 1.0, oz + 0.25, ox + 0.3, 3.0, O.z1 - 0.2, 1);       // CCTV wall backing (west wall)
  k.box(P.darkIn, O.x1 - 0.85, FL, O.z1 - 0.65, O.x1 - 0.2, 2.0, O.z1 - 0.05, 1);  // filing cabinet
  ctx.colliders.addBox(ox + 1.2, oz + 1.6, ox + 4.0, oz + 2.3, { y1: 0.8, tag: 'desk' });
  // staff room (4 m) between office and store
  const sx = O.x1 + 0.15;
  k.box(P.woodDark, sx + 1.0, 0.72, oz + 0.9, sx + 2.8, 0.76, oz + 1.8, 1); k.cyl(P.darkIn, sx + 1.9, FL, oz + 1.35, 0.05, 0.72, 8);
  for (let i = 0; i < 4; i++) k.box(i % 2 ? P.blueIn : P.greyIn, sx + 0.2 + i * 0.5, FL, O.z1 - 0.55, sx + 0.65 + i * 0.5, 1.9, O.z1 - 0.05, 1);
  k.boxC(P.whiteIn, sx + 3.3, 0.9, oz + 0.5, 0.5, 0.8, 0.5, 0);
  // store: cartons and pallets
  const carton = istd({ color: 0xb8915e, roughness: 0.9 }); carton.name = 'carton';
  for (let i = 0; i < 16; i++) { const x = storeX - 0.5 + (i % 8) * 1.6 + rng() * 0.3, z = oz + 0.9 + Math.floor(i / 8) * 1.0; const h = 0.3 + (i * 7 % 5) * 0.18; if (x + 0.8 < S.x1 - 0.2) k.box(carton, x, FL, z, x + 0.8, FL + h, z + 0.7, 0.6); }
  void kd; void nightList;
}

/**
 * CCTV wall: four low-res render targets from fixed cameras, rendered round-robin
 * at ≤ 2 Hz in total and only while the player is inside the office.
 */
export function createCCTV(ctx, parent) {
  const W = 192, H = 108;
  const cams = [
    { name: 'CAM 1 · FORECOURT', pos: [ZONES.canopy.x1 + 2, 6.2, ZONES.canopy.z1 + 1], look: [(ZONES.canopy.x0 + ZONES.canopy.x1) / 2, 0, (ZONES.canopy.z0 + ZONES.canopy.z1) / 2] },
    { name: 'CAM 2 · SHOP STOP', pos: [S.x0 + 0.6, 3.6, F + 0.6], look: [S.x1 - 6, 0.6, F + 6] },
    { name: 'CAM 3 · VIBE CAFÉ', pos: [ZONES.vibe.x1 - 0.5, 3.6, F + 0.6], look: [ZONES.vibe.x0 + 6, 0.8, F + 7] },
    { name: 'CAM 4 · TANKER BAY', pos: [ZONES.tankerBay.x1 + 4, 5.6, ZONES.tankerBay.z1 + 1.5], look: [TANKER_STOP.x, 0, TANKER_STOP.z] },
  ];
  const rts = [], screens = [];
  const overlayK = createKit('cctv-frame');
  cams.forEach((c, i) => {
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 0 });
    const cam = new THREE.PerspectiveCamera(62, W / H, 0.2, 200); cam.position.set(...c.pos); cam.lookAt(...c.look); cam.updateMatrixWorld();
    const label = canvasTex(256, 32, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, w, h); g.fillStyle = '#9dffa8'; g.font = '600 16px monospace'; g.textBaseline = 'middle'; g.fillText(c.name + '  ● REC', 8, h / 2); });
    const mat = new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false }); mat.name = 'cctv-feed';
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.54), mat);
    const row = Math.floor(i / 2), col = i % 2;
    m.position.set(OFFICE.x0 + 0.32, 2.45 - row * 0.62, OFFICE.z0 + 0.75 + col * 1.02); m.rotation.y = Math.PI / 2; parent.add(m);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.12), new THREE.MeshBasicMaterial({ map: label, transparent: true, toneMapped: false }));
    lab.position.copy(m.position).add(new THREE.Vector3(0.005, 0.21, 0)); lab.rotation.y = Math.PI / 2; parent.add(lab);
    overlayK.box(palette().darkIn, OFFICE.x0 + 0.29, m.position.y - 0.3, m.position.z - 0.5, OFFICE.x0 + 0.31, m.position.y + 0.3, m.position.z + 0.5, 1);
    rts.push(rt); screens.push({ cam, mat });
  });
  overlayK.build(parent, { cast: false });
  let i = 0, acc = 0, active = false;
  const inOffice = () => { const p = ctx.playerPos; return p.x > OFFICE.x0 && p.x < OFFICE.x1 && p.z > OFFICE.z0 && p.z < OFFICE.z1 && ctx.mode === 'foot'; };
  ctx.addSystem('cctv', (dt) => {
    active = inOffice();
    if (!active) return;
    acc += dt; if (acc < 0.5) return; acc = 0;  // 2 Hz total, one camera per tick
    const r = ctx.renderer, prevRT = r.getRenderTarget(), prevAuto = r.shadowMap.autoUpdate, prevTone = r.toneMapping;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(rts[i]); r.render(ctx.scene, screens[i].cam); r.setRenderTarget(prevRT);
    r.shadowMap.autoUpdate = prevAuto; r.toneMapping = prevTone;
    i = (i + 1) % rts.length;
  }, { hz: 0, order: 60 });
  return { active: () => active, dispose() { rts.forEach((r) => r.dispose()); } };
}
