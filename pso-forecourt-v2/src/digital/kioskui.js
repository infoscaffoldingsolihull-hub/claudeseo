// KIOSK UI — an interactive touch screen drawn into a canvas texture (WS8.2).
// Pages: attract → home → category → item (customise) → cart → pay → status.
// Every visible button registers a hit rectangle during draw; click(px,py) runs it.
// Design space is 540 × 864 (portrait) scaled to the canvas.
import { CATEGORIES, ITEMS, COMBOS, OPTIONS, itemsIn, itemById, comboById, defaultOpts, unitPrice, comboPrice, priceCart, addToCart, fmtPKR, PRICE_LABEL } from '../sim/menu.js';
import { PAYMENTS } from '../sim/orders.js';
import { drawLogo } from '../ui/brandassets.js';
import { C, box, text, ur, wrap, drawItemArt, payGlyph, ease } from './draw.js';
import { encodeQR, drawQR } from './qr.js';

const STEPS = [['received', 'Received', 'موصول'], ['preparing', 'Preparing', 'تیاری'], ['ready', 'Ready', 'تیار'], ['out-to-car', 'On its way to your car', 'گاڑی کی طرف'], ['delivered', 'Delivered', 'پہنچ گیا']];
const STEPS_COUNTER = [['received', 'Received', 'موصول'], ['preparing', 'Preparing', 'تیاری'], ['ready', 'Ready', 'تیار'], ['at-counter', 'At the counter / window', 'کاؤنٹر پر'], ['delivered', 'Collected', 'وصول']];
const UI_UR = { title: 'فیول اور فوڈ آرڈر', back: 'واپس', cart: 'ٹوکری', pay: 'ادائیگی', add: 'ٹوکری میں ڈالیں', total: 'کل', greet: 'السلام علیکم! آپ کیا لیں گے؟', deals: 'خاص پیشکش', car: 'میری گاڑی تک', counter: 'کاؤنٹر سے', more: 'مزید شامل کریں', touch: 'آرڈر کے لیے اسکرین چھوئیں', order: 'آرڈر', eta: 'متوقع وقت', newo: 'نیا آرڈر', done: 'ختم', empty: 'ٹوکری خالی ہے' };

export function createKioskUI({ id, kind = 'in-lane', channel = 'in-lane-kiosk', label = '', app }) {
  const st = { page: 'attract', lang: 'en', large: false, contrast: false, cat: null, catPage: 0, item: null, opts: {}, qty: 1, cart: [], deliverTo: kind === 'free' || kind === 'drive' ? 'counter' : 'car', pay: null, payT: 0, orderId: null, idle: 0, hits: [], press: null, pressT: 0, msg: null, msgT: 0, attractI: 0 };
  const L = (en, key) => (st.lang === 'ur' && UI_UR[key] ? UI_UR[key] : en);
  const ui = {
    id, kind, channel, st,
    touch() { st.idle = 0; },
    tick(dt) {
      st.idle += dt; st.payT += dt; st.msgT += dt;
      const o = ui.order();
      const busy = o && o.status !== 'delivered' && o.status !== 'cancelled';
      if (st.page !== 'attract' && st.idle > (busy ? 240 : st.page === 'status' ? 60 : 45) && !ui.focused) ui.reset();
      if (st.page === 'pay' && st.pay && st.payT > (st.pay === 'Raast QR' ? 2.6 : 1.8)) ui.finishPay();
    },
    order: () => (st.orderId ? app.orders()?.get(st.orderId) : null),
    reset() { Object.assign(st, { page: 'attract', cat: null, item: null, cart: [], pay: null, orderId: null, catPage: 0, msg: null }); },
    go(page) { st.page = page; st.idle = 0; },
    flash(msg) { st.msg = msg; st.msgT = 0; },
    finishPay() {
      const method = st.pay; st.pay = null;
      const o = app.placeOrder({ channel, cart: st.cart, payment: method, deliverTo: st.deliverTo, kiosk: id });
      if (!o) { st.page = 'cart'; ui.flash('Order could not be placed'); return; }
      st.orderId = o.id; st.cart = []; st.page = 'status';
    },
    /** Handle a click at canvas pixel coords. Returns true if a button was hit. */
    click(px, py) {
      st.idle = 0;
      for (let i = st.hits.length - 1; i >= 0; i--) { const h = st.hits[i]; if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) { st.press = h; st.pressT = 0; h.fn(); return true; } }
      if (st.page === 'attract') { st.page = 'home'; return true; }
      return false;
    },
    /** Buttons for automated testing / keyboard: list of labels currently on screen. */
    buttons: () => st.hits.map((h) => h.label),
    press(label) { const h = st.hits.find((x) => x.label === label); if (h) { h.fn(); st.idle = 0; return true; } return false; },
    draw(g, W, H, t) {
      const kx = W / 540, ky = H / 864; st.hits = [];
      g.save(); g.scale(kx, ky);
      // theme
      const T = st.contrast ? { bg: '#000', panel: '#000', panel2: '#111', text: '#fff', mute: '#ffe066', accent: '#FFD520', border: '#fff', btn: '#000', btnText: '#FFD520' }
        : { bg: '#0b1626', panel: '#12233d', panel2: '#183156', text: '#fff', mute: '#a9bbd1', accent: C.yellow, border: 'rgba(255,255,255,0.14)', btn: C.green, btnText: '#fff' };
      const F = st.large ? 1.25 : 1;
      const hit = (x, y, w, h, label, fn) => st.hits.push({ x: x * kx, y: y * ky, w: w * kx, h: h * ky, label, fn });
      const btn = (x, y, w, h, label, fn, { fill = T.btn, col = T.btnText, size = 22, urLabel = null, stroke = st.contrast ? '#fff' : null, art = null, show = null } = {}) => {
        const pressed = st.press && st.press.label === label && st.pressT < 0.25;
        box(g, x, y, w, h, 14, pressed ? '#ffffff33' : fill, stroke, st.contrast ? 3 : 2);
        if (art) art(x, y, w, h);
        const shown = st.lang === 'ur' && urLabel ? urLabel : (show ?? label);
        if (size < 1 || !shown) { /* art-only button */ } else if (st.lang === 'ur' && urLabel) ur(g, shown, x + w / 2, y + h / 2, size * F, { color: col, align: 'center', maxW: w - 16, weight: 600 });
        else text(g, shown, x + w / 2, y + h / 2, size * F, { color: col, align: 'center', maxW: w - 16 });
        hit(x, y, w, h, label, fn);
      };
      st.pressT += 0.15;
      g.fillStyle = T.bg; g.fillRect(0, 0, 540, 864);

      if (st.page === 'attract') { drawAttract(g, t, T, L, st); hit(0, 0, 540, 864, 'Start', () => ui.go('home')); g.restore(); return; }

      // header
      const hg = g.createLinearGradient(0, 0, 540, 0); hg.addColorStop(0, st.contrast ? '#000' : C.blue); hg.addColorStop(1, st.contrast ? '#000' : '#0b3a78');
      g.fillStyle = hg; g.fillRect(0, 0, 540, 84); g.fillStyle = st.contrast ? '#fff' : C.green; g.fillRect(0, 82, 540, 4);
      drawLogo(g, 'roundel', 10, 10, 64, 64);
      if (st.lang === 'ur') ur(g, UI_UR.title, 250, 34, 26, { align: 'right', maxW: 170 }); else text(g, 'Order Fuel & Food', 84, 32, 24, { maxW: 200 });
      text(g, label || id, 84, 60, 14, { color: T.mute, weight: 500, maxW: 200 });
      btn(298, 18, 78, 48, st.lang === 'en' ? 'اردو' : 'EN', () => { st.lang = st.lang === 'en' ? 'ur' : 'en'; }, { fill: '#ffffff22', size: 20 });
      btn(382, 18, 70, 48, 'A+', () => { st.large = !st.large; st.catPage = 0; }, { fill: st.large ? T.accent : '#ffffff22', col: st.large ? '#111' : '#fff', size: 22 });
      btn(458, 18, 70, 48, '◐', () => { st.contrast = !st.contrast; }, { fill: st.contrast ? T.accent : '#ffffff22', col: st.contrast ? '#111' : '#fff', size: 26 });

      const page = st.page;
      if (page === 'home') pageHome(); else if (page === 'cat') pageCat(); else if (page === 'item') pageItem(); else if (page === 'cart') pageCart(); else if (page === 'pay') pagePay(); else if (page === 'status') pageStatus();
      // footer: cart / order bar
      if (page !== 'status' && page !== 'pay') {
        const pc = priceCart(st.cart); const n = st.cart.reduce((s, l) => s + l.qty, 0);
        box(g, 0, 776, 540, 88, 0, st.contrast ? '#000' : '#08111e');
        g.fillStyle = T.border; g.fillRect(0, 776, 540, 2);
        if (n) { text(g, `${n} item${n > 1 ? 's' : ''} · ${fmtPKR(pc.total)}`, 20, 806, 22 * F, { maxW: 280 }); btn(320, 786, 204, 56, page === 'cart' ? 'Pay' : 'View cart', () => ui.go(page === 'cart' ? 'pay' : 'cart'), { urLabel: page === 'cart' ? UI_UR.pay : UI_UR.cart, size: 22 }); }
        else { const o = ui.order(); if (o && o.status !== 'delivered') btn(20, 786, 500, 56, `Order #${o.no} · ${o.status.replace(/-/g, ' ')} — track`, () => ui.go('status'), { fill: T.panel2, size: 20 }); else text(g, L('Your cart is empty', 'empty'), 20, 806, 20 * F, { color: T.mute, weight: 500 }); }
        text(g, PRICE_LABEL, 270, 852, 12, { color: T.mute, weight: 500, align: 'center' });
      }
      if (st.msg && st.msgT < 2.5) { box(g, 60, 700, 420, 54, 14, '#000c', T.accent, 2); text(g, st.msg, 270, 727, 20, { align: 'center', maxW: 400, color: T.accent }); }
      g.restore();

      function back(to) { btn(16, 98, 110, 46, '‹ Back', () => ui.go(to), { fill: T.panel2, size: 20, urLabel: '‹ ' + UI_UR.back }); }
      function pageHome() {
        if (st.lang === 'ur') ur(g, UI_UR.greet, 524, 118, 24, { align: 'right', maxW: 500 }); else text(g, 'Assalam-o-Alaikum! What would you like?', 20, 118, 22 * F, { maxW: 500 });
        const cols = 2, tw = 246, th = st.large ? 118 : 112;
        CATEGORIES.forEach((c, i) => {
          const x = 18 + (i % cols) * (tw + 12), y = 146 + Math.floor(i / cols) * (th + 10);
          const first = itemsIn(c.id)[0];
          btn(x, y, tw, th, c.en, () => { st.cat = c.id; st.catPage = 0; ui.go('cat'); }, { fill: st.contrast ? '#000' : T.panel, size: 0.01, urLabel: c.ur,
            art: (bx, by, bw, bh) => {
              g.fillStyle = st.contrast ? '#fff' : c.colour; g.fillRect(bx + 12, by + bh - 8, bw - 24, 4);
              drawItemArt(g, first.icon, bx + 54, by + bh / 2 - 2, 92, t + i, st.contrast ? null : c.colour + '55');
              if (st.lang === 'ur') ur(g, c.ur, bx + bw - 12, by + bh / 2, 21 * F, { align: 'right', maxW: bw - 112, weight: 600 }); else wrap(g, c.en, bx + 106, by + bh / 2 - (c.en.length > 14 ? 22 : 11) * F, bw - 116, 20 * F, { weight: 800 });
            } });
        });
        // deals strip
        const dy = 146 + 4 * (th + 10) + 4;
        if (st.lang === 'ur') ur(g, UI_UR.deals, 524, dy + 12, 20, { align: 'right', color: T.accent }); else text(g, 'Combo deals', 20, dy + 12, 18 * F, { color: T.accent });
        COMBOS.forEach((c, i) => {
          const x = 18 + i * 172, y = dy + 26, w = 162, h = 776 - dy - 36;
          btn(x, y, w, h, c.en, () => { addToCart(st.cart, { kind: 'combo', id: c.id }); ui.flash(`Added: ${c.en}`); }, { fill: st.contrast ? '#000' : '#1d3a26', size: 0.01, urLabel: c.ur, art: (bx, by, bw, bh) => {
            drawItemArt(g, 'fuel', bx + 26, by + bh / 2 - 8, 46, t); drawItemArt(g, c.icon, bx + 60, by + bh / 2 - 8, 46, t);
            wrap(g, c.en, bx + 86, by + 8, bw - 92, 13 * F, { weight: 700, maxLines: 3 });
            text(g, fmtPKR(comboPrice(c)), bx + 10, by + bh - 14, 15 * F, { color: T.accent, maxW: bw - 20 });
          } });
        });
      }
      function pageCat() {
        back('home');
        const c = CATEGORIES.find((x) => x.id === st.cat); const items = itemsIn(st.cat);
        if (st.lang === 'ur') ur(g, c.ur, 524, 121, 26, { align: 'right', maxW: 380 }); else text(g, c.en, 140, 121, 24 * F, { maxW: 380 });
        const per = st.large ? 3 : 4, pages = Math.ceil(items.length / per); st.catPage = Math.min(st.catPage, pages - 1);
        const list = items.slice(st.catPage * per, st.catPage * per + per);
        const cols = st.large ? 1 : 2, tw = st.large ? 504 : 246, th = st.large ? 170 : 262;
        list.forEach((it, i) => {
          const x = 18 + (i % cols) * (tw + 12), y = 158 + Math.floor(i / cols) * (th + 12);
          btn(x, y, tw, th, it.en, () => { st.item = it.id; st.opts = defaultOpts(it); st.qty = 1; ui.go('item'); }, { fill: st.contrast ? '#000' : T.panel, size: 0.01, urLabel: it.ur, art: (bx, by, bw, bh) => {
            const big = !st.large; const ax = big ? bx + bw / 2 : bx + 80, ay = big ? by + 92 : by + bh / 2;
            drawItemArt(g, it.icon, ax, ay, big ? 150 : 140, t + i, st.contrast ? null : c.colour + '55');
            const tx = big ? bx + 14 : bx + 164, ty = big ? by + 178 : by + 40, tw2 = big ? bw - 28 : bw - 180;
            if (st.lang === 'ur') ur(g, it.ur, tx + tw2, ty + 12, 21 * F, { align: 'right', maxW: tw2, weight: 600 }); else wrap(g, it.en, tx, ty, tw2, 18 * F, { weight: 800, maxLines: 2 });
            text(g, it.price ? fmtPKR(it.price) : 'Free', tx, by + bh - 22, 20 * F, { color: T.accent });
          } });
        });
        if (pages > 1) {
          btn(18, 712, 150, 54, '‹ Prev', () => { st.catPage = (st.catPage - 1 + pages) % pages; }, { fill: T.panel2, size: 20 });
          text(g, `${st.catPage + 1} / ${pages}`, 270, 739, 20, { align: 'center', color: T.mute });
          btn(372, 712, 150, 54, 'Next ›', () => { st.catPage = (st.catPage + 1) % pages; }, { fill: T.panel2, size: 20 });
        }
      }
      function pageItem() {
        back('cat');
        const it = itemById(st.item); if (!it) { ui.go('home'); return; }
        const cat = CATEGORIES.find((c) => c.id === it.cat);
        drawItemArt(g, it.icon, 140, 250, 200, t, st.contrast ? null : cat.colour + '66');
        wrap(g, it.en, 262, 166, 262, 24 * F, { weight: 800, maxLines: 3 });
        ur(g, it.ur, 524, 262, 22, { align: 'right', maxW: 262, color: T.mute, weight: 500 });
        wrap(g, it.desc, 262, 290, 262, 16 * F, { color: T.mute, maxLines: 3 });
        let y = 364;
        for (const key of it.custom) {
          const o = OPTIONS[key];
          if (st.lang === 'ur') ur(g, o.ur, 524, y + 10, 18, { align: 'right', color: T.mute }); else text(g, o.en, 20, y + 10, 17 * F, { color: T.mute });
          const n = o.values.length, w = (504 - (n - 1) * 8) / n;
          o.values.forEach(([v, en, u], i) => {
            const on = st.opts[key] === v;
            btn(18 + i * (w + 8), y + 26, w, 48, `${o.en}: ${en}`, () => { st.opts[key] = v; }, { fill: on ? T.accent : T.panel2, col: on ? '#111' : '#fff', size: 18, urLabel: u, show: en });
          });
          y += 88;
        }
        if (!it.custom.length) { y = wrap(g, it.cat === 'lubes' ? 'Genuine PSO lubricant. Ask the attendant to check your oil level — free at your bay.' : 'Brought to your car window or ready at the counter.', 20, y, 500, 17 * F, { color: T.mute }) + 10; }
        // qty + add
        const qy = 640;
        btn(18, qy, 70, 60, '−', () => { st.qty = Math.max(1, st.qty - 1); }, { fill: T.panel2, size: 30 });
        text(g, String(st.qty), 125, qy + 30, 30, { align: 'center' });
        btn(162, qy, 70, 60, '+', () => { st.qty = Math.min(9, st.qty + 1); }, { fill: T.panel2, size: 30 });
        const price = unitPrice(it, st.opts) * st.qty;
        btn(248, qy, 276, 60, `Add · ${price ? fmtPKR(price) : 'Free'}`, () => { addToCart(st.cart, { id: it.id, opts: { ...st.opts }, qty: st.qty }); ui.flash(`Added ${st.qty} × ${it.en}`); ui.go('cat'); }, { urLabel: `${UI_UR.add} · ${price}`, size: 22 });
      }
      function pageCart() {
        back('home');
        if (st.lang === 'ur') ur(g, UI_UR.cart, 524, 121, 26, { align: 'right' }); else text(g, 'Your order', 140, 121, 24 * F);
        const pc = priceCart(st.cart);
        if (!pc.lines.length) { text(g, L('Your cart is empty', 'empty'), 270, 300, 24, { align: 'center', color: T.mute }); btn(130, 350, 280, 60, 'Browse the menu', () => ui.go('home'), { urLabel: UI_UR.more }); return; }
        let y = 160; const rows = pc.lines.slice(0, 5);
        rows.forEach((l, i) => {
          box(g, 18, y, 504, 76, 12, T.panel, T.border, 1);
          const art = l.kind === 'combo' ? comboById(l.id).icon : itemById(l.id).icon;
          drawItemArt(g, art, 56, y + 38, 60, t);
          text(g, l.name, 94, y + 24, 18 * F, { maxW: 210 }); text(g, l.label || (l.kind === 'combo' ? `incl. ${fmtPKR(l.fuel)} fuel prepay` : ''), 94, y + 52, 13 * F, { color: T.mute, weight: 500, maxW: 210 });
          btn(310, y + 14, 46, 46, `− ${l.name} ${i}`, () => { st.cart[i].qty--; if (st.cart[i].qty <= 0) st.cart.splice(i, 1); }, { fill: T.panel2, size: 0.01 }); text(g, '−', 333, y + 37, 26, { align: 'center' });
          text(g, String(l.qty), 376, y + 37, 22, { align: 'center' });
          btn(396, y + 14, 46, 46, `+ ${l.name} ${i}`, () => { st.cart[i].qty = Math.min(9, st.cart[i].qty + 1); }, { fill: T.panel2, size: 0.01 }); text(g, '+', 419, y + 37, 26, { align: 'center' });
          text(g, l.total ? fmtPKR(l.total) : 'Free', 514, y + 37, 15 * F, { align: 'right', color: T.accent, maxW: 70 });
          y += 84;
        });
        if (pc.lines.length > 5) { text(g, `+ ${pc.lines.length - 5} more line(s)`, 20, y + 6, 16, { color: T.mute }); y += 20; }
        y = Math.max(y, 500);
        if (st.lang === 'ur') ur(g, 'ڈیلیوری', 524, y + 8, 18, { align: 'right', color: T.mute }); else text(g, 'Deliver to', 20, y + 8, 17 * F, { color: T.mute });
        const carOK = app.canDeliverToCar(ui);
        btn(18, y + 24, 248, 62, carOK ? `My car · ${app.bayLabel(ui)}` : 'My car (sit in a car)', () => { if (carOK) st.deliverTo = 'car'; else ui.flash('Drive up or sit in your car for window delivery'); }, { fill: st.deliverTo === 'car' ? T.accent : T.panel2, col: st.deliverTo === 'car' ? '#111' : carOK ? '#fff' : T.mute, size: 17, urLabel: UI_UR.car });
        btn(274, y + 24, 248, 62, kind === 'drive' ? 'Drive-thru window' : 'Counter pickup', () => { st.deliverTo = 'counter'; }, { fill: st.deliverTo === 'counter' ? T.accent : T.panel2, col: st.deliverTo === 'counter' ? '#111' : '#fff', size: 17, urLabel: UI_UR.counter });
        if (st.deliverTo === 'car' && !carOK) st.deliverTo = 'counter';
        text(g, `${L('Total', 'total')}: ${fmtPKR(pc.total)}`, 20, y + 112, 24 * F, { color: T.accent });
        btn(330, y + 92, 192, 44, '+ Add more', () => ui.go('home'), { fill: T.panel2, size: 18, urLabel: UI_UR.more });
      }
      function pagePay() {
        back('cart');
        const pc = priceCart(st.cart);
        if (st.lang === 'ur') ur(g, UI_UR.pay, 524, 121, 26, { align: 'right' }); else text(g, 'Choose payment', 140, 121, 24 * F);
        text(g, fmtPKR(pc.total), 270, 186, 40, { align: 'center', color: T.accent });
        if (st.pay) {
          box(g, 40, 230, 460, 500, 24, T.panel, T.border, 2);
          const p = st.pay, prog = Math.min(1, st.payT / (p === 'Raast QR' ? 2.6 : 1.8));
          if (p === 'Raast QR') { drawQR(g, ui._qr || (ui._qr = encodeQR(`PSO-RAAST-SIM:${id}:${pc.total}`)), 150, 260, 240); text(g, 'Scan with your banking app', 270, 530, 20, { align: 'center' }); }
          else { payGlyph(g, p, 270, 380, 220 * (1 + Math.sin(prog * Math.PI) * 0.04)); text(g, p === 'Card' ? 'Tap or insert your card' : p === 'Fuelink' ? 'Fuelink card ••1024 — authorising' : p === 'DIGICASH' ? 'DIGICASH wallet — confirm on your phone' : 'Pay the cashier at the window', 270, 530, 20, { align: 'center', maxW: 420 }); }
          box(g, 90, 580, 360, 14, 7, '#ffffff22'); box(g, 90, 580, 360 * ease(prog), 14, 7, C.green);
          text(g, prog < 1 ? 'Processing…' : 'Approved ✓', 270, 630, 24, { align: 'center', color: prog < 1 ? T.mute : C.led });
          text(g, 'SIMULATED payment — no real money moves', 270, 700, 14, { align: 'center', color: T.mute, weight: 500 });
          return;
        }
        PAYMENTS.forEach((p, i) => {
          const x = i < 4 ? 18 + (i % 2) * 258 : 18, y = 230 + Math.floor(i / 2) * 150, w = i < 4 ? 246 : 504;
          btn(x, y, w, 136, p, () => { st.pay = p; st.payT = 0; ui._qr = null; }, { fill: st.contrast ? '#000' : T.panel, size: 0.01, art: (bx, by, bw, bh) => { payGlyph(g, p, bx + 70, by + bh / 2, 92); text(g, p, bx + 130, by + bh / 2, 22 * F, { maxW: bw - 140 }); } });
        });
        text(g, 'Raast QR is live at 102 PSO outlets (capstone §1.6)', 270, 700, 14, { align: 'center', color: T.mute, weight: 500 });
      }
      function pageStatus() {
        const o = ui.order();
        if (!o) { ui.go('home'); return; }
        const steps = o.deliverTo === 'car' ? STEPS : STEPS_COUNTER;
        text(g, L('Order', 'order'), 270, 124, 22, { align: 'center', color: T.mute });
        text(g, `#${o.no}`, 270, 186, 76, { align: 'center', color: T.accent, weight: 900 });
        const left = app.orders().etaLeft(o);
        const doneNow = o.status === 'delivered';
        text(g, doneNow ? 'Shukriya! Enjoy.' : `${L('ETA', 'eta')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 270, 250, 30, { align: 'center' });
        text(g, `${o.deliverTo === 'car' ? `To your car · ${o.plate || ''} ${o.bay ? '· ' + o.bay : ''}` : kind === 'drive' ? 'Collect at the drive-thru window' : 'Collect at the VIBE counter'} · paid by ${o.payment}`, 270, 290, 16, { align: 'center', color: T.mute, maxW: 500 });
        const cur = steps.findIndex((s) => s[0] === o.status);
        steps.forEach(([sid, en, u], i) => {
          const y = 340 + i * 68, done = cur >= i, now = cur === i;
          box(g, 40, y, 460, 56, 14, now ? (st.contrast ? '#222' : '#1d3a26') : T.panel, done ? C.led : T.border, done ? 3 : 1);
          g.fillStyle = done ? C.led : '#ffffff33'; g.beginPath(); g.arc(76, y + 28, 14, 0, 7); g.fill();
          if (done) text(g, '✓', 76, y + 29, 18, { align: 'center', color: '#06210f' });
          if (st.lang === 'ur') ur(g, u, 480, y + 28, 22, { align: 'right' }); else text(g, en, 104, y + 28, 20 * F, { color: done ? '#fff' : T.mute, maxW: 380 });
          if (now && !doneNow) { const a = (Math.sin(t * 2.2) + 1) / 2; g.globalAlpha = 0.35 + a * 0.4; g.fillStyle = T.accent; g.beginPath(); g.arc(470, y + 28, 7, 0, 7); g.fill(); g.globalAlpha = 1; }
        });
        btn(18, 700, 248, 62, 'New order', () => { st.orderId = null; ui.go('home'); }, { fill: T.panel2, size: 20, urLabel: UI_UR.newo });
        btn(274, 700, 248, 62, 'Done', () => ui.reset(), { size: 20, urLabel: UI_UR.done });
        text(g, 'Same order shows in the PSO app and on the pickup board', 270, 790, 14, { align: 'center', color: T.mute, weight: 500 });
      }
    },
  };
  return ui;
}

function drawAttract(g, t, T, L, st) {
  const gr = g.createLinearGradient(0, 0, 0, 864); gr.addColorStop(0, st.contrast ? '#000' : '#0b2a55'); gr.addColorStop(1, st.contrast ? '#000' : '#06101e');
  g.fillStyle = gr; g.fillRect(0, 0, 540, 864);
  // slow drifting light bands (no flashing)
  if (!st.contrast) for (let i = 0; i < 3; i++) { const y = ((t * 18 + i * 300) % 1100) - 120; g.fillStyle = `rgba(0,166,90,${0.06 + i * 0.02})`; g.beginPath(); g.moveTo(0, y); g.lineTo(540, y - 120); g.lineTo(540, y - 60); g.lineTo(0, y + 60); g.fill(); }
  const pulse = 1 + Math.sin(t * 0.9) * 0.03;
  drawLogo(g, 'roundel', 270 - 70 * pulse, 60, 140 * pulse, 140 * pulse);
  text(g, 'Order Fuel & Food', 270, 236, 34, { align: 'center', weight: 800 });
  ur(g, 'فیول اور فوڈ آرڈر کریں', 270, 280, 28, { align: 'center', weight: 600, color: '#d8ffe9' });
  // rotating featured items, 4 s each with cross-fade
  const feat = ['karak', 'parathaRoll', 'wrapBox', 'carient', 'samosa', 'icedcoffee', 'visor'];
  const i = Math.floor(t / 4) % feat.length, f = (t % 4) / 4, a = Math.min(1, f / 0.12, (1 - f) / 0.12);
  const it = itemById(feat[i]);
  g.globalAlpha = Math.max(0, a); drawItemArt(g, it.icon, 270, 440, 230, t, '#00A65A44');
  text(g, it.en, 270, 580, 26, { align: 'center', maxW: 480 }); text(g, it.price ? fmtPKR(it.price) : 'Complimentary', 270, 616, 22, { align: 'center', color: C.yellow });
  g.globalAlpha = 1;
  box(g, 60, 664, 420, 70, 35, C.green); text(g, 'Touch to order', 270, 690, 26, { align: 'center' }); ur(g, 'آرڈر کے لیے چھوئیں', 270, 718, 18, { align: 'center' });
  text(g, 'We bring it to your car window', 270, 768, 18, { align: 'center', color: '#cfe1f4' });
  text(g, '37 % of rare store visitors don’t want to leave the vehicle — capstone §4.3', 270, 800, 13, { align: 'center', color: '#8fa8c4', weight: 500, maxW: 510 });
  text(g, PRICE_LABEL, 270, 840, 12, { align: 'center', color: '#6f86a3', weight: 500 });
}
