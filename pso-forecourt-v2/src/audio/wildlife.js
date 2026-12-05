// BIRDS (R10) and ANIMALS (R17). Spatial calls at bird/animal positions. Birds come
// from the park service (animals + flocks) when present; otherwise singers perch in
// trees from the flora service, else at fixed park/frontage positions. Koel and
// cuckoo answer each other from different trees (dawn peak, silent in storms);
// the spotted owlet and crickets take over at dusk and night. Park animals speak
// when their `vocal` field changes and when petted or fed; volume and pitch
// follow size and mood. No animal sound is ever distressed: welfare first.
import { RECIPES } from '../sim/soundrecipes.js';
import { ZONES, SITE, ROAD } from '../site/plan.js';
import { ENCLOSURES, PICNIC } from '../world/park/layout.js';
import { birdActivity, BIRD_GROUP, recipeForAnimal, sizeRate, moodGain } from './mixmath.js';
import { getTrees } from './ambience.js';

const BIRDS = ['koel', 'cuckoo', 'hawkCuckoo', 'parakeet', 'crow', 'myna', 'bulbul', 'magpieRobin', 'sparrow', 'laughingDove', 'hoopoe', 'peafowl', 'owlet', 'kite', 'pigeon', 'duck', 'swan'];
const INTERVAL = { koel: [9, 22], cuckoo: [10, 24], hawkCuckoo: [14, 30], parakeet: [6, 16], crow: [7, 18], myna: [6, 14], bulbul: [5, 12], magpieRobin: [6, 14], sparrow: [4, 10], laughingDove: [8, 18], hoopoe: [10, 22], peafowl: [25, 60], owlet: [10, 25], kite: [15, 35], pigeon: [8, 18], duck: [12, 30], swan: [20, 45] };
// ambient singer roster (used when the park does not provide that species)
const ROSTER = [['koel', 2], ['cuckoo', 2], ['hawkCuckoo', 1], ['bulbul', 2], ['myna', 2], ['magpieRobin', 1], ['sparrow', 3], ['laughingDove', 2], ['hoopoe', 1], ['crow', 2], ['parakeet', 2], ['owlet', 1], ['kite', 1], ['pigeon', 2], ['peafowl', 1], ['duck', 2], ['swan', 1]];

export function createWildlife(ctx, E) {
  const rng = ctx.rng('audio-wildlife');
  const L = E.listener;
  const between = (a, b) => a + (b - a) * rng();
  let singers = null, rosterKey = '';
  const lake = ZONES.lake;

  function perch(species, i, trees) {
    if (species === 'duck' || species === 'swan') { const a = rng() * Math.PI * 2; return { x: lake.cx + Math.cos(a) * lake.rx * 0.6, y: 0.3, z: lake.cz + Math.sin(a) * lake.rz * 0.6 }; }
    const S = SITE, P = ZONES.park, C = ZONES.canopy, B = ZONES.building, span = (a, b) => a + rng() * (b - a);
    if (species === 'kite') return { x: span(S.x0, S.x1), y: 45 + rng() * 25, z: span(S.z0, S.z1) };
    if (species === 'pigeon') { const e = rng() < 0.5 ? C.z0 : C.z1; return { x: span(C.x0 + 2, C.x1 - 2), y: C.roof + 0.2, z: e }; } // canopy roof edge
    if (species === 'sparrow') return { x: span(B.x0 + 2, B.x1 - 2), y: B.h + 0.3, z: B.z0 + 0.4 }; // building parapet
    // peafowl call from the aviary, the hoopoe forages on the picnic lawn (park layout data; plan-derived)
    if (species === 'peafowl') { const A = ENCLOSURES.aviary; return { x: span(A.x0 + 1, A.x1 - 1), y: 0.6, z: span(A.z0 + 0.5, A.z1 - 0.5) }; }
    if (species === 'hoopoe') return { x: span(PICNIC.x0 + 1, PICNIC.x1 - 1), y: 0.3, z: span(PICNIC.z0 + 0.5, PICNIC.z1 - 0.5) };
    const roadZ = (ROAD.footSouth.z0 + ROAD.footSouth.z1) / 2;
    if (species === 'crow') { const t = trees.filter((q) => q.z < ZONES.frontage.z1); const q = t.length ? t[Math.floor(rng() * t.length)] : { x: span(S.x0, S.x1), z: roadZ }; return { x: q.x, y: 7, z: q.z }; }
    const parkTrees = trees.filter((q) => q.z > ZONES.parkWall.z - 2);
    const pool = parkTrees.length > 4 ? parkTrees : trees;
    const q = pool.length ? pool[Math.floor(((i * 0.618 + rng()) % 1) * pool.length)] : { x: span(P.x0, P.x1), z: (P.z0 + P.z1) / 2 };
    return { x: q.x + (rng() - 0.5) * 2, y: 6 + rng() * 4, z: q.z + (rng() - 0.5) * 2 };
  }
  function build() {
    const park = ctx.services.park, animals = Array.isArray(park?.animals) ? park.animals : [];
    const provided = new Set(animals.map((a) => recipeForAnimal(a.species, a.breed)).filter((n) => n && BIRDS.includes(n)));
    const key = [...provided].sort().join(',') + '|' + (ctx.services.flora?.trees?.length || 0);
    if (key === rosterKey && singers) return; rosterKey = key;
    const trees = getTrees(ctx); singers = [];
    for (const [sp, n] of ROSTER) {
      if (provided.has(sp)) continue; // the park animates this species: it speaks from its own position
      for (let i = 0; i < n; i++) singers.push({ sp, pos: perch(sp, singers.length, trees), next: 2 + rng() * 20, partner: null, busyUntil: 0 });
    }
    // call-and-response pairs: koel↔koel, cuckoo↔cuckoo, koel↔cuckoo, in different trees
    const pairUp = (a, b) => { if (a && b && a !== b) { a.partner = b; b.partner = a; } };
    const ks = singers.filter((s) => s.sp === 'koel'), cs = singers.filter((s) => s.sp === 'cuckoo');
    pairUp(ks[0], ks[1]); pairUp(cs[0], cs[1]);
    if (ks[0] && cs[0] && !ks[0].partner) pairUp(ks[0], cs[0]);
  }
  function call(sp, pos, { gain = 1, rate = 1, when } = {}) {
    if (!RECIPES[sp]) return 0;
    const h = E.play(sp, { pos, gain, rate: rate * between(0.97, 1.03), when, prio: sp === 'peafowl' || sp === 'koel' || sp === 'cuckoo' ? 2 : 1 });
    return h?.src?.buffer ? h.src.buffer.duration / (rate || 1) : 0;
  }

  // ---------------- park animals: vocal changes, petting, feeding, hoofbeats
  const lastVocal = new Map(), nextIdle = new Map(), hoofT = new Map();
  const animalPos = (a) => { const p = a?.pos || a?.position || a?.root?.position; return p && Number.isFinite(p.x) ? { x: p.x, y: (p.y ?? 0) + 0.6, z: p.z } : null; };
  function speakAnimal(a, vocalHint, gainMul = 1) {
    if (ctx.settings.animalFree) return 0;
    const name = recipeForAnimal(a.species, a.breed, vocalHint ?? a.vocal); if (!name) return 0;
    const pos = animalPos(a); if (!pos) return 0;
    const g = moodGain(a.mood) * gainMul * (ctx.settings.calm ? 0.7 : 1);
    return call(name, pos, { gain: g, rate: sizeRate(a.size ?? a.scale ?? 1) });
  }
  const findAnimal = (p) => {
    if (!p) return null; if (p.animal) return p.animal;
    const list = ctx.services.park?.animals || [];
    return list.find((a) => a.id === p.id || a.id === p.animalId || (p.name && a.name === p.name)) || (p.species ? { species: p.species, breed: p.breed, pos: p.pos } : null);
  };
  ctx.bus.on('animal:petted', (p) => {
    if (!E.ready) return; const a = findAnimal(p); if (!a) return;
    const s = `${a.species} ${a.breed || ''}`.toLowerCase();
    if (/cat|kitten/.test(s)) { speakAnimal(a, 'purr', 1); if (rng() < 0.5) speakAnimal(a, 'trill', 0.6); ctx.caption?.('(purring)', a.name || 'Cat'); }
    else if (/horse|pony|marwari|arabian/.test(s)) speakAnimal(a, 'nicker');
    else if (/dog|retriever|husky|corgi|pug|chow|beagle|shepherd|labrador/.test(s)) { const pos = animalPos(a); if (/pug/.test(s)) speakAnimal(a, 'snort'); else if (/husky/.test(s)) speakAnimal(a, 'talk', 0.6); else if (pos) call('dogPug', pos, { gain: 0.35, rate: 0.9 }); } // happy snuffle
    else if (/parrot/.test(s)) speakAnimal(a, 'whistle');
    else if (/deer|fawn/.test(s)) speakAnimal(a, 'mew', 0.6);
    else speakAnimal(a, null, 0.6);
  });
  ctx.bus.on('animal:fed', (p) => {
    if (!E.ready) return; const a = findAnimal(p); if (!a) return;
    const s = `${a.species} ${a.breed || ''}`.toLowerCase();
    if (/horse|pony|marwari|arabian/.test(s)) speakAnimal(a, 'nicker');
    else if (/cat/.test(s)) speakAnimal(a, 'chirp');
    else if (/parrot/.test(s)) speakAnimal(a, rng() < 0.5 ? 'mimic' : 'whistle');
    else if (/dog|retriever|husky|corgi|pug|chow|beagle|shepherd|labrador/.test(s)) speakAnimal(a, 'woof', 0.6);
    else speakAnimal(a, null, 0.8);
  });
  function animals(t) {
    const list = ctx.services.park?.animals; if (!Array.isArray(list) || ctx.settings.animalFree) return;
    for (const a of list) {
      const pos = animalPos(a); if (!pos) continue;
      const d = Math.hypot(pos.x - L.x, pos.z - L.z); if (d > 160) continue;
      const v = a.vocal ?? null, prev = lastVocal.get(a);
      if ('vocal' in a) { if (v && v !== prev) speakAnimal(a, v); lastVocal.set(a, v); }
      else { // the park does not drive vocals: occasional, calm idle calls
        const n = nextIdle.get(a) ?? t + 10 + rng() * 60;
        if (t > n) { if (a.state !== 'sleep' && a.state !== 'sleeping' && rng() < 0.5) speakAnimal(a, null, 0.7); nextIdle.set(a, t + 40 + rng() * 90); } else nextIdle.set(a, n);
      }
      // hoofbeats for moving horses
      const s = `${a.species} ${a.breed || ''}`.toLowerCase();
      if (/horse|pony|marwari|arabian/.test(s) && d < 40) {
        const sp = Math.abs(a.speed ?? (/walk|trot|ride|move/.test(String(a.state)) ? 1.4 : 0));
        if (sp > 0.3 && t > (hoofT.get(a) ?? 0)) { const hard = Math.hypot(pos.x - lake.cx, pos.z - lake.cz) > 40 && pos.z < 40; call(hard ? 'hoofHard' : 'hoofSoft', { x: pos.x, y: 0.1, z: pos.z }, { rate: Math.min(1.8, 0.8 + sp * 0.25), gain: 0.8 }); hoofT.set(a, t + 1.8 / Math.min(1.8, 0.8 + sp * 0.25)); }
      }
    }
  }
  // birds the park animates itself, plus flocks
  const parkBirdNext = new Map();
  function parkBirds(t, hour, w) {
    const P = ctx.services.park; const list = [...(Array.isArray(P?.animals) ? P.animals : []), ...(Array.isArray(P?.flocks) ? P.flocks : [])];
    for (const a of list) {
      const sp = recipeForAnimal(a.species, a.breed); if (!sp || !BIRDS.includes(sp) || 'vocal' in a) continue;
      const pos = animalPos(a) || (a.center && { x: a.center.x, y: a.center.y ?? 10, z: a.center.z }); if (!pos) continue;
      const n = parkBirdNext.get(a) ?? t + rng() * 10;
      if (t > n) { const act = birdActivity(BIRD_GROUP[sp] || 'song', hour, { storm: w.storm, rain: w.rain, calm: ctx.settings.calm }); if (rng() < act) call(sp, pos, { gain: 0.9 }); const [a0, a1] = INTERVAL[sp] || [8, 20]; parkBirdNext.set(a, t + between(a0, a1) / (0.4 + act)); } else parkBirdNext.set(a, n);
    }
  }

  let t = 0;
  function update(dt) {
    t += dt; if (!E.ready) return;
    build();
    const w = ctx.services.weather?.get?.() || { hour: 7, storm: 0, rain: 0 };
    const hour = w.hour ?? 7;
    for (const s of singers) {
      if (t < s.next) continue;
      const act = birdActivity(BIRD_GROUP[s.sp] || 'song', hour, { storm: w.storm || 0, rain: w.rain || 0, calm: ctx.settings.calm });
      const [a0, a1] = INTERVAL[s.sp];
      const d = Math.hypot(s.pos.x - L.x, s.pos.z - L.z);
      if (act > 0.02 && rng() < act && d < (RECIPES[s.sp].range || 100) && t >= s.busyUntil) {
        const dur = call(s.sp, s.pos, { gain: 0.8 + 0.3 * act });
        s.busyUntil = t + dur;
        // the partner answers from its tree after this bout
        if (s.partner && rng() < 0.75 && dur > 0) { s.partner.next = Math.max(t + dur + between(0.8, 2.6), s.partner.busyUntil); s.partner.answering = true; }
      }
      s.next = t + between(a0, a1) / (0.35 + act) * (s.answering ? 1.5 : 1); s.answering = false;
    }
    parkBirds(t, hour, w);
    animals(t);
  }
  return { update, speakAnimal, get singers() { return singers || []; }, BIRDS };
}
