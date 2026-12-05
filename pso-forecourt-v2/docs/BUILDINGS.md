# Buildings and interiors (WS5 · R13, R24, R25)

Owner: C5. Entry `src/world/buildings/index.js` → `installBuildings(ctx)`; the result becomes `ctx.services.buildings`.

## Files
| File | What it builds |
|---|---|
| `shell.js` | Image-4 shell: glazed shopfront (head 4.7 m, doors 2.1 m), PSO-blue extruded fascia with the Shop Stop logo, VIBE logo on a white lit panel, green bamboo LED panels (breathing at about 0.12 Hz, scaled by night), Hala-tile door surrounds, mang wind-catcher, rooftop solar module grid, plant screen, totem with lit chevron, terrace, drive-thru window frame, automatic doors, colliders |
| `shop.js` | Shop Stop: gondolas stocked from a packaging atlas (instanced), 19-door chiller with per-door frost, checkout, back office with 4-camera CCTV (rendered at ≤2 Hz, only while the player is in the office) |
| `cafe.js` | VIBE café: counter and stations, three menu screens, booths, family and high tables, window bar; exports `seats` |
| `washroom.js` | Lobby, men's, women's, accessible WC, baby change, QR feedback codes, musalla facing qibla, wudu trough, sabeel cooler, drive-thru pickup room. No audio |
| `autowash.js` | AutoWash tunnel: pay, conveyor, presoak, high pressure, three-colour foam curtains, side and top brushes deforming around the car, wax, spot-free rinse, dryer, hand-finish canopy, stage and water-meter screens, demo car loop |
| `autocare.js` | Three bays, two-post lifts, oil pit (an interior-mapped shader, so the ground is not cut), tyre changer, balancer, Carient dispensers, mechanics holding tools, live job board |
| `rainwater.js` | Rainwater cutaway: downpipe → first-flush diverter → leaf screen + sand/carbon filter → 50 m³ glass-fronted tank (level from the water model) → pump → rinse; wash reclaim row (settling tanks → oil separator → filtration → clear tank → reuse); forecourt run-off → interceptor sign; SIMULATED screen |
| `common.js`, `props.js`, `products.js`, `fx.js`, `democar.js` | Merge kit, LOD, night emissives, palette, props, packaging atlas, particles, fallback car |
| `src/sim/wash.js`, `water.js`, `care.js` | Pure models (tested in `test/wash|water|care.test.js`) |

## Runtime API (`ctx.services.buildings`)
- `washroom.log` (from `createCleaningLog`), `washroom.dispatchCleaner(reason)`, `washroom.rate(stars, room)`, `washroom.summary()`. The cleaner (Nadia) walks a 30-game-minute round. A rating of 2★ or less dispatches her at once. Events: `washroom:round`, `washroom:cleaned`, `washroom:dispatch`.
- `wash.start(vehicleRoot, info) → Promise<{litres, reused}>`, `wash.book(info)`, `wash.busy`, `wash.stage()`. Emits `wash:stage {stage, name, prev, job, plate}`. Sets `root.userData.autoWash = true` while the car is driven by the tunnel.
- `care.book({type:'oil'|'tyre'|'battery'|'obd'|'brake', ...}) → {job, eta}`, `care.board()` returns lines such as "Bay 2: sedan · oil change · 12 min left". Emits `care:stage`.
- `water`: the water model (`state`, `tick`, `wash`, `newDay`, `annual()`).
- `doors`, `stationRate()` (game s per real s: 12, or weather auto-speed × 60), `clock()` (game minutes), `seats`, `sit`, `cctv`.

## Interactions
Order at the VIBE counter (counter-channel order, paid, collected at pickup when ready). Shop Stop checkout. Sit at any free café seat (first-person seated camera with periodic sips; any move key stands you up). Read the cleanliness log. Scan the QR feedback on washroom doors. Open a chiller door (the frost clears). Take water at the sabeel. Watch and book at the AutoCare board. Use the AutoWash kiosk (in a vehicle, the car goes through the tunnel).
Insights: `washroom`, `vibe`, `shopstop`, `oil-change`, `water`. Areas: shopstop, vibe, washrooms, musalla, office, autowash, autocare, terrace, rainwater.

## Performance
Geometry is merged per material per zone. Interior detail groups (shop, café, washrooms, AutoCare) hide when the camera is more than about 45–50 m away. NPC animation runs only when the camera is near. Point lights are always present; only their intensity changes, so the light count stays constant.
