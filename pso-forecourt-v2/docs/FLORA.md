# Flora and landscape (WS2 — R5, R6) — owner C3

## Files
| file | role |
|---|---|
| `src/sim/floraSpecies.js` | pure species table (14 tree species incl. amaltas + 6 low-planting types), foliage atlas layout |
| `src/sim/floraGen.js` | pure seeded geometry generator: skeleton → LOD0 (tapered bark tubes with root flare/buttresses + leaf/flower cards) and LOD1 (coarse bark folded into one foliage mesh); palms, bamboo, shrubs, clipped hedges, wall-trained bougainvillea, banyan aerial/pillar roots, cherry lanterns |
| `src/sim/floraRules.js` | pure §3.4 checks: `checkTree`, `checkSpacing`, `routePolylines`, `PIT_STRIPS`, `PIPEWORK`, `DRAIN_ZONES`, prevailing wind |
| `src/world/flora/placement.js` | pure planting plan: `placeTrees(seed)`, `placeLowPlanting(seed)`, `isLawn(x,z,low)` |
| `src/world/flora/textures.js` | canvas-drawn foliage/flower atlas (27 tiles in 7 rows, 512 px or 256 px on Low/Medium), bark PBR sets via `genPBR` |
| `src/world/flora/treemat.js` | wind vertex shader (trunk bend, branch sway, leaf flutter, advected gusts from `U.uWind`), leaf translucency, mip-aware alpha, LOD dither cross-fade, night uplights, wetness, cloud shadows, depth materials, impostor billboard material |
| `src/world/flora/impostor.js` | captures every tree model into one impostor atlas at boot |
| `src/world/flora/grass.js` | GPU grass (chunk origin + blade id in the vertex shader), lawn mask, trampling |
| `src/world/flora/index.js` | `installFlora(ctx)` |
| `test/planting.test.js`, `test/flora.test.js` | §3.4 rules on placement data; generator crown/budget/wind checks |

## API (`ctx.services.flora`)
- `trees`: the full placement, about 230 records of `{id, species, variant, x, z, rot, scale, crownR, height, trunkR, zone, hero, pit, planter, raised, uplit}`. Of these, 49 are hero trees; the zones are frontage 9, parking 18, park 16, edge 3, building 3, boundary 21 and district 160.
- `addTrampler(fn)`: `fn()` returns `{x, z, r?, k?}`, an array of them, or null. Grass bends away and springs back over about 1 s. The player on foot and the drone downwash below 7 m are built in. Returns an unregister function.
- `maskGrass(shape)`: removes grass under `{rect}`, `{circle}`, `{path:{pts, width}}` or `{fn}`. The park calls it for its walks, pond loop, ring band, pond, rock pile, chabutra and the fenced corners.
- `isLawnAt(x,z)`, `stats()`, `species`, `dispose()`.

## Trees (re-planted for the V2 plan)
All positions derive from `src/site/plan.js` (SITE, ROAD, ZONES, ASSEMBLY, the islands, vents and fill points) and from `src/world/park/layout.js`, which itself derives from `ZONES.park` and `ZONES.lake`.

**Species brief:**

| species | where |
|---|---|
| gulmohar | frontage verge |
| neem | parking pits and verges |
| date palm | gates, median, garden gate |
| amaltas (*Cassia fistula*, new) | yellow chains on the parking pits and the picnic lawn |
| banyan | ONE, in the garden at (−48.5, 38.2) on a brick chabutra, scale 0.55 to suit the 12 m deep plot |

Garden accents: kachnar on the tunnel, 2 cherries, a maple, a millingtonia, a peepal and a ber. The conocarpus screen runs along the rear boundary at z 43.65; it skips the benches, the stable and the banyan.

**Frontage:** 7 gulmohars (scale 0.74) stand in grated pits on the south footpath at x ≈ −26..26. That keeps them clear of the gate sight triangles and with a canopy at least 9 m clear of the tanker path. Date palms flank the frontage at x ±61.5.

**Plot edges:**
- **Parking south edge**, against the garden wall at x ±6..±54: neem pits, with amaltas at ±14 and ±38 and a semal at x 30.
- **East boundary:** 3 neem pits beside the Shaheen lane (z −33, −26, −19).
- **West side of the parking:** neem.

**Building:** 3 bamboo planters on the west wall at x −34, z 6.8 / 10.3 / 13.8. Each is at least 6 m from the vents.

**Low planting:**
- a frontage hedge, with a marigold strip at z SITE.z0 + 0.45 between x ±36;
- garden beds;
- bougainvillea drapes on the parking face of the garden wall;
- pots at the building corners and at the garden gate (±2, 31.75);
- raised median planters (`raised: 0.2`).

**Fire assembly point:** ASSEMBLY (4, 36) from plan.js keeps a 4 m radius free of trees and planting, and so does the gate-to-assembly path. The east gate palm was dropped for this. `test/planting.test.js` checks it.

**Rendering:**
- Per-tree variation, LOD0/LOD1/impostor and the dither cross-fade are unchanged from V1.
- Amaltas adds three atlas tiles (`amaltasLeaf`, `amaltasFl`, `petalYellow`), a yellow petal carpet and yellow falling petals.

## Planting rules (§3.4) and how they are enforced
`checkTree` is unit-tested for every tree and also run at install. R is the crown radius, `species.R × scale`. It requires:
1. The canopy is at least 6 m from every dispenser, vent and fill point.
2. No canopy overhangs the canopies, the tanks + 3 m, the tanker bay, the building or the gate sight triangles.
3. Trunks stay out of the `PIPEWORK` corridors. These are derived from the plan with `span()` + 3 m and cover tank to island, vent and fill, moto island, and Shaheen island.
4. Trunks stand on paving only in pits or planters inside a `PIT_STRIPS` strip:
   - the parking south edge along the garden wall;
   - the parking west and east edges;
   - the east boundary beside the Shaheen lane;
   - the building west wall planters.
5. No trunk stands on a carriageway. Off-site trees stand only on a footpath or the median.
6. Trunks are at least 2 m outside the pond ellipse.
7. Trunks are at least 2.5 m + trunk radius from every route. Crowns are at least 1.5 m clear of the tanker path.
8. Shedding species stay out of the 30 m zone upwind (SW wind) of every fuelling-slab drain.
9. Trunks never intersect (`checkSpacing`).

On top of these, the planting test checks:
- `GARDEN_KEEP_CLEAR`: the play corner, petting corner, aviary, pony ring, deck, chabutra and willows stay free of trunks;
- the assembly clearance;
- a minimum count per zone.

## Grass (R6)
The grass system is unchanged from V1. The gate cut-out now spans SITE.z0 − 1..SITE.z0 + 7.

## Screenshots verified (Low, 960×540, `out/park/`)

| shot | shows |
|---|---|
| `frontage.png` | gulmohar verge in pits; palms and planters on the median; island clear |
| `pond2.png` | kachnar tunnel with the new card blossoms; mallards; fountain |
| `garden-dusk2.png` | amaltas and cherry along the picnic lawn at golden hour; lamps |
| `overview.png` | the whole plot from above, with the garden strip behind the wall |
| `garden-day.png`, `garden-west.png` | banyan, play corner, petting corner, parking pits |

There were 0 console errors.

## Known limits
- Trees do not regenerate on a tier change. Restart to rebuild the LOD budgets.
- Translucency ignores the shadow map.
- Compared with the ZEHN reference flora, the crowns are still card-based. ZEHN's leaf clusters have more depth and its bark is more detailed. The amaltas chains and card blossoms close part of that gap.

## Hero trees and distance to the nearest hazard
Hazard means the nearest dispenser, vent, fill point, tanks + 3 m, tanker bay or tanker path, measured from the trunk. "Canopy clear" is that distance minus the crown radius; for the tanker path, the 1.5 m clearance is also subtracted. The table is generated from `placeTrees()` and `checkTree()`.

| id | species | zone | x, z (m) | crown R (m) | base | nearest hazard | trunk dist (m) | canopy clear (m) | rules |
|---|---|---|---|---|---|---|---|---|---|
| frontage-gulmohar-0 | Gulmohar | frontage | -25.96, -45.5 | 4.44 | pit | tanker path | 17.3 | 11.3 | pass |
| frontage-gulmohar-1 | Gulmohar | frontage | -17.31, -45.5 | 4.44 | pit | dispenser 1 | 19.3 | 14.9 | pass |
| frontage-gulmohar-2 | Gulmohar | frontage | -8.65, -45.5 | 4.44 | pit | dispenser 1 | 14.4 | 10.0 | pass |
| frontage-gulmohar-3 | Gulmohar | frontage | 0, -45.5 | 4.44 | pit | dispenser 1 | 13.9 | 9.5 | pass |
| frontage-gulmohar-4 | Gulmohar | frontage | 8.65, -45.5 | 4.44 | pit | dispenser 2 | 14.4 | 10.0 | pass |
| frontage-gulmohar-5 | Gulmohar | frontage | 17.31, -45.5 | 4.44 | pit | tanker path | 11.1 | 5.1 | pass |
| frontage-gulmohar-6 | Gulmohar | frontage | 25.96, -45.5 | 4.44 | pit | tanker path | 6.4 | 0.5 | pass |
| frontage-datePalm-7 | Date palm | frontage | -61.5, -45.5 | 3.03 | pit | tanker path | 18.2 | 13.7 | pass |
| frontage-datePalm-8 | Date palm | frontage | 61.5, -45.5 | 3.03 | pit | tanker path | 15.3 | 10.8 | pass |
| edge-neem-9 | Neem | edge | 56.5, -33 | 3.36 | pit | tanker path | 12.1 | 7.2 | pass |
| edge-neem-10 | Neem | edge | 56.5, -26 | 3.36 | pit | tanker path | 17.3 | 12.5 | pass |
| edge-neem-11 | Neem | edge | 56.5, -19 | 3.36 | pit | dispenser 12 | 22.8 | 19.4 | pass |
| building-bamboo-12 | Bamboo | building | -34, 6.8 | 1.45 | planter | vent stack | 8.0 | 6.5 | pass |
| building-bamboo-13 | Bamboo | building | -34, 10.3 | 1.49 | planter | vent stack | 11.5 | 10.0 | pass |
| building-bamboo-14 | Bamboo | building | -34, 13.8 | 1.46 | planter | tanker bay | 14.8 | 13.4 | pass |
| parking-neem-15 | Neem | parking | -54, 30.2 | 3.32 | pit | vent stack | 36.7 | 33.4 | pass |
| parking-neem-16 | Neem | parking | -46, 30.2 | 3.44 | pit | vent stack | 33.3 | 29.8 | pass |
| parking-amaltas-17 | Amaltas (golden shower) | parking | -38, 30.2 | 3.08 | pit | vent stack | 31.5 | 28.5 | pass |
| parking-neem-18 | Neem | parking | -30, 30.2 | 3.43 | pit | tanks + 3 m | 28.9 | 25.4 | pass |
| parking-neem-19 | Neem | parking | -22, 30.2 | 3.46 | pit | tanks + 3 m | 26.9 | 23.4 | pass |
| parking-amaltas-20 | Amaltas (golden shower) | parking | -14, 30.2 | 3.08 | pit | tanks + 3 m | 26.7 | 23.6 | pass |
| parking-neem-21 | Neem | parking | -6, 30.2 | 3.26 | pit | tanks + 3 m | 26.7 | 23.4 | pass |
| parking-neem-22 | Neem | parking | 6, 30.2 | 3.32 | pit | tanks + 3 m | 26.9 | 23.5 | pass |
| parking-amaltas-23 | Amaltas (golden shower) | parking | 14, 30.2 | 3.08 | pit | tanks + 3 m | 28.9 | 25.8 | pass |
| parking-neem-24 | Neem | parking | 22, 30.2 | 3.38 | pit | tanks + 3 m | 32.8 | 29.4 | pass |
| parking-semal-25 | Red silk-cotton (semal) | parking | 30, 30.2 | 2.7 | pit | tanker path | 34.9 | 30.7 | pass |
| parking-amaltas-26 | Amaltas (golden shower) | parking | 38, 30.2 | 3.08 | pit | tanker path | 37.3 | 32.8 | pass |
| parking-neem-27 | Neem | parking | 46, 30.2 | 3.26 | pit | tanker path | 41.2 | 36.5 | pass |
| parking-neem-28 | Neem | parking | 54, 30.2 | 3.27 | pit | tanker path | 46.2 | 41.4 | pass |
| parking-neem-29 | Neem | parking | -56.7, 18.5 | 3.25 | pit | vent stack | 29.3 | 26.1 | pass |
| parking-neem-30 | Neem | parking | -56.7, 24 | 3.25 | pit | vent stack | 33.3 | 30.0 | pass |
| parking-neem-31 | Neem | parking | 56.7, 18.5 | 3.25 | pit | tanker path | 40.5 | 35.8 | pass |
| parking-neem-32 | Neem | parking | 56.7, 24 | 3.25 | pit | tanker path | 43.8 | 39.1 | pass |
| park-banyan-33 | Banyan | park | -48.5, 38.2 | 6.33 | lawn | vent stack | 41.6 | 35.3 | pass |
| park-neem-34 | Neem | park | -42, 43 | 2.8 | lawn | vent stack | 44.8 | 42.0 | pass |
| park-datePalm-35 | Date palm | park | -42, 35.4 | 2.59 | lawn | vent stack | 37.3 | 34.7 | pass |
| park-neem-36 | Neem | park | -29, 42.6 | 2.91 | lawn | tanks + 3 m | 40.4 | 37.4 | pass |
| park-kachnar-37 | Kachnar | park | -29, 36.2 | 2.59 | lawn | tanks + 3 m | 34.2 | 31.6 | pass |
| park-amaltas-38 | Amaltas (golden shower) | park | -16.2, 36.4 | 3.17 | lawn | tanks + 3 m | 32.9 | 29.7 | pass |
| park-gulmohar-39 | Gulmohar | park | -16.2, 42.9 | 3.3 | lawn | tanks + 3 m | 39.4 | 36.1 | pass |
| park-cherry-40 | Cherry blossom | park | -12.6, 42.6 | 3.01 | lawn | tanks + 3 m | 39.1 | 36.1 | pass |
| park-amaltas-41 | Amaltas (golden shower) | park | -13, 39.2 | 2.73 | lawn | tanks + 3 m | 35.7 | 33.0 | pass |
| park-cherry-42 | Cherry blossom | park | -4.6, 42.7 | 2.84 | lawn | tanks + 3 m | 39.2 | 36.4 | pass |
| park-neem-43 | Neem | park | -5.4, 36.6 | 2.8 | lawn | tanks + 3 m | 33.1 | 30.3 | pass |
| park-datePalm-44 | Date palm | park | -3.6, 35.6 | 2.44 | lawn | tanks + 3 m | 32.1 | 29.7 | pass |
| park-maple-45 | Crimson Japanese maple | park | -0.2, 41.6 | 2.85 | lawn | tanks + 3 m | 38.1 | 35.3 | pass |
| park-millingtonia-46 | Indian cork tree | park | 6.6, 41.1 | 2.09 | lawn | tanks + 3 m | 37.8 | 35.7 | pass |
| park-peepal-47 | Peepal | park | 44.8, 36.2 | 2.69 | lawn | tanker path | 45.7 | 41.5 | pass |
| park-ber-48 | Ber | park | 37.6, 43.55 | 1.92 | lawn | tanker path | 49.7 | 46.3 | pass |
