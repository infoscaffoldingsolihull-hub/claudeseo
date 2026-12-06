// STAR FIELD — crisp full-resolution stars over the half-resolution sky pass (which keeps the Milky Way glow).
// ~6,500 stars with a realistic magnitude spread (many faint, few bright), black-body tints from blue-white to
// orange, extra density along the galactic plane, atmospheric twinkle that grows toward the horizon, and the true
// sidereal rotation for Hyderabad's latitude (same frame as the sky shader). Faint stars drown first in moonlight,
// haze and city glow; cloud, mist and rain hide them.
import * as THREE from 'three';

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// approximate star colour from a B-V index (blue-white O/B .. orange-red K/M)
function bvColour(bv) {
  const stops = [[-0.3, [0.62, 0.74, 1.0]], [0.0, [0.8, 0.86, 1.0]], [0.4, [1.0, 0.98, 0.95]], [0.65, [1.0, 0.94, 0.82]], [1.0, [1.0, 0.84, 0.64]], [1.5, [1.0, 0.72, 0.48]], [2.0, [1.0, 0.62, 0.4]]];
  for (let i = 1; i < stops.length; i++) if (bv <= stops[i][0]) { const [a, ca] = stops[i - 1], [b, cb] = stops[i]; const k = (bv - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * k); }
  return stops[stops.length - 1][1];
}

const VERT = /* glsl */`
attribute vec3 aCel; attribute vec3 aCol; attribute vec2 aMag; // aMag: x = flux 0..1, y = twinkle phase
uniform float uLat, uStarRot, uTime, uPx, uLimit, uVis;
varying vec3 vCol; varying float vA;
void main(){
  // celestial -> horizon frame (inverse of the sky shader's toCelestial)
  float s = sin(uStarRot), co = cos(uStarRot);
  vec2 xy = vec2(aCel.x*co + aCel.y*s, -aCel.x*s + aCel.y*co);
  vec3 n = vec3(0.0, sin(uLat), -cos(uLat)); vec3 e = vec3(1.0, 0.0, 0.0); vec3 m = normalize(cross(n, e));
  vec3 d = normalize(e*xy.x + m*xy.y + n*aCel.z);
  float flux = aMag.x;
  // limiting magnitude: faint stars vanish as the sky brightens (moon, haze, city glow)
  float vis = smoothstep(uLimit, uLimit + 0.03, flux) * smoothstep(-0.02, 0.12, d.y) * uVis;
  // scintillation: stronger and faster near the horizon
  float low = 1.0 - clamp(d.y*2.5, 0.0, 1.0);
  float tw = 1.0 + (0.18 + 0.45*low) * sin(uTime*(2.0 + 9.0*fract(aMag.y*7.3)) + aMag.y*6.283) * sin(uTime*(1.3 + 4.0*aMag.y) + aMag.y*19.0);
  vCol = aCol * (0.32 + 4.5*pow(flux, 1.3)) * tw;
  vA = vis;
  vec4 mv = modelViewMatrix * vec4(d * 3000.0, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (vis > 0.0 ? (1.7 + 3.8*pow(flux, 1.5)) * max(uPx, 1.0) : 0.0);
}`;
const FRAG = /* glsl */`
varying vec3 vCol; varying float vA;
void main(){
  vec2 p = gl_PointCoord - 0.5; float r2 = dot(p, p)*4.0;
  float core = exp(-r2*6.0), halo = exp(-r2*2.2)*0.35;
  float a = (core + halo) * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

export function createStars(ctx, skyU, { count = 6500, seed = 7 } = {}) {
  const rnd = mulberry(seed);
  const cel = new Float32Array(count * 3), colA = new Float32Array(count * 3), mag = new Float32Array(count * 2);
  const gp = new THREE.Vector3(-0.867, -0.198, 0.456).normalize(); // galactic pole in the sky shader's celestial frame
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    // uniform on the sphere, with ~35% pulled toward the galactic plane (Milky Way star clouds)
    v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 1e-4) v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); v.normalize();
    if (rnd() < 0.35) { const b = v.dot(gp); v.addScaledVector(gp, -b * (0.75 + 0.2 * rnd())).normalize(); }
    cel.set([v.x, v.y, v.z], i * 3);
    // magnitude: counts rise ~x3 per magnitude -> flux skewed to faint; a handful of very bright stars
    const u = rnd(); const magV = -1.2 + 7.7 * Math.pow(u, 0.22);
    const flux = Math.min(1, Math.pow(10, -0.4 * (magV + 1.2)) * 1.0);
    mag[i * 2] = Math.pow(flux, 0.42); mag[i * 2 + 1] = rnd();
    const bv = Math.min(2, Math.max(-0.3, 0.55 + (rnd() + rnd() + rnd() - 1.5) * 0.75));
    colA.set(bvColour(bv), i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); // unused (direction comes from aCel)
  g.setAttribute('aCel', new THREE.BufferAttribute(cel, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(colA, 3));
  g.setAttribute('aMag', new THREE.BufferAttribute(mag, 2));
  const u = { uLat: skyU.uLat, uStarRot: skyU.uStarRot, uTime: { value: 0 }, uPx: { value: 1 }, uLimit: { value: 0.1 }, uVis: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false });
  mat.name = 'stars';
  const pts = new THREE.Points(g, mat); pts.name = 'stars'; pts.frustumCulled = false; pts.renderOrder = -10; pts.userData.noCull = true;
  pts.onBeforeRender = (r, s, cam) => { pts.position.copy(cam.position); pts.updateMatrixWorld(); };
  ctx.scene.add(pts);
  return {
    points: pts,
    /** night 0..1, cloud cover 0..1, haze/mist/rain, moon brightness 0..1 */
    update(dt, { night, cover, haze = 1, mist = 0, rain = 0, moon = 0, dust = 0 }) {
      u.uTime.value += dt;
      u.uPx.value = ctx.renderer.getPixelRatio();
      const clear = (1 - THREE.MathUtils.smoothstep(cover, 0.3, 0.85)) * (1 - Math.min(1, mist * 1.4)) * (1 - Math.min(1, rain * 2)) * (1 - Math.min(1, dust * 1.2));
      u.uVis.value = night * clear;
      // limiting flux: city glow keeps the faintest out; moonlight and haze raise the floor further
      u.uLimit.value = Math.min(0.85, 0.02 + 0.12 * moon + 0.05 * Math.max(0, haze - 0.6) + 0.25 * (1 - night));
      pts.visible = u.uVis.value > 0.01;
    },
  };
}
