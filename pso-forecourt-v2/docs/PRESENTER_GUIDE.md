# Presenter guide (exhibition day)

## Before judges arrive (10 minutes)
1. Laptop on mains power, Chrome or Edge, headphones or a small speaker.
2. Open `dist/PSO_Future_Forecourt_V2.html` (or the Lite file on a weak laptop). On the title screen choose **Exhibition**.
3. Options → Graphics → **Exhibition** tier (the default on most laptops). F3 shows frame rate; if it stays under 30, pick Medium.
4. Click into the view once (browsers need one click before sound can start).
5. Press Esc → Capstone exhibition → **Start attract mode**. It loops drone shots across weather with the headline findings
   until someone presses a key. It also starts by itself after 90 s without input.

## Optional: companion phone
In a terminal in the project folder run:
```bash
npm run exhibit
```
Open the address it prints on the laptop. A QR code appears on the screen wall; a judge scans it, orders a chai on their own
phone and watches the runner deliver it to a car. If the venue Wi-Fi blocks phone-to-laptop traffic, turn on the laptop's
hotspot and connect the phone to it. If the server is not running, the QR simply does not appear.

## The 7-minute talk (Guided Tour, key T)
The tour runs 14 chapters of ~28 s with captions (and a browser voice if available). ← → skip, Space pause, number keys jump,
T or Esc stops.

| # | Chapter | What to say / point at |
|---|---|---|
| 1 | The commodity problem | same fuel, same price: experience decides (§1.2, the 200 seconds) |
| 2 | What customers told us | N = 100; satisfaction 3.68; the neutral 31 % |
| 3 | Trust you can see | zero-check, Quality panel, density check (H1, β 0.442) |
| 4 | Bring the store to the car | 43 % rarely visit; 37 % stay in the car; H6 β 0.353 |
| 5 | A reason to choose PSO oil | 57 % buy other oil; QR bundle (Rec. b, g) |
| 6 | Clean, every time | washrooms 46 % (Rec. d) |
| 7 | Heard within a published time | SQ2 3.00; 24-hour clock (Rec. e) |
| 8 | PSO Shaheen | 61 % female |
| 9 | Riders first | 25 % motorcycles; helmet care |
| 10 | The EV future | EV1 2.76; lounge 30 %, coffee 28 % (Rec. f) |
| 11 | Safe by design | X-ray of zones, tanks, escape route |
| 12 | Water and sun | rainwater, recycling, solar (SIMULATED) |
| 13 | A stop for the family | PSO Bagh family garden and pond |
| 14 | Recommendations | Rec. a–g, team, supervisor, client |

**The site.** The flagship sits on a realistic **20-kanal plot: 116 × 88 m = 10,208 m² ≈ 20.2 kanal (2.52 acres)**, the
size of a major-road flagship in Sindh/Punjab practice. The site map (M) prints this under the plan. Every chapter camera
is derived from the plan (`CAMS` in `src/exhibit/index.js`), so the tour frames its subject on this layout.

## Live demos judges like
- **Fuel a car**: walk to an island, or press I near the canopy → Trust card → *Show me*. Watch static pad → zero-check → receipt check.
- **Density check**: E at an island plaque.
- **KPI board (K)** → What-if: untick *Fast Lane* and watch dwell rise; untick *Car-window delivery* and attach rate falls.
  Say clearly: "this shows the mechanism, not a forecast".
- **Baseline vs Standard (X)**: a typical dealer-run station today vs the PSO Standard — the dealer-network argument (§1.7, 1.8.2).
- **Safety**: Z X-ray, Y drill (40 s), decanting from the tanker Insight card.
- **Weather**: G wheel or [ ] keys; Night shows the LED canopy (the image-4 look).

## If something goes wrong
- Black screen or very low frame rate: reload, choose Lite or Low tier.
- No sound: click once inside the view; check Options → Audio → Master.
- Stuck camera after a tour: press Esc twice.
- F3 → *Copy diagnostics* captures details for the team.

## Honest answers to likely questions
- *Are the prices real?* No — illustrative, labelled; OGRA sets prices fortnightly.
- *Is the KPI board a forecast?* No — a simulation of mechanisms with stated assumptions (`docs/SIM_MODELS.md`).
- *Is this a PSO product?* No — a student concept by Group 7A for PSO (disclaimer on screen).
