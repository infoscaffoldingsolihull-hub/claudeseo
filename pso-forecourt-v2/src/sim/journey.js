// CUSTOMER JOURNEY (R27). Pure state machine + KPI statistics. No THREE, no DOM.
// Every NPC customer (and the player when driving) passes these steps; the runtime (src/traffic/customers.js)
// moves the vehicle and calls journey.to(step, t, info). Dwell model: see docs/TRAFFIC_AND_PEOPLE.md.
export const STEPS = ['decide', 'indicate', 'turnIn', 'recognise', 'lane', 'queue', 'pump', 'fuel', 'pay', 'extras', 'exit', 'merge', 'done'];
export const STEP_LABEL = {
  decide: 'Decides to stop', indicate: 'Indicator on, slows', turnIn: 'Turns in at IN', recognise: 'Plate recognised at the gantry',
  lane: 'Follows the lane guide', queue: 'Queues', pump: 'At the pump: engine off, window down', fuel: 'Fuelling (attendant)',
  pay: 'Pays, receipt', extras: 'Extras (order / shop / wash)', exit: 'Leaves via OUT gantry', merge: 'Indicator on, merges', done: 'Journey complete',
};
export const GRADES = ['premier', 'hioctane', 'diesel'];
export const PAYMENTS = ['Cash', 'Card', 'Raast QR', 'Fuelink', 'DIGICASH'];
const pick = (r, a) => a[Math.floor(r() * a.length)];

/**
 * Decide a visit plan. ctx: { kind:'car'|'moto'|'ev', hour, gender:'m'|'f', diesel:boolean, capacity:{fast, car, moto, shaheen, ev, wash, parking} }
 * Returns null when the customer drives past (no capacity / no need).
 */
export function planVisit(rng, c = {}) {
  const kind = c.kind || 'car';
  const cap = c.capacity || {};
  const prepaid = rng() < 0.22; // PSO app or Fuelink card -> Fast Lane
  const optedIn = prepaid || rng() < 0.18;
  let lane;
  if (kind === 'ev') lane = cap.ev === false ? null : 'ev';
  else if (kind === 'moto') lane = cap.moto === false ? null : 'moto';
  else if (c.gender === 'f' && rng() < 0.55 && cap.shaheen !== false) lane = 'shaheen';
  else if (prepaid && cap.fast !== false) lane = 'fast';
  else lane = cap.car === false ? null : 'car';
  if (!lane) return null;
  const r = rng();
  const extras = lane === 'ev' ? (rng() < 0.6 ? 'lounge' : 'none')
    : kind === 'moto' ? (rng() < 0.15 ? 'park' : 'none')
    : r < 0.2 ? 'kiosk' : r < 0.32 ? (cap.parking === false ? 'kiosk' : 'park') : r < 0.4 ? (cap.wash === false ? 'none' : 'wash') : 'none';
  const litres = kind === 'moto' ? 2 + Math.floor(rng() * 5) : 8 + Math.floor(rng() * 28);
  return {
    kind, lane, prepaid, optedIn, extras,
    grade: c.diesel ? 'diesel' : rng() < 0.72 ? 'premier' : 'hioctane',
    preset: rng() < 0.55 ? { amount: kind === 'moto' ? pick(rng, [500, 700, 1000]) : pick(rng, [2000, 3000, 5000, 7000]) } : { litres },
    litres, payment: prepaid ? pick(rng, ['Fuelink', 'DIGICASH']) : pick(rng, PAYMENTS),
    helmetCare: kind === 'moto' && rng() < 0.6,
    parkFor: 90 + rng() * 150, // s spent in shop / café / washroom / park when parking
  };
}

/** Timed fall-back service (no forecourt service available): fuel stop length in s. */
export function fallbackServiceTime(plan, rng) { return plan.kind === 'moto' ? 55 + rng() * 30 : 105 + rng() * 30; }

/** Expected dwell components (s) of a fuel-only car visit; median ≈ 200 s (capstone report §1.2). */
export function dwellModel(rng) {
  const gateToPump = 30 + rng() * 25;      // from IN gantry to the pump incl. a short queue
  const greetToNozzle = 18 + rng() * 10;   // greeting, static pad, nozzle lift, zero check
  const fuel = 55 + rng() * 60;            // 30–35 L at ~0.6 L/s, auto shut-off
  const pay = 12 + rng() * 18;             // receipt / card / QR
  const toGate = 20 + rng() * 15;          // to the OUT gantry
  return { gateToPump, greetToNozzle, fuel, pay, toGate, total: gateToPump + greetToNozzle + fuel + pay + toGate };
}

let JID = 0;
export function createJourney(plan, t0 = 0, who = {}) {
  const j = {
    id: ++JID, plan, who, step: 'decide', t0, tGate: null, tOut: null, tEnd: null,
    log: [{ step: 'decide', t: t0, info: `${who.kind || plan.kind} ${who.plate || ''} plans ${plan.lane}${plan.extras !== 'none' ? ' + ' + plan.extras : ''}` }],
    order: null, island: null, point: null,
    to(step, t, info = '') {
      if (!STEPS.includes(step)) throw new Error('bad step ' + step);
      if (STEPS.indexOf(step) < STEPS.indexOf(j.step)) return false; // never go backwards
      j.step = step; j.log.push({ step, t, info });
      if (step === 'recognise') j.tGate = t;
      if (step === 'exit') j.tOut = t;
      if (step === 'done') j.tEnd = t;
      return true;
    },
    elapsed: (t) => t - j.t0,
    /** Forecourt dwell = IN gantry to OUT gantry. */
    dwell: () => (j.tGate !== null && j.tOut !== null ? j.tOut - j.tGate : null),
  };
  return j;
}

export function median(a) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

/** KPI aggregator read by the KPI board (C14). now() returns simulation seconds. */
export function createJourneyStats(now = () => 0) {
  const done = [], active = new Set(), log = [];
  const queues = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const ordersByChannel = {};
  let carWindow = 0, fuelOnly = [];
  const S = {
    active, done, queues,
    start(j) { active.add(j); },
    step(j, step, info) { log.push({ id: j.id, plate: j.who.plate, step, t: Math.round(now()), info }); if (log.length > 400) log.splice(0, log.length - 400); },
    order(channel) { ordersByChannel[channel] = (ordersByChannel[channel] || 0) + 1; },
    delivered() { carWindow++; },
    finish(j) { active.delete(j); done.push(j); if (j.plan.extras === 'none' && j.plan.kind !== 'ev' && j.dwell() !== null) fuelOnly.push(j.dwell()); if (done.length > 2000) done.shift(); },
    stats() {
      const t = Math.max(60, now());
      const comp = done.length;
      const d = done.map((j) => j.dwell()).filter((x) => x !== null);
      const share = (f) => (comp ? Math.round((done.filter(f).length / comp) * 100) : 0);
      return {
        vehiclesPerHour: Math.round((comp / t) * 3600), completed: comp, active: active.size,
        medianDwell: Math.round(median(d)), medianDwellFuelOnly: Math.round(median(fuelOnly)),
        queueByIsland: { ...queues }, ordersByChannel: { ...ordersByChannel },
        attachRate: share((j) => j.plan.extras === 'kiosk' || j.plan.extras === 'park' || j.plan.extras === 'lounge'),
        carWindowDeliveries: carWindow, fastLaneShare: share((j) => j.plan.lane === 'fast'), shaheenUse: done.filter((j) => j.plan.lane === 'shaheen').length,
        evUse: done.filter((j) => j.plan.lane === 'ev').length, simulated: true, log: log.slice(-60),
      };
    },
  };
  return S;
}
