// Art Director contact sheets (§ Art Director gate): 5 camera positions × 5 times/weathers per area.
// node tools/contact-sheets.mjs [area,...] [--quality exhibition]
//   → docs/art-review/<area>.jpg (rows = cameras, columns = conditions) and out/art/<area>-<cam>-<cond>.jpg
// Rendered headless on SwiftShader, so it shows lighting, composition and materials, not real-GPU fps.
import fs from 'node:fs';
import { launch, openGame, placeCamera } from './shots.mjs';

export const CONDITIONS = ['golden', 'sunlight', 'night', 'rainy', 'dust'];
export const AREAS = {
  forecourt: [
    ['island-eye', [14, 1.7, -29], [-6, 3, -33]],
    ['approach-aerial', [0, 12, -62], [0, 3, -30]],
    ['corner', [-28, 2, -50], [0, 3, -30]],
    ['along-island', [6, 1.7, -37], [-10, 1.5, -37]],
    ['moto-canopy', [-44, 1.7, -48], [-42, 3, -31]],
  ],
  shaheen: [
    ['front', [52, 1.7, -48], [52, 3, -31]],
    ['aerial', [68, 9, -52], [52, 2, -30]],
    ['under-canopy', [47, 1.7, -28], [56, 2, -34]],
    ['lounge', [60, 1.7, -10], [59, 2, -19]],
    ['side', [36, 4, -20], [52, 3, -31]],
  ],
  buildings: [
    ['shop-front', [-20, 1.7, -6], [-20, 3, 8]],
    ['cafe-front', [6, 1.7, -6], [6, 3, 8]],
    ['shop-interior', [-15, 1.7, 8], [-27, 1.7, 12]],
    ['washrooms', [25, 1.7, -4], [25, 2, 6]],
    ['autocare', [-56, 1.7, -14], [-56, 3, 6]],
  ],
  ev: [
    ['bays', [56, 1.7, -16], [56, 2, 0]],
    ['aerial', [80, 9, -16], [58, 2, 4]],
    ['lounge', [67, 1.7, 0], [67, 2, 9]],
    ['west', [46, 1.7, 10], [60, 2, 0]],
    ['south', [48, 3, 22], [60, 3, 0]],
  ],
  park: [
    ['overlook', [0, 8, 30], [18, 1, 52]],
    ['lakeside', [18, 1.7, 42], [18, 1, 56]],
    ['west-lawn', [-30, 1.7, 45], [0, 1.5, 55]],
    ['east', [42, 3, 60], [18, 1, 52]],
    ['gate', [0, 1.7, 36], [0, 2, 50]],
  ],
};

const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith('--'))?.split(',');
const qi = args.indexOf('--quality'); const quality = qi >= 0 ? args[qi + 1] : 'exhibition';
const W = 640, H = 360;
fs.mkdirSync('out/art', { recursive: true }); fs.mkdirSync('docs/art-review', { recursive: true });
const browser = await launch();
const { page } = await openGame(browser, { w: W, h: H, quality });
await page.addStyleTag({ content: '#ui{display:none!important}' }).catch(() => {});
const done = {};
for (const [area, cams] of Object.entries(AREAS)) {
  if (only && !only.includes(area)) continue;
  done[area] = [];
  for (const cond of CONDITIONS) {
    for (const [cam, pos, look] of cams) {
      await placeCamera(page, { weather: cond, pos, look }); await page.waitForTimeout(2500);
      const f = `out/art/${area}-${cam}-${cond}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 80 });
      done[area].push({ cam, cond, f });
    }
  }
  console.log(area, done[area].length, 'shots');
}
await browser.close();
// compose sheets (rows = cameras, cols = conditions) with a tiny canvas page
const b2 = await launch(); const p2 = await b2.newPage({ viewport: { width: 5 * 320 + 120, height: 5 * 180 + 30 } });
for (const [area, shots] of Object.entries(done)) {
  const cams = AREAS[area].map((c) => c[0]);
  const imgs = Object.fromEntries(shots.map((s) => [`${s.cam}|${s.cond}`, 'data:image/jpeg;base64,' + fs.readFileSync(s.f).toString('base64')]));
  const html = `<body style="margin:0;background:#111;font:12px Arial;color:#ddd"><div style="display:grid;grid-template-columns:120px repeat(5,320px)"><div></div>${CONDITIONS.map((c) => `<div style="padding:8px 4px">${c}</div>`).join('')}${cams.map((cam) => `<div style="padding:8px 4px">${cam}</div>${CONDITIONS.map((c) => `<img width=320 height=180 src="${imgs[cam + '|' + c]}">`).join('')}`).join('')}</div></body>`;
  await p2.setContent(html); await p2.waitForTimeout(300);
  await p2.screenshot({ path: `docs/art-review/${area}.jpg`, type: 'jpeg', quality: 78, fullPage: true });
  console.log('sheet', area);
}
await b2.close();
