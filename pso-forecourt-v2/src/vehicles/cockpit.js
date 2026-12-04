// Cockpit canvases: the car's instrument cluster (speedometer + fuel gauge that
// rises while fuelling + tell-tales), the bike's round dial, and the PSO app on
// the phone in the dash mount.
import { FONTS } from '../engine/textures.js';
import { drawLogo } from '../ui/brandassets.js';

const TAU = Math.PI * 2;

function dial(g, cx, cy, r, v, max, { label, major, fmt = (x) => x, col = '#5fd0ff' }) {
  g.save();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  g.lineWidth = 5; g.strokeStyle = '#2a3440'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
  g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * Math.min(1, v / max)); g.stroke();
  g.fillStyle = '#d8e2ea'; g.font = `600 ${Math.round(r * 0.14)}px ${FONTS.latin}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let x = 0; x <= max; x += major) {
    const a = a0 + (a1 - a0) * (x / max);
    g.strokeStyle = '#9fb0c0'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); g.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); g.stroke();
    g.fillText(fmt(x), cx + Math.cos(a) * (r - 26), cy + Math.sin(a) * (r - 26));
  }
  const a = a0 + (a1 - a0) * Math.min(1, Math.max(0, v / max));
  g.strokeStyle = '#ff5a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10); g.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); g.stroke();
  g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, 8, 0, TAU); g.fill(); g.strokeStyle = '#666'; g.lineWidth = 2; g.stroke();
  if (label) { g.fillStyle = '#7f90a0'; g.font = `600 ${Math.round(r * 0.12)}px ${FONTS.latin}`; g.fillText(label, cx, cy + r * 0.55); }
  g.restore();
}

function arrow(g, x, y, dir, on) {
  g.fillStyle = on ? '#3dff7a' : '#1f3326';
  g.beginPath(); g.moveTo(x + dir * 16, y); g.lineTo(x, y - 12); g.lineTo(x, y - 5); g.lineTo(x - dir * 12, y - 5); g.lineTo(x - dir * 12, y + 5); g.lineTo(x, y + 5); g.lineTo(x, y + 12); g.closePath(); g.fill();
}

/** Car cluster 512x224. s = vehicle state, ui = { fuel 0..1, litres, fuelling, indicator, lights, handbrake, engineOn, time, wipers, windowOpen } */
export function drawCluster(g, s, ui) {
  const W = g.canvas.width, H = g.canvas.height;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1016'); bg.addColorStop(1, '#05080c');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const kmh = Math.abs(s.speed || 0) * 3.6;
  dial(g, 120, 118, 96, kmh, 160, { label: 'km/h', major: 20 });
  // fuel gauge E..F
  const fuel = Math.max(0, Math.min(1, ui.fuel ?? 0.3));
  dial(g, 392, 118, 80, fuel * 4, 4, { label: ui.fuelling ? 'FUELLING' : 'FUEL', major: 1, fmt: (x) => ['E', '¼', '½', '¾', 'F'][x], col: fuel < 0.15 ? '#ffb020' : ui.fuelling ? '#3dff7a' : '#5fd0ff' });
  // centre info
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = `700 40px ${FONTS.latin}`; g.fillText(String(Math.round(kmh)), 256, 92);
  g.fillStyle = '#8ea0b2'; g.font = `600 13px ${FONTS.latin}`; g.fillText('km/h', 256, 120);
  const gear = !ui.engineOn ? 'OFF' : s.handbrake ? 'P' : s.speed < -0.1 ? 'R' : Math.abs(s.speed) < 0.1 ? 'N' : 'D';
  g.fillStyle = ui.engineOn ? '#5fd0ff' : '#ff8a5a'; g.font = `800 22px ${FONTS.latin}`; g.fillText(gear, 256, 150);
  g.fillStyle = '#7f90a0'; g.font = `500 12px ${FONTS.latin}`; g.fillText(`${((s.odometer || 0) / 1000 + 48213).toFixed(1)} km`, 256, 176);
  if (ui.litres) { g.fillStyle = '#3dff7a'; g.fillText(`+${ui.litres.toFixed(2)} L`, 392, 190); }
  // tell-tales
  const blink = Math.floor((ui.time || 0) * 3) % 2 === 0;
  arrow(g, 206, 30, -1, ui.indicator === 'left' && blink);
  arrow(g, 306, 30, 1, ui.indicator === 'right' && blink);
  if (ui.lights) { g.fillStyle = '#3dff7a'; g.font = `700 14px ${FONTS.latin}`; g.fillText('◉ LIGHTS', 256, 30); }
  if (s.handbrake) { g.strokeStyle = '#ff3b30'; g.lineWidth = 3; g.beginPath(); g.arc(256, 206, 11, 0, TAU); g.stroke(); g.fillStyle = '#ff3b30'; g.font = `800 13px ${FONTS.latin}`; g.fillText('P', 256, 207); }
  if (ui.wipers) { g.fillStyle = '#5fd0ff'; g.font = `600 12px ${FONTS.latin}`; g.fillText('WIPERS', 120, 206); }
  if (ui.windowOpen) { g.fillStyle = '#ffd520'; g.font = `600 12px ${FONTS.latin}`; g.fillText('WINDOW OPEN', 392, 206); }
}

/** Bike round dial 256x256 */
export function drawBikeDial(g, s, ui) {
  const W = g.canvas.width;
  g.fillStyle = '#06090d'; g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, TAU); g.fill();
  const kmh = Math.abs(s.speed || 0) * 3.6;
  dial(g, W / 2, W / 2, W * 0.42, kmh, 120, { label: 'km/h', major: 20 });
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 30px ${FONTS.latin}`; g.fillText(String(Math.round(kmh)), W / 2, W * 0.62);
  // fuel bar
  const f = Math.max(0, Math.min(1, ui.fuel ?? 0.3));
  for (let i = 0; i < 6; i++) { g.fillStyle = i / 6 < f ? (f < 0.2 ? '#ffb020' : ui.fuelling ? '#3dff7a' : '#5fd0ff') : '#1d2834'; g.fillRect(W * 0.3 + i * 18, W * 0.8, 14, 10); }
  g.fillStyle = '#8ea0b2'; g.font = `600 12px ${FONTS.latin}`; g.fillText('E          F', W / 2, W * 0.88);
  const blink = Math.floor((ui.time || 0) * 3) % 2 === 0;
  arrow(g, W * 0.3, W * 0.3, -1, ui.indicator === 'left' && blink); arrow(g, W * 0.7, W * 0.3, 1, ui.indicator === 'right' && blink);
  if (!ui.engineOn) { g.fillStyle = '#ff8a5a'; g.font = `800 14px ${FONTS.latin}`; g.fillText('ENGINE OFF', W / 2, W * 0.73); }
}

/** PSO app on the phone in the dash mount (160x320). ui.phone = { title, line1, line2 } */
export function drawPhone(g, ui) {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = '#0d1b33'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#12509E'; g.fillRect(0, 0, W, 70);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(34, 35, 24, 0, TAU); g.fill();
  drawLogo(g, 'roundel', 12, 13, 44, 44);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `700 16px ${FONTS.latin}`; g.fillText('PSO', 66, 28); g.font = `500 12px ${FONTS.latin}`; g.fillText('Fuelink · app', 66, 46);
  const ph = ui.phone || {};
  g.textAlign = 'center';
  g.fillStyle = '#00A65A'; g.font = `700 15px ${FONTS.latin}`; g.fillText(ph.title || 'Hello ' + (ui.name || 'Guest'), W / 2, 100, W - 16);
  g.fillStyle = '#d8e2ea'; g.font = `500 12px ${FONTS.latin}`;
  wrap(g, ph.line1 || 'Turn in at PSO Hyderabad Flagship', W / 2, 130, W - 20, 16);
  g.fillStyle = '#FFD520'; g.font = `700 13px ${FONTS.latin}`;
  wrap(g, ph.line2 || 'Engine off at the pump · window down to order', W / 2, 190, W - 20, 17);
  // big nav arrow / status icon
  g.fillStyle = '#22E06B'; g.font = `700 44px ${FONTS.latin}`; g.fillText(ph.icon || '⬆', W / 2, 262);
  g.fillStyle = '#6b7c8f'; g.font = `500 10px ${FONTS.latin}`; g.fillText('SIMULATED app screen', W / 2, H - 14);
}

function wrap(g, text, x, y, w, lh) {
  const words = String(text).split(' '); let line = '';
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w && line) { g.fillText(line, x, y); y += lh; line = wd; } else line = t; }
  if (line) g.fillText(line, x, y);
}
