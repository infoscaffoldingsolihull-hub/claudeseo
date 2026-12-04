// WASHROOM BLOCK (WS5.4, Rec. d), MUSALLA + WUDU (WS5.5), SABEEL and the
// drive-thru pickup room. Spotless and bright: men's, women's (also a direct
// door from the Shaheen side), accessible WC, baby change; touch-free taps,
// hand dryers, a real QR feedback code on every door. Calm carpeted prayer room
// with shoe racks and a separate wudu area with steel taps. No audio here.
import * as THREE from 'three';
import { FONTS } from '../../engine/textures.js';
import { encodeQR, drawQR } from '../../digital/qr.js';
import { createKit, canvasTex, fitText, triSign, nightEmissive, istd } from './common.js';
import { palette, pot, extinguisher, bench } from './props.js';
import { FL } from './shell.js';

const WC = 3.0; // washroom ceiling
export const ROOMS = {
  lobby: { x0: 21.4, x1: 28.6, z0: 0, z1: 3.6 },
  accessible: { x0: 18, x1: 21.4, z0: 0, z1: 3.6, door: { x: 21.4, z: 1.8 } },
  baby: { x0: 28.6, x1: 32, z0: 0, z1: 3.6, door: { x: 28.6, z: 1.8 } },
  men: { x0: 18, x1: 25, z0: 3.6, z1: 12, door: { x: 22.5, z: 3.6 } },
  women: { x0: 25, x1: 32, z0: 3.6, z1: 12, door: { x: 27.5, z: 3.6 } },
  wudu: { x0: 18, x1: 22.5, z0: 12, z1: 20 },
  musalla: { x0: 22.5, x1: 28.5, z0: 12, z1: 20 },
  pickup: { x0: 28.5, x1: 32, z0: 12, z1: 20 },
};
export const LOG_SCREEN = { x: 22.9, y: 1.6, z: -0.36 };
export const SABEEL = { x: 19.6, z: -0.8 };
/** Cleaner's round: [x, z, anim at stop, seconds, room] — routed through doorways. */
export const ROUND = [
  [25, 1.6, 'idle', 2, 'Lobby'],
  [22.5, 2.8, null, 0], [22.4, 5.0, null, 0], [19.6, 6.2, 'wipe', 6, 'Men'], [20.6, 9.0, 'wipe', 5, 'Men'], [23.6, 6.2, 'wipe', 5, 'Men'], [22.5, 4.6, null, 0], [22.5, 2.8, null, 0],
  [27.5, 2.8, null, 0], [27.6, 5.0, null, 0], [26.4, 6.5, 'wipe', 5, 'Women'], [28.5, 9.2, 'wipe', 5, 'Women'], [30.6, 9.2, 'wipe', 5, 'Women'], [27.5, 4.6, null, 0], [27.5, 2.8, null, 0],
  [22.2, 1.8, null, 0], [20.3, 1.8, 'wipe', 5, 'Accessible'], [22.2, 1.8, null, 0],
  [27.8, 1.8, null, 0], [29.8, 1.8, 'wipe', 5, 'Baby change'], [27.8, 1.8, null, 0],
  [25, 1.6, 'phone', 3, 'Log'],
];

export function buildWashrooms(ctx, root, nightList, rng) {
  const P = palette();
  const grp = new THREE.Group(); grp.name = 'washroom-block'; root.add(grp);
  const detail = new THREE.Group(); detail.name = 'washroom-detail'; grp.add(detail);
  const k = createKit('wash'), kd = createKit('wash-detail');
  const C = ctx.colliders;
  const wall = (x0, z0, x1, z1, mat = P.whiteIn, h = WC) => { k.box(mat, x0, FL, z0, x1, h, z1, 1.2); C.addBox(x0, z0, x1, z1, { tag: 'wall' }); };
  const wallTile = istd({ color: 0xf6f7f6, roughness: 0.25 }); wallTile.name = 'wall-tile';
  // ceilings + LED panels
  k.box(P.whiteIn, 18, WC, 0, 32, WC + 0.05, 12, 2);
  k.box(P.whiteIn, 18, 3.4, 12, 32, 3.45, 20, 2);
  const led = nightEmissive(nightList, 0xf4fbff, 1.7, 2.4, { name: 'washroom-led' });
  for (const [x, z] of [[25, 1.8], [19.7, 1.8], [30.3, 1.8], [21.5, 6], [21.5, 10], [28.5, 6], [28.5, 10]]) k.box(led, x - 0.6, WC - 0.02, z - 0.6, x + 0.6, WC, z + 0.6, 1);
  // ---------- partitions (doorways open; QR codes beside each)
  wall(21.3, 0.2, 21.5, 1.2); wall(21.3, 2.4, 21.5, 3.6);
  wall(28.5, 0.2, 28.7, 1.2); wall(28.5, 2.4, 28.7, 3.6);
  wall(18.15, 3.5, 21.9, 3.7); wall(23.1, 3.5, 26.9, 3.7); wall(28.1, 3.5, 31.75, 3.7);
  wall(24.9, 3.7, 25.1, 12);
  wall(18.15, 11.9, 31.75, 12.1, P.plasterIn, 3.4);
  wall(31.75, 0.2, 32.0, 7.4); // inner face of east wall
  k.box(wallTile, 18.16, FL, 3.7, 18.2, 2.2, 11.9, 1); k.box(wallTile, 31.7, FL, 3.7, 31.74, 2.2, 11.9, 1);
  // privacy baffles inside men's / women's doors
  wall(21.0, 4.7, 23.9, 4.85); wall(26.1, 4.7, 29.0, 4.85);
  // ---------- men's: urinals with dividers, two cubicles, basins + dryers
  const ceramic = P.ceramic;
  for (let i = 0; i < 3; i++) { const z = 5.6 + i * 0.9; kd.add(ceramic, new THREE.CapsuleGeometry(0.17, 0.3, 4, 10), { pos: [18.35, 0.85, z], scale: [0.7, 1, 1] }); if (i) k.box(P.steelIn, 18.2, 0.5, z - 0.47, 18.75, 1.6, z - 0.43, 1); kd.cyl(P.chrome, 18.25, 1.25, z, 0.02, 0.15, 8); }
  cubicles(k, kd, P, 18.2, 21.6, 9.6, 11.9, 2, 'z');
  basins(k, kd, P, 24.85, 5.4, 8.6, -1, nightList);
  // ---------- women's: three cubicles, basins + dryers, sanitary bin
  cubicles(k, kd, P, 25.1, 31.7, 9.6, 11.9, 3, 'z');
  basins(k, kd, P, 25.15, 5.4, 8.6, 1, nightList);
  // ---------- accessible WC: grab rails, alarm cord, low basin
  kd.add(ceramic, new THREE.BoxGeometry(0.4, 0.42, 0.65), { pos: [18.7, 0.24, 2.6] });
  kd.add(ceramic, new THREE.BoxGeometry(0.45, 0.35, 0.2), { pos: [18.4, 0.62, 2.6] });
  kd.strut(P.chrome, [18.2, 0.75, 1.8], [18.2, 0.75, 3.3], 0.018);
  kd.strut(P.chrome, [19.1, 0.75, 2.2], [19.1, 0.75, 3.0], 0.018);
  kd.strut(P.chrome, [19.1, 0.75, 2.2], [19.1, 0.05, 2.2], 0.018);
  kd.add(ceramic, new THREE.BoxGeometry(0.5, 0.12, 0.4), { pos: [20.2, 0.78, 3.35] });
  kd.strut(P.red, [21.2, 2.2, 3.4], [21.2, 0.15, 3.4], 0.006);
  const accTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#12509E'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 24, 10, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(60, 38); g.lineTo(60, 70); g.lineTo(88, 70); g.lineTo(96, 100); g.stroke(); g.beginPath(); g.arc(60, 84, 26, 0.6, 3.6); g.stroke(); });
  // ---------- baby change: fold-down table, basin, bin, chair
  k.box(P.whiteIn, 31.3, 0.85, 0.6, 31.75, 0.92, 1.5, 1); k.box(P.blueIn, 31.3, 0.92, 0.6, 31.75, 1.0, 0.65, 1);
  kd.add(ceramic, new THREE.BoxGeometry(0.5, 0.12, 0.4), { pos: [30.0, 0.85, 3.35] });
  kd.cyl(P.steelIn, 31.4, FL, 2.8, 0.15, 0.55, 12);
  bench(kd, P, 29.4, 0.5, 0, 1.0, P.wood);
  // ---------- lobby: feedback tablet, sanitiser, bench, janitor cupboard
  k.box(P.blueIn, 21.5, FL, 3.3, 28.5, 0.1, 3.5, 1);
  k.box(P.woodDark, 24.4, FL, 3.25, 25.6, 2.1, 3.5, 1); // janitor cupboard door
  kd.cyl(P.whiteIn, 21.7, 1.0, 0.45, 0.05, 0.25, 10);
  extinguisher(k, P, 28.3, 0.35, 0);
  // ---------- signs + QR codes on every door
  const doorSigns = [
    { en: 'Men', ur: 'مرد', sd: 'مرد', x: 22.5, z: 3.48, ry: Math.PI, room: 'men', col: '#12509E' },
    { en: 'Women', ur: 'خواتین', sd: 'عورتون', x: 27.5, z: 3.48, ry: Math.PI, room: 'women', col: '#F0538A' },
    { en: 'Accessible', ur: 'معذور افراد', sd: 'معذور', x: 21.52, z: 1.8, ry: Math.PI / 2, room: 'accessible', col: '#12509E' },
    { en: 'Baby change', ur: 'بچوں کی تبدیلی', sd: 'ٻارن لاءِ', x: 28.48, z: 1.8, ry: -Math.PI / 2, room: 'baby', col: '#00A65A' },
    { en: 'Women', ur: 'خواتین', sd: 'عورتون', x: 32.36, z: 8, ry: Math.PI / 2, room: 'women-east', col: '#F0538A' },
  ];
  const qrSpots = [];
  for (const d of doorSigns) {
    const signTex = canvasTex(512, 192, (g, w, h) => triSign(g, w, h, { en: d.en, ur: d.ur, sd: d.sd, bg: d.col }));
    const sMat = istd({ map: signTex, roughness: 0.4 }); sMat.name = 'door-sign';
    const off = d.ry === Math.PI ? [0, -0.01] : d.ry === Math.PI / 2 ? [0.01, 0] : [-0.01, 0];
    const ax = Math.abs(d.ry) === Math.PI / 2;
    k.add(sMat, new THREE.PlaneGeometry(0.9, 0.34), { pos: [d.x + off[0], 2.35, d.z + off[1]], rot: [0, d.ry, 0] });
    const q = encodeQR(`PSO HYD-01 washroom feedback: ${d.room}. Rate 1-5 in the PSO app.`);
    const qTex = canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); drawQR(g, q, 16, 16, 224); fitText(g, 'Rate this washroom', w / 2, 266, w - 20, 22, { color: '#12509E' }); fitText(g, 'اپنی رائے دیں', w / 2, 298, w - 20, 22, { color: '#333', font: FONTS.nastaliq, weight: 400, rtl: true }); });
    const qMat = istd({ map: qTex, roughness: 0.5 }); qMat.name = 'qr';
    const side = ax ? 0 : 0.85;
    const qx = d.x + (ax ? off[0] * 2 : side), qz = d.z + (ax ? 0.85 : off[1] * 2);
    k.add(qMat, new THREE.PlaneGeometry(0.22, 0.275), { pos: [qx, 1.45, qz], rot: [0, d.ry, 0] });
    qrSpots.push({ room: d.room, x: qx, z: qz, y: 1.45, label: d.en });
  }
  const accMat = istd({ map: accTex }); accMat.name = 'acc-icon';
  k.add(accMat, new THREE.PlaneGeometry(0.22, 0.22), { pos: [21.53, 1.85, 2.75], rot: [0, Math.PI / 2, 0] });

  // ---------- wudu: steel trough with taps, seats, grate, shoe racks, towels
  wall(22.4, 12.1, 22.6, 18.3, P.plasterIn, 3.4); wall(22.4, 19.5, 22.6, 19.95, P.plasterIn, 3.4);
  wall(28.4, 12.1, 28.6, 19.95, P.plasterIn, 3.4);
  k.box(wallTile, 18.16, FL, 12.1, 18.22, 2.0, 18.6, 1);
  k.box(P.hala, 18.17, 2.0, 12.1, 18.23, 2.3, 18.6, 0.6);
  k.box(P.steelIn, 18.2, 0.55, 12.4, 18.75, 0.62, 18.0, 1);
  k.box(P.steelIn, 18.7, 0.35, 12.4, 18.75, 0.62, 18.0, 1);
  for (let i = 0; i < 6; i++) { const z = 12.9 + i * 0.95; kd.add(P.chrome, new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), { pos: [18.32, 1.0, z], rot: [0, 0, Math.PI / 2 - 0.3] }); kd.cyl(P.chrome, 18.22, 0.92, z, 0.03, 0.1, 8); kd.cyl(P.concrete, 19.55, FL, z, 0.17, 0.32, 12); }
  const grate = istd({ color: 0x8c9196, roughness: 0.4, metalness: 0.8 }); grate.name = 'wudu-grate';
  k.box(grate, 18.75, FL, 12.4, 19.1, FL + 0.01, 18.0, 0.3);
  shoeRack(k, kd, P, 20.0, 19.6, 1.8, rng);
  kd.box(P.whiteIn, 21.9, 1.2, 12.2, 22.35, 1.6, 12.4, 1);
  const wTex = canvasTex(512, 160, (g, w, h) => triSign(g, w, h, { en: 'Wudu area', ur: 'وضو خانہ', sd: 'وضو جي جاءِ', bg: '#0b6b3a' }));
  k.add(istd({ map: wTex }), new THREE.PlaneGeometry(1.0, 0.31), { pos: [20.2, 2.4, 12.13], rot: [0, 0, 0] });
  // ---------- musalla: carpet with saf rows facing qibla (≈ 266°, nearly due west), mihrab niche, jaali screen
  const carpetTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#1f5a3a'; g.fillRect(0, 0, w, h);
    // rows parallel to the west (qibla) wall: one prayer space 1.2 m x 0.75 m
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = r * 128, y = c * 85.3;
      g.fillStyle = '#24704a'; g.fillRect(x + 6, y + 6, 116, 73);
      g.strokeStyle = '#d8c48a'; g.lineWidth = 3; g.strokeRect(x + 10, y + 10, 108, 65);
      g.fillStyle = '#d8c48a'; g.beginPath(); g.moveTo(x + 14, y + 42); g.quadraticCurveTo(x + 30, y + 14, x + 46, y + 42); g.lineTo(x + 46, y + 70); g.lineTo(x + 14, y + 70); g.closePath(); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1;
    }
  });
  carpetTex.wrapS = carpetTex.wrapT = THREE.RepeatWrapping;
  const carpet = istd({ map: carpetTex, roughness: 0.98 }); carpet.name = 'carpet';
  const cg = new THREE.PlaneGeometry(5.8, 7.6); cg.rotateX(-Math.PI / 2); cg.translate(25.5, FL + 0.012, 16.05);
  const cuv = cg.attributes.uv; for (let i = 0; i < cuv.count; i++) cuv.setXY(i, cuv.getX(i) * 5.8 / 4.8, cuv.getY(i) * 7.6 / 4.5);
  k.add(carpet, cg);
  k.box(P.plasterIn, 22.6, 0.9, 14.9, 22.75, 2.7, 16.1, 1);           // mihrab niche back
  k.box(P.hala, 22.6, 0.9, 14.7, 22.85, 2.95, 14.9, 0.5); k.box(P.hala, 22.6, 0.9, 16.1, 22.85, 2.95, 16.3, 0.5); k.box(P.hala, 22.6, 2.7, 14.7, 22.85, 2.95, 16.3, 0.5);
  const calm = nightEmissive(nightList, 0xffd9a0, 0.5, 1.0, { name: 'musalla-wall-light' });
  for (const z of [13.0, 18.9]) k.box(calm, 22.62, 2.4, z - 0.25, 22.66, 2.6, z + 0.25, 1);
  k.box(calm, 24, 3.38, 13.5, 27, 3.4, 18.5, 1);
  // jaali screen for a separate women's section
  const jaali = istd({ color: 0x8a5a33, roughness: 0.7 }); jaali.name = 'jaali';
  for (let z = 12.4; z < 19.0; z += 0.16) kd.box(jaali, 27.4, FL, z, 27.45, 2.0, z + 0.05, 1);
  kd.box(jaali, 27.38, 1.95, 12.4, 27.47, 2.02, 19.0, 1);
  shoeRack(k, kd, P, 23.2, 19.55, 1.4, rng);
  const mTex = canvasTex(512, 160, (g, w, h) => triSign(g, w, h, { en: 'Musalla · quiet please', ur: 'مصلیٰ · خاموشی', sd: 'مصلیٰ · خاموشي', bg: '#0b6b3a' }));
  k.add(istd({ map: mTex }), new THREE.PlaneGeometry(1.1, 0.34), { pos: [22.38, 2.45, 18.9], rot: [0, -Math.PI / 2, 0] });
  pot(kd, P, 28.0, 12.5, 1.1, rng);
  // ---------- drive-thru pickup room (window on the east wall)
  k.box(P.blackIn, 31.0, FL, 13.6, 31.75, 0.98, 16.4, 1);
  k.box(P.woodDark, 31.0, 0.98, 13.6, 31.75, 1.02, 16.4, 1);
  k.box(P.steelIn, 28.7, FL, 18.6, 30.6, 1.8, 19.9, 1);
  const bag = istd({ color: 0x1b1b1d, roughness: 0.9 }); bag.name = 'vibe-bag';
  for (let i = 0; i < 5; i++) kd.box(bag, 28.8 + i * 0.36, 1.02, 18.7, 29.08 + i * 0.36, 1.36, 18.95, 1);
  C.addBox(31.0, 13.6, 31.75, 16.4, { y1: 1.0, tag: 'counter' });

  // ---------- sabeel (free chilled drinking water) outside the entrance
  const sx = SABEEL.x, sz = SABEEL.z;
  k.box(P.steel, sx - 0.4, 0, sz - 0.25, sx + 0.4, 1.15, sz + 0.25, 1);
  k.box(P.steel, sx - 0.42, 0.9, sz - 0.3, sx + 0.42, 0.93, sz - 0.25, 1);
  for (const dx of [-0.18, 0.18]) { k.cyl(P.chrome, sx + dx, 1.0, sz - 0.3, 0.025, 0.06, 8, 0.025, [Math.PI / 2, 0, 0]); k.boxC(P.blueIn, sx + dx, 1.08, sz - 0.27, 0.06, 0.04, 0.03); }
  k.box(P.steel, sx - 0.38, 0.06, sz - 0.42, sx + 0.38, 0.12, sz - 0.25, 1);
  k.cyl(P.whiteIn, sx + 0.55, 0.9, sz - 0.1, 0.05, 0.35, 10);
  const sabTex = canvasTex(512, 256, (g, w, h) => { triSign(g, w, h * 0.7, { en: 'Sabeel · chilled water, free', ur: 'سبیل · ٹھنڈا پانی مفت', sd: 'سبيل · ٿڌو پاڻي مفت', bg: '#0b7bd1' }); g.fillStyle = '#e8f6ff'; g.fillRect(0, h * 0.7, w, h * 0.3); fitText(g, 'Please take a cup · courtesy of PSO', w / 2, h * 0.85, w - 30, 26, { color: '#0b4a80' }); });
  const sabMat = new THREE.MeshStandardMaterial({ map: sabTex, emissiveMap: sabTex, emissive: 0xffffff, emissiveIntensity: 0.2 }); sabMat.userData.night = { day: 0.2, night: 0.8 }; nightList.push(sabMat); sabMat.name = 'sabeel-sign';
  k.add(sabMat, new THREE.PlaneGeometry(0.8, 0.4), { pos: [sx, 1.4, sz - 0.26], rot: [0, Math.PI, 0] });
  C.addBox(sx - 0.45, sz - 0.3, sx + 0.65, sz + 0.25, { y1: 1.2, tag: 'sabeel' });

  k.build(grp, { cast: false });
  kd.build(detail, { cast: false });
  return { group: grp, detail, qrSpots };
}

function cubicles(k, kd, P, x0, x1, z0, z1, n, axis) {
  const w = (x1 - x0) / n;
  const part = istd({ color: 0x3d6f9c, roughness: 0.35 }); part.name = 'cubicle';
  for (let i = 0; i <= n; i++) k.box(part, x0 + i * w - 0.02, 0.15, z0, x0 + i * w + 0.02, 2.1, z1, 1);
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * w;
    k.box(part, x0 + i * w + 0.02, 0.15, z0 - 0.02, cx - 0.35, 2.1, z0 + 0.02, 1);
    k.box(part, cx + 0.35, 0.15, z0 - 0.02, x0 + (i + 1) * w - 0.02, 2.1, z0 + 0.02, 1);
    kd.add(part, new THREE.BoxGeometry(0.7, 1.95, 0.03), { pos: [cx - 0.33, 1.12, z0 - 0.33], rot: [0, -1.1, 0] }); // door ajar
    kd.add(P.ceramic, new THREE.BoxGeometry(0.38, 0.4, 0.6), { pos: [cx, 0.22, z1 - 0.45] });
    kd.add(P.ceramic, new THREE.BoxGeometry(0.42, 0.35, 0.16), { pos: [cx, 0.62, z1 - 0.12] });
    kd.cyl(P.chrome, cx + 0.35, 0.8, z1 - 0.1, 0.06, 0.12, 10);
    kd.box(P.chrome, cx - 0.4, 0.55, z1 - 0.5, cx - 0.36, 0.58, z1 - 0.35, 1); // health faucet (muslim shower)
  }
  void axis;
}
function basins(k, kd, P, x, z0, z1, dir, nightList) {
  const top = istd({ color: 0x2b2f33, roughness: 0.2 }); top.name = 'basin-top';
  const xa = x + dir * 0.6;
  k.box(top, Math.min(x, xa), 0.82, z0, Math.max(x, xa), 0.88, z1, 1);
  const mirror = istd({ color: 0xdde6ea, roughness: 0.02, metalness: 1 }); mirror.name = 'mirror';
  k.box(mirror, x + dir * 0.01, 1.15, z0 + 0.1, x + dir * 0.03, 2.05, z1 - 0.1, 1);
  const mled = nightEmissive(nightList, 0xffffff, 1.2, 1.6, { name: 'mirror-led' });
  k.box(mled, x + dir * 0.035, 2.06, z0 + 0.1, x + dir * 0.05, 2.09, z1 - 0.1, 1);
  const n = 3, step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * step;
    kd.add(P.ceramic, new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), { pos: [x + dir * 0.32, 0.88, z], scale: [1, 0.5, 1.2] });
    kd.add(P.chrome, new THREE.CylinderGeometry(0.02, 0.025, 0.25, 8), { pos: [x + dir * 0.1, 1.0, z] });            // touch-free tap
    kd.add(P.chrome, new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), { pos: [x + dir * 0.17, 1.12, z], rot: [0, 0, Math.PI / 2] });
    kd.add(P.blackIn, new THREE.SphereGeometry(0.008, 6, 4), { pos: [x + dir * 0.13, 1.06, z + 0.02] });                    // IR sensor
    kd.add(P.whiteIn, new THREE.BoxGeometry(0.1, 0.18, 0.08), { pos: [x + dir * 0.06, 1.25, z + step * 0.35] });            // soap
  }
  // hand dryers (air-blade style)
  for (const z of [z1 + 0.6, z1 + 1.4]) { kd.add(P.steelIn, new THREE.BoxGeometry(0.22, 0.62, 0.3), { pos: [x + dir * 0.12, 1.25, z] }); kd.add(P.blackIn, new THREE.BoxGeometry(0.2, 0.05, 0.22), { pos: [x + dir * 0.13, 0.96, z] }); }
  kd.cyl(P.steelIn, x + dir * 0.25, FL, z0 - 0.4, 0.16, 0.6, 12);
}
function shoeRack(k, kd, P, x, z, len, rng) {
  k.box(P.wood, x, FL, z - 0.15, x + len, 0.04 + FL, z + 0.15, 1);
  for (const y of [0.3, 0.6]) k.box(P.wood, x, y, z - 0.15, x + len, y + 0.03, z + 0.15, 1);
  k.box(P.wood, x, FL, z - 0.15, x + 0.03, 0.7, z + 0.15, 1); k.box(P.wood, x + len - 0.03, FL, z - 0.15, x + len, 0.7, z + 0.15, 1);
  const shoe = istd({ color: 0x3a2d24, roughness: 0.6 }); shoe.name = 'shoe';
  const chappal = istd({ color: 0x6b4423, roughness: 0.7 }); chappal.name = 'chappal';
  for (let i = 0; i < len / 0.3; i++) if (rng() < 0.6) { const sx = x + 0.15 + i * 0.3; const y = rng() < 0.5 ? 0.33 : 0.07; kd.box(i % 2 ? shoe : chappal, sx - 0.06, y, z - 0.12, sx + 0.06, y + 0.06, z + 0.12, 1); }
}
