# Art bible: PSO Future Forecourt V2, Hyderabad Flagship

This is the visual contract every area agent built to. Values in this file are the ones in the code; the source file is named next to each table.

## 1. Palette

**Brand colours** (`BRAND` in `src/engine/materials.js`). V1's constants are kept exactly.

| Token | Hex | Use |
|---|---|---|
| psoBlue | `#12509E` | Canopy fascia band, MPD skirts, uniforms, UI accents |
| psoGreen | `#00A65A` | Fascia top band, Premier grade, "go" states, the EV hub |
| psoYellow | `#FFD520` | Diesel grade, hazard and safety accents, price digits |
| psoWhite | `#FFFFFF` | Fascia ground, roundel |
| shopStopGreen / shopStopYellow | `#00A651` / `#F5E400` | Shop Stop only |
| vibeBlack | `#0E0E10` | VIBE Café only |
| shaheenPink | `#F0538A` | PSO Shaheen (women's island) only: fenders, fascia, uniforms |
| navy | `#1B2A44` | Panels, UI glass |
| autocareOrange | `#F26522` | AutoCare only |
| hiVis | `#CFFF3D` | Attendant vests |
| ledGreen | `#22E06B` | Lane dots and LED accents |

**Grade colours.** These match the nozzle, fender, fill point and receipt:

- Premier: green.
- Hi-Octane: blue.
- Diesel: yellow.
- Shaheen pumps: pink fenders on the same grade nozzles.

**Rule.** Brand colours appear only on branded surfaces. The ground, columns and the district stay in neutral concrete, steel, plaster and brick, so the brand reads.

## 2. Materials

The shared library is `materials()` in `src/engine/materials.js`. Every agent uses it, which keeps the look consistent and lets static batching merge by material.

| Family | Entries | Notes |
|---|---|---|
| Ground | asphalt, pavers, concrete, kerb, lawnSoil, soil, flagstone, hala | Procedural canvas textures (`src/engine/textures.js`), roughness 1; `wet` uniform for rain darkening and puddles |
| Metal | steel (brushed), gunmetal, chrome, gold | Metalness 1. Chrome and gold are used only on Sindhi-inspired fender trims. |
| Brand paint | psoBlue, psoGreen, shaheenPink, red | Physical material with clearcoat 0.5–0.6: the "new canopy" lacquer from the reference images |
| Neutral | white, whiteMatte, darkPanel, black, rubber, hose, plaster, brick, wood, tile | |
| Glass | glass (opacity 0.22), glassDark (0.55), frosted (0.85) | No transmission pass, so it stays cheap; env-map intensity 1.4–1.6 so the glazing reads |
| Emissive | `emissive(color, intensity)`, `basicEmissive` | LEDs, signs and screens. Night gain comes from the weather `night` factor. |

**Rules.**

- No pure-black albedo. "Black" is `#0E0E10` at roughness 0.55.
- Roughness is at least 0.08 everywhere.
- Emissive intensities are tuned against the bloom threshold, which is 2.2/exposure (`src/engine/post.js`). Only LEDs and signs exceed it; nothing else should bloom.

## 3. Scale ladder

Real dimensions in metres. Rows marked ✓ were read from the code (`src/site/plan.js`, `src/player/player.js`). The other rows are design targets the agents were briefed with and have not been measured one by one.

| Item | Size |
|---|---|
| Person | 1.55–1.85 m tall (target); walk-mode eye height 1.62 m ✓ |
| Motorcycle (CD-70 class) | 1.9 × 0.7 × 1.05 m |
| Car (Corolla class) | 4.6 × 1.78 × 1.46 m |
| Tanker | about 11 m |
| MPD (dispenser) | about 2.4 m tall; display at 1.5 m |
| Island kerb | 150 mm high |
| Canopy soffit height | main 6.4 m ✓, motorcycle 5.0 m ✓, Shaheen 5.4 m ✓; IN-gantry height bar 4.5 m ✓ |
| Static-discharge pad pole | about 1.1 m |
| Fire extinguisher | about 0.6 m, mounted at 1.0 m |
| Trees | Neem 8–12 m, gulmohar 6–9 m, date palm 8–14 m, amaltas 6–8 m |
| District blocks | 3–6 storeys at 3.2 m a floor |

## 4. Lighting moods

There are 13 presets (`PRESETS` in `src/sim/weathermodel.js`). The sun and moon are computed for Hyderabad (25.39 N, 68.37 E, UTC+5).

| Mood | Presets | Key light | Character |
|---|---|---|---|
| Warm low sun | Golden Hour, Evening, Dawn | Sun at −4.5° to 6.5° elevation, warm Kelvin ramp | Long shadows; haze 1.2–1.3; canopy LEDs start to read |
| Day | Morning, Sunlight, Clear Noon | High sun; noon about 78° in summer | Crisp, neutral; the soffit lattice glows faintly |
| Night | Night | Moon (real phase), street lamps, canopy area light, LEDs | The canopy is the brightest object; the lake reflects it; no surface except emitters exceeds bloom |
| Wet | Rainy, Monsoon Downpour, Stormy | Overcast fill; lightning flashes rate-limited (photosensitivity) | Ground darkens and puddles form; spray from wheels |
| Particulate | Windy, Dust Haze, Misty Winter Morning | Sun diffused by haze 1.6–3.6 | Foliage sway follows the Beaufort number; dust tints the far district |

**Exposure.**

- ACES tone mapping. Exposure is driven per preset by `weather.js`.
- Bloom strength is 0.22 + 0.38 × night, threshold 2.2/exposure. Daytime never blooms; night LEDs do.
- The e2e `presets` step measures luminance for every preset and fails a preset that is crushed or blown out.

## 5. Signage typography

The fonts are embedded under the OFL in `src/ui/fonts.js`:

- English: **Inter**.
- Urdu: **Noto Nastaliq Urdu**.
- Sindhi: **Noto Naskh Arabic**. Sindhi is traditionally typeset in Naskh, not Nastaliq.

**Order.** Signs stack English, then Urdu, then Sindhi (`triSign` in `src/world/buildings/common.js`, with equivalents in `src/world/shaheen/signs.js` and `src/world/park/structures.js`).

**Weight and size.**

- The English title is bold and the largest.
- The Urdu and Sindhi lines are each about 80 % of the English cap height, since Nastaliq needs the extra line height.
- Safety signs follow ISO 7010 shape and colour:
  - Prohibition: red circle with a bar.
  - Mandatory: blue disc.
  - Safe condition: green rectangle.
  - Fire equipment: red square.

**Numbers.** Prices and readouts use a seven-segment display (`sevenSeg` in `src/world/forecourt/islands.js`). Anything simulated is labelled **SIMULATED** on the screen.

**Logos.** PSO, Shop Stop and VIBE are drawn as canvas paths or use team-supplied artwork (see `docs/LICENSES.md`). They are never stretched, recoloured or placed on clashing brand colours.

## 6. Naming

| What | Convention | Example |
|---|---|---|
| Scene top-level groups | kebab-case area name | `forecourt`, `buildings`, `park-fauna`, `evhub` |
| Screens (canvas textures) | `screen:<id>` mesh, `<area>-<n>` id | `mpd7-N`, `gate-in`, `pylon-price` |
| Interiors | `<building>-interior` group | `shopstop-interior`, `vibe-interior`. The draw-call budget culls these by distance (`src/engine/budget.js`). |
| Materials | library key | `psoBlue`, `glassDark` |
| Bus events | `noun:verb` | `pump:lift`, `receipt:print`, `tanker:decant` |
| Actions | camelCase verb or noun | `act('decant')`, `act('xrayOn')` |
| Seeded RNG streams | area name | `ctx.rng('screens')` |
| Opt-outs | `userData` flags | `noCull`, `keepShadow` |
