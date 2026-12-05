// QR OFFER PANELS at the pump (WS8.5; QR discounts wanted by 35.4 %, capstone §4.12).
// Scanning: press E at the panel, or hold the phone open and aim at it for 0.8 s.
import * as THREE from 'three';
import { QR_PANELS, KERB_H } from '../site/plan.js';
import { materials } from '../engine/materials.js';
import { mkCanvas, FONTS } from '../engine/textures.js';
import { drawLogo } from '../ui/brandassets.js';
import { encodeQR, drawQR } from './qr.js';

export function installOffers(ctx, app) {
  const M = materials();
  const panels = [];
  const geoPost = new THREE.BoxGeometry(0.08, 1.2, 0.08), geoBack = new THREE.BoxGeometry(0.5, 0.72, 0.05);
  QR_PANELS.forEach((p, i) => {
    const c = mkCanvas(400, 576), g = c.getContext('2d');
    g.fillStyle = '#12509E'; g.fillRect(0, 0, 400, 576); g.fillStyle = '#00A65A'; g.fillRect(0, 96, 400, 8);
    drawLogo(g, 'roundel', 14, 12, 76, 76);
    g.fillStyle = '#fff'; g.font = `800 36px ${FONTS.latin}`; g.textBaseline = 'middle'; g.fillText('Scan for', 104, 34); g.fillStyle = '#FFD520'; g.fillText("today's offer", 104, 72);
    drawQR(g, encodeQR(`PSO-OFFER-SIM:${p.id}`), 70, 122, 260);
    g.fillStyle = '#fff'; g.font = `700 26px ${FONTS.latin}`; g.textAlign = 'center'; g.fillText('Fuel + Carient · Chai · Raast', 200, 418);
    g.font = `500 21px ${FONTS.latin}`; g.fillStyle = '#cfe1f4'; g.fillText('Open the PSO app (P) and aim, or press E', 200, 456);
    g.font = `600 30px ${FONTS.naskh}`; g.direction = 'rtl'; g.fillStyle = '#d8ffe9'; g.fillText('آفر کے لیے اسکین کریں', 200, 500); g.direction = 'ltr';
    g.font = `500 16px ${FONTS.latin}`; g.fillStyle = '#9fb0c4'; g.fillText(`Island ${p.island} · SIMULATED offers`, 200, 548);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.6624), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.5 }));
    const grp = new THREE.Group(); grp.position.set(p.x, KERB_H, p.z); grp.rotation.y = p.yaw;
    const post = new THREE.Mesh(geoPost, M.gunmetal); post.position.y = 0.6; const back = new THREE.Mesh(geoBack, M.darkPanel); back.position.set(0, 1.25, -0.03);
    face.position.set(0, 1.25, 0.0); face.name = `qr-panel:${p.id}`;
    const face2 = face.clone(); face2.rotation.y = Math.PI; face2.position.z = -0.06;
    grp.add(post, back, face, face2); ctx.scene.add(grp);
    const pos = new THREE.Vector3(p.x, KERB_H + 1.25, p.z);
    panels.push({ ...p, i, face, face2, pos });
    ctx.addInteractable({ id: 'qr-' + p.id, pos: { x: pos.x, y: pos.y, z: pos.z }, r: 3, modes: ['foot', 'vehicle'], label: 'Scan QR offer', use: () => scan(p.id) });
    if (i === 1) ctx.addInsight?.('qr-offer', { x: p.x, y: KERB_H + 2.1, z: p.z });
  });
  function scan(id) {
    const p = panels.find((x) => x.id === id); if (!p) return null;
    const offer = app.loyalty.offerForScan(app.playerProfile(), p.i);
    ctx.bus.emit('qr:scan', { panel: id, offer: offer?.id || null });
    if (!offer) { ctx.toast('All of today’s QR offers are already redeemed — see Rewards in the PSO app.', '', 4); return null; }
    app.lastScanOffer = offer;
    app.phone.showOffer(offer.id);
    ctx.caption?.(`Offer unlocked: ${offer.title}`, 'PSO app');
    return offer;
  }
  // aim-and-hold with the phone open
  const ray = new THREE.Raycaster(); const centre = new THREE.Vector2(0, 0); let aimT = 0, aimId = null, cool = 0;
  ctx.addSystem('qr-aim', (dt) => {
    cool -= dt;
    if (!app.phone.isOpen() || cool > 0) { aimT = 0; return; }
    ray.setFromCamera(centre, ctx.camera); ray.far = 4;
    const h = ray.intersectObjects(panels.flatMap((p) => [p.face, p.face2]), false)[0];
    const id = h ? panels.find((p) => p.face === h.object || p.face2 === h.object).id : null;
    if (id && id === aimId) { aimT += dt; if (aimT > 0.8) { scan(id); aimT = 0; cool = 6; } } else { aimId = id; aimT = 0; }
  }, { hz: 10 });
  return {
    panels, scan,
    nearest(r = 3) { let best = null, bd = r; const pp = ctx.playerPos; for (const p of panels) { const d = Math.hypot(p.x - pp.x, p.z - pp.z); if (d < bd) { bd = d; best = p; } } return best; },
    pickables: () => panels.flatMap((p) => [p.face, p.face2]),
    panelOf: (obj) => panels.find((p) => p.face === obj || p.face2 === obj),
  };
}
