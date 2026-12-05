# PROGRESS: PSO Future Forecourt V2

The orchestrator (C0) keeps this file current, so a restart resumes from it. Branch: `pso-simulation`. Code lives in `pso-forecourt-v2/`.

## Status by milestone

| M | Scope | Status | Where / evidence |
|---|---|---|---|
| M0 | Repo, baseline, V1 audit, art bible, master plan, requirements trace, capstone.json, architecture, key map | **Done** | `docs/BASELINE.md` (measured with `tools/baseline-v1.mjs`), `docs/V1_AUDIT.md`, `docs/ART_BIBLE.md`, `docs/SITE_MASTER_PLAN.md`, `docs/REQUIREMENTS_TRACE.md`, `src/data/capstone.json`, `docs/ARCHITECTURE.md`, `docs/CONTROLS.md` |
| M1 | Engine core, PBR library with wetness, post-FX, tiers + Exhibition preset, diagnostics, UI shell, layout gate | **Done** | `src/engine/*`, `src/ui/*`; e2e `layout-gate` (18 viewports) |
| M2 | Sky, clouds, sun, moon, stars, 13 presets, wind, rain, lightning | **Done** | `src/engine/{sky,weather,precip}.js`, `src/sim/weathermodel.js`; `test/sky.test.js`; e2e `presets` |
| M3 | Forecourt hero: canopy, islands, MPDs, nozzle, meter, receipt, static pad, helmet care, density, gates, site lighting | **Done** | `src/world/forecourt/*`, `src/sim/{dispense,receipt,fuel}.js`; e2e `car-fuel-journey`, `moto-helmet-care`, `density-check` |
| M4 | Flora and landscape, HSE planting rules, grass | **Done** (C3) | `src/world/flora/*`, `docs/FLORA.md` |
| M5 | Shop Stop, VIBE, washrooms, musalla, AutoWash, AutoCare, rainwater corner | **Done** (C5) | `src/world/buildings/*`, `docs/BUILDINGS.md` |
| M6 | Orders, kiosks, in-lane ordering, phone and apps, Fuelink mock, QR offers, recognition, LED network | **Done** (C7) | `src/digital/*`, `src/sim/orders.js`, `docs/ORDERING_AND_APP.md`, `docs/SCREENS.md` |
| M7 | People, traffic, district, customer journey, tanker decanting | **Done** (C8 + C0) | `src/people/*`, `src/traffic/*`; e2e `decanting` |
| M8 | Shaheen and EV hub | **Done** (C6) | `src/world/shaheen*`, `src/world/evhub.js`, `src/world/ev/*`; e2e `shaheen-fuel` |
| M9 | Audio and music | **Done** (C10); not judged by ear | `src/audio/*`, `docs/AUDIO_DESIGN.md` |
| M10 | Avatar, views, vehicles, drone | **Done** (C11) | `src/player/*`, `src/vehicles/*`, `docs/DRIVING.md`, `docs/DRONE_MANUAL.md` |
| M11 | Exhibition layer, safety showcase, companion phone | **Done** | `src/exhibit/*`, `src/world/forecourt/safety.js`, `tools/exhibit-server.mjs`; e2e `insight-cards`, `kpi-whatif`, `baseline-toggle`, `capstone-tour`, `attract-mode`, `xray`, `safety-drill` |
| M12 | Park, lake, fauna; Art Director passes; polish; performance proxy; soak; final report | **Mostly done** | `src/world/park/*`, `docs/PARK.md`, `docs/FAUNA.md`; `src/engine/budget.js`; `docs/ART_REVIEW.md`; `docs/TEST_REPORT.md` |

## Open items

See `docs/TEST_REPORT.md` → "Known limits" for the authoritative list.

- **Draw calls.** Low tier: 371–734 average across the probe views; the target is ≤ 500, which the aerial overview misses. High: 681–1169, within ≤ 1300.
- **Agent requests not yet done.**
  - C11: an exposure-bias hook in `weather.js` for the cockpit view.
  - C11: AutoWash should hold the player car while `root.userData.autoWash` is set.
  - C11: scale the head bone in first-person views.
  - C7: a small overlap on the Fuelink chart.
- **Unverifiable here.** Real-GPU fps, and how the audio sounds to a person.

## How to resume

```
cd pso-forecourt-v2
npm install
npm test                         # 178 unit tests
npm run build                    # dist/PSO_Future_Forecourt_V2.html and _Lite.html
node e2e/run.mjs                 # full e2e suite (about 40 min on SwiftShader); --only a,b for a subset
node tools/baseline-v1.mjs       # V1 baseline
node tools/contact-sheets.mjs    # Art Director contact sheets
```
