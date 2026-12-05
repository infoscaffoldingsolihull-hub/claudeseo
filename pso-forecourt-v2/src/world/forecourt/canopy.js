// LED COFFER CANOPY (client reference: reference/look/04_client_canopy_led_reference.jpg).
// - A grid of white recessed coffers (tapered shells), each framed by a PSO blue / green / yellow LED ring
//   with a white LED bar. Everything is instanced: shells, rings, bars and solar panels are one draw call each.
// - Dark dendriform "tree" columns branch up into the coffer grid; branch tips land on grid intersections.
// - Stepped outline: the corners are cut back cell by cell, as in the reference.
// - Roof: tilted solar (PV) panels; a green LED strip runs along the whole top border.
// - At night the coffers glow (the shells pick up their ring's colour) and one rect-area light lights the slab below.
//   Gentle 0.1 Hz "breathing" (off with reduced motion or photosensitive-safe mode).
import * as THREE from 'three';
import { materials, std, BRAND, U } from '../../engine/materials.js';
import { mkCanvas, canvasTexture } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { createBatch } from './batch.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
let rectInit = false;

// LED colours (linear-ish, saturated): PSO blue, green, yellow, and a cool white
export const LED = {
  blue: new THREE.Color(0.10, 0.36, 1.0),
  green: new THREE.Color(0.05, 0.95, 0.30),
  yellow: new THREE.Color(1.0, 0.80, 0.10),
  white: new THREE.Color(0.85, 0.93, 1.0),
  pink: new THREE.Color(1.0, 0.22, 0.52),
};

/** Recessed coffer shell: outer rect at y=0 (open, facing down), sloped sides up to an inner panel at y=depth. */
function cofferGeometry(cw, cd, depth) {
  const hw = cw / 2 - 0.03, hd = cd / 2 - 0.03, iw = hw * 0.6, id = hd * 0.6;
  const P = [], E = [];
  const quad = (a, b, c, d, ea, eb, ec, ed) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); E.push(ea, eb, ec, ea, ec, ed); };
  const o = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]];
  const i = [[-iw, depth, -id], [iw, depth, -id], [iw, depth, id], [-iw, depth, id]];
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; quad(o[k], o[k2], i[k2], i[k], 0, 0, 1, 1); }
  quad(i[0], i[1], i[2], i[3], 1, 1, 1, 1);
  // a narrow flat lip around the bottom (the grid "rib") so adjacent coffers read as a lattice
  const l = 0.03, lw = hw + l, ld = hd + l;
  quad([-lw, 0, -ld], [lw, 0, -ld], [hw, 0, -hd], [-hw, 0, -hd], 0, 0, 0, 0);
  quad([lw, 0, -ld], [lw, 0, ld], [hw, 0, hd], [hw, 0, -hd], 0, 0, 0, 0);
  quad([lw, 0, ld], [-lw, 0, ld], [-hw, 0, hd], [hw, 0, hd], 0, 0, 0, 0);
  quad([-lw, 0, ld], [-lw, 0, -ld], [-hw, 0, -hd], [-hw, 0, hd], 0, 0, 0, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1));
  g.computeVertexNormals();
  return { g, iw, id };
}

/** Thin rectangular LED frame (4 strips) just below the inner panel, facing down. */
function ringGeometry(iw, id, y, w = 0.14) {
  const parts = [];
  const strip = (sx, sz, x, z) => { const b = new THREE.BoxGeometry(sx, 0.025, sz); b.translate(x, y, z); parts.push(b); };
  strip(iw * 2 + w, w, 0, -id); strip(iw * 2 + w, w, 0, id); strip(w, id * 2 - w, -iw, 0); strip(w, id * 2 - w, iw, 0);
  return mergeGeoms(parts);
}
function mergeGeoms(list) {
  // tiny merge (positions + normals only) to avoid importing BufferGeometryUtils here
  let n = 0; for (const g of list) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

/** Solar cell texture: dark blue monocrystalline cells, silver busbars, aluminium frame. */
function pvTexture() {
  const W = 128, H = 208, c = mkCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#8d949b'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0a1426'; g.fillRect(2, 2, W - 4, H - 4);
  const cols = 6, rows = 10, cw = (W - 4) / cols, ch = (H - 4) / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = 2 + i * cw, y = 2 + j * ch;
    const grd = g.createLinearGradient(x, y, x + cw, y + ch); grd.addColorStop(0, '#16305a'); grd.addColorStop(1, '#0b1730');
    g.fillStyle = grd; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
    g.fillStyle = 'rgba(150,165,185,0.35)'; g.fillRect(x + cw * 0.33, y + 1, 0.8, ch - 2); g.fillRect(x + cw * 0.66, y + 1, 0.8, ch - 2);
  }
  return canvasTexture(c, { srgb: true });
}

/** Street-face sign: PSO roundel + name on white. */
function signTexture(text) {
  const c = mkCanvas(1024, 192), g = c.getContext('2d');
  g.fillStyle = '#f6f8f8'; g.fillRect(0, 0, 1024, 192);
  g.fillStyle = BRAND.psoBlue; g.fillRect(0, 150, 1024, 22); g.fillStyle = BRAND.psoGreen; g.fillRect(0, 172, 1024, 20);
  drawLogo(g, 'roundel', 24, 14, 128, 128);
  g.fillStyle = BRAND.psoBlue; g.font = '800 92px Inter, Arial'; g.textBaseline = 'middle'; g.fillText(text, 176, 80);
  return canvasTexture(c, { srgb: true });
}

/**
 * Build a canopy over rect r = {x0,x1,z0,z1,soffit,roof}. trees: [{x,z}] column positions.
 * opts: name, fasciaText, branchSpread (reach multiplier), lights (rect-area light), solar (default true),
 *       ledBorder (default true), ledPalette ('pso' | 'shaheen' | 'white'), cell (target coffer size, m), stepCut (corner cells).
 */
export function buildCanopy(ctx, parent, r, trees, opts = {}) {
  const { name = 'canopy', fasciaText = 'PSO', branchSpread = 1, lights = true, solar = true, ledBorder = true, ledPalette = 'pso', cell = 2.5 } = opts;
  const M = materials();
  const rng = ctx.rng('canopy-' + name);
  const grp = new THREE.Group(); grp.name = name; parent.add(grp);
  const W = r.x1 - r.x0, D = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const roof = r.roof ?? r.soffit + 1.2, roofT = roof - r.soffit;
  const nx = Math.max(2, Math.round(W / cell)), nz = Math.max(2, Math.round(D / cell)), cw = W / nx, cd = D / nz;
  const depth = Math.min(0.62, roofT * 0.55);
  const stepCut = opts.stepCut ?? (nx >= 10 && nz >= 8 ? 2 : nx >= 5 ? 1 : 0);
  // which cells exist (stepped corners)
  const has = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && Math.min(i, nx - 1 - i) + Math.min(j, nz - 1 - j) >= stepCut;
  const cells = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (has(i, j)) cells.push({ i, j, x: r.x0 + (i + 0.5) * cw, z: r.z0 + (j + 0.5) * cd });

  // ---------------- materials
  const shellMat = std({ color: 0xdfe4e7, roughness: 0.38, metalness: 0.02, physical: true, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  shellMat.name = 'cofferShell'; shellMat.side = THREE.DoubleSide;
  shellMat.emissive = new THREE.Color(1, 1, 1);
  const uGlow = { value: 0.3 };
  shellMat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = uGlow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEdge;\nattribute vec3 aGlow;\nvarying float vEdge;\nvarying vec3 vGlowC;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = aEdge; vGlowC = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;\nvarying float vEdge;\nvarying vec3 vGlowC;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float e2 = vEdge * vEdge; float e8 = e2 * e2 * e2 * e2; totalEmissiveRadiance = vGlowC * (0.015 + e8) * uGlow;');
  };
  shellMat.customProgramCacheKey = () => 'cofferShell';
  const columnMat = std({ color: 0x1d2827, roughness: 0.34, metalness: 0.65, physical: true, clearcoat: 0.45, clearcoatRoughness: 0.25 });
  columnMat.name = 'canopyColumn';
  const bandMat = std({ color: 0xf2f4f3, roughness: 0.3, metalness: 0.05, physical: true, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  bandMat.name = 'canopyBand';
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }); ringMat.name = 'cofferLED';
  const barMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }); barMat.name = 'cofferBar';
  const borderMat = new THREE.MeshBasicMaterial({ color: LED.green.clone(), toneMapped: true }); borderMat.name = 'canopyBorderLED';

  // ---------------- palette per cell (seeded): roughly the reference's mix
  const pal = ledPalette === 'shaheen' ? [[LED.pink, 0.45], [LED.white, 0.25], [LED.green, 0.15], [LED.blue, 0.15]]
    : ledPalette === 'white' ? [[LED.white, 1]]
      : [[LED.blue, 0.36], [LED.green, 0.3], [LED.yellow, 0.24], [LED.white, 0.1]];
  const pick = () => { let u = rng(), acc = 0; for (const [c, w] of pal) { acc += w; if (u <= acc) return c; } return pal[0][0]; };

  // ---------------- instanced shells, rings, bars
  const { g: shellGeo, iw, id } = cofferGeometry(cw, cd, depth);
  const glow = new Float32Array(cells.length * 3);
  shellGeo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glow, 3));
  const shells = new THREE.InstancedMesh(shellGeo, shellMat, cells.length); shells.name = name + ':coffers';
  const rings = new THREE.InstancedMesh(ringGeometry(iw, id, depth - 0.035), ringMat, cells.length); rings.name = name + ':ledRings';
  const barGeo = new THREE.BoxGeometry(iw * 1.5, 0.03, 0.05); barGeo.translate(0, depth * 0.45, -(id + (cd / 2 - 0.03 - id) * 0.45));
  barGeo.rotateX(0); const bars = new THREE.InstancedMesh(barGeo, barMat, cells.length); bars.name = name + ':ledBars';
  const mtx = new THREE.Matrix4();
  cells.forEach((c, k) => {
    mtx.makeTranslation(c.x, r.soffit, c.z);
    shells.setMatrixAt(k, mtx); rings.setMatrixAt(k, mtx);
    // bars alternate between the north and south slope for rhythm
    const flip = (c.i + c.j) % 2 ? Math.PI : 0; const mb = new THREE.Matrix4().makeRotationY(flip).setPosition(c.x, r.soffit, c.z); bars.setMatrixAt(k, mb);
    const col = pick(); c.col = col;
    rings.setColorAt(k, col); glow[k * 3] = col.r; glow[k * 3 + 1] = col.g; glow[k * 3 + 2] = col.b;
  });
  shells.castShadow = true; shells.receiveShadow = false; shells.userData.noCull = true;
  rings.userData.noCull = true; bars.userData.noCull = true;
  grp.add(shells, rings, bars);

  // ---------------- roof slab, edge band, green LED border (batched)
  const B = createBatch(name);
  for (const c of cells) B.box(cw + 0.002, roofT - depth - 0.03, cd + 0.002, M.whiteMatte, [c.x, r.soffit + depth + 0.03 + (roofT - depth - 0.03) / 2, c.z]);
  const borderParts = [];
  const band = 0.32, sides = [];
  for (const c of cells) {
    for (const [di, dj, ax] of [[0, -1, 'z'], [0, 1, 'z'], [-1, 0, 'x'], [1, 0, 'x']]) {
      if (has(c.i + di, c.j + dj)) continue;
      if (ax === 'z') {
        const z = c.z + dj * (cd / 2 + band / 2);
        B.box(cw + (has(c.i - 1, c.j) ? 0 : band) * 0 + 0.001, roofT + 0.25, band, bandMat, [c.x, r.soffit + (roofT + 0.25) / 2 - 0.25, z]);
        const b = new THREE.BoxGeometry(cw + 0.02, 0.07, 0.07); b.translate(c.x, roof + 0.035, z + dj * band * 0.42); borderParts.push(b);
        sides.push({ x: c.x, z, ax, d: dj });
      } else {
        const x = c.x + di * (cw / 2 + band / 2);
        B.box(band, roofT + 0.25, cd + 0.001, bandMat, [x, r.soffit + (roofT + 0.25) / 2 - 0.25, c.z]);
        const b = new THREE.BoxGeometry(0.07, 0.07, cd + 0.02); b.translate(x + di * band * 0.42, roof + 0.035, c.z); borderParts.push(b);
        sides.push({ x, z: c.z, ax, d: di });
      }
    }
  }
  // corner posts where two band segments meet at a step, so the outline is closed
  for (const c of cells) for (const [di, dj] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (!has(c.i + di, c.j) && !has(c.i, c.j + dj)) {
      const x = c.x + di * (cw / 2 + band / 2), z = c.z + dj * (cd / 2 + band / 2);
      B.box(band, roofT + 0.25, band, bandMat, [x, r.soffit + (roofT + 0.25) / 2 - 0.25, z]);
      const b = new THREE.BoxGeometry(0.07, 0.07, 0.07); b.translate(x + di * band * 0.42, roof + 0.035, z + dj * band * 0.42); borderParts.push(b);
    }
  }

  // ---------------- dendriform columns: trunk -> 4 limbs -> 3 tips each, tips on grid intersections
  const nodes = [];
  const snap = (x, z) => [r.x0 + Math.round((x - r.x0) / cw) * cw, r.z0 + Math.round((z - r.z0) / cd) * cd];
  const inside = (x, z) => { const i = Math.floor((x - r.x0) / cw - 1e-6), j = Math.floor((z - r.z0) / cd - 1e-6); return has(i, j) || has(i - 1, j) || has(i, j - 1) || has(i - 1, j - 1); };
  for (const t of trees) {
    const forkY = Math.min(3.1, r.soffit * 0.5), limbY = r.soffit - 1.35;
    B.add(new THREE.CylinderGeometry(0.42, 0.55, 0.45, 18), M.concrete, { pos: [t.x, 0.22, t.z] });
    B.strut([t.x, 0, t.z], [t.x, forkY, t.z], 0.42, 0.33, columnMat, 18);
    B.add(new THREE.SphereGeometry(0.36, 16, 10), columnMat, { pos: [t.x, forkY, t.z] });
    const reachZ = Math.min(3.2, D / 2 - 0.5);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const limb = [t.x + sx * 2.1 * branchSpread, limbY, t.z + sz * Math.min(1.3, reachZ * 0.45)];
      B.strut([t.x, forkY, t.z], limb, 0.27, 0.19, columnMat, 14);
      B.add(new THREE.SphereGeometry(0.2, 12, 8), columnMat, { pos: limb });
      for (const [dx, dz] of [[2.6, 0.2], [5.6, 1.4], [8.8, 0.5]]) {
        let [tx, tz] = snap(t.x + sx * dx * branchSpread, t.z + sz * Math.min(reachZ, dz + 0.9 * (rng() - 0.3)));
        tx = THREE.MathUtils.clamp(tx, r.x0 + cw, r.x1 - cw); tz = THREE.MathUtils.clamp(tz, r.z0 + cd, r.z1 - cd);
        if (!inside(tx, tz)) continue;
        const tip = [tx, r.soffit, tz];
        // a slight upward curve: go via a knee point
        const knee = [(limb[0] + tx) / 2, (limbY + r.soffit) / 2 + 0.35, (limb[2] + tz) / 2];
        B.strut(limb, knee, 0.16, 0.12, columnMat, 10); B.strut(knee, tip, 0.12, 0.085, columnMat, 10);
        B.add(new THREE.CylinderGeometry(0.2, 0.07, 0.1, 12), columnMat, { pos: [tx, r.soffit - 0.05, tz] });
        nodes.push(tip);
      }
    }
  }
  B.flush(grp);
  if (borderParts.length && ledBorder) {
    const border = new THREE.Mesh(mergeGeoms(borderParts), borderMat); border.name = name + ':ledBorder'; border.userData.noCull = true; grp.add(border);
  }

  // ---------------- solar panels on the roof (tilted ~8 deg to the south, +z)
  let pv = null;
  if (solar) {
    const pw = 1.0, pl = 1.65, inset = 0.6, tilt = 0.14, rowGap = 1.85;
    const spots = [];
    for (let z = r.z0 + inset + pl / 2; z <= r.z1 - inset - pl / 2; z += rowGap) {
      for (let x = r.x0 + inset + pw / 2; x <= r.x1 - inset - pw / 2; x += pw + 0.04) {
        const i = Math.floor((x - r.x0) / cw), j = Math.floor((z - r.z0) / cd);
        if (!has(i, j)) continue;
        // keep panels clear of the cut corners by half a panel
        if (!has(Math.floor((x - pw / 2 - r.x0) / cw), j) || !has(Math.floor((x + pw / 2 - r.x0) / cw), j)) continue;
        spots.push([x, z]);
      }
    }
    const pvTex = pvTexture();
    const pvMat = new THREE.MeshStandardMaterial({ map: pvTex, roughness: 0.3, metalness: 0.1, envMapIntensity: 0.55 });
    pvTex.anisotropy = 8; pvMat.name = 'solarPV';
    const pvGeo = new THREE.BoxGeometry(pw, 0.04, pl);
    // map only on the top face: other faces use the frame colour from the texture's edge
    pv = new THREE.InstancedMesh(pvGeo, pvMat, spots.length); pv.name = name + ':solar';
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt), s1 = new THREE.Vector3(1, 1, 1);
    spots.forEach(([x, z], k) => { mtx.compose(new THREE.Vector3(x, roof + 0.22 + Math.sin(tilt) * pl / 2, z), q, s1); pv.setMatrixAt(k, mtx); });
    pv.castShadow = false; pv.receiveShadow = true; pv.userData.noCull = true; grp.add(pv);
    // mounting rails (one per row), merged into the batch
    const R = createBatch(name + '-rails');
    const rows = [...new Set(spots.map((s) => s[1].toFixed(2)))];
    for (const zr of rows) { const xs = spots.filter((s) => s[1].toFixed(2) === zr).map((s) => s[0]); R.box(Math.max(...xs) - Math.min(...xs) + pw, 0.06, 0.06, M.steel, [(Math.max(...xs) + Math.min(...xs)) / 2, roof + 0.1, +zr - pl * 0.3]); R.box(Math.max(...xs) - Math.min(...xs) + pw, 0.06, 0.06, M.steel, [(Math.max(...xs) + Math.min(...xs)) / 2, roof + 0.24, +zr + pl * 0.3]); }
    R.flush(grp);
  }

  // ---------------- street-face signs (north = road side, and south)
  const signTex = signTexture(fasciaText);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.1, roughness: 0.35 }); signMat.name = name + ':sign';
  const sW = Math.min(6.4, W * 0.4), sH = sW * 192 / 1024;
  for (const [z, ry] of [[r.z0 - band - 0.02, Math.PI], [r.z1 + band + 0.02, 0]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sW, sH), signMat); m.position.set(cx, r.soffit + roofT / 2, z); m.rotation.y = ry; m.name = name + ':fascia'; grp.add(m);
  }

  // ---------------- light: the coffer field lights the slab below (one rect-area light, no shadows)
  let area = null;
  if (lights) {
    if (!rectInit) { RectAreaLightUniformsLib.init(); rectInit = true; }
    area = new THREE.RectAreaLight(0xeef4ff, 0, W * 0.9, D * 0.9);
    area.position.set(cx, r.soffit - 0.05, cz); area.lookAt(cx, 0, cz); grp.add(area);
  }
  const calm = () => ctx.settings.reducedMotion || ctx.settings.photoSafe;
  ctx.addSystem(name + ':light', (dt, time) => {
    const night = U.uNight.value;
    const breathe = calm() ? 1 : 0.94 + 0.06 * Math.sin(time * Math.PI * 2 * 0.1); // 0.1 Hz
    // LEDs: saturated colour by day (below the bloom threshold), blooming at night
    const ledI = (1.0 + 0.45 * night) * breathe;
    ringMat.color.setScalar(ledI); barMat.color.setScalar(0.9 + 0.5 * night);
    borderMat.color.copy(LED.green).multiplyScalar((1.2 + 0.9 * night) * breathe);
    uGlow.value = (0.2 + 0.45 * night) * breathe;
    signMat.emissiveIntensity = 0.05 + 0.35 * night;
    if (area) area.intensity = 0.02 + night * 0.07;
  }, { hz: 15 });
  ctx.colliders.addBox && trees.forEach((t) => ctx.colliders.addCircle(t.x, t.z, 0.5, { y1: r.soffit, tag: 'column' }));
  return { group: grp, nodes, soffit: shells, spots: [], cells, solar: pv ? { mesh: pv, count: pv.count, kWp: +(pv.count * 0.55).toFixed(1) } : null };
}
