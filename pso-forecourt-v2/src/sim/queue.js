// FORECOURT QUEUE MODEL. Pure. One queue per lane (island side, moto, Shaheen, EV...).
// Members wait at slots behind the service point: slot i is at path distance stopS - i*spacing.
// They creep forward when the slot ahead frees, and switch the engine off when the expected wait is long.
export function createQueue({ id = 'q', stopS = 0, spacing = 6.5, capacity = 4, serviceTime = 150, engineOffAfter = 45 } = {}) {
  const members = []; // {id, joined, length}
  const q = {
    id, members, capacity, spacing, stopS,
    get length() { return members.length; },
    full: () => members.length >= capacity,
    join(mid, t = 0, length = 4.5) { if (members.find((m) => m.id === mid)) return q.indexOf(mid); members.push({ id: mid, joined: t, length }); return members.length - 1; },
    leave(mid) { const i = members.findIndex((m) => m.id === mid); if (i >= 0) members.splice(i, 1); return i >= 0; },
    indexOf: (mid) => members.findIndex((m) => m.id === mid),
    head: () => members[0]?.id ?? null,
    /** Path distance where this member should stand (front bumper reference). */
    slotS(mid) { const i = q.indexOf(mid); if (i < 0) return null; let s = stopS; for (let k = 0; k < i; k++) s -= Math.max(spacing, members[k].length + 2.2); return s; },
    /** Expected wait (s) for a member given the average service time of the lane. */
    expectedWait(mid) { const i = q.indexOf(mid); return i < 0 ? 0 : i * serviceTime; },
    /** Engine off when stationary for a while in a queue with a long expected wait (§WS10.4 step 3). */
    engineOff(mid, stationaryFor) { const i = q.indexOf(mid); return i >= 1 && stationaryFor > engineOffAfter && q.expectedWait(mid) > 60; },
    /** Creep rule: only move up when the free gap to the new slot exceeds `min` metres (avoids jittery inching). */
    shouldCreep(currentS, mid, min = 1.5) { const s = q.slotS(mid); return s !== null && s - currentS > min; },
  };
  return q;
}
