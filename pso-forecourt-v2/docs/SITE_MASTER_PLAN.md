# Site master plan

Coordinates: metres, +X east, +Z south, origin at the canopy centre line. Source of truth: `src/site/plan.js`.
Location: Autobahn Road, Latifabad, Hyderabad, Sindh (illustrative plot), 25.39° N, 68.37° E, UTC+5.

## Plot size (Pakistani standards)

| | Value |
|---|---|
| Plot | **116 × 88 m = 10,208 m² ≈ 109,900 sq ft** |
| In kanals | **20.2 kanal** (1 kanal = 20 marla = 5,445 sq ft = 505.86 m²) |
| In acres | **2.52 acres** |

Under Punjab's provincial building regulations, the minimum plot for a standard retail petrol pump is 1.5 kanal
(about 6,750 to 8,167 sq ft, depending on the local kanal standard). Major highway stations usually take 10 to 20+
kanal (1.25 to 2.5+ acres), which leaves room for heavy-transport turning radii and multi-dispenser canopies.

This flagship carries a highway-scale programme on a city arterial: 12 dispensers, Shaheen, an EV hub, a shop,
café, AutoWash and AutoCare. It therefore sits at the top of that band, at 20 kanal.

The first version used 170 × 130 m (≈ 44 kanal), which is unrealistically large. Every feature is kept at real size
in the smaller plot:
- the park and lake have become a 112 × 12 m **family garden with a pond**;
- the layout is tighter;
- nothing is scaled non-uniformly.

The road and its footpaths lie **outside** the plot.

## Traffic direction (left-hand traffic)
Pakistan drives on the left. The road runs along the north edge of the plot (z −74…−44):
- near footpath: z −47…−44;
- westbound carriageway: z −57.5…−47, 3 lanes;
- median: z −60…−57.5;
- eastbound carriageway: z −70.5…−60;
- far footpath: z −74…−70.5.

Vehicles on the near carriageway travel **west**. They turn left *into* the site at the **east** gate (IN, x 42…52)
and leave by turning left at the **west** gate (OUT, x −52…−42). Inside the site everything flows one way, east → west:
- frontage lane: z ≈ −40.5;
- service lane: z −3.5;
- parking lane: z 17.5.

| Element | Position (x, z) |
|---|---|
| Entry gantry (IN) with ANPR, height bar 4.5 m, welcome screen `gate-in` | x 42…52; gantry z −39 |
| Exit gantry (OUT), screen `gate-out` | x −52…−42; gantry z −39 |
| Pylon price sign `pylon-price` (both faces to the road) | (55, −41), 12 m |
| Main dendriform canopy: soffit 6.4 m, roof 7.6 m, LED coffers, solar roof, green LED border | x −20…20, z −36…−7 |
| Car islands 1–4 (island 1 = Fast Lane), 14 × 1.6 m, kerb 0.15 m | z −32, −25, −18, −11; MPD 1–8 at x ±3.5 |
| Motorcycle canopy, island (MPD 9, 10) and helmet care | x −38…−27, z −24…−10; island z −17; helmet care (−32.5, −13.6) |
| PSO Shaheen: canopy (MPD 11, 12) and lounge | zone x 25…47, z −36…−14; canopy x 27…40, z −34…−24; lounge x 40…47, z −23…−15 |
| EV hub with LED solar canopy and lounge | zone x 30…58, z −12…13; lounge x 49…57, z 4…12 |
| Main building | x −32…24, z 2…15, h 6.2 m |
| — Shop Stop | x −32…−8 |
| — VIBE Café | x −8…12; drive-thru window (24.5, 12) |
| — Washrooms | x 12…24, z 2…9.5 |
| — Musalla | x 12…24, z 9.5…15 |
| AutoCare | x −57…−36, z 0…15 |
| AutoWash: tunnel along z, entry from the south | x −57…−46, z −34…−4 |
| Rainwater corner | x −45…−40, z −34…−26 |
| Underground tanks T1–T3 (6 m × r 1.2 m) | x −12, −8, −4; z −2.5 (tank farm x −16…0, z −5.5…0.5) |
| Vent stacks | x −35, −34, −33; z −1.2 |
| Fill points; tanker stop | x −22, −21, −20, z −0.2; tanker stop (−19, −3.5); bay x −30…−10, z −6.5…−0.5 |
| Parking | x −50…40, z 19…30 |
| Park wall (gate at x 0, 4 m wide) | z 31 |
| Family garden with pond | x −56…56, z 32…44; pond centre (18, 38), 18 × 7 m |
| **Fire assembly point** | (4, 36), in the garden just through the park-wall gate |

Escape route, shown in the Safety X-ray: canopy → east of the canopy → past the building's east end → parking lane →
park-wall gate → assembly point.

Fuelling points: each dispenser serves a north (N) and a south (S) point, 2.3 m away (1.5 m for motorcycles).
Vehicles stop facing west.

Pakistani cars are right-hand drive, so for a car facing west the driver's window faces north. The in-lane kiosks on
the north side of each island therefore serve:
- the **passenger** window of cars at the S point of the island in front;
- the driver window of cars at the N point.

Car-window delivery always goes to the driver's window.
