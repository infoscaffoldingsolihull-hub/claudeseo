// PSO SHAHEEN CANOPY (owner C6): a crescent-plan, falcon-wing ("gull-wing") roof
// in Shaheen pink with white and soft-gold accents, feather-chevron coffers that
// glow pink at night, slender white columns that branch like feathers, a gold
// falcon crest along the spine, and the gentle entry arch on the east approach.
import * as THREE from 'three';
import { T, boxG, cylG, rodBetween, boxAt } from '../ev/kit.js';
import { std } from '../../engine/materials.js';
import { ZONES, SHAHEEN_ISLAND } from '../../site/plan.js';
import { SHAHEEN } from '../ev/layout.js';
import { pvTexture } from '../ev/kit.js';

// The crescent is inscribed in ZONES.shaheenCanopy; the "bite" (the crescent's hollow)
// cuts the west tip. All radii scale with the rect.
const C = ZONES.shaheenCanopy;
const RX = (C.x1 - C.x0) / 2, RZ = (C.z1 - C.z0) / 2;
export const CANOPY = {
  cx: (C.x0 + C.x1) / 2, cz: SHAHEEN_ISLAND.z, rx: RX, rz: RZ,
  bite: { cx: (C.x0 + C.x1) / 2 - RX * 1.333, rx: RX * 0.48, rz: RZ * 0.73 },
  soffit: C.soffit, k: 0.12, thick: 0.55,
};
function inPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const spineY = (z) => CANOPY.soffit + CANOPY.k * Math.abs(z - CANOPY.cz);

/** Crescent outline polygon (counter-clockwise in x/z). */
export function crescent(n = 96) {
  const { cx, cz, rx, rz, bite } = CANOPY;
  const inBite = (x, z) => ((x - bite.cx) / bite.rx) ** 2 + ((z - cz) / bite.rz) ** 2 < 1;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2; const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
    if (!inBite(x, z)) pts.push([x, z]);
  }
  // rotate so the list starts right after the bite, then add the bite arc (inside the outer ellipse)
  let s = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + pts.length - 1) % pts.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 3) { s = i; break; } }
  const out = pts.slice(s).concat(pts.slice(0, s));
  const last = out[out.length - 1], first = out[0];
  const a0 = Math.atan2((last[1] - cz) / bite.rz, (last[0] - bite.cx) / bite.rx), a1 = Math.atan2((first[1] - cz) / bite.rz, (first[0] - bite.cx) / bite.rx);
  let da = a1 - a0; while (da > 0) da -= Math.PI * 2; // go the short way round, through the east of the bite
  if (da < -Math.PI) da += Math.PI * 2;
  const m = 18;
  for (let i = 1; i < m; i++) { const a = a0 + da * i / m; out.push([bite.cx + Math.cos(a) * bite.rx, cz + Math.sin(a) * bite.rz]); }
  return out;
}
/** Sutherland–Hodgman clip against z <= zc (keep) or z >= zc. */
function clipHalf(poly, zc, keepNorth) {
  const inside = (p) => (keepNorth ? p[1] <= zc : p[1] >= zc);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (zc - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, zc]); }
  }
  return out;
}

function soffitTextures() {
  const S = 512;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return [c, c.getContext('2d')]; };
  const [ca, a] = mk(), [ce, e] = mk();
  a.fillStyle = '#f4f1ef'; a.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  // slats
  a.strokeStyle = 'rgba(0,0,0,.06)'; a.lineWidth = 2; for (let y = 0; y < S; y += 16) { a.beginPath(); a.moveTo(0, y); a.lineTo(S, y); a.stroke(); }
  // feather chevrons: 2 rows x 2 columns per tile, pointing west (-u)
  const feather = (g, cx, cy, w, h) => { g.beginPath(); g.moveTo(cx - w / 2, cy); g.quadraticCurveTo(cx - w * 0.1, cy - h / 2, cx + w / 2, cy - h / 2); g.lineTo(cx + w * 0.3, cy); g.lineTo(cx + w / 2, cy + h / 2); g.quadraticCurveTo(cx - w * 0.1, cy + h / 2, cx - w / 2, cy); g.closePath(); };
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const cx = S * (0.25 + c * 0.5) + (r ? S * 0.25 : 0), cy = S * (0.25 + r * 0.5);
    for (const dx of [0, -S, S]) {
      feather(a, cx + dx, cy, S * 0.42, S * 0.36); a.fillStyle = '#f7c6d8'; a.fill(); a.strokeStyle = '#d9b46a'; a.lineWidth = 5; a.stroke();
      feather(e, cx + dx, cy, S * 0.42, S * 0.36); const gr = e.createRadialGradient(cx + dx, cy, 4, cx + dx, cy, S * 0.22); gr.addColorStop(0, '#ff9cc2'); gr.addColorStop(1, '#f0538a'); e.fillStyle = gr; e.fill();
      e.strokeStyle = '#fff4e0'; e.lineWidth = 4; e.stroke();
    }
  }
  const tx = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return { map: tx(ca), emissiveMap: tx(ce) };
}

/**
 * buildCanopy(ctx, B, M, mats) — adds everything to batcher B; returns { soffitMat, glow:[...], columns }.
 */
export function buildCanopy(ctx, B, M, sm) {
  const poly = crescent();
  const tex = soffitTextures();
  const soffit = std({ map: tex.map, emissiveMap: tex.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.55, wet: 0, side: THREE.DoubleSide });
  soffit.name = 'shaheen-soffit';
  const TILE = 4.2;
  for (const keepNorth of [true, false]) {
    const half = clipHalf(poly, CANOPY.cz, keepNorth);
    const shape = new THREE.Shape(half.map(([x, z]) => new THREE.Vector2(x, z)));
    const mkSurf = (dy, mat, flip) => {
      const g = new THREE.ShapeGeometry(shape, 1);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i); p.setXYZ(i, x, spineY(z) + dy, z); uv.setXY(i, x / TILE, z / TILE); }
      if (flip) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } }
      g.computeVertexNormals(); B.add(g, mat);
    };
    mkSurf(0, soffit, false);              // underside faces down
    mkSurf(CANOPY.thick, sm.roofTop, true); // top faces up
  }
  // fascia band + gold drip edge + LED line along the outline
  const n = poly.length;
  let area = 0; for (let i = 0; i < n; i++) { const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n]; area += ax * bz - bx * az; }
  const sgn = area > 0 ? 1 : -1; // outward normal of edge (dx,dz) is sgn*(dz,-dx)
  for (let i = 0; i < n; i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % n];
    const quad = (y0a, y1a, y0b, y1b, mat, out = 0) => {
      const g = new THREE.BufferGeometry();
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = sgn * dz / L, nz = -sgn * dx / L;
      const o = out;
      const v = [ax + nx * o, y0a, az + nz * o, bx + nx * o, y0b, bz + nz * o, bx + nx * o, y1b, bz + nz * o, ax + nx * o, y1a, az + nz * o];
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L, 0, L, 1, 0, 1], 2));
      g.setIndex(sgn < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); g.computeVertexNormals();
      B.add(g, mat);
    };
    const ya = spineY(az), yb = spineY(bz);
    quad(ya + 0.12, ya + CANOPY.thick, yb + 0.12, yb + CANOPY.thick, sm.pink, 0.01);
    quad(ya + 0.02, ya + 0.12, yb + 0.02, yb + 0.12, M.gold, 0.02);
    quad(ya - 0.02, ya + 0.02, yb - 0.02, yb + 0.02, sm.led, 0.02);
    quad(ya + CANOPY.thick, ya + CANOPY.thick + 0.05, yb + CANOPY.thick, yb + CANOPY.thick + 0.05, M.white, 0.0);
    // the family's LED top border (Shaheen pink): a lit strip proud of the roof edge
    quad(ya + CANOPY.thick + 0.05, ya + CANOPY.thick + 0.13, yb + CANOPY.thick + 0.05, yb + CANOPY.thick + 0.13, sm.border, 0.03);
  }
  // ---- solar PV modules on both wings, following the gull-wing slope, clear of the crest and the edge
  const pvTex = pvTexture();
  const pvMat = std({ map: pvTex, roughness: 0.2, metalness: 0.35, envMapIntensity: 1.4, wet: 0.6 }); pvMat.name = 'shaheen-pv';
  const frame = std({ color: 0xc8ccd0, roughness: 0.3, metalness: 1 }); frame.name = 'shaheen-pv-frame';
  const MW = 1.05, MH = 1.75, slope = Math.atan(CANOPY.k);
  let pvCount = 0;
  for (const side of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const dz = 0.75 + MH / 2 + r * (MH + 0.08);
      const z = CANOPY.cz + side * dz;
      for (let x = CANOPY.cx - CANOPY.rx; x < CANOPY.cx + CANOPY.rx; x += MW + 0.05) {
        const ok = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([ox, oz]) => inPoly(poly, x + ox * (MW / 2 + 0.45), z + oz * (MH / 2 + 0.4)));
        if (!ok || x > CANOPY.cx + CANOPY.rx - 1.6) continue;
        if (side < 0 && Math.abs(x - CANOPY.cx) < 3.3 && Math.abs(z - (CANOPY.cz - CANOPY.rz * 0.62)) < MH / 2 + 0.45) continue; // wordmark sign stands here
        const y = spineY(z) + CANOPY.thick + 0.12;
        const top = new THREE.PlaneGeometry(MW - 0.05, MH - 0.05); top.rotateX(-Math.PI / 2);
        B.add(top, pvMat, T(x, y + 0.026, z, 0, -side * slope));
        B.add(boxG(MW, 0.045, MH), frame, T(x, y, z, 0, -side * slope));
        pvCount++;
      }
    }
  }
  // gold falcon crest along the spine (rises to a head at the east)
  const cs = new THREE.Shape();
  const xw = CANOPY.cx - CANOPY.rx * 0.62, xe = CANOPY.cx + CANOPY.rx - 0.6;
  cs.moveTo(xw, 0); cs.quadraticCurveTo((xw + xe) / 2, 0.15, xe - 2.2, 0.55); cs.quadraticCurveTo(xe - 0.6, 1.25, xe + 0.5, 1.05);
  cs.lineTo(xe - 0.4, 0.82); cs.quadraticCurveTo(xe - 0.2, 0.3, xe, 0); cs.lineTo(xw, 0);
  const crest = new THREE.ExtrudeGeometry(cs, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
  crest.translate(0, CANOPY.soffit + CANOPY.thick - 0.02, CANOPY.cz - 0.07);
  B.add(crest, M.gold);
  // feather ribs on the roof top (white fins), suggesting a spread wing
  for (let i = 0; i < 5; i++) {
    const x = CANOPY.cx - CANOPY.rx * 0.6 + i * CANOPY.rx * 0.27;
    for (const sgn of [-1, 1]) {
      const z0 = CANOPY.cz + sgn * 0.4, z1 = CANOPY.cz + sgn * (CANOPY.rz * Math.sqrt(Math.max(0, 1 - ((x - CANOPY.cx) / CANOPY.rx) ** 2)) - 0.5);
      if (Math.abs(z1 - z0) < 1) continue;
      B.add(rodBetween([x, spineY(z0) + CANOPY.thick + 0.04, z0], [x + 1.1, spineY(z1) + CANOPY.thick + 0.04, z1], 0.05, 6), M.white);
    }
  }
  // columns on the island: tapered white shaft, gold rings, four feather struts
  const cols = SHAHEEN.columns;
  for (const x of cols) {
    const z = CANOPY.cz, y0 = 0.15;
    B.add(cylG(0.21, 0.3, 4.1, 24), M.white, T(x, y0 + 2.05, z));
    B.add(cylG(0.33, 0.33, 0.12, 24), M.gold, T(x, y0 + 0.06, z));
    B.add(cylG(0.3, 0.3, 0.05, 24), M.gold, T(x, y0 + 1.25, z));
    B.add(cylG(0.24, 0.24, 0.06, 24), M.gold, T(x, y0 + 4.1, z));
    for (const [dx, dz] of [[-1.2, -1.6], [1.2, -1.6], [-1.2, 1.6], [1.2, 1.6]]) {
      const top = [x + dx, spineY(z + dz) - 0.01, z + dz];
      B.add(rodBetween([x, y0 + 4.05, z], top, 0.09, 10), M.white);
      B.add(cylG(0.14, 0.14, 0.05, 12), M.gold, T(top[0], top[1] - 0.02, top[2]));
    }
    // a CCTV dome and a soft pink up-light ring on each column
    B.add(new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), sm.cctv, T(x, y0 + 3.6, z + 0.24));
    B.add(boxG(0.08, 0.1, 0.08), M.white, T(x, y0 + 3.68, z + 0.22));
    B.add(cylG(0.31, 0.31, 0.03, 24), sm.led, T(x, y0 + 1.3, z));
    ctx.colliders.addCircle(x, z, 0.36, { y1: 5.4, tag: 'shaheen-column' });
  }
  return { soffit, columns: cols, pvCount };
}

/** The gentle entry arch across the Shaheen approach (cars on ROUTES.toShaheen pass under it heading south). */
export function buildArch(ctx, B, M, sm, { x0 = SHAHEEN.arch.x0, x1 = SHAHEEN.arch.x1, z = SHAHEEN.arch.z, h = SHAHEEN.arch.h } = {}) {
  const cx = (x0 + x1) / 2, a = (x1 - x0) / 2;
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const t = Math.PI * i / 24; return new THREE.Vector3(cx - Math.cos(t) * a, Math.sin(t) * h, z); }));
  B.add(new THREE.TubeGeometry(curve, 64, 0.2, 14, false), sm.pink);
  const inner = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const t = Math.PI * i / 24; return new THREE.Vector3(cx - Math.cos(t) * (a - 0.32), Math.sin(t) * (h - 0.32), z); }));
  B.add(new THREE.TubeGeometry(inner, 64, 0.05, 8, false), M.gold);
  for (const dz of [0.2, -0.2]) B.add(new THREE.TubeGeometry(inner, 64, 0.035, 6, false), sm.border, T(0, 0, dz));
  for (const x of [x0, x1]) { B.add(cylG(0.42, 0.48, 0.3, 20), M.concrete, T(x, 0.15, z)); B.add(cylG(0.3, 0.3, 0.08, 20), M.gold, T(x, 0.34, z)); ctx.colliders.addCircle(x, z, 0.5, { y1: 3, tag: 'shaheen-arch' }); }
  // hanger rods for the welcome sign
  for (const dx of [-1.1, 1.1]) B.add(rodBetween([cx + dx, h - 0.85, z], [cx + dx, Math.sqrt(Math.max(0, 1 - (dx / a) ** 2)) * h - 0.15, z], 0.02, 6), M.steel);
  return { signPos: new THREE.Vector3(cx, h - 1.15, z), cx, z };
}
