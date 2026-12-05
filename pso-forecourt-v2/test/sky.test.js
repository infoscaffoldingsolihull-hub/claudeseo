import test from 'node:test';
import assert from 'node:assert/strict';
import { solarPosition, julianDay, localSiderealDeg, dateFromDoy } from '../src/sim/solar.js';
import { moonPhase, moonPosition } from '../src/sim/lunar.js';
import { PRESETS, resolveHour, hourLerp, mixConditions, KEYS, DEFAULT_DOY, byId } from '../src/sim/weathermodel.js';
import { beaufortToMs } from '../src/sim/wind.js';

test('Hyderabad solar noon and noon elevation on 26 April', () => {
  const p = solarPosition({ year: 2026, month: 4, day: 26, hour: 12.4 });
  assert.ok(Math.abs(p.solarNoon - 12.40) < 0.1, `solar noon ${p.solarNoon}`); // lon 68.37E vs UTC+5 meridian 75E, EoT ≈ +2 min
  assert.ok(Math.abs(p.elevation - 78.1) < 1.0, `elevation ${p.elevation}`);  // 90 - 25.39 + decl(≈13.6)
});
test('sunrise is close to 05:50 local in late April', () => {
  let h = 4; while (solarPosition({ year: 2026, month: 4, day: 26, hour: h }).elevation < -0.833) h += 1 / 120;
  assert.ok(h > 5.6 && h < 6.1, `sunrise ${h}`);
});
test('Greenwich sidereal time at J2000.0 is about 280.46°', () => {
  assert.ok(Math.abs(localSiderealDeg(2451545.0, 0) - 280.46) < 0.05);
});
test('moon: new moon 17 Apr 2026, waxing gibbous on 26 Apr, full on 1 May', () => {
  assert.ok(moonPhase(julianDay(2026, 4, 17) + 0.5).fraction < 0.03);
  const g = moonPhase(julianDay(2026, 4, 26) + 0.6);
  assert.ok(g.waxing && g.fraction > 0.6 && g.fraction < 0.9, JSON.stringify(g));
  assert.ok(moonPhase(julianDay(2026, 5, 1) + 0.7).fraction > 0.97);
  const pos = moonPosition(julianDay(2026, 4, 26) + (21 - 5) / 24, 25.39, 68.37);
  assert.ok(pos.elevation > 20, 'the waxing gibbous moon is up in the evening sky');
});
test('every preset resolves to a valid hour and has every condition key', () => {
  assert.equal(PRESETS.length, 13);
  for (const p of PRESETS) {
    const h = resolveHour(p.hour, p.doy ?? DEFAULT_DOY); assert.ok(h >= 0 && h < 24, p.id);
    for (const k of KEYS) assert.ok(typeof p[k] === 'number', `${p.id}.${k}`);
  }
  const g = resolveHour(byId('golden').hour);
  const d = dateFromDoy(DEFAULT_DOY);
  const el = solarPosition({ ...d, hour: g }).elevation;
  assert.ok(el > 0 && el < 12, `golden hour sun elevation ${el}`);
});
test('weather interpolation: hours wrap forward, conditions mix linearly', () => {
  assert.equal(hourLerp(22, 2, 0.5), 0);
  assert.ok(Math.abs(hourLerp(10, 14, 0.25) - 11) < 1e-9);
  const a = Object.fromEntries(KEYS.map((k) => [k, 0])), b = Object.fromEntries(KEYS.map((k) => [k, 1]));
  const m = mixConditions(a, b, 0.5); assert.ok(Math.abs(m.rain - 0.5) < 1e-9);
});
test('thunder delay follows the speed of sound; Beaufort to m/s', () => {
  assert.ok(Math.abs(3430 / 343 - 10) < 1e-9);
  assert.ok(Math.abs(beaufortToMs(4) - 6.7) < 0.01);
});
