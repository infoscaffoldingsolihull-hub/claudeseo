// KIOSK / APP MENU (pure data + pricing). No THREE, no DOM.
// Prices are INDICATIVE PKR for a student concept (not PSO's real price list).
// Categories follow WS8.2; the ranking of the range follows capstone §4.12
// (Grab & Go 29 %, hot food 23 %, emergency car care 18 %, PSO own brand 16 %,
// motorcycle essentials 5 %).
export const PRICE_LABEL = 'Indicative PKR prices · SIMULATED';

export const CATEGORIES = [
  { id: 'hot', en: 'Hot Beverages', ur: 'گرم مشروبات', colour: '#b5542a' },
  { id: 'cold', en: 'Cold Drinks', ur: 'ٹھنڈے مشروبات', colour: '#1f8fc4' },
  { id: 'bites', en: 'Fresh Bites', ur: 'تازہ کھانا', colour: '#d9822b' },
  { id: 'grab', en: 'Grab & Go', ur: 'گریب اینڈ گو', colour: '#00A651' },
  { id: 'snacks', en: 'Snacks', ur: 'اسنیکس', colour: '#c9a400' },
  { id: 'carcare', en: 'Car Care', ur: 'گاڑی کی دیکھ بھال', colour: '#12509E' },
  { id: 'moto', en: 'Motorcycle Essentials', ur: 'موٹر سائیکل ضروریات', colour: '#6a4fb3' },
  { id: 'lubes', en: 'PSO Lubricants', ur: 'پی ایس او لبریکنٹس', colour: '#0b6b3a' },
];

// custom: which customisation groups apply. icon: key for the procedural illustration.
// prep: seconds of simulated kitchen / picking time.
export const ITEMS = [
  // hot
  { id: 'karak', cat: 'hot', en: 'VIBE Karak Chai', ur: 'وائب کڑک چائے', price: 180, prep: 90, icon: 'chai', custom: ['sugar', 'strength', 'size'], desc: 'Slow-brewed karak with cardamom.' },
  { id: 'doodhpati', cat: 'hot', en: 'Doodh Patti', ur: 'دودھ پتی', price: 160, prep: 80, icon: 'chai', custom: ['sugar', 'strength', 'size'], desc: 'Tea leaves simmered in full milk.' },
  { id: 'cappuccino', cat: 'hot', en: 'VIBE Cappuccino', ur: 'کیپوچینو', price: 420, prep: 110, icon: 'coffee', custom: ['sugar', 'size'], desc: 'Double shot, steamed milk.' },
  { id: 'kahwa', cat: 'hot', en: 'Green Kahwa', ur: 'سبز قہوہ', price: 150, prep: 70, icon: 'kahwa', custom: ['sugar', 'size'], desc: 'Green tea with cardamom and lemon.' },
  // cold
  { id: 'water', cat: 'cold', en: 'Mineral Water 500 ml', ur: 'منرل واٹر', price: 70, prep: 25, icon: 'water', custom: [], desc: 'Chilled.' },
  { id: 'lassi', cat: 'cold', en: 'Sweet Lassi', ur: 'میٹھی لسی', price: 220, prep: 60, icon: 'lassi', custom: ['sugar', 'size'], desc: 'Fresh yoghurt lassi.' },
  { id: 'icedcoffee', cat: 'cold', en: 'VIBE Iced Coffee', ur: 'آئسڈ کافی', price: 450, prep: 100, icon: 'iced', custom: ['sugar', 'size'], desc: 'Cold brew over ice.' },
  { id: 'lemonade', cat: 'cold', en: 'Mint Lemonade', ur: 'پودینہ لیمونیڈ', price: 260, prep: 60, icon: 'lemon', custom: ['sugar', 'size'], desc: 'Fresh mint and lime.' },
  // fresh bites (hot food, all-electric kitchen)
  { id: 'samosa', cat: 'bites', en: 'Aloo Samosa (2)', ur: 'آلو سموسہ', price: 120, prep: 70, icon: 'samosa', custom: ['spice'], desc: 'Baked fresh, served with chutney.' },
  { id: 'parathaRoll', cat: 'bites', en: 'Chicken Paratha Roll', ur: 'چکن پراٹھا رول', price: 390, prep: 150, icon: 'roll', custom: ['spice'], desc: 'Tikka chicken, onion, mint chutney.' },
  { id: 'clubSandwich', cat: 'bites', en: 'Club Sandwich', ur: 'کلب سینڈوچ', price: 450, prep: 140, icon: 'sandwich', custom: ['spice'], desc: 'Triple-decker, fries on the side.' },
  { id: 'bunKabab', cat: 'bites', en: 'Hyderabadi Bun Kabab', ur: 'بن کباب', price: 260, prep: 120, icon: 'burger', custom: ['spice'], desc: 'Shami kabab, egg, chutney.' },
  // grab & go
  { id: 'wrapBox', cat: 'grab', en: 'Grab & Go Wrap Box', ur: 'ریپ باکس', price: 520, prep: 45, icon: 'box', custom: [], desc: 'Ready-packed wrap, juice and fruit.' },
  { id: 'fruitCup', cat: 'grab', en: 'Fresh Fruit Cup', ur: 'فروٹ کپ', price: 240, prep: 30, icon: 'fruit', custom: [], desc: 'Seasonal fruit, cut today.' },
  { id: 'travelPack', cat: 'grab', en: 'Highway Travel Pack', ur: 'سفری پیک', price: 680, prep: 40, icon: 'bag', custom: [], desc: 'Water, snacks, wipes and mints.' },
  { id: 'dates', cat: 'grab', en: 'Dates & Nuts Pouch', ur: 'کھجور اور میوہ', price: 350, prep: 25, icon: 'dates', custom: [], desc: 'Sindhi dates with almonds.' },
  // snacks
  { id: 'chips', cat: 'snacks', en: 'Masala Crisps', ur: 'مصالحہ چپس', price: 90, prep: 20, icon: 'chips', custom: [], desc: 'Family-size bag.' },
  { id: 'biscuits', cat: 'snacks', en: 'Tea Biscuits', ur: 'بسکٹ', price: 80, prep: 20, icon: 'biscuit', custom: [], desc: 'Perfect with chai.' },
  { id: 'chocolate', cat: 'snacks', en: 'Chocolate Bar', ur: 'چاکلیٹ', price: 150, prep: 20, icon: 'choc', custom: [], desc: 'Milk chocolate.' },
  { id: 'nimko', cat: 'snacks', en: 'Hyderabadi Nimko', ur: 'حیدرآبادی نمکو', price: 140, prep: 20, icon: 'nimko', custom: ['spice'], desc: 'Local mix, mild or hot.' },
  // car care (emergency car care 18 %)
  { id: 'washer', cat: 'carcare', en: 'Screen Wash 2 L', ur: 'اسکرین واش', price: 450, prep: 40, icon: 'bottle', custom: [], desc: 'Bug-and-dust formula.' },
  { id: 'microfibre', cat: 'carcare', en: 'Microfibre Cloth (2)', ur: 'مائیکرو فائبر کپڑا', price: 380, prep: 30, icon: 'cloth', custom: [], desc: 'Lint-free, washable.' },
  { id: 'tyreCheck', cat: 'carcare', en: 'Tyre Pressure Check', ur: 'ٹائر پریشر چیک', price: 0, prep: 30, icon: 'tyre', custom: [], desc: 'Complimentary, at your bay.' },
  { id: 'jumpStart', cat: 'carcare', en: 'Battery Test & Jump-start', ur: 'بیٹری ٹیسٹ', price: 500, prep: 120, icon: 'battery', custom: [], desc: 'AutoCare technician comes to you.' },
  // motorcycle essentials (5 %; motorcycles are 25 % of respondents)
  { id: 'visor', cat: 'moto', en: 'Helmet Visor Clean', ur: 'ہیلمٹ وائزر صفائی', price: 0, prep: 40, icon: 'helmet', custom: [], desc: 'Complimentary at Helmet Care.' },
  { id: 'chainLube', cat: 'moto', en: 'Chain Lube Spray', ur: 'چین لیوب', price: 550, prep: 30, icon: 'spray', custom: [], desc: 'For road dust and rain.' },
  { id: 'poncho', cat: 'moto', en: 'Rain Poncho', ur: 'برساتی', price: 600, prep: 30, icon: 'poncho', custom: ['size'], desc: 'Fits over a helmet.' },
  { id: 'gloves', cat: 'moto', en: 'Riding Gloves', ur: 'دستانے', price: 900, prep: 30, icon: 'gloves', custom: ['size'], desc: 'Breathable, reflective piping.' },
  // PSO lubricants (own brand 16 %; lubricant gap: 57 % use a competitor's oil)
  { id: 'carient', cat: 'lubes', en: 'Carient Engine Oil 4 L', ur: 'کیریئنٹ انجن آئل', price: 6400, prep: 45, icon: 'oil', custom: [], desc: 'PSO passenger-car engine oil.' },
  { id: 'blaze', cat: 'lubes', en: 'Blaze 4T Motorcycle Oil 1 L', ur: 'بلیز فور ٹی', price: 1450, prep: 30, icon: 'oilSmall', custom: [], desc: 'PSO four-stroke motorcycle oil.' },
  { id: 'deo', cat: 'lubes', en: 'DEO Diesel Engine Oil 4 L', ur: 'ڈی ای او انجن آئل', price: 6900, prep: 45, icon: 'oil', custom: [], desc: 'PSO diesel engine oil.' },
  { id: 'oilChange', cat: 'lubes', en: 'On-the-spot Oil Change (Carient)', ur: 'فوری آئل چینج', price: 7400, prep: 600, icon: 'wrench', custom: [], desc: 'At AutoCare, while you wait (Rec. g).' },
];

/** Combo deals (WS8.2): fuel + snack, fuel + Carient. `fuel` is a Fast Lane prepay amount. */
export const COMBOS = [
  { id: 'comboChai', en: 'Fuel + Chai & Samosa', ur: 'فیول + چائے سموسہ', fuel: 3000, grade: 'premier', items: ['karak', 'samosa'], save: 60, icon: 'chai', desc: 'PKR 3,000 Premier prepay with a karak chai and samosas.' },
  { id: 'comboGrab', en: 'Fuel + Grab & Go Box', ur: 'فیول + ریپ باکس', fuel: 5000, grade: 'premier', items: ['wrapBox'], save: 80, icon: 'box', desc: 'PKR 5,000 Premier prepay with a wrap box.' },
  { id: 'comboCarient', en: 'Fuel + Carient Bundle', ur: 'فیول + کیریئنٹ', fuel: 5000, grade: 'premier', items: ['carient'], save: 640, icon: 'oil', desc: 'Fill PKR 5,000 and get 10 % off Carient 4 L (Rec. b, g).' },
];

export const OPTIONS = {
  sugar: { en: 'Sugar', ur: 'چینی', values: [['none', 'None', 'بغیر'], ['less', 'Less', 'کم'], ['normal', 'Normal', 'نارمل'], ['extra', 'Extra', 'زیادہ']], def: 'normal' },
  strength: { en: 'Strength', ur: 'پتی', values: [['light', 'Light', 'ہلکی'], ['regular', 'Regular', 'درمیانی'], ['strong', 'Strong', 'تیز']], def: 'regular' },
  spice: { en: 'Spice', ur: 'مرچ', values: [['mild', 'Mild', 'ہلکی'], ['medium', 'Medium', 'درمیانی'], ['hot', 'Hot', 'تیز']], def: 'medium' },
  size: { en: 'Size', ur: 'سائز', values: [['S', 'Small', 'چھوٹا'], ['M', 'Medium', 'درمیانہ'], ['L', 'Large', 'بڑا']], def: 'M' },
};
const SIZE_DELTA = { S: -0.15, M: 0, L: 0.3 };

export const itemById = (id) => ITEMS.find((i) => i.id === id);
export const comboById = (id) => COMBOS.find((c) => c.id === id);
export const itemsIn = (cat) => ITEMS.filter((i) => i.cat === cat);
export const defaultOpts = (item) => Object.fromEntries((item.custom || []).map((k) => [k, OPTIONS[k].def]));

/** Unit price of an item with options (size changes price, rounded to PKR 10). */
export function unitPrice(item, opts = {}) {
  if (!item.price) return 0;
  const d = item.custom?.includes('size') ? SIZE_DELTA[opts.size || 'M'] || 0 : 0;
  return Math.round(item.price * (1 + d) / 10) * 10;
}
export function comboPrice(c) {
  const sum = c.items.reduce((s, id) => s + itemById(id).price, 0);
  return c.fuel + sum - c.save;
}
/** One-line description of chosen options, e.g. "Less sugar · Strong · Large". */
export function optsLabel(item, opts = {}, lang = 'en') {
  return (item.custom || []).map((k) => {
    const v = OPTIONS[k].values.find((x) => x[0] === (opts[k] ?? OPTIONS[k].def));
    return lang === 'ur' ? `${OPTIONS[k].ur}: ${v[2]}` : `${v[1]} ${k === 'size' ? '' : OPTIONS[k].en.toLowerCase()}`.trim();
  }).join(' · ');
}

/** Cart: [{ kind:'item'|'combo', id, opts, qty }]. Returns { lines, total, prep }. */
export function priceCart(cart) {
  const lines = [];
  for (const l of cart) {
    if (l.kind === 'combo') {
      const c = comboById(l.id); if (!c) continue;
      lines.push({ ...l, name: c.en, unit: comboPrice(c), total: comboPrice(c) * l.qty, prep: Math.max(...c.items.map((i) => itemById(i).prep)), fuel: c.fuel * l.qty, grade: c.grade, save: c.save * l.qty });
    } else {
      const it = itemById(l.id); if (!it) continue;
      const u = unitPrice(it, l.opts);
      lines.push({ ...l, name: it.en, unit: u, total: u * l.qty, prep: it.prep, label: optsLabel(it, l.opts) });
    }
  }
  return { lines, total: lines.reduce((s, l) => s + l.total, 0), prep: lines.length ? Math.max(...lines.map((l) => l.prep)) : 0, fuel: lines.reduce((s, l) => s + (l.fuel || 0), 0) };
}
/** Convert a cart to order-pipeline items [{ name, price, prep, qty }]. */
export function toOrderItems(cart) {
  return priceCart(cart).lines.map((l) => ({ name: l.label ? `${l.name} (${l.label})` : l.name, price: l.unit, prep: l.prep, qty: l.qty, id: l.id, kind: l.kind, fuel: l.fuel || 0 }));
}
export function addToCart(cart, line) {
  const key = (l) => `${l.kind || 'item'}:${l.id}:${JSON.stringify(l.opts || {})}`;
  const k = key(line); const found = cart.find((l) => key(l) === k);
  if (found) found.qty = Math.min(9, found.qty + (line.qty || 1)); else cart.push({ kind: 'item', opts: {}, qty: 1, ...line });
  return cart;
}
export const fmtPKR = (n) => `PKR ${Math.round(n).toLocaleString('en-US')}`;

/** Integrity check used by tests: every item has a valid category, price, prep, icon and options. */
export function validateMenu() {
  const errs = [];
  const ids = new Set();
  for (const i of ITEMS) {
    if (ids.has(i.id)) errs.push(`dup ${i.id}`); ids.add(i.id);
    if (!CATEGORIES.find((c) => c.id === i.cat)) errs.push(`cat ${i.id}`);
    if (!(i.price >= 0) || i.price % 10) errs.push(`price ${i.id}`);
    if (!(i.prep > 0)) errs.push(`prep ${i.id}`);
    if (!i.icon || !i.en || !i.ur) errs.push(`labels ${i.id}`);
    for (const k of i.custom || []) if (!OPTIONS[k]) errs.push(`opt ${i.id}.${k}`);
  }
  for (const c of CATEGORIES) if (itemsIn(c.id).length < 3) errs.push(`thin ${c.id}`);
  for (const c of COMBOS) { for (const i of c.items) if (!itemById(i)) errs.push(`combo ${c.id}`); if (comboPrice(c) <= c.fuel) errs.push(`comboPrice ${c.id}`); }
  return errs;
}
