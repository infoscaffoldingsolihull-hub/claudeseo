# Re-layout + realism brief (round 2), read with reference/AGENT_BRIEF.md

## What the client asked for (verbatim intent)
1. **Realistic plot size under Pakistani standards.** The client chose **20 kanals**. The site is now
   **116 × 88 m = 10,208 m² = 20.2 kanal (2.52 acres)**, down from 170 × 130 m (44 kanal). Every feature stays, at
   realistic sizes. The park and lake become a small **family garden with a pond** (112 × 12 m strip, pond 18 × 7 m).
2. **Graphics and realism comparable to the ZEHN simulator** at
   `/root/.claude/uploads/2839ad5d-b922-5a1b-a63c-869354ab1693/6bf5ef02-ZEHN_Psychology_Lab_Simulator_6.html` (read
   parts with offset/limit, or grep it; do not copy it into the repo). Its strengths:
   - crisp, high-contrast sun shadows; clean saturated sky; no milky haze;
   - detailed ground textures (terrazzo flecks, brick, tiles) with normal + roughness maps derived from one
     height field (Sobel);
   - fine props everywhere; SSR-like gloss on polished floors.
   See its `src/engine/textures.js`, `materials.js`, `src/world/roads.js`, `src/world/district.js` and
   `src/world/campus.js` for technique (do not copy its content or theme).
3. **Surrounding buildings and lighting look off.** The client wants a believable Hyderabad context (see below).
4. **Clear roads and street lights.** Roads need crisp markings, kerbs, footpaths and real street-light poles that
   light the road at night.
5. **Surface detail.** Roads, island concrete, bricks, pillars, tiles and marble need visible detail at eye level.
6. **3D dimensional signage.** AUTOCARE, VIBE CAFÉ and SHOP STOP logos as hologram-like 3D dimensional lettering
   (extruded letters, emissive faces, subtle holographic shimmer).
7. **Canopy look** = `reference/look/04_client_canopy_led_reference.jpg` (and `01_…webp`). White tapered coffers,
   each framed by a PSO blue / green / yellow LED ring with a white LED bar; dark dendriform tree columns;
   **solar panels on the roof; a green LED strip along the top border.** The orchestrator owns
   `src/world/forecourt/canopy.js` (`buildCanopy`) and will upgrade it. Any canopy that should share this look
   (the EV canopy) must call `buildCanopy`.
8. Faster, error-free loading; better ambience sound.

## The rule for this round
`src/site/plan.js` has already been rewritten. It is the single source of truth, and only the orchestrator edits
it; ask in your report if you need a change.
- Read `SITE`, `PLOT`, `ROAD`, `GATES`, `LANES`, `ZONES`, `ISLANDS`, `DISPENSERS`, `POINTS`, `ROUTES`, `TANKS`,
  `FILL_POINTS`, `VENTS`, `PYLON`, `DRIVE_THRU` and the rest from there.
- **Every position in your modules must be derived from plan.js** (a zone's x0/x1/z0/z1, centre or size), never
  an absolute literal for the old 170 × 130 m site.
  - Interior offsets *relative to a zone* are fine.
  - Your content must fit inside its zone and must not intrude on another zone or on a route in `ROUTES`.
- The old plan is at `/tmp/claude-0/s/288253059001/scratchpad/plan.old.js` for reference (old → new mapping).
- Shrink content to fit, keeping it believable:
  - Fewer bays or fewer shelves are fine.
  - Nothing may be scaled non-uniformly; people and cars stay real-size.
- Keep all features, events and service APIs working (other modules and the e2e suite rely on them).
- Tests: `npm test` must pass, including your area's tests (update fixtures that encode old coordinates).
- Build to your own folder so you don't overwrite others: `OUTDIR=dist-<you> npm run build`, then
  `node tools/shots.mjs --file dist-<you>/PSO_Future_Forecourt_V2.html --q low --w 960 --h 540 --out out/<you> <shots>.json`.
  Look at the images. ≤ 6 shots per run, one run at a time.
- Do NOT git commit/push. Only edit files you own. Report: files changed, what you verified (with the shot
  paths), and any requests for files you don't own.

## New layout (north = −z = the road)

| Zone | Rect (x0..x1, z0..z1) |
|---|---|
| Plot | −58..58, −44..44 |
| Frontage lane (westbound) | z ≈ −40.5; IN gate x 42..52, OUT gate x −52..−42; pylon (55, −41) |
| Main canopy (4 islands at z −32, −25, −18, −11; islands x −7..7) | −20..20, −36..−7 |
| Motorcycle canopy | −38..−27, −24..−10 |
| Shaheen (canopy 27..40, −34..−24; lounge 40..47, −23..−15) | 25..47, −36..−14 |
| EV hub (lounge 49..57, 4..12) | 30..58, −12..13 |
| Building (Shop Stop −32..−8; VIBE −8..12; washrooms 12..24 × 2..9.5; musalla 12..24 × 9.5..15) | −32..24, 2..15 |
| Drive-thru window | (24.5, 12) |
| AutoCare | −57..−36, 0..15 |
| AutoWash (tunnel along z, entry from the south) | −57..−46, −34..−4 |
| Rainwater corner | −45..−40, −34..−26 |
| Tank farm (underground) | −16..0, −5.5..0.5 |
| Tanker bay | −30..−10, −6.5..−0.5 |
| Parking | −50..40, 19..30 (parking lane z 17.5) |
| Park wall | z 31 (gate at x 0) |
| Family garden | −56..56, 32..44; pond centre (18, 38), rx 9, rz 3.6 |

The road is outside the plot: footpath z −47..−44, westbound carriageway −57.5..−47, median, eastbound −70.5..−60,
far footpath −74..−70.5. The district (other plots, shops, flats) surrounds the site beyond the plot edges and
across the road.
