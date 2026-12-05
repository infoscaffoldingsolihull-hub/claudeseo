// PLAYER VEHICLES (WS13.2) — the player's car and motorcycle, the views while
// driving (cockpit and chase), engine/window/lights/wipers/indicators/horn/
// handbrake, the motorcycle's lean, side-stand and helmet visor, fuelling as a
// player through the forecourt attendant, the gate events, plus the drone
// (src/player/drone.js) and the avatar customiser (src/player/avatar-customiser.js).
//
// API (ctx.services.vehicles):
//   current() -> { root, position, kind, engineOn, windowOpen, visorOpen, plate, speed, heading } | null
//   playerCar, playerBike  { kind, state, model, plate, ui, enter(), park(x,z,heading) }
//   playerPlate (text), enter(kind), exit(), view, startDrive(), drone { ... }
import * as THREE from 'three';
import { CAR, BIKE, createVehicleState, stepVehicle, collisionCircles, forwardOf, rightOf } from '../sim/vehicle.js';
import { makePlate } from '../sim/plates.js';
import { GATES, POINTS, ROUTES, ZONES } from '../site/plan.js';
import { U } from '../engine/materials.js';
import { buildCar } from './carModel.js';
import { buildBike, buildHelmet } from './bikeModel.js';
import { installDrone } from '../player/drone.js';
import { installAvatarCustomiser } from '../player/avatar-customiser.js';

const CSS = `
#drivehud{position:fixed;right:14px;bottom:14px;min-width:190px;padding:9px 12px;border-radius:14px;background:rgba(10,16,24,.62);border:1px solid rgba(255,255,255,.14);font:12px/1.35 Inter,Segoe UI,sans-serif;color:#e8eef4;backdrop-filter:blur(6px);pointer-events:none;z-index:4}
#drivehud .spd{font:800 30px/1 Inter,Segoe UI,sans-serif}#drivehud .u{opacity:.6;margin-left:4px}
#drivehud .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}#drivehud .t{padding:1px 6px;border-radius:6px;background:rgba(255,255,255,.08);opacity:.45}
#drivehud .t.on{opacity:1;background:rgba(34,224,107,.25)}#drivehud .t.warn{opacity:1;background:rgba(255,170,40,.3)}
#drivehud .fuel{height:6px;border-radius:3px;background:rgba(255,255,255,.12);margin-top:6px;overflow:hidden}#drivehud .fuel i{display:block;height:100%;background:#22E06B}
#drivehud .keys{opacity:.55;font-size:11px;margin-top:5px}
#visorfx{position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;transition:opacity .35s;background:radial-gradient(ellipse 72% 64% at 50% 46%,rgba(0,0,0,0) 60%,rgba(8,10,14,.55) 82%,rgba(8,10,14,.92) 100%)}
#visorfx canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none!important}
body.hud-off #drivehud{display:none}
@media (max-width:900px){#drivehud{bottom:76px}}
`;

export async function installVehicles(ctx) {
  const { scene, camera } = ctx;
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const rng = ctx.rng('player-vehicles');
  const carPlate = makePlate(rng, 'car'), bikePlate = makePlate(rng, 'moto');

  // ---------- models
  const carModel = buildCar({ color: 0x1c4f86, plate: carPlate, tier: ctx.tier });
  scene.add(carModel.root);
  await ctx.yield();
  const bikeModel = buildBike({ color: 0xb3161c, plate: bikePlate });
  scene.add(bikeModel.root);
  const helmet = buildHelmet({ color: 0xf2f2f2 });
  helmet.dirt = 0.45; // dusty from the commute: the Helmet Care Station cleans it
  await ctx.yield();

  const mkVeh = (kind, cfg, model, plate, x, z, heading, color) => {
    const s = createVehicleState(cfg, { x, z, heading, y: ctx.groundAt(x, z) });
    return {
      kind, cfg, model, plate, color, state: s, colliders: [], prevZ: z, position: new THREE.Vector3(x, s.y, z),
      ui: { windowOpen: false, lights: false, wipers: false, indicator: null, indHeading: 0, fuel: kind === 'car' ? 0.32 : 0.28, litres: 0, fuelling: false, parkBrake: true, standDown: kind === 'bike', braking: false },
    };
  };
  // spawn spots from the plan: the car reversed into the first parking bay at the east end (nose to the
  // parking lane, heading north); the bike on its side-stand under the motorcycle canopy, clear of both lanes
  const P = ZONES.parking, Mo = ZONES.moto;
  const CAR_SPOT = { x: P.x1 - 6, z: P.z0 + 2.6, heading: 0 };
  const BIKE_SPOT = { x: Mo.x1 - 1.2, z: Mo.z0 + 1.5, heading: Math.PI / 2 + 0.25 };
  const car = mkVeh('car', CAR, carModel, carPlate, CAR_SPOT.x, CAR_SPOT.z, CAR_SPOT.heading, 'blue');
  const bike = mkVeh('bike', BIKE, bikeModel, bikePlate, BIKE_SPOT.x, BIKE_SPOT.z, BIKE_SPOT.heading, 'red');
  const all = [car, bike];
  let current = null, view = 'chase', camYaw = 0, camPitch = -0.06, lastMouse = 0, armZoom = 0;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camTarget = new THREE.Vector3();

  function addColliders(v) {
    removeColliders(v);
    const s = v.state;
    for (const c of collisionCircles(v.cfg, s.x, s.z, s.heading)) v.colliders.push(ctx.colliders.addCircle(c.x, c.z, v.cfg.radius * (v.kind === 'car' ? 1.0 : 0.9), { y0: 0, y1: v.kind === 'car' ? 1.5 : 1.1, tag: 'player-' + v.kind }));
  }
  function removeColliders(v) { for (const c of v.colliders) ctx.colliders.remove(c); v.colliders.length = 0; }
  function pose(v) {
    const s = v.state, m = v.model;
    m.root.position.set(s.x, s.y, s.z); m.root.rotation.set(0, s.heading, 0);
    v.position.set(s.x, s.y, s.z);
  }
  function park(v, x, z, heading) {
    const s = v.state; s.x = x; s.z = z; s.heading = heading; s.y = ctx.groundAt(x, z); s.speed = 0; s.steer = 0; v.prevZ = z;
    pose(v); if (v !== current) addColliders(v);
  }
  for (const v of all) { pose(v); addColliders(v); }
  // helmet rests on the bike seat while parked
  const parkHelmet = () => { bikeModel.lean.add(helmet.root); helmet.root.position.set(0, 1.04, 0.5); helmet.root.rotation.set(0.25, 0.3, 0); helmet.root.scale.setScalar(1); };
  parkHelmet();

  // ---------- environment for the pure model
  const blockedFor = (v) => (x, z, h) => {
    if (x < -255 || x > 255 || z < -94 || z > 64.5) return true;
    for (const c of collisionCircles(v.cfg, x, z, h)) if (ctx.colliders.resolve(c.x, c.z, v.cfg.radius, v.state.y + 0.25).hit) return true;
    return false;
  };
  const envs = new Map(all.map((v) => [v, { blocked: blockedFor(v), groundAt: (x, z) => ctx.groundAt(x, z) }]));

  // ---------- avatar seating
  const avatar = () => ctx.player?.avatar;
  function seatAvatar(v) {
    const av = avatar(); if (!av) return;
    const holder = v.kind === 'car' ? v.model.body : v.model.lean;
    holder.add(av.root);
    av.root.rotation.set(0, Math.PI, 0);
    if (v.kind === 'car') {
      av.root.position.set(0.36, 0.32, 0.24);
      av.setSeat?.({ hip: 0.27, feet: [0, 0.07, 0.66], hands: [[0.17, 0.6, 0.5], [-0.17, 0.6, 0.5]] });
      av.setAnim('drive');
    } else {
      av.root.position.set(0, 0, 0.32);
      av.setSeat?.({ hip: 0.92, feet: [0, 0.3, 0.3], hands: [[0.33, 0.97, 0.56], [-0.33, 0.97, 0.56]] });
      av.setAnim('ride');
      av.head.add(helmet.root); helmet.root.position.set(0, 0.1 * (av.height / 1.72), 0); helmet.root.rotation.set(0, 0, 0); helmet.root.scale.setScalar(av.height / 1.72);
    }
    av.speed = 0;
    av.root.visible = true;
  }
  function unseatAvatar(v) {
    const av = avatar(); if (!av) return;
    scene.add(av.root); av.root.rotation.set(0, 0, 0);
    av.head.scale.setScalar(1); av.root.visible = true; if (av.mesh) av.mesh.visible = true;
    av.setSeat?.({ hip: 0.46 * (av.height / 1.72) });
    av.setAnim('idle');
    if (v.kind === 'bike') parkHelmet();
  }

  // ---------- enter / exit
  function nearestVehicle(maxD = 3.4) {
    const p = ctx.player.pos; let best = null, bd = maxD;
    for (const v of all) { const d = Math.hypot(v.state.x - p.x, v.state.z - p.z) - v.cfg.length * 0.35; if (d < bd) { bd = d; best = v; } }
    return best;
  }
  function enter(v) {
    if (!v || current || ctx.mode === 'drone') return false;
    current = v; removeColliders(v);
    ctx.player.mode = 'vehicle'; ctx.mode = 'vehicle'; ctx.input.mode = 'vehicle';
    v.ui.standDown = false; v.prevZ = v.state.z;
    seatAvatar(v);
    camYaw = 0; camPitch = -0.06;
    ctx.bus.emit('vehicle:enter', { kind: v.kind, plate: v.plate.text });
    ctx.bus.emit('camera:view', { view: view === 'cockpit' ? 'cockpit' : 'chase' });
    ctx.toast(v.kind === 'car'
      ? `In your car <b>${v.plate.text}</b> · <b>N</b> engine · <b>W/S</b> drive · <b>A/D</b> steer · <b>V</b> cockpit/chase · <b>Q</b> window · <b>F</b> step out`
      : `On your motorcycle <b>${v.plate.text}</b> · <b>N</b> engine · <b>Q</b> visor · <b>V</b> view · <b>F</b> get off`, 'good', 6);
    if (!v.state.engineOn) setTimeout(() => { if (current === v && !v.state.engineOn) ctx.toast('Press <b>N</b> to start the engine', 'info', 3); }, 2500);
    return true;
  }
  function exit({ force = false } = {}) {
    const v = current; if (!v) return false;
    if (!force && Math.abs(v.state.speed) > 1.2) { ctx.toast('Slow down and stop before stepping out', 'warn', 2.5); return false; }
    const s = v.state;
    // beside the driver's door (RHD car: right side) / the left of the bike (side-stand side); else the other side
    const r = rightOf(s.heading), f = forwardOf(s.heading);
    const sides = v.kind === 'car' ? [1, -1] : [-1, 1];
    let px = s.x, pz = s.z;
    for (const sd of sides) {
      const off = v.kind === 'car' ? 1.55 : 0.85;
      const x = s.x + r.x * off * sd + f.x * (v.kind === 'car' ? 0.1 : 0), z = s.z + r.z * off * sd + f.z * (v.kind === 'car' ? 0.1 : 0);
      if (!ctx.colliders.resolve(x, z, 0.32, 0.5).hit) { px = x; pz = z; break; }
    }
    s.speed = 0; s.engineOn = false; v.ui.parkBrake = true; v.ui.indicator = null;
    if (v.kind === 'bike') { v.ui.standDown = true; helmet.visorOpen = false; }
    current = null;
    unseatAvatar(v);
    addColliders(v);
    ctx.player.mode = 'foot'; ctx.mode = 'foot'; ctx.input.mode = 'foot';
    ctx.player.teleport(px, pz, s.heading);
    ctx.player.pitch = -0.05;
    camera.fov = ctx.settings.fov; camera.updateProjectionMatrix();
    ctx.bus.emit('vehicle:exit', { kind: v.kind });
    ctx.bus.emit('camera:view', { view: ctx.player.view });
    return true;
  }

  // foot interactables (F — Drive)
  for (const v of all) {
    ctx.addInteractable({
      id: 'player-' + v.kind, key: 'F', modes: ['foot'], r: v.kind === 'car' ? 3.0 : 2.2,
      pos: () => tmp2.set(v.state.x, 1.0, v.state.z),
      label: v.kind === 'car' ? `Drive your car · ${v.plate.text}` : `Ride your motorcycle · ${v.plate.text}`,
      enabled: () => current !== v && ctx.mode === 'foot',
      use: () => enter(v),
    });
  }

  // ---------- fuelling as a player
  const fuelCheckPos = new THREE.Vector3();
  function nearestPoint(v) {
    const kinds = v.kind === 'car' ? ['car', 'shaheen'] : ['moto'];
    let best = null, bd = Infinity;
    for (const p of POINTS) {
      if (!kinds.includes(p.kind)) continue;
      const dx = Math.abs(v.state.x - p.x), dz = Math.abs(v.state.z - p.z);
      if (dx > (v.kind === 'car' ? 2.4 : 1.6) || dz > 1.2) continue;
      const d = dx + dz; if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  let fuelJob = null;
  function requestFuel(v, point) {
    if (fuelJob) return;
    const fc = ctx.services.forecourt;
    const startFuel = v.ui.fuel, tank = v.cfg.fuelTank;
    v.ui.litres = 0; v.ui.fuelling = true; v.ui.fuelPoint = point.id; v.ui.startFuel = startFuel;
    const vehicle = { root: v.model.root, kind: v.kind === 'car' ? 'car' : 'moto', plate: v.plate.text, color: v.color, driverName: ctx.settings.playerName || 'Guest', optedIn: true, isPlayer: true, fillerSide: v.kind === 'car' ? -1 : 0 };
    const opts = { vehicle, grade: 'premier', preset: { amount: v.kind === 'car' ? 3000 : 1000 }, payment: 'fuelink', helmetCare: v.kind === 'bike' };
    if (!fc?.requestFuel) {
      // polite note; a local, clearly simulated fill keeps the gauge honest-looking
      ctx.toast('The attendant service is busy setting up — a quick <b>SIMULATED</b> fill instead.', 'info', 4);
      let litres = 0; const want = Math.min(tank * (1 - startFuel), opts.preset.amount / 265);
      fuelJob = { local: true };
      const step = () => {
        if (!fuelJob) return; litres = Math.min(want, litres + 0.6); v.ui.litres = litres; v.ui.fuel = startFuel + litres / tank;
        if (litres < want) setTimeout(step, 250); else { v.ui.fuelling = false; fuelJob = null; ctx.toast(`Filled ${litres.toFixed(2)} L (SIMULATED)`, 'good'); }
      };
      step(); return;
    }
    ctx.toast(v.kind === 'car' ? 'Attendant coming — keep the engine off. Watch the meter start at <b>0.00</b>.' : 'Attendant coming — free <b>helmet care</b> after fuelling. Engine off, please.', 'info', 4);
    fuelJob = fc.requestFuel(point.id, opts).then((r) => {
      const l = r?.litres ?? v.ui.litres;
      v.ui.litres = l; v.ui.fuel = Math.min(1, startFuel + l / tank);
      ctx.bus.emit('vehicle:fuelled', { kind: v.kind, litres: l, plate: v.plate.text });
    }).catch((e) => { ctx.toast('Fuelling stopped: ' + (e?.message || 'please try again'), 'warn'); })
      .finally(() => { v.ui.fuelling = false; fuelJob = null; fc.releasePoint?.(point.id); });
  }
  ctx.bus.on('fuel:progress', (e) => {
    const v = current || all.find((x) => x.ui.fuelling); if (!v || !v.ui.fuelling || e.isPlayer === false) return;
    if (e.litres !== undefined) { v.ui.litres = e.litres; v.ui.fuel = Math.min(1, v.ui.startFuel + e.litres / v.cfg.fuelTank); }
  });
  ctx.bus.on('pump:stop', (e) => { const v = all.find((x) => x.ui.fuelling && x.ui.fuelPoint === e.point); if (v && e.litres !== undefined) v.ui.litres = e.litres; });
  ctx.bus.on('helmet:cleaned', (e) => {
    if (e?.plate && e.plate !== bikePlate.text) return;
    let t = 0; const d0 = helmet.dirt;
    const id = setInterval(() => { t += 0.05; helmet.dirt = d0 * Math.max(0, 1 - t / 1.6); if (t >= 1.6) clearInterval(id); }, 50);
  });
  ctx.addInteractable({
    id: 'player-fuel', modes: ['vehicle'], r: 2.5, key: 'E',
    pos: () => { const v = current; if (!v) return fuelCheckPos.set(0, -99, 0); camera.getWorldDirection(tmp2); tmp2.y = 0; tmp2.normalize(); return fuelCheckPos.set(v.state.x + tmp2.x, v.state.y + 1.1, v.state.z + tmp2.z); },
    enabled: () => !!current && !fuelJob && Math.abs(current.state.speed) < 0.3 && !!nearestPoint(current),
    label: () => (current?.state.engineOn ? 'Switch the engine off first (N) — then ask for fuel' : current?.kind === 'bike' ? 'Ask the attendant to fill up (+ free helmet care)' : 'Ask the attendant to fill up'),
    use: () => {
      const v = current; if (!v) return;
      if (v.state.engineOn) { ctx.toast('<b>Switch off engine</b> before fuelling — press <b>N</b>. (HSE rule)', 'warn', 3); return; }
      const p = nearestPoint(v); if (p) requestFuel(v, p);
    },
  });

  // ---------- actions
  const on = ctx.act.on;
  on('enterExit', () => { if (ctx.mode === 'foot') { const v = nearestVehicle(); if (v) enter(v); } });
  on('vehicle:enterExit', () => exit());
  on('vehicle:interact', () => ctx.interaction?.use());
  on('vehicle:engine', () => {
    const v = current; if (!v) return;
    if (v.ui.fuelling) { ctx.toast('Not while fuelling — the engine stays off at the pump', 'warn'); return; }
    v.state.engineOn = !v.state.engineOn;
    if (v.state.engineOn) v.ui.parkBrake = false;
    ctx.toast(v.state.engineOn ? 'Engine on' : 'Engine off', '', 1.6);
    ctx.bus.emit('vehicle:engine', { kind: v.kind, on: v.state.engineOn, pos: v.position });
    try { ctx.services.audio?.play?.(v.state.engineOn ? 'engineStart' : 'engineStop', { pos: v.position, bus: 'forecourt' }); } catch { /* optional */ }
  });
  on('vehicle:window', () => {
    const v = current; if (!v) return;
    if (v.kind === 'car') { v.ui.windowOpen = !v.ui.windowOpen; ctx.toast(v.ui.windowOpen ? 'Window down — kiosks and staff can serve you' : 'Window up', '', 1.8); ctx.bus.emit('vehicle:window', { open: v.ui.windowOpen }); }
    else { helmet.visorOpen = !helmet.visorOpen; ctx.toast(helmet.visorOpen ? 'Visor up' : 'Visor down', '', 1.4); }
  });
  on('vehicle:lights', () => { const v = current; if (!v) return; v.ui.lights = !v.ui.lights; ctx.toast(v.ui.lights ? 'Headlights on' : 'Headlights off', '', 1.4); });
  on('vehicle:wipers', () => { const v = current; if (!v || v.kind !== 'car') return; v.ui.wipers = !v.ui.wipers; ctx.toast(v.ui.wipers ? 'Wipers on' : 'Wipers off', '', 1.4); });
  const indicate = (side) => { const v = current; if (!v) return; v.ui.indicator = v.ui.indicator === side ? null : side; v.ui.indHeading = v.state.heading; };
  on('vehicle:indicatorLeft', () => indicate('left'));
  on('vehicle:indicatorRight', () => indicate('right'));
  on('vehicle:horn', () => {
    const v = current; if (!v) return;
    ctx.bus.emit('traffic:horn', { pos: v.position.clone(), kind: v.kind, player: true });
    try { ctx.services.audio?.play?.('horn', { pos: v.position, bus: 'city' }); } catch { /* optional */ }
  });
  on('vehicle:handbrake', () => { const v = current; if (!v) return; if (Math.abs(v.state.speed) < 0.5) { v.ui.parkBrake = !v.ui.parkBrake; ctx.toast(v.ui.parkBrake ? 'Parking brake on' : 'Parking brake off', '', 1.2); } });
  on('view', () => {
    if (ctx.mode !== 'vehicle') return;
    view = view === 'chase' ? 'cockpit' : 'chase';
    ctx.toast(`Camera: ${view === 'cockpit' ? (current?.kind === 'bike' ? 'Rider POV' : 'Cockpit') : 'Chase'}`, '', 1.4);
    ctx.bus.emit('camera:view', { view });
  });
  function startDrive() {
    if (current) exit({ force: true });
    if (ctx.mode === 'drone') ctx.act('drone:exit');
    const [x, z] = ROUTES.entry[0];
    park(car, x, z, Math.PI / 2);
    car.state.engineOn = true; car.ui.parkBrake = false; car.ui.lights = (U.uNight.value || 0) > 0.4;
    view = 'chase';
    enter(car);
    camera.position.set(x + 9, 3, z + 1);
    ctx.toast('Drive west along the road and <b>turn left at the green IN gate</b>. The PSO app on your phone guides you.', 'good', 7);
  }
  on('startDrive', startDrive);

  // ---------- HUD while driving
  const hudEl = document.createElement('div'); hudEl.id = 'drivehud'; hudEl.style.display = 'none';
  document.getElementById('ui')?.append(hudEl);
  const visorEl = document.createElement('div'); visorEl.id = 'visorfx';
  const visorCanvas = document.createElement('canvas'); visorCanvas.width = 256; visorCanvas.height = 160; visorEl.append(visorCanvas);
  document.getElementById('ui')?.append(visorEl);
  { // dust and bug specks for the rider's view through a dirty visor
    const g = visorCanvas.getContext('2d'); const r = ctx.rng('visor');
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(170,150,120,${0.2 + r() * 0.35})`; g.beginPath(); g.arc(r() * 256, r() * 160, 0.4 + r() * 1.4, 0, 7); g.fill(); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(60,50,25,.55)'; g.beginPath(); g.ellipse(r() * 256, r() * 130, 1 + r() * 2, 0.6 + r(), r() * 3, 0, 7); g.fill(); }
  }
  let hudKey = '', rainHinted = false, hudAcc = 0;
  function updateHud(v, dt) {
    hudAcc += dt; if (hudAcc < 0.1) return; hudAcc = 0;
    const s = v.state, kmh = Math.round(Math.abs(s.speed) * 3.6);
    const gear = !s.engineOn ? 'OFF' : (s.handbrake || v.ui.parkBrake) ? 'P' : s.speed < -0.1 ? 'R' : kmh < 1 ? 'N' : 'D';
    const blink = Math.floor(ctx.time * 3) % 2 === 0;
    const t = (on, txt, warn) => `<span class="t ${on ? (warn ? 'warn' : 'on') : ''}">${txt}</span>`;
    const html = `<div><span class="spd">${kmh}</span><span class="u">km/h</span> <b style="float:right;font-size:16px;margin-top:6px">${gear}</b></div>`
      + `<div class="fuel" title="Fuel"><i style="width:${Math.round(v.ui.fuel * 100)}%;${v.ui.fuelling ? '' : v.ui.fuel < 0.15 ? 'background:#ffb020' : 'background:#5fd0ff'}"></i></div>`
      + `<div class="row">${t(v.ui.indicator === 'left' && blink, '◀')}${t(s.engineOn, 'ENG')}${t(v.ui.lights, 'LIGHTS')}${v.kind === 'car' ? t(v.ui.wipers, 'WIPE') + t(v.ui.windowOpen, 'WINDOW', true) : t(helmet.visorOpen, 'VISOR UP', true)}${t(v.ui.indicator === 'right' && blink, '▶')}</div>`
      + `<div class="keys">${v.ui.fuelling ? `Fuelling · +${(v.ui.litres || 0).toFixed(2)} L` : `${v.plate.text} · F exit · V view · H horn`}</div>`;
    if (html !== hudKey) { hudKey = html; hudEl.innerHTML = html; }
  }

  // ---------- gate events
  function gates(v) {
    const s = v.state, z0 = v.prevZ; v.prevZ = s.z;
    const plateInfo = { plate: v.plate.text, kind: v.kind === 'car' ? 'car' : 'moto', color: v.color, optedIn: true, driverName: ctx.settings.playerName || 'Guest', isPlayer: true };
    if (s.x >= GATES.in.x0 && s.x <= GATES.in.x1 && z0 < GATES.in.gantryZ && s.z >= GATES.in.gantryZ) {
      ctx.bus.emit('plate:read', { plate: v.plate.text, gate: 'in', isPlayer: true });
      ctx.bus.emit('gate:entry', { vehicle: plateInfo, lane: null });
    }
    if (s.x >= GATES.out.x0 && s.x <= GATES.out.x1 && z0 > GATES.out.gantryZ && s.z <= GATES.out.gantryZ) {
      ctx.bus.emit('plate:read', { plate: v.plate.text, gate: 'out', isPlayer: true });
      ctx.bus.emit('gate:exit', { vehicle: plateInfo, lane: null });
    }
  }

  // ---------- per-frame
  const input = ctx.input;
  let stateAcc = 0;
  ctx.addSystem('vehicles', (dt) => {
    const W = ctx.services.weather;
    for (const v of all) {
      const s = v.state, drive = v === current;
      const inp = { throttle: 0, steer: 0, boost: false, handbrake: v.ui.parkBrake };
      if (drive && !ctx.panels.isOpen()) {
        inp.throttle = (input.down('throttle') ? 1 : 0) - (input.down('brake') ? 1 : 0) - (input.touch?.my || 0);
        inp.steer = (input.down('steerLeft') ? 1 : 0) - (input.down('steerRight') ? 1 : 0) - (input.touch?.mx || 0);
        inp.boost = input.down('boost');
        inp.handbrake = v.ui.parkBrake || input.down('handbrake');
        if (v.ui.parkBrake && inp.throttle > 0 && s.engineOn) { v.ui.parkBrake = false; inp.handbrake = input.down('handbrake'); }
      }
      if (v.model.root.userData.autoWash) {
        // the AutoWash conveyor owns the car: no throttle, and the pose is read back from the model
        const r = v.model.root; s.x = r.position.x; s.z = r.position.z; s.y = ctx.groundAt(s.x, s.z); s.heading = r.rotation.y; s.speed = 0; s.steer = 0;
        v.position.set(s.x, s.y, s.z); v.ui.braking = false;
        if (v.kind === 'car') v.model.update(s, { ...v.ui, engineOn: s.engineOn, time: ctx.time, night: U.uNight.value || 0, cockpit: drive && view === 'cockpit', name: ctx.settings.playerName }, dt); else v.model.update(s, { ...v.ui }, dt);
        continue;
      }
      if (!drive && Math.abs(s.speed) < 0.01 && s.onGround && Math.abs(s.y - ctx.groundAt(s.x, s.z)) < 0.01) {
        // parked: nothing to simulate
      } else stepVehicle(s, v.cfg, inp, dt, envs.get(v));
      v.ui.braking = s.speed > 0.4 && inp.throttle < 0 || (inp.handbrake && Math.abs(s.speed) > 0.3);
      // indicator auto-cancel after the turn
      if (v.ui.indicator) { let d = s.heading - v.ui.indHeading; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.9 && Math.abs(s.steer) < 0.15) v.ui.indicator = null; }
      pose(v);
      if (drive) gates(v);
      const night = U.uNight.value || 0;
      const ui = { ...v.ui, engineOn: s.engineOn, time: ctx.time, night, cockpit: drive && view === 'cockpit', name: ctx.settings.playerName };
      if (v.kind === 'car') {
        ui.phone = phoneContent(v); ui.phoneKey = JSON.stringify(ui.phone);
        v.model.update(s, ui, dt);
      } else v.model.update(s, ui, dt);
    }
    helmet.update(dt);
    ctx.exposureBias = current && current.kind === 'car' && view === 'cockpit' ? 1.12 : 1; // the cabin is shaded by the roof: lift exposure a touch (weather.js applies it)
    if (!current) { hudEl.style.display = 'none'; visorEl.style.opacity = '0'; return; }
    const v = current, s = v.state;
    // the avatar rides along (player.js hides it while not on foot; it runs before us)
    const av = avatar();
    if (av) {
      if (av.root.parent !== (v.kind === 'car' ? v.model.body : v.model.lean)) seatAvatar(v);
      av.root.visible = view !== 'cockpit'; if (av.mesh) av.mesh.visible = view !== 'cockpit'; av.speed = 0; // hidden in the cockpit so the eye never clips the body av.setAnim(v.kind === 'car' ? 'drive' : 'ride');
      av.head.scale.setScalar(view === 'cockpit' ? 0.001 : 1);
      av.update(dt);
    }
    if (ctx.mode === 'drone') { hudEl.style.display = 'none'; visorEl.style.opacity = '0'; return; }
    // visor grime builds up slowly while riding with the visor down
    if (v.kind === 'bike' && !helmet.visorOpen) helmet.dirt = Math.min(0.8, helmet.dirt + Math.abs(s.speed) * dt * 0.00012);
    // rain: suggest the wipers once per shower
    const rain = W ? (W.state.rainOverride ?? W.state.cond.rain) : 0;
    if (v.kind === 'car' && rain > 0.15 && !v.ui.wipers && !rainHinted) { rainHinted = true; ctx.toast('It is raining — press <b>R</b> for the wipers', 'info', 4); }
    if (rain < 0.05) rainHinted = false;
    if ((U.uNight.value || 0) > 0.55 && !v.ui.lights && s.engineOn && Math.abs(s.speed) > 3 && !v.ui.lightsHinted) { v.ui.lightsHinted = true; ctx.toast('It is dark — press <b>L</b> for headlights', 'info', 4); }
    updateCamera(v, dt);
    hudEl.style.display = ''; updateHud(v, dt);
    visorEl.style.opacity = v.kind === 'bike' && view === 'cockpit' && !helmet.visorOpen ? String(0.55 + helmet.dirt * 0.5) : '0';
    visorCanvas.style.opacity = String(Math.min(1, helmet.dirt * 1.6));
    ctx.focusPoint.copy(v.position); ctx.playerPos.copy(v.position);
    ctx.player.pos.copy(v.position);
    stateAcc += dt;
    if (stateAcc > 0.2) { stateAcc = 0; ctx.bus.emit('vehicle:state', { kind: v.kind, speed: s.speed, engineOn: s.engineOn, pos: v.position, throttle: input.down('throttle') ? 1 : 0, player: true }); }
  }, { order: 12 });

  function phoneContent(v) {
    const s = v.state, name = ctx.settings.playerName || 'Guest';
    if (v.ui.fuelling) return { title: 'Fuelling · Premier', line1: `+${(v.ui.litres || 0).toFixed(2)} L so far`, line2: 'Paying with Fuelink (SIMULATED)', icon: '⛽' };
    if (s.z < -65) return { title: `Hello ${name}`, line1: 'PSO Hyderabad Flagship ahead on the left', line2: s.x > 72 ? 'Turn left at the green IN gate' : 'Exit behind you — next time!', icon: s.x > 72 ? '⬅' : '⬆' };
    const p = nearestPoint(v);
    if (p && Math.abs(s.speed) < 0.3) return { title: `Pump ${p.mpdNo}`, line1: s.engineOn ? 'Switch the engine OFF to fuel' : 'Press E: ask the attendant', line2: v.ui.windowOpen ? 'Window down: order from the kiosk' : 'Window down (Q) to order', icon: s.engineOn ? '⏻' : '⛽' };
    return { title: `Welcome, ${name}`, line1: 'Follow the green lane dots to a free pump', line2: 'Engine off at the pump · window down to order', icon: '⬆' };
  }

  // ---------- cameras
  function updateCamera(v, dt) {
    const m = input.consumeMouse();
    const sens = 0.0022 * (ctx.settings.sensitivity || 1);
    if (m.dx || m.dy) lastMouse = ctx.time;
    camYaw -= m.dx * sens; camPitch -= m.dy * sens * (ctx.settings.invertY ? -1 : 1);
    if (m.wheel && view === 'chase') armZoom = Math.max(-2, Math.min(5, armZoom + m.wheel * 0.5));
    const s = v.state;
    if (ctx.time - lastMouse > 1.5 && Math.abs(s.speed) > 1.5) { camYaw *= 1 - Math.min(1, dt * 1.8); camPitch += (-0.06 - camPitch) * Math.min(1, dt * 1.5); }
    camYaw = Math.atan2(Math.sin(camYaw), Math.cos(camYaw));
    if (view === 'cockpit') {
      camYaw = Math.max(-2.2, Math.min(2.2, camYaw)); camPitch = Math.max(-1.0, Math.min(0.7, camPitch));
      const holder = v.kind === 'car' ? v.model.body : v.model.lean;
      holder.updateWorldMatrix(true, false);
      tmp.copy(v.model.eye); if (v.kind === 'bike') tmp.y = 0.84 + (avatar()?.height || 1.72) * 0.4;
      holder.localToWorld(tmp);
      camera.position.copy(tmp);
      camera.rotation.set(camPitch + (v.kind === 'car' ? -s.bodyPitch : 0), s.heading + camYaw, v.kind === 'bike' ? -s.lean * 0.6 : s.bodyRoll * 0.5, 'YXZ');
      const fovT = v.kind === 'car' ? Math.max(68, ctx.settings.fov) : ctx.settings.fov;
      if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov += (fovT - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
    } else {
      camPitch = Math.max(-0.6, Math.min(0.9, camPitch));
      const d = (v.kind === 'car' ? 6.4 : 4.4) + armZoom, h = v.kind === 'car' ? 2.3 : 1.9;
      const yaw = s.heading + camYaw;
      const cp = Math.cos(-camPitch + 0.12), sp = Math.sin(-camPitch + 0.12);
      tmp.set(s.x + Math.sin(yaw) * d * cp, s.y + h * 0.6 + d * sp + 0.8, s.z + Math.cos(yaw) * d * cp);
      // keep the camera out of colliders and above the ground
      const res = ctx.colliders.resolve(tmp.x, tmp.z, 0.3, tmp.y - 1.2);
      if (res.hit) { tmp.x = res.x; tmp.z = res.z; }
      tmp.y = Math.max(tmp.y, ctx.groundAt(tmp.x, tmp.z) + 0.6);
      camera.position.lerp(tmp, Math.min(1, dt * 7));
      camTarget.set(s.x - Math.sin(s.heading) * 1.2, s.y + (v.kind === 'car' ? 1.15 : 1.05), s.z - Math.cos(s.heading) * 1.2);
      camera.lookAt(camTarget);
      const fovT = ctx.settings.fov + Math.min(8, Math.max(0, Math.abs(s.speed) - 8) * 0.8);
      if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov += (fovT - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
    }
  }

  // ---------- public API
  const pub = (v) => ({
    kind: v.kind, get state() { return v.state; }, model: v.model, plate: v.plate.text, ui: v.ui,
    enter: () => enter(v), park: (x, z, h) => park(v, x, z, h), get position() { return v.position; },
  });
  const api = {
    current() {
      const v = current; if (!v) return null;
      return { root: v.model.root, position: v.position, kind: v.kind, engineOn: v.state.engineOn, windowOpen: v.kind === 'car' ? v.ui.windowOpen : helmet.visorOpen,
        visorOpen: helmet.visorOpen, plate: v.plate.text, speed: v.state.speed, heading: v.state.heading, fuel: v.ui.fuel, color: v.color };
    },
    playerCar: pub(car), playerBike: pub(bike), playerPlate: carPlate.text, playerBikePlate: bikePlate.text, spots: { car: CAR_SPOT, bike: BIKE_SPOT },
    enter: (kind) => enter(kind === 'bike' ? bike : car), exit: (o) => exit(o), startDrive,
    getView: () => view, setView(v) { if (v === 'cockpit' || v === 'chase') view = v; },
    helmet, requestFuel: () => { const v = current; const p = v && nearestPoint(v); if (p && !v.state.engineOn) requestFuel(v, p); return !!p; },
  };
  api.drone = await installDrone(ctx, api);
  installAvatarCustomiser(ctx);
  ctx.services.vehicles = api; // early so the drone/customiser and other modules can see it
  return api;
}
