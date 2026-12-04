// Geometry batcher: collect transformed geometries per material, flush to one mesh each.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
export function createBatch(name) {
  const bins = new Map();
  const b = {
    /** add(geo, mat, {pos:[x,y,z], rot:[x,y,z], scale:[x,y,z]|n, matrix}) geo is cloned */
    add(geo, mat, o = {}) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (o.matrix) g.applyMatrix4(o.matrix);
      else {
        const s = o.scale ?? 1; S.set(...(Array.isArray(s) ? s : [s, s, s]));
        E.set(...(o.rot || [0, 0, 0]), o.order || 'XYZ'); Q.setFromEuler(E); P.set(...(o.pos || [0, 0, 0]));
        g.applyMatrix4(M4.compose(P, Q, S));
      }
      if (!bins.has(mat)) bins.set(mat, []);
      bins.get(mat).push(g);
      return b;
    },
    box(w, h, d, mat, pos, rot) { return b.add(new THREE.BoxGeometry(w, h, d), mat, { pos, rot }); },
    cyl(rt, rb, h, mat, pos, rot, seg = 12) { return b.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, { pos, rot }); },
    /** Tapered strut between two points. */
    strut(a, c, r0, r1, mat, seg = 10) {
      const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), len = d.length();
      const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1); g.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return b.add(g, mat, { matrix: new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)) });
    },
    flush(parent, { cast = true, receive = true } = {}) {
      const out = [];
      for (const [mat, gs] of bins) {
        const m = new THREE.Mesh(mergeGeometries(gs), mat);
        m.name = `${name}:${mat.name || 'mat'}`; m.castShadow = cast; m.receiveShadow = receive;
        m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m); out.push(m);
        for (const g of gs) g.dispose();
      }
      bins.clear();
      return out;
    },
  };
  return b;
}
