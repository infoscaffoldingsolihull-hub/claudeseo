// KPI MODEL (pure, SIMULATED). Demonstrates the *mechanism* of each feature, not a forecast.
// Assumptions (also in docs/SIM_MODELS.md):
//  - 60 vehicles/hour at a busy urban flagship at golden hour; fuel-only median dwell 200 s (report §1.2).
//  - Store/café attach rate without in-car ordering = 1 − 43 % "rarely/never visit" share of visits ≈ 0.20 per visit;
//    car-window delivery converts part of the 37 % who don't want to leave the vehicle (assumed 25 % uptake).
//  - QR offers lift lubricant bundle uptake (assumed +6 points) and add 10 s to dwell when used.
//  - Fast Lane (prepaid) cuts median dwell for its users by 45 s; assumed 22 % share (survey wish 21.9 %).
export const FEATURES = ['carWindow', 'qrOffers', 'fastLane'];
export function kpis(on = { carWindow: true, qrOffers: true, fastLane: true }, t = 0, live = {}) {
  const wob = (k, a) => 1 + a * Math.sin(t * 0.07 + k * 1.7) * Math.sin(t * 0.031 + k); // slow, calm drift
  const vph = Math.round((live.vph ?? 60) * wob(1, 0.06));
  const baseAttach = 0.2;
  const attach = baseAttach + (on.carWindow ? 0.43 * 0.37 * 0.25 : 0) + (on.qrOffers ? 0.02 : 0);
  const fastShare = on.fastLane ? 0.22 : 0;
  const dwell = Math.round(200 * (1 - fastShare) + (200 - 45) * fastShare + (on.qrOffers ? 4 : 0) + (on.carWindow ? 6 : 0));
  const orders = Math.round(vph * attach * wob(2, 0.08));
  const windowShare = on.carWindow ? 0.35 : 0;
  return {
    vph: { v: vph, unit: 'veh/h', label: 'Vehicles per hour', note: 'Arrival model, golden hour (SIMULATED)' },
    dwell: { v: live.dwell ?? dwell, unit: 's', label: 'Median forecourt dwell', note: 'Fuel-only median tuned to ~200 s (§1.2); Fast Lane −45 s for its users' },
    attach: { v: Math.round(attach * 100), unit: '%', label: 'Store + café attach rate', note: 'Base 20 % of visits; car-window delivery converts some of the 37 % who stay in the car' },
    orders: { v: live.orders ?? orders, unit: '/h', label: 'Orders per hour', note: 'All channels: kiosk, app, drive-thru, counter' },
    window: { v: Math.round(orders * windowShare), unit: '/h', label: 'Car-window deliveries', note: on.carWindow ? '35 % of orders delivered to the car' : 'Feature off' },
    fast: { v: Math.round(fastShare * 100), unit: '%', label: 'Fast Lane share', note: on.fastLane ? 'Prepaid / Fuelink users' : 'Feature off' },
    bundle: { v: on.qrOffers ? 14 : 8, unit: '%', label: 'Fuel + PSO oil bundle uptake', note: 'QR offer at the pump adds ~6 points (assumption)' },
    queue: { v: Math.max(0, Math.round((vph / 60) * 1.2 - (on.fastLane ? 0.4 : 0))), unit: 'cars', label: 'Average queue per island', note: 'Little’s-law estimate' },
    shaheen: { v: Math.round(48 * wob(3, 0.1)), unit: '%', label: 'Shaheen island utilisation', note: 'Share of time a Shaheen point is in use' },
    ev: { v: Math.round(31 * wob(4, 0.12)), unit: '%', label: 'EV charger utilisation', note: 'Share of time a charger is in use' },
    washroom: { v: (4.5 + 0.1 * Math.sin(t * 0.01)).toFixed(1), unit: '/5', label: 'Washroom rating today', note: 'QR feedback average' },
    complaints: { v: live.complaints ?? 1, unit: 'open', label: 'Open complaints', note: 'Published response clock: 24 h' },
    water: { v: Math.round(140 + t * 0.02) % 900, unit: 'L', label: 'Wash water reused today', note: 'Recycling loop, 80 % reuse assumption' },
    solar: { v: (live.solarKwh ?? 0).toFixed ? (live.solarKwh ?? 0).toFixed(1) : live.solarKwh, unit: 'kWh', label: 'Solar today', note: 'Canopy + carport PV' },
  };
}
