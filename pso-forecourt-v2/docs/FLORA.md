# Flora and landscape (WS2 — R5, R6) — owner C3

## Files
| file | role |
|---|---|
| `src/sim/floraSpecies.js` | pure species table (13 tree species + 6 low-planting types), foliage atlas layout |
| `src/sim/floraGen.js` | pure seeded geometry generator: skeleton → LOD0 (tapered bark tubes with root flare/buttresses + leaf/flower cards) and LOD1 (coarse bark folded into one foliage mesh); palms, bamboo, shrubs, clipped hedges, wall-trained bougainvillea, banyan aerial/pillar roots, cherry lanterns |
| `src/sim/floraRules.js` | pure §3.4 checks: `checkTree`, `checkSpacing`, `routePolylines`, `PIT_STRIPS`, `PIPEWORK`, `DRAIN_ZONES`, prevailing wind |
| `src/world/flora/placement.js` | pure planting plan: `placeTrees(seed)`, `placeLowPlanting(seed)`, `isLawn(x,z,low)` |
| `src/world/flora/textures.js` | canvas-drawn foliage/flower atlas (24 tiles, 512 px or 256 px on Low/Medium), bark PBR sets via `genPBR` |
| `src/world/flora/treemat.js` | wind vertex shader (trunk bend, branch sway, leaf flutter, advected gusts from `U.uWind`), leaf translucency, mip-aware alpha, LOD dither cross-fade, night uplights, wetness, cloud shadows, depth materials, impostor billboard material |
| `src/world/flora/impostor.js` | captures every tree model into one impostor atlas at boot |
| `src/world/flora/grass.js` | GPU grass (chunk origin + blade id in the vertex shader), lawn mask, trampling |
| `src/world/flora/index.js` | `installFlora(ctx)` |
| `test/planting.test.js`, `test/flora.test.js` | §3.4 rules on placement data; generator crown/budget/wind checks |

## API (`ctx.services.flora`)
- `trees` — the full placement (306 records: `{id, species, variant, x, z, rot, scale, crownR, height, trunkR, zone, hero, pit, planter, uplit}`).
- `addTrampler(fn)` — `fn()` returns `{x, z, r?, k?}`, an array of them, or null; grass bends away and springs back over ~1 s (a fading trail of stamps). The player (on foot) and the drone downwash (< 7 m) are built in. Returns an unregister function.
- `maskGrass(shape)` — remove grass under `{rect:{x0,z0,x1,z1}}`, `{circle:{x,z,r}}`, `{path:{pts:[[x,z]…], width}}` or `{fn:(x,z)=>bool}`. **Park agent: call this for paths, pens, playground surfaces** (collider footprints are subtracted automatically at `boot:done`).
- `isLawnAt(x,z)`, `stats()` (tree counts per LOD, models, LOD0 triangles per model, grass chunk/blade counts), `species`, `dispose()`.

## Trees
Species: gulmohar (frontage avenue, flame-red umbrella), neem (parking pits, café terrace, verges), cherry blossom (park grove only, paper lanterns glow at night), crimson Japanese maple (park east shore), semal (tiered, red flowers on bare branches), kachnar (pink-purple), Indian cork tree *Millingtonia* (the white flowering tree), date palms (gates, VIBE and Shaheen entrances, median), peepal, ONE banyan (park landmark at (−40, 52), well west of the lake, 64 aerial roots + 12 pillar roots with colliders), ber, conocarpus boundary screen, bamboo planters at both building end walls.

- Per-tree variation: 1–3 seeded variants per species + per-instance yaw and scale + per-cluster hue.
- LODs: LOD0 (full, triangle budget from `tier.treeLOD`: Low 2.5 k, Medium 8 k, Exhibition 12 k, High 20 k), LOD1 (one draw, cards ×1.75 at 30 %), far impostor (one instanced billboard draw for all trees). Distances per tier (`LOD_DIST`, scaled up for wide crowns) with hysteresis and a 0.55 s screen-door dither cross-fade, so nothing pops.
- Draw calls: one InstancedMesh per model × (LOD0 bark, LOD0 foliage, LOD1) + 1 impostor; empty meshes are hidden. Typical views measured ≈ 60–110 flora calls incl. shadows on Low; whole frame 169–539 calls (other modules included).
- Low tier keeps every hero tree but renders 50 % of district verge trees (`tier.trees`).
- Petal carpets under gulmohar/semal (red) and cherry/kachnar (pink); GPU-animated falling petals drift with the wind (off with `reducedMotion`); frontage gulmohars, palms and the banyan are uplit warm at night.
- Trunk colliders via `ctx.colliders.addCircle` (tag `tree`), plus planter boxes, hedges and pots.

## Planting rules (§3.4) and how they are enforced
`checkTree` (unit-tested for every tree, also run at install) requires, with the crown radius `R = species.R × scale` (the generator clamps geometry so no leaf exceeds it — tested):
1. canopy ≥ 6 m from every dispenser, vent and fill point (`treeExclusionPoints`);
2. no canopy overhang of the canopies, tanks + 3 m, tanker bay, building, gate sight triangles (`treeExclusionRects`);
3. trunks ≥ 3 m from underground pipework corridors (`PIPEWORK`);
4. trunks never on paving except in grated tree pits / planters inside designated strips (`PIT_STRIPS`: parking south and side edges, VIBE café terrace, Shaheen lounge entrance, bamboo planters);
5. never on a carriageway; off-site trees only on footpaths or the median;
6. ≥ 2 m outside the lake ellipse;
7. trunks ≥ 2.5 m + trunk radius from every vehicle route; crowns ≥ 1.5 m clear of the tanker path;
8. no petal/pod/fruit-shedding species within 30 m upwind (prevailing SW wind) of a fuelling-slab drain; shedding species only on the frontage, parking edge, park and district (neem is treated as low-litter: evergreen, no petals or pods);
9. trunks never intersect (`checkSpacing`).
Low planting ≤ 0.7 m (clipped hedges, beds) is the only planting in the gate sight triangles.

## Grass (R6)
16 × 16 m chunks; near ring (< 20 m) 5-segment blades, mid ring (< 52 m) 3-segment blades using the first 40 % of the same ids; blades shrink to zero over 40–52 m and extra near blades fade 14–20 m, so the hand-off to the lawn texture does not pop. Blades per chunk from `tier.grass` (Low 100 k visible ≈ 10.4 k per near chunk); `settings.grass = false` hides it. Only the visible chunk list (≤ 96 × 2 floats) is uploaded per frame. Lawn mask (0.5 m) excludes paving, roads, building, beds, hedges, the park wall and the lake; other modules' collider footprints at boot. Per-blade height, lean, width, hue and dryness (green near irrigated beds, straw toward dry edges), clumping, base AO, back-light translucency, sheen, advected gust waves, wetness droop/darkening, morning dew glints (from the weather clock and sun elevation), trample with ~1 s spring-back. Wildflowers as instanced extras on park meadows.

## Screenshots verified (Low, 960×540)
Frontage at golden hour (gulmohar avenue + kachnar/semal row, hedges, rose/jasmine/marigold beds), park at noon (cherry grove with lanterns, banyan with aerial roots, grass blades, petal carpets), parking at night (neem/kachnar pits, bougainvillea, uplit palms, lanterns). 0 console errors from flora.

## Known limits
- Park wall is the park agent's; bougainvillea is placed against its north face (z 39.2) and stands free until the wall exists.
- Café terrace neem/palms are placed on the VIBE north front at x 6–16 (clear of the screen wall at x −5…5); the building agent should keep seating clear of the pits at (6.4, −3.9), (10.6, −4.4), (16, −4.4).
- Bamboo east planters at x 33 (z 2.2, 6.2) sit beside the parking lane / drive-thru approach; the drive-thru board at (36, 8) is clear.
- Trees do not re-generate on a tier change (grass budget does); restart to rebuild tree LOD budgets.
- Translucency ignores the shadow map (it is attenuated by cloud shadow only).

## Hero trees and distance to the nearest hazard
Hazard = nearest dispenser / vent / fill point / tanks + 3 m / tanker bay / tanker path (trunk distance); "canopy clear" = that distance minus the crown radius (tanker path also minus the 1.5 m clearance).

| id | species | zone | x, z (m) | crown R (m) | base | nearest hazard | trunk dist (m) | canopy clear (m) | rules |
|---|---|---|---|---|---|---|---|---|---|
| frontage-gulmohar-0 | Gulmohar | frontage | -33.94, -60.89 | 4.86 | lawn | tanker path | 28.2 | 21.9 | pass |
| frontage-gulmohar-1 | Gulmohar | frontage | -25.38, -61.18 | 4.86 | lawn | dispenser 1 | 29.4 | 24.5 | pass |
| frontage-gulmohar-2 | Gulmohar | frontage | -16.6, -61 | 4.93 | lawn | dispenser 1 | 23.8 | 18.9 | pass |
| frontage-gulmohar-3 | Gulmohar | frontage | -7.81, -60.91 | 5 | lawn | dispenser 1 | 20.7 | 15.7 | pass |
| frontage-gulmohar-4 | Gulmohar | frontage | 1.1, -60.94 | 4.84 | lawn | dispenser 2 | 20.7 | 15.9 | pass |
| frontage-gulmohar-5 | Gulmohar | frontage | 9.7, -60.82 | 4.93 | lawn | dispenser 2 | 21.0 | 16.0 | pass |
| frontage-gulmohar-6 | Gulmohar | frontage | 18.62, -61 | 4.96 | lawn | tanker path | 22.3 | 15.9 | pass |
| frontage-gulmohar-7 | Gulmohar | frontage | 27.58, -60.9 | 4.97 | lawn | tanker path | 16.3 | 9.8 | pass |
| frontage-gulmohar-8 | Gulmohar | frontage | 36.35, -61.19 | 4.81 | lawn | tanker path | 14.2 | 7.9 | pass |
| frontage-gulmohar-9 | Gulmohar | frontage | 45.11, -61.17 | 4.94 | lawn | tanker path | 13.8 | 7.3 | pass |
| frontage-kachnar-10 | Kachnar | frontage | -29.61, -57.2 | 2.84 | lawn | dispenser 10 | 28.0 | 25.2 | pass |
| frontage-millingtonia-11 | Indian cork tree | frontage | -20.83, -57.2 | 2.83 | lawn | dispenser 1 | 23.4 | 20.5 | pass |
| frontage-kachnar-12 | Kachnar | frontage | -12.06, -57.2 | 2.73 | lawn | dispenser 1 | 18.3 | 15.6 | pass |
| frontage-semal-13 | Red silk-cotton (semal) | frontage | -3.28, -57.2 | 3.89 | lawn | dispenser 1 | 16.7 | 12.9 | pass |
| frontage-kachnar-14 | Kachnar | frontage | 5.5, -57.2 | 2.76 | lawn | dispenser 2 | 16.7 | 14.0 | pass |
| frontage-millingtonia-15 | Indian cork tree | frontage | 14.28, -57.2 | 2.67 | lawn | dispenser 2 | 19.4 | 16.7 | pass |
| frontage-kachnar-16 | Kachnar | frontage | 23.06, -57.2 | 2.68 | lawn | tanker path | 16.5 | 12.3 | pass |
| frontage-semal-17 | Red silk-cotton (semal) | frontage | 31.83, -57.2 | 3.89 | lawn | tanker path | 11.0 | 5.6 | pass |
| frontage-kachnar-18 | Kachnar | frontage | 40.61, -57.2 | 2.83 | lawn | tanker path | 10.0 | 5.7 | pass |
| frontage-datePalm-19 | Date palm | frontage | 51.6, -62.2 | 3.22 | lawn | tanker path | 14.5 | 9.8 | pass |
| frontage-datePalm-20 | Date palm | frontage | 51.6, -57.6 | 3.37 | lawn | tanker path | 9.9 | 5.1 | pass |
| frontage-datePalm-21 | Date palm | frontage | -40.6, -62.2 | 3.21 | lawn | tanker path | 22.9 | 18.2 | pass |
| frontage-datePalm-22 | Date palm | frontage | -40.6, -57.6 | 3.4 | lawn | tanker path | 20.8 | 15.9 | pass |
| frontage-neem-23 | Neem | frontage | -80.4, -60 | 3.36 | lawn | tanker path | 22.7 | 17.9 | pass |
| vibe-datePalm-24 | Date palm | vibe | 6.4, -3.9 | 2.89 | pit | tanker path | 6.1 | 1.7 | pass |
| vibe-neem-25 | Neem | vibe | 10.6, -4.4 | 3.25 | pit | tanker path | 5.6 | 0.8 | pass |
| vibe-neem-26 | Neem | vibe | 16, -4.4 | 3.14 | pit | tanker path | 5.6 | 1.0 | pass |
| shaheen-datePalm-27 | Date palm | shaheen | 52.4, -20.8 | 2.96 | pit | dispenser 12 | 10.5 | 7.6 | pass |
| shaheen-datePalm-28 | Date palm | shaheen | 52.4, -16 | 2.81 | pit | dispenser 12 | 15.2 | 12.4 | pass |
| building-bamboo-29 | Bamboo | building | -36.9, 2.5 | 1.42 | planter | vent stack | 10.3 | 8.9 | pass |
| building-bamboo-30 | Bamboo | building | -36.9, 6.5 | 1.43 | planter | tanks + 3 m | 12.4 | 11.0 | pass |
| building-bamboo-31 | Bamboo | building | -36.9, 10.5 | 1.4 | planter | tanks + 3 m | 15.2 | 13.8 | pass |
| building-bamboo-32 | Bamboo | building | -36.9, 14.5 | 1.49 | planter | tanks + 3 m | 18.4 | 16.9 | pass |
| building-bamboo-33 | Bamboo | building | -36.9, 18.2 | 1.5 | planter | tanks + 3 m | 21.6 | 20.1 | pass |
| building-bamboo-34 | Bamboo | building | 33.02, 2.2 | 0.99 | planter | tanker path | 12.2 | 9.7 | pass |
| building-bamboo-35 | Bamboo | building | 33.02, 6.2 | 0.99 | planter | tanker path | 16.2 | 13.7 | pass |
| parking-neem-36 | Neem | parking | -64, 38.6 | 3.8 | pit | tanker path | 54.0 | 48.7 | pass |
| parking-neem-37 | Neem | parking | -56, 38.6 | 3.93 | pit | tanks + 3 m | 49.1 | 45.2 | pass |
| parking-neem-38 | Neem | parking | -48, 38.6 | 4.03 | pit | tanks + 3 m | 44.8 | 40.8 | pass |
| parking-neem-39 | Neem | parking | -40, 38.6 | 3.94 | pit | tanks + 3 m | 41.7 | 37.7 | pass |
| parking-neem-40 | Neem | parking | -32, 38.6 | 3.71 | pit | tanks + 3 m | 39.9 | 36.2 | pass |
| parking-neem-41 | Neem | parking | -24, 38.6 | 3.7 | pit | tanks + 3 m | 39.6 | 35.9 | pass |
| parking-neem-42 | Neem | parking | -16, 38.6 | 3.88 | pit | tanks + 3 m | 39.6 | 35.7 | pass |
| parking-kachnar-43 | Kachnar | parking | -8, 38.6 | 2.88 | pit | tanks + 3 m | 39.6 | 36.7 | pass |
| parking-kachnar-44 | Kachnar | parking | 8, 38.6 | 2.88 | pit | tanks + 3 m | 41.7 | 38.8 | pass |
| parking-neem-45 | Neem | parking | 16, 38.6 | 3.91 | pit | tanks + 3 m | 44.8 | 40.9 | pass |
| parking-neem-46 | Neem | parking | 24, 38.6 | 3.96 | pit | tanker path | 48.6 | 43.1 | pass |
| parking-neem-47 | Neem | parking | 32, 38.6 | 3.83 | pit | tanker path | 48.6 | 43.3 | pass |
| parking-neem-48 | Neem | parking | 40, 38.6 | 3.86 | pit | tanker path | 49.1 | 43.7 | pass |
| parking-neem-49 | Neem | parking | 48, 38.6 | 3.88 | pit | tanker path | 50.9 | 45.5 | pass |
| parking-neem-50 | Neem | parking | 56, 38.6 | 3.88 | pit | tanker path | 53.8 | 48.4 | pass |
| parking-neem-51 | Neem | parking | 64, 38.6 | 3.74 | pit | tanker path | 57.6 | 52.4 | pass |
| parking-neem-52 | Neem | parking | -68.7, 26.5 | 3.36 | pit | tanker path | 43.8 | 38.9 | pass |
| parking-neem-53 | Neem | parking | -68.7, 34 | 3.36 | pit | tanker path | 50.8 | 46.0 | pass |
| parking-neem-54 | Neem | parking | 68.7, 26.5 | 3.36 | pit | tanker path | 51.1 | 46.2 | pass |
| parking-neem-55 | Neem | parking | 68.7, 34 | 3.36 | pit | tanker path | 56.7 | 51.8 | pass |
| park-banyan-56 | Banyan | park | -40, 52 | 11.5 | lawn | tanks + 3 m | 54.6 | 43.1 | pass |
| park-cherry-57 | Cherry blossom | park | -19.95, 44.36 | 3.52 | lawn | tanks + 3 m | 45.4 | 41.8 | pass |
| park-cherry-58 | Cherry blossom | park | -13.9, 43.77 | 3.7 | lawn | tanks + 3 m | 44.8 | 41.1 | pass |
| park-cherry-59 | Cherry blossom | park | -8.3, 47.55 | 3.52 | lawn | tanks + 3 m | 48.5 | 45.0 | pass |
| park-cherry-60 | Cherry blossom | park | -18.65, 50.67 | 3.53 | lawn | tanks + 3 m | 51.7 | 48.1 | pass |
| park-cherry-61 | Cherry blossom | park | -12.68, 53.13 | 3.63 | lawn | tanks + 3 m | 54.1 | 50.5 | pass |
| park-cherry-62 | Cherry blossom | park | -20.5, 57.54 | 3.83 | lawn | tanks + 3 m | 58.5 | 54.7 | pass |
| park-cherry-63 | Cherry blossom | park | -13.94, 60.73 | 3.61 | lawn | tanks + 3 m | 61.7 | 58.1 | pass |
| park-cherry-64 | Cherry blossom | park | -7.85, 59.49 | 3.5 | lawn | tanks + 3 m | 60.5 | 57.0 | pass |
| park-maple-65 | Crimson Japanese maple | park | 45.1, 44.33 | 3.44 | lawn | tanker path | 55.7 | 50.7 | pass |
| park-maple-66 | Crimson Japanese maple | park | 47.1, 50.83 | 3.55 | lawn | tanker path | 62.4 | 57.4 | pass |
| park-maple-67 | Crimson Japanese maple | park | 45.53, 57.23 | 3.51 | lawn | tanker path | 68.4 | 63.4 | pass |
| park-maple-68 | Crimson Japanese maple | park | 51.52, 60.87 | 3.66 | lawn | tanker path | 73.2 | 68.1 | pass |
| park-maple-69 | Crimson Japanese maple | park | 53.35, 45.55 | 3.61 | lawn | tanker path | 59.2 | 54.1 | pass |
| park-peepal-70 | Peepal | park | -63, 46.2 | 5.12 | lawn | tanks + 3 m | 59.4 | 54.2 | pass |
| park-peepal-71 | Peepal | park | 64, 54 | 5.25 | lawn | tanker path | 71.1 | 64.4 | pass |
| park-semal-72 | Red silk-cotton (semal) | park | -62, 58.6 | 4.59 | lawn | tanks + 3 m | 69.1 | 64.5 | pass |
| park-semal-73 | Red silk-cotton (semal) | park | 59, 46 | 4.32 | lawn | tanker path | 61.7 | 55.9 | pass |
| park-millingtonia-74 | Indian cork tree | park | -26, 43.2 | 3.06 | lawn | tanks + 3 m | 44.2 | 41.1 | pass |
| park-millingtonia-75 | Indian cork tree | park | 34, 62.2 | 2.88 | lawn | tanker path | 72.2 | 67.8 | pass |
| park-millingtonia-76 | Indian cork tree | park | 60, 61.6 | 2.88 | lawn | tanker path | 76.5 | 72.1 | pass |
| park-kachnar-77 | Kachnar | park | -26.5, 60.6 | 3.06 | lawn | tanks + 3 m | 61.6 | 58.5 | pass |
| park-kachnar-78 | Kachnar | park | 2, 62.2 | 2.88 | lawn | tanks + 3 m | 63.6 | 60.7 | pass |
| park-kachnar-79 | Kachnar | park | 25, 62.4 | 2.88 | lawn | tanks + 3 m | 70.1 | 67.3 | pass |
| park-ber-80 | Ber | park | -55, 62 | 2.72 | lawn | tanks + 3 m | 68.9 | 66.2 | pass |
| park-ber-81 | Ber | park | 40, 42.4 | 2.4 | lawn | tanker path | 52.9 | 49.0 | pass |
| park-ber-82 | Ber | park | 67, 43.2 | 2.56 | lawn | tanker path | 63.1 | 59.1 | pass |
| park-gulmohar-83 | Gulmohar | park | 11, 62.4 | 4.32 | lawn | tanks + 3 m | 65.4 | 61.1 | pass |
| park-neem-84 | Neem | park | -66.5, 52.5 | 3.47 | lawn | tanks + 3 m | 66.5 | 63.0 | pass |
| park-neem-85 | Neem | park | 77.5, 49 | 4.2 | lawn | tanker path | 73.9 | 68.2 | pass |
| park-neem-86 | Neem | park | 77.5, 59.5 | 3.92 | lawn | tanker path | 82.5 | 77.1 | pass |
| park-peepal-87 | Peepal | park | -78, 51.5 | 4.61 | lawn | tanker path | 70.5 | 64.4 | pass |
| park-datePalm-88 | Date palm | park | -4.5, 42.6 | 2.96 | lawn | tanks + 3 m | 43.6 | 40.6 | pass |
| park-datePalm-89 | Date palm | park | 4.5, 42.6 | 2.96 | lawn | tanks + 3 m | 44.6 | 41.7 | pass |
