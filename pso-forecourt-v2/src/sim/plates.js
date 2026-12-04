// Invented Sindh-style number plates (never a real plate). Pure.
// Format: three letters (first never matches a real Sindh series prefix list we avoid) + '-' + 3 digits, plus model year.
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export function makePlate(rng, kind = 'car') {
  const L = () => LETTERS[Math.floor(rng() * LETTERS.length)];
  const n = String(100 + Math.floor(rng() * 900));
  const year = 2016 + Math.floor(rng() * 10);
  // Q-prefix marks every plate as fictional for this simulation (no real Sindh series starts with Q).
  return { text: `Q${L()}${L()}-${n}`, year, kind };
}
export const isInventedPlate = (t) => /^Q[A-Z]{2}-\d{3}$/.test(t);
