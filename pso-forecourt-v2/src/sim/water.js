// WATER BALANCE MODEL (pure: no THREE, no DOM). SIMULATED — assumptions in docs/SIM_MODELS_WATER.md.
//
// Two sources save fresh (mains / tanker) water at the AutoWash:
//   1. Rainwater harvested from CLEAN roofs only (shop building, main canopy, wash tunnel roof).
//      Forecourt run-off is never harvested: it goes to the oil-water interceptor (§3.4).
//   2. Wash-water reclaim: the tunnel's floor drains go to settling tanks, an oil separator and
//      filtration, then back to the pre-soak, high-pressure, foam and brush arches — each only up to
//      its stage's `reuse` share (chemistry and the final passes need fresh make-up water).
//   Rainwater is soft (low TDS), so it is plumbed to the RO spot-free rinse only (`soft` stages).
// Hyderabad (Sindh) is arid (long-term mean ~170 mm/yr, most of it in July-August), so the honest
// result is that recycling, not rain, delivers most of the saving. The model shows both.
//
//   const w = createWaterModel(opts)
//   w.tick(dtGameSeconds, { rainMmPerH })   harvest + first flush + tank
//   w.wash(stages[])                        one car: [{ litres, reuse, soft }] -> {fresh, reclaimed, rain, applied, reused}
//   w.state                                  counters for the screen
//   annualEstimate(opts)                     yearly balance used by the exhibit screen and docs

import { LITRES_PER_CAR, RECLAIM_SHARE, SOFT_SHARE } from './wash.js';

export const DEFAULTS = {
  catchment: { roof: 760, canopy: 1160, washRoof: 180 },   // m², clean roofs only (20-kanal plot)
  runoffCoeff: 0.8,          // metal/membrane roofs, after evaporation + splash losses
  firstFlushMm: 1.0,         // first 1 mm of each event diverted (dust, bird droppings)
  dryResetH: 6,              // a new "event" starts after this many dry hours
  tankL: 50000,              // underground storage, 50 m³
  tankLevel0: 0.12,          // start-of-day level (fraction)
  reclaimPoolL: 12000,       // settling + clear-water tanks
  reclaimRecovery: 0.78,     // share of applied water that reaches the settling tanks
  reclaimLossFilter: 0.06,   // backwash / sludge loss
  annualRainMm: 170,         // Hyderabad long-term mean (approx.)
  carsPerDay: 120,           // wash throughput assumption
};

/** Map the weather system's rain intensity (0..1) to mm/h. 1.0 = monsoon downpour ~30 mm/h. */
export const rainToMmPerH = (r) => (r <= 0.01 ? 0 : 30 * Math.pow(Math.min(1, r), 1.6));

export function createWaterModel(opts = {}) {
  const o = { ...DEFAULTS, ...opts, catchment: { ...DEFAULTS.catchment, ...(opts.catchment || {}) } };
  const area = o.catchment.roof + o.catchment.canopy + o.catchment.washRoof;
  const st = {
    area,
    tankL: o.tankL * o.tankLevel0, tankFrac: o.tankLevel0, tankCap: o.tankL,
    reclaimL: o.reclaimPoolL * 0.6, reclaimCap: o.reclaimPoolL,
    harvestedToday: 0, divertedToday: 0, overflowToday: 0,
    reclaimedToday: 0, rainUsedToday: 0, freshToday: 0, demandToday: 0, carsToday: 0,
    rainMmToday: 0, rainMmPerH: 0, flushLeftL: o.firstFlushMm * area, dryS: 1e9,
    freshSavedPct: 0, flow: 'idle',
  };
  const w = {
    opts: o, state: st,
    /** Advance by dt GAME seconds. rainMmPerH from rainToMmPerH(weather.rain). */
    tick(dt, { rainMmPerH = 0 } = {}) {
      st.rainMmPerH = rainMmPerH;
      if (rainMmPerH <= 0) {
        st.dryS += dt;
        if (st.dryS > o.dryResetH * 3600) st.flushLeftL = o.firstFlushMm * area; // next event flushes again
        st.flow = 'idle';
        return 0;
      }
      st.dryS = 0;
      const mm = rainMmPerH * dt / 3600;
      st.rainMmToday += mm;
      let litres = mm * area * o.runoffCoeff;  // 1 mm on 1 m² = 1 L
      const flush = Math.min(st.flushLeftL, litres);
      st.flushLeftL -= flush; st.divertedToday += flush; litres -= flush;
      const room = st.tankCap - st.tankL;
      const into = Math.min(room, litres);
      st.tankL += into; st.harvestedToday += into; st.overflowToday += litres - into;
      st.tankFrac = st.tankL / st.tankCap;
      st.flow = flush > 0 ? 'first-flush' : into > 0 ? 'filling' : 'overflow';
      return into;
    },
    /**
     * One car through the wash. stages: [{ litres, reuse, soft }] (legacy { reclaimable } = reuse 1).
     * A stage draws at most litres × reuse from the reclaim pool; soft stages (RO rinse) draw on the
     * rain tank; everything else is fresh (mains / tanker). reused = reclaimed + rain < applied.
     */
    wash(stages) {
      let fresh = 0, reclaimed = 0, rain = 0, applied = 0;
      for (const s of stages) {
        let need = s.litres || 0; applied += need; if (need <= 0) continue;
        const share = s.reuse !== undefined ? s.reuse : s.reclaimable ? 1 : 0;
        if (share > 0) { const r = Math.min(st.reclaimL, need * share); st.reclaimL -= r; reclaimed += r; need -= r; }
        if (s.soft) { const rw = Math.min(st.tankL, need); st.tankL -= rw; rain += rw; need -= rw; }
        fresh += need;
      }
      // the floor drains return most of the applied water to the settling tanks
      st.reclaimL = Math.min(st.reclaimCap, st.reclaimL + applied * o.reclaimRecovery * (1 - o.reclaimLossFilter));
      st.tankFrac = st.tankL / st.tankCap;
      st.reclaimedToday += reclaimed; st.rainUsedToday += rain; st.freshToday += fresh; st.demandToday += applied; st.carsToday++;
      st.freshSavedPct = st.demandToday > 0 ? 100 * (st.reclaimedToday + st.rainUsedToday) / st.demandToday : 0;
      return { fresh, reclaimed, rain, applied, reused: reclaimed + rain };
    },
    /** Reset the daily counters (midnight). Tank keeps its water. */
    newDay() {
      for (const k of ['harvestedToday', 'divertedToday', 'overflowToday', 'reclaimedToday', 'rainUsedToday', 'freshToday', 'demandToday', 'carsToday', 'rainMmToday']) st[k] = 0;
      st.freshSavedPct = 0;
    },
    /** Litres reused today = reclaimed wash water + harvested rain used. */
    reusedToday: () => st.reclaimedToday + st.rainUsedToday,
  };
  return w;
}

/**
 * Honest yearly estimate. Returns m³ and the share of wash demand each source covers.
 * litresPerCar defaults to the AutoWash stage table total.
 */
export function annualEstimate({ annualRainMm = DEFAULTS.annualRainMm, carsPerDay = DEFAULTS.carsPerDay, litresPerCar = LITRES_PER_CAR,
  reclaimableShare = RECLAIM_SHARE, softShare = SOFT_SHARE, recovery = DEFAULTS.reclaimRecovery * (1 - DEFAULTS.reclaimLossFilter), catchment = DEFAULTS.catchment,
  runoffCoeff = DEFAULTS.runoffCoeff, eventsPerYear = 14, firstFlushMm = DEFAULTS.firstFlushMm } = {}) {
  const area = catchment.roof + catchment.canopy + catchment.washRoof;
  const demand = carsPerDay * 365 * litresPerCar / 1000;                       // m³
  const harvest = Math.max(0, (annualRainMm - eventsPerYear * firstFlushMm) * area * runoffCoeff / 1000);
  // recycling can cover at most the reclaimable arches, and only what the drains recover
  const recycle = Math.min(demand * reclaimableShare, demand * recovery);
  const rainUsed = Math.min(harvest, demand * softShare, demand - recycle);   // rain feeds the RO rinse only
  const fresh = demand - recycle - rainUsed;
  return {
    demandM3: demand, harvestM3: harvest, recycleM3: recycle, rainUsedM3: rainUsed, freshM3: fresh,
    recyclePct: 100 * recycle / demand, rainPct: 100 * rainUsed / demand, freshSavedPct: 100 * (recycle + rainUsed) / demand,
  };
}
