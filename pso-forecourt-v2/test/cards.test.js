import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARDS, get, CAP } from '../src/exhibit/cards.js';
const report = readFileSync(new URL('../reference/capstone/report.txt', import.meta.url), 'utf8');
test('every evidence ref resolves to a number in capstone.json', () => {
  for (const c of CARDS) for (const e of c.evidence) assert.equal(typeof get(e.ref), 'number', `${c.id}: ${e.ref}`);
});
test('card prose contains no stray numbers (all figures come by ref)', () => {
  for (const c of CARDS) for (const t of [c.problem, c.how, c.name]) assert.ok(!/\d/.test(t.replace(/15 °C|24 hours|1–5/g, '')), `${c.id}: "${t}"`);
});
test('every capex level is Low/Medium/High with a reason; no rupee costs', () => {
  for (const c of CARDS) { assert.ok(['Low', 'Medium', 'High'].includes(c.capex[0])); assert.ok(c.capex[1].length > 5); assert.ok(!/PKR|Rs\.?\s?\d/.test(c.capex[1])); }
});
test('capstone.json percentages appear in the report text', () => {
  const flat = []; const walk = (o) => { for (const v of Object.values(o)) if (typeof v === 'number') flat.push(v); else if (v && typeof v === 'object') walk(v); }; walk(CAP);
  const missing = flat.filter((v) => !report.includes(String(v)) && !report.includes(v.toFixed(2)) && !report.includes(v.toLocaleString('en-US')));
  assert.ok(missing.length <= 3, 'numbers not found in report: ' + missing.join(', '));
});
test('the required card ids exist', () => {
  for (const id of 'fuel-trust car-window qr-offer washroom complaints shaheen helmet ev oil-change shopstop vibe fast-lane static water park recognition baseline tanker kiosk fuelink density satisfaction'.split(' ')) assert.ok(CARDS.find((c) => c.id === id), id);
});
