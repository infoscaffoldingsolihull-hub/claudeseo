// GROUND — everything at y ≈ 0 inside the plot and on the main road, all derived from plan.js:
//  * the plot: interlocking pavers, a sawn-joint concrete apron under the canopies and at the island approaches,
//    lawn base for the garden strip; dusty compacted earth around the plot (the district);
//  * the dual carriageway: asphalt with wheel-path polish, patches, cracks, oil drips, gully grates and manholes;
//    crisp lane dashes, edge lines (white kerb side, yellow median side), give-way lines, a zebra west of the
//    OUT gate with tactile paving and a median refuge; a raised median with black/yellow kerb stones;
//    footpaths of tuff tiles with kerb stones (painted black/yellow at the gates, the zebra and median ends);
//  * site markings consistent with the lanes in src/traffic/layout.js: island-lane lines, arrows, island-nose
//    chevrons, the tanker-bay keep-clear box, a give-way at OUT, drive-through parking bays (accessible + EV),
//    oil stains under every pump, trench drains with steel gratings, and the green in-ground LED lane dots.
// About ten draw calls: one material per surface kind; paint and decals are single vertex-coloured meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITE, ROAD, GATES, ZONES, ISLANDS, LANES, POINTS, MOTO_ISLAND, SHAHEEN_ISLAND, ISLAND_W, pavedRects } from '../site/plan.js';
import { materials, std, U } from '../engine/materials.js';
import { genPBR, canvasTexture } from '../engine/textures.js';
import { makeNoise2 } from '../engine/noise.js';
import { ZEBRAS } from '../traffic/network.js';
import { PARK, EAST, laneZ } from '../traffic/layout.js';

/** Horizontal rectangle with UVs in metres / tile. */
export function rectGeo(x0, z0, x1, z1, y = 0, tile = 1, seg = 1) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, seg, seg > 1 ? Math.max(1, Math.round(seg * (z1 - z0) / (x1 - x0))) : 1);
  g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const uv = g.attributes.uv; const pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / tile, -pos.getZ(i) / tile);
  return g;
}
export function boxGeo(x0, y0, z0, x1, y1, z1, tile = 1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  // world-space box UVs per face
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, x / tile, z / tile); else if (nx > 0.5) uv.setXY(i, z / tile, y / tile); else uv.setXY(i, x / tile, y / tile);
  }
  return g;
}
function mesh(geo, mat, { cast = false, receive = true, name = '' } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; return m; }

/** Flat-quad / box builder writing straight into arrays (one draw call for thousands of marks). */
function builder({ uv = false } = {}) {
  const P = [], N = [], C = [], T = [];
  const b = {
    /** Horizontal quad centred (cx,cz), length L along the heading rot (0 = +x), width W, colour [r,g,b], optional uv rect. */
    quad(cx, cz, L, W, rot, col, y = 0.006, uvr = null) {
      const c = Math.cos(rot), s = Math.sin(rot); const hx = L / 2, hz = W / 2;
      const pts = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [cx + u * c - v * s, cz + u * s + v * c]);
      const uvs = uvr ? [[uvr[0], uvr[1]], [uvr[2], uvr[1]], [uvr[2], uvr[3]], [uvr[0], uvr[3]]] : null;
      for (const k of [0, 2, 1, 0, 3, 2]) { P.push(pts[k][0], y, pts[k][1]); N.push(0, 1, 0); C.push(col[0], col[1], col[2]); if (uv) T.push(...(uvs ? uvs[k] : [0, 0])); }
    },
    rect(x0, z0, x1, z1, col, y = 0.006) { b.quad((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, col, y); },
    /** Convex polygon (fan) in the xz plane. */
    poly(pts, col, y = 0.006) { for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i + 1, i]) { P.push(pts[k][0], y, pts[k][1]); N.push(0, 1, 0); C.push(col[0], col[1], col[2]); if (uv) T.push(0, 0); } },
    /** Axis-aligned box (all faces) with a colour. */
    box(x0, y0, z0, x1, y1, z1, col) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed(); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col[0], col[1], col[2]);
        if (uv) { const ny = Math.abs(n.getY(i)), nx = Math.abs(n.getX(i)); T.push(ny > 0.5 ? p.getX(i) : nx > 0.5 ? p.getZ(i) : p.getX(i), ny > 0.5 ? p.getZ(i) : p.getY(i)); } }
      g.dispose();
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
      g.computeBoundingSphere(); return g;
    },
    get count() { return P.length / 3; },
  };
  return b;
}
const col = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

/* ---------- procedural surfaces owned here ---------- */
// Forecourt concrete: 2 x 2 slabs of 4 m per texture (8 m tile), saw-cut joints with dark sealant, broom finish,
// per-slab tone, hairline shrinkage cracks, a few aggregate pop-outs.
function slabTex() {
  const n = makeNoise2(127);
  return genPBR('forecourtSlab', 512, (u, v) => {
    const su = u * 2, sv = v * 2; const fu = su % 1, fv = sv % 1; const id = Math.floor(su) + Math.floor(sv) * 2;
    const d = Math.min(fu, 1 - fu, fv, 1 - fv) * 4000; // mm from joint
    const joint = d < 5, bevel = Math.min(1, d / 14);
    const broom = n.noise(u * 6, v * 900, 6, 900) * 0.5 + 0.5;
    const blot = n.fbm(u * 7 + id, v * 7, 4, 7, 7) * 0.5 + 0.5;
    const pore = n.noise(u * 520, v * 520, 520, 520) > 0.74 ? 1 : 0;
    const crack = Math.abs(n.fbm(u * 4 + 3, v * 4 + id * 0.3, 4, 4, 4)) < 0.006 && d > 120 ? 1 : 0;
    const tone = [0.97, 1.03, 1.0, 0.94][id];
    let c = (152 + blot * 22 + broom * 6 - pore * 26 - crack * 22) * tone; if (joint) c = 46;
    return [c, c * 0.975, c * 0.93, joint ? 0 : 0.35 + bevel * 0.35 + broom * 0.05 - pore * 0.2 - crack * 0.25, joint ? 0.95 : 0.8 + pore * 0.1 - blot * 0.06, 0];
  }, { normalStrength: 2.2 });
}
// Footpath: Pakistani "tuff tile" pavers (0.3 m), grey with a red border course pattern, worn and dusty.
function tuffTex() {
  const n = makeNoise2(131);
  return genPBR('tuffTiles', 512, (u, v) => {
    const k = 8; const tu = Math.floor(u * k), tv = Math.floor(v * k); const fu = (u * k) % 1, fv = (v * k) % 1;
    const d = Math.min(fu, 1 - fu, fv, 1 - fv) * 300; const joint = d < 4, bevel = Math.min(1, d / 18);
    const red = (tu + tv) % 4 === 0;
    const dust = n.fbm(u * 5, v * 5, 4, 5, 5) * 0.5 + 0.5; const sp = n.noise(u * 300, v * 300, 300, 300);
    const base = red ? [150, 86, 70] : [150, 148, 140];
    const t = 0.88 + (((tu * 31 + tv * 17) % 11) / 11) * 0.2 + sp * 0.04;
    const c = joint ? [70, 66, 60] : base.map((x, i) => x * t * (0.92 + dust * 0.14) + (i === 2 ? 0 : dust * 10));
    return [c[0], c[1], c[2], joint ? 0 : 0.4 + bevel * 0.5 + sp * 0.04, joint ? 0.95 : 0.78 + dust * 0.12, 0];
  }, { normalStrength: 2.4 });
}
// Decal atlas 2 x 2: oil blotch, asphalt patch, wheel-path polish, crack web. RGB = tint, A = coverage;
// a matching roughness atlas makes oil glossy and patches dull.
function decalAtlas() {
  const S = 512, H = S / 2; const n = makeNoise2(141);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const ca = mk(), cr = mk(); const ga = ca.getContext('2d'), gr = cr.getContext('2d');
  const ia = ga.createImageData(S, S), ir = gr.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cell = (x >= H ? 1 : 0) + (y >= H ? 2 : 0); const u = (x % H) / H, v = (y % H) / H; const j = (y * S + x) * 4;
    let a = 0, r = 0.5, cv = 30;
    const f = n.fbm(u * 6 + cell * 3, v * 6, 4, 6, 6);
    if (cell === 0) { const d = Math.hypot(u - 0.5, v - 0.5) * 2 + f * 0.45; a = Math.max(0, Math.min(1, (1 - d) * 2.2)) * (0.75 + 0.25 * Math.sin(d * 18)); cv = 12; r = 0.18; }
    else if (cell === 1) { const e = Math.min(u, 1 - u, v, 1 - v) + f * 0.05; a = e > 0.02 ? 0.9 : e > 0 ? 0.6 : 0; cv = 34 + f * 10; r = 0.95; if (e > 0.02 && e < 0.045) { cv = 20; r = 0.5; } }
    else if (cell === 2) { const d = Math.abs(v - 0.5) * 2; a = Math.max(0, 1 - d * d) * (0.55 + f * 0.4); cv = 24; r = 0.5; }
    else { const k = Math.abs(n.fbm(u * 3, v * 3, 4, 3, 3)); const k2 = Math.abs(n.fbm(u * 5 + 9, v * 5, 3, 5, 5)); const w = Math.min(k, k2 * 1.3); const ed = Math.min(u, 1 - u, v, 1 - v) * 6; a = (w < 0.01 ? 0.6 : w < 0.018 ? 0.2 : 0) * Math.min(1, ed); cv = 14; r = 0.9; }
    ia.data[j] = ia.data[j + 1] = cv; ia.data[j + 2] = cv * 1.05; ia.data[j + 3] = Math.max(0, Math.min(255, a * 255));
    ir.data[j] = 255; ir.data[j + 1] = r * 255; ir.data[j + 2] = 0; ir.data[j + 3] = 255;
  }
  ga.putImageData(ia, 0, 0); gr.putImageData(ir, 0, 0);
  const map = canvasTexture(ca); const rough = canvasTexture(cr, { srgb: false });
  for (const t of [map, rough]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return { map, rough };
}
const CELL = { oil: [0, 0.5, 0.5, 1], patch: [0.5, 0.5, 1, 1], wear: [0, 0, 0.5, 0.5], crack: [0.5, 0, 1, 0.5] }; // uv rects (v up)
// Trench-drain grating: steel bars over a dark slot (u along the channel).
function gratingTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#8d9296'; g.fillRect(0, 0, 256, 7); g.fillRect(0, 57, 256, 7);
  for (let x = 0; x < 256; x += 12) { g.fillStyle = '#7a7f84'; g.fillRect(x, 7, 5, 50); g.fillStyle = '#a3a8ac'; g.fillRect(x, 7, 1, 50); }
  const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function installGround(ctx) {
  const M = materials();
  const rng = ctx.rng('ground');
  const grp = new THREE.Group(); grp.name = 'ground'; ctx.scene.add(grp);
  const R = ROAD, S = R.south, Nc = R.north, FS = R.footSouth, FN = R.footNorth, MD = R.median;
  const XA = R.x0, XB = R.x1;
  const zebra = ZEBRAS.find((z) => z.id === 'z-mid');
  const gateAp = [GATES.out, GATES.in].map((g) => ({ x0: g.x0 - 4, x1: g.x1 + 4, g }));

  // ---------- base: dusty compacted earth around the plot, lawn inside the plot and on the median
  const dust = std({ ...(() => { const t = M.soil; return { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap }; })(), color: 0xc9b79c, roughness: 1 });
  dust.name = 'district-earth';
  // no earth under the carriageways and footpaths: nothing to z-fight with at grazing angles
  grp.add(mesh(mergeGeometries([rectGeo(XA, -230, XB, FN.z0, -0.03, 4, 16), rectGeo(XA, FS.z1, XB, 230, -0.03, 4, 16)]), dust, { name: 'earth' }));
  const lawnG = [rectGeo(SITE.x0, SITE.z0, SITE.x1, SITE.z1, -0.02, 3), rectGeo(XA, MD.z0 + 0.25, XB, MD.z1 - 0.25, 0.2, 3)];
  grp.add(mesh(mergeGeometries(lawnG), M.lawnSoil, { name: 'lawn' }));

  // ---------- site paving (pavers) and the concrete apron (canopies + island approaches + gates)
  const paved = pavedRects().map((r) => rectGeo(r.x0, r.z0, r.x1, r.z1, 0.0, 2.4));
  paved.push(rectGeo(SITE.x0, SITE.z0, SITE.x1, SITE.z0 + 0.01, 0, 2.4));
  grp.add(mesh(mergeGeometries(paved), M.pavers, { name: 'pavers' }));
  const slab = slabTex();
  const slabMat = std({ map: slab.map, normalMap: slab.normalMap, roughnessMap: slab.roughnessMap, roughness: 1, color: 0xd9cfbf, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  slabMat.name = 'forecourt-concrete';
  const C = ZONES.canopy, apron = [];
  apron.push([C.x0 - 3, C.z0 - 1, C.x1 + 3, C.z1 + 0.5]);                                     // main canopy incl. island approaches
  apron.push([ZONES.moto.x0 - 1, ZONES.moto.z0, ZONES.moto.x1 + 1, ZONES.moto.z1]);
  apron.push([ZONES.shaheenCanopy.x0 - 1, ZONES.shaheenCanopy.z0, ZONES.shaheenCanopy.x1 + 1, ZONES.shaheenCanopy.z1]);
  apron.push([ZONES.tankerBay.x0 - 2, ZONES.tankerBay.z0, ZONES.tankerBay.x1 + 2, ZONES.tankerBay.z1 + 0.4]);
  for (const g of [GATES.in, GATES.out]) apron.push([g.x0 - 2, SITE.z0, g.x1 + 2, SITE.z0 + 4]);
  grp.add(mesh(mergeGeometries(apron.map(([a, b, c, d]) => rectGeo(a, b, c, d, 0.002, 8))), slabMat, { name: 'apron-concrete' }));

  // ---------- carriageways + gate crossings (asphalt)
  const roadGeo = [rectGeo(XA, S.z0, XB, S.z1, -0.005, 6, 26), rectGeo(XA, Nc.z0, XB, Nc.z1, -0.005, 6, 26)]; // split: long thin quads lose depth precision near the camera
  for (const a of gateAp) roadGeo.push(rectGeo(a.x0, FS.z0, a.x1, FS.z1 + 0.02, 0.0, 6));
  roadGeo.push(rectGeo(zebra.x0 - 0.5, MD.z0, zebra.x1 + 0.5, MD.z1, -0.004, 6)); // median refuge at road level
  grp.add(mesh(mergeGeometries(roadGeo), M.asphalt, { name: 'road' }));

  // ---------- footpaths (tuff tiles) and kerbs (vertex coloured: grey, or black/yellow where it matters)
  const tt = tuffTex();
  const tileMat = std({ map: tt.map, normalMap: tt.normalMap, roughnessMap: tt.roughnessMap, roughness: 1, color: 0xffffff }); tileMat.name = 'footpath-tiles';
  const foot = [];
  const KH = 0.18, KW = 0.28; // kerb height above road, kerb width
  const southSegs = []; { let x = XA; for (const a of gateAp) { southSegs.push([x, a.x0]); x = a.x1; } southSegs.push([x, XB]); }
  for (const [a, b] of southSegs) foot.push(boxGeo(a, 0, FS.z0 + KW, b, 0.15, FS.z1, 2.4));
  foot.push(boxGeo(XA, 0, FN.z0, XB, 0.15, FN.z1 - KW, 2.4));
  // ramps at the zebra (dropped kerbs)
  grp.add(mesh(mergeGeometries(foot), tileMat, { name: 'footpaths' }));
  const kerbMat = std({ map: M.kerb.map, normalMap: M.kerb.normalMap, roughnessMap: M.kerb.roughnessMap, roughness: 1, vertexColors: true }); kerbMat.name = 'kerbs';
  const kb = builder({ uv: true });
  const GREY = col(0xcfccc4), BLK = col(0x1d1d1f), YEL = col(0xe2b62a);
  const painted = (x) => gateAp.some((a) => x > a.x0 - 10 && x < a.x1 + 10) || (x > zebra.x0 - 9 && x < zebra.x1 + 9) || Math.abs(x - XA) < 6 || Math.abs(x - XB) < 6;
  const kerbRun = (x0, x1, z0, z1, h, forcePaint = false) => {
    for (let x = x0; x < x1 - 0.01; x += 1) { const e = Math.min(x1, x + 1); const pnt = forcePaint || painted((x + e) / 2); const k = Math.floor(x - XA);
      kb.box(x + 0.006, -0.02, z0, e - 0.006, h, z1, pnt ? (k % 2 ? YEL : BLK) : GREY); }
  };
  for (const [a, b] of southSegs) kerbRun(a, b, FS.z0, FS.z0 + KW, KH);
  for (const a of gateAp) { kerbRun(a.x0 - 0.3, a.x0, FS.z0, FS.z1, KH, true); kerbRun(a.x1, a.x1 + 0.3, FS.z0, FS.z1, KH, true); }
  kerbRun(XA, zebra.x0 - 0.5, FN.z1 - KW, FN.z1, KH); kerbRun(zebra.x1 + 0.5, XB, FN.z1 - KW, FN.z1, KH);
  kerbRun(zebra.x0 - 0.5, zebra.x1 + 0.5, FN.z1 - KW, FN.z1, 0.03, true);
  // median: two kerb lines (black/yellow along its whole length — the Hyderabad standard), broken at the zebra refuge
  for (const [a, b] of [[XA, zebra.x0 - 0.5], [zebra.x1 + 0.5, XB]]) { kerbRun(a, b, MD.z0, MD.z0 + 0.25, 0.22, true); kerbRun(a, b, MD.z1 - 0.25, MD.z1, 0.22, true); }
  for (const x of [zebra.x0 - 0.75, zebra.x1 + 0.5]) kb.box(x, -0.02, MD.z0, x + 0.25, 0.22, MD.z1, YEL); // median noses
  // footpath back edging (plot side) and drop-kerb plates at the zebra
  for (const [a, b] of southSegs) kb.box(a, 0, FS.z1 - 0.12, b, 0.17, FS.z1, GREY);
  grp.add(mesh(kb.geometry(), kerbMat, { name: 'kerbs', cast: false }));

  // ---------- paint (one mesh): road markings + site markings
  const paintMat = std({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); paintMat.name = 'paint';
  const pb = builder();
  const W = col(0xeeece4), Y = col(0xe8bd2a), BLU = col(0x1d5fb8), GRN = col(0x1f9a52), PNK = col(0xe0508a), RED = col(0xb8241e), DARK = col(0x2a2b2d), IRON = col(0x3a3b3d);
  const y0 = 0.004;
  const lineX = (x0, x1, z, w, c, dash = 0, gap = 0, y = y0) => { if (!dash) { pb.rect(x0, z - w / 2, x1, z + w / 2, c, y); return; } for (let x = x0; x < x1; x += dash + gap) pb.rect(x, z - w / 2, Math.min(x1, x + dash), z + w / 2, c, y); };
  const lineZ = (z0, z1, x, w, c, y = y0) => pb.rect(x - w / 2, z0, x + w / 2, z1, c, y);
  const skipX = (fn) => (x0, x1, ...r) => { // draw except across the zebra and gate aprons (handled separately)
    const cuts = [[zebra.x0 - 3, zebra.x1 + 3]]; let a = x0;
    for (const [c0, c1] of cuts.sort((p, q) => p[0] - q[0])) { if (c1 < a || c0 > x1) continue; if (c0 > a) fn(a, c0, ...r); a = Math.max(a, c1); }
    if (a < x1) fn(a, x1, ...r);
  };
  for (const cw of [S, Nc]) {
    const kerbSide = cw === S ? cw.z1 : cw.z0, medSide = cw === S ? cw.z0 : cw.z1, inw = cw === S ? -1 : 1;
    // lane dividers 3 m dash / 6 m gap
    for (let k = 1; k < 3; k++) skipX(lineX)(XA, XB, cw.z0 + k * (cw.z1 - cw.z0) / 3, 0.12, W, 3, 6);
    // kerb-side edge line (dashed across the gate aprons so the turn-in is clear), median-side yellow
    const ez = kerbSide + inw * 0.3; let x = XA;
    if (cw === S) { for (const a of gateAp) { skipX(lineX)(x, a.x0 - 6, ez, 0.15, W); lineX(a.x0 - 6, a.x1 + 6, ez, 0.15, W, 1, 1); x = a.x1 + 6; } skipX(lineX)(x, XB, ez, 0.15, W); }
    else skipX(lineX)(XA, XB, ez, 0.15, W);
    skipX(lineX)(XA, XB, medSide - inw * 0.3, 0.15, Y);
  }
  // zebra: stripes across both carriageways, give-way lines 2 m before it on each approach, tactile at the kerbs
  for (const cw of [S, Nc]) {
    for (let z = cw.z0 + 0.35; z < cw.z1 - 0.6; z += 1.0) pb.rect(zebra.x0, z, zebra.x1, z + 0.5, W, y0 + 0.001);
    const up = cw === S ? zebra.x1 + 2 : zebra.x0 - 2; // approach side (WB comes from +x, EB from -x)
    for (let z = cw.z0 + 0.2; z < cw.z1 - 0.2; z += 0.9) pb.rect(up - 0.15, z, up + 0.15, z + 0.55, W);
    // zig-zag lines on the kerb side for 10 m both sides
    const kz = cw === S ? cw.z1 - 0.3 : cw.z0 + 0.3;
    for (const dir of [-1, 1]) { const xs = dir < 0 ? zebra.x0 - 1 : zebra.x1 + 1; for (let i = 0; i < 6; i++) { const xa = xs + dir * i * 1.8, xb = xa + dir * 1.8, za = kz + (i % 2 ? 0.25 : -0.25) * (cw === S ? 1 : -1), zb2 = kz + (i % 2 ? -0.25 : 0.25) * (cw === S ? 1 : -1); pb.quad((xa + xb) / 2, (za + zb2) / 2, Math.hypot(xb - xa, zb2 - za), 0.12, Math.atan2(zb2 - za, xb - xa), W); } }
  }
  for (const [z0, z1] of [[FS.z0 + 0.3, FS.z0 + 1.2], [FN.z1 - 1.2, FN.z1 - 0.3], [MD.z0 + 0.3, MD.z0 + 1.0], [MD.z1 - 1.0, MD.z1 - 0.3]]) {
    const yT = z0 < MD.z1 && z0 > MD.z0 - 1 ? 0.004 : 0.152;
    for (let x = zebra.x0; x < zebra.x1 - 0.1; x += 0.3) for (let z = z0; z < z1 - 0.1; z += 0.3) pb.rect(x + 0.03, z + 0.03, x + 0.27, z + 0.27, col(0xd9a520), yT);
  }
  // turn arrows on the kerb lane before IN, "left only" at the gate mouth; road manholes and gully grates
  const arrowPts = (len, head = 1.2, w = 0.15, hw = 0.5) => [[-len / 2, -w], [len / 2 - head, -w], [len / 2 - head, -hw], [len / 2, 0], [len / 2 - head, hw], [len / 2 - head, w], [-len / 2, w]];
  const arrow = (x, z, rot, len, c, y = y0, sc = 1) => { const pts = arrowPts(len, 1.2 * sc, 0.15 * sc, 0.5 * sc).map(([u, v]) => [x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot)]);
    // split into the shaft (quad) and the head (triangle) so each part is convex
    pb.poly([pts[0], pts[1], pts[5], pts[6]], c, y); pb.poly([pts[2], pts[3], pts[4]], c, y); };
  const W_ = Math.PI; // heading west
  for (const xx of [GATES.in.x1 + 30, GATES.in.x1 + 14]) arrow(xx, S.lanes[0], W_, 5, W);
  for (const xx of [-40, 0, 40, 120, -120, 200, -200]) { arrow(xx + 20, S.lanes[1], W_, 5, W); arrow(xx - 20, Nc.lanes[1], 0, 5, W); }
  const disc = (x, z, r, c, y) => { const n = 14, pts = []; for (let i = 0; i < n; i++) pts.push([x + Math.cos(i / n * 6.283) * r, z + Math.sin(i / n * 6.283) * r]); pb.poly(pts, c, y); };
  for (let x = XA + 18; x < XB - 10; x += 37 + rng() * 20) { if (x > zebra.x0 - 4 && x < zebra.x1 + 4) continue; const cw = rng() < 0.5 ? S : Nc; disc(x, cw.lanes[Math.floor(rng() * 3)] + (rng() - 0.5) * 1.2, 0.33, IRON, 0.003); }
  for (const cw of [S, Nc]) { const gz = cw === S ? cw.z1 - 0.32 : cw.z0 + 0.32; for (let x = XA + 9; x < XB; x += 24) { if (gateAp.some((a) => x > a.x0 - 1 && x < a.x1 + 1) || (x > zebra.x0 - 2 && x < zebra.x1 + 2)) continue; pb.rect(x - 0.45, gz - 0.2, x + 0.45, gz + 0.2, DARK, 0.003); for (let k = 0; k < 6; k++) pb.rect(x - 0.42 + k * 0.15, gz - 0.17, x - 0.36 + k * 0.15, gz + 0.17, IRON, 0.0035); } }

  // ---- site: frontage lane, island lanes, approaches, service lane, parking
  const ys = 0.0045;
  const ISX0 = Math.min(...ISLANDS.map((i) => i.x0)), ISX1 = Math.max(...ISLANDS.map((i) => i.x1));
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    // island-nose chevrons (yellow/black) at both ends
    for (const [xe, dir] of [[isl.x1, 1], [isl.x0, -1]]) {
      pb.rect(Math.min(xe, xe + dir * 2.6), isl.z - 0.8, Math.max(xe, xe + dir * 2.6), isl.z + 0.8, col(0x1d1d1f), ys);
      for (let k = 0; k < 4; k++) { const xa = xe + dir * (0.25 + k * 0.6); pb.poly([[xa, isl.z - 0.8], [xa + dir * 0.3, isl.z - 0.8], [xa + dir * 0.3 + dir * 0.8, isl.z], [xa + dir * 0.8, isl.z]], Y, ys + 0.0003); pb.poly([[xa + dir * 0.8, isl.z], [xa + dir * 0.3 + dir * 0.8, isl.z], [xa + dir * 0.3, isl.z + 0.8], [xa, isl.z + 0.8]], Y, ys + 0.0003); }
    }
    // lane arrows (west) entering and leaving each lane; pump stop bars; lane-separating lines
    for (const side of [-1, 1]) { const lz = laneZ(isl.z, side); arrow(ISX1 + 7, lz, W_, 4.2, W, ys); arrow(ISX0 - 6, lz, W_, 4.2, W, ys); }
    if (i < ISLANDS.length - 1) lineX(C.x0 + 1, C.x1 - 1, (isl.z + ISLANDS[i + 1].z) / 2, 0.12, W, 2, 2, ys);
  }
  lineX(C.x0 + 1, C.x1 - 1, laneZ(ISLANDS[0].z, -1) - 1.55, 0.12, W, 0, 0, ys);
  lineX(C.x0 + 1, C.x1 - 1, laneZ(ISLANDS.at(-1).z, 1) + 1.55, 0.12, W, 0, 0, ys);
  // frontage lane: arrows and edge lines; OUT give-way (double dashed) and "slow" bars at IN
  for (const xx of [GATES.in.x0 - 8, 10, -14, GATES.out.x1 + 8]) arrow(xx, LANES.frontage, W_, 4.5, W, ys);
  lineX(GATES.out.x0 - 1, GATES.out.x1 + 1, SITE.z0 + 0.5, 0.2, W, 0.6, 0.4, ys); lineX(GATES.out.x0 - 1, GATES.out.x1 + 1, SITE.z0 + 0.85, 0.2, W, 0.6, 0.4, ys);
  for (let k = 0; k < 4; k++) lineX(GATES.in.x0 + 1, GATES.in.x1 - 1, SITE.z0 + 2 + k * 0.6, 0.25, Y, 0, 0, ys);
  // service lane, east corridor, moto and Shaheen lanes
  for (const xx of [12, -4]) arrow(xx, LANES.service, W_, 4, W, ys);
  arrow(EAST.south, -20, Math.PI / 2, 4, W, ys); arrow(EAST.northFwd, -20, -Math.PI / 2, 4, W, ys); lineZ(ZONES.shaheen.z0 + 4, ZONES.shaheen.z1 - 1, (EAST.south + EAST.northFwd) / 2, 0.12, Y, ys);
  arrow(EAST.driveThru, 6, Math.PI / 2, 4, W, ys); arrow(EAST.north, 6, -Math.PI / 2, 4, W, ys); lineZ(LANES.service + 3, ZONES.building.z1, (EAST.driveThru + EAST.north) / 2, 0.12, Y, ys);
  const mz = MOTO_ISLAND.z + 1.5; arrow(ZONES.moto.x1 + 1.5, mz, W_, 2.6, W, ys, 0.7); lineX(MOTO_ISLAND.x0 - 1, MOTO_ISLAND.x1 + 1, mz + 1.1, 0.1, W, 1, 1, ys);
  const sz = SHAHEEN_ISLAND.z + 2.3; arrow(SHAHEEN_ISLAND.x1 + 1, sz, W_, 3.6, PNK, ys); lineX(SHAHEEN_ISLAND.x0 - 1, SHAHEEN_ISLAND.x1 + 1, sz + 1.55, 0.15, PNK, 0, 0, ys);
  // tanker bay: hazard-yellow keep-clear box with hatching (+ the fill-point standing area)
  const tb = ZONES.tankerBay;
  for (const [a, b, c2, d] of [[tb.x0, tb.z0, tb.x1, tb.z0 + 0.15], [tb.x0, tb.z1 - 0.15, tb.x1, tb.z1], [tb.x0, tb.z0, tb.x0 + 0.15, tb.z1], [tb.x1 - 0.15, tb.z0, tb.x1, tb.z1]]) pb.rect(a, b, c2, d, Y, ys);
  for (let x = tb.x0 + 0.6; x < tb.x1 - 0.8; x += 1.6) pb.quad(x + 0.4, (tb.z0 + tb.z1) / 2, (tb.z1 - tb.z0 - 0.6) * 1.15, 0.3, Math.PI / 2 - 0.5, Y, ys);
  // parking: drive-through bays with T-ends, accessible (blue) and EV (green) fills, arrows on both aisles
  for (const b of PARK.bays) {
    const x0 = b.x - PARK.bayW / 2, x1 = b.x + PARK.bayW / 2;
    if (b.kind !== 'car') { pb.rect(x0 + 0.1, PARK.bayZ0 + 0.1, x1 - 0.1, PARK.bayZ1 - 0.1, b.kind === 'ev' ? GRN : BLU, ys); disc(b.x, (PARK.bayZ0 + PARK.bayZ1) / 2, 0.55, W, ys + 0.0003); }
    lineZ(PARK.bayZ0, PARK.bayZ1, x0, 0.1, W, ys + 0.0005);
  }
  lineZ(PARK.bayZ0, PARK.bayZ1, PARK.bays.at(-1).x + PARK.bayW / 2, 0.1, W, ys + 0.0005);
  for (const xx of [-30, 0]) { arrow(xx, PARK.aisleZ, W_, 3.6, W, ys); arrow(xx + 12, PARK.backZ, 0, 3.6, W, ys); }
  const paint = mesh(pb.geometry(), paintMat, { name: 'markings' }); grp.add(paint);

  // ---------- decals: wheel-path polish, patches, cracks, oil drips (road + forecourt), oil stains under pumps
  const dA = decalAtlas();
  const decalMat = new THREE.MeshStandardMaterial({ map: dA.map, roughnessMap: dA.rough, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  decalMat.name = 'ground-decals';
  const db = builder({ uv: true }); const WH = [1, 1, 1];
  const dq = (x, z, L, Wd, rot, cell, y = 0.005, k = 1) => db.quad(x, z, L, Wd, rot, [k, k, k], y, CELL[cell]);
  for (const cw of [S, Nc]) for (const lz of cw.lanes) {
    for (let x = XA + 4; x < XB - 30; x += 30 + rng() * 25) { const L = 18 + rng() * 30; for (const o of [-0.85, 0.85]) dq(x + L / 2, lz + o, L, 0.75, 0, 'wear', 0.0045, 0.9); }
    for (let x = XA + rng() * 20; x < XB; x += 9 + rng() * 14) dq(x, lz + (rng() - 0.5) * 0.4, 0.7 + rng() * 0.9, 0.5 + rng() * 0.6, rng() * 6, 'oil', 0.0052, 1);
  }
  for (let i = 0; i < 70; i++) { const cw = rng() < 0.5 ? S : Nc; const x = XA + 8 + rng() * (XB - XA - 16); if (x > zebra.x0 - 3 && x < zebra.x1 + 3) continue; const z = cw.z0 + 0.8 + rng() * (cw.z1 - cw.z0 - 1.6);
    if (rng() < 0.55) dq(x, z, 1.2 + rng() * 3, 0.9 + rng() * 2.4, (rng() - 0.5) * 0.08, 'patch', 0.0048, 1); else dq(x, z, 2 + rng() * 3, 2 + rng() * 3, rng() * 6, 'crack', 0.0049, 1); }
  // stop-line drips: heavier staining before the zebra and at the gate mouths
  for (let i = 0; i < 26; i++) { const x = zebra.x1 + 3 + rng() * 14; dq(x, S.lanes[Math.floor(rng() * 3)] + (rng() - 0.5) * 0.5, 0.6 + rng() * 0.8, 0.5 + rng() * 0.6, rng() * 6, 'oil', 0.0052); }
  for (const g of [GATES.in, GATES.out]) for (let i = 0; i < 6; i++) dq(g.x0 + rng() * (g.x1 - g.x0), FS.z0 + rng() * 3, 0.6 + rng() * 0.8, 0.5 + rng() * 0.5, rng() * 6, 'oil', 0.0052);
  // forecourt: oil under each fuelling point (engine area just ahead of the filler), drips along the island lanes
  for (const p of POINTS) {
    const moto = p.kind === 'moto'; const n = moto ? 2 : 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) dq(p.x - (moto ? 0.3 : 1.4) + (rng() - 0.5) * 2.2, p.z + (rng() - 0.5) * 0.9, (moto ? 0.35 : 0.6) + rng() * 0.9, (moto ? 0.3 : 0.5) + rng() * 0.7, rng() * 6, 'oil', 0.0055, 0.9 + rng() * 0.2);
    dq(p.x + 0.4, p.z, 3.4, 1.4, 0, 'wear', 0.005, 1);
  }
  for (const isl of ISLANDS) for (const side of [-1, 1]) { const lz = laneZ(isl.z, side); for (let x = C.x0 + 2; x < C.x1 - 2; x += 2.5 + rng() * 3) dq(x, lz + (rng() - 0.5) * 0.8, 0.3 + rng() * 0.5, 0.3 + rng() * 0.4, rng() * 6, 'oil', 0.0053, 1); }
  for (let x = SITE.x0 + 4; x < SITE.x1 - 4; x += 3 + rng() * 5) dq(x, LANES.frontage + (rng() - 0.5) * 1.0, 0.4 + rng() * 0.6, 0.3 + rng() * 0.5, rng() * 6, 'oil', 0.0053);
  for (let x = ZONES.tankerBay.x0; x < EAST.south; x += 3 + rng() * 5) dq(x, LANES.service + (rng() - 0.5) * 1.0, 0.4 + rng() * 0.7, 0.3 + rng() * 0.5, rng() * 6, 'oil', 0.0053);
  for (const b of PARK.bays) if (rng() < 0.6) dq(b.x + (rng() - 0.5) * 0.4, b.z + 0.6 + (rng() - 0.5), 0.5 + rng() * 0.7, 0.4 + rng() * 0.5, rng() * 6, 'oil', 0.0053);
  for (let i = 0; i < 9; i++) { const x = C.x0 + rng() * (C.x1 - C.x0), z = C.z0 + rng() * (C.z1 - C.z0); dq(x, z, 1.2 + rng() * 1.5, 1.2 + rng() * 1.5, rng() * 6, 'crack', 0.0049, 1); }
  void WH;
  const decals = mesh(db.geometry(), decalMat, { name: 'ground-decals' }); decals.renderOrder = 1; grp.add(decals);

  // ---------- trench drains with steel gratings: canopy perimeters, across both gates, the tanker bay
  const grate = gratingTex();
  const drainMat = std({ map: grate, color: 0xffffff, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); drainMat.name = 'trench-drains';
  const dr = builder({ uv: true }); const drain = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); dr.quad((x0 + x1) / 2, (z0 + z1) / 2, L, 0.3, Math.atan2(z1 - z0, x1 - x0), [1, 1, 1], 0.0058, [0, 0, L / 1.0, 1]); };
  drain(C.x0 - 1, C.z0 - 0.6, C.x1 + 1, C.z0 - 0.6); drain(C.x0 - 1, C.z1 + 0.35, C.x1 + 1, C.z1 + 0.35);
  drain(ZONES.moto.x0 - 0.6, ZONES.moto.z0 + 0.3, ZONES.moto.x0 - 0.6, ZONES.moto.z1 - 0.3);
  drain(ZONES.shaheenCanopy.x0, ZONES.shaheenCanopy.z0 - 0.4, ZONES.shaheenCanopy.x1, ZONES.shaheenCanopy.z0 - 0.4);
  for (const g of [GATES.in, GATES.out]) drain(g.x0 - 1.5, SITE.z0 + 1.3, g.x1 + 1.5, SITE.z0 + 1.3);
  drain(ZONES.tankerBay.x0, ZONES.tankerBay.z0 - 0.3, ZONES.tankerBay.x1, ZONES.tankerBay.z0 - 0.3);
  const drains = mesh(dr.geometry(), drainMat, { name: 'trench-drains' }); drains.renderOrder = 2; grp.add(drains);

  // ---------- in-ground green LED lane dots along the routes; per-lane pulse when a gate recommends a lane
  const dotGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.012, 10);
  const dotMat = new THREE.MeshStandardMaterial({ color: 0x0a2a14, emissive: 0xffffff, emissiveIntensity: 2, roughness: 0.3 });
  const dots = []; const groups = {};
  const lane = (id, pts, step = 1.6) => { const g = groups[id] || (groups[id] = []); for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const L = Math.hypot(bx - ax, bz - az); for (let s = 0; s < L; s += step) { g.push(dots.length); dots.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]); } } };
  lane('frontage', [[GATES.in.x, SITE.z0 + 0.5], [GATES.in.x - 2, LANES.frontage + 1.6], [GATES.out.x + 2, LANES.frontage + 1.6], [GATES.out.x, SITE.z0 + 0.5]]);
  for (const isl of ISLANDS) for (const side of [-1, 1]) lane(`i${isl.id}${side < 0 ? 'N' : 'S'}`, [[C.x1 - 1, isl.z + side * (ISLAND_W / 2 + 0.18)], [C.x0 + 1, isl.z + side * (ISLAND_W / 2 + 0.18)]], 2.0);
  lane('moto', [[ZONES.moto.x1 + 2, MOTO_ISLAND.z + 0.95], [ZONES.moto.x0, MOTO_ISLAND.z + 0.95]], 1.4);
  lane('shaheen', [[ZONES.shaheenCanopy.x1, SHAHEEN_ISLAND.z + 0.95], [ZONES.shaheenCanopy.x0, SHAHEEN_ISLAND.z + 0.95]], 1.6);
  lane('service', [[EAST.south + 1.4, LANES.service - 1.7], [ZONES.tankerBay.x0, LANES.service - 1.7]], 2.0);
  const dotInst = new THREE.InstancedMesh(dotGeo, dotMat, dots.length);
  const m4 = new THREE.Matrix4(); const base = new THREE.Color(0x22e06b), hot = new THREE.Color(0xa8ffcf), tmpC = new THREE.Color();
  dots.forEach(([x, z], i) => { m4.makeTranslation(x, 0.006, z); dotInst.setMatrixAt(i, m4); dotInst.setColorAt(i, base); });
  dotInst.name = 'led-lane-dots'; grp.add(dotInst);
  const pulses = new Map();
  const pulse = (laneId) => {
    const ids = typeof laneId === 'number' ? [`i${laneId}N`, `i${laneId}S`, 'frontage'] : [String(laneId), 'frontage'];
    for (const id of ids) if (groups[id]) pulses.set(id, 3.5);
  };
  ctx.services.laneDots = { mesh: dotInst, mat: dotMat, count: dots.length, groups, pulse };
  ctx.bus.on('gate:entry', (e) => { if (e?.lane) pulse(e.lane); });
  ctx.addSystem('lane-dots', (dt, t) => {
    dotMat.emissiveIntensity = 0.9 + U.uNight.value * 0.5 + Math.sin(t * 1.2) * 0.08;
    if (!pulses.size) return;
    for (const [id, left] of pulses) {
      const idx = groups[id]; const nl = left - dt;
      for (let k = 0; k < idx.length; k++) { const wave = nl > 0 ? Math.max(0, Math.sin((k * 0.35 - t * 8))) * Math.min(1, nl) : 0; dotInst.setColorAt(idx[k], tmpC.copy(base).lerp(hot, wave)); }
      if (nl <= 0) pulses.delete(id); else pulses.set(id, nl);
    }
    dotInst.instanceColor.needsUpdate = true;
  }, { hz: 15 });

  // ground height: footpaths and the median are raised kerbs; the zebra ramps are flush
  ctx.groundFns.push((x, z) => {
    if (z > FS.z0 + KW && z < FS.z1 && !gateAp.some((a) => x > a.x0 && x < a.x1)) return 0.15;
    if (z > FN.z0 && z < FN.z1 - KW) return 0.15;
    if (z > MD.z0 && z < MD.z1 && !(x > zebra.x0 - 0.5 && x < zebra.x1 + 0.5)) return 0.2;
    return undefined;
  });
  // colliders: buildings handled by owners; site boundary walls except gates & park gate
  ctx.colliders.addBox(SITE.x0 - 1, SITE.z0, SITE.x0, SITE.z1, { tag: 'boundary' });
  ctx.colliders.addBox(SITE.x1, SITE.z0, SITE.x1 + 1, SITE.z1, { tag: 'boundary' });
  ctx.colliders.addBox(SITE.x0, SITE.z1, SITE.x1, SITE.z1 + 1, { tag: 'boundary' });
  void RED; void BLK;
  return { group: grp };
}
