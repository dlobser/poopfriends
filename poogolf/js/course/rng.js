// A small seeded generator with the few dice the course needs.
export function dice(...keys) {
  let s = 0x9e3779b9;
  for (const k of keys) { s = Math.imul(s ^ (k | 0), 0x85ebca6b); s ^= s >>> 13; s = Math.imul(s, 0xc2b2ae35); s ^= s >>> 16; }
  s >>>= 0;
  const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    R,
    rand: (a, b) => a + (b - a) * R(),
    int: (a, b) => a + Math.floor(R() * (b - a + 1)),
    pick: (l) => l[Math.floor(R() * l.length)],
    chance: (p) => R() < p,
    /** One of [thing, weight] pairs. */
    weigh(l) { let t = 0; for (const e of l) t += e[1]; t *= R(); for (const e of l) if ((t -= e[1]) < 0) return e[0]; return l[l.length - 1][0]; },
  };
}
/** Any seed (a number, a big number, a word) as a 32-bit one. */
export function seedOf(v) {
  if (Number.isInteger(v) && Math.abs(v) < 2147483648) return v | 0;
  let h = 2166136261; for (const c of String(v)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h | 0;
}
