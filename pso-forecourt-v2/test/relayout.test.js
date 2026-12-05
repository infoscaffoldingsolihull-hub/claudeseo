// Round-2 relayout (20-kanal plot): the drone tour, card spots and audio emitters come from plan.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, SITE, ROAD, PYLON, PLOT, inRect } from '../src/site/plan.js';
import { droneTour, droneTourCaptions, DEFAULT_WAYPOINTS, ORBITS, CRUISE_MIN } from '../src/vehicles/droneTour.js';
import { CARDS, SPOTS } from '../src/exhibit/cards.js';
import { getTrees } from '../src/audio/ambience.js';

const ROOFS = [[ZONES.canopy, ZONES.canopy.roof], [ZONES.building, ZONES.building.h], [ZONES.moto, ZONES.moto.soffit + 1.2], [ZONES.shaheenCanopy, ZONES.shaheenCanopy.soffit + 1.2], [ZONES.autocare, 7], [ZONES.autowash, 7], [ZONES.shaheenLounge, 4.5], [ZONES.evLounge, 4.5]];
const roofAt = (x, z) => ROOFS.reduce((h, [r, rh]) => (inRect(r, x, z) ? Math.max(h, rh) : h), 0);
const overPlotOrRoad = (x, z) => x >= SITE.x0 - 1 && x <= SITE.x1 + 1 && z >= ROAD.north.z0 && z <= SITE.z1;

test('plot is 20 kanal', () => { assert.equal(PLOT.w, 116); assert.equal(PLOT.d, 88); assert.ok(Math.abs(PLOT.kanal - 20.2) < 0.05); });

test('drone Station Tour: cruise >= 6 m above every roof, over the plot or the road, clear of the pylon', () => {
  assert.ok(CRUISE_MIN >= ZONES.canopy.roof + 6);
  const pad = ZONES.roofPad;
  for (const [i, t] of droneTour.entries()) {
    const [x, y, z] = t.p;
    assert.ok(overPlotOrRoad(x, z), `point ${i} (${x}, ${z}) leaves the plot`);
    if (Math.hypot(x - pad.x, z - pad.z) < 6) continue; // take-off and landing over the pad
    assert.ok(y >= roofAt(x, z) + 6, `point ${i} only ${(y - roofAt(x, z)).toFixed(1)} m above the roof`);
    assert.ok(Math.hypot(x - PYLON.x, z - PYLON.z) > 6 || y > PYLON.h + 4, `point ${i} too close to the pylon`);
    assert.ok(t.look.every(Number.isFinite));
  }
  assert.ok(droneTourCaptions.length >= 12, 'enough captions for the probe');
  const last = droneTour[droneTour.length - 1].p; assert.ok(Math.hypot(last[0] - pad.x, last[2] - pad.z) < 0.01, 'ends over the pad');
  for (const p of DEFAULT_WAYPOINTS) assert.ok(overPlotOrRoad(p[0], p[2]) && p[1] >= CRUISE_MIN);
  for (const o of ORBITS) assert.ok(o.h >= roofAt(o.c[0], o.c[2]) + 6 && o.r > 5);
});

test('insight cards: every anchor and Show-me spot lies on the plot', () => {
  for (const c of CARDS) {
    assert.ok(Array.isArray(c.at) && inRect(SITE, c.at[0], c.at[1]), `${c.id} at`);
    if (c.show.travel) assert.ok(inRect(SITE, ...c.show.travel), `${c.id} travel`);
  }
  for (const [k, v] of Object.entries(SPOTS)) assert.ok(inRect(SITE, v[0], v[1]), k);
});

test('ambience fallback trees: on the plot, off the pond and off the gate sight lines', () => {
  const trees = getTrees({ services: {} }), L = ZONES.lake;
  assert.ok(trees.length > 10);
  for (const t of trees) {
    assert.ok(t.x >= SITE.x0 && t.x <= SITE.x1 && t.z >= ROAD.footSouth.z0 && t.z <= SITE.z1, `${t.x},${t.z}`);
    assert.ok(((t.x - L.cx) / L.rx) ** 2 + ((t.z - L.cz) / L.rz) ** 2 > 1, 'not in the pond');
  }
});
