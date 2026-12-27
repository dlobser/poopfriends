// A small seeded random (mulberry32) whose state can be saved. The game never uses Math.random.
export function makeRng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.get = () => s; r.set = (v) => { s = v >>> 0; };
  return r;
}
export const mix = (a, b) => { let h = Math.imul((a ^ 0x9E3779B9) >>> 0, 0x85EBCA6B) ^ Math.imul((b + 0x51ED27) >>> 0, 0xC2B2AE35); h ^= h >>> 15; return Math.imul(h, 0x27D4EB2F) >>> 0; };
