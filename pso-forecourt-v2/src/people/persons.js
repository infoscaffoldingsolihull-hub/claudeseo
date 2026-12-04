// PERSON GENERATOR — parametric looks for Hyderabad crowds plus 24 named hero presets.
// randomPerson(rng, {role}) -> createHumanoid opts. Roles: 'customer' (default), 'driver', 'rider', 'pedestrian',
// 'shopper', 'child', 'elder', 'student', 'office', 'guard', 'runner', 'family'.
import { createHumanoid, SKINS, HAIR_COLS } from './humanoid.js';

const KAMEEZ_M = [0xf2f0ea, 0xd9d2c3, 0x9fb4c8, 0x6b7f99, 0x8a9a7a, 0xc9b28f, 0x3d4a5c, 0x5c4033, 0xb8c4cc, 0x2f3b2f, 0x7c8b8f, 0xe8e2d0];
const KAMEEZ_F = [0xc2185b, 0x00897b, 0xf9a825, 0x6a1b9a, 0x1565c0, 0xe57373, 0x2e7d32, 0xff8a65, 0x8e24aa, 0x26a69a, 0xf06292, 0x5c6bc0, 0xffcc80];
const WAIST = [0x1f2a3a, 0x3a2a1f, 0x2b2b2b, 0x4a3b2a, 0x203a2c];
const POLO = [0x1565c0, 0xb71c1c, 0x2e7d32, 0x37474f, 0xf5f5f5, 0x6d4c41, 0x283593, 0x00838f];
const HIJAB = [0x1a1a1a, 0x5d4037, 0x283593, 0x6a1b9a, 0xf5f5f5, 0x00695c, 0xad1457, 0x8d6e63];
const pick = (rng, a) => a[Math.floor(rng() * a.length)];

export function randomPerson(rng, { role = 'customer', gender } = {}) {
  const r = rng;
  const age = role === 'child' ? 'child' : role === 'elder' ? 'elder' : role === 'student' ? 'teen' : 'adult';
  const g = gender || (role === 'guard' || role === 'rider' && r() < 0.9 ? 'm' : r() < (role === 'shopper' ? 0.5 : 0.38) ? 'f' : 'm');
  const o = { rng, gender: g, age, skin: pick(r, SKINS) };
  if (role === 'guard') return { ...o, style: 'guard', outfit: { top: 0x3b4a3a, bottom: 0x2f3a2c, accent: 0xe0c060 }, cap: 0x2f3a2c, beard: r() < 0.6 ? 'trim' : 'moustache', shoes: 0x111111, uniform: true };
  if (role === 'runner') return { ...o, gender: g, style: 'jeans', sleeves: 'short', outfit: { top: 0x0e0e10, bottom: 0x2b2b30, accent: 0x00a651 }, cap: 0x0e0e10, hijab: g === 'f' ? 0x0e0e10 : null, uniform: true };
  if (role === 'student') {
    const f = g === 'f';
    return { ...o, style: f ? 'kameezW' : 'office', outfit: { top: f ? 0xf4f4f4 : 0xf4f4f4, bottom: f ? 0xf4f4f4 : 0x1d2b4a, accent: 0x1d2b4a }, dupatta: f ? 0x1d2b4a : null, hijab: f && r() < 0.4 ? 0xf4f4f4 : null, shoes: 0x111111 };
  }
  if (g === 'f') {
    const abaya = r() < 0.18 && age !== 'child';
    const hijab = abaya || r() < 0.42 ? pick(r, HIJAB) : null;
    const top = pick(r, KAMEEZ_F);
    return { ...o, style: abaya ? 'abaya' : r() < 0.12 && age !== 'elder' ? 'jeans' : 'kameezW', outfit: { top, bottom: r() < 0.5 ? 0xf2efe6 : top, accent: pick(r, KAMEEZ_F) },
      hijab, dupatta: !hijab && age !== 'child' && r() < 0.8 ? pick(r, KAMEEZ_F) : null, glasses: r() < 0.12, hair: { style: hijab ? 'covered' : pick(r, ['long', 'bun', 'ponytail', 'long']), color: pick(r, HAIR_COLS.slice(0, 5)) } };
  }
  const style = age === 'child' ? pick(r, ['shalwar', 'jeans']) : r() < 0.62 ? 'shalwar' : r() < 0.5 ? 'jeans' : r() < 0.5 ? 'polo' : 'office';
  const top = style === 'shalwar' ? pick(r, KAMEEZ_M) : style === 'office' ? pick(r, [0xffffff, 0xcfe0f0, 0xe8e0f0]) : pick(r, POLO);
  return {
    ...o, style: style === 'polo' ? 'jeans' : style, sleeves: style === 'polo' ? 'short' : 'long',
    outfit: { top, bottom: style === 'shalwar' ? top : style === 'office' ? 0x2a2f38 : 0x2d3f66, accent: 0xffffff },
    waistcoat: style === 'shalwar' && r() < 0.28 ? pick(r, WAIST) : null,
    ajrak: style === 'shalwar' && r() < 0.12, topi: style === 'shalwar' && r() < 0.14 && age !== 'child',
    beard: age === 'child' ? 'none' : pick(r, ['none', 'none', 'stubble', 'trim', 'full', 'moustache']), glasses: r() < 0.15,
    hair: { style: age === 'elder' ? pick(r, ['bald', 'short']) : pick(r, ['short', 'side', 'crop', 'short']) },
    belly: age === 'child' ? 0 : r() * 0.7, helmet: role === 'rider' && r() < 0.55,
  };
}

/** 24 distinct named hero presets (invented people). */
export const HEROES = [
  { id: 'aslam', name: 'Aslam (chai dhaba owner)', gender: 'm', age: 'elder', style: 'shalwar', outfit: { top: 0xe8e2d0 }, waistcoat: 0x3a2a1f, topi: true, beard: 'full', hair: { style: 'short', color: 0xbdbdbd }, belly: 0.7 },
  { id: 'saima', name: 'Saima (teacher)', gender: 'f', style: 'kameezW', outfit: { top: 0x00897b, bottom: 0xf2efe6, accent: 0xf9a825 }, dupatta: 0xf9a825, glasses: true, hair: { style: 'bun' } },
  { id: 'bilal', name: 'Bilal (university student)', gender: 'm', age: 'teen', style: 'jeans', sleeves: 'short', outfit: { top: 0x283593, bottom: 0x2d3f66 }, hair: { style: 'side' } },
  { id: 'nazia', name: 'Nazia (doctor)', gender: 'f', style: 'kameezW', outfit: { top: 0xf5f5f5, bottom: 0xf5f5f5, accent: 0x1565c0 }, hijab: 0x283593 },
  { id: 'imran', name: 'Imran (rickshaw driver)', gender: 'm', style: 'shalwar', outfit: { top: 0x7c8b8f }, beard: 'trim', ajrak: true, hair: { style: 'short' } },
  { id: 'fatima', name: 'Fatima (grandmother)', gender: 'f', age: 'elder', style: 'kameezW', outfit: { top: 0xf2efe6, accent: 0x8d6e63 }, dupatta: 0xf5f5f5, hair: { style: 'bun', color: 0xd0d0d0 } },
  { id: 'kashif', name: 'Kashif (banker)', gender: 'm', style: 'office', outfit: { top: 0xcfe0f0, bottom: 0x22262e }, glasses: true, hair: { style: 'side' }, beard: 'stubble' },
  { id: 'rubina', name: 'Rubina (shopkeeper)', gender: 'f', style: 'abaya', hijab: 0x1a1a1a },
  { id: 'hamza', name: 'Hamza (boy, 9)', gender: 'm', age: 'child', style: 'shalwar', outfit: { top: 0x9fb4c8 }, hair: { style: 'crop' } },
  { id: 'amna', name: 'Amna (girl, 7)', gender: 'f', age: 'child', style: 'kameezW', outfit: { top: 0xf06292, bottom: 0xf06292, accent: 0xffcc80 }, hair: { style: 'ponytail' } },
  { id: 'qadir', name: 'Qadir (truck driver)', gender: 'm', style: 'shalwar', outfit: { top: 0x5c4033 }, waistcoat: 0x2b2b2b, beard: 'full', topi: true },
  { id: 'zara', name: 'Zara (app designer)', gender: 'f', style: 'jeans', sleeves: 'long', outfit: { top: 0x26a69a, bottom: 0x2d3f66 }, hair: { style: 'long' } },
  { id: 'ghulam', name: 'Ghulam Rasool (farmer)', gender: 'm', age: 'elder', style: 'shalwar', outfit: { top: 0xf2f0ea }, ajrak: true, topi: true, beard: 'full', hair: { style: 'bald', color: 0xd0d0d0 }, stick: true },
  { id: 'sana', name: 'Sana (nurse, EV owner)', gender: 'f', style: 'kameezW', outfit: { top: 0x5c6bc0, bottom: 0xf2efe6, accent: 0xffffff }, dupatta: 0xffffff, hair: { style: 'ponytail' } },
  { id: 'usman', name: 'Usman (delivery rider)', gender: 'm', style: 'jeans', sleeves: 'long', outfit: { top: 0xb71c1c, bottom: 0x2d3f66 }, helmet: true },
  { id: 'mehwish', name: 'Mehwish (student)', gender: 'f', age: 'teen', style: 'kameezW', outfit: { top: 0xf4f4f4, bottom: 0xf4f4f4, accent: 0x1d2b4a }, dupatta: 0x1d2b4a, hijab: 0xf4f4f4 },
  { id: 'farhan', name: 'Farhan (engineer)', gender: 'm', style: 'shalwar', outfit: { top: 0x3d4a5c }, waistcoat: 0x1f2a3a, beard: 'trim', glasses: true },
  { id: 'parveen', name: 'Parveen (mother)', gender: 'f', style: 'kameezW', outfit: { top: 0xc2185b, bottom: 0xc2185b, accent: 0xffcc80 }, dupatta: 0xffcc80, hair: { style: 'long' } },
  { id: 'jamal', name: 'Jamal (father)', gender: 'm', style: 'shalwar', outfit: { top: 0xc9b28f }, beard: 'moustache', hair: { style: 'short' }, belly: 0.5 },
  { id: 'ayesha', name: 'Ayesha (lawyer)', gender: 'f', style: 'kameezW', outfit: { top: 0x1a1a1a, bottom: 0xf5f5f5, accent: 0xf5f5f5 }, dupatta: 0xf5f5f5, hair: { style: 'bun' }, glasses: true },
  { id: 'raza', name: 'Raza (cricket coach)', gender: 'm', style: 'jeans', sleeves: 'short', outfit: { top: 0x2e7d32, bottom: 0xf2f2f2 }, cap: 0x2e7d32, beard: 'stubble' },
  { id: 'khalid', name: 'Khalid (security guard)', role: 'guard', gender: 'm', style: 'guard', outfit: { top: 0x3b4a3a, bottom: 0x2f3a2c, accent: 0xe0c060 }, cap: 0x2f3a2c, beard: 'moustache' },
  { id: 'hina', name: 'Hina (café runner)', role: 'runner', gender: 'f', style: 'jeans', outfit: { top: 0x0e0e10, bottom: 0x2b2b30 }, hijab: 0x0e0e10 },
  { id: 'sohail', name: 'Sohail (taxi driver)', gender: 'm', style: 'shalwar', outfit: { top: 0x8a9a7a }, beard: 'full', ajrak: true },
];
export const heroOpts = (id) => HEROES.find((h) => h.id === id);
export const createPerson = (rng, o) => createHumanoid({ rng, ...(o || randomPerson(rng)) });
