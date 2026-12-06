# Test report

The build was tested in headless Chromium with SwiftShader (CPU rendering) on Low quality.
SwiftShader runs at about 10 fps, so frame rates and timings here are much worse than on a real GPU.
Draw-call counts and correctness results do carry over.

## Unit tests (`npm test`)
195 pass, 0 fail.

## End-to-end (`npm run e2e`)
All 17 steps pass.

- **Steps:**
  - boot
  - presets (13 weather presets, luminance in range, night darker than day)
  - layout gate (18 viewports)
  - car fuel journey
  - motorcycle helmet care
  - Shaheen fuel
  - density check
  - X-ray
  - decanting
  - insight cards (22 cards, 22 markers)
  - KPI what-if
  - baseline toggle
  - capstone tour (14 chapters)
  - attract mode
  - camera views
  - safety drill (e-stop, 6 steps)
  - no runtime errors
- **How the steps were run:** across separate runs. When a run died partway, the remaining steps were run on their own with `--only`.
- **Changes to the tests:**
  - The fuel-journey and helmet-care checks now keep only the events of the player's own dispenser. NPC customers fuel at the other dispensers at the same time.
  - Decanting and the safety drill now step game time directly. In headless mode the game runs at about 0.1× real time, so the old fixed real-time waits ran out.

## Customer journeys (soak)
The simulation was stepped directly for 900 s of game time, without rendering. Results:
- 15 NPC customer journeys completed (approach → queue → service → extras/parking → leaving);
- 0 errors.

Some cars wait up to about a minute at the OUT gate for a gap in road traffic.

## Rendering fixes verified by screenshot
- **Blank or white façades** (the café front, and lit surfaces generally):
  - Cause: three r187 removed `PCFSoftShadowMap` and switches to `PCFShadowMap` after the first materials compile. Programs built before the switch drew nothing until something forced a recompile.
  - Fix: the renderer uses `PCFShadowMap` from the start.
  - Interiors now hide their meshes but keep their fill lights. The light count never changes, so moving around no longer triggers recompiles.
- **NPC wheels:**
  - Cause: the wheel steering property was named `.pivot`, which clashes with three r187's `Object3D.pivot` and produced NaN matrices.
  - Fix: renamed to `.steerPivot`.
- **Car-wash light blast:**
  - Cause: wash particle sizes were scaled by 300 × pixels-per-metre.
  - Fix: correct scale, capped at 96 px, with a fade near the camera.
- **Drive-thru:** the menu board and speaker post moved to the driver's side. Cars are right-hand drive and the lane runs southbound.

## Loading
- **Boot time:** 7–9 s to "Ready" headless (SwiftShader).
- **Longest load steps:**
  - building shell: about 2.4 s, mostly tracing the 3D sign lettering;
  - flora: about 1.1–1.4 s;
  - parallel texture workers: about 0.8 s.
- **Main stall:** a CPU profile showed the main thread waiting about 10 s on shader program links (108–138 programs).
- **Changes:**
  - All visible materials are compiled with `compileAsync` during the loading bar. On GPUs with `KHR_parallel_shader_compile` (Chrome/ANGLE), programs compile in parallel instead of stalling the first frames one at a time.
  - Synchronous shader-log reads now happen only under tests or with `?debug`.
- **Limitation:** SwiftShader has no parallel compile, so the benefit cannot be measured here.

## Draw calls (Low)
Taken from `renderer.info.render.calls`. The numbers vary by ±100 depending on how many NPC vehicles are in view.

| View | Before | After |
|---|---|---|
| Golden entry | 758 | 528 |
| Night canopy | 721 | 490 |
| Café front | 662 | 645 |
| Under canopy | 688 | 652 |
| Aerial | 601 | 511 |
| Park | 563 | 491 |

**Changes:**
- Small screens (dispensers, kiosks) stop being drawn beyond a distance based on their size.
- On Low, the prop-cull factor dropped from 40 to 30 m per metre of radius.

**Still over the 500 target:** the close-up views at the café front and under the canopy. Their calls are mostly nearby geometry: the building shell, the café interior seen through the glass, the islands and trees.
