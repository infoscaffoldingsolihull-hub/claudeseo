// HUMANOID — shared character for NPCs and the player avatar.
// CONTRACT (other modules rely on it):
//   const h = createHumanoid(opts)   opts: { rng, height, build, skin, outfit:{top,bottom,accent,headwear}, gender:'m'|'f', hijab, beard, uniform }
//   h.root (Object3D at the feet, faces +Z local), h.update(dt), h.setAnim(name) with
//   name in 'idle'|'walk'|'run'|'sit'|'talk'|'phone'|'carry'|'wipe'|'nozzle'|'point'|'wave'|'drink'|'crouch'|'drive'|'ride'
//   h.speed (m/s, drives gait phase so feet do not skate), h.lookAt(worldVec3|null),
//   h.hand('L'|'R') -> Object3D to parent props to, h.dispose()
// This first version is a procedural, segment-based figure with a walk cycle
// whose stride is locked to speed. The people workstream replaces the body.
import * as THREE from 'three';

const SKINS = [0x8d5524, 0xa0673a, 0xc68642, 0xb07040, 0x7a4a2a, 0xd1a074, 0x5c3a21];
const geoCache = {};
const G = (k, f) => geoCache[k] || (geoCache[k] = f());

export function createHumanoid(opts = {}) {
  const rng = opts.rng || Math.random;
  const H = opts.height || (opts.gender === 'f' ? 1.6 : 1.72) * (0.95 + rng() * 0.1);
  const s = H / 1.72;
  const skin = new THREE.MeshStandardMaterial({ color: opts.skin ?? SKINS[Math.floor(rng() * SKINS.length)], roughness: 0.62 });
  const top = new THREE.MeshStandardMaterial({ color: opts.outfit?.top ?? new THREE.Color().setHSL(rng(), 0.35, 0.55), roughness: 0.85 });
  const bottom = new THREE.MeshStandardMaterial({ color: opts.outfit?.bottom ?? top.color.clone().offsetHSL(0, -0.05, -0.05), roughness: 0.85 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.7 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x141010, roughness: 0.75 });
  const root = new THREE.Group(); root.name = 'humanoid';
  const body = new THREE.Group(); root.add(body);
  const seg = (r1, r2, len, mat, k) => { const m = new THREE.Mesh(G(k + r1 + r2 + len, () => { const g = new THREE.CylinderGeometry(r1, r2, len, 10, 1); g.translate(0, -len / 2, 0); return g; }), mat); m.castShadow = true; return m; };
  // pelvis / torso
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95 * s; body.add(pelvis);
  const torso = new THREE.Mesh(G('torso', () => { const g = new THREE.CapsuleGeometry(0.17, 0.36, 4, 10); g.scale(1, 1, 0.62); return g; }), top);
  torso.position.y = 0.3 * s; torso.scale.setScalar(s * (opts.build || 1)); torso.castShadow = true; pelvis.add(torso);
  // kameez hem (long shirt) — a flared skirt piece that sways
  const hemLen = opts.kameez === false ? 0 : 0.42;
  let hem = null;
  if (hemLen) { hem = new THREE.Mesh(G('hem', () => { const g = new THREE.CylinderGeometry(0.19, 0.25, 0.42, 14, 1, true); g.translate(0, -0.21, 0); return g; }), top); hem.position.y = 0.08 * s; hem.scale.setScalar(s); hem.castShadow = true; pelvis.add(hem); top.side = THREE.DoubleSide; }
  const neck = new THREE.Group(); neck.position.y = 0.62 * s; pelvis.add(neck);
  const head = new THREE.Mesh(G('head', () => { const g = new THREE.SphereGeometry(0.105, 16, 12); g.scale(0.92, 1.12, 1); return g; }), skin);
  head.position.y = 0.14 * s; head.scale.setScalar(s); head.castShadow = true; neck.add(head);
  const hairM = new THREE.Mesh(G('hair', () => { const g = new THREE.SphereGeometry(0.11, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); g.scale(0.95, 1.1, 1.05); return g; }), hair);
  hairM.position.set(0, 0.016, -0.008); head.add(hairM);
  if (opts.hijab) { const hj = new THREE.Mesh(G('hijab', () => { const g = new THREE.SphereGeometry(0.125, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78); g.scale(1, 1.15, 1.08); return g; }), new THREE.MeshStandardMaterial({ color: opts.hijab, roughness: 0.9 })); hj.position.y = -0.005; hj.rotation.x = 0.25; head.add(hj); hj.castShadow = true; }
  if (opts.cap) { const cp = new THREE.Mesh(G('cap', () => new THREE.CylinderGeometry(0.11, 0.115, 0.06, 14)), new THREE.MeshStandardMaterial({ color: opts.cap, roughness: 0.7 })); cp.position.y = 0.085; head.add(cp); const brim = new THREE.Mesh(G('brim', () => new THREE.BoxGeometry(0.12, 0.01, 0.08)), cp.material); brim.position.set(0, 0.06, 0.1); head.add(brim); }
  if (opts.topi) { const tp = new THREE.Mesh(G('topi', () => new THREE.CylinderGeometry(0.105, 0.11, 0.08, 16)), new THREE.MeshStandardMaterial({ color: 0x8a1a1a, roughness: 0.6, metalness: 0.2 })); tp.position.y = 0.09; head.add(tp); }
  if (opts.beard) { const bd = new THREE.Mesh(G('beard', () => { const g = new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.45); return g; }), hair); bd.position.set(0, -0.03, 0.025); head.add(bd); }
  // eyes (tiny dark spheres for a readable face direction)
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
  for (const x of [-0.035, 0.035]) { const e = new THREE.Mesh(G('eye', () => new THREE.SphereGeometry(0.012, 8, 6)), eyeM); e.position.set(x, 0.015, 0.095); head.add(e); }
  // arms
  const mkArm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.2 * s, 0.52 * s, 0); pelvis.add(sh);
    const upper = seg(0.048 * s, 0.042 * s, 0.3 * s, top, 'ua'); sh.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -0.3 * s; sh.add(elbow);
    const fore = seg(0.04 * s, 0.032 * s, 0.27 * s, skin, 'fa'); elbow.add(fore);
    const hand = new THREE.Group(); hand.position.y = -0.29 * s; elbow.add(hand);
    const hm = new THREE.Mesh(G('hand', () => { const g = new THREE.BoxGeometry(0.06, 0.09, 0.03); g.translate(0, -0.03, 0); return g; }), skin); hand.add(hm);
    return { sh, elbow, hand };
  };
  const armL = mkArm(1), armR = mkArm(-1);
  const mkLeg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.095 * s, 0, 0); pelvis.add(hip);
    const thigh = seg(0.07 * s, 0.055 * s, 0.45 * s, bottom, 'th'); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.45 * s; hip.add(knee);
    const shin = seg(0.05 * s, 0.04 * s, 0.43 * s, bottom, 'sh'); knee.add(shin);
    const foot = new THREE.Mesh(G('foot', () => { const g = new THREE.BoxGeometry(0.09, 0.07, 0.25); g.translate(0, -0.035, 0.05); return g; }), shoe);
    foot.position.y = -0.44 * s; knee.add(foot); foot.castShadow = true;
    return { hip, knee, foot };
  };
  const legL = mkLeg(1), legR = mkLeg(-1);
  // optional hi-vis vest for staff
  if (opts.vest) { const v = new THREE.Mesh(G('vest', () => { const g = new THREE.CapsuleGeometry(0.178, 0.3, 4, 10); g.scale(1, 1, 0.66); return g; }), new THREE.MeshStandardMaterial({ color: opts.vest, roughness: 0.6, emissive: opts.vest, emissiveIntensity: 0.05 })); v.position.y = 0.33 * s; v.scale.setScalar(s * 1.02); pelvis.add(v); }

  let anim = 'idle', phase = rng() * 10, t = rng() * 10, look = null, blend = 0;
  const h = {
    root, height: H, speed: 0,
    setAnim(a) { anim = a; },
    get anim() { return anim; },
    lookAt(v) { look = v; },
    hand: (side) => (side === 'L' ? armL.hand : armR.hand),
    head,
    update(dt) {
      t += dt;
      const stride = 0.72 * s; // metres per half cycle
      const moving = anim === 'walk' || anim === 'run';
      if (moving) phase += (h.speed / (stride * 2)) * Math.PI * 2 * dt; // stride locked to speed: no foot-skate
      blend += ((moving ? 1 : 0) - blend) * Math.min(1, dt * 8);
      const sw = Math.sin(phase), amp = (anim === 'run' ? 0.85 : 0.5) * blend;
      legL.hip.rotation.x = sw * amp; legR.hip.rotation.x = -sw * amp;
      legL.knee.rotation.x = Math.max(0, -Math.cos(phase)) * amp * 1.4; legR.knee.rotation.x = Math.max(0, Math.cos(phase)) * amp * 1.4;
      pelvis.position.y = 0.95 * s + Math.abs(Math.cos(phase)) * 0.03 * blend - (anim === 'sit' ? 0.45 * s : anim === 'crouch' ? 0.3 * s : 0);
      const breath = Math.sin(t * 1.6) * 0.012;
      torso.scale.y = s * (opts.build || 1) * (1 + breath);
      // arms by animation
      let la = -sw * amp * 0.8, ra = sw * amp * 0.8, le = 0.15 + blend * 0.25, re = 0.15 + blend * 0.25, laz = 0.08, raz = -0.08;
      const wav = Math.sin(t * 6);
      switch (anim) {
        case 'phone': ra = -1.1; re = 1.9; raz = -0.2; break;
        case 'talk': ra = -0.3 + Math.sin(t * 2.3) * 0.25; re = 0.9 + Math.sin(t * 3.1) * 0.3; la = -0.15 + Math.sin(t * 1.7) * 0.15; le = 0.5; break;
        case 'carry': la = -0.4; le = 1.2; ra = -0.4; re = 1.2; break;
        case 'wipe': ra = -1.4 + Math.sin(t * 5) * 0.25; re = 0.6; raz = -0.3 + Math.sin(t * 5) * 0.35; break;
        case 'nozzle': ra = -0.9; re = 0.7; raz = -0.25; la = -0.3; le = 0.5; break;
        case 'point': ra = -1.45; re = 0.05; break;
        case 'wave': ra = -2.7; re = 0.4 + wav * 0.3; raz = -0.3; break;
        case 'drink': ra = -1.0 + Math.max(0, Math.sin(t * 0.8)) * 0.6; re = 2.0; break;
        case 'sit': legL.hip.rotation.x = legR.hip.rotation.x = -1.45; legL.knee.rotation.x = legR.knee.rotation.x = 1.45; la = -0.4; ra = -0.4; le = re = 0.8; break;
        case 'drive': legL.hip.rotation.x = legR.hip.rotation.x = -1.3; legL.knee.rotation.x = legR.knee.rotation.x = 1.1; la = ra = -1.0; le = re = 0.5; break;
        case 'ride': legL.hip.rotation.x = legR.hip.rotation.x = -1.0; legL.hip.rotation.z = 0.35; legR.hip.rotation.z = -0.35; legL.knee.rotation.x = legR.knee.rotation.x = 1.2; la = ra = -0.9; le = re = 0.4; break;
        case 'crouch': legL.hip.rotation.x = legR.hip.rotation.x = -1.0; legL.knee.rotation.x = legR.knee.rotation.x = 1.6; break;
        default: break;
      }
      if (anim !== 'ride') { legL.hip.rotation.z = 0; legR.hip.rotation.z = 0; }
      armL.sh.rotation.x = la; armR.sh.rotation.x = ra; armL.elbow.rotation.x = -le; armR.elbow.rotation.x = -re;
      armL.sh.rotation.z = laz; armR.sh.rotation.z = raz;
      if (hem) hem.rotation.x = -blend * 0.12 * (anim === 'run' ? 1.6 : 1) + Math.sin(t * 2.1) * 0.02;
      // head look-at (yaw only, clamped)
      if (look) {
        const p = new THREE.Vector3(); root.getWorldPosition(p);
        const ang = Math.atan2(look.x - p.x, look.z - p.z) - root.rotation.y;
        const a = Math.atan2(Math.sin(ang), Math.cos(ang));
        neck.rotation.y += (Math.max(-1, Math.min(1, a)) - neck.rotation.y) * Math.min(1, dt * 4);
      } else neck.rotation.y *= 1 - Math.min(1, dt * 3);
    },
    dispose() { [skin, top, bottom, shoe, hair, eyeM].forEach((m) => m.dispose()); },
  };
  return h;
}
