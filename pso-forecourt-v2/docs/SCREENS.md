# LED screen network and recognition screens (C7, WS4 + WS9)

All screens use the core manager (`src/digital/screens.js`): canvas redraws at 1–8 Hz, only when near and in view. Photo-safe by construction: content only fades/slides (≥ 0.45 s), no flashing; the night schedule is calmer and dimmer.

| Screen | Built by | Content (C7) |
|---|---|---|
| `gate-in` / `gate-out` | orchestrator (gantries) | Recognition flow below; idle: generic welcome + live lane strip, PSO Updates, weather (entry); farewell, road safety, forecast (exit). Privacy notice always visible. |
| `pylon-price` | orchestrator | Prices from `src/data/prices.json` (Premier Euro 5, Hi-Octane Euro 5, Hi-Cetane Diesel Euro 5) with "Indicative — OGRA-notified prices change fortnightly" and the lookup date/note. Portrait or landscape layout. |
| `mpd<N>-top` (1–12) | forecourt | Roundel with a slow orbiting ring (idle), number, grade prices, LANE FREE / IN USE (from `pump:start/stop`), FAST LANE on island 1. |
| `cs-west`, `cs-east` | C7 (`CANOPY_SCREENS`) | Day/night scheduled playlist (offset so the two differ). |
| `wall-1…5` | C7 (`SCREEN_WALL`) | One 5-panel composition: clock + weather + 6-hour forecast · scheduled slide across panels 2–4 · order pickup board (or companion QR) · PSO Updates ticker across all five. |
| `kiosk-*`, `drive-thru-board` | C7 | Kiosk UI; drive-thru menu board (4 category pages). |

Lookup of orchestrator screens is lazy (`led-bind` system, 1 Hz) and never fails if a screen is absent.

## Recognition (WS4.2–4.4) — `src/sim/recognition.js`
`gate:entry` / `gate:exit` `{vehicle, lane}` → `recognizer.read()` (0.4–0.9 s, confidence 91–99.5 %) → screen shows the scan (vehicle rear, plate, sweeping bounding box, confidence bar), then the message; `plate:read` is emitted when the read completes (< 1.5 s). Rules:
- Plates shown only in the invented `Qxx-123` format; anything else is masked.
- Personal greeting (first name, points, usual order, oil-change offer, open ticket) **only** for opted-in simulated profiles; generic otherwise. Names come from a curated list of common first names (no team, supervisor or client names). The player is greeted with the name entered on the title screen (default "Guest"); opting out in phone Settings makes the player generic immediately.
- Reads are purged after 24 h of simulation time. Notice: "Plate recognition in use · data kept 24 h · opt out in the app" (EN + Urdu).
- Entry recommends the non-fast island with most free points (island 1 for prepaid/opted-in Fast Lane customers) and calls `laneDots.pulse(lane)` / `forecourt.pulseLane(lane)` if present.
- Farewell: amount · litres · grade · points (from that plate's `receipt:print`), helmet line, rain hint from the forecast, ticket + response clock, rating prompt, road-safety line.

## Playlists (`src/digital/slides.js`)
Info: weather + 6-hour in-game forecast (labelled SIMULATED), PSO Updates (only `src/data/facts.json` items, each with its capstone-section attribution), safety notices (EN/Urdu), order pickup board.
Promo spots (12–14 s, kinetic type, brand-colour wipes, official logos via `drawLogo`): Carient, Shop Stop Grab & Go, VIBE karak chai, Fuelink, PSO Shaheen, EV network (9 stations, positions illustrative), helmet care, Quality tested today. Every statistic cites `capstone.json` with its section.
Schedules: day = 11 items; night = 7 calmer items, plus a dim veil.

## Data
`src/data/prices.json` — indicative values set 2026-12-04, **not verified against the live OGRA notification** (no verified source was available to the build); the label says so. `src/sim/fuel.js` (forecourt) also reads this file, so the pylon, dispensers and receipts agree.
`src/data/facts.json` — 7 attributed updates (outlets 3,663; Raast QR 102; 9 EV stations; Dual Interface cards; 18 Shop Stops remodelled; PKR 13 bn capex; ~1.5 MW solar) + 8 station notices. No invented news.

Positions (round 2): every screen, kiosk, QR panel and insight marker is placed from `src/site/plan.js` (`CANOPY_SCREENS`, `SCREEN_WALL`, `IN_LANE_KIOSKS`, `FREE_KIOSKS`, `DRIVE_THRU`, `QR_PANELS`, `GATES`); there are no absolute coordinates in `src/digital/`.
