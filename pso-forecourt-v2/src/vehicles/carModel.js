// PLAYER CAR — a procedural compact saloon (right-hand drive, as in Pakistan)
// with a full interior for the cockpit camera: dashboard, live instrument
// cluster (speed + a fuel gauge that rises while fuelling), steering wheel,
// seats, a phone in a dash mount showing the PSO app, and a PSO air-freshener
// hanging from the mirror. Local frame: faces -Z, origin on the ground at the
// centre of the wheelbase. Movable parts: wheels, driver window, wipers, lamps.
import * as THREE from 'three';
import { std, materials } from '../engine/materials.js';
import { canvasTexture, FONTS } from '../engine/textures.js';
import { drawLogo } from '../ui/brandassets.js';
import { bag, tube, tyreGeo, rim, plateTexture, lampMat, lightPoolTexture } from './parts.js';
import { drawCluster, drawPhone } from './cockpit.js';

const P = (pts) => pts.map(([z, y]) => new THREE.Vector2(-z, y));

function extrudeProfile(B, pts, width, mat, { bevel = 0.05, segs = 3 } = {}) {
  const shape = new THREE.Shape(P(pts));
  const depth = Math.max(0.01, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 6 });
  g.rotateY(Math.PI / 2); g.translate(-depth / 2, 0, 0);
  g.computeVertexNormals();
  return B.mesh(g, mat);
}

function polyPane(B, pts, mat) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))));
  const m = B.mesh(g, mat, { shadow: false });
  m.rotation.y = -Math.PI / 2; // shape x -> car z
  return m;
}

function quad(B, a, b, c, d, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return B.mesh(g, mat, { shadow: false });
}

function freshenerTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const g = c.getContext('2d');
  // a little tree-shaped card in PSO green with the official roundel on a white disc
  g.fillStyle = '#00A65A';
  g.beginPath(); g.moveTo(64, 6); g.lineTo(118, 70); g.lineTo(96, 70); g.lineTo(122, 128); g.lineTo(84, 128); g.lineTo(84, 186); g.lineTo(44, 186); g.lineTo(44, 128); g.lineTo(6, 128); g.lineTo(32, 70); g.lineTo(10, 70); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 92, 30, 0, 7); g.fill();
  drawLogo(g, 'roundel', 38, 66, 52, 52);
  g.fillStyle = '#fff'; g.font = `700 15px ${FONTS.latin}`; g.textAlign = 'center'; g.fillText('FRESH', 64, 162);
  return canvasTexture(c);
}

/**
 * Build the player car. opts: { color, plate:{text,year}, tier }
 * Returns { root, parts..., setState(state, dt), cluster, phone, dispose }
 */
export function buildCar({ color = 0x1c4f86, plate, tier } = {}) {
  const B = bag();
  const L = materials();
  const root = new THREE.Group(); root.name = 'player-car';
  const body = new THREE.Group(); root.add(body); // pitches/rolls with suspension
  const paint = B.m(std({ physical: true, color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const trimBlack = B.m(std({ color: 0x0d0e10, roughness: 0.45, metalness: 0.2 }));
  const plastic = B.m(std({ color: 0x1a1b1e, roughness: 0.8 }));
  const chrome = L.chrome;
  const glass = B.m(new THREE.MeshPhysicalMaterial({ color: 0x9fb6c2, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.18, envMapIntensity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  const tint = B.m(new THREE.MeshPhysicalMaterial({ color: 0x2a3640, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.5, envMapIntensity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  const dash = B.m(std({ color: 0x202226, roughness: 0.85, wet: 0 }));
  const fabric = B.m(std({ color: 0x3a3a40, roughness: 0.95, wet: 0 }));
  const fabricAccent = B.m(std({ color: 0x5a4a3c, roughness: 0.95, wet: 0 }));
  const silver = B.m(std({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.9, wet: 0 }));
  const headliner = B.m(std({ color: 0xbdb6aa, roughness: 0.95, wet: 0, side: THREE.DoubleSide }));

  // ---------- lower body (extruded side profile with wheel arches)
  const arch = (cz) => { const a = []; for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI; a.push([cz + 0.4 * Math.cos(t), 0.31 + 0.4 * Math.sin(t)]); } return a; };
  const lower = [
    [-2.12, 0.27], [-2.2, 0.34], [-2.23, 0.5], [-2.2, 0.64], [-2.08, 0.74], [-1.7, 0.82], [-1.3, 0.88], [-0.98, 0.94],
    [0.0, 0.97], [1.3, 0.99], [1.55, 1.0], [2.05, 0.97], [2.2, 0.88], [2.23, 0.62], [2.2, 0.36], [2.12, 0.27],
    [1.74, 0.27], ...arch(1.32), [0.9, 0.24], [-0.9, 0.24], ...arch(-1.32), [-1.74, 0.27],
  ];
  // the cabin stays open: two door/side panels + a bonnet block + a boot block (no lid over the seats)
  for (const sx of [-1, 1]) { const side = extrudeProfile(B, lower, 0.14, paint, { bevel: 0.05, segs: 3 }); side.position.x = sx * 0.83; body.add(side); }
  body.add(extrudeProfile(B, [[-2.12, 0.27], [-2.2, 0.34], [-2.23, 0.5], [-2.2, 0.64], [-2.08, 0.74], [-1.7, 0.82], [-1.3, 0.88], [-0.98, 0.94], [-0.98, 0.72], [-1.74, 0.72], [-1.74, 0.27]], 1.8, paint, { bevel: 0.07, segs: 3 }));
  body.add(extrudeProfile(B, [[1.45, 0.99], [1.55, 1.0], [2.05, 0.97], [2.2, 0.88], [2.23, 0.62], [2.2, 0.36], [2.12, 0.27], [1.74, 0.27], [1.74, 0.72], [1.45, 0.72]], 1.8, paint, { bevel: 0.07, segs: 3 }));
  { const fw = B.mesh(new THREE.BoxGeometry(1.62, 0.66, 0.04), trimBlack); fw.position.set(0, 0.62, -0.99); body.add(fw); const rb = B.mesh(new THREE.BoxGeometry(1.62, 0.45, 0.04), trimBlack); rb.position.set(0, 0.5, 1.47); body.add(rb); }
  // sill / underbody shadow catcher
  const under = B.mesh(new THREE.BoxGeometry(1.6, 0.1, 3.9), trimBlack); under.position.set(0, 0.3, 0); body.add(under);
  // roof slab
  const roof = extrudeProfile(B, [[-0.34, 1.4], [0.84, 1.4], [0.8, 1.47], [0.6, 1.49], [-0.1, 1.49], [-0.28, 1.46]], 1.36, paint, { bevel: 0.04, segs: 2 });
  body.add(roof);
  const lining = B.mesh(new THREE.PlaneGeometry(1.34, 1.16), headliner, { shadow: false }); lining.rotation.x = Math.PI / 2; lining.position.set(0, 1.395, 0.25); body.add(lining);
  // pillars
  for (const sx of [-1, 1]) {
    body.add(tube(B, [sx * 0.69, 0.96, -0.97], [sx * 0.66, 1.42, -0.33], 0.035, paint));
    const bp = B.mesh(new THREE.BoxGeometry(0.06, 0.46, 0.09), trimBlack); bp.position.set(sx * 0.7, 1.19, 0.22); body.add(bp);
    body.add(tube(B, [sx * 0.68, 1.42, 0.8], [sx * 0.7, 0.99, 1.47], 0.07, paint));
    // door seams and handles
    for (const z of [-0.95, 0.22, 1.4]) { const seam = B.mesh(new THREE.BoxGeometry(0.004, 0.64, 0.008), trimBlack, { shadow: false }); seam.position.set(sx * 0.962, 0.62, z); body.add(seam); }
    for (const z of [-0.1, 1.05]) { const h = B.mesh(new THREE.BoxGeometry(0.02, 0.03, 0.16), chrome, { shadow: false }); h.position.set(sx * 0.965, 0.84, z); body.add(h); }
    // window frame strip
    const strip = B.mesh(new THREE.BoxGeometry(0.02, 0.02, 2.4), chrome, { shadow: false }); strip.position.set(sx * 0.715, 0.975, 0.25); body.add(strip);
    // side mirror
    const mg = new THREE.Group(); mg.position.set(sx * 0.86, 0.98, -0.82); body.add(mg);
    const stalk = B.mesh(new THREE.BoxGeometry(0.14, 0.04, 0.08), trimBlack); stalk.position.x = sx * 0.05; mg.add(stalk);
    const hous = B.mesh(new THREE.SphereGeometry(0.1, 12, 8), paint); hous.scale.set(0.8, 0.6, 0.55); hous.position.set(sx * 0.15, 0.04, 0); mg.add(hous);
    const glassM = B.mesh(new THREE.PlaneGeometry(0.13, 0.08), L.chrome, { shadow: false }); glassM.position.set(sx * 0.15, 0.04, 0.056); mg.add(glassM);
  }
  // ---------- glass
  body.add(quad(B, [-0.68, 0.965, -0.99], [0.68, 0.965, -0.99], [0.62, 1.415, -0.33], [-0.62, 1.415, -0.33], glass));
  body.add(quad(B, [0.66, 0.995, 1.49], [-0.66, 0.995, 1.49], [-0.6, 1.415, 0.81], [0.6, 1.415, 0.81], tint));
  const sidePanes = {};
  for (const sx of [-1, 1]) {
    const front = polyPane(B, [[-0.95, 0.97], [-0.33, 1.41], [0.2, 1.41], [0.2, 0.97]], glass); front.position.x = sx * 0.705;
    const rear = polyPane(B, [[0.24, 0.97], [0.24, 1.41], [0.79, 1.41], [1.42, 1.0], [1.42, 0.97]], tint); rear.position.x = sx * 0.705;
    body.add(front, rear); sidePanes[sx] = front;
  }
  const driverWindow = sidePanes[1]; // RHD: driver sits on the right (+X)
  // ---------- front and rear details
  const grille = B.mesh(new THREE.BoxGeometry(1.0, 0.16, 0.04), trimBlack); grille.position.set(0, 0.58, -2.235); body.add(grille);
  for (let i = 0; i < 3; i++) { const bar = B.mesh(new THREE.BoxGeometry(0.98, 0.012, 0.02), chrome, { shadow: false }); bar.position.set(0, 0.53 + i * 0.05, -2.255); body.add(bar); }
  const lowerIntake = B.mesh(new THREE.BoxGeometry(1.3, 0.1, 0.04), trimBlack); lowerIntake.position.set(0, 0.36, -2.225); body.add(lowerIntake);
  const head = lampMat(B, 0xfff6e8, 0.15), tail = lampMat(B, 0xff1a10, 0.25), amberF = lampMat(B, 0xffa21a, 0.02), amberR = lampMat(B, 0xffa21a, 0.02), reverse = lampMat(B, 0xffffff, 0.0);
  const lamps = { head, tail, amberL: [], amberR: [] };
  for (const sx of [-1, 1]) {
    const hl = B.mesh(new THREE.BoxGeometry(0.4, 0.11, 0.08), head, { shadow: false }); hl.position.set(sx * 0.6, 0.7, -2.17); hl.rotation.y = sx * 0.18; body.add(hl);
    const bez = B.mesh(new THREE.BoxGeometry(0.43, 0.13, 0.06), chrome, { shadow: false }); bez.position.set(sx * 0.6, 0.7, -2.15); bez.rotation.y = sx * 0.18; body.add(bez);
    const tl = B.mesh(new THREE.BoxGeometry(0.42, 0.12, 0.06), tail, { shadow: false }); tl.position.set(sx * 0.6, 0.8, 2.2); body.add(tl);
    const rv = B.mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05), reverse, { shadow: false }); rv.position.set(sx * 0.3, 0.8, 2.21); body.add(rv);
    const fi = B.mesh(new THREE.BoxGeometry(0.1, 0.05, 0.08), B.m(amberF.clone()), { shadow: false }); fi.position.set(sx * 0.86, 0.62, -2.06); body.add(fi);
    const ri = B.mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), B.m(amberR.clone()), { shadow: false }); ri.position.set(sx * 0.72, 0.7, 2.215); body.add(ri);
    (sx < 0 ? lamps.amberL : lamps.amberR).push(fi.material, ri.material);
  }
  lamps.reverse = reverse;
  // bumpers' rubbing strips
  for (const z of [-2.25, 2.25]) { const rs = B.mesh(new THREE.BoxGeometry(1.5, 0.05, 0.03), trimBlack, { shadow: false }); rs.position.set(0, 0.46, z); body.add(rs); }
  // plates
  const ptex = B.t(plateTexture(plate || { text: 'QAA-000', year: 2024 }));
  const pmat = B.m(std({ map: ptex, roughness: 0.5, wet: 0.5 }));
  const pf = B.mesh(new THREE.PlaneGeometry(0.52, 0.13), pmat, { shadow: false }); pf.position.set(0, 0.42, -2.29); pf.rotation.y = Math.PI; body.add(pf);
  const pr = B.mesh(new THREE.PlaneGeometry(0.52, 0.13), pmat, { shadow: false }); pr.position.set(0, 0.56, 2.255); body.add(pr);
  // exhaust
  const ex = B.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 10), chrome, { shadow: false }); ex.rotation.x = Math.PI / 2; ex.position.set(-0.55, 0.3, 2.2); body.add(ex);
  // fuel flap (left rear quarter, as on most local saloons)
  const flap = B.mesh(new THREE.CircleGeometry(0.075, 16), paint, { shadow: false }); flap.position.set(-0.968, 0.82, 1.62); flap.rotation.y = -Math.PI / 2; body.add(flap);
  const flapRing = B.mesh(new THREE.RingGeometry(0.075, 0.082, 20), trimBlack, { shadow: false }); flapRing.position.copy(flap.position); flapRing.position.x -= 0.001; flapRing.rotation.y = -Math.PI / 2; body.add(flapRing);

  // ---------- wipers
  const wipers = [];
  for (const px of [-0.42, 0.12]) {
    const pivot = new THREE.Group(); pivot.position.set(px, 0.975, -0.975); pivot.rotation.set(0.972, 0, 0); body.add(pivot); // lies on the windscreen slope
    const arm = new THREE.Group(); pivot.add(arm);
    const blade = B.mesh(new THREE.BoxGeometry(0.5, 0.012, 0.018), trimBlack, { shadow: false }); blade.position.set(0.25, 0, -0.012); arm.add(blade);
    wipers.push(arm);
  }

  // ---------- wheels
  const tyreMat = L.rubber, rimMat = B.m(std({ color: 0xc9ccd1, metalness: 0.95, roughness: 0.22 })), rimDark = B.m(std({ color: 0x2a2c30, metalness: 0.6, roughness: 0.5 }));
  const tg = tyreGeo(0.31, 0.2);
  B.g(tg);
  const wheels = [], front = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const steer = new THREE.Group(); steer.position.set(sx * 0.78, 0.31, sz * 1.32); root.add(steer);
    const spin = new THREE.Group(); steer.add(spin);
    const ty = new THREE.Mesh(tg, tyreMat); ty.castShadow = true; spin.add(ty);
    spin.add(rim(B, 0.31, 0.2, rimMat, rimDark, sx));
    wheels.push(spin); if (sz < 0) front.push(steer);
  }

  // ---------- interior
  const interior = new THREE.Group(); interior.name = 'car-interior'; body.add(interior);
  const floor = B.mesh(new THREE.PlaneGeometry(1.6, 3.0), fabric, { shadow: false }); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.32, 0.2); interior.add(floor);
  for (const sx of [-1, 1]) {
    const trim = B.mesh(new THREE.PlaneGeometry(2.45, 0.66), fabricAccent, { shadow: false }); trim.rotation.y = -sx * Math.PI / 2; trim.position.set(sx * 0.755, 0.64, 0.25); interior.add(trim);
    const sill = B.mesh(new THREE.BoxGeometry(0.06, 0.05, 2.4), dash, { shadow: false }); sill.position.set(sx * 0.74, 0.95, 0.25); interior.add(sill);
    const pull = B.mesh(new THREE.BoxGeometry(0.05, 0.04, 0.3), silver, { shadow: false }); pull.position.set(sx * 0.74, 0.82, -0.2); interior.add(pull);
  }
  // dashboard (extruded profile, full width)
  interior.add(extrudeProfile(B, [[-1.0, 0.95], [-0.62, 1.0], [-0.5, 0.97], [-0.46, 0.84], [-0.5, 0.6], [-0.72, 0.42], [-1.0, 0.5]], 1.56, dash, { bevel: 0.03, segs: 2 }));
  // instrument binnacle and live cluster (driver side, +X)
  const binn = B.mesh(new THREE.BoxGeometry(0.46, 0.06, 0.16), dash); binn.position.set(0.36, 0.995, -0.49); binn.rotation.x = 0.15; interior.add(binn);
  const clusterCanvas = document.createElement('canvas'); clusterCanvas.width = 512; clusterCanvas.height = 224;
  const clusterTex = B.t(canvasTexture(clusterCanvas, { mips: false }));
  clusterTex.wrapS = clusterTex.wrapT = THREE.ClampToEdgeWrapping;
  const clusterMat = B.m(new THREE.MeshBasicMaterial({ map: clusterTex, toneMapped: false }));
  const cluster = B.mesh(new THREE.PlaneGeometry(0.42, 0.18), clusterMat, { shadow: false }); cluster.position.set(0.36, 0.905, -0.443); cluster.rotation.x = -0.25; interior.add(cluster);
  // steering wheel
  const sw = new THREE.Group(); sw.position.set(0.36, 0.86, -0.36); sw.rotation.x = -0.42; interior.add(sw);
  const swRim = B.mesh(new THREE.TorusGeometry(0.175, 0.019, 10, 36), dash); sw.add(swRim);
  const hub = B.mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 16), dash); hub.rotation.x = Math.PI / 2; sw.add(hub);
  for (const a of [-Math.PI / 2, Math.PI * 0.12, Math.PI * 0.88]) { const sp = B.mesh(new THREE.BoxGeometry(0.15, 0.026, 0.014), silver); sp.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0); sp.rotation.z = a; sw.add(sp); }
  const swSpin = new THREE.Group(); swSpin.add(...[...sw.children]); sw.add(swSpin);
  interior.add(tube(B, [0.36, 0.8, -0.42], [0.36, 0.72, -0.6], 0.03, dash));
  // centre console, gear lever, vents
  const cons = B.mesh(new THREE.BoxGeometry(0.22, 0.24, 0.8), dash); cons.position.set(0, 0.45, -0.1); interior.add(cons);
  const lever = tube(B, [0, 0.58, -0.05], [0, 0.7, -0.08], 0.012, silver); interior.add(lever);
  const knob = B.mesh(new THREE.SphereGeometry(0.03, 10, 8), dash); knob.position.set(0, 0.71, -0.08); interior.add(knob);
  for (const x of [-0.12, 0.12, -0.62, 0.62]) { const v = B.mesh(new THREE.BoxGeometry(0.12, 0.05, 0.02), silver, { shadow: false }); v.position.set(x, 0.86, -0.47); interior.add(v); }
  // phone on a dash mount (PSO app)
  const phoneCanvas = document.createElement('canvas'); phoneCanvas.width = 160; phoneCanvas.height = 320;
  const phoneTex = B.t(canvasTexture(phoneCanvas, { mips: false })); phoneTex.wrapS = phoneTex.wrapT = THREE.ClampToEdgeWrapping;
  const phoneG = new THREE.Group(); phoneG.position.set(0.05, 1.04, -0.6); phoneG.rotation.x = -0.25; interior.add(phoneG);
  const phBody = B.mesh(new THREE.BoxGeometry(0.08, 0.16, 0.01), trimBlack, { shadow: false }); phoneG.add(phBody);
  const phScreen = B.mesh(new THREE.PlaneGeometry(0.072, 0.15), B.m(new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false })), { shadow: false }); phScreen.position.z = 0.0055; phoneG.add(phScreen);
  const clamp = B.mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), plastic, { shadow: false }); clamp.position.set(0, -0.085, -0.005); phoneG.add(clamp);
  interior.add(tube(B, [0.05, 0.97, -0.62], [0.05, 0.94, -0.66], 0.008, plastic));
  // rear-view mirror + PSO air-freshener
  const rvm = B.mesh(new THREE.BoxGeometry(0.24, 0.065, 0.03), trimBlack, { shadow: false }); rvm.position.set(0, 1.33, -0.42); interior.add(rvm);
  const rvmGlass = B.mesh(new THREE.PlaneGeometry(0.22, 0.055), L.chrome, { shadow: false }); rvmGlass.position.set(0, 1.33, -0.404); interior.add(rvmGlass);
  interior.add(tube(B, [0, 1.36, -0.42], [0, 1.4, -0.4], 0.008, trimBlack));
  const fresh = new THREE.Group(); fresh.position.set(0.04, 1.3, -0.42); interior.add(fresh);
  fresh.add(tube(B, [0, 0, 0], [0, -0.09, 0], 0.0015, B.m(new THREE.MeshBasicMaterial({ color: 0xeeeeee }))));
  const freshTex = B.t(freshenerTexture());
  const card = B.mesh(new THREE.PlaneGeometry(0.06, 0.09), B.m(new THREE.MeshStandardMaterial({ map: freshTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 })), { shadow: false });
  card.position.y = -0.135; fresh.add(card);
  // seats
  for (const sx of [-1, 1]) {
    const cush = B.mesh(new THREE.BoxGeometry(0.5, 0.14, 0.52), fabric); cush.position.set(sx * 0.37, 0.48, 0.18); interior.add(cush);
    const back = B.mesh(new THREE.BoxGeometry(0.5, 0.64, 0.12), fabric); back.position.set(sx * 0.37, 0.82, 0.48); back.rotation.x = 0.2; interior.add(back);
    const insert = B.mesh(new THREE.BoxGeometry(0.3, 0.5, 0.01), fabricAccent, { shadow: false }); insert.position.set(sx * 0.37, 0.82, 0.415); insert.rotation.x = 0.2; interior.add(insert);
    const hr = B.mesh(new THREE.BoxGeometry(0.26, 0.16, 0.09), fabric); hr.position.set(sx * 0.37, 1.24, 0.58); hr.rotation.x = 0.15; interior.add(hr);
  }
  const bench = B.mesh(new THREE.BoxGeometry(1.4, 0.16, 0.5), fabric); bench.position.set(0, 0.48, 1.05); interior.add(bench);
  const benchBack = B.mesh(new THREE.BoxGeometry(1.4, 0.56, 0.12), fabric); benchBack.position.set(0, 0.8, 1.33); benchBack.rotation.x = 0.22; interior.add(benchBack);
  const shelf = B.mesh(new THREE.BoxGeometry(1.36, 0.03, 0.3), dash); shelf.position.set(0, 1.0, 1.5); interior.add(shelf);

  // ---------- headlight pool (+ a spot light on capable tiers)
  const poolTex = B.t(lightPoolTexture());
  const poolMat = B.m(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true }));
  const pool = B.mesh(new THREE.PlaneGeometry(5.2, 20), poolMat, { shadow: false }); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, -13.5); pool.renderOrder = 2; root.add(pool);
  let spot = null;
  if (!tier || (tier.maxLights || 4) >= 6) {
    spot = new THREE.SpotLight(0xfff1dc, 0, 48, 0.4, 0.85, 1.5); spot.position.set(0, 0.75, -2.0); spot.target.position.set(0, 0, -26); // low beam: narrow, soft, aimed long root.add(spot, spot.target);
  }

  const clusterG = clusterCanvas.getContext('2d'), phoneGfx = phoneCanvas.getContext('2d');
  let clusterAcc = 1, phoneKey = '', wipeT = 0, fSwing = 0, fVel = 0;
  const api = {
    root, body, interior, wheels, front, driverWindow, wipers, lamps, cluster, steeringWheel: swSpin, freshener: fresh,
    seat: new THREE.Vector3(0.36, 0.42, 0.2), eye: new THREE.Vector3(0.36, 1.2, 0.26), driverDoor: new THREE.Vector3(1.75, 0, 0.0),
    fillerSide: -1, length: 4.46, width: 1.8,
    /** Pose the model from the vehicle state + UI state. */
    update(s, ui, dt) {
      for (const w of wheels) w.rotation.x = -s.spin;
      const ang = s.steer * 0.55; for (const f of front) f.rotation.y = ang;
      swSpin.rotation.z = -s.steer * 1.6;
      body.rotation.x = -s.bodyPitch; body.rotation.z = s.bodyRoll;
      // window (driver, right)
      const wy = ui.windowOpen ? -0.43 : 0;
      driverWindow.position.y += (wy - driverWindow.position.y) * Math.min(1, dt * 3);
      // wipers: 0.75 s sweep cycle with a short pause
      if (ui.wipers || wipeT > 0) { wipeT += dt; if (!ui.wipers && wipeT > 1.4) wipeT = 0; }
      const ph = (wipeT % 1.4) / 1.4; const sweep = ph < 0.8 ? Math.sin((ph / 0.8) * Math.PI) * 1.65 : 0;
      for (const w of wipers) w.rotation.z = sweep;
      // lamps
      const night = ui.night || 0;
      head.emissiveIntensity = ui.lights ? 2.6 : 0.12 + 0.1 * (1 - night);
      tail.emissiveIntensity = (ui.braking ? 3.2 : ui.lights ? 1.1 : 0.12);
      reverse.emissiveIntensity = s.speed < -0.2 ? 2 : 0;
      const blink = Math.floor(ui.time * 3) % 2 === 0; // 1.5 Hz (well under 3 flashes/s)
      for (const m of lamps.amberL) m.emissiveIntensity = (ui.indicator === 'left' || ui.hazard) && blink ? 3 : 0.02;
      for (const m of lamps.amberR) m.emissiveIntensity = (ui.indicator === 'right' || ui.hazard) && blink ? 3 : 0.02;
      poolMat.opacity = ui.lights ? 0.04 + night * 0.12 : 0; // faint fill only; the spot does the real lighting
      if (spot) spot.intensity = ui.lights ? 85 * (0.3 + night) : 0;
      // air-freshener swings with lateral acceleration (a damped pendulum)
      const lat = s.turnRate * s.speed;
      fVel += (-fSwing * 30 - lat * 0.25 - fVel * 2.2) * dt; fSwing += fVel * dt;
      fresh.rotation.z = fSwing; fresh.rotation.x = s.bodyPitch * 4;
      card.rotation.y += dt * 0.4 * Math.sin(ui.time * 0.7);
      // cluster at ~10 Hz, phone when its content changes
      clusterAcc += dt;
      if (ui.cockpit && clusterAcc > 0.1) { clusterAcc = 0; drawCluster(clusterG, s, ui); clusterTex.needsUpdate = true; }
      const key = ui.phoneKey || '';
      if (key !== phoneKey) { phoneKey = key; drawPhone(phoneGfx, ui); phoneTex.needsUpdate = true; }
    },
    dispose() { root.removeFromParent(); B.dispose(); spot?.dispose?.(); },
  };
  drawCluster(clusterG, { speed: 0, odometer: 0 }, { fuel: 0.3, time: 0 }); clusterTex.needsUpdate = true;
  root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });
  return api;
}
