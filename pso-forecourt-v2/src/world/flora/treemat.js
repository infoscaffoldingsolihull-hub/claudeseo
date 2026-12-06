// TREE MATERIALS — MeshStandardMaterial patched with hierarchical vertex wind
// (trunk bend, branch sway, leaf flutter) driven by U.uWind / U.uTime, leaf
// translucency, mip-aware alpha for cards, LOD cross-fade dithering, night
// uplights, wetness and cloud shadows. Matching depth materials keep shadows
// moving with the wind.
import * as THREE from 'three';
import { U } from '../../engine/materials.js';

export const WIND_GLSL = /* glsl */`
uniform float uTime; uniform vec4 uWind;
float fwHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fwNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(fwHash(i), fwHash(i+vec2(1,0)), f.x), mix(fwHash(i+vec2(0,1)), fwHash(i+vec2(1,1)), f.x), f.y); }
/** gust multiplier ~0.4..1.6, advected with the mean wind (same model as src/sim/wind.js) */
float fwGust(vec2 xz){ float spd = max(1.0, uWind.z * 18.0); vec2 a = xz - uWind.xy * spd * uWind.w;
  return 0.4 + fwNoise(a / 38.0) * 0.8 + fwNoise(a / 13.0) * 0.4; }
vec3 fwDisp(vec4 w, vec3 lp, vec3 org){
  vec3 dir = vec3(uWind.x, 0.0, uWind.y);
  float k = (uWind.z * uWind.z * 1.3 + uWind.z * 0.3) * fwGust(org.xz);
  float ph = dot(org.xz, vec2(0.173, 0.291));
  float t = uTime;
  float osc = sin(t * 1.05 + ph) * 0.6 + sin(t * 2.31 + ph * 1.3) * 0.25;
  vec3 d = dir * w.x * (k * 0.85 + (0.05 + k * 0.45) * osc);
  float bp = w.z * 6.2831 + ph;
  vec3 bs = vec3(sin(t * 1.9 + bp), sin(t * 2.6 + bp * 1.7) * 0.5, cos(t * 1.6 + bp * 0.7));
  d += (dir * (0.6 + 0.4 * sin(t * 1.3 + bp)) + bs * 0.55) * w.y * (0.1 + k * 1.1);
  float fp = dot(lp, vec3(3.1, 2.3, 2.7)) + ph + w.z * 20.0;
  d += vec3(sin(t * 11.0 + fp), sin(t * 13.0 + fp * 1.3) * 0.7, cos(t * 9.0 + fp * 0.7)) * w.w * (0.012 + k * 0.06);
  return d;
}`;

const VERT_DECL = /* glsl */`
attribute vec4 aWind;
varying vec3 vFWorld; varying float vFLeaf;
#ifdef LOD_FADE
attribute vec2 aInst; varying float vFade; varying float vUplit;
#endif
` + WIND_GLSL + "\n";

const VERT_BODY = /* glsl */`
{
  mat3 iRot = mat3(1.0);
  vec4 org4 = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
    iRot = mat3(instanceMatrix); org4 = instanceMatrix * org4;
  #endif
  vec3 org = (modelMatrix * org4).xyz;
  float s = sqrt(max(dot(iRot[0], iRot[0]), 1e-4));
  vec3 dW = fwDisp(aWind, position, org);
  transformed += (transpose(iRot) * dW) / s;
  vFLeaf = aWind.w > 0.0 ? 1.0 : 0.0;
  vec4 fwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    fwp = instanceMatrix * fwp;
  #endif
  vFWorld = (modelMatrix * fwp).xyz;
  #ifdef LOD_FADE
    vFade = aInst.x; vUplit = aInst.y;
  #endif
}`;

const FRAG_DECL = /* glsl */`
uniform float uNight; uniform float uWet; uniform sampler2D uCloudShadow; uniform float uCloudShadowK; uniform float uCloudExtent;
uniform float uTransK; uniform vec2 uAtlasSize; uniform vec3 uFadeCam; uniform vec2 uFadeRange;
varying vec3 vFWorld; varying float vFLeaf;
#ifdef LOD_FADE
varying float vFade; varying float vUplit;
#endif
float fwIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

function sharedUniforms(shader, extra) {
  shader.uniforms.uTime = U.uTime; shader.uniforms.uWind = U.uWind; shader.uniforms.uNight = U.uNight; shader.uniforms.uWet = U.uWet;
  shader.uniforms.uCloudShadow = U.uCloudShadow; shader.uniforms.uCloudShadowK = U.uCloudShadowK; shader.uniforms.uCloudExtent = U.uCloudExtent;
  Object.assign(shader.uniforms, extra);
}

/** Uniforms shared by every static-fade material (camera position for distance fades). */
export const FADE = { uFadeCam: { value: new THREE.Vector3() } };

/**
 * opts: { leaf, lodFade, staticFade: [near, far] | null, transK, uplight }
 */
export function makeTreeMaterial(params, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: opts.leaf ? 0.72 : 1, metalness: 0, vertexColors: true, ...params });
  if (opts.leaf) { mat.side = THREE.DoubleSide; mat.alphaTest = 0.5; }
  const extra = {
    uTransK: { value: opts.transK ?? 0.75 },
    uAtlasSize: { value: new THREE.Vector2(...(params.map?.userData?.size || [2048, 3072])) },
    uFadeCam: FADE.uFadeCam,
    uFadeRange: { value: new THREE.Vector2(...(opts.staticFade || [1e5, 1e5 + 1])) },
  };
  mat.userData.uniforms = extra;
  mat.defines = mat.defines || {};
  if (opts.lodFade) mat.defines.LOD_FADE = '';
  if (opts.staticFade) mat.defines.STATIC_FADE = '';
  if (opts.leaf) mat.defines.FOLIAGE = '';
  mat.onBeforeCompile = (shader) => {
    sharedUniforms(shader, extra);
    shader.vertexShader = VERT_DECL + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    let fs = FRAG_DECL + shader.fragmentShader;
    fs = fs.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      #ifdef LOD_FADE
        { float n = fwIGN(gl_FragCoord.xy); if (vFade > 0.0 ? n > vFade : n < -vFade) discard; }
      #endif
      #ifdef STATIC_FADE
        { float d = distance(vFWorld, uFadeCam); float f = 1.0 - smoothstep(uFadeRange.x, uFadeRange.y, d); if (fwIGN(gl_FragCoord.xy) > f) discard; }
      #endif`);
    fs = fs.replace('#include <map_fragment>', `#include <map_fragment>
      #if defined(FOLIAGE) && defined(USE_MAP)
        { vec2 tx = vMapUv * uAtlasSize; float m = max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)));
          float lev = max(0.0, 0.5 * log2(max(m, 1e-6))); diffuseColor.a *= 1.0 + lev * 0.28; }
      #endif`);
    fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(1.0, 0.72, uWet);`);
    fs = fs.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, uWet);`);
    if (opts.leaf) fs = fs.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    fs = fs.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float cs = texture2D(uCloudShadow, vFWorld.xz / uCloudExtent + 0.5).r; float k = mix(1.0, cs, uCloudShadowK);
        reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k;
      #if NUM_DIR_LIGHTS > 0
        if (vFLeaf > 0.5) {
          vec3 Ld = directionalLights[0].direction;
          float back = pow(clamp(dot(geometryViewDir, -Ld), 0.0, 1.0), 3.0);
          float wrap = clamp(dot(-normal, Ld) * 0.6 + 0.4, 0.0, 1.0);
          vec3 tcol = diffuseColor.rgb * vec3(1.05, 1.15, 0.7);
          reflectedLight.directDiffuse += tcol * directionalLights[0].color * (back * 0.9 + wrap * 0.25) * uTransK * k;
        }
      #endif
      }`);
    fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef LOD_FADE
        { float hk = clamp(1.0 - vFWorld.y / 8.0, 0.0, 1.0); hk = 0.06 + 0.94 * hk * hk; // uplight: strong at the trunk, fading up the crown
          totalEmissiveRadiance += diffuseColor.rgb * vUplit * uNight * vec3(1.0, 0.78, 0.5) * 0.38 * hk; }
      #endif`);
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => `tree|${opts.leaf ? 1 : 0}|${opts.lodFade ? 1 : 0}|${opts.staticFade ? 1 : 0}`;
  return mat;
}

/** Shadow-pass material with the same wind (and alpha test for cards). */
export function makeTreeDepthMaterial(map, leaf) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf ? map : null, alphaTest: leaf ? 0.5 : 0 });
  if (leaf) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = U.uTime; shader.uniforms.uWind = U.uWind;
    shader.vertexShader = /* glsl */`attribute vec4 aWind;\nvarying vec3 vFWorld; varying float vFLeaf;\n${WIND_GLSL}\n` + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY.replace(/#ifdef LOD_FADE[\s\S]*?#endif/, ''));
  };
  m.customProgramCacheKey = () => `treedepth|${leaf ? 1 : 0}`;
  return m;
}

/**
 * Far impostor: Y-axis billboard per instance. Attributes: aCell (u0, v0, du, dv), aSize (w, h), aInst (fade, uplit).
 * Normals fake a rounded crown so the sun still shades it.
 */
export function makeImpostorMaterial(map) {
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = U.uTime; shader.uniforms.uWind = U.uWind; shader.uniforms.uNight = U.uNight;
    shader.vertexShader = /* glsl */`attribute vec4 aCell; attribute vec2 aSize; attribute vec2 aInst; varying float vFade; varying float vUplit; varying vec2 vImpUv;
      uniform float uTime; uniform vec4 uWind;\n` + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float s = length(instanceMatrix[0].xyz);
        vec3 toCam = cameraPosition - c; toCam.y = 0.0; toCam = normalize(toCam + vec3(1e-4));
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        float sway = uWind.z * (0.3 + 0.12 * sin(uTime * 1.1 + c.x * 0.17)) * position.y * position.y;
        vec3 wp = c + right * position.x * aSize.x * s + vec3(0.0, 1.0, 0.0) * position.y * aSize.y * s + vec3(uWind.x, 0.0, uWind.y) * sway * aSize.y * s * 0.05;
        mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vec3 nW = normalize(toCam * 0.75 + right * position.x * 1.1 + vec3(0.0, 1.0, 0.0) * (position.y - 0.35));
        vNormal = normalize(mat3(viewMatrix) * nW);
        vImpUv = aCell.xy + uv * aCell.zw;
        vFade = aInst.x; vUplit = aInst.y;
      }`);
    shader.fragmentShader = /* glsl */`uniform float uNight; varying float vFade; varying float vUplit; varying vec2 vImpUv;
      float fwIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n` + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float n = fwIGN(gl_FragCoord.xy); if (vFade > 0.0 ? n > vFade : n < -vFade) discard; }`)
      .replace('#include <map_fragment>', `vec4 sampledDiffuseColor = texture2D(map, vImpUv); diffuseColor *= sampledDiffuseColor;`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vUplit * uNight * vec3(1.0, 0.78, 0.5) * 0.2;`);
  };
  mat.customProgramCacheKey = () => 'treeimpostor';
  return mat;
}
