// DISPENSING STATE MACHINE + METER (pure). Mirrors a real Pakistani forecourt:
// static pad -> nozzle lift (display resets, shows 0.00 for 2 s: "Check zero")
// -> grade -> optional preset -> nozzle in filler -> trigger -> flow -> preset reached
// or automatic shut-off when the tank is full -> hang up -> totaliser -> receipt.
export const STEPS = ['idle', 'static', 'lift', 'zeroCheck', 'grade', 'preset', 'insert', 'flowing', 'shutoff', 'hangup', 'receipt', 'done'];
export const GRADES = {
  premier: { id: 'premier', name: 'Premier Euro 5', short: 'Premier', nozzle: 'green' },
  hioctane: { id: 'hioctane', name: 'Hi-Octane Euro 5', short: 'Hi-Octane', nozzle: 'blue-yellow' },
  diesel: { id: 'diesel', name: 'Hi-Cetane Diesel Euro 5', short: 'Hi-Cetane', nozzle: 'black-yellow' },
};
/** Round to paisa (2 dp) the way dispensers display money; litres to 2 dp. */
export const paisa = (x) => Math.round(x * 100) / 100;

export function createMeter({ price, flowLpm = 38, tankFreeL = 40 }) {
  const m = { price, flowLpm, litres: 0, amount: 0, tankFreeL, running: false, stopReason: null };
  return {
    state: m,
    reset() { m.litres = 0; m.amount = 0; m.stopReason = null; },
    /** Advance dt seconds. preset: {amount}|{litres}|null. Returns true while still flowing. */
    step(dt, preset) {
      if (!m.running) return false;
      // flow tapers near the preset (dispensers slow down for the last 0.3 L)
      let target = Infinity;
      if (preset?.litres) target = preset.litres;
      if (preset?.amount) target = preset.amount / m.price;
      const remain = Math.min(target, m.tankFreeL) - m.litres;
      const rate = m.flowLpm / 60 * (remain < 0.3 ? Math.max(0.15, remain / 0.3) : 1);
      m.litres = Math.min(m.litres + rate * dt, Math.min(target, m.tankFreeL));
      m.amount = paisa(m.litres * m.price);
      if (m.litres >= target - 1e-9) { m.running = false; m.stopReason = 'preset'; if (preset?.amount) { m.amount = paisa(preset.amount); m.litres = paisa(preset.amount / m.price * 1000) / 1000; } }
      else if (m.litres >= m.tankFreeL - 1e-9) { m.running = false; m.stopReason = 'auto-shutoff'; }
      return m.running;
    },
    display() { return { amount: m.amount.toFixed(2), litres: m.litres.toFixed(2), price: m.price.toFixed(2) }; },
  };
}

/** Transaction FSM. The forecourt drives it with events; illegal transitions are rejected. */
export function createTransaction({ mpd, nozzleNo = 1, price, grade = 'premier', preset = null, flowLpm, tankFreeL, totaliser = 0, now = () => 0, log = () => {} }) {
  const tx = { step: 'idle', mpd, grade, preset, events: [], totaliserStart: totaliser, totaliser, zeroShownAt: null };
  const meter = createMeter({ price, flowLpm, tankFreeL });
  const go = (to, from) => {
    if (!from.includes(tx.step)) throw new Error(`illegal ${tx.step} -> ${to}`);
    tx.step = to; tx.events.push([to, now()]); log(to, tx);
  };
  return {
    tx, meter,
    touchStatic() { go('static', ['idle']); },
    lift() { go('lift', ['static']); meter.reset(); go('zeroCheck', ['lift']); tx.zeroShownAt = now(); },
    zeroDone() { if (now() - tx.zeroShownAt < 2 - 1e-9) throw new Error('zero must show for 2 s'); go('grade', ['zeroCheck']); },
    setPreset(p) { tx.preset = p || null; go('preset', ['grade']); },
    insert() { go('insert', ['preset']); },
    trigger() { go('flowing', ['insert']); meter.state.running = true; },
    tick(dt) { if (tx.step !== 'flowing') return; if (!meter.step(dt, tx.preset)) { go('shutoff', ['flowing']); tx.stopReason = meter.state.stopReason; } },
    hangup() { go('hangup', ['shutoff']); tx.totaliser = paisa(tx.totaliserStart + meter.state.litres); },
    printReceipt() { go('receipt', ['hangup']); go('done', ['receipt']); },
  };
}
