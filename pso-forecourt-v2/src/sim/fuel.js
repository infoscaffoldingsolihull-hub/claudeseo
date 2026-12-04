// FUEL DATA (pure). Prices are SIMULATED (illustrative, PKR per litre); the real
// price is set fortnightly by the Government of Pakistan / OGRA.
import PRICE_DATA from '../data/prices.json' with { type: 'json' };
export const PRICES = Object.fromEntries(PRICE_DATA.grades.map((g) => [g.id, g.price]));
export const GRADE_INFO = Object.fromEntries(PRICE_DATA.grades.map((g) => [g.id, g]));
export const PRICE_NOTE = 'SIMULATED prices, illustrative only';
// Density acceptance bands at 15 °C (kg/m³), simplified from Pakistani motor-fuel specs.
export const DENSITY_BAND = { premier: [720, 775], hioctane: [720, 775], diesel: [820, 870] };
const ALPHA = { premier: 0.95, hioctane: 0.95, diesel: 0.7 }; // kg/m³ per °C (approx. thermal expansion)
/** Hydrometer check: observed density at tempC corrected to 15 °C, judged against the band. */
export function densityCheck(grade, observed, tempC) {
  const rho15 = Math.round((observed + ALPHA[grade] * (tempC - 15)) * 10) / 10;
  const [lo, hi] = DENSITY_BAND[grade];
  return { grade, observed, tempC, rho15, lo, hi, pass: rho15 >= lo && rho15 <= hi };
}
/** A plausible SIMULATED sample reading for the demo (seeded). */
export function sampleReading(grade, tempC, rng) {
  const mid = { premier: 742, hioctane: 748, diesel: 838 }[grade];
  return Math.round((mid + (rng() - 0.5) * 8 - ALPHA[grade] * (tempC - 15)) * 10) / 10;
}
/** Fuelink loyalty points: 1 point per PKR 100 (SIMULATED rule). */
export const loyaltyPoints = (amount) => Math.floor(amount / 100);
