// INSTANCED EV FLEET (owner C6): electric cars and e-scooties drawn with a few
// InstancedMeshes (≈6 draw calls for a whole fleet). Each slot can drive along
// a polyline (forwards or reversing), park, glow its charge-port LED and hide.
// Local frame: forward = +Z, left = +X, origin at ground under the car centre.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std } from '../../engine/materials.js';

const clean = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
const merge = (list) => mergeGeometries(list.map(clean));

function profileGeo(points, width, bevel = 0.06) {
  const s = new THREE.Shape(); s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) { const p = points[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // shape +X (forward) -> +Z
  return g;
}

/** Car geometry parts for a 4.55 m electric crossover. */
function carParts() {
  const L = 2.28;
  const body = profileGeo([[-L, 0.32], [L - 0.12, 0.32], [L + 0.02, 0.42, L, 0.62], [L - 0.15, 0.8, L - 0.5, 0.84], [0.95, 0.94], [-1.55, 0.96], [-L + 0.05, 0.9, -L, 0.62]], 1.86, 0.09);
  const glass = profileGeo([[0.98, 0.9], [0.15, 1.44], [-1.2, 1.47], [-1.95, 1.0], [-1.7, 0.92]], 1.62, 0.07);
  const roof = profileGeo([[0.2, 1.43], [-1.1, 1.46], [-1.2, 1.5], [0.12, 1.48]], 1.5, 0.04);
  const trim = [];
  // lower cladding / bumpers / mirrors
  const bump = (z, d) => { const g = new THREE.BoxGeometry(1.84, 0.18, d); g.translate(0, 0.33, z); return g; };
  trim.push(bump(L - 0.12, 0.2), bump(-L + 0.12, 0.2));
  for (const x of [-1, 1]) { const m = new THREE.BoxGeometry(0.16, 0.09, 0.2); m.translate(x * 1.0, 1.0, 0.85); trim.push(m); const sill = new THREE.BoxGeometry(0.05, 0.1, 2.6); sill.translate(x * 0.93, 0.36, 0); trim.push(sill); }
  const wheels = [], rims = [];
  for (const x of [-0.8, 0.8]) for (const z of [-1.42, 1.48]) {
    const t = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20); t.rotateZ(Math.PI / 2); t.translate(x, 0.36, z); wheels.push(t);
    const r = new THREE.CylinderGeometry(0.24, 0.24, 0.02, 10); r.rotateZ(Math.PI / 2); r.translate(x + Math.sign(x) * 0.12, 0.36, z); rims.push(r);
  }
  // lights: full-width front LED bar (white) + rear bar (red): vertex colours
  const lights = [];
  const bar = (z, w, col) => { const g = new THREE.BoxGeometry(w, 0.05, 0.04); g.translate(0, 0.78, z); const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = col[0]; c[i + 1] = col[1]; c[i + 2] = col[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  lights.push(bar(L - 0.08, 1.5, [1.6, 1.6, 1.7]), bar(-L + 0.02, 1.6, [1.4, 0.05, 0.05]));
  const lightsG = mergeGeometries(lights.map((g) => g.toNonIndexed()));
  const port = new THREE.BoxGeometry(0.1, 0.05, 0.03); port.translate(0.72, 0.82, L - 0.3);
  return { body: merge([body, roof]), glass: merge([glass]), trim: merge(trim), wheels: merge(wheels), rims: merge(rims), lights: lightsG, port, portLocal: new THREE.Vector3(0.72, 0.82, L - 0.1) };
}

/** E-scooty parts (1.75 m step-through scooter). */
function scooterParts() {
  const body = profileGeo([[-0.72, 0.36], [-0.2, 0.3], [0.45, 0.3], [0.62, 0.5], [0.66, 0.98], [0.56, 1.0], [0.48, 0.56], [0.15, 0.48], [-0.25, 0.62], [-0.72, 0.66], [-0.85, 0.5]], 0.36, 0.05);
  const seat = new THREE.BoxGeometry(0.3, 0.08, 0.6); seat.translate(0, 0.7, -0.4);
  const bars = new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8); bars.rotateZ(Math.PI / 2); bars.translate(0, 1.04, 0.58);
  const wheels = [];
  for (const z of [-0.6, 0.62]) { const t = new THREE.CylinderGeometry(0.22, 0.22, 0.1, 18); t.rotateZ(Math.PI / 2); t.translate(0, 0.22, z); wheels.push(t); }
  const lights = [];
  const head = new THREE.BoxGeometry(0.14, 0.07, 0.05); head.translate(0, 0.9, 0.67); lights.push(head);
  const lg = mergeGeometries(lights.map((g) => { g = g.toNonIndexed(); const c = new Float32Array(g.attributes.position.count * 3).fill(1.5); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }));
  const port = new THREE.BoxGeometry(0.06, 0.04, 0.03); port.translate(0.17, 0.6, -0.2);
  return { body: merge([body]), trim: merge([seat, bars]), wheels: merge(wheels), lights: lg, port, portLocal: new THREE.Vector3(0.2, 0.58, -0.2) };
}

const CAR_COLOURS = [0xf2f2ee, 0x1b2a44, 0x8a9096, 0x101114, 0x5d7a8c, 0xb8b4a8, 0x7a1f2b, 0x2f5d50];
const SCOOTER_COLOURS = [0xf0538a, 0xffffff, 0x7fc8d8, 0xffd0dc, 0x1b2a44];

/**
 * createFleet(ctx, parent, { kind:'car'|'scooter', count, rng, name })
 * slot API: place(i,x,z,yaw) hide(i) colour(i,hex) drive(i, path[[x,z]...], {reverse, speed}) -> Promise
 *           portWorld(i) -> Vector3   portDir(i) -> Vector3 (insertion direction)   setPort(i, 'off'|'charging'|'done')
 */
export function createFleet(ctx, parent, { kind = 'car', count = 6, rng = Math.random, name = 'fleet' } = {}) {
  const parts = kind === 'car' ? carParts() : scooterParts();
  const paint = std({ color: 0xffffff, roughness: 0.28, metalness: 0.35, physical: true, clearcoat: 1, clearcoatRoughness: 0.08 }); paint.name = `${name}-paint`;
  const glass = std({ color: 0x1a232b, roughness: 0.06, metalness: 0.6, envMapIntensity: 1.6 }); glass.name = `${name}-glass`;
  const trim = std({ color: 0x15171a, roughness: 0.7 }); trim.name = `${name}-trim`;
  const tyre = std({ color: 0x121212, roughness: 0.92 }); tyre.name = `${name}-tyre`;
  const rim = std({ color: 0xb8bcc2, roughness: 0.25, metalness: 1 }); rim.name = `${name}-rim`;
  const light = new THREE.MeshBasicMaterial({ vertexColors: true }); light.name = `${name}-lights`;
  const portM = new THREE.MeshBasicMaterial({ color: 0xffffff }); portM.name = `${name}-port`;
  const meshes = [];
  const mk = (geo, mat, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, count); m.castShadow = shadow; m.receiveShadow = true; m.name = `${name}:${mat.name}`; m.frustumCulled = false; parent.add(m); meshes.push(m); return m; };
  const body = mk(parts.body, paint);
  if (parts.glass) mk(parts.glass, glass);
  mk(parts.trim, trim); mk(parts.wheels, tyre);
  if (parts.rims) mk(parts.rims, rim, false);
  mk(parts.lights, light, false);
  const port = mk(parts.port, portM, false);
  const palette = kind === 'car' ? CAR_COLOURS : SCOOTER_COLOURS;
  const slots = [];
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  const off = new THREE.Color(0x101010), green = new THREE.Color(0x22ff77), blue = new THREE.Color(0x3aa0ff), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    slots.push({ i, x: 0, z: 0, yaw: 0, visible: false, path: null, port: 'off', resolve: null });
    body.setColorAt(i, new THREE.Color(palette[Math.floor(rng() * palette.length)]));
    port.setColorAt(i, off);
    for (const m of meshes) m.setMatrixAt(i, zero);
  }
  const write = (s) => {
    if (!s.visible) { for (const m of meshes) m.setMatrixAt(s.i, zero); }
    else { q.setFromAxisAngle(Y, s.yaw); p.set(s.x, ctx.groundAt ? 0 : 0, s.z); m4.compose(p, q, one); for (const m of meshes) m.setMatrixAt(s.i, m4); }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  };
  const api = {
    kind, slots, meshes,
    place(i, x, z, yaw) { const s = slots[i]; Object.assign(s, { x, z, yaw, visible: true, path: null }); write(s); },
    hide(i) { const s = slots[i]; s.visible = false; s.path = null; write(s); },
    colour(i, hex) { body.setColorAt(i, new THREE.Color(hex)); body.instanceColor.needsUpdate = true; },
    recolour(i) { api.colour(i, palette[Math.floor(rng() * palette.length)]); },
    free() { return slots.find((s) => !s.visible && !s.claimed); },
    /** Drive along [[x,z],...] starting from the current pose (or the first point). reverse: car moves backwards. */
    drive(i, path, { reverse = false, speed = kind === 'car' ? 3.2 : 2.5 } = {}) {
      const s = slots[i];
      if (!s.visible) { s.x = path[0][0]; s.z = path[0][1]; s.visible = true; const d = path[1] ? Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1]) : 0; s.yaw = reverse ? d + Math.PI : d; }
      s.path = path.map(([x, z]) => [x, z]); s.k = 1; s.reverse = reverse; s.speed = speed; s.v = 0;
      return new Promise((res) => { s.resolve = res; });
    },
    portWorld(i, out = new THREE.Vector3()) { const s = slots[i]; return out.copy(parts.portLocal).applyAxisAngle(Y, s.yaw).add(new THREE.Vector3(s.x, 0, s.z)); },
    /** Direction a plug travels to enter the port (into the car body). */
    portDir(i) { const s = slots[i]; return kind === 'car' ? new THREE.Vector3(0, 0, -1).applyAxisAngle(Y, s.yaw) : new THREE.Vector3(-1, 0, 0).applyAxisAngle(Y, s.yaw); },
    setPort(i, st) { slots[i].port = st; },
    update(dt, t) {
      for (const s of slots) {
        if (s.path && s.k >= s.path.length) { s.path = null; s.v = 0; }
        if (s.path) {
          const tgt = s.path[s.k];
          const dx = tgt[0] - s.x, dz = tgt[1] - s.z, d = Math.hypot(dx, dz);
          const last = s.k === s.path.length - 1;
          const vmax = last ? Math.min(s.speed, 0.4 + d * 0.9) : s.speed;
          s.v += Math.max(-4 * dt, Math.min(2 * dt, vmax - s.v));
          const step = Math.min(d, s.v * dt);
          if (d > 1e-4) {
            s.x += dx / d * step; s.z += dz / d * step;
            let want = Math.atan2(dx, dz); if (s.reverse) want += Math.PI;
            let da = want - s.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
            s.yaw += da * Math.min(1, dt * (kind === 'car' ? 3.5 : 5));
          }
          if (d - step < 0.02) {
            s.k++;
            if (s.k >= s.path.length) { s.path = null; s.v = 0; const r = s.resolve; s.resolve = null; r?.(); }
          }
          write(s);
        }
        const st = s.port;
        if (st === 'off') c.copy(off); else if (st === 'done') c.copy(green).multiplyScalar(1.4); else c.copy(blue).multiplyScalar(0.8 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + s.i)));
        port.setColorAt(s.i, c);
      }
      port.instanceColor.needsUpdate = true;
    },
    dispose() { for (const m of meshes) { m.geometry.dispose(); m.dispose(); } for (const m of [paint, glass, trim, tyre, rim, light, portM]) m.dispose(); },
  };
  body.instanceColor.needsUpdate = true;
  return api;
}
