# Ordering, kiosks, the in-game phone and the companion phone (C7)

Concept mock-ups for a student project — **not the live PSO app**. Prices are indicative PKR, payments and loyalty are SIMULATED.

## One pipeline, every channel
All channels call `ctx.services.digital.placeOrder()` → `ctx.services.orders` (`src/sim/orders.js`):
`created → paid → received → preparing → ready → out-to-car | at-counter → delivered`.
Channels: `in-lane-kiosk` (8, car-window height, every island), `kiosk` (3 freestanding totems), `drive-thru` (speaker post + menu board at the drive-thru lane), `app` (phone), `companion` (a real phone via the exhibit server).
The menu is pure data in `src/sim/menu.js` (8 categories of WS8.2, Urdu names, customisation: chai sugar/strength, spice, size; combos Fuel + Chai & Samosa, Fuel + Grab & Go, Fuel + Carient). A combo's fuel part becomes a Fast Lane prepay (`fastlane:prepay`).

### Kiosks (`src/digital/kiosks.js`, `kioskui.js`)
Canvas-texture touch UI: attract loop → home (categories + combo deals) → category → item (customise, qty) → cart (deliver to my car / counter) → payment (Card, Raast QR with a real scannable QR, Fuelink, DIGICASH, Cash at window) → order number, ETA and live status steps. EN/Urdu toggle, **A+** large text, **◐** high contrast, idle timeout back to the attract loop. Every button registers a hit rectangle as it is drawn, so nothing on screen is dead.
- **Click in the world**: pointer locked → centre-screen ray; unlocked → mouse ray (≤ 4.5 m).
- **E — Use kiosk** frames the screen, frees the mouse; E / Esc / moving leaves. In-lane kiosks work from the driver's seat (`modes: foot, vehicle`).

### Car-window delivery (`src/digital/runner.js`)
When a car order turns `ready`, `runner:dispatch {order, target}` is emitted. If `ctx.services.people.runner` exists it delivers; otherwise (no people runner 20 s after boot, or the job is unclaimed for 30 s) the fallback VIBE runner (humanoid, black apron with yellow band, paper bag) walks from the café door (centre of the VIBE front, `ZONES.vibe.z0 − 0.8`) along the canopy edge and the walkway just east of the island ends (`ISLAND_LEN / 2 + 3.6`), **waits while the target dispenser's nozzle is in use**, hands the bag through the driver's (north) window, sets `delivered`, captions "Shukriya!", and walks back. Counter orders not claimed by a café worker go `at-counter` after 12 s and `delivered` (collected) 30 s later. Insight markers: `kiosk`, `car-window`.

## The phone (key P, `src/digital/phone.js`)
Bottom-right DOM overlay, scaled to fit and lifted above the dock on narrow screens (never overlaps `#dock` or `#status`). Lock screen (in-game clock, date from the day of year, weather, notifications) → home screen → apps:
- **PSO app**: Fuel & Food ordering with live tracking mini-map (runner + your car), Fast Lane prepay (QR token), QR pay + pump-offer scan, Rewards (points, tiers, personalised offers, redeemed codes), AutoWash / AutoCare booking (calls `buildings.wash/care.book()` if present; listens to `wash:stage` / `care:stage`; else a SIMULATED timeline), Shaheen reservation (`shaheen.reserve()` if present), EV finder (this hub + the **9** Karachi–Peshawar stations from capstone §1.6, illustrative list without names/addresses), washroom feedback (→ `buildings.washroom.dispatchCleaner()`), complaint ticket with a **24-hour response clock** answered by a simulated supervisor in 2–5 min (`complaint:opened/update/resolved`), digital receipts (from `receipt:print` and every order, downloadable).
- **Fuelink**: account 24/7, month-to-date, spend chart, cards (limits ±, block/unblock, status), bills (download), reports (Payment, Transaction, Billing summary, Card details, Account details → CSV), six-month history, real-time consumption alerts after each player fuelling, group/account views (donut + litres chart), apply for new/replacement cards, DIGICASH wallet. "psopk.com" opens https://psopk.com/en/cards/fuelink in a new tab **only when `navigator.onLine`**. Fuelink data is derived from one transaction list, so receipts, card spend, bills and reports agree (tested).
- **Camera** (live viewfinder from the game canvas, shutter → `ctx.act('photo')`), **Weather** (6-hour in-game forecast; live fetch via `ctx.act('liveWeather')`), **Music** (`ctx.act('music')`, mood), **Map** (mini map + `ctx.act('map')`), **Settings** (name, large text, high contrast, notifications, plate-recognition opt-out, companion QR).
- **Phone safety**: within 6 m of a dispenser whose pump is active (`pump:start`/`pump:stop`), the phone is covered by a gentle banner: phone use at the pump is not allowed (EN/Urdu).

## QR offers at the pump (`src/digital/offers.js`)
A QR panel at the east end of each island (both faces). Scan with **E**, or with the phone open aim at it for 0.8 s. The offer is personalised: Fuel + Carient bundle for non-PSO-oil users (57 %, §4.3; card shows 50 % vs 34 %, χ² p = .280, not significant), chai PKR 50 off, 2 % Raast cashback. Redeemed offers: `ctx.services.digital.offers` and `redeemedOffers(plate)` (strings for the receipt).

## Companion phone (WS15.6) — `npm run exhibit`
`tools/exhibit-server.mjs` (Node built-ins only) serves the built game at `/` (injecting `window.__EXHIBIT__`), a mobile PSO-app page at `/m`, and a minimal WebSocket relay at `/ws`. The game connects **only** when `window.__EXHIBIT__` is present (never from `file://`, never probing). When connected, a QR code for `http://<laptop-LAN-IP>:<port>/m` appears on panel 5 of the screen wall (every other 15 s) and in phone Settings. A visitor's order becomes a `companion` order delivered to a car at a busy bay; status flows back to their phone live.

Setup:
1. `npm run build`, then `npm run exhibit` (`PORT=8080` default). Open `http://localhost:8080/` on the laptop.
2. Visitors scan the QR on the screen wall. Phone and laptop must be on the same network.
3. **Venue Wi-Fi often blocks device-to-device traffic (client isolation).** Use the laptop's own hotspot (Windows: Settings → Network → Mobile hotspot; macOS: Internet Sharing) and connect the phones to it, or bring a pocket router. Allow Node through the firewall when asked (private network).
4. If the server is not running, no QR panel appears and the game works normally.

## API — `ctx.services.digital`
`recognition, loyalty, complaints, fuelink, offers[], fastLane, redeemedOffers(plate), placeOrder({channel, cart, payment, deliverTo, plate?, target?}), forecast(), lanes(), phone, kiosks, network, offersPanels, runner, companion, openPhone(app, page, arg), closePhone(), phoneOpen(), focusKiosk(id), gateRead(which, vehicle), demoWindowDelivery(pointId?)`.
Events emitted: `plate:read, runner:dispatch, runner:handover, kiosk:tap, kiosk:focus, qr:scan, offer:redeem, offer:redeemed, fastlane:prepay, wash:booked, care:booked, washroom:feedback, phone:state, complaint:opened/update/resolved, loyalty:earn`.

## Tests
`test/menu.test.js` (integrity, no competitor names, pricing, combos), `test/recognition.test.js` (0.4–0.9 s reads, **no name/points/amount leak for opted-out**, opt-out, player name, masking, 24 h purge, curated names), `test/loyalty.test.js`, `test/complaints.test.js` (24 h clock, freeze on resolution, answered within minutes), `test/fuelink.test.js` (receipt → exactly one transaction; bills, card spend, reports consistent). The QR encoder was verified against the zxing decoder for versions 1–10.
