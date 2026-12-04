// CARE MODELS (pure: no THREE, no DOM). SIMULATED.
//  1. createCareShop()   — PSO AutoCare: three bays, a queue, varied jobs broken into steps
//                          (oil change with Carient: drain, filter, pour, dipstick, next-service sticker).
//  2. createCleaningLog() — the washroom standard (Rec. d): a 30-minute cleaning round, QR ratings,
//                          and dispatch on a low rating. Drives the live cleanliness-log screen.
// Times are GAME seconds (AutoCare) and GAME minutes since midnight (cleaning log).

/** Step: dur (game s), at (where the mechanic stands), tool (in hand), lift (0 down, 1 raised), pose. */
export const JOB_TYPES = {
  oil: {
    name: 'Oil change · Carient', short: 'oil change', bay: 'lift',
    steps: [
      { id: 'drive-in', name: 'Car in', dur: 50, at: 'front', pose: 'wave', lift: 0 },
      { id: 'raise', name: 'Lifting', dur: 40, at: 'post', pose: 'point', lift: 1 },
      { id: 'drain', name: 'Draining old oil', dur: 220, at: 'under', pose: 'reach', tool: 'wrench', lift: 1, fx: 'drain' },
      { id: 'filter', name: 'New oil filter', dur: 150, at: 'under', pose: 'reach', tool: 'filter', lift: 1 },
      { id: 'lower', name: 'Lowering', dur: 40, at: 'post', pose: 'point', lift: 0 },
      { id: 'pour', name: 'Pouring Carient', dur: 140, at: 'bonnet', pose: 'pour', tool: 'jug', lift: 0, fx: 'pour', bonnet: true },
      { id: 'dipstick', name: 'Dipstick check', dur: 50, at: 'bonnet', pose: 'reach', tool: 'dipstick', lift: 0, bonnet: true },
      { id: 'sticker', name: 'Next-service sticker', dur: 40, at: 'windscreen', pose: 'wipe', tool: 'sticker', lift: 0 },
      { id: 'drive-out', name: 'Ready', dur: 50, at: 'front', pose: 'wave', lift: 0 },
    ],
  },
  tyre: {
    name: 'Tyre change + balance', short: 'tyres', bay: 'lift',
    steps: [
      { id: 'drive-in', name: 'Car in', dur: 50, at: 'front', pose: 'wave', lift: 0 },
      { id: 'raise', name: 'Lifting', dur: 40, at: 'post', pose: 'point', lift: 0.45 },
      { id: 'wheel-off', name: 'Wheel off', dur: 90, at: 'wheel', pose: 'crouch', tool: 'impact', lift: 0.45, wheelOff: true },
      { id: 'changer', name: 'Tyre changer', dur: 160, at: 'changer', pose: 'reach', tool: 'lever', lift: 0.45, wheelOff: true, fx: 'changer' },
      { id: 'balance', name: 'Wheel balancer', dur: 110, at: 'balancer', pose: 'point', lift: 0.45, wheelOff: true, fx: 'balancer' },
      { id: 'wheel-on', name: 'Wheel on · torque', dur: 90, at: 'wheel', pose: 'crouch', tool: 'impact', lift: 0.45 },
      { id: 'lower', name: 'Lowering', dur: 40, at: 'post', pose: 'point', lift: 0 },
      { id: 'drive-out', name: 'Ready', dur: 50, at: 'front', pose: 'wave', lift: 0 },
    ],
  },
  battery: {
    name: 'Battery health test', short: 'battery test', bay: 'any',
    steps: [
      { id: 'drive-in', name: 'Car in', dur: 50, at: 'front', pose: 'wave', lift: 0 },
      { id: 'bonnet', name: 'Bonnet up', dur: 30, at: 'bonnet', pose: 'reach', lift: 0, bonnet: true },
      { id: 'test', name: 'Load test', dur: 150, at: 'bonnet', pose: 'phone', tool: 'tester', lift: 0, bonnet: true, fx: 'tester' },
      { id: 'terminals', name: 'Clean terminals', dur: 90, at: 'bonnet', pose: 'wipe', tool: 'brush', lift: 0, bonnet: true },
      { id: 'drive-out', name: 'Ready', dur: 50, at: 'front', pose: 'wave', lift: 0 },
    ],
  },
  obd: {
    name: 'OBD diagnostics', short: 'diagnostics', bay: 'any',
    steps: [
      { id: 'drive-in', name: 'Car in', dur: 50, at: 'front', pose: 'wave', lift: 0 },
      { id: 'plug', name: 'OBD plug-in', dur: 40, at: 'door', pose: 'crouch', tool: 'tablet', lift: 0 },
      { id: 'scan', name: 'Scanning codes', dur: 180, at: 'door', pose: 'phone', tool: 'tablet', lift: 0, fx: 'obd' },
      { id: 'report', name: 'Report to customer', dur: 70, at: 'front', pose: 'talk', tool: 'tablet', lift: 0 },
      { id: 'drive-out', name: 'Ready', dur: 50, at: 'front', pose: 'wave', lift: 0 },
    ],
  },
  brake: {
    name: 'Brake check', short: 'brake check', bay: 'lift',
    steps: [
      { id: 'drive-in', name: 'Car in', dur: 50, at: 'front', pose: 'wave', lift: 0 },
      { id: 'raise', name: 'Lifting', dur: 40, at: 'post', pose: 'point', lift: 0.45 },
      { id: 'wheel-off', name: 'Wheel off', dur: 90, at: 'wheel', pose: 'crouch', tool: 'impact', lift: 0.45, wheelOff: true },
      { id: 'inspect', name: 'Pads + discs measured', dur: 140, at: 'wheel', pose: 'crouch', tool: 'gauge', lift: 0.45, wheelOff: true },
      { id: 'wheel-on', name: 'Wheel on · torque', dur: 90, at: 'wheel', pose: 'crouch', tool: 'impact', lift: 0.45 },
      { id: 'lower', name: 'Lowering', dur: 40, at: 'post', pose: 'point', lift: 0 },
      { id: 'drive-out', name: 'Ready', dur: 50, at: 'front', pose: 'wave', lift: 0 },
    ],
  },
};
export const JOB_IDS = Object.keys(JOB_TYPES);
export const VEHICLE_KINDS = ['sedan', 'hatchback', 'SUV', 'compact sedan', 'pickup', 'crossover'];
export const jobDuration = (type) => JOB_TYPES[type].steps.reduce((a, s) => a + s.dur, 0);

/** AutoCare scheduler. rng: seeded () => [0,1). */
export function createCareShop({ bays = 3, rng = () => 0.5, idleGap = 40, autoFill = true } = {}) {
  let seq = 0, rot = 0;
  const shop = {
    bays: Array.from({ length: bays }, (_, i) => ({ no: i + 1, job: null, idle: idleGap * (i + 0.5) })),
    queue: [], done: [],
    /** Book a job. job: { type, vehicle, plate, customer, source }. Returns the job with its queue position. */
    book(job = {}) {
      const type = JOB_TYPES[job.type] ? job.type : 'oil';
      const j = { id: `J${++seq}`, type, vehicle: job.vehicle || VEHICLE_KINDS[Math.floor(rng() * VEHICLE_KINDS.length)], plate: job.plate || null,
        customer: job.customer || 'Walk-in', source: job.source || 'counter', step: -1, t: 0, total: jobDuration(type), elapsed: 0, bay: null,
        odometer: job.odometer || Math.round(30000 + rng() * 90000) };
      shop.queue.push(j);
      return j;
    },
    /** Advance by dt game seconds. Returns events [{type:'start'|'step'|'done', bay, job, step}]. */
    tick(dt) {
      const ev = [];
      for (const b of shop.bays) {
        if (!b.job) {
          b.idle += dt;
          // booked jobs first; a lift job waits for a bay with a lift (all three have lifts)
          const qi = shop.queue.findIndex(() => true);
          if (qi >= 0 && b.idle > 6) { b.job = shop.queue.splice(qi, 1)[0]; startJob(b, ev); }
          else if (autoFill && b.idle > idleGap) {
            // background customers: vary the job so the three bays are never all doing the same thing
            const busy = shop.bays.filter((x) => x.job).map((x) => x.job.type);
            const pool = JOB_IDS.filter((t) => !busy.includes(t));
            const type = pool[(rot++ + Math.floor(rng() * pool.length)) % pool.length] || 'oil';
            b.job = shop.book({ type, source: 'drive-up' }); shop.queue.pop(); startJob(b, ev);
          }
          continue;
        }
        const j = b.job, steps = JOB_TYPES[j.type].steps;
        j.t += dt; j.elapsed += dt;
        while (j.step < steps.length && j.t >= steps[j.step].dur) {
          j.t -= steps[j.step].dur; j.step++;
          if (j.step >= steps.length) { ev.push({ type: 'done', bay: b.no, job: j }); shop.done.push(j); if (shop.done.length > 20) shop.done.shift(); b.job = null; b.idle = 0; break; }
          ev.push({ type: 'step', bay: b.no, job: j, step: steps[j.step] });
        }
      }
      return ev;
    },
    /** Minutes left on a job (rounded up), for the board. */
    minutesLeft: (j) => Math.max(0, Math.ceil((j.total - j.elapsed) / 60)),
    currentStep: (j) => JOB_TYPES[j.type].steps[Math.max(0, Math.min(j.step, JOB_TYPES[j.type].steps.length - 1))],
    /** Queue position + estimated wait (game minutes) for a booked job. */
    eta(j) {
      const qi = shop.queue.indexOf(j); if (qi < 0) return 0;
      const free = shop.bays.map((b) => (b.job ? b.job.total - b.job.elapsed : 0)).sort((a, b) => a - b);
      let wait = free[0];
      for (let i = 0; i < qi; i++) wait += jobDuration(shop.queue[i].type) / shop.bays.length;
      return Math.ceil(wait / 60);
    },
    /** Board lines: "Bay 2: sedan · oil change · 12 min left". */
    board() {
      return shop.bays.map((b) => (b.job ? { bay: b.no, text: `Bay ${b.no}: ${b.job.vehicle} · ${JOB_TYPES[b.job.type].short} · ${shop.minutesLeft(b.job)} min left`, step: shop.currentStep(b.job).name, job: b.job }
        : { bay: b.no, text: `Bay ${b.no}: free`, step: 'Ready for the next car', job: null }));
    },
  };
  function startJob(b, ev) { const j = b.job; j.bay = b.no; j.step = 0; j.t = 0; b.idle = 0; ev.push({ type: 'start', bay: b.no, job: j, step: JOB_TYPES[j.type].steps[0] }); }
  return shop;
}

/** Next-service sticker text (5,000 km or 3 months, whichever first). */
export function nextService(odometer, dayOfYear = 150, year = 2026) {
  const d = new Date(Date.UTC(year, 0, 1) + (dayOfYear - 1 + 91) * 86400000);
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return { km: Math.round((odometer + 5000) / 100) * 100, date: `${d.getUTCDate()} ${mon} ${d.getUTCFullYear()}` };
}

/* ------------------------------------------------------------------ */
/* Washroom cleaning log (Rec. d)                                       */
/* ------------------------------------------------------------------ */
export const fmtMin = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

export function createCleaningLog({ intervalMin = 30, staff = ['Nadia', 'Imran'], rng = () => 0.5, nowMin = 600, seedRatings = 18 } = {}) {
  const log = {
    intervalMin, staff,
    entries: [],      // { at, by, reason, rooms }
    ratings: [],      // { at, stars, source }
    pending: null,    // dispatched task { at, reason }
    /** Record a completed clean. */
    clean(at, by, { reason = 'scheduled round', rooms = ['Men', 'Women', 'Accessible', 'Baby change'] } = {}) {
      const e = { at, by, reason, rooms }; log.entries.push(e); if (log.entries.length > 40) log.entries.shift();
      if (log.pending) log.pending = null;
      return e;
    },
    /** A QR rating 1..5. Returns { dispatch: bool } — a rating of 2 or less dispatches the cleaner. */
    rate(stars, at, { source = 'QR' } = {}) {
      const s = Math.max(1, Math.min(5, Math.round(stars)));
      log.ratings.push({ at, stars: s, source });
      const low = s <= 2;
      if (low) log.dispatch(`low rating (${s}★)`, at);
      return { dispatch: low, task: log.pending };
    },
    /** Send the cleaner now (once; repeated calls keep the first reason). */
    dispatch(reason, at) { if (!log.pending) log.pending = { at, reason }; return log.pending; },
    last: () => log.entries[log.entries.length - 1] || null,
    nextAt() { const l = log.last(); return l ? l.at + intervalMin : 0; },
    due: (now) => !!log.pending || now >= log.nextAt(),
    ratingToday() {
      if (!log.ratings.length) return 0;
      return Math.round(10 * log.ratings.reduce((a, r) => a + r.stars, 0) / log.ratings.length) / 10;
    },
    /** One-line summary for the screen. */
    summary(now) {
      const l = log.last();
      return {
        last: l ? fmtMin(l.at) : '--:--', by: l ? l.by : '—', next: fmtMin(log.nextAt()), overdue: now > log.nextAt() + 5,
        rating: log.ratingToday(), n: log.ratings.length, pending: log.pending,
        line: `Last cleaned ${l ? fmtMin(l.at) : '--:--'} by ${l ? l.by : '—'} · next check ${fmtMin(log.nextAt())} · rating today ${log.ratingToday().toFixed(1)}/5`,
      };
    },
    /** The station clock jumped (weather preset changed): shift every timestamp so "ago" stays true. */
    rebase(delta) { for (const e of log.entries) e.at += delta; for (const r of log.ratings) r.at += delta; if (log.pending) log.pending.at += delta; },
    /** Simulated background ratings from other visitors (mostly good when the round is on time). */
    visitorRating(now) {
      const late = Math.max(0, now - log.nextAt());
      const p = rng();
      const stars = late > 15 ? (p < 0.4 ? 3 : 4) : p < 0.6 ? 5 : p < 0.92 ? 4 : 3;
      return log.rate(stars, now, { source: 'visitor QR' });
    },
  };
  // start of the shift: the earlier rounds and today's ratings so far (SIMULATED)
  const rounds = 6;
  for (let i = rounds; i >= 1; i--) log.entries.push({ at: nowMin - i * intervalMin + Math.round(rng() * 6 - 3), by: staff[i % staff.length], reason: 'scheduled round', rooms: ['Men', 'Women', 'Accessible', 'Baby change'] });
  for (let i = 0; i < seedRatings; i++) { const p = rng(); log.ratings.push({ at: nowMin - (seedRatings - i) * 12, stars: p < 0.62 ? 5 : p < 0.9 ? 4 : 3, source: 'visitor QR' }); }
  return log;
}
