// PSO BAGH DECOR — pond-edge planting (reeds and cattails, weeping willows,
// lily pads and lotus), the fountain's water sheets and jet, bougainvillea and kachnar blossom on arches and the
// tunnel, lanterns, mushroom lamps that glow softly at night, string lights,
// warm light pools, fireflies, moths and dawn mist over the lake.
// Instanced / merged: a handful of draw calls. Wind sway in the vertex shader.
import * as THREE from 'three';
import { ASSEMBLY } from '../../site/plan.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U, std, materials } from '../../engine/materials.js';
import { mkCanvas, canvasTexture } from '../../engine/textures.js';
import { createGlowPoints } from '../../fauna/instanced.js';
import { LAKE, WATER_Y, WILLOWS, lakePoint, lakeE, DECK, PARK, WALL, FOUNTAIN, ROCKS, FALLS, inRect, GARDEN_KEEP_CLEAR } from './layout.js';

const swayPatch = (mat, k = 1, key = 'sway') => {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind;
    sh.vertexShader = 'uniform float uTime; uniform vec4 uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp0 = modelMatrix * vec4(transformed, 1.0); float h = max(0.0, transformed.y);
        float s = (0.25 + uWind.z * 1.6) * ${k.toFixed(2)} * h * h * 0.06;
        #ifdef USE_INSTANCING
          wp0 = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        float ph = uTime * 1.7 + wp0.x * 0.37 + wp0.z * 0.29;
        transformed.x += uWind.x * s * (1.0 + sin(ph)) + sin(ph * 2.3) * s * 0.3;
        transformed.z += uWind.y * s * (1.0 + sin(ph)) + cos(ph * 1.9) * s * 0.3; }`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
};

function leafTex() {
  const c = mkCanvas(64, 256), g = c.getContext('2d'); g.clearRect(0, 0, 64, 256);
  g.strokeStyle = '#4a5a2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 256); g.stroke();
  for (let y = 6; y < 256; y += 9) for (const s of [-1, 1]) { g.fillStyle = `hsl(${85 + (y % 20)},45%,${30 + (y % 13)}%)`; g.beginPath(); g.ellipse(32 + s * 9, y, 9, 3, s * 0.5, 0, Math.PI * 2); g.fill(); }
  return canvasTexture(c);
}
function blossomTex() {
  const c = mkCanvas(64, 64), g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.6, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return canvasTexture(c);
}

export function buildDecor(ctx, S, trees, rng) {
  const group = new THREE.Group(); group.name = 'park-decor'; ctx.scene.add(group);
  const M = materials();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const tier = ctx.tier || {};
  const disposables = [];

  /* reeds & cattails along the shore (gaps at bridge, deck, waterfall rocks) */
  const bladeG = new THREE.PlaneGeometry(0.05, 1.3, 1, 4); bladeG.translate(0, 0.65, 0);
  const bladeP = bladeG.attributes.position; for (let i = 0; i < bladeP.count; i++) { const y = bladeP.getY(i); bladeP.setX(i, bladeP.getX(i) * (1 - y / 1.4)); bladeP.setZ(i, y * y * 0.06); }
  bladeG.computeVertexNormals();
  const reedMat = swayPatch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), 1.2, 'reed');
  const reedN = Math.round(320 * Math.max(0.5, tier.trees ?? 1));
  const reeds = new THREE.InstancedMesh(bladeG, reedMat, reedN); reeds.name = 'reeds';
  const cattailG = new THREE.CylinderGeometry(0.025, 0.025, 0.18, 6); cattailG.translate(0, 1.45, 0);
  const stemG = new THREE.CylinderGeometry(0.006, 0.008, 1.45, 4); stemG.translate(0, 0.72, 0);
  const catG = mergeGeometries([cattailG, stemG]);
  const catMat = swayPatch(new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 }), 1.0, 'cattail');
  const cats = new THREE.InstancedMesh(catG, catMat, 40); cats.name = 'cattails';
  let ri = 0, ci = 0;
  for (let k = 0; k < 160 && ri < reedN; k++) {
    // clumps in the pond's two ends and along the south shore, never in front of the deck or the falls
    const a = rng() < 0.6 ? Math.PI * (0.15 + rng() * 0.7) : Math.PI * (0.8 + rng() * 0.45); const [x, z] = lakePoint(a, -0.15 - rng() * 0.35);
    if (inRect(DECK, x, z, 1.2) || Math.hypot(x - ROCKS.x, z - ROCKS.z) < ROCKS.rz + 1.2) continue;
    // a clump
    const n = 6 + Math.floor(rng() * 6);
    for (let j = 0; j < n && ri < reedN; j++) {
      const ox = x + (rng() - 0.5) * 0.7, oz = z + (rng() - 0.5) * 0.5;
      e.set((rng() - 0.5) * 0.25, rng() * 6.28, (rng() - 0.5) * 0.25); q.setFromEuler(e); s.set(1, 0.6 + rng() * 0.7, 1); p.set(ox, WATER_Y - 0.05, oz);
      m4.compose(p, q, s); reeds.setMatrixAt(ri, m4); reeds.setColorAt(ri, c.setHSL(0.2 + rng() * 0.06, 0.4, 0.28 + rng() * 0.12)); ri++;
    }
    if (ci < 40 && rng() < 0.5) { e.set((rng() - 0.5) * 0.15, 0, (rng() - 0.5) * 0.15); q.setFromEuler(e); s.set(1, 0.8 + rng() * 0.4, 1); p.set(x, WATER_Y - 0.05, z); m4.compose(p, q, s); cats.setMatrixAt(ci++, m4); }
  }
  reeds.count = ri; cats.count = ci; group.add(reeds, cats);

  /* lily pads + lotus */
  const padG = new THREE.CircleGeometry(0.22, 14, 0.25, Math.PI * 2 - 0.5); padG.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3f7a32, roughness: 0.45, side: THREE.DoubleSide });
  const pads = new THREE.InstancedMesh(padG, padMat, 36); pads.name = 'lily-pads';
  const lotusG = (() => { const parts = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { const g = new THREE.SphereGeometry(0.06, 6, 4); g.scale(0.45, 0.3, 1); g.translate(0, 0.02, 0.05); g.rotateX(-0.6 - r * 0.5); g.rotateY(i / 8 * Math.PI * 2 + r * 0.4); g.translate(0, 0.06 + r * 0.02, 0); parts.push(g); } const cnt = new THREE.CylinderGeometry(0.03, 0.025, 0.04, 8); cnt.translate(0, 0.1, 0); parts.push(cnt.toNonIndexed ? cnt : cnt); return mergeGeometries(parts.map((x) => x.index ? x.toNonIndexed() : x)); })();
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf2a8c0, roughness: 0.55, emissive: 0x401020, emissiveIntensity: 0.15 });
  const lotus = new THREE.InstancedMesh(lotusG, lotusMat, 10); lotus.name = 'lotus';
  const padPos = []; let li = 0;
  for (let k = 0; k < 36; k++) {
    const a = (k < 24 ? 2.0 + rng() * 2.4 : rng() * 6.28); const ee = 0.45 + rng() * 0.4;
    const x = LAKE.cx + Math.cos(a) * LAKE.rx * ee, z = LAKE.cz + Math.sin(a) * LAKE.rz * ee;
    if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < FOUNTAIN.r + 0.7 || inRect(DECK, x, z, 0.6) || x > ROCKS.x - ROCKS.rx - 1) { padPos.push(null); pads.setMatrixAt(k, m4.makeScale(0, 0, 0)); continue; }
    const sc = 0.6 + rng() * 0.6, rot = rng() * 6.28; padPos.push({ x, z, sc, rot });
    if (li < 10 && rng() < 0.35) padPos[k].lotus = li++;
  }
  lotus.count = li; group.add(pads, lotus);

  /* weeping willows: trunk + hanging leaf strands */
  const willowParts = [], strandParts = [];
  const willowSpots = WILLOWS;
  for (const w of willowSpots) {
    const H = 5.5 * w.s;
    const trunk = new THREE.CylinderGeometry(0.16 * w.s, 0.32 * w.s, H * 0.62, 8); trunk.translate(0, H * 0.31, 0); trunk.rotateZ(0.08); trunk.translate(w.x, 0, w.z); willowParts.push(trunk);
    for (let b = 0; b < 5; b++) { const a = b / 5 * 6.28 + rng(); const br = new THREE.CylinderGeometry(0.05, 0.1, 2.2 * w.s, 5); br.translate(0, 1.1 * w.s, 0); br.rotateZ(0.9); br.rotateY(a); br.translate(w.x, H * 0.55, w.z); willowParts.push(br); }
    for (let i = 0; i < 70; i++) {
      const a = rng() * 6.28, r = (0.6 + Math.sqrt(rng()) * 2.4) * w.s; const top = H * (0.75 + rng() * 0.2) - r * 0.25; const len = top - (0.6 + rng() * 0.9);
      const g = new THREE.PlaneGeometry(0.28, len, 1, 4); g.translate(0, -len / 2, 0); g.rotateY(a + Math.PI / 2 + (rng() - 0.5)); g.translate(w.x + Math.cos(a) * r, top, w.z + Math.sin(a) * r); strandParts.push(g);
    }
  }
  const willowTrunk = new THREE.Mesh(mergeGeometries(willowParts.map((g) => g.toNonIndexed())), M.wood.clone()); willowTrunk.material.color.set(0x6a5a48); willowTrunk.castShadow = true; willowTrunk.name = 'willow-trunks';
  const lt = leafTex();
  const strandMat = new THREE.MeshStandardMaterial({ map: lt, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 });
  strandMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.vertexShader = 'uniform float uTime; uniform vec4 uWind; attribute float aTop;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { float d = (1.0 - uv.y); float ph = uTime * 1.3 + position.x * 0.8 + position.z * 0.6; float k = d * d * (0.12 + uWind.z * 0.55);
      transformed.x += (uWind.x * (1.0 + sin(ph)) * 0.8 + sin(ph * 1.7) * 0.4) * k; transformed.z += (uWind.y * (1.0 + sin(ph)) * 0.8 + cos(ph * 1.3) * 0.4) * k; }`); };
  strandMat.customProgramCacheKey = () => 'willow-strand';
  const strands = new THREE.Mesh(mergeGeometries(strandParts), strandMat); strands.name = 'willow-strands'; strands.castShadow = true;
  willowParts.forEach((g) => g.dispose()); strandParts.forEach((g) => g.dispose());
  group.add(willowTrunk, strands);
  for (const w of willowSpots) ctx.colliders.addCircle(w.x, w.z, 0.3 * w.s + 0.1, { tag: 'willow' });

  /* bougainvillea & kachnar blossom clusters on arches and tunnel hoops (instanced glowing-soft blobs + leaves) */
  // crossed alpha-tested cards: a bract cluster (tinted per instance) and a leaf spray
  const bloomG = crossCard(0.34), leafG = crossCard(0.4);
  const bloomTex = bractTex(), sprayTex = sprayLeafTex(); disposables.push(bloomTex, sprayTex, bloomG, leafG);
  const bloomMat = swayPatch(new THREE.MeshStandardMaterial({ map: bloomTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 }), 0.4, 'bloom');
  const leafMat = swayPatch(new THREE.MeshStandardMaterial({ map: sprayTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 }), 0.4, 'bloomleaf');
  const NB = 1500;
  const blooms = new THREE.InstancedMesh(bloomG, bloomMat, NB), leaves = new THREE.InstancedMesh(leafG, leafMat, NB / 2);
  blooms.name = 'bougainvillea'; leaves.name = 'bougainvillea-leaves';
  let bi = 0, lfi = 0;
  const bougCols = [0xd4247a, 0xe0306e, 0xc81e8a, 0xf06aa0, 0xb51e6a], kachCols = [0xf4c8dc, 0xeeb0cc, 0xfaf0f4, 0xe890b8];
  const putBloom = (x, y, z, kach) => {
    if (bi >= NB) return; e.set(rng() * 3, rng() * 3, rng() * 3); q.setFromEuler(e); const sc = 0.6 + rng() * 0.7; s.set(sc, sc, sc); p.set(x, y, z);
    m4.compose(p, q, s); blooms.setMatrixAt(bi, m4); blooms.setColorAt(bi++, c.set((kach ? kachCols : bougCols)[Math.floor(rng() * 4.99) % (kach ? 4 : 5)]));
    if (lfi < NB / 2 && rng() < 0.6) { p.x += (rng() - 0.5) * 0.25; p.y -= 0.1; s.multiplyScalar(1.1); e.set(rng() * 3, rng() * 3, rng() * 3); q.setFromEuler(e); m4.compose(p, q, s); leaves.setMatrixAt(lfi++, m4); }
  };
  for (const f of S.flowerSpots) {
    if (f.kind === 'hoop') {
      for (let i = 0; i < 60; i++) { const a = rng() * Math.PI; const r = f.w / 2 + (rng() - 0.3) * 0.25; const y = Math.sin(a) > 0.2 ? 1.2 + Math.sin(a) * (f.h - 1.2) : rng() * 1.6; putBloom(f.x + (rng() - 0.5) * 0.9, y + (rng() - 0.5) * 0.2, f.z + Math.cos(a) * r, (Math.round(f.x) % 2) === 0); }
    } else {
      for (let i = 0; i < 110; i++) { const t = rng(); const side = rng() < 0.5 ? -1 : 1; const along = t < 0.55 ? side * (f.w / 2 + 0.25) : (rng() - 0.5) * (f.w + 0.6); const y = t < 0.55 ? rng() * f.h : f.h - 0.1 + rng() * 0.5;
        const dx = f.yaw ? (rng() - 0.5) * 0.7 : along, dz = f.yaw ? along : (rng() - 0.5) * 0.7; putBloom(f.x + dx, y, f.z + dz, false); }
    }
  }
  // blossom spilling over the park wall near the gate
  for (let i = 0; i < 220; i++) { const x = WALL.gateX + (rng() < 0.5 ? -1 : 1) * (3.4 + rng() * 8); putBloom(x, 1.3 + rng() * 1.3, WALL.z - 0.3 - rng() * 0.25, false); }
  blooms.count = bi; leaves.count = lfi; group.add(blooms, leaves);

  /* lanterns: posts + glowing heads; mushroom lamps; string lights; light pools */
  const lampHeadG = (() => { const top = new THREE.ConeGeometry(0.2, 0.16, 6); top.translate(0, 0.33, 0); const glass = new THREE.CylinderGeometry(0.13, 0.11, 0.3, 6); glass.translate(0, 0.12, 0); return { top, glass }; })();
  const lampSpots = S.lanternSpots;
  const postG = new THREE.CylinderGeometry(0.04, 0.06, 1, 6); postG.translate(0, 0.5, 0);
  const ironMat = S.mats.ironMat;
  const posts = new THREE.InstancedMesh(postG, ironMat, lampSpots.length); posts.name = 'lantern-posts';
  const tops = new THREE.InstancedMesh(lampHeadG.top, ironMat, lampSpots.length); tops.name = 'lantern-tops';
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffb060, emissiveIntensity: 0.3, roughness: 0.4 });
  const glass = new THREE.InstancedMesh(lampHeadG.glass, glowMat, lampSpots.length); glass.name = 'lantern-glass';
  let pi2 = 0;
  lampSpots.forEach((l, i) => {
    const y0 = l.hang ? l.y : l.post ? l.post : l.y;
    if (l.post) { m4.makeScale(1, l.post, 1).setPosition(l.x, 0, l.z); posts.setMatrixAt(pi2++, m4); }
    m4.makeTranslation(l.x, y0 - (l.hang ? 0.35 : 0), l.z); tops.setMatrixAt(i, m4); glass.setMatrixAt(i, m4);
  });
  posts.count = pi2; group.add(posts, tops, glass);
  // mushroom lamps in the beds (soft glow at night)
  const mush = [];
  for (let i = 0; i < 120 && mush.length < 22; i++) {
    const x = PARK.x0 + 1 + rng() * (PARK.x1 - PARK.x0 - 2), z = PARK.z0 + 1.2 + rng() * (PARK.z1 - PARK.z0 - 1.6);
    if (lakeE(x, z) < 1.25 || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.2) || GARDEN_KEEP_CLEAR.some((r) => inRect(r, x, z, 0.4)) || Math.abs(x - WALL.gateX) < 3 || Math.hypot(x - ASSEMBLY.x, z - ASSEMBLY.z) < 4.5) continue;
    mush.push([x, z, 0.6 + rng() * 0.6]);
  }
  const stemMG = new THREE.CylinderGeometry(0.05, 0.08, 0.3, 8); stemMG.translate(0, 0.15, 0);
  const capG = new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); capG.scale(1, 0.65, 1); capG.translate(0, 0.28, 0);
  const stemM = new THREE.InstancedMesh(stemMG, new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.6, emissive: 0xfff0d0, emissiveIntensity: 0 }), mush.length);
  const capMat = new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0 });
  const caps = new THREE.InstancedMesh(capG, capMat, mush.length); stemM.name = 'mushroom-stems'; caps.name = 'mushroom-lamps';
  const mushCols = [0x7ad0c8, 0xd88ac8, 0xf0c060, 0x9ab8f0];
  mush.forEach(([x, z, sc], i) => { m4.makeScale(sc, sc, sc).setPosition(x, 0, z); stemM.setMatrixAt(i, m4); caps.setMatrixAt(i, m4); caps.setColorAt(i, c.set(mushCols[i % 4])); });
  capMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb * 1.6;'); };
  capMat.customProgramCacheKey = () => 'mushcap';
  group.add(stemM, caps);
  // string lights: catenary bulbs
  const bulbs = [];
  for (const [a, b] of S.stringRuns) { const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.45)); for (let i = 0; i <= n; i++) { const t = i / n; bulbs.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.35, a[2] + (b[2] - a[2]) * t]); } }
  const bulbG = new THREE.SphereGeometry(0.035, 6, 4);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x403020, emissive: 0xffc878, emissiveIntensity: 0.2 });
  const bulbM = new THREE.InstancedMesh(bulbG, bulbMat, Math.max(1, bulbs.length)); bulbM.name = 'string-lights';
  bulbs.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); bulbM.setMatrixAt(i, m4); });
  bulbM.count = bulbs.length; group.add(bulbM);
  const wireG = []; for (const [a, b] of S.stringRuns) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.35 + 0.02, a[2] + (b[2] - a[2]) * t); } for (let i = 0; i < 10; i++) wireG.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], pts[i * 3 + 3], pts[i * 3 + 4], pts[i * 3 + 5]); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wireG, 3));
  const wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1a1a })); wires.name = 'string-wires'; group.add(wires);
  // warm light pools on the ground under lanterns (fake bounce; additive decals)
  const poolTex = blossomTex();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffa050, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const poolG = new THREE.PlaneGeometry(4.2, 4.2); poolG.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolG, poolMat, lampSpots.length + mush.length); pools.name = 'light-pools';
  lampSpots.forEach((l, i) => { m4.makeTranslation(l.x, ctx.groundAt(l.x, l.z) + 0.03, l.z); pools.setMatrixAt(i, m4); });
  mush.forEach(([x, z], i) => { m4.makeScale(0.45, 1, 0.45).setPosition(x, 0.035, z); pools.setMatrixAt(lampSpots.length + i, m4); });
  group.add(pools);

  /* fireflies (night), moths at lamps, dawn mist */
  const ff = createGlowPoints(Math.round(220 * (ctx.settings.calm ? 0.6 : 1)), rng, { x0: PARK.x0 + 2, x1: PARK.x1 - 2, z0: PARK.z0 + 1, z1: PARK.z1 - 0.5 }, { name: 'fireflies' });
  const moths = createGlowPoints(40, rng, null, { name: 'moths', colour: 0xe8e0d0, size: 0.05, blink: false, centers: lampSpots.filter((l) => l.post).map((l) => new THREE.Vector3(l.x, l.post + 0.1, l.z)) });
  group.add(ff.points, moths.points);
  const mistTex = (() => { const cc = mkCanvas(128, 128), g = cc.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return canvasTexture(cc); })();
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, color: 0xdfe6ea, transparent: true, opacity: 0, depthWrite: false, fog: true });
  const mistG = new THREE.PlaneGeometry(6, 2.6); mistG.rotateX(-Math.PI / 2);
  const mists = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(mistG, mistMat); m.position.set(LAKE.cx - 6 + i * 4 + rng(), WATER_Y + 0.25 + rng() * 0.4, LAKE.cz + (rng() - 0.5) * 2.5); m.rotation.y = rng(); m.renderOrder = 4; m.name = 'lake-mist'; mists.push(m); group.add(m); }
  // falls mist
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), new THREE.MeshBasicMaterial({ map: mistTex, color: 0xeef3f4, transparent: true, opacity: 0.1, depthWrite: false })); fm.position.set(FALLS.x - 0.9, 0.6, FALLS.z); fm.rotation.y = Math.PI / 2; fm.name = 'falls-mist'; fm.renderOrder = 4; group.add(fm);

  /* fountain: water curtains falling from both bowls and a central jet (scrolling, additive-free sheets) */
  const fountain = buildFountainWater(FOUNTAIN, WATER_Y);
  group.add(fountain.group); disposables.push(fountain);
  let ripT = 0;

  return {
    group, reeds, pads, lotus, padPos, fountain,
    setAnimals(on) { ff.points.visible = on; moths.points.visible = on; },
    update(dt, t, water, night, mistK) {
      // lanterns, mushrooms, bulbs glow at night (soft, never strobing)
      const n = night;
      glowMat.emissiveIntensity = 0.25 + n * 3.0;
      capMat.emissiveIntensity = n * 1.2; stemM.material.emissiveIntensity = n * 0.25;
      bulbMat.emissiveIntensity = 0.15 + n * 2.6;
      poolMat.opacity = n * 0.32;
      ff.mat.uniforms.uVis.value = Math.max(0, n - 0.25) * 1.3 * (ctx.settings.reducedMotion ? 0.6 : 1);
      moths.mat.uniforms.uVis.value = Math.max(0, n - 0.4) * 0.8;
      mistMat.opacity = mistK * 0.32;
      for (let i = 0; i < mists.length; i++) { const m = mists[i]; m.position.x += Math.sin(t * 0.05 + i) * 0.004; }
      fountain.update(t);
      if (water && !ctx.settings.reducedMotion) { ripT -= dt; if (ripT < 0) { ripT = 0.7; water.addRipple(FOUNTAIN.x + 0.7, FOUNTAIN.z, 0.35); water.addRipple(FOUNTAIN.x - 0.7, FOUNTAIN.z + 0.1, 0.3); } }
      // pads bob on the waves
      if (water) {
        for (let i = 0; i < padPos.length; i++) {
          const pp = padPos[i]; if (!pp) continue; const y = water.heightAt(pp.x, pp.z) + 0.006;
          e.set(0, pp.rot, 0); q.setFromEuler(e); s.set(pp.sc, 1, pp.sc); p.set(pp.x, y, pp.z); m4.compose(p, q, s); pads.setMatrixAt(i, m4);
          if (pp.lotus !== undefined) { p.y += 0.01; s.set(1, 1, 1); m4.compose(p, q, s); lotus.setMatrixAt(pp.lotus, m4); }
        }
        pads.instanceMatrix.needsUpdate = true; lotus.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { group.traverse((o) => { o.geometry?.dispose?.(); }); ff.dispose(); moths.dispose(); for (const d of disposables) d.dispose?.(); },
  };
}

/** The fountain's moving water: two falling curtains (lathe sheets with a scrolling streak texture) and a jet. */
function buildFountainWater(F, waterY) {
  const group = new THREE.Group(); group.name = 'fountain-water';
  const c = mkCanvas(64, 256), g = c.getContext('2d');
  g.fillStyle = 'rgba(220,235,240,0.35)'; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 90; i++) { const x = (i * 37) % 64, y = (i * 71) % 256; g.fillStyle = `rgba(255,255,255,${0.25 + (i % 5) * 0.12})`; g.fillRect(x, y, 1 + (i % 2), 18 + (i % 7) * 6); }
  const tex = canvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 1);
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xd8ecf0, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const sheet = (r0, y0, r1, y1) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.sqrt(t), y0 + (y1 - y0) * t)); } return new THREE.LatheGeometry(pts, 28); };
  const up = new THREE.Mesh(sheet(0.3, 1.52, 0.36, 1.08), mat), low = new THREE.Mesh(sheet(0.62, 1.1, 0.74, waterY + 0.03), mat);
  for (const m of [up, low]) { m.position.set(F.x, 0, F.z); m.renderOrder = 3; m.name = 'fountain-sheet'; group.add(m); }
  // central jet: a thin tapered column with the same streaks
  const jetG = new THREE.CylinderGeometry(0.012, 0.035, 0.55, 8, 1, true); jetG.translate(0, 1.6 + 0.275, 0);
  const jet = new THREE.Mesh(jetG, mat); jet.position.set(F.x, 0, F.z); jet.renderOrder = 3; group.add(jet);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), mat); cap.position.set(F.x, 2.15, F.z); group.add(cap);
  return {
    group,
    update(t) { tex.offset.y = -(t * 1.3) % 1; const k = 1 + Math.sin(t * 2.7) * 0.06; jet.scale.set(1, k, 1); cap.position.y = 1.6 + 0.55 * k; },
    dispose() { tex.dispose(); mat.dispose(); group.traverse((o) => o.geometry?.dispose?.()); },
  };
}

/** Two crossed vertical quads (a cheap volumetric card), centred on the origin. */
function crossCard(sz) {
  const a = new THREE.PlaneGeometry(sz, sz), b = new THREE.PlaneGeometry(sz, sz); b.rotateY(Math.PI / 2);
  const c = new THREE.PlaneGeometry(sz, sz); c.rotateX(-Math.PI / 2);
  return mergeGeometries([a, b, c]);
}
/** Bougainvillea / kachnar bract cluster: papery three-bract flowers, white base (tinted per instance). */
function bractTex() {
  const c = mkCanvas(128, 128), g = c.getContext('2d'); g.clearRect(0, 0, 128, 128);
  let sd = 11; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const cx = 24 + r() * 80, cy = 24 + r() * 80, R = 10 + r() * 8, rot = r() * 6.28;
    for (let k = 0; k < 3; k++) {
      const a = rot + k * 2.094; g.save(); g.translate(cx, cy); g.rotate(a);
      const l = 78 + r() * 18; g.fillStyle = `hsl(0,0%,${l}%)`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(R * 0.7, -R * 0.2, R * 0.6, -R * 1.0, 0, -R * 1.15); g.bezierCurveTo(-R * 0.6, -R * 1.0, -R * 0.7, -R * 0.2, 0, 0); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.stroke(); g.restore();
    }
    g.fillStyle = '#f4f0d8'; g.beginPath(); g.arc(cx, cy, 1.6, 0, 6.28); g.fill();
  }
  return canvasTexture(c);
}
/** A spray of small oval leaves on a twig. */
function sprayLeafTex() {
  const c = mkCanvas(128, 128), g = c.getContext('2d'); g.clearRect(0, 0, 128, 128);
  let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = '#4a3a22'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 126); g.quadraticCurveTo(60, 64, 70, 6); g.stroke();
  for (let i = 0; i < 16; i++) {
    const t = i / 16, x = 64 + (r() - 0.5) * 10, y = 120 - t * 110, s = i % 2 ? 1 : -1;
    g.save(); g.translate(x, y); g.rotate(s * (0.7 + r() * 0.5)); g.fillStyle = `hsl(${95 + r() * 20},${40 + r() * 15}%,${22 + r() * 12}%)`;
    g.beginPath(); g.ellipse(0, -11, 6, 12, 0, 0, 6.28); g.fill(); g.restore();
  }
  return canvasTexture(c);
}
