# V1 audit (M0, step 3)

Each finding listed in the prompt under "Findings from the V1 code" was checked against `reference/v1/PSOFutureForecourt.html` (1,884,354 bytes, 67,010 lines). Line numbers refer to that file. The runtime checks come from `tools/baseline-v1.mjs` (see `docs/BASELINE.md`).

Verdicts: **Confirmed** = the source or a runtime check shows it. **Corrected** = the finding is partly wrong; the right detail is given. **Not re-checked** = accepted from the prompt without an independent check.

## Prompt findings

| # | Finding | Verdict | Evidence |
|---|---|---|---|
| 1 | One 1.88 MB HTML file | Confirmed | 1,884,354 bytes |
| 2 | three.js r169 vendored inline | Confirmed | `const REVISION = '169'` at line 467 |
| 3 | The header comment still says three comes "via the import map" (stale) | Confirmed | Line 397: "the three.js ES module, via the import map above". There is no import map. Line 458 also says the file was "flattened by tools/pso-vendor.mjs". |
| 4 | `tools/pso-vendor.mjs` is mentioned but absent; no repo, tests or build script | Confirmed | Only the single HTML was supplied |
| 5 | App code is one module with a table of contents | Confirmed | The TOC is at the top (lines 400–460), e.g. "BUILDERS — PSO Shaheen island … line 3332" |
| 6 | Site 120 × 90 m; IN gate x = −30, OUT gate x = +30 | Confirmed | `gateIn: -30, gateOut: 30` (line 59622); spawn at the IN gate (line 59530) |
| 7 | Brand constants (`#12509E`, `#00A65A`, `#FFD520`, Shaheen `#F0538A` …) | Confirmed | Brand block around line 59573; V2 keeps the same values in `BRAND` in `src/engine/materials.js` |
| 8 | Simplified sun path `sin((h−6)/12·π)·62°`, fixed 06–18 day | Confirmed | Lines 64259–64260 |
| 9 | No moon | Confirmed | No match for "moon" anywhere in the file |
| 10 | Clouds: one flat 880 × 880 m plane at y = 168 | Confirmed | Line 61454 |
| 11 | Presets Dawn / Golden hour / Dusk / Night / Rain | Confirmed | Shown in the HUD in every baseline screenshot |
| 12 | Grass 40 k on High, 20 k on Medium, none on Low | Confirmed | Tier table, lines 59556–59557 |
| 13 | Six cars loop on one road; one rickshaw; no vehicle enters the station | Confirmed, with a correction | `carFleet(6,'traffic')`, line 63951. The cars do not "teleport" as separate events: position is a fraction `t` of a 190 m span that wraps. The visual effect is the same pop at each end. Five parked cars and three parked motorcycles are static. |
| 14 | Audio: synthesis only, mute key N | Confirmed | Key handler, line 66256 |
| 15 | HUD collides on short screens (R12) | Confirmed | The control stack covers the scene in `docs/baseline/v1-hud-1280x720.jpg` |
| 16 | Documented budget ≤ 220 draw calls, ≤ 900 k triangles | Confirmed | Header comment, line 439; measured 80–135 calls on Low |
| 17 | Working systems worth keeping (dispensing machine, kiosk canvas UI, AutoWash, LED ramp, static batching, DIMS table) | Confirmed | `PSO2035` exposes `pumpStart`, `kioskOpen`, `washStart`, `LED`, `BOOTSTAT.merged`, `D` |
| 18 | Missing entirely: washrooms, prayer area, tanker, extinguishers, e-stop logic, ANPR, exit screen, moon, music, drone, park, lake, animals, app, save, tests | Confirmed for moon, drone, park, lake, tests and save. Not re-checked for the others. | No matching builders in `stats().steps` (34 boot steps, listed in `out/baseline-v1.json`) |
| 19 | People: about 12 static swaying figures | Not re-checked | `TIER.npc = 8` on Medium and High |
| 20 | Birds: one instanced flock on a fixed ellipse | Not re-checked | A "birds" boot step exists (0 ms) |

## Other defects found

1. **Non-deterministic world.** `Math.random()` drives traffic phases (line 63960) and many builders, so two boots never look the same. Screenshots can't be compared and bugs can't be replayed. V2 uses seeded streams (`ctx.rng(name)`).
2. **Frame rate measured but not acted on.** `detectTier()` scores SwiftShader, Mali and Intel HD/UHD as Low (line 66296). A 60-frame probe then adjusts the tier. On a CPU rasteriser this gives 3 fps on Low, and there is no lower step.
3. **Misplaced viewpoint (V1's own comment).** The note at line 66023 records that the "Main canopy" view was 0.82 m from a kiosk until it was patched. The views have no automated check. V2 places its tour cameras from named targets, and the `capstone-tour` e2e step steps through all 14 chapters.
4. **No Shaheen viewpoint.** None of the five `VIEWS` shows the Shaheen island, which carries the capstone's main demographic finding (61 % female customers). The baseline shot had to place the camera by hand.
5. **Glare on the Shaheen canopy.** In `v1-shaheen.jpg` a downlight under the Shaheen soffit blows out to pure white across about a fifth of the frame.
6. **The "Smart Screen wall" blocks the Shaheen approach.** Coming from the south, the back of the screen wall fills the frame (first attempt at the Shaheen shot).
7. **The HUD hides the scene by default.** The control stack (time slider, five presets, weather, mode, quality) is always open. Nothing collapses it, and it covers part of every screenshot.
8. **Stale vendor comments.** Besides finding 3, the file says it was "flattened by tools/pso-vendor.mjs so this file runs from file://", but that script is not provided. The build cannot be reproduced.

## What V2 changes in response

Each item maps to a requirement in `docs/REQUIREMENTS_TRACE.md`:

- Real solar and lunar maths, with moon phases (R5, `src/engine/sky.js`).
- 13 weather presets (R5).
- A collapsible, viewport-safe HUD checked at 18 viewport sizes by the `layout-gate` e2e step (R12).
- Seeded RNG throughout.
- Customers who drive in, fuel and leave (R8).
- A Shaheen view and a tour chapter.
- An esbuild script that reproduces the build from `src/` (`npm run build`).
- 178 unit tests and an e2e suite.
