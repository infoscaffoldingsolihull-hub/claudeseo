// ANIMAL BRAIN — pure behaviour state machine, satiety and trust models,
// habitat grid with A* and stuck detection. Welfare rules (§1.7) are enforced
// HERE, so every renderer obeys them: species-appropriate food only, a
// satiety model that refuses overfeeding, trust before approach, an animal can
// always walk away, flight from sprinting players and low drones.
// No THREE, no DOM. Seeded rng passed in.

export const STATES = [
  'idle', 'wander', 'graze', 'forage', 'rest', 'sleep', 'drink', 'groom', 'play', 'socialise',
  'alert', 'flee', 'approach', 'eat', 'shelter', 'shade', 'display', 'follow', 'ridden',
];
/** States in which the body moves towards a goal. */
export const MOVING = new Set(['wander', 'forage', 'drink', 'socialise', 'play', 'flee', 'approach', 'shelter', 'shade', 'follow', 'ridden']);

/** Foods the player can offer, with a nutritional "fill" value (fraction of satiety). */
export const FOODS = {
  carrot: { label: 'carrot', fill: 0.14 },
  hay: { label: 'a handful of hay', fill: 0.18 },
  seed: { label: 'seed mix', fill: 0.12 },
  grain: { label: 'grain', fill: 0.12 },
  lettuce: { label: 'lettuce', fill: 0.1 },
  pellets: { label: 'deer pellets', fill: 0.14 },
  treat: { label: 'a dog treat', fill: 0.08 },
  greens: { label: 'leafy greens', fill: 0.12 },
  bread: { label: 'bread', fill: 0 }, // listed only so it can be refused: never offered by the UI
};

/** Default behaviour profile; species override parts of it. */
export const DEFAULT_PROFILE = {
  foods: [], watchOnly: false,
  hungerRate: 1 / 900, // satiety lost per second (about 15 min from full to empty)
  thirstRate: 1 / 1200, tireRate: 1 / 1500,
  full: 0.82,          // at or above this satiety, food is refused
  maxFeedsPer10Min: 4,
  trustBase: 0.3, trustNeeded: 0.2, trustToPet: 0.25,
  flightDist: 5, droneDist: 14,
  social: 0.5, playful: 0.3, grooming: 0.3, grazer: false,
  diurnal: true, sleepHours: [21.5, 5.5],
  affection: 0.6, tolerance: 4, // pets tolerated in a row before walking away
  canDisplay: false, displayChance: 0,
  pet: ['leanIn'],      // preferred positive responses
};

export function makeProfile(over = {}) { return { ...DEFAULT_PROFILE, ...over }; }

export function createBrain(profile, rng, now = 0) {
  return {
    state: 'idle', t: 0, dur: 2 + rng() * 4, prev: 'idle',
    satiety: 0.45 + rng() * 0.3, thirst: rng() * 0.4, energy: 0.6 + rng() * 0.4,
    trust: profile.trustBase, mood: 'content', goal: 'none', pace: 0,
    feeds: [], petsInRow: 0, lastPet: -99, lastFed: -99, now,
    eatT: 0, response: null, responseT: -99, alertT: 0,
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
function setState(b, s, dur) { if (b.state !== s) { b.prev = b.state; b.state = s; b.t = 0; } b.dur = dur; }

/** Is it this species' sleeping time at this hour? */
export function isSleepTime(p, hour) {
  if (p.diurnal === 'nocturnal') return hour > 6.5 && hour < 17.5;
  const [a, b] = p.sleepHours;
  return a > b ? hour >= a || hour < b : hour >= a && hour < b;
}

/**
 * Advance the brain one tick.
 * env: { hour, storm 0..1, rain 0..1, heat 0..1, threat:{dist, kind:'sprint'|'drone'}|null,
 *        playerDist, playerStill, offer:{food, dist}|null, friendDist, leashed, ridden, arrived }
 */
export function think(b, p, env, dt, rng) {
  b.now += dt; b.t += dt;
  // needs drift
  b.satiety = clamp01(b.satiety - p.hungerRate * dt * (b.state === 'sleep' ? 0.3 : 1));
  b.thirst = clamp01(b.thirst + p.thirstRate * dt * (1 + (env.heat || 0)));
  b.energy = clamp01(b.energy + (b.state === 'sleep' || b.state === 'rest' ? 1 / 300 : -p.tireRate * (b.pace > 1 ? 3 : 1)) * dt);
  // trust relaxes slowly towards its base
  b.trust += (p.trustBase - b.trust) * dt / 1800;
  b.trust = clamp01(b.trust);
  if (b.now - b.lastPet > 20) b.petsInRow = 0;

  if (env.ridden) { setState(b, 'ridden', 1); b.mood = 'content'; b.pace = 1; return b; }

  // 1. threats always win (an animal can always get away)
  const th = env.threat;
  if (th) {
    const fd = th.kind === 'drone' ? p.droneDist : p.flightDist * (1 - b.trust * 0.6);
    if (th.dist < fd && b.state !== 'eat') {
      if (b.state !== 'flee') b.trust = clamp01(b.trust - 0.04);
      setState(b, 'flee', 3 + rng() * 2); b.goal = 'away'; b.pace = 3; b.mood = 'scared';
      return b;
    }
    if (th.dist < fd * 2 && b.state !== 'flee' && b.state !== 'eat' && b.state !== 'alert' && b.state !== 'sleep') {
      setState(b, 'alert', 1.5 + rng() * 1.5); b.goal = 'none'; b.pace = 0; b.mood = 'wary';
      return b;
    }
  }
  if (b.state === 'flee' && b.t < b.dur) return b;

  // 2. eating finishes first
  if (b.state === 'eat') { if (b.t < b.dur) return b; b.mood = 'happy'; }

  // 3. weather: storms -> shelter; harsh noon sun -> shade (if not leashed)
  if (!env.leashed) {
    if ((env.storm || 0) > 0.45 || (env.rain || 0) > 0.7) {
      if (b.state !== 'shelter') setState(b, 'shelter', 20); b.goal = 'shelter'; b.pace = 1.6; b.mood = 'wary';
      return b;
    }
    if ((env.heat || 0) > 0.75 && b.state !== 'shade' && b.state !== 'approach' && rng() < dt * 0.2) {
      setState(b, 'shade', 30 + rng() * 30); b.goal = 'shade'; b.pace = 1; b.mood = 'content'; return b;
    }
  }

  // 4. on a lead: follow the owner
  if (env.leashed) {
    if (b.state !== 'follow' && b.state !== 'alert' && b.state !== 'eat') setState(b, 'follow', 1);
    if (b.state === 'follow') { b.goal = 'owner'; b.pace = 1; return b; }
    if (b.t < b.dur) return b;
    setState(b, 'follow', 1); return b;
  }

  // 5. food offered: approach if trusting, appropriate and hungry
  const off = env.offer;
  if (off && p.foods.includes(off.food) && !p.watchOnly) {
    if (b.satiety < p.full && b.trust >= p.trustNeeded && b.state !== 'sleep') {
      if (off.dist > 0.9) { setState(b, 'approach', 8); b.goal = 'player'; b.pace = 1; b.mood = 'curious'; return b; }
    } else if (b.trust < p.trustNeeded && env.playerStill) {
      b.trust = clamp01(b.trust + dt * 0.02); // patience earns trust
    }
  } else if (b.state === 'approach') { setState(b, 'idle', 1 + rng() * 2); b.goal = 'none'; b.pace = 0; }

  // 6. sleep schedule
  if (isSleepTime(p, env.hour ?? 12)) {
    if (b.state !== 'sleep' && b.state !== 'approach') { setState(b, 'sleep', 60); b.goal = 'bed'; b.pace = 0; b.mood = 'sleepy'; }
    if (b.state === 'sleep') { b.dur = 60; return b; }
  } else if (b.state === 'sleep') setState(b, 'idle', 1);

  // 7. timed states: when finished, choose the next activity by needs
  const reached = env.arrived && MOVING.has(b.state) && b.state !== 'approach';
  if (b.t < b.dur && !reached) return b;
  chooseNext(b, p, env, rng);
  return b;
}

/** Weighted choice of the next activity (needs first, then temperament). */
export function chooseNext(b, p, env, rng) {
  const w = {
    idle: 0.6,
    wander: 1.0,
    graze: p.grazer ? 2.2 * (1 - b.satiety) + 0.4 : 0,
    forage: !p.grazer ? 1.2 * (1 - b.satiety) + 0.2 : 0,
    rest: 1.4 * (1 - b.energy) + ((env.heat || 0) > 0.6 ? 0.8 : 0),
    drink: env.water === false ? 0 : 3 * b.thirst * b.thirst,
    groom: p.grooming,
    play: p.playful * b.energy,
    socialise: p.social * (env.friendDist !== undefined && env.friendDist > 3 ? 1.2 : 0.4),
    display: p.canDisplay ? p.displayChance : 0,
  };
  let sum = 0; for (const k in w) sum += w[k];
  let r = rng() * sum, pick = 'idle';
  for (const k in w) { r -= w[k]; if (r <= 0) { pick = k; break; } }
  const D = { idle: [2, 6], wander: [6, 14], graze: [10, 25], forage: [8, 18], rest: [15, 40], drink: [8, 12], groom: [4, 9], play: [6, 12], socialise: [6, 12], display: [8, 14] };
  const [a, c] = D[pick];
  setState(b, pick, a + rng() * (c - a));
  b.goal = { wander: 'random', forage: 'random', drink: 'water', socialise: 'friend', play: 'random' }[pick] || 'none';
  b.pace = pick === 'play' ? 2 : MOVING.has(pick) ? 1 : 0;
  if (pick === 'drink') b.thirst = Math.max(0, b.thirst - 0.6);
  if (pick === 'rest') b.mood = 'content';
  if (pick === 'play') b.mood = 'playful';
  if (pick === 'graze' || pick === 'forage') b.satiety = Math.min(1, b.satiety + (p.grazer ? 0.15 : 0.05));
  return pick;
}

/** Feeds in the last 10 minutes of brain time. */
const recentFeeds = (b) => b.feeds.filter((t) => b.now - t < 600).length;

/**
 * The player offers food. Returns { ok, reason } where reason is one of
 * 'ok' | 'wrongFood' | 'full' | 'shy' | 'watchOnly' | 'asleep'. Nothing is eaten yet.
 */
export function offerFood(b, p, food) {
  if (p.watchOnly) return { ok: false, reason: 'watchOnly' };
  if (!p.foods.includes(food) || !FOODS[food] || FOODS[food].fill <= 0) return { ok: false, reason: 'wrongFood' };
  if (b.satiety >= p.full || recentFeeds(b) >= p.maxFeedsPer10Min) return { ok: false, reason: 'full' };
  if (b.state === 'sleep') return { ok: false, reason: 'asleep' };
  if (b.trust < p.trustNeeded) return { ok: false, reason: 'shy' };
  return { ok: true, reason: 'ok' };
}

/** The animal takes the food (call when it has reached the hand). */
export function eat(b, p, food) {
  const chk = offerFood(b, p, food);
  if (!chk.ok) return chk;
  b.satiety = clamp01(b.satiety + FOODS[food].fill);
  b.trust = clamp01(b.trust + 0.08);
  b.feeds.push(b.now); if (b.feeds.length > 12) b.feeds.shift();
  b.lastFed = b.now;
  setState(b, 'eat', 2.6); b.goal = 'none'; b.pace = 0; b.mood = 'happy';
  return { ok: true, reason: 'ok', satiety: b.satiety };
}

/**
 * One stroke of petting. Returns a response:
 * 'leanIn' | 'tailWag' | 'purr' | 'nuzzle' | 'earsBack' | 'walkAway' | 'watchOnly' | 'sleepy'
 */
export function pet(b, p, rng) {
  if (p.watchOnly) return 'watchOnly';
  b.lastPet = b.now;
  if (b.state === 'flee') return 'walkAway';
  if (b.state === 'sleep') { b.trust = clamp01(b.trust - 0.01); return 'sleepy'; }
  b.petsInRow++;
  if (b.petsInRow > p.tolerance) { // enough for now: the animal chooses to leave
    b.petsInRow = 0; setState(b, 'wander', 8); b.goal = 'random'; b.pace = 1; b.mood = 'content';
    b.response = 'walkAway'; b.responseT = b.now; return 'walkAway';
  }
  if (b.trust < p.trustToPet) {
    b.trust = clamp01(b.trust + 0.03);
    const r = rng() < 0.5 ? 'earsBack' : 'walkAway';
    if (r === 'walkAway') { setState(b, 'wander', 6); b.goal = 'random'; b.pace = 1; }
    b.response = r; b.responseT = b.now; return r;
  }
  b.trust = clamp01(b.trust + 0.05 * p.affection);
  const list = p.pet && p.pet.length ? p.pet : ['leanIn'];
  const r = list[Math.floor(rng() * list.length) % list.length];
  if (b.state !== 'eat') { setState(b, 'idle', 3); b.goal = 'none'; b.pace = 0; }
  b.mood = 'happy'; b.response = r; b.responseT = b.now;
  return r;
}

/** A short, gentle refusal line for the UI. */
export function refusalText(reason, name, food) {
  switch (reason) {
    case 'full': return `${name} has had enough for now — overfeeding is unhealthy.`;
    case 'wrongFood': return `That is not good for ${name}. Only the right food for each animal is offered here.`;
    case 'shy': return `${name} is still shy. Stand still nearby and let ${name} come to you.`;
    case 'watchOnly': return `${name} is watch-only. Please enjoy from a distance.`;
    case 'asleep': return `${name} is asleep. Let ${name} rest.`;
    default: return `${name} is not interested in ${food || 'that'} right now.`;
  }
}

/* ---------------- habitat grid, A* and stuck detection ---------------- */

/** rect {x0,z0,x1,z1}, cell size (m), walkable(x,z) -> bool */
export function createGrid(rect, cell, walkable) {
  const nx = Math.max(1, Math.ceil((rect.x1 - rect.x0) / cell)), nz = Math.max(1, Math.ceil((rect.z1 - rect.z0) / cell));
  const cells = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) cells[j * nx + i] = walkable(rect.x0 + (i + 0.5) * cell, rect.z0 + (j + 0.5) * cell) ? 1 : 0;
  const g = { x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: rect.z1, cell, nx, nz, cells, count: 0 };
  for (const c of cells) g.count += c;
  return g;
}
export const cellOf = (g, x, z) => [Math.floor((x - g.x0) / g.cell), Math.floor((z - g.z0) / g.cell)];
export const inGrid = (g, i, j) => i >= 0 && j >= 0 && i < g.nx && j < g.nz;
export const walkableCell = (g, i, j) => inGrid(g, i, j) && g.cells[j * g.nx + i] === 1;
export function isWalkable(g, x, z) { const [i, j] = cellOf(g, x, z); return walkableCell(g, i, j); }
export const cellCentre = (g, i, j) => [g.x0 + (i + 0.5) * g.cell, g.z0 + (j + 0.5) * g.cell];

/** Nearest walkable cell centre to (x,z) (spiral search). */
export function nearestWalkable(g, x, z, maxR = 40) {
  const [ci, cj] = cellOf(g, x, z);
  if (walkableCell(g, ci, cj)) return cellCentre(g, ci, cj);
  for (let r = 1; r < maxR; r++) {
    let best = null, bd = Infinity;
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || !walkableCell(g, i, j)) continue;
      const [px, pz] = cellCentre(g, i, j); const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) { bd = d; best = [px, pz]; }
    }
    if (best) return best;
  }
  return null;
}

/** Random walkable point, optionally within radius r of (x,z). */
export function randomWalkable(g, rng, x, z, r) {
  for (let k = 0; k < 40; k++) {
    let px, pz;
    if (r !== undefined) { const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * r; px = x + Math.cos(a) * d; pz = z + Math.sin(a) * d; }
    else { px = g.x0 + rng() * (g.x1 - g.x0); pz = g.z0 + rng() * (g.z1 - g.z0); }
    if (isWalkable(g, px, pz)) return [px, pz];
  }
  return nearestWalkable(g, x ?? (g.x0 + g.x1) / 2, z ?? (g.z0 + g.z1) / 2);
}

/** Grid line of sight (Bresenham-ish sampling). */
export function lineClear(g, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (g.cell * 0.5));
  for (let k = 0; k <= n; k++) { const t = n ? k / n : 0; if (!isWalkable(g, ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
  return true;
}

/**
 * A* on the 8-connected grid (no corner cutting). Returns a smoothed list of
 * [x,z] waypoints ending at the goal, or null when unreachable.
 */
export function findPath(g, sx, sz, gx, gz, maxIter = 6000) {
  let s = cellOf(g, sx, sz), e = cellOf(g, gx, gz);
  if (!walkableCell(g, s[0], s[1])) { const n = nearestWalkable(g, sx, sz); if (!n) return null; s = cellOf(g, n[0], n[1]); }
  if (!walkableCell(g, e[0], e[1])) { const n = nearestWalkable(g, gx, gz); if (!n) return null; e = cellOf(g, n[0], n[1]); gx = n[0]; gz = n[1]; }
  const N = g.nx * g.nz, start = s[1] * g.nx + s[0], goal = e[1] * g.nx + e[0];
  const gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = []; // [f, idx]
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const h = (i) => { const x = i % g.nx, z = (i / g.nx) | 0; const dx = Math.abs(x - e[0]), dz = Math.abs(z - e[1]); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
  gs[start] = 0; push(h(start), start);
  let it = 0, found = false;
  while (heap.length && it++ < maxIter) {
    const [, cur] = pop();
    if (cur === goal) { found = true; break; }
    if (closed[cur]) continue; closed[cur] = 1;
    const cx = cur % g.nx, cz = (cur / g.nx) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const nx = cx + dx, nz = cz + dz;
      if (!walkableCell(g, nx, nz)) continue;
      if (dx && dz && (!walkableCell(g, cx + dx, cz) || !walkableCell(g, cx, cz + dz))) continue; // no corner cutting
      const ni = nz * g.nx + nx; if (closed[ni]) continue;
      const ng = gs[cur] + (dx && dz ? 1.4142 : 1);
      if (ng < gs[ni]) { gs[ni] = ng; from[ni] = cur; push(ng + h(ni), ni); }
    }
  }
  if (!found) return null;
  const cellsPath = [];
  for (let c = goal; c !== -1; c = from[c]) cellsPath.push(cellCentre(g, c % g.nx, (c / g.nx) | 0));
  cellsPath.reverse();
  cellsPath[cellsPath.length - 1] = [gx, gz];
  // string-pull smoothing
  const out = []; let anchor = [sx, sz];
  for (let k = 1; k < cellsPath.length; k++) {
    if (!lineClear(g, anchor[0], anchor[1], cellsPath[k][0], cellsPath[k][1])) { out.push(cellsPath[k - 1]); anchor = cellsPath[k - 1]; }
  }
  out.push(cellsPath[cellsPath.length - 1]);
  return out;
}

/** Stuck detection: if an animal that wants to move makes < minMove metres in window seconds. */
export function createStuck(window = 2.5, minMove = 0.2) { return { x: 0, z: 0, t: 0, window, minMove, count: 0, init: false }; }
export function updateStuck(s, x, z, wantsMove, dt) {
  if (!s.init || !wantsMove) { s.x = x; s.z = z; s.t = 0; s.init = true; return false; }
  s.t += dt;
  if (s.t < s.window) return false;
  const moved = Math.hypot(x - s.x, z - s.z);
  s.x = x; s.z = z; s.t = 0;
  if (moved < s.minMove) { s.count++; return true; }
  return false;
}
