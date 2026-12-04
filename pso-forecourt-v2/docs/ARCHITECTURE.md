# Architecture — PSO Future Forecourt V2

Modular ES modules in `src/`, bundled by esbuild (`tools/build.mjs`) into ONE offline HTML file
(`dist/PSO_Future_Forecourt_V2.html`, and `_Lite`). three.js 0.187 from npm. No runtime network.

## Coordinate system and site
Metres, **+X east, +Z south, +Y up**, origin at site centre. Main road on the north edge (z < −65).
Pakistan drives on the LEFT: the near carriageway flows **west (−X)**, so **IN is at the east (x = 72)** and
**OUT at the west (x = −60)**; site circulation is one-way westward. **All coordinates come from
`src/site/plan.js`** (zones, islands, dispensers, fuelling points, routes, hazard zones, tree exclusion rules,
`groundAt`). Never hard-code a position that plan.js already defines; add new shared data there via C0.

## Boot and the context (`ctx`)
`src/main.js` builds `ctx` (`src/core/context.js`) then runs installers from `src/install.js` in order, each
guarded (a throwing installer disables only itself and is listed in diagnostics). An installer is:

```js
export async function installX(ctx) {
  // build meshes, add to ctx.scene; await ctx.yield() between heavy chunks (keeps the progress bar alive)
  ctx.addSystem('x', (dt, t) => { ... }, { hz: 0 /* every frame */, near: {x,z,r} /* optional */ });
  return { /* public API, merged into ctx.services.<id> */ };
}
```

`ctx` provides:
| member | use |
|---|---|
| `scene, camera, renderer, THREE` | three.js objects |
| `settings` | persisted options (`src/core/settings.js`): calm, animalFree, photoSafe, reducedMotion, captions, vol.*, music … |
| `tier` | quality tier (`src/engine/quality.js`): `grass, npc, traffic, trees, fur, shadow, rain, …`; listen `tier:change` |
| `bus.on/emit` | event bus. Names in the table below. |
| `services.*` | other modules' APIs: `weather, forecourt, buildings, digital, people, traffic, park, audio, vehicles, exhibit, laneDots` |
| `rng(name)` | seeded PRNG stream (never use Math.random in sim code) |
| `addSystem(name, fn, opts)` | per-frame update; guarded and timed |
| `groundAt(x,z)`, `groundFns.push(fn)` | ground height; add a fn returning a height or undefined |
| `colliders.addBox(x0,z0,x1,z1,{y0,y1,tag})`, `addCircle` | player/NPC blocking footprints |
| `addInteractable({id,pos,r,label,use,enabled,modes,key})` | "E — label" prompt near crosshair. `modes`: ['foot','vehicle'] |
| `addInsight(cardId, pos)` | floating "i" marker linked to a Capstone Insight card (see `src/exhibit/cards.js`) |
| `addArea(id, name, rect)` | named area for status chip / map |
| `act(name,arg)`, `act.on(name,fn)` | one-shot actions (keys, dock, menus). Key → action map in `src/core/keymap.js` |
| `toast(html, kind)`, `caption(text, speaker)` | UI feedback (captions for every voice line) |
| `panels.register(id,{title,render(body)})`, `panels.open/close/toggle` | modal panels |
| `focusPoint`, `playerPos`, `player`, `mode` ('foot','vehicle','drone') | where the player/camera is |
| `time`, `dt` | seconds |

Shared uniforms: `U` in `src/engine/materials.js` — `uTime, uWet, uPuddle, uWind (xy dir, z strength 0..1, w time), uNight (0 day..1 night)`.
Use `std({...})` / `materials()` (library: pavers, asphalt, concrete, gunmetal, steel, chrome, gold, plaster, tile, hala,
wood, flagstone, brick, psoBlue, psoGreen, psoYellow, white, glass, frosted, shaheenPink, vibeBlack …) — they are
already wet-aware (rain darkens and adds puddles). Indoor materials: `std({..., wet: 0})`. Emissive LEDs/signs:
`emissive(color, intensity)`; scale glow with `U.uNight.value`.
Textures: `src/engine/textures.js` (`genPBR`, `signTexture`, `FONTS.latin/naskh/nastaliq`, `canvasTexture`).
Logos: `src/ui/brandassets.js` (`drawLogo(g,'roundel'|'shopStop'|'vibe',x,y,w,h)`, `LOGO_URLS`). Never recolour/distort.
People: `src/people/humanoid.js` `createHumanoid(opts)` contract documented in that file.
Geometry helpers: `src/world/ground.js` exports `rectGeo`, `boxGeo` (world-metre UVs).

## Events
`weather:change, weather:lightning, weather:thunder, area:enter, gate:entry, gate:exit, plate:read, pump:lift, pump:start,
pump:stop, pump:hangup, receipt:print, order:placed, order:status, order:delivered, wash:stage, care:stage, ev:session,
shaheen:checkin, complaint:opened, complaint:resolved, animal:fed, animal:petted, camera:view, drone:state, music:state,
exhibit:chapter, layout:overflow, interact, game:start, tier:change, a11y:change, ui:panel, input:any`.

## Pure simulation
`src/sim/*.js` never import THREE or touch the DOM. Each has unit tests in `test/*.test.js` (`npm test`, node:test).

## Rules for every workstream
1. Edit only the files you own. Ask C0 (the orchestrator) for shared changes. Do **not** run git commit/push.
2. Seeded randomness only. Every GPU resource disposable. No console errors (use `report()` from `src/core/guard.js` for warnings).
3. Budgets: be instanced/merged; whole scene target ≤ 1,300 draw calls / 4.5 M tris on High, ≤ 500 / 1 M on Low.
   Use `ctx.tier` to scale counts. Never block the main thread > 50 ms after boot; heavy generation at install time, with `await ctx.yield()`.
4. Brand: only PSO and sub-brands by name (Shop Stop, VIBE, Carient, Blaze 4T, DEO, Fuelink, DIGICASH, Shaheen, AutoCare, AutoWash, Electro). All other brands invented. No competitor names anywhere.
5. Numbers shown to users: statistics only from `src/data/capstone.json` (show section); simulated values tagged “SIMULATED”.
6. Signage trilingual (English, Urdu, Sindhi). No religious audio ever. Animal welfare rules (§1.7 of the swarm prompt).
7. Verify: `npm run build` then `node tools/shots.mjs --q low my-shots.json` (headless SwiftShader screenshots; view them).
   Keep shot runs short (4 cores are shared with other agents). Shots JSON: `[{"name","weather","pos":[x,y,z],"look":[x,y,z],"wait":3}]`.

## Cross-module contracts (stable APIs)
- **Screens** `ctx.screens.create({...})` — `src/digital/screens.js` (core). Content drawn at 3–8 Hz into canvases.
- **Orders** `ctx.services.orders` — `src/sim/orders.js`: `create({channel, items:[{name,price,prep}], plate, bay, customer})`, `pay(id, method)`, `set(order,status)`, `get`, `active`, `etaLeft`. Events `order:placed/status/delivered`.
- **Plates** `src/sim/plates.js` `makePlate(rng)` → invented `Qxx-123` plates (Q prefix = fictional).
- **Forecourt** `ctx.services.forecourt` (C0/C4, `src/world/forecourt/`):
  - `points` (from plan.POINTS) each with `busy`; `claimPoint(kind:'car'|'moto'|'shaheen', {fast}) -> point|null`; `releasePoint(id)`.
  - `requestFuel(pointId, { vehicle:{root, kind, plate, driverName, optedIn}, grade:'premier'|'hioctane'|'diesel', preset:{amount}|{litres}, payment, helmetCare }) -> Promise<{litres, amount, grade, receipt}>`
    runs the attendant: static pad → nozzle lift → zero-check (2 s) → fuel → auto shut-off → hang up → receipt. Emits pump:* events.
  - `dispenserPos(mpdId)`, `attendants` (array of humanoids).
- **Vehicle models** `src/traffic/models.js` (C8): `createVehicle(type, {rng, color, plate}) -> { root, type, length, width, wheels[], fillerSide:+1|-1, fillerOffset:{x,y,z}, driverSeat:{x,y,z}, setLights({head,brake,left,right}), setWipers(on), setWindow(open), update(dt, speed, steer), dispose }`
  types: hatch800, sedan, midsedan, suv, pickup, van, minibus, bus, truckArt, waterTanker, psoTanker, rickshaw, chingchi, moto70, moto125, scooter, escooty, bicycle, donkeyCart, ambulance.
- **Park animals** `ctx.services.park.animals` (C9): array of `{ id, species, breed, name, pos:Vector3, mood, state }` for audio and the exhibition.
- **Audio** `ctx.services.audio` (C10): `play(name, {pos, bus, gain})`, `voice(text, {speaker, pos})` (also captions), `music.set(on|mood)`; listens to bus events itself.
- **Insight cards** (C14, `src/exhibit/cards.js`) ids: `fuel-trust, car-window, qr-offer, washroom, complaints, shaheen, helmet, ev, oil-change, shopstop, vibe, fast-lane, static, water, park, recognition, baseline, tanker, kiosk, fuelink, density, satisfaction`. Call `ctx.addInsight(id, {x,y,z})` at the feature.
