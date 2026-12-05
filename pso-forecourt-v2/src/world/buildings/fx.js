// Small CPU particle pools rendered as one THREE.Points each (steam, water
// spray, foam, droplets, mist). Pre-allocated; no per-frame allocation.
import * as THREE from 'three';

const VS = /* glsl */`
attribute float aSize; attribute vec4 aCol;
varying vec4 vCol;
uniform float uScale; // pixels per metre at 1 m from the camera (viewport height / (2 tan(fov/2)))
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float z = -mv.z;
  // fade droplets that drift into the lens instead of letting them cover the screen
  vCol = vec4(aCol.rgb, aCol.a * smoothstep(0.35, 0.9, z));
  gl_PointSize = min(aSize * uScale / max(0.1, z), 96.0);
  gl_Position = projectionMatrix * mv;
}`;
const FS = /* glsl */`
varying vec4 vCol;
void main(){
  vec2 p = gl_PointCoord - 0.5; float d = length(p);
  if (d > 0.5) discard;
  float a = vCol.a * smoothstep(0.5, 0.15, d);
  gl_FragColor = vec4(vCol.rgb, a);
  #include <colorspace_fragment>
}`;

/**
 * createParticles(parent, { max, blending, name })
 * emit(x,y,z, vx,vy,vz, life, size, r,g,b,a, gravity, drag, grow)
 */
export function createParticles(parent, { max = 600, additive = false, name = 'particles' } = {}) {
  const pos = new Float32Array(max * 3), vel = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
  const life = new Float32Array(max), age = new Float32Array(max), base = new Float32Array(max), grav = new Float32Array(max), drag = new Float32Array(max), grow = new Float32Array(max), a0 = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uScale: { value: 300 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat); pts.name = name; pts.frustumCulled = false; pts.renderOrder = 5;
  parent.add(pts);
  let head = 0, live = 0;
  const api = {
    points: pts,
    emit(x, y, z, vx, vy, vz, l, s, r, g, b, a, gr = 0, dr = 0, gw = 0) {
      const i = head; head = (head + 1) % max;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      col[i * 4] = r; col[i * 4 + 1] = g; col[i * 4 + 2] = b; col[i * 4 + 3] = a; a0[i] = a;
      life[i] = l; age[i] = 0; base[i] = s; size[i] = s; grav[i] = gr; drag[i] = dr; grow[i] = gw;
      live = max;
    },
    /** pxPerMetre: viewport height / (2 tan(fov/2)), so aSize (metres) projects to its true on-screen size. */
    update(dt, pxPerMetre = 600) {
      mat.uniforms.uScale.value = pxPerMetre;
      if (!live) return;
      let any = 0;
      for (let i = 0; i < max; i++) {
        if (age[i] >= life[i]) { if (col[i * 4 + 3] !== 0) { col[i * 4 + 3] = 0; any = 1; } continue; }
        any = 1;
        age[i] += dt; const t = age[i] / life[i];
        const d = Math.max(0, 1 - drag[i] * dt);
        vel[i * 3] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d - grav[i] * dt; vel[i * 3 + 2] *= d;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = base[i] * (1 + grow[i] * t);
        col[i * 4 + 3] = a0[i] * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
      }
      if (!any) live = 0;
      geo.attributes.position.needsUpdate = true; geo.attributes.aCol.needsUpdate = true; geo.attributes.aSize.needsUpdate = true;
    },
    clear() { age.fill(1e9); col.fill(0); geo.attributes.aCol.needsUpdate = true; live = 0; },
    dispose() { geo.dispose(); mat.dispose(); pts.removeFromParent(); },
  };
  api.clear();
  return api;
}
