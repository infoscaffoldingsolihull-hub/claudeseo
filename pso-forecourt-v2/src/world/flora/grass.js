// GRASS (WS2.2) — GPU-instanced blades. Each draw is one blade-set geometry
// (N blades, merged once at boot) instanced per 16 x 16 m chunk; every blade's
// position, shape and colour comes from the chunk origin + blade id in the vertex
// shader, so the CPU only uploads the visible chunk list (a few floats).
//   near ring  (< 20 m): 5-segment curved blades, full density
//   mid ring   (< 52 m): 3-segment blades, 40 % of the ids (the same blades)
//   far        : nothing — the lawn texture carries the colour; blades shrink to
//                zero height over 40–52 m so the hand-off never pops.
// A lawn mask texture (site grid, 0.5 m) keeps grass off paving, roads, buildings,
// beds and the lake; other modules' collider footprints are subtracted at boot.
import * as THREE from 'three';
import { U } from '../../engine/materials.js';
import { SITE, ZONES, GATES, pavedRects } from '../../site/plan.js';
import { WIND_GLSL } from './treemat.js';
import { tileRect, TILE } from '../../sim/floraSpecies.js';
import { makeNoise2 } from '../../engine/noise.js';

const CH = 16;               // chunk size (m)
const RES = 0.5;             // mask resolution (m per texel)
const DOM = { x0: SITE.x0 - 1, z0: SITE.z0 - 1, x1: SITE.x1 + 1, z1: SITE.z1 + 1 };
const NEAR_R = 20, MID_R = 52;
const MAX_TR = 12;

function bladeGeometry(nBlades, segs) {
  const vpb = segs * 2 + 1;
  const pos = new Float32Array(nBlades * vpb * 3), id = new Float32Array(nBlades * vpb);
  const idx = new Uint32Array(nBlades * ((segs - 1) * 6 + 3));
  let v = 0, k = 0;
  for (let b = 0; b < nBlades; b++) {
    const base = v;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      pos[v * 3] = -1; pos[v * 3 + 1] = t; id[v++] = b;
      pos[v * 3] = 1; pos[v * 3 + 1] = t; id[v++] = b;
    }
    pos[v * 3] = 0; pos[v * 3 + 1] = 1; id[v++] = b;
    for (let s = 0; s < segs - 1; s++) { const a = base + s * 2; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + 3; idx[k++] = a; idx[k++] = a + 3; idx[k++] = a + 2; }
    const a = base + (segs - 1) * 2; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + 2;
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aId', new THREE.BufferAttribute(id, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function flowerGeometry(n) {
  // two crossed quads per flower; position.z = quad index
  const pos = [], id = [], uv = [], idx = [];
  const R = tileRect(TILE.wildflower);
  for (let b = 0; b < n; b++) for (let q = 0; q < 2; q++) {
    const base = pos.length / 3;
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, y, q); id.push(b); uv.push(R.u0 + R.du * (x * 0.5 + 0.5), R.v0 + R.dv * y); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const GRASS_VERT_DECL = /* glsl */`
attribute float aId; attribute vec2 aChunk;
uniform sampler2D uMask; uniform sampler2D uHgt; uniform vec4 uDom; uniform vec4 uTr[${MAX_TR}];
uniform float uMidN; uniform vec2 uFadeFar; uniform float uExtraFade; uniform float uWidth; uniform float uWetG;
varying vec3 vGCol; varying float vGT; varying vec3 vGW;
${WIND_GLSL}
uint gPcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float gRnd(inout uint s){ s = gPcg(s); return float(s) / 4294967295.0; }
vec3 gPos; vec3 gNrm; vec3 gRoot; float gHk; float gWild;
void grassBlade(){
  ivec2 ci = ivec2(floor(aChunk / ${CH}.0 + 0.5));
  uint s = gPcg(uint(ci.x + 4096) * 73856093u ^ uint(ci.y + 4096) * 19349663u ^ uint(aId) * 83492791u);
  vec2 p = aChunk + vec2(gRnd(s), gRnd(s)) * ${CH}.0;
  // clumps: pull blades toward hashed clump centres
  vec2 cell = floor(p / 1.4);
  vec2 cc = (cell + vec2(fwHash(cell), fwHash(cell + 17.3))) * 1.4;
  p = mix(p, cc, 0.3 * fwHash(cell + 3.1));
  vec2 muv = (p - uDom.xy) * uDom.zw;
  vec4 m = texture(uMask, muv);
  float gh = texture(uHgt, muv).r;
  float lawn = m.r, green = m.g, wild = m.b;
  float r3 = gRnd(s), r4 = gRnd(s), r5 = gRnd(s), r6 = gRnd(s), r7 = gRnd(s), r8 = gRnd(s);
  vec3 root = vec3(p.x, gh, p.y);
  float dist = length(root - cameraPosition);
  float fade = 1.0 - smoothstep(uFadeFar.x, uFadeFar.y, dist);
  if (aId >= uMidN) fade *= 1.0 - smoothstep(uExtraFade - 6.0, uExtraFade, dist);
  float keep = step(r3, lawn * 1.05 - 0.02);
  float H = mix(0.1, 0.26, r4) * (0.8 + 0.9 * wild) * (0.75 + 0.4 * green) * fade * keep;
  // lean, wind gusts (advected waves), wetness droop, trample
  float yaw = r7 * 6.2831;
  vec2 lean = vec2(cos(r6 * 6.2831), sin(r6 * 6.2831)) * (0.15 + 0.35 * r5);
  float gust = fwGust(p);
  float wave = sin(dot(p, uWind.xy) * 0.45 - uTime * (1.5 + uWind.z * 5.0)) * 0.5 + 0.5;
  float ws = uWind.z * (0.35 + 0.65 * gust) * (0.6 + 0.6 * wave);
  vec2 bend = lean * (1.0 + uWetG * 0.9) + uWind.xy * (ws * 1.5 + 0.05 * sin(uTime * 2.3 + r8 * 6.28));
  float tk = 0.0; vec2 tdir = vec2(0.0);
  for (int i = 0; i < ${MAX_TR}; i++) {
    vec4 tr = uTr[i];
    if (tr.w <= 0.0) continue;
    vec2 dv = p - tr.xy; float d = length(dv);
    float k = tr.w * (1.0 - smoothstep(tr.z * 0.45, tr.z, d));
    if (k > tk) { tk = k; tdir = dv / max(d, 1e-3); }
  }
  bend = mix(bend, tdir * 1.55, tk);
  float ang = min(length(bend), 1.5);
  vec2 bd = ang > 1e-4 ? normalize(bend) : vec2(1.0, 0.0);
  vec3 bdir = vec3(bd.x, 0.0, bd.y);
  vec3 wdir = vec3(cos(yaw), 0.0, sin(yaw));
  float t = position.y;
  float th = ang * pow(t, 1.4);
  vec3 tang = bdir * sin(th) + vec3(0.0, cos(th), 0.0);
  float w = uWidth * (0.7 + 0.6 * r8) * pow(1.0 - t, 0.7) * (H > 0.0 ? 1.0 : 0.0);
  gPos = root + wdir * position.x * w * 0.5 + bdir * H * t * sin(th * 0.85) + vec3(0.0, H * t * cos(th * 0.85), 0.0);
  vec3 n = normalize(cross(wdir, tang));
  if (dot(n, cameraPosition - gPos) < 0.0) n = -n;
  gNrm = normalize(n * 0.45 + vec3(0.0, 0.75, 0.0) + bdir * 0.15);
  // colour: healthy lawn green, straw toward dry edges, per-blade hue
  float dry = clamp((1.0 - green) * 0.9 + (r4 - 0.5) * 0.35 + (r8 - 0.5) * 0.2, 0.0, 1.0);
  vec3 cG = mix(vec3(0.045, 0.11, 0.018), vec3(0.075, 0.15, 0.025), r5);
  vec3 cS = vec3(0.24, 0.19, 0.07);
  vGCol = mix(cG, cS, dry * 0.85) * mix(1.0, 0.7, uWetG);
  vGT = t; vGW = gPos; gRoot = root; gHk = H; gWild = wild;
}
`;

function patchGrass(mat, uniforms, flower) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.uTime = U.uTime; shader.uniforms.uWind = U.uWind;
    shader.uniforms.uCloudShadow = U.uCloudShadow; shader.uniforms.uCloudShadowK = U.uCloudShadowK; shader.uniforms.uCloudExtent = U.uCloudExtent;
    shader.vertexShader = GRASS_VERT_DECL + shader.vertexShader
      .replace('#include <beginnormal_vertex>', flower ? `grassBlade();
        { // flower: rigid crossed quads on wild (park) lawn only
          float yaw2 = position.z * 1.5708 + fwHash(gRoot.xz) * 3.14;
          vec3 wd = vec3(cos(yaw2), 0.0, sin(yaw2));
          float sz = 0.16 + fwHash(gRoot.xz + 3.0) * 0.1;
          float vis = step(0.001, gHk) * step(0.55, gWild) * (1.0 - smoothstep(14.0, 20.0, length(gRoot - cameraPosition)));
          vec2 sway = uWind.xy * uWind.z * 0.25 * position.y + vec2(sin(uTime * 1.7 + gRoot.x), cos(uTime * 1.3 + gRoot.z)) * 0.03 * position.y;
          gPos = gRoot + (wd * position.x * sz * 0.5 + vec3(sway.x, position.y * sz * 1.6, sway.y)) * vis;
          gNrm = vec3(0.0, 1.0, 0.0);
        }
        vec3 objectNormal = gNrm;` : 'grassBlade();\nvec3 objectNormal = gNrm;')
      .replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
    shader.fragmentShader = `uniform float uDew; uniform sampler2D uCloudShadow; uniform float uCloudShadowK; uniform float uCloudExtent;
      varying vec3 vGCol; varying float vGT; varying vec3 vGW;
      float gfHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n` + shader.fragmentShader
      .replace('#include <color_fragment>', flower ? '#include <color_fragment>' : `#include <color_fragment>
        diffuseColor.rgb = vGCol * mix(1.0, 1.35, vGT) * mix(0.32, 1.0, smoothstep(0.0, 0.5, vGT));`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float cs = texture2D(uCloudShadow, vGW.xz / uCloudExtent + 0.5).r; float k = mix(1.0, cs, uCloudShadowK);
          reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k;
        #if NUM_DIR_LIGHTS > 0
          vec3 Ld = directionalLights[0].direction;
          float back = pow(clamp(dot(geometryViewDir, -Ld), 0.0, 1.0), 4.0) * vGT;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.3, 0.6) * directionalLights[0].color * back * 0.9 * k;
          float sheen = pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 3.0) * vGT * 0.12;
          reflectedLight.directSpecular += directionalLights[0].color * sheen * k;
          float sp = step(0.985, gfHash(floor(vGW.xz * 50.0) + floor(geometryViewDir.xy * 6.0))) * uDew * smoothstep(0.3, 0.9, vGT);
          reflectedLight.directSpecular += directionalLights[0].color * sp * 2.5;
        #endif
        }`);
  };
  mat.customProgramCacheKey = () => 'grass' + (flower ? 'F' : 'B');
}

export function createGrass(ctx, low, atlas) {
  const W = Math.round((DOM.x1 - DOM.x0) / RES), H = Math.round((DOM.z1 - DOM.z0) / RES);
  const mask = new Uint8Array(W * H * 4);
  const hgt = new Float32Array(W * H);
  const base = new Uint8Array(W * H); // static lawn (1) from the plan
  const maskTex = new THREE.DataTexture(mask, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  maskTex.minFilter = maskTex.magFilter = THREE.LinearFilter; maskTex.needsUpdate = true;
  const hgtTex = new THREE.DataTexture(hgt, W, H, THREE.RedFormat, THREE.FloatType);
  hgtTex.minFilter = hgtTex.magFilter = THREE.NearestFilter; hgtTex.needsUpdate = true;
  const T = (x, z) => [Math.floor((x - DOM.x0) / RES), Math.floor((z - DOM.z0) / RES)];
  const fillRect = (arr, x0, z0, x1, z1, v) => {
    const [a, b] = T(x0, z0), [c, d] = T(x1, z1);
    for (let j = Math.max(0, b); j <= Math.min(H - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(W - 1, c); i++) arr[j * W + i] = v;
  };
  // ---- static lawn from the plan (matches placement.isLawn)
  fillRect(base, SITE.x0, SITE.z0, SITE.x1, SITE.z1, 1);
  for (const p of pavedRects()) fillRect(base, p.x0, p.z0, p.x1, p.z1, 0);
  const B = ZONES.building; fillRect(base, B.x0 - 0.5, B.z0 - 0.5, B.x1 + 0.5, B.z1 + 0.5, 0);
  for (const g of [GATES.in, GATES.out]) fillRect(base, g.x0, SITE.z0 - 1, g.x1, SITE.z0 + 7, 0);
  fillRect(base, SITE.x0, ZONES.parkWall.z - 0.4, SITE.x1, ZONES.parkWall.z + 0.4, 0);
  const L = ZONES.lake;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = DOM.x0 + (i + 0.5) * RES, z = DOM.z0 + (j + 0.5) * RES;
    const a = (x - L.cx) / (L.rx + 0.4), b = (z - L.cz) / (L.rz + 0.4);
    if (a * a + b * b <= 1) base[j * W + i] = 0;
  }
  const irrigated = new Uint8Array(W * H); // beds and hedges: no grass, but they keep nearby lawn green
  for (const b of low.beds) fillRect(irrigated, b.x0 - 0.15, b.z0 - 0.15, b.x1 + 0.15, b.z1 + 0.15, 1);
  for (const h of low.hedges) fillRect(irrigated, h.x - h.len / 2, h.z - 0.45, h.x + h.len / 2, h.z + 0.45, 1);
  const extraMasks = []; // runtime subtractions (other modules)
  const noise = makeNoise2(901);

  function rebake() {
    const lawn = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) lawn[k] = base[k] && !irrigated[k] ? 1 : 0;
    // subtract other modules' footprints: colliders + explicit masks
    const C = ctx.colliders;
    for (const b of C.boxes) if (b.tag !== 'boundary') fillRect(lawn, b.x0 - 0.15, b.z0 - 0.15, b.x1 + 0.15, b.z1 + 0.15, 0);
    for (const c of C.circles) if (c.tag !== 'tree') fillRect(lawn, c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, 0);
    for (const m of extraMasks) applyMask(lawn, m);
    // distance (metres) to the nearest dry edge, irrigated beds count as green
    const INF = 1e4, dist = new Float32Array(W * H);
    for (let k = 0; k < W * H; k++) dist[k] = lawn[k] || irrigated[k] ? INF : 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (i) dist[k] = Math.min(dist[k], dist[k - 1] + 1); if (j) dist[k] = Math.min(dist[k], dist[k - W] + 1); }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; if (i < W - 1) dist[k] = Math.min(dist[k], dist[k + 1] + 1); if (j < H - 1) dist[k] = Math.min(dist[k], dist[k + W] + 1); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = DOM.x0 + (i + 0.5) * RES, z = DOM.z0 + (j + 0.5) * RES;
      const park = z > ZONES.parkWall.z + 0.5;
      const n = noise.fbm(x * 0.05, z * 0.05, 3) * 0.5 + 0.5;
      const green = Math.min(1, (dist[k] * RES) / 5) * (0.75 + 0.25 * n);
      const wild = park ? Math.min(1, Math.max(0, (n - 0.35) * 2.2)) * Math.min(1, dist[k] * RES / 3) : 0;
      mask[k * 4] = lawn[k] ? 255 : 0;
      mask[k * 4 + 1] = Math.round(green * 255);
      mask[k * 4 + 2] = Math.round(wild * 255);
      mask[k * 4 + 3] = 255;
      hgt[k] = lawn[k] ? ctx.groundAt(x, z) : 0;
    }
    maskTex.needsUpdate = true; hgtTex.needsUpdate = true;
    // chunks that contain lawn
    chunks.length = 0;
    for (let cz = Math.floor(DOM.z0 / CH); cz * CH < DOM.z1; cz++) for (let cx = Math.floor(DOM.x0 / CH); cx * CH < DOM.x1; cx++) {
      let any = 0;
      const [a, b] = T(cx * CH, cz * CH), [c, d] = T(cx * CH + CH, cz * CH + CH);
      for (let j = Math.max(0, b); j < Math.min(H, d) && !any; j++) for (let i = Math.max(0, a); i < Math.min(W, c); i++) if (lawn[j * W + i]) { any = 1; break; }
      if (any) chunks.push({ x: cx * CH, z: cz * CH, box: new THREE.Box3(new THREE.Vector3(cx * CH - 1, -0.5, cz * CH - 1), new THREE.Vector3(cx * CH + CH + 1, 1.5, cz * CH + CH + 1)) });
    }
    lawnArr = lawn;
  }
  function applyMask(lawn, m) {
    if (m.rect) fillRect(lawn, m.rect.x0, m.rect.z0, m.rect.x1, m.rect.z1, 0);
    if (m.circle) { const { x, z, r } = m.circle; const [a, b] = T(x - r, z - r), [c, d] = T(x + r, z + r); for (let j = Math.max(0, b); j <= Math.min(H - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(W - 1, c); i++) { const px = DOM.x0 + (i + 0.5) * RES, pz = DOM.z0 + (j + 0.5) * RES; if ((px - x) ** 2 + (pz - z) ** 2 <= r * r) lawn[j * W + i] = 0; } }
    if (m.path) { const { pts, width } = m.path; for (let s = 0; s < pts.length - 1; s++) { const [ax, az] = pts[s], [bx, bz] = pts[s + 1]; const Ls = Math.hypot(bx - ax, bz - az); for (let u = 0; u <= Ls; u += RES * 0.5) applyMask(lawn, { circle: { x: ax + (bx - ax) * u / Ls, z: az + (bz - az) * u / Ls, r: width / 2 } }); } }
    if (m.fn) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (lawn[j * W + i] && m.fn(DOM.x0 + (i + 0.5) * RES, DOM.z0 + (j + 0.5) * RES)) lawn[j * W + i] = 0;
  }
  let lawnArr = null;
  const chunks = [];

  // ---- meshes
  const uniforms = {
    uMask: { value: maskTex }, uHgt: { value: hgtTex }, uDom: { value: new THREE.Vector4(DOM.x0, DOM.z0, 1 / (DOM.x1 - DOM.x0), 1 / (DOM.z1 - DOM.z0)) },
    uTr: { value: Array.from({ length: MAX_TR }, () => new THREE.Vector4()) },
    uMidN: { value: 0 }, uFadeFar: { value: new THREE.Vector2(40, MID_R) }, uExtraFade: { value: NEAR_R }, uWidth: { value: 0.04 }, uWetG: { value: 0 }, uDew: { value: 0 },
  };
  const bladeMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  patchGrass(bladeMat, uniforms, false);
  const flowerMat = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide });
  patchGrass(flowerMat, uniforms, true);
  const group = new THREE.Group(); group.name = 'grass'; ctx.scene.add(group);
  let near = null, mid = null, flw = null, nearN = 0, midN = 0;
  const MAXC = 96;
  function mkMesh(geo, mat, name) {
    geo.setAttribute('aChunk', new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 2), 2).setUsage(THREE.DynamicDrawUsage));
    geo.instanceCount = 0;
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.name = name;
    group.add(m); return m;
  }
  function setTier(tier) {
    for (const m of [near, mid, flw]) if (m) { group.remove(m); m.geometry.dispose(); }
    near = mid = flw = null;
    const budget = tier.grass || 0;
    if (!budget) return;
    nearN = Math.min(40000, Math.round(budget / 9.6));
    midN = Math.round(nearN * 0.4);
    const dens = nearN / (CH * CH);
    uniforms.uWidth.value = Math.min(0.07, Math.max(0.022, 0.045 * Math.sqrt(60 / dens)));
    uniforms.uMidN.value = midN;
    near = mkMesh(bladeGeometry(nearN, 5), bladeMat, 'grass-near');
    mid = mkMesh(bladeGeometry(midN, 3), bladeMat, 'grass-mid');
    flw = mkMesh(flowerGeometry(Math.max(40, Math.round(nearN * 0.012))), flowerMat, 'grass-flowers');
  }

  // ---- tramplers: analytic, with a fading trail so blades spring back in ~1 s
  const trFns = [];
  const stamps = []; // {x,z,r,t}
  const last = new Map();
  function updateTramplers(t) {
    const live = [];
    const push = (o, key) => {
      if (!o) return;
      live.push(o);
      const l = last.get(key);
      if (!l || Math.hypot(l.x - o.x, l.z - o.z) > 0.3) { stamps.push({ x: o.x, z: o.z, r: o.r || 0.6, t }); last.set(key, { x: o.x, z: o.z }); }
    };
    if (ctx.mode === 'foot' && ctx.playerPos) push({ x: ctx.playerPos.x, z: ctx.playerPos.z, r: 0.55 }, 'player');
    if (ctx.mode === 'drone' && ctx.camera.position.y < 7) push({ x: ctx.camera.position.x, z: ctx.camera.position.z, r: 3 * (1 - ctx.camera.position.y / 7) + 0.8, k: 0.7 }, 'drone');
    trFns.forEach((f, i) => { let o; try { o = f(); } catch { o = null; } if (Array.isArray(o)) o.forEach((q, j) => push(q, `f${i}.${j}`)); else push(o, `f${i}`); });
    while (stamps.length && t - stamps[0].t > 1.3) stamps.shift();
    while (stamps.length > 64) stamps.shift();
    const U4 = uniforms.uTr.value;
    let n = 0;
    for (const o of live) { if (n >= MAX_TR) break; U4[n++].set(o.x, o.z, o.r || 0.6, o.k ?? 1); }
    for (let i = stamps.length - 1; i >= 0 && n < MAX_TR; i--) {
      const s = stamps[i], age = t - s.t;
      const k = 1 - smoothstep(0.15, 1.1, age); // spring back over ~1 s
      if (k > 0.02) U4[n++].set(s.x, s.z, s.r, k * 0.85);
    }
    for (; n < MAX_TR; n++) U4[n].w = 0;
  }
  const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---- per frame: visible chunk lists
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4();
  let visible = 0;
  function update(dt, t) {
    updateTramplers(t);
    uniforms.uWetG.value = U.uWet.value;
    if (!near || !ctx.settings.grass) { if (near) near.visible = mid.visible = flw.visible = false; visible = 0; return; }
    const cam = ctx.camera;
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    const cx = cam.position.x, cz = cam.position.z, cy = Math.max(0, cam.position.y);
    const na = near.geometry.attributes.aChunk.array, ma = mid.geometry.attributes.aChunk.array, fa = flw.geometry.attributes.aChunk.array;
    let nn = 0, nm = 0;
    if (cy < MID_R) for (const c of chunks) {
      const dx = Math.max(c.x - cx, 0, cx - c.x - CH), dz = Math.max(c.z - cz, 0, cz - c.z - CH);
      const d = Math.hypot(dx, dz, cy);
      if (d > MID_R || !frustum.intersectsBox(c.box)) continue;
      if (d < NEAR_R && nn < MAXC) { na[nn * 2] = c.x; na[nn * 2 + 1] = c.z; fa[nn * 2] = c.x; fa[nn * 2 + 1] = c.z; nn++; }
      else if (nm < MAXC) { ma[nm * 2] = c.x; ma[nm * 2 + 1] = c.z; nm++; }
    }
    near.geometry.instanceCount = nn; mid.geometry.instanceCount = nm; flw.geometry.instanceCount = nn;
    for (const m of [near, mid, flw]) { const a = m.geometry.attributes.aChunk; a.needsUpdate = true; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(nn, nm) * 2); }
    near.visible = nn > 0; mid.visible = nm > 0; flw.visible = nn > 0;
    visible = nn * nearN + nm * midN;
  }
  function setDew(v) { uniforms.uDew.value = v; }

  return {
    group, rebake, setTier, update, setDew, uniforms,
    addTrampler(fn) { trFns.push(fn); return () => { const i = trFns.indexOf(fn); if (i >= 0) trFns.splice(i, 1); }; },
    /** Remove grass under a footprint: {rect:{x0,z0,x1,z1}} | {circle:{x,z,r}} | {path:{pts:[[x,z]..], width}} | {fn:(x,z)=>bool} */
    mask(m) { extraMasks.push(m); if (lawnArr) { applyMask(lawnArr, m); for (let k = 0; k < W * H; k++) if (!lawnArr[k]) mask[k * 4] = 0; maskTex.needsUpdate = true; } },
    isLawnAt(x, z) { if (!lawnArr) return false; const [i, j] = T(x, z); return i >= 0 && j >= 0 && i < W && j < H && !!lawnArr[j * W + i]; },
    stats: () => ({ chunks: chunks.length, bladesPerNearChunk: nearN, bladesPerMidChunk: midN, visibleBlades: visible, tramplers: stamps.length }),
    dispose() { for (const m of [near, mid, flw]) if (m) m.geometry.dispose(); bladeMat.dispose(); flowerMat.dispose(); maskTex.dispose(); hgtTex.dispose(); ctx.scene.remove(group); },
  };
}
