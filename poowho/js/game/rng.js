// Numbers from a seed: the same seed gives the same numbers on every machine. (Copied from poodrain/js/game/rng.js.)
export function createRng(seed) {
  let a = (seed | 0) || 1;
  const next = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (n) => (next() * n) | 0;
  next.sign = () => (next() < 0.5 ? -1 : 1);
  next.pick = (list) => list[(next() * list.length) | 0];
  next.shuffle = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = (next() * (i + 1)) | 0, t = list[i]; list[i] = list[j]; list[j] = t; } return list; };
  return next;
}
/** One seed out of several numbers (the drain's number, its size, which try this is). */
export function mix(...n) { let h = 0x9E3779B9 | 0; for (const v of n) { h = Math.imul(h ^ (v | 0), 0x85EBCA6B); h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16; } return h | 0; }
