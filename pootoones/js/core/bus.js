// Tiny event bus. See PLAN.md §5 for the event table.
//   const off = bus.on(type, fn);   bus.emit(type, payload);
export function createBus() {
  const map = new Map();
  function on(type, fn) {
    if (!map.has(type)) map.set(type, new Set());
    map.get(type).add(fn);
    return () => map.get(type)?.delete(fn);
  }
  function emit(type, payload) {
    const set = map.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(payload); } catch (err) { console.error(`[bus] "${type}" listener failed`, err); }
    }
  }
  return { on, emit };
}
