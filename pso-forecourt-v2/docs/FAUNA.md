# Fauna — C9 (welfare rule §1.7)

**Pure logic (tested):**
- `src/sim/animal.js`: the brain FSM, satiety rules (food is refused when the animal is full or has been fed too often; bread is always refused), petting responses by temperament, the A* grid and stuck detection.
- `src/sim/gait.js`: Froude-based gait selection and `rideStep`. Gallop is never reachable when ridden.
- `src/sim/boids.js`: flocks, scattering, V-formation slots and thermals.
- `src/sim/waves.js`: the lake wave maths.

**Bodies:**
- `src/fauna/rig.js`: a procedural skinned quadruped (one draw call each) with two-bone leg IK, painted coats (`coat.js`), and eye highlights with night eye-shine.
- `src/fauna/birds.js`: rigged ducks, swans, peafowl, birds-of-paradise, macaws and the hoopoe.
- `src/fauna/instanced.js`: small birds, koi, butterflies, bats, fireflies and moths.

**Residents (`src/fauna/manager.js`):**
- 5 dogs in the dog garden, plus 3 on leads walked by their owners along the promenade.
- 5 cats on benches.
- 2 ponies led round the track by grooms, plus a Marwari and an Arabian at the stable.
- Chital: a stag, 3 does and a fawn that follows its mother.
- In the petting corner: 2 goats, rabbits, guinea pigs and tortoises.
- Squirrels, ducks, swans, peafowl, the hoopoe, aviary birds, instanced sparrows, mynas, bulbuls and doves, and a koel and cuckoo perched in trees.
- Koi, butterflies by day and bats at dusk.

**Behaviour:**
- Every animal stays on its habitat grid and is hard-clamped inside the park.
- Animals flee or go alert when the player sprints near them or the drone flies low.

**Interaction (`src/fauna/interact.js`):**
- Press E to open a radial menu (arrows, Tab, 1-9 or Enter; Esc closes).
- Feed: only species-appropriate foods are offered. Cats are fed by the keepers only.
- Pet: hold the left mouse button.
- Info: opens a fact card.
- Ride (horses):
  - W/S step the gait, A/D steer, E dismounts.
  - Ponies and calm mode are capped at trot; the large horses can canter. There is no gallop and no whip.
- Events: `animal:fed`, `animal:petted` and `animal:ride`.

**Sky flocks (`src/fauna/flocks.js`, one instanced mesh):**
- pigeons
- parakeets at dawn and dusk
- egret V formations
- kites thermalling
- the flocks scatter from a low drone

**Known limits:**
- No shell fur (a fur normal map is used instead).
- Petting is by proximity, not a ray to the exact touch point.
- Leashed dogs follow fixed promenade routes.
- Aviary birds hop between perches; they do not fly free.
