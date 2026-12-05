# PSO Shaheen and the EV hub (WS6 + WS7) — owner C6

## Files
| file | what |
|---|---|
| `src/world/shaheen.js` | `installShaheen(ctx)`: canopy, arch, check-in, attendants, chargers, swap cabinet, lounge, walkway, APIs |
| `src/world/shaheen/canopy.js` | crescent-plan gull-wing ("falcon") roof, feather coffers (pink glow at night), columns with feather struts, gold crest, entry arch |
| `src/world/shaheen/signs.js` | all Shaheen signage in one atlas (trilingual; roundel via `drawLogo`, never recoloured) |
| `src/world/evhub.js` | `installEVHub(ctx)`: EV canopy via `buildCanopy`, 4 Electro DC + 4 AC, power room, transformer/BESS, cable tray, map totem, EV lounge, fleet, APIs |
| `src/world/ev/layout.js` | pure layout: every position from plan.js (tested) |
| `src/world/ev/kit.js` | batcher (also `pvTexture()`, `terrazzo()` PBR floors), (merge per material), metre-UV geometry helpers, sign atlas, canvas text/icons |
| `src/world/ev/chargers.js` | Electro DC unit, AC post, e-scooty dock; one dynamic mesh for all cables (bezier sag, plug-in animation), instanced plugs and status bars; session screen drawing |
| `src/world/ev/fleet.js` | instanced EVs / e-scooties (≈6 draw calls per fleet) that drive in, park, reverse out |
| `src/world/ev/furniture.js` | glass pavilion builder (frosted band 0.9–1.5 m, door gaps, colliders) + sofas, tables, plants, shelf, lockers, counter |
| `src/sim/charging.js` | pure model (no THREE/DOM) — `test/charging.test.js` |

## Layout (round 2: 20-kanal plot) — all derived from `src/site/plan.js` via `src/world/ev/layout.js`
`src/world/ev/layout.js` is a pure module (no THREE) that turns plan.js zones, `SHAHEEN_ISLAND`, `DISPENSERS` and
`ROUTES` into every position used by both builders; `test/charging.test.js` checks it (inside zones, clear of routes,
chargers > 6 m from every MPD). Only offsets relative to a zone are literal.
* **Shaheen canopy** inscribed in `ZONES.shaheenCanopy` (27..40 × −34..−24, soffit 5.4): crescent radii = half the rect,
  bite scaled with it. Columns on the island at x0+0.45 / between the MPDs / x1−0.45 (clear of MPDs at x 31 and 36).
  Roof: PV modules on both gull-wing slopes (point-in-crescent tested, clear of crest and wordmark) and a pink LED top
  border (`shaheen-led-border`) proud of the roof edge.
* **Entry arch** across `ROUTES.toShaheen` at `zone.z0 + 0.5` (x from the route ± 2.55 m, 5.3 m high, pink LED lines).
  Check-in pedestal on the driver's (west) side, facing east.
* **Women's EV bays** S1/S2 (AC) S3 (DC) nose-in south in the strip between the island's south fuelling lane and the zone's
  south edge (bays `zone.z1−8 … zone.z1−2.8`, chargers on a kerb beyond); e-scooty docks D1–D3 + swap cabinet on the
  lounge's west wall; help pillar west of S1. Arrival = `ROUTES.entry` + `toShaheen` then an arrival line 1.9 m north
  of the bays; departure = reverse out, west, `ROUTES.shaheenExit` + `ROUTES.exit`.
* **Shaheen lounge** `ZONES.shaheenLounge` (7 × 8 m): pink terrazzo floor, sofa group, reading nook, lockers + shelf on
  the west wall, VIBE coffee & juice bar (marble back counter, espresso, grinder, juicer, fridge) on the east wall,
  mothers' & baby room in the NE corner, live card screen on its partition.
* **Covered walkway**: lounge south door → west along the 2 m strip between the Shaheen and EV zones → south along the EV
  zone's west edge (x 30.2..32) → zebra across the drive-thru lane to the building's east "women" door
  (`washrooms.z1 − 1.5`). A zebra (no roof) crosses the EV exit lane. Nothing on the east corridor (x ≈ 23).
* **EV hub** `ZONES.ev`: lane `z0+2.6`; 8 bays (E1–E4 DC 120 kW, E5–E8 AC 11 kW) at 3.0 m pitch, x0+4.5 …;
  chargers on a 2 m kerb with duct covers; **EV canopy = `buildCanopy` from `forecourt/canopy.js`** (`evCanopy`, 'PSO
  Electro', solar, green LED border, PSO palette) over the bays/kerb, four dendriform trees on the kerb between charger
  pairs; cable tray under the soffit with drops to the DC units. South apron: power room (4 PV inverters, LV panel, solar
  meter screen), transformer + 500 kWh battery pad behind a mesh fence, network-map totem facing north, benches.
  Arrival = `ROUTES.entry` + `ROUTES.toEV` then the lane; departure = lane west → service lane → `tankerExit` → exit.
* **EV lounge** `ZONES.evLounge` (8 × 8 m): green-flecked terrazzo, coffee bar with pendants and stools (east wall), sofa
  group on a rug, laptop bench (west wall), live session board (south wall).

## HSE note
Nearest charger to a dispenser: S3 at (34.8, −16.05) is 13 m from MPD 12 (36, −29) — outside the 6 m ground zone
(asserted in the test). EV hub chargers are > 25 m from every dispenser.

## APIs
`ctx.services.shaheen`
* `attendants` — two `createHumanoid` women (pink-and-navy uniform, one with hijab). Each has `home {x,z,yaw}`, `busy` (set `true` while C0 drives her; my idle system then leaves her alone), `name`.
* `reserve({kind:'scooter'|'ac'|'dc', who, soc, arrive})` → `{ id, bay, kind, who, card(), cancel() }`; `card()` → `{pct, minutes, text:"your scooter is 64 % charged, 18 min left", kwh, cost, simulated:true}` (also shown live on the lounge screen). `null` if all busy.
* `card()`, `sessions()`, `cabinet()`, `checkin(info)`, `help()`, `swap(soc)`, `bays`, `dispensers`, `island`.
* Listens `gate:entry` (when `lane === 'shaheen'` or `vehicle.toShaheen`): greets on the check-in screen (name only if opted in), emits `shaheen:checkin`.
* Help button (pillar + lounge wall plate): toast "Help requested — the duty supervisor is on the way" + caption + `shaheen:help`.

`ctx.services.evhub`
* `status()` → `{total, free, dcFree, acFree, simulated}` (used by the phone app); `customerStop` = end of `ROUTES.toEV`.
* `sessions()` → snapshots `{id, bay, kind, soc, target, kwh, cost, kw, minutesLeft, state, plate, simulated}`.
* `startSession(bay, vehicle)` — bay `'E1'…'E8'` or index. With `vehicle.root` (a parked Object3D) the plug goes to it; without, an EV drives in and plugs in. `stopSession(bay)`.
* Emits `ev:session` `{phase:'start'|'complete'|'end'|'reserved'|'swap', area:'ev'|'shaheen', session}`.

Interactables: plug in / check / unplug at every bay and dock (foot or vehicle), battery swap, help ×2, check-in, reserve (lounge screen), VIBE coffee & juice counter and EV coffee bar (`ctx.services.orders.create({channel:'counter'})`), phone lockers, mothers' room, Wi-Fi, reading shelf, EV map ("find a charger"), solar meter.
Insights: `shaheen` (61 % female, `survey.female`, §4.2) at the lounge entrance; `ev` (EV1 2.76, Rec. f) above the map. Areas: `shaheen-lounge`, `shaheen`, `ev-lounge`, `ev`.

## Simulation model (SIMULATED) — `src/sim/charging.js`
* Power = min(charger kW, vehicle kW) × curve(SoC): soft start, flat to 80 %, then a taper to 8 % of peak at 100 % ("fast to 80 %, slower after").
* Efficiency AC 0.90, DC 0.93, scooter 0.88; meter counts grid-side kWh. Tariffs (illustrative): DC PKR 78/kWh, AC/scooter PKR 58/kWh. DC sessions stop at 80 %, AC at 100 %, scooters at 90 %.
* Sessions run at `TIME_SCALE = 10` (every screen says "SIMULATED · time ×10").
* Swap cabinet: 8 slots of 1.8 kWh packs charging at 0.6 kW on the same curve; states empty / charging / ready (≥ 95 %) / reserved; a swap releases the fullest ready pack and starts charging the rider's pack.
* Survey numbers shown come only from `capstone.json` (`survey.female`, `ev.mean`, `ev.acLoungeWifiPct`, `ev.coffeeSnackPct`, `company.evChargersKhiPew`, `company.solarMWtarget`). The network map spaces the 9 stops evenly along a schematic Karachi → Hyderabad → Sukkur → Multan → Lahore → Islamabad → Peshawar route and says "illustrative positions".

## Performance
Static geometry merged per material through the batcher; all signs of an area are one atlas (2080 × 3072 Shaheen, 2080 × 2048 EV). Measured mesh count: Shaheen 78 (incl. two humanoids ≈ 40), EV hub 60, i.e. ~138 draw calls for both areas. Screens: Shaheen 9 (check-in, swap, lounge card, 6 chargers/docks), EV 11 (8 chargers, map, lounge board, solar). Point lights: one under each canopy/carport (night-scaled); lounge interior lights only on tiers with `maxLights ≥ 6` (otherwise interiors self-light at night through emissive fill).

## Verified (headless, --q low, round 2)
Shaheen day/night (arch, check-in, canopy), Shaheen roof top view (PV + border), Shaheen bays and walkway, both lounges,
EV hub day/night, lane markings. 0 console errors from these modules.

## Known limits
* Fleet EVs are my own instanced shell (no `src/traffic/models.js` at install time); scooters don't ride in — they are docked/undocked when out of view (> 35 m) to avoid riderless motion.
* Player-vehicle charging plugs to a point near the car (no port data from C11's vehicles).
* Walkway roofs end at the two lane crossings (zebras), by design.
