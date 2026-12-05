// FAUNA MANAGER — spawns every garden animal (a small, family-garden-sized
// cast: petting corner, one led pony and one resting, two dogs on leads,
// cats, ducks, aviary birds, peafowl, squirrels, a hoopoe), runs the pure brains
// (src/sim/animal.js) at 8 Hz and their bodies every frame, maps goals to
// positions on habitat grids with A* and stuck detection, and keeps every
// animal inside its enclosure/the park (welfare rule §1.7: animals never
// leave the park and never enter the forecourt).
import * as THREE from 'three';
import { buildQuadruped } from './rig.js';
import { buildBird, BIRDS } from './birds.js';
import { BREEDS, profileFor } from './species.js';
import { createBirdPool, createKoi, createButterflies, createBats } from './instanced.js';
import { createHumanoid } from '../people/humanoid.js';
import { createBrain, think, makeProfile, createGrid, findPath, randomWalkable, isWalkable, nearestWalkable, createStuck, updateStuck, MOVING } from '../sim/animal.js';
import { gaitSpeed } from '../sim/gait.js';
import { LAKE, WATER_Y, ENCLOSURES, PARK, PLAYGROUND, STABLE, FOUNTAIN, ROCKS, DECK, WALK, RING, CHABUTRA, BANYAN, PICNIC, WALL, lakeE, ringE, ringDist, inRect } from '../world/park/layout.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export async function createFauna(ctx, { trees, track, benches, perches, water }) {
  const rng = ctx.rng('fauna');
  const group = new THREE.Group(); group.name = 'park-fauna'; ctx.scene.add(group);
  const animals = [];
  const tr = trees || [];
  const nearTree = (x, z, r) => tr.some((t) => Math.hypot(t.x - x, t.z - z) < r);

  /* ---------------- habitat grids */
  const inset = (r, d) => ({ x0: r.x0 + d, x1: r.x1 - d, z0: r.z0 + d, z1: r.z1 - d });
  const E = ENCLOSURES;
  const ringBox = { x0: RING.cx - RING.rx - 1.6, x1: RING.cx + RING.rx + 1.6, z0: RING.cz - RING.rz - 1.6, z1: RING.cz + RING.rz + 1.6 };
  const encl = [E.petting, E.aviary, PLAYGROUND, STABLE, ringBox];
  const PZ0 = PARK.z0 + 0.25, PZ1 = PARK.z1 - 0.35;
  const hutch = { x0: E.petting.x1 - 2.3, x1: E.petting.x1, z0: E.petting.z1 - 1.8, z1: E.petting.z1 };
  const grids = {
    petting: createGrid(inset(E.petting, 0.35), 0.3, (x, z) => !inRect(hutch, x, z)),
    park: createGrid({ x0: PARK.x0 + 0.5, x1: PARK.x1 - 0.5, z0: PZ0, z1: PZ1 }, 0.5, (x, z) => lakeE(x, z) > 1.12 && !encl.some((r) => inRect(r, x, z, 0.4)) && !nearTree(x, z, 0.8) && Math.hypot(x - CHABUTRA.x, z - CHABUTRA.z) > CHABUTRA.r + 0.3 && !ctx.colliders.resolve(x, z, 0.3, 0.2).hit),
    // the pony ring: the track band only (riding stays on the track)
    ring: createGrid(ringBox, 0.3, (x, z) => ringDist(x, z) < RING.w / 2 - 0.1),
    // aviary floor for the peafowl
    aviary: createGrid(inset(E.aviary, 0.5), 0.4, (x, z) => !ctx.colliders.resolve(x, z, 0.25, 0.2).hit),
    stable: createGrid(inset(STABLE, 0.3), 0.3, () => true),
  };
  const lakeGrid = createGrid({ x0: LAKE.cx - LAKE.rx, x1: LAKE.cx + LAKE.rx, z0: LAKE.cz - LAKE.rz, z1: LAKE.cz + LAKE.rz }, 0.4, (x, z) => lakeE(x, z) < 0.84 && Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) > FOUNTAIN.r + 0.5 && Math.hypot(x - ROCKS.x, z - ROCKS.z) > ROCKS.rz + 0.8);
  await ctx.yield();

  const pcx = (E.petting.x0 + E.petting.x1) / 2, avx = (E.aviary.x0 + E.aviary.x1) / 2, avz = (E.aviary.z0 + E.aviary.z1) / 2;
  const habitats = {
    petting: { grid: grids.petting, water: [E.petting.x0 + 3.4, E.petting.z1 - 0.9], shelter: [hutch.x0 - 0.3, hutch.z0 + 0.6], shade: [hutch.x0 - 0.5, hutch.z0 - 0.4], bed: [hutch.x0 - 0.3, hutch.z0 + 0.6] },
    park: { grid: grids.park, water: [LAKE.cx - LAKE.rx - 0.8, LAKE.cz + 2.4], shelter: [BANYAN.x + 3, BANYAN.z + 2.6], shade: [BANYAN.x + 3.2, BANYAN.z - 2.8], bed: [BANYAN.x + 3, BANYAN.z + 2.6] },
    ring: { grid: grids.ring, water: [RING.cx, RING.cz - RING.rz], shelter: [RING.cx + RING.rx, RING.cz], shade: [RING.cx + RING.rx, RING.cz], bed: [RING.cx + RING.rx, RING.cz] },
    stable: { grid: grids.stable, water: [STABLE.x0 + 0.6, STABLE.z1 - 0.9], shelter: [(STABLE.x0 + STABLE.x1) / 2, (STABLE.z0 + STABLE.z1) / 2], shade: [(STABLE.x0 + STABLE.x1) / 2, (STABLE.z0 + STABLE.z1) / 2], bed: [(STABLE.x0 + STABLE.x1) / 2, (STABLE.z0 + STABLE.z1) / 2] },
    aviary: { grid: grids.aviary, water: [E.aviary.x0 + 4.4, E.aviary.z0 + 1.6], shelter: [avx, avz], shade: [avx, avz], bed: [avx, avz] },
    lake: { grid: lakeGrid, water: [LAKE.cx, LAKE.cz], shelter: [LAKE.cx - LAKE.rx * 0.6, LAKE.cz + 1], shade: [LAKE.cx - LAKE.rx * 0.6, LAKE.cz + 1], bed: [LAKE.cx - LAKE.rx * 0.6, LAKE.cz + 1] },
  };
  const P = (g, x, z) => nearestWalkable(g, x, z) || [x, z];

  /* ---------------- spawn helpers */
  const addQuad = (key, name, x, z, habitat, extra = {}) => {
    const spec = { ...BREEDS[key], ...(extra.spec0 || {}), id: key + animals.length };
    const body = buildQuadruped(spec, ctx.rng('coat-' + key + animals.length), { groundAt: (px, pz) => ctx.groundAt(px, pz) });
    body.root.position.set(x, ctx.groundAt(x, z), z); body.root.rotation.y = rng() * 6.28;
    group.add(body.root);
    const prof = profileFor(spec);
    const a = {
      id: `${spec.species}-${name.toLowerCase()}`, kind: 'quad', species: spec.species, breed: spec.breed, name, pos: body.root.position, mood: 'content', state: 'idle', size: spec.sh,
      vocal: null, vocalT: -99, body, spec, prof, brain: createBrain(prof, rng), habitat: habitats[habitat], hab: habitat, path: null, pi: 0, goalKey: '', stuck: createStuck(),
      heading: body.root.rotation.y, speed: 0, home: [x, z], homeR: extra.homeR ?? 0, offer: null, fixedY: extra.fixedY, leash: null, ...extra,
    };
    animals.push(a); return a;
  };
  const addBird = (key, name, x, z, habitat, extra = {}) => {
    const spec = { ...BIRDS[key] };
    const body = buildBird(spec, ctx.rng('bird-' + key + animals.length));
    body.root.position.set(x, extra.y ?? ctx.groundAt(x, z), z); body.root.rotation.y = rng() * 6.28; group.add(body.root);
    const prof = makeProfile({ foods: spec.foods || [], watchOnly: spec.species === 'bird-of-paradise', trustBase: 0.45, trustNeeded: 0.2, trustToPet: 2, flightDist: 3, droneDist: 15, social: 0.7, canDisplay: spec.id === 'peacock' || spec.id === 'bop', displayChance: 1.2, pet: ['leanIn'], sleepHours: [20, 5.5] });
    const a = {
      id: `${spec.species}-${name.toLowerCase()}`, kind: 'bird', species: spec.species, breed: spec.breed, name, pos: body.root.position, mood: 'content', state: 'idle', size: spec.size,
      vocal: null, vocalT: -99, body, spec: { ...spec, facts: spec.facts, vocal: spec.vocal }, prof, brain: createBrain(prof, rng), habitat: habitats[habitat], hab: habitat, path: null, pi: 0, goalKey: '', stuck: createStuck(),
      heading: body.root.rotation.y, speed: 0, home: [x, z], homeR: extra.homeR ?? 0, offer: null, ...extra,
    };
    animals.push(a); return a;
  };

  /* ---------------- the residents */
  // petting corner first: the goats are the friendliest feedable animals (presenters and probes use them)
  { const [x, z] = P(grids.petting, pcx - 2.5, E.petting.z0 + 2); const g1 = addQuad('goat', 'Gul', x, z, 'petting'); g1.brain.satiety = Math.min(g1.brain.satiety, 0.5); }
  { const [x, z] = P(grids.petting, pcx + 1.5, E.petting.z0 + 3.4); const g2 = addQuad('goat', 'Mithu', x, z, 'petting'); g2.body.mesh.material.color.set(0x8a6a52); }
  ['Rui', 'Pari', 'Kaju'].forEach((n, i) => { const [x, z] = P(grids.petting, pcx - 3 + i * 1.3, E.petting.z1 - 2.6 + (i % 2) * 0.6); const r = addQuad('rabbit', n, x, z, 'petting'); if (i % 2) r.body.mesh.material.color.set(0xa08060); });
  ['Pista', 'Kishmish'].forEach((n, i) => { const [x, z] = P(grids.petting, pcx + 0.4 + i * 0.9, E.petting.z1 - 1.4); addQuad('guineapig', n, x, z, 'petting'); });
  { const [x, z] = P(grids.petting, pcx + 3.2, E.petting.z0 + 1.6); addQuad('tortoise', 'Dheemi', x, z, 'petting'); }
  await ctx.yield();
  // dogs on leads with owners strolling the garden walk
  const routes = [[[PARK.x0 + 3, WALK.z + 0.3], [WALL.gateX - 3, WALK.z + 0.3]], [[WALL.gateX + 3, WALK.z + 0.3], [E.aviary.x0 - 3, WALK.z + 0.3]]];
  const owners = [];
  [['golden', 'Bella'], ['labrador', 'Kalu']].forEach(([k, n], i) => {
    const r = routes[i]; const x = r[0][0] + (r[1][0] - r[0][0]) * (0.3 + i * 0.3);
    const owner = createHumanoid({ rng: ctx.rng('owner' + i), gender: i === 1 ? 'f' : 'm', hijab: i === 1 ? 0x6a2a4a : undefined, outfit: { top: [0x3a6a8a, 0xd8c8a8][i], bottom: [0x2a2a30, 0xd8c8a8][i] } });
    owner.root.position.set(x, 0, r[0][1]); group.add(owner.root);
    const dog = addQuad(k, n, x + 1, r[0][1] + 0.6, 'park', { leashed: true });
    const lineG = new THREE.BufferGeometry(); lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const lead = new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: [0xc81e1e, 0x2a6ac8][i] })); lead.frustumCulled = false; group.add(lead);
    const o = { h: owner, route: r, dir: 1, t: 0.3 + i * 0.3, dog, lead, pause: 0 };
    dog.leash = o; owners.push(o);
  });
  await ctx.yield();
  // cats dozing on benches and the chabutra
  const catKeys = [['ginger', 'Mano'], ['calico', 'Phool'], ['black', 'Kali']];
  const seats = benches.slice().sort((a, b) => a.x - b.x);
  catKeys.forEach(([k, n], i) => {
    const b = seats[(i * 3 + (i === 0 ? 0 : 1)) % seats.length];
    const off = (i % 2 ? 0.45 : -0.45);
    const x = b.x + Math.cos(b.yaw) * off, z = b.z - Math.sin(b.yaw) * off;
    const c = addQuad(k, n, x, z, 'park', { fixedY: b.seatY, perched: true });
    c.body.root.rotation.y = b.yaw + (i % 2 ? 0.9 : -0.6); c.heading = c.body.root.rotation.y;
  });
  await ctx.yield();
  // ponies: Badal is led round the ring by a groom (rideable); Chandni rests at the stable
  const grooms = [];
  { const i0 = 0; const [x, z] = track[i0];
    const h = addQuad('pony1', 'Badal', x, z, 'ring', { onTrack: true, trackI: i0, rideable: true });
    const g = createHumanoid({ rng: ctx.rng('groomBadal'), outfit: { top: 0x12509e, bottom: 0x2a2a30 }, cap: 0x12509e }); g.root.position.set(x, 0, z); group.add(g.root);
    grooms.push({ h: g, horse: h }); h.groom = grooms[0]; }
  { const sx = (STABLE.x0 + STABLE.x1) / 2, sz = (STABLE.z0 + STABLE.z1) / 2; addQuad('pony2', 'Chandni', sx, sz, 'stable', { homeR: 1.2 }); }
  await ctx.yield();
  // palm squirrels near tree trunks in the garden
  const sqTrees = tr.filter((t) => inRect(PARK, t.x, t.z) && !inRect(E.aviary, t.x, t.z, 1) && t.species !== 'datePalm').slice(0, 3);
  sqTrees.forEach((t, i) => { const p = nearestWalkable(grids.park, t.x + 1.2, t.z + 0.6) || [t.x + 1.5, t.z]; addQuad('squirrel', `Gilehri ${i + 1}`, p[0], p[1], 'park', { homeR: 3, tree: t }); });
  await ctx.yield();
  // birds: mallards on the pond, peafowl in the aviary with the parrots and birds-of-paradise, a hoopoe on the picnic lawn
  const lp = (a, e) => [LAKE.cx + Math.cos(a) * LAKE.rx * e, LAKE.cz + Math.sin(a) * LAKE.rz * e];
  [['mallard', 'Bitto'], ['mallardF', 'Bano'], ['mallardF', 'Guddi']].forEach(([k, n], i) => { const [x, z] = P(lakeGrid, ...lp(2.4 + i * 0.5, 0.6)); addBird(k, n, x, z, 'lake', { swim: true, y: WATER_Y }); });
  { const [x, z] = P(grids.aviary, avx + 1.2, avz + 1.5); addBird('peacock', 'Mor', x, z, 'aviary', { homeR: 2.6 }); }
  { const [x, z] = P(grids.aviary, avx - 1.2, avz + 2.2); addBird('peahen', 'Morni', x, z, 'aviary', { homeR: 2.6 }); }
  { const [x, z] = P(grids.park, (PICNIC.x0 + PICNIC.x1) / 2 - 2, PICNIC.z0 + 3); addBird('hoopoe', 'Hudhud', x, z, 'park', { homeR: 3 }); }
  const perchPts = perches.map(([a, b]) => a.clone().lerp(b, 0.6));
  [['bop', 'Raggi'], ['macaw', 'Neelu'], ['macaw2', 'Laali']].forEach(([k, n], i) => { const p = perchPts[(i * 2 + 1) % perchPts.length]; addBird(k, n, p.x, p.z, 'aviary', { perch: p.clone(), y: p.y, aviary: true }); });
  await ctx.yield();

  /* ---------------- instanced small creatures */
  const pool = createBirdPool(80, 'small-birds'); group.add(pool.mesh);
  const small = []; // {kind, x,y,z, home, state, t, vx, vz, col, perch}
  const addSmall = (kind, n, col, area, opts = {}) => { for (let i = 0; i < n; i++) { const idx = small.length; const p = opts.pick ? opts.pick(i) : randomWalkable(grids.park, rng, area[0], area[1], area[2]) || [area[0], area[1]];
    small.push({ idx, kind, x: p[0], y: opts.y ?? 0, z: p[1], hx: p[0], hz: p[1], st: 'hop', t: rng() * 3, tx: p[0], tz: p[1], yaw: rng() * 6.28, s: opts.s ?? 0.12, aviary: !!opts.aviary, perchY: opts.y, flyT: 0, vocal: opts.vocal });
    pool.colours(idx, col[0], col[1], col[2]); } };
  addSmall('myna', 4, [0x3a2a1e, 0x2a1e14, 0x111111], [(PICNIC.x0 + PICNIC.x1) / 2, PICNIC.z0 + 3, 5], { s: 0.24, vocal: 'myna' });
  addSmall('bulbul', 3, [0x6a5a4a, 0x4a3e32, 0x161616], [LAKE.cx, PARK.z1 - 1.5, 6], { s: 0.2, vocal: 'bulbul' });
  addSmall('sparrow', 6, [0x8a6a48, 0x6a4a30, 0x5a5048], [BANYAN.x + 4, BANYAN.z, 5], { s: 0.15, vocal: 'chirp' });
  addSmall('dove', 4, [0xb8a8a0, 0x9a8a84, 0xc8b8b0], [WALL.gateX, WALK.z + 1.2, 6], { s: 0.28, vocal: 'coo' });
  const avIn = (i) => { const p = perchPts[i % perchPts.length]; return [p.x + (rng() - 0.5) * 0.8, p.z + (rng() - 0.5) * 0.4]; };
  addSmall('parakeet', 5, [0x3ac84a, 0x2a9a3a, 0x3ac84a], null, { s: 0.3, aviary: true, y: 2.2, pick: avIn, vocal: 'squawk' });
  addSmall('cockatiel', 3, [0xb8b4a8, 0x9a968a, 0xe8c830], null, { s: 0.26, aviary: true, y: 2.0, pick: avIn, vocal: 'whistle' });
  addSmall('lovebird', 5, [0x48c060, 0x3a9a4a, 0xe8602a], null, { s: 0.18, aviary: true, y: 2.4, pick: avIn, vocal: 'chirp' });
  // koel & cuckoo perched high in garden trees
  const perchTrees = tr.filter((t) => ['banyan', 'peepal', 'neem', 'semal', 'amaltas'].includes(t.species) && inRect(PARK, t.x, t.z));
  [['koel', [0x101012, 0x0a0a0c, 0x101012]], ['cuckoo', [0x7a7e86, 0x5a5e66, 0x6a6e76]]].forEach(([k, col], i) => { const t = perchTrees[i % Math.max(1, perchTrees.length)] || { x: BANYAN.x, z: BANYAN.z };
    const idx = small.length; small.push({ idx, kind: k, x: t.x + 1.2, y: 4.6 + i, z: t.z + 0.8, hx: t.x, hz: t.z, st: 'perch', t: 0, tx: 0, tz: 0, yaw: i * 2, s: 0.34, perchY: 4.6 + i, tree: true, vocal: k === 'koel' ? 'koel' : 'cuckoo' }); pool.colours(idx, col[0], col[1], col[2]); });
  const smallCount = small.length; pool.mesh.count = smallCount;
  const NK = 8;
  const koi = createKoi(NK); group.add(koi.mesh);
  const koiS = Array.from({ length: NK }, () => { const p = randomWalkable(lakeGrid, rng) || [LAKE.cx - 4, LAKE.cz]; return { x: p[0], z: p[1], h: rng() * 6.28, tx: p[0], tz: p[1], t: 0, sp: 0.2 + rng() * 0.15, d: 0.03 + rng() * 0.04 }; });
  const NF = 16;
  const flies = createButterflies(NF); group.add(flies.mesh);
  const flyS = Array.from({ length: NF }, () => ({ cx: PARK.x0 + 4 + rng() * (PARK.x1 - PARK.x0 - 8), cz: PARK.z0 + 2 + rng() * (PARK.z1 - PARK.z0 - 4), r: 0.8 + rng() * 1.8, ph: rng() * 6.28, y: 0.6 + rng() * 1.2, sp: 0.4 + rng() * 0.6 }));
  const bats = createBats(6); group.add(bats.mesh);
  const batS = Array.from({ length: 6 }, () => ({ cx: LAKE.cx + (rng() - 0.5) * 30, cz: LAKE.cz + (rng() - 0.5) * 6, r: 3 + rng() * 6, ph: rng() * 6.28, y: 4 + rng() * 5, sp: 1.2 + rng() }));

  /* ---------------- per-animal motion */
  const tmp = V(), hand = V();
  const playerPos = () => ctx.playerPos;
  function goalPoint(a, env) {
    const h = a.habitat; const g = h.grid; const b = a.brain; const p = a.pos;
    switch (b.goal) {
      case 'random': return a.homeR ? randomWalkable(g, rng, a.home[0], a.home[1], a.homeR) : randomWalkable(g, rng, p.x, p.z, 7);
      case 'water': return a.homeR ? randomWalkable(g, rng, a.home[0], a.home[1], a.homeR) : nearestWalkable(g, h.water[0], h.water[1]);
      case 'shelter': case 'bed': return a.homeR ? [a.home[0], a.home[1]] : nearestWalkable(g, h.shelter[0], h.shelter[1]);
      case 'shade': return a.homeR ? [a.home[0], a.home[1]] : randomWalkable(g, rng, h.shade[0], h.shade[1], 2.5);
      case 'friend': { const f = a.followMum ? animals.find((o) => o.id === a.followMum) : animals.find((o) => o !== a && o.species === a.species && o.hab === a.hab); return f ? nearestWalkable(g, f.pos.x + 0.8, f.pos.z + 0.6) : null; }
      case 'player': { const pp = playerPos(); return nearestWalkable(g, pp.x, pp.z); }
      case 'away': { const th = env.threatPos; if (!th) return randomWalkable(g, rng, p.x, p.z, 6); const dx = p.x - th.x, dz = p.z - th.z, d = Math.hypot(dx, dz) || 1; return nearestWalkable(g, p.x + dx / d * 6, p.z + dz / d * 6); }
      default: return null;
    }
  }
  function threatFor(a, ctxThreat) { return ctxThreat; }
  function steer(a, dt, tx, tz, spd) {
    const p = a.pos; const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz); let dh = want - a.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const turn = (a.kind === 'bird' ? 4 : 2.6) * dt; a.heading += Math.max(-turn, Math.min(turn, dh));
    const slow = Math.abs(dh) > 1.2 ? 0.3 : 1;
    a.speed += (spd * slow - a.speed) * Math.min(1, dt * 3);
    const step = Math.min(d, a.speed * dt);
    const nx = p.x + Math.sin(a.heading) * step, nz = p.z + Math.cos(a.heading) * step;
    if (isWalkable(a.habitat.grid, nx, nz)) { p.x = nx; p.z = nz; } else { a.speed *= 0.5; a.path = null; }
    return d;
  }
  const speedFor = (a, pace) => {
    if (a.kind === 'bird') return [0, 0.35, 0.8, 1.6][pace] * (a.swim ? 0.8 : 1);
    const L = a.body.dims.legLen; return [0, gaitSpeed('walk', L) * 0.85, gaitSpeed('trot', L), gaitSpeed('canter', L)][pace] || 0;
  };

  const env = { hour: 12, storm: 0, rain: 0, heat: 0, threat: null, playerDist: 99, playerStill: true, offer: null, friendDist: 2, arrived: false, leashed: false, ridden: false };
  let lastPP = V(), stillT = 0;
  function brainTick(a, dt, glob) {
    const pp = playerPos(); const pd = Math.hypot(pp.x - a.pos.x, pp.z - a.pos.z);
    env.hour = glob.hour; env.storm = glob.storm; env.rain = glob.rain; env.heat = glob.heat; env.playerDist = pd; env.playerStill = glob.still;
    env.leashed = !!a.leashed; env.ridden = a === glob.ridden; env.arrived = !a.path && MOVING.has(a.brain.state);
    env.offer = a.offer && ctx.time < a.offer.until ? { food: a.offer.food, dist: pd } : null;
    env.threat = null; env.threatPos = null;
    if (glob.sprint && pd < 12 && !a.perched) { env.threat = { dist: pd, kind: 'sprint' }; env.threatPos = pp; }
    if (glob.drone) { const dd = Math.hypot(glob.drone.x - a.pos.x, glob.drone.z - a.pos.z) + Math.max(0, glob.drone.y - 3) * 0.6; if (dd < 25 && glob.drone.y < 14) { env.threat = { dist: dd, kind: 'drone' }; env.threatPos = glob.drone; } }
    if (a.aviary || a.perched) env.water = false;
    const prev = a.brain.state;
    think(a.brain, a.prof, env, dt, rng);
    if (a.brain.state !== prev || (MOVING.has(a.brain.state) && !a.path && a.brain.goal !== 'none')) {
      a.path = null;
      if (MOVING.has(a.brain.state) && !a.perched && !a.onTrack && !a.leashed && !a.aviary) {
        const gp = goalPoint(a, env);
        if (gp) { a.path = findPath(a.habitat.grid, a.pos.x, a.pos.z, gp[0], gp[1], 3000); a.pi = 0; }
      }
      // vocalise on some transitions
      const v = a.spec.vocal;
      if (v && v !== 'none' && ((a.brain.state === 'alert' || a.brain.state === 'play' || a.brain.state === 'display') && rng() < (ctx.settings.calm ? 0.3 : 0.7))) { a.vocal = v; a.vocalT = ctx.time; }
    }
    if (a.brain.state === 'approach' && a.brain.goal === 'player' && !a.aviary) { const gp = goalPoint(a, env); if (gp) { a.path = findPath(a.habitat.grid, a.pos.x, a.pos.z, gp[0], gp[1], 3000); a.pi = 0; } }
    // random idle vocal
    if (a.spec.vocal && a.spec.vocal !== 'none' && rng() < dt * (ctx.settings.calm ? 0.004 : 0.012)) { a.vocal = a.spec.vocal; a.vocalT = ctx.time; }
    a.state = a.brain.state; a.mood = a.brain.mood;
  }

  function moveQuad(a, dt, camD) {
    const b = a.brain, body = a.body, T = body.target, P = body.pose;
    const st = b.state;
    T.graze = (st === 'graze' || st === 'drink' || st === 'eat' || (st === 'forage' && a.speed < 0.3)) ? 1 : 0;
    T.lie = (st === 'rest' || st === 'sleep') ? 1 : 0;
    T.sit = (st === 'groom' || (st === 'idle' && (a.species === 'dog' || a.species === 'cat') && (a.brain.t % 20) > 9)) && a.species !== 'horse' && a.species !== 'deer' ? 1 : 0;
    T.alert = st === 'alert' ? 1 : 0;
    P.groom = st === 'groom' ? 1 : 0;
    P.jaw = st === 'eat' || (a.vocal && ctx.time - a.vocalT < 0.8) ? 1 : 0;
    const resp = b.response && b.now - b.responseT < 3 ? b.response : null;
    P.tailWag = resp === 'tailWag' || st === 'play' || (a.species === 'dog' && (st === 'approach' || st === 'follow')) ? 1 : a.species === 'dog' ? 0.25 : 0;
    P.earsBack = resp === 'earsBack' || st === 'flee' ? 1 : 0;
    P.tailRaise = st === 'alert' || st === 'play' ? 1 : 0;
    P.look = st === 'alert' || st === 'approach' || resp ? playerPos() : null; P.lookK += ((P.look ? 1 : 0) - P.lookK) * Math.min(1, dt * 3);
    if (resp === 'purr') P.jaw = 0;
    let spd = 0;
    if (a.leashed && a.leash) {
      const o = a.leash.h.root.position; const side = a.leash.dir;
      tmp.set(o.x + side * -1.1, 0, o.z + 0.75); // behind and beside the owner
      const d = Math.hypot(tmp.x - a.pos.x, tmp.z - a.pos.z);
      spd = d > 0.4 ? Math.min(3.5, 0.9 + d * 1.2) : 0;
      if (d > 0.2) steer(a, dt, tmp.x, tmp.z, spd); else { a.speed *= 0.8; a.heading += (a.leash.h.root.rotation.y - a.heading) * dt * 2; }
      // leashed dogs stay on the promenade (the owner's route), clamp to park
      a.pos.z = Math.max(PZ0 + 0.2, Math.min(PZ1, a.pos.z));
    } else if (a.onTrack && !(b.state === 'ridden')) {
      // led round the pony track by a groom (stop for sleep/eat/approach)
      const moving = b.state !== 'eat' && b.state !== 'sleep' && b.state !== 'approach' && b.state !== 'alert' && b.state !== 'flee' && b.state !== 'shelter' && !a.paused;
      if (moving) { const nxt = track[(a.trackI + 3) % track.length]; const d = steer(a, dt, nxt[0], nxt[1], 1.05); if (d < 1.2) a.trackI = (a.trackI + 1) % track.length; T.graze = 0; T.lie = 0; } else { a.speed *= 0.9; }
      if (b.state === 'approach' && b.goal === 'player') { const pp = playerPos(); const dd = Math.hypot(pp.x - a.pos.x, pp.z - a.pos.z); if (dd > 1.6) { a.heading = Math.atan2(pp.x - a.pos.x, pp.z - a.pos.z); } }
    } else if (a.perched) {
      a.speed = 0; if (MOVING.has(st)) { T.sit = 1; }
    } else if (a.path && a.pi < a.path.length) {
      const [tx, tz] = a.path[a.pi];
      spd = speedFor(a, b.pace);
      const d = steer(a, dt, tx, tz, spd);
      if (d < 0.25) { a.pi++; if (!a.path || a.pi >= a.path.length) a.path = null; /* steer() may already have dropped the path */ }
      if (updateStuck(a.stuck, a.pos.x, a.pos.z, true, dt)) { a.path = null; a.brain.t = a.brain.dur; }
    } else { a.speed *= Math.max(0, 1 - dt * 4); if (a.speed > 0.02) { a.pos.x += Math.sin(a.heading) * a.speed * dt; a.pos.z += Math.cos(a.heading) * a.speed * dt; if (!isWalkable(a.habitat.grid, a.pos.x, a.pos.z)) { a.pos.x -= Math.sin(a.heading) * a.speed * dt; a.pos.z -= Math.cos(a.heading) * a.speed * dt; a.speed = 0; } } }
    // stay inside the park: hard clamp (never leaves)
    a.pos.x = Math.max(PARK.x0 + 0.5, Math.min(PARK.x1 - 0.5, a.pos.x)); a.pos.z = Math.max(PZ0, Math.min(PZ1, a.pos.z));
    a.pos.y = a.fixedY !== undefined ? a.fixedY : ctx.groundAt(a.pos.x, a.pos.z);
    body.root.rotation.y = a.heading;
    body.update(dt, { near: camD });
  }

  function moveBird(a, dt) {
    const b = a.brain, body = a.body, P = body.pose; const st = b.state;
    P.display += ((st === 'display' ? 1 : 0) - P.display) * Math.min(1, dt * 1.5);
    P.preen += ((st === 'groom' ? 1 : 0) - P.preen) * Math.min(1, dt * 2);
    P.peck += ((st === 'graze' || st === 'forage' || st === 'eat' ? 1 : 0) * (Math.sin(ctx.time * 3 + a.home[0]) > 0 ? 1 : 0.2) - P.peck) * Math.min(1, dt * 5);
    P.look = st === 'alert' ? 1 : 0.3;
    P.flap += (((st === 'flee' && !a.swim && !a.aviary) || a.flying ? 1 : 0) - P.flap) * Math.min(1, dt * 4);
    if (a.aviary) {
      P.mode = 'perch'; a.pos.copy(a.perch);
      if (st === 'flee' || (st === 'wander' && b.t < 0.2)) { /* shuffle along the perch */ a.heading += 0.5; }
      body.root.rotation.y = a.heading; body.update(dt, 0); return;
    }
    if (a.swim) {
      P.mode = 'swim';
      if (st === 'approach' && b.goal === 'player') { const pp = playerPos(); const gp = nearestWalkable(lakeGrid, pp.x, pp.z); if (gp) { a.path = [gp]; a.pi = 0; } }
      if (a.path && a.pi < a.path.length) { const [tx, tz] = a.path[a.pi]; const d = steer(a, dt, tx, tz, speedFor(a, Math.max(1, b.pace))); if (d < 0.3) { a.pi++; if (!a.path || a.pi >= a.path.length) a.path = null; /* steer() may already have dropped the path */ } if (updateStuck(a.stuck, a.pos.x, a.pos.z, true, dt)) a.path = null; }
      else a.speed *= 0.95;
      a.pos.y = water ? water.heightAt(a.pos.x, a.pos.z) - 0.02 : WATER_Y;
      if (a.speed > 0.15 && water && rng() < dt * 1.2) water.addRipple(a.pos.x, a.pos.z, a.size > 0.8 ? 0.8 : 0.4);
    } else {
      P.mode = 'stand';
      if (a.path && a.pi < a.path.length) { const [tx, tz] = a.path[a.pi]; const d = steer(a, dt, tx, tz, speedFor(a, b.pace)); if (d < 0.25) { a.pi++; if (!a.path || a.pi >= a.path.length) a.path = null; /* steer() may already have dropped the path */ } if (updateStuck(a.stuck, a.pos.x, a.pos.z, true, dt)) a.path = null; }
      else a.speed *= 0.9;
      a.pos.y = ctx.groundAt(a.pos.x, a.pos.z);
    }
    a.pos.x = Math.max(PARK.x0 + 0.5, Math.min(PARK.x1 - 0.5, a.pos.x)); a.pos.z = Math.max(PZ0, Math.min(PZ1, a.pos.z));
    body.root.rotation.y = a.heading;
    body.update(dt, a.speed);
  }

  function moveOwners(dt) {
    for (const o of owners) {
      const [a, b] = o.route; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dog = o.dog; const dogLag = Math.hypot(dog.pos.x - o.h.root.position.x, dog.pos.z - o.h.root.position.z);
      const stop = o.pause > 0 || dogLag > 2.4 || dog.brain.state === 'eat' || (ctx.playerPos.distanceTo(o.h.root.position) < 1.6);
      if (o.pause > 0) o.pause -= dt; else if (rng() < dt * 0.02) o.pause = 4 + rng() * 6;
      const sp = stop ? 0 : 0.95;
      o.t += o.dir * sp * dt / L; if (o.t > 1) { o.t = 1; o.dir = -1; } if (o.t < 0) { o.t = 0; o.dir = 1; }
      o.h.root.position.set(a[0] + (b[0] - a[0]) * o.t, 0, a[1] + (b[1] - a[1]) * o.t);
      o.h.root.rotation.y = o.dir > 0 ? Math.atan2(b[0] - a[0], b[1] - a[1]) : Math.atan2(a[0] - b[0], a[1] - b[1]);
      o.h.speed = sp; o.h.setAnim(sp > 0.1 ? 'walk' : 'idle'); o.h.update(dt);
      // the lead: owner's hand to the dog's neck
      o.h.hand('R').getWorldPosition(hand);
      const nk = dog.body.bones.neck; nk.getWorldPosition(tmp);
      const pa = o.lead.geometry.attributes.position; pa.setXYZ(0, hand.x, hand.y, hand.z); pa.setXYZ(1, tmp.x, tmp.y, tmp.z); pa.needsUpdate = true;
    }
    for (const g of grooms) {
      const h = g.horse; const head = h.body.bones.head; head.getWorldPosition(tmp);
      const side = 0.7; const yaw = h.heading;
      const gx = h.pos.x + Math.cos(yaw) * side + Math.sin(yaw) * 0.6, gz = h.pos.z - Math.sin(yaw) * side + Math.cos(yaw) * 0.6;
      const show = h.brain.state !== 'ridden';
      g.h.root.visible = show;
      g.h.root.position.set(gx, ctx.groundAt(gx, gz), gz); g.h.root.rotation.y = yaw; g.h.speed = h.speed; g.h.setAnim(h.speed > 0.15 ? 'walk' : 'idle'); g.h.update(dt);
    }
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), p3 = V();
  function updateSmall(dt, t, glob) {
    const pp = playerPos();
    for (const b of small) {
      if (b.tree) { // koel/cuckoo perched, a little head turn
        pool.set(b.idx, b.x, b.y, b.z, b.yaw + Math.sin(t * 0.5 + b.idx) * 0.4, 0, b.s, 0, 1); continue;
      }
      b.t -= dt;
      const pd = Math.hypot(pp.x - b.x, pp.z - b.z);
      const scare = (glob.sprint && pd < 6) || pd < 1.6 || (glob.drone && Math.hypot(glob.drone.x - b.x, glob.drone.z - b.z) < 14 && glob.drone.y < 12);
      if (scare && b.st !== 'fly' && !b.aviary) { b.st = 'fly'; b.flyT = 2.5 + rng() * 2; const a = Math.atan2(b.x - pp.x, b.z - pp.z) + (rng() - 0.5); b.vx = Math.sin(a) * 4; b.vz = Math.cos(a) * 4; if (b.vocal) { /* alarm */ } }
      if (b.aviary) {
        if (b.t < 0) { b.t = 2 + rng() * 6; const p = perchPts[Math.floor(rng() * perchPts.length)]; b.tx = p.x + (rng() - 0.5) * 0.8; b.tz = p.z + (rng() - 0.5) * 0.3; b.ty = p.y + 0.05; b.st = 'fly'; }
        if (b.st === 'fly') { const dx = b.tx - b.x, dz = b.tz - b.z, dy = (b.ty ?? b.y) - b.y; const d = Math.hypot(dx, dz, dy); if (d < 0.1) { b.st = 'perch'; } else { const sp = Math.min(d, 3 * dt); b.x += dx / d * sp; b.z += dz / d * sp; b.y += dy / d * sp + Math.sin(Math.min(1, d) * 3.14) * dt * 0.5; b.yaw = Math.atan2(dx, dz); } }
        pool.set(b.idx, b.x, b.y, b.z, b.yaw, 0, b.s, b.st === 'fly' ? 1 : 0, b.st === 'fly' ? 0 : 1, b.idx * 1.3, 26);
        continue;
      }
      if (b.st === 'fly') {
        b.flyT -= dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.min(4, b.y + dt * 2.5);
        if (b.x < PARK.x0 + 1 || b.x > PARK.x1 - 1) b.vx = -b.vx; if (b.z < PZ0 || b.z > PZ1) b.vz = -b.vz;
        b.yaw = Math.atan2(b.vx, b.vz);
        if (b.flyT < 0) { const p = randomWalkable(grids.park, rng, b.hx, b.hz, 7); if (p) { b.tx = p[0]; b.tz = p[1]; } b.st = 'land'; }
        pool.set(b.idx, b.x, b.y, b.z, b.yaw, -0.1, b.s, 1, 0, b.idx * 1.7, 24); continue;
      }
      if (b.st === 'land') { const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz); b.yaw = Math.atan2(dx, dz); const sp = Math.min(d, 3.5 * dt); if (d > 0.05) { b.x += dx / d * sp; b.z += dz / d * sp; } b.y = Math.max(0, b.y - dt * 1.6); if (b.y <= 0 && d < 0.2) b.st = 'hop'; pool.set(b.idx, b.x, b.y, b.z, b.yaw, 0.15, b.s, 0.8, 0.2, b.idx, 20); continue; }
      // hop & peck on the ground
      if (b.t < 0) { b.t = 0.6 + rng() * 1.8; const a = rng() * 6.28; const nx = b.x + Math.sin(a) * 0.35, nz = b.z + Math.cos(a) * 0.35; if (isWalkable(grids.park, nx, nz) && Math.hypot(nx - b.hx, nz - b.hz) < 6) { b.tx = nx; b.tz = nz; b.yaw = a; b.hopT = 0.25; } }
      let y = 0;
      if (b.hopT > 0) { b.hopT -= dt; const k = 1 - b.hopT / 0.25; b.x += (b.tx - b.x) * Math.min(1, dt * 8); b.z += (b.tz - b.z) * Math.min(1, dt * 8); y = Math.sin(Math.min(1, k) * Math.PI) * 0.06; }
      const peck = Math.max(0, Math.sin(t * 6 + b.idx * 2)) > 0.85 ? 0.5 : 0;
      pool.set(b.idx, b.x, ctx.groundAt(b.x, b.z) + y, b.z, b.yaw, peck, b.s, 0, 1);
    }
    pool.commit();
    // koi: cruise between random points, startle away from ripples near the player
    for (let i = 0; i < koiS.length; i++) {
      const k = koiS[i]; k.t -= dt;
      if (k.t < 0 || Math.hypot(k.tx - k.x, k.tz - k.z) < 0.4) { const p = randomWalkable(lakeGrid, rng, k.x, k.z, 6); if (p) { k.tx = p[0]; k.tz = p[1]; } k.t = 6 + rng() * 6; }
      const want = Math.atan2(k.tx - k.x, k.tz - k.z); let dh = want - k.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); k.h += dh * Math.min(1, dt * 1.2);
      const nx = k.x + Math.sin(k.h) * k.sp * dt, nz = k.z + Math.cos(k.h) * k.sp * dt; if (isWalkable(lakeGrid, nx, nz)) { k.x = nx; k.z = nz; } else k.t = 0;
      e.set(0, k.h, 0); q.setFromEuler(e); p3.set(k.x, WATER_Y - 0.06 - k.d, k.z); s1.setScalar(0.75 + (i % 4) * 0.1); m4.compose(p3, q, s1); koi.mesh.setMatrixAt(i, m4);
    }
    koi.mesh.instanceMatrix.needsUpdate = true;
    // butterflies by day, bats at dusk
    const day = 1 - glob.night, dusk = glob.dusk;
    for (let i = 0; i < flyS.length; i++) {
      const f = flyS[i]; const a = t * f.sp + f.ph; const vis = day > 0.5 && glob.rain < 0.2 ? 1 : 0;
      p3.set(f.cx + Math.cos(a) * f.r + Math.sin(a * 2.3) * 0.4, f.y + Math.sin(a * 3.1) * 0.25, f.cz + Math.sin(a) * f.r * 0.7); e.set(0, -a, 0); q.setFromEuler(e); s1.setScalar(vis);
      m4.compose(p3, q, s1); flies.mesh.setMatrixAt(i, m4);
    }
    flies.mesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < batS.length; i++) {
      const f = batS[i]; const a = t * f.sp + f.ph;
      p3.set(f.cx + Math.cos(a) * f.r + Math.sin(a * 3.7) * 1.2, f.y + Math.sin(a * 2.1), f.cz + Math.sin(a) * f.r * 0.6); e.set(0, -a + Math.PI / 2, Math.sin(a * 5) * 0.3); q.setFromEuler(e); s1.setScalar(dusk > 0.2 ? 1.5 : 0);
      m4.compose(p3, q, s1); bats.mesh.setMatrixAt(i, m4);
    }
    bats.mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------- the update */
  let brainAcc = 0;
  const glob = { hour: 12, storm: 0, rain: 0, heat: 0, still: true, sprint: false, drone: null, ridden: null, night: 0, dusk: 0 };
  const camP = V();
  function update(dt, t, ridden) {
    const W = ctx.services.weather; const w = W?.get?.() || {};
    glob.hour = w.hour ?? 12; glob.storm = w.storm ?? 0; glob.rain = w.rain ?? 0; glob.night = w.night ?? 0;
    const el = W?.state?.sunEl ?? 30; glob.heat = el > 55 && (w.temp ?? 30) > 32 ? 0.9 : el > 45 ? 0.5 : 0.1;
    glob.dusk = el < 4 && el > -12 && (w.hour ?? 12) > 12 ? 1 : 0;
    const pp = ctx.playerPos; const mv = pp.distanceTo(lastPP); lastPP.copy(pp); stillT = mv < 0.02 ? stillT + dt : 0;
    glob.still = stillT > 1.5; glob.sprint = ctx.mode === 'foot' && (ctx.player?.speed ?? 0) > 3.6;
    const dr = ctx.mode === 'drone' ? ctx.services.vehicles?.drone?.pos : null; glob.drone = dr && dr.y < 30 ? dr : null;
    glob.ridden = ridden;
    brainAcc += dt;
    const tick = brainAcc >= 0.125; if (tick) { for (const a of animals) if (a !== ridden || true) brainTick(a, brainAcc, glob); brainAcc = 0; }
    camP.copy(ctx.camera.position);
    for (const a of animals) {
      if (a === ridden) continue;
      const camD = camP.distanceTo(a.pos);
      if (a.kind === 'quad') moveQuad(a, dt, camD); else moveBird(a, dt);
    }
    moveOwners(dt);
    updateSmall(dt, t, glob);
  }

  return {
    group, animals, owners, grooms, grids, lakeGrid, small, smallCount, pool, update, glob, track,
    dispose() { for (const a of animals) a.body.dispose(); for (const o of owners) o.h.dispose(); for (const g of grooms) g.h.dispose(); pool.dispose(); koi.dispose(); flies.dispose(); bats.dispose(); ctx.scene.remove(group); },
  };
}
