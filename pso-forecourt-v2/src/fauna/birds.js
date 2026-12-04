// BIRD RIG — one SkinnedMesh per large bird (ducks, swans, peafowl,
// birds-of-paradise, macaws, hoopoe). Bones: body, 2-3 neck, head, beak,
// two-segment wings, tail, train fan (peacock), plumes (bird-of-paradise),
// legs. Poses: stand, walk, swim, perch, flap, glide, preen, display.
import * as THREE from 'three';
import { mkCanvas, canvasTexture } from '../engine/textures.js';
import { peacockTrainTexture } from './coat.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), tq = new THREE.Quaternion(), tv = V();

function ell(c, rx, ry, rz, a = 12, b = 8) { const g = new THREE.SphereGeometry(1, a, b); g.scale(rx, ry, rz); g.translate(c.x, c.y, c.z); return g; }
function tube(a, b, r0, r1, seg = 8) { const d = tv.copy(b).sub(a); const L = d.length(); const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1); g.translate(0, L / 2, 0); tq.setFromUnitVectors(UP, d.normalize()); g.applyQuaternion(tq); g.translate(a.x, a.y, a.z); return g; }
function cone(b, dir, L, r, seg = 8) { const g = new THREE.ConeGeometry(r, L, seg); g.translate(0, L / 2, 0); tq.setFromUnitVectors(UP, tv.copy(dir).normalize()); g.applyQuaternion(tq); g.translate(b.x, b.y, b.z); return g; }
/** A wing: a tapered flat blade along +x (side) from the shoulder. */
function wing(side, span, chord, thick, root) {
  const s = new THREE.Shape();
  s.moveTo(0, chord * 0.5); s.quadraticCurveTo(span * 0.6, chord * 0.55, span, chord * 0.05); s.lineTo(span * 0.92, -chord * 0.25);
  s.quadraticCurveTo(span * 0.5, -chord * 0.7, 0, -chord * 0.5); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -thick / 2); g.rotateX(Math.PI / 2); // shape xy -> xz
  if (side < 0) { g.scale(-1, 1, 1); const ix = g.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } }
  g.computeVertexNormals(); g.translate(root.x, root.y, root.z);
  return g;
}

export function buildBird(spec, rng) {
  const L = spec.size; // body length
  const C = spec.col;
  const bones = [], B = {};
  const mk = (n, parent, p) => { const b = new THREE.Bone(); b.name = n; b.position.copy(p); if (parent) parent.add(b); B[n] = b; bones.push(b); return bones.length - 1; };
  const legLen = spec.legLen ?? L * 0.35;
  const bodyY = legLen + L * 0.22;
  const iRoot = mk('root', null, V());
  const iBody = mk('body', B.root, V(0, bodyY, 0));
  const nN = spec.neckSegs ?? 2, nLen = spec.neckLen ?? L * 0.3;
  const neckBase = V(0, bodyY + L * 0.12, L * 0.36);
  const neckIdx = []; let parent = B.body, prevW = V(0, bodyY, 0); const neckPts = [neckBase.clone()];
  const curve = spec.neckS ? [0.25, 1.2, 0.2] : [1.0, 0.8, 0.6];
  for (let i = 0; i < nN; i++) {
    const p = neckPts[i];
    neckIdx.push(mk('neck' + i, parent, p.clone().sub(prevW))); parent = B['neck' + i]; prevW = p;
    const a = curve[i] ?? 0.8;
    neckPts.push(p.clone().add(V(0, Math.sin(a) * nLen / nN, Math.cos(a) * nLen / nN)));
  }
  const headP = neckPts[nN];
  const iHead = mk('head', parent, headP.clone().sub(prevW));
  const shoulder = (s) => V(s * L * 0.2, bodyY + L * 0.1, L * 0.18);
  const span = spec.wing ?? L * 0.9;
  const iWL = mk('wingL', B.body, shoulder(1).sub(V(0, bodyY, 0))), iWL2 = mk('wingL2', B.wingL, V(span * 0.5, 0, 0));
  const iWR = mk('wingR', B.body, shoulder(-1).sub(V(0, bodyY, 0))), iWR2 = mk('wingR2', B.wingR, V(-span * 0.5, 0, 0));
  const tailP = V(0, bodyY + L * 0.05, -L * 0.45);
  const iTail = mk('tail', B.body, tailP.clone().sub(V(0, bodyY, 0)));
  const iFan = mk('fan', B.body, V(0, L * 0.12, -L * 0.42));
  const hipP = (s) => V(s * L * 0.11, bodyY - L * 0.12, -L * 0.04);
  const iLL = mk('legL', B.body, hipP(1).sub(V(0, bodyY, 0))), iLR = mk('legR', B.body, hipP(-1).sub(V(0, bodyY, 0)));

  const P = [], N = [], Cc = [], SI = [], SW = [], UV = [], IDX = []; let base = 0;
  const add = (g, bone, col, uvMode = null, bone2, w2 = 0) => {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; const c = new THREE.Color(col);
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); Cc.push(c.r, c.g, c.b);
      SI.push(bone, bone2 ?? 0, 0, 0); SW.push(1 - w2, w2, 0, 0);
      if (uvMode === 'tex' && uv) UV.push(uv.getX(i), uv.getY(i)); else UV.push(0.02, 0.98);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) IDX.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) IDX.push(base + i);
    base += p.count; g.dispose();
  };
  // body, breast, neck, head
  add(ell(V(0, bodyY, 0), L * 0.24, L * 0.22 * (spec.bodyH ?? 1), L * 0.5), iBody, C.body);
  add(ell(V(0, bodyY - L * 0.04, L * 0.2), L * 0.2, L * 0.18, L * 0.24), iBody, C.belly ?? C.body);
  for (let i = 0; i < nN; i++) add(tube(neckPts[i], neckPts[i + 1], L * (spec.neckR ?? 0.1) * (1.1 - i * 0.15), L * (spec.neckR ?? 0.1) * (0.95 - i * 0.15)), neckIdx[i], C.neck ?? C.body);
  const hr = spec.headR ?? L * 0.13;
  add(ell(headP.clone().add(V(0, hr * 0.3, hr * 0.2)), hr * 0.9, hr, hr * 1.15), iHead, C.head ?? C.neck ?? C.body);
  const bl = spec.beak ?? L * 0.15;
  const beakBase = headP.clone().add(V(0, hr * 0.15, hr * 1.1));
  if (spec.flatBeak) add(ell(beakBase.clone().add(V(0, -hr * 0.1, bl * 0.5)), hr * 0.42, hr * 0.16, bl * 0.6), iHead, C.beak);
  else if (spec.hookBeak) { add(ell(beakBase.clone().add(V(0, -hr * 0.15, bl * 0.25)), hr * 0.38, hr * 0.5, bl * 0.45), iHead, C.beak); }
  else add(cone(beakBase, V(0, -(spec.beakDown ?? 0.15), 1), bl, hr * 0.28), iHead, C.beak);
  for (const s of [1, -1]) add(ell(headP.clone().add(V(s * hr * 0.75, hr * 0.45, hr * 0.55)), hr * 0.16, hr * 0.16, hr * 0.16, 8, 6), iHead, spec.eyeCol ?? 0x0c0a08);
  if (spec.crest) { // peafowl fan crest / hoopoe crest
    for (let k = -2; k <= 2; k++) add(cone(headP.clone().add(V(k * hr * 0.12, hr * 0.9, -hr * 0.1)), V(k * 0.12, 1, spec.crestBack ?? -0.4), spec.crest, hr * 0.12, 5), iHead, spec.crestCol ?? C.head);
  }
  if (spec.knob) add(ell(beakBase.clone().add(V(0, hr * 0.25, 0)), hr * 0.25, hr * 0.25, hr * 0.25), iHead, spec.knob);
  // wings
  for (const [s, i1, i2] of [[1, iWL, iWL2], [-1, iWR, iWR2]]) {
    const r = shoulder(s);
    add(wing(s, span * 0.52, L * 0.42, L * 0.04, r), i1, C.wing ?? C.body);
    add(wing(s, span * 0.52, L * 0.34, L * 0.03, r.clone().add(V(s * span * 0.5, 0, -L * 0.03))), i2, C.wingTip ?? C.wing ?? C.body);
  }
  // tail
  const tl = spec.tail ?? L * 0.35;
  add(ell(tailP.clone().add(V(0, 0, -tl * 0.5)), L * 0.14 * (spec.tailW ?? 1), L * 0.03, tl * 0.55), iTail, C.tail ?? C.wing ?? C.body);
  if (spec.longTail) add(tube(tailP, tailP.clone().add(V(0, -spec.longTail * 0.15, -spec.longTail)), L * 0.05, L * 0.015, 5), iTail, C.tail);
  // peacock train: a fan disc with eye-spot texture on the fan bone
  let tex = null;
  if (spec.train) {
    tex = peacockTrainTexture();
    const g = new THREE.CircleGeometry(spec.train, 24, -Math.PI * 0.5 - 0.3, 0.6); // narrow when folded; the fan bone spreads via scale
    g.rotateX(-Math.PI / 2 + 0.08); // lie back along -z
    g.rotateY(Math.PI);
    const uv = g.attributes.uv; const p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) { uv.setXY(i, 0.5 + p.getX(i) / spec.train * 1.6, 1 + p.getZ(i) / spec.train * 1.0); }
    g.translate(0, bodyY + L * 0.12, -L * 0.42);
    add(g, iFan, 0xffffff, 'tex');
  }
  // bird-of-paradise flank plumes
  if (spec.plumes) for (const s of [1, -1]) add(cone(V(s * L * 0.16, bodyY - L * 0.05, -L * 0.15), V(s * 0.25, 0.1, -1), spec.plumes, L * 0.12, 6), iFan, C.plume ?? 0xf08a24);
  // legs
  for (const [s, i] of [[1, iLL], [-1, iLR]]) {
    const h = hipP(s);
    add(tube(h, V(h.x, 0.0, h.z + L * 0.02), L * 0.025, L * 0.018, 5), i, spec.legCol ?? 0x9a7a4a);
    add(ell(V(h.x, 0.006, h.z + L * 0.08), L * (spec.webbed ? 0.08 : 0.04), 0.006, L * 0.09, 6, 4), i, spec.legCol ?? 0x9a7a4a);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  geo.setIndex(IDX); geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.6;
  if (!tex) tex = whiteTex();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: spec.rough ?? 0.7, metalness: 0, side: THREE.DoubleSide });
  if (spec.irid) { mat.roughness = 0.45; mat.metalness = 0.15; }
  const sk = new THREE.Skeleton(bones);
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.name = 'bird-' + spec.id;
  mesh.add(B.root); mesh.updateMatrixWorld(true); mesh.bind(sk);
  mesh.castShadow = true;
  const root = new THREE.Group(); root.add(mesh);
  const pose = { mode: 'stand', flap: 0, glide: 0, display: 0, preen: 0, walk: 0, peck: 0, look: 0 };
  let t = rng() * 10, ph = 0;
  const restNeck = neckIdx.map((i) => bones[i].rotation.x);
  return {
    root, mesh, bones: B, pose, spec, legLen, bodyY,
    update(dt, speed = 0) {
      t += dt;
      const flap = pose.flap, glide = pose.glide;
      // wings: folded (rotated back along body) .. spread & flapping
      const spread = Math.max(flap, glide, pose.display * (spec.displayWings ?? 0));
      const f = flap > 0.01 ? Math.sin(t * (spec.flapHz ?? 9) * Math.PI * 2) : 0;
      const fold = (1 - spread);
      B.wingL.rotation.set(0, fold * 1.35, -f * 0.9 * flap + glide * 0.05 - pose.display * (spec.displayWings ?? 0) * 0.9);
      B.wingR.rotation.set(0, -fold * 1.35, f * 0.9 * flap - glide * 0.05 + pose.display * (spec.displayWings ?? 0) * 0.9);
      B.wingL2.rotation.set(0, fold * 1.6, -f * 0.5 * flap); B.wingR2.rotation.set(0, -fold * 1.6, f * 0.5 * flap);
      // walking: leg swing and head bob (pigeon-like), proportional to speed
      if (speed > 0.05 && pose.mode !== 'swim') ph += dt * speed / (legLen * 0.9) * Math.PI; else if (pose.mode === 'swim') ph += dt * (1 + speed * 4);
      const sw = Math.sin(ph) * Math.min(1, speed * 3) * (pose.mode === 'fly' ? 0 : 1);
      B.legL.rotation.x = sw * 0.6 + (pose.mode === 'fly' ? 1.2 : 0); B.legR.rotation.x = -sw * 0.6 + (pose.mode === 'fly' ? 1.2 : 0);
      B.body.position.y = (pose.mode === 'swim' ? spec.swimY ?? 0 : (pose.mode === 'perch' ? -legLen * 0.2 : 0)) + bodyY + Math.abs(Math.cos(ph)) * 0.01 * Math.min(1, speed * 2);
      B.body.rotation.x = pose.mode === 'fly' ? 0.1 : -pose.display * (spec.displayBow ?? 0.2) + pose.peck * 0.35;
      const bob = Math.sin(ph * 2) * 0.12 * Math.min(1, speed * 3) * (spec.headBob ?? 0.5);
      for (let i = 0; i < neckIdx.length; i++) bones[neckIdx[i]].rotation.x = restNeck[i] + bob + pose.peck * 0.6 + pose.preen * 0.9 + (pose.mode === 'fly' ? -0.4 + 0.5 * (i === 0) : 0);
      B.head.rotation.y = pose.preen * Math.sin(t * 1.5) * 1.2 + pose.look * Math.sin(t * 0.7) * 0.8;
      B.head.rotation.z = pose.preen * 0.4;
      // tail and train
      B.tail.rotation.x = -pose.display * 0.6 + Math.sin(t * 3) * 0.04;
      if (spec.train) { const d = pose.display; B.fan.rotation.x = -d * 1.45; B.fan.scale.set(1 + d * 4.5, 1, 1); if (d > 0.9) B.fan.rotation.z = Math.sin(t * 22) * 0.02; }
      if (spec.plumes) { const d = pose.display; B.fan.rotation.x = -d * 1.0; B.fan.rotation.z = d * Math.sin(t * 18) * 0.06; }
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
let WT = null;
function whiteTex() { if (WT) return WT; const c = mkCanvas(4, 4); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); WT = canvasTexture(c); return WT; }

export const BIRDS = {
  mallard: { id: 'mallard', species: 'duck', breed: 'Mallard', size: 0.42, legLen: 0.07, neckLen: 0.12, neckR: 0.14, headR: 0.06, beak: 0.06, flatBeak: true, webbed: true, swimY: -0.08, legCol: 0xe08a2a, col: { body: 0x9a9690, belly: 0x7a4a32, neck: 0x1e5a32, head: 0x1a5c34, beak: 0xd8c040, wing: 0x8a8070, tail: 0x2a2a2a }, vocal: 'quack',
    foods: ['grain', 'lettuce'], facts: ['Mallards are dabbling ducks: they tip up to feed below the surface.', 'Bread is bad for ducks; grain, peas and lettuce are better.', 'Males have a green head; females are mottled brown.'] },
  mallardF: { id: 'mallardF', species: 'duck', breed: 'Mallard (female)', size: 0.4, legLen: 0.07, neckLen: 0.11, neckR: 0.14, headR: 0.058, beak: 0.055, flatBeak: true, webbed: true, swimY: -0.08, legCol: 0xe08a2a, col: { body: 0x8a6a48, belly: 0x9a7a58, head: 0x7a5a3a, beak: 0xc08a3a, wing: 0x6a5038, tail: 0x5a4030 }, vocal: 'quack',
    foods: ['grain', 'lettuce'], facts: ['Female mallards make the loud classic "quack".', 'They raise ducklings alone and lead them to water within a day of hatching.', 'Bread is bad for ducks; grain or lettuce is better.'] },
  swan: { id: 'swan', species: 'swan', breed: 'Mute swan', size: 0.95, legLen: 0.1, neckSegs: 3, neckLen: 0.62, neckS: true, neckR: 0.06, headR: 0.075, beak: 0.1, flatBeak: true, knob: 0x1a1a1a, webbed: true, swimY: -0.12, legCol: 0x2a2a2a, wing: 1.1, col: { body: 0xf4f3ef, beak: 0xe0702a }, vocal: 'hiss', rough: 0.85,
    foods: ['grain', 'lettuce'], facts: ['One of the heaviest flying birds; wingspan over 2 m.', 'Pairs usually stay together for many years.', 'Despite the name, mute swans snort and hiss.'] },
  peacock: { id: 'peacock', species: 'peafowl', breed: 'Indian peafowl (male)', size: 0.55, legLen: 0.32, neckLen: 0.3, neckR: 0.07, headR: 0.05, beak: 0.04, crest: 0.06, crestBack: -0.1, crestCol: 0x1f4fae, train: 1.15, legCol: 0x8a8070, irid: true, col: { body: 0x1f4fae, neck: 0x1f50b8, head: 0x1f4fae, beak: 0xb8b0a0, wing: 0xb89060, wingTip: 0x8a4a2a, tail: 0x2a5a32 }, vocal: 'call',
    facts: ['The national bird of India; common in Sindh.', 'The "tail" is a train of up to 200 long covert feathers, shed every year after the breeding season.', 'Males fan and shiver the train to court females.'] },
  peahen: { id: 'peahen', species: 'peafowl', breed: 'Indian peafowl (female)', size: 0.5, legLen: 0.3, neckLen: 0.26, neckR: 0.07, headR: 0.048, beak: 0.04, crest: 0.05, crestBack: -0.1, crestCol: 0x6a5a40, legCol: 0x8a8070, col: { body: 0x7a6a52, neck: 0x2f6a4a, head: 0x6a5a40, beak: 0xb8b0a0, wing: 0x6e5e48, tail: 0x5a4a38, belly: 0xd8d0c0 }, vocal: 'call',
    facts: ['Peahens are mottled brown, which hides them on the nest.', 'They choose mates partly by the number of eye-spots on the train.', 'Peafowl roost in tall trees at night.'] },
  bop: { id: 'bop', species: 'bird-of-paradise', breed: 'Raggiana bird-of-paradise (male)', size: 0.3, legLen: 0.08, neckLen: 0.06, headR: 0.05, beak: 0.05, plumes: 0.42, longTail: 0.35, displayWings: 0.8, displayBow: 0.6, col: { body: 0x5a3a20, head: 0xe8d040, neck: 0x2a6a3a, wing: 0x5a3a20, beak: 0x9ab0c0, tail: 0x3a2a18, plume: 0xe8701e }, vocal: 'call',
    facts: ['Native to New Guinea; Papua New Guinea\'s national bird.', 'Males display in groups at a "lek", raising orange flank plumes and bowing.', 'Kept here watch-only: please do not feed or touch.'] },
  bopF: { id: 'bopF', species: 'bird-of-paradise', breed: 'Raggiana bird-of-paradise (female)', size: 0.28, legLen: 0.08, neckLen: 0.06, headR: 0.048, beak: 0.05, col: { body: 0x6a4a2a, head: 0x3a2818, wing: 0x5a3a20, beak: 0x9ab0c0, tail: 0x4a3018 }, vocal: 'call',
    facts: ['Females are plain brown and choose among displaying males.', 'They raise the chicks alone.', 'Watch-only: please do not feed or touch.'] },
  macaw: { id: 'macaw', species: 'parrot', breed: 'Blue-and-yellow macaw', size: 0.38, legLen: 0.07, neckLen: 0.06, headR: 0.07, beak: 0.08, hookBeak: true, longTail: 0.45, tailW: 0.6, col: { body: 0x1e6fc8, belly: 0xf0c020, head: 0x1e8a4a, wing: 0x1e5fc0, wingTip: 0x14308a, beak: 0x1a1a1a, tail: 0x1e5fc0 }, vocal: 'squawk',
    foods: ['seed'], facts: ['From South American forests; can live 50+ years.', 'Powerful beaks crack hard nuts.', 'Very social and intelligent; kept in pairs.'] },
  macaw2: { id: 'macaw2', species: 'parrot', breed: 'Scarlet macaw', size: 0.38, legLen: 0.07, neckLen: 0.06, headR: 0.07, beak: 0.08, hookBeak: true, longTail: 0.45, tailW: 0.6, col: { body: 0xd8261e, head: 0xd8261e, wing: 0xe8c020, wingTip: 0x1e5fc0, beak: 0xe8e0d0, tail: 0xc8261e }, vocal: 'squawk',
    foods: ['seed'], facts: ['Native from Mexico to the Amazon.', 'Eats fruit, nuts and seeds; also licks clay from riverbanks.', 'Mates for life.'] },
  hoopoe: { id: 'hoopoe', species: 'hoopoe', breed: 'Eurasian hoopoe', size: 0.2, legLen: 0.05, neckLen: 0.05, headR: 0.04, beak: 0.07, beakDown: 0.3, crest: 0.06, crestBack: -0.9, crestCol: 0xd89048, col: { body: 0xd89a5a, head: 0xd89048, wing: 0x1e1a18, wingTip: 0xf0ebe0, tail: 0x1e1a18, beak: 0x2a2420 }, vocal: 'oop',
    facts: ['Probes lawns with its long bill for grubs.', 'Raises its crest when excited or landing.', 'Named for its soft "oop-oop-oop" call.'] },
};
