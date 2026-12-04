// HUD SHELL (R12): nothing permanent on the left except an auto-hiding brand
// mark; one compact bottom dock (8 buttons); a context prompt by the crosshair;
// a small status chip top-right; toasts top-centre; captions above the dock.
import { logo, LOGO_URLS } from './brandassets.js';

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

export const DOCK = [
  { id: 'weather', icon: '🌤️', label: 'Weather (G)', action: 'weatherWheel' },
  { id: 'camera', icon: '🎥', label: 'Camera view (V)', action: 'view' },
  { id: 'phone', icon: '📱', label: 'Phone (P)', action: 'phone' },
  { id: 'map', icon: '🗺️', label: 'Map (M)', action: 'map' },
  { id: 'capstone', icon: '🎓', label: 'Capstone (T tour · I insight · K KPIs)', action: 'capstone' },
  { id: 'drone', icon: '🚁', label: 'Drone (B)', action: 'drone' },
  { id: 'options', icon: '⚙️', label: 'Options (O)', action: 'options' },
  { id: 'help', icon: '❔', label: 'Help (F1)', action: 'help' },
];

export function createHud(ctx) {
  const root = document.getElementById('ui');
  const brand = el('div', { id: 'brand' }, el('img', { src: LOGO_URLS.roundel, alt: 'PSO' }), el('span', {}, 'Hyderabad Flagship'));
  const status = el('div', { id: 'status', role: 'status' });
  const dock = el('nav', { id: 'dock', 'aria-label': 'Main controls' });
  const crosshair = el('div', { id: 'crosshair' });
  const prompt = el('div', { id: 'prompt', class: 'hidden' });
  const toasts = el('div', { id: 'toasts', 'aria-live': 'polite' });
  const captions = el('div', { id: 'captions', 'aria-live': 'polite' });
  const markers = el('div', { id: 'markers' });
  for (const d of DOCK) {
    const b = el('button', { 'data-id': d.id, 'aria-label': d.label, onclick: () => ctx.act(d.action) }, d.icon, el('span', { class: 'tip' }, d.label));
    dock.append(b);
  }
  root.append(markers, brand, status, dock, crosshair, prompt, toasts, captions);
  setTimeout(() => brand.classList.add('dim'), 12000);
  brand.addEventListener('mouseenter', () => brand.classList.remove('dim'));

  let promptKey = '';
  const hud = {
    root, dock, status, markers,
    toast(msg, kind = '', secs = 4) {
      const t = el('div', { class: `toast ${kind}` }); t.innerHTML = msg; toasts.prepend(t);
      while (toasts.children.length > 4) toasts.lastChild.remove();
      setTimeout(() => t.remove(), secs * 1000);
    },
    caption(text, speaker = '', secs = 3.5) {
      if (!ctx.settings.captions) return;
      const c = el('div', {}, speaker ? el('b', {}, speaker + ': ') : null, text); captions.append(c);
      while (captions.children.length > 2) captions.firstChild.remove();
      setTimeout(() => c.remove(), secs * 1000);
    },
    prompt(text, key = 'E') {
      const k = text ? key + text : '';
      if (k === promptKey) return; promptKey = k;
      if (!text) { prompt.classList.add('hidden'); return; }
      prompt.innerHTML = `<kbd>${key}</kbd>${text}`; prompt.classList.remove('hidden');
    },
    setStatus(html) { if (status.innerHTML !== html) status.innerHTML = html; },
    setDockOn(id, on) { dock.querySelector(`[data-id="${id}"]`)?.classList.toggle('on', !!on); },
    hide(on) { document.body.classList.toggle('hud-off', on); },
    isHidden: () => document.body.classList.contains('hud-off'),
  };
  ctx.toast = hud.toast; ctx.caption = hud.caption;
  return hud;
}

/** Panel manager: one modal panel at a time; Esc closes. */
export function createPanels(ctx) {
  const root = document.getElementById('ui');
  let open = null;
  const reg = new Map();
  const api = {
    register(id, def) { reg.set(id, def); },
    isOpen: (id) => (id ? open?.id === id : !!open),
    close() { if (!open) return; open.el.remove(); open.def.onClose?.(); open = null; ctx.bus.emit('ui:panel', { id: null }); },
    toggle(id, arg) { if (open?.id === id) api.close(); else api.open(id, arg); },
    open(id, arg) {
      api.close();
      const def = reg.get(id); if (!def) return;
      const p = el('div', { class: `panel ${def.cls || ''}`, role: 'dialog', 'aria-label': def.title });
      if (def.title) p.append(el('h2', {}, def.title));
      p.append(el('button', { class: 'x', 'aria-label': 'Close', onclick: () => api.close() }, '✕'));
      const body = el('div'); p.append(body);
      root.append(p);
      open = { id, el: p, def, body };
      def.render(body, arg, p);
      document.exitPointerLock?.();
      ctx.bus.emit('ui:panel', { id });
    },
    refresh() { if (open) { open.body.innerHTML = ''; open.def.render(open.body); } },
    current: () => open?.id,
  };
  return api;
}

/** Layout gate (WS14.1): visible controls inside the viewport, no overlaps, nothing over the crosshair. */
export function checkLayout() {
  const W = innerWidth, H = innerHeight;
  const ids = ['brand', 'status', 'dock', 'prompt', 'toasts', 'minimap'];
  const rects = [];
  const problems = [];
  for (const id of ids) {
    const e = document.getElementById(id); if (!e || e.classList.contains('hidden') || e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue;
    if (getComputedStyle(e).display === 'none' || getComputedStyle(e).opacity === '0') continue;
    const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    if (id === 'toasts' && !e.children.length) continue;
    rects.push({ id, r });
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) problems.push(`${id} outside viewport`);
    if (id !== 'prompt' && r.left < W / 2 + 14 && r.right > W / 2 - 14 && r.top < H / 2 + 14 && r.bottom > H / 2 - 14) problems.push(`${id} covers crosshair`);
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i].r, b = rects[j].r;
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) problems.push(`${rects[i].id} overlaps ${rects[j].id}`);
  }
  document.querySelectorAll('#dock button').forEach((b) => { const r = b.getBoundingClientRect(); if (r.right > W || r.left < 0 || r.bottom > H) problems.push('dock button clipped'); });
  return problems;
}
