// IN-GAME PHONE (WS8.4, key P): lock screen, notifications, home screen and apps —
// PSO app concept mock-up, Fuelink concept mock-up, Camera, Weather, Music, Map, Settings.
// DOM overlay at the bottom-right, kept clear of the dock and the status chip.
import { el } from '../ui/hud.js';
import { LOGO_URLS } from '../ui/brandassets.js';
import { CATEGORIES, itemsIn, itemById, OPTIONS, defaultOpts, unitPrice, priceCart, addToCart, fmtPKR, PRICE_LABEL, optsLabel } from '../sim/menu.js';
import { PAYMENTS } from '../sim/orders.js';
import { CATEGORIES as COMPLAINT_CATS } from '../sim/complaints.js';
import { GRADE_NAMES, monthName } from '../sim/fuelink.js';
import { TIERS } from '../sim/loyalty.js';
import { drawItemArt, weatherGlyph } from './draw.js';
import { encodeQR, drawQR } from './qr.js';
import { PHONE_CSS } from './phonecss.js';
import { ZONES, ISLANDS, SITE } from '../site/plan.js';
import CAP from '../data/capstone.json';
import PRICES from '../data/prices.json';

export const DISCLAIMER = 'Concept mock-up for a student project — not the live PSO app';
const artCache = {};
function art(key) {
  if (artCache[key]) return artCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 88; const g = c.getContext('2d');
  drawItemArt(g, key, 44, 46, 84, 0.6);
  return (artCache[key] = c.toDataURL());
}
function qrCanvas(text, px = 180) { const c = document.createElement('canvas'); c.width = c.height = px; drawQR(c.getContext('2d'), encodeQR(text), 0, 0, px); c.style.cssText = `width:${px}px;height:${px}px;border-radius:10px;display:block;margin:6px auto`; return c; }
const fmtT = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const STATUS_TXT = { created: 'Awaiting payment', paid: 'Paid', received: 'Received', preparing: 'Preparing', ready: 'Ready', 'out-to-car': 'Runner on the way', 'at-counter': 'At the counter', delivered: 'Delivered', cancelled: 'Cancelled' };

export function installPhone(ctx, app) {
  if (!document.getElementById('pso-phone-css')) { const s = document.createElement('style'); s.id = 'pso-phone-css'; s.textContent = PHONE_CSS; document.head.append(s); }
  const S = ctx.settings;
  const state = { open: false, locked: true, app: null, page: null, arg: null, cart: [], deliverTo: 'car', notifs: [], large: false, hc: false, lang: 'en', notifOn: true, receipts: [], alerts: [], fastLane: null, washBooking: null, careBooking: null, shaheenRes: null, cat: null, item: null, opts: {}, flPage: 'dash' };
  const root = el('div', { id: 'pso-phone', class: 'off', role: 'dialog', 'aria-label': 'Phone' });
  const frame = el('div', { class: 'frame' }); const scr = el('div', { class: 'scr' });
  const sb = el('div', { class: 'sb' }); const notch = el('div', { class: 'notch' });
  const body = el('div', { class: 'body' }); const tabs = el('div', { class: 'tabs hidden' });
  const hb = el('div', { class: 'hb', title: 'Home', onclick: () => go(null) }, el('i'));
  const hint = el('div', { class: 'hint' }, 'P closes · Esc frees the mouse');
  scr.append(notch, sb, body, tabs, hb); frame.append(scr); root.append(frame, hint);
  (document.getElementById('ui') || document.body).append(root);
  let live = [];
  let bannerEl = null, bannerT = 0, safetyEl = null;

  /* ---------- layout: keep clear of #dock and #status ---------- */
  function layout() {
    const W = innerWidth, H = innerHeight, dock = document.getElementById('dock');
    const dr = dock?.getBoundingClientRect();
    const baseW = 318, baseH = 650;
    let bottom = 14;
    const phoneLeftAt1 = W - 14 - baseW;
    if (dr && dr.right > phoneLeftAt1 - 8) bottom = Math.max(14, H - dr.top + 10);
    const avail = H - bottom - 62; // stay below the status chip
    const sc = Math.max(0.5, Math.min(1, avail / baseH, (W * 0.5) / baseW));
    root.style.setProperty('--ps', sc);
    root.style.bottom = bottom + 'px';
    root.style.transform = `scale(${sc})`;
  }
  addEventListener('resize', layout); layout();

  /* ---------- helpers ---------- */
  const B = (label, fn, cls = '') => el('button', { class: `b ${cls}`, onclick: (e) => { e.stopPropagation(); fn(); } }, label);
  const disc = () => el('div', { class: 'disc' }, DISCLAIMER);
  const head = (title, backTo, color) => { const h = el('div', { class: 'ah', style: color ? `background:${color}` : '' }, el('button', { 'aria-label': 'Back', onclick: () => (backTo === undefined ? go(null) : backTo()) }, '‹'), el('h3', {}, title)); return h; };
  const card = (...k) => el('div', { class: 'card' }, ...k);
  function notify(title, text, appId = null, { toast = true } = {}) {
    const n = { title, text, app: appId, t: ctx.time, hour: ctx.services.weather?.state?.hour ?? 12 };
    state.notifs.unshift(n); if (state.notifs.length > 12) state.notifs.pop();
    if (!state.notifOn) return;
    if (state.open) showBanner(n); else if (toast) ctx.toast(`📱 <b>${title}</b> — ${text}`, '', 5);
    if (state.open && state.locked) render();
  }
  function showBanner(n) {
    bannerEl?.remove(); bannerEl = el('div', { class: 'banner', onclick: () => { bannerEl?.remove(); bannerEl = null; if (n.app) go(n.app, n.page); } }, el('b', {}, n.title), el('div', {}, n.text));
    scr.append(bannerEl); bannerT = 0;
  }
  function weatherNow() { return app.info.weather(); }

  /* ---------- navigation ---------- */
  function go(appId, page = null, arg = null) { state.app = appId; state.page = page; state.arg = arg; state.locked = false; render(); body.scrollTop = 0; }
  function render() {
    live = []; body.innerHTML = ''; tabs.innerHTML = ''; tabs.classList.add('hidden');
    root.classList.toggle('large', state.large); root.classList.toggle('hc', state.hc);
    scr.style.background = '';
    if (state.locked) { renderLock(); return; }
    const r = { pso: renderPSO, fuelink: renderFuelink, camera: renderCamera, weather: renderWeather, music: renderMusic, map: renderMap, settings: renderSettings }[state.app];
    if (r) r(); else renderHome();
    if (state.app) body.append(disc());
  }
  function statusBar() {
    const h = ctx.services.weather?.state?.hour ?? 12;
    sb.innerHTML = ''; sb.append(el('span', {}, fmtT(h)), el('span', {}, '▂▄▆ 4G  ', el('span', {}, '82%')));
  }

  /* ---------- lock + home ---------- */
  function renderLock() {
    const W = weatherNow(); const h = ctx.services.weather?.state?.hour ?? 12;
    const doy = Math.round(ctx.services.weather?.state?.doy ?? 116);
    const d = new Date(Date.UTC(2026, 0, doy)); const date = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    const wc = document.createElement('canvas'); wc.width = wc.height = 64; weatherGlyph(wc.getContext('2d'), W.summary, 32, 32, 60, 0, W.night > 0.5); wc.style.cssText = 'width:32px;height:32px;vertical-align:middle';
    const L = el('div', { class: 'lock' },
      el('div', { class: 'mute' }, date),
      el('div', { class: 't', 'data-live': 'clock' }, fmtT(h)),
      el('div', { style: 'margin:6px 0 10px;font-size:13px' }, wc, ` ${W.temp}°C · ${W.summary} · Hyderabad`),
      el('div', { style: 'width:100%;flex:1;overflow:auto' }, ...(state.notifs.length ? state.notifs.slice(0, 5).map((n) => el('div', { class: 'notif' }, el('b', {}, `${n.title} · ${fmtT(n.hour)}`), n.text)) : [el('div', { class: 'notif' }, el('b', {}, 'PSO'), 'No new notifications. Open the PSO app to order to your car.')])),
      B('Unlock', () => { state.locked = false; render(); }, 'y'), el('div', { class: 'mute', style: 'margin:4px 0 10px' }, 'Click to unlock'));
    body.append(L);
    live.push(() => { const c = L.querySelector('[data-live="clock"]'); if (c) c.textContent = fmtT(ctx.services.weather?.state?.hour ?? 12); });
  }
  function renderHome() {
    scr.style.background = 'linear-gradient(170deg,#0f3b73,#061226 55%,#04130b)';
    const apps = [
      ['pso', 'PSO', `url(${LOGO_URLS.roundel}) center/80% no-repeat #fff`, ''], ['fuelink', 'Fuelink', '#0b1a33', '⛽'], ['camera', 'Camera', '#2b2f36', '📷'], ['weather', 'Weather', '#1f8fc4', '⛅'],
      ['music', 'Music', '#d83a34', '🎵'], ['map', 'Map', '#2f9e44', '🗺️'], ['settings', 'Settings', '#555c66', '⚙️'],
    ];
    const grid = el('div', { class: 'grid4' });
    for (const [id, name, bgc, emo] of apps) grid.append(el('button', { class: 'icon', onclick: () => go(id) }, el('b', { style: `background:${bgc}` }, emo), name));
    grid.append(el('button', { class: 'icon', onclick: () => { state.locked = true; render(); } }, el('b', { style: 'background:#333' }, '🔒'), 'Lock'));
    const W = weatherNow();
    body.append(el('div', { class: 'pad' }, el('div', { class: 'card', style: 'margin-top:10px' }, el('div', { class: 'row' }, el('div', {}, el('div', { class: 'big' }, `${W.temp}°`), el('div', { class: 'mute' }, `${W.summary} · Hyderabad`)), el('div', { style: 'text-align:right' }, el('div', { style: 'font-weight:800' }, W.clock), el('div', { class: 'mute' }, 'in-game time'))))), grid);
    const o = app.activeOrder();
    if (o) body.append(el('div', { class: 'pad' }, el('button', { class: 'item', onclick: () => go('pso', 'track', o.id) }, el('img', { src: art('chai'), alt: '' }), el('div', {}, el('b', {}, `Order #${o.no}`), el('div', { class: 'mute', 'data-live': 'ost' }, STATUS_TXT[o.status])), el('span', { class: 'p' }, 'Track ›'))));
    live.push(() => { const e2 = body.querySelector('[data-live="ost"]'); if (e2 && o) e2.textContent = STATUS_TXT[o.status]; });
    body.append(el('div', { class: 'disc' }, 'Apps marked PSO and Fuelink are concept mock-ups for a student project.'));
  }

  /* ---------- PSO app ---------- */
  function psoTabs(cur) {
    tabs.classList.remove('hidden');
    for (const [id, em, l] of [['home', '🏠', 'Home'], ['menu', '☕', 'Order'], ['fast', '⚡', 'Fast Lane'], ['rewards', '★', 'Rewards'], ['more', '☰', 'More']]) tabs.append(el('button', { class: cur === id ? 'on' : '', onclick: () => go('pso', id) }, el('em', {}, em), l));
  }
  function renderPSO() {
    scr.style.background = '#08121f';
    const p = state.page || 'home';
    const fn = { home: psoHome, menu: psoMenu, cat: psoCat, item: psoItem, cart: psoCart, pay: psoPay, track: psoTrack, fast: psoFast, qr: psoQR, rewards: psoRewards, offer: psoOffer, more: psoMore, wash: psoWash, care: psoCare, shaheen: psoShaheen, ev: psoEV, washroom: psoWashroom, complaint: psoComplaint, ticket: psoTicket, receipts: psoReceipts, receipt: psoReceipt }[p] || psoHome;
    fn();
    psoTabs(['home', 'menu', 'fast', 'rewards'].includes(p) ? p : ['cat', 'item', 'cart', 'pay', 'track'].includes(p) ? 'menu' : 'more');
  }
  function psoHome() {
    const L = app.loyalty; const tier = L.tier(), next = L.nextTier();
    const hdr = el('div', { class: 'ah', style: 'background:#12509E' }, el('img', { src: LOGO_URLS.roundel, style: 'width:30px;height:30px;background:#fff;border-radius:50%' }), el('h3', {}, `Assalam-o-Alaikum, ${S.playerName || 'Guest'}`), el('button', { onclick: () => go(null) }, '✕'));
    const prog = next ? (L.points - tier.min) / (next.min - tier.min) : 1;
    body.append(hdr, el('div', { class: 'pad' },
      card(el('div', { class: 'row' }, el('div', {}, el('div', { class: 'mute' }, tier.name), el('div', { class: 'big', 'data-live': 'pts' }, `${L.points.toLocaleString('en-US')} pts`)), el('div', { class: 'mute', style: 'text-align:right' }, next ? `${(next.min - L.points).toLocaleString('en-US')} to ${next.name}` : 'Top tier', el('br'), 'SIMULATED')),
        el('div', { style: 'height:6px;border-radius:3px;background:#ffffff22;margin-top:6px' }, el('div', { style: `height:6px;border-radius:3px;background:#FFD520;width:${Math.round(prog * 100)}%` }))),
      el('div', { class: 'grid' }, ...[['☕', 'Fuel & Food', 'menu'], ['⚡', 'Fast Lane', 'fast'], ['▦', 'QR pay', 'qr'], ['🚿', 'AutoWash', 'wash'], ['🔧', 'AutoCare', 'care'], ['🌸', 'Shaheen', 'shaheen'], ['🔌', 'EV finder', 'ev'], ['🧼', 'Washroom', 'washroom'], ['💬', 'Complaint', 'complaint']].map(([em, l, pg]) => el('button', { class: 'tile', onclick: () => go('pso', pg) }, el('em', {}, em), l)))));
    const o = app.activeOrder();
    if (o) body.append(el('div', { class: 'pad' }, card(el('div', { class: 'row' }, el('b', {}, `Order #${o.no}`), el('span', { 'data-live': 'ost2', class: 'mute' }, STATUS_TXT[o.status])), B('Track live', () => go('pso', 'track', o.id), 'w'))));
    const offers = app.loyalty.offersFor(app.playerProfile());
    if (offers[0]) body.append(el('div', { class: 'pad' }, card(el('b', {}, '★ ' + offers[0].title), el('div', { class: 'mute' }, offers[0].body), B('See offer', () => go('pso', 'offer', offers[0].id), 'alt'))));
    live.push(() => { const a = body.querySelector('[data-live="pts"]'); if (a) a.textContent = `${app.loyalty.points.toLocaleString('en-US')} pts`; const b2 = body.querySelector('[data-live="ost2"]'); if (b2 && o) b2.textContent = STATUS_TXT[o.status]; });
  }
  function cartBar() {
    const pc = priceCart(state.cart); const n = state.cart.reduce((s, l) => s + l.qty, 0);
    if (!n) return null;
    return el('div', { class: 'pad' }, B(`View cart · ${n} item${n > 1 ? 's' : ''} · ${fmtPKR(pc.total)}`, () => go('pso', 'cart'), 'w y'));
  }
  function psoMenu() {
    body.append(head('Fuel & Food', () => go('pso', 'home')), el('div', { class: 'pad' },
      el('div', { class: 'mute' }, `Order ahead — delivered to your car window or ready at the counter. ${PRICE_LABEL}.`),
      ...CATEGORIES.map((c) => el('button', { class: 'item', onclick: () => { state.cat = c.id; go('pso', 'cat'); } }, el('img', { src: art(itemsIn(c.id)[0].icon), alt: '' }), el('div', {}, el('b', {}, c.en), el('div', { class: 'mute ur' }, c.ur)), el('span', { class: 'p' }, '›')))), cartBar());
    body.append(el('div', { class: 'pad mute' }, `Fuel & Food app was wanted by ${CAP.digital.fuelFoodAppPct} % (valid %) — capstone §4.12`));
  }
  function psoCat() {
    const c = CATEGORIES.find((x) => x.id === state.cat) || CATEGORIES[0];
    body.append(head(c.en, () => go('pso', 'menu')), el('div', { class: 'pad' }, ...itemsIn(c.id).map((it) => el('button', { class: 'item', onclick: () => { state.item = it.id; state.opts = defaultOpts(it); go('pso', 'item'); } }, el('img', { src: art(it.icon), alt: '' }), el('div', {}, el('b', {}, it.en), el('div', { class: 'mute' }, it.desc)), el('span', { class: 'p' }, it.price ? fmtPKR(it.price) : 'Free')))), cartBar());
  }
  function psoItem() {
    const it = itemById(state.item); if (!it) return psoMenu();
    const priceEl = el('b', {}, fmtPKR(unitPrice(it, state.opts)));
    const wrapEl = el('div', { class: 'pad' }, el('img', { src: art(it.icon), style: 'width:120px;height:120px;display:block;margin:0 auto' }), el('h3', { style: 'margin:4px 0' }, it.en), el('div', { class: 'mute' }, it.desc));
    for (const k of it.custom) {
      const o = OPTIONS[k]; const chips = el('div', { class: 'chips' });
      const draw = () => { chips.innerHTML = ''; for (const [v, en] of o.values) chips.append(el('button', { class: state.opts[k] === v ? 'on' : '', onclick: () => { state.opts[k] = v; draw(); priceEl.textContent = fmtPKR(unitPrice(it, state.opts)); } }, en)); };
      draw(); wrapEl.append(el('div', { class: 'mute', style: 'margin-top:8px' }, o.en), chips);
    }
    wrapEl.append(el('div', { class: 'row', style: 'margin-top:10px' }, priceEl, B('Add to cart', () => { addToCart(state.cart, { id: it.id, opts: { ...state.opts } }); notifyLocal(`Added ${it.en}`); go('pso', 'cat'); })));
    body.append(head(it.en, () => go('pso', 'cat')), wrapEl);
  }
  function notifyLocal(text) { showBanner({ title: 'PSO', text }); }
  function psoCart() {
    const pc = priceCart(state.cart);
    const w = el('div', { class: 'pad' });
    if (!pc.lines.length) { w.append(card('Your cart is empty.'), B('Browse the menu', () => go('pso', 'menu'), 'w')); body.append(head('Cart', () => go('pso', 'menu')), w); return; }
    pc.lines.forEach((l, i) => w.append(el('div', { class: 'item' }, el('div', {}, el('b', {}, `${l.qty} × ${l.name}`), el('div', { class: 'mute' }, l.label || '')), el('span', { class: 'p' }, l.total ? fmtPKR(l.total) : 'Free'),
      el('button', { class: 'b alt', onclick: () => { state.cart[i].qty--; if (state.cart[i].qty <= 0) state.cart.splice(i, 1); render(); } }, '−'))));
    const car = app.canDeliverToCar(null);
    if (!car && state.deliverTo === 'car') state.deliverTo = 'counter';
    w.append(el('div', { class: 'mute', style: 'margin-top:8px' }, 'Deliver to'), el('div', { class: 'chips' },
      el('button', { class: state.deliverTo === 'car' ? 'on' : '', onclick: () => { if (car) { state.deliverTo = 'car'; render(); } else notifyLocal('Be in your car or at a pump bay for window delivery'); } }, car ? `🚗 My car · ${app.bayLabel(null)}` : '🚗 My car (be at a bay)'),
      el('button', { class: state.deliverTo === 'counter' ? 'on' : '', onclick: () => { state.deliverTo = 'counter'; render(); } }, '🏪 VIBE counter')),
    el('div', { class: 'row', style: 'margin-top:10px' }, el('b', { class: 'big' }, fmtPKR(pc.total)), B('Checkout', () => go('pso', 'pay'), 'y')));
    body.append(head('Cart', () => go('pso', 'menu')), w);
  }
  function psoPay() {
    const pc = priceCart(state.cart);
    const w = el('div', { class: 'pad' }, el('div', { class: 'big', style: 'text-align:center;margin:6px 0' }, fmtPKR(pc.total)));
    for (const m of PAYMENTS) w.append(B(m === 'Cash at window' ? 'Cash at the window' : m, () => {
      if (m === 'DIGICASH' && !app.fuelink.digicashPay(pc.total, 'VIBE / Shop Stop order')) { notifyLocal('DIGICASH balance too low — top up in Fuelink'); return; }
      const o = app.placeOrder({ channel: 'app', cart: state.cart, payment: m, deliverTo: state.deliverTo });
      if (o) { state.cart = []; go('pso', 'track', o.id); }
    }, 'w alt'));
    w.append(el('div', { class: 'mute' }, 'SIMULATED payment. Raast QR is live at 102 PSO outlets (§1.6).'));
    body.append(head('Payment', () => go('pso', 'cart')), w);
  }
  function psoTrack() {
    const o = app.orders().get(state.arg) || app.activeOrder();
    if (!o) { body.append(head('Tracking', () => go('pso', 'home')), el('div', { class: 'pad' }, card('No active order.'), B('Order now', () => go('pso', 'menu'), 'w'))); return; }
    const steps = o.deliverTo === 'car' ? ['received', 'preparing', 'ready', 'out-to-car', 'delivered'] : ['received', 'preparing', 'ready', 'at-counter', 'delivered'];
    const stEl = el('div', { class: 'steps' }); const eta = el('div', { class: 'big' }); const mm = el('canvas', { class: 'mm', width: 560, height: 360 });
    const upd = () => {
      const cur = steps.indexOf(o.status);
      stEl.innerHTML = ''; steps.forEach((s, i) => stEl.append(el('div', { class: `${cur >= i ? 'd' : ''} ${cur === i ? 'n' : ''}` }, `${cur >= i ? '✓ ' : ''}${STATUS_TXT[s]}`)));
      const left = app.orders().etaLeft(o); eta.textContent = o.status === 'delivered' ? 'Delivered · Shukriya!' : `ETA ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      drawMiniMap(mm, app.runnerPos(o.id), app.targetOf(o.id));
    };
    body.append(head(`Order #${o.no}`, () => go('pso', 'home')), el('div', { class: 'pad' }, eta, el('div', { class: 'mute' }, `${o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')} · ${fmtPKR(o.total)} · ${o.payment}`), mm, el('div', { class: 'mute' }, o.deliverTo === 'car' ? `Runner walks a safe path to ${o.plate || 'your car'} ${o.bay ? '· bay ' + o.bay : ''}` : 'Collect at the VIBE counter — your number shows on the pickup board'), stEl));
    upd(); live.push(upd);
  }
  function drawMiniMap(cv, runner, target) {
    const g = cv.getContext('2d'); const W = cv.width, H = cv.height;
    const x0 = ZONES.shopStop.x0 - 4, x1 = ZONES.washrooms.x1 + 8, z0 = ZONES.frontage.z0 - 2, z1 = ZONES.building.z1 + 3; const X = (x) => (x - x0) / (x1 - x0) * W, Z = (z) => (z - z0) / (z1 - z0) * H;
    g.fillStyle = '#16222f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#22303f'; g.fillRect(X(ZONES.canopy.x0), Z(ZONES.canopy.z0), X(ZONES.canopy.x1) - X(ZONES.canopy.x0), Z(ZONES.canopy.z1) - Z(ZONES.canopy.z0));
    g.fillStyle = '#3a4a5c'; for (const i of ISLANDS) g.fillRect(X(i.x0), Z(i.z) - 3, X(i.x1) - X(i.x0), 6);
    g.fillStyle = '#0E0E10'; g.fillRect(X(ZONES.vibe.x0), Z(ZONES.vibe.z0), X(ZONES.vibe.x1) - X(ZONES.vibe.x0), Z(ZONES.vibe.z1) - Z(ZONES.vibe.z0));
    g.fillStyle = '#00A651'; g.fillRect(X(ZONES.shopStop.x0), Z(ZONES.shopStop.z0), X(Math.min(x1, ZONES.shopStop.x1)) - X(ZONES.shopStop.x0), Z(ZONES.shopStop.z1) - Z(ZONES.shopStop.z0));
    g.fillStyle = '#fff'; g.font = '700 18px Inter,Arial'; g.fillText('VIBE', X((ZONES.vibe.x0 + ZONES.vibe.x1) / 2 - 2), Z((ZONES.vibe.z0 + ZONES.vibe.z1) / 2));
    if (target) { g.fillStyle = '#FFD520'; g.beginPath(); g.arc(X(target.x), Z(target.z), 9, 0, 7); g.fill(); g.fillText('your car', X(target.x) + 12, Z(target.z) + 6); }
    if (runner) { g.fillStyle = '#22E06B'; g.beginPath(); g.arc(X(runner.x), Z(runner.z), 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.fillText('runner', X(runner.x) + 11, Z(runner.z) - 8); }
    g.fillStyle = '#ffffff99'; g.font = '500 14px Inter,Arial'; g.fillText('Live tracking · SIMULATED', 8, H - 8);
  }
  function psoFast() {
    const w = el('div', { class: 'pad' });
    const fl = state.fastLane;
    if (fl) {
      w.append(card(el('b', {}, `Prepaid ${fmtPKR(fl.amount)} · ${GRADE_NAMES[fl.grade]}`), el('div', { class: 'mute' }, `Paid by ${fl.payment}. Drive to island 1 (Fast Lane), show this code — no queue at the till.`), qrCanvas(`PSO-FASTLANE-SIM:${fl.code}`, 170), el('div', { style: 'text-align:center;font-weight:800' }, fl.code)), B('Cancel prepay (refund to source)', () => { state.fastLane = null; app.setFastLane(null); render(); }, 'alt w'));
    } else {
      let amount = 3000, grade = 'premier', pay = 'Fuelink';
      const am = el('div', { class: 'chips' }), gr = el('div', { class: 'chips' }), pm = el('div', { class: 'chips' });
      const draw = () => {
        am.innerHTML = ''; for (const a of [1000, 2000, 3000, 5000, 8000]) am.append(el('button', { class: a === amount ? 'on' : '', onclick: () => { amount = a; draw(); } }, a.toLocaleString('en-US')));
        gr.innerHTML = ''; for (const g0 of PRICES.grades) gr.append(el('button', { class: g0.id === grade ? 'on' : '', onclick: () => { grade = g0.id; draw(); } }, g0.name));
        pm.innerHTML = ''; for (const p of ['Fuelink', 'DIGICASH', 'Card', 'Raast QR']) pm.append(el('button', { class: p === pay ? 'on' : '', onclick: () => { pay = p; draw(); } }, p));
      };
      draw();
      w.append(el('div', { class: 'mute' }, `Prepay and use island 1, the Fast Lane. Fast/VIP lane wanted by ${CAP.digital.fastLanePct} % (§4.12).`), el('div', { class: 'mute', style: 'margin-top:6px' }, 'Amount (PKR)'), am, el('div', { class: 'mute', style: 'margin-top:6px' }, 'Grade'), gr, el('div', { class: 'mute', style: 'margin-top:6px' }, 'Pay with'), pm,
        B('Prepay now', () => {
          if (pay === 'DIGICASH' && !app.fuelink.digicashPay(amount, 'Fast Lane prepay')) { notifyLocal('DIGICASH balance too low'); return; }
          state.fastLane = { amount, grade, payment: pay, code: `FL-${Math.floor(1000 + (ctx.time * 37) % 9000)}` }; app.setFastLane(state.fastLane); notify('Fast Lane', `Prepaid ${fmtPKR(amount)} — head to island 1.`, 'pso', { toast: false }); render();
        }, 'w y'));
    }
    body.append(head('Fast Lane prepay', () => go('pso', 'home')), w);
  }
  function psoQR() {
    const near = app.nearestQRPanel(3.2);
    body.append(head('QR pay & offers', () => go('pso', 'home')), el('div', { class: 'pad' },
      card(el('b', {}, 'Pay at the pump'), el('div', { class: 'mute' }, 'Show this code to the attendant’s handheld POS — before lifting or after hanging up the nozzle.'), qrCanvas(`PSO-PAY-SIM:${app.playerPlate()}:${Math.floor(ctx.time)}`, 160)),
      card(el('b', {}, 'Scan the pump QR for an offer'), el('div', { class: 'mute' }, near ? `QR panel at island ${near.island} is in range.` : 'Walk or drive to an island and aim at its QR panel (or press E there).'),
        B(near ? 'Scan now' : 'Aim at a QR panel', () => { if (near) app.scanPanel(near.id); else notifyLocal('No QR panel in range'); }, near ? 'w' : 'w alt')),
      el('div', { class: 'mute' }, `QR discounts at the pump were the most wanted digital feature: ${CAP.digital.qrDiscountsPct} % (valid %, §4.12).`)));
  }
  function psoRewards() {
    const L = app.loyalty; const prof = app.playerProfile();
    const w = el('div', { class: 'pad' }, card(el('div', { class: 'big' }, `${L.points.toLocaleString('en-US')} pts`), el('div', { class: 'mute' }, `${L.tier().name} · tiers: ${TIERS.map((t) => t.name).join(' → ')} · 1 pt per PKR 100 fuel (SIMULATED)`)));
    w.append(el('b', {}, 'Personalised offers'));
    const offers = L.offersFor(prof);
    if (!offers.length) w.append(card('All of today’s offers are redeemed.'));
    for (const o of offers) w.append(card(el('b', {}, o.title), el('div', {}, o.body), el('div', { class: 'mute' }, o.why), B('Redeem', () => { app.redeem(o.id, 'app'); render(); })));
    if (L.redeemed.length) { w.append(el('b', {}, 'Redeemed — shown on your receipt')); for (const r of L.redeemed) w.append(card(el('div', { class: 'row' }, el('span', {}, r.title), el('span', { class: 'mute' }, r.code)))); }
    body.append(head('Rewards', () => go('pso', 'home')), w);
  }
  function psoOffer() {
    const o = app.loyalty.offersFor(app.playerProfile()).find((x) => x.id === state.arg) || app.lastScanOffer;
    const w = el('div', { class: 'pad' });
    if (!o) { w.append(card('This offer is already redeemed.'), B('My rewards', () => go('pso', 'rewards'), 'w')); body.append(head('Offer', () => go('pso', 'home')), w); return; }
    w.append(card(el('div', { style: 'font-size:34px;text-align:center' }, o.id === 'carient' ? '🛢️' : o.id === 'chai' ? '☕' : '💸'), el('h3', { style: 'margin:4px 0' }, o.title), el('div', {}, o.body), el('div', { class: 'mute', style: 'margin-top:6px' }, o.why),
      o.id === 'carient' ? el('div', { class: 'mute', style: 'margin-top:6px' }, `PSO-lube use was ${CAP.lubes.trustDrivenPsoLubePct} % among trust-driven vs ${CAP.lubes.locationDrivenPsoLubePct} % among location-driven customers — a pattern, not statistically significant (χ² p = ${CAP.lubes.p}, §4.11).`) : null),
    B('Redeem — add to my receipt', () => { const r = app.redeem(o.id, state.page); if (r) { notifyLocal(`Redeemed ${r.title} · ${r.code}`); go('pso', 'rewards'); } }, 'w y'));
    body.append(head('Personalised offer', () => go('pso', 'home')), w);
  }
  function psoMore() {
    body.append(head('Services', () => go('pso', 'home')), el('div', { class: 'pad' }, ...[['🚿', 'AutoWash booking', 'wash'], ['🔧', 'AutoCare & oil change', 'care'], ['🌸', 'PSO Shaheen charger reservation', 'shaheen'], ['🔌', 'EV charger finder', 'ev'], ['🧼', 'Washroom feedback', 'washroom'], ['💬', 'Complaint ticket (24 h clock)', 'complaint'], ['🧾', 'Digital receipts', 'receipts'], ['▦', 'QR pay & pump offers', 'qr']].map(([em, l, p]) => el('button', { class: 'item', onclick: () => go('pso', p) }, el('span', { style: 'font-size:22px;width:30px;text-align:center' }, em), el('b', {}, l), el('span', { class: 'p' }, '›')))));
  }
  function bookingView(kind) {
    const isWash = kind === 'wash'; const b = isWash ? state.washBooking : state.careBooking;
    const w = el('div', { class: 'pad' });
    if (b) {
      const stEl = el('div', { class: 'steps' }); const upd = () => { const cur = app.bookingStage(kind); stEl.innerHTML = ''; b.stages.forEach((s, i) => stEl.append(el('div', { class: `${cur >= i ? 'd' : ''} ${cur === i ? 'n' : ''}` }, `${cur >= i ? '✓ ' : ''}${s}`))); };
      w.append(card(el('b', {}, `${b.pkg} · ${b.code}`), el('div', { class: 'mute' }, b.note)), stEl, B('Cancel booking', () => { if (isWash) state.washBooking = null; else state.careBooking = null; app.cancelBooking(kind); render(); }, 'alt w'));
      upd(); live.push(upd);
    } else {
      const pk = isWash ? [['Express exterior', 'PKR 900 · 6 min'], ['Deluxe wash & wax', 'PKR 1,800 · 10 min'], ['Underbody + interior', 'PKR 2,600 · 18 min']] : [['On-the-spot oil change (Carient)', 'PKR 7,400 · ~20 min'], ['Tyre & battery check', 'Free · 10 min'], ['Brake & AC inspection', 'PKR 1,500 · 25 min']];
      w.append(el('div', { class: 'mute' }, isWash ? 'Tunnel wash with water recycling (SIMULATED prices).' : `Emergency car care was wanted by ${CAP.newServices.emergencyCarCarePct} % (§4.12). SIMULATED prices.`));
      for (const [n, d] of pk) w.append(el('button', { class: 'item', onclick: () => { const r = app.book(kind, n); if (isWash) state.washBooking = r; else state.careBooking = r; notify(isWash ? 'AutoWash' : 'AutoCare', `Booked: ${n} · ${r.code}`, 'pso', { toast: false }); render(); } }, el('div', {}, el('b', {}, n), el('div', { class: 'mute' }, d)), el('span', { class: 'p' }, 'Book')));
    }
    body.append(head(isWash ? 'AutoWash' : 'AutoCare', () => go('pso', 'more')), w);
  }
  const psoWash = () => bookingView('wash'), psoCare = () => bookingView('care');
  function psoShaheen() {
    const w = el('div', { class: 'pad' });
    if (state.shaheenRes) w.append(card(el('b', {}, `Reserved · ${state.shaheenRes.slot}`), el('div', {}, `${state.shaheenRes.when} · code ${state.shaheenRes.code}`), el('div', { class: 'mute' }, state.shaheenRes.note)), B('Cancel reservation', () => { state.shaheenRes = null; render(); }, 'alt w'));
    else {
      let slot = 'E-scooty charger', when = 'Now';
      const sc = el('div', { class: 'chips' }), wc = el('div', { class: 'chips' });
      const draw = () => { sc.innerHTML = ''; for (const s of ['E-scooty charger', 'EV AC charger', 'Lounge seat']) sc.append(el('button', { class: s === slot ? 'on' : '', onclick: () => { slot = s; draw(); } }, s)); wc.innerHTML = ''; for (const s of ['Now', 'In 15 min', 'In 30 min']) wc.append(el('button', { class: s === when ? 'on' : '', onclick: () => { when = s; draw(); } }, s)); };
      draw();
      w.append(el('div', { class: 'mute' }, 'PSO Shaheen — the women-first island with a lounge and charging.'), sc, wc, B('Reserve', () => { state.shaheenRes = app.reserveShaheen(slot, when); notify('PSO Shaheen', `${slot} reserved · ${state.shaheenRes.code}`, 'pso', { toast: false }); render(); }, 'w'));
    }
    body.append(head('PSO Shaheen', () => go('pso', 'more'), '#F0538A'), w);
  }
  function psoEV() {
    const hub = app.evStatus();
    const n = CAP.company.evChargersKhiPew;
    const cv = el('canvas', { class: 'mm', width: 560, height: 260 }); const g = cv.getContext('2d');
    g.fillStyle = '#0d1a1a'; g.fillRect(0, 0, 560, 260); g.strokeStyle = '#7cf3c155'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 220); g.bezierCurveTo(200, 240, 330, 60, 520, 40); g.stroke();
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = 1 - u; const x = a * a * a * 40 + 3 * a * a * u * 200 + 3 * a * u * u * 330 + u * u * u * 520, y = a * a * a * 220 + 3 * a * a * u * 240 + 3 * a * u * u * 60 + u * u * u * 40; g.fillStyle = '#7cf3c1'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.font = '700 18px Inter,Arial'; g.fillText('Karachi', 20, 250); g.fillText('Peshawar', 460, 28); g.font = '500 14px Inter,Arial'; g.fillStyle = '#9fb0c4'; g.fillText('Illustrative positions', 380, 250);
    body.append(head('EV charger finder', () => go('pso', 'more')), el('div', { class: 'pad' },
      card(el('b', {}, 'This station — EV hub'), el('div', {}, hub.text), el('div', { class: 'mute' }, 'Lounge with AC, Wi-Fi and a coffee bar')),
      card(el('b', {}, `${n} PSO EV charging stations on the Karachi–Peshawar route`), el('div', { class: 'mute' }, 'Source: capstone report §1.6. Illustrative list — station names and addresses are not shown.'), cv,
        ...Array.from({ length: n }, (_, i) => el('div', { class: 'row', style: 'padding:2px 0' }, el('span', {}, `Route station ${i + 1} of ${n}`), el('span', { class: 'mute' }, 'illustrative')))),
      el('div', { class: 'mute' }, `EV awareness was the lowest-scored item (EV1 mean ${CAP.ev.mean}, §4.4); AC lounge & Wi-Fi wanted by ${CAP.ev.acLoungeWifiPct} %.`)));
  }
  function psoWashroom() {
    let rating = 0; const issues = new Set();
    const stars = el('div', { style: 'font-size:30px;text-align:center' }); const chips = el('div', { class: 'chips' });
    const draw = () => { stars.innerHTML = ''; for (let i = 1; i <= 5; i++) stars.append(el('button', { style: 'background:none;border:0;font-size:30px;color:' + (i <= rating ? '#FFD520' : '#556'), onclick: () => { rating = i; draw(); } }, '★')); chips.innerHTML = ''; for (const s of ['Soap', 'Water', 'Wet floor', 'Smell', 'Tissue', 'Bin full', 'Baby change']) chips.append(el('button', { class: issues.has(s) ? 'on' : '', onclick: () => { issues.has(s) ? issues.delete(s) : issues.add(s); draw(); } }, s)); };
    draw();
    body.append(head('Washroom feedback', () => go('pso', 'more')), el('div', { class: 'pad' }, el('div', { class: 'mute' }, `Cleanliness & washrooms was the top improvement need: ${CAP.improve.cleanlinessWashroomsPct} % (§4.12).`), card(el('b', {}, 'How clean is it right now?'), stars, chips),
      B('Send feedback', () => {
        if (!rating) { notifyLocal('Tap a star rating first'); return; }
        const r = app.washroomFeedback(rating, [...issues]);
        notify('Washroom', r, 'pso', { toast: false }); go('pso', 'more');
      }, 'w')));
  }
  function psoComplaint() {
    let cat = 'washroom', txt = '';
    const chips = el('div', { class: 'chips' }); const ta = el('textarea', { rows: 3, placeholder: 'Tell us what happened (optional)', oninput: (e) => { txt = e.target.value; } });
    const draw = () => { chips.innerHTML = ''; for (const c of COMPLAINT_CATS) chips.append(el('button', { class: c.id === cat ? 'on' : '', onclick: () => { cat = c.id; draw(); } }, c.en)); };
    draw();
    const open = app.complaints.tickets.filter((k) => k.source === 'app');
    body.append(head('Complaint', () => go('pso', 'more')), el('div', { class: 'pad' }, el('div', { class: 'mute' }, `We publish a 24-hour response promise. Complaint handling (SQ2) was the lowest-rated service item, mean ${CAP.complaints.mean.toFixed(2)} (§4.4).`), chips, ta,
      B('Open ticket', () => { const k = app.openComplaint(cat, txt); go('pso', 'ticket', k.id); }, 'w y'),
      ...open.slice().reverse().map((k) => el('button', { class: 'item', onclick: () => go('pso', 'ticket', k.id) }, el('b', {}, k.id), el('span', { class: 'mute' }, k.status), el('span', { class: 'p' }, '›')))));
  }
  function psoTicket() {
    const k = app.complaints.tickets.find((x) => x.id === state.arg); if (!k) return psoComplaint();
    const clock = el('div', { class: 'big', style: 'font-variant-numeric:tabular-nums' }); const st = el('div'); const log = el('div');
    const upd = () => { clock.textContent = app.complaints.clock(k); st.textContent = k.status === 'resolved' ? `Answered in ${Math.round(app.complaints.elapsed(k) / 60)} min — well inside 24 h` : k.status === 'acknowledged' ? 'A supervisor is on it' : 'Waiting for a supervisor'; log.innerHTML = ''; for (const [, line] of k.log) log.append(card(line)); };
    body.append(head(`Ticket ${k.id}`, () => go('pso', 'complaint')), el('div', { class: 'pad' }, card(el('div', { class: 'mute' }, 'Response clock (24 h promise)'), clock, st), el('div', { class: 'mute' }, `Category: ${COMPLAINT_CATS.find((c) => c.id === k.category)?.en}`), log));
    upd(); live.push(upd);
  }
  function psoReceipts() {
    const w = el('div', { class: 'pad' });
    if (!state.receipts.length) w.append(card('No receipts yet. Fuel or order something — receipts arrive here instantly.'));
    state.receipts.forEach((r, i) => w.append(el('button', { class: 'item', onclick: () => go('pso', 'receipt', i) }, el('span', { style: 'font-size:22px' }, r.kind === 'fuel' ? '⛽' : '☕'), el('div', {}, el('b', {}, r.title), el('div', { class: 'mute' }, r.sub)), el('span', { class: 'p' }, fmtPKR(r.amount)))));
    body.append(head('Digital receipts', () => go('pso', 'more')), w);
  }
  function psoReceipt() {
    const r = state.receipts[state.arg]; if (!r) return psoReceipts();
    const pre = el('pre', { style: 'white-space:pre-wrap;font:11px/1.4 ui-monospace,Consolas,monospace;background:#fff;color:#111;border-radius:8px;padding:10px' }, r.lines.join('\n'));
    body.append(head(r.title, () => go('pso', 'receipts')), el('div', { class: 'pad' }, pre, r.qr ? qrCanvas(r.qr, 120) : null, B('Download receipt (.txt)', () => download(`${r.title.replace(/\W+/g, '_')}.txt`, r.lines.join('\n')), 'w alt')));
  }

  /* ---------- Fuelink ---------- */
  function renderFuelink() {
    scr.style.background = '#06101e';
    const F = app.fuelink; const p = state.page || 'dash';
    const hdr = el('div', { class: 'ah', style: 'background:linear-gradient(90deg,#0b1a33,#00A65A)' }, el('button', { onclick: () => (p === 'dash' ? go(null) : go('fuelink', 'dash')) }, '‹'), el('h3', {}, 'Fuelink'), el('img', { src: LOGO_URLS.roundel, style: 'width:26px;height:26px;background:#fff;border-radius:50%' }));
    body.append(hdr);
    const w = el('div', { class: 'pad' }); body.append(w);
    const g = F.groupView();
    if (p === 'dash') {
      const cur = g.months.at(-1);
      w.append(card(el('div', { class: 'mute' }, `${F.account.id} · ${F.account.group}`), el('div', { class: 'row' }, el('div', {}, el('div', { class: 'mute' }, 'This month'), el('div', { class: 'big', 'data-live': 'mtd' }, fmtPKR(cur.amount))), el('div', { style: 'text-align:right' }, el('div', { class: 'mute' }, 'Litres'), el('b', { 'data-live': 'mtdl' }, `${cur.litres.toFixed(1)} L`)))),
        chartBars(g.months), el('div', { class: 'grid' }, ...[['💳', 'Cards', 'cards'], ['🧾', 'Bills', 'bills'], ['📊', 'Reports', 'reports'], ['🕘', 'History', 'history'], ['🔔', 'Alerts', 'alerts'], ['👥', 'Group view', 'group'], ['➕', 'Apply card', 'apply'], ['👛', 'DIGICASH', 'digicash'], ['🌐', 'psopk.com', 'learn']].map(([em, l, pg]) => el('button', { class: 'tile', onclick: () => (pg === 'learn' ? learnMore() : go('fuelink', pg)) }, el('em', {}, em), l))));
      if (F.alerts[0]) w.append(card(el('b', {}, '🔔 ' + F.alerts[0].title), el('div', { class: 'mute' }, F.alerts[0].text)));
      w.append(el('div', { class: 'mute' }, 'Account available 24/7 · all figures SIMULATED'));
    } else if (p === 'cards') {
      for (const c of F.cards) {
        const spent = F.spentThisMonth(c.last4);
        w.append(card(el('div', { class: 'row' }, el('b', {}, c.no), el('span', { style: `color:${c.status === 'Active' ? '#22E06B' : '#f0a33a'}` }, c.status)), el('div', { class: 'mute' }, `${c.plate} · ${c.driver} · ${GRADE_NAMES[c.grade]}`),
          el('div', { style: 'height:6px;border-radius:3px;background:#ffffff22;margin:6px 0' }, el('div', { style: `height:6px;border-radius:3px;background:${spent / c.limit > 0.8 ? '#f0a33a' : '#00A65A'};width:${Math.min(100, Math.round(spent / c.limit * 100))}%` })),
          el('div', { class: 'row' }, el('span', { class: 'mute' }, `${fmtPKR(spent)} of ${fmtPKR(c.limit)} this month`),
            el('span', {}, B('−5k', () => { F.setLimit(c.last4, c.limit - 5000); render(); }, 'alt'), ' ', B('+5k', () => { F.setLimit(c.last4, c.limit + 5000); render(); }, 'alt'))),
          B(c.status === 'Active' ? 'Block card' : 'Unblock card', () => { F.setStatus(c.last4, c.status === 'Active' ? 'Blocked' : 'Active'); notify('Fuelink', `Card ••${c.last4} ${c.status === 'Active' ? 'blocked' : 'active'}`, 'fuelink', { toast: false }); render(); }, 'alt w')));
      }
    } else if (p === 'bills') {
      for (const b of F.bills().slice().reverse()) w.append(card(el('div', { class: 'row' }, el('b', {}, b.title), el('b', {}, fmtPKR(b.amount))), el('div', { class: 'mute' }, `${b.count} transactions · ${b.litres} L · ${b.status}`), B('Download bill', () => download(`Fuelink_${b.month}.txt`, F.billText(b.id)), 'alt')));
    } else if (p === 'reports') {
      for (const k of F.REPORTS) w.append(el('button', { class: 'item', onclick: () => go('fuelink', 'report', k) }, el('b', {}, `${k} report`), el('span', { class: 'p' }, '›')));
    } else if (p === 'report') {
      const r = F.report(state.arg);
      const tb = el('table', {}, el('tr', {}, ...r.columns.map((c) => el('th', {}, c))), ...r.rows.slice(0, 40).map((row) => el('tr', {}, ...row.map((v) => el('td', {}, typeof v === 'number' ? v.toLocaleString('en-US') : v)))));
      w.append(el('b', {}, `${state.arg} report`), el('div', { style: 'overflow-x:auto' }, tb), B('Download CSV', () => download(`Fuelink_${state.arg.replace(/\s/g, '_')}.csv`, F.csv(state.arg)), 'w'));
    } else if (p === 'history') {
      w.append(el('div', { class: 'mute' }, 'Six months of transactions (newest first)'));
      for (const t of F.history().slice(0, 60)) w.append(el('div', { class: 'item' }, el('div', {}, el('b', {}, `${t.date} · ••${t.card}`), el('div', { class: 'mute' }, `${t.station} · ${GRADE_NAMES[t.grade]} · ${t.litres.toFixed(2)} L`)), el('span', { class: 'p' }, fmtPKR(t.amount))));
    } else if (p === 'alerts') {
      if (!F.alerts.length) w.append(card('Real-time consumption alerts arrive here after each fuelling on a Fuelink card.'));
      for (const a of F.alerts) w.append(card(el('b', {}, a.title), el('div', {}, a.text)));
    } else if (p === 'group') {
      w.append(card(el('b', {}, 'Account level'), el('div', { class: 'row' }, el('span', {}, `6-month spend ${fmtPKR(g.total)}`), el('span', {}, `${g.litres.toFixed(0)} L`)), el('div', { class: 'mute' }, `Average PKR ${g.avgRate.toFixed(2)}/L · ${F.cards.length} cards`)), chartDonut(g.byCard), chartBars(g.months, 'litres'));
      for (const c of g.byCard) w.append(el('div', { class: 'row' }, el('span', {}, `••${c.last4} ${c.plate}`), el('span', { class: 'mute' }, `${Math.round(c.share * 100)} % · ${fmtPKR(c.amount)}`)));
    } else if (p === 'apply') {
      let type = 'New card', plate = 'QNW-' + (300 + (F.applications.length * 7) % 600);
      const tc = el('div', { class: 'chips' }); const draw = () => { tc.innerHTML = ''; for (const s of ['New card', 'Replacement card']) tc.append(el('button', { class: s === type ? 'on' : '', onclick: () => { type = s; draw(); } }, s)); }; draw();
      const inp = el('input', { value: plate, oninput: (e) => { plate = e.target.value.toUpperCase(); } });
      w.append(tc, el('div', { class: 'mute', style: 'margin-top:6px' }, 'Vehicle plate (invented Q-format)'), inp, B('Submit application', () => { const a = F.applyCard({ type, plate }); notify('Fuelink', `${a.id} submitted`, 'fuelink', { toast: false }); render(); }, 'w'));
      for (const a of F.applications) w.append(card(el('b', {}, `${a.id} · ${a.type}`), el('div', { class: 'mute' }, `${a.plate} · ${a.status}`)));
    } else if (p === 'digicash') {
      w.append(card(el('div', { class: 'mute' }, 'DIGICASH — for individuals'), el('div', { class: 'big' }, fmtPKR(F.digicash.balance))), el('div', { class: 'chips' }, ...[500, 1000, 2500, 5000].map((a) => el('button', { onclick: () => { F.digicashTopUp(a); render(); } }, `Top up ${a.toLocaleString('en-US')}`))));
      for (const h of F.digicash.history.slice(0, 10)) w.append(el('div', { class: 'row' }, el('span', {}, h.kind), el('span', { style: `color:${h.amount > 0 ? '#22E06B' : '#fff'}` }, fmtPKR(h.amount))));
    }
    live.push(() => { const a = body.querySelector('[data-live="mtd"]'); if (a) { const c = app.fuelink.monthly().at(-1); a.textContent = fmtPKR(c.amount); body.querySelector('[data-live="mtdl"]').textContent = `${c.litres.toFixed(1)} L`; } });
    tabs.classList.remove('hidden');
    for (const [id, em, l] of [['dash', '▣', 'Home'], ['cards', '💳', 'Cards'], ['bills', '🧾', 'Bills'], ['reports', '📊', 'Reports'], ['alerts', '🔔', 'Alerts']]) tabs.append(el('button', { class: p === id ? 'on' : '', onclick: () => go('fuelink', id) }, el('em', {}, em), l));
  }
  function chartBars(months, key = 'amount') {
    const c = el('canvas', { class: 'mm', width: 560, height: 220 }); const g = c.getContext('2d');
    g.fillStyle = '#0b1626'; g.fillRect(0, 0, 560, 220); const mx = Math.max(...months.map((m) => m[key])) || 1;
    months.forEach((m, i) => { const bw = 60, x = 30 + i * 88, h = (m[key] / mx) * 128; /* tallest value label stays clear of the title (y 18) */ const gr = g.createLinearGradient(0, 180 - h, 0, 180); gr.addColorStop(0, '#22E06B'); gr.addColorStop(1, '#00A65A'); g.fillStyle = i === months.length - 1 ? '#FFD520' : gr; g.fillRect(x, 180 - h, bw, h); g.fillStyle = '#cfe1f4'; g.font = '600 16px Inter,Arial'; g.textAlign = 'center'; g.fillText(m.label, x + bw / 2, 204); g.fillStyle = '#fff'; g.font = '600 13px Inter,Arial'; g.fillText(key === 'amount' ? `${Math.round(m[key] / 1000)}k` : `${Math.round(m[key])} L`, x + bw / 2, 172 - h); });
    g.textAlign = 'left'; g.fillStyle = '#9fb0c4'; g.font = '500 13px Inter,Arial'; g.fillText(key === 'amount' ? 'Spend by month (PKR) · SIMULATED' : 'Litres by month · SIMULATED', 10, 18);
    return c;
  }
  function chartDonut(byCard) {
    const c = el('canvas', { class: 'mm', width: 560, height: 220 }); const g = c.getContext('2d'); g.fillStyle = '#0b1626'; g.fillRect(0, 0, 560, 220);
    let a = -Math.PI / 2; const cols = ['#00A65A', '#12509E', '#FFD520', '#F0538A'];
    byCard.forEach((cd, i) => { const s = cd.share * Math.PI * 2; g.strokeStyle = cols[i % 4]; g.lineWidth = 34; g.beginPath(); g.arc(120, 110, 70, a, a + s); g.stroke(); a += s; g.fillStyle = cols[i % 4]; g.fillRect(240, 50 + i * 40, 18, 18); g.fillStyle = '#fff'; g.font = '600 17px Inter,Arial'; g.fillText(`••${cd.last4}  ${Math.round(cd.share * 100)} %`, 268, 66 + i * 40); });
    return c;
  }
  function learnMore() {
    if (navigator.onLine) { try { window.open('https://psopk.com/en/cards/fuelink', '_blank', 'noopener'); } catch { /* blocked */ } }
    else notifyLocal('Offline — psopk.com/en/cards/fuelink opens when you are online');
  }
  function download(name, textContent) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([textContent], { type: 'text/plain' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); notifyLocal(`Saved ${name}`); } catch { notifyLocal('Download blocked by the browser'); }
  }

  /* ---------- utility apps ---------- */
  function renderCamera() {
    scr.style.background = '#000';
    const cv = el('canvas', { class: 'mm', width: 480, height: 640, style: 'background:#111;border-radius:0' });
    body.append(head('Camera', () => go(null)), cv, el('div', { class: 'row pad' }, el('span', { class: 'mute' }, 'Live view of the game camera'), B('📸 Shutter', () => { ctx.act('photo'); notifyLocal('Photo saved to downloads'); }, 'y')));
    const grab = () => { if (!ctx.onAfterRender) ctx.onAfterRender = (glc) => { const g = cv.getContext('2d'); const s = Math.max(cv.width / glc.width, cv.height / glc.height); const w = glc.width * s, h = glc.height * s; g.drawImage(glc, (cv.width - w) / 2, (cv.height - h) / 2, w, h); g.strokeStyle = '#ffffff55'; g.lineWidth = 1; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(cv.width * i / 3, 0); g.lineTo(cv.width * i / 3, cv.height); g.moveTo(0, cv.height * i / 3); g.lineTo(cv.width, cv.height * i / 3); g.stroke(); } }; };
    grab(); live.push(grab);
  }
  function renderWeather() {
    scr.style.background = 'linear-gradient(180deg,#1f6fb4,#0b2a4d)';
    const W = weatherNow(); const fc = app.info.forecast();
    const big = document.createElement('canvas'); big.width = big.height = 160; weatherGlyph(big.getContext('2d'), W.summary, 80, 80, 150, 0, W.night > 0.5); big.style.cssText = 'width:90px;height:90px;display:block;margin:0 auto';
    body.append(head('Weather', () => go(null)), el('div', { class: 'pad', style: 'text-align:center' }, el('div', {}, 'Hyderabad, Sindh'), big, el('div', { class: 'big', style: 'font-size:44px' }, `${W.temp}°C`), el('div', {}, `${W.summary} · wind ${W.wind} Bft`)),
      el('div', { class: 'pad' }, ...fc.map((f) => { const c = document.createElement('canvas'); c.width = c.height = 64; weatherGlyph(c.getContext('2d'), f.summary, 32, 32, 60, 0, f.night); c.style.cssText = 'width:30px;height:30px'; return el('div', { class: 'item' }, el('b', { style: 'width:52px' }, f.label), c, el('span', {}, f.summary), el('span', { class: 'p' }, `${f.temp}°`)); }),
        el('div', { class: 'mute' }, 'In-game 6-hour forecast (SIMULATED).'), B('Fetch live Hyderabad weather (online)', () => ctx.act('liveWeather'), 'alt w'), B('Open the weather wheel (G)', () => ctx.act('weatherWheel'), 'alt w')));
  }
  function renderMusic() {
    scr.style.background = 'linear-gradient(180deg,#4a1020,#120408)';
    const on = !!S.music;
    const moods = el('div', { class: 'chips' }); for (const m of ['auto', 'calm', 'cafe', 'drive', 'night']) moods.append(el('button', { class: S.musicMood === m ? 'on' : '', onclick: () => { S.musicMood = m; ctx.saveSettings?.(); ctx.services.audio?.music?.set?.(m); ctx.act('musicApply'); render(); } }, m));
    body.append(head('Music', () => go(null)), el('div', { class: 'pad', style: 'text-align:center' }, el('div', { style: 'font-size:70px' }, '🎵'), el('h3', {}, on ? 'Station radio — playing' : 'Paused'), el('div', { class: 'mute' }, 'Relaxing instrumental mix (procedural)'),
      B(on ? '⏸ Pause' : '▶ Play', () => { ctx.act('music'); setTimeout(render, 60); }, 'y w'), el('div', { class: 'mute', style: 'margin-top:8px' }, 'Mood'), moods));
  }
  function renderMap() {
    const cv = el('canvas', { class: 'mm', width: 560, height: 430 }); const g = cv.getContext('2d');
    const X = (x) => (x - SITE.x0) / (SITE.x1 - SITE.x0) * 560, Z = (z) => (z - SITE.z0) / (SITE.z1 - SITE.z0) * 430;
    g.fillStyle = '#1d2a20'; g.fillRect(0, 0, 560, 430);
    const R = (r, c, l) => { g.fillStyle = c; g.fillRect(X(r.x0), Z(r.z0), X(r.x1) - X(r.x0), Z(r.z1) - Z(r.z0)); if (l) { g.fillStyle = '#fff'; g.font = '600 13px Inter,Arial'; g.fillText(l, X(r.x0) + 3, Z(r.z0) + 14); } };
    R({ x0: SITE.x0, x1: SITE.x1, z0: SITE.z0, z1: ZONES.tankerBay.z1 }, '#2a3440'); R(ZONES.canopy, '#3a4a5e', 'Canopy'); R(ZONES.moto, '#4b3f6e', 'Moto'); R(ZONES.shaheen, '#7a2b4d', 'Shaheen'); R(ZONES.ev, '#1f5a4f', 'EV hub'); R(ZONES.shopStop, '#00A651', 'Shop Stop'); R(ZONES.vibe, '#0E0E10', 'VIBE'); R(ZONES.washrooms, '#2d5f8a', 'WC'); R(ZONES.autocare, '#a04a1c', 'AutoCare'); R(ZONES.autowash, '#2a6f9e', 'Wash'); R(ZONES.parking, '#333c47', 'Parking'); R(ZONES.park, '#2f6b33', 'Family garden');
    const p = ctx.playerPos; g.fillStyle = '#FFD520'; g.beginPath(); g.arc(X(p.x), Z(p.z), 7, 0, 7); g.fill();
    body.append(head('Map', () => go(null)), el('div', { class: 'pad' }, cv, B('Open full map with fast travel (M)', () => { close(); ctx.act('map'); }, 'w')));
  }
  function renderSettings() {
    const name = el('input', { value: S.playerName || 'Guest', maxlength: 18, oninput: (e) => { S.playerName = e.target.value.replace(/[^\p{L} .'-]/gu, '').slice(0, 18) || 'Guest'; ctx.saveSettings?.(); } });
    const tog = (label, get, set) => el('div', { class: 'row card' }, el('span', {}, label), B(get() ? 'On' : 'Off', () => { set(!get()); render(); }, get() ? '' : 'alt'));
    const comp = app.companionURL();
    body.append(head('Settings', () => go(null)), el('div', { class: 'pad' }, el('div', { class: 'mute' }, 'Your name (used on the welcome screen)'), name,
      tog('Large text', () => state.large, (v) => { state.large = v; }), tog('High contrast', () => state.hc, (v) => { state.hc = v; }), tog('Notifications', () => state.notifOn, (v) => { state.notifOn = v; }),
      tog('Plate recognition personalisation', () => app.playerOptedIn(), (v) => { app.setPlayerOptIn(v); notifyLocal(v ? 'Personal welcome on' : 'Opted out — generic greeting; your reads are deleted'); }),
      card(el('div', { class: 'mute' }, 'Plate recognition in use at the gates. Data kept 24 h. Opting out here removes personalisation immediately.')),
      comp ? card(el('b', {}, 'Companion phone'), el('div', { class: 'mute' }, 'Scan with a real phone on the same Wi-Fi:'), qrCanvas(comp, 150), el('div', { class: 'mute', style: 'text-align:center;word-break:break-all' }, comp)) : card(el('div', { class: 'mute' }, 'Companion phone: run “npm run exhibit” to let visitors order from their own phones.')),
      card(el('div', { class: 'mute' }, 'Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product.'))));
  }

  /* ---------- open / close / safety ---------- */
  function open(appId, page, arg) {
    state.open = true; root.classList.remove('off'); layout(); document.exitPointerLock?.();
    if (appId !== undefined) go(appId, page, arg); else render();
    ctx.hud?.setDockOn?.('phone', true); ctx.bus.emit('phone:state', { open: true });
  }
  function close() { state.open = false; root.classList.add('off'); bannerEl?.remove(); bannerEl = null; ctx.hud?.setDockOn?.('phone', false); ctx.bus.emit('phone:state', { open: false }); }
  ctx.act.on('phone', () => (state.open ? close() : open()));
  ctx.bus.on('ui:panel', ({ id }) => { if (id && state.open) root.style.opacity = '0.25'; else root.style.opacity = ''; });

  ctx.addSystem('phone', (dt) => {
    if (!state.open) return;
    statusBar();
    for (const f of live) f();
    bannerT += dt; if (bannerEl && bannerT > 5) { bannerEl.remove(); bannerEl = null; }
    const danger = app.nearActivePump(6);
    if (danger && !safetyEl) {
      safetyEl = el('div', { class: 'safety' }, el('em', {}, '⛽📵'), el('b', {}, 'Phone use at the pump is not allowed'), el('div', { class: 'mute' }, 'A nozzle is in use within 6 m. Step back from the dispenser, or pay by QR before lifting or after hanging up — or use the attendant’s handheld POS.'), el('div', { class: 'ur', style: 'font-size:15px' }, 'پمپ پر موبائل فون کا استعمال منع ہے'), B('Put the phone away', close, 'y'));
      scr.append(safetyEl); ctx.caption?.('Phone use at the pump is not allowed — please step back.', 'Attendant');
    } else if (!danger && safetyEl) { safetyEl.remove(); safetyEl = null; }
  }, { hz: 4 });

  return {
    el: root, state, open, close, notify, isOpen: () => state.open,
    toggle: () => (state.open ? close() : open()),
    addReceipt(r) { state.receipts.unshift(r); if (state.receipts.length > 30) state.receipts.pop(); },
    refresh: () => state.open && render(),
    showOffer(id) { open('pso', 'offer', id); },
  };
}
