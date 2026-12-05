# Family garden (V2 park): workstream D

`installPark(ctx)` in `src/world/park/index.js` is the entry point and provides `ctx.services.park`.

## Plot
The plot is `ZONES.park`: x −56..56, z 32..44, about 112 × 12 m. It sits behind the park wall at z 31, which has a gate at x 0. Everything in `src/world/park/layout.js` derives from `ZONES.park`, `ZONES.lake`, `ZONES.parkWall` and `SITE`.

From west to east:

| feature | position |
|---|---|
| banyan on a brick chabutra (seat ring, fairy lights) | (−48.5, 38.2) |
| play corner: slide, swings, see-saw, spring riders, climbing dome, sand pit | x −40.5..−30.5 |
| petting corner: goats, rabbits, guinea pigs, tortoise; hutch, trough, logs; gate at x −22.5 | x −27.5..−17.5 |
| picnic lawn with quilts and a sundial | x −15..−4 |
| fire assembly point (open lawn, `ASSEMBLY` from plan.js) | (4, 36) |
| deck on the west shore | x 5..9.8 |
| pond `ZONES.lake` (rx 9, rz 3.6) with a two-tier fountain and a rock pile with falls on the east shore | centre (18, 38) |
| kachnar tunnel over the walk | x 8.5..15.3 |
| pony ring (white rail, mounting block) | centre (37.5, 38.4), rx 5, rz 3.4 |
| thatched stable | x 44.2..46.8 |
| small walk-in aviary with a vestibule | x 47.6..55.4 |

Paths:
- a flagstone walk along the wall at z 33.1;
- the gate plaza;
- a pond loop with brick edging at z 42.4;
- three stone arches.

There are benches, five signs, lanterns and string lights. The way from the gate to the assembly point is kept open and tested in `test/planting.test.js`.

## Modules
- **Structures** (`structures.js`): builds everything listed above. Static meshes are merged per material, and colliders are added for the wall, rails, fences, pond rim, rock pile, chabutra edge, stable and play equipment.
- **Decor** (`decor.js`) adds:
  - reeds and cattails (kept off the deck and falls), lily pads and lotus (kept off the fountain);
  - two small willows and bloom spill on the parking face of the wall;
  - mushroom lamps, which avoid the play and pen areas, the gate and the assembly point;
  - fireflies, moths, dawn mist and falls mist;
  - the fountain water: lathe sheets plus a jet with a scrolling texture. It also drops ripples into `water.addRipple` every 0.7 s.
  - It disposes everything it creates.
- **Water**: `createWater` in `src/engine/water.js` (not owned by D) is called with the pond ellipse and the falls. `src/sim/waves.js` keeps it bounded (`test/lakewaves.test.js` samples inside `ZONES.lake`).
- **Grass masking**: the walks, loop, PATHS, ring band, pond, rocks, chabutra and the fenced corners are masked with `services.flora.maskGrass`.
- **Simulation range**: fauna simulate only while the focus point or camera is near the garden (70 m in z / 60 m beyond the x range). Flocks always run; parakeets roost on the banyan.
- **Animal-free mode** (`a11y:change`): hides the fauna, flocks, fireflies and moths. `feedCheck` returns `'hidden'`.

## API
```
ctx.services.park = { animals, water, flocks, addRipple(x,z,k), waterfall:{pos}, fauna, interact, track,
                      feedCheck(animal, food = animal.prof.foods[0]) -> 'ok' | reason,
                      feedable() -> animals that would accept their first listed food now }
```
`interact` keeps `feed`, `startPet`, `stopPet`, `startRide`, `dismount` and `openMenu`. The events `animal:fed`, `animal:petted` and `animal:ride` are unchanged.

**Headless probes** should pick `P.feedable()[0]` and feed it `a.prof.foods[0]`. Use `P.feedCheck(a)` to see why an animal refuses. The possible reasons are `watchOnly`, `wrongFood`, `full` (which includes fed too often), `asleep`, `shy` and `hidden`. Gul the goat is always spawned first and is feedable at start.
