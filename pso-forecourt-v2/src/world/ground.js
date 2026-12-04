// GROUND — the site apron (dark pavers), the commercial dual carriageway with
// markings, footpaths with kerbs, lawn beds, and the in-ground green LED lane
// guides of image 4. World-metre UVs so textures never stretch.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITE, ROAD, GATES, ZONES, ISLANDS, pavedRects } from '../site/plan.js';
import { materials, std, U } from '../engine/materials.js';

/** Horizontal rectangle with UVs in metres / tile. */
export function rectGeo(x0, z0, x1, z1, y = 0, tile = 1) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1);
  g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const uv = g.attributes.uv; const pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / tile, -pos.getZ(i) / tile);
  return g;
}
export function boxGeo(x0, y0, z0, x1, y1, z1, tile = 1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  // world-space box UVs per face
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, x / tile, z / tile); else if (nx > 0.5) uv.setXY(i, z / tile, y / tile); else uv.setXY(i, x / tile, y / tile);
  }
  return g;
}
function mesh(geo, mat, { cast = false, receive = true, name = '' } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; return m; }

export function installGround(ctx) {
  const M = materials();
  const grp = new THREE.Group(); grp.name = 'ground'; ctx.scene.add(grp);
  // lawn everywhere inside the district first (lowest), paved and roads above
  const lawn = mesh(rectGeo(-260, -200, 260, 200, -0.02, 3), M.lawnSoil, { name: 'lawn' }); grp.add(lawn);
  // site paving: pavers tile = 2.4 m
  const paved = pavedRects().map((r) => rectGeo(r.x0, r.z0, r.x1, r.z1, 0.0, 2.4));
  grp.add(mesh(mergeGeometries(paved), M.pavers, { name: 'pavers' }));
  // a ring of paving between site and footpath (frontage walk)
  // road + median + footpaths
  const roadGeo = [rectGeo(ROAD.x0, ROAD.south.z0, ROAD.x1, ROAD.south.z1, -0.005, 6), rectGeo(ROAD.x0, ROAD.north.z0, ROAD.x1, ROAD.north.z1, -0.005, 6)];
  // gate aprons connecting road to site
  roadGeo.push(rectGeo(GATES.in.x0 - 4, ROAD.footSouth.z0, GATES.in.x1 + 4, ROAD.footSouth.z1, -0.004, 6));
  roadGeo.push(rectGeo(GATES.out.x0 - 4, ROAD.footSouth.z0, GATES.out.x1 + 4, ROAD.footSouth.z1, -0.004, 6));
  grp.add(mesh(mergeGeometries(roadGeo), M.asphalt, { name: 'road' }));
  const foot = [];
  const fsSegs = [[ROAD.x0, GATES.out.x0 - 4], [GATES.out.x1 + 4, GATES.in.x0 - 4], [GATES.in.x1 + 4, ROAD.x1]];
  for (const [a, b] of fsSegs) foot.push(boxGeo(a, 0, ROAD.footSouth.z0, b, 0.15, ROAD.footSouth.z1, 1.2));
  foot.push(boxGeo(ROAD.x0, 0, ROAD.footNorth.z0, ROAD.x1, 0.15, ROAD.footNorth.z1, 1.2));
  foot.push(boxGeo(ROAD.x0, 0, ROAD.median.z0, ROAD.x1, 0.2, ROAD.median.z1, 1.2));
  grp.add(mesh(mergeGeometries(foot), M.concrete, { name: 'footpaths' }));
  // markings: dashed lane lines, edge lines, give-way, arrows (decals)
  const white = std({ color: 0xe8e8e0, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const yellow = std({ color: 0xe8c020, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const wl = [], yl = [];
  for (const cw of [ROAD.south, ROAD.north]) {
    const lanesZ = [cw.z0 + (cw.z1 - cw.z0) / 3, cw.z0 + 2 * (cw.z1 - cw.z0) / 3];
    for (const z of lanesZ) for (let x = ROAD.x0; x < ROAD.x1; x += 9) wl.push(rectGeo(x, z - 0.06, x + 4.5, z + 0.06, 0.004));
    wl.push(rectGeo(ROAD.x0, cw.z0 + 0.25, ROAD.x1, cw.z0 + 0.37, 0.004));
    yl.push(rectGeo(ROAD.x0, cw.z1 - 0.37, ROAD.x1, cw.z1 - 0.25, 0.004));
  }
  // zebra crossing west of OUT gate
  for (let i = 0; i < 12; i++) { const z = ROAD.north.z0 + 0.4 + i * 1.9; wl.push(rectGeo(-110, z, -106, z + 0.9, 0.004)); }
  // in-site: lane lines between islands, stop lines, ONE WAY arrows
  for (const isl of ISLANDS) for (const side of [-1, 1]) {
    const z = isl.z + side * 2.3;
    wl.push(rectGeo(-26, z + side * 1.55 - 0.05, 26, z + side * 1.55 + 0.05, 0.003));
  }
  for (const g of [GATES.in, GATES.out]) wl.push(rectGeo(g.x0, g.gantryZ - 4.2, g.x1, g.gantryZ - 3.8, 0.003));
  const arrow = (x, z, rot) => { const s = new THREE.Shape(); s.moveTo(0, 1.6); s.lineTo(0.7, 0.4); s.lineTo(0.22, 0.4); s.lineTo(0.22, -1.6); s.lineTo(-0.22, -1.6); s.lineTo(-0.22, 0.4); s.lineTo(-0.7, 0.4); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.rotateY(rot); g.translate(x, 0.004, z); return g; };
  wl.push(arrow(72, -60, 0), arrow(50, -49, Math.PI / 2), arrow(0, -49.2, Math.PI / 2), arrow(-60, -60, Math.PI), arrow(-45, -12, Math.PI / 2), arrow(20, -12, Math.PI / 2));
  for (const isl of ISLANDS) for (const side of [-1, 1]) wl.push(arrow(24, isl.z + side * 2.3, Math.PI / 2));
  // accessible + EV bay outlines in parking
  for (let x = -66; x <= 66; x += 3) wl.push(rectGeo(x - 0.05, 26, x + 0.05, 31, 0.003), rectGeo(x - 0.05, 33, x + 0.05, 38, 0.003));
  const markings = mesh(mergeGeometries(wl), white, { name: 'markings' }); grp.add(markings);
  grp.add(mesh(mergeGeometries(yl), yellow, { name: 'markings-y' }));
  // hazard-yellow box at the tanker bay (keep clear)
  const tb = ZONES.tankerBay; const hb = [];
  for (const [a, b, c, d] of [[tb.x0, tb.z0, tb.x1, tb.z0 + 0.15], [tb.x0, tb.z1 - 0.15, tb.x1, tb.z1], [tb.x0, tb.z0, tb.x0 + 0.15, tb.z1], [tb.x1 - 0.15, tb.z0, tb.x1, tb.z1]]) hb.push(rectGeo(a, b, c, d, 0.003));
  for (let x = tb.x0; x < tb.x1 - 1; x += 1.5) hb.push(rectGeo(x, tb.z0 + 0.3, x + 0.4, tb.z1 - 0.3, 0.003));
  grp.add(mesh(mergeGeometries(hb), yellow, { name: 'tanker-box' }));

  // in-ground green LED lane dots (image 4): instanced, glow at night via emissive + bloom
  const dotGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.012, 10);
  const dotMat = new THREE.MeshStandardMaterial({ color: 0x0a2a14, emissive: 0x22e06b, emissiveIntensity: 2, roughness: 0.3 });
  const dots = [];
  const lane = (pts, step = 1.6) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const L = Math.hypot(bx - ax, bz - az); for (let s = 0; s < L; s += step) dots.push([ax + (bx - ax) * s / L, az + (bz - az) * s / L]); } };
  lane([[72, -63], [72, -50], [40, -50.5], [34, -46]]);
  for (const isl of ISLANDS) for (const side of [-1, 1]) lane([[28, isl.z + side * 0.9 + side * 0.15], [-28, isl.z + side * 0.9 + side * 0.15]], 2.2);
  lane([[-30, -14.5], [-58, -14.5], [-60, -50], [-60, -63]]);
  lane([[33, -49.8], [-20, -50.2], [-33, -46], [-36, -36]]);
  lane([[64, -46], [64, -36]]);
  const dotInst = new THREE.InstancedMesh(dotGeo, dotMat, dots.length);
  const m4 = new THREE.Matrix4();
  dots.forEach(([x, z], i) => { m4.makeTranslation(x, 0.006, z); dotInst.setMatrixAt(i, m4); });
  dotInst.name = 'led-lane-dots'; grp.add(dotInst);
  ctx.services.laneDots = { mesh: dotInst, mat: dotMat, count: dots.length };
  // dots brighten at night; a pulse runs along when a gate recommends a lane
  ctx.addSystem('lane-dots', (dt, t) => { dotMat.emissiveIntensity = 0.6 + U.uNight.value * 3.2 + Math.sin(t * 1.2) * 0.15; }, { hz: 10 });

  // colliders: buildings handled by owners; site boundary walls except gates & park gate
  ctx.colliders.addBox(SITE.x0 - 1, SITE.z0, SITE.x0, SITE.z1, { tag: 'boundary' });
  ctx.colliders.addBox(SITE.x1, SITE.z0, SITE.x1 + 1, SITE.z1, { tag: 'boundary' });
  ctx.colliders.addBox(SITE.x0, SITE.z1, SITE.x1, SITE.z1 + 1, { tag: 'boundary' });
  return { group: grp };
}
