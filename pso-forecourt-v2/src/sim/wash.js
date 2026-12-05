// AUTOWASH STATE MACHINE (pure: no THREE, no DOM).
// A tunnel wash: the car pays at the kiosk, is loaded onto the conveyor, then
// rides through the arches at conveyor speed. Each arch is a stage that is
// "active" while the car is under it. After the dryer the car leaves the
// conveyor and stops in the hand-finish bay where staff wipe the mirrors.
//
//   const m = createWashMachine({ speed });
//   const job = m.start({ id, length })       // queue a car; returns job
//   m.tick(dt) -> events [{type:'stage', job, stage, prev}] | [{type:'done', job}]
//   job.s  distance (m) from the conveyor load point, job.stage (id), job.dirt (1..0), job.foam (0..1), job.wet (0..1)
//
// Distances are metres along the tunnel from the load point (the world maps s to z = Z0 - s,
// Z0 three metres inside the entry of ROUTES.washTunnel; FINISH_S lands on its exit point).

/**
 * Stage table. s0..s1 is the stretch of conveyor under the arch. litres = applied water per car.
 * reuse = share of that stage's water that may come from the reclaim loop (filtered wash water):
 * the pre-soak runs fully on reclaim; high-pressure jets mix reclaim with fresh for the final
 * pass; foam chemistry needs mostly fresh make-up water; brushes are lubricated with reclaim; the
 * wax arch is chemical + fresh only. soft = needs low-TDS water (the RO spot-free rinse): the only
 * stage harvested rainwater is plumbed to.
 */
export const WASH_STAGES = [
  { id: 'pay', name: 'Payment', urdu: 'ادائیگی', dur: 4, litres: 0, color: '#FFD520' },
  { id: 'conveyor', name: 'Conveyor loading', urdu: 'کنویئر', dur: 4, s0: -3, s1: 0, litres: 0, color: '#9fb4c8' },
  { id: 'presoak', name: 'Pre-soak', urdu: 'پری سوک', s0: 0, s1: 2.5, litres: 14, reclaimable: true, reuse: 1.0, color: '#7fd3ff' },
  { id: 'highpressure', name: 'High-pressure jets', urdu: 'ہائی پریشر', s0: 2.5, s1: 5.5, litres: 55, reclaimable: true, reuse: 0.7, color: '#2f9bff' },
  { id: 'foam', name: 'Triple-foam curtains', urdu: 'ٹرپل فوم', s0: 5.5, s1: 8.5, litres: 18, reclaimable: true, reuse: 0.4, color: '#ff4fa3' },
  { id: 'brushes', name: 'Soft-cloth brushes', urdu: 'برش', s0: 8.5, s1: 13, litres: 38, reclaimable: true, reuse: 0.85, color: '#00A65A' },
  { id: 'wax', name: 'Wax arch', urdu: 'ویکس', s0: 13, s1: 15.5, litres: 9, reclaimable: false, reuse: 0, color: '#ffb400' },
  { id: 'rinse', name: 'Spot-free rinse', urdu: 'اسپاٹ فری رنس', s0: 15.5, s1: 17.5, litres: 24, reclaimable: false, reuse: 0, soft: true, color: '#c8f4ff' },
  { id: 'dryer', name: 'Air-blade dryer', urdu: 'ڈرائر', s0: 17.5, s1: 21, litres: 0, color: '#ffffff' },
  { id: 'finish', name: 'Hand finish', urdu: 'ہاتھ سے فنش', dur: 10, s0: 21, s1: 25, litres: 0, color: '#12509E' },
];
export const STAGE_IDS = WASH_STAGES.map((s) => s.id);
export const TUNNEL_END = 21;     // conveyor end (car leaves the conveyor here)
export const FINISH_S = 25;       // where the car stops in the hand-finish bay
export const LITRES_PER_CAR = WASH_STAGES.reduce((a, s) => a + s.litres, 0);
/** Share of the per-car water the reclaim loop can supply at most, and the soft (rain-fed) share. */
export const RECLAIM_SHARE = WASH_STAGES.reduce((a, s) => a + s.litres * (s.reuse || 0), 0) / LITRES_PER_CAR;
export const SOFT_SHARE = WASH_STAGES.reduce((a, s) => a + (s.soft ? s.litres : 0), 0) / LITRES_PER_CAR;
export const stageById = (id) => WASH_STAGES.find((s) => s.id === id);

/** Stage at a conveyor distance s (only for conveyor stages). */
export function stageAt(s) {
  if (s < 0) return 'conveyor';
  for (const st of WASH_STAGES) if (st.s1 !== undefined && st.s0 >= 0 && s >= st.s0 && s < st.s1) return st.id;
  return s >= TUNNEL_END ? 'finish' : 'dryer';
}

/** Clean/foam/wet/wax state of the car body as a pure function of stage and progress k (0..1). */
export function surfaceAt(stage, k = 0) {
  switch (stage) {
    case 'presoak': return { dirt: 1 - 0.15 * k, foam: 0, wet: k, wax: 0 };
    case 'highpressure': return { dirt: 0.85 - 0.35 * k, foam: 0, wet: 1, wax: 0 };
    case 'foam': return { dirt: 0.5, foam: k, wet: 1, wax: 0 };
    case 'brushes': return { dirt: 0.5 - 0.45 * k, foam: 1 - 0.7 * k, wet: 1, wax: 0 };
    case 'wax': return { dirt: 0.05, foam: 0.3 * (1 - k), wet: 1, wax: k };
    case 'rinse': return { dirt: 0.05 * (1 - k), foam: 0, wet: 1, wax: 1 };
    case 'dryer': return { dirt: 0, foam: 0, wet: 1 - 0.85 * k, wax: 1 };
    case 'finish': return { dirt: 0, foam: 0, wet: 0.15 * (1 - k), wax: 1 };
    default: return { dirt: 1, foam: 0, wet: 0, wax: 0 }; // pay, conveyor, idle
  }
}

export function createWashMachine({ speed = 0.55, queueMax = 4 } = {}) {
  const queue = [];
  let seq = 0;
  const m = {
    speed, queue, current: null, washed: 0,
    /** Queue a car. Returns the job or null if the queue is full. */
    start(info = {}) {
      if (queue.length + (m.current ? 1 : 0) >= queueMax) return null;
      const job = { id: info.id || `W${++seq}`, info, stage: null, t: 0, s: -3, k: 0, dirt: 1, foam: 0, wet: 0, wax: 0, done: false, log: [] };
      queue.push(job);
      return job;
    },
    busy: () => !!m.current,
    /** Advance by dt seconds. Returns events. */
    tick(dt) {
      const ev = [];
      if (!m.current && queue.length) { m.current = queue.shift(); set(m.current, 'pay', ev); }
      const j = m.current; if (!j) return ev;
      j.t += dt;
      const st = stageById(j.stage);
      if (j.stage === 'pay') { j.k = Math.min(1, j.t / st.dur); if (j.t >= st.dur) set(j, 'conveyor', ev); }
      else if (j.stage === 'finish') {
        // roll from the conveyor end to the finish stop, then dwell
        if (j.s < FINISH_S) j.s = Math.min(FINISH_S, j.s + dt * 1.2);
        j.k = Math.min(1, j.t / (st.dur + (FINISH_S - TUNNEL_END) / 1.2));
        if (j.k >= 1) { j.done = true; m.current = null; m.washed++; ev.push({ type: 'done', job: j }); return ev; }
      } else {
        j.s += dt * (j.stage === 'conveyor' ? m.speed * 1.2 : m.speed);
        const want = stageAt(j.s);
        const cur = stageById(j.stage);
        j.k = cur.s1 !== undefined ? Math.max(0, Math.min(1, (j.s - cur.s0) / (cur.s1 - cur.s0))) : 0;
        if (want !== j.stage) set(j, want, ev);
      }
      Object.assign(j, surfaceAt(j.stage, j.k));
      return ev;
    },
    /** Order check used by tests and the e2e log. */
    order: () => STAGE_IDS.slice(),
  };
  function set(j, id, ev) {
    const prev = j.stage; j.stage = id; j.t = 0; j.k = 0;
    j.log.push(id);
    ev.push({ type: 'stage', job: j, stage: id, prev, litres: stageById(id).litres, reclaimable: !!stageById(id).reclaimable, reuse: stageById(id).reuse || 0, soft: !!stageById(id).soft });
  }
  return m;
}
