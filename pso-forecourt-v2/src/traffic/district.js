// THE DISTRICT (WS10.1) — a Hyderabad (Sindh) commercial-residential setting around the 20-kanal plot, all placed
// relative to plan.js (ROAD, SITE):
//  * 3–6 storey mixed-use blocks fronting the road: plastered façades in warm tones (cream, sand, peach, terracotta,
//    pale yellow, dusty pink…), floor ledges, balconies with iron railings, shop signboards (trilingual, invented
//    businesses), rolling shutters and open shopfronts, rooftop parapets, stair cabins, black PE water tanks,
//    AC units on walls and roofs, dish antennas and the city's mang wind-catchers on older roofs;
//  * neighbouring plots beside the station: a single-storey tyre/auto-parts shop row to the west, a three-storey
//    plaza to the east, flats behind; the plot's own plastered boundary wall (low near the gates for sight lines);
//  * windows lit at night in warm, cool and TV-blue tones, many dark — patterns come from a varied atlas, so no grid;
//  * street lights every ~30 m on both footpaths (single arm) and the median (double arm) with LED heads, light
//    pools on the road and a few shared point lights that follow the camera; on at dusk with the weather night factor;
//  * the signalised junction (x = -150), Mehran Chowk roundabout with its fictional lantern monument, electric poles
//    with tangled cables, a bus stop, a rickshaw stand, a chai dhaba with plastic chairs, rooftop hoardings.
// Draw calls: façades/trim/railings/signs are merged per sector (frustum culled), details hidden beyond ~170 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD, SITE, GATES } from '../site/plan.js';
import { materials, std, U, emissive } from '../engine/materials.js';
import { canvasTexture, mkCanvas, FONTS } from '../engine/textures.js';
import { rectGeo } from '../world/ground.js';
import { JUNCTION, CHOWK, ZEBRAS } from './network.js';
import { streetLightSpots } from './layout.js';

const TILE = 256, AT = 8; // façade atlas: 8 x 8 tiles of 256 px. Alpha 1 = plaster (takes the building tint), 0.5 = not tinted.
const T = { win: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], old: [16, 17, 18], rear: [19, 20, 21, 22], shop: [24, 25, 26, 27, 28, 29, 30, 31], shutter: [32, 33, 34, 35], glass: [36, 37], wall: 38, party: 39, door: 40, pipes: 41 };
const FLOOR = 3.3;

function facadeAtlas(rng) {
  const c = mkCanvas(TILE * AT, TILE * AT), g = c.getContext('2d');
  const e = mkCanvas(TILE * AT, TILE * AT), ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, e.width, e.height);
  const tile = (i) => [(i % AT) * TILE, Math.floor(i / AT) * TILE];
  const NT = 'rgba(60,60,60,0.5)'; // untinted marker alpha
  const wall = (x, y, tone = 232) => {
    g.clearRect(x, y, TILE, TILE); g.fillStyle = `rgb(${tone},${tone},${tone - 4})`; g.fillRect(x, y, TILE, TILE);
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(80,70,55,${rng() * 0.07})`; g.fillRect(x + rng() * TILE, y + rng() * TILE, 2 + rng() * 12, 2 + rng() * 16); }
    for (let k = 0; k < 5; k++) { const sx = x + rng() * TILE; const gr = g.createLinearGradient(0, y, 0, y + TILE); gr.addColorStop(0, 'rgba(70,60,45,0.16)'); gr.addColorStop(1, 'rgba(70,60,45,0)'); g.fillStyle = gr; g.fillRect(sx, y, 4 + rng() * 10, TILE * (0.4 + rng() * 0.6)); }
    const st = g.createLinearGradient(0, y + TILE * 0.7, 0, y + TILE); st.addColorStop(0, 'rgba(60,50,40,0)'); st.addColorStop(1, 'rgba(60,50,40,0.2)'); g.fillStyle = st; g.fillRect(x, y, TILE, TILE);
  };
  // NB: never 'copy' here: canvas applies it to the WHOLE canvas and would wipe the other tiles
  const cut = (x, y, w, h, color) => { g.clearRect(x, y, w, h); g.fillStyle = NT; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'source-over'; };
  const LIT = ['#ffd38f', '#ffc77a', '#fff0d8', '#e6f1ff', '#d8ecff', '#8fb0ff'];
  const pane = (x, y, w, h, k) => {
    cut(x - 6, y - 6, w + 12, h + 12, '#2c2f33'); // frame
    const glass = ['#3d5562', '#4a6673', '#5a6f78', '#2e4450'][k % 4]; cut(x, y, w, h, glass);
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + 3, y + 3, w * 0.28, h - 6);
    const r = rng(); const curtain = rng() < 0.6; const cc = ['#b84a3a', '#d9c7a0', '#5b6e8f', '#7a5d8c', '#e0d8c8', '#4f7a5a'][Math.floor(rng() * 6)];
    if (curtain) { g.fillStyle = cc; g.globalAlpha = 0.85; g.fillRect(x, y, w * (0.25 + rng() * 0.2), h); g.fillRect(x + w * (0.7 + rng() * 0.1), y, w * 0.3, h); g.globalAlpha = 1; }
    g.fillStyle = '#2c2f33'; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + h * 0.35, w, 3);
    // night: 45 % lit (warm 2700 K, cool tube light, TV blue), the rest dark
    if (r < 0.45) { const col = r < 0.24 ? LIT[Math.floor(rng() * 3)] : r < 0.4 ? LIT[3 + Math.floor(rng() * 2)] : LIT[5]; ge.fillStyle = col; ge.globalAlpha = 0.65 + rng() * 0.35; ge.fillRect(x, y, w, h); ge.globalAlpha = 1;
      if (curtain) { ge.fillStyle = 'rgba(0,0,0,0.55)'; ge.fillRect(x, y, w * 0.3, h); }
      ge.fillStyle = 'rgba(0,0,0,0.5)'; ge.fillRect(x + w / 2 - 2, y, 4, h); }
  };
  // 16 upper-floor bay variants
  T.win.forEach((id, k) => {
    const [x, y] = tile(id); wall(x, y);
    const kind = k % 8;
    if (kind === 0 || kind === 4) pane(x + 60, y + 58, 136, 120, k);                       // wide window
    else if (kind === 1 || kind === 5) { pane(x + 34, y + 62, 76, 118, k); pane(x + 146, y + 62, 76, 118, k + 1); } // pair
    else if (kind === 2) { pane(x + 40, y + 30, 70, 200, k); pane(x + 146, y + 62, 76, 110, k + 2); }   // balcony door + window
    else if (kind === 3) { pane(x + 60, y + 58, 136, 120, k); for (let b = 0; b < 9; b++) cut(x + 60 + b * 16, y + 58, 3, 120, '#262626'); } // grille
    else if (kind === 6) { pane(x + 78, y + 64, 100, 110, k); cut(x + 46, y + 64, 28, 110, '#2f6b4a'); cut(x + 182, y + 64, 28, 110, '#2f6b4a'); } // green shutters
    else { pane(x + 60, y + 58, 136, 120, k); cut(x + 150, y + 190, 70, 40, '#d8d8d2'); } // AC sleeve
    g.fillStyle = 'rgba(205,195,175,0.9)'; g.fillRect(x + 30, y + 186, 196, 9); // sill
    if (rng() < 0.5) { const gr = g.createLinearGradient(0, y + 195, 0, y + 256); gr.addColorStop(0, 'rgba(60,55,45,0.25)'); gr.addColorStop(1, 'rgba(60,55,45,0)'); g.fillStyle = gr; g.fillRect(x + 50 + rng() * 120, y + 195, 10, 61); }
  });
  T.old.forEach((id) => { // older building: arched window with carved wooden surround
    const [x, y] = tile(id); wall(x, y, 222);
    g.save(); g.beginPath(); g.moveTo(x + 70, y + 210); g.lineTo(x + 70, y + 100); g.arc(x + 128, y + 100, 58, Math.PI, 0); g.lineTo(x + 186, y + 210); g.closePath(); g.clip(); g.clearRect(x, y, TILE, TILE); g.fillStyle = NT; g.fillRect(x, y, TILE, TILE); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#6a4a2e'; g.fillRect(x + 60, y + 30, 140, 190); g.fillStyle = '#2e3a40'; g.beginPath(); g.moveTo(x + 82, y + 204); g.lineTo(x + 82, y + 102); g.arc(x + 128, y + 102, 46, Math.PI, 0); g.lineTo(x + 174, y + 204); g.fill(); g.globalCompositeOperation = 'source-over'; g.restore();
    if (rng() < 0.5) { ge.fillStyle = rng() < 0.7 ? '#ffc070' : '#e8f2ff'; ge.beginPath(); ge.moveTo(x + 82, y + 204); ge.lineTo(x + 82, y + 102); ge.arc(x + 128, y + 102, 46, Math.PI, 0); ge.lineTo(x + 174, y + 204); ge.fill(); }
  });
  T.rear.forEach((id, k) => { const [x, y] = tile(id); wall(x, y, 226); pane(x + 40, y + 70, 60, 70, k); if (k % 2) pane(x + 160, y + 60, 50, 50, k + 1); cut(x + 120, y, 8, TILE, '#5a5d60'); cut(x + 210, y + 150, 34, 24, '#d8d8d2'); });
  // night emission of an open shop: its own goods and shelves, lit warm (or tube-light cool), brighter under the lamp
  const litInterior = (x, y, w, h, tone) => {
    ge.drawImage(c, x, y, w, h, x, y, w, h); ge.drawImage(c, x, y, w, h, x, y, w, h);
    ge.globalCompositeOperation = 'lighter'; ge.fillStyle = 'rgba(70,60,45,1)'; ge.fillRect(x, y, w, h);
    ge.globalCompositeOperation = 'multiply'; ge.fillStyle = tone; ge.fillRect(x, y, w, h);
    ge.globalCompositeOperation = 'lighter'; const gr = ge.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,236,200,0.35)'); gr.addColorStop(0.5, 'rgba(255,236,200,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ge.fillStyle = gr; ge.fillRect(x, y, w, h);
    ge.globalCompositeOperation = 'source-over';
  };
  const SHOPC = [['#e8262c', '#ffd21f', '#1aa34a'], ['#f4f4f4', '#9ec8e8', '#3a6ea5'], ['#d7a24a', '#8b5a2b', '#f2d6a2'], ['#ff7aa8', '#7ad1ff', '#ffe07a'], ['#2e7d32', '#c8e6c9', '#ffffff'], ['#5d4037', '#ffcc80', '#90a4ae'], ['#4a148c', '#e1bee7', '#ffd54f'], ['#bf360c', '#ffab91', '#fff3e0']];
  T.shop.forEach((id, k) => { // open shop: lit interior with goods on shelves, rolled-up shutter
    const [x, y] = tile(id); wall(x, y, 214);
    cut(x + 8, y + 28, TILE - 16, TILE - 28, '#2b2622');
    const cols = SHOPC[k];
    for (let r = 0; r < 4; r++) { g.fillStyle = '#5a4634'; g.fillRect(x + 14, y + 70 + r * 44, TILE - 28, 5); for (let i = 0; i < 12; i++) { g.fillStyle = cols[(i + r) % 3]; g.fillRect(x + 18 + i * 18, y + 48 + r * 44, 13, 21); } }
    g.fillStyle = '#7a7d80'; g.fillRect(x + 30, y + 210, 120, 46); // counter
    g.fillStyle = '#9a9490'; for (let i = 0; i < 6; i++) g.fillRect(x + 8, y + 10 + i * 3, TILE - 16, 1);
    litInterior(x + 8, y + 28, TILE - 16, TILE - 28, k % 3 === 1 ? '#e4eeff' : '#ffd9a0'); ge.fillStyle = 'rgba(0,0,0,0.35)'; ge.fillRect(x + 8, y + 200, TILE - 16, 56);
  });
  T.shutter.forEach((id, k) => { // closed rolling shutter (some with posters)
    const [x, y] = tile(id); wall(x, y, 210);
    cut(x + 8, y + 24, TILE - 16, TILE - 24, ['#6f7d86', '#8d9296', '#5b6a5e', '#7a6a5a'][k]);
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.1)'; g.fillRect(x + 8, y + 24 + i * 5.8, TILE - 16, 2.5); }
    if (k % 2) for (let i = 0; i < 3; i++) { g.fillStyle = ['#e8d24a', '#e86a4a', '#ffffff'][i]; g.fillRect(x + 30 + i * 60, y + 90 + (i % 2) * 20, 44, 60); }
    g.fillStyle = '#3a3a3a'; g.fillRect(x + TILE / 2 - 12, y + TILE - 16, 24, 8);
  });
  T.glass.forEach((id, k) => { const [x, y] = tile(id); wall(x, y, 205); cut(x + 8, y + 28, TILE - 16, TILE - 28, '#1d2a30'); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x + 20, y + 34, 40, TILE - 40);
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#ffd21f', '#e8262c', '#1565c0', '#2e7d32'][(i + k) % 4]; g.fillRect(x + 30 + i * 33, y + 150, 22, 60); }
    litInterior(x + 8, y + 28, TILE - 16, TILE - 28, '#dfeaff'); });
  { const [x, y] = tile(T.wall); wall(x, y); }
  { const [x, y] = tile(T.party); wall(x, y, 226); g.fillStyle = 'rgba(150,90,60,0.35)'; g.fillRect(x + 40, y + 120, 90, 60); for (let i = 0; i < 6; i++) g.fillRect(x + 40, y + 120 + i * 10, 90, 1); }
  { const [x, y] = tile(T.door); wall(x, y); cut(x + 80, y + 50, 96, 206, '#4a3222'); cut(x + 127, y + 50, 2, 206, '#2a1a10'); ge.fillStyle = '#ffcf80'; ge.fillRect(x + 100, y + 30, 56, 12); }
  { const [x, y] = tile(T.pipes); wall(x, y); cut(x + 60, y, 10, TILE, '#5d6063'); cut(x + 90, y, 7, TILE, '#3b6fa0'); cut(x + 150, y + 90, 60, 36, '#d8d8d2'); }
  const map = canvasTexture(c), em = canvasTexture(e);
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  return { map, em };
}
const tileUV = (id) => { const tx = id % AT, ty = Math.floor(id / AT); return [tx / AT + 0.002, 1 - (ty + 1) / AT + 0.002, (tx + 1) / AT - 0.002, 1 - ty / AT - 0.002]; };

/** Façade material: atlas alpha = wall mask; the building tint (vertex colour) only colours plaster, glass stays glossy. */
function facadeMaterial(map, em) {
  const m = std({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.9, metalness: 0 });
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.(s, r);
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', `vec4 sampledDiffuseColor = texture2D( map, vMapUv ); float wallMask = smoothstep( 0.62, 0.95, sampledDiffuseColor.a );
        diffuseColor.rgb *= sampledDiffuseColor.rgb * mix( vec3( 1.0 ), vec3( vColor.rgb ), wallMask );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.16, roughness, wallMask );');
  };
  const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => key() + '|facadeMask';
  m.name = 'district-facade';
  return m;
}

/* --------- invented businesses: trilingual signs (English / Urdu / Sindhi) --------- */
const SHOPS = [
  { en: 'MEHRAN SWEETS', ur: 'مہران سویٹس', sd: 'مهراڻ مٺايون', bg: '#b0141e', fg: '#ffd21f' },
  { en: 'QASIM MOBILE MARKET', ur: 'قاسم موبائل مارکیٹ', sd: 'قاسم موبائل مارڪيٽ', bg: '#0d47a1', fg: '#ffffff' },
  { en: 'SHAHI BAKERS', ur: 'شاہی بیکرز', sd: 'شاهي بيڪرز', bg: '#6d3b16', fg: '#ffe9b0' },
  { en: 'SHIFA PHARMACY', ur: 'شفا فارمیسی', sd: 'شفا فارميسي', bg: '#1b8a3a', fg: '#ffffff' },
  { en: 'NOOR TAILORS', ur: 'نور ٹیلرز', sd: 'نور درزي', bg: '#4a148c', fg: '#ffffff' },
  { en: 'SINDH CHAI DHABA', ur: 'سندھ چائے ڈھابہ', sd: 'سنڌ چانهه ڍٻو', bg: '#e65100', fg: '#ffffff' },
  { en: 'HALA HANDICRAFTS', ur: 'ہالا دستکاری', sd: 'هالا دستڪاري', bg: '#00695c', fg: '#ffffff' },
  { en: 'AL-KARIM GENERAL STORE', ur: 'الکریم جنرل اسٹور', sd: 'الڪريم جنرل اسٽور', bg: '#2e7d32', fg: '#ffeb3b' },
  { en: 'LATIF ELECTRONICS', ur: 'لطیف الیکٹرانکس', sd: 'لطيف اليڪٽرانڪس', bg: '#263238', fg: '#4fc3f7' },
  { en: 'KOHSAR OPTICIANS', ur: 'کوہسار آپٹیشنز', sd: 'ڪوهسار چشما', bg: '#00838f', fg: '#ffffff' },
  { en: 'BANO BRIDAL & BANGLES', ur: 'بانو برائیڈل اینڈ چوڑیاں', sd: 'بانو ڪنگڻ', bg: '#ad1457', fg: '#ffe0f0' },
  { en: 'RIZWAN HARDWARE', ur: 'رضوان ہارڈویئر', sd: 'رضوان هارڊويئر', bg: '#5d4037', fg: '#ffcc80' },
  { en: 'GULSHAN BOOK DEPOT', ur: 'گلشن بک ڈپو', sd: 'گلشن ڪتاب گهر', bg: '#1a237e', fg: '#fff59d' },
  { en: 'INDUS TYRE HOUSE', ur: 'انڈس ٹائر ہاؤس', sd: 'سنڌو ٽائر هائوس', bg: '#212121', fg: '#ffd21f' },
  { en: 'SABZI & FRUIT CORNER', ur: 'سبزی اینڈ فروٹ کارنر', sd: 'ڀاڄي ۽ ميوو', bg: '#558b2f', fg: '#ffffff' },
  { en: 'DR. AMNA CLINIC', ur: 'ڈاکٹر آمنہ کلینک', sd: 'ڊاڪٽر آمنه ڪلينڪ', bg: '#f4f4f4', fg: '#c62828' },
  { en: 'ABBASI AUTO PARTS', ur: 'عباسی آٹو پارٹس', sd: 'عباسي آٽو پارٽس', bg: '#37474f', fg: '#ffb300' },
  { en: 'HOTEL SHAH LATIF', ur: 'ہوٹل شاہ لطیف', sd: 'هوٽل شاهه لطيف', bg: '#7b1f1f', fg: '#ffe082' },
  { en: 'SADDAR CLOTH HOUSE', ur: 'صدر کلاتھ ہاؤس', sd: 'صدر ڪپڙي جو گهر', bg: '#283593', fg: '#ffffff' },
  { en: 'HYDERABADI BANGLE CENTRE', ur: 'حیدرآبادی چوڑی سینٹر', sd: 'حيدرآبادي چوڙين جو مرڪز', bg: '#c2185b', fg: '#fff59d' },
  { en: 'FAST TRACK COURIER', ur: 'فاسٹ ٹریک کوریئر', sd: 'فاسٽ ٽريڪ ڪوريئر', bg: '#f9a825', fg: '#1a1a1a' },
  { en: 'MASHALLAH PAAN SHOP', ur: 'پان شاپ', sd: 'پان جو دڪان', bg: '#1b5e20', fg: '#ffffff' },
  { en: 'CITY LAB & DIAGNOSTICS', ur: 'سٹی لیب', sd: 'سٽي ليب', bg: '#ffffff', fg: '#0d47a1' },
  { en: 'RAJPUT STEEL WORKS', ur: 'راجپوت اسٹیل ورکس', sd: 'راجپوت اسٽيل ورڪس', bg: '#455a64', fg: '#ffffff' },
];
function signAtlas() {
  const W = 1024, H = 128, n = SHOPS.length; const c = mkCanvas(W, H * n), g = c.getContext('2d');
  SHOPS.forEach((s, i) => {
    const y = i * H; const gr = g.createLinearGradient(0, y, 0, y + H); gr.addColorStop(0, s.bg); gr.addColorStop(1, shade(s.bg, -0.25)); g.fillStyle = gr; g.fillRect(0, y, W, H);
    g.strokeStyle = s.fg; g.lineWidth = 4; g.strokeRect(8, y + 8, W - 16, H - 16);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 46px ${FONTS.latin}`; g.fillText(s.en, W * 0.5, y + 44, W * 0.62);
    g.font = `700 32px ${FONTS.nastaliq}`; g.direction = 'rtl'; g.fillText(s.ur, W * 0.8, y + 94, 300); g.fillText(s.sd, W * 0.3, y + 94, 300); g.direction = 'ltr';
    g.font = `600 20px ${FONTS.latin}`; g.fillText(`022-${2600000 + i * 7331}`, W * 0.92, y + 26);
  });
  const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function shade(hex, k) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k * 0.4); return '#' + c.getHexString(); }
function railingTexture() {
  const c = mkCanvas(128, 64), g = c.getContext('2d'); g.clearRect(0, 0, 128, 64);
  g.fillStyle = '#1f2224'; g.fillRect(0, 0, 128, 6); g.fillRect(0, 56, 128, 5);
  for (let x = 2; x < 128; x += 11) g.fillRect(x, 6, 3, 50);
  g.strokeStyle = '#1f2224'; g.lineWidth = 2; for (let x = 0; x < 128; x += 32) { g.beginPath(); g.arc(x + 16, 31, 9, 0, Math.PI * 2); g.stroke(); }
  const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function hoardingTexture() {
  const c = mkCanvas(1024, 512), g = c.getContext('2d');
  const ads = [
    { bg: ['#0b6e4f', '#0e9f6e'], t1: 'Sindh Lawn — Summer Collection', t2: 'سندھ لان · گرمیوں کا کلیکشن', fg: '#fff' },
    { bg: ['#1a237e', '#3949ab'], t1: 'Qasimabad Science Academy', t2: 'داخلے جاری ہیں · Admissions open', fg: '#ffeb3b' },
  ];
  ads.forEach((a, i) => { const y = i * 256; const gr = g.createLinearGradient(0, y, 1024, y + 256); gr.addColorStop(0, a.bg[0]); gr.addColorStop(1, a.bg[1]); g.fillStyle = gr; g.fillRect(0, y, 1024, 256);
    g.fillStyle = a.fg; g.textAlign = 'center'; g.font = `800 64px ${FONTS.latin}`; g.fillText(a.t1, 512, y + 100, 960); g.font = `700 52px ${FONTS.nastaliq}`; g.fillText(a.t2, 512, y + 190, 960);
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(10, y + 10, 1004, 236); });
  return canvasTexture(c);
}

/** Vertical quad facing +n (nx,nz) centred at (x,y,z), width w, height h, uv rect, tint. */
function quad(list, x, y, z, nx, nz, w, h, uv, tint) {
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(nx, nz)); g.translate(x, y, z);
  const a = g.attributes.uv; const [u0, v0, u1, v1] = uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) ? u1 : u0, a.getY(i) ? v1 : v0);
  const n = a.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) tint.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  list.push(g.toNonIndexed()); g.dispose();
}
/** Coloured box (for the vertex-coloured trim mesh). */
function cbox(list, cx, cy, cz, sx, sy, sz, tint, ry = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(); if (ry) g.rotateY(ry); g.translate(cx, cy, cz);
  const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) tint.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < n; i++) { const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)); uv.setXY(i, ay > 0.5 ? p.getX(i) / 3 : ax > 0.5 ? p.getZ(i) / 3 : p.getX(i) / 3, ay > 0.5 ? p.getZ(i) / 3 : p.getY(i) / 3); }
  list.push(g);
}
const TINTS = [0xf1e4c8, 0xe3cfa4, 0xecc3a0, 0xd9a68a, 0xf0dc9a, 0xe3b7ad, 0xece8df, 0xd8b56e, 0xcfe0cf, 0xc9d3d9, 0xbcc9a3, 0xe2a58c, 0xf3ead6, 0xdcc6a8].map((c) => new THREE.Color(c));
const GREYT = new THREE.Color(0x9c958a), WHITE = new THREE.Color(1, 1, 1);

export async function buildDistrict(ctx) {
  const rng = ctx.rng('district');
  const M = materials();
  const group = new THREE.Group(); group.name = 'district'; ctx.scene.add(group);
  const add = (m, cast = false, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; group.add(m); return m; };
  const { map, em } = facadeAtlas(rng);
  const facadeMat = facadeMaterial(map, em);
  const trimMat = std({ map: M.plaster.map, normalMap: M.plaster.normalMap, roughnessMap: M.plaster.roughnessMap, vertexColors: true, roughness: 1 }); trimMat.name = 'district-trim';
  const signMat = new THREE.MeshStandardMaterial({ map: signAtlas(), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.45 }); signMat.emissiveMap = signMat.map; signMat.name = 'district-signs';
  const railMat = new THREE.MeshStandardMaterial({ map: railingTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 }); railMat.name = 'district-railings';
  const FNZ = ROAD.footNorth.z0, FSZ = ROAD.footSouth.z1;
  const zMid = ZEBRAS.find((z) => z.id === 'z-mid');

  // ---------- building plots
  const blocks = [];
  const avoidN = (x0, x1) => (x0 < JUNCTION.x + 9 && x1 > JUNCTION.x - 9) || (x0 < CHOWK.x + 12 && x1 > CHOWK.x - 12);
  const DH = { x: SITE.x0 - 26, w: 13 }; // chai dhaba plot across the road (open, tarpaulin roof)
  const rowX = (x0, x1, zFront, dir, o = {}) => { // dir +1: block extends to +z; -1: to -z
    let x = x0;
    while (x < x1 - 6) {
      const w = Math.min(x1 - x, 8 + Math.floor(rng() * 3) * 4);
      if (dir < 0 && (avoidN(x, x + w) || (o.dhaba && x < DH.x + DH.w / 2 && x + w > DH.x - DH.w / 2))) { x += 2; continue; }
      const fl = o.fl ? o.fl[0] + Math.floor(rng() * (o.fl[1] - o.fl[0] + 1)) : 3 + Math.floor(rng() * 4);
      blocks.push({ x0: x, x1: x + w, zf: zFront, dir, d: (o.depth || [12, 18])[0] + rng() * ((o.depth || [12, 18])[1] - (o.depth || [12, 18])[0]), fl, old: rng() < 0.22, shops: o.shops ?? true, back: !!o.back });
      x += w + (rng() < 0.12 ? 2.5 : 0);
    }
  };
  const rowZ = (z0, z1, xFront, dir, o = {}) => { let z = z0; while (z < z1 - 6) { const w = Math.min(z1 - z, 9 + Math.floor(rng() * 3) * 3); blocks.push({ z0: z, z1: z + w, xf: xFront, dirX: dir, d: 11 + rng() * 6, fl: (o.fl || [3, 5])[0] + Math.floor(rng() * ((o.fl || [3, 5])[1] - (o.fl || [3, 5])[0] + 1)), old: rng() < 0.2, shops: false, back: false }); z += w + 1.5; } };
  rowX(ROAD.x0 + 8, ROAD.x1 - 8, FNZ - 0.4, -1, { dhaba: true });                       // north of the road (shopfronts)
  rowX(ROAD.x0 + 8, ROAD.x1 - 8, FNZ - 30, -1, { back: true, shops: false, fl: [4, 7], depth: [14, 22] }); // second row behind a back lane
  rowX(ROAD.x0 + 8, SITE.x0 - 26, FSZ + 0.4, +1);                                         // south side, west of the neighbours
  rowX(SITE.x1 + 30, ROAD.x1 - 8, FSZ + 0.4, +1);                                         // south side, east of the neighbours
  // neighbours beside the station: west = single/two-storey tyre & auto-parts row; east = three-storey plaza
  blocks.push({ x0: SITE.x0 - 24, x1: SITE.x0 - 2.5, zf: FSZ + 0.4, dir: 1, d: 11, fl: 1, old: false, shops: true, low: true });
  blocks.push({ x0: SITE.x1 + 2.5, x1: SITE.x1 + 27, zf: FSZ + 0.4, dir: 1, d: 16, fl: 3, old: false, shops: true });
  // flats behind the neighbours along both flanks (their backs look over the plot), and beyond the garden
  rowZ(FSZ + 16, SITE.z1 + 2, SITE.x0 - 3, -1, { fl: [3, 5] }); rowZ(FSZ + 22, SITE.z1 + 2, SITE.x1 + 3, +1, { fl: [3, 5] });
  rowX(SITE.x0 - 30, SITE.x1 + 30, SITE.z1 + 7, +1, { shops: false, fl: [2, 4], depth: [11, 15] });
  for (const b of blocks) if (b.dir === undefined) b.side = true;

  // ---------- sectors (merged per sector so the frustum culls them)
  const sectors = new Map();
  const sectorOf = (cx, cz) => { const k = `${Math.floor(cx / 110)}:${cz < ROAD.median.z0 ? 'n' : 's'}`; if (!sectors.has(k)) sectors.set(k, { fac: [], trim: [], rail: [], sign: [] }); return sectors.get(k); };
  const inst = { ac: [], tank: [], dish: [], mang: [] };
  for (const b of blocks) {
    const H = b.fl * FLOOR; const tint = TINTS[Math.floor(rng() * TINTS.length)];
    const trimT = tint.clone().multiplyScalar(0.88);
    let x0, x1, z0, z1, front;
    if (b.dir !== undefined) { x0 = b.x0; x1 = b.x1; if (b.dir > 0) { z0 = b.zf; z1 = b.zf + b.d; front = [0, -1, (x0 + x1) / 2, z0]; } else { z1 = b.zf; z0 = b.zf - b.d; front = [0, 1, (x0 + x1) / 2, z1]; } }
    else { z0 = b.z0; z1 = b.z1; if (b.dirX > 0) { x0 = b.xf; x1 = b.xf + b.d; front = [-1, 0, x0, (z0 + z1) / 2]; } else { x1 = b.xf; x0 = b.xf - b.d; front = [1, 0, x1, (z0 + z1) / 2]; } }
    b.box = { x0, x1, z0, z1, H };
    const S = sectorOf((x0 + x1) / 2, (z0 + z1) / 2);
    const faces = [[x0, (z0 + z1) / 2, -1, 0, z1 - z0], [x1, (z0 + z1) / 2, 1, 0, z1 - z0], [(x0 + x1) / 2, z0, 0, -1, x1 - x0], [(x0 + x1) / 2, z1, 0, 1, x1 - x0]];
    for (const [fx, fz, nx, nz, along] of faces) {
      const isFront = nx === front[0] && nz === front[1];
      const isBack = nx === -front[0] && nz === -front[1];
      const bays = Math.max(2, Math.round(along / 4)); const bw = along / bays;
      const tx = nz !== 0 ? 1 : 0, tz = nx !== 0 ? 1 : 0;
      // party walls (sides within a row) are plain; fronts get shops + windows; backs get rear windows
      for (let i = 0; i < bays; i++) {
        const o = -along / 2 + bw / 2 + i * bw; const cx = fx + tx * o + nx * 0.01, cz = fz + tz * o + nz * 0.01;
        for (let f = 0; f < b.fl; f++) {
          let id;
          if (!isFront && !isBack) id = rng() < 0.15 && f > 0 ? T.rear[Math.floor(rng() * 4)] : rng() < 0.3 ? T.party : T.wall;
          else if (f === 0) id = isFront && b.shops ? (rng() < 0.55 ? T.shop[Math.floor(rng() * 8)] : rng() < 0.6 ? T.shutter[Math.floor(rng() * 4)] : T.glass[Math.floor(rng() * 2)]) : i === 0 ? T.door : rng() < 0.3 ? T.pipes : T.rear[Math.floor(rng() * 4)];
          else id = isBack ? T.rear[Math.floor(rng() * 4)] : b.old ? T.old[Math.floor(rng() * 3)] : T.win[Math.floor(rng() * 16)];
          quad(S.fac, cx, f * FLOOR + FLOOR / 2, cz, nx, nz, bw, FLOOR, tileUV(id), tint);
        }
        if (!isFront || b.back) continue;
        // balconies (slab + iron railing) and AC units on upper floors
        for (let f = 1; f < b.fl; f++) {
          const r = rng(); const by = f * FLOOR;
          if (r < 0.26) {
            const bwid = bw * 0.82, dep = 1.1;
            cbox(S.trim, cx + nx * dep / 2, by + 0.07, cz + nz * dep / 2, nx ? dep : bwid, 0.14, nx ? bwid : dep, trimT);
            const rail = (px, pz, w, rnx, rnz) => quad(S.rail, px, by + 0.62, pz, rnx, rnz, w, 1.0, [0, 0, w / 1.2, 1], WHITE);
            rail(cx + nx * dep, cz + nz * dep, bwid, nx, nz);
            for (const sgn of [-1, 1]) rail(cx + nx * dep / 2 + tx * sgn * bwid / 2, cz + nz * dep / 2 + tz * sgn * bwid / 2, dep, tx * sgn, tz * sgn);
          } else if (r < 0.55) inst.ac.push([cx + nx * 0.18 + tx * bw * 0.28, by + 0.7, cz + nz * 0.18 + tz * bw * 0.28, Math.atan2(nx, nz)]);
        }
      }
      if (isFront) {
        // floor ledges (cornice bands) on the front, a thicker band over the shops
        for (let f = 1; f < b.fl; f++) cbox(S.trim, fx + nx * 0.09, f * FLOOR - 0.05, fz + nz * 0.09, nx ? 0.18 : along + 0.1, f === 1 ? 0.28 : 0.12, nx ? along + 0.1 : 0.18, trimT);
        if (b.shops) { // continuous shop signboards: one board per 1–2 bays
          let i = 0;
          while (i < bays) {
            const span = Math.min(bays - i, rng() < 0.5 ? 2 : 1); const k = Math.floor(rng() * SHOPS.length);
            const o = -along / 2 + (i + span / 2) * bw; const sw = span * bw - 0.25, sh = Math.min(1.0, sw / 6);
            const g = new THREE.PlaneGeometry(sw, sh); g.rotateY(Math.atan2(nx, nz)); g.translate(fx + tx * o + nx * 0.3, FLOOR - 0.62, fz + tz * o + nz * 0.3);
            const a = g.attributes.uv; for (let j = 0; j < a.count; j++) a.setXY(j, a.getX(j), (SHOPS.length - 1 - k + a.getY(j)) / SHOPS.length); S.sign.push(g.toNonIndexed()); g.dispose();
            cbox(S.trim, fx + tx * o + nx * 0.16, FLOOR - 0.62, fz + tz * o + nz * 0.16, nx ? 0.26 : sw + 0.12, sh + 0.12, nx ? sw + 0.12 : 0.26, GREYT);
            i += span;
          }
          // shade awning over the footpath on some shop rows
          if (rng() < 0.5 && !b.low) cbox(S.trim, fx + nx * 0.9, FLOOR - 1.05, fz + nz * 0.9, nx ? 1.8 : along - 0.3, 0.06, nx ? along - 0.3 : 1.8, new THREE.Color([0x2f6b8a, 0x8a3a2f, 0x3a6a3a, 0x7a6a2a][Math.floor(rng() * 4)]));
        }
      }
    }
    // roof: slab, parapet (tinted), stair cabin, tanks on stands, dishes, mang wind-catchers
    const cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
    cbox(S.trim, cxm, H + 0.06, czm, wx, 0.12, wz, GREYT);
    const ph = b.low ? 0.6 : 1.0;
    cbox(S.trim, cxm, H + ph / 2, z0 + 0.1, wx, ph, 0.2, trimT); cbox(S.trim, cxm, H + ph / 2, z1 - 0.1, wx, ph, 0.2, trimT);
    cbox(S.trim, x0 + 0.1, H + ph / 2, czm, 0.2, ph, wz - 0.4, trimT); cbox(S.trim, x1 - 0.1, H + ph / 2, czm, 0.2, ph, wz - 0.4, trimT);
    cbox(S.trim, cxm, H + ph + 0.05, z0 + 0.1, wx + 0.1, 0.1, 0.32, GREYT); // coping on the street side
    if (!b.low && b.fl >= 2) {
      const sx = x0 + 1.8 + rng() * (wx - 5.2), sz = z0 + 1.8 + rng() * (wz - 5.2);
      cbox(S.trim, sx + 1.6, H + 1.35, sz + 1.6, 3.2, 2.7, 3.2, tint);           // stair cabin (mumty)
      cbox(S.trim, sx + 1.6, H + 2.75, sz + 1.6, 3.5, 0.12, 3.5, GREYT);
      const rx = () => x0 + 1.2 + rng() * (wx - 2.4), rz = () => z0 + 1.2 + rng() * (wz - 2.4);
      for (let k = 0; k < 1 + Math.floor(rng() * 3); k++) inst.tank.push([sx + 0.8 + k * 1.3, H + 2.81, sz + 1.6, rng() * 6]);
      if (rng() < 0.6) inst.tank.push([rx(), H + 0.12, rz(), rng() * 6, 1]);
      for (let k = 0; k < Math.floor(rng() * 3); k++) inst.ac.push([rx(), H + 0.45, rz(), Math.floor(rng() * 4) * Math.PI / 2]);
      if (rng() < 0.5) inst.dish.push([rx(), H + 0.12, rz(), rng() * 6]);
      if (b.old || rng() < 0.15) inst.mang.push([rx(), H + 0.12, rz(), 3.93 + (rng() - 0.5) * 0.2]); // wind-catchers face the SW sea breeze
    }
    if ((blocks.indexOf(b) & 7) === 0) await ctx.yield();
  }

  // ---------- the plot's boundary wall (W, E, S) and the neighbours' frontage walls
  const W = sectorOf(SITE.x0, 0), Wt = new THREE.Color(0xeee3cf), Wc = new THREE.Color(0xb9b0a2);
  const wallRun = (ax, az, bx, bz, h) => { const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
    cbox(W.trim, (ax + bx) / 2, h / 2, (az + bz) / 2, L, h, 0.23, Wt, ry); cbox(W.trim, (ax + bx) / 2, h + 0.05, (az + bz) / 2, L + 0.05, 0.1, 0.34, Wc, ry);
    for (let s = 0; s <= L; s += 3) { const t = s / L; cbox(W.trim, ax + (bx - ax) * t, h / 2 + 0.05, az + (bz - az) * t, 0.36, h + 0.1, 0.36, Wc, ry); } };
  const sight = SITE.z0 + 7;
  for (const x of [SITE.x0 - 0.15, SITE.x1 + 0.15]) { wallRun(x, SITE.z0 + 0.3, x, sight, 0.9); wallRun(x, sight, x, SITE.z1, 2.4); }
  wallRun(SITE.x0, SITE.z1 + 0.15, SITE.x1, SITE.z1 + 0.15, 2.4);
  await ctx.yield();

  // ---------- merge per sector
  const detail = []; // [{mesh, cx, cz}] hidden when far
  for (const [k, S] of sectors) {
    if (S.fac.length) add(new THREE.Mesh(mergeGeometries(S.fac), facadeMat), true, true).name = `district-facades-${k}`;
    if (S.trim.length) add(new THREE.Mesh(mergeGeometries(S.trim), trimMat), true, true).name = `district-trim-${k}`;
    for (const [list, mat, nm] of [[S.rail, railMat, 'railings'], [S.sign, signMat, 'signs']]) {
      if (!list.length) continue; const m = add(new THREE.Mesh(mergeGeometries(list), mat), nm === 'railings', true); m.name = `district-${nm}-${k}`;
      m.geometry.computeBoundingBox(); detail.push({ mesh: m, box: m.geometry.boundingBox });
    }
    for (const g of [...S.fac, ...S.trim, ...S.rail, ...S.sign]) g.dispose();
  }
  await ctx.yield();

  // ---------- instanced roof/wall furniture
  const o3 = new THREE.Object3D();
  const instanced = (geo, mat, list, name, colorFn) => {
    if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, r, v], i) => { o3.position.set(x, y, z); o3.rotation.set(0, r, 0); o3.scale.setScalar(1); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); if (colorFn) m.setColorAt(i, colorFn(i, v)); });
    m.name = name; m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  const acGeo = mergeGeometries([new THREE.BoxGeometry(0.85, 0.55, 0.3).toNonIndexed(), new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12).rotateX(Math.PI / 2).translate(0.12, 0, 0.16).toNonIndexed(), new THREE.BoxGeometry(0.7, 0.04, 0.3).translate(0, -0.33, 0).toNonIndexed()]);
  instanced(acGeo, std({ color: 0xe4e4df, roughness: 0.6 }), inst.ac, 'district-ac');
  // black PE water tanks on steel stands (some white / sky-blue) — the Hyderabad roofline
  const tankGeo = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.66, 1.25, 14).translate(0, 0.62 + 0.45, 0).toNonIndexed(), new THREE.CylinderGeometry(0.25, 0.25, 0.1, 10).translate(0, 1.75, 0).toNonIndexed(), new THREE.BoxGeometry(1.3, 0.08, 1.3).translate(0, 0.42, 0).toNonIndexed(),
    ...[[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].map(([a, b]) => new THREE.BoxGeometry(0.06, 0.42, 0.06).translate(a, 0.21, b).toNonIndexed())]);
  const TANKC = [0x1d1f22, 0x1d1f22, 0x1d1f22, 0xe8e8e2, 0x6fa8d8].map((c) => new THREE.Color(c));
  instanced(tankGeo, std({ color: 0xffffff, roughness: 0.55 }), inst.tank, 'district-tanks', (i) => TANKC[Math.floor(((i * 7919) % 97) / 97 * 5)]);
  const dishGeo = mergeGeometries([new THREE.SphereGeometry(0.45, 12, 6, 0, Math.PI * 2, 0, 0.9).rotateX(-1.1).translate(0, 1.0, 0).toNonIndexed(), new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5).translate(0, 0.5, 0).toNonIndexed()]);
  instanced(dishGeo, std({ color: 0xd8d8d4, roughness: 0.5, metalness: 0.3 }), inst.dish, 'district-dishes');
  const mangGeo = mergeGeometries([new THREE.BoxGeometry(1.6, 2.2, 1.0).translate(0, 1.1, 0).toNonIndexed(), new THREE.BoxGeometry(1.8, 0.12, 1.6).rotateX(-0.5).translate(0, 2.45, -0.25).toNonIndexed()]);
  instanced(mangGeo, std({ color: 0xcdb99a, roughness: 0.95 }), inst.mang, 'district-mang');
  await ctx.yield();

  // ---------- junction / chowk roads, markings, island monument
  const asphalt = [], white = [];
  const SIDE_END = FNZ - 105;
  asphalt.push(rectGeo(JUNCTION.x - 3.6, SIDE_END, JUNCTION.x + 3.6, FNZ, 0.004, 6));
  asphalt.push(rectGeo(CHOWK.armNB - 1.85, CHOWK.z + 12, CHOWK.armSB + 1.85, FNZ, 0.004, 6));
  { const ring = new THREE.RingGeometry(CHOWK.island, CHOWK.R + 3.2, 48, 1); ring.rotateX(-Math.PI / 2); ring.translate(CHOWK.x, 0.005, CHOWK.z); const uv = ring.attributes.uv, p = ring.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); asphalt.push(ring); }
  asphalt.push(rectGeo(CHOWK.x - CHOWK.R - 50, CHOWK.z - 3.5, CHOWK.x - CHOWK.R, CHOWK.z + 3.5, 0.004, 6), rectGeo(CHOWK.x + CHOWK.R, CHOWK.z - 3.5, CHOWK.x + CHOWK.R + 87, CHOWK.z + 3.5, 0.004, 6), rectGeo(CHOWK.x - 3.5, CHOWK.z - CHOWK.R - 62, CHOWK.x + 3.5, CHOWK.z - CHOWK.R, 0.004, 6));
  // back lane behind the first north row
  asphalt.push(rectGeo(ROAD.x0, FNZ - 29.5, ROAD.x1, FNZ - 22, 0.002, 6));
  // raised crossings over the north footpath
  asphalt.push(rectGeo(JUNCTION.x - 3.6, ROAD.footNorth.z0, JUNCTION.x + 3.6, ROAD.footNorth.z1, 0.155, 6), rectGeo(CHOWK.armNB - 1.9, ROAD.footNorth.z0, CHOWK.armSB + 1.9, ROAD.footNorth.z1, 0.155, 6));
  ctx.groundFns.push((x, z) => (z > ROAD.footNorth.z0 && z < ROAD.footNorth.z1 && (Math.abs(x - JUNCTION.x) < 3.6 || Math.abs(x - CHOWK.x) < 3.8) ? 0.155 : undefined));
  add(new THREE.Mesh(mergeGeometries(asphalt.map((g) => (g.index ? g.toNonIndexed() : g))), M.asphalt), false, true).name = 'district-roads';
  const zb = ZEBRAS.find((z) => z.id === 'z-junction'); for (let i = 0; i < 12; i++) { const z = ROAD.north.z0 + 0.4 + i * 1.9; if (z > ROAD.median.z0 - 0.3 && z < ROAD.median.z1 + 0.3) continue; white.push(rectGeo(zb.x0, z, zb.x1, z + 0.9, 0.006)); }
  for (let z = SIDE_END; z < FNZ - 3; z += 6) white.push(rectGeo(JUNCTION.x - 0.06, z, JUNCTION.x + 0.06, z + 3, 0.006));
  for (let z = CHOWK.z + CHOWK.R + 4; z < FNZ - 3; z += 6) white.push(rectGeo(CHOWK.x - 0.06, z, CHOWK.x + 0.06, z + 3, 0.006));
  white.push(rectGeo(JUNCTION.x - 3.4, JUNCTION.stopSide - 0.2, JUNCTION.x, JUNCTION.stopSide + 0.2, 0.007));
  for (const sl of [[JUNCTION.stopWB, ROAD.south.z0, ROAD.south.z1], [JUNCTION.stopEB, ROAD.north.z0, ROAD.north.z1]]) white.push(rectGeo(sl[0] - 0.2, sl[1], sl[0] + 0.2, sl[2], 0.007));
  add(new THREE.Mesh(mergeGeometries(white.map((g) => g.toNonIndexed())), std({ color: 0xeeeee6, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }))).name = 'district-markings';
  const isl = new THREE.CylinderGeometry(CHOWK.island, CHOWK.island, 0.2, 40); isl.translate(CHOWK.x, 0.1, CHOWK.z);
  add(new THREE.Mesh(isl, M.kerb), false, true);
  const grass = new THREE.CircleGeometry(CHOWK.island - 0.3, 40); grass.rotateX(-Math.PI / 2); grass.translate(CHOWK.x, 0.205, CHOWK.z); add(new THREE.Mesh(grass, M.lawnSoil));
  const monu = new THREE.Group(); monu.position.set(CHOWK.x, 0.2, CHOWK.z); group.add(monu);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 1.2, 8).translate(0, 0.6, 0), M.plaster); base.castShadow = true; monu.add(base);
  const colm = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 8, 8).translate(0, 5.2, 0), M.hala); colm.castShadow = true; monu.add(colm);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.95, 0.8, 8).translate(0, 9.6, 0), M.gold); monu.add(cap);
  const lanternMat = emissive(0xffc864, 1.2, { color: 0x5a3a10 });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0).scale(1, 1.4, 1).translate(0, 11.4, 0), lanternMat); monu.add(star);
  ctx.addArea?.('mehran-chowk', 'Mehran Chowk (fictional monument)', { x0: CHOWK.x - 20, x1: CHOWK.x + 20, z0: CHOWK.z - 20, z1: CHOWK.z + 20 });
  await ctx.yield();

  // ---------- street lights: tapered galvanised poles, arms, LED heads, light pools, shared camera-near lights
  const spots = streetLightSpots(zMid).filter((s) => !(Math.abs(s.x - JUNCTION.x) < 6 && s.arm >= 0) && !(Math.abs(s.x - CHOWK.x) < 5 && s.arm > 0));
  const poleMat = std({ color: 0x9aa0a4, roughness: 0.45, metalness: 0.7 }); poleMat.name = 'street-light-poles';
  const single = mergeGeometries([new THREE.CylinderGeometry(0.075, 0.13, 9, 8).translate(0, 4.5, 0).toNonIndexed(), new THREE.CylinderGeometry(0.22, 0.24, 0.5, 8).translate(0, 0.25, 0).toNonIndexed(),
    new THREE.CylinderGeometry(0.045, 0.05, 2.0, 6).rotateX(Math.PI / 2 - 0.12).translate(0, 8.95, 1.0).toNonIndexed()]);
  const double = mergeGeometries([new THREE.CylinderGeometry(0.09, 0.15, 10, 8).translate(0, 5, 0).toNonIndexed(), new THREE.CylinderGeometry(0.28, 0.3, 0.5, 8).translate(0, 0.25, 0).toNonIndexed(),
    new THREE.CylinderGeometry(0.05, 0.055, 2.4, 6).rotateX(Math.PI / 2 - 0.12).translate(0, 9.95, 1.2).toNonIndexed(), new THREE.CylinderGeometry(0.05, 0.055, 2.4, 6).rotateX(-(Math.PI / 2 - 0.12)).translate(0, 9.95, -1.2).toNonIndexed()]);
  const sp1 = spots.filter((s) => s.arm !== 0), sp2 = spots.filter((s) => s.arm === 0);
  const poles1 = new THREE.InstancedMesh(single, poleMat, sp1.length), poles2 = new THREE.InstancedMesh(double, poleMat, sp2.length);
  const yBase = (s) => (s.arm === 0 ? 0.2 : 0.15);
  sp1.forEach((s, i) => { o3.position.set(s.x, yBase(s), s.z); o3.rotation.set(0, s.arm > 0 ? 0 : Math.PI, 0); o3.updateMatrix(); poles1.setMatrixAt(i, o3.matrix); });
  sp2.forEach((s, i) => { o3.position.set(s.x, yBase(s), s.z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); poles2.setMatrixAt(i, o3.matrix); });
  for (const p of [poles1, poles2]) { p.castShadow = true; p.receiveShadow = true; group.add(p); } poles1.name = 'street-lights-footpath'; poles2.name = 'street-lights-median';
  const heads = []; // world positions of every LED head
  for (const s of spots) { const y = yBase(s) + (s.arm === 0 ? 10.05 : 9.05); if (s.arm === 0) { heads.push([s.x, y, s.z + 2.35], [s.x, y, s.z - 2.35]); } else heads.push([s.x, y, s.z + s.arm * 1.95]); }
  const headMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, emissive: 0xfff0d6, emissiveIntensity: 0, roughness: 0.4, metalness: 0.5 }); headMat.name = 'street-light-heads';
  const headGeo = mergeGeometries([new THREE.BoxGeometry(0.34, 0.1, 0.78).toNonIndexed(), new THREE.BoxGeometry(0.28, 0.02, 0.62).translate(0, -0.06, 0).toNonIndexed()]);
  const headIM = new THREE.InstancedMesh(headGeo, headMat, heads.length);
  heads.forEach(([x, y, z], i) => { o3.position.set(x, y, z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); headIM.setMatrixAt(i, o3.matrix); }); headIM.name = 'street-light-heads'; group.add(headIM);
  // light pools on the road and footpaths (additive, night only)
  const poolTex = (() => { const c = mkCanvas(128, 128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,226,180,0.9)'); gr.addColorStop(0.35, 'rgba(255,214,160,0.45)'); gr.addColorStop(0.7, 'rgba(255,200,140,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; })();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true }); poolMat.name = 'street-light-pools';
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, heads.length);
  heads.forEach(([x, , z], i) => { o3.position.set(x, 0.03, z + (z > ROAD.median.z1 ? -0.8 : z < ROAD.median.z0 ? 0.8 : 0)); o3.scale.set(17, 1, 12); o3.updateMatrix(); pools.setMatrixAt(i, o3.matrix); }); o3.scale.setScalar(1);
  pools.renderOrder = 2; pools.name = 'street-light-pools'; group.add(pools);
  const nLights = (ctx.tier?.maxLights || 4) >= 6 ? 4 : 2;
  const lights = []; for (let i = 0; i < nLights; i++) { const l = new THREE.PointLight(0xffe6c4, 0, 30, 1.25); l.position.set(0, -50, 0); group.add(l); lights.push(l); }
  await ctx.yield();

  // ---------- electric poles along the back of both footpaths, tangled cables, pole transformers
  const ep = []; for (let x = ROAD.x0 + 12; x <= ROAD.x1 - 8; x += 34) { ep.push([x, ROAD.footNorth.z0 + 0.35]); if (x + 17 < SITE.x0 - 4 || x + 17 > SITE.x1 + 4) ep.push([x + 17, ROAD.footSouth.z1 - 0.35]); }
  const epGeo = mergeGeometries([new THREE.CylinderGeometry(0.1, 0.16, 9.5, 6).translate(0, 4.75, 0).toNonIndexed(), new THREE.BoxGeometry(0.1, 0.1, 1.6).translate(0, 8.9, 0).toNonIndexed(), new THREE.BoxGeometry(0.1, 0.1, 1.2).translate(0, 8.2, 0).toNonIndexed()]);
  const epMesh = new THREE.InstancedMesh(epGeo, std({ color: 0x7d7a74, roughness: 0.9 }), ep.length);
  ep.forEach(([x, z], i) => { o3.position.set(x, 0.15, z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); epMesh.setMatrixAt(i, o3.matrix); }); epMesh.castShadow = true; group.add(epMesh);
  const tr = ep.filter((_, i) => i % 5 === 2);
  const trGeo = mergeGeometries([new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10).toNonIndexed(), new THREE.BoxGeometry(1.4, 0.12, 0.5).translate(0, -0.65, 0).toNonIndexed(), new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6).translate(0.25, 0.7, 0).toNonIndexed(), new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6).translate(-0.25, 0.7, 0).toNonIndexed()]);
  const trMesh = new THREE.InstancedMesh(trGeo, std({ color: 0x5f6a6e, roughness: 0.7, metalness: 0.4 }), tr.length);
  tr.forEach(([x, z], i) => { o3.position.set(x + 0.5, 6.6, z); o3.updateMatrix(); trMesh.setMatrixAt(i, o3.matrix); }); group.add(trMesh);
  const cab = [];
  const sag = (a, b, s, n = 10) => { for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - s * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; cab.push(...p(t0), ...p(t1)); } };
  const byRow = (zr) => ep.filter(([, z]) => Math.abs(z - zr) < 1).sort((a, b) => a[0] - b[0]);
  for (const [row, away] of [[byRow(ROAD.footNorth.z0 + 0.35), -1], [byRow(ROAD.footSouth.z1 - 0.35), 1]]) for (let i = 0; i < row.length - 1; i++) {
    const [ax, az] = row[i], [bx, bz] = row[i + 1]; if (bx - ax > 40) continue;
    for (let k = 0; k < 5; k++) sag([ax, 8.95 - (k % 2) * 0.7, az - 0.7 + k * 0.35], [bx, 8.95 - (k % 2) * 0.7, bz - 0.7 + k * 0.35], 0.5 + rng() * 1.1);
    if (rng() < 0.7) for (let k = 0; k < 3; k++) { const t = rng(); sag([ax + (bx - ax) * t, 8.4, az], [ax + (bx - ax) * t + (rng() - 0.5) * 3, 4.5 + rng() * 3, az + away * 1.2], 0.3); } // drops to the buildings (the tangle)
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));
  const cables = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x15161a })); cables.name = 'tangled-cables'; group.add(cables);
  await ctx.yield();

  // ---------- traffic signals (junction): heads with red/amber/green lamps per signal group
  const sigGroups = { main: [[JUNCTION.stopWB - 1, ROAD.south.z1 + 1.0, Math.PI / 2], [JUNCTION.stopEB + 1, ROAD.north.z0 - 1.0, -Math.PI / 2], [JUNCTION.stopWB - 1, ROAD.median.z0 + 0.6, Math.PI / 2], [JUNCTION.stopEB + 1, ROAD.median.z1 - 0.6, -Math.PI / 2]], side: [[JUNCTION.x + 4.2, JUNCTION.stopSide - 1, Math.PI]], ped: [[JUNCTION.zebra.x0 - 0.5, ROAD.south.z1 + 1.2, 0], [JUNCTION.zebra.x1 + 0.5, ROAD.north.z0 - 1.2, Math.PI]] };
  const sigPole = [], lamps = { main: [[], [], []], side: [[], [], []], ped: [[], [], []] };
  for (const [gname, list] of Object.entries(sigGroups)) for (const [x, z, yaw] of list) {
    sigPole.push(new THREE.CylinderGeometry(0.07, 0.09, 3.4, 8).translate(x, 1.7, z).toNonIndexed());
    const hb = new THREE.BoxGeometry(0.34, gname === 'ped' ? 0.7 : 1.0, 0.25); hb.rotateY(yaw); hb.translate(x, 3.0, z); sigPole.push(hb.toNonIndexed());
    const fwd = [Math.sin(yaw), Math.cos(yaw)]; const n = gname === 'ped' ? 2 : 3;
    for (let k = 0; k < n; k++) { const l = new THREE.CircleGeometry(0.1, 12); l.rotateY(yaw); l.translate(x + fwd[0] * 0.13, 3.32 - k * (gname === 'ped' ? 0.3 : 0.31), z + fwd[1] * 0.13); lamps[gname][gname === 'ped' ? (k === 0 ? 0 : 2) : k].push(l.toNonIndexed()); }
  }
  add(new THREE.Mesh(mergeGeometries(sigPole), std({ color: 0x23262a, roughness: 0.5, metalness: 0.4 })), true);
  const lampOff = [0x3a0808, 0x3a2a08, 0x083a14].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }));
  const lampOn = [0xff2a1a, 0xffb020, 0x20ff70].map((c) => emissive(c, 3.5));
  const sigMeshes = {};
  for (const gname of Object.keys(lamps)) sigMeshes[gname] = lamps[gname].map((arr, k) => (arr.length ? add(new THREE.Mesh(mergeGeometries(arr), lampOff[k])) : null));
  const setSignal = (gname, state) => { const m = sigMeshes[gname]; if (!m) return; const k = state === 'red' ? 0 : state === 'amber' ? 1 : 2; m.forEach((mesh, i) => { if (mesh) mesh.material = i === k ? lampOn[i] : lampOff[i]; }); };

  // ---------- bus stops, rickshaw stand, chai dhaba, hoardings
  const furn = [], furnWood = [], furnPlastic = [], tarp = [];
  const BUS = [{ x: SITE.x0 - 52, z: ROAD.footSouth.z1 - 0.75, face: -1, yaw: Math.PI }, { x: 34, z: ROAD.footNorth.z0 + 0.75, face: 1, yaw: 0 }];
  const shelter = (x, z, face) => { furn.push(new THREE.BoxGeometry(5, 0.08, 1.5).translate(x, 2.55, z).toNonIndexed()); for (const dx of [-2.3, 2.3]) furn.push(new THREE.BoxGeometry(0.08, 2.55, 0.08).translate(x + dx, 1.27, z - face * 0.6).toNonIndexed()); furn.push(new THREE.BoxGeometry(3.6, 0.06, 0.4).translate(x, 0.6, z - face * 0.45).toNonIndexed(), new THREE.BoxGeometry(4.8, 1.7, 0.04).translate(x, 1.45, z - face * 0.72).toNonIndexed()); };
  for (const b of BUS) shelter(b.x, b.z, b.face);
  add(new THREE.Mesh(mergeGeometries(furn), M.steel), true).name = 'bus-stops';
  const busSign = signTexturePlane('BUS STOP · بس اسٹاپ · بس اسٽاپ', '#12509e');
  for (const b of BUS) { const s = busSign.clone(); s.position.set(b.x + 1.5, 2.85, b.z - b.face * 0.74); s.rotation.y = b.face < 0 ? Math.PI : 0; group.add(s); }
  const rick = { x: SITE.x1 + 45, z: ROAD.footSouth.z1 - 1.2 };
  const rickSign = signTexturePlane('RICKSHAW STAND · رکشہ اسٹینڈ · رڪشا اسٽينڊ', '#1b8a3a');
  rickSign.position.set(rick.x, 2.6, ROAD.footSouth.z1 - 0.2); rickSign.rotation.y = Math.PI; group.add(rickSign);
  // chai dhaba in its open plot across the road: tarpaulin on poles, counter with the big kettle, charpais, plastic chairs
  const DZ = FNZ - 3.5; const dh = { x: DH.x, z: DZ };
  tarp.push(new THREE.BoxGeometry(DH.w - 1, 0.05, 7).rotateX(0.06).translate(DH.x, 3.1, DZ - 1).toNonIndexed());
  for (const [dx, dz] of [[-DH.w / 2 + 0.8, 2.2], [DH.w / 2 - 0.8, 2.2], [-DH.w / 2 + 0.8, -4.2], [DH.w / 2 - 0.8, -4.2]]) furnWood.push(new THREE.CylinderGeometry(0.06, 0.06, 3.1, 6).translate(DH.x + dx, 1.55, DZ + dz).toNonIndexed());
  furnWood.push(new THREE.BoxGeometry(3.4, 1.0, 0.8).translate(DH.x, 0.5, DZ - 3.2).toNonIndexed());
  for (let i = 0; i < 2; i++) { const cx = DH.x - 4 + i * 2.6; furnWood.push(new THREE.BoxGeometry(1.9, 0.08, 0.95).translate(cx, 0.45, DZ - 0.8).toNonIndexed()); for (const [dx, dz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) furnWood.push(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 5).translate(cx + dx, 0.22, DZ - 0.8 + dz).toNonIndexed()); }
  const seats = [];
  for (let i = 0; i < 6; i++) { const cx = DH.x + 1.2 + (i % 3) * 1.3, cz = DZ + (i < 3 ? 0.2 : -1.6); const yaw = i < 3 ? Math.PI : 0; const back = i < 3 ? 0.22 : -0.22; furnPlastic.push(new THREE.BoxGeometry(0.45, 0.05, 0.45).translate(cx, 0.45, cz).toNonIndexed(), new THREE.BoxGeometry(0.45, 0.45, 0.05).translate(cx, 0.7, cz + back).toNonIndexed()); for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) furnPlastic.push(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 4).translate(cx + dx, 0.22, cz + dz).toNonIndexed()); seats.push({ x: cx, z: cz, yaw }); }
  furnPlastic.push(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12).translate(DH.x + 2.5, 0.72, DZ - 0.7).toNonIndexed(), new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6).translate(DH.x + 2.5, 0.36, DZ - 0.7).toNonIndexed());
  add(new THREE.Mesh(mergeGeometries(furnWood), M.wood), true).name = 'dhaba-wood';
  add(new THREE.Mesh(mergeGeometries(furnPlastic), std({ color: 0x2a7ab8, roughness: 0.5 })), true).name = 'dhaba-chairs';
  add(new THREE.Mesh(mergeGeometries(tarp), std({ color: 0x2f6fae, roughness: 0.8, side: THREE.DoubleSide })), true).name = 'dhaba-tarp';
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.45, 12), M.steel); kettle.position.set(DH.x + 0.8, 1.22, DZ - 3.2); group.add(kettle);
  const dhabaBulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), emissive(0xffd28a, 0)); dhabaBulb.position.set(DH.x, 2.9, DZ - 1); group.add(dhabaBulb);
  const hoardMat = new THREE.MeshStandardMaterial({ map: hoardingTexture(), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 }); hoardMat.emissiveMap = hoardMat.map;
  const hoardBlocks = blocks.filter((b) => b.dir === -1 && !b.back && b.fl >= 4 && Math.abs((b.x0 + b.x1) / 2) < 140).filter((_, i) => i % 5 === 1).slice(0, 4);
  const hoardSteel = [];
  hoardBlocks.forEach((b, i) => { const hb = b.box; const g = new THREE.PlaneGeometry(10, 4); const a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, a.getX(k), (i % 2) * 0.5 + a.getY(k) * 0.5); const m = new THREE.Mesh(g, hoardMat); m.position.set((hb.x0 + hb.x1) / 2, hb.H + 3.6, hb.z1 - 2); group.add(m);
    hoardSteel.push(new THREE.BoxGeometry(10.4, 0.2, 0.2).translate(m.position.x, hb.H + 1.5, hb.z1 - 2.1).toNonIndexed()); for (const dx of [-4, 0, 4]) hoardSteel.push(new THREE.BoxGeometry(0.15, 3.6, 0.15).translate(m.position.x + dx, hb.H + 1.8, hb.z1 - 2.2).toNonIndexed()); });
  if (hoardSteel.length) add(new THREE.Mesh(mergeGeometries(hoardSteel), M.steel), true).name = 'hoarding-frames';
  // distant skyline (façade atlas, so it shows windows at night), closes the edge
  const sky = [];
  for (let i = 0; i < 80; i++) { const a = i / 80 * Math.PI * 2; const r = 300 + rng() * 60; const w = 14 + rng() * 26, h = 10 + rng() * 24; const cx = Math.cos(a) * r, cz = Math.sin(a) * r * 0.8 - 20; const tint = TINTS[Math.floor(rng() * TINTS.length)].clone().multiplyScalar(0.92);
    const fl = Math.max(2, Math.round(h / FLOOR)); const nrm = [-Math.cos(a), -Math.sin(a)]; const bays = Math.max(2, Math.round(w / 4));
    for (let f = 0; f < fl; f++) for (let k = 0; k < bays; k++) { const o = -w / 2 + (k + 0.5) * w / bays; quad(sky, cx - nrm[1] * o, f * FLOOR + FLOOR / 2, cz + nrm[0] * o, nrm[0], nrm[1], w / bays, FLOOR, tileUV(T.win[Math.floor(rng() * 16)]), tint); }
    cbox(sky, cx - nrm[0] * (w * 0.49 + 0.06), fl * FLOOR / 2, cz - nrm[1] * (w * 0.49 + 0.06), w * 0.98, fl * FLOOR, w * 0.98, tint, Math.atan2(nrm[0], nrm[1])); }
  // cbox geometry has no uv for the facade atlas region → point its uv at the plain wall tile
  const wallUV = tileUV(T.wall); for (const g of sky) if (g.attributes.uv && g.attributes.position.count === 36) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (wallUV[0] + wallUV[2]) / 2, (wallUV[1] + wallUV[3]) / 2); }
  add(new THREE.Mesh(mergeGeometries(sky), facadeMat), false, false).name = 'skyline';
  // colliders for buildings (player/NPC)
  for (const b of blocks) if (b.box) ctx.colliders.addBox(b.box.x0, b.box.z0, b.box.x1, b.box.z1, { y1: b.box.H, tag: 'district' });

  // ---------- per-frame: night glow, street lights on at dusk (photocell with hysteresis), shared lights near camera
  let stormK = 0, on = 0, lampsOn = false, pick = 0;
  const cam = ctx.camera.position; const near = heads.map((h, i) => ({ i, d: 0 }));
  ctx.addSystem('district-lights', (dt, t) => {
    const n = U.uNight.value; const wet = U.uWet.value;
    facadeMat.emissiveIntensity = n * 1.15; signMat.emissiveIntensity = n * 0.6; hoardMat.emissiveIntensity = n * 0.5;
    const W = ctx.services.weather?.get?.(); const storm = W?.id === 'stormy' ? 1 : 0; stormK += (storm - stormK) * Math.min(1, dt);
    const dark = Math.max(n, wet * (W?.rain > 0.5 ? 0.45 : 0));
    if (!lampsOn && dark > 0.32) lampsOn = true; else if (lampsOn && dark < 0.24) lampsOn = false;
    on += ((lampsOn ? 1 : 0) - on) * Math.min(1, dt * 0.8);
    const fl = stormK > 0.05 && !ctx.settings.photoSafe ? 1 - stormK * 0.15 * (0.5 + 0.5 * Math.sin(t * 2.3)) : 1;
    headMat.emissiveIntensity = on * 3.2 * fl; poolMat.opacity = on * 0.55 * (0.6 + 0.4 * n);
    lanternMat.emissiveIntensity = 0.4 + n * 3; dhabaBulb.material.emissiveIntensity = n * 4;
    // shared point lights: the nearest heads to the camera (re-picked 4x per second)
    pick -= dt;
    if (pick < 0) { pick = 0.25; for (const e of near) { const h = heads[e.i]; e.d = (h[0] - cam.x) ** 2 + (h[2] - cam.z) ** 2; } near.sort((a, b) => a.d - b.d); lights.forEach((l, k) => { const h = heads[near[k].i]; l.position.set(h[0], h[1] - 0.35, h[2]); }); }
    // gentle fill only (the decal pools carry the look); fade with distance so a light re-picked to another pole is
    // already dim when it moves -- no white discs, no popping while driving or walking
    for (const l of lights) { const d = Math.hypot(l.position.x - cam.x, l.position.z - cam.z); l.intensity = on * 24 * fl * (1 - THREE.MathUtils.smoothstep(d, 10, 30)); }
    // size culling: railings and signboards off beyond ~170 m
    for (const d of detail) { const bx = Math.max(d.box.min.x - cam.x, 0, cam.x - d.box.max.x), bz = Math.max(d.box.min.z - cam.z, 0, cam.z - d.box.max.z); d.mesh.visible = bx * bx + bz * bz < 170 * 170; }
  }, { hz: 15 });
  return { group, blocks, setSignal, dhaba: { x: dh.x, z: dh.z, seats }, busStops: BUS.map((b) => ({ x: b.x, z: b.z + b.face * 0.2, yaw: b.yaw })), rickshawStand: rick, streetLights: { heads, spots, lights } };
}

function signTexturePlane(text, bg) {
  const c = mkCanvas(1024, 128), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = `700 52px ${FONTS.naskh}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 66, 990);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.4), new THREE.MeshStandardMaterial({ map: canvasTexture(c), roughness: 0.5, side: THREE.DoubleSide })); return m;
}
