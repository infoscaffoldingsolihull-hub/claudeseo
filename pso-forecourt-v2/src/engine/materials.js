// MATERIAL LIBRARY — physically ranged PBR with one global wetness hook.
// Every outdoor material is patched so the single uniform U.uWet darkens
// albedo, lowers roughness and adds puddles on up-facing surfaces (§WS1.5).
import * as THREE from 'three';
import { TEX } from './textures.js';

/** Shared uniforms: the weather/wind system writes these every frame. */
export const U = {
  uTime: { value: 0 },
  uWet: { value: 0 },          // 0 dry .. 1 soaked
  uPuddle: { value: 0 },       // puddle coverage
  uWind: { value: new THREE.Vector4(1, 0, 0.3, 0) }, // xy dir, z strength 0..1, w gust phase
  uNight: { value: 0 },        // 0 day .. 1 night (emissive boosts)
  uRainRipple: { value: 0 },
  uCloudShadow: { value: new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) },
  uCloudShadowK: { value: 0 },   // 0 none .. 1 full cloud shadow strength (daytime only)
  uCloudExtent: { value: 600 },
};
U.uCloudShadow.value.needsUpdate = true;

const WET_VERT_DECL = 'varying vec3 vWetW;\nvarying vec3 vWetN;\n';
const WET_FRAG_DECL = `
uniform float uWet; uniform float uPuddle; uniform float uTime; uniform float uRainRipple; uniform sampler2D uCloudShadow; uniform float uCloudShadowK; uniform float uCloudExtent;
varying vec3 vWetW; varying vec3 vWetN;
float wetHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float wetNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(wetHash(i),wetHash(i+vec2(1,0)),f.x), mix(wetHash(i+vec2(0,1)),wetHash(i+vec2(1,1)),f.x), f.y); }
float puddleMask(vec2 p){ float n = wetNoise(p*0.18)*0.6 + wetNoise(p*0.55)*0.3 + wetNoise(p*1.7)*0.1; return smoothstep(0.62 - uPuddle*0.22, 0.66 - uPuddle*0.22, n); }
`;

/**
 * Patch a standard/physical material with wetness. opts.wet: 0 (indoor) .. 1 (fully exposed).
 * Safe to call once per material; idempotent via userData flag.
 */
export function wetify(mat, wetScale = 1) {
  if (!mat || mat.userData.wet !== undefined) return mat;
  mat.userData.wet = wetScale;
  if (wetScale <= 0) return mat;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    prev?.call(mat, shader, r);
    shader.uniforms.uWet = U.uWet; shader.uniforms.uPuddle = U.uPuddle; shader.uniforms.uTime = U.uTime; shader.uniforms.uRainRipple = U.uRainRipple; shader.uniforms.uCloudShadow = U.uCloudShadow; shader.uniforms.uCloudShadowK = U.uCloudShadowK; shader.uniforms.uCloudExtent = U.uCloudExtent;
    shader.uniforms.uWetScale = { value: wetScale };
    shader.vertexShader = WET_VERT_DECL + shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 wp = modelMatrix * vec4(transformed, 1.0); vWetW = wp.xyz; vWetN = normalize(mat3(modelMatrix) * objectNormal); }`);
    shader.fragmentShader = 'uniform float uWetScale;\n' + WET_FRAG_DECL + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wetK = uWet * uWetScale;
        float upF = smoothstep(0.6, 0.95, vWetN.y);
        float pud = puddleMask(vWetW.xz) * upF * wetK;
        diffuseColor.rgb *= mix(1.0, 0.58, wetK * 0.85) * mix(1.0, 0.75, pud);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.35, wetK * 0.9);
        roughnessFactor = mix(roughnessFactor, 0.03, pud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (pud > 0.01) {
          float rip = sin(length(fract(vWetW.xz*0.7)-0.5)*60.0 - uTime*9.0) * uRainRipple * 0.08;
          normal = normalize(mix(normal, normalize(mat3(viewMatrix) * vec3(rip, 1.0, rip)), pud));
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float cs = texture2D(uCloudShadow, vWetW.xz / uCloudExtent + 0.5).r; float k = mix(1.0, cs, uCloudShadowK);
          reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; }`);
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (key ? key() : '') + '|wet' + wetScale;
  return mat;
}

/** Make a standard material (wetness-ready). */
export function std(o = {}) {
  const { wet = 1, physical = false, ...p } = o;
  const m = physical ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p);
  return wetify(m, wet);
}

function texSet(set, repeat, extra = {}) {
  const clone = (t) => { const c = t.clone(); c.repeat.set(repeat[0], repeat[1]); c.needsUpdate = true; return c; };
  return { map: clone(set.map), normalMap: clone(set.normalMap), roughnessMap: clone(set.roughnessMap), ...extra };
}

let LIB = null;
/** Build the shared library once (after textures are generated). */
export function materials() {
  if (LIB) return LIB;
  const B = BRAND;
  LIB = {
    asphalt: std({ ...texSet(TEX.asphalt(), [1, 1]), roughness: 1, metalness: 0, color: 0xffffff }),
    pavers: std({ ...texSet(TEX.pavers(), [1, 1]), roughness: 1, color: 0xffffff, normalScale: new THREE.Vector2(0.9, 0.9) }),
    concrete: std({ ...texSet(TEX.concrete(), [1, 1]), roughness: 1, color: 0xffffff }),
    kerb: std({ ...texSet(TEX.concrete(), [1, 1]), color: 0xd8d6d0, roughness: 1 }),
    lawnSoil: std({ ...texSet(TEX.lawnSoil(), [1, 1]), roughness: 1, color: 0xffffff }),
    soil: std({ ...texSet(TEX.soil(), [1, 1]), roughness: 1, color: 0xffffff }),
    gunmetal: std({ ...texSet(TEX.gunmetal(), [1, 1]), roughness: 1, metalness: 1, color: 0x8a9096, envMapIntensity: 1.1 }),
    steel: std({ ...texSet(TEX.brushed(), [1, 1]), roughness: 1, metalness: 1, color: 0xffffff }),
    chrome: std({ color: 0xf2f2f2, metalness: 1, roughness: 0.08 }),
    gold: std({ color: 0xe8c46a, metalness: 1, roughness: 0.18 }),
    plaster: std({ ...texSet(TEX.plaster(), [1, 1]), roughness: 1, color: 0xffffff }),
    tile: std({ ...texSet(TEX.tileFloor(), [1, 1]), roughness: 1, color: 0xffffff, wet: 0 }),
    hala: std({ ...texSet(TEX.hala(), [1, 1]), roughness: 1, color: 0xffffff, wet: 0.3 }),
    wood: std({ ...texSet(TEX.wood(), [1, 1]), roughness: 1, color: 0xffffff }),
    flagstone: std({ ...texSet(TEX.flagstone(), [1, 1]), roughness: 1, color: 0xffffff }),
    brick: std({ ...texSet(TEX.brick(), [1, 1]), roughness: 1, color: 0xffffff }),
    psoBlue: std({ color: B.psoBlue, roughness: 0.35, metalness: 0.1, physical: true, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    psoGreen: std({ color: B.psoGreen, roughness: 0.38, metalness: 0.05, physical: true, clearcoat: 0.5 }),
    psoYellow: std({ color: B.psoYellow, roughness: 0.4 }),
    white: std({ color: 0xeef0ee, roughness: 0.42, physical: true, clearcoat: 0.4 }),
    whiteMatte: std({ color: 0xe6e8e5, roughness: 0.75 }),
    darkPanel: std({ color: 0x1b1e22, roughness: 0.45, metalness: 0.3 }),
    black: std({ color: 0x0e0e10, roughness: 0.55 }),
    rubber: std({ color: 0x141414, roughness: 0.9 }),
    hose: std({ color: 0x1a1a1a, roughness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfd6e0, metalness: 0, roughness: 0.03, transmission: 0.0, transparent: true, opacity: 0.22, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }),
    glassDark: new THREE.MeshPhysicalMaterial({ color: 0x223038, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.55, envMapIntensity: 1.6 }),
    frosted: std({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.85, wet: 0 }),
    hazard: null, // created by forecourt (stripe texture)
    shaheenPink: std({ color: B.shaheenPink, roughness: 0.35, physical: true, clearcoat: 0.6 }),
    vibeBlack: std({ color: B.vibeBlack, roughness: 0.4 }),
    orange: std({ color: B.autocareOrange, roughness: 0.45 }),
    red: std({ color: 0xc8201e, roughness: 0.4, physical: true, clearcoat: 0.6 }),
    water: null,
  };
  for (const [k, m] of Object.entries(LIB)) if (m) m.name = k;
  return LIB;
}

/** Emissive helper: emissive surfaces that glow more at night (for LEDs and signs). */
export function emissive(color, intensity = 2, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.5, ...opts });
  m.userData.emissiveBase = intensity;
  return m;
}
export function basicEmissive(color, intensity = 1) {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: true });
}

export const BRAND = {
  psoBlue: '#12509E', psoGreen: '#00A65A', psoYellow: '#FFD520', psoWhite: '#FFFFFF',
  shopStopGreen: '#00A651', shopStopYellow: '#F5E400', vibeBlack: '#0E0E10', shaheenPink: '#F0538A',
  navy: '#1B2A44', autocareOrange: '#F26522', hiVis: '#CFFF3D', ledGreen: '#22E06B',
};
