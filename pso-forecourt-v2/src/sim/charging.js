// CHARGING MODEL (pure: no THREE, no DOM). Used by PSO Shaheen (e-scooty docks,
// battery-swap cabinet, car chargers) and the EV hub (Electro DC + AC posts).
//
// Model (all values SIMULATED, see docs/SHAHEEN_EV.md and docs/SIM_MODELS.md):
//  * Power = min(charger kW, vehicle kW) x curve(soc). The curve is the usual
//    constant-current / constant-voltage shape: a short soft start, a flat
//    "fast" phase up to 80 % state of charge, then a taper that falls to ~8 %
//    of peak power at 100 %. So "fast to 80 %, slower after".
//  * Energy into the battery = power x efficiency (AC 0.90, DC 0.93); the
//    meter (and the bill) counts grid-side kWh.
//  * Tariffs are SIMULATED illustrative numbers, not PSO prices.
//  * Simulated time runs faster than wall time (TIME_SCALE) so an exhibition
//    visitor can watch a session finish; every screen says so.

export const TIME_SCALE = 10; // simulated seconds per real second for charging sessions
export const CC_LIMIT = 0.8;  // fast phase ends here

/** Charger catalogue (SIMULATED tariffs, PKR per kWh). */
export const CHARGER_TYPES = {
  dc: { kind: 'dc', label: 'Electro DC fast', kw: 120, tariff: 78, connector: 'CCS2', eff: 0.93 },
  dcShaheen: { kind: 'dc', label: 'Electro DC (Shaheen)', kw: 60, tariff: 78, connector: 'CCS2', eff: 0.93 },
  ac: { kind: 'ac', label: 'AC Type 2', kw: 11, tariff: 58, connector: 'Type 2', eff: 0.9 },
  acShaheen: { kind: 'ac', label: 'AC Type 2 (Shaheen)', kw: 7.4, tariff: 58, connector: 'Type 2', eff: 0.9 },
  scooter: { kind: 'scooter', label: 'E-scooty dock', kw: 1.5, tariff: 58, connector: 'Scooter 3-pin', eff: 0.88 },
};

/** Vehicle battery catalogue (invented, typical sizes). */
export const VEHICLES = {
  hatchEV: { batteryKwh: 40, acKw: 7.4, dcKw: 50 },
  sedanEV: { batteryKwh: 60, acKw: 11, dcKw: 100 },
  suvEV: { batteryKwh: 75, acKw: 11, dcKw: 150 },
  escooty: { batteryKwh: 1.8, acKw: 1.5, dcKw: 1.5 },
};

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** Fraction of peak power accepted at a state of charge (0..1). */
export function curve(soc) {
  soc = clamp(soc);
  if (soc < 0.05) return 0.75 + 5 * soc;            // soft start 0.75 -> 1.0
  if (soc <= CC_LIMIT) return 1 - (soc - 0.05) * 0.08; // nearly flat fast phase (slight sag with voltage)
  const x = (soc - CC_LIMIT) / (1 - CC_LIMIT);       // 0..1 across the taper
  const top = 1 - (CC_LIMIT - 0.05) * 0.08;
  return Math.max(0.08, top * Math.pow(1 - x, 1.6) + 0.08 * x);
}

/** Power (kW) drawn at a state of charge for a charger/vehicle pair. */
export function powerAt(soc, chargerKw, vehicleKw = Infinity) {
  return Math.min(chargerKw, vehicleKw) * curve(soc);
}

/** Seconds (simulated) to go from soc a to soc b. Integrates the curve numerically. */
export function secondsBetween(a, b, batteryKwh, peakKw, eff = 0.92) {
  if (b <= a) return 0;
  let t = 0; const n = 60; const h = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const s = a + h * (i + 0.5);
    const kw = peakKw * curve(s) * eff;
    t += (h * batteryKwh) / Math.max(1e-6, kw) * 3600;
  }
  return t;
}

let sessionNo = 1000;
/**
 * A charging session. kind: 'dc'|'ac'|'scooter'.
 * opts: { bay, charger (CHARGER_TYPES entry or key), vehicle (VEHICLES entry or key), soc, target, plate, label, now }
 */
export function createSession(opts = {}) {
  const ch = typeof opts.charger === 'string' ? CHARGER_TYPES[opts.charger] : opts.charger || CHARGER_TYPES.ac;
  const vh = typeof opts.vehicle === 'string' ? VEHICLES[opts.vehicle] : opts.vehicle || VEHICLES.sedanEV;
  const vehicleKw = ch.kind === 'dc' ? vh.dcKw : vh.acKw;
  const soc = clamp(opts.soc ?? 0.3);
  const target = clamp(opts.target ?? (ch.kind === 'dc' ? 0.8 : ch.kind === 'scooter' ? 0.9 : 1), soc, 1);
  return {
    id: opts.id || `S${++sessionNo}`,
    bay: opts.bay ?? null,
    kind: ch.kind,
    charger: ch,
    batteryKwh: vh.batteryKwh,
    peakKw: Math.min(ch.kw, vehicleKw),
    soc, soc0: soc, target,
    kwh: 0,          // grid-side energy metered
    cost: 0,         // PKR (SIMULATED tariff)
    kw: 0,
    elapsed: 0,      // simulated seconds
    state: 'charging', // 'charging' | 'complete' | 'stopped'
    plate: opts.plate || null,
    label: opts.label || null,
    startedAt: opts.now ?? 0,
  };
}

/** Advance a session by dt simulated seconds. Returns true if the state changed. */
export function stepSession(s, dt) {
  if (s.state !== 'charging' || dt <= 0) { s.kw = 0; return false; }
  let left = dt;
  // sub-step so the taper is integrated smoothly even with big dt
  while (left > 0 && s.state === 'charging') {
    const h = Math.min(left, 20);
    const kw = s.peakKw * curve(s.soc);
    const stored = kw * s.charger.eff * h / 3600; // kWh into the battery
    s.soc = Math.min(s.target, s.soc + stored / s.batteryKwh);
    s.kwh += kw * h / 3600;
    s.kw = kw;
    s.elapsed += h;
    left -= h;
    if (s.soc >= s.target - 1e-6) { s.soc = s.target; s.state = 'complete'; s.kw = 0; }
  }
  s.cost = s.kwh * s.charger.tariff;
  return s.state !== 'charging';
}

export function stopSession(s) { if (s.state === 'charging') s.state = 'stopped'; s.kw = 0; return s; }

/** Simulated minutes left to the session target. */
export function minutesLeft(s) {
  if (s.state !== 'charging') return 0;
  return Math.ceil(secondsBetween(s.soc, s.target, s.batteryKwh, s.peakKw, s.charger.eff) / 60);
}

/** The live card text, e.g. "your scooter is 64 % charged, 18 min left". */
export function sessionCard(s, noun) {
  const n = noun || (s.kind === 'scooter' ? 'scooter' : 'car');
  const pct = Math.round(s.soc * 100);
  const min = minutesLeft(s);
  const text = s.state === 'charging'
    ? `your ${n} is ${pct} % charged, ${min} min left`
    : s.state === 'complete' ? `your ${n} is ${pct} % charged, ready to go` : `charging stopped at ${pct} %`;
  return { id: s.id, bay: s.bay, pct, minutes: min, kwh: +s.kwh.toFixed(2), cost: Math.round(s.cost), kw: +s.kw.toFixed(1), state: s.state, text, simulated: true };
}

/** Plain snapshot (for APIs, the phone app and tests). */
export function snapshot(s) {
  return { id: s.id, bay: s.bay, kind: s.kind, charger: s.charger.label, soc: s.soc, target: s.target, kwh: s.kwh, cost: s.cost, kw: s.kw,
    minutesLeft: minutesLeft(s), state: s.state, plate: s.plate, elapsed: s.elapsed, simulated: true };
}

/* ---------------- e-scooty battery-swap cabinet ---------------- */
// Each slot holds a removable 1.8 kWh pack (or is empty). Packs charge in the
// cabinet at slotKw on the same curve. States per slot:
//   'empty'     no pack
//   'charging'  pack below READY
//   'ready'     pack >= READY (green on the screen; can be swapped out)
//   'reserved'  ready pack held for an app reservation
export const READY = 0.95;

export function createSwapCabinet({ slots = 8, rng = () => 0.5, slotKw = 0.6, batteryKwh = 1.8 } = {}) {
  const cab = { slots: [], slotKw, batteryKwh, swaps: 0 };
  for (let i = 0; i < slots; i++) {
    const r = rng();
    cab.slots.push(i === slots - 1 && slots > 3 ? { no: i + 1, soc: null, reserved: false } : { no: i + 1, soc: r < 0.45 ? 0.96 + r * 0.08 : 0.15 + r * 1.6 * 0.5, reserved: false });
  }
  for (const s of cab.slots) if (s.soc !== null) s.soc = clamp(s.soc);
  return cab;
}

export function slotState(slot) {
  if (slot.soc === null) return 'empty';
  if (slot.reserved) return 'reserved';
  return slot.soc >= READY ? 'ready' : 'charging';
}

export function stepCabinet(cab, dt) {
  for (const s of cab.slots) {
    if (s.soc === null || s.soc >= 1) continue;
    const kw = cab.slotKw * curve(s.soc);
    s.soc = Math.min(1, s.soc + kw * 0.9 * dt / 3600 / cab.batteryKwh);
  }
}

/** Minutes until a slot's pack is ready (simulated). */
export function slotMinutes(cab, slot) {
  if (slot.soc === null || slot.soc >= READY) return 0;
  return Math.ceil(secondsBetween(slot.soc, READY, cab.batteryKwh, cab.slotKw, 0.9) / 60);
}

/** Reserve the fullest ready pack. Returns the slot or null. */
export function reservePack(cab) {
  let best = null;
  for (const s of cab.slots) if (slotState(s) === 'ready' && (!best || s.soc > best.soc)) best = s;
  if (best) best.reserved = true;
  return best;
}

/**
 * Swap: the rider's depleted pack (incomingSoc) goes into an empty slot (or the
 * slot just emptied) and the fullest ready (or reserved) pack comes out.
 * Returns { ok, out: {slot, soc}, in: {slot, soc} } or { ok:false, reason }.
 */
export function swapPack(cab, incomingSoc = 0.12) {
  let out = cab.slots.find((s) => s.reserved && s.soc !== null);
  if (!out) for (const s of cab.slots) if (slotState(s) === 'ready' && (!out || s.soc > out.soc)) out = s;
  if (!out) return { ok: false, reason: 'No charged pack is ready yet' };
  const outSoc = out.soc;
  out.soc = null; out.reserved = false;
  const dest = cab.slots.find((s) => s.soc === null && s !== out) || out;
  dest.soc = clamp(incomingSoc);
  cab.swaps++;
  return { ok: true, out: { slot: out.no, soc: outSoc }, in: { slot: dest.no, soc: dest.soc } };
}

/* ---------------- bays and reservations ---------------- */
/** A tiny bay book: bays [{id, kind}] -> reserve(kind) picks the first free bay of that kind. */
export function createBayBook(bays) {
  const list = bays.map((b) => ({ ...b, status: 'free', reservation: null, session: null }));
  let resNo = 500;
  return {
    bays: list,
    get: (id) => list.find((b) => b.id === id),
    free: (kind) => list.filter((b) => b.status === 'free' && (!kind || b.kind === kind)),
    reserve(kind, who = 'App user') {
      const b = list.find((x) => x.status === 'free' && (!kind || x.kind === kind));
      if (!b) return null;
      b.status = 'reserved'; b.reservation = { id: `R${++resNo}`, who, bay: b.id };
      return b;
    },
    occupy(id, session) { const b = this.get(id); if (!b) return null; b.status = 'charging'; b.session = session; return b; },
    release(id) { const b = this.get(id); if (!b) return null; b.status = 'free'; b.session = null; b.reservation = null; return b; },
  };
}
