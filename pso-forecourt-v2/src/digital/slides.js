// LED SCREEN CONTENT (WS9): weather + 6-hour forecast, "PSO Updates" (only items
// from capstone.json / facts.json, attributed), station notices, order pickup board
// and 10–20 s procedurally animated promo spots using the official logos.
// Every slide: draw(g, w, h, t, pt, info) in a w × h box; pt = seconds into the slide.
// Photo-safe: only fades/slides of >= 0.45 s, no flashing, no strobing.
import { drawLogo } from '../ui/brandassets.js';
import { C, box, text, ur, wrap, weatherGlyph, drawItemArt, ease, env, clamp01 } from './draw.js';
import FACTS from '../data/facts.json';
import CAP from '../data/capstone.json';

const bg = (g, w, h, a, b) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const fadeIn = (g, pt) => { g.globalAlpha = clamp01(pt / 0.5); };
/** Brand-colour wipe band sweeping across once (smooth, 0.9 s). */
function wipe(g, w, h, pt, col, at = 0) {
  const k = ease(clamp01((pt - at) / 0.9)); if (k <= 0 || k >= 1) return;
  g.save(); g.globalAlpha = 0.85 * Math.sin(k * Math.PI); g.fillStyle = col;
  g.beginPath(); const x = -w * 0.4 + k * w * 1.6; g.moveTo(x, 0); g.lineTo(x + w * 0.25, 0); g.lineTo(x + w * 0.05, h); g.lineTo(x - w * 0.2, h); g.fill(); g.restore();
}
/** Word-by-word kinetic headline. */
function kinetic(g, words, x, y, size, pt, start, { color = '#fff', gap = 0.22, weight = 900, maxW = 0 } = {}) {
  g.font = `${weight} ${size}px "Inter","Segoe UI",Arial,sans-serif`;
  let cx = x;
  const sp = g.measureText(' ').width;
  const total = words.reduce((s, wd) => s + g.measureText(wd).width + sp, 0);
  const sc = maxW && total > maxW ? maxW / total : 1;
  words.forEach((wd, i) => {
    const k = ease(clamp01((pt - start - i * gap) / 0.5));
    g.save(); g.globalAlpha *= k; g.translate(cx, y + (1 - k) * size * 0.5); g.scale(sc, sc);
    g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(wd, 0, 0); g.restore();
    cx += (g.measureText(wd).width + sp) * sc;
  });
}
const corner = (g, w, h, night) => { const s = h * 0.16; drawLogo(g, 'roundel', w - s * 1.15, h * 0.04, s, s); };
const tag = (g, s, w, h) => text(g, s, w - h * 0.03, h * 0.95, h * 0.04, { align: 'right', color: 'rgba(255,255,255,0.55)', weight: 500, maxW: w * 0.6 });

/* ---------------- information slides ---------------- */
export function slideWeather(g, w, h, t, pt, info) {
  const W = info.weather(); const night = W.night > 0.5;
  bg(g, w, h, night ? '#081426' : '#0f4c8a', night ? '#02060d' : '#0a2a4d');
  fadeIn(g, pt);
  text(g, 'Hyderabad weather', h * 0.06, h * 0.12, h * 0.08, { color: '#cfe1f4', maxW: w * 0.5 });
  ur(g, 'حیدرآباد کا موسم', w - h * 0.25, h * 0.12, h * 0.075, { align: 'right', color: '#cfe1f4', maxW: w * 0.3 });
  weatherGlyph(g, W.summary, h * 0.3, h * 0.45, h * 0.42, t, night);
  text(g, `${W.temp}°C`, h * 0.56, h * 0.4, h * 0.2, { weight: 900, maxW: w * 0.3 });
  text(g, `${W.summary} · wind ${W.wind} Bft · ${W.clock}`, h * 0.56, h * 0.56, h * 0.06, { color: '#d8e6f5', weight: 600, maxW: w - h * 0.6 });
  const fc = info.forecast(); const cw = (w - h * 0.12) / fc.length;
  fc.forEach((f, i) => {
    const x = h * 0.06 + i * cw, y = h * 0.66, k = ease(clamp01((pt - 0.3 - i * 0.12) / 0.5));
    g.save(); g.globalAlpha *= k;
    box(g, x + 4, y, cw - 8, h * 0.24, h * 0.03, 'rgba(255,255,255,0.08)');
    text(g, f.label, x + cw / 2, y + h * 0.04, h * 0.045, { align: 'center', color: '#cfe1f4', maxW: cw - 10 });
    weatherGlyph(g, f.summary, x + cw / 2, y + h * 0.12, h * 0.1, t, f.night);
    text(g, `${f.temp}°`, x + cw / 2, y + h * 0.205, h * 0.05, { align: 'center', maxW: cw - 10 });
    g.restore();
  });
  tag(g, 'In-game forecast · SIMULATED', w, h);
}
let tickerX = 0;
export function slideUpdates(g, w, h, t, pt, info) {
  bg(g, w, h, '#0b1a33', '#050b16'); fadeIn(g, pt);
  g.fillStyle = C.blue; g.fillRect(0, 0, w, h * 0.17); g.fillStyle = C.green; g.fillRect(0, h * 0.17, w, h * 0.012);
  drawLogo(g, 'roundel', h * 0.02, h * 0.015, h * 0.14, h * 0.14);
  text(g, 'PSO Updates', h * 0.2, h * 0.085, h * 0.08, { maxW: w * 0.5 }); ur(g, 'پی ایس او اپڈیٹس', w - h * 0.04, h * 0.09, h * 0.07, { align: 'right', maxW: w * 0.35 });
  const items = FACTS.updates; const per = 5.5; const i = Math.floor(pt / per) % items.length; const it = items[i]; const lp = pt % per;
  const a = env(lp, 0, per);
  g.save(); g.globalAlpha *= a;
  wrap(g, it.en, h * 0.08, h * 0.3, w - h * 0.16, h * 0.11, { weight: 800, maxLines: 2 });
  ur(g, it.ur, w - h * 0.08, h * 0.66, h * 0.08, { align: 'right', color: '#d8ffe9', maxW: w - h * 0.16 });
  text(g, `Source: ${it.attr}`, h * 0.08, h * 0.8, h * 0.045, { color: '#9fb0c4', weight: 500, maxW: w - h * 0.16 });
  g.restore();
  for (let k = 0; k < items.length; k++) { g.fillStyle = k === i ? C.yellow : 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(w / 2 + (k - items.length / 2) * h * 0.05, h * 0.92, h * 0.012, 0, 7); g.fill(); }
}
export function slideNotices(g, w, h, t, pt) {
  bg(g, w, h, '#0e1a12', '#050a07'); fadeIn(g, pt);
  g.fillStyle = C.yellow; g.fillRect(0, 0, w, h * 0.14);
  text(g, 'SAFETY ON THE FORECOURT', h * 0.05, h * 0.07, h * 0.07, { color: '#111', weight: 900, maxW: w * 0.6 }); ur(g, 'فورکورٹ پر حفاظت', w - h * 0.05, h * 0.075, h * 0.065, { align: 'right', color: '#111', maxW: w * 0.35 });
  const n = FACTS.notices; const per = 3.2; const shown = 3; const base = Math.floor(pt / (per * shown)) * shown;
  for (let k = 0; k < shown; k++) {
    const it = n[(base + k) % n.length]; const y = h * 0.22 + k * h * 0.25; const a = ease(clamp01((pt % (per * shown) - k * 0.3) / 0.5));
    g.save(); g.globalAlpha *= a;
    box(g, h * 0.05, y, w - h * 0.1, h * 0.21, h * 0.03, 'rgba(255,255,255,0.06)', 'rgba(255,213,32,0.5)', 2);
    text(g, it.en, h * 0.1, y + h * 0.07, h * 0.065, { maxW: w - h * 0.2 });
    ur(g, it.ur, w - h * 0.1, y + h * 0.15, h * 0.055, { align: 'right', color: '#ffe680', maxW: w - h * 0.2 });
    g.restore();
  }
}
export function slideOrders(g, w, h, t, pt, info) {
  bg(g, w, h, '#0e0e10', '#1a1a1e'); fadeIn(g, pt);
  drawLogo(g, 'vibe', h * 0.03, h * 0.03, h * 0.3, h * 0.13);
  text(g, 'Order pickup', h * 0.38, h * 0.095, h * 0.075, { maxW: w - h * 0.42 });
  const os = info.orders(); const prep = os.filter((o) => ['received', 'preparing', 'paid'].includes(o.status)); const ready = os.filter((o) => ['ready', 'at-counter', 'out-to-car'].includes(o.status));
  const col = (x, title, list, colr) => {
    text(g, title, x, h * 0.25, h * 0.06, { color: colr, maxW: w * 0.45 });
    if (!list.length) text(g, '—', x, h * 0.37, h * 0.08, { color: 'rgba(255,255,255,0.35)' });
    list.slice(0, 5).forEach((o, i) => { text(g, `#${o.no}`, x, h * 0.37 + i * h * 0.12, h * 0.09, { weight: 900, color: colr }); text(g, o.deliverTo === 'car' ? `→ car ${o.bay || ''}` : o.channel === 'drive-thru' ? '→ window' : '→ counter', x + h * 0.32, h * 0.37 + i * h * 0.12, h * 0.045, { color: '#cfd6df', weight: 500, maxW: w / 2 - h * 0.4 }); });
  };
  col(h * 0.05, 'Preparing · تیاری', prep, '#ffd8a8'); col(w / 2 + h * 0.02, 'Ready · تیار', ready, C.led);
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(w / 2 - 1, h * 0.22, 2, h * 0.7);
}

/* ---------------- promo spots (procedural motion graphics) ---------------- */
function promoCarient(g, w, h, t, pt) {
  bg(g, w, h, '#06331c', '#021208'); wipe(g, w, h, pt, C.yellow, 0.1);
  const k = ease(clamp01((pt - 0.4) / 1.2));
  g.save(); g.translate(w * 0.75, h * 0.55); g.rotate(Math.sin(t * 0.4) * 0.05); g.globalAlpha = k; drawItemArt(g, 'oil', 0, 0, h * 0.8 * (0.8 + 0.2 * k), t); g.restore();
  kinetic(g, ['CARIENT'], h * 0.08, h * 0.25, h * 0.17, pt, 0.5, { color: C.yellow, maxW: w * 0.55 });
  kinetic(g, ['Trusted', 'protection', 'for', 'your', 'engine.'], h * 0.08, h * 0.45, h * 0.075, pt, 1.2, { maxW: w * 0.58 });
  const a = clamp01((pt - 3) / 0.6); g.globalAlpha = a;
  box(g, h * 0.08, h * 0.58, w * 0.56, h * 0.2, h * 0.03, 'rgba(255,213,32,0.14)', C.yellow, 2);
  text(g, 'Fuel + Carient bundle: scan the QR at your pump', h * 0.12, h * 0.65, h * 0.05, { maxW: w * 0.5 });
  text(g, 'On-the-spot oil change at AutoCare', h * 0.12, h * 0.72, h * 0.045, { color: '#d8ffe9', weight: 500, maxW: w * 0.5 });
  g.globalAlpha = clamp01((pt - 6) / 0.6);
  text(g, `${CAP.lubes.competitorLubePct} % of surveyed drivers use another oil brand (capstone §${CAP.lubes.section.split(',')[0]})`, h * 0.08, h * 0.88, h * 0.04, { color: '#a8d5b8', weight: 500, maxW: w * 0.85 });
  g.globalAlpha = 1; corner(g, w, h);
}
function promoGrabGo(g, w, h, t, pt) {
  bg(g, w, h, '#00A651', '#007a3b'); wipe(g, w, h, pt, C.ssYellow, 0);
  const ka = ease(clamp01((pt - 0.3) / 0.8)); g.globalAlpha = ka;
  box(g, h * 0.06, h * 0.06, h * 0.62, h * 0.3, h * 0.04, '#fff'); drawLogo(g, 'shopStop', h * 0.08, h * 0.08, h * 0.58, h * 0.26);
  g.globalAlpha = 1;
  kinetic(g, ['GRAB', '&', 'GO'], h * 0.06, h * 0.5, h * 0.15, pt, 0.8, { color: C.ssYellow, maxW: w * 0.5 });
  kinetic(g, ['Fresh', 'wraps,', 'fruit', 'and', 'travel', 'packs —', 'to', 'your', 'window.'], h * 0.06, h * 0.68, h * 0.055, pt, 1.6, { maxW: w * 0.55 });
  ['box', 'fruit', 'bag', 'dates'].forEach((ic, i) => {
    const k = ease(clamp01((pt - 1 - i * 0.35) / 0.6)); const x = w * 0.62 + (i % 2) * w * 0.17, y = h * 0.3 + Math.floor(i / 2) * h * 0.4;
    g.save(); g.globalAlpha = k; g.translate(x + (1 - k) * w * 0.2, y + Math.sin(t * 0.8 + i) * h * 0.015); drawItemArt(g, ic, 0, 0, h * 0.34, t, 'rgba(255,255,255,0.25)'); g.restore();
  });
  g.globalAlpha = clamp01((pt - 5) / 0.6);
  text(g, `Grab & Go was the most-wanted new service: ${CAP.newServices.grabAndGoPct} % (capstone §4.12)`, h * 0.06, h * 0.88, h * 0.04, { color: '#e9ffe9', weight: 500, maxW: w * 0.9 });
  g.globalAlpha = 1;
}
function promoVibe(g, w, h, t, pt) {
  bg(g, w, h, '#0E0E10', '#1d1d22');
  const ka = ease(clamp01(pt / 0.8)); g.globalAlpha = ka;
  drawLogo(g, 'vibe', h * 0.06, h * 0.06, h * 0.6, h * 0.24); g.globalAlpha = 1;
  g.save(); g.translate(w * 0.72, h * 0.58); const s = 1 + Math.sin(t * 0.6) * 0.02; g.scale(s, s); drawItemArt(g, 'chai', 0, 0, h * 0.75, t, 'rgba(255,170,90,0.25)'); g.restore();
  kinetic(g, ['Karak', 'chai,'], h * 0.06, h * 0.45, h * 0.13, pt, 0.6, { color: '#ffcf8a', maxW: w * 0.55 });
  kinetic(g, ['brewed', 'slow.'], h * 0.06, h * 0.6, h * 0.13, pt, 1.2, { maxW: w * 0.55 });
  g.globalAlpha = clamp01((pt - 2.6) / 0.6);
  text(g, 'PKR 180 · indicative · order at the kiosk or in the PSO app', h * 0.06, h * 0.76, h * 0.05, { color: '#d9d9de', weight: 500, maxW: w * 0.58 });
  ur(g, 'وائب کڑک چائے — آپ کی کھڑکی تک', h * 0.06 + w * 0.5, h * 0.86, h * 0.055, { align: 'right', color: '#ffcf8a', maxW: w * 0.55 });
  g.globalAlpha = 1; corner(g, w, h);
}
function promoFuelink(g, w, h, t, pt) {
  bg(g, w, h, '#0b1a33', '#12509E'); wipe(g, w, h, pt, C.green, 0.2);
  // card
  const k = ease(clamp01((pt - 0.4) / 1)); g.save(); g.translate(w * 0.72, h * 0.5); g.rotate(-0.12 + (1 - k) * 0.4); g.globalAlpha = k;
  const cw = h * 0.85, ch = cw * 0.63; box(g, -cw / 2, -ch / 2, cw, ch, h * 0.04, '#0b2a55', C.green, 3);
  g.fillStyle = C.yellow; g.fillRect(-cw * 0.38, -ch * 0.12, cw * 0.14, ch * 0.18);
  text(g, 'FUELINK', -cw * 0.38, -ch * 0.32, ch * 0.13, { color: C.green, weight: 900 }); text(g, '7031 •••• •••• 1024', -cw * 0.38, ch * 0.2, ch * 0.09, { color: '#fff', weight: 600 }); drawLogo(g, 'roundel', cw * 0.22, -ch * 0.42, ch * 0.3, ch * 0.3);
  g.restore();
  kinetic(g, ['Fuelink'], h * 0.06, h * 0.22, h * 0.14, pt, 0.5, { color: C.green, maxW: w * 0.5 });
  ['Manage your fleet 24/7', 'Card limits & real-time alerts', 'Bills, reports, 6 months history', 'DIGICASH for individuals'].forEach((s, i) => {
    const a = ease(clamp01((pt - 1.4 - i * 0.6) / 0.5)); g.globalAlpha = a;
    g.fillStyle = C.green; g.beginPath(); g.arc(h * 0.09, h * (0.42 + i * 0.12), h * 0.018, 0, 7); g.fill();
    text(g, s, h * 0.13, h * (0.42 + i * 0.12), h * 0.055, { maxW: w * 0.48 });
  });
  g.globalAlpha = 1; tag(g, 'Concept mock-up · open the phone (P) → Fuelink', w, h);
}
function promoShaheen(g, w, h, t, pt) {
  bg(g, w, h, '#F0538A', '#a02a5a'); wipe(g, w, h, pt, '#fff', 0.1);
  kinetic(g, ['PSO', 'Shaheen'], h * 0.06, h * 0.22, h * 0.15, pt, 0.4, { maxW: w * 0.6 });
  kinetic(g, ['A', 'women-first', 'island,', 'lounge', 'and', 'e-scooty', 'charging.'], h * 0.06, h * 0.42, h * 0.065, pt, 1.1, { maxW: w * 0.62 });
  // stylised scooty silhouette moving gently
  g.save(); g.translate(w * 0.78 + Math.sin(t * 0.5) * h * 0.02, h * 0.62); g.globalAlpha = ease(clamp01((pt - 0.8) / 0.8));
  g.strokeStyle = '#fff'; g.lineWidth = h * 0.025; g.beginPath(); g.arc(-h * 0.18, h * 0.1, h * 0.08, 0, 7); g.stroke(); g.beginPath(); g.arc(h * 0.18, h * 0.1, h * 0.08, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(-h * 0.18, h * 0.1); g.lineTo(-h * 0.05, h * 0.02); g.lineTo(h * 0.1, h * 0.02); g.lineTo(h * 0.18, h * 0.1); g.moveTo(h * 0.1, h * 0.02); g.lineTo(h * 0.14, -h * 0.16); g.lineTo(h * 0.06, -h * 0.18); g.stroke();
  g.fillStyle = C.yellow; g.beginPath(); g.moveTo(0, -h * 0.12); g.lineTo(-h * 0.04, -h * 0.02); g.lineTo(0, -h * 0.03); g.lineTo(-h * 0.02, h * 0.04); g.lineTo(h * 0.05, -h * 0.06); g.lineTo(h * 0.01, -h * 0.05); g.closePath(); g.fill();
  g.restore();
  g.globalAlpha = clamp01((pt - 3) / 0.6);
  text(g, `${CAP.survey.female} % of the survey's respondents were women (capstone §4.2)`, h * 0.06, h * 0.86, h * 0.045, { weight: 500, maxW: w * 0.7 });
  ur(g, 'پی ایس او شاہین', w - h * 0.06, h * 0.86, h * 0.06, { align: 'right', maxW: w * 0.25 });
  g.globalAlpha = 1;
}
function promoEV(g, w, h, t, pt) {
  bg(g, w, h, '#062a2a', '#031414');
  kinetic(g, ['Charge', 'with', 'PSO.'], h * 0.06, h * 0.18, h * 0.13, pt, 0.3, { color: '#7cf3c1', maxW: w * 0.6 });
  // Karachi → Peshawar line with 9 stations lighting up one by one (illustrative positions)
  const x0 = w * 0.08, x1 = w * 0.92, y0 = h * 0.62, y1 = h * 0.38;
  const prog = clamp01((pt - 1) / 4);
  g.strokeStyle = 'rgba(124,243,193,0.25)'; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(w * 0.35, h * 0.72, w * 0.6, h * 0.28, x1, y1); g.stroke();
  const n = CAP.company.evChargersKhiPew;
  const P = (u) => { const a = 1 - u; return [a * a * a * x0 + 3 * a * a * u * w * 0.35 + 3 * a * u * u * w * 0.6 + u * u * u * x1, a * a * a * y0 + 3 * a * a * u * h * 0.72 + 3 * a * u * u * h * 0.28 + u * u * u * y1]; };
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; const [x, y] = P(u); const on = prog > u; g.fillStyle = on ? '#7cf3c1' : 'rgba(255,255,255,0.2)'; g.beginPath(); g.arc(x, y, h * (on ? 0.028 : 0.018), 0, 7); g.fill(); }
  text(g, 'Karachi', x0, y0 + h * 0.08, h * 0.045, { color: '#cfe1f4', align: 'center' }); text(g, 'Peshawar', x1, y1 - h * 0.08, h * 0.045, { color: '#cfe1f4', align: 'center' });
  g.globalAlpha = clamp01((pt - 4.5) / 0.6);
  text(g, `${n} EV charging stations on the Karachi–Peshawar route (capstone §1.6) · positions illustrative`, h * 0.06, h * 0.86, h * 0.045, { weight: 500, maxW: w * 0.88 });
  g.globalAlpha = 1; corner(g, w, h);
}
function promoHelmet(g, w, h, t, pt) {
  bg(g, w, h, '#12509E', '#0b2a55'); wipe(g, w, h, pt, C.green, 0.1);
  g.save(); g.translate(w * 0.74, h * 0.52); drawItemArt(g, 'helmet', 0, 0, h * 0.8, t); g.restore();
  kinetic(g, ['Helmet', 'care,'], h * 0.06, h * 0.22, h * 0.13, pt, 0.4, { maxW: w * 0.58 });
  kinetic(g, ['on', 'the', 'house.'], h * 0.06, h * 0.38, h * 0.13, pt, 1.0, { color: C.yellow, maxW: w * 0.58 });
  g.globalAlpha = clamp01((pt - 2.2) / 0.6);
  text(g, 'Complimentary visor cleaning at island M · ride safe', h * 0.06, h * 0.56, h * 0.055, { maxW: w * 0.58 });
  ur(g, 'ہیلمٹ وائزر کی مفت صفائی', h * 0.06 + w * 0.56, h * 0.68, h * 0.06, { align: 'right', color: '#d8ffe9', maxW: w * 0.56 });
  text(g, `Motorcycles: ${CAP.survey.motorcycle} % of respondents (capstone §4.2)`, h * 0.06, h * 0.86, h * 0.045, { color: '#cfe1f4', weight: 500, maxW: w * 0.6 });
  g.globalAlpha = 1;
}
function promoQuality(g, w, h, t, pt, info) {
  bg(g, w, h, '#0b1a33', '#081224');
  kinetic(g, ['Quality', 'tested', 'today.'], h * 0.06, h * 0.2, h * 0.13, pt, 0.3, { color: '#fff', maxW: w * 0.6 });
  const rows = [['Premier Euro 5', 'Density in band', '✓'], ['Hi-Octane Euro 5', 'Density in band', '✓'], ['Hi-Cetane Diesel Euro 5', 'Density in band', '✓'], ['5-litre measure check', 'Within tolerance', '✓']];
  rows.forEach((r, i) => {
    const a = ease(clamp01((pt - 1.2 - i * 0.5) / 0.5)); g.globalAlpha = a; const y = h * (0.38 + i * 0.12);
    box(g, h * 0.06, y - h * 0.05, w * 0.62, h * 0.1, h * 0.02, 'rgba(255,255,255,0.06)');
    text(g, r[0], h * 0.1, y, h * 0.05, { maxW: w * 0.3 }); text(g, r[1], h * 0.1 + w * 0.32, y, h * 0.045, { color: '#cfe1f4', weight: 500, maxW: w * 0.22 });
    text(g, r[2], h * 0.04 + w * 0.62, y, h * 0.06, { color: C.led, align: 'right' });
  });
  g.globalAlpha = clamp01((pt - 3.5) / 0.6);
  text(g, `Checked at ${info.weather().openClock} · SIMULATED log · ask for a density check any time`, h * 0.06, h * 0.88, h * 0.042, { color: '#9fb0c4', weight: 500, maxW: w * 0.62 });
  // checkmark seal
  const k = ease(clamp01((pt - 0.8) / 1)); g.save(); g.translate(w * 0.84, h * 0.5); g.globalAlpha = k;
  g.strokeStyle = C.green; g.lineWidth = h * 0.03; g.beginPath(); g.arc(0, 0, h * 0.26, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
  drawLogo(g, 'roundel', -h * 0.17, -h * 0.17, h * 0.34, h * 0.34); g.restore();
  g.globalAlpha = clamp01((pt - 5) / 0.6);
  text(g, `Fuel quality & trust → brand reputation, β = ${CAP.h1.beta}, p ${CAP.h1.p} (capstone §4.13)`, h * 0.06, h * 0.95, h * 0.035, { color: '#7f93ab', weight: 500, maxW: w * 0.9 });
  g.globalAlpha = 1;
}
export const PROMOS = {
  carient: { dur: 14, draw: promoCarient }, grabgo: { dur: 13, draw: promoGrabGo }, vibe: { dur: 12, draw: promoVibe }, fuelink: { dur: 14, draw: promoFuelink },
  shaheen: { dur: 12, draw: promoShaheen }, ev: { dur: 13, draw: promoEV }, helmet: { dur: 12, draw: promoHelmet }, quality: { dur: 13, draw: promoQuality },
};
export const INFO_SLIDES = { weather: { dur: 12, draw: slideWeather }, updates: { dur: 5.5 * 7, draw: slideUpdates }, notices: { dur: 16, draw: slideNotices }, orders: { dur: 10, draw: slideOrders } };

/** Day and night schedules (night: calmer, fewer kinetic spots, more info). */
export const SCHEDULE = {
  day: ['vibe', 'weather', 'carient', 'updates', 'grabgo', 'fuelink', 'notices', 'shaheen', 'quality', 'ev', 'helmet'],
  night: ['weather', 'vibe', 'updates', 'quality', 'notices', 'ev', 'helmet'],
};
export function slideFor(id) { return PROMOS[id] || INFO_SLIDES[id]; }
/** Scheduler: returns { id, pt } for a given time, cycling the schedule (pure). */
export function scheduleAt(list, time, offset = 0) {
  const total = list.reduce((s, id) => s + slideFor(id).dur, 0);
  let x = ((time + offset) % total + total) % total;
  for (const id of list) { const d = slideFor(id).dur; if (x < d) return { id, pt: x, dur: d }; x -= d; }
  return { id: list[0], pt: 0, dur: slideFor(list[0]).dur };
}
/** Draw the scheduled slide with a dim veil at night (calmer). */
export function drawScheduled(g, w, h, t, info, list, offset = 0) {
  const s = scheduleAt(list, t, offset);
  g.save(); slideFor(s.id).draw(g, w, h, t, s.pt, info); g.restore();
  // fade out the last 0.45 s (cross-fade into next)
  const out = clamp01((s.pt - (s.dur - 0.45)) / 0.45); if (out > 0) { g.fillStyle = `rgba(0,0,0,${out})`; g.fillRect(0, 0, w, h); }
  if (info.weather().night > 0.5) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, w, h); }
  g.globalAlpha = 1;
  return s;
}
