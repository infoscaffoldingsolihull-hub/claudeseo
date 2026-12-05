# Traffic, district, people and the customer journey (WS10 · R8, R27)

All figures are **SIMULATED**. The shop names, hoardings, plates and people are invented. The only real brand names used are PSO's own sub-brands.

## Files
| Area | Files |
|---|---|
| Pure logic (no THREE/DOM, `node:test`) | `src/sim/idm.js`, `src/sim/queue.js`, `src/sim/journey.js`, `src/sim/crowd.js`; tests `test/idm.test.js`, `test/queue.test.js`, `test/journey.test.js` |
| Vehicles | `src/traffic/models.js` (20 types), `src/traffic/vtex.js` (plates, truck art, PSO tanker livery, dirt) |
| Road network + sim | `src/traffic/path.js`, `src/traffic/network.js`, `src/traffic/sim.js`, `src/traffic/index.js` |
| Site routes, parking, street-light spots (pure) | `src/traffic/layout.js` (used by customers, ground and `test/journey.test.js`) |
| Ground, road surface, markings | `src/world/ground.js` |
| District | `src/traffic/district.js` |
| Customer journeys + Journey Cam | `src/traffic/customers.js` |
| People | `src/people/humanoid.js`, `src/people/persons.js`, `src/people/index.js` |

## Vehicles: `createVehicle(type, {rng, color, plate, driver, passengers, photoSafe})`
The 20 types are hatch800, sedan, midsedan, suv, pickup, van, ambulance, minibus, bus, truckArt (decorated truck), waterTanker, psoTanker, moto70, moto125, scooter, escooty, rickshaw, chingchi, bicycle and donkeyCart.
Every model has a forward direction of +Z, sits on the left-hand-drive-road side with a right-hand-drive driver, and uses LODs (near, mid, far, cull).
The call returns `{root, type, kind, length, width, height, wheels, fillerSide, fillerOffset, seats, plate, lights, setLights({head, brake, left, right, hazard, beacon}), setWipers, setWindow, setEngine, addOccupant, update(dt, speed, steer, cheap), dispose}`.

## Road network and traffic
- **Layout.** Everything comes from `ROAD` in `src/site/plan.js`: the 6-lane dual carriageway lies outside the 116 × 88 m plot (SITE −58..58 × −44..44). South footpath z −47..−44, westbound carriageway −57.5..−47, median −60..−57.5 (kerbed, planted), eastbound carriageway −70.5..−60, north footpath −74..−70.5. Left-hand traffic.
- **Junction.** A signalised T-junction (`JUNCTION` in `network.js`) with zebra crossings; its side road is derived from the north footpath. Phase A (main road) runs green 26 s, amber 3 s, all-red 2 s. Phase B (side road plus pedestrians) runs green 14 s, amber 3 s, all-red 2 s.
- **Other crossings.** The mid-block zebra `z-mid` sits just west of the OUT gate (x −70..−66, `ZEBRAS`). Mehran Chowk is a roundabout 45 m north of the north footpath, where entering traffic yields to traffic already on the ring.
- **Driving model.** IDM car-following, plus a forward-cone check with priority tie-break. Stop constraints come from signals, zebras, yields and controller stops; controller stops are exact.
- **Behaviour.** Drivers change lanes and use indicators. Motorcycles filter between lanes. Polite horn taps emit `traffic:horn {pos, kind}`. The ambulance uses lane 2 with its beacon and emits `traffic:siren`; other traffic pulls left for it.
- **Robustness.** A stuck detector removes vehicles that stop moving. Models are pooled. AI traffic treats the player's car (`ctx.services.vehicles.current()`) as an obstacle.
- **Density.** Target count = `ctx.tier.traffic × density`. Density depends on the hour, rain and storm, and is halved in Calm mode.

## Customer journey (`src/sim/journey.js` + `src/traffic/customers.js` + `src/traffic/layout.js`)
Every customer drives a private path built from `plan.js` `ROUTES` (Chaikin-smoothed) and is handed back to westbound lane 0 just west of the OUT gate (`HANDOVER_X`). `test/journey.test.js` samples every route every 0.25 m and checks it stays on the road or plot and clear of the building, AutoCare, the lounges and all islands.
1. The driver decides to stop, then switches on the left indicator. A customer is spawned every 24–46 s, divided by the current traffic density.
2. The car turns in at the IN gate. At the gantry it emits `gate:entry {vehicle:{plate,kind,color,optedIn,driverName,type}, lane, laneLabel}`; the ground's LED lane dots pulse along the chosen lane.
3. **Lane choice:**
   - Islands 1–4, north or south side (`ROUTES.toIslands`). Island 1 is the Fast Lane for prepaid customers.
   - The motorcycle island (`ROUTES.toMoto` / `motoExit`).
   - PSO Shaheen (`ROUTES.toShaheen`, through the arch, then the island's south lane; leaves by the northbound lane beside the Shaheen zone, giving way where it merges onto the frontage).
   - The EV hub (Electro): the car follows `evArrival(bay)` from `src/world/ev/layout.js` along `EV.laneZ` and noses into a free charger bay; it calls `ctx.services.evhub.startSession(bay, {root, plate, soc})` so the hub's cable plugs into it. After charging it reverses out (tail swinging east), then leaves by `evDeparture(bay)`: it gives way to southbound east-corridor traffic, holds while the tanker unloads, and exits through OUT.
4. **Queueing** uses `createQueue` (`src/sim/queue.js`). The car at the head takes the westmost free point it can reach. Engines are switched off in long queues.
5. **At the pump** the driver switches the engine off and lowers the window. The call is `ctx.services.forecourt.requestFuel(pointId, {vehicle:{root,kind,plate,driverName,optedIn,model}, grade, preset, payment, helmetCare})`.
   - If the forecourt service is missing, or the promise fails, a timed stop from `fallbackServiceTime` is used instead.
   - A 420 s guard prevents a car from waiting forever.
6. **Payment.** The driver pays, then waits 5 s for the receipt.
7. **Extras:**
   - In-lane kiosk orders: `orders.create({channel:'in-lane-kiosk', items, plate, bay, deliverTo:'car'})`, then `orders.pay`. The car waits until the VIBE runner delivers, or 150 s.
   - **Park first** (Shop Stop / VIBE / garden): the bay is reserved at spawn. The car goes down the east corridor past the drive-thru, into a drive-through bay off the parking aisle (`PARK` in `layout.js`, accessible and EV bays marked). The driver walks to the door, shops, returns, then drives out north beside the EV hub (giving way across the southbound corridor) and fuels at island 4.
   - AutoWash: island 4 south lane, then the service lane and the tunnel (0.7 m/s inside), holding while the tanker unloads.
8. **Exit.** At the OUT gantry it emits `gate:exit`. The car gives way to the westbound kerb lane, merges with its indicator on, and becomes normal road traffic.

The tanker (`spawnTanker`) follows `ROUTES.tanker` to `TANKER_STOP` and leaves by `ROUTES.tankerExit`; while it stands in the bay every service-lane user holds at `SERVICE_HOLD_X`.

The dwell model (`dwellModel`) gives a gate-to-gate median of about **200 s** for fuel-only visits; `test/journey.test.js` checks this.

### API
- `ctx.services.people.journeys`
  - `.stats()` returns `{vehiclesPerHour, completed, active, medianDwell, medianDwellFuelOnly, queueByIsland:{1..4}, ordersByChannel, attachRate, carWindowDeliveries, fastLaneShare, shaheenUse, evUse, simulated:true, log:[…]}`.
  - Also `.active()`, `.log()`, `.steps`, `.labels`, `.camera`.
- `ctx.services.people.followCustomer()` and `ctx.services.traffic.followCustomer()` start the Journey Cam.
- `ctx.services.traffic.spawnCustomer({kind:'car'|'moto'|'ev', lane, point:'mpd3S', grade, preset, gender})` returns `{journey, agent, vehicle}` or `null`.
- `ctx.services.traffic.spawnTanker()` returns `{arrived():bool, leave(), vehicle, agent}`. The tanker enters at IN, stops at `TANKER_STOP` with hazards on, and leaves through OUT.
- `spawnCustomer({near: x})` starts the car on the road at x (`near: true` = a little upstream of the IN gate).
- `ctx.services.traffic.siteVehicles()` returns `[{root, pos, type, plate, journey, phase}]`.
- `ctx.services.traffic.vehicles` is the array of live models; `.agents`, `.signals`, `.district`, `.zebraClear/Enter/Leave(id)`, `.density()` and `.stats()` are also available.

### Journey Cam
- Toggle it with the key bound to `ctx.act` action `journeyCam` (J). Press Esc or J again to exit.
- While it is active, `ctx.player.enabled` is false. It emits `camera:view {view:'journey'|'player'}`.
- A timeline strip `#journey-cam` sits at top-centre, 150 px from the top, below the toasts and clear of `#status` and `#dock`. It shows the 12 steps, the elapsed time and the latest event.
- When a journey finishes, the camera moves on to the next customer.

## District (`src/traffic/district.js`)
- **Buildings.** 3–7 storey plastered blocks in 14 warm tints along both sides of the road and in back rows, built from one façade atlas (8 × 8 tiles: 16 window types, arched old windows, rear windows, open shops, shutters, glass shopfronts, doors, pipes). The atlas alpha is a wall mask: the building tint colours plaster only and glass stays glossy. Fronts have shops with trilingual signboards and awnings, balconies with railings, floor ledges; roofs have parapets, stair cabins, instanced water tanks, AC units, dishes and wind-catchers.
- **Night.** Each window tile has an emissive twin (warm, cool, TV-blue or off); about a third stay dark. Shop interiors glow with their own goods.
- **Neighbours.** West of the plot a single-storey shop row, east a three-storey plaza; the plot boundary wall (0.9 m near the frontage, 2.4 m beyond) with pilasters.
- **Cost.** Merged per 110 m sector (facades, trim, railings, signs), railings and signs hidden beyond 170 m, a distant skyline ring from the same atlas. Low tier stays under 500 draw calls for the whole scene (shots: 290–620).
- **Street lights** (`streetLightSpots()` in `layout.js`): every 30 m on both footpaths (single arm over the road) and on the median (double arm), skipping the gate mouths and the zebra. Instanced poles and heads, additive light pools, and 2 (Low) or 4 shared PointLights moved to the heads nearest the camera 4× a second. They switch on with a photocell hysteresis on the weather night factor (on above 0.32, off below 0.24).
- Also: electric poles with tangled cables, transformers, bus stops, a rickshaw stand, a chai dhaba, hoardings, the side street and Mehran Chowk.

## Ground (`src/world/ground.js`)
- Saw-cut concrete slabs over the canopies, moto and Shaheen aprons, the tanker bay and the gate aprons; pavers elsewhere on the plot; tuff-tile footpaths with kerb stones; black/yellow kerbs at the gates, the zebra and the median.
- One merged paint mesh: lane dashes, edge and median lines, zebra with give-way lines, zig-zags and tactile paving, arrows, island lane arrows and nose chevrons, frontage/service/moto/Shaheen lanes, the tanker hatch box and parking bays.
- One decal mesh (2 × 2 atlas): wheel-path wear, patches, cracks, oil under every fuelling point and along the lanes. Trench drains with gratings; LED lane dots (`ctx.services.laneDots.pulse(lane)`).

## People (`src/people`)
- **`createHumanoid(opts)`** builds a skinned procedural humanoid. The contract is unchanged:
  - `{root, height, speed, setAnim, anim, lookAt, hand, head, update, dispose}`.
  - Extras: `setUpper`, `setSeat`, `prop(kind)`, `clearProps`, `say`.
  - Feet are planted using IK; stride length is locked to speed.
- **`randomPerson(rng, {role, gender})`** generates a person. `HEROES` holds 24 named presets, and `heroOpts(id)` returns one of them.
- **`installPeople`** adds:
  - Footpath walkers who keep left; some cross at the zebras when `traffic.zebraClear` allows.
  - Forecourt walkway shoppers along the building's north face.
  - Chai dhaba sitters (on the dhaba's chairs).
  - A family taking a selfie on the pond's east bank.
  - A tyre-pressure check at AutoCare.
  - Chai dhaba regulars and bus-stop waiters.
  - Khalid, the security guard at the IN gate, who beckons arriving customers. His lines are captioned.
- **Weather.** In rain, people carry umbrellas. In storms, they hurry.
- **LOD.** Up to `ctx.tier.npc` people within 25 m animate every frame. Others update at 4–10 Hz, and anyone beyond 140 m is culled.
- **VIBE runner (`people.runner = true`).**
  - Takes `runner:dispatch {order, target}` jobs.
  - Walks from the VIBE door (south face of VIBE) to the customer's car, or to the given target.
  - Calls `orders.set(order, 'out-to-car')` before setting off and `'delivered'` on handover, and emits `order:handover`.
  - Captions the handover, then walks back.
- Pump attendants are the forecourt's responsibility (C0), not part of this module.

## Limits
- At the Low tier there are 24 road vehicles, so a single view of the road can look sparse. The High tier has 60 or more.
- People avoid the driving lanes with a simple blocked-area test. They do not path-find around buildings.
