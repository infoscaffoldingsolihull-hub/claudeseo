// CHARGER KIT (owner C6): PSO "Electro" DC units, AC posts and e-scooty docks,
// with one merged dynamic mesh for every cable (rope sag, plug-in animation),
// instanced plug heads and instanced status light bars. Live per-charger
// session screens are ctx.screens canvases drawn from src/sim/charging.js.
import * as THREE from 'three';
import { T, boxG, rboxG, cylG, rodBetween } from './kit.js';
import { text, ur, rrect, icon, qrPattern, simTag } from './kit.js';
import { drawLogo } from '../../ui/brandassets.js';
import { sessionCard, minutesLeft, curve, TIME_SCALE } from '../../sim/charging.js';
import { BRAND } from '../../engine/materials.js';

const STATUS_COL = {
  free: new THREE.Color(0x22e06b), charging: new THREE.Color(0x3aa0ff), reserved: new THREE.Color(0xff5c9a),
  complete: new THREE.Color(0xb8ffd0), off: new THREE.Color(0x202020),
};

/** Draw the static "Electro" header (green field, roundel, wordmark with keyline, bolt disc). */
export function drawElectro(g, W, H, accent = null) {
  g.fillStyle = '#1FA84E'; g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.16)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (accent) { g.fillStyle = accent; g.fillRect(0, H - H * 0.12, W, H * 0.12); }
  drawLogo(g, 'roundel', H * 0.08, H * 0.1, H * 0.8, H * 0.8);
  g.save(); g.translate(H * 1.0, H * 0.64);
  g.font = `italic 900 ${H * 0.42}px Inter, Arial, sans-serif`; const mw = W - H * 1.85; g.textAlign = 'left'; g.lineJoin = 'round';
  g.lineWidth = H * 0.06; g.strokeStyle = '#fff'; g.strokeText('Electro', 0, 0, mw); g.fillStyle = '#1B4FA0'; g.fillText('Electro', 0, 0, mw);
  g.restore();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W - H * 0.42, H * 0.46, H * 0.28, 0, 7); g.fill();
  icon(g, 'bolt', W - H * 0.42, H * 0.46, H * 0.42, '#1B4FA0');
}

/** The live session screen of one charger. */
export function drawChargerScreen(g, W, H, t, ch, opts = {}) {
  const pink = opts.pink;
  const accent = pink ? BRAND.shaheenPink : '#1FA84E';
  g.fillStyle = '#07130C'; if (pink) g.fillStyle = '#1a0b14'; g.fillRect(0, 0, W, H);
  g.fillStyle = accent; g.fillRect(0, 0, W, H * 0.11);
  icon(g, 'bolt', H * 0.06, H * 0.055, H * 0.08, BRAND.psoYellow);
  text(g, `${ch.title} · ${ch.label}`, H * 0.11, H * 0.058, { size: H * 0.05, align: 'left', weight: 800, maxW: W - H * 0.14 });
  const s = ch.session; const st = ch.state;
  const u = H / 100;
  if (st === 'charging' || st === 'complete') {
    const c = sessionCard(s, ch.kind === 'scooter' ? 'scooter' : 'car');
    // SoC ring
    const cx = W * 0.3, cy = H * 0.36, r = Math.min(W * 0.22, H * 0.17);
    g.lineWidth = r * 0.22; g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.strokeStyle = st === 'complete' ? '#7dffb0' : accent; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.soc); g.stroke();
    text(g, `${c.pct}%`, cx, cy, { size: r * 0.62, weight: 800 });
    text(g, 'battery', cx, cy + r * 0.48, { size: r * 0.22, weight: 600, color: 'rgba(255,255,255,.7)' });
    const rx = W * 0.58;
    const rows = [['Power', `${c.kw.toFixed(1)} kW`], ['Energy', `${c.kwh.toFixed(2)} kWh`], ['Cost', `PKR ${c.cost.toLocaleString('en-PK')}`], ['Time left', st === 'complete' ? 'done' : `${c.minutes} min`]];
    rows.forEach(([k, v], i) => {
      const y = H * 0.2 + i * H * 0.085;
      text(g, k, rx, y, { size: u * 3.6, weight: 600, align: 'left', color: 'rgba(255,255,255,.65)' });
      text(g, v, W - u * 2.5, y, { size: u * 4.4, weight: 800, align: 'right' });
    });
    // curve sparkline: power vs SoC with the current point
    const gx = u * 3, gy = H * 0.58, gw = W - u * 6, gh = H * 0.17;
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.strokeRect(gx, gy, gw, gh);
    g.beginPath(); for (let i = 0; i <= 40; i++) { const so = i / 40; const y = gy + gh - curve(so) * gh * 0.9; if (i) g.lineTo(gx + so * gw, y); else g.moveTo(gx, y); }
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.stroke();
    g.setLineDash([4, 4]); g.beginPath(); g.moveTo(gx + 0.8 * gw, gy); g.lineTo(gx + 0.8 * gw, gy + gh); g.strokeStyle = 'rgba(255,213,32,.6)'; g.stroke(); g.setLineDash([]);
    text(g, 'fast to 80 %', gx + 0.4 * gw, gy + u * 2.4, { size: u * 2.6, weight: 600, color: 'rgba(255,255,255,.6)' });
    text(g, 'taper', gx + 0.9 * gw, gy + u * 2.4, { size: u * 2.6, weight: 600, color: 'rgba(255,213,32,.8)' });
    g.fillStyle = accent; g.beginPath(); g.arc(gx + s.soc * gw, gy + gh - curve(s.soc) * gh * 0.9, u * 1.3, 0, 7); g.fill();
    const msg = st === 'complete' ? `Charge complete at ${c.pct}% — thank you` : `Charging to ${Math.round(s.target * 100)}% · ${s.charger.connector}`;
    text(g, msg, W / 2, H * 0.8, { size: u * 3.6, weight: 700, color: st === 'complete' ? '#7dffb0' : '#fff', maxW: W - u * 4 });
    text(g, `Tariff PKR ${s.charger.tariff}/kWh · ${ch.plate || 'Guest'}`, W / 2, H * 0.86, { size: u * 3, weight: 600, color: 'rgba(255,255,255,.65)', maxW: W - u * 4 });
  } else if (st === 'reserved') {
    text(g, 'RESERVED', W / 2, H * 0.32, { size: u * 9, weight: 800, color: '#ff8ab4' });
    text(g, 'for a PSO app booking', W / 2, H * 0.42, { size: u * 4, weight: 600 });
    text(g, ch.reservedFor || 'App user', W / 2, H * 0.5, { size: u * 4, weight: 700, color: 'rgba(255,255,255,.7)' });
    icon(g, 'car', W / 2, H * 0.66, u * 16, 'rgba(255,255,255,.4)');
  } else {
    text(g, 'AVAILABLE', W / 2, H * 0.2, { size: u * 7.5, weight: 800, color: '#7dffb0' });
    ur(g, 'دستیاب', W / 2, H * 0.29, { size: u * 5, color: 'rgba(255,255,255,.8)' });
    text(g, `${ch.kw} kW · ${ch.connector}`, W / 2, H * 0.37, { size: u * 4.2, weight: 700 });
    qrPattern(g, W / 2 - H * 0.12, H * 0.43, H * 0.24, ch.qrRng || (() => 0.6));
    text(g, 'Scan or tap: Fuelink · DIGICASH · Raast QR', W / 2, H * 0.76, { size: u * 3.2, weight: 600, maxW: W - u * 4 });
    text(g, `Tariff PKR ${ch.tariff}/kWh`, W / 2, H * 0.83, { size: u * 3.6, weight: 800, color: BRAND.psoYellow });
  }
  simTag(g, W, H, `time ×${TIME_SCALE}`);
}

/**
 * createChargerKit(ctx, { B, M, group, name, pink })
 *   addDC({x,z,yaw,label}) / addAC({...}) / addDock({...}) -> charger record
 *   finish() builds cables, plug heads and status lights.  setPlug(rec, targetVec3|null) animates the plug.
 */
export function createChargerKit(ctx, { B, M, group, name = 'chargers', pink = false, atlasRegion = null, atlasMat = null, accentMat = null }) {
  const THREEv = THREE;
  const list = [];
  const P = new THREEv.Vector3();
  const accent = accentMat || M.psoGreen;
  const local = (rec, lx, ly, lz) => { const c = Math.cos(rec.yaw), s = Math.sin(rec.yaw); return new THREEv.Vector3(rec.x + lx * c + lz * s, ly, rec.z - lx * s + lz * c); };
  const at = (rec, geo, mat, lx, ly, lz, ry = 0, rx = 0, rz = 0) => { const w = local(rec, lx, ly, lz); B.add(geo, mat, T(w.x, w.y, w.z, rec.yaw + ry, rx, rz)); };
  const redStop = M.red;

  function screenFor(rec, w, h, px, lx, ly, lz) {
    const sc = ctx.screens.create({ id: `${name}-${rec.id}`, w, h, px, hz: Math.min(4, ctx.tier.screensHz || 3), emissive: 1.25, maxDist: 45,
      draw: (g, W, H, t) => drawChargerScreen(g, W, H, t, rec, { pink }) });
    const wp = local(rec, lx, ly, lz); sc.mesh.position.copy(wp); sc.mesh.rotation.y = rec.yaw; group.add(sc.mesh);
    rec.screen = sc; return sc;
  }
  const base = (o, kind, extra) => ({ id: o.id, kind, x: o.x, z: o.z, yaw: o.yaw || 0, title: o.title || 'Electro', label: o.label || o.id, kw: o.kw, connector: o.connector, tariff: o.tariff,
    state: 'free', session: null, plate: null, plugT: 0, plugTarget: null, plugGoal: 0, qrRng: o.rng, ...extra });

  const api = {
    list,
    /** Electro DC unit. Local +Z faces the car. */
    addDC(o) {
      const rec = base(o, 'dc', {});
      // plinth
      at(rec, boxG(1.5, 0.18, 0.95), M.concrete, 0, 0.09, -0.05);
      at(rec, boxG(1.56, 0.03, 1.01), M.steel, 0, 0.195, -0.05);
      // cabinet + fin + header
      at(rec, rboxG(0.8, 1.86, 0.44, 0.06), M.darkPanel, 0.08, 0.21 + 0.93, 0);
      at(rec, rboxG(0.22, 2.42, 0.5, 0.05), accent, -0.42, 0.21 + 1.21, 0);
      at(rec, rboxG(1.08, 0.38, 0.54, 0.05), accent, -0.03, 2.62, 0);
      if (pink) at(rec, boxG(1.1, 0.04, 0.56), M.gold, -0.03, 2.43, 0);
      // header signs (atlas) front and back
      if (atlasRegion) { at(rec, atlasRegion.quad(1.0, 0.33), atlasMat, -0.03, 2.62, 0.273); at(rec, atlasRegion.quad(1.0, 0.33), atlasMat, -0.03, 2.62, -0.273, Math.PI); }
      // bezel round the screen
      at(rec, rboxG(0.56, 0.72, 0.03, 0.03), M.black, 0.1, 1.48, 0.225);
      // emergency stop + card pad + vents
      at(rec, cylG(0.045, 0.05, 0.05, 16), redStop, 0.32, 0.98, 0.24, 0, Math.PI / 2);
      at(rec, cylG(0.06, 0.06, 0.02, 16), M.psoYellow, 0.32, 0.98, 0.222, 0, Math.PI / 2);
      at(rec, rboxG(0.2, 0.14, 0.02, 0.02), M.black, -0.08, 0.98, 0.232);
      for (let i = 0; i < 5; i++) at(rec, boxG(0.5, 0.012, 0.01), M.black, 0.08, 0.36 + i * 0.05, 0.226);
      // holster on the right flank
      at(rec, rboxG(0.12, 0.2, 0.16, 0.03), M.black, 0.52, 1.2, 0.08);
      // cable-management retractor arm (gunmetal boom with a pulley)
      const a0 = local(rec, 0.32, 2.08, 0.0), a1 = local(rec, 0.32, 2.5, 0.35), a2 = local(rec, 0.32, 2.46, 1.0);
      B.add(rodBetween([a0.x, a0.y, a0.z], [a1.x, a1.y, a1.z], 0.035), M.gunmetal);
      B.add(rodBetween([a1.x, a1.y, a1.z], [a2.x, a2.y, a2.z], 0.03), M.gunmetal);
      at(rec, cylG(0.07, 0.07, 0.04, 16), M.steel, 0.32, 2.42, 1.0, 0, 0, Math.PI / 2);
      screenFor(rec, 0.46, 0.62, 256, 0.1, 1.48, 0.243);
      rec.anchor = local(rec, 0.32, 2.36, 1.0);
      rec.rest = local(rec, 0.52, 1.18, 0.2); rec.restDir = new THREEv.Vector3(0, -1, 0);
      rec.sag = 0.35;
      rec.status = { lx: -0.42, ly: 1.4, lz: 0.255, sx: 0.05, sy: 1.5, sz: 0.012 };
      rec.colliderR = 0.75;
      list.push(rec); return rec;
    },
    /** AC post (Type 2), slim. */
    addAC(o) {
      const rec = base(o, 'ac', {});
      at(rec, cylG(0.22, 0.24, 0.06, 20), M.steel, 0, 0.03, 0);
      at(rec, rboxG(0.3, 1.5, 0.22, 0.06), M.white, 0, 0.06 + 0.75, 0);
      at(rec, rboxG(0.32, 0.12, 0.24, 0.05), accent, 0, 1.6, 0);
      at(rec, rboxG(0.26, 0.34, 0.02, 0.02), M.black, 0, 1.22, 0.112);
      at(rec, cylG(0.05, 0.05, 0.04, 16), M.black, 0, 0.92, 0.12, 0, Math.PI / 2);
      at(rec, boxG(0.05, 0.16, 0.06), M.black, 0.17, 0.78, 0.04); // cable hook
      screenFor(rec, 0.22, 0.3, 160, 0, 1.22, 0.123);
      rec.anchor = local(rec, 0, 0.92, 0.15);
      rec.rest = local(rec, 0.2, 0.86, 0.06); rec.restDir = new THREEv.Vector3(0, -1, 0);
      rec.sag = 0.55;
      rec.status = { lx: 0, ly: 1.52, lz: 0.112, sx: 0.24, sy: 0.025, sz: 0.012 };
      rec.colliderR = 0.3;
      list.push(rec); return rec;
    },
    /** E-scooty dock post (short) with a coiled lead. */
    addDock(o) {
      const rec = base(o, 'scooter', { title: 'E-scooty' });
      at(rec, cylG(0.14, 0.16, 0.05, 16), M.steel, 0, 0.025, 0);
      at(rec, rboxG(0.2, 1.0, 0.16, 0.05), M.white, 0, 0.55, 0);
      at(rec, rboxG(0.22, 0.08, 0.18, 0.03), accent, 0, 1.08, 0);
      at(rec, rboxG(0.18, 0.24, 0.02, 0.02), M.black, 0, 0.82, 0.082);
      screenFor(rec, 0.15, 0.2, 128, 0, 0.82, 0.093);
      rec.anchor = local(rec, 0, 0.6, 0.1);
      rec.rest = local(rec, 0.12, 0.55, 0.06); rec.restDir = new THREEv.Vector3(0, -1, 0);
      rec.sag = 0.3;
      rec.status = { lx: 0, ly: 1.02, lz: 0.082, sx: 0.16, sy: 0.02, sz: 0.01 };
      rec.colliderR = 0.22;
      list.push(rec); return rec;
    },
    finish() {
      // ---- cables: one dynamic tube mesh for all
      const SEG = 22, RAD = 6, per = (SEG + 1) * (RAD + 1);
      const n = list.length;
      const pos = new Float32Array(n * per * 3), nor = new Float32Array(n * per * 3), uv = new Float32Array(n * per * 2);
      const idx = [];
      for (let c = 0; c < n; c++) for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
        const a = c * per + i * (RAD + 1) + j, b = a + RAD + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      for (let c = 0; c < n; c++) for (let i = 0; i <= SEG; i++) for (let j = 0; j <= RAD; j++) { const k = (c * per + i * (RAD + 1) + j) * 2; uv[k] = j / RAD; uv[k + 1] = i / SEG * 3; }
      const cg = new THREEv.BufferGeometry();
      cg.setAttribute('position', new THREEv.BufferAttribute(pos, 3).setUsage(THREEv.DynamicDrawUsage));
      cg.setAttribute('normal', new THREEv.BufferAttribute(nor, 3).setUsage(THREEv.DynamicDrawUsage));
      cg.setAttribute('uv', new THREEv.BufferAttribute(uv, 2));
      cg.setIndex(idx);
      const cableMat = M.hose; const cables = new THREEv.Mesh(cg, cableMat); cables.name = `${name}:cables`; cables.castShadow = true; cables.frustumCulled = false;
      group.add(cables);
      // ---- plug heads (instanced)
      const ph = new THREEv.BoxGeometry(0.07, 0.07, 0.18); ph.translate(0, 0, -0.09);
      const plugs = new THREEv.InstancedMesh(ph, M.black, n); plugs.name = `${name}:plugs`; plugs.castShadow = true; group.add(plugs);
      // ---- status bars (instanced, basic material + instance colour)
      const sb = new THREEv.BoxGeometry(1, 1, 1);
      const sMat = new THREEv.MeshBasicMaterial({ color: 0xffffff }); sMat.name = `${name}-status`;
      const bars = new THREEv.InstancedMesh(sb, sMat, n); bars.name = `${name}:status`; group.add(bars);
      list.forEach((rec, i) => {
        const s = rec.status; const w = local(rec, s.lx, s.ly, s.lz);
        bars.setMatrixAt(i, T(w.x, w.y, w.z, rec.yaw, 0, 0, s.sx, s.sy, s.sz)); bars.setColorAt(i, STATUS_COL.free);
        rec.i = i; rec.dirty = true;
      });
      bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
      const A = new THREEv.Vector3(), Bv = new THREEv.Vector3(), C1 = new THREEv.Vector3(), C2 = new THREEv.Vector3(), Pt = new THREEv.Vector3(), Tn = new THREEv.Vector3(), Nn = new THREEv.Vector3(), Bn = new THREEv.Vector3(), UP = new THREEv.Vector3(0, 1, 0);
      const pts = Array.from({ length: SEG + 1 }, () => new THREEv.Vector3());
      const m4 = new THREEv.Matrix4(), q = new THREEv.Quaternion(), one = new THREEv.Vector3(1, 1, 1), fwd = new THREEv.Vector3(0, 0, 1), dir = new THREEv.Vector3();
      const plugPos = new THREEv.Vector3();
      function bez(t, out) { const u = 1 - t; return out.set(0, 0, 0).addScaledVector(A, u * u * u).addScaledVector(C1, 3 * u * u * t).addScaledVector(C2, 3 * u * t * t).addScaledVector(Bv, t * t * t); }
      function rebuild(rec) {
        // plug position: rest (holster) -> target, lifted on the way
        const e = rec.plugT * rec.plugT * (3 - 2 * rec.plugT);
        if (rec.plugTarget) { plugPos.copy(rec.rest).lerp(rec.plugTarget, e); plugPos.y += Math.sin(e * Math.PI) * 0.35; dir.copy(rec.plugDir || rec.restDir).lerp(rec.restDir, 1 - e).normalize(); }
        else { plugPos.copy(rec.rest); dir.copy(rec.restDir); }
        A.copy(rec.anchor); Bv.copy(plugPos).addScaledVector(dir, -0.18);
        const span = A.distanceTo(Bv);
        C1.copy(A).lerp(Bv, 0.3); C1.y -= rec.sag + span * 0.25; if (rec.kind === 'dc') C1.y = Math.min(C1.y, A.y - 0.6);
        C2.copy(Bv).addScaledVector(dir, -0.35); C2.y -= rec.sag * 0.6;
        for (let i = 0; i <= SEG; i++) { bez(i / SEG, pts[i]); if (pts[i].y < 0.04) pts[i].y = 0.04; }
        const r = rec.kind === 'dc' ? 0.028 : 0.018;
        const base = rec.i * per;
        for (let i = 0; i <= SEG; i++) {
          const p = pts[i]; Tn.copy(pts[Math.min(SEG, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
          Nn.crossVectors(Tn, UP); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0); Nn.normalize(); Bn.crossVectors(Nn, Tn).normalize();
          for (let j = 0; j <= RAD; j++) {
            const a = j / RAD * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
            const k = (base + i * (RAD + 1) + j) * 3;
            const nx = Nn.x * ca + Bn.x * sa, ny = Nn.y * ca + Bn.y * sa, nz = Nn.z * ca + Bn.z * sa;
            pos[k] = p.x + nx * r; pos[k + 1] = p.y + ny * r; pos[k + 2] = p.z + nz * r;
            nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
          }
        }
        q.setFromUnitVectors(fwd, dir); m4.compose(plugPos, q, one); plugs.setMatrixAt(rec.i, m4);
        rec.dirty = false;
      }
      for (const rec of list) rebuild(rec);
      cg.attributes.position.needsUpdate = true; cg.attributes.normal.needsUpdate = true; cg.computeBoundingSphere();
      plugs.instanceMatrix.needsUpdate = true;
      const col = new THREEv.Color();
      api.update = (dt, t) => {
        let any = false;
        for (const rec of list) {
          if (rec.plugT !== rec.plugGoal) {
            rec.plugT += Math.sign(rec.plugGoal - rec.plugT) * dt * 0.9; rec.plugT = Math.max(0, Math.min(1, rec.plugT));
            if (Math.abs(rec.plugT - rec.plugGoal) < 0.01) rec.plugT = rec.plugGoal;
            if (rec.plugT === 0 && rec.plugGoal === 0) rec.plugTarget = null;
            rec.dirty = true;
          }
          if (rec.dirty) { rebuild(rec); any = true; }
          const c = STATUS_COL[rec.state] || STATUS_COL.free;
          const k = rec.state === 'charging' ? 0.55 + 0.45 * Math.sin(t * 2.2 + rec.i) : 1; // slow breathing, never a flash
          col.copy(c).multiplyScalar(k * 1.6); bars.setColorAt(rec.i, col);
        }
        bars.instanceColor.needsUpdate = true;
        if (any) { cg.attributes.position.needsUpdate = true; cg.attributes.normal.needsUpdate = true; plugs.instanceMatrix.needsUpdate = true; }
      };
      api.meshes = { cables, plugs, bars };
      api.dispose = () => { cg.dispose(); ph.dispose(); sb.dispose(); sMat.dispose(); for (const r of list) r.screen?.dispose(); };
    },
    /** Animate the plug out to a world point (car port) or back to the holster (null). dir: insertion direction. */
    setPlug(rec, target, dir) {
      if (target) { rec.plugTarget = target.clone(); rec.plugDir = (dir || new THREEv.Vector3(0, 0, -1)).clone().normalize(); rec.plugGoal = 1; }
      else rec.plugGoal = 0;
    },
    minutesLeft: (rec) => (rec.session ? minutesLeft(rec.session) : 0),
  };
  return api;
}
