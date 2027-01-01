// Small shared helpers. Mine (the orchestrator's).
/** a seeded generator: r() in [0, 1), r.range(a, b), r.int(n), r.pick(list), r.sign() */
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  const r = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (n) => Math.floor(r() * n);
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  return r;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
/** an angle brought into (-PI, PI] */
export const wrap = (a) => { a = (a + Math.PI) % TAU; if (a <= 0) a += TAU; return a - Math.PI; };
/** a number that stays the same for the same words: for seeds */
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
