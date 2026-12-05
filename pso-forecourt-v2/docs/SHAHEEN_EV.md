# PSO Shaheen and the EV hub (WS6 + WS7) — owner C6

## Files
| file | what |
|---|---|
| `src/world/shaheen.js` | `installShaheen(ctx)`: canopy, arch, check-in, attendants, chargers, swap cabinet, lounge, walkway, APIs |
| `src/world/shaheen/canopy.js` | crescent-plan gull-wing ("falcon") roof, feather coffers (pink glow at night), columns with feather struts, gold crest, entry arch |
| `src/world/shaheen/signs.js` | all Shaheen signage in one atlas (trilingual; roundel via `drawLogo`, never recoloured) |
| `src/world/evhub.js` | `installEVHub(ctx)`: solar carport, 4 Electro DC + 4 AC, inverter wall, cable tray, map totem, EV lounge, fleet, APIs |
| `src/world/ev/kit.js` | batcher (merge per material), metre-UV geometry helpers, sign atlas, canvas text/icons |
| `src/world/ev/chargers.js` | Electro DC unit, AC post, e-scooty dock; one dynamic mesh for all cables (bezier sag, plug-in animation), instanced plugs and status bars; session screen drawing |
| `src/world/ev/fleet.js` | instanced EVs / e-scooties (≈6 draw calls per fleet) that drive in, park, reverse out |
| `src/world/ev/furniture.js` | glass pavilion builder (frosted band 0.9–1.5 m, door gaps, colliders) + sofas, tables, plants, shelf, lockers, counter |
| `src/sim/charging.js` | pure model (no THREE/DOM) — `test/charging.test.js` |

## Layout (from `src/site/plan.js`)
* Canopy over `ZONES.shaheenCanopy`, centred on `SHAHEEN_ISLAND` (z −31); soffit 5.4 m at the spine rising to ~6.3 m at the edges. Columns on the island at x 46.2 / 52 / 57.8 (clear of the MPDs at 49 and 55). Dispensers and island kerb are C0's.
* Entry arch across the Shaheen approach at z −40.6 (legs x 59.7 and 67.3); cars on `ROUTES.toShaheen` (x≈63, heading south) pass through it. Check-in screen on a pedestal at (60.9, −41.4) facing arriving drivers.
* Shaheen chargers: bays S1 (AC), S2 (AC), S3 (DC) nose-in south at x 42.8/45.8/48.8, chargers at z −16.4; e-scooty docks D1–D3 at x 51.6–53.4; swap cabinet on the lounge west wall; help pillar at (51, −23.4).
* Lounge `ZONES.shaheenLounge`: north door (to the canopy), south door → covered walkway along z −13 then south along x 39.7, zebra over the EV exit lane (z −9.5…−4.5) and over the parking lane at z 0.6…2.6 to the washroom block's east side (x 32); trilingual "Women's washroom" signs along it.
* EV hub: bays E1–E4 DC (120 kW), E5–E8 AC (11 kW) at x 43.1…64.1, nose-in south from the lane z −7.2; carport columns on the south line z 3.0, roof rising north (PV faces south, ~10°), 21 × 4 modules of 1.13 × 2.28 m; inverter room x 41.6…52, z 4.3…8.3; map totem at (69.2, −1.2) facing arrivals; EV lounge `ZONES.evLounge` (doors west and north).

## HSE note
Nearest charger to a Shaheen dispenser ground zone: S3 at (48.8, −16.4) is 14.6 m from MPD (49, −31) — outside the 6 m ground zone; all Shaheen bays begin at z −22.6 (8.4 m). No exceptions needed. EV hub is > 25 m from any dispenser.

## APIs
`ctx.services.shaheen`
* `attendants` — two `createHumanoid` women (pink-and-navy uniform, one with hijab). Each has `home {x,z,yaw}`, `busy` (set `true` while C0 drives her; my idle system then leaves her alone), `name`.
* `reserve({kind:'scooter'|'ac'|'dc', who, soc, arrive})` → `{ id, bay, kind, who, card(), cancel() }`; `card()` → `{pct, minutes, text:"your scooter is 64 % charged, 18 min left", kwh, cost, simulated:true}` (also shown live on the lounge screen). `null` if all busy.
* `card()`, `sessions()`, `cabinet()`, `checkin(info)`, `help()`, `swap(soc)`, `bays`, `dispensers`, `island`.
* Listens `gate:entry` (when `lane === 'shaheen'` or `vehicle.toShaheen`): greets on the check-in screen (name only if opted in), emits `shaheen:checkin`.
* Help button (pillar + lounge wall plate): toast "Help requested — the duty supervisor is on the way" + caption + `shaheen:help`.

`ctx.services.evhub`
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

## Verified (headless, --q low)
Shaheen canopy golden hour and night, lounge interior (live card, VIBE menu, mothers' room, Wi-Fi), EV hub wide, Electro DC close-up with live session screens. 0 console errors, 0 guarded errors.

## Known limits
* Fleet EVs are my own instanced shell (no `src/traffic/models.js` at install time); scooters don't ride in — they are docked/undocked when out of view (> 35 m) to avoid riderless motion.
* Player-vehicle charging plugs to a point near the car (no port data from C11's vehicles).
* Walkway roofs end at the two lane crossings (zebras), by design.
