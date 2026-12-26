// Seeded random numbers (mulberry32). The sim uses its own instance so a saved painting carries on the
// same way it would have. Math.random is fine for anything that is only decoration.
export function createRng(seed = 0x9e3779b9) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    /** 0 <= n < 1 */
    next,
    /** lo <= n < hi */
    range: (lo, hi) => lo + (hi - lo) * next(),
    /** integer, lo <= n <= hi */
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    /** -1 <= n < 1 */
    signed: () => next() * 2 - 1,
    /** roughly normal, mean 0, sd 1 */
    gauss: () => (next() + next() + next() + next() - 2) * 1.7320508,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    get seed() { return s; },
    set seed(v) { s = v >>> 0; },
  };
  return rng;
}
