// WATER — the PSO Bagh lake. A MeshStandardMaterial patched with:
//  * Gerstner waves in the vertex shader (4 wind-aligned components from the
//    pure model in src/sim/waves.js; storms whip the surface), faded to zero
//    at the shore so the stone rim never gaps,
//  * depth colour from the lake bowl (shallow jade -> deep teal), shoreline foam,
//  * interactive ripples (16-slot ring buffer: player, ducks, koi, drone
//    downwash) and rain rings driven by U.uRainRipple,
//  * fresnel reflection of the sky environment map through the standard PBR
//    path, plus a true planar reflection on High/Ultra,
//  * a bed with parallax caustics, so the shallow basin reads as deep water.
// Also: a small waterfall with a scrolling sheet, spray and mist.
import * as THREE from 'three';
import { U } from './materials.js';
import { waveParams, heightAt as waveHeight, shoreFade, ellipseNorm } from '../sim/waves.js';

const NR = 16;
const GLSL_COMMON = /* glsl */`
uniform vec4 uLake; uniform vec3 uIsland; uniform vec4 uWv[4]; uniform vec4 uWa[4]; uniform float uWTime;
uniform vec4 uRip[${NR}];
float lakeE(vec2 p){ vec2 q = (p - uLake.xy) / uLake.zw; return length(q); }
float islandD(vec2 p){ return length(p - uIsland.xy) - uIsland.z; }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

export function createWater(ctx, lake, opts = {}) {
  const { scene } = ctx;
  const Y = opts.y ?? 0.14;
  const island = opts.island || { x: 0, z: 0, r: 0 };
  const group = new THREE.Group(); group.name = 'lake';
  const rings = 34, segs = 120;
  // polar ellipse grid (denser near shore)
  const pos = [], idx = [];
  for (let r = 0; r <= rings; r++) {
    const k = 1 - Math.pow(1 - r / rings, 1.6);
    for (let s = 0; s < segs; s++) { const a = (s / segs) * Math.PI * 2; pos.push(lake.cx + Math.cos(a) * lake.rx * k * 1.01, Y, lake.cz + Math.sin(a) * lake.rz * k * 1.01); }
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
    const a = r * segs + s, b = r * segs + (s + 1) % segs, c = (r + 1) * segs + s, d = (r + 1) * segs + (s + 1) % segs;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx); geo.computeBoundingSphere();

  const rip = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -100, 0));
  const uni = {
    uLake: { value: new THREE.Vector4(lake.cx, lake.cz, lake.rx, lake.rz) },
    uIsland: { value: new THREE.Vector3(island.x, island.z, island.r) },
    uWv: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    uWa: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    uWTime: { value: 0 }, uRip: { value: rip },
    uRain: U.uRainRipple, uNight: U.uNight, uWind: U.uWind,
    uStorm: { value: 0 },
    tReflect: { value: null }, uReflectOn: { value: 0 }, uTexMat: { value: new THREE.Matrix4() },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0x2a6a66, roughness: 0.06, metalness: 0, transparent: true, envMapIntensity: 1.15, depthWrite: false });
  mat.name = 'lake-water';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = GLSL_COMMON + 'varying vec3 vWP; varying float vE; varying float vFade; varying vec3 vWN;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
        float e = lakeE(position.xz);
        float fade = clamp((1.0 - e) / 0.12, 0.0, 1.0) * clamp(islandD(position.xz) / 1.2, 0.0, 1.0);
        vec3 gd = vec3(0.0); vec3 gn = vec3(0.0, 1.0, 0.0);
        for (int i = 0; i < 4; i++) {
          vec4 w = uWv[i]; vec4 a = uWa[i];
          float ph = w.z * dot(w.xy, position.xz) - w.w * uWTime;
          float c = cos(ph), s = sin(ph);
          gd.x += a.y * a.x * w.x * c; gd.z += a.y * a.x * w.y * c; gd.y += a.x * s;
          float wa = w.z * a.x; gn.x -= w.x * wa * c; gn.z -= w.y * wa * c; gn.y -= a.y * wa * s;
        }
        gd *= fade; gn = normalize(vec3(gn.x * fade, gn.y, gn.z * fade));
        vec3 objectNormal = gn;
        vE = e; vFade = fade; vWN = gn;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position + gd; vWP = transformed;`);
    sh.fragmentShader = GLSL_COMMON + `uniform float uRain; uniform float uNight; uniform vec4 uWind; uniform float uStorm;
      uniform sampler2D tReflect; uniform float uReflectOn; uniform mat4 uTexMat;
      varying vec3 vWP; varying float vE; varying float vFade; varying vec3 vWN;
      vec2 rainRings(vec2 p, float t){
        vec2 g = floor(p * 1.6), f = fract(p * 1.6) - 0.5; float h = hsh(g);
        float ph = fract(t * (0.8 + h) + h * 7.0); vec2 c = vec2(hsh(g + 3.1), hsh(g + 5.7)) * 0.5 - 0.25;
        vec2 d = f - c; float r = length(d); float ring = sin((r - ph * 0.45) * 60.0) * smoothstep(0.06, 0.0, abs(r - ph * 0.45)) * (1.0 - ph);
        return r > 1e-4 ? d / r * ring : vec2(0.0); }
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float isl = islandD(vWP.xz);
        if (isl < 0.0) discard;
        float depthK = clamp((1.0 - vE) * 2.2, 0.0, 1.0) * clamp(isl / 1.5, 0.15, 1.0);
        vec3 shallow = vec3(0.16, 0.34, 0.27), deep = vec3(0.025, 0.11, 0.12);
        diffuseColor.rgb = mix(shallow, deep, depthK);
        // storm: silt makes the water browner and more opaque
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.2, 0.14), uStorm * 0.4);
        float foamN = hsh(floor(vWP.xz * 9.0)) * 0.5 + 0.5 * sin(vWP.x * 7.0 + uWTime * 1.3) * sin(vWP.z * 6.0 - uWTime);
        float shoreFoam = smoothstep(0.9, 0.995, vE) * smoothstep(0.25, 0.65, foamN + (vE - 0.9) * 3.0);
        float islFoam = smoothstep(0.5, 0.0, isl) * smoothstep(0.3, 0.6, foamN);
        float foam = clamp(shoreFoam + islFoam + uStorm * smoothstep(0.6, 0.9, foamN) * 0.35 * vFade, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.88), foam * 0.85);
        diffuseColor.a = mix(0.5, 0.9, depthK) + foam * 0.5 + uStorm * 0.15;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.05 + uStorm * 0.08, 0.6, foam);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 n = normalize(vWN);
          // fine wind ripples
          vec2 wd = uWind.xy; float ws = 0.25 + uWind.z * 1.4 + uStorm;
          vec2 p = vWP.xz;
          vec2 dn = vec2(sin(dot(p, wd) * 9.0 - uWTime * 4.0 + sin(p.y * 3.0)), cos(dot(p, vec2(-wd.y, wd.x)) * 7.0 + uWTime * 3.1 + sin(p.x * 2.3))) * 0.03 * ws;
          dn += vec2(sin(p.x * 23.0 + uWTime * 6.0 + p.y * 4.0), cos(p.y * 21.0 - uWTime * 5.0)) * 0.012 * ws;
          // interactive ripples
          for (int i = 0; i < ${NR}; i++) {
            vec4 r = uRip[i]; float age = uWTime - r.z; if (age < 0.0 || age > 4.0) continue;
            vec2 d = p - r.xy; float dl = length(d) + 1e-4; float front = age * 0.9;
            float env = exp(-pow(dl - front, 2.0) * 8.0) * exp(-age * 1.1) / (1.0 + dl * 2.0);
            dn += d / dl * cos((dl - front) * 18.0) * env * 0.35 * r.w;
          }
          dn += (rainRings(p, uWTime) + rainRings(p * 1.37 + 4.0, uWTime * 1.1)) * 0.5 * uRain * vFade;
          n = normalize(vec3(n.x + dn.x, n.y, n.z + dn.y));
          normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
        }`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize(cameraPosition - vWP); vec3 Nw = normalize(inverseTransformDirection(normal, viewMatrix));
          float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(Nw, V), 0.0, 1.0), 5.0);
          if (uReflectOn > 0.5) {
            vec4 tc = uTexMat * vec4(vWP, 1.0); vec2 ruv = tc.xy / tc.w + Nw.xz * 0.04;
            vec3 rc = texture2D(tReflect, ruv).rgb;
            outgoingLight = mix(outgoingLight, rc, fres * (1.0 - foam) * 0.9);
          }
          diffuseColor.a = clamp(max(diffuseColor.a, fres * 0.95), 0.0, 1.0);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'lake-water-v1';
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'lake-surface'; mesh.renderOrder = 2; mesh.receiveShadow = false;
  group.add(mesh);

  // ---------------- the bed: muddy basin with parallax caustics
  const bedGeo = new THREE.CircleGeometry(1, 96); bedGeo.rotateX(-Math.PI / 2); bedGeo.scale(lake.rx * 1.04, 1, lake.rz * 1.04); bedGeo.translate(lake.cx, 0.012, lake.cz);
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x5a5236, roughness: 0.95 });
  bedMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni); sh.uniforms.uSunK = bedSun;
    sh.vertexShader = 'varying vec3 vBW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vBW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = GLSL_COMMON + `uniform float uSunK; varying vec3 vBW;
      float caustic(vec2 uv, float t){ vec2 p = mod(uv * 6.2831, 6.2831) - 250.0; vec2 i = p; float c = 1.0; float inten = 0.005;
        for (int n = 0; n < 4; n++) { float tt = t * (1.0 - (3.5 / float(n + 1))); i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten))); }
        c /= 4.0; c = 1.17 - pow(c, 1.4); return pow(abs(c), 8.0); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float e = lakeE(vBW.xz); float depth = clamp((1.0 - e) * 2.2, 0.0, 1.0) * 1.3;
        vec3 V = normalize(cameraPosition - vBW); vec2 par = vBW.xz - V.xz / max(V.y, 0.25) * depth;
        float n = hsh(floor(par * 3.0)) * 0.12 + hsh(floor(par * 11.0)) * 0.08;
        diffuseColor.rgb = mix(vec3(0.42, 0.38, 0.26), vec3(0.2, 0.24, 0.16), clamp(depth, 0.0, 1.0)) * (0.9 + n);
        diffuseColor.rgb *= mix(1.0, 0.45, clamp(depth, 0.0, 1.0));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float e2 = lakeE(vBW.xz); float d2 = clamp((1.0 - e2) * 2.2, 0.0, 1.0); vec3 V2 = normalize(cameraPosition - vBW);
          vec2 pp = vBW.xz - V2.xz / max(V2.y, 0.25) * d2 * 1.3;
          float c = caustic(pp * 0.32, uWTime * 0.6) * 0.6 + caustic(pp * 0.21 + 3.0, uWTime * 0.45) * 0.4;
          totalEmissiveRadiance += vec3(0.55, 0.75, 0.6) * c * uSunK * (1.0 - d2 * 0.6) * 0.35; }`);
  };
  bedMat.customProgramCacheKey = () => 'lake-bed-v1';
  const bedSun = { value: 1 };
  const bed = new THREE.Mesh(bedGeo, bedMat); bed.name = 'lake-bed'; bed.receiveShadow = true; group.add(bed);
  scene.add(group);

  // ---------------- waterfall: sheet, spray, mist
  let fall = null;
  if (opts.waterfall) fall = buildWaterfall(opts.waterfall, uni, group);

  // ---------------- planar reflection (High / Ultra only)
  const refl = { rt: null, cam: new THREE.PerspectiveCamera(), on: false };
  const plane = new THREE.Plane(), normal = new THREE.Vector3(0, 1, 0), mirrorPt = new THREE.Vector3(), camWP = new THREE.Vector3();
  const rotM = new THREE.Matrix4(), lookAtP = new THREE.Vector3(), target = new THREE.Vector3(), view = new THREE.Vector3(), q4 = new THREE.Vector4(), clip = new THREE.Vector4();
  const frustum = new THREE.Frustum(), pvM = new THREE.Matrix4();
  function setTier(t) {
    refl.on = !!(t && t.reflections && (t.id === 'high' || t.id === 'ultra') && ctx.settings.reflections !== false);
    if (refl.on && !refl.rt) refl.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType });
    if (!refl.on && refl.rt) { refl.rt.dispose(); refl.rt = null; }
    uni.uReflectOn.value = refl.on ? 1 : 0; uni.tReflect.value = refl.rt ? refl.rt.texture : null;
  }
  function renderReflection() {
    if (!refl.on || !refl.rt) return;
    const cam = ctx.camera, r = ctx.renderer;
    camWP.setFromMatrixPosition(cam.matrixWorld);
    if (camWP.y < Y + 0.05 || camWP.distanceTo(geo.boundingSphere.center) > 160) return;
    pvM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pvM);
    if (!frustum.intersectsSphere(geo.boundingSphere)) return;
    // size follows the drawing buffer (half res)
    const sz = r.getDrawingBufferSize(view); const w = Math.max(64, sz.x >> 1), h = Math.max(64, sz.y >> 1);
    if (refl.rt.width !== w || refl.rt.height !== h) refl.rt.setSize(w, h);
    mirrorPt.set(0, Y, 0);
    rotM.extractRotation(cam.matrixWorld);
    lookAtP.set(0, 0, -1).applyMatrix4(rotM).add(camWP);
    view.subVectors(mirrorPt, camWP).reflect(normal).negate().add(mirrorPt);
    target.subVectors(mirrorPt, lookAtP).reflect(normal).negate().add(mirrorPt);
    const vc = refl.cam;
    vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(rotM).reflect(normal); vc.lookAt(target);
    vc.far = cam.far; vc.near = cam.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix);
    uni.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    // oblique near plane = water plane
    plane.setFromNormalAndCoplanarPoint(normal, mirrorPt).applyMatrix4(vc.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = vc.projectionMatrix;
    q4.x = (Math.sign(clip.x) + pm.elements[8]) / pm.elements[0]; q4.y = (Math.sign(clip.y) + pm.elements[9]) / pm.elements[5]; q4.z = -1; q4.w = (1 + pm.elements[10]) / pm.elements[14];
    clip.multiplyScalar(2 / clip.dot(q4));
    pm.elements[2] = clip.x; pm.elements[6] = clip.y; pm.elements[10] = clip.z + 1; pm.elements[14] = clip.w;
    const vis = group.visible; group.visible = false;
    const prevRT = r.getRenderTarget(), au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(refl.rt); r.clear(); r.render(scene, vc); r.setRenderTarget(prevRT);
    r.shadowMap.autoUpdate = au; group.visible = vis;
  }

  // ---------------- per-frame
  let waves = waveParams({ x: 1, z: 0, strength: 0.2 }, 0), acc = 1, ripI = 0;
  function update(dt, t) {
    uni.uWTime.value = t;
    acc += dt;
    if (acc > 0.25) {
      acc = 0;
      const w = U.uWind.value; const st = ctx.services.weather?.get?.().storm ?? 0;
      uni.uStorm.value += (st - uni.uStorm.value) * 0.2;
      waves = waveParams({ x: w.x, z: w.y, strength: w.z }, uni.uStorm.value);
      for (let i = 0; i < 4; i++) { const g = waves[i]; uni.uWv.value[i].set(g.dx, g.dz, g.k, g.w); uni.uWa.value[i].set(g.amp, g.q, 0, 0); }
      const el = ctx.services.weather?.state?.sunEl ?? 30;
      bedSun.value = THREE.MathUtils.smoothstep(el, -2, 20) * (1 - (ctx.services.weather?.get?.().cover ?? 0) * 0.6);
    }
    if (fall) fall.update(dt, t);
    renderReflection();
  }
  const api = {
    group, mesh, bed, y: Y, lake, uniforms: uni,
    /** ripple impulse at (x,z); strength ~0.2 (koi) .. 1 (duck) .. 3 (drone downwash) */
    addRipple(x, z, strength = 1) { if (ellipseNorm(lake, x, z) > 1.05) return; rip[ripI].set(x, z, uni.uWTime.value, Math.min(4, strength)); ripI = (ripI + 1) % NR; },
    /** surface height (m, world) at x,z for floating things */
    heightAt(x, z) { return Y + waveHeight(waves, x, z, uni.uWTime.value, shoreFade(lake, x, z)); },
    inside(x, z, margin = 0) { return ellipseNorm(lake, x, z) < 1 - margin; },
    update, setTier,
    dispose() { geo.dispose(); mat.dispose(); bedGeo.dispose(); bedMat.dispose(); refl.rt?.dispose(); fall?.dispose(); scene.remove(group); },
  };
  return api;
}

function buildWaterfall(wf, uni, group) {
  // wf: { x, z, top, width, dir:+1 east-facing.. (falls towards -x) }
  const sheetGeo = new THREE.PlaneGeometry(wf.width, wf.top, 6, 16);
  const p = sheetGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + wf.top / 2; const k = 1 - y / wf.top; p.setZ(i, k * k * 0.55); p.setY(i, y); }
  sheetGeo.computeVertexNormals();
  sheetGeo.rotateY(wf.yaw ?? -Math.PI / 2); sheetGeo.translate(wf.x, 0.1, wf.z);
  const sheetMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: uni.uWTime, uNight: U.uNight },
    vertexShader: `varying vec2 vUv; #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `uniform float uT, uNight; varying vec2 vUv; #include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ float x = vUv.x * 18.0; float col = floor(x); float sp = 1.2 + h(vec2(col, 1.0)) * 0.8;
        float s = fract(vUv.y * 3.0 + uT * sp + h(vec2(col, 2.0)));
        float streak = smoothstep(0.0, 0.25, s) * smoothstep(1.0, 0.6, s);
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float a = (0.35 + streak * 0.5) * edge;
        vec3 c = mix(vec3(0.62, 0.74, 0.76), vec3(0.95), streak * 0.7) * mix(1.0, 0.25, uNight);
        gl_FragColor = vec4(c, a); #include <fog_fragment> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat); sheet.name = 'waterfall-sheet'; sheet.renderOrder = 3; group.add(sheet);
  // spray particles (cyclic, GPU)
  const n = 90, pa = new Float32Array(n * 3), sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pa[i * 3] = wf.x + wf.fx * 0.4; pa[i * 3 + 1] = 0.15; pa[i * 3 + 2] = wf.z + (i / n - 0.5) * wf.width; sd[i] = (i * 0.618) % 1; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pa, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
  const sm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: uni.uWTime, uNight: U.uNight, uFx: { value: wf.fx } },
    vertexShader: `uniform float uT, uFx; attribute float aS; varying float vA;
      void main(){ float t = fract(uT * 0.7 + aS); vec3 p = position; p.x += uFx * t * 1.4 * (0.5 + fract(aS * 7.0)); p.y += sin(t * 3.14159) * 0.7 * (0.4 + fract(aS * 13.0)); p.z += (fract(aS * 31.0) - 0.5) * t;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = (1.0 - t); gl_PointSize = (0.18 + t * 0.4) * 700.0 / -mv.z; }`,
    fragmentShader: `uniform float uNight; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r) * vA * 0.35; gl_FragColor = vec4(vec3(0.92, 0.95, 0.96) * mix(1.0, 0.3, uNight), a); }`,
  });
  const spray = new THREE.Points(sg, sm); spray.name = 'waterfall-spray'; spray.frustumCulled = false; group.add(spray);
  return {
    update() {},
    dispose() { sheetGeo.dispose(); sheetMat.dispose(); sg.dispose(); sm.dispose(); },
  };
}
