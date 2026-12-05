# Requirements trace (R1–R28)

Status: **Done** = implemented and exercised by a test, e2e step or screenshot; **Built, unverified** = implemented
and boots without errors but not yet exercised end to end; **Partial** = a documented gap remains. Evidence:
`docs/TEST_REPORT.md`, `out/e2e/`.

| # | Requirement | Where | Status / evidence |
|---|---|---|---|
| R1 | Weather and graphics | `src/engine/*` | Done — 13 presets screenshotted, luminance-checked (e2e `presets`) |
| R2 | Weather shortcut | G wheel, [ ], dock, Options | Done — keymap test; e2e cycles all presets |
| R3 | Clouds, rain, sun, moon, stars | sky.js, precip.js, solar/lunar | Done — `sky.test.js`; night/rain screenshots |
| R4 | Beautiful Hyderabad station, image-4 style | forecourt canopy | Done — dendriform canopy with LED lattice; night under-canopy shot |
| R5 | Cherry, gulmohar, neem… under HSE rules | flora | Done — 306 trees, `planting.test.js` |
| R6 | Moving grass | flora/grass.js | Done (C3 shots); tier-scaled |
| R7 | Entry/exit screens, plate recognition, welcome/farewell | gates.js, digital | Built — gate screens react to `gate:entry/exit`; opt-in privacy |
| R8 | Roads, cars, bikes, rickshaws, people | traffic, people | See TEST_REPORT (C8 status) |
| R9 | Ambient sound | audio | Built, unverified by ear — offline spectral checks pass |
| R10 | Flocks, koel/cuckoo calls | park flocks, audio | Built — spectrogram checks; not listened to |
| R11 | Relaxing music, switchable | audio musicplayer | Built — U toggle, Options; not listened to |
| R12 | No crowded UI | dock + layout gate | Done — e2e `layout-gate` (18 viewports × scales) |
| R13 | VIBE, kiosks, app | buildings, digital | Built — kiosk order flow checked by C7 |
| R14 | Mini-park, lake, waves | park, water.js | Done (C9 shots) |
| R15 | Wildlife | fauna | Built — renders; menus not play-tested |
| R16 | Feed and pet | fauna/interact.js | Built, unverified in play |
| R17 | Breed-specific sounds | audio wildlife | Built — spectral checks |
| R18 | POV + visible body | player.js, avatar | Done — e2e `camera-views` |
| R19 | Drone tour | vehicles/droneTour.js | Built — HUD shot; Station Tour autopilot not exercised |
| R20 | Nozzle, meter, receipt check, lighting | forecourt service | Done — e2e `car-fuel-journey`, `dispense.test.js` |
| R21 | Quality, few bugs | all | 0 console errors in e2e; see performance notes |
| R22 | Shaheen with e-scooty, EV, lounge | shaheen, evhub | Done — e2e `shaheen-fuel`; C6 shots |
| R23 | Helmet care, static pad, fire safety, logos | forecourt safety | Done — e2e `moto-helmet-care`, `xray`, `safety-drill` |
| R24 | Interiors, in-car kiosks, phone + Fuelink | buildings, digital | Built — café brightness fix not re-shot |
| R25 | Dispensers, canopy, islands, AutoWash/AutoCare, rainwater | forecourt, buildings | Built — full wash sequence not observed |
| R26 | LED screens everywhere | digital network | Built (C7 shots) |
| R27 | Full process from arrival to leaving | traffic/people journeys + forecourt | See TEST_REPORT |
| R28 | Creativity | exhibition layer, safety drill, KPI What-if, Baseline toggle | Done — e2e steps |
