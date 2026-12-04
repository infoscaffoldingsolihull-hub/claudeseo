# Brief for every workstream agent (read first)

Project: /home/user/claudeseo/pso-forecourt-v2 — "PSO Future Forecourt V2 — Hyderabad Flagship", a 3D Three.js
simulation of a futuristic Pakistan State Oil flagship station in Hyderabad, Sindh, built for a BBA capstone exhibition.
It must look exhibition-grade ("Rockstar-level detail", §2 of the spec) and every feature must work.

Read, in order:
1. `docs/ARCHITECTURE.md` — the contract: ctx, installers, materials, events, rules. Follow it exactly.
2. `reference/SWARM_PROMPT.md` — the full spec. Read §1 (rules), §2 (quality bar), §3 (site/HSE) and YOUR workstream section.
3. `src/site/plan.js` — all coordinates. `src/engine/materials.js`, `src/engine/textures.js`, `src/people/humanoid.js`, `src/world/ground.js` (helpers).
4. Reference images: `reference/look/01_nextgen_tree_canopy_night.webp` (THE target look), `02_helmet_visor_service.webp`, `03_static_discharge_pad.webp`; logos in `assets/brand/`.
5. `src/data/capstone.json` — the only allowed source of survey statistics.

Hard rules:
- Only edit/create files you own (listed in your task). Your entry point is a stub installer already wired in `src/install.js`;
  replace the stub body. If you need a change in a file you do not own, describe it in your final report instead.
- Do NOT run `git commit`, `git push`, or modify git state. The orchestrator commits.
- Other agents are editing other files at the same time. If `npm run build` fails because of someone else's file, wait a minute and retry; never edit their file.
- Seeded randomness (`ctx.rng('name')`), no Math.random in simulation code. No console errors. Dispose GPU resources.
- Pure logic in `src/sim/*.js` (no THREE, no DOM) with `node:test` tests in `test/<name>.test.js`; run `npm test`.
- Performance: instancing/merging; scale with `ctx.tier`; respect `ctx.settings.calm` / `animalFree` / `photoSafe`. Use `await ctx.yield()` between heavy build chunks. No per-frame allocations in hot loops.
- Verify visually: `npm run build && node tools/shots.mjs --q low --w 960 --h 540 --out out/<you> <your-shots>.json` then view PNGs with the Read tool.
  The machine has 4 shared CPU cores and SwiftShader; keep each shots run small (≤ 6 shots) and do not run more than one at a time.
  In shots JSON `eval` can run JS in the page (window.__pso is ctx). Fix what looks wrong; iterate until it looks genuinely good.
- No placeholders, no dead buttons, no "coming soon", no default grey three.js material visible.
- When done, write your doc in `docs/` (named in your task) and reply with: files created, APIs exposed, tests, what you verified with screenshots, known limits.
