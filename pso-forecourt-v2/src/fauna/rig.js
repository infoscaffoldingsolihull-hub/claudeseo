// PROCEDURAL QUADRUPED RIG — one SkinnedMesh per animal (one draw call):
// parts (body lathe, neck, head, snout, jaw, ears, legs, paws/hooves, tail,
// mane, antlers, horns, saddle) are generated from a species spec, merged and
// rigidly/blend skinned to a small skeleton. Feet are planted with two-bone IK
// driven by the pure gait machine (src/sim/gait.js). Animal faces +Z locally.
import * as THREE from 'three';
import { createGait, stepGait, legPhase, swingLift, bodyBob } from '../sim/gait.js';
import { U } from '../engine/materials.js';
import { paintCoat, furNormalMap } from './coat.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------ geometry accumulator */
function createBuilder() {
  const P = [], N = [], C = [], SI = [], SW = [], EYE = [], FUR = [], WHITE = [], IDX = [];
  let base = 0;
  return {
    /**
     * geo: indexed BufferGeometry in object rest space (already placed).
     * o: { bone, bone2, a:Vector3, b:Vector3 (blend axis from a to b: weight of bone2 rises over t0..1), t0,
     *      eye:0|1|2, fur:0..1, color, white:boolean (use the flat white UV patch + vertex colour) }
     */
    add(geo, o) {
      const g = geo.index ? geo : geo; const pos = g.attributes.position, nor = g.attributes.normal;
      const col = new THREE.Color(o.color ?? 0xffffff);
      const ab = o.a && o.b ? tmpV2.copy(o.b).sub(o.a) : null; const abL2 = ab ? ab.lengthSq() : 1;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        P.push(x, y, z); N.push(nor.getX(i), nor.getY(i), nor.getZ(i)); C.push(col.r, col.g, col.b);
        let w2 = 0;
        if (ab && o.bone2 !== undefined) {
          const t = ((x - o.a.x) * ab.x + (y - o.a.y) * ab.y + (z - o.a.z) * ab.z) / abL2;
          const t0 = o.t0 ?? 0.75;
          w2 = THREE.MathUtils.clamp((t - t0) / (1 - t0), 0, 1) * (o.w2max ?? 0.5);
          if (o.invert) w2 = THREE.MathUtils.clamp(1 - t / (o.t0 ?? 0.3), 0, 1) * (o.w2max ?? 0.5);
        }
        SI.push(o.bone, o.bone2 ?? 0, 0, 0); SW.push(1 - w2, w2, 0, 0);
        EYE.push(o.eye || 0); FUR.push(o.fur ?? 1); WHITE.push(o.white ? 1 : 0);
      }
      const idx = g.index;
      if (idx) for (let i = 0; i < idx.count; i++) IDX.push(base + idx.getX(i));
      else for (let i = 0; i < pos.count; i++) IDX.push(base + i);
      base += pos.count;
      geo.dispose();
    },
    finish() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
      g.setAttribute('aEye', new THREE.Float32BufferAttribute(EYE, 1));
      g.setAttribute('aFur', new THREE.Float32BufferAttribute(FUR, 1));
      g.setIndex(IDX);
      g.userData.white = WHITE;
      return g;
    },
  };
}

/** Ellipsoid centred at c with radii (rx, ry, rz). */
function ellip(c, rx, ry, rz, ws = 14, hs = 10) { const g = new THREE.SphereGeometry(1, ws, hs); g.scale(rx, ry, rz); g.translate(c.x, c.y, c.z); return g; }
/** Tapered tube from a to b, radius r0 at a, r1 at b (elliptic by sx). */
function tube(a, b, r0, r1, seg = 9, sx = 1, open = false) {
  const d = tmpV.copy(b).sub(a); const L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 2, open);
  g.scale(sx, 1, 1);
  g.translate(0, L / 2, 0);
  tmpQ.setFromUnitVectors(UP, d.normalize());
  g.applyQuaternion(tmpQ); g.translate(a.x, a.y, a.z);
  return g;
}
/** Flat-ish cone (ear / horn / tine) from base b along dir with length L. curl bends the tip towards -x*side. */
function cone(b, dir, L, r, { flat = 0.5, curl = 0, side = 1, seg = 8, bend = 0 } = {}) {
  const g = new THREE.ConeGeometry(r, L, seg, 4);
  g.translate(0, L / 2, 0); g.scale(1, 1, flat);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L; p.setX(i, p.getX(i) - side * curl * y * y * L); p.setZ(i, p.getZ(i) + bend * y * y * L); }
  g.computeVertexNormals();
  tmpQ.setFromUnitVectors(UP, tmpV.copy(dir).normalize()); g.applyQuaternion(tmpQ); g.translate(b.x, b.y, b.z);
  return g;
}
/** Body: lathe along Z with a chest-heavy profile. */
function bodyLathe(len, rx, ry, chest = 1.1, seg = 18) {
  const pts = []; const n = 14;
  pts.push(new THREE.Vector2(0.0001, -len / 2 - ry * 0.25));
  for (let i = 0; i <= n; i++) {
    const t = i / n; const s = Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * t)), 0.42);
    const k = 0.86 + (chest - 0.86) * t - 0.08 * Math.sin(Math.PI * t * 1.6) * (1 - t);
    pts.push(new THREE.Vector2(ry * s * k, -len / 2 + len * t));
  }
  pts.push(new THREE.Vector2(0.0001, len / 2 + ry * 0.25));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2); // lathe axis Y -> Z ; (rest y up)
  // lathe +Y became -Z after rotateX(+90) — flip so chest (t=1) is +Z
  g.scale(rx / ry, 1, -1);
  // keep winding valid after the mirror
  const idx = g.index; for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); }
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ the rig */
/**
 * spec: see src/fauna/species.js. Returns an animal body:
 * { root, mesh, bones, legs, gait, dims, pose, update(dt, opts), setShadows(on), dispose }
 */
export function buildQuadruped(spec, rng, opts = {}) {
  const sh = spec.sh, len = spec.len, cd = sh * (spec.cdR ?? 0.48), bw = spec.bw ?? cd * 0.75;
  const yB = sh - cd * 0.5;
  const bones = [], B = {};
  const bone = (name, parent, pos) => { const b = new THREE.Bone(); b.name = name; b.position.copy(pos); if (parent) parent.add(b); B[name] = b; bones.push(b); return bones.length - 1; };
  // world rest positions (object space) used for geometry placement
  const W = {};
  const iRoot = bone('root', null, V(0, 0, 0)); W.root = V();
  const pelvisP = V(0, yB, -len * 0.12); const iPelvis = bone('pelvis', B.root, pelvisP); W.pelvis = pelvisP.clone();
  const chestP = V(0, yB, len * 0.22); const iChest = bone('chest', B.pelvis, chestP.clone().sub(pelvisP)); W.chest = chestP.clone();
  // neck & head
  const nUp = spec.neckUp ?? 0.8, nLen = spec.neckLen ?? sh * 0.3;
  const neckP = V(0, yB + cd * 0.18, len * 0.4);
  const headP = neckP.clone().add(V(0, Math.sin(nUp) * nLen, Math.cos(nUp) * nLen));
  const iNeck = bone('neck', B.chest, neckP.clone().sub(chestP)); W.neck = neckP.clone();
  const iHead = bone('head', B.neck, headP.clone().sub(neckP)); W.head = headP.clone();
  const hL = spec.headLen ?? sh * 0.22, hW = spec.headW ?? hL * 0.6, hH = spec.headH ?? hL * 0.6;
  const snL = spec.snout ?? hL * 0.5, snW = spec.snoutW ?? hW * 0.5, snDown = spec.snoutDown ?? 0.15;
  const cran = headP.clone().add(V(0, hH * 0.12, hL * 0.05));
  const snoutBase = cran.clone().add(V(0, -hH * 0.12, hL * 0.32));
  const snoutTip = snoutBase.clone().add(V(0, -Math.sin(snDown) * snL, Math.cos(snDown) * snL));
  const jawP = snoutBase.clone().add(V(0, -snW * 0.35, -snL * 0.1));
  const iJaw = bone('jaw', B.head, jawP.clone().sub(headP)); W.jaw = jawP.clone();
  const earBase = (s) => cran.clone().add(V(s * hW * (spec.earX ?? 0.34), hH * (spec.earY ?? 0.38), -hL * 0.08));
  const iEarL = bone('earL', B.head, earBase(1).sub(headP)), iEarR = bone('earR', B.head, earBase(-1).sub(headP));
  // tail
  const tLen = spec.tailLen ?? len * 0.5, tN = 4;
  const tailP = V(0, yB + cd * (spec.tailY ?? 0.28), -len * 0.5);
  const tailIdx = []; const tailPts = [tailP.clone()];
  let tparent = B.pelvis, prevP = pelvisP.clone(); let ang = spec.tailAngle ?? -0.6; // radians above horizontal (pointing back)
  for (let i = 0; i < tN; i++) {
    const p = i === 0 ? tailP.clone() : tailPts[i].clone();
    const idx = bone('tail' + i, tparent, p.clone().sub(prevP)); tailIdx.push(idx); W['tail' + i] = p.clone();
    tparent = B['tail' + i]; prevP = p;
    ang += (spec.tailCurl ?? 0);
    tailPts.push(p.clone().add(V(0, Math.sin(ang) * tLen / tN, -Math.cos(ang) * tLen / tN)));
  }
  // legs: 0 LF, 1 RF, 2 LH, 3 RH
  const legs = [];
  const fx = bw * (spec.legX ?? 0.32);
  const jF = V(0, yB - cd * 0.12, len * 0.36), jH = V(0, yB - cd * 0.02, -len * 0.36);
  for (let i = 0; i < 4; i++) {
    const front = i < 2, side = i % 2 === 0 ? 1 : -1;
    const J = (front ? jF : jH).clone(); J.x = side * fx;
    const total = J.y - (spec.pawH ?? 0.02);
    const fr = front ? (spec.legF ?? [0.4, 0.4, 0.2]) : (spec.legH ?? [0.38, 0.38, 0.24]);
    const u = total * fr[0], l = total * fr[1], f = total * fr[2];
    const parent = front ? B.chest : B.pelvis; const parentW = front ? chestP : pelvisP;
    const n = (front ? 'F' : 'H') + (side > 0 ? 'L' : 'R');
    const iU = bone('up' + n, parent, J.clone().sub(parentW));
    const iL = bone('lo' + n, B['up' + n], V(0, -u, 0));
    const iF = bone('ft' + n, B['lo' + n], V(0, -l, 0));
    legs.push({ i, front, side, J, u, l, f, iU, iL, iF, bU: B['up' + n], bL: B['lo' + n], bF: B['ft' + n],
      plant: V(), start: V(), stance: true, init: false, s: front ? -1 : 1, lift: 0 });
  }

  /* ---------------- geometry */
  const G = createBuilder();
  const coatNoise = 1;
  const furK = spec.fluff ?? 1;
  // body
  G.add((() => { const g = bodyLathe(len * 1.02, bw / 2 * furK, cd / 2 * furK, spec.chest ?? 1.12); g.translate(0, yB, (pelvisP.z + chestP.z) / 2 - 0.05 * len); return g; })(),
    { bone: iPelvis, bone2: iChest, a: V(0, 0, -len * 0.2), b: V(0, 0, len * 0.35), t0: 0.2, w2max: 1, fur: 1 });
  // shoulders and haunches fill the joints
  for (const s of [1, -1]) {
    G.add(ellip(V(s * fx * 0.8, jF.y + cd * 0.12, jF.z - len * 0.02), bw * 0.2 * furK, cd * 0.36, len * 0.14), { bone: iChest, fur: 1 });
    G.add(ellip(V(s * fx * 0.85, jH.y + cd * 0.05, jH.z + len * 0.02), bw * 0.22 * furK, cd * 0.4, len * 0.17), { bone: iPelvis, fur: 1 });
  }
  // neck
  const nr0 = cd * (spec.neckThick ?? 0.34) * furK, nr1 = hW * 0.42 * furK;
  G.add(tube(neckP.clone().add(V(0, -cd * 0.12, -nLen * 0.1)), headP, nr0, nr1, 12, (spec.neckFlat ?? 0.8)), { bone: iNeck, bone2: iHead, a: neckP, b: headP, t0: 0.6, fur: 1 });
  // head
  G.add(ellip(cran, hW / 2 * furK, hH / 2 * furK, hL * 0.36 * furK, 16, 12), { bone: iHead, fur: 0.8 });
  G.add(tube(snoutBase, snoutTip, snW * 0.55, snW * 0.42, 12, spec.snoutFlat ?? 1.0), { bone: iHead, fur: 0.3 });
  G.add(ellip(snoutTip.clone().add(V(0, snW * 0.08, -snW * 0.05)), snW * 0.34, snW * 0.26, snW * 0.18, 10, 8), { bone: iHead, eye: 2, fur: 0, white: true, color: spec.noseCol ?? 0x1a1414 });
  G.add(ellip(jawP.clone().add(V(0, -snW * 0.05, snL * 0.45)), snW * 0.38, snW * 0.16, snL * 0.5, 10, 6), { bone: iJaw, fur: 0.2 });
  // eyes
  const eyeR = spec.eyeR ?? hW * 0.11;
  for (const s of [1, -1]) {
    const ep = cran.clone().add(V(s * hW * (spec.eyeX ?? 0.36), hH * (spec.eyeY ?? 0.12), hL * (spec.eyeZ ?? 0.24)));
    G.add(ellip(ep, eyeR, eyeR, eyeR, 10, 8), { bone: iHead, eye: 1, fur: 0, white: true, color: spec.eyeCol ?? 0x2a1a0e });
  }
  // ears
  const eL = spec.earLen ?? hL * 0.45, eW = spec.earW ?? eL * 0.5;
  for (const [s, idx] of [[1, iEarL], [-1, iEarR]]) {
    const b = earBase(s);
    let g;
    switch (spec.ear || 'erect') {
      case 'flop': g = ellip(b.clone().add(V(s * eW * 0.35, -eL * 0.45, 0)), eW * 0.22, eL * 0.55, eW * 0.5, 10, 8); g.rotateZ(0); break;
      case 'fold': g = ellip(b.clone().add(V(s * eW * 0.3, -eL * 0.1, hL * 0.05)), eW * 0.25, eL * 0.35, eW * 0.42, 10, 8); break;
      case 'rabbit': g = cone(b, V(s * 0.25, 1, -0.25), eL, eW * 0.5, { flat: 0.35, seg: 10 }); break;
      case 'deer': g = cone(b, V(s * 1, 0.55, -0.1), eL, eW * 0.55, { flat: 0.3, seg: 10 }); break;
      case 'marwari': g = cone(b, V(s * 0.12, 1, 0.05), eL, eW * 0.45, { flat: 0.45, curl: 0.55, side: s, seg: 10 }); break;
      case 'small': g = cone(b, V(s * 0.6, 1, -0.1), eL, eW * 0.5, { flat: 0.4, seg: 8 }); break;
      case 'goat': g = cone(b, V(s * 1, -0.25, 0.05), eL, eW * 0.5, { flat: 0.3, seg: 8 }); break;
      case 'none': g = null; break;
      default: g = cone(b, V(s * 0.3, 1, -0.05), eL, eW * 0.5, { flat: 0.42, seg: 9 });
    }
    if (g) G.add(g, { bone: idx, fur: 0.5 });
  }
  // legs
  const lr = spec.legR ?? sh * 0.045;
  for (const lg of legs) {
    const { J, u, l, f, front } = lg;
    const knee = J.clone().add(V(0, -u, 0)), ank = knee.clone().add(V(0, -l, 0)), toe = ank.clone().add(V(0, -f, 0));
    const ru = lr * (front ? 1.25 : 1.5) * furK, rl = lr * 0.85, rf = lr * 0.62;
    G.add(tube(J.clone().add(V(0, cd * 0.05, 0)), knee, ru, rl * 1.05, 9), { bone: lg.iU, bone2: lg.iL, a: J, b: knee, t0: 0.7, fur: 1 });
    G.add(tube(knee, ank, rl, rf * 1.05, 8), { bone: lg.iL, bone2: lg.iF, a: knee, b: ank, t0: 0.75, fur: 0.7, color: spec.lowerLegCol, white: spec.lowerLegCol !== undefined });
    G.add(tube(ank, toe, rf, rf * 0.95, 8), { bone: lg.iF, fur: 0.4, color: spec.lowerLegCol, white: spec.lowerLegCol !== undefined });
    if (spec.hoof) G.add(tube(toe.clone().add(V(0, -0.005, 0.005)), toe.clone().add(V(0, spec.hoof, 0.01)), rf * 1.25, rf * 1.05, 10), { bone: lg.iF, fur: 0, white: true, color: spec.hoofCol ?? 0x2b241e });
    else G.add(ellip(toe.clone().add(V(0, rf * 0.45, rf * 0.6)), rf * 1.25 * (spec.pawW ?? 1), rf * 0.55, rf * 1.6, 10, 6), { bone: lg.iF, fur: 0.3, color: spec.pawCol, white: spec.pawCol !== undefined });
  }
  // tail
  const tr = spec.tailR ?? sh * 0.03;
  if ((spec.tail || 'thin') === 'horse') {
    // dock + long hair falling from it
    G.add(tube(tailPts[0], tailPts[1], tr * 1.2, tr, 8), { bone: tailIdx[0], fur: 0.3 });
    const hairTop = tailPts[0].clone().add(V(0, -tr, -tr)); const hairBot = V(0, sh * 0.32, tailPts[0].z - len * 0.18);
    G.add(tube(hairTop, hairBot, tr * 1.6, tr * 2.8, 10, 0.55), { bone: tailIdx[1], bone2: tailIdx[3], a: hairTop, b: hairBot, t0: 0.3, w2max: 0.9, fur: 0, white: true, color: spec.maneCol ?? 0x1b1410 });
  } else if (spec.tail !== 'none') {
    for (let i = 0; i < tN; i++) {
      const k = 1 - i / tN; const plume = spec.tail === 'plume' ? 1 + Math.sin((i + 0.5) / tN * Math.PI) * 0.9 : spec.tail === 'fluffy' ? 1.9 : 1;
      G.add(tube(tailPts[i], tailPts[i + 1], tr * (0.55 + 0.45 * k) * plume * furK, tr * (0.45 + 0.45 * (k - 1 / tN)) * plume * furK, 8),
        { bone: tailIdx[i], bone2: tailIdx[Math.min(tN - 1, i + 1)], a: tailPts[i], b: tailPts[i + 1], t0: 0.6, fur: 1, color: i === tN - 1 ? spec.tailTipCol : undefined, white: i === tN - 1 && spec.tailTipCol !== undefined });
    }
    if (spec.tail === 'puff') G.add(ellip(tailPts[1], tr * 2.2, tr * 2.2, tr * 2), { bone: tailIdx[0], fur: 1, color: spec.tailTipCol, white: spec.tailTipCol !== undefined });
  }
  // mane, forelock (horses)
  if (spec.mane) {
    const a = neckP.clone().add(V(0, nr0 * 0.75, -nLen * 0.05)), b = headP.clone().add(V(0, hH * 0.42, -hL * 0.18));
    G.add(tube(a, b, nr0 * 0.22, nr1 * 0.2, 6, 3.2), { bone: iNeck, bone2: iHead, a, b, t0: 0.6, fur: 0, white: true, color: spec.maneCol ?? 0x1b1410 });
    G.add(cone(headP.clone().add(V(0, hH * 0.5, hL * 0.0)), V(0, 0.4, 1), hL * 0.35, hW * 0.22, { flat: 0.5 }), { bone: iHead, fur: 0, white: true, color: spec.maneCol ?? 0x1b1410 });
  }
  // antlers (chital stag): three-tined lyre antlers
  if (spec.antlers) {
    for (const s of [1, -1]) {
      const b0 = cran.clone().add(V(s * hW * 0.22, hH * 0.42, -hL * 0.05));
      const mid = b0.clone().add(V(s * 0.08, spec.antlers * 0.55, -0.1));
      const top = mid.clone().add(V(s * 0.02, spec.antlers * 0.5, 0.06));
      const brow = b0.clone().add(V(s * 0.03, 0.06, 0.16));
      const tine = mid.clone().add(V(-s * 0.04, spec.antlers * 0.28, -0.08));
      const col = 0xb7a27e;
      G.add(tube(b0, mid, 0.022, 0.017, 6), { bone: iHead, fur: 0, white: true, color: col });
      G.add(tube(mid, top, 0.017, 0.006, 6), { bone: iHead, fur: 0, white: true, color: col });
      G.add(tube(b0.clone().add(V(0, 0.03, 0)), brow, 0.014, 0.005, 5), { bone: iHead, fur: 0, white: true, color: col });
      G.add(tube(mid, tine, 0.013, 0.005, 5), { bone: iHead, fur: 0, white: true, color: col });
    }
  }
  // goat horns and beard
  if (spec.horns) {
    for (const s of [1, -1]) G.add(cone(cran.clone().add(V(s * hW * 0.2, hH * 0.4, -hL * 0.05)), V(s * 0.15, 1, -0.6), spec.horns, hW * 0.09, { flat: 0.8, bend: -0.6, seg: 7 }), { bone: iHead, fur: 0, white: true, color: 0x8c7c62 });
  }
  if (spec.beard) G.add(cone(snoutBase.clone().add(V(0, -snW * 0.5, snL * 0.35)), V(0, -1, 0.15), spec.beard, snW * 0.22, { flat: 0.6 }), { bone: iJaw, fur: 0.3, white: true, color: spec.beardCol ?? 0xe8e4da });
  // tortoise shell (dome over the body)
  if (spec.shell) {
    const g = ellip(V(0, yB + cd * 0.1, 0), bw * 0.62, cd * 0.85, len * 0.62, 18, 10);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < yB - cd * 0.05) p.setY(i, yB - cd * 0.05);
    g.computeVertexNormals();
    G.add(g, { bone: iPelvis, fur: 0, eye: 3 });
  }
  // saddle, pad, bridle (horses / ponies)
  if (spec.saddle) {
    const sz = len * 0.08, sy = yB + cd * 0.5;
    const pad = new THREE.CylinderGeometry(bw * 0.58, bw * 0.58, len * 0.36, 16, 1, true, -Math.PI * 0.62, Math.PI * 1.24);
    pad.rotateX(Math.PI / 2); pad.rotateZ(0); pad.scale(1, cd / bw * 1.06, 1); pad.translate(0, yB + 0.01, sz);
    G.add(pad, { bone: iPelvis, bone2: iChest, a: V(0, 0, -len * 0.2), b: V(0, 0, len * 0.35), t0: 0.2, w2max: 1, fur: 0, white: true, color: spec.padCol ?? 0x9b1c22 });
    const seat = ellip(V(0, sy + 0.02, sz), bw * 0.3, 0.06, len * 0.15, 14, 8);
    G.add(seat, { bone: iPelvis, bone2: iChest, a: V(0, 0, -len * 0.2), b: V(0, 0, len * 0.35), t0: 0.2, w2max: 1, fur: 0, white: true, color: 0x4a2c18 });
    G.add(ellip(V(0, sy + 0.07, sz + len * 0.12), bw * 0.12, 0.06, 0.05), { bone: iChest, fur: 0, white: true, color: 0x4a2c18 });
    for (const s of [1, -1]) {
      G.add(tube(V(s * bw * 0.52, sy - 0.02, sz), V(s * bw * 0.56, yB - cd * 0.55, sz), 0.012, 0.012, 4, 2), { bone: iPelvis, fur: 0, white: true, color: 0x3a2414 });
      G.add(new THREE.TorusGeometry(0.05, 0.01, 4, 10).translate(s * bw * 0.56, yB - cd * 0.62, sz), { bone: iPelvis, fur: 0, white: true, color: 0xb8b8b0 });
    }
    // girth
    G.add(new THREE.TorusGeometry(cd * 0.52, 0.025, 4, 18).scale(bw / cd * 1.02, 1, 1).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(0, yB, sz + len * 0.08), { bone: iChest, fur: 0, white: true, color: 0x3a2414 });
    // bridle: noseband + browband
    G.add(new THREE.TorusGeometry(snW * 0.5, 0.012, 4, 14).translate(0, 0, 0).scale(1.05, 0.95, 1).translate(snoutBase.x, snoutBase.y - snW * 0.05, snoutBase.z + snL * 0.35), { bone: iHead, fur: 0, white: true, color: 0x2e1c10 });
    G.add(new THREE.TorusGeometry(hW * 0.52, 0.012, 4, 14).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(cran.x, cran.y + hH * 0.15, cran.z - hL * 0.05), { bone: iHead, fur: 0, white: true, color: 0x2e1c10 });
  }
  const geo = G.finish();
  // UVs: side projection (u along body, v up) so coats can be painted as a side view
  geo.computeBoundingBox();
  const bb = geo.boundingBox; const zMin = bb.min.z, zMax = bb.max.z, yMax = bb.max.y;
  const pos = geo.attributes.position, uvA = new Float32Array(pos.count * 2), white = geo.userData.white;
  for (let i = 0; i < pos.count; i++) {
    if (white[i]) { uvA[i * 2] = 0.01; uvA[i * 2 + 1] = 0.985; continue; }
    uvA[i * 2] = 0.04 + 0.95 * (pos.getZ(i) - zMin) / (zMax - zMin);
    uvA[i * 2 + 1] = 0.02 + 0.93 * pos.getY(i) / yMax;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvA, 2));
  delete geo.userData.white;
  geo.computeBoundingSphere();

  const map = { zMin, zMax, yMax, len, sh, cd, yB, tailZ: tailP.z, headZ: snoutTip.z, cranZ: cran.z, cranY: cran.y, neckZ: neckP.z, hipZ: jH.z, shoulderZ: jF.z,
    u: (z) => 0.04 + 0.95 * (z - zMin) / (zMax - zMin), v: (y) => 0.02 + 0.93 * y / yMax };
  const coatTex = paintCoat(spec, map, rng);
  const mat = new THREE.MeshStandardMaterial({ map: coatTex, vertexColors: true, roughness: spec.rough ?? 0.82, metalness: 0,
    normalMap: furNormalMap(), normalScale: new THREE.Vector2(0.55, 0.55) });
  patchAnimalMaterial(mat, spec);

  const skeleton = new THREE.Skeleton(bones);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.name = `animal-${spec.id}`;
  const root = new THREE.Group(); root.name = `animal-${spec.id}`;
  mesh.add(B.root); mesh.bind(skeleton);
  root.add(mesh);
  mesh.castShadow = true; mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  // skinned bounding sphere: generous so frustum culling never pops limbs
  geo.boundingSphere.radius *= 1.35;

  /* ---------------- animation state */
  const legLen = (jF.y + jH.y) / 2;
  const gait = createGait(legLen);
  const pose = {
    lie: 0, sit: 0, graze: 0, alert: 0, groom: 0, display: 0, jaw: 0, earsBack: 0, tailWag: 0, tailRaise: 0, look: null, lookK: 0, bow: 0, shake: 0,
  };
  const target = { lie: 0, sit: 0, graze: 0, alert: 0 };
  const vel = V(), prevPos = V(), home = V(), tmpA = V();
  let t = rng() * 10, first = true;
  const inv = new THREE.Matrix4();
  const restNeckX = B.neck.rotation.x, restHeadX = B.head.rotation.x;

  function plantHome(lg, out, lead) {
    // shoulder/hip projected to the ground, plus a lead along the velocity
    tmpA.set(lg.J.x * (1 + pose.lie * 0.4), 0, lg.J.z + (pose.lie ? (lg.front ? lg.u * 0.9 : -lg.u * 0.3) * pose.lie : 0) - (lg.front ? 0 : pose.sit * lg.u * 0.2));
    root.localToWorld(out.copy(tmpA));
    out.addScaledVector(vel, lead);
    out.y = opts.groundAt ? opts.groundAt(out.x, out.z) : root.position.y;
    return out;
  }

  const body = {
    root, mesh, bones: B, legs, gait, pose, target, spec, dims: { sh, len, cd, legLen, yB, headZ: snoutTip.z, headY: snoutTip.y, mouth: snoutTip.clone() },
    speed: 0, ikNear: true, simple: false,
    /** dt seconds; o: { near (camera distance), groundY } */
    update(dt, o = {}) {
      t += dt;
      // velocity from root motion (world)
      if (first) { prevPos.copy(root.position); first = false; }
      vel.copy(root.position).sub(prevPos).divideScalar(Math.max(dt, 1e-4)); vel.y = 0;
      prevPos.copy(root.position);
      const sp = Math.min(vel.length(), 20);
      body.speed += (sp - body.speed) * Math.min(1, dt * 6);
      stepGait(gait, body.speed, dt);
      // pose blends
      const k = Math.min(1, dt * 2.2);
      for (const key of ['lie', 'sit', 'graze', 'alert']) pose[key] += (target[key] - pose[key]) * k;
      const moving = gait.gait !== 'stand';
      // body height and attitude
      const bob = bodyBob(gait);
      const lieDrop = pose.lie * (yB - cd * 0.55) * (spec.lieDepth ?? 1);
      B.pelvis.position.y = pelvisP.y + bob - lieDrop - pose.sit * cd * 0.55;
      B.pelvis.rotation.x = -pose.sit * 0.55 + (moving ? Math.sin(gait.phase * Math.PI * 4) * 0.015 : 0);
      B.pelvis.rotation.z = moving ? Math.sin(gait.phase * Math.PI * 2) * 0.02 : Math.sin(t * 0.3) * 0.004;
      B.chest.position.y = chestP.y - pelvisP.y + pose.sit * cd * 0.4;
      // breathing
      const br = 1 + Math.sin(t * (pose.lie > 0.5 ? 1.2 : 2.0)) * 0.012;
      B.chest.scale.set(br, br, 1);
      // neck/head: graze lowers, alert raises, look-at yaws
      const shake = pose.shake > 0 ? Math.sin(t * 30) * pose.shake : 0; pose.shake = Math.max(0, pose.shake - dt);
      B.neck.rotation.x = restNeckX + pose.graze * (spec.grazeBend ?? 1.1) - pose.alert * 0.25 + pose.lie * 0.15 - pose.sit * 0.4 + pose.bow * 0.6;
      B.head.rotation.x = restHeadX + pose.graze * 0.35 - pose.alert * 0.1 + (moving ? Math.sin(gait.phase * Math.PI * 4) * 0.03 * (spec.headBob ?? 1) : Math.sin(t * 0.7) * 0.02);
      let yaw = 0;
      if (pose.look && pose.lookK > 0.01) {
        root.worldToLocal(tmpV.copy(pose.look));
        yaw = THREE.MathUtils.clamp(Math.atan2(tmpV.x, tmpV.z - headP.z * 0.5), -1.0, 1.0) * pose.lookK;
      }
      B.neck.rotation.y += (yaw * 0.6 + shake * 0.3 - B.neck.rotation.y) * Math.min(1, dt * 4);
      B.head.rotation.y = yaw * 0.4 + shake;
      B.head.rotation.z = pose.groom * Math.sin(t * 2) * 0.3;
      // jaw (chewing / vocal)
      B.jaw.rotation.x = pose.jaw * (0.25 + Math.max(0, Math.sin(t * 9)) * 0.2);
      // ears
      const ear = -pose.earsBack * 0.9 + pose.alert * 0.2 + Math.max(0, Math.sin(t * 0.9 + 3) - 0.97) * 8 * 0.1;
      B.earL.rotation.x = ear; B.earR.rotation.x = ear;
      B.earL.rotation.z = pose.earsBack * 0.3; B.earR.rotation.z = -pose.earsBack * 0.3;
      // tail
      const wag = pose.tailWag;
      for (let i = 0; i < tN; i++) {
        const tb = B['tail' + i];
        tb.rotation.y = Math.sin(t * (wag > 0.3 ? 14 : 1.4) - i * 0.6) * (0.05 + wag * 0.45) * (i + 1) / tN * (spec.tail === 'horse' ? 0.5 : 1);
        tb.rotation.x = -pose.tailRaise * 0.25 + (spec.tail === 'horse' && moving ? -0.1 * Math.min(1, body.speed / 4) : 0) + pose.sit * (i === 0 ? 0.6 : 0);
      }
      // legs
      if (o.near !== undefined && o.near > 30) { body.simple = true; legsSimple(); return; }
      body.simple = false;
      root.updateMatrixWorld(true);
      inv.copy(B.pelvis.matrixWorld).invert();
      const chestInv = tmpM.copy(B.chest.matrixWorld).invert();
      for (const lg of legs) {
        const lp = legPhase(gait, lg.i);
        const stanceTime = gait.freq > 0 ? GAITS_DUTY(gait) / gait.freq : 0.5;
        if (!lg.init) { plantHome(lg, lg.plant, 0); lg.init = true; }
        if (!moving) {
          // standing: re-step a foot that drifted too far (after turning on the spot or lying down)
          plantHome(lg, home, 0);
          if (lg.lift > 0) { lg.lift += dt * 3.5; const s = Math.min(1, lg.lift); lg.foot = lg.foot || V(); lg.foot.lerpVectors(lg.start, home, s); lg.foot.y += swingLift(s) * legLen * 0.12; if (s >= 1) { lg.lift = 0; lg.plant.copy(home); } }
          else if (lg.plant.distanceTo(home) > legLen * 0.22 && !legs.some((o2) => o2.lift > 0)) { lg.start.copy(lg.plant); lg.lift = 0.001; }
          lg.stance = true;
        } else {
          if (lp.stance && !lg.stance) { plantHome(lg, lg.plant, stanceTime * 0.5); }
          if (!lp.stance && lg.stance) lg.start.copy(lg.plant);
          lg.stance = lp.stance; lg.lift = 0;
        }
        const foot = lg.foot || (lg.foot = V());
        if (moving && !lp.stance) {
          plantHome(lg, home, stanceTime * 0.5);
          const s = lp.t * lp.t * (3 - 2 * lp.t);
          foot.lerpVectors(lg.start, home, s);
          foot.y += swingLift(lp.t) * legLen * (gait.gait === 'walk' ? 0.12 : 0.2);
        } else if (lg.lift <= 0) foot.copy(lg.plant);
        solveLeg(lg, foot, lg.front ? chestInv : inv);
      }
    },
    setShadows(on) { mesh.castShadow = on; },
    dispose() { geo.dispose(); mat.dispose(); coatTex.dispose(); },
  };
  function legsSimple() {
    // far LOD: no IK, a cheap swing so silhouettes still walk
    const moving = gait.gait !== 'stand';
    for (const lg of legs) {
      const p = (gait.phase + [0.25, 0.75, 0, 0.5][lg.i]) * Math.PI * 2;
      const a = moving ? Math.sin(p) * 0.35 : 0;
      lg.bU.rotation.x = a * lg.s * -1 + (pose.lie > 0.5 ? (lg.front ? -1.2 : 1.2) * pose.lie : 0);
      lg.bL.rotation.x = moving ? Math.max(0, -Math.cos(p)) * 0.5 * lg.s : (pose.lie > 0.5 ? (lg.front ? 1.4 : -1.6) * pose.lie : 0);
      lg.bF.rotation.x = -(lg.bU.rotation.x + lg.bL.rotation.x);
    }
  }
  const aLoc = V();
  function solveLeg(lg, footW, invParent) {
    // ankle target = foot + foot segment straight up (keeps cannon/metatarsus near-vertical)
    aLoc.copy(footW); aLoc.y += lg.f;
    aLoc.applyMatrix4(invParent);
    const J = lg.bU.position;
    const dx = aLoc.x - J.x, dy = aLoc.y - J.y, dz = aLoc.z - J.z;
    const dS = Math.hypot(dy, dz);
    const d = THREE.MathUtils.clamp(dS, 0.05 * (lg.u + lg.l), (lg.u + lg.l) * 0.999);
    const a1 = Math.acos(THREE.MathUtils.clamp((lg.u * lg.u + d * d - lg.l * lg.l) / (2 * lg.u * d), -1, 1));
    const a2 = Math.acos(THREE.MathUtils.clamp((lg.u * lg.u + lg.l * lg.l - d * d) / (2 * lg.u * lg.l), -1, 1));
    const th = Math.atan2(dz, -dy);
    lg.bU.rotation.x = -(th + lg.s * a1);
    lg.bL.rotation.x = lg.s * (Math.PI - a2);
    lg.bU.rotation.z = THREE.MathUtils.clamp(Math.atan2(dx, -dy), -0.35, 0.35);
    const parentPitch = lg.front ? B.pelvis.rotation.x : B.pelvis.rotation.x;
    lg.bF.rotation.x = -(lg.bU.rotation.x + lg.bL.rotation.x + parentPitch) + (!lg.stance ? 0.35 * lg.s : 0);
  }
  return body;
}
const GAITS_DUTY = (g) => ({ stand: 1, walk: 0.64, trot: 0.44, canter: 0.4, gallop: 0.3 })[g.gait] || 0.5;

/**
 * Shared material patch: eyes are glossy and dark with a wet highlight; at
 * night cats' and dogs' eyes return light (tapetum lucidum); the nose is moist.
 */
export function patchAnimalMaterial(mat, spec) {
  const shine = new THREE.Color(spec.eyeShine ?? 0x000000);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight; sh.uniforms.uShine = { value: shine };
    sh.vertexShader = 'attribute float aEye;\nvarying float vEye;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEye = aEye;');
    sh.fragmentShader = 'uniform float uNight; uniform vec3 uShine; varying float vEye;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (vEye > 0.5 && vEye < 1.5) roughnessFactor = 0.06; else if (vEye > 1.5 && vEye < 2.5) roughnessFactor = 0.28; else if (vEye > 2.5) roughnessFactor = 0.45;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vEye > 0.5 && vEye < 2.5) normal = normalize(vNormal);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vEye > 0.5 && vEye < 1.5) { totalEmissiveRadiance += uShine * uNight * 0.9 * pow(max(dot(normalize(vNormal), vec3(0.0,0.0,1.0)), 0.0), 3.0); }`);
  };
  mat.customProgramCacheKey = () => 'animal-v1';
}
