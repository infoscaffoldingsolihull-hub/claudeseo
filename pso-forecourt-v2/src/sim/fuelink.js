// FUELINK CONCEPT MOCK-UP (pure, SIMULATED data). Mirrors the public feature list of
// PSO's Fuelink fuel-management service: account 24/7, bills, card limits and status,
// real-time consumption alerts, group/account views, card applications, downloadable
// bills, reports, six months of history, DIGICASH for individuals.
// Consistency rule (tested): every receipt recorded here becomes exactly one transaction;
// card spend, bills and reports are all derived from the same transaction list.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DISCLAIMER = 'Concept mock-up for a student project — not the live PSO app';
export const GRADE_NAMES = { premier: 'Premier Euro 5', hioctane: 'Hi-Octane Euro 5', diesel: 'Hi-Cetane Diesel Euro 5' };
const STATIONS = ['PSO Hyderabad Flagship', 'PSO outlet · Hyderabad bypass (sim)', 'PSO outlet · Latifabad (sim)', 'PSO outlet · M-9 motorway (sim)', 'PSO outlet · Qasimabad (sim)'];
const pad = (n) => String(n).padStart(2, '0');
const r2 = (n) => Math.round(n * 100) / 100;
export const monthKey = (y, m) => `${y}-${pad(m)}`; // m 1..12
export const monthName = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * today: { y, m (1..12), d }, rates: { premier, hioctane, diesel } PKR/L.
 * plates: up to three invented plates for the group's cards (first = the player's car).
 */
export function createFuelink({ seed = 7, today = { y: 2026, m: 4, d: 26 }, rates = { premier: 265.6, hioctane: 299.9, diesel: 272.8 }, plates = ['QPL-247', 'QBR-417', 'QKH-902'], holder = 'Guest' } = {}) {
  const rnd = rngOf(seed);
  const account = { id: 'FL-SIM-20417', holder, group: 'Family & Business Fleet (SIMULATED)', type: 'Corporate fleet', since: '2023', creditLimit: 150000 };
  const cards = [
    { no: '7031 •••• •••• 1024', last4: '1024', plate: plates[0], driver: holder, grade: 'premier', limit: 60000, status: 'Active' },
    { no: '7031 •••• •••• 2048', last4: '2048', plate: plates[1], driver: 'Fleet driver A', grade: 'premier', limit: 40000, status: 'Active' },
    { no: '7031 •••• •••• 4096', last4: '4096', plate: plates[2], driver: 'Fleet driver B', grade: 'diesel', limit: 50000, status: 'Blocked' },
  ];
  const tx = [];
  const alerts = [];
  const applications = [];
  const digicash = { balance: 8500, history: [] };
  let txNo = 50000;
  const nowKey = monthKey(today.y, today.m);

  // six months of seeded history (current month to date + five previous months)
  for (let back = 5; back >= 0; back--) {
    let y = today.y, m = today.m - back; while (m < 1) { m += 12; y--; }
    const days = back === 0 ? Math.max(1, today.d - 1) : 28;
    cards.forEach((c, ci) => {
      if (c.status === 'Blocked' && back < 2) return; // blocked two months ago
      const n = 3 + Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++) {
        const day = 1 + Math.floor(rnd() * days);
        const litres = r2(c.grade === 'diesel' ? 30 + rnd() * 40 : 12 + rnd() * 26);
        const rate = rates[c.grade] * (1 - back * 0.006); // older months slightly cheaper (SIMULATED)
        tx.push({ id: `TX${++txNo}`, date: `${y}-${pad(m)}-${pad(day)}`, month: monthKey(y, m), card: c.last4, plate: c.plate, station: STATIONS[(ci + i) % STATIONS.length], grade: c.grade, litres, rate: r2(rate), amount: Math.round(litres * rate), source: 'history' });
      }
    });
  }
  tx.sort((a, b) => a.date.localeCompare(b.date));

  const fl = {
    account, cards, tx, alerts, applications, digicash, disclaimer: DISCLAIMER, today,
    cardFor: (plate) => cards.find((c) => c.plate === plate) || cards[0],
    spentThisMonth(last4) { return tx.filter((t) => t.card === last4 && t.month === nowKey).reduce((s, t) => s + t.amount, 0); },
    /**
     * Record a real fuelling from a forecourt receipt. receipt: { amount, litres, grade, plate, no? }.
     * Returns { tx, alert }.
     */
    recordFuelling(receipt = {}) {
      const c = fl.cardFor(receipt.plate);
      const litres = r2(Number(receipt.litres) || 0), amount = Math.round(Number(receipt.amount) || 0);
      const grade = receipt.grade && GRADE_NAMES[receipt.grade] ? receipt.grade : c.grade;
      const t = { id: `TX${++txNo}`, date: `${today.y}-${pad(today.m)}-${pad(today.d)}`, month: nowKey, card: c.last4, plate: receipt.plate || c.plate, station: STATIONS[0], grade, litres, rate: litres ? r2(amount / litres) : rates[grade], amount, source: 'receipt', receiptNo: receipt.no || null };
      tx.push(t);
      const spent = fl.spentThisMonth(c.last4), pct = Math.round(spent / c.limit * 100);
      const alert = { t: t.id, title: 'Fuel consumption alert', level: pct >= 80 ? 'warn' : 'info',
        text: `Card ••${c.last4} (${t.plate}) · ${litres.toFixed(2)} L ${GRADE_NAMES[grade]} · PKR ${amount.toLocaleString('en-US')} at ${t.station}. Month to date PKR ${spent.toLocaleString('en-US')} of ${c.limit.toLocaleString('en-US')} (${pct} %).` };
      alerts.unshift(alert);
      return { tx: t, alert };
    },
    setLimit(last4, limit) { const c = cards.find((x) => x.last4 === last4); if (!c || !(limit >= 1000)) return false; c.limit = Math.round(limit); return true; },
    setStatus(last4, status) { const c = cards.find((x) => x.last4 === last4); if (!c || !['Active', 'Blocked'].includes(status)) return false; c.status = status; return true; },
    applyCard({ type = 'new', plate = '', reason = '' } = {}) {
      const a = { id: `APP-${3100 + applications.length + 1}`, type, plate, reason, status: 'Submitted · processing 3–5 working days (SIMULATED)', date: `${today.y}-${pad(today.m)}-${pad(today.d)}` };
      applications.push(a); return a;
    },
    /** Last six months, oldest first: [{ month, label, amount, litres, count }]. */
    monthly() {
      const out = [];
      for (let back = 5; back >= 0; back--) {
        let y = today.y, m = today.m - back; while (m < 1) { m += 12; y--; }
        const k = monthKey(y, m); const rows = tx.filter((t) => t.month === k);
        out.push({ month: k, label: MONTHS[m - 1], amount: rows.reduce((s, t) => s + t.amount, 0), litres: r2(rows.reduce((s, t) => s + t.litres, 0)), count: rows.length });
      }
      return out;
    },
    /** Monthly bills derived from transactions. The current month is open (not yet billed). */
    bills() {
      return fl.monthly().map((m) => ({ ...m, id: `BILL-${m.month}`, status: m.month === nowKey ? 'Open (month to date)' : 'Paid', title: monthName(m.month) }));
    },
    history(months = 6) { const keys = fl.monthly().slice(-months).map((m) => m.month); return tx.filter((t) => keys.includes(t.month)).slice().reverse(); },
    /** Group (cards) and account-level statistics. */
    groupView() {
      const m = fl.monthly(); const total = m.reduce((s, x) => s + x.amount, 0), litres = m.reduce((s, x) => s + x.litres, 0);
      const byCard = cards.map((c) => { const rows = tx.filter((t) => t.card === c.last4); const a = rows.reduce((s, t) => s + t.amount, 0); return { ...c, amount: a, litres: r2(rows.reduce((s, t) => s + t.litres, 0)), share: total ? a / total : 0, mtd: fl.spentThisMonth(c.last4) }; });
      return { total, litres: r2(litres), avgRate: litres ? r2(total / litres) : 0, byCard, months: m };
    },
    REPORTS: ['Payment', 'Transaction', 'Billing summary', 'Card details', 'Account details'],
    report(kind) {
      switch (kind) {
        case 'Payment': return { columns: ['Bill', 'Amount (PKR)', 'Status'], rows: fl.bills().map((b) => [b.title, b.amount, b.status]) };
        case 'Transaction': return { columns: ['Date', 'Card', 'Plate', 'Station', 'Grade', 'Litres', 'PKR'], rows: fl.history().map((t) => [t.date, '••' + t.card, t.plate, t.station, GRADE_NAMES[t.grade], t.litres, t.amount]) };
        case 'Billing summary': return { columns: ['Month', 'Transactions', 'Litres', 'PKR'], rows: fl.monthly().map((m) => [monthName(m.month), m.count, m.litres, m.amount]) };
        case 'Card details': return { columns: ['Card', 'Plate', 'Driver', 'Limit', 'Month to date', 'Status'], rows: cards.map((c) => [c.no, c.plate, c.driver, c.limit, fl.spentThisMonth(c.last4), c.status]) };
        case 'Account details': return { columns: ['Field', 'Value'], rows: [['Account', account.id], ['Holder', account.holder], ['Group', account.group], ['Type', account.type], ['Customer since', account.since], ['Credit limit (PKR)', account.creditLimit], ['Cards', cards.length]] };
        default: return { columns: [], rows: [] };
      }
    },
    csv(kind) {
      const r = fl.report(kind); const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
      return [`# ${DISCLAIMER}`, `# Fuelink ${kind} report · SIMULATED data`, r.columns.map(q).join(','), ...r.rows.map((row) => row.map(q).join(','))].join('\n');
    },
    billText(id) {
      const b = fl.bills().find((x) => x.id === id); if (!b) return '';
      const rows = tx.filter((t) => t.month === b.month);
      return [`PSO Fuelink — statement ${b.title} (SIMULATED)`, DISCLAIMER, `Account ${account.id} · ${account.holder}`, '', ...rows.map((t) => `${t.date}  ••${t.card}  ${t.plate}  ${GRADE_NAMES[t.grade].padEnd(24)} ${t.litres.toFixed(2).padStart(7)} L  PKR ${String(t.amount).padStart(7)}`), '', `Total: PKR ${b.amount.toLocaleString('en-US')} · ${b.litres} L · ${b.count} transactions · ${b.status}`].join('\n');
    },
    digicashTopUp(amount) { amount = Math.round(amount); if (!(amount > 0)) return false; digicash.balance += amount; digicash.history.unshift({ kind: 'Top-up', amount }); return true; },
    digicashPay(amount, what = 'Purchase') { amount = Math.round(amount); if (!(amount > 0) || amount > digicash.balance) return false; digicash.balance -= amount; digicash.history.unshift({ kind: what, amount: -amount }); return true; },
  };
  return fl;
}
