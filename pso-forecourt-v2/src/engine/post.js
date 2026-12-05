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

export function createPost(ctx) {
  const { renderer, scene, camera } = ctx;
  const type = THREE.HalfFloatType;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type, samples: 0 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  let gtao = null;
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
  return {
    composer, bloom, grade,
    setTier(t, settings) {
      bloom.enabled = t.bloom && settings.bloom;
      if (t.ssao && settings.ssao && !gtao) {
        try { gtao = new GTAOPass(scene, camera, 4, 4); gtao.blendIntensity = 0.8; composer.insertPass(gtao, 1); } catch { gtao = null; }
      }
      if (gtao) gtao.enabled = t.ssao && settings.ssao;
    },
    setSize,
    render(dt) {
      grade.uniforms.uTime.value += dt;
      // bloom works on linear HDR before exposure: scale the threshold by exposure so only
      // true highlights (LEDs, the sun's glint, lamps) bloom, never the whole sunlit scene
      const ex = renderer.toneMappingExposure || 1, n = U.uNight.value;
      bloom.threshold = Math.max(1.15, 2.6 / ex); bloom.strength = 0.2 + 0.3 * n; bloom.radius = 0.32;
      composer.render(dt);
    },
  };
}
