# Buildings and interiors (WS5 · R13, R24, R25)

Owner: C5. Entry `src/world/buildings/index.js` → `installBuildings(ctx)`; the result becomes `ctx.services.buildings`.

## Layout (20-kanal plot, all derived from `src/site/plan.js`)
Every position is computed from `ZONES`, `ROUTES`, `DRIVE_THRU` and `TANKER_STOP`; interior offsets are relative to the zone. No absolute coordinates.
- Building block `ZONES.building`: Shop Stop (`shopStop`), VIBE (`vibe`), washrooms (`washrooms`, front half of the east bay), musalla + wudu + drive-thru pickup room (`musalla`, back half). Doors: `DOOR_X` in `shell.js` (shop, café, washrooms on the front; musalla on the back wall). Women's washroom east door `EAST_DOOR` = (washrooms.x1, washrooms.z1 − 1.5) is where the Shaheen/EV covered walkway ends. Drive-thru window: the opening on the east wall at `DRIVE_THRU.window`.
- AutoWash `ZONES.autowash`: the tunnel centre line and entry come from `ROUTES.washTunnel`; s = −3 (load point) is its first point and `FINISH_S` (25 m) lands on its last point, which is also `ROUTES.washExit[0]`. Demo cars drive in along `ROUTES.toWash` and leave along `ROUTES.washExit`.
- AutoCare `ZONES.autocare`: three 4.5 m bays from the west, open front facing south, glazed waiting room in the south-east corner, tyre corner behind it.
- Rainwater corner `ZONES.rainwater` (the NW plot corner beside the wash exit, 5 × 7 m, long side along z). A 1.4 m visitor walk runs along the west side under a small demonstration canopy, which is itself a clean catchment feeding the downpipe. The exhibit faces that walk and is kerbed on the vehicle (east) side. Pipes to and from the wash plant run underground, under a duct cover along the kerb.

## Materials
`surfaces.js` makes height-field PBR sets (albedo, Sobel normal map, roughness/metalness) with `genPBR`: terrazzo with brass strips (shop), Ziarat marble (café, waiting room, counter tops), glazed subway tile (washrooms, café wainscot), grey porcelain, Sindhi brick (back walls), sand-cement render (piers, end walls), flake epoxy (AutoCare and the wash tunnel), sandstone paving (front walkway, rainwater corner). The maps are tiled in world metres (`SPAN`).

## 3D signage
`signage.js` traces Inter 800 glyphs from a canvas into outlines (marching squares → RDP → holes by containment) and extrudes them. Each sign is one merged geometry per material: emissive brand-colour faces plus brushed-metal returns. SHOP STOP: green and yellow blocks with white letters. VIBE café: black letters with a glowing white halo outline, red tittle and pixel scatter. AUTOCARE: white AUTO, orange (#F26522) CARE and an underline. The faces have a holographic scanline and sweep shader (`holo-signs` system). It slows to a static, dimmer sheen with `reducedMotion` and is damped with `photoSafe`. Night intensities stay around 2–2.4, just above the bloom threshold, so the letters glow without burning out.

## Files
| File | What it builds |
|---|---|
| `shell.js` | Image-4 shell: glazed shopfront (head 4.7 m, doors 2.1 m), PSO-blue extruded fascia with the Shop Stop logo, VIBE logo on a white lit panel, green bamboo LED panels (breathing at about 0.12 Hz, scaled by night), Hala-tile door surrounds, mang wind-catcher, rooftop solar module grid, plant screen, totem with lit chevron, terrace, drive-thru window frame, automatic doors, colliders |
| `shop.js` | Shop Stop: gondolas stocked from a packaging atlas (instanced), 19-door chiller with per-door frost, checkout, back office with 4-camera CCTV (rendered at ≤2 Hz, only while the player is in the office) |
| `cafe.js` | VIBE café: counter and stations, three menu screens, booths, family and high tables, window bar; exports `seats` |
| `washroom.js` | Lobby, men's, women's, accessible WC, baby change, QR feedback codes, musalla facing qibla, wudu trough, sabeel cooler, drive-thru pickup room. No audio |
| `autowash.js` | AutoWash tunnel: pay, conveyor, presoak, high pressure, three-colour foam curtains, side and top brushes deforming around the car, wax, spot-free rinse, dryer, hand-finish canopy, stage and water-meter screens, demo car loop |
| `autocare.js` | Three bays, two-post lifts, oil pit (an interior-mapped shader, so the ground is not cut), tyre changer, balancer, Carient dispensers, mechanics holding tools, live job board |
| `rainwater.js` | Rainwater cutaway: canopy downpipe → first-flush diverter → leaf screen + sand/carbon filter → 50 m³ glass-fronted tank (level from the water model) → pump → rinse; wash reclaim row (settling tanks → oil separator → filtration → clear tank → reuse); forecourt run-off → interceptor sign; SIMULATED screen |
| `common.js`, `props.js`, `products.js`, `fx.js`, `democar.js` | Merge kit, LOD, night emissives, palette, props, packaging atlas, particles, fallback car |
| `src/sim/wash.js`, `water.js`, `care.js` | Pure models (tested in `test/wash|water|care.test.js`) |

## Runtime API (`ctx.services.buildings`)
- `washroom.log` (from `createCleaningLog`), `washroom.dispatchCleaner(reason)`, `washroom.rate(stars, room)`, `washroom.summary()`. The cleaner (Nadia) walks a 30-game-minute round. A rating of 2★ or less dispatches her at once. Events: `washroom:round`, `washroom:cleaned`, `washroom:dispatch`.
- `wash.start(vehicleRoot, info) → Promise<{litres, reused}>` (reused = reclaimed + rain, always < litres), `wash.book(info)`, `wash.busy`, `wash.stage()`, `wash.kioskPos`, `wash.entryPos`, `wash.finishPos`. Emits `wash:stage {stage, name, prev, job, plate}`. Sets `root.userData.autoWash = true` while the car is driven by the tunnel.
- `care.book({type:'oil'|'tyre'|'battery'|'obd'|'brake', ...}) → {job, eta}`, `care.board()` returns lines such as "Bay 2: sedan · oil change · 12 min left". Emits `care:stage`.
- `water`: the water model (`state`, `tick`, `wash`, `newDay`, `annual()`).
- `doors`, `stationRate()` (game s per real s: 12, or weather auto-speed × 60), `clock()` (game minutes), `seats`, `sit`, `cctv`.

## Water accounting
Each stage in `WASH_STAGES` has a `reuse` share, the most it may draw from the reclaim loop: presoak 1.0, high pressure 0.7, foam 0.4, brushes 0.85, wax 0. The RO spot-free rinse is the only `soft` stage, and it is the only one fed from the rain tank. One car uses 158 L: about 92 L is reclaimed (58 %, `RECLAIM_SHARE`) and up to 24 L comes from rain (15 %, `SOFT_SHARE`). That makes about 73 % reused while the tank has water, and 58 % when it is dry. Before this change the reclaim pool covered every arch, so a car reported 158 of 158 L reused. `annualEstimate` uses the same shares. The roof catchment is 760 + 1,160 + 180 m².

## Interactions
Order at the VIBE counter (counter-channel order, paid, collected at pickup when ready). Shop Stop checkout. Sit at any free café seat (first-person seated camera with periodic sips; any move key stands you up). Read the cleanliness log. Scan the QR feedback on washroom doors. Open a chiller door (the frost clears). Take water at the sabeel. Watch and book at the AutoCare board. Use the AutoWash kiosk (in a vehicle, the car goes through the tunnel).
Insights: `washroom`, `vibe`, `shopstop`, `oil-change`, `water`. Areas: shopstop, vibe, washrooms, musalla, office, autowash, autocare, terrace, rainwater.

## Performance
Geometry is merged per material per zone. Interior detail groups (shop, café, washrooms, AutoCare) hide when the camera is more than about 45–50 m away. NPC animation runs only when the camera is near. Point lights are always present; only their intensity changes, so the light count stays constant.
