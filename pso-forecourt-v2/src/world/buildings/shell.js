// BUILDING SHELL (WS5.1, image 4): long glazed shopfront under a deep PSO-blue
// fascia carrying the official Shop Stop logo and a white lit VIBE panel, green
// perforated LED façade with a bamboo/forest motif (gently animated at night),
// Hala-tile door surrounds, a modern mang (wind-catcher) venting the café, a
// rooftop solar array with a real module grid, screened rooftop plant, a blue
// directional totem with a lit chevron, the café terrace, and automatic doors.
import * as THREE from 'three';
import { ZONES, DRIVE_THRU } from '../../site/plan.js';
import { U, BRAND } from '../../engine/materials.js';
import { FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { createKit, canvasTex, fitText, triSign, nightEmissive, istd } from './common.js';
import { surfaces, SPAN } from './surfaces.js';
import { shopStopSign, vibeSign, installHolo } from './signage.js';
import { palette, bins, bollard, planter, extinguisher, bench, chair, table, pot } from './props.js';

export const FL = 0.03;          // finished floor level
export const CEIL = 3.9;         // interior ceiling
export const GLASS_TOP = 4.7;    // shopfront head / fascia soffit
export const ROOF = 6.3;         // roof deck top
export const DOOR_H = 2.1;

/** LED perforated panel with a bamboo / forest motif; breathes at ≤ 0.12 Hz at night. */
function ledPanelMaterial(nightList, wM = 8, hM = 4) {
  const W = 1024, H = 512, pitch = 8;
  const pattern = (g, lit) => {
    // bamboo stalks: brightness field
    const field = document.createElement('canvas'); field.width = W / pitch; field.height = H / pitch;
    const f = field.getContext('2d');
    f.fillStyle = '#000'; f.fillRect(0, 0, field.width, field.height);
    const stalks = [6, 15, 22, 34, 41, 55, 63, 74, 82, 95, 104, 116, 123];
    stalks.forEach((x, i) => {
      const w = 2 + (i % 3 === 0 ? 1 : 0);
      f.fillStyle = `rgba(255,255,255,${0.55 + (i % 4) * 0.12})`; f.fillRect(x, 0, w, field.height);
      for (let y = 6 + (i * 3) % 9; y < field.height; y += 11 + (i % 3) * 2) { f.fillStyle = '#000'; f.fillRect(x, y, w, 1); // node
        f.fillStyle = 'rgba(255,255,255,0.7)'; f.beginPath(); const s = i % 2 ? 1 : -1; f.ellipse(x + s * 4, y - 2, 4, 1.2, s * 0.6, 0, 7); f.fill(); }
    });
    // forest canopy glow along the top and soft ground mist along the bottom
    const gt = f.createLinearGradient(0, 0, 0, field.height); gt.addColorStop(0, 'rgba(255,255,255,0.35)'); gt.addColorStop(0.25, 'rgba(255,255,255,0)'); gt.addColorStop(0.85, 'rgba(255,255,255,0)'); gt.addColorStop(1, 'rgba(255,255,255,0.3)');
    f.fillStyle = gt; f.fillRect(0, 0, field.width, field.height);
    const d = f.getImageData(0, 0, field.width, field.height).data;
    g.fillStyle = lit ? '#000' : '#1f6b3c'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < field.height; y++) for (let x = 0; x < field.width; x++) {
      const v = d[(y * field.width + x) * 4] / 255;
      const r = pitch * (0.18 + v * 0.22);
      g.fillStyle = lit ? `rgba(${40 + v * 120},${120 + v * 135},${70 + v * 60},${0.25 + v * 0.75})` : (v > 0.4 ? '#0c2c18' : '#123d23');
      g.beginPath(); g.arc(x * pitch + pitch / 2, y * pitch + pitch / 2, r, 0, 7); g.fill();
    }
  };
  const map = canvasTex(W, H, (g) => pattern(g, false)); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emap = canvasTex(W, H, (g) => pattern(g, true)); emap.wrapS = emap.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0x7dff9e, emissiveIntensity: 0.15, roughness: 0.55, metalness: 0.35 });
  m.name = 'led-bamboo';
  m.userData.night = { day: 0.12, night: 1.6 };
  nightList.push(m);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uNight = U.uNight;
    sh.vertexShader = 'varying vec3 vLedW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vLedW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; uniform float uNight; varying vec3 vLedW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // slow breathing wave (0.12 Hz) drifting along the façade; never a flash
      totalEmissiveRadiance *= mix(1.0, 0.7 + 0.3 * sin(uTime * 0.75 + vLedW.x * 0.22 + vLedW.z * 0.22 - vLedW.y * 0.35), uNight);`);
  };
  m.customProgramCacheKey = () => 'led-bamboo';
  m.userData.uvScale = [1 / wM, 1 / hM];
  return m;
}

/** Plane with UVs scaled for a repeating panel texture (metres per repeat). */
function panelGeo(w, h, mW, mH) { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / mW, uv.getY(i) * h / mH); return g; }

/** Plan-derived layout of the building block (all from ZONES; offsets are zone-relative). */
const B = ZONES.building, S = ZONES.shopStop, V = ZONES.vibe, WR = ZONES.washrooms, MU = ZONES.musalla;
export const FRONT = B.z0, BACK = B.z1;
export const DOOR_X = { shop: S.x1 - 3.5, vibe: V.x0 + 14.2, wc: WR.x0 + 6, musalla: MU.x0 + 1.7 };
/** Women's washroom east door (the Shaheen/EV covered walkway ends here). */
export const EAST_DOOR = { x: WR.x1, z: WR.z1 - 1.5, w: 1.2 };
export const PIERS = [B.x0, S.x1, WR.x0, B.x1];          // render-clad structural piers on the front line
const GX0 = B.x0 + 0.3, GX1 = WR.x0 - 0.25;             // shopfront glazing run

export function buildShell(ctx, root, nightList, rng) {
  const P = palette(), SF = surfaces();
  const k = createKit('shell');
  const grp = new THREE.Group(); grp.name = 'building-shell'; root.add(grp);
  const ledMat = ledPanelMaterial(nightList);
  const doors = [];
  const F = FRONT, BK = BACK, D = DOOR_X;

  // ---------- floor slabs per zone (indoor, dry): terrazzo shop, marble café, porcelain washrooms
  k.box(SF.terrazzo, S.x0, -0.06, F, S.x1, FL, BK, SPAN.terrazzo);
  k.box(SF.marble, V.x0, -0.06, F, V.x1, FL, BK, SPAN.marble);
  k.box(SF.porcelain, WR.x0, -0.06, F, WR.x1, FL, BK, SPAN.porcelain);
  // sandstone walkway along the shopfront (outside every hazardous zone: the fill points sit north of it)
  k.box(SF.stone, B.x0, 0, F - 1.6, B.x1, 0.018, F, SPAN.stone);
  // ---------- exterior walls: exposed Sindhi brick at the back, plastered ends behind the LED cladding
  const T = 0.25;
  k.box(SF.brick, B.x0, 0, BK, D.musalla - 0.6, ROOF - 0.3, BK + T, SPAN.brick);
  k.box(SF.brick, D.musalla + 0.6, 0, BK, B.x1, ROOF - 0.3, BK + T, SPAN.brick);
  k.box(SF.brick, D.musalla - 0.6, DOOR_H + 0.15, BK, D.musalla + 0.6, ROOF - 0.3, BK + T, SPAN.brick);
  k.box(SF.renderIn, B.x0, 0, F, B.x0 + T, ROOF - 0.3, BK, SPAN.render);
  // east end wall with the drive-thru window opening
  const dw = DRIVE_THRU.window, wz0 = dw.z - 0.75, wz1 = dw.z + 0.75;
  const ez0 = EAST_DOOR.z - EAST_DOOR.w / 2 - 0.1, ez1 = EAST_DOOR.z + EAST_DOOR.w / 2 + 0.1;   // women's east door opening
  k.box(SF.renderIn, B.x1 - T, 0, F, B.x1, ROOF - 0.3, ez0, SPAN.render);
  k.box(SF.renderIn, B.x1 - T, 0, ez1, B.x1, ROOF - 0.3, wz0, SPAN.render);
  k.box(SF.renderIn, B.x1 - T, DOOR_H + 0.15, ez0, B.x1, ROOF - 0.3, ez1, SPAN.render);
  k.box(SF.renderIn, B.x1 - T, 0, wz1, B.x1, ROOF - 0.3, BK, SPAN.render);
  k.box(SF.renderIn, B.x1 - T, 0, wz0, B.x1, 0.95, wz1, SPAN.render);
  k.box(SF.renderIn, B.x1 - T, 2.1, wz0, B.x1, ROOF - 0.3, wz1, SPAN.render);
  // render-clad structural piers on the front line (shop/café partition, washroom block, corners)
  for (const x of PIERS) {
    const x0 = Math.max(B.x0, x - 0.28), x1 = Math.min(B.x1, x + 0.28);
    k.box(SF.render, x0, 0, F - 0.28, x1, GLASS_TOP, F + 0.22, SPAN.render);
    k.box(P.coping, x0 - 0.03, 0, F - 0.31, x1 + 0.03, 0.22, F + 0.25, 1);   // plinth
  }
  // washroom-block front (solid, LED clad outside) with its entrance
  k.box(P.plasterIn, WR.x0 + 0.28, 0, F - 0.05, D.wc - 0.8, ROOF - 0.3, F + 0.2, 3);
  k.box(P.plasterIn, D.wc + 0.8, 0, F - 0.05, B.x1 - 0.28, ROOF - 0.3, F + 0.2, 3);
  k.box(P.plasterIn, D.wc - 0.8, DOOR_H + 0.4, F - 0.05, D.wc + 0.8, ROOF - 0.3, F + 0.2, 3);
  // spandrel band above the interior ceiling behind the glass
  k.box(P.darkOut, GX0, CEIL, F + 0.12, GX1, GLASS_TOP, F + 0.2, 1);

  // ---------- curtain-wall glazing with mullions and the door openings
  const doorSpans = [[D.shop - 1.2, D.shop + 1.2], [D.vibe - 1.2, D.vibe + 1.2]];
  const runs = [[GX0, S.x1 - 0.28], [S.x1 + 0.28, GX1]];
  const glassK = createKit('shell-glass');
  for (const [r0, r1] of runs) {
    const nM = Math.max(2, Math.round((r1 - r0) / 1.5));
    for (let i = 0; i <= nM; i++) {
      const x = r0 + (r1 - r0) * i / nM;
      const inDoor = doorSpans.some(([a, b]) => x > a - 0.05 && x < b + 0.05);
      k.box(P.gunmetal, x - 0.04, inDoor ? DOOR_H + 0.1 : 0, F - 0.08, x + 0.04, GLASS_TOP, F + 0.06, 1);
    }
    k.box(P.gunmetal, r0, 2.55, F - 0.08, r1, 2.63, F + 0.06, 1);    // transom
    k.box(P.gunmetal, r0, 0, F - 0.1, r1, 0.12, F + 0.08, 1);         // sill
    // glass panes, split round the doors
    const cuts = doorSpans.filter(([a, b]) => a > r0 && b < r1);
    let x = r0;
    for (const [a, b] of cuts) { glassK.add(P.glass, new THREE.PlaneGeometry(a - x, GLASS_TOP - 0.12), { pos: [(a + x) / 2, 0.12 + (GLASS_TOP - 0.12) / 2, F], rot: [0, Math.PI, 0] }); x = b; }
    glassK.add(P.glass, new THREE.PlaneGeometry(r1 - x, GLASS_TOP - 0.12), { pos: [(r1 + x) / 2, 0.12 + (GLASS_TOP - 0.12) / 2, F], rot: [0, Math.PI, 0] });
  }
  for (const [a, b] of doorSpans) {
    glassK.add(P.glass, new THREE.PlaneGeometry(b - a, GLASS_TOP - DOOR_H - 0.1), { pos: [(a + b) / 2, (GLASS_TOP + DOOR_H + 0.1) / 2, F], rot: [0, Math.PI, 0] });
    k.box(P.gunmetal, a, DOOR_H, F - 0.1, b, DOOR_H + 0.12, F + 0.08, 1);
  }
  // ---------- Hala tile door surrounds (Hyderabad touch) + mats + tactile strip
  for (const [a, b] of [...doorSpans, [D.wc - 0.8, D.wc + 0.8]]) {
    k.box(P.hala, a - 0.42, 0, F - 0.32, a, 2.62, F - 0.02, 0.6);
    k.box(P.hala, b, 0, F - 0.32, b + 0.42, 2.62, F - 0.02, 0.6);
    k.box(P.hala, a - 0.42, 2.62, F - 0.34, b + 0.42, 2.92, F - 0.02, 0.6);
    k.box(P.rubber, a, 0.018, F - 1.5, b, 0.03, F - 0.05, 1);                 // entrance mat outside
    k.box(P.rubber, a, FL, F + 0.1, b, FL + 0.01, F + 1.6, 1);                // and inside
    k.box(P.psoYellow, a - 0.2, 0.018, F - 2.1, b + 0.2, 0.026, F - 1.62, 1); // tactile warning strip
  }

  // ---------- fascia (extruded profile along x) over the shop + café
  const fx0 = B.x0, fx1 = WR.x0 + 0.35;
  const prof = new THREE.Shape([new THREE.Vector2(0, GLASS_TOP), new THREE.Vector2(1.5, GLASS_TOP), new THREE.Vector2(1.95, 6.75), new THREE.Vector2(0, 6.75)]);
  const fg = new THREE.ExtrudeGeometry(prof, { depth: fx1 - fx0, bevelEnabled: false });
  fg.rotateY(Math.PI / 2); fg.translate(fx0, 0, F);
  k.add(P.psoBlue, fg);
  const soffitLights = nightEmissive(nightList, 0xfff1d6, 0.3, 3.2, { name: 'soffit-downlights' });
  for (let xx = fx0 + 1; xx < fx1 - 0.5; xx += 2.2) k.add(soffitLights, new THREE.CircleGeometry(0.09, 12), { pos: [xx, GLASS_TOP - 0.005, F - 0.85], rot: [Math.PI / 2, 0, 0] });
  const edgeLed = nightEmissive(nightList, 0xeaf6ff, 0.4, 1.5, { name: 'fascia-edge-led' });
  k.box(edgeLed, fx0, GLASS_TOP - 0.03, F - 1.56, fx1, GLASS_TOP + 0.02, F - 1.47, 1);
  // green LED parapet band above the fascia, wrapping the whole roofline
  const band = (w, h, mw, mh, pos, ry) => k.add(ledMat, panelGeo(w, h, mw, mh), { pos, rot: [0, ry, 0] });
  const dep = BK - F, zc = (F + BK) / 2;
  band(B.x1 - B.x0 + 0.7, 0.8, 8, 4, [(B.x0 + B.x1) / 2, 7.15, F - 0.36], Math.PI);
  band(dep + 0.7, 0.8, 8, 4, [B.x0 - 0.36, 7.15, zc], -Math.PI / 2);
  band(dep + 0.7, 0.8, 8, 4, [B.x1 + 0.36, 7.15, zc], Math.PI / 2);
  // west end fully clad in the bamboo LED façade; east end clad either side of the drive-thru bay
  band(dep + 0.6, ROOF + 0.45, 8, 4, [B.x0 - 0.3, (ROOF + 0.45) / 2, zc], -Math.PI / 2);
  const e0 = wz0 - 0.9, e1 = wz1 + 0.9;
  band(ez0 - F + 0.3, ROOF + 0.45, 8, 4, [B.x1 + 0.3, (ROOF + 0.45) / 2, (F - 0.3 + ez0) / 2], Math.PI / 2);
  band(e0 - ez1, ROOF + 0.45, 8, 4, [B.x1 + 0.3, (ROOF + 0.45) / 2, (ez1 + e0) / 2], Math.PI / 2);
  band(ez1 - ez0, ROOF + 0.45 - DOOR_H - 0.15, 8, 4, [B.x1 + 0.3, DOOR_H + 0.15 + (ROOF + 0.45 - DOOR_H - 0.15) / 2, EAST_DOOR.z], Math.PI / 2);
  band(BK + 0.3 - e1, ROOF + 0.45, 8, 4, [B.x1 + 0.3, (ROOF + 0.45) / 2, (e1 + BK + 0.3) / 2], Math.PI / 2);
  band(e1 - e0, ROOF + 0.45 - 3.0, 8, 4, [B.x1 + 0.3, 3.0 + (ROOF + 0.45 - 3.0) / 2, dw.z], Math.PI / 2);
  // washroom-block front: LED panels either side of the entrance and above it
  band(D.wc - 0.8 - WR.x0 - 0.28, ROOF + 0.45, 8, 4, [(WR.x0 + 0.28 + D.wc - 0.8) / 2, (ROOF + 0.45) / 2, F - 0.3], Math.PI);
  band(B.x1 + 0.3 - D.wc - 0.8, ROOF + 0.45, 8, 4, [(D.wc + 0.8 + B.x1 + 0.3) / 2, (ROOF + 0.45) / 2, F - 0.3], Math.PI);
  band(1.6, ROOF - 2.9, 8, 4, [D.wc, 2.9 + (ROOF - 2.9) / 2, F - 0.3], Math.PI);
  for (const xx of [B.x0 - 0.32, B.x1 + 0.32]) for (const zz of [F, BK]) k.box(P.darkOut, xx - 0.06, 0, zz - 0.06, xx + 0.06, 7.55, zz + 0.06, 1);

  // ---------- roof deck, coping, gutters, solar, mang, screened plant
  k.box(P.membrane, B.x0 - 0.3, ROOF - 0.32, F - 0.3, B.x1 + 0.3, ROOF, BK + 0.3, 2);
  k.box(P.coping, B.x0 - 0.35, ROOF, BK - 0.05, B.x1 + 0.35, ROOF + 0.6, BK + 0.35, 2);
  k.box(P.coping, B.x0 - 0.35, ROOF, F - 0.3, B.x0 + 0.05, ROOF + 0.6, BK + 0.35, 2);
  k.box(P.coping, B.x1 - 0.05, ROOF, F - 0.3, B.x1 + 0.35, ROOF + 0.6, BK + 0.35, 2);
  for (const xx of [S.x0 + 4, S.x0 + 16, V.x0 + 6, WR.x0 + 8]) { k.cyl(P.steel, xx, 0, BK + 0.45, 0.06, ROOF, 10); k.cyl(P.steel, xx, 0.02, BK + 0.45, 0.18, 0.08, 12); }
  k.box(P.steel, B.x0, ROOF - 0.15, BK + 0.3, B.x1, ROOF + 0.02, BK + 0.55, 1);
  buildSolar(ctx, grp, k, P);
  buildMang(ctx, grp, k, P, nightList);
  const px0 = MU.x0 + 2.4, px1 = MU.x0 + 8.0, pz0 = MU.z0 + 1.2, pz1 = MU.z1 - 0.8;
  for (const [ux, uz] of [[px0 + 1.3, pz0 + 1.1], [px0 + 4.1, pz0 + 1.1], [px0 + 2.7, pz1 - 1.0]]) {
    k.box(P.whiteIn, ux - 0.9, ROOF, uz - 0.6, ux + 0.9, ROOF + 1.1, uz + 0.6, 1);
    k.cyl(P.darkOut, ux - 0.4, ROOF + 1.1, uz, 0.36, 0.04, 16); k.cyl(P.darkOut, ux + 0.4, ROOF + 1.1, uz, 0.36, 0.04, 16);
  }
  for (let xx = px0; xx <= px1; xx += 0.22) { k.boxC(P.gunmetal, xx, ROOF + 0.85, pz0, 0.05, 1.7, 0.16); k.boxC(P.gunmetal, xx, ROOF + 0.85, pz1, 0.05, 1.7, 0.16); }
  for (let zz = pz0; zz <= pz1; zz += 0.22) { k.boxC(P.gunmetal, px0, ROOF + 0.85, zz, 0.16, 1.7, 0.05); k.boxC(P.gunmetal, px1, ROOF + 0.85, zz, 0.16, 1.7, 0.05); }
  k.box(P.darkOut, V.x0 + 1.0, ROOF, BK - 1.6, V.x0 + 2.2, ROOF + 0.5, BK - 0.4, 1);   // roof hatch

  // ---------- 3D dimensional signage on the fascia (client request)
  fasciaSigns(ctx, grp, nightList);

  // ---------- drive-thru pickup window (device + screens by the digital workstream at DRIVE_THRU.window)
  k.box(P.gunmetal, B.x1 - 0.05, 0.9, wz0, B.x1 + 0.2, 0.98, wz1, 1);
  k.box(P.gunmetal, B.x1 - 0.05, 2.05, wz0, B.x1 + 0.2, 2.13, wz1, 1);
  for (const zz of [wz0, wz1]) k.box(P.gunmetal, B.x1 - 0.05, 0.9, zz - 0.04, B.x1 + 0.2, 2.13, zz + 0.04, 1);
  glassK.add(P.glass, new THREE.PlaneGeometry(1.4, 1.07), { pos: [B.x1 + 0.12, 1.515, dw.z], rot: [0, Math.PI / 2, 0] });
  k.box(P.psoBlue, B.x1 + 0.3, 2.7, dw.z - 1.6, B.x1 + 1.5, 2.85, dw.z + 1.6, 1);  // little canopy
  k.box(P.hala, B.x1 + 0.3, 0, dw.z - 1.05, B.x1 + 0.4, 0.9, dw.z + 1.05, 0.6);

  // ---------- sliding doors
  const doorDefs = [
    { id: 'shopstop', x: D.shop, z: F, axis: 'x', w: 2.4, name: 'Shop Stop entrance' },
    { id: 'vibe', x: D.vibe, z: F, axis: 'x', w: 2.4, name: 'VIBE Café entrance' },
    { id: 'washrooms', x: D.wc, z: F, axis: 'x', w: 1.6, name: 'Washrooms' },
    { id: 'musalla', x: D.musalla, z: BK, axis: 'x', w: 1.2, name: 'Musalla and wudu', back: true },
    { id: 'women-east', x: EAST_DOOR.x, z: EAST_DOOR.z, axis: 'z', w: EAST_DOOR.w, name: "Women's washroom (east)" },
  ];
  for (const d of doorDefs) {
    const g = new THREE.Group(); g.name = `door:${d.id}`; grp.add(g);
    const leaves = [];
    const n = d.w > 1.4 ? 2 : 1, lw = d.w / n;
    for (let i = 0; i < n; i++) {
      const leaf = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(lw - 0.08, DOOR_H - 0.1), P.glass);
      glass.position.y = DOOR_H / 2; leaf.add(glass);
      const fr = new THREE.Mesh(boxFrameGeo(lw, DOOR_H), P.gunmetal); leaf.add(fr);
      const sign = i === 0 ? new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.06), P.psoGreen) : null; if (sign) { sign.position.set(0, 1.05, -0.03); sign.rotation.y = Math.PI; leaf.add(sign); }
      const dir = n === 2 ? (i === 0 ? -1 : 1) : 1;
      const off = n === 2 ? (i === 0 ? -lw / 2 : lw / 2) : 0;
      leaf.userData = { off, dir, lw };
      g.add(leaf); leaves.push(leaf);
    }
    g.position.set(d.x, FL, d.z + (d.back ? 0.1 : -0.02));
    if (d.axis === 'z') { g.rotation.y = Math.PI / 2; g.position.set(d.x + 0.05, FL, d.z); }
    const door = { ...d, group: g, leaves, open: 0, target: 0, forced: null, setOpen(v) { door.forced = v; } };
    doors.push(door);
    for (const l of leaves) l.position.x = l.userData.off;
  }

  // ---------- colliders (walls with door gaps; floors are walkable)
  const C = ctx.colliders;
  const wallY = { y0: 0, y1: 6 };
  C.addBox(B.x0, BK, D.musalla - 0.6, BK + 0.3, { ...wallY, tag: 'building' });
  C.addBox(D.musalla + 0.6, BK, B.x1, BK + 0.3, { ...wallY, tag: 'building' });
  C.addBox(B.x0 - 0.35, F, B.x0 + T, BK, { ...wallY, tag: 'building' });
  C.addBox(B.x1 - T, F, B.x1 + 0.35, ez0, { ...wallY, tag: 'building' });
  C.addBox(B.x1 - T, ez1, B.x1 + 0.35, BK, { ...wallY, tag: 'building' });
  C.addBox(B.x0, F - 0.12, D.shop - 1.2, F + 0.2, { ...wallY, tag: 'shopfront' });
  C.addBox(D.shop + 1.2, F - 0.12, D.vibe - 1.2, F + 0.2, { ...wallY, tag: 'shopfront' });
  C.addBox(D.vibe + 1.2, F - 0.12, D.wc - 0.8, F + 0.2, { ...wallY, tag: 'shopfront' });
  C.addBox(D.wc + 0.8, F - 0.12, B.x1, F + 0.2, { ...wallY, tag: 'shopfront' });

  // ---------- exterior detail along the walkway (detail density)
  const ext = createKit('shell-ext');
  for (const xx of [B.x0 + 1.5, B.x0 + 6, S.x1 - 7, S.x1 - 1.4, V.x0 + 5, V.x0 + 11, WR.x0 + 1, WR.x0 + 4.4]) { bollard(ext, P, xx, F - 2.3); C.addCircle(xx, F - 2.3, 0.12, { y1: 0.9, tag: 'bollard' }); }
  bins(ext, P, S.x1 - 1.0, F - 0.8); bins(ext, P, B.x1 - 2.2, F - 0.8);
  extinguisher(ext, P, D.shop - 1.75, F - 0.22, Math.PI); extinguisher(ext, P, D.vibe + 1.75, F - 0.22, Math.PI); extinguisher(ext, P, D.wc - 1.15, F - 0.25, Math.PI);
  planter(ext, P, B.x0 + 0.4, F - 1.5, B.x0 + 2.8, F - 0.4, 0.5, rng);
  C.addBox(B.x0 + 0.4, F - 1.5, B.x0 + 2.8, F - 0.4, { y1: 0.6, tag: 'planter' });
  bench(ext, P, V.x0 + 5.8, F - 3.0, 0, 1.8);
  const grate = istd({ color: 0x3c4044, roughness: 0.6, metalness: 0.6 }); grate.name = 'grate';
  ext.box(grate, B.x0, 0.019, F - 0.85, B.x1, 0.024, F - 0.65, 0.5);
  for (const xx of [S.x0 + 6, V.x0 + 4, WR.x0 + 2]) { ext.boxC(P.white, xx, GLASS_TOP - 0.2, F - 1.2, 0.12, 0.12, 0.3); ext.cyl(P.darkOut, xx, GLASS_TOP - 0.1, F - 1.1, 0.03, 0.1, 6); }
  const exitMat = nightEmissive(nightList, 0x22e06b, 0.6, 1.6, { name: 'exit-sign' });
  ext.boxC(exitMat, D.shop, 2.75, F + 0.2, 0.6, 0.18, 0.04); ext.boxC(exitMat, D.vibe, 2.75, F + 0.2, 0.6, 0.18, 0.04);
  buildTerrace(ctx, grp, ext, P, nightList, rng);
  buildTotem(ctx, grp, ext, P, nightList);
  ext.build(grp, { cast: true });
  k.build(grp, { cast: true });
  glassK.build(grp, { cast: false, receive: false });

  return { group: grp, doors, ledMat };
}

function boxFrameGeo(w, h) {
  const t = 0.05, parts = [new THREE.BoxGeometry(w, t, 0.05).translate(0, t / 2, 0), new THREE.BoxGeometry(w, t, 0.05).translate(0, h - t / 2, 0),
    new THREE.BoxGeometry(t, h, 0.05).translate(-w / 2 + t / 2, h / 2, 0), new THREE.BoxGeometry(t, h, 0.05).translate(w / 2 - t / 2, h / 2, 0)];
  const k = createKit('f'); const dummy = new THREE.MeshBasicMaterial(); parts.forEach((p) => k.add(dummy, p));
  const merged = [...k.bins.values()][0];
  const g = merged.length > 1 ? mergeAll(merged) : merged[0];
  dummy.dispose();
  return g;
}
function mergeAll(gs) {
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return r;
}

/** 3D dimensional logos on the slanted fascia + the trilingual washroom sign. */
function fasciaSigns(ctx, grp, nightList) {
  installHolo(ctx);
  const F = FRONT;
  // slanted fascia face: from (z F-1.5, y 4.7) up to (z F-1.95, y 6.75)
  const d = new THREE.Vector3(0, 2.05, -0.45).normalize();
  const n = new THREE.Vector3(0, -0.45, -2.05).normalize();
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), d, n);
  const place = (obj, x, along) => {
    const pos = new THREE.Vector3(x, GLASS_TOP, F - 1.5).addScaledVector(d, along).addScaledVector(n, 0.015);
    obj.matrixAutoUpdate = false; obj.matrix.copy(basis).setPosition(pos); obj.updateMatrixWorld(true); grp.add(obj);
  };
  const ss = shopStopSign(nightList, { height: 1.55 });
  place(ss.group, (S.x0 + S.x1) / 2, 0.26);
  const vb = vibeSign(nightList, { height: 1.4 });
  place(vb.group, (V.x0 + V.x1) / 2, 0.3);
  // Washroom block sign (trilingual) above its entrance
  const wsTex = canvasTex(1024, 256, (g, w, h) => triSign(g, w, h, { en: 'Washrooms · Musalla', ur: 'واش روم · نماز کی جگہ', sd: 'غسلخانو · نماز جي جاءِ', bg: '#12509E',
    icon: (g2, x, y, s) => { g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(x + s * 0.3, y + s * 0.18, s * 0.11, 0, 7); g2.arc(x + s * 0.72, y + s * 0.18, s * 0.11, 0, 7); g2.fill(); g2.fillRect(x + s * 0.2, y + s * 0.34, s * 0.2, s * 0.55); g2.beginPath(); g2.moveTo(x + s * 0.72, y + s * 0.32); g2.lineTo(x + s * 0.88, y + s * 0.7); g2.lineTo(x + s * 0.56, y + s * 0.7); g2.fill(); g2.fillRect(x + s * 0.64, y + s * 0.7, s * 0.16, s * 0.2); } }));
  const wsMat = new THREE.MeshStandardMaterial({ map: wsTex, emissiveMap: wsTex, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.4 });
  wsMat.userData.night = { day: 0.2, night: 0.9 }; nightList.push(wsMat); wsMat.name = 'sign-washrooms';
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.0), wsMat); ws.position.set(DOOR_X.wc, 3.35, F - 0.36); ws.rotation.y = Math.PI; grp.add(ws);
}

/** Rooftop PV: modules with a real cell grid, frames, tilted 15° to the south; the drone pad stays clear. */
function buildSolar(ctx, grp, k, P) {
  const tex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#d6dadd'; g.fillRect(0, 0, w, h);
    const cols = 6, rows = 10, m = 6, cw = (w - m * 2) / cols, ch = (h - m * 2) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = m + c * cw, y = m + r * ch;
      const gr = g.createLinearGradient(x, y, x + cw, y + ch); gr.addColorStop(0, '#1b2a4a'); gr.addColorStop(1, '#0f1a33');
      g.fillStyle = gr; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      g.fillStyle = 'rgba(200,210,230,0.55)'; for (let b = 1; b < 4; b++) g.fillRect(x + (cw * b) / 4, y + 1, 1, ch - 2);
      g.fillStyle = '#ffffff10'; g.fillRect(x + 1, y + 1, cw - 2, 3);
    }
  });
  const mat = istd({ map: tex, roughness: 0.18, metalness: 0.3, envMapIntensity: 1.4 }); mat.name = 'pv-module';
  const geo = new THREE.BoxGeometry(1.0, 0.035, 1.7);
  const spots = [];
  const tilt = 15 * Math.PI / 180;
  const pad = ZONES.roofPad;
  const F = FRONT, BK = BACK;
  const arrays = [
    [S.x0 + 0.7, S.x1 - 0.9, F + 1.1, BK - 1.3],
    [V.x0 + 0.6, pad.x - 3.2, F + 1.1, BK - 2.0],
    [pad.x + 3.2, V.x1 - 3.4, F + 1.1, BK - 2.0],
    [WR.x0 + 0.6, B.x1 - 0.7, F + 1.1, WR.z1 - 0.3],
  ];
  for (const [x0, x1, z0, z1] of arrays) {
    let n = 0;
    for (let z = z0; z <= z1; z += 2.3) { for (let x = x0 + 0.5; x <= x1 - 0.5; x += 1.04) { spots.push([x, z]); n++; }
      k.box(P.steel, x0, ROOF, z - 0.55, x1, ROOF + 0.25, z - 0.5, 1); k.box(P.steel, x0, ROOF, z + 0.5, x1, ROOF + 0.6, z + 0.55, 1); }
    void n;
  }
  const im = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0));
  spots.forEach(([x, z], i) => { m4.compose(new THREE.Vector3(x, ROOF + 0.45, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); });
  im.name = 'rooftop-pv'; im.castShadow = true; im.receiveShadow = true; grp.add(im);
  // inverter + cable tray
  k.box(P.whiteIn, S.x1 - 0.6, ROOF, BK - 0.6, S.x1 + 0.4, ROOF + 0.8, BK - 0.1, 1);
  k.box(P.steel, S.x0 + 0.5, ROOF, BK - 0.45, S.x1 - 0.6, ROOF + 0.1, BK - 0.25, 1);
  return im;
}

/** Modern mang (wind-catcher) over the café's back: the scoop faces the SW sea breeze. */
function buildMang(ctx, grp, k, P, nightList) {
  const g = new THREE.Group(); g.name = 'mang';
  const mx = V.x1 - 1.9, mz = BACK - 2.0;
  g.position.set(mx, ROOF, mz); g.rotation.y = -Math.PI / 4; // opening (+Z local) faces south-west
  grp.add(g);
  const mk = createKit('mang');
  const w = 2.2, h = 3.4;
  mk.box(P.white, -w / 2, 0, -w / 2, w / 2, h, -w / 2 + 0.15, 1);
  mk.box(P.white, -w / 2, 0, -w / 2, -w / 2 + 0.15, h, w / 2, 1);
  mk.box(P.white, w / 2 - 0.15, 0, -w / 2, w / 2, h, w / 2, 1);
  mk.box(P.white, -w / 2, 0, w / 2 - 0.15, w / 2, 1.0, w / 2, 1);
  mk.add(P.psoBlue, new THREE.BoxGeometry(w + 0.3, 0.12, w + 0.7), { pos: [0, h + 0.25, 0.15], rot: [0.32, 0, 0] });
  mk.box(P.hala, -w / 2 - 0.02, 0.4, w / 2, w / 2 + 0.02, 0.85, w / 2 + 0.02, 0.5);
  for (let y = 1.25; y < h - 0.1; y += 0.24) mk.add(P.gunmetal, new THREE.BoxGeometry(w - 0.3, 0.03, 0.18), { pos: [0, y, w / 2 - 0.1], rot: [-0.5, 0, 0] });
  mk.build(g);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x00a65a, roughness: 0.8, side: THREE.DoubleSide }); ribMat.name = 'mang-ribbon';
  const ribbons = [];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.9).translate(0, -0.45, 0), ribMat); r.position.set(-0.6 + i * 0.6, h - 0.1, w / 2 - 0.3); g.add(r); ribbons.push(r); }
  ctx.addSystem('mang', (dt, t) => {
    const s = U.uWind.value.z;
    ribbons.forEach((r, i) => { r.rotation.x = -0.25 - s * 0.9 + Math.sin(t * (2.2 + i * 0.4) + i) * 0.12 * (0.3 + s); r.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.08; });
  }, { hz: 20, near: { x: mx, z: mz, r: 90 } });
  void nightList;
}

/** Slim terrace in front of the café, between its door and the washroom block (clear of the service lane). */
function buildTerrace(ctx, grp, k, P, nightList, rng) {
  const F = FRONT;
  const x0 = DOOR_X.vibe + 1.65, x1 = WR.x0 - 0.35, z0 = F - 3.3, z1 = F - 0.3;
  const SF = surfaces();
  k.box(SF.stone, x0, 0.018, z0, x1, 0.06, z1, SPAN.stone);
  planter(k, P, x0, z0 - 0.5, x1 + 0.35, z0, 0.55, rng);
  ctx.colliders.addBox(x0, z0 - 0.5, x1 + 0.35, z0, { y1: 0.6, tag: 'planter' });
  const tables = [[x0 + 1.0, z0 + 1.6], [x1 - 1.0, z0 + 1.6]];
  for (const [tx, tz] of tables) {
    table(k, P, tx, tz, { round: true, w: 0.7, top: P.white, leg: P.darkOut });
    chair(k, P, tx - 0.6, tz, Math.PI / 2, P.woodOut, P.darkOut); chair(k, P, tx + 0.6, tz, -Math.PI / 2, P.woodOut, P.darkOut);
    ctx.colliders.addCircle(tx, tz, 0.42, { y1: 0.8, tag: 'table' });
  }
  const canvas = istd({ color: 0x1a1a1c, roughness: 0.9, side: THREE.DoubleSide, wet: 1 });
  canvas.name = 'parasol';
  const pcx = (x0 + x1) / 2, pcz = z0 + 1.0;
  k.cyl(P.darkOut, pcx, 0, pcz, 0.035, 2.5, 8);
  k.add(canvas, new THREE.ConeGeometry(1.5, 0.45, 8, 1, true), { pos: [pcx, 2.55, pcz] });
  // misting fan (summer)
  const fx = x1 - 0.3, fz = z1 - 0.2;
  k.cyl(P.darkOut, fx, 0, fz, 0.04, 2.3, 8); k.cyl(P.darkOut, fx, 0, fz, 0.22, 0.05, 12);
  k.add(P.steel, new THREE.TorusGeometry(0.32, 0.02, 6, 20), { pos: [fx, 2.35, fz] });
  k.add(P.darkOut, new THREE.CylinderGeometry(0.12, 0.16, 0.25, 12), { pos: [fx, 2.35, fz - 0.05], rot: [Math.PI / 2, 0, 0] });
  pot(k, P, x0 + 0.25, z1 - 0.1, 1.0, rng);
  // A-frame "Fresh today" board beside the café door
  const aTex = canvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a050'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#fff'; g.fillRect(28, 18, 200, 80); drawLogo(g, 'vibe', 40, 20, 176, 76);
    fitText(g, 'Fresh today', w / 2, 130, w - 40, 30, { color: '#FFD520' });
    ['Karak chai  180', 'Cappuccino  420', 'Paratha roll  390', 'Bun kabab  260', 'Mint lemonade  260'].forEach((t, i) => fitText(g, t, w / 2, 180 + i * 36, w - 40, 22, { color: '#f4efe6', weight: 500 }));
    fitText(g, 'PKR · SIMULATED', w / 2, h - 30, w - 40, 14, { color: '#999', weight: 500 });
  });
  const aMat = istd({ map: aTex, roughness: 0.7, wet: 1 }); aMat.name = 'aboard';
  const ax = DOOR_X.vibe - 1.95, az = F - 1.0;
  k.add(aMat, new THREE.PlaneGeometry(0.6, 0.9), { pos: [ax, 0.55, az - 0.15], rot: [-0.18, Math.PI, 0], order: 'YXZ' });
  k.add(P.darkOut, new THREE.BoxGeometry(0.62, 0.92, 0.03), { pos: [ax, 0.55, az], rot: [0.18, 0, 0] });
  ctx.addArea('terrace', 'VIBE Café terrace', { x0, x1, z0: z0 - 0.5, z1 });
  void grp; void nightList;
}

/** Blue directional totem with a lit chevron, at the east end of the walkway (clear of the east corridor). */
function buildTotem(ctx, grp, k, P, nightList) {
  const x = B.x1 - 3.2, z = FRONT - 3.1;
  const tex = (northFace) => canvasTex(256, 768, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1560b8'); gr.addColorStop(1, '#0c3c78'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 92, 74, 0, 7); g.fill(); drawLogo(g, 'roundel', w / 2 - 68, 24, 136, 136);
    // dir: 0 ahead (into the building), -1 west, +1 east (world); the north face sees west on its right
    const items = [['Shop Stop', 'شاپ اسٹاپ', 0], ['VIBE Café', 'وائب کیفے', 0], ['Washrooms', 'واش روم', 0], ['Musalla', 'نماز کی جگہ', 0], ['AutoCare', 'آٹو کیئر', -1], ['AutoWash', 'آٹو واش', -1], ['EV hub', 'ای وی چارجنگ', 1]];
    items.forEach(([en, ur, dir], i) => {
      const y = 205 + i * 62;
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(14, y - 4, w - 28, 54);
      fitText(g, en, 20, y + 14, 150, 24, { align: 'left', color: '#fff' });
      fitText(g, ur, 20, y + 38, 150, 18, { align: 'left', color: '#cfe3ff', font: FONTS.nastaliq, weight: 400 });
      const right = dir !== 0 && ((dir < 0) === northFace);
      g.fillStyle = '#FFD520'; g.beginPath();
      if (dir === 0) { g.moveTo(w - 50, y + 36); g.lineTo(w - 36, y + 10); g.lineTo(w - 22, y + 36); }
      else if (right) { g.moveTo(w - 50, y + 8); g.lineTo(w - 22, y + 24); g.lineTo(w - 50, y + 40); }
      else { g.moveTo(w - 22, y + 8); g.lineTo(w - 50, y + 24); g.lineTo(w - 22, y + 40); }
      g.fill();
    });
  });
  const mk = (t, name) => { const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.35 }); m.userData.night = { day: 0.1, night: 0.75 }; nightList.push(m); m.name = name; return m; };
  const faceN = mk(tex(true), 'totem-face-n'), faceS = mk(tex(false), 'totem-face-s');
  k.box(P.psoBlue, x - 0.62, 0, z - 0.18, x + 0.62, 4.3, z + 0.18, 1);
  k.box(P.darkOut, x - 0.72, 0, z - 0.25, x + 0.72, 0.25, z + 0.25, 1);
  k.add(faceN, new THREE.PlaneGeometry(1.1, 3.3), { pos: [x, 2.45, z - 0.185], rot: [0, Math.PI, 0] });
  k.add(faceS, new THREE.PlaneGeometry(1.1, 3.3), { pos: [x, 2.45, z + 0.185] });
  const chev = nightEmissive(nightList, 0x46f08a, 0.8, 3.2, { name: 'totem-chevron' });
  const s = new THREE.Shape(); s.moveTo(-0.3, 0.32); s.lineTo(0.1, 0); s.lineTo(-0.3, -0.32); s.lineTo(-0.16, -0.32); s.lineTo(0.24, 0); s.lineTo(-0.16, 0.32); s.closePath();
  k.add(chev, new THREE.ShapeGeometry(s), { pos: [x - 0.05, 0.6, z - 0.19], rot: [0, Math.PI, 0] });
  k.add(chev, new THREE.ShapeGeometry(s), { pos: [x + 0.05, 0.6, z + 0.19] });
  k.box(chev, x - 0.62, 4.3, z - 0.19, x + 0.62, 4.36, z + 0.19, 1);
  ctx.colliders.addBox(x - 0.72, z - 0.25, x + 0.72, z + 0.25, { y1: 4.4, tag: 'totem' });
  void grp; void BRAND;
}

/** Door animation: slide open when the player or the camera is close. */
export function updateDoors(ctx, doors, dt, extraPositions = []) {
  const p = ctx.playerPos, c = ctx.camera.position;
  for (const d of doors) {
    let near = false;
    const dd = (x, z) => Math.hypot(x - d.x, z - d.z);
    if (dd(p.x, p.z) < 2.6 || dd(c.x, c.z) < 2.0) near = true;
    for (const e of extraPositions) if (dd(e.x, e.z) < 2.2) { near = true; break; }
    d.target = d.forced !== null ? (d.forced ? 1 : 0) : near ? 1 : 0;
    const v = d.open + Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt * 1.6);
    if (v === d.open) continue;
    d.open = v;
    const e = v * v * (3 - 2 * v);
    for (const l of d.leaves) l.position.x = l.userData.off + l.userData.dir * e * l.userData.lw * 0.92;
  }
}
