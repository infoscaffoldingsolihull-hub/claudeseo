// ANIMAL INTERACTION — E opens a keyboard-accessible radial menu (Feed with
// species-appropriate food only / Pet / Info / Ride / Close). Feeding goes
// through the pure satiety rules (src/sim/animal.js: full animals refuse,
// "overfeeding is unhealthy"); petting is hold-left-mouse with
// temperament-based responses; horses can be ridden at walk/trot (canter
// only with calm assist off; never gallop), with no whip anywhere.
// Emits 'animal:fed' and 'animal:petted' on ctx.bus.
import * as THREE from 'three';
import { eat, pet, refusalText, isWalkable } from '../sim/animal.js';
import { rideStep, gaitSpeed } from '../sim/gait.js';
import { FOOD_ICON } from './species.js';
import { PARK } from '../world/park/layout.js';
const clampPark = (x, z) => [Math.max(PARK.x0 + 0.6, Math.min(PARK.x1 - 0.6, x)), Math.max(PARK.z0 + 0.4, Math.min(PARK.z1 - 0.4, z))];

const FOOD_NAME = { carrot: 'carrot', hay: 'hay', seed: 'seed mix', grain: 'grain', lettuce: 'lettuce', pellets: 'deer pellets', treat: 'dog treat', greens: 'leafy greens' };
const RESPONSE = {
  leanIn: (n) => `${n} leans into your hand.`, tailWag: (n) => `${n} wags happily.`, purr: (n) => `${n} purrs contentedly.`,
  nuzzle: (n) => `${n} nuzzles your palm.`, earsBack: (n) => `${n} puts its ears back. Give it a little space and stay still.`,
  walkAway: (n) => `${n} has had enough for now and wanders off.`, watchOnly: (n) => `${n} is a watch-only resident. Please admire from a distance.`,
  sleepy: (n) => `${n} is asleep. Let it rest.`,
};

export function installAnimalInteraction(ctx, fauna) {
  const { animals } = fauna;
  const css = document.createElement('style');
  css.textContent = `.panel.animal-radial{width:min(420px,92vw)}.ar-ring{position:relative;width:300px;height:300px;margin:6px auto}
  .ar-ring button{position:absolute;width:104px;min-height:44px;transform:translate(-50%,-50%);border-radius:22px;border:1px solid #fff3;background:#1d2733e6;color:#fff;font:600 13px/1.2 system-ui;padding:6px 8px;cursor:pointer}
  .ar-ring button:focus-visible,.ar-ring button:hover{outline:3px solid #ffd34d;background:#2c3c50}.ar-ring button[disabled]{opacity:.45;cursor:not-allowed}
  .ar-hub{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;font:13px/1.3 system-ui;color:#dfe6ee;width:110px}
  .ar-hub b{display:block;font-size:15px;color:#fff}.ar-help{font-size:12px;opacity:.8;text-align:center;margin:0}
  #pet-hand{position:fixed;left:50%;top:56%;transform:translate(-50%,-50%);font:28px system-ui;pointer-events:none;z-index:30;filter:drop-shadow(0 1px 2px #000a);transition:transform .15s}
  #pet-hand.stroke{transform:translate(-50%,-44%) rotate(-8deg)} #pet-meter{position:fixed;left:50%;top:62%;transform:translateX(-50%);width:120px;height:6px;background:#0006;border-radius:3px;pointer-events:none;z-index:30}
  #pet-meter i{display:block;height:100%;background:#ffd34d;border-radius:3px;width:0}`;
  document.head.append(css);
  const hidden = () => ctx.settings.animalFree;

  /* ---------------- per-animal interactables */
  const removers = [];
  for (const a of animals) {
    removers.push(ctx.addInteractable({
      id: 'animal-' + a.id, kind: 'animal', pos: () => ({ x: a.pos.x, y: a.pos.y + a.size * 0.8, z: a.pos.z }), r: a.aviary ? 3.2 : Math.max(1.7, a.size * 2.2), modes: ['foot'],
      label: () => `Visit ${a.name} the ${a.breed}`, enabled: () => !hidden() && a.active !== false && a.body.root.visible,
      use: () => openMenu(a),
    }));
  }

  /* ---------------- radial menu */
  const cardFor = (a) => ({ species: a.species, breed: a.breed, facts: a.spec.facts || [], foods: a.prof.foods });
  function items(a) {
    const list = [];
    const foods = a.prof.watchOnly ? [] : a.prof.foods;
    for (const f of foods.slice(0, 3)) list.push({ label: `${FOOD_ICON[f] || ''} Feed ${FOOD_NAME[f] || f}`, act: () => feed(a, f) });
    if (!foods.length) list.push({ label: a.species === 'cat' ? 'Feed (keepers only)' : 'Feed (not allowed)', disabled: true, act: () => {} });
    list.push({ label: a.prof.watchOnly ? 'Pet (watch only)' : '✋ Pet', disabled: a.prof.watchOnly, act: () => startPet(a) });
    list.push({ label: 'ℹ Info', act: () => ctx.panels.open('animal-info', a) });
    if (a.rideable) list.push({ label: '🐎 Ride', act: () => startRide(a), disabled: a.brain.state === 'sleep' });
    list.push({ label: 'Close', act: () => {} });
    return list;
  }
  ctx.panels.register('animal-menu', {
    title: '', cls: 'animal-radial',
    render(body, a) {
      if (!a) return;
      const its = items(a);
      const ring = document.createElement('div'); ring.className = 'ar-ring'; ring.setAttribute('role', 'menu');
      const hub = document.createElement('div'); hub.className = 'ar-hub';
      hub.innerHTML = `<b>${a.name}</b>${a.breed}<br><small>${moodText(a)}</small>`; ring.append(hub);
      const btns = its.map((it, i) => {
        const ang = -Math.PI / 2 + (i / its.length) * Math.PI * 2;
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem');
        b.textContent = `${i + 1}. ${it.label}`; b.style.left = `${150 + Math.cos(ang) * 112}px`; b.style.top = `${150 + Math.sin(ang) * 112}px`;
        if (it.disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
        b.addEventListener('click', () => { ctx.panels.close(); it.act(); });
        ring.append(b); return b;
      });
      const help = document.createElement('p'); help.className = 'ar-help'; help.textContent = 'Arrow keys or Tab to choose, Enter to select, 1-9 shortcut, Esc to close.';
      body.append(ring, help);
      ring.addEventListener('keydown', (e) => {
        const i = btns.indexOf(document.activeElement);
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); focusNext(btns, i, 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); focusNext(btns, i, -1); }
        else if (/^[1-9]$/.test(e.key)) { const b = btns[Number(e.key) - 1]; if (b && !b.disabled) { e.preventDefault(); e.stopPropagation(); b.click(); } }
        else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); e.stopPropagation(); ctx.panels.close(); }
      });
      setTimeout(() => (btns.find((b) => !b.disabled) || btns[btns.length - 1]).focus(), 0);
    },
  });
  const focusNext = (btns, i, d) => { const n = btns.length; for (let k = 1; k <= n; k++) { const b = btns[(i + d * k + n * 4) % n]; if (!b.disabled) { b.focus(); return; } } };
  function moodText(a) { const b = a.brain; const sat = b.satiety > a.prof.full ? 'full' : b.satiety > 0.5 ? 'content' : 'peckish'; return `${a.state} · ${a.mood} · ${sat}`; }
  function openMenu(a) { if (hidden()) return; ctx.panels.open('animal-menu', a); }

  /* ---------------- info card */
  ctx.panels.register('animal-info', {
    title: 'Meet the residents',
    render(body, a) {
      if (!a) return; const c = cardFor(a);
      const foods = c.foods.length ? c.foods.map((f) => FOOD_NAME[f] || f).join(', ') : (a.species === 'cat' ? 'fed by the keepers only' : 'not fed by visitors');
      body.innerHTML = `<h3 style="margin:.2em 0">${a.name} <small style="opacity:.7">${c.breed}</small></h3>
        <p>Right now: <b>${a.state}</b>, feeling <b>${a.mood}</b>.</p>
        <ul>${c.facts.map((f) => `<li>${f}</li>`).join('')}</ul>
        <p><b>Visitor food:</b> ${foods}. ${a.prof.watchOnly ? 'Watch only: please do not touch.' : ''}</p>
        <p class="small" style="opacity:.75">Park rules: no chasing or shouting, only the foods offered here (never bread), stop when an animal walks away. Keepers check every animal twice a day.</p>`;
    },
  });

  /* ---------------- feeding */
  function feed(a, food) {
    const r = eat(a.brain, a.prof, food);
    if (!r.ok) { ctx.toast(refusalText(r.reason, a.name, FOOD_NAME[food] || food), r.reason === 'full' ? 'warn' : '', 4); return; }
    a.state = a.brain.state; a.mood = a.brain.mood;
    a.body.pose && (a.body.pose.look = ctx.playerPos);
    ctx.caption(`${a.name} happily eats the ${FOOD_NAME[food] || food}.`, '', 3);
    ctx.bus.emit('animal:fed', { id: a.id, name: a.name, species: a.species, food, satiety: r.satiety });
  }

  /* ---------------- petting (hold left mouse) */
  let petting = null, petHold = 0, petCool = 0; let handEl = null, meterEl = null;
  function startPet(a) {
    petting = a; petHold = 0; petCool = 0;
    if (!handEl) { handEl = document.createElement('div'); handEl.id = 'pet-hand'; handEl.textContent = '✋'; handEl.setAttribute('aria-hidden', 'true'); meterEl = document.createElement('div'); meterEl.id = 'pet-meter'; meterEl.innerHTML = '<i></i>'; }
    document.body.append(handEl, meterEl);
    ctx.toast(`Hold the <b>left mouse button</b> to stroke ${a.name} gently. Step away to stop.`, '', 4);
  }
  function stopPet() { petting = null; handEl?.remove(); meterEl?.remove(); }
  ctx.addSystem('animal-pet', (dt) => {
    if (!petting) return;
    const a = petting; const d = Math.hypot(a.pos.x - ctx.playerPos.x, a.pos.z - ctx.playerPos.z);
    if (d > Math.max(2.6, a.size * 3) || ctx.mode !== 'foot' || hidden()) { stopPet(); return; }
    petCool -= dt;
    const held = ctx.input.mouse.left && !ctx.panels.isOpen();
    handEl.classList.toggle('stroke', held && Math.sin(ctx.time * 6) > 0);
    if (held && petCool <= 0) petHold += dt; else petHold = Math.max(0, petHold - dt * 2);
    meterEl.firstChild.style.width = `${Math.min(100, petHold / 1.2 * 100)}%`;
    if (petHold >= 1.2) {
      petHold = 0; petCool = 0.8;
      const r = pet(a.brain, a.prof, ctx.rng('pet-' + a.id + ctx.frame));
      a.state = a.brain.state; a.mood = a.brain.mood;
      ctx.caption((RESPONSE[r] || RESPONSE.leanIn)(a.name), '', 3);
      if ((r === 'tailWag' || r === 'purr' || r === 'nuzzle') && a.spec.vocal && a.spec.vocal !== 'none') { a.vocal = r === 'purr' ? 'purr' : a.spec.vocal; a.vocalT = ctx.time; }
      ctx.bus.emit('animal:petted', { id: a.id, name: a.name, species: a.species, response: r });
      if (r === 'walkAway' || r === 'watchOnly' || r === 'sleepy') stopPet();
    }
  });

  /* ---------------- riding */
  let ride = null;
  // calm assist: ponies and calm mode stay at walk/trot; the big horses may canter. Never gallop.
  const assist = (a) => ctx.settings.calm || /^pony/.test(a.spec.id || '') || a.size < 1.3;
  const camOff = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  function startRide(a) {
    if (ride || ctx.mode !== 'foot') return;
    if (a.brain.state === 'sleep') { ctx.toast(refusalText('asleep', a.name), '', 3); return; }
    const p = ctx.player;
    ride = { a, gait: 'stand', speed: 0, yaw: a.heading, camYaw: a.heading + Math.PI, camPitch: 0.25, prevW: false, prevS: false };
    ctx.mode = 'ride'; p.mode = 'vehicle-visible';
    p.avatar.setAnim('ride'); p.avatar.speed = 0;
    a.brain.state = 'ridden'; a.state = 'ridden';
    if (a.groom) a.paused = true;
    ctx.toast(`Riding ${a.name}. <b>W</b>/<b>S</b> step the gait up or down, <b>A</b>/<b>D</b> steer, mouse to look, <b>E</b> to dismount. ${assist(a) ? 'Calm assist keeps it to walk and trot.' : 'Canter is the top gait; there is no gallop.'}`, '', 6);
    ctx.bus.emit('animal:ride', { id: a.id, on: true });
  }
  function dismount() {
    if (!ride) return; const a = ride.a; const p = ctx.player;
    const yaw = a.heading; let x = a.pos.x + Math.cos(yaw) * 1.2, z = a.pos.z - Math.sin(yaw) * 1.2;
    const r = ctx.colliders.resolve(x, z, 0.35, 0.3); [x, z] = clampPark(r.x, r.z);
    ctx.mode = 'foot'; p.mode = 'foot'; p.avatar.setAnim('idle');
    p.teleport(x, z, ride.camYaw);
    a.brain.state = 'idle'; a.brain.t = 0; a.brain.dur = 3; a.state = 'idle'; a.speed = 0; a.paused = false;
    if (a.onTrack) { let best = 0, bd = 1e9; fauna.track.forEach(([tx, tz], i) => { const d = (tx - a.pos.x) ** 2 + (tz - a.pos.z) ** 2; if (d < bd) { bd = d; best = i; } }); a.trackI = best; }
    ctx.bus.emit('animal:ride', { id: a.id, on: false });
    ride = null;
  }
  ctx.addInteractable({ id: 'animal-dismount', kind: 'animal', pos: () => (ride ? ride.a.pos : { x: 1e6, y: 0, z: 1e6 }), r: 6, modes: ['ride'], label: () => `Dismount ${ride?.a.name || ''}`, enabled: () => !!ride, use: () => dismount() });
  ctx.addSystem('animal-ride', (dt) => {
    if (!ride) return;
    if (ctx.mode !== 'ride' || hidden()) { if (ctx.mode === 'ride' || hidden()) dismount(); else { ride.a.brain.state = 'idle'; ride.a.paused = false; ride = null; } return; }
    const a = ride.a; const inp = ctx.input; const p = ctx.player;
    // gait steps on W / S presses (edges); the horse never gallops
    const w = inp.down('forward'), s = inp.down('back');
    if (w && !ride.prevW) ride.gait = rideStep(ride.gait, 1, assist(a));
    if (s && !ride.prevS) ride.gait = rideStep(ride.gait, -1, assist(a));
    ride.prevW = w; ride.prevS = s;
    const L = a.body.dims.legLen;
    const want = ride.gait === 'stand' ? 0 : gaitSpeed(ride.gait, L) * (ride.gait === 'walk' ? 0.9 : 1);
    ride.speed += (want - ride.speed) * Math.min(1, dt * 1.4);
    const steerIn = (inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0);
    a.heading -= steerIn * dt * (0.9 + 0.3 / Math.max(0.6, ride.speed));
    // rides stay on the pony-ring track (the garden is too small for a free ride)
    const nx = a.pos.x + Math.sin(a.heading) * ride.speed * dt, nz = a.pos.z + Math.cos(a.heading) * ride.speed * dt;
    if (fauna.track?.length) { // gentle auto-steer along the ring so A/D only fine-tune
      let bi = 0, bd = 1e9; const T = fauna.track; for (let i = 0; i < T.length; i++) { const d = (T[i][0] - a.pos.x) ** 2 + (T[i][1] - a.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } }
      const n = T[(bi + 2) % T.length], p0 = T[(bi + T.length - 2) % T.length];
      let th = Math.atan2(n[0] - p0[0], n[1] - p0[1]); if (Math.cos(th - a.heading) < 0) th += Math.PI;
      const dh = Math.atan2(Math.sin(th - a.heading), Math.cos(th - a.heading)); a.heading += dh * Math.min(1, dt * 2.2);
    }
    const g = a.habitat?.grid || fauna.grids.ring;
    if (isWalkable(g, nx, nz)) { a.pos.x = nx; a.pos.z = nz; }
    else { ride.speed *= 0.3; if (ride.gait !== 'stand' && ride.speed < 0.2) { ride.gait = 'walk'; } }
    a.pos.y = ctx.groundAt(a.pos.x, a.pos.z); a.speed = ride.speed;
    a.body.root.rotation.y = a.heading;
    a.body.pose.look = null;
    a.body.target.graze = 0; a.body.target.lie = 0; a.body.target.sit = 0; a.body.target.alert = 0;
    a.body.update(dt, { near: 0 });
    // rider: the player's own avatar in the saddle
    const av = p.avatar; const dims = a.body.dims;
    a.body.bones.pelvis.getWorldPosition(tmp);
    const hip = 0.46 * av.height / 1.72;
    av.root.position.set(a.pos.x + Math.sin(a.heading) * dims.len * 0.12, tmp.y + dims.cd * 0.5 + 0.06 - hip, a.pos.z + Math.cos(a.heading) * dims.len * 0.12);
    av.root.rotation.y = a.heading; av.setAnim('ride'); av.speed = 0; av.root.visible = true; av.update(dt);
    p.pos.set(a.pos.x, a.pos.y, a.pos.z);
    // camera: orbit behind the horse
    const m = inp.consumeMouse(); const sens = 0.0022 * (ctx.settings.sensitivity || 1);
    ride.camYaw -= m.dx * sens; ride.camPitch = Math.max(-0.2, Math.min(0.9, ride.camPitch + m.dy * sens * (ctx.settings.invertY ? -1 : 1)));
    if (Math.abs(m.dx) < 0.5) { let d = (a.heading + Math.PI) - ride.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); ride.camYaw += d * Math.min(1, dt * 0.8 * Math.min(1, ride.speed)); }
    const dist = 4.6 + L;
    camOff.set(Math.sin(ride.camYaw) * Math.cos(ride.camPitch) * dist, 1.2 + Math.sin(ride.camPitch) * dist, Math.cos(ride.camYaw) * Math.cos(ride.camPitch) * dist);
    look.set(a.pos.x, a.pos.y + dims.sh + 0.8, a.pos.z);
    tmp.copy(look).add(camOff); tmp.y = Math.max(tmp.y, ctx.groundAt(tmp.x, tmp.z) + 0.4);
    ctx.camera.position.lerp(tmp, Math.min(1, dt * 8)); ctx.camera.lookAt(look);
    ctx.focusPoint.copy(a.pos); ctx.playerPos.copy(a.pos);
  }, { order: 12 });

  return {
    feed, startPet, stopPet, startRide, dismount, openMenu,
    get riding() { return ride?.a || null; }, get petting() { return petting; },
    dispose() { for (const r of removers) r(); stopPet(); css.remove(); },
  };
}
