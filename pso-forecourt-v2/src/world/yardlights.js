// YARD LIGHTING — the parts of the plot the canopies don't light: the parking row, the AutoWash / AutoCare yard,
// the building's rear and east (drive-thru) sides, and spill under the building-front soffit downlights.
// Slim LED poles and wall packs (emissive heads) with soft additive light pools on the ground. No real lights are
// added: the scene's light count stays constant, so nothing recompiles when the lamps switch on at dusk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ZONES } from '../site/plan.js';
import { U } from '../engine/materials.js';

const POLE_H = 7.2, ARM = 1.3;

/** Fixture layout, derived from the plan. dir = unit vector the head points (x, z). */
export function yardLightLayout() {
  const P = ZONES.parking, B = ZONES.building, W = ZONES.autowash, C = ZONES.autocare;
  const poles = [], packs = [], spill = [];
  // parking: poles on the strip in front of the park wall, heads reaching north over the bays (park gate kept clear)
  for (const x of [-44, -30, -16, -5, 9, 23, 36]) if (x > P.x0 - 2 && x < P.x1 + 2) poles.push({ x, z: ZONES.parkWall.z - 0.65, dir: [0, -1], pool: [15, 13] });
  // AutoWash yard: between the wash tunnel and the west service lane
  for (const z of [-30, -18]) poles.push({ x: W.x1 + 1.4, z, dir: [1, 0], pool: [14, 14] });
  // building rear (parking side) wall packs
  for (const x of [-28, -18, -8, 2, 12, 21]) packs.push({ x, y: 4.6, z: B.z1 + 0.09, dir: [0, 1], pool: [11, 9] });
  // building east wall: drive-thru lane between the east door and the pickup window
  packs.push({ x: B.x1 + 0.09, y: 4.6, z: 10.1, dir: [1, 0], pool: [10, 14] });
  // AutoCare front, facing the service lane
  for (const x of [-52, -44]) packs.push({ x, y: 4.6, z: C.z0 - 0.09, dir: [0, -1], pool: [10, 8] });
  // spill under the building-front soffit downlights (fixtures already exist)
  for (let x = B.x0 + 4; x <= B.x1 - 3; x += 8) spill.push({ x, z: B.z0 - 2.6, pool: [9, 6] });
  return { poles, packs, spill };
}

function poolTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,236,206,0.8)'); gr.addColorStop(0.35, 'rgba(255,226,190,0.42)'); gr.addColorStop(0.7, 'rgba(255,218,176,0.1)'); gr.addColorStop(1, 'rgba(255,214,170,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function installYardLights(ctx) {
  const { poles, packs, spill } = yardLightLayout();
  const group = new THREE.Group(); group.name = 'yard-lights';
  const o3 = new THREE.Object3D();
  // poles: tapered shaft + base + arm, one instanced mesh
  const poleGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.07, 0.11, POLE_H, 10).translate(0, POLE_H / 2, 0).toNonIndexed(),
    new THREE.CylinderGeometry(0.2, 0.24, 0.45, 10).translate(0, 0.22, 0).toNonIndexed(),
    new THREE.CylinderGeometry(0.045, 0.05, ARM, 6).rotateX(Math.PI / 2).translate(0, POLE_H - 0.08, -ARM / 2).toNonIndexed(),
  ]);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4043, roughness: 0.5, metalness: 0.7 }); poleMat.name = 'yard-pole';
  const poleIM = new THREE.InstancedMesh(poleGeo, poleMat, poles.length); poleIM.name = 'yard-poles'; poleIM.castShadow = true; poleIM.receiveShadow = true;
  const yawOf = (d) => Math.atan2(-d[0], -d[1]); // local -z points along dir
  poles.forEach((p, i) => { o3.position.set(p.x, 0, p.z); o3.rotation.set(0, yawOf(p.dir), 0); o3.updateMatrix(); poleIM.setMatrixAt(i, o3.matrix); ctx.colliders?.addCircle?.(p.x, p.z, 0.25, { y1: POLE_H, tag: 'pole' }); });
  group.add(poleIM);
  // heads: flat LED luminaires (poles) and wall packs, emissive at night
  const headMat = new THREE.MeshStandardMaterial({ color: 0x2b2f31, emissive: 0xfff3e2, emissiveIntensity: 0, roughness: 0.45, metalness: 0.5 }); headMat.name = 'yard-light-heads';
  const headGeo = mergeGeometries([new THREE.BoxGeometry(0.38, 0.09, 0.66).toNonIndexed(), new THREE.BoxGeometry(0.3, 0.02, 0.54).translate(0, -0.05, 0).toNonIndexed()]);
  const packGeo = mergeGeometries([new THREE.BoxGeometry(0.42, 0.3, 0.2).translate(0, 0, -0.1).toNonIndexed(), new THREE.BoxGeometry(0.34, 0.03, 0.16).translate(0, -0.16, -0.12).toNonIndexed()]);
  const heads = new THREE.InstancedMesh(headGeo, headMat, poles.length); heads.name = 'yard-light-heads';
  poles.forEach((p, i) => { o3.position.set(p.x + p.dir[0] * ARM, POLE_H - 0.1, p.z + p.dir[1] * ARM); o3.rotation.set(0, yawOf(p.dir), 0); o3.updateMatrix(); heads.setMatrixAt(i, o3.matrix); });
  const packIM = new THREE.InstancedMesh(packGeo, headMat, packs.length); packIM.name = 'yard-wall-packs';
  packs.forEach((p, i) => { o3.position.set(p.x, p.y, p.z); o3.rotation.set(0, yawOf(p.dir) + Math.PI, 0); o3.updateMatrix(); packIM.setMatrixAt(i, o3.matrix); });
  group.add(heads, packIM);
  // ground pools
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true });
  poolMat.name = 'yard-light-pools';
  const all = [
    ...poles.map((p) => ({ x: p.x + p.dir[0] * (ARM + 2.2), z: p.z + p.dir[1] * (ARM + 2.2), s: p.pool, k: 1 })),
    ...packs.map((p) => ({ x: p.x + p.dir[0] * 3.2, z: p.z + p.dir[1] * 3.2, s: p.pool, k: 0.85 })),
    ...spill.map((p) => ({ x: p.x, z: p.z, s: p.pool, k: 0.6 })),
  ];
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, all.length); pools.name = 'yard-light-pools';
  pools.renderOrder = 2; pools.userData.noCull = true;
  const col = new THREE.Color();
  all.forEach((p, i) => { o3.position.set(p.x, (ctx.groundAt?.(p.x, p.z) ?? 0) + 0.035, p.z); o3.rotation.set(0, 0, 0); o3.scale.set(p.s[0], 1, p.s[1]); o3.updateMatrix(); pools.setMatrixAt(i, o3.matrix); pools.setColorAt(i, col.setScalar(p.k)); });
  group.add(pools);
  ctx.scene.add(group);
  ctx.addSystem('yard-lights', () => {
    const n = U.uNight.value;
    const on = THREE.MathUtils.smoothstep(n, 0.35, 0.8);
    headMat.emissiveIntensity = on * 2.4;
    poolMat.opacity = on * 0.15;
    poolMat.visible = on > 0.01;
  }, { hz: 4 });
  return { layout: { poles, packs, spill }, group };
}
