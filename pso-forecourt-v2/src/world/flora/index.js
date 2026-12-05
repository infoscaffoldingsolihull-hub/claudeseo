// FLORA & LANDSCAPE (WS2, R5 + R6) — owner C3.
// Seeded procedural trees (13 species) with LOD0 / LOD1 / impostor and dithered
// cross-fades, vertex wind, §3.4-compliant placement (src/world/flora/placement.js),
// instanced grass with trampling, hedges, beds, wall bougainvillea, median
// planters, pots, tree pits, falling petals and park lanterns.
// API (ctx.services.flora): { trees, addTrampler(fn), maskGrass(shape), stats(), species }
import * as THREE from 'three';
import { U, materials, std } from '../../engine/materials.js';
import { report } from '../../core/guard.js';
import { SPECIES, TILE, tileRect } from '../../sim/floraSpecies.js';
import { buildModel } from '../../sim/floraGen.js';
import { checkTree } from '../../sim/floraRules.js';
import { placeTrees, placeLowPlanting } from './placement.js';
import { buildAtlas, barkSet } from './textures.js';
import { makeTreeMaterial, makeTreeDepthMaterial, makeImpostorMaterial, FADE } from './treemat.js';
import { captureImpostors } from './impostor.js';
import { createGrass } from './grass.js';
import { mkCanvas, canvasTexture } from '../../engine/textures.js';

const LOD_DIST = { low: [22, 70], medium: [30, 95], exhibition: [38, 120], high: [48, 150], ultra: [60, 190] };
const FADE_S = 0.55;

function toGeometry(g) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(g.position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2));
  geo.setAttribute('aWind', new THREE.BufferAttribute(g.wind, 4));
  geo.setAttribute('color', new THREE.BufferAttribute(g.color, 3));
  geo.setIndex(new THREE.BufferAttribute(g.index, 1));
  geo.computeBoundingSphere();
  return geo;
}
function hash01(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }

export async function installFlora(ctx) {
  const trees = placeTrees(ctx.seed);
  const low = placeLowPlanting(ctx.seed);
  // self-check (the unit test is the gate; this guards runtime edits)
  const bad = trees.filter((t) => !checkTree(t).ok);
  if (bad.length) report('flora', new Error(`${bad.length} trees break §3.4: ${bad.slice(0, 3).map((t) => t.id).join(', ')}`));

  const root = new THREE.Group(); root.name = 'flora'; ctx.scene.add(root);
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  let atlas = null, sys = null, grass = null, lowSys = null;

  async function buildAll(tier) {
    const tilePx = tier.id === 'low' || tier.id === 'medium' ? 256 : 512;
    atlas = track(buildAtlas(tilePx));
    await ctx.yield();
    grass = createGrass(ctx, low, atlas);
    grass.setTier(ctx.settings.grass === false ? { grass: 0 } : tier);
    grass.rebake();
    await ctx.yield();
    sys = await buildTrees(tier);
    await ctx.yield();
    lowSys = buildLow(tier);
  }

  // ------------------------------------------------------------------ trees
  async function buildTrees(tier) {
    const group = new THREE.Group(); group.name = 'trees'; root.add(group);
    const keepDistrict = tier.trees ?? 1;
    const render = trees.filter((t) => t.zone !== 'district' || hash01(t.id) < keepDistrict);
    // models actually used
    const key = (t) => `${t.species}:${t.variant}`;
    const modelMap = new Map();
    const leafMat = makeTreeMaterial({ map: atlas }, { leaf: true, lodFade: true });
    const leafDepth = makeTreeDepthMaterial(atlas, true);
    const barkDepth = makeTreeDepthMaterial(null, false);
    track(leafMat); track(leafDepth); track(barkDepth);
    const barkMats = new Map();
    const barkMat = (id) => {
      if (!barkMats.has(id)) {
        const set = barkSet(id);
        barkMats.set(id, track(makeTreeMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, normalScale: new THREE.Vector2(1.2, 1.2) }, { lodFade: true })));
      }
      return barkMats.get(id);
    };
    const counts = new Map();
    for (const t of render) counts.set(key(t), (counts.get(key(t)) || 0) + 1);
    let i = 0;
    for (const [k, cap] of counts) {
      const [species, v] = k.split(':');
      const m = buildModel(species, +v, { budget: tier.treeLOD || 8000, seed: 1 });
      const sp = SPECIES[species];
      const g0b = toGeometry(m.lod0.bark), g0l = toGeometry(m.lod0.leaf), g1 = toGeometry(m.lod1.leaf);
      const mk = (geo, mat, depth, name) => {
        geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage));
        const im = new THREE.InstancedMesh(geo, mat, cap);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.customDepthMaterial = depth; im.name = name;
        im._n = 0; group.add(im); track(geo); return im;
      };
      const model = {
        key: k, species, m, idx: modelMap.size,
        lod0: [mk(g0b, barkMat(sp.bark), barkDepth, `tree-${k}-L0b`), mk(g0l, leafMat, leafDepth, `tree-${k}-L0l`)],
        lod1: [mk(g1, leafMat, leafDepth, `tree-${k}-L1`)],
        geo0: { bark: g0b, leaf: g0l }, barkMap: barkMat(sp.bark).map, atlas, R: m.R, H: m.H,
        dScale: Math.max(1, m.R / 6),
      };
      modelMap.set(k, model);
      if (++i % 3 === 0) await ctx.yield();
    }
    // impostors (one atlas, one instanced billboard draw)
    const models = [...modelMap.values()];
    const imp = captureImpostors(ctx.renderer, models, { cell: tier.id === 'low' ? 128 : 256 });
    track(imp.rt);
    const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, 0.5, 0); track(quad);
    const impMat = track(makeImpostorMaterial(imp.texture));
    const N = render.length;
    quad.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage));
    quad.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage));
    quad.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const impMesh = new THREE.InstancedMesh(quad, impMat, N);
    impMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    impMesh.count = 0; impMesh.frustumCulled = false; impMesh.castShadow = false; impMesh.receiveShadow = false; impMesh.name = 'tree-impostors';
    group.add(impMesh);
    // per-tree runtime records
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    const recs = render.map((t) => {
      const model = modelMap.get(key(t));
      const y = ctx.groundAt(t.x, t.z) + (t.planter ? 0.45 : 0);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot); sc.setScalar(t.scale); ps.set(t.x, y, t.z);
      m4.compose(ps, q, sc);
      return { t, model, mat: m4.toArray(new Float32Array(16)), x: t.x, y, z: t.z, lod: -1, prev: -1, f: 1,
        cy: y + model.H * t.scale * 0.55, rad: Math.max(model.H * t.scale * 0.55, model.R * t.scale) + 1.5, cell: imp.cells[model.idx], s: t.scale, uplit: t.uplit ? 1 : 0 };
    });
    const dist = LOD_DIST[tier.id] || LOD_DIST.medium;
    const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere();
    const allLod = models.flatMap((mo) => [...mo.lod0, ...mo.lod1]);
    let first = true, drawn = 0;
    function put(im, r, f) {
      const n = im._n++;
      im.instanceMatrix.array.set(r.mat, n * 16);
      const a = im.geometry.attributes.aInst.array; a[n * 2] = f; a[n * 2 + 1] = r.uplit;
    }
    function putImp(r, f) {
      const n = impMesh._n++;
      impMesh.instanceMatrix.array.set(r.mat, n * 16);
      const c = quad.attributes.aCell.array; c[n * 4] = r.cell.u0; c[n * 4 + 1] = r.cell.v0; c[n * 4 + 2] = r.cell.du; c[n * 4 + 3] = r.cell.dv;
      const s = quad.attributes.aSize.array; s[n * 2] = r.cell.w; s[n * 2 + 1] = r.cell.h;
      const a = quad.attributes.aInst.array; a[n * 2] = f; a[n * 2 + 1] = r.uplit;
    }
    function emit(r, lod, f) {
      if (lod === 0) for (const im of r.model.lod0) put(im, r, f);
      else if (lod === 1) for (const im of r.model.lod1) put(im, r, f);
      else if (lod === 2) putImp(r, f);
    }
    function tick(dt) {
      const cam = ctx.camera; const cp = cam.position;
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
      for (const im of allLod) im._n = 0;
      impMesh._n = 0; drawn = 0;
      for (const r of recs) {
        const d = Math.hypot(r.x - cp.x, r.y + 3 - cp.y, r.z - cp.z);
        const ds = r.model.dScale;
        const h = r.lod === -1 ? 0 : 3;
        let want = d < (dist[0] + (r.lod === 0 ? h : -h)) * ds ? 0 : d < (dist[1] + (r.lod <= 1 ? h : -h)) * ds ? 1 : 2;
        if (r.lod !== want) {
          if (first || r.lod === -1) { r.lod = want; r.prev = -1; r.f = 1; }
          else { r.prev = r.lod; r.lod = want; r.f = 0; }
        }
        if (r.prev >= 0) { r.f += dt / FADE_S; if (r.f >= 1) { r.f = 1; r.prev = -1; } }
        sphere.center.set(r.x, r.cy, r.z); sphere.radius = r.rad;
        const inView = frustum.intersectsSphere(sphere);
        if (!inView && !(d < 45 && r.lod < 2)) continue;
        const f = Math.max(0.001, r.f);
        emit(r, r.lod, r.prev >= 0 ? f : 1);
        if (r.prev >= 0) emit(r, r.prev, -f);
        drawn++;
      }
      first = false;
      for (const im of [...allLod, impMesh]) {
        im.count = im._n; im.visible = im._n > 0;
        if (im._n) {
          im.instanceMatrix.needsUpdate = true; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, im._n * 16);
          for (const n of ['aInst', 'aCell', 'aSize']) { const a = im.geometry.attributes[n]; if (!a) continue; a.needsUpdate = true; a.clearUpdateRanges(); a.addUpdateRange(0, im._n * a.itemSize); }
        }
      }
    }
    // colliders for trunks and banyan pillar roots
    const colliders = [];
    for (const t of trees) {
      colliders.push(ctx.colliders.addCircle(t.x, t.z, t.species === 'bamboo' ? 0.7 * t.scale : t.trunkR, { y1: 4, tag: 'tree' }));
      if (t.species === 'banyan') {
        const model = [...modelMap.values()].find((mo) => mo.species === 'banyan');
        for (const p of model?.m.props || []) {
          const c = Math.cos(t.rot), s = Math.sin(t.rot);
          // Matrix rotation about +Y: x' = x cos + z sin, z' = -x sin + z cos
          colliders.push(ctx.colliders.addCircle(t.x + (p.x * c + p.z * s) * t.scale, t.z + (-p.x * s + p.z * c) * t.scale, p.r * t.scale + 0.05, { y1: 4, tag: 'tree' }));
        }
      }
    }
    const extras = buildTreeExtras(group, recs, models);
    return { group, recs, models, tick, impMesh, extras, colliders, drawn: () => drawn,
      refreshY() { for (const r of recs) { const y = ctx.groundAt(r.x, r.z) + (r.t.planter ? 0.45 : 0); if (Math.abs(y - r.y) > 1e-3) { r.y = y; r.mat[13] = y; r.cy = y + r.model.H * r.s * 0.55; } } },
      dispose() { for (const c of colliders) ctx.colliders.remove(c); root.remove(group); } };
  }

  // ------------------------------------------------------------------ petals, carpets, lanterns, pits, planters
  function buildTreeExtras(group, recs, models) {
    const out = {};
    const flowering = recs.filter((r) => ['gulmohar', 'cherry', 'semal', 'kachnar', 'amaltas'].includes(r.t.species) && r.t.zone !== 'district');
    // petal carpets (ground decals)
    for (const [tile, spp] of [[TILE.petalRed, ['gulmohar', 'semal']], [TILE.petalPink, ['cherry', 'kachnar']], [TILE.petalYellow, ['amaltas']]]) {
      const list = flowering.filter((r) => spp.includes(r.t.species));
      if (!list.length) continue;
      const R = tileRect(tile);
      const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, R.u0 + uv.getX(k) * R.du, R.v0 + uv.getY(k) * R.dv);
      const mat = track(std({ map: atlas, alphaTest: 0.5, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      const im = new THREE.InstancedMesh(track(g), mat, list.length * 2);
      const m4 = new THREE.Matrix4(); let n = 0;
      for (const r of list) for (let k = 0; k < 2; k++) {
        const s = r.model.R * r.s * (k ? 1.1 : 0.7);
        m4.compose(new THREE.Vector3(r.x + (k ? 0.6 : -0.4), r.y + 0.012 + k * 0.002, r.z + (k ? -0.5 : 0.3)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.t.rot + k), new THREE.Vector3(s, 1, s));
        im.setMatrixAt(n++, m4);
      }
      im.receiveShadow = true; im.name = 'petal-carpet'; group.add(im);
    }
    // falling petals: GPU-animated loop per flowering tree
    if (flowering.length && !ctx.settings.reducedMotion) {
      const per = 26, Np = flowering.length * per;
      const g = new THREE.PlaneGeometry(0.07, 0.045); track(g);
      const data = new Float32Array(Np * 4), col = new Float32Array(Np * 3);
      const rng = ctx.rng('flora-petals');
      let n = 0;
      for (const r of flowering) {
        const c = r.t.species === 'cherry' ? [1, 0.78, 0.85] : r.t.species === 'kachnar' ? [0.92, 0.6, 0.85] : r.t.species === 'amaltas' ? [1, 0.82, 0.12] : [0.85, 0.12, 0.05];
        for (let k = 0; k < per; k++) {
          const a = rng() * 6.283, d = Math.sqrt(rng()) * r.model.R * r.s * 0.9;
          data.set([r.x + Math.cos(a) * d, r.z + Math.sin(a) * d, r.y + r.model.H * r.s * (0.45 + 0.3 * rng()), rng()], n * 4);
          col.set(c, n * 3); n++;
        }
      }
      g.setAttribute('aP', new THREE.InstancedBufferAttribute(data, 4));
      g.setAttribute('aC', new THREE.InstancedBufferAttribute(col, 3));
      const mat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }));
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind;
        sh.vertexShader = 'attribute vec4 aP; attribute vec3 aC; varying vec3 vPC; uniform float uTime; uniform vec4 uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
          float per = 7.0 + aP.w * 5.0; float life = fract(uTime / per + aP.w * 13.7);
          float spd = 0.6 + uWind.z * 6.0;
          vec3 c = vec3(aP.x, aP.z * (1.0 - life), aP.y) + vec3(uWind.x, 0.0, uWind.y) * life * per * spd * 0.35
            + vec3(sin(uTime * 1.3 + aP.w * 40.0), 0.0, cos(uTime * 1.1 + aP.w * 31.0)) * 0.6 * life;
          c.y = max(c.y, aP.z * 0.02);
          float sp = uTime * (2.0 + aP.w * 3.0) + aP.w * 50.0;
          mat3 rot = mat3(cos(sp), sin(sp) * 0.3, sin(sp), 0.0, 1.0, 0.0, -sin(sp), 0.4, cos(sp));
          float vis = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.92, 1.0, life));
          vec3 transformed = c + rot * position * vis;
          vPC = aC;`);
        sh.fragmentShader = 'varying vec3 vPC;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vPC;');
      };
      mat.customProgramCacheKey = () => 'petals';
      const ig = new THREE.InstancedBufferGeometry().copy(g); ig.instanceCount = Np; track(ig);
      const mesh = new THREE.Mesh(ig, mat); mesh.frustumCulled = false; mesh.name = 'falling-petals';
      group.add(mesh); out.petals = mesh;
    }
    // paper lanterns in the park cherries (glow at night)
    const lanterns = [];
    for (const r of recs) if (SPECIES[r.t.species].lanterns && r.t.zone === 'park') for (const p of r.model.m.lanterns) {
      const c = Math.cos(r.t.rot), s = Math.sin(r.t.rot);
      lanterns.push([r.x + (p[0] * c + p[2] * s) * r.s, r.y + p[1] * r.s - 0.35, r.z + (-p[0] * s + p[2] * c) * r.s]);
    }
    if (lanterns.length) {
      const g = track(new THREE.SphereGeometry(0.16, 10, 8)); g.scale(1, 1.25, 1);
      const mat = track(new THREE.MeshStandardMaterial({ color: 0xd8402a, emissive: 0xff7a30, emissiveIntensity: 0.3, roughness: 0.7 }));
      const im = new THREE.InstancedMesh(g, mat, lanterns.length);
      lanterns.forEach((p, k) => im.setMatrixAt(k, new THREE.Matrix4().makeTranslation(p[0], p[1], p[2])));
      im.name = 'cherry-lanterns'; group.add(im); out.lanternMat = mat;
    }
    // tree pits (grate + soil) and planter boxes
    const pits = recs.filter((r) => r.t.pit);
    if (pits.length) {
      const cv = mkCanvas(256, 256), g2 = cv.getContext('2d');
      g2.clearRect(0, 0, 256, 256); g2.fillStyle = '#2a2a2a';
      g2.fillRect(0, 0, 256, 18); g2.fillRect(0, 238, 256, 18); g2.fillRect(0, 0, 18, 256); g2.fillRect(238, 0, 18, 256);
      g2.strokeStyle = '#2a2a2a'; g2.lineWidth = 9;
      for (let r = 40; r < 128; r += 22) { g2.beginPath(); g2.arc(128, 128, r, 0, Math.PI * 2); g2.stroke(); }
      for (let a = 0; a < 16; a++) { g2.beginPath(); g2.moveTo(128 + Math.cos(a / 16 * 6.283) * 34, 128 + Math.sin(a / 16 * 6.283) * 34); g2.lineTo(128 + Math.cos(a / 16 * 6.283) * 181, 128 + Math.sin(a / 16 * 6.283) * 181); g2.stroke(); }
      g2.clearRect(98, 98, 60, 60); g2.beginPath(); g2.arc(128, 128, 34, 0, 6.283); g2.stroke();
      const tex = track(canvasTexture(cv, { srgb: true }));
      const grateMat = track(std({ map: tex, alphaTest: 0.5, metalness: 0.6, roughness: 0.55, color: 0x8a8a88, polygonOffset: true, polygonOffsetFactor: -2 }));
      const pg = track(new THREE.PlaneGeometry(1.8, 1.8)); pg.rotateX(-Math.PI / 2);
      const soil = new THREE.InstancedMesh(pg, materials().soil, pits.length);
      const grate = new THREE.InstancedMesh(pg, grateMat, pits.length);
      pits.forEach((r, k) => { soil.setMatrixAt(k, new THREE.Matrix4().makeTranslation(r.x, r.y + 0.004, r.z)); grate.setMatrixAt(k, new THREE.Matrix4().makeTranslation(r.x, r.y + 0.012, r.z)); });
      soil.receiveShadow = grate.receiveShadow = true; soil.name = 'tree-pit-soil'; grate.name = 'tree-pit-grates';
      group.add(soil, grate);
    }
    return out;
  }

  // ------------------------------------------------------------------ low planting
  function buildLow(tier) {
    const group = new THREE.Group(); group.name = 'low-planting'; root.add(group);
    const fadeFar = tier.id === 'low' ? [40, 55] : [60, 78];
    const leafMat = track(makeTreeMaterial({ map: atlas }, { leaf: true, staticFade: fadeFar, transK: 0.5 }));
    const leafDepth = makeTreeDepthMaterial(atlas, true); track(leafDepth);
    const M = materials();
    const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    const inst = (species, list, { shadow = false } = {}) => {
      if (!list.length) return null;
      const m = buildModel(species, 0, { budget: 4000, seed: 3 });
      const geo = track(toGeometry(m.lod0.leaf));
      const im = new THREE.InstancedMesh(geo, leafMat, list.length);
      const m4 = new THREE.Matrix4();
      list.forEach((p, k) => { q.setFromAxisAngle(Y, p.rot || 0); m4.compose(new THREE.Vector3(p.x, (p.y ?? ctx.groundAt(p.x, p.z)) , p.z), q, new THREE.Vector3(p.sx ?? p.scale ?? 1, p.scale ?? 1, p.scale ?? 1)); im.setMatrixAt(k, m4); });
      im.castShadow = shadow; im.receiveShadow = true; im.customDepthMaterial = leafDepth; im.name = `low-${species}`;
      im.computeBoundingSphere();
      group.add(im);
      if (m.lod0.bark.triCount && species === 'bougainvillea') {
        const bg = track(toGeometry(m.lod0.bark));
        const bset = barkSet('generic');
        const bmat = track(makeTreeMaterial({ map: bset.map, normalMap: bset.normalMap }, { staticFade: fadeFar }));
        const bm = new THREE.InstancedMesh(bg, bmat, list.length);
        list.forEach((p, k) => { q.setFromAxisAngle(Y, p.rot || 0); m4.compose(new THREE.Vector3(p.x, ctx.groundAt(p.x, p.z), p.z), q, new THREE.Vector3(1, 1, 1)); bm.setMatrixAt(k, m4); });
        bm.name = 'low-bougainvillea-stems'; group.add(bm);
      }
      return im;
    };
    const by = (s) => low.plants.filter((p) => p.species === s);
    for (const s of ['marigold', 'rose', 'jasmine', 'croton']) {
      const pots = low.pots.filter((p) => p.species === s).map((p) => ({ x: p.x, z: p.z, y: ctx.groundAt(p.x, p.z) + 0.52, rot: p.rot, scale: 0.85 }));
      inst(s, [...by(s), ...pots]);
    }
    const hedges = low.hedges.map((h) => ({ x: h.x, z: h.z, rot: h.rot, sx: h.len / 3, scale: 1 }));
    inst('hedge', hedges, { shadow: true });
    inst('bougainvillea', low.drapes.map((d) => ({ ...d })), { shadow: true });
    // bed soil + concrete edging
    const soilG = [], edgeG = [];
    for (const b of low.beds) {
      const g = new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0); g.rotateX(-Math.PI / 2); g.translate((b.x0 + b.x1) / 2, 0.02, (b.z0 + b.z1) / 2);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, g.attributes.position.getX(k) / 1.5, g.attributes.position.getZ(k) / 1.5);
      soilG.push(g);
      for (const [x0, z0, x1, z1] of [[b.x0 - 0.1, b.z0 - 0.1, b.x1 + 0.1, b.z0], [b.x0 - 0.1, b.z1, b.x1 + 0.1, b.z1 + 0.1], [b.x0 - 0.1, b.z0, b.x0, b.z1], [b.x1, b.z0, b.x1 + 0.1, b.z1]]) {
        const e = new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0); e.translate((x0 + x1) / 2, 0.05, (z0 + z1) / 2); edgeG.push(e);
      }
    }
    // planter boxes: median planters + bamboo planters
    const planters = [...low.planters];
    for (const t of trees) if (t.planter) planters.push({ x: t.x, z: t.z, w: 1.7, d: 1.4, h: 0.45 });
    for (const p of planters) {
      const y0 = ctx.groundAt(p.x, p.z) + (p.raised || 0);
      const e = new THREE.BoxGeometry(p.w, p.h, p.d); e.translate(p.x, y0 + p.h / 2, p.z); edgeG.push(e);
      const g = new THREE.PlaneGeometry(p.w - 0.16, p.d - 0.16); g.rotateX(-Math.PI / 2); g.translate(p.x, y0 + p.h - 0.03, p.z); soilG.push(g);
      ctx.colliders.addBox(p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2, { y1: y0 + p.h, tag: 'planter' });
    }
    const merge = (arr) => { const { mergeGeometries } = THREE_BGU; return mergeGeometries(arr.map((g) => g.toNonIndexed())); };
    if (soilG.length) { const g = track(merge(soilG)); const m = new THREE.Mesh(g, M.soil); m.receiveShadow = true; m.name = 'bed-soil'; group.add(m); }
    if (edgeG.length) { const g = track(merge(edgeG)); const m = new THREE.Mesh(g, M.concrete); m.receiveShadow = true; m.castShadow = true; m.name = 'bed-edging'; group.add(m); }
    // terracotta pots
    if (low.pots.length) {
      const pts = [[0.0, 0], [0.2, 0], [0.24, 0.05], [0.3, 0.5], [0.33, 0.52], [0.33, 0.56], [0.29, 0.56], [0.27, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
      const pg = track(new THREE.LatheGeometry(pts, 18));
      const pm = track(std({ color: 0xa4553a, roughness: 0.85 }));
      const im = new THREE.InstancedMesh(pg, pm, low.pots.length);
      low.pots.forEach((p, k) => { im.setMatrixAt(k, new THREE.Matrix4().makeTranslation(p.x, ctx.groundAt(p.x, p.z), p.z)); ctx.colliders.addCircle(p.x, p.z, 0.34, { y1: 0.6, tag: 'pot' }); });
      im.castShadow = true; im.receiveShadow = true; im.name = 'pots'; group.add(im);
    }
    for (const h of low.hedges) ctx.colliders.addBox(h.x - h.len / 2, h.z - 0.35, h.x + h.len / 2, h.z + 0.35, { y1: 0.8, tag: 'hedge' });
    return { group };
  }

  const tier0 = ctx.tier;
  await buildAll(tier0);

  // ------------------------------------------------------------------ per-frame
  ctx.addSystem('flora-lod', (dt) => sys?.tick(dt), { hz: 15 });
  ctx.addSystem('flora', (dt, t) => {
    FADE.uFadeCam.value.copy(ctx.camera.position);
    grass?.update(dt, t);
    if (sys?.extras?.lanternMat) sys.extras.lanternMat.emissiveIntensity = 0.15 + U.uNight.value * 3.2;
  });
  let dewAcc = 0;
  ctx.addSystem('flora-dew', () => {
    const w = ctx.services.weather?.get?.(); if (!w || !grass) return;
    const morning = w.hour > 4.5 && w.hour < 10.5 ? 1 : 0;
    const el = w.sunEl ?? 0;
    const k = morning * THREE.MathUtils.smoothstep(el, -4, 3) * (1 - THREE.MathUtils.smoothstep(el, 14, 28)) * (1 - Math.min(1, (w.rain || 0) * 3));
    dewAcc += (k - dewAcc) * 0.5; grass.setDew(dewAcc);
  }, { hz: 2 });
  ctx.bus.on('boot:done', () => { try { grass?.rebake(); sys?.refreshY(); } catch (e) { report('flora:rebake', e); } });
  ctx.bus.on('tier:change', async (t) => {
    if (!t || !grass) return;
    grass.setTier(ctx.settings.grass === false ? { grass: 0 } : t);
  });

  return {
    trees,
    species: SPECIES,
    addTrampler: (fn) => grass?.addTrampler(fn),
    /** Clear grass under a footprint: {rect}|{circle}|{path:{pts,width}}|{fn}. */
    maskGrass: (shape) => grass?.mask(shape),
    isLawnAt: (x, z) => grass?.isLawnAt(x, z),
    stats() {
      const g = grass?.stats() || {};
      const lod = [0, 0, 0];
      if (sys) for (const r of sys.recs) if (r.lod >= 0) lod[r.lod]++;
      return { trees: trees.length, heroTrees: trees.filter((t) => t.hero).length, rendered: sys?.recs.length || 0, drawnTrees: sys?.drawn() || 0,
        lod0: lod[0], lod1: lod[1], impostor: lod[2], models: sys?.models.length || 0,
        tris0: Object.fromEntries((sys?.models || []).map((m) => [m.key, m.m.tris0])), grass: g };
    },
    dispose() { sys?.dispose(); grass?.dispose(); for (const d of disposables) d.dispose?.(); ctx.scene.remove(root); },
  };
}
import * as THREE_BGU from 'three/examples/jsm/utils/BufferGeometryUtils.js';
