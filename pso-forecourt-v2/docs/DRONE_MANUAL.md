# Drone manual (WS13.3, R19) — owner C11

Files: `src/player/drone.js` (mesh, HUD, capture, autopilots), pure flight model `src/sim/drone.js`
(tests `test/drone.test.js`), tour data `src/vehicles/droneTour.js`.

## Launch and exit
**B** (or the 🚁 dock button) launches the quadcopter from 1.6 m in front of you — or from the **roof pad**
(`ZONES.roofPad`) when you are within 9 m of it — and it auto-climbs to a 2.5 m hover. You can also launch from a
stopped vehicle. **B again returns control to the walking player at the spot where you stood** (or to your vehicle); a
drone still in the air flies home and lands by itself, then is packed away. While you fly, your avatar stands where you
launched, holding the controller.

## Controls (DRONE keys)
| Key | Action |
|---|---|
| W A S D | Forward / left / back / right (relative to the drone heading) |
| Space / C | Climb / descend (Space on the ground takes off; hold C near the ground to land) |
| Q / E, mouse X | Yaw left / right |
| R / F, mouse Y | Gimbal pitch up / down (−90° … +20°) |
| = / −, mouse wheel | Zoom 1× … 4× |
| Shift + = / − | EV compensation −2 … +2 |
| N | Flight mode: Cine → Normal → Sport |
| L | Return-to-home (L again cancels a manual RTH) |
| T | Autopilot: Station Tour → Orbit canopy → Orbit Shaheen → Orbit park → Waypoints → Follow customer → Manual |
| Click | Mark a waypoint (while the mouse is captured) |
| Y | Start / stop WebM video |
| F2 | PNG photo (HUD-free) |
| V | FPV gimbal view ⇄ third-person chase |

## Flight model (`src/sim/drone.js`)
GPS-stabilised: sticks set a target velocity; acceleration is limited per mode.

| Mode | Max horizontal | Up / down | Acceleration | Max tilt | Battery drain |
|---|---|---|---|---|---|
| Cine | 4.5 m/s | 1.5 / 1.2 m/s | 1.8 m/s² | 0.20 rad | ×1.0 |
| Normal | 10 m/s | 4 / 3 m/s | 4.5 m/s² | 0.42 rad | ×1.0 |
| Sport | 19 m/s | 6 / 4.5 m/s | 9.5 m/s² | 0.62 rad | ×1.45 |

- The body tilts into acceleration, motion and wind; the gimbal stays level.
- Wind comes from `ctx.services.weather.wind.sample(x, z, t)` and is stronger with height; the drone drifts slightly
  (5–10 %) and uses more battery in wind.
- Battery: ~17.5 min hovering in Normal in still air; shorter in Sport, at speed, climbing and in wind.
- Geofence ±250 m (x) × ±200 m (z) around the district: the drone slows over the last 12 m and stops at the wall.
- **120 m altitude limit above the take-off point — a game rule** (shown as a warning), mirroring the common 120 m rule.
- Floor: the ground, and roofs + 1 m (canopy, building, moto and Shaheen canopies, AutoCare, AutoWash, lounges, pylon).
- **Automatic return-to-home** when the battery falls to what is needed to climb to 30 m, fly home at 9 m/s and land
  at 2.2 m/s, plus a 4 % margin; a battery RTH cannot be cancelled. Tested: from the far corner at 110 m in Sport in wind,
  it lands at home with charge left.

## HUD (original design, DOM)
Battery % and flight time left, mode, autopilot, signal bars, GPS satellites, wind, EV (top-left, below the brand mark);
compass tape with a home marker and heading (top centre, clear of `#status`); horizon line and aircraft symbol (centre);
gimbal scale and zoom (right); altitude, distance home, horizontal and vertical speed and a key hint (bottom-left);
camera, the 120 m game-rule and geofence (bottom-right); warnings (low battery, RTH, geofence, altitude limit, strong
wind) and autopilot captions; REC timer. The bottom panels sit either side of `#dock`. Cine mode and every autopilot add
the cinematic letterbox (`body.letterbox`). A sun lens flare shows in drone views.

## Capture
Photo: `ctx.act('photo')` (F2). Video: `MediaRecorder` on `canvas.captureStream(30)` (VP9 → VP8 → WebM); the file
downloads when you stop; unsupported browsers get a friendly toast. The last clip is `drone.lastVideo` (Blob).

## Autopilots
- **Station Tour**: an authored spline over the whole 20-kanal plot (roof pad → canopy → road → entry → Shaheen → EV hub →
  forecourt → moto island → AutoWash → tanker bay → AutoCare → parking and garden → pond → back to the pad) with a caption
  per area; flies in Cine, letterboxed, then lands on the roof pad (`ZONES.roofPad`). Every waypoint is derived from
  `src/site/plan.js`; cruise height stays ≥ 6 m above every roof under the path (`CRUISE_MIN` = canopy roof 7.6 m + 6),
  inside the plot or over the road (never over the district), and clear of the 12 m pylon (`test/relayout.test.js`).
  The tour always resolves: the path target creeps on if the drone cannot close in for 3 s, the flight model is
  sub-stepped when `ctx.timeScale` makes frames long, a landing that cannot complete settles after 40 s, and the whole
  tour resolves `{ completed: false, timedOut: true }` (and flies home) after 90 s + 3 × its nominal flight time.
- **Orbit**: the canopy (r 30 m, 20 m up), the Shaheen island (r 18 m) or the family garden (r 22 m), gimbal locked on the subject.
- **Waypoints**: flies the points you clicked as a loop (a default loop if fewer than two).
- **Follow**: follows the nearest customer car from `ctx.services.people.journeys` or `ctx.services.traffic.vehicles`
  (objects with `root`/`vehicle.root`/`pos`), 12 m back and 10 m up.
Any stick input takes over manually (except a tour started with `lockSticks:true`).

## API — `ctx.services.vehicles.drone`
`active`, `out`, `pos` (Vector3), `model` (the pure state), `mesh`, `launch({fromPad})`, `exit()`,
`tour(points?, { onCaption, captions, speed, lockSticks, keepActive }) → Promise<{completed}>` (resolves after landing),
`stopTour()`, `autopilot(id|null)` with ids `tour`, `orbit:0|1|2`, `waypoints`, `follow`, `droneTour` (points, looks,
captions — also exported from `src/vehicles/droneTour.js` as `droneTour`, `droneTourPoints`, `droneTourCaptions`),
`setView('fpv'|'chase')`, `setMode('cine'|'normal'|'sport')`, `setGimbal(deg)`, `setZoom(z)`, `setEV(ev)`, `photo()`,
`record(on?) → Promise<Blob|bool>`, `lastVideo`, `recording`, `waypoints`, `limits`.
Events: `drone:state {active, out, pos, alt, agl, speed, vs, throttle, mode, battery, phase, recording, autopilot}` at 5 Hz
(audio uses throttle for the rotor sound; fauna can scatter birds). Downwash below 6 m calls
`ctx.services.flora.addTrampler(x, z, r, k)` and `ctx.services.park.addRipple(x, z, k)` when those exist.

## Known limits
- EV compensation wraps `weather.update` to scale `renderer.toneMappingExposure` while the drone is active (no exposure
  hook exists yet).
- Obstacle avoidance is a height floor (roofs + 1 m, the pylon + 2 m); tree crowns and lamp posts are not modelled, so manual low flight
  can pass through foliage. The Station Tour path stays above them.
