// Copied from poopuzzle/js/game/rng.js.
// Small random numbers whose whole state is one integer in a plain object, so a match can be copied and replayed to the last bit.
export const seeded = (...parts) => {
  let s = 0x9e3779b9 | 0;
  for (const p of parts) { s = Math.imul(s ^ (p | 0), 0x85ebca6b); s ^= s >>> 13; s = Math.imul(s, 0xc2b2ae35); s ^= s >>> 16; }
  return { s };
};
export const rand = (o) => {
  o.s = (o.s + 0x6d2b79f5) | 0;
  let t = Math.imul(o.s ^ (o.s >>> 15), 1 | o.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const randInt = (o, n) => Math.floor(rand(o) * n);
export const shuffled = (o, n) => {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = randInt(o, i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
};
/** A normal number (mean 0, deviation 1), never beyond 2.6. */
export const normal = (o) => Math.max(-2.6, Math.min(2.6, Math.sqrt(-2 * Math.log(1 - rand(o))) * Math.cos(2 * Math.PI * rand(o))));
export const hash = (s) => { let h = 7; for (const c of String(s)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };
