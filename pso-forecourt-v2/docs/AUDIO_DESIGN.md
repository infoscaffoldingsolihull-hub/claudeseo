# Audio design: WS12 (R9 ambience, R10 birds, R11 music, R17 animal sounds)

Owner: C10. Every sound is **procedural**: there are no recordings, so there is nothing to put in LICENSES.md.
The project **never synthesises or plays the adhan, Quranic recitation or any religious audio**. Music is also muted inside the musalla.

> **Honest status.** These sounds were verified without anyone listening to them. The checks were unit tests, the offline renderer's spectral checks, spectrogram images and a headless boot. The synthesis follows published descriptions of each call. Its pitch ranges and contours match those descriptions within the tolerances listed below. **A human ear still has to review every sound**, especially the dogs, the horse whinny and the music mix, before the exhibition. Treat the frequency bands as approximate; C1 should check the species descriptions.

## Architecture

| file | role |
|---|---|
| `src/sim/soundrecipes.js` | Pure, deterministic DSP kit and recipes: birds, animals, weather, ambience, forecourt, footsteps, UI, babble, music instruments and reverb impulse responses. It also holds the FFT, spectral check and envelope-rate analysis. The same code runs in Node and in the browser. |
| `src/sim/music.js` | Pure music theory: pitch sets by time of day, a seeded Markov melody, a streaming composer, and the mood and mix tables. |
| `src/audio/mixmath.js` | Pure spatial maths: Doppler, occlusion, reverb zone, footstep surface, road distance, traffic density by hour, road-layer gains, pass intervals, canopy hum, Dolbear's law, bird activity curves, and the species/breed-to-recipe mapping. |
| `src/audio/engine.js` | AudioContext lifecycle, buses, limiter, cross-faded convolution reverb, a pool of 24 HRTF voices, a buffer cache with a render budget, loops and the listener. |
| `src/audio/ambience.js` | Wind, leaves, rain, thunder, insects, frogs, the garden pond, the layered road and city bed, rickshaw/motorcycle passes, horns, Doppler vehicles, forecourt layers and events, indoor room tone and footsteps. Every emitter is placed from `src/site/plan.js`. |
| `src/audio/wildlife.js` | Bird singers (call and response), park birds and flocks, park animals (vocal changes, petting, feeding, hoofbeats). |
| `src/audio/musicplayer.js` | Schedules the composer against the AudioContext clock from a `setInterval` (4 Hz, 4 s lookahead), so music keeps playing when the tab is hidden. |
| `src/audio/soundtest.js` | The Sound Test panel, with a Play button for every element and a live scrolling spectrogram (AnalyserNode). |
| `tools/render-audio.mjs` | Offline render: WAVs, spectrogram PNGs, a contact sheet and the checks. Results go to `docs/audio/report.md`. |

**Runtime model.** Recipes render lazily into AudioBuffers. Each render stays inside an 18 ms budget per 40 ms window, and anything over budget is queued and drained by the 10 Hz scheduler. The longest warm render is about 40 ms. One-shot sounds play once. Loops play only while audible: they stop after about 1.5 s of silence and restart with a random phase. The engine caps spatial voices at 24, stealing the lowest-priority or farthest voice, and culls sounds beyond each recipe's `range`. Music note buffers use an LRU cache of 140.

**Gesture and safety.** The AudioContext is created or resumed on `input:any`, `input:click`, `game:start` or a pointerdown. If Web Audio is missing, every API call is a silent no-op, and errors go to `report()`.

## Mixer (WS12.1)

The signal chain:

- `Master` gain (× 0.6 in Calm mode) → DynamicsCompressor limiter (−6 dB threshold, 20:1, 3 ms attack) → 0.9 headroom gain → analyser → output.
- Buses: Music (with a duck gain), Ambience, Nature, Animals, Forecourt, City, Player, UI and Voice. Volumes come from `settings.vol.*`. The Player bus uses `vol.player` and falls back to `vol.ambience`. The `audioVolumes` action re-applies the volumes, and so does `a11y:change`. Calm mode also trims City and Forecourt by 0.7 and makes birds and horns sparser.
- Reverb: each non-music bus has a send into two ConvolverNodes. When the listener's zone changes (`reverbZone`), the reverb cross-fades over 0.35 s. The impulse responses are procedural: early reflections plus noise decaying by RT60 with HF damping. RT60 values: open park 0.5 s, canopy 0.95 s (37 ms roof slap), café 0.75 s, store 0.85 s, washroom tiles 1.4 s, AutoWash tunnel 1.8 s (flutter taps), lounges 0.5 s, musalla 0.55 s (soft).
- Spatial sources use a PannerNode: HRTF, or equal-power on the Low tier, with the inverse distance model and `refDistance` set per recipe. The listener follows `ctx.camera` every frame.
- Occlusion: if the listener is inside an indoor zone (shopStop, vibe, washrooms, musalla, shaheenLounge, evLounge) and the source is in a different space, the sound goes through an 800 Hz low-pass at gain 0.5. Through two walls it is 450 Hz at gain 0.3. Indoors, outdoor beds are cut to 900 Hz at a quarter of their level.
- Doppler: for the nearest 3–5 vehicles within 70 m of the listener, read from `ctx.services.traffic.vehicles` (`root.position`, `speed`, `type`), the engine computes velocity from position deltas. Pitch follows `f' = f·(c + v_listener)/(c − v_source)`, clamped to 0.5–2, on top of a speed-based engine rate. Engine loops come in four kinds: car, 70 cc motorcycle, two-stroke rickshaw and diesel. The layered road bed (below) always plays; if the traffic service is absent, occasional horn taps also stand in.

## Ambience (R9)

**Wind** has three layers driven by `weather.wind.sample(x, z, t)`, the field the trees use:

| layer | driven by | notes |
|---|---|---|
| Rumble | speed above 2.5 m/s | |
| Whoosh | speed | band-pass, brightness rises with speed |
| Whistle | speed above 5 m/s | narrow resonances at 0.88, 1.32 and 2.05 kHz; only within 40 m of the canopy |

The drone hears more wind with altitude.

**Leaves**: the two strongest species within 30 m play, positioned at their weighted centroid:

| species | sound |
|---|---|
| neem / eucalyptus | fine, high rustle |
| gulmohar / cherry / kachnar | soft rustle |
| peepal / banyan | flutter and ticks |
| palm | clatter |
| bamboo | clacks |

The source is `ctx.services.flora.trees`, falling back to a planted set.

**Rain** is mixed by location:

| where the listener is | what you hear |
|---|---|
| under the canopy | drumming on the metal roof, with a 170 Hz body |
| indoors | glass, plus muffled roof |
| open ground | paving and leaves |
| parking | car roofs |
| near the pond | rain on the pond |

**Thunder** plays on `weather:thunder {dist}`. Below 1.8 km it is the near crack and roll; beyond that, the far rumble. The low-pass cutoff falls with distance.

**Insects**:

- Cicadas: by day, only above 27 °C.
- Crickets: at night. Each cricket chirps at the rate from **Dolbear's law, N = 7·T − 30 chirps per minute**. This is the snowy tree cricket formula, applied here as an *approximate* rule for generic field crickets. Two to four crickets sit in grass around the listener.
- Frogs: when the ground is wet and rain has eased, near the garden pond.

**City**: the layered road bed, crowd murmur (wordless "walla"), and horn taps on `traffic:horn {pos, kind}`.

### Station soundscape, round 2 (client: "work on ambience sounds more better")

The site shrank to the 20-kanal plot (116 × 88 m), so the road is now 3–90 m from everything. All positions come from `plan.js` (`ROAD`, `ZONES`, `POINTS`); nothing is a literal for the old site.

| layer | recipe | how it is driven |
|---|---|---|
| Near road | `trafficNear`: pink tyre hiss (0.26–3.6 kHz, 1.1 kHz presence) with nine pass swells per 10 s loop and an engine body below 220 Hz | positional at the kerb lane (`ROAD.south.lanes[0]`, x follows the listener, ref 12 m); gain = density × 0.9 × (1 − d/160)^1.3 (`roadLayers`) |
| Far road | `trafficFar`: brown rumble 28–320 Hz with a slow swell | non-positional; density × 0.6 / (1 + d/70), lifted up to 1.6× with drone altitude |
| Distant city | `cityDistant`: low pink wash below 520 Hz with four far, low-passed horn taps | always present, 0.16–0.28, × 0.6 at night |
| Passes | `passRickshaw` (two-stroke, ≈ 62 Hz firing) and `passMoto` (70 cc four-stroke, ≈ 36 Hz), 4–5 s one-shots with a built-in Doppler drop (≈ 5.5–6.5 %), a closest-approach swell and a brightening low-pass | one every `passInterval(density, d)` = (5 + 16 (1 − density)) × (1 + d/90) s (× 1.8 in Calm), none beyond 140 m; 75 % on the near carriageway; an occasional horn tap follows |
| Traffic density | `trafficDensity(hour, live)` | morning peak ≈ 09:00, evening peak ≈ 18:30, midday plateau, quiet 01:00–05:00; blended 50/50 with the live count of road vehicles within 120 m when the traffic service runs |
| Keypad beeps | `dispenserBeep`: 2–4 key beeps at 2.7 kHz then a 2.15 kHz confirm | on `pump:start` and `pump:preset`, plus at random busy points within 22 m every 6–20 s |
| Idling cars | `engineIdle`: 4-cylinder idle, 25 Hz firing, < 700 Hz | at the nearest 1–3 busy car points within 30 m **whose pump is not running** (a car arriving, waiting or leaving); it stops when `pump:start` fires, because engines go off at the pump |
| Canopy hum | `canopyHum`: 100 Hz LED-driver / transformer hum with 200/300/500 Hz harmonics (50 Hz mains) | positional under the canopy soffit; `canopyHumGain(night, distance)` = night × 0.5 × (1 − d/25); silent by day and indoors |
| AutoWash plant | `washIdle`: recirculation pumps on 100/150 Hz and drips off the gantry | within 40 m of `ZONES.autowash` when no wash stage has run for 25 s (the brushes/dryers/spray loops take over during a wash) |
| Room tone | `roomTone`: HVAC hiss below 380 Hz and chiller hum | inside Shop Stop, VIBE, washrooms, musalla and the lounges; with the zone reverb and the outdoor ducking (near road × 0.2, far × 0.35, city × 0.4, all low-passed to 450–700 Hz) |
| Birds, wind, rain | unchanged recipes | birds by hour and weather (`birdActivity`), perches now on the new canopy edge, building parapet, garden trees and roadside trees; wind and rain follow the weather service; rain drums on the canopy only when you stand under it |

Accessibility is unchanged: every layer goes through the existing buses, so mute and the per-bus volumes apply; Calm mode trims the layers by 0.7, thins the passes and horns, and halves the canopy hum. No religious audio of any kind is synthesised.

**Verification (no human has heard these yet).** `test/soundrecipes.test.js` renders every new recipe and checks its documented band (`spectralCheck`, ≥ 60 % of energy in band, peak in band), finiteness, normalisation, seamless loops and distinct variants. A dedicated test measures the pass-bys: the dominant harmonic is 4–25 % higher in the approach quarter than in the recede quarter, and the middle is more than twice as loud as the start. Another test checks the layer maths: near and far fall with distance, rise with density, duck indoors and in Calm mode, rush hours beat the small hours, and the canopy hum is night-only and local. Measured spectra (Welch, 2048-point): trafficNear centroid ≈ 0.69 kHz; trafficFar ≈ 70 Hz; cityDistant ≈ 0.22 kHz; passRickshaw ≈ 0.39 kHz; passMoto ≈ 0.23 kHz; dispenserBeep peak 2.70 kHz; engineIdle ≈ 73 Hz; canopyHum, washIdle and roomTone peak at 105 Hz (the 100 Hz hum). **What was not verified:** nobody has listened to the mix in the running game. The relative levels of the road layers against birds and the forecourt, whether the rickshaw buzz reads as a rickshaw, and whether the 100 Hz hum is audible on laptop speakers (many cannot reproduce it) all need a human check before the exhibition. Render them with `node tools/render-audio.mjs` and audition them in Options → Audio → Sound Test.

**Forecourt events** (each sound plays at the dispenser position):

| event | sound |
|---|---|
| `static:touch` | click |
| `pump:lift` | nozzle click and hose drag |
| `pump:start` | pump motor hum loop |
| `pump:stop {reason}` | auto shut-off click (with a caption) for auto/full/preset; otherwise a soft click |
| `pump:hangup` | hose and click |
| `receipt:print` | printer and tear |
| `helmet:cleaned` | spray |
| `density:check`, `ui:beep`, `order:placed` | kiosk beep |
| `order:status` "preparing" | espresso grinder and steam |
| `order:status` "ready" | chime |
| `wash:stage` | brushes, dryers or spray loops, matched by stage-name keywords |
| `care:stage` | impact wrench, plus a compressor duty cycle |
| `ev:session` | EV chime |
| `gate:entry`, `gate:exit` | gate chime |

The café also gets random espresso and cup sounds within 22 m.

**Footsteps** play on the Player bus at stride intervals taken from `ctx.player.speed` (0.72 m walking, 1.25 m running). Surface comes from `surfaceAt`:

| where | surface |
|---|---|
| VIBE | wood |
| musalla | carpet |
| other building zones | tile |
| pond-side deck | wood |
| road | asphalt |
| frontage and `pavedRects` | pavers |
| park gate | gravel |
| everywhere else | grass |

Hard surfaces become "wet" when the weather is wet and the player is not under a roof.

## Birds (R10)

Singers come from `ctx.services.park.animals` and `.flocks` when present, matched by species. A park bird with a `vocal` field speaks when that field changes. Otherwise singers perch in flora trees, or at fixed positions: crows at the frontage, sparrows on the parapet, pigeons on the canopy edge, kites circling at 45–70 m, ducks and swans on the pond. Activity curves come from `birdActivity`:

- Dawn chorus peaks around 06:00.
- Koel and cuckoo also call through the morning and afternoon.
- Crows and parakeets are loudest at dawn and dusk.
- The spotted owlet calls at dusk and at night.
- Storms silence everything; rain cuts activity by up to 85 %.

**Call and response**: koel↔koel, cuckoo↔cuckoo, and koel↔cuckoo pairs sit in different trees. After a bout, the partner answers 0.8–2.6 s later, 75 % of the time.

| species | synthesis | documented dominant band |
|---|---|---|
| Asian koel | "ko-el" with an up-slurred 2nd syllable; bouts of 6–9 that climb about 55 %, speed up and get louder | 0.7–2.6 kHz |
| Common cuckoo | falling two-note "cu-ckoo" (≈ 0.69 → 0.56 kHz), about 1 call per second | 0.45–0.9 kHz |
| Common hawk-cuckoo | "pee-pee-ah" series rising in pitch | 1.0–3.3 kHz |
| Rose-ringed parakeet | harsh FM screeches, F0 ≈ 3 kHz, noisy | 1.5–9 kHz |
| House crow | nasal "kaa", F0 ≈ 0.6 kHz, rough, formants | 0.4–3.2 kHz |
| Common myna | whistles, gurgles and clicks | 0.6–4.5 kHz |
| Red-vented bulbul | 3–5 note liquid phrase | 1.0–4.2 kHz |
| Oriental magpie-robin | varied whistles and trills | 1.5–6.5 kHz |
| House sparrow | "cheep" with a down-up contour | 2.4–8 kHz |
| Laughing dove | soft 5-note coo with a "rru" flutter | 0.3–0.8 kHz |
| Hoopoe | "oop-oop-oop" at ≈ 0.5 kHz | 0.35–0.8 kHz |
| Indian peafowl | "may-AWE", rising then falling, harmonic | 0.4–3 kHz |
| Spotted owlet | chattering "chirurr" (AM 34 Hz) | 1.0–4.5 kHz |
| Black kite | descending whinnying whistle | 1.5–4.5 kHz |
| Rock pigeon | "oo-roo-coo" | 0.2–1.3 kHz |
| Mallard duck | descending nasal quack series | 0.3–2.8 kHz |
| Swan | soft trumpet-like honk (mute swans are mostly quiet) | 0.35–2.4 kHz |

## Animals (R17)

Animals speak when `animal.vocal` changes. If the park sets no `vocal` field, they make calm idle calls every 40–130 s. They also respond to `animal:petted` and `animal:fed`:

| animal | petted | fed |
|---|---|---|
| Cat | purr (with a caption), sometimes a trill | chirp |
| Horse | nicker | nicker |
| Dog | happy snuffle; Husky "talks" | soft woof |
| Parrot | whistle | mimics the kiosk beep, or whistles |
| Deer | soft mew | — |

Size sets playback rate through `sizeRate`; mood sets gain through `moodGain`. Moving horses produce hoofbeats: hard on paving, soft on grass. Animal-free mode silences park animals; wild birds remain.

| recipe | character | band |
|---|---|---|
| Chow Chow | 120 Hz growl, then a deep rough woof (F0 ≈ 250 Hz) | 0.1–1.9 kHz |
| Husky howl / "talking" | smooth howl, 400–630 Hz, 5 Hz vibrato / "awoo-wa-wa" with vowel sweeps | 0.25–1.6 / 0.25–2.2 kHz |
| Corgi | three sharp barks, F0 ≈ 620 Hz, bright | 0.4–3.2 kHz |
| Pug | fluttery nasal snorts and a grunt | 0.1–1.6 kHz |
| Golden Retriever | soft rounded woof, ≈ 300 Hz | 0.15–1.5 kHz |
| Beagle | melodic bay with 6 Hz vibrato | 0.3–1.9 kHz |
| German Shepherd | four rapid alert barks, ≈ 380 Hz | 0.25–2.6 kHz |
| Labrador | medium woof, ≈ 320 Hz | 0.2–1.9 kHz |
| Cat | meow (i→a→u formant glide), chirp, trill, **purr at ≈ 25 Hz** (pulses on inhale and exhale; check: envelope rate 21–30 Hz, centroid < 500 Hz) | see report |
| Horse | whinny (≈ 1 kHz tremulous, falling), nicker (≈ 100 Hz pulsed), snort, hoofbeats (hard / soft) | see report |
| Deer / fawn | bleat ≈ 0.5 kHz / mew ≈ 0.9 kHz | |
| Parrot | squawk, two-part whistle, mimicry of the kiosk beep | |
| Goat, rabbit | tremulous bleat / hind-foot thump | |

## Music (R11)

The score has these voices:

- a soft pad
- a felt piano (inharmonic partials, two detuned strings)
- a bansuri-like flute (breath noise, a pitch scoop, delayed 5 Hz vibrato)
- a tanpura-like drone (a moving "jawari" spectral peak; Pa-Sa-Sa-Sa cycle)
- rabab-like plucks (Karplus-Strong with a body resonance)
- handpan bells
- soft frame drum and shaker (Café and Drive moods only)

**Pitch sets** are *inspired by* ragas and do **not** claim to be authentic ragas:

| time or weather | colour |
|---|---|
| dawn | Bhairav-like |
| morning | Bhupali-like pentatonic |
| afternoon | Khamaj-like |
| golden hour | Yaman-like (warmer pad and piano) |
| evening | Bageshree-like |
| late night | Malkauns-like pentatonic |
| rain | Megh-like pentatonic (lighter, sparser, higher, pad at 70 %) |

**Composition rules:**

- Free tempo drifts between 50 and 70 bpm.
- Phrases of 3–8 notes come from a seeded Markov chain: about 50 % steps, 25 % skips, rare leaps, with gravity to the centre.
- Each phrase ends on a cadence that rests on Sa, Pa or Ga.
- 30 % of phrases answer the previous rhythm transposed.
- Rests between phrases last 3–10 s.

**Moods:**

| mood | when | character |
|---|---|---|
| Calm | default | |
| Café | automatic inside VIBE | warmer, light percussion |
| Drive | `ctx.mode === 'vehicle'` | rabab-led, light pulse |
| Night | 20:00–05:00 | lower register, sparser |

**Controls and behaviour:**

- **U** toggles music (`ctx.settings.music`), saves the setting and shows a toast.
- `musicApply` re-reads the settings.
- Music emits `music:state {on, mood, mode, modeName}`.
- It ducks to 30 % under `voice()` lines and while `ctx.services.exhibit.narrating` is true.
- It is silent in the musalla.
- It does not suspend on `visibilitychange`.

**Offline check** (10 minutes through Calm → Café → Drive → Night → Rain):

| check | result |
|---|---|
| peak | **−6.1 dBFS** (limit −1) |
| DC offset | 2.7e-5 |
| repeated 2-second blocks | 0 |
| repeated 12-note melody sequences | 0 |
| phrases | 35 |
| note events | 1,028 |

## API

```js
ctx.services.audio = {
  ctx,          // AudioContext | null until the first gesture
  ready,        // boolean
  buses,        // { music, ambience, nature, animals, forecourt, city, player, ui, voice } -> { input: GainNode, send }
  play(name, { pos, bus, gain, rate, when, duration }),   // any recipe id in RECIPES; returns a handle or null
  loop(name, { pos, bus }),                                // handle.set({ gain, rate, pos, freq }), handle.stop()
  voice(text, { speaker, pos, female }),                   // always captions; wordless murmur; ducks music
  music: { set(on | mood), mood(m), toggle(), on, state() },
  recipes, stats(),
}
```

`voice()` deliberately does **not** use text-to-speech. Browser voices vary, some need the network, and no real voice may be imitated. Captions carry the words, and a soft wordless murmur stands in for the speaker.

## Verification done

- `npm test`: `test/soundrecipes.test.js` covers the spectral check on every bird and animal recipe (two variants each), the purr's 25 Hz envelope, the koel's rise and the cuckoo's fall, seamless loops, impulse-response decay, instrument pitch, and Doppler, occlusion, reverb zones and surfaces on synthetic geometry. It also covers Dolbear's law, the activity curves and the breed mapping. `test/music.test.js` covers modes, moods, the Markov chain, 10 minutes without a repeated 12-gram, in-scale notes, percussion only in Café, lighter rain, a lower night register and the shared envelope.
- `node tools/render-audio.mjs`: every check passes. Outputs are `docs/audio/report.md`, `docs/audio/sfx/*.wav` (birds and animals; `--all-wav` writes everything), `docs/audio/spectrograms/*.png` with `_contact_sheet.png` and `_music_60s.png`, and `docs/audio/music_excerpt_30s.wav`.
- Headless boot (SwiftShader, autoplay allowed): the AudioContext is running with music on, 15–18 loops and 5 spatial voices. Every forecourt, weather, animal and voice event was exercised, plus Sound Test buttons, with **0 console errors**.

## Known limits

- No human listening test yet. Dog barks and the horse whinny are the least certain to convince.
- Payload shapes for `wash:stage`, `care:stage`, `order:status` and `traffic:horn` are matched by keywords. If those events use other names, the sound will not play.
- The player's own vehicle engine is voiced here unless `ctx.services.vehicles.hasAudio` is true.
- Bird positions are fixed perches unless the park service exposes birds. "Beak sync" needs the park to set `vocal`.
