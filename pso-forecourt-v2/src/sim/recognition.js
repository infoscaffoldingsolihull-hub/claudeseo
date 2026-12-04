// PLATE + CUSTOMER RECOGNITION (pure). WS4.2–4.4 and privacy rule §1.6.
// - Plates are invented (Q prefix). A plate that is not in the invented format is never shown.
// - A personalised greeting (first name, points, favourite order, service date, complaint)
//   is produced ONLY for simulated profiles that opted in via the PSO app or a Fuelink card.
//   Everyone else gets a friendly generic greeting with no personal data.
// - Reads are kept 24 h of simulation time, then purged.
import { isInventedPlate } from './plates.js';

export const PRIVACY_NOTICE = { en: 'Plate recognition in use · data kept 24 h · opt out in the app', ur: 'نمبر پلیٹ ریکگنیشن فعال · ڈیٹا 24 گھنٹے · ایپ میں آپٹ آؤٹ کریں' };
export const RETENTION_S = 24 * 3600;

/** Curated common, non-identifying first names (checked by C1: no team, supervisor or client names). */
export const FIRST_NAMES = ['Sana', 'Ahmed', 'Ayesha', 'Bilal', 'Fatima', 'Hamza', 'Usman', 'Hira', 'Ali', 'Maryam', 'Faisal', 'Sadia', 'Imran', 'Nida', 'Kashif', 'Rabia', 'Asad', 'Amna', 'Danish', 'Iqra', 'Junaid', 'Komal', 'Owais', 'Saima', 'Farhan', 'Mahnoor', 'Adeel', 'Huma'];
const FAVOURITES = ['karak chai', 'doodh patti', 'iced coffee', 'chicken paratha roll', 'bun kabab', 'mint lemonade', 'samosas'];

/** Simple deterministic hash so a plate always maps to the same simulated profile. */
function h32(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const maskPlate = (t) => (isInventedPlate(t || '') ? t : '•••-•••');

export function createRecognizer({ now = () => 0, seed = 1 } = {}) {
  const profiles = new Map(); // plate -> profile (only for opted-in simulated customers or explicit enrolment)
  const reads = [];
  let nextId = 1;
  const rec = {
    profiles, reads,
    /** Register / update a profile. optedIn false removes personal use immediately. */
    enroll(plate, p = {}) {
      const prev = profiles.get(plate) || {};
      const prof = { ...prev, plate, ...p };
      profiles.set(plate, prof); return prof;
    },
    optOut(plate) { const p = profiles.get(plate); if (p) { p.optedIn = false; } for (const r of reads) if (r.plate === plate) { r.profile = null; r.optedIn = false; } },
    /** A simulated profile for an NPC vehicle that opted in (deterministic per plate). */
    simulatedProfile(plate, name) {
      const r = rngOf(h32(plate) ^ seed);
      const first = name && FIRST_NAMES.includes(name) ? name : FIRST_NAMES[Math.floor(r() * FIRST_NAMES.length)];
      return {
        plate, name: first, optedIn: true, via: r() < 0.55 ? 'app' : 'fuelink',
        visits: 3 + Math.floor(r() * 40), points: 120 + Math.floor(r() * 2400), favourite: FAVOURITES[Math.floor(r() * FAVOURITES.length)],
        lastServiceDays: Math.floor(r() * 220), psoOil: r() < 0.43, openComplaint: null,
      };
    },
    /** Look up the profile a read may use. Returns null unless opted in. */
    lookup(vehicle) {
      const plate = vehicle?.plate;
      if (!plate || !isInventedPlate(plate)) return null;
      let p = profiles.get(plate);
      if (!p && vehicle.optedIn) p = rec.enroll(plate, rec.simulatedProfile(plate, vehicle.driverName));
      if (!p || !p.optedIn) return null;
      return p;
    },
    /**
     * Simulated ANPR read. Returns { id, plate (masked if not invented), duration 0.4–0.9 s, confidence, profile|null }.
     * rnd: a 0..1 random source (seeded by the caller).
     */
    read(vehicle = {}, { gate = 'in', lane = null, rnd = Math.random } = {}) {
      const t = now();
      rec.purge(t);
      const plate = maskPlate(vehicle.plate);
      const profile = rec.lookup(vehicle);
      const r = {
        id: nextId++, t, gate, lane, plate, kind: vehicle.kind || 'car', color: vehicle.color || null,
        duration: 0.4 + rnd() * 0.5, confidence: Math.min(0.995, 0.91 + rnd() * 0.085),
        optedIn: !!profile, isPlayer: !!vehicle.isPlayer, profile,
      };
      reads.push(r); return r;
    },
    /** Delete reads older than 24 h (privacy notice promise). */
    purge(t = now()) { for (let i = reads.length - 1; i >= 0; i--) if (t - reads[i].t > RETENTION_S) reads.splice(i, 1); },
  };
  return rec;
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');

/**
 * Welcome message (WS4.3). info: { lane, laneFree, weather, offer, playerName }.
 * Returns { personal, title, lines:[en...], ur, offer }. Generic path never includes profile data.
 */
export function welcomeMessage(read, info = {}) {
  const lane = info.lane ?? 2;
  const laneLine = info.laneFree === false ? `Lane ${lane} has the shortest queue.` : `Lane ${lane} is free — no wait.`;
  if (read.isPlayer) {
    const name = info.playerName || 'Guest';
    return { personal: true, title: `Assalam-o-Alaikum, ${name}!`, lines: ['Welcome to PSO Hyderabad Flagship.', laneLine, 'Order from your car: in-lane kiosk or the PSO app (P).'], ur: `خوش آمدید، ${name}!`, offer: info.offer || null };
  }
  const p = read.optedIn ? read.profile : null;
  if (!p) {
    return { personal: false, title: 'Welcome to PSO!', lines: [laneLine, 'Order from your car with the PSO app.'], ur: 'پی ایس او میں خوش آمدید!', offer: info.offer || null };
  }
  const lines = ['Welcome back to PSO Hyderabad Flagship.', laneLine, `Your usual ${p.favourite} can be ready at your window.`, `${fmt(p.points)} points (SIMULATED)`];
  let offer = info.offer || null;
  if (p.lastServiceDays > 150 || p.psoOil === false) offer = { id: 'carient', text: 'Oil change due? Fuel + Carient bundle today at AutoCare.' };
  if (p.openComplaint) lines.push(`Your ticket ${p.openComplaint.id}: ${p.openComplaint.status}.`);
  return { personal: true, title: `Assalam-o-Alaikum, ${p.name}!`, lines, ur: `خوش آمدید، ${p.name}!`, offer };
}

/**
 * Farewell message (WS4.4). visit: { amount, litres, grade, points, helmet, kind }, info: { rainLater, complaint, playerName }.
 */
export function farewellMessage(read, visit = null, info = {}) {
  const p = read.optedIn ? read.profile : null;
  const name = read.isPlayer ? (info.playerName || 'Guest') : p ? p.name : null;
  const lines = [];
  if (visit && visit.amount && name) lines.push(`PKR ${fmt(visit.amount)} · ${visit.litres.toFixed(1)} L ${visit.grade || ''}${visit.points ? ` · +${visit.points} points` : ''}`.trim());
  if (visit?.helmet) lines.push("Your helmet's been cleaned — ride safe.");
  if (info.rainLater) lines.push(info.rainLater);
  lines.push(read.kind && /moto|scooter|escooty|bike/.test(read.kind) ? 'Helmet on, lights on. Ride safe.' : 'Seat belt on. Give way when you join the road.');
  if (name && info.complaint) lines.push(`Ticket ${info.complaint.id}: ${info.complaint.status} · ${info.complaint.clock}`);
  lines.push('Rate today’s visit: scan the QR or tap in the app.');
  return { personal: !!name, title: name ? `Shukriya, ${name}!` : 'Shukriya! Drive safe.', lines, ur: name ? `شکریہ، ${name}!` : 'شکریہ! محفوظ سفر کریں۔' };
}
