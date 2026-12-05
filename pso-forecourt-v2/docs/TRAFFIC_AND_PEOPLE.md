# Traffic, district, people and the customer journey (WS10 · R8, R27)

All figures are **SIMULATED**. The shop names, hoardings, plates and people are invented. The only real brand names used are PSO's own sub-brands.

## Files
| Area | Files |
|---|---|
| Pure logic (no THREE/DOM, `node:test`) | `src/sim/idm.js`, `src/sim/queue.js`, `src/sim/journey.js`, `src/sim/crowd.js`; tests `test/idm.test.js`, `test/queue.test.js`, `test/journey.test.js` |
| Vehicles | `src/traffic/models.js` (20 types), `src/traffic/vtex.js` (plates, truck art, PSO tanker livery, dirt) |
| Road network + sim | `src/traffic/path.js`, `src/traffic/network.js`, `src/traffic/sim.js`, `src/traffic/index.js` |
| District | `src/traffic/district.js` |
| Customer journeys + Journey Cam | `src/traffic/customers.js` |
| People | `src/people/humanoid.js`, `src/people/persons.js`, `src/people/index.js` |

## Vehicles: `createVehicle(type, {rng, color, plate, driver, passengers, photoSafe})`
The 20 types are hatch800, sedan, midsedan, suv, pickup, van, ambulance, minibus, bus, truckArt (decorated truck), waterTanker, psoTanker, moto70, moto125, scooter, escooty, rickshaw, chingchi, bicycle and donkeyCart.
Every model has a forward direction of +Z, sits on the left-hand-drive-road side with a right-hand-drive driver, and uses LODs (near, mid, far, cull).
The call returns `{root, type, kind, length, width, height, wheels, fillerSide, fillerOffset, seats, plate, lights, setLights({head, brake, left, right, hazard, beacon}), setWipers, setWindow, setEngine, addOccupant, update(dt, speed, steer, cheap), dispose}`.

## Road network and traffic
- **Layout.** The road is a 6-lane dual carriageway with left-hand traffic. The south carriageway runs westbound and the north carriageway eastbound.
- **Junction at x = −150.** A signalised T-junction with zebra crossings. Phase A (main road) runs green 26 s, amber 3 s, all-red 2 s. Phase B (side road plus pedestrians) runs green 14 s, amber 3 s, all-red 2 s.
- **Other crossings.** There is a mid-block zebra at x ≈ −108. Mehran Chowk is a roundabout at (150, −140), R = 10, where entering traffic yields to traffic already on the ring.
- **Driving model.** IDM car-following, plus a forward-cone check with priority tie-break. Stop constraints come from signals, zebras, yields and controller stops; controller stops are exact.
- **Behaviour.** Drivers change lanes and use indicators. Motorcycles filter between lanes. Polite horn taps emit `traffic:horn {pos, kind}`. The ambulance uses lane 2 with its beacon and emits `traffic:siren`; other traffic pulls left for it.
- **Robustness.** A stuck detector removes vehicles that stop moving. Models are pooled. AI traffic treats the player's car (`ctx.services.vehicles.current()`) as an obstacle.
- **Density.** Target count = `ctx.tier.traffic × density`. Density depends on the hour, rain and storm, and is halved in Calm mode.

## Customer journey (`src/sim/journey.js` + `src/traffic/customers.js`)
1. The driver decides to stop, then switches on the left indicator. A customer is spawned every 24–46 s, divided by the current traffic density.
2. The car turns in at the IN gate. At the gantry it emits `gate:entry {vehicle:{plate,kind,color,optedIn,driverName,type}, lane, laneLabel}`.
3. **Lane choice:**
   - Islands 1–4, north or south side. Island 1 is the Fast Lane for prepaid customers.
   - The motorcycle island.
   - PSO Shaheen, used by some women.
   - The EV hub, with Electro DC chargers.
4. **Queueing** uses `createQueue` (`src/sim/queue.js`). The car at the head takes the westmost free point it can reach. Engines are switched off in long queues.
5. **At the pump** the driver switches the engine off and lowers the window. The call is `ctx.services.forecourt.requestFuel(pointId, {vehicle:{root,kind,plate,driverName,optedIn,model}, grade, preset, payment, helmetCare})`.
   - If the forecourt service is missing, or the promise fails, a timed stop from `fallbackServiceTime` is used instead.
   - A 420 s guard prevents a car from waiting forever.
6. **Payment.** The driver pays, then waits 5 s for the receipt.
7. **Extras:**
   - In-lane kiosk orders: `orders.create({channel:'in-lane-kiosk', items, plate, bay, deliverTo:'car'})`, then `orders.pay`. The car waits until the VIBE runner delivers, or 150 s.
   - Park and walk: the car parks in a bay at z = 28.5. The driver walks to Shop Stop, VIBE, the washrooms or the park, comes back and reverses out.
   - AutoWash tunnel run.
8. **Exit.** At the OUT gantry it emits `gate:exit`. The car gives way to the westbound kerb lane, merges with its indicator on, and becomes normal road traffic.

The dwell model (`dwellModel`) gives a gate-to-gate median of about **200 s** for fuel-only visits; `test/journey.test.js` checks this. In a headless fast-forward run, the first completed journeys gave a median of 154–277 s.

### API
- `ctx.services.people.journeys`
  - `.stats()` returns `{vehiclesPerHour, completed, active, medianDwell, medianDwellFuelOnly, queueByIsland:{1..4}, ordersByChannel, attachRate, carWindowDeliveries, fastLaneShare, shaheenUse, evUse, simulated:true, log:[…]}`.
  - Also `.active()`, `.log()`, `.steps`, `.labels`, `.camera`.
- `ctx.services.people.followCustomer()` and `ctx.services.traffic.followCustomer()` start the Journey Cam.
- `ctx.services.traffic.spawnCustomer({kind:'car'|'moto'|'ev', lane, point:'mpd3S', grade, preset, gender})` returns `{journey, agent, vehicle}` or `null`.
- `ctx.services.traffic.spawnTanker()` returns `{arrived():bool, leave(), vehicle, agent}`. The tanker enters at IN, stops at `TANKER_STOP` with hazards on, and leaves through OUT.
- `ctx.services.traffic.siteVehicles()` returns `[{root, pos, type, plate, journey, phase}]`.
- `ctx.services.traffic.vehicles` is the array of live models; `.agents`, `.signals`, `.district`, `.zebraClear/Enter/Leave(id)`, `.density()` and `.stats()` are also available.

### Journey Cam
- Toggle it with the key bound to `ctx.act` action `journeyCam` (J). Press Esc or J again to exit.
- While it is active, `ctx.player.enabled` is false. It emits `camera:view {view:'journey'|'player'}`.
- A timeline strip `#journey-cam` sits at top-centre, 150 px from the top, below the toasts and clear of `#status` and `#dock`. It shows the 12 steps, the elapsed time and the latest event.
- When a journey finishes, the camera moves on to the next customer.

## People (`src/people`)
- **`createHumanoid(opts)`** builds a skinned procedural humanoid. The contract is unchanged:
  - `{root, height, speed, setAnim, anim, lookAt, hand, head, update, dispose}`.
  - Extras: `setUpper`, `setSeat`, `prop(kind)`, `clearProps`, `say`.
  - Feet are planted using IK; stride length is locked to speed.
- **`randomPerson(rng, {role, gender})`** generates a person. `HEROES` holds 24 named presets, and `heroOpts(id)` returns one of them.
- **`installPeople`** adds:
  - Footpath walkers who keep left; some cross at the zebras when `traffic.zebraClear` allows.
  - Forecourt walkway shoppers.
  - Café terrace sitters.
  - A family taking a selfie at the lake.
  - A tyre-pressure check at AutoCare.
  - Chai dhaba regulars and bus-stop waiters.
  - Khalid, the security guard at the IN gate, who beckons arriving customers. His lines are captioned.
- **Weather.** In rain, people carry umbrellas. In storms, they hurry.
- **LOD.** Up to `ctx.tier.npc` people within 25 m animate every frame. Others update at 4–10 Hz, and anyone beyond 140 m is culled.
- **VIBE runner (`people.runner = true`).**
  - Takes `runner:dispatch {order, target}` jobs.
  - Walks from the café door at (6, −0.8) to the customer's car, or to the given target.
  - Calls `orders.set(order, 'out-to-car')` before setting off and `'delivered'` on handover, and emits `order:handover`.
  - Captions the handover, then walks back.
- Pump attendants are the forecourt's responsibility (C0), not part of this module.

## Limits
- At the Low tier there are 24 road vehicles, so a single view of the road can look sparse. The High tier has 60 or more.
- People avoid the driving lanes with a simple blocked-area test. They do not path-find around buildings.
