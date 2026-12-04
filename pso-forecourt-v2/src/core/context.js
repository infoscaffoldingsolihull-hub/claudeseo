// THE CONTEXT (service registry). One object every module receives.
// Contract for world modules (see docs/ARCHITECTURE.md):
//   export function install(ctx) { ...build meshes...; ctx.addSystem('name', (dt, t) => {...}); return api; }
import * as THREE from 'three';
import { createBus } from './bus.js';
import { rngFor } from './rng.js';
import { guard, report, diag } from './guard.js';
import { groundAt as planGround } from '../site/plan.js';

export function createContext({ renderer, settings, seed }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.06, 4000);
  camera.position.set(72, 1.7, -50);
  const bus = createBus((type, e) => report(`listener:${type}`, e));
  const systems = [];
  const ctx = {
    THREE, scene, camera, renderer, settings, bus, seed, diag,
    tier: null, lite: false,
    services: {},
    rng: (name) => rngFor(seed, name),
    time: 0, dt: 0, frame: 0,
    focusPoint: new THREE.Vector3(0, 0, -20), // where shadows / LOD / simulation centre on (player or drone)
    playerPos: new THREE.Vector3(),
    /** Register a per-frame update. opts.hz throttles; opts.near = {x,z,r} only runs within r of the focus. */
    addSystem(name, fn, opts = {}) {
      const s = { name, fn, hz: opts.hz || 0, acc: 0, near: opts.near || null, order: opts.order || 0, ms: 0 };
      systems.push(s); systems.sort((a, b) => a.order - b.order);
      return () => { const i = systems.indexOf(s); if (i >= 0) systems.splice(i, 1); };
    },
    runSystems(dt, t) {
      for (const s of systems) {
        if (s.near) { const dx = ctx.focusPoint.x - s.near.x, dz = ctx.focusPoint.z - s.near.z; if (dx * dx + dz * dz > s.near.r * s.near.r) continue; }
        let step = dt;
        if (s.hz) { s.acc += dt; if (s.acc < 1 / s.hz) continue; step = s.acc; s.acc = 0; }
        const t0 = performance.now();
        guard(s.name, s.fn, step, t);
        s.ms = s.ms * 0.95 + (performance.now() - t0) * 0.05;
      }
    },
    systems,
    // ---------- ground
    groundFns: [],
    groundAt(x, z) { let h = planGround(x, z); for (const f of ctx.groundFns) { const v = f(x, z); if (v !== undefined && v !== null) h = v; } return h; },
    // ---------- colliders (2D footprints with a height band)
    colliders: {
      boxes: [], circles: [],
      addBox(x0, z0, x1, z1, { y0 = 0, y1 = 3, tag = '' } = {}) { const b = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0, y1, tag }; this.boxes.push(b); return b; },
      addCircle(x, z, r, { y0 = 0, y1 = 3, tag = '' } = {}) { const c = { x, z, r, y0, y1, tag }; this.circles.push(c); return c; },
      remove(o) { for (const a of [this.boxes, this.circles]) { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); } },
      /** Push a circle (x,z,r) at height y out of every collider. Returns corrected {x,z,hit}. */
      resolve(x, z, r, y = 0.5) {
        let hit = false;
        for (const b of this.boxes) {
          if (y + 1.6 < b.y0 || y > b.y1) continue;
          const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
          const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            hit = true;
            if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r; }
            else { // centre inside: push out along the shallowest axis
              const l = x - b.x0, rr = b.x1 - x, f = z - b.z0, k = b.z1 - z; const m = Math.min(l, rr, f, k);
              if (m === l) x = b.x0 - r; else if (m === rr) x = b.x1 + r; else if (m === f) z = b.z0 - r; else z = b.z1 + r;
            }
          }
        }
        for (const c of this.circles) {
          if (y + 1.6 < c.y0 || y > c.y1) continue;
          const dx = x - c.x, dz = z - c.z, d2 = dx * dx + dz * dz, R = r + c.r;
          if (d2 < R * R && d2 > 1e-8) { hit = true; const d = Math.sqrt(d2); x = c.x + dx / d * R; z = c.z + dz / d * R; }
        }
        return { x, z, hit };
      },
    },
    // ---------- interactions: E near a thing
    interactables: [],
    addInteractable(o) { // {id, pos:Vector3|{x,y,z}, r, label:()=>string|string, use:(ctx)=>void, enabled?:()=>bool, kind?}
      ctx.interactables.push(o); return () => { const i = ctx.interactables.indexOf(o); if (i >= 0) ctx.interactables.splice(i, 1); };
    },
    // ---------- capstone insight anchors
    insights: [],
    addInsight(cardId, pos, opts = {}) { const o = { cardId, pos, ...opts }; ctx.insights.push(o); return o; },
    // ---------- named areas (status chip, map, streaming)
    areas: [],
    addArea(id, name, rect) { ctx.areas.push({ id, name, rect }); },
    // ---------- disposal
    disposables: [],
    track(o) { ctx.disposables.push(o); return o; },
    toast: () => {}, caption: () => {}, // replaced by UI
  };
  return ctx;
}
