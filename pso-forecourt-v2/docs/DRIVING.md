# Driving and riding (WS13.2) — owner C11

Files: `src/vehicles/index.js` (installer, cameras, controls, fuelling, gate events), `carModel.js`, `bikeModel.js`
(+ helmet), `cockpit.js` (cluster / bike dial / phone canvases), `parts.js`, pure model `src/sim/vehicle.js`
(tests `test/vehicle.test.js`).

## Where the vehicles are
- **Your car** (invented plate `Qxx-123` from `src/sim/plates.js`): reversed into the east end of the first parking row (`ZONES.parking.x1 − 6`, `ZONES.parking.z0 + 2.6`), nose to the parking lane, facing north.
- **Your motorcycle** (125 cc commuter, red): parked on its side-stand under the motorcycle canopy's north-east corner (`ZONES.moto.x1 − 1.2`, `ZONES.moto.z0 + 1.5`), clear of both moto lanes, helmet resting on the seat. Both spots are in `ctx.services.vehicles.spots`.
- Title screen **Drive**: you start in the car on the road at `ROUTES.entry[0]` (95, −69.75) heading west, engine on — turn left at the IN gate.

## Controls (VEHICLE keys in `src/core/keymap.js`)
| Key | Action |
|---|---|
| F | Enter (prompt "F — Drive your car / Ride your motorcycle") / exit (must be below ~4 km/h; you step out beside the driver's door — the right side, cars are RHD — or on the bike's side-stand side) |
| W / S, A / D, Shift | Throttle, brake/reverse, steer, boost |
| Space | Handbrake (hold); tap while stopped toggles the parking brake |
| N | Engine on/off (**required off at the pump**) |
| Q | Car: driver's window up/down (needed for car-window service and in-lane kiosks). Bike: helmet visor up/down |
| L / R | Headlights / wipers (a hint suggests wipers when it rains and lights at night) |
| , / . | Left / right indicator (blink 1.5 Hz, auto-cancel after the turn) |
| H | Horn — emits `traffic:horn {pos, player:true}` (HUD hide is Ctrl+H) |
| V | Cockpit / rider POV ⇄ chase camera (mouse looks around, wheel zooms the chase arm) |
| E | Use the nearest vehicle interactable (fuelling, kiosks, drive-thru) |

## Feel
Arcade model after V1: top speed 15 m/s (boost ×1.3), immediate throttle, no turning at a standstill, less bite at speed.
Soft collisions against `ctx.colliders` (three circles along the car, two along the bike): glancing contacts slide,
head-on contacts simply stop — no damage. Gravity settles the vehicle on `ctx.groundAt` (kerbs step up). Body squats,
dives and rolls; the bike leans into turns (≤ 0.55 rad) and rests tilted on its side-stand when parked.

## Cockpit
Dashboard with a live instrument cluster (speedometer, fuel gauge E–F that **rises while fuelling**, gear, indicators,
lights, parking brake, window warning), steering wheel that turns with the steering, a phone in a dash mount running the
PSO app (directions, "engine off at the pump", fuelling litres — labelled SIMULATED), and a PSO air-freshener swinging
from the mirror. The rider POV on the bike shows the round dial and, with the visor down, a visor frame whose dust and
insect specks build up as you ride and disappear after free helmet care (`helmet:cleaned`).

## Fuelling as a player
Stop at a fuelling point (car: `car`/`shaheen` points, bike: `moto` points; vehicle centre within 2.4 m along the island
and 1.2 m across), switch the engine off and press **E — Ask the attendant to fill up**. This calls
`ctx.services.forecourt.requestFuel(point.id, { vehicle:{root, kind, plate, driverName, optedIn:true, isPlayer:true}, grade:'premier', preset:{amount:3000 | 1000}, helmetCare: bike })`.
The gauge follows `fuel:progress`. If the forecourt service is absent a polite toast appears and a short local fill
labelled SIMULATED runs instead. With the engine on, the prompt asks you to switch it off first.

## Events emitted
`gate:entry` / `gate:exit` `{vehicle:{plate, kind, color, optedIn:true, driverName, isPlayer:true}, lane:null}` (plus
`plate:read`) when the car crosses `GATES.in.gantryZ` / `GATES.out.gantryZ` inside the gate's x range; `traffic:horn`;
`vehicle:enter|exit|engine|window|state|fuelled`; `camera:view`.

## API — `ctx.services.vehicles`
`current()` → `{ root, position, kind:'car'|'bike', engineOn, windowOpen (bike: visor), visorOpen, plate, speed, heading, fuel, color } | null`;
`playerCar`, `playerBike` (`{kind, state, model, plate, ui, enter(), park(x,z,heading), position}`); `playerPlate`,
`playerBikePlate`; `enter('car'|'bike')`, `exit({force})`, `startDrive()`, `getView()`, `setView('cockpit'|'chase')`,
`helmet`, `drone` (see DRONE_MANUAL.md).

## Avatar customiser
`ctx.act('avatar')` opens the "Your avatar" panel (`src/player/avatar-customiser.js`): name (writes
`ctx.settings.playerName` for the welcome/farewell screens), body, build, height, skin tone, hair style and colour,
hijab / cap / Sindhi topi, beard, outfit and colours, ajrak shawl, glasses. It opens once at the first Explore start
(not with `?autostart`, not in Exhibition) and the look is stored in `localStorage` (`pso-v2-avatar`). It rebuilds
`ctx.player.avatar` with `createHumanoid` and swaps it in the scene (only while on foot).

## Known limits
- Own procedural models are used (not `src/traffic/models.js`) because the cockpit needs a full interior; the exterior
  is simpler than C8's traffic fleet.
- The player avatar is hidden in the car cockpit view (the camera sits at the head); it is visible, seated with hands on
  the wheel/bars, in the chase view.
- AI traffic does not yet treat the player's car as an obstacle (needs a hook in the traffic module).
