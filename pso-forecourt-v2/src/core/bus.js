// Tiny synchronous event bus. Listener errors are isolated so one bad
// subscriber never breaks the emitter (reported to diagnostics instead).
export function createBus(onError) {
  const map = new Map();
  const log = [];
  return {
    on(type, fn) {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type).add(fn);
      return () => map.get(type)?.delete(fn);
    },
    once(type, fn) {
      const off = this.on(type, (p) => { off(); fn(p); });
      return off;
    },
    emit(type, payload) {
      log.push({ type, t: performance.now(), payload });
      if (log.length > 400) log.splice(0, log.length - 400);
      const set = map.get(type);
      if (!set) return;
      for (const fn of [...set]) {
        try { fn(payload); } catch (e) { onError?.(type, e); }
      }
    },
    log,
  };
}
