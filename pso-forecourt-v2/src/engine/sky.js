// SKY RENDERER — atmosphere LUT (recomputed only when the sun/moon/haze move),
// a reduced-resolution sky + cloud pass used as the scene background, a sky
// environment map for IBL (throttled), and a cloud-shadow map for the ground.
import * as THREE from 'three';
import { ATMOS_LUT_FRAG, SKY_FRAG, SHADOW_FRAG, QUAD_VERT } from './skyshaders.js';

function quadScene(material) {
  const s = new THREE.Scene();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  m.frustumCulled = false; s.add(m);
  return s;
}

export function createSky(ctx) {
  const { renderer, camera } = ctx;
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const halfType = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rtOpts = { type: halfType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };

  // --- LUT
  const lutRT = new THREE.WebGLRenderTarget(192, 96, { ...rtOpts, wrapS: THREE.RepeatWrapping });
  const lutMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: ATMOS_LUT_FRAG, depthTest: false, depthWrite: false,
    uniforms: { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonI: { value: 0 }, uHaze: { value: 1 }, uDust: { value: 0 } } });
  const lutScene = quadScene(lutMat);

  // --- sky pass
  const skyU = {
    uLUT: { value: lutRT.texture }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
    uSkyZenith: { value: new THREE.Color(0.2, 0.4, 0.8) }, uSkyHorizon: { value: new THREE.Color(0.6, 0.7, 0.8) }, uAmbient: { value: new THREE.Color(0.3, 0.35, 0.45) },
    uTime: { value: 0 }, uSunVis: { value: 1 }, uMoonFrac: { value: 0.7 }, uMoonWaxing: { value: 1 }, uMoonVis: { value: 1 }, uNightK: { value: 0 }, uStarRot: { value: 0 }, uLat: { value: 25.39 * Math.PI / 180 },
    uCover: { value: 0.2 }, uCloudType: { value: 1 }, uCloudDensity: { value: 0.7 }, uCirrus: { value: 0.3 }, uRain: { value: 0 }, uFlash: { value: 0 }, uFlashPos: { value: new THREE.Vector3(0, 1, 0) },
    uHaze: { value: 1 }, uDust: { value: 0 }, uMist: { value: 0 }, uSteps: { value: 24 }, uVolumetric: { value: 1 }, uWindOff: { value: new THREE.Vector2() }, uRainbow: { value: 0 }, uExposureHint: { value: 1 },
  };
  const skyMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: SKY_FRAG, uniforms: skyU, depthTest: false, depthWrite: false });
  const skyScene = quadScene(skyMat);
  let skyScale = 0.5;
  const skyRT = new THREE.WebGLRenderTarget(4, 4, rtOpts);
  skyRT.texture.colorSpace = THREE.LinearSRGBColorSpace;

  // --- environment (equirect from a cheap variant of the sky pass: no clouds detail) -> PMREM
  const envRT = new THREE.WebGLRenderTarget(256, 128, rtOpts);
  const envMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, depthTest: false, depthWrite: false, uniforms: skyU });
  // Simpler, robust env shader: sample LUT along equirect directions, overcast grey, and flat clouds.
  envMat.fragmentShader = `precision highp float; varying vec2 vUv; uniform sampler2D uLUT; uniform vec3 uSkyZenith, uSkyHorizon, uSunDir, uSunCol; uniform float uCover, uCloudDensity, uRain, uNightK, uSunVis;
    const float PI=3.14159265;
    vec3 lut(vec3 d){ float az = atan(d.x, -d.z); if(az<0.0) az += 2.0*PI; float el = asin(clamp(d.y,-1.0,1.0)); float t = sqrt(abs(el)/(PI*0.5))*sign(el); return texture2D(uLUT, vec2(az/(2.0*PI), t*0.5+0.5)).rgb; }
    void main(){ float az = vUv.x*2.0*PI; float el = (vUv.y-0.5)*PI; vec3 d = vec3(cos(el)*sin(az), sin(el), -cos(el)*cos(az));
      vec3 c = lut(vec3(d.x, max(d.y, 0.0), d.z));
      float oc = clamp((uCover-0.45)/0.55,0.0,1.0)*clamp(uCloudDensity,0.0,1.3);
      vec3 grey = vec3(dot(uSkyZenith, vec3(0.3,0.5,0.2))) * mix(1.3, 0.55, uRain);
      c = mix(c, grey*(0.8+0.4*max(d.y,0.0)), oc*0.9);
      c += vec3(0.002,0.003,0.006)*uNightK;
      if (d.y < 0.0) c = mix(uSkyHorizon*0.35, vec3(0.05,0.05,0.05)*(1.0-uNightK*0.9)*max(uSkyZenith.b*4.0, 0.1), clamp(-d.y*4.0,0.0,1.0));
      gl_FragColor = vec4(c, 1.0); }`;
  const envScene = quadScene(envMat);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null;

  // --- cloud shadow map
  const shadowRT = new THREE.WebGLRenderTarget(128, 128, { ...rtOpts, type: THREE.UnsignedByteType });
  const shU = { uWindOff: skyU.uWindOff, uCover: skyU.uCover, uCloudDensity: skyU.uCloudDensity, uCloudType: skyU.uCloudType, uTime: skyU.uTime, uSunDir: skyU.uSunDir, uExtent: { value: 600 } };
  const shadowScene = quadScene(new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: SHADOW_FRAG, uniforms: shU, depthTest: false, depthWrite: false }));

  let lastLutKey = '', envTimer = 99, shadowTimer = 99, lastEnvKey = '';

  const halfBuf = new Uint16Array(192 * 4), byteBuf = new Uint8Array(192 * 4), floatBuf = new Float32Array(192 * 4);
  const colours = { zenith: new THREE.Color(0.2, 0.4, 0.8), horizon: new THREE.Color(0.6, 0.7, 0.8), sunSide: new THREE.Color(0.8, 0.7, 0.6) };
  function readRow(row, out) {
    try {
      if (halfType === THREE.HalfFloatType) { renderer.readRenderTargetPixels(lutRT, 0, row, 192, 1, halfBuf); for (let i = 0; i < halfBuf.length; i++) floatBuf[i] = THREE.DataUtils.fromHalfFloat(halfBuf[i]); }
      else { renderer.readRenderTargetPixels(lutRT, 0, row, 192, 1, byteBuf); for (let i = 0; i < byteBuf.length; i++) floatBuf[i] = byteBuf[i] / 255; }
    } catch { return; }
    let r = 0, g = 0, b = 0; for (let i = 0; i < 192; i++) { r += floatBuf[i * 4]; g += floatBuf[i * 4 + 1]; b += floatBuf[i * 4 + 2]; }
    out.setRGB(r / 192, g / 192, b / 192);
    // sun-side: the column facing the sun's azimuth
    const sd = skyU.uSunDir.value; let az = Math.atan2(sd.x, -sd.z); if (az < 0) az += Math.PI * 2;
    const c = Math.min(191, Math.floor(az / (Math.PI * 2) * 192)) * 4;
    return [floatBuf[c], floatBuf[c + 1], floatBuf[c + 2]];
  }
  function readColours() {
    readRow(95, colours.zenith);
    const ss = readRow(57, colours.horizon);
    if (ss) colours.sunSide.setRGB(ss[0], ss[1], ss[2]);
  }

  function resize() {
    const s = new THREE.Vector2(); renderer.getDrawingBufferSize(s);
    skyRT.setSize(Math.max(64, Math.round(s.x * skyScale)), Math.max(36, Math.round(s.y * skyScale)));
  }

  function renderTo(rt, scene) {
    const prev = renderer.getRenderTarget(); const prevAuto = renderer.autoClear; const prevXR = renderer.xr.enabled;
    renderer.autoClear = true; renderer.xr.enabled = false;
    renderer.setRenderTarget(rt); renderer.render(scene, ortho);
    renderer.setRenderTarget(prev); renderer.autoClear = prevAuto; renderer.xr.enabled = prevXR;
  }

  return {
    uniforms: skyU, colours, cloudShadow: shadowRT.texture, shadowExtent: shU.uExtent,
    setTier(t) {
      skyU.uVolumetric.value = t.clouds === 'vol' && ctx.settings.volumetricClouds ? 1 : 0;
      skyU.uSteps.value = t.id === 'ultra' ? 48 : t.id === 'high' ? 36 : 22;
      skyScale = t.clouds === 'vol' ? (t.id === 'exhibition' ? 0.38 : 0.5) : 0.5;
      resize();
    },
    resize,
    /** Called every frame by the weather system after it wrote the uniforms. */
    update(dt, force = false) {
      const s = skyU;
      // LUT only when inputs change noticeably
      const key = [s.uSunDir.value.x, s.uSunDir.value.y, s.uSunDir.value.z, lutMat.uniforms.uMoonI.value, s.uHaze.value, s.uDust.value].map((v) => v.toFixed(3)).join(',');
      lutMat.uniforms.uSunDir.value.copy(s.uSunDir.value);
      lutMat.uniforms.uMoonDir.value.copy(s.uMoonDir.value);
      lutMat.uniforms.uHaze.value = s.uHaze.value; lutMat.uniforms.uDust.value = s.uDust.value;
      if (key !== lastLutKey || force) { lastLutKey = key; renderTo(lutRT, lutScene); readColours(); }
      // sky pass
      camera.updateMatrixWorld();
      s.uInvProj.value.copy(camera.projectionMatrixInverse);
      s.uCamWorld.value.copy(camera.matrixWorld);
      s.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      renderTo(skyRT, skyScene);
      // env map throttled: every 1.5 s, or immediately when forced
      envTimer += dt;
      const ekey = key + s.uCover.value.toFixed(2) + s.uRain.value.toFixed(2);
      if (force || (envTimer > 1.5 && ekey !== lastEnvKey)) {
        envTimer = 0; lastEnvKey = ekey;
        renderTo(envRT, envScene);
        const t = pmrem.fromEquirectangular(envRT.texture, envTarget || undefined);
        if (envTarget && envTarget !== t) envTarget.dispose();
        envTarget = t; ctx.scene.environment = t.texture;
      }
      shadowTimer += dt;
      if (shadowTimer > 0.2 || force) { shadowTimer = 0; renderTo(shadowRT, shadowScene); }
    },
    background: skyRT.texture,
    setLutMoon(i) { lutMat.uniforms.uMoonI.value = i; },
    dispose() { lutRT.dispose(); skyRT.dispose(); envRT.dispose(); shadowRT.dispose(); pmrem.dispose(); envTarget?.dispose(); },
  };
}
