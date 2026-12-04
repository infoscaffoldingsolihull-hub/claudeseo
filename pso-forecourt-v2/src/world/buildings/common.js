// Shared helpers for the buildings workstream: a geometry kit that merges
// static parts per material (draw-call discipline), canvas textures, a
// distance LOD manager for interiors, and night-scaled emissive materials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { std, U } from '../../engine/materials.js';
import { FONTS, canvasTexture } from '../../engine/textures.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();

/** Prepare any geometry for merging: non-indexed, only position/normal/uv. */
export function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

/** World-UV box (metres / tile) from min/max corners. */
export function boxW(x0, y0, z0, x1, y1, z1, tile = 1) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, x / tile, z / tile); else if (nx > 0.5) uv.setXY(i, z / tile, y / tile); else uv.setXY(i, x / tile, y / tile);
  }
  return g;
}

/** Geometry kit: collect geometry per material, then build one mesh per material. */
export function createKit(name) {
  const bins = new Map();
  const k = {
    name, bins,
    add(mat, geo, o = {}) {
      const g = prep(geo);
      if (o.matrix) g.applyMatrix4(o.matrix);
      else if (o.pos || o.rot || o.scale !== undefined) {
        const s = o.scale ?? 1; S.set(...(Array.isArray(s) ? s : [s, s, s]));
        E.set(...(o.rot || [0, 0, 0]), o.order || 'XYZ'); Q.setFromEuler(E); P.set(...(o.pos || [0, 0, 0]));
        g.applyMatrix4(M4.compose(P, Q, S));
      }
      if (!bins.has(mat)) bins.set(mat, []);
      bins.get(mat).push(g);
      if (geo !== g) geo.dispose();
      return k;
    },
    /** axis-aligned box from corners, world UVs */
    box(mat, x0, y0, z0, x1, y1, z1, tile = 1) { return k.add(mat, boxW(x0, y0, z0, x1, y1, z1, tile)); },
    /** centred box with optional yaw */
    boxC(mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) { return k.add(mat, new THREE.BoxGeometry(sx, sy, sz), { pos: [x, y, z], rot: [rx, ry, rz], order: 'YXZ' }); },
    cyl(mat, x, y, z, r, h, seg = 12, r2 = r, rot) { return k.add(mat, new THREE.CylinderGeometry(r2, r, h, seg), { pos: [x, y + h / 2, z], rot }); },
    sphere(mat, x, y, z, r, seg = 10, sy = 1) { return k.add(mat, new THREE.SphereGeometry(r, seg, Math.max(4, seg * 0.6 | 0)), { pos: [x, y, z], scale: [1, sy, 1] }); },
    /** vertical plane w x h centred at (x,y,z) facing +Z rotated by ry */
    plane(mat, x, y, z, w, h, ry = 0, rx = 0) { return k.add(mat, new THREE.PlaneGeometry(w, h), { pos: [x, y, z], rot: [rx, ry, 0], order: 'YXZ' }); },
    /** a tube between two points */
    strut(mat, a, c, r, seg = 8) {
      const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), len = d.length();
      const g = new THREE.CylinderGeometry(r, r, len, seg, 1); g.translate(0, len / 2, 0);
      Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return k.add(mat, g, { matrix: new THREE.Matrix4().compose(A, Q, new THREE.Vector3(1, 1, 1)) });
    },
    build(parent, { cast = true, receive = true, castFor } = {}) {
      const out = [];
      for (const [mat, gs] of bins) {
        if (!gs.length) continue;
        const merged = mergeGeometries(gs);
        for (const g of gs) g.dispose();
        if (!merged) continue;
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, mat);
        m.name = `${name}:${mat.name || 'mat'}`;
        m.castShadow = castFor ? castFor(mat) : cast && !mat.transparent; m.receiveShadow = receive;
        m.matrixAutoUpdate = false; m.updateMatrix();
        parent.add(m); out.push(m);
      }
      bins.clear();
      return out;
    },
  };
  return k;
}

/** Canvas texture of w x h px drawn by fn(g, w, h). */
export function canvasTex(w, h, fn, { srgb = true, repeat = [1, 1], mips = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  fn(g, w, h);
  const t = canvasTexture(c, { srgb, repeat, mips });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Fit text into a width. */
export function fitText(g, text, x, y, maxW, size, { weight = 700, font = FONTS.latin, color = '#fff', align = 'center', base = 'middle', rtl = false } = {}) {
  let s = size;
  g.textAlign = align; g.textBaseline = base; g.fillStyle = color; g.direction = rtl ? 'rtl' : 'ltr';
  do { g.font = `${weight} ${s}px ${font}`; if (g.measureText(text).width <= maxW) break; s -= 2; } while (s > 8);
  g.fillText(text, x, y);
}

/** Trilingual sign canvas: English (Latin), Urdu (Nastaliq), Sindhi (Naskh). */
export function triSign(g, w, h, { en, ur, sd, bg = '#12509E', fg = '#fff', accent = '#FFD520', icon = null }) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, h - h * 0.06, w, h * 0.06);
  const ix = icon ? h * 0.9 : 0;
  if (icon) icon(g, h * 0.1, h * 0.1, h * 0.72);
  fitText(g, en, ix + (w - ix) / 2, h * 0.3, (w - ix) * 0.9, h * 0.32, { color: fg });
  fitText(g, ur, ix + (w - ix) * 0.27, h * 0.7, (w - ix) * 0.46, h * 0.28, { font: FONTS.nastaliq, color: fg, weight: 400, rtl: true });
  fitText(g, sd, ix + (w - ix) * 0.75, h * 0.7, (w - ix) * 0.46, h * 0.26, { font: FONTS.naskh, color: fg, weight: 600, rtl: true });
}

/** Material whose emissive scales between day and night strength with U.uNight. */
export function nightEmissive(list, color, day, night, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color: extra.color ?? 0x000000, emissive: color, emissiveIntensity: day, roughness: extra.roughness ?? 0.5, metalness: extra.metalness ?? 0, map: extra.map || null, emissiveMap: extra.emissiveMap || null, transparent: !!extra.transparent, opacity: extra.opacity ?? 1, side: extra.side ?? THREE.FrontSide, depthWrite: extra.depthWrite ?? true });
  m.userData.night = { day, night };
  m.name = extra.name || 'emissive';
  list.push(m);
  return m;
}

/** Updates all night-scaled emissive materials (call at a few Hz). */
export function updateNight(list) {
  const n = U.uNight.value;
  for (const m of list) { const k = m.userData.night; m.emissiveIntensity = k.day + (k.night - k.day) * n * (m.userData.mul ?? 1); }
}

/** Distance LOD manager: shows a group only when the camera is within r (hysteresis 3 m). */
export function createLOD(ctx) {
  const items = [];
  const v = new THREE.Vector3();
  ctx.addSystem('buildings-lod', () => {
    const c = ctx.camera.position;
    for (const it of items) {
      const dx = c.x - it.x, dz = c.z - it.z, dy = Math.max(0, c.y - 8) * 1.5;
      const d = Math.sqrt(dx * dx + dz * dz + dy * dy);
      const vis = it.obj.visible ? d < it.r + 3 : d < it.r;
      if (vis !== it.obj.visible) { it.obj.visible = vis; it.onChange?.(vis); }
    }
  }, { hz: 5, order: 5 });
  return {
    items,
    add(obj, x, z, r, onChange) { items.push({ obj, x, z, r, onChange }); return obj; },
    near(x, z, r) { const c = ctx.camera.position; v.set(c.x - x, 0, c.z - z); return v.length() < r; },
  };
}

/** Interior (dry) material shortcut. */
export const istd = (o) => std({ wet: 0, ...o });

/** Simple seeded colour pick. */
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

/** Tween helper. */
export const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
