// INSTANCED SMALL CREATURES — one draw call per kind: small birds (ground,
// perched, aviary and sky flocks share a flapping bird), koi, butterflies,
// bats, and GPU-animated fireflies and moths (Points). Wing flaps, tail
// wiggles and blinking run in the vertex shader; the CPU only writes
// instance matrices (and only for creatures near the camera).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U } from '../engine/materials.js';

const tagged = (g, attrs) => { const n = g.attributes.position.count; for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(new Array(n).fill(v), 1)); return g; };

/* ---------------- small bird (about 1 unit long; scaled per instance) */
function birdGeo() {
  const body = new THREE.SphereGeometry(0.2, 10, 7); body.scale(1, 0.95, 2.2);
  const head = new THREE.SphereGeometry(0.15, 9, 7); head.translate(0, 0.14, 0.42);
  const beak = new THREE.ConeGeometry(0.045, 0.16, 6); beak.rotateX(Math.PI / 2); beak.translate(0, 0.12, 0.62);
  const tail = new THREE.BoxGeometry(0.22, 0.02, 0.4); tail.translate(0, 0.02, -0.56);
  const wingShape = (s) => { const sh = new THREE.Shape(); sh.moveTo(0, 0.16); sh.quadraticCurveTo(0.45, 0.14, 0.82, -0.05); sh.lineTo(0.7, -0.2); sh.quadraticCurveTo(0.35, -0.3, 0, -0.2); sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 4); g.rotateX(-Math.PI / 2); if (s < 0) g.scale(-1, 1, 1); g.translate(s * 0.12, 0.06, 0.02); return g; };
  const parts = [
    tagged(body, { aWing: 0, aPart: 0 }), tagged(head, { aWing: 0, aPart: 2 }), tagged(beak, { aWing: 0, aPart: 3 }), tagged(tail, { aWing: 0, aPart: 1 }),
    tagged(wingShape(1), { aWing: 1, aPart: 1 }), tagged(wingShape(-1), { aWing: -1, aPart: 1 }),
  ];
  for (const p of parts) { if (p.index) continue; }
  const g = mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p));
  g.computeVertexNormals();
  return g;
}

/**
 * A pool of instanced small birds. Each slot: set(i, x,y,z, yaw, pitch, scale, flapAmp, bodyCol, wingCol, headCol, beakCol?)
 */
export function createBirdPool(count, name = 'birds') {
  const geo = birdGeo();
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); // phase, amp, hz, fold
  const c2 = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(0.4), 3);
  const c3 = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(0.3), 3);
  flap.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iFlap', flap); geo.setAttribute('iCol2', c2); geo.setAttribute('iCol3', c3);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'uniform float uTime; attribute float aWing; attribute float aPart; attribute vec4 iFlap; attribute vec3 iCol2; attribute vec3 iCol3; varying vec3 vTint;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `vec3 transformed = position;
        if (abs(aWing) > 0.5) {
          float span = abs(transformed.x);
          float fold = iFlap.w;
          transformed.x *= mix(1.0, 0.28, fold); transformed.y += fold * 0.05;
          float a = sin(uTime * iFlap.z + iFlap.x) * iFlap.y * 1.05 + iFlap.y * 0.15;
          transformed.y += sin(a) * span * (1.0 - fold);
          transformed.x = sign(transformed.x) * mix(abs(transformed.x), cos(a) * abs(transformed.x), 1.0 - fold);
        }
        vTint = aPart < 0.5 ? vec3(1.0) : aPart < 1.5 ? iCol2 : aPart < 2.5 ? iCol3 : vec3(0.18, 0.15, 0.1);`)
      ;
    sh.fragmentShader = 'varying vec3 vTint;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vTint != vec3(1.0)) diffuseColor.rgb = vTint; `);
  };
  mat.customProgramCacheKey = () => 'smallbird-v1';
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = name; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(0.5, 0.5, 0.5));
  mesh.castShadow = false; mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), col = new THREE.Color();
  return {
    mesh, count,
    set(i, x, y, z, yaw, pitch, scale, amp, fold, phase = i * 1.7, hz = 18) {
      e.set(pitch, yaw, 0, 'YXZ'); q.setFromEuler(e); s3.setScalar(scale); p3.set(x, y, z);
      m4.compose(p3, q, s3); mesh.setMatrixAt(i, m4);
      flap.setXYZW(i, phase, amp, hz, fold);
    },
    colours(i, body, wing, head) {
      col.set(body); mesh.setColorAt(i, col);
      col.set(wing); c2.setXYZ(i, col.r, col.g, col.b); col.set(head); c3.setXYZ(i, col.r, col.g, col.b);
      c2.needsUpdate = true; c3.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
    hide(i) { m4.makeScale(0, 0, 0); mesh.setMatrixAt(i, m4); },
    commit() { mesh.instanceMatrix.needsUpdate = true; flap.needsUpdate = true; },
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose?.(); },
  };
}

/* ---------------- koi */
export function createKoi(count) {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.07 * (1 - t * 0.3)), t * 0.5 - 0.25)); }
  const body = new THREE.LatheGeometry(pts, 10); body.rotateX(Math.PI / 2); body.scale(0.85, 1, 1);
  const tailS = new THREE.Shape(); tailS.moveTo(0, 0); tailS.lineTo(0.09, -0.12); tailS.lineTo(0, -0.08); tailS.lineTo(-0.09, -0.12); tailS.closePath();
  const tail = new THREE.ShapeGeometry(tailS); tail.rotateX(-Math.PI / 2); tail.rotateZ(Math.PI / 2); tail.translate(0, 0, -0.24);
  const fin = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.14, 0), new THREE.Vector2(0.06, 0.06)])); fin.rotateY(-Math.PI / 2); fin.translate(0, 0.05, 0.06);
  const pecs = new THREE.CircleGeometry(0.05, 6); pecs.scale(1.4, 0.6, 1); pecs.rotateX(-Math.PI / 2); pecs.translate(0, -0.02, 0.1);
  const geo = mergeGeometries([body.toNonIndexed(), tail.toNonIndexed(), fin.toNonIndexed(), pecs.toNonIndexed()]); geo.computeVertexNormals();
  const seed = new THREE.InstancedBufferAttribute(new Float32Array(count).map((_, i) => i * 0.37 + 0.1), 1);
  geo.setAttribute('iSeed', seed);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'uniform float uTime; attribute float iSeed; varying vec3 vKP; varying float vSeed;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      float w = smoothstep(0.1, -0.3, transformed.z);
      transformed.x += sin(uTime * 6.0 + iSeed * 20.0 + transformed.z * 9.0) * 0.05 * w;
      vKP = position; vSeed = iSeed;`);
    sh.fragmentShader = 'varying vec3 vKP; varying float vSeed;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float pat = sin(vKP.z * 31.0 + vSeed * 13.0) * sin(vKP.x * 40.0 + vSeed * 7.0 + vKP.y * 25.0);
      float kind = fract(vSeed * 3.7);
      if (kind < 0.45) diffuseColor.rgb = mix(vec3(0.95,0.93,0.9), diffuseColor.rgb, step(0.15, pat)); // kohaku
      else if (kind < 0.7) { diffuseColor.rgb = mix(vec3(0.95,0.93,0.9), diffuseColor.rgb, step(0.2, pat)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), step(0.75, fract(pat * 7.0 + vSeed))); } // sanke
      `);
  };
  mat.customProgramCacheKey = () => 'koi-v1';
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.name = 'koi'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const cols = [0xe8601a, 0xd8401e, 0xf0b030, 0xe8701e, 0xf4f0e8, 0xd84a1a];
  const c = new THREE.Color(); for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(cols[i % cols.length]));
  mesh.frustumCulled = false;
  return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}

/* ---------------- butterflies */
export function createButterflies(count) {
  const wing = (s) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.05, 0.08, 0.13, 0.09, 0.12, 0.02); sh.bezierCurveTo(0.12, -0.02, 0.09, -0.08, 0, -0.03); sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 5); g.rotateX(-Math.PI / 2); if (s < 0) g.scale(-1, 1, 1); return tagged(g.toNonIndexed(), { aSide: s }); };
  const geo = mergeGeometries([wing(1), wing(-1)]); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = 'uniform float uTime; attribute float aSide; varying vec2 vBP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      float a = (sin(uTime * 14.0 + float(gl_InstanceID) * 2.3) * 0.5 + 0.5) * 1.3;
      float r = abs(transformed.x); transformed.x = sign(transformed.x) * cos(a) * r; transformed.y += sin(a) * r; vBP = position.xz;`);
    sh.fragmentShader = 'varying vec2 vBP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float rr = length(vBP - vec2(sign(vBP.x) * 0.08, 0.02)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), smoothstep(0.085, 0.1, length(vBP * vec2(0.9, 1.3))));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95), step(rr, 0.012));`);
  };
  mat.customProgramCacheKey = () => 'butterfly-v1';
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.name = 'butterflies'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const cols = [0xf0a020, 0xf5f0e0, 0x2a6ad8, 0xe8d020, 0xd85a20, 0x8ad0f0];
  const c = new THREE.Color(); for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(cols[i % cols.length]));
  mesh.frustumCulled = false;
  return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}

/* ---------------- bats */
export function createBats(count) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0.04); sh.lineTo(0.12, 0.05); sh.lineTo(0.26, 0.0); sh.lineTo(0.2, -0.03); sh.lineTo(0.15, -0.01); sh.lineTo(0.1, -0.05); sh.lineTo(0.05, -0.02); sh.lineTo(0, -0.05); sh.closePath();
  const w = (s) => { const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); if (s < 0) g.scale(-1, 1, 1); return tagged(g.toNonIndexed(), { aWing: s }); };
  const body = tagged(new THREE.SphereGeometry(0.035, 6, 5).scale(1, 1, 1.8).toNonIndexed(), { aWing: 0 });
  const geo = mergeGeometries([w(1), w(-1), body]); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.9, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.vertexShader = 'uniform float uTime; attribute float aWing;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
    float a = sin(uTime * 16.0 + float(gl_InstanceID) * 1.9) * 0.9; float r = abs(transformed.x); if (abs(aWing) > 0.5) { transformed.y += sin(a) * r; transformed.x = sign(transformed.x) * cos(a) * r; }`); };
  mat.customProgramCacheKey = () => 'bat-v1';
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.name = 'bats'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
  return { mesh, dispose() { geo.dispose(); mat.dispose(); } };
}

/* ---------------- fireflies / moths (GPU-animated points) */
export function createGlowPoints(count, rng, area, { colour = 0xc8ff6a, size = 0.09, yMin = 0.3, yMax = 2.2, blink = true, name = 'fireflies', centers = null } = {}) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    if (centers) { const c = centers[i % centers.length]; pos[i * 3] = c.x + (rng() - 0.5) * 1.2; pos[i * 3 + 1] = c.y + (rng() - 0.5) * 0.8; pos[i * 3 + 2] = c.z + (rng() - 0.5) * 1.2; }
    else { pos[i * 3] = area.x0 + rng() * (area.x1 - area.x0); pos[i * 3 + 1] = yMin + rng() * (yMax - yMin); pos[i * 3 + 2] = area.z0 + rng() * (area.z1 - area.z0); }
    seed[i] = rng() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: U.uTime, uVis: { value: 0 }, uCol: { value: new THREE.Color(colour) }, uSize: { value: size }, uBlink: { value: blink ? 1 : 0 }, uScale: { value: 600 } },
    vertexShader: `uniform float uTime, uSize, uBlink, uScale; attribute float aSeed; varying float vA;
      void main(){ vec3 p = position; float t = uTime * 0.35 + aSeed;
        p += vec3(sin(t * 1.3) * 0.7 + sin(t * 0.37) * 1.2, sin(t * 0.9) * 0.35, cos(t * 1.1) * 0.7 + cos(t * 0.29) * 1.1) * (uBlink > 0.5 ? 1.0 : 0.35);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float b = uBlink > 0.5 ? smoothstep(0.55, 0.95, sin(uTime * (1.1 + fract(aSeed) * 1.4) + aSeed * 7.0) * 0.5 + 0.5) : 0.8;
        vA = b; gl_PointSize = uSize * uScale / -mv.z * (0.6 + b * 0.6); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uVis; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); float a = smoothstep(0.5, 0.0, r); a = a * a * vA * uVis; if (a < 0.004) discard; gl_FragColor = vec4(uCol * a * 2.2, a); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.name = name; pts.frustumCulled = false;
  return { points: pts, mat, dispose() { geo.dispose(); mat.dispose(); } };
}
