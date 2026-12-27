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
