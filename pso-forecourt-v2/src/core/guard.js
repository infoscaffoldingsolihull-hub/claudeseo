// Subsystem guards: a failing subsystem disables only itself and reports to
// the diagnostics overlay. Nothing here may throw.
export const diag = { errors: [], disabled: new Set(), fallbacks: [], lines: [] };
const listeners = new Set();
export function onDiag(fn) { listeners.add(fn); }
export function report(name, err) {
  const msg = `${name}: ${err && err.message ? err.message : String(err)}`;
  diag.errors.push({ name, msg, stack: err && err.stack, t: Date.now() });
  if (diag.errors.length > 50) diag.errors.shift();
  for (const l of listeners) { try { l(diag); } catch { /* */ } }
  // eslint-disable-next-line no-console
  console.warn('[guarded]', msg);
}
export function fallback(note) { diag.fallbacks.push(note); }
/** Run fn; on failure disable the named subsystem. Returns fn's value or undefined. */
export function guard(name, fn, ...args) {
  if (diag.disabled.has(name)) return undefined;
  try { return fn(...args); } catch (e) { diag.disabled.add(name); report(name, e); return undefined; }
}
export async function guardAsync(name, fn) {
  if (diag.disabled.has(name)) return undefined;
  try { return await fn(); } catch (e) { diag.disabled.add(name); report(name, e); return undefined; }
}
