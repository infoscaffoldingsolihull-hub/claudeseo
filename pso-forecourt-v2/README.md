# PSO Future Forecourt V2

A student capstone simulation of a flagship Pakistan State Oil forecourt in Hyderabad, Sindh: a walkable,
drivable 3D station that turns the findings of the Group 7A capstone report into working features.

> Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product.
> Prices and data marked SIMULATED are illustrative.

## Run it
Open `dist/PSO_Future_Forecourt_V2.html` in Chrome or Edge (double-click; it runs from `file://`, no internet).
On a weak laptop use `dist/PSO_Future_Forecourt_V2_Lite.html`. For the exhibition see `docs/PRESENTER_GUIDE.md`.

## Build and test
```bash
npm install
```
```bash
npm test
```
```bash
npm run build
```
```bash
npm run e2e
```
`npm run dev` serves the source with rebuild-on-request at http://localhost:5173; `npm run exhibit` adds the companion-phone server.
`STUB=vehicles,people npm run build` builds with those areas replaced by no-ops (for testing one area in isolation).

## Where things are
| Area | Code | Doc |
|---|---|---|
| Engine, sky, weather, post | `src/engine/`, `src/sim/{solar,lunar,weathermodel,wind}.js` | `docs/WEATHER_SYSTEM.md` |
| Site plan, traffic direction, hazardous zones | `src/site/plan.js` | `docs/SITE_MASTER_PLAN.md` |
| Forecourt (canopy, islands, dispensers, attendants, gantries, safety) | `src/world/forecourt/`, `src/sim/{dispense,receipt,fuel}.js` | `docs/HSE_COMPLIANCE_PACK.md` |
| Buildings (Shop Stop, VIBE, washrooms, musalla, AutoWash, AutoCare) | `src/world/buildings/` | `docs/BUILDINGS.md` |
| Shaheen island, EV hub | `src/world/shaheen*`, `src/world/ev*` | `docs/SHAHEEN_EV.md` |
| Digital (kiosks, phone, screens, recognition) | `src/digital/` | `docs/ORDERING_AND_APP.md`, `docs/SCREENS.md` |
| People, traffic | `src/people/`, `src/traffic/` | — |
| Flora, park, fauna | `src/world/flora/`, `src/world/park/`, `src/fauna/` | `docs/FLORA.md`, `docs/PARK.md`, `docs/FAUNA.md` |
| Audio and music | `src/audio/` | `docs/AUDIO_DESIGN.md` |
| Player vehicles, drone | `src/vehicles/`, `src/player/` | `docs/DRIVING.md`, `docs/DRONE_MANUAL.md` |
| Capstone exhibition layer | `src/exhibit/`, `src/data/capstone.json` | `docs/CAPSTONE_TRACE.md`, `docs/PRESENTER_GUIDE.md` |

Architecture and module contracts: `docs/ARCHITECTURE.md`. Test evidence: `docs/TEST_REPORT.md`. Controls: `docs/CONTROLS.md`.
