# PSO Future Forecourt V2 — "Hyderabad Flagship" — Modification Swarm Prompt for Claude Code

**What this file is.** A ready-to-paste Claude Code swarm prompt that rebuilds your V1 game (`PSOFutureForecourt.html`, 1.88 MB, three.js r169, about 7,500 lines of app code) as a next-generation, exhibition-grade 3D simulation of a PSO flagship station in Hyderabad, Sindh. It traces all 28 of your requirements (R1–R28) and grounds every feature in your capstone report (*Enhancing Customer Experience & Restructuring Fuel Retail Experience at Pakistan State Oil Through Digital Marketing Frameworks*, Group 7A, SZABIST Hyderabad). It is based on a reading of the real V1 source, so the swarm does not have to rediscover it.

**How to use it.**

1. Make a new folder (for example `pso-forecourt-v2`), run `git init`, and copy in:
   - `reference/v1/PSOFutureForecourt.html` — your original game.
   - `reference/capstone/PSO_Capstone_Report_UPDATED.docx` — your report.
   - `assets/brand/pso_roundel.png` ← your `logo_2.png` (official PSO logo).
   - `assets/brand/shop_stop.jpg` ← your `images_8.jpeg` (Shop Stop logo).
   - `assets/brand/vibe.webp` ← your `unnamed.webp` (VIBE logo).
   - `reference/look/01_nextgen_tree_canopy_night.png` ← `PSO_NEXTGEN_Station.png` (image 4, the look you want).
   - `reference/look/02_helmet_visor_service.png` ← `PSO_Helmet_Wiper_Visor_Cleaning.png` (image 5).
   - `reference/look/03_static_discharge_pad.png` ← `Static_Charge.png` (image 6).
   - `reference/look/04_hicetane_canopy_night.jpg` ← `1787315079954.jpeg` (image 7).
2. Open Claude Code in that folder and paste everything between **BEGIN PROMPT** and **END PROMPT**.
3. The swarm works in milestones (M0–M12), commits after each one and resumes from `PROGRESS.md`, so a usage limit or a restart does not lose work.

---

## Your request, traced to requirements

The swarm must prove every row passes in `docs/REQUIREMENTS_TRACE.md`.

| ID | You asked for | Where it is specified | Gate |
|---|---|---|---|
| R1 | Heavy work on weather and game graphics | §2, WS1 | G2, G23 |
| R2 | Shortcut to switch weather: Rainy, Stormy, Windy, Sunlight, Dawn, Golden Hour, Night, Evening, Morning | WS1.1, WS14.2, §6 | G2 |
| R3 | Realistic clouds, rain, sunlight, moonlight and stars | WS1.2–WS1.5 | G2 |
| R4 | Whole station more beautiful, located in Hyderabad, Sindh, styled after image 4 | §3, WS3 | G4, G5, G23 |
| R5 | Cherry, red, blossom, gulmohar and neem trees, placed under Pakistani HSE/fuel-station safety rules | §3.4, WS2.1 | G3, G4 |
| R6 | Real-looking grass that moves | WS2.2 | G3 |
| R7 | Organised entry and exit with two screens, AI number-plate and customer recognition, personalised welcome and farewell | §3.2, WS4 | G6 |
| R8 | Commercial roads, detailed cars, bikes, rickshaws, GTA-quality people | WS10.1–WS10.5 | G13 |
| R9 | Ambient natural sound everywhere | WS12.1 | G15 |
| R10 | Bird flocks; singing cuckoos with the iconic call | WS11.4, WS12.2 | G14, G15 |
| R11 | Relaxing music, switchable in Options | WS12.4, WS14.3 | G15 |
| R12 | No crowded tabs and bars on the left; no zooming out to reach controls | WS14.1 | G17 |
| R13 | VIBE Café, digital ordering kiosks, in-built app for customers and visitors | WS5.2, WS8 | G7, G10 |
| R14 | Small fantasy mini-park and garden behind the station, with a lake and moving waves | WS11 | G14 |
| R15 | Wildlife acting naturally: deer, birds-of-paradise, parrots, cats, named dog breeds, rideable horses, others | WS11.3–WS11.4 | G14 |
| R16 | Hand-feed and pet the animals | WS11.4 | G14 |
| R17 | Authentic breed-specific animal sounds | WS12.3 | G15 |
| R18 | Walking camera: POV plus a visible full body | WS13.1 | G16 |
| R19 | Authentic drone mode to tour the whole place | WS13.3 | G16 |
| R20 | Unique fuel-station details: working nozzle, meter, receipt checking, lighting everywhere | WS3.3–WS3.7 | G5 |
| R21 | Strict: graphics, detail, realism, ambience, sound, as few bugs as possible | §1, §2, §7, §8 | G21–G23 |
| R22 | Dedicated pink PSO Shaheen island for women, with e-scooty and EV charging and a waiting lounge | WS6 | G9 |
| R23 | Complimentary helmet cleaning, static-discharge pad, fire-safety signalling, official PSO, Shop Stop and VIBE logos | WS3.6, WS16, §1 rule 3 | G5, G20 |
| R24 | Detailed café and store interiors; kiosks usable from the car; in-sim mobile phone with live app ordering and Fuelink | WS5, WS8 | G7, G10 |
| R25 | Detailed dispensers, canopy and islands; AutoWash and AutoCare with live workers; rainwater harvesting and water-saving corner | WS3, WS5.6 | G5, G8 |
| R26 | LED screens everywhere, auto-cycling weather, news and PSO promos | WS9 | G11 |
| R27 | Show the full process: arrival, waiting, fuelling, ordering, enjoying the visit | WS10.4, WS15.2 | G12, G19 |
| R28 | Your own creativity: anything that adds realism and value | Extras throughout, WS15, WS16 | G19, G23 |

---

## Findings from the V1 code (used by the prompt)

These come from reading the shipped file, not from guesses.

- **Structure.** One 1.88 MB HTML. three.js r169 and its post-processing addons are vendored inline (the header comment still says the library comes through an import map; it does not, so the comment is stale). App code runs from about line 59,515 to 67,008 in one module, with a table of contents: CONFIG, BRAND, DIMS, TEXTURE FACTORY, SIGNAGE ATLASES, GEOMETRY FACTORY, MATERIALS, CORE, BUILDERS, ENVIRONMENT, SYSTEMS, UI, POST, LOOP, BOOT. There is no repo, no test suite and no build script in the project (it mentions `tools/pso-vendor.mjs`, which is not present).
- **Site.** 120 × 90 m, +X east, +Z south, north road at z = −46.5. Main canopy 36 × 20 m with six columns, three islands, eight dispensers. The IN gate is at x = −30 (west) and the OUT gate at x = +30. Building block from x = −30 to +30: AutoCare, Shop Stop, Vibe Café, back of house. AutoWash tunnel, EV solar canopy, an "Electro" DC charger, three small entrance screens, a five-panel screen wall, a Driver Wellness Corner (blood-pressure check), a Helmet Care column and a small Shaheen island at x = 26–44.
- **Brand constants** (keep them): PSO blue `#12509E`, green `#00A65A`, yellow `#FFD520`; Shop Stop green `#00A651` and yellow `#F5E400`; VIBE black `#0E0E10`; Shaheen pink `#F0538A`. Logos are redrawn with canvas paths, not the official artwork.
- **Sky and weather.** A custom dome shader driven by an 8-row palette table indexed by sun elevation. The sun path is simplified (`sin((h−6)/12·π)·62°`, a fixed 06:00–18:00 day), not real solar maths. Stars are hashed points. Clouds are one flat 880 × 880 m fbm plane at y = 168. **There is no moon.** Presets: Dawn, Golden hour, Dusk, Night, Rain. Rain is camera-following line streaks; thunder brightens tone-mapping exposure with no bolt and no flash-rate limit. There is no wind, storm, fog, dust or Morning/Evening preset.
- **Vegetation.** Three species (eucalyptus, date palm, generic broadleaf) built from crossed alpha cards. Grass is 40 k instanced blades on High, 20 k on Medium, none on Low, with a hard cut at 35 m.
- **People.** About 12 static figures merged from capsules and spheres. They sway on the spot. There is no skeleton, no walking, no face and no customer journey. The "serving" attendant only sways.
- **Traffic.** Six cars loop along one road and teleport at the ends, plus one rickshaw. No vehicle ever enters the station. Parked cars are static.
- **Birds.** One instanced shader flock circling a fixed ellipse, with no sound.
- **Audio.** Web Audio synthesis with positional loops. No music, no mixer, and only a mute key (N).
- **UI.** Brand chip at top left, a 340-px hints panel at bottom left, a five-row control stack at bottom right (time slider, presets, weather, mode, quality), readout and minimap at top right. On short screens these collide, which is the R12 complaint.
- **Working systems worth keeping as reference:** the dispensing state machine with hose poses and a seven-segment readout, kiosk UI on canvas textures (4 menu categories × 6 items; payments Card, QR, Fuelink, DIGICASH; order queue board), the AutoWash state machine, the LED-strip ramp, the static batching approach and the photo-derived DIMS table.
- **Missing entirely:** washrooms, prayer area, tanker unloading, fire extinguishers, emergency-stop logic, number-plate recognition, exit screen, moon, music, drone, park, lake, animals, phone app, save, tests.
- **Documented budget in V1:** ≤ 220 draw calls, ≤ 900 k triangles, one shadow-casting light, Low/Medium/High tiers only.

## Capstone evidence the simulation must showcase

All figures below are from your report. The swarm stores them in `src/data/capstone.json` with the report section for each, and the game shows only numbers from that file.

| Finding (report section) | Figure | Feature that answers it |
|---|---|---|
| Store use is low (4.3) | 43 % rarely or never visit; of those, 37 % don't want to leave the vehicle, 33 % find the store unattractive | Car-window delivery, in-car ordering, order-ahead app, redesigned Shop Stop (Rec. a) |
| Strongest driver of satisfaction (4.13) | Non-fuel retail engagement → satisfaction, β = 0.353, p < .001 | Whole ordering pipeline, VIBE Café, Shop Stop |
| Fuel trust builds brand (4.13) | Fuel quality & trust → brand reputation, β = 0.442, p < .001 | "Quality tested today" panel, density check, zero-check display (Rec. c) |
| Why people choose PSO (4.3) | 48 % fuel quality & trust, 44 % location, 5 % loyalty, 3 % Shop Stop | Trust messaging plus a reason to stay |
| Lubricant cross-sell gap (4.3, 4.11) | 57 % buy a competitor's oil; PSO-lube use 50 % among trust-driven vs 34 % among location-driven | Fuel + Carient bundle, on-the-spot oil change in AutoCare (Rec. b, g) |
| Top improvement need (4.12) | Cleanliness & washrooms 46 %, staff 19 %, shop layout 17 %, lighting & safety 10 %, complaints 8 % | Washroom standard with QR feedback and live log (Rec. d) |
| Complaint handling (4.4) | SQ2 mean 3.00 (lowest service item) | In-app complaint ticket with a published 24-hour response clock (Rec. e) |
| EV awareness (4.4, 4.12) | EV1 mean 2.76 (lowest item); EV amenity wanted: AC lounge & Wi-Fi 30 %, coffee/snack 28 % | EV hub with lounge and coffee bar, EV finder in the app (Rec. f) |
| New services wanted (4.12) | Grab & Go 29 %, hot food 23 %, emergency car-care 18 %, PSO own-brand 16 %, car-window delivery 9 %, motorcycle essentials 5 % | Kiosk menu and Shop Stop range |
| Digital features wanted (4.12) | QR discounts at pump 35.4 %, Fuel & Food app 30.2 %, Fast/VIP lane 21.9 %, personalised rewards 8.3 %, QR complaints 4.2 % (valid %) | QR pump offers, the app, a Fast Lane for prepaid customers |
| Who the customers are (4.2) | 61 % female, 63 % aged 18–24, cars 63 %, motorcycles 25 %, rickshaws 7 % | PSO Shaheen, helmet care, a motorcycle lane |
| Service rated lower by 25–34s (4.10) | ANOVA p = .039 | Service features designed for working adults too |
| Satisfaction today (4.4) | Mean 3.68; 62 % satisfied, 31 % neutral, 7 % dissatisfied | The "neutral 31 %" is the audience for every upgrade |
| Dealer-run network (1.7, 1.8.2) | Inconsistent standards across outlets | "Baseline vs PSO Standard" toggle and a station SOP checklist |
| Affordability (1.3) | Receivables PKR 455 bn, PKR 310 bn from SNGPL | Every recommendation tagged Low / Medium / High capex |
| PSO's own investments (1.4, 1.6) | 3,663 outlets; Raast QR at 102 outlets; Dual Interface cards; 9 EV chargers on the Karachi–Peshawar route; 18 Shop Stops remodelled; VIBE expanded; PKR 13 bn capex plan; 1.5 MW solar target | Shown as "already happening" context on screens |

---

BEGIN PROMPT

ultrathink

# MISSION: "PSO Future Forecourt V2 — Hyderabad Flagship"

You are the Lead Architect and Orchestrator of a multi-agent engineering swarm, with the standards of a game-simulation director who has shipped open-world titles for thirty years. You are rebuilding the V1 game in `reference/v1/PSOFutureForecourt.html` as a new, modular, tested Three.js codebase that builds to one offline HTML file. The task is a looping, self-verifying cycle: **Plan → Build → Verify → Critique → Fix**, repeated until every acceptance gate in §11 passes. You never declare "done" early. State lives in `PROGRESS.md`. If a session ends, or a usage limit (HTTP 429) stops agents, resume them with SendMessage and continue from the last committed milestone.

**The product.** A 3D, walkable, drivable and flyable simulation of a futuristic Pakistan State Oil flagship service station on a commercial road in Hyderabad, Sindh. It is the exhibition centrepiece of a BBA capstone project. Its job is to show, convincingly and beautifully, **how the capstone's recommendations would work in a real PSO station**: car-window delivery and order-ahead, QR offers at the pump, visible fuel-quality trust, a washroom standard, complaint handling with a response clock, a promoted EV network, cross-selling PSO lubricants, PSO Shaheen for women, helmet care for riders, and a station that families want to visit. Every feature exists because the report's data asks for it, and the game can show that link on demand.

**The audience.** University judges at a project exhibition, standing at a laptop for two to five minutes. The first ten seconds must stop them in their tracks; the next three minutes must explain the business case without a word from the presenter; and anything they click must work.

## §0 Inputs and Step 0

Read first (do not re-derive):

- `reference/v1/PSOFutureForecourt.html`. Read the CONFIG, BRAND, DIMS, MATERIALS and SYSTEMS sections. Reuse proven logic (dispensing state machine, kiosk order pipeline, AutoWash state machine, LED-strip ramp, static batching, photo-derived dimensions) where it is sound, rewritten into modules. Do not copy its sky, vegetation, people, traffic, birds or UI layout; they are being replaced.
- `reference/capstone/PSO_Capstone_Report_UPDATED.docx`. Extract text with a docx tool. Chapters 4 and 5 are the source of truth for every statistic and recommendation.
- `reference/look/*.png|jpg`. View every image with the image reader. They define the look (see §3.3).
- `assets/brand/*`. The official logos (see §1, rule 3).

**Step 0 (mandatory, before feature code):**

1. Set up the repo: `package.json` with a pinned current three.js (r169 or newer), Vite or esbuild, a single-file inliner (`vite-plugin-singlefile` or an equivalent script), Playwright for e2e, `node --test` for unit tests, ESLint. Scripts: `npm run dev`, `npm test`, `npm run build` (→ `dist/PSO_Future_Forecourt_V2.html`), `npm run e2e`, `npm run e2e -- --quick`, `npm run exhibit` (see WS15.6).
2. Boot V1 headless and record a baseline in `docs/BASELINE.md`: draw calls, triangles, boot time, heap, and 10 screenshots (spawn, canopy, each building, Shaheen, AutoWash, night, rain, the HUD at 1366 × 768 and 1280 × 720).
3. Write `docs/V1_AUDIT.md`: confirm or correct every finding listed under "Findings from the V1 code" above, and list other defects you notice.
4. Write `docs/ART_BIBLE.md` (palette, materials, scale ladder, lighting moods, signage typography in English, Urdu and Sindhi, naming), `docs/SITE_MASTER_PLAN.md` (§3) and `docs/REQUIREMENTS_TRACE.md` (R1–R28 with owner, files and gate).
5. Write `src/data/capstone.json` from the report: every statistic in the evidence table above, with its section number, wording and N. Agent C1 checks each value against the docx text and signs it off.

## §1 Non-negotiable rules

1. **One file, offline, robust.** The build is one HTML file that runs from `file://` with no network. Target ≤ 60 MB for the full build. Also produce `dist/PSO_Future_Forecourt_V2_Lite.html` (≤ 15 MB, procedural assets only) for weak laptops. Nothing at runtime may depend on the internet, except optional extras that fail silently (live weather, the companion phone, opening psopk.com).
2. **Assets.** Prefer procedural generation (meshes, canvas textures, Web Audio). You may also embed third-party assets if, and only if, each file is CC0 or another licence that allows redistribution without non-commercial limits, and the licence and source URL are recorded per file in `LICENSES.md` (good sources: Poly Haven HDRIs and textures, ambientCG, Kenney, Quaternius, CC0 sounds on Freesound). Compress (KTX2/Basis for textures, Draco or meshopt for meshes, Opus for audio). Every embedded asset has a procedural fallback, so the Lite build still looks finished. Never copy copyrighted assets, game rips or recordings of unknown licence.
3. **Brand use.** Use the official logos in `assets/brand/` for PSO, Shop Stop and VIBE: embedded, downscaled to what each use needs, and also traced to vector (SVG paths) for large signs, LED letters and extruded 3D lettering so they stay sharp. Colours come from the logos and the BRAND table. Never distort, recolour or crop a logo outside the brand palette. Only PSO and its sub-brands (Shop Stop, VIBE, Carient, Blaze 4T, DEO, Fuelink, DIGICASH, Shaheen, AutoCare, AutoWash, Electro) appear by name. Every other vehicle, product and shop brand is invented. No competitor brands appear anywhere. The title screen and Options → About carry: "Student capstone concept by Group 7A, SZABIST Hyderabad, for Pakistan State Oil. Not an official PSO product. Prices and data marked SIMULATED are illustrative."
4. **Capstone fidelity.** Every statistic shown in game comes from `src/data/capstone.json` and shows its report section on hover or in the Insight card. Simulated numbers (queue times, litres sold, water saved, kWh) carry a visible "SIMULATED" tag, and their model assumptions are written in `docs/SIM_MODELS.md`. Never present a simulated number as a survey finding. Never invent costs in rupees: affordability is shown as Low / Medium / High capex with a one-line reason.
5. **Regulatory and safety realism** (see §3.4). The layout follows the Pakistani approval chain for a petrol station and international fuel-dispensing practice. Where the swarm is unsure of a distance, it uses the stricter value and records the source.
6. **Privacy for the plate and customer recognition system.** All plates are invented. The personalised welcome is shown only for simulated customers who "opted in" through the PSO app or a Fuelink card; everyone else gets a friendly generic greeting. The entry screen shows a small "Plate recognition in use, data kept 24 h, opt out in the app" notice. No real faces, no face recognition of real people, no camera access on the player's computer.
7. **Animal welfare** (the park). No harm, injury, illness or death, ever. An animal can always walk away. A satiety model refuses overfeeding gently. Only species-appropriate foods are offered (ducks get grain or lettuce, never bread). No whips or punishment while riding. Animals stay inside the park and never enter the forecourt.
8. **Respect.** The station has a prayer room (musalla) and wudu area because Pakistani stations do; show them respectfully and quietly. Never synthesise or play the adhan, Quranic recitation or any religious audio. Cultural details (ajrak, Sindhi topi, Hala blue tile-work, truck art, rilli quilts, Hyderabad's wind-catchers) are accurate and dignified. C1 reviews them.
9. **Photosensitivity.** Lightning, LED screens and strobing signs never exceed 3 flashes per second (WCAG 2.3.1). "Photo-safe" mode replaces flashes with a slow glow.
10. **Accessibility and inclusion.** Captions for every voice line and important sound, colour-blind-safe UI states, remappable keys, large-text option, reduced motion, "Calm mode" (fewer crowds, less traffic, quieter), "Animal-free mode". Wheelchair-accessible routes in the world (ramps, accessible washroom, accessible parking bay).
11. **Bug discipline.** Every subsystem runs inside a guard that disables only itself and reports to the diagnostics overlay, never to a blank screen. Zero console errors. Every GPU resource has `dispose()`. Generators are time-sliced so no task blocks the main thread for more than ~50 ms after the first frame. Seeded randomness everywhere (`?seed=`). Settings (display, audio, controls) persist in `localStorage` wrapped in try/catch; simulation state does not auto-save.
12. **No placeholders.** No dead buttons, no "coming soon", no untextured primitive visible to the player, no lorem ipsum, no default three.js grey.
13. **Never declare done** until every gate in §11 passes with evidence in `docs/TEST_REPORT.md`.

## §2 The quality bar ("Rockstar-level detail")

"Rockstar-level" is operational here, not a slogan. Meet all of these and prove each with screenshots.

- **Scale ladder.** Every view has detail at three scales. *Macro:* strong silhouettes and composition (the tree-canopy roofline, the pylon, the pink Shaheen canopy against the sky). *Meso:* believable forms and proportions (a dispenser is 1.75 m tall to the display top; an island kerb is 0.15 m; a door is 2.1 m). *Micro:* surface detail (edge wear on kerbs, tyre marks and oil stains near pumps, rubber skid marks at the entry, chewing-gum spots on paving, dust in corners, fingerprints on kiosk glass, condensation on chiller doors, receipt paper in bins). Then add life: motion, particles and sound.
- **Detail density rule.** Any 10 × 10 m patch within 60 m of a walkable path contains at least six distinct kinds of object or decal. No empty flat rectangles. No visibly repeating tile at head height; use stochastic or triplanar sampling and macro-variation noise.
- **PBR discipline.** Albedo in physical ranges (about 30–240 sRGB), metalness only on real metals, roughness varies across every surface, clear-coat on car paint and polished stone, transmission and thickness on glass, translucency on leaves, skin and ears. Image-based lighting from a sky-matched environment map that updates with the weather.
- **Lighting is the hero.** Physically plausible sun and moon colour temperature, cascaded shadow maps, contact shadows or SSAO, volumetric light shafts through tree canopies and the canopy coffers, aerial perspective, eye adaptation, bloom tuned so LED edges glow without washing out. Night is the money shot (image 4): the canopy coffers glow in PSO blue, green, yellow and white; the floor reflects them; in-ground green LED dots guide the lanes.
- **Motion everywhere.** Wind moves trees, grass, flags, bunting, banners and shop awnings. Water moves. Vehicles arrive, queue, fuel and leave. People walk, talk, carry things, check phones. Birds cross the sky. Screens animate. Nothing in view is frozen except architecture.
- **Art Director gate.** Agent C15 scores contact sheets (5 camera positions × 5 times or weathers per area) from 0–10 on composition, lighting, material believability, vegetation, life, detail density, brand fidelity to image 4 and image 7, and absence of artefacts. Every area needs an average ≥ 8 and no category below 6. Results go in `docs/ART_REVIEW.md` with the images judged. Failing areas return to their owner.
- **No visible tells.** No z-fighting, shadow acne, light leaks, texture stretching, LOD popping, floating grass or trees, people sliding (foot-skate), people or cars intersecting, cars hovering, T-poses, hoses through bodies, or text that is mirrored or unreadable.

## §3 Location, site master plan and HSE compliance

### §3.1 Location

The station sits on a busy commercial dual carriageway in Hyderabad, Sindh (latitude ≈ 25.39° N, longitude ≈ 68.37° E, UTC+5), styled after roads such as Autobahn Road in Latifabad/Qasimabad: shop-lined, with service lanes, rickshaw stands, chai stalls, electric poles with tangled cables, hoardings and the city's characteristic rooftop wind-catchers (*mang*) on older buildings. Climate drives the look: hot dry summers with dust haze, a short monsoon, mild winters with morning mist. Native and common street trees: neem, gulmohar, peepal, banyan, date palm, conocarpus, ber.

**Traffic drives on the left in Pakistan.** Derive the gate layout from that: the carriageway nearest the station carries traffic that keeps the station on its left, so the IN gate is upstream of the OUT gate in that flow, and on-site circulation is one-way with no crossing conflicts. Document the reasoning in `docs/SITE_MASTER_PLAN.md`. (V1 put IN on the west at x = −30; re-check it against this rule.)

### §3.2 Site master plan (initial; the layout agent may refine it with written reasons, and the HSE gate decides)

Coordinates in metres: +X east, +Z south, origin at site centre. Site 170 × 130 m (x −85…+85, z −65…+65). Main road along the north edge.

| Zone | Approximate extent | Contents |
|---|---|---|
| Frontage | z −65…−55 | Landscaped setback with low hedges, neem and gulmohar outside every hazardous zone, the 14 m pylon price sign (official roundel, LED price digits) next to the IN gate, a "Welcome to PSO" strip in English, Urdu and Sindhi |
| Entry gantry | at the IN gate | Plate camera, height bar, the **Welcome screen** (WS4), in-ground green LED lane guides splitting traffic to: car lanes, **Fast Lane** (prepaid app or Fuelink), **motorcycle lane**, **PSO Shaheen lane**, **EV hub**, **AutoWash/AutoCare**, **parking** |
| Main canopy | x −30…+30, z −45…−15 | Dendriform "tree" columns and the LED coffer lattice of image 4; 4 car islands × 2 multi-product dispensers (16 fuelling points); island 1 is the Fast Lane |
| Motorcycle island | x −48…−36, z −42…−20 | Its own smaller canopy, 2 dispensers sized for bikes, **Helmet Care Station** (image 5), air for tyres, motorcycle essentials rack |
| PSO Shaheen | x +40…+64, z −42…−18 | Pink-branded canopy and island, e-scooty and EV chargers, the women's lounge pavilion (WS6) |
| EV hub | x +40…+72, z −12…+16 | Solar carport with DC fast chargers ("Electro"), AC chargers, AC lounge with Wi-Fi and coffee bar (WS7) |
| Main building | x −35…+32, z +0…+20 | Shop Stop, VIBE Café with outdoor seating, washroom block (men, women, accessible, baby change), musalla and wudu, office, cash room, staff room; a drive-thru pickup window on the east end |
| AutoCare | x −72…−40, z −6…+20 | Three bays with lifts, oil-change pit, tyre and battery bay, customer waiting window |
| AutoWash | x −84…−66, z −44…−8 | Tunnel wash with conveyor, the **rainwater harvesting and water-recycling corner** beside it (WS5.6) |
| Tanker bay and tank farm | inside the forecourt, clear of buildings | Underground tanks under a marked area, fill points in a lockable spill-contained cabinet, vent stack, a drive-through tanker path (enter at IN, leave at OUT, never reversing) |
| Parking | z +24…+38 | Car bays, accessible bays, motorcycle racks, family bays near the park gate, assembly point sign |
| Family mini park | z +40…+64, x −70…+70 | Behind a 2.4 m masonry wall and hedge; fantasy garden, lake, small animal areas, playground (WS11) |
| Exit gantry | at the OUT gate | Plate camera, the **Farewell screen** (WS4), road-safety mirror, give-way markings |

### §3.3 The look (from the reference images; view them yourself)

- **Image 4 (the target look, night).** Dark gunmetal dendriform steel columns that branch like trees into a lattice roof of rhombic coffers. Each coffer has a frosted panel lit in PSO blue, green, yellow or white, with linear white LED bars along the ribs. Under it: tall blue-and-green dispensers with the PSO roundel on a lit screen, island-end bollard "fenders" in polished gold/chrome with a blue PSO panel, dark paving with in-ground green LED dots and lit arrows guiding the lanes. Behind: the building with a deep blue fascia band carrying the official SHOP STOP and VIBE logos, a façade of green perforated LED panels with a forest/bamboo motif, a fully glazed shopfront showing a bright interior, and a blue directional totem with a lit chevron. Reproduce its mood exactly at night, and make it equally handsome in daylight.
- **Image 7 (current PSO canopy language).** White slatted soffit with a dark green centre panel carrying a white crescent; blue LED edge line; column wraps in dark blue with green and yellow bands and grade names in yellow ("Hi-Cetane Diesel", "Premier"); numbered island signs with a yellow number tile on blue. Use this language on the motorcycle canopy and in the "Baseline" comparison (WS15.4), and as the grade-signage system everywhere.
- **Image 5 (helmet care).** A rider in a full-face helmet at dispenser 5 having the visor cleaned with a hand-held squeegee/sponge wiper; a white PSO dispenser with a green swoosh and the "PSO Helpline 0800-03000" sticker; Shop Stop glowing behind; a commuter motorcycle with a cloth over the seat.
- **Image 6 (static safety).** A yellow "FOR YOUR SAFETY — place your hand here before touching the nozzle" touch pad with a blue hand, next to a red emergency-stop mushroom and a card/keypad terminal. Make the Pakistani version trilingual (English, Urdu, Sindhi).

### §3.4 HSE, approvals and safety layout (R5)

Before a petrol station is built in Pakistan, its site plan and layout must be approved through, at minimum: the **Department of Explosives** under the Petroleum Act 1934, Petroleum Rules 1937 and Pakistan Oil Rules 2016 (storage licence), **OGRA**'s technical standards for retail outlets, an **Environmental Protection Agency NOC** (Sindh EPA, under the Sindh Environmental Protection Act 2014), local building control, and Civil Defence / Rescue 1122 fire-safety requirements. Agent C1 researches the current requirements with WebSearch and writes `docs/HSE_COMPLIANCE_PACK.md`: a mock approval pack with a site plan drawing (exported from the game's top-down map), a hazardous-area drawing, a fire-equipment schedule, a drainage plan and a planting plan, each annotated with the rule it follows and its source. Label it "illustrative student concept, not an approved engineering drawing". (Note for C1: hse.org.pk, which the client mentioned, is a Pakistani HSE consultancy that lists the applicable codes; it is a reference, not the approving authority.)

**Design envelopes to apply** (C1 verifies them against OGRA, NFPA 30A, NFPA 30, the Energy Institute model code and IEC 60079-10-1; where sources differ, use the stricter):

- Hazardous zones, modelled as invisible volumes and shown in the "Safety X-ray" view (WS16): inside each dispenser housing and ~0.5 m around it up to 1.2 m height; a ground-level band about 6 m around each dispenser up to about 0.5 m height; about 1.5 m around each vent outlet; about 3 m around the tank fill points and the tanker bay during unloading.
- Dispensers set back at least about 3 m from the property line and from buildings. Vent pipes rise at least about 3.7 m above ground and at least about 1.5 m from any building opening or air intake.
- No ignition sources inside zones: no open flame, no tandoor or gas stove (the café kitchen is all-electric and outside the zones), no smoking area, no non-rated electrics, no generator, no transformer.
- The tanker path is drive-through with no reversing, kept clear of parking; the bay has wheel chocks, an earthing/bonding reel, a 50 kg wheeled fire extinguisher, a spill kit and an eyewash station.
- Forecourt drainage runs to an oil–water interceptor before discharge. Only clean roof and canopy rainwater goes to harvesting (WS5.6).
- Fire equipment: two 9 kg dry-powder extinguishers on every island, foam and wheeled units at the tank bay, sand buckets, fire blankets in the café and AutoCare, manual call points, emergency-stop buttons on every island and inside the building, emergency lighting, a muster point in the parking, first-aid boxes. Signage in English, Urdu and Sindhi: no smoking, switch off engine, no mobile phone use while fuelling, no open flame, emergency exit, fire extinguisher, assembly point.

**Planting rules** (they apply to every tree in WS2):

- No tree canopy within about 6 m of any dispenser, vent or fill point; no branches over the forecourt, canopy roof, vents, overhead lines or the tanker path.
- No petal- or fruit-shedding trees upwind of forecourt drains (petals and leaves block the interceptor); flowering trees go on the frontage, the parking edges and in the park.
- Root barriers, and no trees within about 3 m of underground tanks or pipework.
- Keep sight triangles at both gates clear (low planting only), and keep all fire equipment, call points and exits visible and unobstructed.
- C1 lists every tree with its distance to the nearest hazard; a unit test checks the rules against the placement data.

## §4 Swarm organisation

| Agent | Role | Owns |
|---|---|---|
| C0 | Orchestrator: plans, sequences, merges, commits per milestone, keeps PROGRESS.md, resumes stalled agents | `PROGRESS.md`, `docs/ARCHITECTURE.md` |
| C1 | Research, Capstone Fidelity, HSE and Ethics (**VETO**) | `src/data/capstone.json`, `src/data/facts.json`, `docs/HSE_COMPLIANCE_PACK.md`, `docs/ETHICS_PRIVACY.md`, botany and fauna fact checks |
| C2 | Atmosphere and weather | `src/engine/{sky,atmosphere,clouds,weather,wind,precip,lightning}.js`, pure `src/sim/{solar,lunar,weathermodel,wind}.js` |
| C3 | Flora and landscape | `src/world/flora/*`, `src/world/landscape.js` |
| C4 | Forecourt hero (canopy, dispensers, nozzles, meters, receipts, islands, static pads, helmet care, site lighting) | `src/world/forecourt/*`, `src/sim/{dispense,meter,receipt}.js` |
| C5 | Buildings and interiors (Shop Stop, VIBE, washrooms, musalla, AutoCare, AutoWash, rainwater harvesting) | `src/world/buildings/*`, `src/sim/{wash,water}.js` |
| C6 | PSO Shaheen and EV hub | `src/world/{shaheen,evhub}.js`, `src/sim/charging.js` |
| C7 | Digital experience (kiosks, phone and app, Fuelink mock, entry/exit recognition screens, LED screen network, companion phone) | `src/digital/*`, `src/sim/{orders,loyalty,recognition}.js`, `tools/exhibit-server.mjs` |
| C8 | People, traffic and customer-journey AI | `src/people/*`, `src/traffic/*`, `src/sim/{journey,queue,idm}.js` |
| C9 | Park, water and fauna | `src/world/park/*`, `src/engine/water.js`, `src/fauna/*` |
| C10 | Audio and music | `src/audio/*` |
| C11 | Player, vehicles, cameras, drone | `src/player/*`, `src/vehicles/*`, `src/engine/controls.js` |
| C12 | UI/UX | `src/ui/*`, `src/styles/*` |
| C13 | QA, performance and stability | `test/`, `e2e/`, `tools/`, `docs/TEST_REPORT.md` |
| C14 | Capstone Exhibition layer (tour, Insight cards, Baseline vs Standard, KPI board, presenter and attract modes) | `src/exhibit/*`, `docs/PRESENTER_GUIDE.md` |
| C15 | Art Director (**VETO** on visual quality) | `docs/ART_REVIEW.md` |

**Protocol.**

- C0 writes `docs/ARCHITECTURE.md` first: module layout, the service registry (`sim.services.weather, wind, atmosphere, traffic, journey, orders, loyalty, recognition, screens, fauna, music, player, drone, areas, exhibit`), the event bus (`weather:change, weather:lightning, area:enter, gate:entry, gate:exit, plate:read, pump:lift, pump:start, pump:stop, pump:hangup, receipt:print, order:placed, order:status, order:delivered, wash:stage, care:stage, ev:session, shaheen:checkin, complaint:opened, complaint:resolved, animal:fed, animal:petted, camera:view, drone:state, music:state, exhibit:chapter, layout:overflow`), zone ids, the key map, quality tiers. Then it spawns agents.
- Pure logic (solar and lunar maths, weather interpolation, wind field, IDM car-following, queueing, the journey state machine, the dispensing meter, receipts, order pipeline, loyalty points, recognition rules, wash and water balance, EV charging curve, animal FSM, satiety and trust, gait machine, drone flight model, music theory) lives in modules that never touch the DOM or THREE, and is unit-tested with `node --test`.
- Agents write files early and often and keep messages short; partial files survive a usage limit. C0 commits after every milestone and resumes stalled agents with SendMessage.
- Agents do not edit each other's files; they ask C0.

## §5 Workstreams

### WS1 — Atmosphere and weather (R1, R2, R3) — owner C2

**WS1.1 Weather system and the shortcut.** Model the sky as three independent axes: a continuous clock (hour 0–24 and day of year), a condition (clear, fair-weather cumulus, overcast, mist, dust haze, rain, storm), and wind (Beaufort 0–9, direction, gusts). A preset sets all three; transitions cross-fade every parameter over 6–10 s with no pops.

Required presets (your list first, then Hyderabad extras):

| Preset | What it must look and sound like |
|---|---|
| **Morning** | Sun 15–25°, warm soft light, long shadows, light haze, dew sparkle on grass, busy birds, koel calling, attendants hosing the forecourt |
| **Dawn** | Sun −6° to +2°, pink-orange horizon with the Belt of Venus, last stars fading, mist over the park lake, canopy LEDs still on and fading out |
| **Sunlight** (Windy Sunlight) | High sun, fast-moving cumulus, gusts rolling visibly across grass, trees swaying, flags snapping, blown leaves and gulmohar petals |
| **Golden Hour** | Sun 3–10°, ~3,500 K light, back-lit leaves and grass, god-rays through the dendriform columns, long shadows across the forecourt (V1's default; keep it the spawn state) |
| **Evening** | Blue hour with a warm horizon band; canopy coffers, pylon, LED façade and windows switch on in a staggered sequence; first stars; bats; crickets |
| **Night** | Moon with correct phase, stars and the Milky Way, the full image-4 look, wet-look reflections even when dry (polished paving), owls and crickets |
| **Windy** | Strong steady wind (Beaufort 6–7), dust lifting off the verge, bunting and flags straining, trees bent, wind whistling through the canopy |
| **Rainy** | Steady rain under stratus, wet surfaces, puddles with ripples, run-off from the canopy edge, wipers on, umbrellas out, people sheltering under the canopy |
| **Stormy** | Cumulonimbus, dark sky, slanting rain, lightning with delayed thunder, thrashing trees, flickering street lamps outside the site (the station's own lighting stays steady because it is on backup), staff placing "wet floor" signs |
| Monsoon Downpour | Very heavy rain, shallow water sheeting on the road outside, the rainwater-harvesting tank level visibly rising (WS5.6) |
| Dust Haze | Hot summer afternoon, ochre haze, low contrast, heat shimmer above the road |
| Misty Winter Morning | Low visibility, cool light, lamps haloed, breath-like mist |
| Clear Noon | Neutral reference lighting |

Shortcut: a HUD weather button (current preset icon) opens a radial weather wheel. **G** opens the wheel; **[** and **]** step to the previous/next preset; digits pick a preset while the wheel is open. API: `weather.set(id,{duration,instant})`, `weather.get()`, `weather.cycle(±1)`, `weather.setClock(h)`, `weather.autoCycle(speed)`. Zone code listens to `weather:change` (lamps, LED schedules, NPC umbrellas, animals sheltering, wipers, café outdoor seating emptying in rain).

Solar and lunar maths use the real location (25.39° N, 68.37° E, UTC+5) in pure `src/sim/solar.js` and `lunar.js`, unit-tested against NOAA solar-calculator values for five dates and times and a 29.53-day synodic month.

**WS1.2 Sky and atmosphere.** Physically based sky: Rayleigh and Mie single scattering with approximate multiple scattering and ozone absorption, transmittance and sky-view LUTs recomputed only when the sun moves (Hillaire 2020 style), with a cheap analytic path on Low. Aerial perspective on all geometry. Blue zenith and pale horizon at noon, orange-red horizon at ≤ 8°, Belt of Venus at twilight, deep indigo at nautical twilight; no banding (dither), no horizon seam. Dust Haze raises Mie density and shifts the tint to ochre. The environment map for reflections and IBL updates from the sky at a throttled rate. Test: a CPU reference integral at 7 sun elevations; a headless readback of zenith and horizon matches within a documented tolerance.

**WS1.3 Clouds.** High/Ultra: raymarched volumetric clouds at reduced resolution (Schneider 2015 style) with Perlin–Worley base and detail noise generated at boot in time-sliced chunks, a coverage/type map, height-gradient types (stratus, cumulus, cumulonimbus anvil), Beer–Powder lighting, dual-lobe Henyey–Greenstein phase (silver linings), wind advection, blue-noise jitter with temporal reprojection; a cheap cirrus layer. Medium/Low: a layered 2D cloud with fake lighting (bright edges toward the sun, darker bases), never worse than V1. Cloud shadows drift across the ground, roofs and canopy.

**WS1.4 Sun, moon, stars.** Stars with a magnitude distribution, colour by spectral type, stronger twinkle near the horizon, the Milky Way with dust lanes, a few steady planets, rare shooting stars, sidereal rotation correct for 25.4° N (pole altitude = latitude; unit-tested). **A moon** (missing in V1): procedural maria and craters, correct phase and terminator, earthshine, a soft halo (a 22° halo only with thin cirrus), cool 4,000–4,500 K moonlight with moon shadows. Sun colour temperature follows elevation; cascaded shadows (3 cascades High, 4 Ultra, 1 Low); a rainbow when rain and a low sun coincide (42° from the antisolar point).

**WS1.5 Rain, wetness, lightning, wind.** Rain: GPU-instanced streaks in a camera-relative volume (20–60 k by tier), wind-slanted, motion-stretched, lit by sun, lamps and the canopy LEDs; far rain curtains; splashes and ripple rings (also on the lake and on car roofs); procedural puddle masks with real reflections of the canopy LEDs; drips from the canopy edge and trees; run-off streaks on glass; rain on the camera lens in third-person and drone views (toggle). Wetness: one global `uWet` patched into every material (the material library plus a hook for zone materials): albedo darkens, roughness drops, puddles flatten normals; wet footprints and tyre tracks. Lightning: fractal branching bolts, HDR so bloom picks them up, in-cloud glow, a double flicker, thunder delayed by distance / 343 m/s and low-passed by distance; obeys the photo-safe rule. Wind: pure `src/sim/wind.js` gives mean wind plus advected gusts, sampled on the CPU (`wind.sample(x,z,t)` for the drone, flags, animals) and exposed to shaders (`uWind`, a gust texture). Grass, trees, flags, bunting, awnings, rain slant, dust and the wind sound all read the same field.

**WS1.6 Acceptance — G2.** All presets render at five reference positions; unit tests for solar, lunar, sidereal, interpolation (monotonic, bounded, no NaN), thunder delay and the flash cap; luminance ordering holds (night < overcast < noon); no single-frame luminance jump during transitions; rain particles > 0 only in rain presets; `uWet` rises and falls with the preset; the moon is visible at night with the right phase.

### WS2 — Flora and landscape (R5, R6) — owner C3

**WS2.1 Trees.** Procedural, seeded, per-tree variation, three LODs plus a far impostor, hierarchical wind in the vertex shader (trunk bend, branch sway with per-vertex phase, leaf flutter). Tapered generalized-cylinder branching (space colonisation or parametric L-system), bark normal/roughness maps (fissures, lenticels, dust), root flare, alpha-tested leaf and flower cards with procedurally drawn textures, leaf translucency, flowering state. Hero-tree triangle budgets: Ultra ≤ 30 k, High ≤ 20 k, Medium ≤ 8 k, Low ≤ 2.5 k. C1 verifies botanical descriptions.

- **Cherry blossom** (*Prunus serrulata*): 7–10 m, broad vase crown, layered branches, reddish-brown bark with horizontal lenticels, five-petal pink-to-white clusters, petals drifting on the wind and collecting on park paths (park and frontage only, per §3.4), lantern glow at night. C1 notes in the facts file that cherry is not a common Hyderabad street tree, so it appears as a featured ornamental in the park.
- **Red trees:** crimson Japanese maple (park, layered canopy, palmate red leaves glowing when back-lit) and red silk-cotton / semal (*Bombax ceiba*, native, bare branches with large red flowers).
- **Blossom trees:** kachnar (*Bauhinia variegata*, pink-purple orchid-like flowers) and a white flowering tree (white plum or *Millingtonia*).
- **Gulmohar** (*Delonix regia*): 10–12 m flat umbrella crown, buttressed trunk, feathery bipinnate leaves, flame-red clusters with one white-flecked petal, long dark pods, a red petal carpet. The signature tree of the frontage avenue.
- **Neem** (*Azadirachta indica*): 12–18 m dense rounded crown, serrated pinnate leaflets, fissured grey bark, small white flowers and yellow fruit, dappled shade over the parking and the café terrace.
- **Supporting:** date palms flanking the gates, peepal (trembling heart-shaped leaves), one banyan with aerial roots as the park's landmark, conocarpus screen hedge along the boundary, ber, bougainvillea on walls, jasmine (motia), roses, marigold beds, lotus in the lake, reeds and willows at the shore, bamboo behind the LED façade, potted plants at the café.
- **Placement:** a hand-composed plan (avenues, groves, framing trees at each building entrance), not random scatter; at least 90 hero trees and 300+ LOD'd trees in the district; every tree obeys §3.4 and avoids paths, kerbs, lights and colliders.

**WS2.2 Grass.** GPU-instanced blades placed in the vertex shader from chunk origin and instance id (no per-frame CPU upload), 16 × 16 m chunks, frustum-culled, three rings: 0–15 m full curved blades (5–7 segments), 15–50 m reduced (3 segments, 40 % density), beyond 50 m a colour and normal blend with dithered cross-fade (no popping). Visible-blade budgets: Ultra 1.5 M, High 900 k, Medium 400 k, Low 100 k. Per-blade variation (height, lean, width, hue, dryness; Hyderabad lawns are greener near sprinklers and straw-tinted at edges), clumps, root-to-tip gradient with base AO, back-light translucency, a soft sheen, wind gust waves from the shared field. Interaction: a 256² trample target centred on the camera; the player, animals, kids and drone downwash press it and it springs back in about a second. Weather: dew at dawn and morning, darker and drooping in rain, flattened in strong wind. Wildflowers as instanced extras. Grass follows `groundAt(x,z)` exactly and never pokes through paving.

**WS2.3 Acceptance — G3.** Per-species screenshots at 3 distances and 3 lightings; no LOD popping (frame-diff test at the boundary); blade counts match the tier budget; grass bends under a scripted walker and recovers; every species moves in wind (measured displacement); no tree is inside a collider, on a path, or breaks a §3.4 planting rule (geometry test against hazard volumes).

### WS3 — The forecourt hero build (R4, R20, R23, R25) — owner C4

**WS3.1 The dendriform canopy (image 4).** Gunmetal steel "tree" columns branching in two or three levels into a rhombic coffer lattice; welded nodes and bolted plates; a sealed underside with frosted coffer panels lit in PSO blue, green, yellow and white; linear white LED bars along every rib; a deep fascia at the roof edge with the official PSO roundel and a blue/green/yellow band; integrated downlights over each fuelling point (about 300 lux on the island at night); gutters and downpipes hidden in two column trunks that feed the rainwater system (WS5.6); bird spikes and a maintenance walkway visible from the drone. Daytime: the steel reads as satin metal, the coffers show soft sky reflections, and dappled light falls through glazed coffers on the island ends. A slow, tasteful "breathing" colour wave runs across the coffers at night (≤ 0.2 Hz; never a flash).

**WS3.2 Islands.** Raised 0.15 m kerbs with chamfered edges and hazard stripes, crash-protection bollards at both ends styled as the gold/chrome-and-blue fenders in image 4 with the PSO panel, island number tiles (yellow number on blue, as in image 7), grade signs on the dispensers, a squeegee bucket and paper-towel dispenser, a waste bin, two 9 kg extinguishers in a holder, an emergency-stop button, a "Quality tested today" panel (WS3.4), an air and water point on the outer islands, a QR offer panel (WS8.5).

**WS3.3 Dispensers (MPDs) and the nozzle (R20, R25).** Model each multi-product dispenser to real proportions (about 1.75 m to the display top): hydraulic cabinet with a louvred lower door, a top display housing with the PSO roundel screen (as image 4), per-side TFT showing amount (PKR), litres and price per litre, plus a classic seven-segment backup display; a totaliser window; grade-select buttons; a preset keypad; a card/RFID reader and a receipt printer slot; the static pad (WS3.6); the emergency stop; nozzle boots with holster detection; colour-coded nozzles (green Premier, blue/yellow Hi-Octane, black/yellow Hi-Cetane Diesel; C1 confirms PSO's colour coding or documents the choice); rubber hoses with a hose retractor, swivel, breakaway coupling and a reinforced sleeve; anti-tamper seals with a stamped weights-and-measures sticker; the "PSO Helpline 0800-03000" sticker from image 5.

Grades (from the report's product table; confirm names with C1): **Premier Euro 5** (petrol), **Hi-Octane / Octane+ Euro 5** (HOBC), **Hi-Cetane Diesel Euro 5**. Prices live in `src/data/prices.json`, labelled "indicative — OGRA-notified prices change fortnightly", with the date C1 looked them up.

The nozzle must work for real. Sequence (pure `src/sim/dispense.js`, tested): attendant touches the static pad → lifts the nozzle (boot switch opens, display resets and **shows 0.00 to the customer for two seconds with a "Check zero" prompt**, a real Pakistani anti-fraud habit) → selects grade → optional preset (amount or litres) → nozzle into the filler neck (the filler flap opens on the car; caps are placed on the cap holder) → trigger → pump motor hum and flow sound → numbers roll at a realistic flow rate (cars ~35–40 L/min, motorcycles slower and often a small rupee preset) → preset reached or **automatic shut-off click** when the tank is full → nozzle back in the boot → totaliser advances → receipt prints. The hose is a simulated rope (verlet or a spline with sag) so it drapes, swings and never passes through the car or the attendant. Fuel never visibly sprays; a single drip on the paving is allowed and fades.

**WS3.4 Fuel-quality trust (Rec. c; H1, β = 0.442).** At each island a lit "Quality tested today" panel shows the time of the last density test, the result per grade and the tester's initials (SIMULATED). The player can press E to request a **density check**: the attendant brings a glass jar and a hydrometer, fills it from the nozzle, reads it, and the panel and a toast show the reading against the acceptable range (values from C1, labelled). The Insight card explains why: fuel trust builds brand reputation (H1).

**WS3.5 Receipts (R20).** A thermal receipt prints with a visible paper-feed animation, curls, and can be inspected in a close-up view: PSO logo, station name and address (fictional plot number, real city), date and time, MPD and nozzle number, grade, litres, rate, amount, payment method (Cash, Card, Raast QR, Fuelink, DIGICASH), loyalty points, the attendant's first name, an FBR-style invoice number marked SIMULATED, a QR code. Scanning the QR with the in-game phone opens the digital receipt and a 10-second feedback form. A "Receipt check" mini-task lets the player compare the receipt with the dispenser display and the price board.

**WS3.6 Static discharge and helmet care (R23).**

- *Static pad (image 6):* on every dispenser, at hand height, trilingual. Attendant NPCs touch it every time before lifting a nozzle, with a soft ripple glow and a quiet tick. The player can touch it too (E); in "Safety X-ray" view the charge visibly drains to earth. Staff wear anti-static safety shoes; dispensers show earthing straps.
- *Helmet Care Station (image 5):* at the motorcycle island. While a rider fuels, an attendant offers the complimentary service: the rider tilts the helmet; the attendant sprays visor cleaner, wipes with a squeegee-sponge wiper as in image 5, then a microfibre cloth; optional anti-fog spray. A UV helmet-liner sanitiser cabinet sits beside it (20-second cycle with a countdown). A small sign: "Complimentary helmet care — free for every rider". Also complimentary windscreen cleaning at car islands.

**WS3.7 Site lighting (R20).** Every light is deliberate and has a reason: canopy downlights and coffer LEDs, in-ground green LED lane dots and lit arrows (image 4), the pylon, the LED façade, the building fascias, the totem, bollard lights on walkways, park lanterns and string lights, path uplights on tree trunks, a soft pink-and-white glow along the Shaheen canopy edge, EV hub cool white, sodium-orange street lamps outside the site for contrast. Light pools fall correctly on the ground; a pooled light budget per tier keeps it fast; emissive surfaces do the rest.

**WS3.8 Acceptance — G5.** The scripted fuelling of a car and a motorcycle completes every step in order (event log check); the hose never intersects the car or NPC (sampled collision test); display maths match the meter model to the paisa; the zero-check, auto shut-off and receipt work; the static pad is touched before every lift (log check); helmet care and density check run end to end; every island has its safety kit (scene audit); C15 passes the night canopy against image 4.

### WS4 — Entry and exit with AI recognition screens (R7) — owner C7 (logic) and C4 (structures)

**WS4.1 Gantries.** At each gate: a slim steel gantry in PSO blue with a height bar, a plate camera and an IR illuminator (a faint red glow at night), a speed-calming hump with cat's eyes, give-way and "ONE WAY" markings, and **one large LED screen** (about 3 × 1.7 m, readable from a driver's seat) on a sculpted pylon with the official roundel.

**WS4.2 Recognition.** Pure `src/sim/recognition.js`: every arriving vehicle (player or NPC) gets an invented plate (Sindh-style format, never a real plate), a vehicle type and a colour. A simulated "read" takes 0.4–0.9 s with a scanning animation on the screen (a bounding box sweeping the plate and a confidence bar). If the plate is linked to an opted-in app or Fuelink profile, the system looks up first name, visit count, favourite order, points, vehicle's last service date and any open complaint; otherwise it uses a generic greeting.

**WS4.3 Welcome screen.** Personalised example: "Assalam-o-Alaikum, Sana! Welcome back to PSO Hyderabad Flagship. Lane 3 is free — no wait. Your usual karak chai can be ready at your window. 1,240 Fuelink points." Then a live lane-status strip (free / busy per island, Shaheen and EV availability), today's weather, and one capstone-driven offer (for example a Carient bundle for drivers whose oil-change date is due, Rec. b/g). Generic version: "Welcome to PSO — Lane 2 is free. Order from your car with the PSO app." In Urdu and English, with Sindhi for the station name. The in-ground LEDs of the recommended lane pulse once to guide the driver.

**WS4.4 Farewell screen.** "Shukriya, Ahmed! PKR 4,850 · 17.2 L Premier · +48 points. Your helmet's been cleaned — ride safe. Rain expected near Qasimabad after 6 pm. Rate today's visit: scan the QR or tap in the app." Plus a road-safety line (seat belt, helmet), and, if the customer opened a complaint, its status and the response clock (Rec. e).

**WS4.5 Acceptance — G6.** Every vehicle passing either gantry triggers exactly one read and one screen message within 1.5 s; opted-in and generic paths both work; no real plate patterns or real names (a name list curated by C1 as common, non-identifying first names); screens stay readable at night and in rain; the privacy notice is visible; the player's own car gets a greeting using the name entered at the start (optional, default "Guest").

### WS5 — Buildings and interiors (R13, R24, R25) — owner C5

**WS5.1 Building shell.** As image 4: a long glazed frontage under a deep blue fascia with the official SHOP STOP and VIBE logos as lit channel letters; the green perforated LED façade with a forest/bamboo motif on the end walls (animated gently at night); a blue directional totem with a lit chevron; Hala-style blue tile accents at the entrances as a Hyderabad touch; a modern take on the wind-catcher (*mang*) on the roof that visibly vents the café; solar panels on the roof; rooftop plant hidden behind screens.

**WS5.2 VIBE Café (R13, R24).** A warm, premium interior: barista counter with a working espresso machine (steam wand vapour, portafilter knock, grinder sound), a karak-chai station with a brass patila and a pouring "pull", a pastry and sandwich display with glass and warm lights, a hot-food warmer (paratha rolls, sandwiches), menu boards on screens, mixed seating (window bar facing the canopy, booths, a family table, a high table with charging sockets), plants, pendant lights, a feature wall in the VIBE black with the logo, outdoor terrace under neem shade with misting fans in summer. NPC barista and cashier with real tasks; customers sit, sip, scroll phones, chat; orders appear on a pickup screen. The player can order at the counter, sit and drink (first-person animation), and watch the forecourt through the glass. Kitchen is all-electric (§3.4).

**WS5.3 Shop Stop (R24).** A remodelled store that answers "not attractive" (33 % of non-visitors): wide aisles, bright even lighting, gondolas with procedurally generated packaging (invented brands, plus PSO's own Carient, Blaze 4T and DEO lubricants on a branded wall), chillers with glass doors, frost and condensation that clears when opened, a Grab & Go wall (29 %), a hot-food corner (23 %), an emergency car-care bay (18 %: coolant, wiper blades, fuses, jump leads, tyre-repair kit), motorcycle essentials (chain lube, gloves, rain covers, helmet visors), a PSO own-brand range (16 %), a checkout with POS, scanner beep, customer display and receipt, CCTV domes, a "Fresh today" board. Reflections on the floor, price labels readable up close.

**WS5.4 Washroom block (Rec. d; 46 % top priority).** Spotless, bright, well-signed: men's, women's (also reachable directly from Shaheen), an accessible washroom, baby change. Touch-free taps, hand dryers, a QR feedback code on every door, and a **live cleanliness log** screen outside ("Last cleaned 10:42 by Nadia · next check 11:12 · rating today 4.6/5", SIMULATED). A cleaner NPC follows a real 30-minute round; when the player leaves a low rating in the app, the system dispatches the cleaner and the log updates. The Insight card shows the 46 % figure and Rec. d (mystery audits and QR feedback).

**WS5.5 Musalla and wudu, office, staff room, drinking water.** A calm, carpeted prayer room with shoe racks and a separate wudu area with steel taps; quiet ambience only (§1, rule 8). A free chilled drinking-water cooler (a sabeel) by the entrance, a common Pakistani courtesy. Back office with the CCTV wall showing live feeds from in-game cameras (render targets at low resolution, throttled).

**WS5.6 AutoWash, AutoCare and the rainwater-harvesting corner (R25).**

- *AutoWash:* rebuild V1's tunnel as a hero set piece: a payment kiosk and app booking, a conveyor with a guide rail, pre-soak arch, high-pressure jets, coloured triple-foam curtains, spinning cloth brushes that deform around the car, wax arch, a spot-free rinse, a dryer with air-blade nozzles and visible droplets blown off the car, then a hand-finish bay where staff wipe the mirrors. Stage lights and a stage display; the car comes out cleaner (dirt decals fade). The water meter shows litres used and litres **reused** (see the rainwater corner below).
- *AutoCare:* three bays with two-post lifts. Mechanics in PSO coveralls work live on looping but varied jobs: oil change with Carient (drain plug, filter, funnel, oil pouring with fluid sim, dipstick check, sticker with the next-service date), tyre change with a tyre changer and wheel balancer, battery test with a handheld tester, OBD diagnostics on a tablet, brake check. A waiting window shows a live job board ("Bay 2: Corolla-style sedan · oil change · 12 min left"). This is where the **on-the-spot oil-change offer** from the pump lands (Rec. g).
- *Rainwater harvesting and water-saving corner:* a small cutaway exhibit beside the AutoWash: canopy and roof downpipes → first-flush diverter → leaf screen and sand/carbon filter → an underground storage tank shown in a glass-fronted section with a rising and falling water level → a pump → the wash's reclaim system (settling tanks, oil separator, filtration) → reuse. A screen shows litres harvested today, litres reused, and percentage of fresh water saved (pure `src/sim/water.js`, SIMULATED, assumptions documented: Hyderabad's annual rainfall is low, so the model must be honest and credit most savings to wash-water recycling, not rain). Rain presets visibly fill the tank. Forecourt run-off goes to the interceptor, never to harvesting (§3.4).

**WS5.7 Acceptance — G7 and G8.** Every interior passes the detail-density rule and C15's review; the café, store and washrooms each have at least one working interaction and a Capstone Insight link; the wash runs a full cycle on a car with correct stage order and no clipping; three AutoCare jobs run with tools in hands (no floating tools); the water model is unit-tested and the tank level follows rain.

### WS6 — PSO Shaheen, the women's island (R22) — owner C6

A dedicated, beautiful, safe space for women (61 % of respondents were female).

- **Canopy and island:** its own canopy in Shaheen pink (`#F0538A`) with white and soft-gold accents, a crescent-and-falcon-inspired roof form, pink coffer lighting at night, the Shaheen wordmark (designed in the PSO type style), and a gentle entry arch. Two dispensers with pink trim, attended by **women attendants** in pink-and-navy uniforms (optional hijab variants).
- **E-scooty and EV:** charging docks for electric scooters (with a battery-swap cabinet showing charge states of each battery), two AC chargers and one DC charger for cars, cable management, and a live charging screen per bay.
- **Women's lounge:** an air-conditioned glass pavilion: soft seating, a small coffee and juice counter linked to VIBE, Wi-Fi, phone-charging lockers, a mothers' and baby room, a direct door to the women's washroom, a small reading shelf, plants, calm music, large windows facing the park. The lounge is visible from the forecourt but private inside (frosted band at seated eye level).
- **Safety:** bright, even lighting, CCTV, a help button connected to the office, staff presence, a clear sightline from the main shop.
- **Check-in flow:** a small screen at the Shaheen entry greets the driver; the app can reserve a charger; the lounge shows a live "your scooter is 64 % charged, 18 min left" card.
- **Acceptance — G9:** Shaheen has its own lane from the entry gantry, a full fuelling and a full charging session work, the lounge interior passes C15, NPC behaviour is respectful (no stereotyped animations), and the Insight card cites the 61 % figure.

### WS7 — EV hub and solar (Rec. f) — owner C6

A solar carport (PV panels with real module grid, inverters on a wall, a cable tray) over four DC fast chargers styled after V1's "Electro" unit and four AC posts; animated cables with plugs; a live tariff and session screen on each (kWh, PKR, % battery, minutes left, SIMULATED); an **AC lounge with Wi-Fi and a coffee bar** (the survey's two top EV wishes, 30 % and 28 %); EV parking bay markings in green; a big "PSO EV network" map screen with the 9 stations on the Karachi–Peshawar route (from the report) and a "find a charger" app tie-in. The Insight card cites EV awareness as the lowest-scored item (2.76) and Rec. f. Pure `src/sim/charging.js` models a realistic charging curve (fast to 80 %, slower after).

### WS8 — Digital ordering: kiosks, in-car ordering, the phone app and Fuelink (R13, R24) — owner C7

**WS8.1 One order pipeline.** Pure `src/sim/orders.js` used by every channel (kiosks, drive-thru, phone app, counter, companion phone): create → pay → received → preparing → ready → out to car / ready at counter → delivered; with ETA, a pickup number, the vehicle's plate and bay for car-window delivery, and an event for every change. Café and store NPCs respond to it (the barista makes the actual drink; the runner picks the actual bag).

**WS8.2 Kiosks (R24).** Freestanding kiosks under the canopy edge (as V1), an **in-lane kiosk at every island at car-window height** (so you can order sitting in the car), and a drive-thru board with a speaker post. Each kiosk's screen is a real interactive UI rendered to a canvas texture, operable by raycast click in the world: language toggle (English/Urdu), categories (Hot Beverages, Cold Drinks, Fresh Bites, Grab & Go, Snacks, Car Care, Motorcycle Essentials, PSO Lubricants), procedurally illustrated item tiles, customisation (chai sugar and strength, spice level, size), a cart, combo deals (fuel + snack, fuel + Carient), payment (Card, Raast QR, Fuelink, DIGICASH, cash at window), order number and ETA, then live status. Idle kiosks run an attract loop. Large-text and high-contrast modes.

**WS8.3 Car-window delivery (Rec. a; 37 % don't want to leave the vehicle).** A runner NPC in a VIBE apron collects the order, walks a safe path (never through hazardous zones while a nozzle is in use, never behind a reversing car), and hands the bag or cup through the driver's window with a short animation and a "Shukriya!" line. The order's status turns "Delivered" in the app. The Insight card shows 43 %, 37 % and β = 0.353.

**WS8.4 The in-game phone (R24). Key P.** A realistic smartphone held in the player's hand (first person) or shown as an overlay (third person and in the car), with a lock screen showing the in-game time and weather, notifications, and these apps:

- **PSO app (concept mock-up)**: Fuel & Food ordering with live tracking (a mini map shows the runner walking to your car), Fast Lane prepay, QR pay at the pump, loyalty points and personalised offers, AutoWash and AutoCare booking with a live progress view, Shaheen charger reservation, an **EV charger finder**, washroom feedback, a **complaint ticket with a 24-hour response clock** (Rec. e; SQ2 mean 3.00) that an NPC supervisor "answers" within minutes of game time, digital receipts.
- **Fuelink (concept mock-up of PSO's real fuel-management tool)**: mirror the real features listed on psopk.com/en/cards/fuelink with simulated data: manage the account 24/7; track bills, reports and information; control fuel spending with card limits and card status; real-time alerts for fuel consumption; group and account-level views with key statistics and graphical analytics; apply for new or replacement cards; download current and historic bills; reports (payment, transaction, billing summary, card details, account details); six months of history; DIGICASH for individuals. After each fuelling, a real-time consumption alert arrives. A "Learn more on psopk.com" button opens https://psopk.com/en/cards/fuelink in a new browser tab only when online (fails quietly offline). Every screen carries "Concept mock-up for a student project — not the live PSO app".
- **Camera** (photo mode), **Weather** (in-game forecast, optional live Hyderabad weather from Open-Meteo when online), **Music** (controls WS12.4), **Map** (site map with fast travel), **Settings**.
- **Phone safety realism:** while the player stands inside a dispenser hazardous zone during fuelling, calls are disabled and a gentle banner reminds that phone use at the pump is not allowed; QR payment happens before lifting or after hanging up the nozzle, or on the attendant's handheld POS. This turns a real station rule into a teaching moment.

**WS8.5 QR offers at the pump (Rec. b; 35.4 %).** A QR panel on each island. Scanning it with the phone (aim and hold) unlocks a personalised offer: a fuel-plus-Carient bundle for drivers who don't use PSO oil (targeting the 57 % gap; the Insight card shows the 50 % vs 34 % pattern and notes it was not statistically significant, p = .280), a chai discount, or Raast cashback. Redeemed offers show on the receipt.

**WS8.6 Acceptance — G10.** From the driver's seat, without leaving the car, the player orders via the in-lane kiosk and via the phone, pays by two methods, watches the status advance, and receives the order at the window; the same order appears on the café pickup screen and in the app; complaint and washroom-feedback flows work; Fuelink screens show consistent data with the receipts; no dead buttons in any kiosk or app screen (click-every-button test).

### WS9 — LED screen network (R26) — owner C7

A screen manager (pure scheduling + canvas rendering at 4–8 Hz, never per frame) drives: the pylon price board, the two gate screens (WS4), the canopy-edge screens, the dispenser-top roundel screens (idle animation, "Lane free" indicator), the building's screen wall, the café menu boards, the store promo screens, the Shaheen and EV screens, the AutoWash stage board, the AutoCare job board, the cleanliness log, the CCTV wall.

Content playlists rotate automatically with transitions:

- **Weather:** in-game conditions and a 6-hour forecast for Hyderabad from the weather system (and optional live data when online, labelled).
- **News:** a "PSO Updates" ticker built only from verified, attributed items in `capstone.json` and `facts.json` (for example "3,663 PSO outlets nationwide · Raast QR now at 102 outlets · 9 EV charging stations on the Karachi–Peshawar route"), plus road-safety and station notices. No invented real-world news.
- **PSO promotional videos:** procedurally animated motion-graphics spots, 10–20 s each, using the official logos: Carient ("trusted protection"), Shop Stop Grab & Go, VIBE karak chai, Fuelink, PSO Shaheen, EV network, helmet care, "Quality tested today". Kinetic typography, product renders made in the engine (render-to-texture of in-game objects), brand-colour wipes. Day schedules differ from night (brighter at noon, dimmer and calmer at night).
- **Acceptance — G11:** every screen shows content, changes on schedule, stays readable at day and night, stays within the photo-safe rule, and costs no more than its budgeted ms per frame.

### WS10 — People, traffic, the district and the customer journey (R8, R27) — owner C8

**WS10.1 The district.** About 500 × 400 m around the site: the commercial dual carriageway (two carriageways of 3 lanes, a median with planters and lamp posts, a service lane), a cross road with a signalised junction and a small roundabout (chowk) with a fictional monument, footpaths with kerbs and tactile paving, zebra crossings, bus and rickshaw stops. Buildings: 3–6 storey Hyderabad commercial blocks with balconies and jharokas, AC units, water tanks, wind-catchers on older roofs, shop signs in Urdu, Sindhi and English (invented businesses: a sweet shop, a mobile-phone market, a bakery, a pharmacy, a tailor, a chai dhaba), hoardings, tangled cables, transformers on poles, dish antennas. Lit windows at night, shutters rolling down late. A distant skyline and haze beyond. The edge is closed by buildings and fog, never a void.

**WS10.2 Vehicles.** Original designs, no real brands, three LODs each, all with clear-coat paint, glass with reflections, panel gaps, working head, tail, brake and indicator lights (on at dusk, night and in rain), wipers in rain, spinning and steering wheels, suspension, dirt and dust, invented Sindh-style plates, a visible driver and passengers: small 800 cc-class hatchback, compact sedan, mid sedan, SUV, double-cabin pickup, minivan/van, a Coaster-style minibus, a big bus, a **truck-art truck** (procedural hand-painted patterns, chains and bells, respectfully done), a water tanker, a **PSO fuel tanker** (it arrives on a schedule and performs the decanting procedure, WS16), auto-rickshaw, loader rickshaw (chingchi), 70 cc commuter motorcycles (the most common vehicle in the survey's motorcycle group), a 125 cc motorcycle, a scooter, an electric scooty, bicycles, a donkey cart on the service road, an ambulance with a siren.

**WS10.3 Traffic AI (pure, tested).** Lane graph with connectivity; IDM car-following (Treiber, Hennecke and Helbing 2000); lane changes; left-hand traffic; signals and roundabout yielding; pedestrians crossing; horns used the way Pakistani drivers use them (short taps, not anger); motorcycles filtering between lanes at low speed; an ambulance makes others pull left. Spawn and despawn by distance with pooling (≥ 60 active vehicles on High). Density follows time of day (office rush, quiet late night, a busy evening) and weather (slower in rain, more motorcycles under bridges and canopies in a storm). No collisions, no stuck vehicles.

**WS10.4 The customer journey (R27).** Pure `src/sim/journey.js` — a state machine every NPC customer (and the player, when driving) goes through:

1. **Decide** on the road (fuel need, time of day, gender for Shaheen choice, vehicle type) → indicator on → slow → turn in at IN.
2. **Recognise** at the entry gantry (WS4) → lane guidance.
3. **Queue** behind other cars if the island is busy (queue model in `src/sim/queue.js`; realistic spacing, creeping forward, engine off while waiting in long queues). Waiting customers order from the in-lane kiosk or their phone.
4. **Arrive at the pump:** engine off (dashboard light off, exhaust stops), window down; attendant greets ("Assalam-o-Alaikum, kitna dalna hai?"), touches the static pad, shows zero, fuels (WS3.3); a rider's helmet gets cleaned; windscreen wiped; optional air check; optional density check; QR offer scan.
5. **Pay** (cash, card on the handheld POS, Raast QR, Fuelink, DIGICASH) → receipt.
6. **Extras:** the snack arrives at the window, or the customer parks and goes to VIBE, Shop Stop, washrooms, musalla, the park, AutoWash or AutoCare, then returns.
7. **Exit** via the OUT gantry with the farewell message (WS4) → indicator → merge into traffic.

Typical forecourt dwell for a fuel-only stop is about 200 seconds (the report's own framing in its section 1.2); the model is tuned so that is the median for fuel-only visits, and documented. A **Journey Cam** (key J) follows a random customer through every step with a timeline HUD showing the current step and elapsed time; the Exhibition tour uses it (WS15).

**WS10.5 People at GTA-level quality (R8).** Replace V1's static capsule figures with real characters:

- **Rig and animation:** a skinned humanoid with a full skeleton (from a CC0 rigged base mesh, or procedural), animation layering (locomotion blend tree for idle, walk, jog, run, turn; upper-body overlays for carrying, phone, talking gestures, pointing, drinking, wiping, nozzle handling; additive breathing), foot IK with planted feet (no skating), look-at for head and eyes, blinking, simple visemes for talking, cloth secondary motion on kameez hems, dupattas and ajrak shawls (simple spring chains), hair cards.
- **Variety:** at least 24 distinct hero characters plus a parametric generator (height, build, skin tone, face shape, hair, beard, glasses, clothing set, colours) so crowds never repeat visibly. Culturally accurate clothing: shalwar kameez in many colours, waistcoats, ajrak shawls, Sindhi topis, abayas and dupattas, hijabs and open hair, jeans and polos, school and university uniforms, office wear, elderly with walking sticks, children holding hands.
- **Staff with uniforms and real jobs:** fuel attendants (PSO green/blue uniform, cap, hi-vis vest, anti-static shoes), women attendants at Shaheen, a shift supervisor with a tablet, a cashier, a barista, café runners, a cleaner on rounds, AutoCare mechanics, AutoWash staff, a security guard at the gate who waves cars through and helps with reversing, a tanker driver and the duty officer during decanting.
- **Behaviours:** walking with purpose on a nav-mesh, avoiding each other (RVO), queuing, chatting in pairs with gesture and turn-taking, sitting, eating and drinking with props in hand, using phones, taking photos of the canopy at night, kids running in the park with a parent following, someone checking tyre pressure, a family taking a selfie, people opening umbrellas in rain and hurrying in a storm.
- **LOD:** full characters within ~25 m (budget 40 animated), simplified skinned characters to ~60 m, instanced vertex-animated crowds beyond, swapped without popping.
- **Voices:** short captioned lines in Urdu and English (for example "Bhai, full tank please", "Order number 42 ready!"); no real person's voice is imitated. Procedural "walla" murmur for crowds.

**WS10.6 Acceptance — G12 and G13.** A 20-minute accelerated headless run with 0 collisions and 0 stuck vehicles or people; at least 30 complete customer journeys logged with every step; the Journey Cam follows one end to end; foot-skating measured below a threshold; no NPC walks through a car, wall or hose; C15 reviews people at 3 distances and passes them.

### WS11 — The family mini park (R14, R15, R16) — owner C9, welfare veto C1

**WS11.1 Concept.** "PSO Bagh" — a small, fantasy-style garden behind the station (about 140 × 24 m) that makes the stop worth it for families. Entered from the parking through a lantern-lit gate. Calm fantasy, not theme-park noise: a banyan with fairy lights and a treehouse, stone arches with bougainvillea, a wisteria-style tunnel (using kachnar and bougainvillea), mushroom lamps that glow softly at night, fireflies, mist at dawn, a small stone bridge, Hala-tile benches, a sundial, a kids' playground with soft flooring, a picnic lawn, a lake-side deck. Signs explain it is part of the PSO family-stop idea.

**WS11.2 Lake and water.** A small lake (about 45 × 16 m) with a custom water shader: Gerstner waves (several wavelengths, wind-driven), shoreline foam, depth colour and refraction, planar reflection on High+, caustics on the bed, interactive ripples (player, ducks, rain, drone downwash), lotus and lilies, reeds, koi under the surface, a small waterfall with spray and mist. The waves follow the global wind; a storm whips the surface.

**WS11.3 Species (R15).** Each has proportions, coat or plumage, gait, idles and an info card checked by C1.

- *Dogs (named breeds):* Golden Retriever, Siberian Husky, Pembroke Corgi, Pug, Chow Chow, Beagle, Labrador, German Shepherd; on leads with owners or in a fenced dog garden.
- *Cats:* ginger tabby, Siamese, Persian, a black cat, a calico, lounging on benches and the café terrace edge (never the forecourt).
- *Horses:* two ponies and a Marwari (inward-curving ear tips) and an Arabian (grey) for gentle rides on a short track around the lake.
- *Deer:* a small group of spotted deer (chital) with a fawn in a fenced meadow with shade trees.
- *Birds:* a walk-through aviary with birds-of-paradise (watch-only; a male performs a courtship display), rose-ringed parakeets, macaws, cockatiels, lovebirds; free birds around the park: peafowl (fan display), ducks and two swans on the lake, mynas, bulbuls, sparrows, doves, a hoopoe, the koel and cuckoo pair in the trees.
- *Others:* rabbits and guinea pigs in a petting corner, two goats, Indian palm squirrels in the trees, tortoises, koi, butterflies by day, fireflies and moths at night, bats at dusk.

**WS11.4 Behaviour and interaction (R15, R16).** Rigs: a shared procedural quadruped rig parameterised per species, IK-planted feet, gaits (walk, trot, canter, gallop) from a pure, tested gait state machine; a bird rig (hop, walk, perch, take off, flap, glide, land, preen, display). Fur: shell fur (8–16 shells near), fin silhouettes, breed coat patterns, wet-fur look and a shake-off after rain. Eyes with wet highlights and night eye-shine for cats and dogs. Per-animal behaviour FSM (pure, tested): graze/forage, wander, rest, drink at the lake, groom, play, socialise (boids for herds and flocks), alert, flee (from sprinting or the drone), approach when food is offered and trust allows, eat, sleep (day/night schedules); weather reactions (shelter in storms, shade at noon). Navigation on a habitat grid with A* and stuck detection.

- *Hand-feeding:* hold a species-appropriate food (carrot or hay for horses, rabbits and goats; seed for parrots; grain or lettuce for ducks; pellets for deer; a treat for dogs). Press E near an animal for a radial menu: Feed, Pet, Info, Ride (horses). The animal approaches by trust and eats with a mouth animation; the satiety model refuses extra food with a gentle note about overfeeding.
- *Petting:* hold the left mouse button over the animal to stroke (hand cursor, ray-cast to the body); responses by temperament (lean in, tail wag, purr, ears back if shy, walk away). Birds-of-paradise are watch-only; deer need trust first.
- *Riding:* E to mount a saddled horse or pony; rider avatar seated with reins and stirrups; W/S step the gait, A/D steer; a calm assist mode; hoofbeats by surface; dismount with E. No whip, ever.
- *Flocks in the sky (R10):* boids for pigeons, parakeets at dawn and dusk, egrets in V-formations, black kites circling on thermals; they scatter from a low drone.

**WS11.5 Acceptance — G14.** All species render without artefacts at 3 distances; the FSM covers every state in unit tests; a 10-minute run shows no stuck or escaped animal; feed, pet and ride flows work end to end (events logged); satiety refusal works; flocks are visible from ground and drone; water tests pass (bounded wave height, no seams, foam only at shores); C15 passes fur, plumage and water.

### WS12 — Audio and music (R9, R10, R11, R17) — owner C10

**WS12.1 Mixer and ambience (R9).** Buses: Master (limiter, loudness target) → Music, Ambience, Nature, Animals, Forecourt (pumps, nozzles, hoses, wash, compressors), City (traffic, horns, voices), Player, UI, Voice. Per-bus sliders in Options. HRTF spatial sources with distance models, cheap occlusion (low-pass behind walls and indoors), reverb zones (canopy, café, store, washroom tiles, AutoWash tunnel, open park), Doppler on passing vehicles. Wind: three layers (rumble, whoosh, whistle around canopy ribs and cables) driven by the shared wind field so gust swells match what the trees do. Leaves: rustle by species (neem fine, gulmohar soft, peepal flutter, palm clatter, bamboo clack). Footsteps by surface (paver, asphalt, grass, gravel, tile, wood deck, wet). Water: lake lapping, waterfall, fountain, rain on leaves, canopy, car roofs, glass and the lake; thunder by distance. Insects: cicadas by day in heat, crickets at night (chirp rate rises with temperature, labelled approximate), frogs after rain. Forecourt: pump motor hum, nozzle click and auto shut-off, the hose dragging on paving, the receipt printer, kiosk beeps, the AutoWash brushes and dryers, the air compressor, an impact wrench in AutoCare.

**WS12.2 Birds (R10).** Spatial sources attached to visible birds, beak synced. Asian koel (the rising "ko-el" in accelerating bouts), common cuckoo (the falling two-note "cu-ckoo"), common hawk-cuckoo, rose-ringed parakeet, house crow, common myna, red-vented bulbul, magpie-robin, sparrow, laughing dove, hoopoe, peafowl, spotted owlet at dusk, black kite whistle, pigeons, ducks, swans. The koel and cuckoo sing call-and-response from different trees in the morning and daytime, peak at dawn, fall silent in storms. Use CC0 recordings where licence-clean (§1, rule 2); otherwise a species-specific synth (harmonics, FM/AM, formants, pitch contours, phrase timing). C1 verifies call descriptions and frequency ranges.

**WS12.3 Animal sounds (R17).** Breed-specific: Chow Chow deep gruff bark, Husky howl and "talking", Corgi sharp bark, Pug snorts, Retriever soft woof, Beagle bay, German Shepherd alert bark; cat meow, chirp, trill and a ~25 Hz purr; horse whinny, nicker, snort, hoofbeats by surface; deer bleat and fawn mew; parrots' squawks, whistles and simple mimicry; peafowl's loud call; duck quack, swan honk, goat bleat, rabbit thump. Volume and pitch follow size and mood. Same licence rule as birds.

**WS12.4 Music (R11).** A relaxing generative score, off or on in Options → Audio and with **U**: a soft pad, a felt-piano voice, a bansuri-like flute with breath and vibrato, a tanpura-like drone, rabab-like plucks, handpan bells, optional nature textures. Modal and pentatonic sets with raga-inspired colours by time of day (never claimed as authentic raga), free tempo around 50–70 bpm feel, long sparse phrases from a seeded Markov melody, no audible loop. Moods: Calm, Café (warmer, light percussion, used inside VIBE automatically), Drive, Night. Lighter in rain, warmer at golden hour. Continues when the tab is hidden; ducks under voice lines and the presenter tour narration. A **Sound Test** in Options lets you audition every bird, animal, weather and music element with a spectrogram.

**WS12.5 Acceptance — G15.** Buses, spatialisation, occlusion and Doppler pass tests on synthetic geometry; every bird and animal recipe or recording passes a spectral sanity check and has a spectrogram in `docs/audio/`; the music engine renders 10 minutes offline without clipping (peak < −1 dBFS), DC offset or repetition; background play works with the tab hidden; licences for every recording are in LICENSES.md.

### WS13 — Player, vehicles, cameras and the drone (R18, R19) — owner C11

**WS13.1 Avatar and views (R18).** A full-body player avatar using the WS10.5 rig with idle, walk, run, crouch, turn-in-place, sit, drive and ride sets, foot IK on slopes, kerbs and steps, head look-at, waves and points, and a quick customiser at start (build, skin tone, hair, hijab or cap, outfit, name for the greeting screens). It casts a shadow and appears in reflections. Views, cycled with **V**: POV with hands; POV with full body (look down to see legs and torso; rendered in a separate pass with its own FOV); third-person behind; third-person over-shoulder (spring arm with collision, camera lag, FOV kick when running). Options: FOV 60–110, head bob, sensitivity, invert Y. WASD, mouse look, pointer lock on canvas click, Esc releases.

**WS13.2 Driving and riding.** Keep V1's arcade feel but add: car interior (dashboard with speedometer, fuel gauge that rises while fuelling, PSO air-freshener, the phone in a dash mount), a cockpit camera and a chase camera, engine on/off (required at the pump), window up/down (required for car-window service and in-lane kiosks), indicators, horn, wipers, headlights, handbrake. A motorcycle with a helmet visor you can raise (and see cleaned), lean, and a side-stand. Enter/exit with **F**. Collisions are soft: no damage, the car simply stops.

**WS13.3 Authentic drone mode (R19). Key B.** A procedural quadcopter (arms, spinning props with motor blur, gimbal camera, nav LEDs) visible in third-person drone view. Flight model (pure, tested): inertia, acceleration limits per mode (Cine, Normal, Sport), tilt into motion, wind drift from the shared field, battery drain (~15–20 min, faster in Sport and wind), a geofence around the district, a 120 m altitude limit (labelled as a game rule), automatic return-to-home with landing before the battery runs out. Gimbal pitch −90° to +20°, zoom 1×–4×, EV compensation, cinematic letterbox, sun flare. An original FPV-style HUD: battery and time left, altitude, speed, distance to home, compass, horizon, gimbal angle, signal, satellites, mode, recording timer, warnings. Capture: PNG photos and WebM video (MediaRecorder where supported). Autopilots: **Station Tour** (an authored spline over the whole site with captions per area, the backbone of the attract mode), Orbit (around the canopy, the Shaheen island or the park), Waypoints, Follow (a customer's car through its journey). Downwash bends grass and ripples water; birds scatter; the rotor sound follows throttle. Take-off and landing from a pad on the building roof.

**WS13.4 Acceptance — G16.** All views switch cleanly in walk, drive and ride (no near-plane clipping of the body, no camera inside walls); feet stay planted (measured); drone unit tests pass (limits, geofence, battery, RTH arrives with charge left); the scripted Station Tour flies the whole site without collision and produces a PNG and a WebM; HUD values match the model.

### WS14 — UI/UX (R12, R2, R11) — owner C12

**WS14.1 Fix the crowding (R12).** V1 put a brand chip and a 340-px hints panel on the left and a five-row control stack on the right, which collide on short screens. The new design:

- **Nothing permanent on the left edge** except a small, auto-hiding brand mark.
- A **compact bottom dock** (centre) with at most 8 icon buttons with labels on hover: Weather, Camera, Phone, Map, Capstone, Drone, Options, Help. Everything else lives in menus.
- A **context prompt** near the crosshair for interactions ("E — Lift nozzle"), and a small top-right status chip (time, weather icon, area name, music note when on).
- Toasts stack top-centre and never cover the crosshair or the prompt.
- **H** hides the HUD; the Exhibition modes hide it automatically.
- Responsive by construction: an automated layout gate at 1024 × 600, 1280 × 720, 1366 × 768, 1536 × 864, 1920 × 1080, 2560 × 1440 and 390 × 844 (touch), at 100 %, 125 % and 150 % scale: every control visible or reachable without zooming, nothing clipped, no two controls overlapping, nothing over the crosshair. A violation emits `layout:overflow` and fails e2e.

**WS14.2 Weather wheel (R2).** Radial wheel with all presets as icons with live preview, a time slider, auto-cycle, wind and rain sliders. Keyboard and mouse accessible.

**WS14.3 Options menu (R11). Key O, also in the Esc menu.** Tabs: Graphics (tier including an **Exhibition** preset tuned for a typical laptop, render scale, every heavy feature toggle, a diagnostics overlay with FPS, frame time, draw calls, triangles and a "Copy diagnostics" button), Weather & Time, Audio (mixer, music on/off and mood, Sound Test), Controls (remappable), Camera, Accessibility (captions, large text, colour-blind modes, reduced motion, photo-safe, Calm mode, Animal-free mode), Language (English/Urdu UI; signage stays trilingual), About (credits, licences, the capstone disclaimer).

**WS14.4 Title and loading.** A cinematic title: a slow night fly-in to the canopy with the coffers lighting up one by one, the official roundel resolving, and three choices: **Explore** (walk), **Drive** (car or motorcycle), **Exhibition** (WS15). A real progress bar for every heavy generator. No blank frames.

**WS14.5 Acceptance — G17.** The layout gate passes everywhere; the weather shortcut works from dock, wheel and keys; Options works end to end; the click-every-control test finds no dead control.

### WS15 — The Capstone Exhibition layer (R27, R28) — owner C14, fidelity veto C1

This is what wins the exhibition. It turns a beautiful simulation into a business argument.

**WS15.1 Capstone Insight cards. Key I near any feature.** A clean card with: the feature's name; the **problem** (report section and finding); the **evidence** (statistic from `capstone.json`, with N and test); the **recommendation** (5.3 a–g); **how it works here** (one line); **affordability** (Low / Medium / High capex and why, mindful of PSO's receivables position); and a "Show me" button that triggers a live demo (for example, it summons a customer whose snack is delivered to the window). Small "i" markers float over features with cards (toggle in Options).

**WS15.2 Guided Capstone Tour. Key T, or Exhibition on the title screen.** A 6–8 minute guided tour in chapters, mixing drone shots, Journey Cam and ground-level moments, with captions (and optional speech via the browser's speech synthesis where a voice is available; captions always shown). Chapters follow the report's logic:

1. *The commodity problem* — same fuel, same price, so experience and brand decide (report section 1.2).
2. *What customers told us* — a short animated survey board (sample, satisfaction 3.68, the neutral 31 %).
3. *Trust you can see* — zero-check, Quality tested today, density check (H1).
4. *Bring the store to the car* — in-car ordering and car-window delivery (H6, 43 %, 37 %).
5. *A reason to choose PSO oil* — QR bundle and on-the-spot oil change (57 %, Rec. b and g).
6. *Clean, every time* — washroom standard and live log (46 %, Rec. d).
7. *Heard within 24 hours* — complaint ticket (SQ2 3.00, Rec. e).
8. *Shaheen* — women's island (61 % female).
9. *Riders first* — motorcycle lane and helmet care (25 % motorcycles).
10. *The EV future* — EV hub, lounge and coffee (EV1 2.76, Rec. f).
11. *Safe by design* — static pad, hazardous zones, tanker decanting (WS16).
12. *Water and sun* — rainwater, wash recycling, solar (SIMULATED savings).
13. *A stop for the family* — PSO Bagh.
14. *Close* — the recommendations list, Group 7A credits, supervisor and client acknowledgement as in the report.

The presenter can pause, skip (← →) or jump to a chapter (number keys in tour mode).

**WS15.3 Live KPI board. Key K.** A tasteful overlay (and a big screen in the back office) with SIMULATED live metrics from the journey and order models: vehicles per hour, median forecourt dwell (target ~200 s), queue length per island, orders per hour by channel, store and café attach rate, car-window deliveries, Fast Lane share, Shaheen and EV utilisation, washroom rating, open complaints and median response time, wash water reused, solar kWh. Each tile states its assumptions on hover. A "What-if" panel lets the presenter turn features off and on (car-window delivery, QR offers, Fast Lane) and watch the simulated metrics respond, with a clear label that it demonstrates the mechanism, not a forecast.

**WS15.4 Baseline vs PSO Standard. Key X.** A respectful toggle that swaps the site to a "typical dealer-run station today" (image 7's canopy language, a plain store, no kiosks, a basic washroom sign, an empty notice board, ordinary lighting) and back to the flagship, with a wipe transition, to show the standardisation argument of report section 1.8.2 without mocking anyone. The Insight card explains the dealer-network reason.

**WS15.5 Attract mode.** After 90 s of no input, the game starts a silent loop: Station Tour drone shots across weather and time (golden hour → evening → night → rain → morning), captions with the headline findings, the logos, and "Press any key to explore". Any input returns to where the player was.

**WS15.6 Companion phone (Should).** `npm run exhibit` starts a tiny local server (`tools/exhibit-server.mjs`) that serves the game and a mobile web page on the laptop's LAN, and shows a QR code in game. A judge scans it with a real phone, gets the PSO app mock (WS8.4) in their browser, orders a chai, and watches the runner deliver it to a car in the simulation, live (WebSocket). If the server isn't running, the QR panel simply doesn't appear. Document setup in `docs/PRESENTER_GUIDE.md` (including what to do if the venue Wi-Fi blocks device-to-device traffic: use the laptop's hotspot).

**WS15.7 Acceptance — G18 and G19.** Every number in tour, cards, screens and KPIs traces to `capstone.json` or is tagged SIMULATED (an automated scan of all UI strings and screen playlists); C1 signs `docs/CAPSTONE_TRACE.md`; the full tour runs start to finish headless with screenshots of every chapter; attract mode starts and exits cleanly; the toggle and KPI board work.

### WS16 — Safety and HSE showcase (R23, R5) — owner C4 with C1

- **Safety X-ray view. Key Z.** Overlays the hazardous zones as translucent volumes, the underground tanks and pipework, vents, drains to the interceptor, earthing paths, fire equipment with coverage radii, emergency exits, the muster point, tree distances to hazards. Labels in English and Urdu.
- **Tanker decanting.** On a schedule (and on demand from the Insight card), a PSO tanker arrives through the IN gate, parks in the bay, and the crew performs the procedure: cones and a barrier around the bay, wheel chocks, engine off, the earthing reel clamped before anything else, the extinguisher placed, dip readings, hoses connected to the colour-coded fill points, unloading with the duty officer watching, disconnect, dip again, paperwork on a clipboard, leave via OUT. Customers are kept away from the bay meanwhile.
- **Safety drill. Key Y (Exhibition and Options).** A scripted, non-graphic drill: a small simulated fuel spill at an island → the attendant hits the emergency stop (all pumps stop, displays show "STOP"), the alarm sounds at a safe level, staff use the spill kit and stand by with extinguishers, customers are guided to the muster point, the supervisor calls in, all-clear. No fire is shown burning anyone; the point is prevention and procedure. Respects photo-safe and Calm modes.
- **Signage everywhere** per §3.4, trilingual, legible, lit at night.
- **Acceptance — G20:** X-ray matches the hazard data; decanting runs in the right order (log check: earthing first, disconnect last); the drill completes and resets; a scene audit confirms every required safety item exists in the specified places.

## §6 Controls (resolve in `docs/CONTROLS.md` with a duplicate-key unit test)

Walk/look: WASD, mouse, Shift run, C crouch, Space jump. E interact, hold left mouse to pet/stroke, F enter or exit vehicle, V camera view, B drone, P phone, G weather wheel, [ and ] previous/next weather, O options, M map, U music, H hide HUD, I Insight card, T Capstone Tour, K KPI board, X Baseline vs Standard, Z Safety X-ray, Y safety drill, J Journey Cam, F1 help, Esc menu and release pointer. In vehicles: W/S throttle and brake, A/D steer, comma and period for indicators, L lights, R wipers, N engine, Space handbrake, H horn (HUD hide moves to Ctrl+H while driving). C12 may change bindings to remove conflicts and must document why. Touch controls for tablets.

## §7 Performance, streaming and stability

- **Budgets per tier** (Low / Medium / High / Ultra): triangles ≤ 1 M / 2.5 M / 4.5 M / 7 M; draw calls ≤ 500 / 900 / 1,300 / 1,800 via instancing, merging, batching and texture atlases; documented texture and render-target memory; heap growth < 10 % over a 15-minute soak; build size per §1, rule 1. **Exhibition preset** targets a mid-range laptop with integrated graphics at 1080p at a steady 30 fps or better, with render scale and feature toggles chosen to hold that.
- **Streaming.** The forecourt, buildings, interiors, park and district are separate areas: build in time-sliced chunks at boot with a real progress bar; simulate traffic, people, animals and grass near the player only; interiors render only when visible (portals or simple room culling); dispose far content; pool instances; cap shadow-casting lights; screens and CCTV render at low Hz.
- **No long tasks.** No task over 50 ms after the first frame (long-task observer in e2e).
- **GPU safety.** Detect WebGL2 and extensions; fall back gracefully (half-float → byte, volumetric → 2D clouds, fur shells → cards, planar reflection → SSR → cubemap) and log fallbacks in the diagnostics overlay. Handle context loss and restore.
- **Crash discipline.** A memory watchdog, last-console-lines capture on crash, and a soak with all systems active and the weather cycling.
- **Honesty about frame rate.** The test machine is likely CPU-rendered (SwiftShader). You cannot claim real-GPU frame rates. Build a performance proxy (draw calls, triangles, shader cost, relative frame time at fixed low resolution) with regression thresholds, and report real-GPU fps as **unverified** until the user runs Options → Graphics → "Copy diagnostics" on the exhibition laptop.

## §8 Testing and verification

- **Unit (`npm test`):** solar, lunar, sidereal, weather interpolation, wind, IDM, queue, journey FSM, dispensing meter and rounding, receipt formatting, order pipeline, loyalty, recognition rules and privacy (no opted-out greeting leaks a name), water balance, charging curve, animal FSM, satiety and trust, gait machine, drone model, music theory, key-map duplicates, planting-rule checks against hazard volumes, capstone.json integrity (every value has a section and matches the extracted docx text), and a licence linter (no unlicensed asset, no competitor brand string, no real plate pattern).
- **E2E (`npm run e2e`):** boot with 0 console errors; every weather preset with screenshots and luminance/particle checks; layout gate; a full player journey by car (enter → greeting → queue → fuel with zero-check → in-car kiosk order → QR offer → pay → window delivery → wash → exit → farewell); a motorcycle journey with helmet care; a Shaheen charging session; the café and store interactions; washroom feedback dispatching the cleaner; a complaint resolved inside the clock; the Fuelink screens; park feed, pet and ride; drone tour with PNG and WebM; every camera view; music on/off; the full Capstone Tour; attract mode; X-ray, decanting and drill; the long-task log clean.
- **Visual review:** C13 renders contact sheets; C15 views them with the image reader and scores them against §2 and the reference images. Fix and re-shoot until every area passes.
- **Honest reporting:** `docs/TEST_REPORT.md` says what was measured, on what hardware, what remains unverified (real-GPU fps; how the sounds sound to a human ear), and every known limit.

## §9 The loop and order of work

READ PROGRESS → PLAN → BUILD → VERIFY (`npm test && npm run build && npm run e2e`) → CRITIQUE (C15 and C1) → FIX → COMMIT → UPDATE PROGRESS. Commit after every milestone.

| Milestone | Content | Priority |
|---|---|---|
| M0 | Step 0: repo, baseline, V1 audit, art bible, master plan, requirements trace, capstone.json, architecture, key map | Must |
| M1 | Engine core: renderer, PBR material library with wetness hook, post-FX, quality tiers and Exhibition preset, diagnostics overlay, new UI shell and layout gate (R12 fixed first) | Must |
| M2 | Atmosphere and weather: sky, clouds, sun, moon, stars, all presets, wheel and shortcuts, wind field, rain, lightning (WS1, WS14.2) | Must |
| M3 | Site and forecourt hero: master plan, HSE pack, dendriform canopy, islands, dispensers, nozzle, meter, receipt, static pad, helmet care, density check, site lighting, gates (WS3, WS4 structures, §3) | Must |
| M4 | Flora and landscape with HSE planting rules, grass (WS2) | Must |
| M5 | Buildings and interiors: Shop Stop, VIBE, washrooms, musalla, AutoWash, AutoCare, rainwater corner (WS5) | Must |
| M6 | Digital: order pipeline, kiosks, in-lane ordering, phone and apps, Fuelink mock, QR offers, recognition screens, LED screen network (WS4, WS8, WS9) | Must |
| M7 | People, traffic, district, customer journey, tanker decanting (WS10, WS16 decanting) | Must |
| M8 | Shaheen and EV hub (WS6, WS7) | Must |
| M9 | Audio and music (WS12) | Must |
| M10 | Player avatar, views, vehicles, drone (WS13) | Must |
| M11 | Capstone Exhibition layer, safety showcase, companion phone (WS15, WS16) | Must (companion phone: Should) |
| M12 | PSO Bagh park, lake, fauna (WS11); then Art Director passes, polish, performance proxy, soak, final report | Must |

If time or usage runs short, ship in this order and say clearly in the report what remains. Never leave a half-built feature visible: hide it behind a flag and list it. The order puts the forecourt, ordering and capstone story ahead of the park, because they carry the exhibition argument.

## §10 Deliverables

- `dist/PSO_Future_Forecourt_V2.html` (full) and `dist/PSO_Future_Forecourt_V2_Lite.html`.
- `tools/exhibit-server.mjs` and `npm run exhibit`.
- Docs: `REQUIREMENTS_TRACE.md`, `BASELINE.md`, `V1_AUDIT.md`, `ART_BIBLE.md`, `ART_REVIEW.md`, `SITE_MASTER_PLAN.md`, `HSE_COMPLIANCE_PACK.md` (with exported drawings), `CAPSTONE_TRACE.md`, `SIM_MODELS.md`, `WEATHER_SYSTEM.md`, `FLORA.md`, `FAUNA.md`, `TRAFFIC_AND_PEOPLE.md`, `ORDERING_AND_APP.md`, `SCREENS.md`, `AUDIO_DESIGN.md`, `DRONE_MANUAL.md`, `CONTROLS.md`, `PRESENTER_GUIDE.md` (a 3-minute and an 8-minute demo script, what to click for each judge question, troubleshooting), `ETHICS_PRIVACY.md`, `LICENSES.md`, `TEST_REPORT.md`, `README.md`.
- `docs/screenshots/` contact sheets and 12 hero stills at 4K suitable for the exhibition poster; `docs/video/` a 60–90 s trailer captured with the drone and Journey Cam (WebM).
- A final honest summary: what passed, what is unverified, what remains, and what to check on the real exhibition laptop (frame rate, audio by ear, projector colours).

## §11 Acceptance gates

| Gate | Pass condition |
|---|---|
| G1 Build and boot | Both builds produce one HTML each within size limits; run from `file://` offline; 0 console errors; title to interactive ≤ 8 s on the test machine at Exhibition preset (proxy) with a real progress bar |
| G2 Weather and sky | WS1.6 |
| G3 Flora | WS2.3 |
| G4 Site and HSE | Master plan and left-hand-traffic flow documented; HSE pack exists with sources; hazard volumes in place; every planting and setback rule passes its test; C1 signs off |
| G5 Forecourt hero | WS3.8 |
| G6 Entry/exit recognition | WS4.5 |
| G7 Interiors | WS5.7 (café, store, washrooms, musalla) |
| G8 Wash, care and water | WS5.7 (AutoWash, AutoCare, rainwater corner) |
| G9 Shaheen and EV | WS6 and WS7 flows work; lounge and hub pass C15 |
| G10 Ordering and app | WS8.6 |
| G11 Screens | WS9 |
| G12 Customer journey | ≥ 30 complete NPC journeys and the full player journey by car and by motorcycle, logged step by step |
| G13 People and traffic | WS10.6 |
| G14 Park and fauna | WS11.5 |
| G15 Audio and music | WS12.5 |
| G16 Cameras, vehicles, drone | WS13.4 |
| G17 UI layout | WS14.5 |
| G18 Capstone fidelity | Every displayed figure traced or tagged SIMULATED; C1 signs `CAPSTONE_TRACE.md` |
| G19 Exhibition | Tour, Insight cards, KPI board, Baseline toggle and attract mode all work; the presenter guide is tested by following it |
| G20 Safety showcase | WS16 |
| G21 Performance and stability | §7 budgets met; no long task > 50 ms after boot; 15-minute soak < 10 % heap growth; watchdog clean; context-loss recovery works; real-GPU fps reported as unverified |
| G22 Ethics, privacy, welfare, access | Privacy rules for recognition hold; welfare rules hold; no religious audio; no competitor or invented-as-real brands; accessibility options work; disclaimer present |
| G23 Visual quality | C15 scores every area ≥ 8 average and no category below 6, including the night forecourt against image 4 |
| G24 Docs | All §10 deliverables exist and are accurate |

END PROMPT

---

## Notes for you (not part of the prompt)

- **Order of value.** M1–M3 give you the new look (sky, weather, the tree canopy at night) and fix the crowded UI first. M6 and M11 are what make judges understand your capstone, so even if the park arrives last, you can present after M11.
- **Cost and limits.** This is a very large job, bigger than the ZEHN V2 run. The prompt commits per milestone and resumes stalled agents rather than restarting. Expect several sessions.
- **About the HSE link.** hse.org.pk is a Pakistani HSE consultancy (Patriots of Safety) that lists the safety laws; it does not approve petrol stations. In Pakistan the approval chain runs through the Department of Explosives (Petroleum Rules 1937 / Pakistan Oil Rules 2016), OGRA's retail-outlet technical standards, the provincial EPA NOC, building control and Civil Defence / Rescue 1122. The prompt tells the swarm to research these and produce a mock compliance pack, clearly labelled as a student concept.
- **Fuelink.** The real Fuelink is a fuel-management tool (web dashboard plus app) for fleet, corporate and DIGICASH cards. The prompt has the in-game phone mirror its real features with simulated data, and it labels every screen as a concept mock-up.
- **Logos.** The prompt uses your official PSO, Shop Stop and VIBE logos as you asked, with a disclaimer that this is a student concept, not an official PSO product. Since PSO is your client, it is worth confirming with Mr. Tahir Nawaz that they are happy for the logos to be shown publicly at the exhibition.
- **What tests cannot tell you.** Real frame rate on the exhibition laptop, and how the sounds sound. Run Options → Graphics → Copy diagnostics on that laptop and paste the result back to the swarm, and use the Sound Test to give feedback by ear.
- **At the exhibition.** Use the Exhibition preset, plug in headphones or a small speaker, start attract mode before judges arrive, and keep `docs/PRESENTER_GUIDE.md` open on your phone.


