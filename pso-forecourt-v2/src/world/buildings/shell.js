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

export function buildShell(ctx, root, nightList, rng) {
  const P = palette();
  const B = ZONES.building;
  const k = createKit('shell');
  const grp = new THREE.Group(); grp.name = 'building-shell'; root.add(grp);
  const ledMat = ledPanelMaterial(nightList);
  const doors = [];

  // ---------- floor slabs per zone (indoor, dry)
  k.box(P.tile, ZONES.shopStop.x0, -0.06, 0, ZONES.shopStop.x1, FL, 16, 2.4);
  k.box(P.wood, ZONES.vibe.x0, -0.06, 0, ZONES.vibe.x1, FL, 14, 2.4);
  k.box(P.tile, 18, -0.06, 0, 32, FL, 12, 2.4);
  k.box(P.concrete, B.x0, -0.06, 16, ZONES.shopStop.x1, FL, 20, 3);
  k.box(P.concrete, ZONES.vibe.x0, -0.06, 14, ZONES.vibe.x1, FL, 20, 3);
  // ---------- exterior walls (plaster outside, light plaster inside)
  const T = 0.25;
  // back wall z = 20
  k.box(P.plaster, B.x0, 0, 20, B.x1, ROOF - 0.3, 20 + T, 3);
  // west / east end walls (LED cladding added below)
  k.box(P.plasterIn, B.x0, 0, 0, B.x0 + T, ROOF - 0.3, 20, 3);
  k.box(P.plasterIn, B.x1 - T, 0, 0, B.x1, ROOF - 0.3, 20, 3);
  // front piers and washroom-block front
  k.box(P.darkOut, B.x0, 0, -0.1, -33.6, GLASS_TOP, 0.15, 1);
  k.box(P.darkOut, 17.6, 0, -0.1, 18.2, GLASS_TOP, 0.15, 1);
  k.box(P.plasterIn, 18.2, 0, -0.05, 24.2, ROOF - 0.3, 0.2, 3);
  k.box(P.plasterIn, 25.8, 0, -0.05, B.x1, ROOF - 0.3, 0.2, 3);
  k.box(P.plasterIn, 24.2, DOOR_H + 0.4, -0.05, 25.8, ROOF - 0.3, 0.2, 3);
  // spandrel band above the interior ceiling behind the glass
  k.box(P.darkOut, -33.6, CEIL, 0.12, 17.6, GLASS_TOP, 0.2, 1);

  // ---------- curtain-wall glazing with mullions and the door openings
  const doorSpans = [[-20.2, -17.8], [4.8, 7.2]];
  const gx0 = -33.6, gx1 = 17.6;
  const mullions = [];
  for (let x = gx0; x <= gx1 + 0.01; x += (gx1 - gx0) / 34) mullions.push(x);
  for (const x of mullions) {
    const inDoor = doorSpans.some(([a, b]) => x > a + 0.05 && x < b - 0.05);
    k.box(P.gunmetal, x - 0.04, inDoor ? DOOR_H + 0.1 : 0, -0.08, x + 0.04, GLASS_TOP, 0.06, 1);
  }
  k.box(P.gunmetal, gx0, 2.55, -0.08, gx1, 2.63, 0.06, 1);    // transom
  k.box(P.gunmetal, gx0, 0, -0.1, gx1, 0.12, 0.08, 1);         // sill
  const glassK = createKit('shell-glass');
  let x = gx0;
  const spans = [[gx0, -20.2], [-17.8, 4.8], [7.2, gx1]];
  for (const [a, b] of spans) glassK.add(P.glass, new THREE.PlaneGeometry(b - a, GLASS_TOP - 0.12), { pos: [(a + b) / 2, 0.12 + (GLASS_TOP - 0.12) / 2, 0], rot: [0, Math.PI, 0] });
  for (const [a, b] of doorSpans) {
    glassK.add(P.glass, new THREE.PlaneGeometry(b - a, GLASS_TOP - DOOR_H - 0.1), { pos: [(a + b) / 2, (GLASS_TOP + DOOR_H + 0.1) / 2, 0], rot: [0, Math.PI, 0] });
    k.box(P.gunmetal, a, DOOR_H, -0.1, b, DOOR_H + 0.12, 0.08, 1);
  }
  void x;
  // ---------- Hala tile door surrounds (Hyderabad touch) + mats + tactile strip
  for (const [a, b] of [...doorSpans, [24.2, 25.8]]) {
    k.box(P.hala, a - 0.42, 0, -0.32, a, 2.62, -0.02, 0.6);
    k.box(P.hala, b, 0, -0.32, b + 0.42, 2.62, -0.02, 0.6);
    k.box(P.hala, a - 0.42, 2.62, -0.34, b + 0.42, 2.92, -0.02, 0.6);
    k.box(P.rubber, a, 0, -1.6, b, 0.012, -0.05, 1);                       // entrance mat outside
    k.box(P.rubber, a, FL, 0.1, b, FL + 0.01, 1.6, 1);                       // and inside
    k.box(P.psoYellow, a - 0.2, 0, -2.3, b + 0.2, 0.008, -1.7, 1);           // tactile warning strip
  }

  // ---------- fascia (extruded profile along x)
  const fx0 = B.x0 - 0.35, fx1 = 18.35;
  const prof = new THREE.Shape([new THREE.Vector2(0, GLASS_TOP), new THREE.Vector2(1.5, GLASS_TOP), new THREE.Vector2(1.95, 6.75), new THREE.Vector2(0, 6.75)]);
  const fg = new THREE.ExtrudeGeometry(prof, { depth: fx1 - fx0, bevelEnabled: false });
  fg.rotateY(Math.PI / 2); fg.translate(fx0, 0, 0);
  k.add(P.psoBlue, fg);
  // soffit underside with warm downlights
  const soffitLights = nightEmissive(nightList, 0xfff1d6, 0.3, 3.2, { name: 'soffit-downlights' });
  for (let xx = fx0 + 1; xx < fx1 - 0.5; xx += 2.2) k.add(soffitLights, new THREE.CircleGeometry(0.09, 12), { pos: [xx, GLASS_TOP - 0.005, -0.85], rot: [Math.PI / 2, 0, 0] });
  // white LED line along the fascia's lower edge (image 4)
  const edgeLed = nightEmissive(nightList, 0xeaf6ff, 0.4, 3.0, { name: 'fascia-edge-led' });
  k.box(edgeLed, fx0, GLASS_TOP - 0.03, -1.56, fx1, GLASS_TOP + 0.02, -1.47, 1);
  // green LED parapet band above the fascia, wrapping the whole roofline
  const band = (w, h, mw, mh, pos, ry) => k.add(ledMat, panelGeo(w, h, mw, mh), { pos, rot: [0, ry, 0] });
  band(B.x1 - B.x0 + 0.7, 0.8, 8, 4, [(B.x0 + B.x1) / 2, 7.15, -0.36], Math.PI);
  band(20.7, 0.8, 8, 4, [B.x0 - 0.36, 7.15, 10], -Math.PI / 2);
  band(20.7, 0.8, 8, 4, [B.x1 + 0.36, 7.15, 10], Math.PI / 2);
  // end walls fully clad in the bamboo LED façade
  band(20.6, ROOF + 0.45, 8, 4, [B.x0 - 0.3, (ROOF + 0.45) / 2, 10], -Math.PI / 2);
  band(20.6, ROOF + 0.45, 8, 4, [B.x1 + 0.3, (ROOF + 0.45) / 2, 10], Math.PI / 2);
  // washroom-block front: LED panels either side of the entrance, glazed lower strip
  band(5.6, ROOF + 0.45, 8, 4, [21.1, (ROOF + 0.45) / 2, -0.3], Math.PI);
  band(5.9, ROOF + 0.45, 8, 4, [29.05, (ROOF + 0.45) / 2, -0.3], Math.PI);
  band(1.6, ROOF - 2.9, 8, 4, [25, 2.9 + (ROOF - 2.9) / 2, -0.3], Math.PI);
  // cladding frames
  for (const xx of [B.x0 - 0.32, B.x1 + 0.32]) for (const zz of [0, 20]) k.box(P.darkOut, xx - 0.06, 0, zz - 0.06, xx + 0.06, 7.55, zz + 0.06, 1);

  // ---------- roof deck, coping, solar, mang, screened plant
  k.box(P.membrane, B.x0 - 0.3, ROOF - 0.32, -0.3, B.x1 + 0.3, ROOF, 20.3, 2);
  k.box(P.coping, B.x0 - 0.35, ROOF, 19.95, B.x1 + 0.35, ROOF + 0.6, 20.35, 2);
  k.box(P.coping, -35.35, ROOF, -0.3, -34.95, ROOF + 0.6, 20.35, 2);
  k.box(P.coping, B.x1 - 0.05, ROOF, -0.3, B.x1 + 0.35, ROOF + 0.6, 20.35, 2);
  // gutters + downpipes on the back wall (roof water → harvesting, see rainwater corner)
  for (const xx of [-30, -12, 6, 26]) { k.cyl(P.steel, xx, 0, 20.45, 0.06, ROOF, 10); k.cyl(P.steel, xx, 0.02, 20.45, 0.18, 0.08, 12); }
  k.box(P.steel, B.x0, ROOF - 0.15, 20.3, B.x1, ROOF + 0.02, 20.55, 1);
  buildSolar(ctx, grp, k, P);
  buildMang(ctx, grp, k, P, nightList);
  // rooftop plant behind louvred screens
  const px0 = 11.5, px1 = 17.5, pz0 = 15.2, pz1 = 19.4;
  for (const [ux, uz] of [[12.8, 16.4], [15.6, 16.4], [14.2, 18.4]]) {
    k.box(P.whiteIn, ux - 0.9, ROOF, uz - 0.6, ux + 0.9, ROOF + 1.1, uz + 0.6, 1);
    k.cyl(P.darkOut, ux - 0.4, ROOF + 1.1, uz, 0.36, 0.04, 16); k.cyl(P.darkOut, ux + 0.4, ROOF + 1.1, uz, 0.36, 0.04, 16);
  }
  for (let xx = px0; xx <= px1; xx += 0.22) { k.boxC(P.gunmetal, xx, ROOF + 0.85, pz0, 0.05, 1.7, 0.16); k.boxC(P.gunmetal, xx, ROOF + 0.85, pz1, 0.05, 1.7, 0.16); }
  for (let zz = pz0; zz <= pz1; zz += 0.22) { k.boxC(P.gunmetal, px0, ROOF + 0.85, zz, 0.16, 1.7, 0.05); k.boxC(P.gunmetal, px1, ROOF + 0.85, zz, 0.16, 1.7, 0.05); }
  // roof hatch + safety rail
  k.box(P.darkOut, -2, ROOF, 18.2, -0.8, ROOF + 0.5, 19.4, 1);

  // ---------- signage on the fascia: official logos
  fasciaSigns(grp, nightList);

  // ---------- drive-thru pickup window (device + screens by the digital workstream at DRIVE_THRU.window)
  const dw = DRIVE_THRU.window;
  k.box(P.gunmetal, B.x1 - 0.05, 0.9, dw.z - 0.75, B.x1 + 0.2, 0.98, dw.z + 0.75, 1);
  k.box(P.gunmetal, B.x1 - 0.05, 2.05, dw.z - 0.75, B.x1 + 0.2, 2.13, dw.z + 0.75, 1);
  glassK.add(P.glass, new THREE.PlaneGeometry(1.4, 1.07), { pos: [B.x1 + 0.12, 1.515, dw.z], rot: [0, Math.PI / 2, 0] });
  k.box(P.psoBlue, B.x1 + 0.3, 2.7, dw.z - 1.6, B.x1 + 1.5, 2.85, dw.z + 1.6, 1);  // little canopy
  k.box(P.hala, B.x1 + 0.3, 0, dw.z - 1.05, B.x1 + 0.4, 0.9, dw.z + 1.05, 0.6);

  // ---------- sliding doors
  const doorDefs = [
    { id: 'shopstop', x: -19, z: 0, axis: 'x', w: 2.4, name: 'Shop Stop entrance' },
    { id: 'vibe', x: 6, z: 0, axis: 'x', w: 2.4, name: 'VIBE Café entrance' },
    { id: 'washrooms', x: 25, z: 0, axis: 'x', w: 1.6, name: 'Washrooms' },
    { id: 'women-east', x: B.x1, z: 8, axis: 'z', w: 1.2, name: "Women's washroom (east)" },
    { id: 'musalla', x: 19.6, z: 20, axis: 'x', w: 1.2, name: 'Musalla and wudu' },
  ];
  const leafMatFrame = P.gunmetal;
  for (const d of doorDefs) {
    const g = new THREE.Group(); g.name = `door:${d.id}`; grp.add(g);
    const leaves = [];
    const n = d.w > 1.4 ? 2 : 1, lw = d.w / n;
    for (let i = 0; i < n; i++) {
      const leaf = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(lw - 0.08, DOOR_H - 0.1), P.glass);
      glass.position.y = DOOR_H / 2; leaf.add(glass);
      const fr = new THREE.Mesh(boxFrameGeo(lw, DOOR_H), leafMatFrame); leaf.add(fr);
      const sign = i === 0 ? new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.06), P.psoGreen) : null; if (sign) { sign.position.set(0, 1.05, -0.03); sign.rotation.y = Math.PI; leaf.add(sign); }
      const dir = n === 2 ? (i === 0 ? -1 : 1) : 1;
      const off = n === 2 ? (i === 0 ? -lw / 2 : lw / 2) : 0;
      leaf.userData = { off, dir, lw };
      g.add(leaf); leaves.push(leaf);
    }
    if (d.axis === 'z') g.rotation.y = Math.PI / 2;
    g.position.set(d.x, FL, d.z + (d.axis === 'x' ? (d.z > 10 ? 0.1 : -0.02) : 0));
    if (d.axis === 'z') g.position.x = d.x + 0.05;
    const door = { ...d, group: g, leaves, open: 0, target: 0, forced: null, setOpen(v) { door.forced = v; } };
    doors.push(door);
    for (const l of leaves) l.position.x = l.userData.off;
  }

  // ---------- colliders (walls with door gaps; floors are walkable)
  const C = ctx.colliders;
  const wallY = { y0: 0, y1: 6 };
  C.addBox(B.x0, 20, B.x1, 20.3, { ...wallY, tag: 'building' });
  C.addBox(B.x0 - 0.35, 0, B.x0 + T, 20, { ...wallY, tag: 'building' });
  C.addBox(B.x1 - T, 0, B.x1 + 0.35, 7.4, { ...wallY, tag: 'building' });
  C.addBox(B.x1 - T, 8.6, B.x1 + 0.35, 20, { ...wallY, tag: 'building' });
  C.addBox(B.x0, -0.12, -20.2, 0.15, { ...wallY, tag: 'shopfront' });
  C.addBox(-17.8, -0.12, 4.8, 0.15, { ...wallY, tag: 'shopfront' });
  C.addBox(7.2, -0.12, 24.2, 0.2, { ...wallY, tag: 'shopfront' });
  C.addBox(25.8, -0.12, B.x1, 0.2, { ...wallY, tag: 'shopfront' });

  // ---------- exterior detail along the walkway (detail density)
  const ext = createKit('shell-ext');
  for (const xx of [-31, -24.5, -12.5, -1.5, 11, 21.5, 29.5]) bollard(ext, P, xx, -3.3);
  bins(ext, P, -23.2, -1.1); bins(ext, P, 2.6, -1.1); bins(ext, P, 27.4, -1.2);
  extinguisher(ext, P, -33.2, -0.22, Math.PI); extinguisher(ext, P, 17.9, -0.25, Math.PI); extinguisher(ext, P, 31.5, -0.25, Math.PI);
  planter(ext, P, -34.6, -2.2, -32.2, -0.9, 0.5, rng);
  planter(ext, P, -14.8, -2.0, -12.9, -0.8, 0.5, rng);
  bench(ext, P, -9.8, -1.4, Math.PI, 1.8);
  // drainage channel grate along the façade (roof water goes to harvesting, forecourt water to the interceptor)
  const grate = istd({ color: 0x3c4044, roughness: 0.6, metalness: 0.6 }); grate.name = 'grate';
  ext.box(grate, B.x0, 0, -2.75, B.x1, 0.01, -2.55, 0.5);
  // CCTV cameras on the fascia soffit
  for (const xx of [-30, -8, 16]) { ext.boxC(P.white, xx, GLASS_TOP - 0.2, -1.2, 0.12, 0.12, 0.3); ext.cyl(P.darkOut, xx, GLASS_TOP - 0.1, -1.1, 0.03, 0.1, 6); }
  // emergency exit signs above doors (green, lit)
  const exitMat = nightEmissive(nightList, 0x22e06b, 0.6, 1.6, { name: 'exit-sign' });
  ext.boxC(exitMat, -19, 2.75, 0.2, 0.6, 0.18, 0.04); ext.boxC(exitMat, 6, 2.75, 0.2, 0.6, 0.18, 0.04);
  // terrace (outside the café's east/front corner; outside every hazardous zone)
  buildTerrace(ctx, grp, ext, P, nightList, rng);
  // totem
  buildTotem(grp, ext, P, nightList);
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

/** Official logos on the fascia as lit channel-letter panels. */
function fasciaSigns(grp, nightList) {
  // slanted fascia face: from (z -1.5, y 4.7) up to (z -1.95, y 6.75)
  const d = new THREE.Vector3(0, 2.05, -0.45).normalize();
  const n = new THREE.Vector3(0, -0.45, -2.05).normalize();
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), d, n);
  const place = (mesh, x, yMid) => {
    const t = (yMid - 4.7) / 2.05; const z = -1.5 - 0.45 * t - 0.03;
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(basis).setPosition(x, yMid, z); grp.add(mesh);
  };
  // Shop Stop: logo on the blue fascia (image 4)
  const ssTex = canvasTex(1024, 256, (g, w, h) => { g.clearRect(0, 0, w, h); drawLogo(g, 'shopStop', 0, 0, w, h); });
  const ssMat = new THREE.MeshStandardMaterial({ map: ssTex, emissiveMap: ssTex, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.35, transparent: true, alphaTest: 0.05 });
  ssMat.userData.night = { day: 0.25, night: 1.35 }; nightList.push(ssMat); ssMat.name = 'logo-shopstop';
  const ss = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.9), ssMat); ss.name = 'logo-shopstop';
  place(ss, -19.5, 5.72);
  // VIBE: black logo on a white lit panel
  const vTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); drawLogo(g, 'vibe', w * 0.08, h * 0.06, w * 0.84, h * 0.88); });
  const vMat = new THREE.MeshStandardMaterial({ map: vTex, emissiveMap: vTex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.3 });
  vMat.userData.night = { day: 0.3, night: 1.2 }; nightList.push(vMat); vMat.name = 'logo-vibe';
  const v = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.75), vMat); v.name = 'logo-vibe';
  place(v, 6.5, 5.72);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.95, 0.12), palette().darkOut); frame.matrixAutoUpdate = false;
  frame.matrix.copy(basis).setPosition(6.5, 5.72, -1.5 - 0.45 * ((5.72 - 4.7) / 2.05) + 0.03); grp.add(frame);
  // Washroom block sign (trilingual) above its entrance
  const wsTex = canvasTex(1024, 256, (g, w, h) => triSign(g, w, h, { en: 'Washrooms · Musalla', ur: 'واش روم · نماز کی جگہ', sd: 'غسلخانو · نماز جي جاءِ', bg: '#12509E',
    icon: (g2, x, y, s) => { g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(x + s * 0.3, y + s * 0.18, s * 0.11, 0, 7); g2.arc(x + s * 0.72, y + s * 0.18, s * 0.11, 0, 7); g2.fill(); g2.fillRect(x + s * 0.2, y + s * 0.34, s * 0.2, s * 0.55); g2.beginPath(); g2.moveTo(x + s * 0.72, y + s * 0.32); g2.lineTo(x + s * 0.88, y + s * 0.7); g2.lineTo(x + s * 0.56, y + s * 0.7); g2.fill(); g2.fillRect(x + s * 0.64, y + s * 0.7, s * 0.16, s * 0.2); } }));
  const wsMat = new THREE.MeshStandardMaterial({ map: wsTex, emissiveMap: wsTex, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.4 });
  wsMat.userData.night = { day: 0.2, night: 0.9 }; nightList.push(wsMat); wsMat.name = 'sign-washrooms';
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), wsMat); ws.position.set(25, 3.35, -0.36); ws.rotation.y = Math.PI; grp.add(ws);
}

/** Rooftop PV: modules with a real cell grid, frames, tilted 15° to the south. */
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
  const addArray = (x0, x1, z0, z1) => { for (let z = z0; z <= z1; z += 2.3) for (let x = x0; x <= x1; x += 1.04) spots.push([x, z]); };
  addArray(-33.6, -9.5, 2.2, 17.2);
  addArray(19.6, 30.8, 2.2, 13.2);
  const im = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0));
  spots.forEach(([x, z], i) => { m4.compose(new THREE.Vector3(x, ROOF + 0.45, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); });
  im.name = 'rooftop-pv'; im.castShadow = true; im.receiveShadow = true; grp.add(im);
  // mounting rails
  for (let z = 2.2; z <= 17.2; z += 2.3) { k.box(P.steel, -34.1, ROOF, z - 0.55, -9, ROOF + 0.25, z - 0.5, 1); k.box(P.steel, -34.1, ROOF, z + 0.5, -9, ROOF + 0.6, z + 0.55, 1); }
  for (let z = 2.2; z <= 13.2; z += 2.3) { k.box(P.steel, 19.1, ROOF, z - 0.55, 31.3, ROOF + 0.25, z - 0.5, 1); k.box(P.steel, 19.1, ROOF, z + 0.5, 31.3, ROOF + 0.6, z + 0.55, 1); }
  // inverter + cable tray
  k.box(P.whiteIn, -8.6, ROOF, 18.6, -7.6, ROOF + 0.8, 19.2, 1);
  k.box(P.steel, -33.5, ROOF, 18.9, -8.6, ROOF + 0.1, 19.1, 1);
  return im;
}

/** Modern mang (wind-catcher) over the café: scoop faces the SW sea breeze. */
function buildMang(ctx, grp, k, P, nightList) {
  const g = new THREE.Group(); g.name = 'mang';
  g.position.set(-1.5, ROOF, 16.2); g.rotation.y = -Math.PI / 4; // opening (+Z local) faces south-west
  grp.add(g);
  const mk = createKit('mang');
  const w = 2.2, h = 3.4;
  mk.box(P.white, -w / 2, 0, -w / 2, w / 2, h, -w / 2 + 0.15, 1);           // back
  mk.box(P.white, -w / 2, 0, -w / 2, -w / 2 + 0.15, h, w / 2, 1);          // sides
  mk.box(P.white, w / 2 - 0.15, 0, -w / 2, w / 2, h, w / 2, 1);
  mk.box(P.white, -w / 2, 0, w / 2 - 0.15, w / 2, 1.0, w / 2, 1);           // low front, opening above
  // sloped scoop roof (high at the back, open to the breeze)
  mk.add(P.psoBlue, new THREE.BoxGeometry(w + 0.3, 0.12, w + 0.7), { pos: [0, h + 0.25, 0.15], rot: [0.32, 0, 0] });
  mk.box(P.hala, -w / 2 - 0.02, 0.4, w / 2, w / 2 + 0.02, 0.85, w / 2 + 0.02, 0.5);
  // louvres in the opening
  for (let y = 1.25; y < h - 0.1; y += 0.24) mk.add(P.gunmetal, new THREE.BoxGeometry(w - 0.3, 0.03, 0.18), { pos: [0, y, w / 2 - 0.1], rot: [-0.5, 0, 0] });
  mk.build(g);
  // streamers inside the opening: show the air going down into the café
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x00a65a, roughness: 0.8, side: THREE.DoubleSide }); ribMat.name = 'mang-ribbon';
  const ribbons = [];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.9).translate(0, -0.45, 0), ribMat); r.position.set(-0.6 + i * 0.6, h - 0.1, w / 2 - 0.3); g.add(r); ribbons.push(r); }
  ctx.addSystem('mang', (dt, t) => {
    const s = U.uWind.value.z;
    ribbons.forEach((r, i) => { r.rotation.x = -0.25 - s * 0.9 + Math.sin(t * (2.2 + i * 0.4) + i) * 0.12 * (0.3 + s); r.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.08; });
  }, { hz: 20, near: { x: -1.5, z: 16, r: 90 } });
  void nightList;
}

/** Terrace outside the café's east/front corner. */
function buildTerrace(ctx, grp, k, P, nightList, rng) {
  const x0 = 8.6, x1 = 17.4, z0 = -5.4, z1 = -0.8;
  k.box(P.woodOut, x0, 0, z0, x1, 0.06, z1, 1.2);
  planter(k, P, x0, z0 - 0.5, x1, z0, 0.55, rng);
  planter(k, P, x1, z0 - 0.5, x1 + 0.5, z1, 0.55, rng);
  planter(k, P, x0 - 0.5, z0 - 0.5, x0, -3.2, 0.55, rng);
  ctx.colliders.addBox(x0 - 0.5, z0 - 0.5, x1 + 0.5, z0, { y1: 0.6, tag: 'planter' });
  ctx.colliders.addBox(x1, z0 - 0.5, x1 + 0.5, z1, { y1: 0.6, tag: 'planter' });
  ctx.colliders.addBox(x0 - 0.5, z0 - 0.5, x0, -3.2, { y1: 0.6, tag: 'planter' });
  // kept clear of the flora tree pits at (10.6,-4.4) and (16,-4.4)
  const tables = [[13.3, -4.1], [10.9, -2.0], [13.3, -1.9], [15.7, -2.0]];
  for (const [tx, tz] of tables) {
    table(k, P, tx, tz, { round: true, w: 0.8, top: P.white, leg: P.darkOut });
    chair(k, P, tx - 0.62, tz, Math.PI / 2, P.woodOut, P.darkOut); chair(k, P, tx + 0.62, tz, -Math.PI / 2, P.woodOut, P.darkOut);
    ctx.colliders.addCircle(tx, tz, 0.45, { y1: 0.8, tag: 'table' });
  }
  // shade parasols (VIBE black canvas) — neem shade belongs to the flora workstream
  const canvas = istd({ color: 0x1a1a1c, roughness: 0.9, side: THREE.DoubleSide, wet: 1 });
  canvas.name = 'parasol';
  for (const [tx, tz] of [[11.8, -3], [14.8, -3]]) {
    k.cyl(P.darkOut, tx, 0, tz, 0.035, 2.5, 8);
    k.add(canvas, new THREE.ConeGeometry(1.7, 0.5, 8, 1, true), { pos: [tx, 2.55, tz] });
  }
  // misting fans (summer): pole fans with a spray ring
  for (const [tx, tz] of [[9.2, -1.4], [16.8, -1.4]]) {
    k.cyl(P.darkOut, tx, 0, tz, 0.04, 2.3, 8); k.cyl(P.darkOut, tx, 0, tz, 0.22, 0.05, 12);
    k.add(P.steel, new THREE.TorusGeometry(0.32, 0.02, 6, 20), { pos: [tx, 2.35, tz], rot: [0, 0, 0] });
    k.add(P.darkOut, new THREE.CylinderGeometry(0.12, 0.16, 0.25, 12), { pos: [tx, 2.35, tz + 0.05], rot: [Math.PI / 2, 0, 0] });
  }
  pot(k, P, 8.9, -0.95, 1.1, rng); pot(k, P, 17.1, -0.95, 1.1, rng);
  // A-frame "Fresh today" board
  const aTex = canvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a050'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    drawLogo(g, 'vibe', 40, 18, 176, 80); g.fillStyle = '#fff'; g.fillRect(28, 18, 200, 80); drawLogo(g, 'vibe', 40, 20, 176, 76);
    fitText(g, 'Fresh today', w / 2, 130, w - 40, 30, { color: '#FFD520' });
    ['Karak chai  180', 'Cappuccino  420', 'Paratha roll  390', 'Bun kabab  260', 'Mint lemonade  260'].forEach((t, i) => fitText(g, t, w / 2, 180 + i * 36, w - 40, 22, { color: '#f4efe6', weight: 500 }));
    fitText(g, 'PKR · SIMULATED', w / 2, h - 30, w - 40, 14, { color: '#999', weight: 500 });
  });
  const aMat = istd({ map: aTex, roughness: 0.7, wet: 1 }); aMat.name = 'aboard';
  k.add(aMat, new THREE.PlaneGeometry(0.6, 0.9), { pos: [7.9, 0.55, -1.75], rot: [-0.18, Math.PI, 0], order: 'YXZ' });
  k.add(P.darkOut, new THREE.BoxGeometry(0.62, 0.92, 0.03), { pos: [7.9, 0.55, -1.6], rot: [0.18, 0, 0] });
  ctx.addArea('terrace', 'VIBE Café terrace', { x0: x0 - 0.5, x1: x1 + 0.5, z0: z0 - 0.5, z1 });
  void grp; void nightList;
}

/** Blue directional totem with a lit chevron. */
function buildTotem(grp, k, P, nightList) {
  const x = 30.2, z = -3.4;
  const tex = canvasTex(256, 768, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1560b8'); gr.addColorStop(1, '#0c3c78'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 92, 74, 0, 7); g.fill(); drawLogo(g, 'roundel', w / 2 - 68, 24, 136, 136);
    const items = [['Shop Stop', 'شاپ اسٹاپ'], ['VIBE Café', 'وائب کیفے'], ['Washrooms', 'واش روم'], ['Musalla', 'نماز کی جگہ'], ['AutoCare', 'آٹو کیئر'], ['AutoWash', 'آٹو واش'], ['EV hub', 'ای وی چارجنگ']];
    items.forEach(([en, ur], i) => {
      const y = 205 + i * 62;
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(14, y - 4, w - 28, 54);
      fitText(g, en, 20, y + 14, 150, 24, { align: 'left', color: '#fff' });
      fitText(g, ur, 20, y + 38, 150, 18, { align: 'left', color: '#cfe3ff', font: FONTS.nastaliq, weight: 400 });
      const right = i >= 6, left = i >= 4 && i < 6;
      g.fillStyle = '#FFD520'; g.beginPath();
      if (right) { g.moveTo(w - 50, y + 8); g.lineTo(w - 22, y + 24); g.lineTo(w - 50, y + 40); } else if (left) { g.moveTo(w - 22, y + 8); g.lineTo(w - 50, y + 24); g.lineTo(w - 22, y + 40); } else { g.moveTo(w - 50, y + 36); g.lineTo(w - 36, y + 10); g.lineTo(w - 22, y + 36); }
      g.fill();
    });
  });
  const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.35 });
  face.userData.night = { day: 0.1, night: 0.75 }; nightList.push(face); face.name = 'totem-face';
  k.box(P.psoBlue, x - 0.62, 0, z - 0.18, x + 0.62, 4.3, z + 0.18, 1);
  k.box(P.darkOut, x - 0.72, 0, z - 0.25, x + 0.72, 0.25, z + 0.25, 1);
  k.add(face, new THREE.PlaneGeometry(1.1, 3.3), { pos: [x, 2.45, z - 0.185], rot: [0, Math.PI, 0] });
  k.add(face, new THREE.PlaneGeometry(1.1, 3.3), { pos: [x, 2.45, z + 0.185] });
  // the lit chevron at the base (image 4)
  const chev = nightEmissive(nightList, 0x46f08a, 0.8, 3.2, { name: 'totem-chevron' });
  const s = new THREE.Shape(); s.moveTo(-0.3, 0.32); s.lineTo(0.1, 0); s.lineTo(-0.3, -0.32); s.lineTo(-0.16, -0.32); s.lineTo(0.24, 0); s.lineTo(-0.16, 0.32); s.closePath();
  k.add(chev, new THREE.ShapeGeometry(s), { pos: [x - 0.05, 0.6, z - 0.19], rot: [0, Math.PI, 0] });
  k.add(chev, new THREE.ShapeGeometry(s), { pos: [x + 0.05, 0.6, z + 0.19] });
  k.box(chev, x - 0.62, 4.3, z - 0.19, x + 0.62, 4.36, z + 0.19, 1);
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
