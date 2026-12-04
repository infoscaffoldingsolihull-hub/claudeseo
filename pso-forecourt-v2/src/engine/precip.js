// Rain (GPU-instanced streaks in a camera-relative volume), ground splashes,
// canopy-edge drips handled by the forecourt, and lightning bolts.
import * as THREE from 'three';

export function createPrecip(ctx, wind) {
  const { scene, camera } = ctx;
  const MAX = 60000;
  const rnd = ctx.rng('rain');
  // one streak = a thin quad stretched along velocity in the vertex shader
  const base = new THREE.PlaneGeometry(1, 1); base.translate(0, -0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
  const seeds = new Float32Array(MAX * 4);
  for (let i = 0; i < MAX; i++) { seeds[i * 4] = rnd(); seeds[i * 4 + 1] = rnd(); seeds[i * 4 + 2] = rnd(); seeds[i * 4 + 3] = rnd(); }
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = 0;
  const uni = {
    uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector3(36, 22, 36) },
    uSpeed: { value: 9 }, uCol: { value: new THREE.Color(0.7, 0.75, 0.8) }, uAlpha: { value: 0.35 }, uLen: { value: 0.55 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime, uSpeed, uLen; uniform vec3 uCam, uBox; uniform vec2 uWind; varying float vA; varying vec2 vUv;
      void main(){
        vec3 vel = vec3(uWind.x, -uSpeed*(0.85+aSeed.w*0.3), uWind.y);
        vec3 p = vec3(aSeed.x, aSeed.y, aSeed.z) * uBox + vel * uTime;
        p = mod(p - uCam + uBox*0.5, uBox) - uBox*0.5 + uCam;  // wrap the volume around the camera
        p.y = mod(p.y - uCam.y + 4.0, uBox.y) + uCam.y - 4.0;
        vec3 dir = normalize(vel);
        vec3 toCam = normalize(cameraPosition - p);
        vec3 side = normalize(cross(dir, toCam));
        float w = 0.012 + aSeed.w*0.006;
        vec3 wp = p + side * position.x * w - dir * position.y * uLen * (0.8 + aSeed.w*0.5);
        if (p.y < 0.0) wp = vec3(0.0, -1000.0, 0.0);
        vA = smoothstep(0.0, 4.0, length(p - cameraPosition)) * (1.0 - smoothstep(14.0, 22.0, length(p - cameraPosition)));
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uAlpha; varying float vA; varying vec2 vUv;
      void main(){ float a = (1.0 - abs(vUv.x*2.0-1.0)) * smoothstep(0.0, 0.3, vUv.y) * vA * uAlpha; gl_FragColor = vec4(uCol * a, a); }`,
  });
  const rain = new THREE.Mesh(geo, mat); rain.frustumCulled = false; rain.renderOrder = 10; rain.name = 'rain';
  scene.add(rain);

  // splashes: small expanding rings on the ground near the camera (instanced)
  const SPL = 600;
  const sgeo = new THREE.InstancedBufferGeometry();
  const ring = new THREE.PlaneGeometry(1, 1); ring.rotateX(-Math.PI / 2);
  sgeo.index = ring.index; sgeo.attributes.position = ring.attributes.position; sgeo.attributes.uv = ring.attributes.uv;
  const sSeeds = new Float32Array(SPL * 3); for (let i = 0; i < SPL * 3; i++) sSeeds[i] = rnd();
  sgeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sSeeds, 3)); sgeo.instanceCount = 0;
  const sU = { uTime: uni.uTime, uCam: uni.uCam, uCol: uni.uCol, uAlpha: { value: 0.5 } };
  const smat = new THREE.ShaderMaterial({ uniforms: sU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec3 aSeed; uniform float uTime; uniform vec3 uCam; varying vec2 vUv; varying float vT;
      void main(){ float cyc = 0.45 + aSeed.z*0.3; float t = fract(uTime/cyc + aSeed.z*7.0); float k = floor(uTime/cyc + aSeed.z*7.0);
        vec2 r = fract(vec2(aSeed.x + k*0.618, aSeed.y + k*0.381)) - 0.5; vec3 p = vec3(uCam.x + r.x*24.0, 0.02, uCam.z + r.y*24.0);
        vT = t; vUv = uv; vec3 wp = p + position * (0.05 + t*0.22); gl_Position = projectionMatrix * viewMatrix * vec4(wp,1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uCol; uniform float uAlpha; varying vec2 vUv; varying float vT;
      void main(){ float d = length(vUv-0.5)*2.0; float ringA = smoothstep(0.15, 0.0, abs(d - 0.8)) * (1.0-vT) * uAlpha; gl_FragColor = vec4(uCol*ringA, ringA); }` });
  const splashes = new THREE.Mesh(sgeo, smat); splashes.frustumCulled = false; scene.add(splashes);

  // lightning bolts: fractal polyline drawn as an HDR line mesh, visible briefly
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6.5, 8), transparent: true, opacity: 1, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const bolts = [];
  function makeBolt(top, len) {
    const pts = [];
    const segs = (a, b, disp, depth) => {
      if (depth === 0) { pts.push([a, b]); return; }
      const m = a.clone().lerp(b, 0.5).add(new THREE.Vector3((rnd() - 0.5) * disp, (rnd() - 0.5) * disp * 0.3, (rnd() - 0.5) * disp));
      segs(a, m, disp / 2, depth - 1); segs(m, b, disp / 2, depth - 1);
      if (depth > 3 && rnd() < 0.35) { const br = m.clone().add(new THREE.Vector3((rnd() - 0.5) * disp * 1.5, -len * 0.25, (rnd() - 0.5) * disp * 1.5)); segs(m, br, disp / 2, depth - 2); }
    };
    segs(top, top.clone().add(new THREE.Vector3((rnd() - 0.5) * 300, -len, (rnd() - 0.5) * 300)), len * 0.35, 7);
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(pts.length * 18); let o = 0;
    for (const [a, b] of pts) {
      const w = 6; // metres wide (it is far away)
      const quad = [a.x - w, a.y, a.z, b.x - w, b.y, b.z, b.x + w, b.y, b.z, a.x - w, a.y, a.z, b.x + w, b.y, b.z, a.x + w, a.y, a.z];
      arr.set(quad, o); o += 18;
    }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const m = new THREE.Mesh(g, boltMat.clone()); m.frustumCulled = false;
    return m;
  }

  let count = 0, tierMax = 30000;
  return {
    setTier(t) { tierMax = Math.min(MAX, t.rain); },
    bolt(pos, dist, safe) {
      if (dist > 4500) return; // far strikes are glow only
      const b = makeBolt(pos.clone().setY(1500), 1500);
      b.userData.life = safe ? 0.0 : 0.35; scene.add(b); bolts.push(b);
      if (safe) b.material.opacity = 0;
    },
    update(dt, { rain, wind: w, night, sunCol }) {
      uni.uTime.value += dt;
      const cp = camera.getWorldPosition(new THREE.Vector3());
      uni.uCam.value.copy(cp);
      const ws = w.sample(cp.x, cp.z, uni.uTime.value);
      uni.uWind.value.set(ws.x * 0.8, ws.z * 0.8);
      const target = Math.round(tierMax * Math.max(0, rain) * (ctx.settings.calm ? 0.6 : 1));
      count += (target - count) * Math.min(1, dt * 2);
      geo.instanceCount = Math.round(count) < 50 ? 0 : Math.round(count);
      rain.visible = geo.instanceCount > 0;
      uni.uSpeed.value = 7.5 + rain * 3;
      uni.uLen.value = 0.35 + rain * 0.45;
      const lum = 0.25 + (1 - night) * 0.55;
      uni.uCol.value.setRGB(lum * (0.8 + sunCol.r * 0.2), lum * (0.85 + sunCol.g * 0.15), lum);
      uni.uAlpha.value = 0.22 + rain * 0.25;
      sgeo.instanceCount = rain > 0.05 ? Math.round(SPL * Math.min(1, rain * 1.2)) : 0;
      splashes.visible = sgeo.instanceCount > 0;
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]; b.userData.life -= dt; b.material.opacity = Math.max(0, b.userData.life / 0.35);
        if (b.userData.life <= 0) { scene.remove(b); b.geometry.dispose(); b.material.dispose(); bolts.splice(i, 1); }
      }
    },
    count: () => geo.instanceCount,
    dispose() { geo.dispose(); mat.dispose(); sgeo.dispose(); smat.dispose(); },
  };
}
