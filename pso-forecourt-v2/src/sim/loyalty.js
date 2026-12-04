// LOYALTY WALLET + PERSONALISED OFFERS (pure). All values are SIMULATED for the
// concept; the offer logic follows capstone §4.3/4.11/4.12 (QR discounts 35.4 %,
// lubricant gap 57 %, PSO-lube use 50 % trust-driven vs 34 % location-driven,
// p = .280, not significant).
export const EARN = { fuelPer100: 1, shopPer100: 2 }; // points per PKR 100 (SIMULATED rule)
export const TIERS = [
  { id: 'blue', name: 'PSO Blue', min: 0 },
  { id: 'green', name: 'PSO Green', min: 1000 },
  { id: 'gold', name: 'PSO Gold', min: 3000 },
];
export const POINT_VALUE_PKR = 0.5; // 1 point = PKR 0.50 when redeemed (SIMULATED)

export const OFFERS = [
  { id: 'carient', title: 'Fuel + Carient bundle', body: '10 % off Carient 4 L with any fill of PKR 5,000 or more, plus a free oil-level check at your bay.', why: '57 % of respondents buy another brand of engine oil (capstone §4.3).', kind: 'bundle', value: 640, target: 'nonPsoOil' },
  { id: 'chai', title: 'Karak chai PKR 50 off', body: 'Scan at the pump, chai delivered to your window.', why: 'QR discounts at the pump were the most wanted digital feature, 35.4 % (§4.12).', kind: 'discount', value: 50, target: 'all' },
  { id: 'raast', title: '2 % Raast cashback', body: 'Pay with Raast QR today and get 2 % back as points (max PKR 150).', why: 'Raast QR is live at 102 PSO outlets (§1.6).', kind: 'cashback', value: 150, target: 'all' },
];

export function createLoyalty({ points = 1240, now = () => 0, emit = () => {} } = {}) {
  const w = {
    points, history: [], redeemed: [],
    tier() { let t = TIERS[0]; for (const x of TIERS) if (w.points >= x.min) t = x; return t; },
    nextTier() { return TIERS.find((x) => x.min > w.points) || null; },
    earnFuel(amount, ref = '') { const p = Math.floor(Math.max(0, amount) / 100) * EARN.fuelPer100; w.points += p; w.history.push({ t: now(), kind: 'fuel', amount, points: p, ref }); emit('loyalty:earn', { points: p }); return p; },
    earnShop(amount, ref = '') { const p = Math.floor(Math.max(0, amount) / 100) * EARN.shopPer100; w.points += p; w.history.push({ t: now(), kind: 'shop', amount, points: p, ref }); return p; },
    /** Spend points; returns PKR value or 0 when the balance is too low. */
    spend(p) { p = Math.floor(p); if (p <= 0 || p > w.points) return 0; w.points -= p; w.history.push({ t: now(), kind: 'redeem', points: -p }); return p * POINT_VALUE_PKR; },
    /** Personalised offers: the Carient bundle only for profiles that do not use PSO oil. */
    offersFor(profile = {}) {
      return OFFERS.filter((o) => o.target === 'all' || (o.target === 'nonPsoOil' && profile.psoOil === false))
        .filter((o) => !w.redeemed.some((r) => r.id === o.id));
    },
    /** Pick the single best offer for a QR scan at a given panel (rotates by panel). */
    offerForScan(profile = {}, panelIndex = 0) {
      const list = w.offersFor(profile);
      if (!list.length) return null;
      if (profile.psoOil === false && list[0].id === 'carient') return list[0];
      return list[panelIndex % list.length];
    },
    redeem(offerId, where = '') {
      const o = OFFERS.find((x) => x.id === offerId); if (!o || w.redeemed.some((r) => r.id === offerId)) return null;
      const r = { id: o.id, title: o.title, value: o.value, kind: o.kind, t: now(), where, code: `QR-${o.id.toUpperCase()}-${(w.redeemed.length + 101)}` };
      w.redeemed.push(r); emit('offer:redeemed', r); return r;
    },
  };
  return w;
}
