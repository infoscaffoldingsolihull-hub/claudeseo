# Simulation models and their assumptions

Every number these models produce is **SIMULATED** and labelled so in the UI. Survey statistics are never produced
by a model; they come only from `src/data/capstone.json`. All models are pure modules in `src/sim/` with tests.

| Model | File | Key assumptions | Test |
|---|---|---|---|
| Dispensing meter + transaction FSM | `dispense.js` | Car nozzle 38 L/min, motorcycle 22 L/min; flow tapers over the last 0.3 L; zero shown ≥ 2 s; auto shut-off at tank full; money rounded to the paisa | `dispense.test.js` |
| Receipt + receipt check | `receipt.js` | FBR-style invoice number prefixed `SIM-`; check tolerance 0.5 paisa per field | `dispense.test.js` |
| Prices, density, points | `fuel.js`, `data/prices.json` | Prices illustrative, not today's OGRA notification; density bands 720–775 (petrol), 820–870 (diesel) kg/m³ at 15 °C; thermal correction 0.95 / 0.7 kg/m³ per °C; 1 Fuelink point per PKR 100 | `fuel.test.js` |
| KPI board + What-if | `kpi.js` | 60 veh/h; fuel-only median dwell 200 s (report §1.2); base attach 20 %; car-window delivery converts 25 % of the 37 % who stay in the car; Fast Lane 22 % share saves 45 s; QR offers +6 points bundle uptake. Demonstrates mechanisms, not a forecast | `kpi.test.js` |
| Orders pipeline | `orders.js` | Prep times per item from `menu.js` | `orders.test.js`, `menu.test.js` |
| Recognition, loyalty, complaints, Fuelink | `recognition.js`, `loyalty.js`, `complaints.js`, `fuelink.js` | Opt-in only; invented `Q`-prefix plates; 24 h published complaint clock | respective tests |
| EV charging | `charging.js` | Fast to 80 % then taper; illustrative tariffs; ×10 time | `charging.test.js` |
| Wash, water, care | `wash.js`, `water.js`, `care.js` | 80 % wash-water reuse; rainwater from weather rain | `docs/SIM_MODELS_WATER.md` |
| Sun, moon, stars | `solar.js`, `lunar.js` | NOAA solar position; Meeus-style lunar position and phase; Hyderabad 25.39 N 68.37 E | `sky.test.js` |
| Weather presets and blending | `weathermodel.js`, `wind.js` | 13 presets on 26 April (DEFAULT_DOY 116); Beaufort table; thunder delay = distance / 343 m/s | `sky.test.js` |
| Flora placement | `floraRules.js`, `floraGen.js` | §3.4 exclusion distances | `planting.test.js`, `flora.test.js` |
| Animals, gait, flocks, lake waves | `animal.js`, `gait.js`, `boids.js`, `waves.js` | Welfare rules (§1.7) | respective tests |
| Vehicles, drone | `vehicle.js`, `drone.js` | Drone 15–20 min battery, 120 m altitude cap (game rule), geofence | `vehicle.test.js`, `drone.test.js` |
| Sound recipes, music | `soundrecipes.js`, `music.js` | Synthesis only; raga-inspired pitch sets labelled not authentic | `soundrecipes.test.js`, `music.test.js` |
