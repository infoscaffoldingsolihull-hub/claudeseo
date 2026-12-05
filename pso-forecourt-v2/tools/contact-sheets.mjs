// Art Director contact sheets (§ Art Director gate): 5 camera positions × 5 times/weathers per area.
// node tools/contact-sheets.mjs [area,...] [--quality exhibition]
//   → docs/art-review/<area>.jpg (rows = cameras, columns = conditions) and out/art/<area>-<cam>-<cond>.jpg
// Rendered headless on SwiftShader, so it shows lighting, composition and materials, not real-GPU fps.
import fs from 'node:fs';
import { launch, openGame, placeCamera } from './shots.mjs';

export const CONDITIONS = ['golden', 'sunlight', 'night', 'rainy', 'dust'];
export const AREAS = {
  forecourt: [
    ['island-eye', [12, 1.7, -28.5], [-6, 3, -32]],
    ['approach-aerial', [0, 12, -56], [0, 3, -24]],
    ['corner', [-26, 2, -46], [0, 3, -24]],
    ['along-island', [9, 1.7, -35], [-8, 1.5, -35]],
    ['moto-canopy', [-32, 1.7, -30], [-32.5, 3, -17]],
  ],
  shaheen: [
    ['front', [33, 1.7, -42], [33, 3, -29]],
    ['aerial', [50, 9, -46], [34, 2, -26]],
    ['under-canopy', [29, 1.7, -26], [38, 2, -32]],
    ['lounge', [43.5, 1.7, -11], [43.5, 2, -19]],
    ['side', [22, 4, -18], [33, 3, -29]],
  ],
  buildings: [
    ['shop-front', [-20, 1.7, -8], [-20, 3, 8]],
    ['cafe-front', [2, 1.7, -8], [2, 3, 8]],
    ['shop-interior', [-12, 1.7, 5], [-26, 1.7, 12]],
    ['washrooms', [18, 1.7, -4], [18, 2, 6]],
    ['autocare', [-44, 1.7, -14], [-47, 3, 6]],
  ],
  ev: [
    ['bays', [44, 1.7, -14], [44, 2, 4]],
    ['aerial', [64, 10, -16], [44, 2, 2]],
    ['lounge', [53, 1.7, 0], [53, 2, 8]],
    ['west', [28, 1.7, 8], [44, 2, 0]],
    ['south', [44, 3, 20], [44, 3, 0]],
  ],
  park: [
    ['overlook', [0, 8, 28], [18, 1, 38]],
    ['lakeside', [8, 1.7, 36], [18, 1, 38]],
    ['west-lawn', [-40, 1.7, 38], [0, 1.5, 38]],
    ['east', [42, 3, 40], [18, 1, 38]],
    ['gate', [0, 1.7, 25], [0, 2, 38]],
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
