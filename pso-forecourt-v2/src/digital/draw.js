// Canvas drawing helpers for kiosks, LED screens and the phone: rounded boxes,
// fitted text, wrapping, weather glyphs and procedurally illustrated item tiles.
import { FONTS } from '../engine/textures.js';

export const C = {
  blue: '#12509E', green: '#00A65A', yellow: '#FFD520', navy: '#0b1a33', ink: '#0b0f14', white: '#ffffff', pink: '#F0538A',
  ssGreen: '#00A651', ssYellow: '#F5E400', vibe: '#0E0E10', led: '#22E06B', mute: '#9fb0c4', red: '#d83a34', orange: '#F26522',
};
export const LAT = FONTS.latin, URDU = FONTS.naskh;

export function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function box(g, x, y, w, h, r, fill, stroke, lw = 2) { rr(g, x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
/** Text fitted to maxW by shrinking the font. align: left|center|right. */
export function text(g, s, x, y, size, { color = '#fff', weight = 700, align = 'left', maxW = 0, font = LAT, base = 'middle', rtl = false } = {}) {
  s = String(s);
  let sz = size; g.font = `${weight} ${sz}px ${font}`;
  if (maxW) while (sz > 8 && g.measureText(s).width > maxW) { sz -= 1; g.font = `${weight} ${sz}px ${font}`; }
  g.fillStyle = color; g.textAlign = align; g.textBaseline = base; g.direction = rtl ? 'rtl' : 'ltr';
  g.fillText(s, x, y); g.direction = 'ltr';
  return sz;
}
export function ur(g, s, x, y, size, o = {}) { return text(g, s, x, y, size, { font: URDU, rtl: true, ...o }); }
/** Wrap text into lines within maxW; draws and returns the y after the last line. */
export function wrap(g, s, x, y, maxW, size, { color = '#fff', weight = 500, lh = 1.3, align = 'left', maxLines = 6, font = LAT } = {}) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'top';
  const words = String(s).split(' '); let line = ''; let n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); y += size * lh; line = words[i]; if (++n >= maxLines - 1) { line = words.slice(i).join(' '); break; } } else line = test;
  }
  if (line) { while (g.measureText(line).width > maxW && line.length > 3) line = line.slice(0, -2); g.fillText(line, x, y); y += size * lh; }
  return y;
}
export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
/** 0..1 visibility envelope for an element shown between a and b seconds (fade 0.45 s). */
export const env = (pt, a, b, f = 0.45) => clamp01(Math.min((pt - a) / f, (b - pt) / f));

/* ---------- weather glyphs ---------- */
export function weatherGlyph(g, kind, cx, cy, s, t = 0, night = false) {
  g.save(); g.translate(cx, cy); g.lineCap = 'round';
  const sun = () => { g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(0, 0, s * 0.28, 0, 7); g.fill(); g.strokeStyle = '#ffc93c'; g.lineWidth = s * 0.06; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + t * 0.2; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38); g.lineTo(Math.cos(a) * s * 0.48, Math.sin(a) * s * 0.48); g.stroke(); } };
  const moon = () => { g.fillStyle = '#e8eefc'; g.beginPath(); g.arc(0, 0, s * 0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(11,26,51,0.95)'; g.beginPath(); g.arc(s * 0.13, -s * 0.08, s * 0.26, 0, 7); g.fill(); };
  const cloud = (dx, dy, k, col) => { g.fillStyle = col; g.beginPath(); g.arc(dx - s * 0.18 * k, dy, s * 0.17 * k, 0, 7); g.arc(dx + s * 0.02 * k, dy - s * 0.1 * k, s * 0.22 * k, 0, 7); g.arc(dx + s * 0.22 * k, dy + s * 0.01 * k, s * 0.16 * k, 0, 7); g.rect(dx - s * 0.18 * k, dy, s * 0.4 * k, s * 0.16 * k); g.fill(); };
  if (kind === 'Clear') night ? moon() : sun();
  else if (kind === 'Cloudy') { g.save(); g.translate(-s * 0.12, -s * 0.1); g.scale(0.7, 0.7); night ? moon() : sun(); g.restore(); cloud(s * 0.05, s * 0.08, 1, '#dfe7f1'); }
  else if (kind === 'Rain' || kind === 'Thunderstorms') {
    cloud(0, -s * 0.06, 1.05, kind === 'Rain' ? '#b9c6d6' : '#8c98a8');
    g.strokeStyle = '#7cc4ff'; g.lineWidth = s * 0.045;
    for (let i = 0; i < 4; i++) { const ph = (t * 1.2 + i * 0.27) % 1; const x = -s * 0.2 + i * s * 0.13; g.globalAlpha = 1 - ph * 0.6; g.beginPath(); g.moveTo(x, s * 0.16 + ph * s * 0.2); g.lineTo(x - s * 0.04, s * 0.26 + ph * s * 0.2); g.stroke(); }
    g.globalAlpha = 1;
    if (kind === 'Thunderstorms') { g.fillStyle = '#ffd520'; g.beginPath(); g.moveTo(s * 0.02, s * 0.08); g.lineTo(-s * 0.08, s * 0.28); g.lineTo(s * 0.01, s * 0.27); g.lineTo(-s * 0.04, s * 0.44); g.lineTo(s * 0.12, s * 0.2); g.lineTo(s * 0.03, s * 0.21); g.closePath(); g.fill(); }
  } else if (kind === 'Dusty, hazy' || kind === 'Mist clearing') {
    g.strokeStyle = kind.startsWith('Dust') ? '#e1c48c' : '#cfd8e3'; g.lineWidth = s * 0.07;
    for (let i = 0; i < 3; i++) { const y = -s * 0.15 + i * s * 0.16, o = Math.sin(t * 0.8 + i) * s * 0.05; g.beginPath(); g.moveTo(-s * 0.32 + o, y); g.lineTo(s * 0.32 + o, y); g.stroke(); }
  } else { night ? moon() : sun(); }
  g.restore();
}

/* ---------- procedural item illustrations ---------- */
const steam = (g, x, y, s, t) => { g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = s * 0.03; for (let i = 0; i < 3; i++) { g.beginPath(); const ox = x + (i - 1) * s * 0.12; for (let k = 0; k <= 10; k++) { const yy = y - k * s * 0.035; const xx = ox + Math.sin(k * 0.8 + t * 2 + i) * s * 0.025; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } };
function cup(g, s, fill, rim, t, handle = true) {
  g.fillStyle = '#f6f2ea'; g.beginPath(); g.moveTo(-s * 0.26, -s * 0.12); g.lineTo(s * 0.26, -s * 0.12); g.lineTo(s * 0.2, s * 0.3); g.lineTo(-s * 0.2, s * 0.3); g.closePath(); g.fill();
  g.fillStyle = fill; g.beginPath(); g.ellipse(0, -s * 0.12, s * 0.26, s * 0.06, 0, 0, 7); g.fill();
  g.strokeStyle = rim; g.lineWidth = s * 0.03; g.beginPath(); g.ellipse(0, -s * 0.12, s * 0.26, s * 0.06, 0, 0, 7); g.stroke();
  if (handle) { g.strokeStyle = '#f6f2ea'; g.lineWidth = s * 0.05; g.beginPath(); g.arc(s * 0.27, s * 0.06, s * 0.09, -1.3, 1.3); g.stroke(); }
  g.fillStyle = C.vibe; g.fillRect(-s * 0.22, s * 0.04, s * 0.44, s * 0.08);
  g.fillStyle = '#fff'; g.font = `800 ${Math.round(s * 0.07)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VIBE', 0, s * 0.082);
  steam(g, 0, -s * 0.2, s, t);
}
function glass(g, s, liquid, extra) {
  g.fillStyle = 'rgba(220,235,245,0.35)'; g.beginPath(); g.moveTo(-s * 0.2, -s * 0.3); g.lineTo(s * 0.2, -s * 0.3); g.lineTo(s * 0.16, s * 0.32); g.lineTo(-s * 0.16, s * 0.32); g.closePath(); g.fill();
  g.fillStyle = liquid; g.beginPath(); g.moveTo(-s * 0.185, -s * 0.15); g.lineTo(s * 0.185, -s * 0.15); g.lineTo(s * 0.155, s * 0.3); g.lineTo(-s * 0.155, s * 0.3); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = s * 0.02; g.beginPath(); g.moveTo(-s * 0.13, -s * 0.25); g.lineTo(-s * 0.11, s * 0.25); g.stroke();
  extra?.();
}
function bottle(g, s, body, cap, label) {
  g.fillStyle = body; rr(g, -s * 0.15, -s * 0.18, s * 0.3, s * 0.5, s * 0.06); g.fill();
  g.beginPath(); g.moveTo(-s * 0.15, -s * 0.12); g.quadraticCurveTo(-s * 0.15, -s * 0.28, -s * 0.06, -s * 0.3); g.lineTo(s * 0.06, -s * 0.3); g.quadraticCurveTo(s * 0.15, -s * 0.28, s * 0.15, -s * 0.12); g.fill();
  g.fillStyle = cap; g.fillRect(-s * 0.07, -s * 0.4, s * 0.14, s * 0.11);
  if (label) { g.fillStyle = label; g.fillRect(-s * 0.15, -s * 0.02, s * 0.3, s * 0.16); }
}
function jerry(g, s, body, band, word) {
  g.fillStyle = body; rr(g, -s * 0.28, -s * 0.24, s * 0.5, s * 0.58, s * 0.06); g.fill();
  g.fillStyle = body; g.fillRect(s * 0.06, -s * 0.36, s * 0.12, s * 0.13);
  g.strokeStyle = body; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(-s * 0.2, -s * 0.24); g.lineTo(-s * 0.2, -s * 0.33); g.lineTo(s * 0.02, -s * 0.33); g.lineTo(s * 0.02, -s * 0.24); g.stroke();
  g.fillStyle = band; g.fillRect(-s * 0.28, -s * 0.02, s * 0.5, s * 0.18);
  g.fillStyle = '#fff'; g.font = `900 ${Math.round(s * 0.085)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, -s * 0.03, s * 0.07);
}
export function drawItemArt(g, key, cx, cy, s, t = 0, bg = null) {
  g.save(); g.translate(cx, cy);
  if (bg) { const gr = g.createRadialGradient(0, 0, s * 0.05, 0, 0, s * 0.6); gr.addColorStop(0, bg); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2); }
  g.lineJoin = 'round'; g.lineCap = 'round';
  switch (key) {
    case 'chai': cup(g, s, '#b9773f', '#8a5426', t); break;
    case 'coffee': cup(g, s, '#c99a6a', '#6b4423', t); g.strokeStyle = '#fff6'; g.lineWidth = s * 0.02; g.beginPath(); g.ellipse(0, -s * 0.12, s * 0.1, s * 0.025, 0, 0, 7); g.stroke(); break;
    case 'kahwa': cup(g, s, '#9fb44a', '#6b7b25', t, false); break;
    case 'water': bottle(g, s, 'rgba(150,205,240,0.85)', '#1f8fc4', '#ffffff'); g.fillStyle = '#1f8fc4'; g.fillRect(-s * 0.15, s * 0.03, s * 0.3, s * 0.05); break;
    case 'lassi': glass(g, s, '#f4efe0', () => { g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(0, -s * 0.15, s * 0.19, s * 0.05, 0, 0, 7); g.fill(); }); break;
    case 'iced': glass(g, s, '#6b4423', () => { g.fillStyle = 'rgba(230,245,255,0.8)'; for (const [x, y] of [[-0.07, -0.08], [0.06, -0.04], [-0.02, 0.05]]) { g.save(); g.translate(x * s, y * s); g.rotate(0.3); g.fillRect(-s * 0.05, -s * 0.05, s * 0.1, s * 0.1); g.restore(); } }); break;
    case 'lemon': glass(g, s, '#d8ef9a', () => { g.fillStyle = '#2f9e44'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(-s * 0.05 + i * s * 0.05, -s * 0.2 - i * s * 0.02, s * 0.05, s * 0.025, -0.6 + i * 0.5, 0, 7); g.fill(); } g.fillStyle = '#f5e400'; g.beginPath(); g.arc(s * 0.17, -s * 0.28, s * 0.08, 0, 7); g.fill(); }); break;
    case 'samosa': for (const [x, r] of [[-0.12, -0.15], [0.12, 0.2]]) { g.save(); g.translate(x * s, s * 0.05); g.rotate(r); g.fillStyle = '#d99a3e'; g.beginPath(); g.moveTo(0, -s * 0.25); g.lineTo(s * 0.2, s * 0.15); g.lineTo(-s * 0.2, s * 0.15); g.closePath(); g.fill(); g.strokeStyle = '#a8681f'; g.lineWidth = s * 0.02; g.stroke(); g.restore(); } g.fillStyle = '#2f9e44'; g.beginPath(); g.ellipse(0, s * 0.3, s * 0.1, s * 0.035, 0, 0, 7); g.fill(); break;
    case 'roll': g.save(); g.rotate(-0.4); g.fillStyle = '#e3b56b'; rr(g, -s * 0.32, -s * 0.1, s * 0.64, s * 0.22, s * 0.1); g.fill(); g.fillStyle = '#b2452c'; g.beginPath(); g.ellipse(-s * 0.3, s * 0.01, s * 0.05, s * 0.1, 0, 0, 7); g.fill(); g.fillStyle = '#5fae4c'; g.beginPath(); g.ellipse(-s * 0.3, -s * 0.03, s * 0.03, s * 0.05, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(s * 0.05, -s * 0.11, s * 0.2, s * 0.24); g.restore(); break;
    case 'sandwich': g.fillStyle = '#f2d39b'; g.beginPath(); g.moveTo(-s * 0.3, s * 0.2); g.lineTo(s * 0.3, s * 0.2); g.lineTo(0, -s * 0.25); g.closePath(); g.fill(); g.fillStyle = '#5fae4c'; g.fillRect(-s * 0.22, s * 0.06, s * 0.44, s * 0.04); g.fillStyle = '#d9534f'; g.fillRect(-s * 0.18, -s * 0.02, s * 0.36, s * 0.04); g.fillStyle = '#ffd56b'; g.fillRect(-s * 0.12, -s * 0.1, s * 0.24, s * 0.04); break;
    case 'burger': g.fillStyle = '#d99a3e'; g.beginPath(); g.ellipse(0, -s * 0.05, s * 0.3, s * 0.18, 0, Math.PI, 0); g.fill(); g.fillStyle = '#5fae4c'; g.fillRect(-s * 0.31, -s * 0.05, s * 0.62, s * 0.05); g.fillStyle = '#6b3a1f'; rr(g, -s * 0.3, 0, s * 0.6, s * 0.1, s * 0.04); g.fill(); g.fillStyle = '#fff3c4'; g.fillRect(-s * 0.26, s * 0.1, s * 0.52, s * 0.03); g.fillStyle = '#d99a3e'; rr(g, -s * 0.3, s * 0.13, s * 0.6, s * 0.1, s * 0.05); g.fill(); g.fillStyle = '#fff8'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(-s * 0.15 + i * s * 0.07, -s * 0.15 + (i % 2) * s * 0.04, s * 0.015, s * 0.008, 0.3, 0, 7); g.fill(); } break;
    case 'box': g.fillStyle = C.ssGreen; rr(g, -s * 0.3, -s * 0.12, s * 0.6, s * 0.38, s * 0.03); g.fill(); g.fillStyle = '#008a43'; g.beginPath(); g.moveTo(-s * 0.3, -s * 0.12); g.lineTo(-s * 0.2, -s * 0.28); g.lineTo(s * 0.2, -s * 0.28); g.lineTo(s * 0.3, -s * 0.12); g.closePath(); g.fill(); g.fillStyle = C.ssYellow; g.fillRect(-s * 0.3, s * 0.02, s * 0.6, s * 0.07); g.fillStyle = '#063'; g.font = `900 ${Math.round(s * 0.07)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GRAB & GO', 0, s * 0.055); break;
    case 'fruit': g.fillStyle = 'rgba(230,240,250,0.5)'; g.beginPath(); g.moveTo(-s * 0.26, -s * 0.1); g.lineTo(s * 0.26, -s * 0.1); g.lineTo(s * 0.18, s * 0.28); g.lineTo(-s * 0.18, s * 0.28); g.closePath(); g.fill(); for (const [x, y, c, r] of [[-0.1, 0.05, '#f39c12', 0.09], [0.08, 0.08, '#e74c3c', 0.08], [0, -0.06, '#f1c40f', 0.08], [0.12, -0.08, '#8e44ad', 0.05], [-0.12, -0.1, '#27ae60', 0.06]]) { g.fillStyle = c; g.beginPath(); g.arc(x * s, y * s, r * s, 0, 7); g.fill(); } break;
    case 'bag': g.fillStyle = '#c99d63'; g.beginPath(); g.moveTo(-s * 0.25, -s * 0.15); g.lineTo(s * 0.25, -s * 0.15); g.lineTo(s * 0.28, s * 0.32); g.lineTo(-s * 0.28, s * 0.32); g.closePath(); g.fill(); g.strokeStyle = '#8a6a3c'; g.lineWidth = s * 0.03; g.beginPath(); g.arc(0, -s * 0.15, s * 0.1, Math.PI, 0); g.stroke(); g.fillStyle = C.ssGreen; g.fillRect(-s * 0.2, s * 0.02, s * 0.4, s * 0.12); break;
    case 'dates': g.fillStyle = '#efe3c8'; rr(g, -s * 0.24, -s * 0.28, s * 0.48, s * 0.58, s * 0.05); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#6b3a1f' : '#8a4b24'; g.beginPath(); g.ellipse(-s * 0.1 + (i % 3) * s * 0.1, -s * 0.05 + Math.floor(i / 3) * s * 0.14, s * 0.045, s * 0.07, 0.3, 0, 7); g.fill(); } g.fillStyle = '#e8d3a7'; g.beginPath(); g.ellipse(s * 0.12, s * 0.2, s * 0.05, s * 0.03, 0, 0, 7); g.fill(); break;
    case 'chips': g.fillStyle = '#d83a34'; g.beginPath(); g.moveTo(-s * 0.22, -s * 0.32); g.lineTo(s * 0.22, -s * 0.32); g.lineTo(s * 0.26, s * 0.32); g.lineTo(-s * 0.26, s * 0.32); g.closePath(); g.fill(); g.fillStyle = '#ffd56b'; g.beginPath(); g.ellipse(0, s * 0.02, s * 0.14, s * 0.1, 0.2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${Math.round(s * 0.08)}px ${LAT}`; g.textAlign = 'center'; g.fillText('MASALA', 0, -s * 0.18); break;
    case 'biscuit': for (let i = 0; i < 3; i++) { g.fillStyle = i === 1 ? '#e0b36a' : '#d4a35a'; g.beginPath(); g.arc(-s * 0.14 + i * s * 0.14, s * 0.02 - (i === 1 ? s * 0.05 : 0), s * 0.14, 0, 7); g.fill(); g.fillStyle = '#b9853a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(-s * 0.14 + i * s * 0.14 + Math.cos(k * 1.6) * s * 0.06, s * 0.02 - (i === 1 ? s * 0.05 : 0) + Math.sin(k * 1.6) * s * 0.06, s * 0.012, 0, 7); g.fill(); } } break;
    case 'choc': g.save(); g.rotate(-0.25); g.fillStyle = '#5a2e14'; rr(g, -s * 0.32, -s * 0.13, s * 0.64, s * 0.26, s * 0.03); g.fill(); g.fillStyle = '#7a3e1c'; for (let i = 0; i < 4; i++) g.fillRect(-s * 0.3 + i * s * 0.155, -s * 0.11, s * 0.13, s * 0.1); g.fillStyle = C.blue; g.fillRect(-s * 0.05, -s * 0.14, s * 0.38, s * 0.28); g.restore(); break;
    case 'nimko': g.fillStyle = '#e9dcc0'; g.beginPath(); g.ellipse(0, s * 0.1, s * 0.3, s * 0.14, 0, 0, Math.PI); g.fill(); g.fillStyle = '#d4a35a'; for (let i = 0; i < 26; i++) { const a = i * 2.39, r = (i % 7) / 7; g.fillStyle = ['#d4a35a', '#e6c06b', '#b5542a', '#f0d48a'][i % 4]; g.beginPath(); g.arc(Math.cos(a) * r * s * 0.24, s * 0.06 + Math.sin(a) * r * s * 0.08 - s * 0.02, s * 0.025, 0, 7); g.fill(); } break;
    case 'bottle': bottle(g, s, '#3aa0d8', C.blue, '#ffffff'); g.fillStyle = C.blue; g.font = `900 ${Math.round(s * 0.06)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WASH', 0, s * 0.06); break;
    case 'cloth': for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#f5c242' : '#3a86d8'; g.save(); g.translate(i * s * 0.08, -i * s * 0.08); g.rotate(-0.15 + i * 0.3); rr(g, -s * 0.22, -s * 0.16, s * 0.44, s * 0.32, s * 0.04); g.fill(); g.restore(); } break;
    case 'tyre': g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(0, 0, s * 0.32, 0, 7); g.fill(); g.fillStyle = '#9aa3ad'; g.beginPath(); g.arc(0, 0, s * 0.16, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = s * 0.03; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26); g.lineTo(Math.cos(a) * s * 0.31, Math.sin(a) * s * 0.31); g.stroke(); } g.fillStyle = C.green; g.font = `900 ${Math.round(s * 0.08)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PSI', 0, 0); break;
    case 'battery': g.fillStyle = '#2b2f36'; rr(g, -s * 0.3, -s * 0.18, s * 0.6, s * 0.4, s * 0.04); g.fill(); g.fillStyle = '#d83a34'; g.fillRect(-s * 0.22, -s * 0.26, s * 0.1, s * 0.08); g.fillStyle = '#555'; g.fillRect(s * 0.12, -s * 0.26, s * 0.1, s * 0.08); g.fillStyle = C.yellow; g.beginPath(); g.moveTo(s * 0.04, -s * 0.12); g.lineTo(-s * 0.08, s * 0.04); g.lineTo(0, s * 0.04); g.lineTo(-s * 0.04, s * 0.17); g.lineTo(s * 0.09, -s * 0.01); g.lineTo(s * 0.01, -s * 0.01); g.closePath(); g.fill(); break;
    case 'helmet': g.fillStyle = C.blue; g.beginPath(); g.arc(0, s * 0.02, s * 0.3, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(s * 0.3, s * 0.18); g.lineTo(-s * 0.3, s * 0.18); g.closePath(); g.fill(); g.fillStyle = 'rgba(120,200,255,0.75)'; g.beginPath(); g.ellipse(s * 0.08, s * 0.02, s * 0.2, s * 0.1, 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(-s * 0.05, -s * 0.02); g.lineTo(s * 0.2, -s * 0.02); g.stroke(); { const k = (Math.sin(t * 2) + 1) / 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(-s * 0.06 + k * s * 0.26, s * 0.03, s * 0.025, 0, 7); g.fill(); } break;
    case 'spray': g.fillStyle = '#e0e4e8'; rr(g, -s * 0.11, -s * 0.2, s * 0.22, s * 0.5, s * 0.05); g.fill(); g.fillStyle = C.orange; g.fillRect(-s * 0.11, -s * 0.05, s * 0.22, s * 0.18); g.fillStyle = '#333'; g.fillRect(-s * 0.06, -s * 0.3, s * 0.12, s * 0.1); g.fillRect(s * 0.06, -s * 0.28, s * 0.08, s * 0.03); g.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(s * 0.2 + i * s * 0.03, -s * 0.27 + Math.sin(i + t * 3) * s * 0.02, s * 0.015, 0, 7); g.fill(); } break;
    case 'poncho': g.fillStyle = '#ffd520'; g.beginPath(); g.moveTo(0, -s * 0.3); g.lineTo(s * 0.32, s * 0.28); g.lineTo(-s * 0.32, s * 0.28); g.closePath(); g.fill(); g.fillStyle = '#e8b800'; g.beginPath(); g.arc(0, -s * 0.18, s * 0.11, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(-s * 0.24, s * 0.16); g.lineTo(s * 0.24, s * 0.16); g.stroke(); break;
    case 'gloves': for (const sx of [-1, 1]) { g.save(); g.translate(sx * s * 0.13, 0); g.scale(sx, 1); g.fillStyle = '#222'; rr(g, -s * 0.1, -s * 0.05, s * 0.2, s * 0.3, s * 0.05); g.fill(); for (let i = 0; i < 4; i++) { rr(g, -s * 0.1 + i * s * 0.05, -s * 0.25, s * 0.04, s * 0.22, s * 0.02); g.fill(); } g.fillStyle = C.led; g.fillRect(-s * 0.1, s * 0.15, s * 0.2, s * 0.02); g.restore(); } break;
    case 'oil': jerry(g, s, '#0b6b3a', C.yellow, 'CARIENT'); g.fillStyle = '#063'; g.font = `800 ${Math.round(s * 0.06)}px ${LAT}`; g.textAlign = 'center'; g.fillText('PSO · 4 L', -s * 0.03, s * 0.24); break;
    case 'oilSmall': bottle(g, s, '#d83a34', '#222', '#fff'); g.fillStyle = '#d83a34'; g.font = `900 ${Math.round(s * 0.06)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('4T', 0, s * 0.06); break;
    case 'wrench': g.save(); g.rotate(-0.7); g.fillStyle = '#b9c2cc'; g.fillRect(-s * 0.04, -s * 0.25, s * 0.08, s * 0.45); g.beginPath(); g.arc(0, -s * 0.28, s * 0.1, 0, 7); g.fill(); g.fillStyle = '#0b1a33'; g.fillRect(-s * 0.035, -s * 0.4, s * 0.07, s * 0.12); g.restore(); jerry(g, s * 0.55, '#0b6b3a', C.yellow, 'OIL'); break;
    case 'fuel': g.fillStyle = C.green; rr(g, -s * 0.2, -s * 0.28, s * 0.32, s * 0.58, s * 0.05); g.fill(); g.fillStyle = '#e8f8ee'; g.fillRect(-s * 0.14, -s * 0.2, s * 0.2, s * 0.14); g.strokeStyle = '#333'; g.lineWidth = s * 0.04; g.beginPath(); g.moveTo(s * 0.12, -s * 0.1); g.lineTo(s * 0.24, -s * 0.02); g.lineTo(s * 0.24, s * 0.2); g.stroke(); break;
    default: g.fillStyle = C.green; g.beginPath(); g.arc(0, 0, s * 0.25, 0, 7); g.fill();
  }
  g.restore();
}

/** Payment method glyphs for kiosk / app buttons. */
export function payGlyph(g, kind, cx, cy, s) {
  g.save(); g.translate(cx, cy);
  if (kind === 'Card') { box(g, -s * 0.4, -s * 0.26, s * 0.8, s * 0.52, s * 0.06, C.blue); g.fillStyle = C.yellow; g.fillRect(-s * 0.3, -s * 0.12, s * 0.16, s * 0.12); g.fillStyle = '#fff'; g.fillRect(-s * 0.3, s * 0.1, s * 0.5, s * 0.05); }
  else if (kind === 'Raast QR') { g.fillStyle = '#fff'; g.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6); g.fillStyle = '#111'; for (const [x, y] of [[-0.27, -0.27], [0.07, -0.27], [-0.27, 0.07]]) { g.fillRect(x * s, y * s, s * 0.2, s * 0.2); g.fillStyle = '#fff'; g.fillRect(x * s + s * 0.04, y * s + s * 0.04, s * 0.12, s * 0.12); g.fillStyle = '#111'; g.fillRect(x * s + s * 0.07, y * s + s * 0.07, s * 0.06, s * 0.06); } for (let i = 0; i < 9; i++) if ((i * 7) % 3) g.fillRect((0.08 + (i % 3) * 0.07) * s, (0.08 + Math.floor(i / 3) * 0.07) * s, s * 0.05, s * 0.05); }
  else if (kind === 'Fuelink') { box(g, -s * 0.4, -s * 0.26, s * 0.8, s * 0.52, s * 0.06, '#0b1a33', C.green, 3); g.fillStyle = C.green; g.font = `900 ${Math.round(s * 0.16)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FUELINK', 0, -s * 0.04); g.fillStyle = C.yellow; g.fillRect(-s * 0.3, s * 0.1, s * 0.6, s * 0.04); }
  else if (kind === 'DIGICASH') { box(g, -s * 0.28, -s * 0.36, s * 0.56, s * 0.72, s * 0.08, '#1d2633', '#7fb7ff', 3); g.fillStyle = C.yellow; g.font = `900 ${Math.round(s * 0.16)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DC', 0, -s * 0.04); g.fillStyle = '#7fb7ff'; g.fillRect(-s * 0.08, s * 0.24, s * 0.16, s * 0.03); }
  else { g.fillStyle = '#3c8d4f'; rr(g, -s * 0.4, -s * 0.2, s * 0.8, s * 0.4, s * 0.04); g.fill(); g.fillStyle = '#d9f2de'; g.beginPath(); g.arc(0, 0, s * 0.12, 0, 7); g.fill(); g.fillStyle = '#3c8d4f'; g.font = `900 ${Math.round(s * 0.14)}px ${LAT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₨', 0, 0); }
  g.restore();
}
