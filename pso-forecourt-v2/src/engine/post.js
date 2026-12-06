// POST — HDR scene -> (GTAO on High+) -> bloom tuned so LED edges glow without
// washing out -> output (ACES + sRGB) -> FXAA. Pixel ratio by tier/render scale.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { U } from './materials.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVignette: { value: 0.22 }, uLift: { value: new THREE.Vector3(0, 0, 0) }, uSat: { value: 1.12 }, uTime: { value: 0 }, uLens: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uVignette, uSat, uTime, uLens; uniform vec3 uLift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv = vUv;
      // rain on the lens: a few drifting droplets refracting the image (third-person / drone views)
      if (uLens > 0.0) { vec2 g = uv*vec2(14.0, 8.0); vec2 id = floor(g); vec2 f = fract(g)-0.5; float r = h(id);
        float y = fract(uTime*0.05*(0.3+r) + r); vec2 c = vec2((r-0.5)*0.6, 0.5 - y); float d = length((f - c)*vec2(1.0, 1.4));
        if (r > 0.62 && d < 0.12) uv += (f - c) * 0.04 * uLens; }
      vec4 c = texture2D(tDiffuse, uv);
      float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat) + uLift;
      // gentle S-curve for crisp, high-contrast highlights and shadows (no milky mid-tones)
      vec3 s = clamp(c.rgb, 0.0, 1.0); c.rgb = mix(c.rgb, s * s * (3.0 - 2.0 * s), 0.22);
      vec2 v = vUv - 0.5; c.rgb *= 1.0 - dot(v,v)*uVignette*1.6;
      c.rgb += (h(vUv*1000.0 + uTime) - 0.5)/255.0;
      gl_FragColor = c; }`,
};


// GOD RAYS — screen-space light scattering from the sun. Works on the linear HDR frame before bloom: only sky
// brighter than a threshold near the sun feeds the radial blur, so buildings, trees and the canopy (darker than the
// sky) cut real shafts out of it. Strength is set per frame from the sun's elevation, cloud, rain and haze.
const GodRayShader = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uStrength: { value: 0 }, uThr: { value: 1 }, uAspect: { value: 1.7 }, uTint: { value: new THREE.Color(1, 0.85, 0.6) }, uSteps: { value: 24 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStrength, uThr, uAspect, uSteps; uniform vec3 uTint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      if (uStrength <= 0.0) { gl_FragColor = c; return; }
      vec2 toSun = uSun - vUv;
      float dist = length(toSun * vec2(uAspect, 1.0));
      float fall = exp(-dist * 1.35);
      if (fall < 0.02) { gl_FragColor = c; return; }
      vec2 stepv = toSun * (0.92 / uSteps);
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // interleaved-gradient dither: smooth, no grain
      vec2 uv = vUv + stepv * ign;
      float w = 1.0, sum = 0.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 48; i++) {
        if (float(i) >= uSteps) break;
        uv += stepv;
        vec3 s = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb;
        float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
        float near = exp(-length((uv - uSun) * vec2(uAspect, 1.0)) * 4.0); // only sky close to the sun feeds the shafts
        acc += s * smoothstep(uThr, uThr * 2.2, l) * w * near; sum += w; w *= 0.965;
      }
      acc /= max(sum, 1.0);
      vec3 shafts = min(acc, vec3(8.0)) * uTint * fall * uStrength * 2.6;
      gl_FragColor = vec4(c.rgb + shafts, c.a);
    }`,
};

export function createPost(ctx) {
  const { renderer, scene, camera } = ctx;
  const type = THREE.HalfFloatType;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type, samples: 0 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  let gtao = null;
  const rays = new ShaderPass(GodRayShader); rays.enabled = true;
  composer.addPass(rays);
  let raySteps = 24;
  const sunW = new THREE.Vector3(), sunN = new THREE.Vector3(), camDir = new THREE.Vector3();
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.92);
  composer.addPass(bloom);
  const output = new OutputPass();
  composer.addPass(output);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  const fxaa = new ShaderPass(FXAAShader);
  composer.addPass(fxaa);

  function setSize(w, h, pr) {
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    gtao?.setSize(w * pr, h * pr);
  }
  function updateRays(ex) {
    const W = ctx.services?.weather, R = rays.uniforms;
    const st = W?.state, S = W?.sky?.uniforms;
    let k = 0;
    if (st && S && ctx.settings?.godRays !== false) {
      const el = st.sunEl, c = st.cond || {};
      // golden hour and low morning/afternoon sun strongest; high noon sun subtle; nothing at night or under overcast
      const elK = THREE.MathUtils.smoothstep(el, -0.5, 2.5) * (0.4 + 0.6 * (1 - THREE.MathUtils.smoothstep(el, 10, 42)));
      const oc = THREE.MathUtils.clamp(((c.cover ?? 0) - 0.45) / 0.45, 0, 1);
      const air = 1 + 0.35 * Math.max(0, (c.haze ?? 1) - 0.6) + 0.8 * (c.dust ?? 0) + 0.5 * (c.mist ?? 0);
      k = elK * (1 - oc) * (1 - Math.min(1, (c.rain ?? 0) * 2.5)) * air;
      // sun on screen? project a far point along the sun direction
      sunW.copy(S.uSunDir.value).multiplyScalar(2000).add(camera.position);
      camera.getWorldDirection(camDir);
      const facing = camDir.dot(S.uSunDir.value);
      sunN.copy(sunW).project(camera);
      const ux = sunN.x * 0.5 + 0.5, uy = sunN.y * 0.5 + 0.5;
      const off = Math.max(0, Math.max(-ux, ux - 1, -uy, uy - 1)); // distance outside the frame (UV units)
      k *= THREE.MathUtils.smoothstep(facing, 0.05, 0.35) * (1 - THREE.MathUtils.smoothstep(off, 0, 0.45));
      R.uSun.value.set(ux, uy);
      R.uTint.value.copy(S.uSunCol.value).lerp(new THREE.Color(1, 0.9, 0.75), 0.25);
    }
    R.uStrength.value = 0.45 * k;
    R.uThr.value = 1.7 / Math.max(0.3, ex); // only the sun and the sky right around it (never sunlit walls) feed the shafts
    R.uAspect.value = camera.aspect;
    R.uSteps.value = raySteps;
    rays.enabled = k > 0.01;
  }
  return {
    composer, bloom, grade, rays,
    setTier(t, settings) {
      bloom.enabled = t.bloom && settings.bloom;
      if (t.ssao && settings.ssao && !gtao) {
        try { gtao = new GTAOPass(scene, camera, 4, 4); gtao.blendIntensity = 0.8; composer.insertPass(gtao, 1); } catch { gtao = null; }
      }
      if (gtao) gtao.enabled = t.ssao && settings.ssao;
      raySteps = t.id === 'low' ? 30 : t.id === 'medium' ? 36 : 44;
    },
    setSize,
    render(dt) {
      grade.uniforms.uTime.value += dt;
      // bloom works on linear HDR before exposure: scale the threshold by exposure so only
      // true highlights (LEDs, the sun's glint, lamps) bloom, never the whole sunlit scene
      const ex = renderer.toneMappingExposure || 1, n = U.uNight.value;
      bloom.threshold = Math.max(1.15, 2.6 / ex); bloom.strength = 0.2 + 0.3 * n; bloom.radius = 0.32;
      updateRays(ex);
      composer.render(dt);
    },
  };
}
