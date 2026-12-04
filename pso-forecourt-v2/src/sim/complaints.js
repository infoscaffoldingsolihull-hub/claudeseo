// COMPLAINT DESK with a published 24-hour response clock (Rec. e; SQ2 mean 3.00,
// the lowest-rated service item, capstone §4.4). Pure: time comes from now().
// The simulated duty supervisor acknowledges within ~30 s and answers within a few
// minutes of simulation time — far inside the 24 h promise.
export const SLA_S = 24 * 3600;
export const CATEGORIES = [
  { id: 'washroom', en: 'Washroom cleanliness' }, { id: 'staff', en: 'Staff behaviour' }, { id: 'fuel', en: 'Fuel quantity / quality' },
  { id: 'order', en: 'Food or order' }, { id: 'payment', en: 'Payment / card' }, { id: 'other', en: 'Something else' },
];
const REPLIES = {
  washroom: 'The cleaner has been sent and the washroom log updated. Thank you for telling us.',
  staff: 'I have spoken with the shift team and noted it for coaching. I am sorry for the experience.',
  fuel: 'We ran a density and 5-litre measure check on that dispenser: within tolerance. The result is on the Quality board.',
  order: 'Sorry about your order. A fresh one is on the house; show this ticket at the VIBE counter.',
  payment: 'The duplicate hold has been released by the bank; it disappears from your statement within 2 working days.',
  other: 'Thank you. I have logged this for the station manager and will follow up personally.',
};

export function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createComplaintDesk({ now = () => 0, emit = () => {}, rnd = () => 0.5, ackAfter = 30, answerMin = 120, answerMax = 300, supervisor = 'Duty supervisor' } = {}) {
  const tickets = [];
  let no = 1040;
  const desk = {
    tickets,
    open({ category = 'other', text = '', plate = null, source = 'app' } = {}) {
      if (!CATEGORIES.find((c) => c.id === category)) category = 'other';
      const t = now();
      const k = { id: `T-${++no}`, category, text: String(text).slice(0, 280), plate, source, opened: t, due: t + SLA_S, status: 'open', ackAt: t + ackAfter, answerAt: t + answerMin + rnd() * (answerMax - answerMin), log: [[t, 'Ticket opened. We reply within 24 hours.']], resolved: null };
      tickets.push(k); emit('complaint:opened', k); return k;
    },
    /** Seconds left on the 24 h clock (0 after due; frozen once resolved). */
    remaining(k, t = now()) { return Math.max(0, k.due - (k.resolved ?? t)); },
    clock(k, t = now()) { return fmtClock(desk.remaining(k, t)); },
    elapsed(k, t = now()) { return (k.resolved ?? t) - k.opened; },
    tick(t = now()) {
      for (const k of tickets) {
        if (k.status === 'open' && t >= k.ackAt) { k.status = 'acknowledged'; k.log.push([t, `${supervisor} has picked up your ticket.`]); emit('complaint:update', k); }
        if (k.status === 'acknowledged' && t >= k.answerAt) {
          k.status = 'resolved'; k.resolved = Math.min(t, k.answerAt); k.reply = REPLIES[k.category];
          k.log.push([t, `${supervisor}: ${k.reply}`]); emit('complaint:resolved', k);
        }
      }
    },
    openFor: (plate) => tickets.find((k) => k.plate === plate && k.status !== 'resolved') || null,
    latestFor: (plate) => [...tickets].reverse().find((k) => k.plate === plate) || null,
    /** Median response time (s) of resolved tickets, for the KPI board. */
    medianResponse() { const r = tickets.filter((k) => k.resolved).map((k) => k.resolved - k.opened).sort((a, b) => a - b); return r.length ? r[Math.floor(r.length / 2)] : null; },
  };
  return desk;
}
