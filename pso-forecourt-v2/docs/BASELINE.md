# V1 baseline (M0, step 2)

Measured by `node tools/baseline-v1.mjs`: it boots `reference/v1/PSOFutureForecourt.html` in headless Chromium and reads V1's own `window.PSO2035.stats()`. Raw numbers are in `out/baseline-v1.json`, which the script regenerates.

**Hardware.** A cloud container with no GPU. WebGL runs on ANGLE/SwiftShader, a CPU rasteriser. On SwiftShader V1 picks the **Low** tier by itself. The frame rates below (about 3 fps) only describe the CPU rasteriser, not a real graphics card. Draw calls, triangles, boot steps and heap do not depend on the GPU and can be compared.

## Numbers (spawn view, 1366 × 768, tier Low)

| Metric | V1 | Source |
|---|---|---|
| File size | 1.88 MB (67,010 lines) | `wc -c` |
| Draw calls per frame (incl. shadow, mirror and post passes) | **135** at spawn; 80–135 across the 10 views | `stats().drawCalls` |
| Triangles per frame | **0.40 M** at spawn; 0.37–0.40 M | `stats().triangles` |
| Textures / geometries / materials | 37 / 112 / 61 | `stats()` |
| Lights | 8 | `stats()` |
| Interactables / colliders | 24 / 257 | `stats()` |
| Static meshes merged at boot | 34 | `stats().mergedStatic` |
| Boot time (V1's own step timer) | 0.4–0.54 s across runs | `stats().bootMs` |
| Boot time, wall clock (page load → first stats) | 0.8–1.0 s | script |
| JS heap after boot | 38–40 MB | `performance.memory` |
| fps on SwiftShader | 3.2–3.3 | `stats().fps` (CPU raster only) |
| Page errors during the run | 0 | `pageerror` listener |

V1's documented budget (header comment, line 439) is ≤ 220 draw calls and ≤ 900 k triangles. On Low it stays inside both.

## Screenshots

All shots are 1366 × 768 except the last; files are `docs/baseline/v1-*.jpg`.

| View | File | Draw calls | Triangles |
|---|---|---|---|
| Spawn (IN gate) | `v1-spawn.jpg` | 135 | 400,331 |
| Main canopy (view 1) | `v1-canopy.jpg` | 80 | 369,871 |
| Shop Stop interior (view 3) | `v1-shop-interior.jpg` | 104 | 384,283 |
| AutoWash portal (view 4) | `v1-autowash.jpg` | 92 | 368,313 |
| Forecourt plaza / Helmet Care (view 5) | `v1-plaza-helmet-care.jpg` | 101 | 390,755 |
| Shaheen island (no V1 view: camera placed 9 m north of `D.sh`) | `v1-shaheen.jpg` | 86 | 375,353 |
| Night (22:00) | `v1-night.jpg` | 84 | 370,735 |
| Rain (15:00) | `v1-rain.jpg` | 119 | 374,887 |
| HUD at 1366 × 768 | `v1-hud-1366x768.jpg` | 119 | 374,887 |
| HUD at 1280 × 720 | `v1-hud-1280x720.jpg` | 135 | 400,331 |

**What the HUD shots show (R12).** At both sizes the five-row control stack (bottom right) covers about a quarter of the frame. In the Shaheen, rain and canopy shots it sits on top of the scene. The hints panel (bottom left) and the view caption share the bottom band.

## V2 against this baseline

V2 is measured the same way, by `node e2e/run.mjs` and the draw-call probe described in `docs/TEST_REPORT.md`.

| Metric | V1 | V2 |
|---|---|---|
| Site modelled | 120 × 90 m | about 6× the area: forecourt, district, park, lake, EV hub and Shaheen |
| File | 1.88 MB | 2.74 MB (full) and 2.74 MB (Lite, defaults to Low) |
| Boot to first frame (SwiftShader) | about 1 s | about 5.1 s (e2e `boot`) |
| Draw calls, Low, average over 6 frames | 80–135 | 371 (park), 540 (canopy), 734 (high overview) |
| Draw calls, High, average | n/a (V1 High not measured headless) | 681 (park), 965 (canopy), 1169 (overview) |
| Page errors | 0 | 0 (e2e `no-runtime-errors`) |

V2 issues more draw calls than V1 because it draws much more: the district, the park, people and traffic. The prompt's V2 budget is Low ≤ 500 and High ≤ 1300. High meets it. Low meets it in the park and comes close at the canopy, but **does not** meet it in the aerial overview. `docs/TEST_REPORT.md` records this as an open limit.
