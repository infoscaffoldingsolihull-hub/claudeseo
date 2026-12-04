// ENTRY/EXIT GANTRIES (plate-recognition screens, ANPR cameras, height bars, speed humps),
// the PYLON price sign and site lighting.
import * as THREE from 'three';
import { materials, std, BRAND, U } from '../../engine/materials.js';
import { mkCanvas, canvasTexture, FONTS } from '../../engine/textures.js';
import { drawLogo } from '../../ui/brandassets.js';
import { GATES, PYLON, SITE, ROAD } from '../../site/plan.js';
import PRICE_DATA from '../../data/prices.json' with { type: 'json' };
import { createBatch } from './batch.js';

function hazardTex(rep = 6) {
  const c = mkCanvas(128, 32), g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#f4c400'; for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
  const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(rep, 1); return t;
}
function signTex(lines, bg = BRAND.psoBlue, w = 512, h = 160) {
  const c = mkCanvas(w, h), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = `${l.w || 700} ${l.s}px ${l.f || FONTS.latin}`; g.fillStyle = l.c || '#fff'; g.direction = l.rtl ? 'rtl' : 'ltr'; g.fillText(l.t, w / 2, l.y); });
  return canvasTexture(c);
}

export function drawGate(g, W, H, kind, st) {
  g.fillStyle = '#06121f'; g.fillRect(0, 0, W, H);
  g.fillStyle = kind === 'in' ? BRAND.psoGreen : BRAND.psoBlue; g.fillRect(0, 0, W, H * 0.06);
  drawLogo(g, 'roundel', W * 0.02, H * 0.12, H * 0.34, H * 0.34);
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `800 ${H * 0.16}px ${FONTS.latin}`;
  g.fillText(kind === 'in' ? 'WELCOME · خوش آمدید' : 'THANK YOU · شکریہ', W * 0.17, H * 0.22);
  g.font = `600 ${H * 0.085}px ${FONTS.latin}`; g.fillStyle = '#bcd3ee';
  g.fillText(kind === 'in' ? 'Speed limit 10 km/h · Engine off at the pump · No phones' : 'Drive safe · Your receipt is in the PSO app', W * 0.17, H * 0.37);
  const p = st.plate;
  if (p) {
    g.fillStyle = '#f2f2ee'; g.fillRect(W * 0.05, H * 0.5, W * 0.36, H * 0.32); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(W * 0.05, H * 0.5, W * 0.36, H * 0.32);
    g.fillStyle = '#111'; g.font = `800 ${H * 0.17}px ${FONTS.latin}`; g.textAlign = 'center'; g.fillText(p, W * 0.23, H * 0.67); g.textAlign = 'left';
    g.fillStyle = '#fff'; g.font = `700 ${H * 0.1}px ${FONTS.latin}`;
    g.fillText(st.greeting || (kind === 'in' ? 'Plate read · lane guidance on' : 'Visit logged · see you soon'), W * 0.45, H * 0.6);
    g.font = `500 ${H * 0.075}px ${FONTS.latin}`; g.fillStyle = '#9fb6cc';
    g.fillText(st.sub || 'Opted-in customers only. Plates are invented (SIMULATED).', W * 0.45, H * 0.75);
  } else {
    g.fillStyle = '#9fb6cc'; g.font = `600 ${H * 0.1}px ${FONTS.latin}`; g.fillText(kind === 'in' ? 'Fuel · Shop Stop · VIBE · AutoCare · EV' : 'Exit only — left turn onto the service road', W * 0.05, H * 0.66);
  }
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.font = `500 ${H * 0.06}px ${FONTS.latin}`; g.fillText('Privacy: plates are read only for opted-in Fuelink members; others are blurred and not stored.', W * 0.05, H * 0.93);
}
function drawPylon(g, W, H) {
  g.fillStyle = '#041021'; g.fillRect(0, 0, W, H);
  const rows = PRICE_DATA.grades, rh = H / (rows.length + 0.6);
  rows.forEach((r, i) => {
    const y = i * rh;
    g.fillStyle = r.colour; g.fillRect(0, y + rh * 0.08, W * 0.06, rh * 0.84);
    g.fillStyle = '#fff'; g.font = `800 ${rh * 0.26}px ${FONTS.latin}`; g.textBaseline = 'middle'; g.fillText(r.short, W * 0.1, y + rh * 0.35);
    g.font = `400 ${rh * 0.24}px ${FONTS.nastaliq}`; g.fillStyle = '#bcd3ee'; g.fillText(r.ur, W * 0.1, y + rh * 0.72);
    g.fillStyle = '#ffd84a'; g.font = `800 ${rh * 0.58}px ui-monospace,Consolas,monospace`; g.textAlign = 'right'; g.fillText(r.price.toFixed(2), W * 0.97, y + rh * 0.52); g.textAlign = 'left';
  });
  g.fillStyle = '#9fb6cc'; g.font = `600 ${rh * 0.17}px ${FONTS.latin}`; g.fillText('PKR / litre · Indicative (SIMULATED)', W * 0.04, H - rh * 0.3);
}

export function buildGates(ctx, parent) {
  const M = materials();
  const grp = new THREE.Group(); grp.name = 'gates'; parent.add(grp);
  const B = createBatch('gates');
  const hz = std({ map: hazardTex(8), roughness: 0.5 }); hz.name = 'hazardBar';
  const humpM = std({ map: hazardTex(10), roughness: 0.8 }); humpM.name = 'hump';
  const screens = {};
  for (const kind of ['in', 'out']) {
    const G = GATES[kind], z = G.gantryZ, x0 = G.x0 - 0.9, x1 = G.x1 + 0.9, cx = (x0 + x1) / 2, span = x1 - x0;
    for (const x of [x0, x1]) { B.box(0.5, 6, 0.5, M.white, [x, 3, z]); B.box(0.9, 0.3, 0.9, M.concrete, [x, 0.15, z]); B.box(0.52, 0.5, 0.52, M.psoGreen, [x, 0.6, z]); ctx.colliders.addBox(x - 0.3, z - 0.3, x + 0.3, z + 0.3, { y1: 6, tag: 'gantry' }); }
    B.box(span + 0.5, 1.9, 0.6, M.psoBlue, [cx, 5.6, z]);
    B.box(span + 0.5, 0.14, 0.62, M.psoGreen, [cx, 4.6, z]);
    // height bar ahead of the gantry (traffic side) + signs
    const bz = kind === 'in' ? z - 3.2 : z + 3.2;
    B.box(span, 0.18, 0.18, hz, [cx, 4.5, bz]);
    for (const x of [x0 + 0.3, x1 - 0.3]) B.cyl(0.03, 0.03, 0.4, M.steel, [x, 4.75, bz]);
    for (const x of [x0, x1]) { B.cyl(0.08, 0.08, 4.95, M.steel, [x, 2.48, bz]); }
    const hs = std({ map: signTex([{ t: 'MAX HEIGHT 4.5 m', s: 56, y: 56 }, { t: 'زیادہ سے زیادہ اونچائی ۴.۵ میٹر', s: 40, y: 120, f: FONTS.nastaliq, rtl: true }], '#c81e1e', 512, 170), roughness: 0.5 });
    B.add(new THREE.PlaneGeometry(1.8, 0.6), hs, { pos: [cx, 5.0, bz + (kind === 'in' ? -0.1 : 0.1)], rot: [0, kind === 'in' ? Math.PI : 0, 0] });
    // ANPR cameras on the beam
    for (const dx of [-span * 0.3, span * 0.3]) { B.box(0.18, 0.16, 0.36, M.darkPanel, [cx + dx, 4.4, z + (kind === 'in' ? -0.4 : 0.4)]); B.cyl(0.05, 0.05, 0.04, M.glassDark, [cx + dx, 4.4, z + (kind === 'in' ? -0.6 : 0.6)], [Math.PI / 2, 0, 0]); }
    // speed humps
    const hzZ = kind === 'in' ? z + 5 : z + 6;
    B.add(new THREE.CylinderGeometry(0.4, 0.4, span - 1, 16, 1, false, 0, Math.PI), humpM, { pos: [cx, -0.33, hzZ], rot: [0, 0, Math.PI / 2], scale: [1, 1, 1] });
    // screen
    const st = { plate: null };
    const s = ctx.screens.create({ id: `gate-${kind}`, w: Math.min(span - 0.6, 7), h: 1.6, px: 768, hz: 2, emissive: 1.4, maxDist: 120, state: st, draw: (g, W, H, t, s) => drawGate(g, W, H, kind, s.state) });
    s.mesh.position.set(cx, 5.6, z + (kind === 'in' ? -0.31 : 0.31)); s.mesh.rotation.y = kind === 'in' ? Math.PI : 0; grp.add(s.mesh);
    const back = new THREE.Mesh(s.mesh.geometry, s.mat); back.position.set(cx, 5.6, z + (kind === 'in' ? 0.31 : -0.31)); back.rotation.y = kind === 'in' ? 0 : Math.PI; grp.add(back);
    screens[kind] = s;
  }
  // gate screens show the plate read on gate events (vehicle modules emit these)
  const onGate = (kind) => (e = {}) => { const s = screens[kind]; s.state.plate = e.plate || null; s.state.greeting = e.optedIn ? `Welcome back${e.name ? ', ' + e.name : ''}!` : null; s.state.sub = e.lane ? `Suggested: ${e.lane}` : null; s.redraw(); clearTimeout(s.state.to); s.state.to = setTimeout(() => { s.state.plate = null; s.redraw(); }, 7000); };
  ctx.bus.on('gate:entry', onGate('in')); ctx.bus.on('gate:exit', onGate('out'));
  // PYLON price sign (faces the road both ways: ±X)
  {
    const { x, z, h } = PYLON, w = 2.8, d = 0.7;
    B.box(d, h, w, M.white, [x, h / 2, z]);
    B.box(d + 0.1, 0.4, w + 0.1, M.concrete, [x, 0.2, z]);
    B.box(d + 0.04, 0.25, w + 0.04, M.psoGreen, [x, h - 3.6, z]);
    const top = mkCanvas(512, 512), g = top.getContext('2d'); g.fillStyle = BRAND.psoBlue; g.fillRect(0, 0, 512, 512); drawLogo(g, 'roundel', 56, 40, 400, 400); g.fillStyle = '#fff'; g.font = `800 52px ${FONTS.latin}`; g.textAlign = 'center'; g.fillText('24 / 7', 256, 485);
    const tm = new THREE.MeshStandardMaterial({ map: canvasTexture(top), emissive: 0xffffff, emissiveMap: canvasTexture(top), emissiveIntensity: 0.3, roughness: 0.4 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, w - 0.2), tm); m.position.set(x + s * (d / 2 + 0.01), h - 1.75, z); m.rotation.y = s * Math.PI / 2; grp.add(m); }
    const ps = ctx.screens.create({ id: 'pylon-price', w: w - 0.2, h: 4.4, px: 384, hz: 0.5, emissive: 1.5, maxDist: 220, draw: (g, W, H) => drawPylon(g, W, H) });
    ps.mesh.position.set(x + d / 2 + 0.01, h - 6.3, z); ps.mesh.rotation.y = Math.PI / 2; grp.add(ps.mesh);
    const pb = new THREE.Mesh(ps.mesh.geometry, ps.mat); pb.position.set(x - d / 2 - 0.01, h - 6.3, z); pb.rotation.y = -Math.PI / 2; grp.add(pb);
    ctx.colliders.addBox(x - d / 2, z - w / 2, x + d / 2, z + w / 2, { y1: h, tag: 'pylon' });
    var pylonTop = tm;
  }
  B.flush(grp);
  // SITE LIGHTING: instanced poles + emissive heads around the perimeter
  const lamps = [];
  for (let x = SITE.x0 + 4; x <= SITE.x1 - 4; x += 16) if (!(x > GATES.in.x0 - 3 && x < GATES.in.x1 + 3) && !(x > GATES.out.x0 - 3 && x < GATES.out.x1 + 3)) lamps.push([x, -58.5]);
  for (let z = -48; z <= 36; z += 16) { lamps.push([SITE.x0 + 1.5, z]); lamps.push([SITE.x1 - 1.5, z]); }
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 8, 8); poleGeo.translate(0, 4, 0);
  const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.3); armGeo.translate(0.5, 7.9, 0);
  const headGeo = new THREE.BoxGeometry(0.7, 0.08, 0.28); headGeo.translate(0.95, 7.82, 0);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff1dc, emissiveIntensity: 0.0 });
  const mk = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, lamps.length); im.castShadow = true; grp.add(im); return im; };
  const poles = mk(poleGeo, M.gunmetal), arms = mk(armGeo, M.gunmetal), heads = mk(headGeo, headMat);
  const m4 = new THREE.Matrix4();
  lamps.forEach(([x, z], i) => {
    const yaw = x < SITE.x0 + 3 ? 0 : x > SITE.x1 - 3 ? Math.PI : Math.PI / 2;
    m4.makeRotationY(yaw).setPosition(x, 0, z); poles.setMatrixAt(i, m4); arms.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
    ctx.colliders.addCircle(x, z, 0.2, { y1: 8, tag: 'lamp' });
  });
  ctx.addSystem('gates:light', () => { const n = U.uNight.value; headMat.emissiveIntensity = n * 1.4; pylonTop.emissiveIntensity = 0.15 + n * 0.9; }, { hz: 4 });
  return { group: grp, screens, lamps };
}
