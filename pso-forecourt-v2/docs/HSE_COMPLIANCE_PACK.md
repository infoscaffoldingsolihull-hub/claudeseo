# HSE compliance pack (simulation)

This describes how the simulated site follows forecourt health, safety and environment practice. It is a design
rationale for a student concept, **not** a certified hazardous-area classification. Distances follow common
practice for petrol stations (dispenser housing and a ground-level zone around it, vent tips, fill points)
and are encoded once in `src/site/plan.js` (`hazardZones()`, `treeExclusionPoints()`), so every module and test uses
the same numbers.

## Layout rules
| Rule | Implementation | Checked by |
|---|---|---|
| Left-hand traffic: vehicles keep left; the near carriageway flows west | IN gate east (x 72), OUT gate west (x −60); all routes in `ROUTES` | route tests (people/traffic), `docs/SITE_MASTER_PLAN.md` |
| One-way forecourt flow, no reversing at pumps | cars approach islands from the east and leave west | `ROUTES.toIslands / islandExit` |
| Zone 1 inside dispenser housing + 0.5 m | `hazardZones()` kind `dispenser-housing` | X-ray (Z) |
| Zone 2: 6 m ground ring around each dispenser | kind `dispenser-ground` | X-ray; flora `checkTree` keeps tree crowns out |
| Vent tips: 1.5 m sphere, stacks ≥ 4.6 m high, away from openings | `VENTS`, kind `vent` | X-ray |
| Fill point: 3 m zone while decanting | `FILL_POINTS`, kind `fill-point` | decanting procedure |
| No ignition sources in zones (chargers, kiosks with heaters, lamps) | EV chargers ≥ 14.6 m from the Shaheen dispensers (`docs/SHAHEEN_EV.md`) | C6 check |
| Trees ≥ 6 m from dispensers and vents; no shedding species upwind of drains | `src/sim/floraRules.js` | `test/planting.test.js` |
| Escape route and assembly point | east lane to (79, 16), signed in English/Urdu | X-ray green line |

## At every dispenser
- **Static discharge pad** (image 3 look) on a pole at the island end, trilingual: *For your safety — touch here to
  discharge static before fuelling* (English), Urdu and Sindhi lines, with pictograms (no phones, engine off, no smoking).
- **Emergency stop** mushroom button below the pad. Pressing any e-stop (the drill does) isolates **all** dispensers:
  displays read EMERGENCY STOP and any flowing transaction ends with stop reason `emergency-stop`.
- **Fire extinguishers** (dry powder) on stands at every island; a spill bucket with sand at each car island.
- **Island fenders** (gold; chrome on the Fast Lane; pink on Shaheen) protect the dispensers, with hazard-striped noses.
- Trilingual HSE signs (No smoking / No mobile phones / Switch off engine) at entries to the canopy, by the vents and the fill point.

## The attendant procedure (code: `src/world/forecourt/service.js`, `src/sim/dispense.js`)
1. Greet, ask for engine off and phones away. 2. Touch the static pad. 3. Lift the nozzle: the display self-tests
(all 8s), then shows **0.00 for at least 2 s** ("CHECK ZERO") — the state machine refuses to continue earlier.
4. Preset (amount or litres) or fill. 5. Nozzle in the filler, trigger. 6. Flow tapers in the last 0.3 L; **automatic
shut-off** when the tank is full. 7. Hang up; the totaliser advances. 8. Optional helmet visor care or windscreen.
9. Receipt; the **receipt check** confirms litres × rate = amount and that both match the pump display and the board.
Illegal orders (lifting before the static pad, skipping the zero-check) throw — see `test/dispense.test.js`.

## Tanker decanting (act `decant`, Insight card "tanker")
Cones close the bay → engine off, handbrake, wheel chocks → **earthing clamp on first** → settle (15 min, shortened) →
seals and delivery note → dips (tank and compartments) and water-finding paste → grade-to-grade hoses at colour-coded
couplings (green Premier, blue Hi-Octane, yellow Diesel) → unload by gravity under supervision, spill kit and
extinguisher ready, fuelling only outside the 3 m zone → drain, disconnect, caps on, **earthing removed last**, final dips → leave by OUT.

## Safety drill (Y)
E-stop (all pumps isolated) → nozzles hung up, engines off → extinguisher up-wind, spill kit and sand → everyone walks
to the assembly point → manager calls Rescue 1122 / fire brigade 16 in a real fire → spill bagged, gas-detector check,
all clear, pumps reset. Captions for every step; attendants physically walk to the assembly point.

## Environment
Rainwater harvesting and wash-water recycling (`docs/SIM_MODELS_WATER.md`), solar on the canopy and EV carport, sealed
fill-point cabinet and spill kit, oil–water separator in AutoCare/AutoWash (see `docs/BUILDINGS.md`). Savings are SIMULATED.
