// Official logos supplied by the client (assets/brand). Used embedded, never recoloured or distorted.
import roundelUrl from '../../assets/brand/pso_roundel_512.png';
import shopStopUrl from '../../assets/brand/shop_stop.png';
import vibeUrl from '../../assets/brand/vibe.png';
export const LOGO_URLS = { roundel: roundelUrl, shopStop: shopStopUrl, vibe: vibeUrl };
const imgs = {};
export function loadLogos() {
  return Promise.all(Object.entries(LOGO_URLS).map(([k, u]) => new Promise((res) => {
    const im = new Image(); im.onload = () => { imgs[k] = im; res(); }; im.onerror = () => res(); im.src = u;
  })));
}
/** HTMLImageElement for a logo (after loadLogos). */
export const logo = (k) => imgs[k];
/** Draw a logo into a 2D context, aspect preserved and centred in the box. */
export function drawLogo(g, k, x, y, w, h, { trim = true } = {}) {
  if (!imgs[k]) return;
  const im = trim ? trimmedCanvas(k) : imgs[k];
  const s = Math.min(w / im.width, h / im.height); const dw = im.width * s, dh = im.height * s;
  g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
const trimmed = {};
/** Logo trimmed to its artwork bounding box (white margin removed, artwork untouched). */
export function trimmedCanvas(k) {
  if (trimmed[k]) return trimmed[k];
  const im = imgs[k]; const c0 = document.createElement('canvas'); c0.width = im.width; c0.height = im.height;
  const g0 = c0.getContext('2d'); g0.drawImage(im, 0, 0);
  const a = g0.getImageData(0, 0, c0.width, c0.height).data;
  let x0 = c0.width, y0 = c0.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c0.height; y++) for (let x = 0; x < c0.width; x++) {
    const i = (y * c0.width + x) * 4; if (a[i + 3] > 20 && Math.min(a[i], a[i + 1], a[i + 2]) < 225) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 <= x0) { trimmed[k] = c0; return c0; }
  const c = document.createElement('canvas'); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
  c.getContext('2d').drawImage(c0, -x0, -y0); trimmed[k] = c; return c;
}
