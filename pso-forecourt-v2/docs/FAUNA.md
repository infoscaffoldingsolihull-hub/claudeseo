# Fauna: workstream D (welfare rule §1.7)

**Pure logic (tested):**

| module | covers | test |
|---|---|---|
| `src/sim/animal.js` | brain FSM; `offerFood` / `eat` (food refused when full, fed too often, asleep or shy; bread always refused); petting responses by temperament; A* habitat grids; stuck detection | `test/animal.test.js` |
| `src/sim/gait.js` | Froude gait selection and `rideStep`; gallop is never reachable when ridden | |
| `src/sim/boids.js` | flocks, scattering, V-formation slots, thermals | `test/boids.test.js` |
| `src/sim/waves.js` | pond wave maths | `test/lakewaves.test.js` |

**Bodies:** these are unchanged from V1.
- `src/fauna/rig.js` and `coat.js`: procedural skinned quadrupeds.
- `src/fauna/birds.js`: rigged birds.
- `src/fauna/instanced.js`: small creatures.

## Residents of the family garden (`src/fauna/manager.js`)
Fewer animals than V1, sized for the 112 × 12 m garden.

| area | animals |
|---|---|
| petting corner | goats Gul and Mithu; 3 rabbits; 2 guinea pigs; tortoise Dheemi. Gul spawns first and starts at most half full, so it can always be fed at start. |
| walk | 2 leashed dogs, Bella (golden) and Kalu (labrador), walked by their owners along the wall walk |
| benches | 3 cats (fed by the keepers only) |
| pony ring | pony Badal, led round the ring track by a groom; the only rideable animal |
| stable | pony Chandni, resting (not rideable) |
| trees and lawn | 3 squirrels; a hoopoe on the picnic lawn |
| pond | 3 mallards; 8 koi |
| aviary | peacock Mor and peahen Morni on the floor; a bird-of-paradise (Raggi, watch only) and 2 macaws (Neelu, Laali) on the perches |
| sky and air | instanced sparrows, mynas, bulbuls and doves (fewer than V1); 16 butterflies by day; 6 bats at dusk |

V1's chital, swans, extra horses and dog garden were dropped; the plot has no room for them.

## Behaviour
- Each animal stays on its habitat grid: petting, park, ring (the track band), aviary, stable or pond.
- Each is hard-clamped inside `ZONES.park`.
- Animals flee or go alert when the player sprints near them or the drone flies low.

## Interaction (`src/fauna/interact.js`)
- **E** opens the radial menu.
- **Feed:** only species-appropriate foods are offered.
- **Pet:** hold the left mouse button.
- **Info:** opens a fact card.
- **Ride: limited to the pony Badal on the ring track.**
  - W/S step the gait. Calm assist keeps the pony at walk and trot; there is no gallop and no whip.
  - A/D steer, but the pony only moves where the ring grid is walkable, and it auto-steers along the track.
  - E dismounts. The rider is set down inside the garden.
- **Events:** `animal:fed`, `animal:petted`, `animal:ride`.
- **Probe helpers:** `ctx.services.park.feedable()` and `feedCheck(a, food)` (see docs/PARK.md).

## Sky flocks (`src/fauna/flocks.js`)
- One instanced mesh holds pigeons, parakeets, egret V formations and kites.
- Parakeets roost on the garden banyan (`roost` option).
- The flocks scatter from a low drone.

## Known limits
- There is no shell fur.
- Petting works by proximity.
- The leashed dogs follow a fixed route along the walk.
- Aviary birds hop between perches.
- `src/audio/wildlife.js` (not owned by D) still places the hoopoe and peafowl calls at z 45+. They should move to the aviary (x ≈ 51, z ≈ 39) and the picnic lawn.
