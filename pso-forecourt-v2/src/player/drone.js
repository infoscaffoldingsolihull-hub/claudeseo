// DRONE MODE (WS13.3, key B) — a procedural quadcopter flown with the pure
// model in src/sim/drone.js: FPV gimbal camera or third-person chase (V),
// Cine / Normal / Sport (N), gimbal pitch (R/F, mouse), zoom 1-4x (= / -, wheel),
// EV compensation (Shift + = / -), return-to-home (L), photo (F2), WebM video (Y),
// autopilots (T): Station Tour, Orbit x3, Waypoints (click to mark), Follow a
// customer car. An original FPV HUD (DOM) shows the model's values.
// Exit (B): control returns to the walking player where they stood; a drone
// still in the air flies home and lands by itself.
import * as THREE from 'three';
import { Lensflare, LensflareElement } from 'three/examples/jsm/objects/Lensflare.js';
import { createDrone, stepDrone, cycleMode, setHome, startRTH, cancelRTH, takeOff, timeLeft, MODES, LIMITS, makeSpline } from '../sim/drone.js';
import { ZONES, PYLON, SITE } from '../site/plan.js';
import { std } from '../engine/materials.js';
import { droneTour, droneTourCaptions, DEFAULT_WAYPOINTS, ORBITS } from '../vehicles/droneTour.js';

const DEG = 180 / Math.PI;
const CSS = `
#dronehud{position:fixed;inset:0;pointer-events:none;z-index:4;font:12px/1.3 Inter,Segoe UI,sans-serif;color:#eaf6ff;text-shadow:0 1px 2px #000a}
#dronehud .blk{position:absolute;padding:7px 10px;border-radius:10px;background:rgba(4,10,18,.42);border:1px solid rgba(160,220,255,.18)}
#dronehud .tl{left:14px;top:58px;min-width:176px}#dronehud .bl{left:14px;bottom:14px;min-width:200px;max-width:250px}#dronehud .br{right:14px;bottom:14px;min-width:150px;text-align:right}
#dronehud .big{font:700 18px Inter,Segoe UI,sans-serif}#dronehud .lab{opacity:.6;font-size:10px;letter-spacing:.06em}
#dronehud .grid{display:grid;grid-template-columns:auto auto;gap:2px 12px}
#dronehud .bat{height:6px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden;margin:4px 0}#dronehud .bat i{display:block;height:100%}
#dronehud .warn{position:absolute;left:50%;top:22%;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center}
#dronehud .warn div{padding:4px 12px;border-radius:8px;background:rgba(170,40,20,.7);font-weight:700;letter-spacing:.04em}
#dronehud .warn div.info{background:rgba(20,90,160,.65)}
#dronehud .rec{position:absolute;left:50%;top:14px;transform:translateX(-50%);margin-top:46px;font-weight:700;display:none}
#dronehud .rec b{display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff3b30;margin-right:6px;vertical-align:-1px}
#dronehud canvas{position:absolute;inset:0;width:100%;height:100%}
#dronehud .hint{opacity:.55;font-size:11px;margin-top:4px}
body.letterbox #dronehud .tl{top:calc(8vh + 10px)}body.letterbox #dronehud .bl,body.letterbox #dronehud .br{bottom:calc(8vh + 10px)}
body.hud-off #dronehud{display:none}
@media (max-width:900px){#dronehud .bl,#dronehud .br{bottom:76px}}
`;

function blurTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(40,40,44,0.0)'); gr.addColorStop(0.18, 'rgba(40,40,44,0.5)'); gr.addColorStop(0.85, 'rgba(60,60,66,0.35)'); gr.addColorStop(0.97, 'rgba(90,90,96,0.55)'); gr.addColorStop(1, 'rgba(90,90,96,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flareTex(size, inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Procedural quadcopter (~0.42 m across the motors). Faces -Z. */
function buildQuad() {
  const items = [];
  const keep = (x) => { items.push(x); return x; };
  const root = new THREE.Group(); root.name = 'drone';
  const body = new THREE.Group(); root.add(body);
  const shell = keep(std({ physical: true, color: 0x55595f, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 }));
  const dark = keep(std({ color: 0x1b1d20, roughness: 0.5, metalness: 0.3 }));
  const glassM = keep(new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 0.5, clearcoat: 1 }));
  const mesh = (geo, mat, cast = true) => { keep(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = cast; return m; };
  const hull = mesh(new THREE.SphereGeometry(0.1, 20, 12), shell); hull.scale.set(0.85, 0.45, 1.45); body.add(hull);
  const top = mesh(new THREE.BoxGeometry(0.1, 0.03, 0.16), dark); top.position.y = 0.04; body.add(top);
  // battery LEDs on top (fuel-gauge style)
  const ledG = new THREE.BoxGeometry(0.008, 0.004, 0.012); keep(ledG);
  const batLeds = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(ledG, keep(new THREE.MeshBasicMaterial({ color: 0x32ff6a }))); m.position.set(-0.02 + i * 0.013, 0.057, 0.05); body.add(m); batLeds.push(m); }
  const arms = [], props = [], blurs = [], leds = [];
  const blurT = keep(blurTexture());
  const blurM = keep(new THREE.MeshBasicMaterial({ map: blurT, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
  const bladeG = keep(new THREE.BoxGeometry(0.105, 0.003, 0.022)); bladeG.translate(0.055, 0, 0);
  const discG = keep(new THREE.CircleGeometry(0.12, 28)); discG.rotateX(-Math.PI / 2);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const ax = sx * 0.21, az = sz * 0.17;
    const arm = mesh(new THREE.BoxGeometry(0.022, 0.018, 0.27), dark);
    arm.position.set(ax / 2, 0.005, az / 2); arm.rotation.y = Math.atan2(ax, az); body.add(arm); arms.push(arm);
    const motor = mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.035, 14), dark); motor.position.set(ax, 0.02, az); body.add(motor);
    const bell = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), keep(std({ color: 0xb0b4ba, metalness: 0.9, roughness: 0.25 })), false); bell.position.set(ax, 0.042, az); body.add(bell);
    const prop = new THREE.Group(); prop.position.set(ax, 0.05, az); body.add(prop);
    for (let b = 0; b < 2; b++) { const bl = new THREE.Mesh(bladeG, dark); bl.rotation.set(0.12, b * Math.PI, 0, 'YXZ'); prop.add(bl); }
    props.push({ g: prop, dir: sx * sz > 0 ? 1 : -1 });
    const disc = new THREE.Mesh(discG, blurM); disc.position.set(ax, 0.052, az); body.add(disc); blurs.push(disc);
    // landing foot under each motor
    const foot = mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.06, 6), dark, false); foot.position.set(ax * 0.8, -0.02, az * 0.8); body.add(foot);
    // nav LEDs: front red (steady), rear green (blinking)
    const led = new THREE.Mesh(keep(new THREE.SphereGeometry(0.009, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: sz < 0 ? 0xff2a2a : 0x2aff5a })));
    led.position.set(ax, -0.002, az + sz * 0.02); body.add(led); leds.push({ m: led, front: sz < 0 });
  }
  // gimbal: yoke + camera, stabilised (counter-rotates body tilt)
  const gimbal = new THREE.Group(); gimbal.position.set(0, -0.045, -0.12); body.add(gimbal);
  const yoke = mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), dark); gimbal.add(yoke);
  const tilt = new THREE.Group(); tilt.position.set(0, -0.02, -0.005); gimbal.add(tilt);
  const cam = mesh(new THREE.BoxGeometry(0.04, 0.034, 0.036), shell); tilt.add(cam);
  const lens = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 16), glassM, false); lens.rotation.x = Math.PI / 2; lens.position.z = -0.022; tilt.add(lens);
  const front = mesh(new THREE.SphereGeometry(0.012, 10, 8), glassM, false); front.position.set(0, 0.01, -0.145); front.scale.set(2.5, 1, 1); body.add(front);
  return {
    root, body, gimbal, tilt, props, blurs, leds, batLeds, blurM,
    dispose() { root.removeFromParent(); for (const i of items) i.dispose?.(); },
  };
}

export async function installDrone(ctx, vehicles) {
  const { scene, camera } = ctx;
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const Q = buildQuad();
  Q.root.visible = false; scene.add(Q.root);
  const d = createDrone({});
  const input = ctx.input;
  let active = false, out = false, view = 'fpv', prevMode = 'foot', zoom = 1, ev = 0, gimbalPitch = -0.25, gimbalYawOff = 0;
  let landingWait = null, autoClimb = 0, tourClock = null, landT = 0;
  let autopilot = null, tourRun = null, recording = null, recStart = 0, waypoints = [], spin = 0, lastHint = '';
  const baseFov = 76;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), look = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const sats = 17 + Math.floor(ctx.rng('drone-sats')() * 6);

  // ---------- flight envelope around the site's structures (roof heights + clearance)
  const ROOFS = [
    { ...ZONES.canopy, h: ZONES.canopy.roof }, { ...ZONES.building, h: ZONES.building.h }, { ...ZONES.moto, h: ZONES.moto.soffit + 1.2 },
    { ...ZONES.shaheenCanopy, h: ZONES.shaheenCanopy.soffit + 1.2 }, { ...ZONES.autocare, h: 7 }, { ...ZONES.autowash, h: 7 },
    { ...ZONES.shaheenLounge, h: 4.5 }, { ...ZONES.evLounge, h: 4.5 }, { x0: PYLON.x - 3, x1: PYLON.x + 3, z0: PYLON.z - 3, z1: PYLON.z + 3, h: PYLON.h + 2 },
  ];
  const roofAt = (x, z) => { let h = -Infinity; for (const r of ROOFS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && r.h > h) h = r.h; return h; };
  const padNear = (x, z) => Math.hypot(x - ZONES.roofPad.x, z - ZONES.roofPad.z) < 2.5;
  const env = {
    wind: { x: 0, z: 0, speed: 0 },
    groundAt: (x, z) => (padNear(x, z) ? ZONES.roofPad.y : Math.max(ctx.groundAt(x, z), roofAt(x, z))),
    floorAt: (x, z) => { const g = ctx.groundAt(x, z), r = roofAt(x, z); return padNear(x, z) ? ZONES.roofPad.y : Math.max(g + 0.05, r > -Infinity ? r + 1.0 : -Infinity); },
  };

  // ---------- sun flare (drone camera only)
  const flare = new Lensflare();
  const ft0 = flareTex(256, 'rgba(255,250,235,1)', 'rgba(255,220,160,0.35)'), ft1 = flareTex(64, 'rgba(180,220,255,0.5)', 'rgba(120,170,255,0.15)');
  flare.addElement(new LensflareElement(ft0, 380, 0, new THREE.Color(1, 0.95, 0.85)));
  flare.addElement(new LensflareElement(ft1, 60, 0.6)); flare.addElement(new LensflareElement(ft1, 90, 0.75)); flare.addElement(new LensflareElement(ft1, 140, 0.9));
  flare.visible = false; scene.add(flare);

  // ---------- HUD
  const hud = document.createElement('div'); hud.id = 'dronehud'; hud.style.display = 'none';
  hud.innerHTML = `<canvas></canvas><div class="blk tl"></div><div class="blk bl"></div><div class="blk br"></div><div class="warn"></div><div class="rec"><b></b><span></span></div>`;
  document.getElementById('ui')?.append(hud);
  const hc = hud.querySelector('canvas'), hg = hc.getContext('2d');
  const tl = hud.querySelector('.tl'), bl = hud.querySelector('.bl'), br = hud.querySelector('.br'), warnEl = hud.querySelector('.warn'), recEl = hud.querySelector('.rec');
  const recTxt = recEl.querySelector('span');
  let hudAcc = 1;
  const fmtT = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const apName = () => (!autopilot ? 'Manual' : autopilot.name);
  function drawOverlay() {
    const W = innerWidth, H = innerHeight;
    if (hc.width !== W || hc.height !== H) { hc.width = W; hc.height = H; }
    hg.clearRect(0, 0, W, H);
    if (ctx.hud?.isHidden?.()) return;
    hg.save(); hg.strokeStyle = 'rgba(220,245,255,0.85)'; hg.fillStyle = 'rgba(220,245,255,0.9)'; hg.lineWidth = 1.5; hg.shadowColor = 'rgba(0,0,0,0.6)'; hg.shadowBlur = 3;
    hg.font = '600 11px Inter, Segoe UI, sans-serif'; hg.textAlign = 'center'; hg.textBaseline = 'middle';
    const cx = W / 2, cy = H / 2;
    // horizon (camera pitch) rolled by the aircraft roll
    const vf = (camera.fov * Math.PI / 180) / 2;
    const camPitch = view === 'fpv' ? gimbalPitch : -0.15;
    const off = Math.tan(-camPitch) / Math.tan(vf) * (H / 2);
    if (Math.abs(off) < H * 0.45) {
      hg.save(); hg.translate(cx, cy - off); hg.rotate(-d.roll * 0.8);
      hg.beginPath(); hg.moveTo(-W * 0.16, 0); hg.lineTo(-W * 0.04, 0); hg.moveTo(W * 0.04, 0); hg.lineTo(W * 0.16, 0); hg.stroke();
      hg.restore();
    }
    // centre reticle (aircraft symbol)
    hg.beginPath(); hg.moveTo(cx - 22, cy); hg.lineTo(cx - 8, cy); hg.lineTo(cx, cy + 6); hg.lineTo(cx + 8, cy); hg.lineTo(cx + 22, cy); hg.stroke();
    // compass tape (top centre)
    const hdg = ((-d.yaw * DEG) % 360 + 360) % 360;
    const tw = Math.min(300, W * 0.3), ty = 26;
    hg.fillStyle = 'rgba(4,10,18,0.35)'; hg.fillRect(cx - tw / 2, ty - 13, tw, 30); hg.fillStyle = 'rgba(220,245,255,0.9)';
    for (let a = -60; a <= 60; a += 5) {
      const deg = Math.round(hdg / 5) * 5 + a; const x = cx + (deg - hdg) / 60 * (tw / 2);
      if (x < cx - tw / 2 || x > cx + tw / 2) continue;
      const n = ((deg % 360) + 360) % 360;
      const major = n % 30 === 0;
      hg.beginPath(); hg.moveTo(x, ty + 14); hg.lineTo(x, ty + (major ? 4 : 9)); hg.stroke();
      if (major) hg.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[n] ?? String(n), x, ty - 3);
    }
    // home bearing marker on the tape
    const hb = ((Math.atan2(d.home.x - d.pos.x, -(d.home.z - d.pos.z)) * DEG) + 360) % 360;
    let dh = hb - hdg; dh = ((dh + 540) % 360) - 180;
    if (Math.abs(dh) < 60) { const x = cx + dh / 60 * (tw / 2); hg.fillStyle = '#FFD520'; hg.fillText('H', x, ty + 24); hg.fillStyle = 'rgba(220,245,255,0.9)'; }
    hg.beginPath(); hg.moveTo(cx, ty + 15); hg.lineTo(cx - 5, ty + 21); hg.lineTo(cx + 5, ty + 21); hg.closePath(); hg.fill();
    hg.font = '700 12px Inter, Segoe UI, sans-serif'; hg.fillText(`${Math.round(hdg)}°`, cx, ty + 34);
    // gimbal scale (right of centre)
    const gx = W - 44, g0 = cy - 90, g1 = cy + 90;
    hg.beginPath(); hg.moveTo(gx, g0); hg.lineTo(gx, g1); hg.stroke();
    for (const a of [20, 0, -30, -60, -90]) { const y = g0 + (20 - a) / 110 * (g1 - g0); hg.beginPath(); hg.moveTo(gx - 5, y); hg.lineTo(gx, y); hg.stroke(); hg.textAlign = 'right'; hg.fillText(String(a), gx - 8, y); }
    const gy = g0 + (20 - gimbalPitch * DEG) / 110 * (g1 - g0);
    hg.fillStyle = '#5fd0ff'; hg.beginPath(); hg.moveTo(gx + 2, gy); hg.lineTo(gx + 10, gy - 5); hg.lineTo(gx + 10, gy + 5); hg.closePath(); hg.fill();
    hg.textAlign = 'center'; hg.fillText(`${Math.round(gimbalPitch * DEG)}°`, gx + 4, g1 + 14);
    hg.fillText(`${zoom.toFixed(1)}×`, gx + 4, g0 - 14);
    hg.restore();
  }
  function updateHud(dt) {
    hudAcc += dt;
    drawOverlay();
    if (hudAcc < 0.12) return; hudAcc = 0;
    const tLeft = timeLeft(d, env.wind.speed);
    const bat = Math.round(d.battery * 100);
    const batCol = d.battery < 0.2 ? '#ff5a3c' : d.battery < 0.35 ? '#ffb020' : '#32ff6a';
    const hs = Math.hypot(d.vel.x, d.vel.z), dist = Math.hypot(d.pos.x - d.home.x, d.pos.z - d.home.z);
    const sig = dist < 250 ? 5 : dist < 400 ? 4 : 3;
    const bars = '▮'.repeat(sig) + '▯'.repeat(5 - sig);
    const mode = MODES[d.mode];
    tl.innerHTML = `<div class="lab">BATTERY · FLIGHT TIME LEFT</div><div class="big" style="color:${batCol}">${bat}% <span style="font-size:13px;opacity:.85">${fmtT(tLeft)}</span></div><div class="bat"><i style="width:${bat}%;background:${batCol}"></i></div>`
      + `<div class="grid"><span class="lab">MODE</span><b>${mode.name}${d.phase === 'rth' ? ' · RTH' : d.phase === 'landing' ? ' · LANDING' : ''}</b><span class="lab">AUTOPILOT</span><b>${apName()}</b>`
      + `<span class="lab">SIGNAL</span><b>${bars}</b><span class="lab">GPS</span><b>${sats} sats</b><span class="lab">WIND</span><b>${env.wind.speed.toFixed(1)} m/s</b><span class="lab">EV</span><b>${ev >= 0 ? '+' : ''}${ev.toFixed(1)}</b></div>`;
    bl.innerHTML = `<div class="grid"><span class="lab">H (ALT)</span><b class="big">${(d.pos.y - d.home.y).toFixed(1)} m</b><span class="lab">D (HOME)</span><b>${dist.toFixed(0)} m</b>`
      + `<span class="lab">H.S</span><b>${hs.toFixed(1)} m/s</b><span class="lab">V.S</span><b>${d.vel.y.toFixed(1)} m/s</b></div>`
      + `<div class="hint">WASD move · Space/C up/down · Q/E yaw · R/F gimbal · N mode · T autopilot · L home · Y rec · F2 photo · V view · B exit</div>`;
    br.innerHTML = `<div class="lab">CAMERA</div><b>${view === 'fpv' ? 'FPV gimbal' : 'Chase'}</b><div class="lab" style="margin-top:4px">ALT LIMIT</div><b>120 m · game rule</b><div class="lab" style="margin-top:4px">GEOFENCE</div><b>±250 m × ±200 m</b>`;
    const warns = [...d.warnings];
    if (d.phase === 'rth') warns.push(d.rthReason === 'battery' ? 'LOW BATTERY · RETURNING HOME' : 'RETURNING HOME');
    if (env.wind.speed > 9) warns.push('STRONG WIND');
    const info = [];
    if (d.phase === 'landed' && active && !autopilot) info.push('Hold Space to take off');
    if (autopilot?.caption) info.push(autopilot.caption);
    warnEl.innerHTML = [...new Set(warns)].map((w) => `<div>${w}</div>`).join('') + info.map((w) => `<div class="info">${w}</div>`).join('');
    if (recording) { recEl.style.display = 'block'; recTxt.textContent = 'REC ' + fmtT(ctx.time - recStart); } else recEl.style.display = 'none';
  }

  // ---------- launch / exit
  function launch({ fromPad = false } = {}) {
    if (active) return;
    if (ctx.mode === 'vehicle') {
      const c = vehicles.current();
      if (c && Math.abs(c.speed) > 1) { ctx.toast('Stop the vehicle before launching the drone', 'warn'); return; }
    }
    prevMode = ctx.mode === 'vehicle' ? 'vehicle' : 'foot';
    const p = ctx.player.pos;
    if (!out) {
      const pad = ZONES.roofPad;
      const usePad = fromPad || Math.hypot(p.x - pad.x, p.z - pad.z) < 9;
      let hx, hy, hz;
      if (usePad) { hx = pad.x; hy = pad.y; hz = pad.z; } else {
        const yaw = ctx.player.yaw; hx = p.x - Math.sin(yaw) * 1.6; hz = p.z - Math.cos(yaw) * 1.6;
        const r = ctx.colliders.resolve(hx, hz, 0.3, 0.2); hx = r.x; hz = r.z; hy = env.groundAt(hx, hz);
      }
      Object.assign(d, createDrone({ x: hx, y: hy, z: hz, yaw: ctx.player.yaw, mode: d.mode || 'normal', battery: 1 }));
      setHome(d, hx, hy, hz);
      gimbalPitch = -0.2; zoom = 1;
      takeOff(d); // auto take-off to a hover
      autoClimb = 2.5;
      ctx.toast(usePad ? 'Drone launched from the <b>roof pad</b>' : 'Drone launched · <b>B</b> to return control', 'good', 3);
    }
    active = true; out = true;
    Q.root.visible = true;
    ctx.mode = 'drone'; ctx.input.mode = 'drone'; ctx.player.mode = 'drone';
    camera.position.set(d.pos.x, d.pos.y + 0.5, d.pos.z + 2);
    hud.style.display = '';
    ctx.hud?.setDockOn?.('drone', true);
    ctx.bus.emit('camera:view', { view: 'drone-' + view });
    emitState(true);
  }
  function exit() {
    if (!active) return;
    stopAutopilot(false);
    if (recording) stopRecording();
    active = false;
    hud.style.display = 'none'; document.body.classList.remove('letterbox'); flare.visible = false;
    ctx.hud?.setDockOn?.('drone', false);
    if (d.phase !== 'landed') { startRTH(d, 'user'); ctx.toast('Control returned to you — the drone is flying home to land', 'info', 3); }
    ctx.mode = prevMode; ctx.input.mode = prevMode; ctx.player.mode = prevMode;
    camera.fov = ctx.settings.fov; camera.updateProjectionMatrix();
    if (prevMode === 'foot') { ctx.player.teleport(ctx.player.pos.x, ctx.player.pos.z); }
    ctx.bus.emit('camera:view', { view: prevMode === 'foot' ? ctx.player.view : vehicles.getView() });
    emitState(true);
  }
  ctx.act.on('drone', () => { if (active) exit(); else launch(); });
  ctx.act.on('drone:exit', () => exit());

  // ---------- controls
  ctx.act.on('drone:mode', () => { const m = cycleMode(d); ctx.toast(`Flight mode: <b>${MODES[m].name}</b>${m === 'cine' ? ' (smooth, letterboxed)' : m === 'sport' ? ' (fast — battery drains quicker)' : ''}`, '', 2); });
  const zoomStep = (k) => {
    if (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) { ev = Math.max(-2, Math.min(2, ev + (k > 1 ? 0.3 : -0.3))); ctx.toast(`EV ${ev >= 0 ? '+' : ''}${ev.toFixed(1)}`, '', 1); return; }
    zoom = Math.max(1, Math.min(4, zoom * k)); if (zoom < 1.05) zoom = 1;
  };
  ctx.act.on('drone:zoomIn', () => zoomStep(1.25));
  ctx.act.on('drone:zoomOut', () => zoomStep(0.8));
  ctx.act.on('drone:rth', () => {
    if (d.phase === 'rth') { if (cancelRTH(d)) ctx.toast('Return-to-home cancelled', '', 1.5); else ctx.toast('Low battery: return-to-home cannot be cancelled', 'warn', 2); return; }
    stopAutopilot(false); startRTH(d, 'user'); ctx.toast('Returning home (L again to cancel)', 'info', 2);
  });
  ctx.act.on('drone:photo', () => ctx.act('photo'));
  ctx.act.on('drone:record', () => { if (recording) stopRecording(); else startRecording(); });
  ctx.act.on('drone:autopilot', () => cycleAutopilot());
  ctx.act.on('view', () => { if (ctx.mode !== 'drone') return; view = view === 'fpv' ? 'chase' : 'fpv'; ctx.toast(`Drone camera: ${view === 'fpv' ? 'FPV gimbal' : 'third-person chase'}`, '', 1.4); ctx.bus.emit('camera:view', { view: 'drone-' + view }); });
  ctx.bus.on('input:click', () => {
    if (!active || autopilot || d.phase === 'landed') return;
    if (!document.pointerLockElement) return; // the first click only locks the mouse
    waypoints.push([d.pos.x, d.pos.y, d.pos.z]);
    ctx.toast(`Waypoint ${waypoints.length} marked (T → Waypoints flies them)`, '', 1.8);
  });

  // ---------- recording (WebM via MediaRecorder; graceful when unsupported)
  let lastVideo = null;
  function startRecording() {
    const cv = ctx.renderer.domElement;
    if (typeof MediaRecorder === 'undefined' || !cv.captureStream) { ctx.toast('Video recording is not supported in this browser — photos (F2) still work', 'warn', 3); return false; }
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mime = types.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
    try {
      const stream = cv.captureStream(30);
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : undefined);
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const done = new Promise((res) => { rec.onstop = () => { const blob = new Blob(chunks, { type: 'video/webm' }); lastVideo = blob; stream.getTracks().forEach((t) => t.stop()); res(blob); }; });
      rec.start(500);
      recording = { rec, done }; recStart = ctx.time;
      ctx.toast('● Recording video (Y to stop)', '', 1.6);
      return true;
    } catch (e) { ctx.toast('Could not start recording here — photos (F2) still work', 'warn', 3); recording = null; return false; }
  }
  function stopRecording({ download = true } = {}) {
    if (!recording) return Promise.resolve(lastVideo);
    const r = recording; recording = null;
    try { r.rec.stop(); } catch { /* already stopped */ }
    return r.done.then((blob) => {
      if (download && blob.size) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `PSO_Flagship_drone_${Date.now()}.webm`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); ctx.toast(`🎬 Video saved (${(blob.size / 1048576).toFixed(1)} MB)`, 'good'); }
      return blob;
    });
  }

  // ---------- autopilots
  const AP_ORDER = ['tour', 'orbit:0', 'orbit:1', 'orbit:2', 'waypoints', 'follow', null];
  let apIndex = -1;
  function cycleAutopilot() {
    if (!active) return;
    for (let i = 0; i < AP_ORDER.length; i++) {
      apIndex = (apIndex + 1) % AP_ORDER.length;
      const id = AP_ORDER[apIndex];
      if (id === null) { stopAutopilot(true); return; }
      if (startAutopilot(id)) return;
    }
  }
  function stopAutopilot(say) {
    if (!autopilot) return;
    const ap = autopilot; autopilot = null;
    ap.resolve?.({ completed: false });
    document.body.classList.toggle('letterbox', d.mode === 'cine' && active);
    if (say) ctx.toast('Autopilot off — manual control', '', 1.6);
  }
  function splineAP(name, pts, { loop = false, speed = 7, looks = null, captions = [], onCaption, land = false } = {}) {
    const sp = makeSpline(pts, { closed: loop });
    const lookSp = looks ? makeSpline(looks, { closed: loop }) : null;
    const capAt = captions.map((c) => ({ s: sp.sAtPoint(c.index), text: c.text, area: c.area, done: false }));
    let s = 0, stuck = 0;
    // start from the closest point on the path
    if (loop) { let best = Infinity; for (let x = 0; x < sp.length; x += 2) { const p = sp.at(x); const dd = Math.hypot(p.x - d.pos.x, p.y - d.pos.y, p.z - d.pos.z); if (dd < best) { best = dd; s = x; } } }
    return {
      name, speed,
      step(dt) {
        const p = sp.at(s);
        const lag = Math.hypot(p.x - d.pos.x, p.y - d.pos.y, p.z - d.pos.z);
        // the target waits for the drone; if the drone cannot close in (a roof floor, wind), keep creeping on so the route always ends
        if (lag < 7) { s += speed * dt * Math.max(0.2, 1 - lag / 9); stuck = 0; } else if ((stuck += dt) > 3) s += speed * dt * 0.25;
        if (loop && s > sp.length) { s -= sp.length; for (const c of capAt) c.done = false; }
        for (const c of capAt) if (!c.done && s >= c.s) { c.done = true; this.caption = c.text; this.capT = 7; onCaption?.(c); ctx.caption(c.text, 'Drone tour'); }
        if (this.capT > 0 && (this.capT -= dt) <= 0) this.caption = null;
        const tp = sp.at(Math.min(loop ? s + 3 : sp.length, s + 3));
        if (lookSp) { const k = Math.min(1, s / sp.length); const lp = lookSp.at(k * lookSp.length); look.set(lp.x, lp.y, lp.z); }
        else { const ahead = sp.at(loop ? (s + 12) % sp.length : Math.min(sp.length, s + 12)); look.set(ahead.x, ahead.y - 6, ahead.z); }
        if (!loop && s >= sp.length - 0.5 && (lag < 2.5 || stuck > 6)) { this.finished = true; }
        return { target: { x: tp.x, y: tp.y, z: tp.z, speed: speed * 1.25 }, look };
      },
      land,
    };
  }
  function startAutopilot(id, opts = {}) {
    stopAutopilot(false);
    if (d.phase === 'landed') takeOff(d);
    if (d.phase === 'rth' && d.rthReason === 'battery') { ctx.toast('Battery low — autopilot unavailable', 'warn'); return false; }
    if (d.phase === 'rth' || d.phase === 'landing') d.phase = 'flying';
    let ap = null;
    if (id === 'tour') {
      const pts = opts.points || droneTour.map((t) => t.p);
      const looks = opts.points ? null : droneTour.map((t) => t.look);
      ap = splineAP('Station Tour', [[d.pos.x, Math.max(d.pos.y, pts[0][1]), d.pos.z], ...pts], { speed: opts.speed || 7.5, looks: looks ? [looks[0], ...looks] : null, captions: opts.points ? (opts.captions || []) : droneTourCaptions.map((c) => ({ ...c, index: c.index + 1 })), onCaption: opts.onCaption, land: true });
      d.mode = 'cine';
    } else if (id.startsWith('orbit')) {
      const o = ORBITS[Number(id.split(':')[1])];
      const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([o.c[0] + Math.cos(a) * o.r, o.h, o.c[2] + Math.sin(a) * o.r]); }
      ap = splineAP(`Orbit ${o.name}`, pts, { loop: true, speed: 6 });
      const st = ap.step.bind(ap); ap.step = (dt) => { const r = st(dt); look.set(o.c[0], o.c[1], o.c[2]); return r; };
    } else if (id === 'waypoints') {
      const pts = waypoints.length >= 2 ? waypoints : DEFAULT_WAYPOINTS;
      if (waypoints.length < 2) ctx.toast('No waypoints marked — flying the default loop. Click while flying to mark your own.', 'info', 4);
      ap = splineAP(`Waypoints (${pts.length})`, pts, { loop: true, speed: 7 });
    } else if (id === 'follow') {
      const target = findCustomerCar();
      if (!target) { ctx.toast('No customer car to follow right now', 'info', 2); return false; }
      ap = {
        name: 'Follow customer', caption: target.label ? `Following ${target.label}` : 'Following a customer car', capT: 4,
        step(dt) {
          const p = target.pos(); if (!p) { this.finished = true; return { target: { x: d.pos.x, y: d.pos.y, z: d.pos.z, speed: 1 }, look }; }
          if (this.capT > 0 && (this.capT -= dt) <= 0) this.caption = null;
          const dx = d.pos.x - p.x, dz = d.pos.z - p.z, dd = Math.hypot(dx, dz) || 1;
          look.set(p.x, p.y + 0.8, p.z);
          return { target: { x: p.x + dx / dd * 12, y: Math.max(p.y + 10, env.floorAt(d.pos.x, d.pos.z) + 3), z: p.z + dz / dd * 12, speed: 14 }, look };
        },
      };
    }
    if (!ap) return false;
    autopilot = ap;
    document.body.classList.add('letterbox');
    ctx.toast(`Autopilot: <b>${ap.name}</b> · T next · any stick to take over`, '', 2.5);
    return true;
  }
  function findCustomerCar() {
    const cands = [];
    const add = (o, label) => {
      const obj = o?.root || o?.vehicle?.root || o?.mesh || o?.obj;
      if (obj?.isObject3D) cands.push({ pos: () => (obj.parent ? obj.getWorldPosition(tmp2) : null), label, p: obj.getWorldPosition(new THREE.Vector3()) });
      else if (o?.pos?.isVector3) cands.push({ pos: () => o.pos, label, p: o.pos });
    };
    const P = ctx.services.people, T = ctx.services.traffic;
    for (const j of (P?.journeys?.() ?? P?.journeys ?? [])) add(j.vehicle || j, j.plate || j.vehicle?.plate);
    for (const v of (T?.siteVehicles?.() ?? T?.vehicles ?? [])) add(v, v.plate?.text || v.plate);
    const inSite = cands.filter((c) => c.p.x > SITE.x0 && c.p.x < SITE.x1 && c.p.z > SITE.z0 - 2 && c.p.z < ZONES.parkWall.z);
    const pool = inSite.length ? inSite : cands;
    pool.sort((a, b) => Math.hypot(a.p.x - d.pos.x, a.p.z - d.pos.z) - Math.hypot(b.p.x - d.pos.x, b.p.z - d.pos.z));
    return pool[0] || null;
  }

  /** Fly the Station Tour (or custom points). Launches from the roof pad if needed; resolves after landing. */
  function tour(points, { onCaption, captions, speed, keepActive = true, lockSticks = false } = {}) {
    if (tourRun) return tourRun;
    if (!active) { if (out && d.phase !== 'landed') { /* resume */ } else out = false; launch({ fromPad: true }); }
    d.battery = Math.max(d.battery, 0.9);
    tourRun = new Promise((resolve) => {
      if (!startAutopilot('tour', { points, onCaption, captions, speed })) { resolve({ completed: false }); return; }
      apIndex = 0;
      autopilot.resolve = resolve; autopilot.lockSticks = lockSticks;
      // hard bound: the whole flight (route + landing) resolves within ~3x its nominal time
      const len = makeSpline(points || droneTour.map((t) => t.p)).length;
      tourClock = { t: 0, limit: 90 + 3 * len / (speed || 7.5), resolve };
      autopilot.onFinish = () => { setHome(d, ZONES.roofPad.x, ZONES.roofPad.y, ZONES.roofPad.z); if (!points) d.phase = 'landing'; else startRTH(d, 'user'); };
    }).finally(() => { tourRun = null; tourClock = null; if (!keepActive) exit(); });
    return tourRun;
  }

  // ---------- per-frame
  let stateAcc = 0, washAcc = 0;
  const W = () => ctx.services.weather;
  ctx.addSystem('drone', (dt) => {
    if (!out) return;
    // wind from the shared field
    const w = W()?.wind;
    if (w) { const s = w.sample(d.pos.x, d.pos.z, W().state.time || ctx.time); env.wind.x = s.x; env.wind.z = s.z; env.wind.speed = s.speed * (1 + Math.min(1, Math.max(0, d.pos.y - d.home.y) / 120) * 0.35); }
    let inp = {};
    if (active && !ctx.panels.isOpen()) {
      const m = input.consumeMouse();
      const sens = 0.0022 * (ctx.settings.sensitivity || 1);
      const stick = { fwd: (input.down('forward') ? 1 : 0) - (input.down('back') ? 1 : 0) - (input.touch?.my || 0), right: (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0) + (input.touch?.mx || 0), up: (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0), yaw: (input.down('yawLeft') ? 1 : 0) - (input.down('yawRight') ? 1 : 0) };
      const touched = stick.fwd || stick.right || stick.up || stick.yaw;
      if (touched && autopilot && !autopilot.lockSticks) { stopAutopilot(true); }
      if (touched && d.phase === 'rth' && d.rthReason === 'user' && !tourRun) cancelRTH(d);
      if (!autopilot && d.phase === 'flying') { d.yaw -= m.dx * sens * 0.8; }
      gimbalPitch -= m.dy * sens * (ctx.settings.invertY ? -1 : 1) * 0.8;
      if (m.wheel) zoom = Math.max(1, Math.min(4, zoom * (m.wheel < 0 ? 1.15 : 1 / 1.15)));
      gimbalPitch += ((input.down('gimbalUp') ? 1 : 0) - (input.down('gimbalDown') ? 1 : 0)) * 0.8 * dt;
      inp = stick;
      if (autoClimb > 0) { if (d.pos.y - d.home.y < autoClimb && !touched) inp = { up: 1 }; else autoClimb = 0; }
    }
    if (autopilot) {
      const r = autopilot.step(dt);
      if (autopilot.finished) {
        const ap = autopilot; autopilot = null;
        ap.onFinish?.(); if (!ap.onFinish) ctx.toast('Autopilot finished', '', 1.5);
        // the tour resolves after touchdown
        if (ap.resolve) landingWait = ap.resolve; else document.body.classList.toggle('letterbox', d.mode === 'cine');
      } else {
        inp = { target: r.target, yawTo: Math.atan2(-(r.look.x - d.pos.x), -(r.look.z - d.pos.z)) };
        const hd = Math.hypot(r.look.x - d.pos.x, r.look.z - d.pos.z);
        const want = Math.max(-1.5, Math.min(0.3, Math.atan2(r.look.y - d.pos.y, hd)));
        gimbalPitch += (want - gimbalPitch) * Math.min(1, dt * 2.5);
      }
    }
    gimbalPitch = Math.max(-Math.PI / 2, Math.min(20 / DEG, gimbalPitch));
    const wasPhase = d.phase;
    // sub-step the flight model so time-scaled runs (exhibition demos, probes) fly at the scaled speed
    const nSub = Math.min(8, Math.max(1, Math.ceil(dt / 0.1 - 1e-6)));
    for (let k = 0; k < nSub; k++) { if (k && d.phase === 'landed') break; stepDrone(d, inp, dt / nSub, env); }
    // watchdogs: a landing that cannot complete settles after 40 s; a tour past its time bound resolves and flies home
    if (d.phase === 'landing') { if ((landT += dt) > 40) { d.pos.y = env.groundAt(d.pos.x, d.pos.z); d.vel.x = d.vel.y = d.vel.z = 0; d.phase = 'landed'; d.rthReason = null; } } else landT = 0;
    if (tourClock && (tourClock.t += dt) > tourClock.limit) {
      const tc = tourClock; tourClock = null;
      if (autopilot) { autopilot.resolve = null; autopilot = null; }
      landingWait = null; setHome(d, ZONES.roofPad.x, ZONES.roofPad.y, ZONES.roofPad.z);
      if (d.phase !== 'landed') startRTH(d, 'user');
      tc.resolve({ completed: false, timedOut: true });
    }
    if (wasPhase !== 'landed' && d.phase === 'landed') {
      ctx.bus.emit('drone:state', { active, landed: true, pos: pos.clone() });
      if (landingWait) { const r = landingWait; landingWait = null; r({ completed: true }); document.body.classList.toggle('letterbox', d.mode === 'cine' && active); }
      if (!active) { out = false; Q.root.visible = false; ctx.toast('Drone landed and packed away', '', 2); }
      else if (wasPhase === 'landing' || wasPhase === 'rth') ctx.toast('Landed. Hold Space to take off again, B to exit.', '', 3);
    }
    if (d.battery <= 0.001 && d.phase === 'landed' && active) d.battery = 0.001;
    pos.set(d.pos.x, d.pos.y, d.pos.z);
    // ---------- pose the model
    Q.root.position.set(d.pos.x, d.pos.y + 0.035, d.pos.z);
    Q.root.rotation.set(0, d.yaw, 0);
    Q.body.rotation.set(-d.pitch, 0, -d.roll, 'XYZ');
    const flying = d.phase !== 'landed';
    const rpm = flying ? 0.55 + d.throttle * 0.6 : 0;
    spin += rpm * 140 * dt;
    for (const p of Q.props) p.g.rotation.y = spin * p.dir;
    const fast = rpm > 0.3;
    for (const p of Q.props) p.g.visible = !fast;
    Q.blurM.opacity = fast ? 0.75 : 0;
    const blink = Math.floor(ctx.time * 2) % 2 === 0;
    for (const l of Q.leds) l.m.visible = l.front || blink || !flying;
    const nb = Math.ceil(d.battery * 4); Q.batLeds.forEach((m, i) => { m.visible = i < nb; });
    // stabilised gimbal: counter the body tilt, then pitch the camera
    Q.gimbal.rotation.set(d.pitch, 0, d.roll);
    Q.tilt.rotation.set(gimbalPitch, 0, 0);
    // ---------- downwash (grass and water) when low
    const agl = d.pos.y - env.groundAt(d.pos.x, d.pos.z);
    washAcc += dt;
    if (flying && agl < 6 && washAcc > 0.1) {
      washAcc = 0; const k = 1 - agl / 6;
      try { ctx.services.flora?.addTrampler?.(d.pos.x, d.pos.z, 1.2 + k * 2, k); } catch { /* optional */ }
      try { ctx.services.park?.addRipple?.(d.pos.x, d.pos.z, k); } catch { /* optional */ }
    }
    stateAcc += dt;
    if (stateAcc > 0.2) { stateAcc = 0; emitState(false); }
    if (!active) return;
    // ---------- camera
    if (view === 'fpv') {
      tmp.set(0, -0.06, -0.14).applyAxisAngle(THREE.Object3D.DEFAULT_UP, d.yaw).add(Q.root.position);
      camera.position.copy(tmp);
      camera.rotation.set(gimbalPitch, d.yaw + gimbalYawOff, 0, 'YXZ');
    } else {
      const back = 2.6 + Math.hypot(d.vel.x, d.vel.z) * 0.08;
      tmp.set(Math.sin(d.yaw) * back, 0.9, Math.cos(d.yaw) * back).add(Q.root.position);
      tmp.y = Math.max(tmp.y, env.floorAt(tmp.x, tmp.z) + 0.3);
      camera.position.lerp(tmp, Math.min(1, dt * 6));
      tmp2.set(-Math.sin(d.yaw) * 2.5, -0.3, -Math.cos(d.yaw) * 2.5).add(Q.root.position);
      camera.lookAt(tmp2);
    }
    const fovT = (view === 'fpv' ? baseFov : ctx.settings.fov) / zoom;
    if (Math.abs(camera.fov - fovT) > 0.02) { camera.fov += (fovT - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
    document.body.classList.toggle('letterbox', !!autopilot || d.mode === 'cine');
    ctx.focusPoint.set(d.pos.x, 0, d.pos.z);
    // the pilot stands where they launched, holding the controller
    const av = ctx.player.avatar;
    if (prevMode === 'foot' && av) { av.root.visible = true; av.root.position.copy(ctx.player.pos); av.setAnim('tablet'); av.speed = 0; av.lookAt?.(Q.root.position); av.update(dt); }
    // sun flare
    const sun = ctx.sunLight;
    if (sun && (W()?.state.sunEl ?? 10) > -1) {
      tmp2.copy(sun.position).sub(sun.target?.position || tmp.set(0, 0, 0)).normalize();
      flare.position.copy(camera.position).addScaledVector(tmp2, 900);
      flare.visible = true;
    } else flare.visible = false;
    updateHud(dt);
  }, { order: 13 });

  // EV compensation: applied on top of the weather system's eye adaptation, drone camera only.
  const Wx = W();
  if (Wx && typeof Wx.update === 'function' && !Wx.__droneEV) {
    const orig = Wx.update.bind(Wx);
    Wx.update = (dt) => { orig(dt); if (active && ev) ctx.renderer.toneMappingExposure *= Math.pow(2, ev); };
    Wx.__droneEV = true;
  }

  function emitState(force) {
    ctx.bus.emit('drone:state', {
      active, out, pos, alt: d.pos.y - d.home.y, agl: d.pos.y - env.groundAt(d.pos.x, d.pos.z), speed: Math.hypot(d.vel.x, d.vel.z), vs: d.vel.y,
      throttle: d.phase === 'landed' ? 0 : d.throttle, mode: d.mode, battery: d.battery, phase: d.phase, recording: !!recording, autopilot: autopilot?.name || null, force,
    });
  }

  return {
    get active() { return active; }, get out() { return out; }, pos, model: d, mesh: Q.root,
    launch, exit, tour, droneTour, captions: droneTourCaptions,
    stopTour: () => stopAutopilot(true),
    autopilot: (id, o) => (id ? startAutopilot(id, o) : (stopAutopilot(true), true)),
    setView: (v) => { if (v === 'fpv' || v === 'chase') view = v; }, get view() { return view; },
    setMode: (m) => { if (MODES[m]) d.mode = m; }, setGimbal: (deg) => { gimbalPitch = Math.max(-90, Math.min(20, deg)) / DEG; }, setZoom: (z) => { zoom = Math.max(1, Math.min(4, z)); },
    setEV: (e) => { ev = Math.max(-2, Math.min(2, e)); },
    photo: () => ctx.act('photo'), record: (onOff) => (onOff === false || (onOff === undefined && recording) ? stopRecording() : Promise.resolve(startRecording())),
    get lastVideo() { return lastVideo; }, get recording() { return !!recording; },
    waypoints, limits: LIMITS,
    dispose() { Q.dispose(); flare.removeFromParent(); hud.remove(); },
  };
}
