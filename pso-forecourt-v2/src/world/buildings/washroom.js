// WASHROOM BLOCK (WS5.4, Rec. d), MUSALLA + WUDU (WS5.5), SABEEL and the
// drive-thru pickup room. Spotless and bright: men's, women's (also a direct
// door off the lobby), accessible WC, baby change; touch-free taps,
// hand dryers, a real QR feedback code on every door. Calm carpeted prayer room
// with shoe racks and a separate wudu area with steel taps. No audio here.
import * as THREE from 'three';
import { FONTS } from '../../engine/textures.js';
import { encodeQR, drawQR } from '../../digital/qr.js';
import { createKit, canvasTex, fitText, triSign, nightEmissive, istd } from './common.js';
import { palette, pot, extinguisher, bench } from './props.js';
import { ZONES, DRIVE_THRU } from '../../site/plan.js';
import { FL, DOOR_X, EAST_DOOR } from './shell.js';
import { surfaces, SPAN } from './surfaces.js';

const WC = 3.0; // washroom ceiling
const WR = ZONES.washrooms, MU = ZONES.musalla, X = WR.x0, F = WR.z0, ZW = WR.z1;
const LZ = F + 2.6;                    // lobby / accessible / baby-change depth
const dw = DRIVE_THRU.window;
export const ROOMS = {
  lobby: { x0: X + 3, x1: X + 9, z0: F, z1: LZ },
  accessible: { x0: X, x1: X + 3, z0: F, z1: LZ, door: { x: X + 3, z: F + 1.3 } },
  baby: { x0: X + 9, x1: WR.x1, z0: F, z1: LZ, door: { x: X + 9, z: F + 1.3 } },
  men: { x0: X, x1: X + 6, z0: LZ, z1: ZW, door: { x: X + 4.2, z: LZ } },
  women: { x0: X + 6, x1: WR.x1, z0: LZ, z1: ZW, door: { x: X + 7.8, z: LZ } },
  wudu: { x0: MU.x0, x1: MU.x0 + 3.4, z0: MU.z0, z1: MU.z1 },
  musalla: { x0: MU.x0 + 3.4, x1: MU.x0 + 9, z0: MU.z0, z1: MU.z1 },
  pickup: { x0: MU.x0 + 9, x1: MU.x1, z0: MU.z0, z1: MU.z1 },
};
export const LOG_SCREEN = { x: DOOR_X.wc + 2.4, y: 1.6, z: F - 0.36 };
export const SABEEL = { x: X + 2.4, z: F - 0.8 };
/** Cleaner's round: [x, z, anim at stop, seconds, room] — routed through doorways, round the privacy baffles. */
export const ROUND = [
  [X + 6, F + 1.3, 'idle', 2, 'Lobby'],
  [X + 4.2, F + 2.0, null, 0], [X + 4.2, F + 3.0, null, 0], [X + 2.9, F + 3.0, null, 0], [X + 2.9, F + 4.2, null, 0],
  [X + 1.0, F + 4.0, 'wipe', 6, 'Men'], [X + 1.8, F + 5.3, 'wipe', 5, 'Men'], [X + 4.7, F + 4.6, 'wipe', 5, 'Men'],
  [X + 2.9, F + 4.2, null, 0], [X + 2.9, F + 3.0, null, 0], [X + 4.2, F + 3.0, null, 0], [X + 4.2, F + 2.0, null, 0],
  [X + 7.8, F + 2.0, null, 0], [X + 7.8, F + 3.0, null, 0], [X + 9.1, F + 3.0, null, 0], [X + 9.1, F + 4.2, null, 0],
  [X + 10.6, F + 5.3, 'wipe', 5, 'Women'], [X + 8.4, F + 5.3, 'wipe', 5, 'Women'], [X + 7.3, F + 4.6, 'wipe', 5, 'Women'],
  [X + 9.1, F + 4.2, null, 0], [X + 9.1, F + 3.0, null, 0], [X + 7.8, F + 3.0, null, 0], [X + 7.8, F + 2.0, null, 0],
  [X + 3.6, F + 1.3, null, 0], [X + 1.9, F + 1.2, 'wipe', 5, 'Accessible'], [X + 3.6, F + 1.3, null, 0],
  [X + 8.4, F + 1.3, null, 0], [X + 10.2, F + 1.2, 'wipe', 5, 'Baby change'], [X + 8.4, F + 1.3, null, 0],
  [X + 6, F + 1.0, 'phone', 3, 'Log'],
];

export function buildWashrooms(ctx, root, nightList, rng) {
  const P = palette(), SF = surfaces();
  const grp = new THREE.Group(); grp.name = 'washroom-block'; root.add(grp);
  const detail = new THREE.Group(); detail.name = 'washroom-detail'; grp.add(detail);
  const k = createKit('wash'), kd = createKit('wash-detail');
  const C = ctx.colliders;
  const wall = (x0, z0, x1, z1, mat = SF.wallTile, h = WC) => { k.box(mat, x0, FL, z0, x1, h, z1, mat === SF.wallTile ? SPAN.wallTile : 1.2); C.addBox(x0, z0, x1, z1, { tag: 'wall' }); };
  const X1 = WR.x1 - 0.25;               // inner face of the east wall
  // ceilings + LED panels
  k.box(P.whiteIn, X, WC, F, WR.x1, WC + 0.05, ZW, 2);
  k.box(P.whiteIn, MU.x0, 3.4, MU.z0, MU.x1, 3.45, MU.z1, 2);
  const led = nightEmissive(nightList, 0xf4fbff, 1.7, 2.4, { name: 'washroom-led' });
  for (const [x, z] of [[X + 6, F + 1.3], [X + 1.5, F + 1.3], [X + 10.5, F + 1.3], [X + 3, F + 4.2], [X + 3, F + 6.3], [X + 9, F + 4.2], [X + 9, F + 6.3]]) k.box(led, x - 0.5, WC - 0.02, z - 0.5, x + 0.5, WC, z + 0.5, 1);
  // ---------- glazed-tile walls: outer wall linings, partitions (doorways open; QR codes beside each)
  k.box(SF.wallTile, X + 0.15, FL, F + 0.2, X + 0.19, 2.4, ZW, SPAN.wallTile);
  k.box(SF.wallTile, X1 - 0.04, FL, F + 0.2, X1, 2.4, EAST_DOOR.z - 0.75, SPAN.wallTile); k.box(SF.wallTile, X1 - 0.04, FL, EAST_DOOR.z + 0.75, X1, 2.4, ZW, SPAN.wallTile);
  k.box(SF.wallTile, X + 0.2, FL, F + 0.2, X1, 2.4, F + 0.24, SPAN.wallTile);
  wall(X + 2.9, F + 0.24, X + 3.1, F + 0.75); wall(X + 2.9, F + 1.85, X + 3.1, LZ);
  wall(X + 8.9, F + 0.24, X + 9.1, F + 0.75); wall(X + 8.9, F + 1.85, X + 9.1, LZ);
  wall(X + 0.15, LZ - 0.1, X + 3.6, LZ + 0.1); wall(X + 4.8, LZ - 0.1, X + 7.2, LZ + 0.1); wall(X + 8.4, LZ - 0.1, X1, LZ + 0.1);
  wall(X + 5.9, LZ + 0.1, X + 6.1, ZW);
  wall(X + 0.15, ZW - 0.1, X1, ZW + 0.1, SF.wallTile, 3.4);
  // privacy baffles inside men's / women's doors
  wall(X + 3.3, F + 3.32, X + 5.0, F + 3.47); wall(X + 7.0, F + 3.32, X + 8.7, F + 3.47);
  // ---------- men's: urinals with dividers, two cubicles, basins + dryer
  const ceramic = P.ceramic;
  const cubZ = ZW - 1.75;
  for (let i = 0; i < 3; i++) { const z = F + 3.4 + i * 0.85; kd.add(ceramic, new THREE.CapsuleGeometry(0.17, 0.3, 4, 10), { pos: [X + 0.35, 0.85, z], scale: [0.7, 1, 1] }); if (i) k.box(P.steelIn, X + 0.2, 0.5, z - 0.45, X + 0.75, 1.6, z - 0.41, 1); kd.cyl(P.chrome, X + 0.25, 1.25, z, 0.02, 0.15, 8); }
  cubicles(k, kd, P, X + 0.2, X + 3.5, cubZ, ZW - 0.1, 2);
  basins(k, kd, P, X + 5.88, F + 3.8, F + 5.1, -1, nightList, [F + 5.5]);
  // ---------- women's: three cubicles, basins + dryer, sanitary bin
  cubicles(k, kd, P, X + 6.12, Math.min(X1, EAST_DOOR.z > cubZ - 0.9 ? EAST_DOOR.x - 2.1 : X1), cubZ, ZW - 0.1, 2);   // keeps the east door (Shaheen walkway) clear
  basins(k, kd, P, X + 6.12, F + 3.8, F + 5.1, 1, nightList, [F + 5.5]);
  // ---------- accessible WC: grab rails, alarm cord, low basin
  kd.add(ceramic, new THREE.BoxGeometry(0.4, 0.42, 0.65), { pos: [X + 0.7, 0.24, F + 1.6] });
  kd.add(ceramic, new THREE.BoxGeometry(0.45, 0.35, 0.2), { pos: [X + 0.4, 0.62, F + 1.6] });
  kd.strut(P.chrome, [X + 0.2, 0.75, F + 0.8], [X + 0.2, 0.75, F + 2.3], 0.018);
  kd.strut(P.chrome, [X + 1.1, 0.75, F + 1.2], [X + 1.1, 0.75, F + 2.0], 0.018);
  kd.strut(P.chrome, [X + 1.1, 0.75, F + 1.2], [X + 1.1, 0.05, F + 1.2], 0.018);
  kd.add(ceramic, new THREE.BoxGeometry(0.5, 0.12, 0.4), { pos: [X + 2.2, 0.78, LZ - 0.3] });
  kd.strut(P.red, [X + 2.8, 2.2, LZ - 0.2], [X + 2.8, 0.15, LZ - 0.2], 0.006);
  const accTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#12509E'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 24, 10, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(60, 38); g.lineTo(60, 70); g.lineTo(88, 70); g.lineTo(96, 100); g.stroke(); g.beginPath(); g.arc(60, 84, 26, 0.6, 3.6); g.stroke(); });
  // ---------- baby change: fold-down table, basin, bin, bench
  k.box(P.whiteIn, X1 - 0.45, 0.85, F + 0.6, X1, 0.92, F + 1.5, 1); k.box(P.blueIn, X1 - 0.45, 0.92, F + 0.6, X1, 1.0, F + 0.65, 1);
  kd.add(ceramic, new THREE.BoxGeometry(0.5, 0.12, 0.4), { pos: [X + 10.0, 0.85, LZ - 0.3] });
  kd.cyl(P.steelIn, X1 - 0.35, FL, F + 2.0, 0.15, 0.55, 12);
  bench(kd, P, X + 9.9, F + 0.55, 0, 1.0, P.wood);
  // ---------- lobby: sanitiser, janitor cupboard, extinguisher
  k.box(P.blueIn, X + 3.1, FL, LZ - 0.3, X + 8.9, 0.1, LZ - 0.1, 1);
  k.box(P.woodDark, X + 5.4, FL, LZ - 0.12, X + 6.6, 2.1, LZ - 0.1, 1);
  kd.cyl(P.whiteIn, X + 3.35, 1.0, F + 0.45, 0.05, 0.25, 10);
  extinguisher(k, P, X + 8.75, F + 0.35, 0);
  // ---------- signs + QR codes on every door
  const doorSigns = [
    { en: 'Men', ur: 'مرد', sd: 'مرد', x: ROOMS.men.door.x, z: LZ - 0.12, ry: Math.PI, room: 'men', col: '#12509E' },
    { en: 'Women', ur: 'خواتین', sd: 'عورتون', x: ROOMS.women.door.x, z: LZ - 0.12, ry: Math.PI, room: 'women', col: '#F0538A' },
    { en: 'Accessible', ur: 'معذور افراد', sd: 'معذور', x: X + 3.12, z: F + 1.3, ry: Math.PI / 2, room: 'accessible', col: '#12509E' },
    { en: 'Women', ur: 'خواتین', sd: 'عورتون', x: X1 - 0.02, z: EAST_DOOR.z, ry: -Math.PI / 2, room: 'women-east', col: '#F0538A' },
    { en: 'Baby change', ur: 'بچوں کی تبدیلی', sd: 'ٻارن لاءِ', x: X + 8.88, z: F + 1.3, ry: -Math.PI / 2, room: 'baby', col: '#00A65A' },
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
    const qx = d.x + (ax ? off[0] * 2 : 0.85), qz = d.z + (ax ? 0.75 : off[1] * 2);
    k.add(qMat, new THREE.PlaneGeometry(0.22, 0.275), { pos: [qx, 1.45, qz], rot: [0, d.ry, 0] });
    qrSpots.push({ room: d.room, x: qx, z: qz, y: 1.45, label: d.en });
  }
  const accMat = istd({ map: accTex }); accMat.name = 'acc-icon';
  k.add(accMat, new THREE.PlaneGeometry(0.22, 0.22), { pos: [X + 3.13, 1.85, F + 0.5], rot: [0, Math.PI / 2, 0] });

  // ---------- wudu: steel trough with taps, seats, grate, shoe racks, towels
  const W = ROOMS.wudu, M = ROOMS.musalla, PU = ROOMS.pickup;
  const op0 = MU.z1 - 1.6, op1 = MU.z1 - 0.35;           // opening wudu -> musalla
  wall(W.x1 - 0.1, MU.z0 + 0.1, W.x1 + 0.1, op0, P.plasterIn, 3.4); wall(W.x1 - 0.1, op1, W.x1 + 0.1, MU.z1, P.plasterIn, 3.4);
  wall(M.x1 - 0.1, MU.z0 + 0.1, M.x1 + 0.1, MU.z1, P.plasterIn, 3.4);
  k.box(P.plasterIn, M.x0 + 0.1, FL, MU.z0 + 0.1, M.x1 - 0.1, 3.4, MU.z0 + 0.13, 3);   // musalla lining over the tiled washroom wall
  k.box(P.plasterIn, MU.x0 + 0.15, FL, MU.z1 - 0.03, X1, 3.4, MU.z1, 3);               // lining on the brick back wall
  k.box(SF.wallTile, W.x0 + 0.15, FL, MU.z0 + 0.1, W.x0 + 0.2, 2.0, op0, SPAN.wallTile);
  k.box(P.hala, W.x0 + 0.16, 2.0, MU.z0 + 0.1, W.x0 + 0.22, 2.3, op0, 0.6);
  const tz0 = MU.z0 + 0.5, tz1 = MU.z0 + 4.0;
  k.box(P.steelIn, W.x0 + 0.2, 0.55, tz0, W.x0 + 0.75, 0.62, tz1, 1);
  k.box(P.steelIn, W.x0 + 0.7, 0.35, tz0, W.x0 + 0.75, 0.62, tz1, 1);
  for (let i = 0; i < 4; i++) { const z = tz0 + 0.45 + i * 0.85; kd.add(P.chrome, new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), { pos: [W.x0 + 0.32, 1.0, z], rot: [0, 0, Math.PI / 2 - 0.3] }); kd.cyl(P.chrome, W.x0 + 0.22, 0.92, z, 0.03, 0.1, 8); kd.cyl(P.concrete, W.x0 + 1.55, FL, z, 0.17, 0.32, 12); }
  const grate = istd({ color: 0x8c9196, roughness: 0.4, metalness: 0.8 }); grate.name = 'wudu-grate';
  k.box(grate, W.x0 + 0.75, FL, tz0, W.x0 + 1.1, FL + 0.01, tz1, 0.3);
  C.addBox(W.x0 + 0.15, tz0, W.x0 + 0.75, tz1, { y1: 0.7, tag: 'trough' });
  shoeRack(k, kd, P, DOOR_X.musalla + 0.7, MU.z1 - 0.3, W.x1 - DOOR_X.musalla - 0.85, rng);
  kd.box(P.whiteIn, W.x1 - 0.55, 1.2, MU.z0 + 0.15, W.x1 - 0.1, 1.6, MU.z0 + 0.35, 1);
  const wTex = canvasTex(512, 160, (g, w, h) => triSign(g, w, h, { en: 'Wudu area', ur: 'وضو خانہ', sd: 'وضو جي جاءِ', bg: '#0b6b3a' }));
  k.add(istd({ map: wTex }), new THREE.PlaneGeometry(1.0, 0.31), { pos: [W.x0 + 1.7, 2.4, MU.z0 + 0.14], rot: [0, 0, 0] });
  // ---------- musalla: carpet with saf rows facing qibla (≈ 266°, nearly due west), mihrab niche, jaali screen
  const carpetTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#1f5a3a'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = r * 128, y = c * 85.3;
      g.fillStyle = '#24704a'; g.fillRect(x + 6, y + 6, 116, 73);
      g.strokeStyle = '#d8c48a'; g.lineWidth = 3; g.strokeRect(x + 10, y + 10, 108, 65);
      g.fillStyle = '#d8c48a'; g.beginPath(); g.moveTo(x + 14, y + 42); g.quadraticCurveTo(x + 30, y + 14, x + 46, y + 42); g.lineTo(x + 46, y + 70); g.lineTo(x + 14, y + 70); g.closePath(); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1;
    }
  });
  carpetTex.wrapS = carpetTex.wrapT = THREE.RepeatWrapping;
  const carpet = istd({ map: carpetTex, roughness: 0.98 }); carpet.name = 'carpet';
  const cw = M.x1 - M.x0 - 0.2, cd = MU.z1 - MU.z0 - 0.25;
  const cg = new THREE.PlaneGeometry(cw, cd); cg.rotateX(-Math.PI / 2); cg.translate((M.x0 + M.x1) / 2, FL + 0.012, (MU.z0 + MU.z1) / 2);
  const cuv = cg.attributes.uv; for (let i = 0; i < cuv.count; i++) cuv.setXY(i, cuv.getX(i) * cw / 4.8, cuv.getY(i) * cd / 4.5);
  k.add(carpet, cg);
  const mz = MU.z0 + 2.2, mxx = M.x0 + 0.1;                       // mihrab on the west (qibla) wall
  k.box(P.plasterIn, mxx - 0.25, 0.9, mz - 0.6, mxx - 0.1, 2.7, mz + 0.6, 1);
  k.box(P.hala, mxx - 0.1, 0.9, mz - 0.8, mxx + 0.15, 2.95, mz - 0.6, 0.5); k.box(P.hala, mxx - 0.1, 0.9, mz + 0.6, mxx + 0.15, 2.95, mz + 0.8, 0.5); k.box(P.hala, mxx - 0.1, 2.7, mz - 0.8, mxx + 0.15, 2.95, mz + 0.8, 0.5);
  const calm = nightEmissive(nightList, 0xffd9a0, 0.5, 1.0, { name: 'musalla-wall-light' });
  for (const z of [mz - 1.4, mz + 1.4]) k.box(calm, mxx + 0.02, 2.4, z - 0.25, mxx + 0.06, 2.6, z + 0.25, 1);
  k.box(calm, M.x0 + 1.4, 3.38, MU.z0 + 1.0, M.x1 - 1.4, 3.4, MU.z1 - 1.0, 1);
  const jaali = istd({ color: 0x8a5a33, roughness: 0.7 }); jaali.name = 'jaali';
  const jx = M.x0 + 4.0, jz0 = MU.z0 + 0.3, jz1 = MU.z1 - 1.3;
  for (let z = jz0; z < jz1; z += 0.16) kd.box(jaali, jx, FL, z, jx + 0.05, 2.0, z + 0.05, 1);
  kd.box(jaali, jx - 0.02, 1.95, jz0, jx + 0.07, 2.02, jz1, 1);
  C.addBox(jx - 0.02, jz0, jx + 0.07, jz1, { y1: 2, tag: 'jaali' });
  shoeRack(k, kd, P, M.x0 + 0.2, MU.z1 - 0.3, 1.4, rng);
  const mTex = canvasTex(512, 160, (g, w, h) => triSign(g, w, h, { en: 'Musalla · quiet please', ur: 'مصلیٰ · خاموشی', sd: 'مصلیٰ · خاموشي', bg: '#0b6b3a' }));
  k.add(istd({ map: mTex }), new THREE.PlaneGeometry(1.1, 0.34), { pos: [W.x1 - 0.12, 2.6, op0 - 0.7], rot: [0, -Math.PI / 2, 0] });
  pot(kd, P, M.x1 - 0.5, MU.z0 + 0.5, 1.1, rng);
  // ---------- drive-thru pickup room (window on the east wall at DRIVE_THRU.window)
  k.box(P.blackIn, X1 - 0.75, FL, dw.z - 1.4, X1, 0.98, dw.z + 1.4, 1);
  k.box(SF.marbleDark, X1 - 0.8, 0.98, dw.z - 1.45, X1, 1.02, dw.z + 1.45, SPAN.marble);
  k.box(P.steelIn, PU.x0 + 0.3, FL, MU.z1 - 0.9, PU.x0 + 2.2, 1.8, MU.z1 - 0.1, 1);
  const bag = istd({ color: 0x1b1b1d, roughness: 0.9 }); bag.name = 'vibe-bag';
  for (let i = 0; i < 5; i++) kd.box(bag, PU.x0 + 0.4 + i * 0.36, 1.02, MU.z1 - 0.8, PU.x0 + 0.68 + i * 0.36, 1.36, MU.z1 - 0.55, 1);
  C.addBox(X1 - 0.75, dw.z - 1.4, X1, dw.z + 1.4, { y1: 1.0, tag: 'counter' });
  k.box(P.woodDark, PU.x0 + 1.0, 0.0, MU.z1 + 0.26, PU.x0 + 2.0, 2.1, MU.z1 + 0.3, 1);   // staff door (outside, back wall)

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

function cubicles(k, kd, P, x0, x1, z0, z1, n) {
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
}
function basins(k, kd, P, x, z0, z1, dir, nightList, dryers = [z1 + 0.6, z1 + 1.4]) {
  const top = istd({ color: 0x2b2f33, roughness: 0.2 }); top.name = 'basin-top';
  const xa = x + dir * 0.6;
  k.box(top, Math.min(x, xa), 0.82, z0, Math.max(x, xa), 0.88, z1, 1);
  const mirror = istd({ color: 0xdde6ea, roughness: 0.02, metalness: 1 }); mirror.name = 'mirror';
  k.box(mirror, x + dir * 0.01, 1.15, z0 + 0.1, x + dir * 0.03, 2.05, z1 - 0.1, 1);
  const mled = nightEmissive(nightList, 0xffffff, 1.2, 1.6, { name: 'mirror-led' });
  k.box(mled, x + dir * 0.035, 2.06, z0 + 0.1, x + dir * 0.05, 2.09, z1 - 0.1, 1);
  const n = Math.max(1, Math.round((z1 - z0) / 0.65)), step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * step;
    kd.add(P.ceramic, new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), { pos: [x + dir * 0.32, 0.88, z], scale: [1, 0.5, 1.2] });
    kd.add(P.chrome, new THREE.CylinderGeometry(0.02, 0.025, 0.25, 8), { pos: [x + dir * 0.1, 1.0, z] });            // touch-free tap
    kd.add(P.chrome, new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), { pos: [x + dir * 0.17, 1.12, z], rot: [0, 0, Math.PI / 2] });
    kd.add(P.blackIn, new THREE.SphereGeometry(0.008, 6, 4), { pos: [x + dir * 0.13, 1.06, z + 0.02] });                    // IR sensor
    kd.add(P.whiteIn, new THREE.BoxGeometry(0.1, 0.18, 0.08), { pos: [x + dir * 0.06, 1.25, z + step * 0.35] });            // soap
  }
  // hand dryers (air-blade style)
  for (const z of dryers) { kd.add(P.steelIn, new THREE.BoxGeometry(0.22, 0.62, 0.3), { pos: [x + dir * 0.12, 1.25, z] }); kd.add(P.blackIn, new THREE.BoxGeometry(0.2, 0.05, 0.22), { pos: [x + dir * 0.13, 0.96, z] }); }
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
