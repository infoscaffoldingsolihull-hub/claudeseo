// INPUT — keyboard (remappable), mouse with pointer lock, wheel, simple touch.
// Movement is polled (input.down('forward')); one-shot actions dispatch through ctx.act().
import { FOOT, VEHICLE, DRONE, GLOBAL_IN_VEHICLE } from '../core/keymap.js';

export function createInput(ctx, canvas) {
  const keys = new Set();
  const mouse = { dx: 0, dy: 0, wheel: 0, locked: false, left: false, right: false };
  const touch = { mx: 0, my: 0, lookX: 0, lookY: 0, active: false };
  // drag-to-look: works when pointer lock is unavailable (embedded viewers, sandboxed iframes) or not yet taken
  const drag = { on: false, x: 0, y: 0, moved: 0 };
  let lockDenied = false;
  const interactive = (t) => !!t?.closest?.('button,a,input,select,textarea,label,[role="dialog"],.panel,#dock,.frame,.imark,[data-ui]');
  const map = () => ({ foot: { ...FOOT, ...(ctx.settings.keys.foot || {}) }, vehicle: { ...VEHICLE, ...(ctx.settings.keys.vehicle || {}) }, drone: DRONE });
  let M = map();
  const input = {
    mode: 'foot', // 'foot' | 'vehicle' | 'drone' | 'ui'
    keys, mouse, touch,
    remap() { M = map(); },
    codeFor(action, ctxName = 'foot') { return M[ctxName][action]; },
    down(action) {
      const m = M[input.mode === 'ui' ? 'foot' : input.mode] || M.foot;
      const c = m[action]; return c ? keys.has(c) : false;
    },
    consumeMouse() { const d = { dx: mouse.dx, dy: mouse.dy, wheel: mouse.wheel }; mouse.dx = mouse.dy = mouse.wheel = 0; return d; },
    lock() {
      if (mouse.locked || ctx.panels?.isOpen() || !canvas.requestPointerLock) return;
      // raw (unaccelerated) movement where supported: no OS-acceleration jitter; falls back silently
      let p; try { p = canvas.requestPointerLock({ unadjustedMovement: true }); } catch { p = null; }
      if (p && p.catch) p.catch(() => { try { canvas.requestPointerLock()?.catch?.(() => { lockDenied = true; }); } catch { lockDenied = true; } });
      else if (!p) { try { canvas.requestPointerLock(); } catch { lockDenied = true; } }
    },
    get dragLook() { return drag.on; },
    lastInput: performance.now(),
  };
  const typing = (e) => /input|textarea|select/i.test(e.target?.tagName) || e.target?.isContentEditable;
  addEventListener('keydown', (e) => {
    input.lastInput = performance.now();
    ctx.bus.emit('input:any');
    if (typing(e)) return;
    if (e.code === 'F1' || e.code === 'F2' || e.code === 'F3' || e.code === 'Tab') e.preventDefault();
    if (e.code === 'Space' && e.target === document.body) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    const foot = M.foot;
    // Ctrl+H hides HUD in any mode; H alone hides on foot
    if (e.code === 'KeyH' && e.ctrlKey) { e.preventDefault(); ctx.act('hideHud'); return; }
    if (e.code === 'Escape') { ctx.act('menu'); return; }
    if (ctx.exhibitKey?.(e)) return; // tour / attract mode take keys first
    if (ctx.panels?.isOpen() && ctx.panelKey?.(e)) return;
    if (input.mode === 'drone') { for (const [a, c] of Object.entries(DRONE)) if (c === e.code) { ctx.act('drone:' + a); return; } }
    if (input.mode === 'vehicle') {
      for (const [a, c] of Object.entries(M.vehicle)) if (c === e.code && !['throttle', 'brake', 'steerLeft', 'steerRight', 'boost'].includes(a)) { ctx.act('vehicle:' + a); return; }
      for (const g of GLOBAL_IN_VEHICLE) if (foot[g] === e.code) { ctx.act(g); return; }
      return;
    }
    for (const [a, c] of Object.entries(foot)) {
      if (c !== e.code) continue;
      if (['forward', 'back', 'left', 'right', 'run', 'crouch'].includes(a)) return;
      ctx.act(a); return;
    }
    if (/^Digit[0-9]$/.test(e.code)) ctx.act('digit', Number(e.code.slice(5)));
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // a click anywhere that is not on a UI control starts mouse-look (overlays above the canvas no longer block it)
  addEventListener('click', (e) => {
    input.lastInput = performance.now();
    if (interactive(e.target) || ctx.panels?.isOpen()) return;
    if (drag.moved > 6) { drag.moved = 0; return; } // that was a drag-look, not a click
    input.lock(); ctx.bus.emit('input:click');
  });
  document.addEventListener('pointerlockchange', () => { mouse.locked = document.pointerLockElement === canvas; drag.on = false; ctx.bus.emit('input:lock', mouse.locked); });
  document.addEventListener('pointerlockerror', () => { lockDenied = true; });
  addEventListener('mousemove', (e) => {
    input.lastInput = performance.now();
    if (mouse.locked) {
      // Chrome occasionally reports a single huge movement on pointer-lock entry or on high-DPI mice: drop it
      const mx = e.movementX, my = e.movementY;
      if (Math.abs(mx) > 250 || Math.abs(my) > 250) return;
      mouse.dx += mx; mouse.dy += my;
    } else if (drag.on) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      mouse.dx += dx * 1.4; mouse.dy += dy * 1.4;
    }
  });
  addEventListener('mousedown', (e) => {
    input.lastInput = performance.now(); ctx.bus.emit('input:any');
    if (e.button === 0) mouse.left = true; if (e.button === 2) mouse.right = true;
    if (!mouse.locked && !interactive(e.target) && !ctx.panels?.isOpen()) { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; }
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; drag.on = false; if (lockDenied) drag.moved = 0; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { input.lastInput = performance.now(); if (mouse.locked || !interactive(e.target)) mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  // touch: left half = move stick, right half = look
  const ids = {};
  canvas.addEventListener('touchstart', (e) => {
    input.lastInput = performance.now(); ctx.bus.emit('input:any');
    for (const t of e.changedTouches) ids[t.identifier] = { x: t.clientX, y: t.clientY, side: t.clientX < innerWidth / 2 ? 'move' : 'look', lx: t.clientX, ly: t.clientY };
    touch.active = true;
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const s = ids[t.identifier]; if (!s) continue;
      if (s.side === 'move') { touch.mx = Math.max(-1, Math.min(1, (t.clientX - s.x) / 60)); touch.my = Math.max(-1, Math.min(1, (t.clientY - s.y) / 60)); }
      else { mouse.dx += (t.clientX - s.lx) * 1.6; mouse.dy += (t.clientY - s.ly) * 1.6; s.lx = t.clientX; s.ly = t.clientY; }
    }
  }, { passive: true });
  const end = (e) => { for (const t of e.changedTouches) { if (ids[t.identifier]?.side === 'move') { touch.mx = 0; touch.my = 0; } delete ids[t.identifier]; } };
  canvas.addEventListener('touchend', end, { passive: true }); canvas.addEventListener('touchcancel', end, { passive: true });
  return input;
}
