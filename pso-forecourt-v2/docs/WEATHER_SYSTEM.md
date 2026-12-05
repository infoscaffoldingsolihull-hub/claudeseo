# Weather, sky and time

**Presets (13):** Golden Hour (default), Morning, Dawn, Sunlight, Evening, Night, Windy, Rainy, Stormy, Monsoon Downpour,
Dust Haze, Misty Winter Morning, Clear Noon (`src/sim/weathermodel.js`). Hours are stored as sun elevations where that
matters (golden hour = low sun on the evening side) and solved for the date by bisection, so the light is right on any day.
Change with the **G** wheel, **[ ]**, the dock, or Options → Weather & Time (time slider, auto cycle, rain and wind overrides).
Transitions blend every condition over 6–10 s; the clock always moves forward.

**Sky:** a precomputed atmosphere LUT (Rayleigh, Mie, ozone) recomputed only when the sun moves; a half-resolution sky and
cloud pass (volumetric clouds on Exhibition+, 2D layers on Low/Medium); stars and the Milky Way rotated by local sidereal
time at 25.39° N; the moon at its real position and phase (26 April 2026: waxing gibbous, high in the evening); a cloud-shadow
map sampled by every material; a throttled PMREM environment map for reflections.

**Sun and moon:** NOAA solar position (`src/sim/solar.js`), lunar position/phase (`src/sim/lunar.js`), validated in
`test/sky.test.js` (solar noon ≈ 12:24, noon elevation ≈ 78°, sunrise ≈ 05:50 on 26 April; new moon 17 April, full 1 May).

**Rain and wetness:** instanced rain streaks and splashes; surfaces darken and gain puddles and ripples with a lag
(wet fast, dry slowly). **Wind:** Beaufort-driven field with gusts, shared by trees, grass, flags, rain and audio.
**Lightning:** fractal bolts, ≤ 1 strike per second (photo-safe mode softer and rarer); thunder arrives after distance / 343 m/s.

**Exposure and post:** an eye-adaptation exposure model by sun elevation and cloud; bloom whose threshold scales with
exposure so only true highlights bloom (fixed a daytime wash-out found in screenshots); ACES tone mapping; FXAA; GTAO on High.

**Live weather (optional):** Options → Weather → Fetch uses Open-Meteo for Hyderabad and fails quietly offline.
