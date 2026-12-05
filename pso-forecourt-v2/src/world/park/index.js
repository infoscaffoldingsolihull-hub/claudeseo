// PSO BAGH — the family garden behind the 2.4 m parking wall (ZONES.parkWall):
// structures, the pond with its fountain and falls (src/engine/water.js),
// decor and lights, and the resident animals (src/fauna/*). See docs/PARK.md.
// API (ctx.services.park):
//   { animals:[{id, species, breed, name, pos, mood, state, size, vocal, vocalT}], water, flocks, waterfall,
//     addRipple(x,z,s), interact{feed,startPet,stopPet,startRide,dismount,openMenu}, feedable(), feedCheck(a, food) }
// Welfare rule §1.7: no harm, species-appropriate food only, satiety refuses
// overfeeding, no whips, animals never leave the park, animal-free mode hides all.
import { createWater } from '../../engine/water.js';
import { buildStructures } from './structures.js';
import { buildDecor } from './decor.js';
import { createFauna } from '../../fauna/manager.js';
import { createFlocks } from '../../fauna/flocks.js';
import { installAnimalInteraction } from '../../fauna/interact.js';
import { offerFood } from '../../sim/animal.js';
import { PARK, WALL, LAKE, WATER_Y, ISLAND, FALLS, BANYAN, PATHS, WALK, POND_LOOP, PLAYGROUND, GATE_PLAZA, STABLE, DECK, ENCLOSURES, CHABUTRA, ROCKS, trackLine, parkGround, lakeE, ringDist, RING } from './layout.js';

export async function installPark(ctx) {
  const rng = ctx.rng('park');
  // trees from the flora agent (ctx.services.flora.trees), read defensively
  const ft = ctx.services.flora?.trees;
  let trees = Array.isArray(ft) ? ft.filter((t) => t && Number.isFinite(t.x) && Number.isFinite(t.z) && t.z > PARK.z0 - 1 && t.z < PARK.z1 + 1 && t.x > PARK.x0 - 1 && t.x < PARK.x1 + 1).map((t) => ({ species: t.species, x: t.x, z: t.z })) : [];
  if (!trees.some((t) => t.species === 'banyan')) trees.push({ species: 'banyan', x: BANYAN.x, z: BANYAN.z });
  const track = trackLine(trees);
  ctx.groundFns.push(parkGround);

  // keep the flora agent's grass off paths, the track, the lake, pens and the playground
  const fl = ctx.services.flora;
  if (fl?.maskGrass) {
    const mk = (m) => { try { fl.maskGrass(m); } catch { /* flora may not have grass on this tier */ } };
    const strip = (p) => ({ x0: p.x0, x1: p.x1, z0: p.z - p.w / 2, z1: p.z + p.w / 2 });
    for (const r of [strip(WALK), strip(POND_LOOP), PLAYGROUND, GATE_PLAZA, STABLE, DECK, ENCLOSURES.aviary]) mk({ rect: r });
    for (const pts of PATHS) mk({ path: { pts, width: 1.5 } });
    mk({ fn: (x, z) => ringDist(x, z) < RING.w / 2 + 0.1 });
    mk({ fn: (x, z) => lakeE(x, z) < 1.04 || Math.hypot(x - ROCKS.x, z - ROCKS.z) < ROCKS.rz + 0.2 });
    mk({ circle: { x: CHABUTRA.x, z: CHABUTRA.z, r: CHABUTRA.r + 0.1 } });
  }
  const S = await buildStructures(ctx, trees, track);
  await ctx.yield();
  const decor = buildDecor(ctx, S, trees, rng);
  await ctx.yield();
  const water = createWater(ctx, LAKE, { y: WATER_Y, island: ISLAND, waterfall: { x: FALLS.x, z: FALLS.z, top: FALLS.top, width: FALLS.width, fx: FALLS.fx } });
  if (ctx.tier) water.setTier(ctx.tier);
  await ctx.yield();
  const fauna = await createFauna(ctx, { trees, track, benches: S.benches, perches: S.perches, water });
  const flocks = createFlocks(ctx, { centre: [0, 0, 10], roost: [BANYAN.x, 14, BANYAN.z] });
  const interact = installAnimalInteraction(ctx, fauna);

  ctx.addArea('park', 'PSO Bagh (family garden)', { x0: PARK.x0, x1: PARK.x1, z0: WALL.z, z1: PARK.z1 });
  ctx.addInsight('park', { x: WALL.gateX, y: 2.2, z: (PARK.z0 + PARK.z1) / 2 });

  // animal-free mode hides every animal (and the instanced creatures / flocks)
  const applyA11y = () => {
    const off = !!ctx.settings.animalFree;
    fauna.group.visible = !off;
    flocks.setEnabled(!off);
    if (decor.setAnimals) decor.setAnimals(!off);
  };
  applyA11y();
  ctx.bus.on?.('a11y:change', applyA11y);
  ctx.bus.on?.('tier:change', (t) => water.setTier(t));

  // water + decor every frame; the fauna only within ~90 m of the park
  const night = () => { const w = ctx.services.weather?.get?.() || {}; return { n: w.night ?? 0, mist: w.mist ?? 0, hour: w.hour ?? 12, storm: w.storm ?? 0 }; };
  ctx.addSystem('park-water', (dt, t) => {
    water.update(dt, t);
    const w = night();
    const dawn = w.hour > 4.8 && w.hour < 8 ? 1 - Math.abs(w.hour - 6.2) / 1.6 : 0;
    decor.update(dt, t, water, w.n, Math.max(w.mist, dawn * 0.8));
  }, { order: 40 });
  const near = (x, z) => x > PARK.x0 - 70 && x < PARK.x1 + 70 && z > PARK.z0 - 60 && z < PARK.z1 + 60;
  let active = true;
  ctx.addSystem('park-fauna', (dt, t) => {
    if (ctx.settings.animalFree) return;
    const fp = ctx.focusPoint; const cp = ctx.camera.position;
    const want = near(fp.x, fp.z) || near(cp.x, cp.z) || !!interact.riding;
    if (want !== active) { active = want; for (const a of fauna.animals) a.active = want; }
    if (active) fauna.update(dt, t, interact.riding);
    const w = night();
    const dr = ctx.mode === 'drone' ? ctx.services.vehicles?.drone?.pos : null;
    flocks.update(dt, t, { hour: w.hour, storm: w.storm, drone: dr && Number.isFinite(dr.y) ? dr : null });
  }, { order: 30 });

  /** Why an animal would refuse this food right now ('ok' | 'wrongFood' | 'full' | 'shy' | 'watchOnly' | 'asleep' | 'hidden'). */
  const feedCheck = (a, food = a?.prof?.foods?.[0]) => (ctx.settings.animalFree ? 'hidden' : !a || !food ? 'wrongFood' : offerFood(a.brain, a.prof, food).reason);
  const api = {
    animals: fauna.animals, water, flocks, waterfall: { pos: { x: FALLS.x, y: FALLS.top * 0.5, z: FALLS.z } }, addRipple: (x, z, s = 1) => water.addRipple(x, z, s),
    feedCheck,
    /** Animals that would accept their first listed food right now (for presenters, probes and tests). */
    feedable: () => fauna.animals.filter((a) => !a.prof.watchOnly && a.prof.foods.length && feedCheck(a) === 'ok'),
    fauna, interact, decor, structures: S, track,
    dispose() { interact.dispose(); fauna.dispose(); flocks.dispose(); decor.dispose?.(); water.dispose?.(); },
  };
  ctx.track?.(api);
  return api;
}
