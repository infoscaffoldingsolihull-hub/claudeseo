// PLAYER — walking avatar with four views (R18): POV, POV with full body,
// third-person behind, over-the-shoulder. Vehicles and the drone plug in via
// ctx.services.vehicles / ctx.services.drone and take over the camera.
import * as THREE from 'three';
import { createHumanoid } from '../people/humanoid.js';
import { GATES, ZONES } from '../site/plan.js';

/** Where a visitor starts on foot: on the frontage just east of the IN gate, facing the canopy (south-west). */
export const SPAWN = { x: GATES.in.x1 + 2, z: ZONES.frontage.z0 + 2, yaw: Math.PI * 0.75 };

export const VIEWS = ['pov', 'povBody', 'third', 'shoulder'];
export const VIEW_NAMES = { pov: 'First person', povBody: 'First person + body', third: 'Third person', shoulder: 'Over the shoulder' };

export function installPlayer(ctx, input) {
  const { camera, scene } = ctx;
  const p = {
    pos: new THREE.Vector3(SPAWN.x, 0, SPAWN.z), yaw: SPAWN.yaw, spawn: SPAWN, pitch: -0.05, vy: 0, onGround: true, crouch: false, view: 'third',
    mode: 'foot', speed: 0, bobT: 0, armLen: 3.4, enabled: true,
    avatar: createHumanoid({ rng: ctx.rng('player'), outfit: { top: 0x2f6aa8, bottom: 0x2a2f38 }, kameez: false, cap: null }),
  };
  p.avatar.root.name = 'player-avatar';
  scene.add(p.avatar.root);
  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3();
  const WALK = 2.0, RUN = 5.2, EYE = 1.62, R = 0.32;

  function camRayClear(from, to) {
    // shorten the spring arm if it passes through a collider footprint
    const steps = 12; let last = 1;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps; const x = from.x + (to.x - from.x) * k, z = from.z + (to.z - from.z) * k, y = from.y + (to.y - from.y) * k;
      for (const b of ctx.colliders.boxes) if (x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2 && y > b.y0 && y < b.y1 + 0.3) return Math.max(0.15, (i - 1) / steps);
      last = k;
    }
    return last;
  }

  ctx.player = p;
  p.teleport = (x, z, yaw) => { p.pos.set(x, ctx.groundAt(x, z), z); if (yaw !== undefined) p.yaw = yaw; p.vy = 0; };
  p.cycleView = () => { p.view = VIEWS[(VIEWS.indexOf(p.view) + 1) % VIEWS.length]; ctx.toast(`Camera: ${VIEW_NAMES[p.view]}`); ctx.bus.emit('camera:view', { view: p.view }); };
  p.forward = () => fwd.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));

  ctx.addSystem('player', (dt) => {
    if (p.mode !== 'foot' || !p.enabled) { p.avatar.root.visible = p.mode === 'vehicle-visible'; return; }
    const m = input.consumeMouse();
    const sens = 0.0022 * ctx.settings.sensitivity;
    p.yaw -= m.dx * sens; p.pitch -= m.dy * sens * (ctx.settings.invertY ? -1 : 1);
    p.pitch = Math.max(-1.45, Math.min(1.35, p.pitch));
    if (m.wheel && (p.view === 'third' || p.view === 'shoulder')) p.armLen = Math.max(1.6, Math.min(7, p.armLen + m.wheel * 0.4));
    // movement
    let f = (input.down('forward') ? 1 : 0) - (input.down('back') ? 1 : 0) - input.touch.my;
    let s = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0) + input.touch.mx;
    const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    p.crouch = input.down('crouch');
    const run = input.down('run') && !p.crouch;
    const target = (run ? RUN : WALK) * (p.crouch ? 0.45 : 1) * Math.min(1, len);
    p.speed += (target - p.speed) * Math.min(1, dt * 8);
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const mvx = (-sy * f + cy * s), mvz = (-cy * f - sy * s);
    const ml = Math.hypot(mvx, mvz) || 1;
    let nx = p.pos.x + mvx / ml * p.speed * dt * (len > 0.01 ? 1 : 0), nz = p.pos.z + mvz / ml * p.speed * dt * (len > 0.01 ? 1 : 0);
    const res = ctx.colliders.resolve(nx, nz, R, p.pos.y);
    nx = res.x; nz = res.z;
    const g = ctx.groundAt(nx, nz);
    if (g - p.pos.y <= 0.32) { p.pos.x = nx; p.pos.z = nz; } // step up kerbs, blocked by taller edges
    const gh = ctx.groundAt(p.pos.x, p.pos.z);
    p.vy -= 19.6 * dt; p.pos.y += p.vy * dt;
    if (p.pos.y <= gh) { p.pos.y = p.pos.y < gh - 0.35 ? gh : p.pos.y + (gh - p.pos.y) * Math.min(1, dt * 18); if (p.pos.y < gh) p.pos.y = gh; p.vy = 0; p.onGround = true; } else p.onGround = p.pos.y - gh < 0.05;
    // avatar
    const av = p.avatar; av.root.position.copy(p.pos);
    if (len > 0.05) { const want = Math.atan2(mvx, mvz); let d = want - av.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); av.root.rotation.y += d * Math.min(1, dt * 10); }
    av.speed = p.speed; av.setAnim(p.crouch ? 'crouch' : p.speed > 3.4 ? 'run' : p.speed > 0.15 ? 'walk' : 'idle');
    av.update(dt);
    av.root.visible = p.view !== 'pov';
    // camera
    p.bobT += p.speed * dt * 1.9;
    const bob = ctx.settings.headBob && p.view.startsWith('pov') ? Math.sin(p.bobT * 2) * 0.03 * Math.min(1, p.speed / 2) : 0;
    const eye = (p.crouch ? 1.05 : EYE) * (av.height / 1.72);
    if (p.view === 'pov' || p.view === 'povBody') {
      // eye slightly forward so the body (povBody) is below the near plane: look down to see legs and torso
      tmp.set(-Math.sin(p.yaw) * 0.12, 0, -Math.cos(p.yaw) * 0.12);
      camera.position.set(p.pos.x + tmp.x, p.pos.y + eye + bob, p.pos.z + tmp.z);
      if (p.view === 'povBody') av.root.rotation.y = p.yaw + Math.PI;
      camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
      av.head.visible = false; av.head.scale.setScalar(0.001); // skinned head verts follow the bone: collapse it so the eye never sees inside the head
    } else {
      av.head.visible = true; av.head.scale.setScalar(1);
      const sh = p.view === 'shoulder';
      const arm = sh ? 1.9 : p.armLen;
      const piv = tmp.set(p.pos.x, p.pos.y + (sh ? 1.62 : 1.55), p.pos.z);
      if (sh) { piv.x += Math.cos(p.yaw) * 0.55; piv.z -= Math.sin(p.yaw) * 0.55; }
      const dir = new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), -Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch));
      const want = piv.clone().addScaledVector(dir, arm);
      want.y = Math.max(want.y, ctx.groundAt(want.x, want.z) + 0.25);
      const k = camRayClear(piv, want);
      const final = piv.clone().lerp(want, k);
      camera.position.lerp(final, Math.min(1, dt * 14));
      camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    }
    // FOV kick when running in third person
    const fovT = ctx.settings.fov + (p.speed > 4 && p.view !== 'pov' ? 6 : 0);
    if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov += (fovT - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
    ctx.focusPoint.copy(p.pos); ctx.playerPos.copy(p.pos);
  }, { order: 10 });

  ctx.act.on?.('jump', () => { if (p.mode === 'foot' && p.onGround) { p.vy = 5.0; p.onGround = false; } });
  return p;
}

/** Interaction finder: nearest enabled interactable in reach and in front of the camera. */
export function installInteraction(ctx, input, hud) {
  let current = null;
  const v = new THREE.Vector3(), cf = new THREE.Vector3();
  ctx.addSystem('interaction', () => {
    if (ctx.panels.isOpen() || ctx.mode === 'drone' || ctx.exhibitBusy) { hud.prompt(null); current = null; return; }
    const cam = ctx.camera; cam.getWorldDirection(cf);
    const ref = ctx.mode === 'vehicle' ? ctx.services.vehicles?.current?.()?.position || ctx.playerPos : ctx.playerPos;
    let best = null, bestS = Infinity;
    for (const it of ctx.interactables) {
      if (it.enabled && !it.enabled()) continue;
      if (it.modes && !it.modes.includes(ctx.mode)) continue;
      const pos = typeof it.pos === 'function' ? it.pos() : it.pos;
      v.set(pos.x - ref.x, 0, pos.z - ref.z);
      const d = v.length(); const r = it.r || 2.2;
      if (d > r) continue;
      v.set(pos.x - cam.position.x, (pos.y ?? 1) - cam.position.y, pos.z - cam.position.z).normalize();
      const facing = v.dot(cf);
      if (facing < 0.35 && d > 0.9) continue;
      const score = d * (1.6 - facing);
      if (score < bestS) { bestS = score; best = it; }
    }
    current = best;
    if (best) hud.prompt(typeof best.label === 'function' ? best.label() : best.label, best.key || 'E');
    else hud.prompt(null);
  }, { order: 20 });
  return { current: () => current, use() { if (current) { ctx.bus.emit('interact', { id: current.id }); current.use(ctx); return true; } return false; } };
}
