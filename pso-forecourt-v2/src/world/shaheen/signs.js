// PSO SHAHEEN signage, drawn once into one atlas (one draw call for every sign).
// Trilingual (English, Urdu in Nastaliq, Sindhi in Naskh). The PSO roundel is
// drawn with drawLogo (never recoloured); the "PSO Shaheen" wordmark is set in
// the PSO type style (heavy, tightly tracked, slightly italic) beside it.
import { text, ur, sd, icon, rrect, drawFalcon } from '../ev/kit.js';
import { drawLogo } from '../../ui/brandassets.js';
import { drawElectro } from '../ev/chargers.js';
import { BRAND } from '../../engine/materials.js';

const PINK = BRAND.shaheenPink, NAVY = BRAND.navy, GOLD = '#E8C46A', BLUE = BRAND.psoBlue;

/** The wordmark lock-up: roundel | PSO Shaheen + Urdu/Sindhi. */
export function drawWordmark(g, W, H, { bg = '#ffffff', dark = false } = {}) {
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = PINK; g.fillRect(0, H - H * 0.07, W, H * 0.07);
  g.fillStyle = GOLD; g.fillRect(0, H - H * 0.09, W, H * 0.02);
  drawLogo(g, 'roundel', H * 0.1, H * 0.08, H * 0.78, H * 0.78);
  const x = H * 1.0;
  g.save(); g.translate(x, H * 0.5); g.transform(1, 0, -0.12, 1, 0, 0);
  text(g, 'PSO', 0, 0, { size: H * 0.46, weight: 800, color: dark ? '#fff' : BLUE, align: 'left', base: 'alphabetic', track: -2 });
  g.font = `800 ${H * 0.46}px Inter, Arial, sans-serif`; const w = g.measureText('PSO').width + H * 0.1;
  text(g, 'Shaheen', w, 0, { size: H * 0.46, weight: 800, color: PINK, align: 'left', base: 'alphabetic', track: -2 });
  g.font = `800 ${H * 0.46}px Inter, Arial, sans-serif`; const w2 = w + g.measureText('Shaheen').width;
  g.restore();
  drawFalcon(g, x + w2 * 1.0 + H * 0.06, H * 0.12, H * 0.62, H * 0.38, PINK, GOLD);
  ur(g, 'پی ایس او شاہین', x + H * 0.04, H * 0.78, { size: H * 0.16, color: dark ? '#ffd0e0' : NAVY, align: 'left', rtl: false });
  sd(g, 'پي ايس او شاهين', x + H * 1.75, H * 0.78, { size: H * 0.15, color: dark ? '#ffd0e0' : NAVY, align: 'left', rtl: false });
  text(g, 'women-first service', W - H * 0.12, H * 0.78, { size: H * 0.12, weight: 600, color: dark ? '#fff' : '#6b6b78', align: 'right' });
}

export function drawSigns(atlas) {
  const R = {};
  R.wordmark = atlas.add(1024, 256, (g, W, H) => drawWordmark(g, W, H));
  R.wordmarkDark = atlas.add(1024, 256, (g, W, H) => drawWordmark(g, W, H, { bg: NAVY, dark: true }));
  R.arch = atlas.add(1024, 200, (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = PINK; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10);
    drawLogo(g, 'roundel', 16, 26, 148, 148);
    text(g, 'Welcome to PSO Shaheen', 186, 66, { size: 58, weight: 800, color: NAVY, align: 'left' });
    ur(g, 'پی ایس او شاہین میں خوش آمدید', 186, 140, { size: 40, color: PINK, align: 'left', rtl: false });
    sd(g, 'ڀلي ڪري آيا', W - 24, 140, { size: 40, color: NAVY, align: 'right' });
  });
  R.electro = atlas.add(512, 168, (g, W, H) => drawElectro(g, W, H, PINK));
  R.lounge = atlas.add(1024, 200, (g, W, H) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, W, H); g.fillStyle = PINK; g.fillRect(0, H - 12, W, 12);
    drawFalcon(g, 20, 40, 170, 110, PINK, GOLD);
    text(g, 'PSO Shaheen Lounge', 210, 62, { size: 60, weight: 800, color: '#fff', align: 'left' });
    text(g, 'for women and families · air-conditioned · Wi-Fi', 212, 118, { size: 30, weight: 600, color: '#ffd0e0', align: 'left' });
    ur(g, 'خواتین لاؤنج', W - 24, 160, { size: 34, color: '#fff', align: 'right' });
    sd(g, 'عورتن جو لائونج', 210, 162, { size: 30, color: '#fff', align: 'left', rtl: false });
  });
  R.mothers = atlas.add(512, 200, (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = PINK; g.fillRect(0, 0, 12, H);
    icon(g, 'baby', 70, 80, 90, PINK);
    text(g, "Mothers' & baby room", 130, 52, { size: 34, weight: 800, color: NAVY, align: 'left', maxW: 370 });
    ur(g, 'ماں اور بچے کا کمرہ', W - 16, 112, { size: 30, color: NAVY, align: 'right' });
    sd(g, 'ماءُ ۽ ٻار جو ڪمرو', W - 16, 166, { size: 28, color: PINK, align: 'right' });
  });
  const wash = (dir) => (g, W, H) => {
    g.fillStyle = PINK; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, H - 8, W, 8);
    icon(g, 'woman', 70, H / 2, 110, '#fff');
    text(g, "Women's washroom", 140, 58, { size: 52, weight: 800, color: '#fff', align: 'left' });
    ur(g, 'خواتین واش روم', 140, 140, { size: 38, color: '#fff', align: 'left', rtl: false });
    sd(g, 'عورتن جو واش روم', 520, 142, { size: 34, color: '#fff', align: 'left', rtl: false });
    icon(g, dir, W - 80, H / 2, 110, '#fff');
  };
  R.washR = atlas.add(1024, 200, wash('arrowR'));
  R.washL = atlas.add(1024, 200, wash('arrowL'));
  R.washU = atlas.add(1024, 200, wash('arrowU'));
  R.toLounge = atlas.add(1024, 160, (g, W, H) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, W, H); icon(g, 'arrowL', 70, H / 2, 90, '#fff');
    text(g, 'PSO Shaheen Lounge · E-scooty · EV', 140, 56, { size: 44, weight: 800, color: '#fff', align: 'left' });
    ur(g, 'خواتین لاؤنج', 140, 118, { size: 32, color: '#ffd0e0', align: 'left', rtl: false });
    sd(g, 'عورتن جو لائونج', 420, 118, { size: 30, color: '#ffd0e0', align: 'left', rtl: false });
  });
  R.wifi = atlas.add(512, 256, (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); rrect(g, 8, 8, W - 16, H - 16, 26); g.strokeStyle = PINK; g.lineWidth = 6; g.stroke();
    icon(g, 'wifi', 90, 110, 120, PINK);
    text(g, 'Free Wi-Fi', 170, 80, { size: 50, weight: 800, color: NAVY, align: 'left' });
    text(g, 'PSO-Shaheen-Guest', 170, 136, { size: 28, weight: 600, color: '#555', align: 'left' });
    ur(g, 'مفت وائی فائی', W - 30, 200, { size: 30, color: PINK, align: 'right' });
    sd(g, 'مفت وائي فائي', 40, 202, { size: 26, color: NAVY, align: 'left', rtl: false });
  });
  R.help = atlas.add(256, 512, (g, W, H) => {
    g.fillStyle = PINK; g.fillRect(0, 0, W, H);
    icon(g, 'help', W / 2, 90, 120, '#fff');
    text(g, 'HELP', W / 2, 200, { size: 64, weight: 800 });
    text(g, 'Press for the', W / 2, 252, { size: 26, weight: 600 });
    text(g, 'duty supervisor', W / 2, 284, { size: 26, weight: 600 });
    ur(g, 'مدد', W / 2, 350, { size: 52, rtl: false });
    sd(g, 'مدد لاءِ دٻايو', W / 2, 420, { size: 30, rtl: false });
    text(g, '24/7 · CCTV', W / 2, 476, { size: 24, weight: 700, color: '#ffe3ee' });
  });
  R.lockers = atlas.add(512, 128, (g, W, H) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, W, H); icon(g, 'locker', 54, H / 2, 70, '#fff');
    text(g, 'Phone charging lockers', 108, 46, { size: 34, weight: 800, align: 'left' });
    ur(g, 'فون چارجنگ لاکر', 108, 96, { size: 26, color: '#ffd0e0', align: 'left', rtl: false });
  });
  R.reading = atlas.add(512, 128, (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); icon(g, 'book', 54, H / 2, 64, PINK);
    text(g, 'Reading corner', 108, 46, { size: 38, weight: 800, color: NAVY, align: 'left' });
    ur(g, 'مطالعہ گوشہ', 108, 96, { size: 28, color: PINK, align: 'left', rtl: false });
  });
  R.menu = atlas.add(768, 512, (g, W, H) => {
    g.fillStyle = '#0E0E10'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; rrect(g, 24, 22, 220, 120, 14); g.fill(); drawLogo(g, 'vibe', 34, 30, 200, 104);
    text(g, 'Coffee & juice', 270, 62, { size: 46, weight: 800, align: 'left' });
    text(g, 'at PSO Shaheen', 270, 112, { size: 30, weight: 600, color: '#ffd0e0', align: 'left' });
    const items = [['Karak chai', 180], ['Cappuccino', 420], ['Rose latte', 450], ['Fresh orange juice', 380], ['Mango smoothie', 420], ['Mint lemonade', 300]];
    items.forEach(([n, p], i) => { const y = 190 + i * 46; text(g, n, 40, y, { size: 30, weight: 600, align: 'left' }); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(40 + g.measureText(n).width + 14, y + 6, 420 - g.measureText(n).width, 2); text(g, `PKR ${p}`, W - 40, y, { size: 30, weight: 800, align: 'right', color: '#FFD520' }); });
    text(g, 'prices SIMULATED · linked to the VIBE order system', W / 2, H - 20, { size: 20, weight: 600, color: 'rgba(255,255,255,.6)' });
  });
  R.swap = atlas.add(1024, 160, (g, W, H) => {
    g.fillStyle = PINK; g.fillRect(0, 0, W, H); icon(g, 'scooter', 74, H / 2, 110, '#fff');
    text(g, 'E-scooty battery swap & charging', 150, 54, { size: 46, weight: 800, align: 'left' });
    ur(g, 'ای اسکوٹی بیٹری تبدیلی', 150, 118, { size: 32, align: 'left', rtl: false });
    sd(g, 'بيٽري مٽايو', W - 24, 118, { size: 32, align: 'right' });
  });
  R.cctv = atlas.add(512, 256, (g, W, H) => {
    g.fillStyle = '#FFD520'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.fillRect(10, 10, W - 20, H - 20); g.fillStyle = '#FFD520'; g.fillRect(16, 16, W - 32, H - 32);
    icon(g, 'cctv', 90, 100, 110, '#111');
    text(g, 'CCTV in operation', 170, 70, { size: 38, weight: 800, color: '#111', align: 'left' });
    text(g, 'for your safety', 170, 116, { size: 30, weight: 600, color: '#111', align: 'left' });
    ur(g, 'آپ کی حفاظت کے لیے سی سی ٹی وی', W / 2, 172, { size: 26, color: '#111' });
    sd(g, 'توهان جي حفاظت لاءِ سي سي ٽي وي', W / 2, 220, { size: 24, color: '#111' });
  });
  R.priority = atlas.add(512, 200, (g, W, H) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, W, H); g.fillStyle = PINK; g.fillRect(0, 0, W, 10);
    text(g, 'Women & family lane', W / 2, 52, { size: 40, weight: 800 });
    text(g, 'served by women attendants', W / 2, 98, { size: 26, weight: 600, color: '#ffd0e0' });
    ur(g, 'خواتین اور فیملی لین', W / 2, 150, { size: 30 });
  });
  for (let i = 1; i <= 3; i++) {
    R[`bay${i}`] = atlas.add(256, 384, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.94)'; icon(g, i === 3 ? 'bolt' : 'plug', W / 2, 110, 150, '#fff');
      text(g, i === 3 ? 'DC' : 'AC', W / 2, 230, { size: 70, weight: 800, color: '#fff' });
      text(g, `S${i}`, W / 2, 320, { size: 64, weight: 800, color: '#fff' });
    });
  }
  R.dockDecal = atlas.add(256, 256, (g, W, H) => { g.clearRect(0, 0, W, H); icon(g, 'scooter', W / 2, H / 2, 190, 'rgba(255,255,255,.95)'); });
  R.evTag = atlas.add(512, 128, (g, W, H) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, W, H); icon(g, 'bolt', 56, H / 2, 80, '#FFD520');
    text(g, 'Shaheen EV & e-scooty charging', 104, 50, { size: 30, weight: 800, align: 'left', maxW: W - 120 });
    ur(g, 'برقی چارجنگ', 104, 98, { size: 26, color: '#ffd0e0', align: 'left', rtl: false });
  });
  return R;
}
