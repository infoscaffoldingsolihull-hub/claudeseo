# Site master plan

Coordinates: metres, +X east, +Z south, origin at the canopy centre line. Source of truth: `src/site/plan.js`.
Location: Autobahn Road, Latifabad, Hyderabad, Sindh (illustrative plot), 25.39° N, 68.37° E, UTC+5.

## Traffic direction (left-hand traffic)
Pakistan drives on the left. The service road runs along the north edge (z ≈ −68…−79). Vehicles on the near
(south) carriageway therefore travel **west**, so they turn left *into* the site at the **east** gate (IN, x = 72) and
leave by turning left at the **west** gate (OUT, x = −60). Inside the site everything flows one way, east → west.

| Element | Position |
|---|---|
| Entry gantry (IN) with ANPR, height bar 4.5 m, speed hump, welcome screen `gate-in` | x 66…78, z −57 |
| Exit gantry (OUT), screen `gate-out` | x −65…−55, z −57 |
| Pylon price sign `pylon-price` (both faces to the road) | (80, −60), 14 m |
| Main dendriform canopy (soffit 6.4 m, roof 7.6 m) | x −30…30, z −45…−15 |
| Car islands 1–4 (island 1 = Fast Lane), 18 × 1.6 m, kerb 0.15 m | z −40.5, −33, −25.5, −18; MPD 1–8 at x ±4.5 |
| Motorcycle island + helmet care, own canopy | x −47…−37, z −31; helmet care (−42, −27.6) |
| PSO Shaheen island (MPD 11, 12), canopy and lounge | x 40…66, z −44…−14 |
| EV hub with solar carport and lounge | x 40…74, z −10…16 |
| Main building: Shop Stop, VIBE Café, washrooms, musalla, office | x −35…32, z 0…20 |
| AutoCare / AutoWash / rainwater corner | west yard, x −84…−40 |
| Underground tanks T1–T3, vents, fill cabinet, tanker bay | x −30…0, z −13.5…−3.5 |
| Parking | z 24…38; park wall z 39.5 |
| PSO Bagh park with lake | z 40…64; lake centre (18, 52) |
| Assembly point | (79, 16) |

Fuelling points: each dispenser serves a north (N) and south (S) point 2.3 m away (1.5 m for motorcycles); vehicles
stop facing west. Note: Pakistani cars are right-hand drive, so for a car facing west the driver's window faces north;
the in-lane kiosks on the north side of each island serve the **passenger** window of cars at the S point of the island
in front, and the driver window of cars at the N point. Car-window delivery always goes to the driver's window.
