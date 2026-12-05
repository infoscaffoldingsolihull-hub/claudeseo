// FORECOURT HERO installer (C0/C4). Composes the dendriform canopy, the moto canopy,
// islands and dispensers, the attendant service, gantries/pylon/lighting and the
// safety showcase; returns the `ctx.services.forecourt` API (docs/ARCHITECTURE.md).
import * as THREE from 'three';
import { ZONES, ISLANDS, MOTO_ISLAND, GATES, HELMET_CARE, FILL_POINTS, PYLON } from '../../site/plan.js';
import { buildCanopy } from './canopy.js';
import { buildIslands } from './islands.js';
import { installService } from './service.js';
import { buildGates } from './gates.js';
import { buildSafety } from './safety.js';

export async function installForecourt(ctx) {
  const root = new THREE.Group(); root.name = 'forecourt'; ctx.scene.add(root);
  const C = ZONES.canopy;
  const canopy = buildCanopy(ctx, root, C, ISLANDS.map((i) => ({ x: 0, z: i.z })), { name: 'mainCanopy' });
  await ctx.yield();
  const m = ZONES.moto;
  const moto = buildCanopy(ctx, root, { x0: m.x0, x1: m.x1, z0: m.z0 + 2, z1: m.z1 - 2, soffit: m.soffit, roof: m.soffit + 0.9 }, [{ x: -42, z: MOTO_ISLAND.z }], { name: 'motoCanopy', branchSpread: 0.75, lights: false });
  const isl = buildIslands(ctx, root);
  await ctx.yield();
  const svc = installService(ctx, isl, root);
  const gates = buildGates(ctx, root);
  const safety = buildSafety(ctx, root, svc);
  // insight markers at the features they explain
  const I = (id, x, y, z) => ctx.addInsight(id, { x, y, z });
  I('fuel-trust', -4.5, 2.9, -33); I('static', 5.85, 2.0, -25.5); I('fast-lane', 9.5, 2.2, -40.5); I('density', 0, 2.2, -18);
  I('helmet', HELMET_CARE.x, 2.8, HELMET_CARE.z); I('tanker', FILL_POINTS[1].x, 2.0, FILL_POINTS[1].z - 1); I('recognition', GATES.in.x, 7.2, GATES.in.gantryZ);
  ctx.addArea('forecourt', 'Main forecourt', { x0: C.x0, x1: C.x1, z0: C.z0, z1: C.z1 });
  ctx.addArea('moto', 'Motorcycle island', { x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1 });
  ctx.addArea('tankfarm', 'Tank farm and tanker bay', ZONES.tankerBay);
  return {
    root, canopy, moto, islands: isl, gates, safety,
    points: svc.points, claimPoint: svc.claimPoint, releasePoint: svc.releasePoint, requestFuel: svc.requestFuel,
    dispenserPos: svc.dispenserPos, attendants: svc.attendants, setEstop: svc.setEstop, get estop() { return svc.estop; },
    columns: ISLANDS.map((i) => ({ x: 0, z: i.z, r: 0.5 })).concat([{ x: -42, z: MOTO_ISLAND.z, r: 0.5 }]),
    pylon: PYLON,
  };
}
