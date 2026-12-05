# PSO Bagh (park) — C9

Entry: `installPark(ctx)` in `src/world/park/index.js` → `ctx.services.park`.

- **Layout:** `src/world/park/layout.js` defines the park, lake, island, bridge, deck, falls, enclosures, playground, paths, benches and pony track (`trackLine` keeps the track clear of tree trunks).
- **Structures:** `structures.js` builds the wall, hedge, lantern-lit gate arch, signs, bridge, deck, fences, aviary, playground, sundial, treehouse, tunnel, arches, stable and benches. Static meshes are merged by material, and colliders are added throughout.
- **Decor:** `decor.js` adds reeds, lily pads, lotus, willows, blooms, lanterns, mushroom lamps, string lights, fireflies, moths and dawn mist.
- **Water:** `src/engine/water.js` provides Gerstner waves (pure maths in `src/sim/waves.js`, tested as bounded), foam, depth colour, fresnel, planar reflection on High+, caustics, `addRipple`, rain rings, and a waterfall with spray. The lake depth is faked: the bed sits at y 0.012 and the surface at y 0.14.
- **Grass masking:** paths, the track, the lake, the pens and the playground are masked from the flora agent's grass via `services.flora.maskGrass`.
- **Simulation range:** fauna simulate only while the focus point or camera is within 90 m of the park. Flocks always run.
- **Animal-free mode (`a11y:change`):** hides the fauna, flocks, fireflies and moths.
- **API:** `{ animals, water, flocks, addRipple(x,z,k), waterfall:{pos}, fauna, interact, track }`.
