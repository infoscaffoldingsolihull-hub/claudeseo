import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STATES, makeProfile, createBrain, think, chooseNext, offerFood, eat, pet, refusalText, FOODS,
  createGrid, findPath, isWalkable, nearestWalkable, randomWalkable, createStuck, updateStuck, isSleepTime,
} from '../src/sim/animal.js';
import { mulberry32 } from '../src/core/rng.js';

const env0 = { hour: 12, storm: 0, rain: 0, heat: 0.2, threat: null, playerDist: 20, playerStill: false, offer: null, friendDist: 2, arrived: false };
const horse = makeProfile({ foods: ['carrot', 'hay'], grazer: true, trustBase: 0.5, trustNeeded: 0.2, pet: ['nuzzle', 'leanIn'] });
const deer = makeProfile({ foods: ['pellets'], grazer: true, trustBase: 0.1, trustNeeded: 0.35, trustToPet: 0.5, flightDist: 7, pet: ['leanIn'] });
const duck = makeProfile({ foods: ['grain', 'lettuce'], trustBase: 0.4, trustNeeded: 0.2 });
const bop = makeProfile({ foods: [], watchOnly: true, canDisplay: true, displayChance: 2 });

test('every FSM state is reachable in simulation', () => {
  const seen = new Set();
  const rng = mulberry32(7);
  const profiles = [horse, deer, duck, bop, makeProfile({ foods: ['treat'], playful: 1, grooming: 1, social: 1 })];
  for (const p of profiles) {
    const b = createBrain(p, rng);
    for (let i = 0; i < 6000; i++) {
      const hour = (i / 200) % 24;
      const env = { ...env0, hour, heat: hour > 11 && hour < 15 ? 0.9 : 0.1, storm: i % 1500 > 1400 ? 0.9 : 0, friendDist: 6,
        threat: i % 700 === 300 ? { dist: 2, kind: 'sprint' } : i % 700 === 310 ? { dist: 9, kind: 'sprint' } : i % 900 === 450 ? { dist: 8, kind: 'drone' } : null,
        offer: i % 500 < 40 ? { food: p.foods[0] || 'grain', dist: 4 } : null, leashed: i > 5000 && i < 5100, ridden: i > 5500 && i < 5520 };
      think(b, p, env, 0.5, rng);
      if (i % 400 === 0 && p.foods.length) { b.trust = 1; b.satiety = 0.2; eat(b, p, p.foods[0]); }
      seen.add(b.state);
    }
  }
  for (const s of STATES) assert.ok(seen.has(s), `state ${s} never reached`);
});

test('species-appropriate food only; bread is always refused', () => {
  const rng = mulberry32(1);
  const b = createBrain(duck, rng); b.satiety = 0.2; b.trust = 1;
  assert.equal(offerFood(b, duck, 'bread').reason, 'wrongFood');
  assert.equal(offerFood(b, duck, 'carrot').reason, 'wrongFood');
  assert.equal(offerFood(b, duck, 'grain').ok, true);
  assert.equal(FOODS.bread.fill, 0);
});

test('satiety refuses overfeeding gently', () => {
  const rng = mulberry32(2);
  const b = createBrain(horse, rng); b.satiety = 0.3; b.trust = 1;
  let fed = 0, last;
  for (let i = 0; i < 20; i++) { last = eat(b, horse, 'carrot'); if (last.ok) fed++; b.state = 'idle'; }
  assert.ok(fed >= 1 && fed <= horse.maxFeedsPer10Min, `fed ${fed}`);
  assert.equal(last.ok, false);
  assert.equal(last.reason, 'full');
  assert.ok(b.satiety <= 1);
  assert.match(refusalText('full', 'Bella'), /Bella has had enough for now — overfeeding is unhealthy/);
});

test('trust gates approach; patience builds trust', () => {
  const rng = mulberry32(3);
  const b = createBrain(deer, rng); b.satiety = 0.3;
  assert.equal(offerFood(b, deer, 'pellets').reason, 'shy');
  const before = b.trust;
  for (let i = 0; i < 400; i++) think(b, deer, { ...env0, offer: { food: 'pellets', dist: 5 }, playerStill: true, playerDist: 5 }, 0.1, rng);
  assert.ok(b.trust > before);
  b.trust = 0.9;
  think(b, deer, { ...env0, offer: { food: 'pellets', dist: 5 }, playerDist: 5 }, 0.1, rng);
  assert.equal(b.state, 'approach');
});

test('flee from sprinting player and low drone; trust drops', () => {
  const rng = mulberry32(4);
  const b = createBrain(deer, rng); const t0 = b.trust;
  think(b, deer, { ...env0, threat: { dist: 2, kind: 'sprint' } }, 0.1, rng);
  assert.equal(b.state, 'flee'); assert.ok(b.trust < t0);
  const c = createBrain(horse, rng);
  think(c, horse, { ...env0, threat: { dist: 10, kind: 'drone' } }, 0.1, rng);
  assert.equal(c.state, 'flee');
});

test('petting responds by temperament and the animal can always walk away', () => {
  const rng = mulberry32(5);
  const b = createBrain(horse, rng); b.trust = 0.9;
  const r = pet(b, horse, rng); assert.ok(['nuzzle', 'leanIn'].includes(r));
  let walked = false;
  for (let i = 0; i < 10; i++) if (pet(b, horse, rng) === 'walkAway') walked = true;
  assert.ok(walked, 'tolerance exceeded must end in walkAway');
  const d = createBrain(deer, rng); d.trust = 0.05;
  assert.ok(['earsBack', 'walkAway'].includes(pet(d, deer, rng)));
  assert.equal(pet(createBrain(bop, rng), bop, rng), 'watchOnly');
  assert.equal(offerFood(createBrain(bop, rng), bop, 'seed').reason, 'watchOnly');
});

test('sleep by night (diurnal) and storms send animals to shelter', () => {
  const rng = mulberry32(6);
  assert.ok(isSleepTime(horse, 23)); assert.ok(!isSleepTime(horse, 12));
  const b = createBrain(horse, rng);
  think(b, horse, { ...env0, hour: 23.5 }, 0.1, rng); assert.equal(b.state, 'sleep');
  const c = createBrain(horse, rng);
  think(c, horse, { ...env0, storm: 0.9 }, 0.1, rng); assert.equal(c.state, 'shelter');
});

test('chooseNext favours drinking when thirsty', () => {
  const rng = mulberry32(8); let drink = 0;
  for (let i = 0; i < 200; i++) { const b = createBrain(horse, rng); b.thirst = 1; if (chooseNext(b, horse, env0, rng) === 'drink') drink++; }
  assert.ok(drink > 60, `drink ${drink}`);
});

test('A* finds a path around an obstacle and never leaves the habitat', () => {
  const g = createGrid({ x0: 0, z0: 0, x1: 20, z1: 20 }, 0.5, (x, z) => !(x > 8 && x < 12 && z < 16));
  const p = findPath(g, 2, 2, 18, 2);
  assert.ok(p && p.length >= 2);
  let px = 2, pz = 2;
  for (const [x, z] of p) {
    const n = Math.ceil(Math.hypot(x - px, z - pz) / 0.2);
    for (let k = 0; k <= n; k++) { const t = n ? k / n : 0; assert.ok(isWalkable(g, px + (x - px) * t, pz + (z - pz) * t), 'path crosses obstacle'); }
    px = x; pz = z;
  }
  assert.ok(Math.hypot(px - 18, pz - 2) < 0.01);
  const blocked = createGrid({ x0: 0, z0: 0, x1: 10, z1: 10 }, 1, (x) => x < 4 || x > 6);
  assert.equal(findPath(blocked, 1, 5, 9, 5), null);
  assert.ok(nearestWalkable(g, 10, 5));
  const r = randomWalkable(g, mulberry32(9));
  assert.ok(isWalkable(g, r[0], r[1]));
});

test('stuck detector fires when a moving animal makes no progress', () => {
  const s = createStuck(2, 0.2);
  let stuck = false;
  for (let i = 0; i < 40; i++) stuck = updateStuck(s, 1, 1, true, 0.1) || stuck;
  assert.ok(stuck);
  const s2 = createStuck(2, 0.2); let st2 = false;
  for (let i = 0; i < 40; i++) st2 = updateStuck(s2, i * 0.1, 0, true, 0.1) || st2;
  assert.ok(!st2);
});
