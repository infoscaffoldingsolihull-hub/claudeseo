# Audio design: WS12 (R9 ambience, R10 birds, R11 music, R17 animal sounds)

Owner: C10. Every sound is **procedural**: there are no recordings, so there is nothing to put in LICENSES.md.
The project **never synthesises or plays the adhan, Quranic recitation or any religious audio**. Music is also muted inside the musalla.

> **Honest status.** These sounds were verified without anyone listening to them. The checks were unit tests, the offline renderer's spectral checks, spectrogram images and a headless boot. The synthesis follows published descriptions of each call. Its pitch ranges and contours match those descriptions within the tolerances listed below. **A human ear still has to review every sound**, especially the dogs, the horse whinny and the music mix, before the exhibition. Treat the frequency bands as approximate; C1 should check the species descriptions.

## Architecture

| file | role |
|---|---|
| `src/sim/soundrecipes.js` | Pure, deterministic DSP kit and recipes: birds, animals, weather, ambience, forecourt, footsteps, UI, babble, music instruments and reverb impulse responses. It also holds the FFT, spectral check and envelope-rate analysis. The same code runs in Node and in the browser. |
| `src/sim/music.js` | Pure music theory: pitch sets by time of day, a seeded Markov melody, a streaming composer, and the mood and mix tables. |
| `src/audio/mixmath.js` | Pure spatial maths: Doppler, occlusion, reverb zone, footstep surface, Dolbear's law, bird activity curves, and the species/breed-to-recipe mapping. |
| `src/audio/engine.js` | AudioContext lifecycle, buses, limiter, cross-faded convolution reverb, a pool of 24 HRTF voices, a buffer cache with a render budget, loops and the listener. |
| `src/audio/ambience.js` | Wind, leaves, rain, thunder, insects, frogs, lake, city, horns, Doppler vehicles, forecourt events and footsteps. |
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
- Doppler: for the nearest 3–5 vehicles within 70 m of the listener, read from `ctx.services.traffic.vehicles` (`root.position`, `speed`, `type`), the engine computes velocity from position deltas. Pitch follows `f' = f·(c + v_listener)/(c − v_source)`, clamped to 0.5–2, on top of a speed-based engine rate. Engine loops come in four kinds: car, 70 cc motorcycle, two-stroke rickshaw and diesel. If the traffic service is absent, a traffic bed and occasional horn taps stand in.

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
| near the lake | rain on the lake |

**Thunder** plays on `weather:thunder {dist}`. Below 1.8 km it is the near crack and roll; beyond that, the far rumble. The low-pass cutoff falls with distance.

**Insects**:

- Cicadas: by day, only above 27 °C.
- Crickets: at night. Each cricket chirps at the rate from **Dolbear's law, N = 7·T − 30 chirps per minute**. This is the snowy tree cricket formula, applied here as an *approximate* rule for generic field crickets. Two to four crickets sit in grass around the listener.
- Frogs: when the ground is wet and rain has eased, near the lake.

**City**: traffic bed, crowd murmur (wordless "walla"), and horn taps on `traffic:horn {pos, kind}`.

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
| lakeside deck | wood |
| road | asphalt |
| frontage and `pavedRects` | pavers |
| park gate | gravel |
| everywhere else | grass |

Hard surfaces become "wet" when the weather is wet and the player is not under a roof.

## Birds (R10)

Singers come from `ctx.services.park.animals` and `.flocks` when present, matched by species. A park bird with a `vocal` field speaks when that field changes. Otherwise singers perch in flora trees, or at fixed positions: crows at the frontage, sparrows on the parapet, pigeons on the canopy edge, kites circling at 45–70 m, ducks and swans on the lake. Activity curves come from `birdActivity`:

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
