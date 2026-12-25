// Tiny pub/sub. bus.on returns an unsubscribe function. A listener that throws is logged and skipped.
export function createBus() {
  const map = new Map();
  return {
    on(type, fn) {
      let set = map.get(type);
      if (!set) map.set(type, (set = new Set()));
      set.add(fn);
      return () => set.delete(fn);
    },
    emit(type, a, b, c) {
      const set = map.get(type);
      if (!set) return;
      for (const fn of set) {
        try { fn(a, b, c); } catch (err) { console.error(`[bus] listener for "${type}" threw`, err); }
      }
    },
  };
}
