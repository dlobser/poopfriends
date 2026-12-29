// Round the Bend, the rules: the computer's poop. The same steering law as the planner, seen through a person's hands: it answers late,
// cannot tap faster than a person can, its aim wanders, and now and then it looks away for a moment.
import { steerErr } from './pilot.js';
import { createRng } from './rng.js';

// late: seconds from seeing to leaning. guess: how much of that it allows for. tap: the shortest time between two changes of lean.
// aim: how far its aim wanders across the pipe (units). lapse: one every so many seconds, `away` long. short: how often it takes a fork's short arm.
export const LEVELS = [null,
  { late: 0.13, guess: 0.95, tap: 0.18, aim: 9, lapse: 15, away: 0.28, look: 108, short: 0.4, picks: false, wise: false, dull: 0.07 },
  { late: 0.11, guess: 1, tap: 0.155, aim: 5, lapse: 30, away: 0.25, look: 106, short: 0.65, picks: true, wise: true, dull: 0.05 },
  { late: 0.085, guess: 1, tap: 0.135, aim: 2, lapse: 90, away: 0.2, look: 105, short: 1, picks: true, wise: true, dull: 0.04 },
];
export function createCpu(D, level, seed) {
  const L = LEVELS[level], rng = createRng(seed), arms = new Int8Array(D.segs.length);
  for (const g of D.segs) if (g.next.length > 1) { const s = D.segs[g.next[0]].tight ? 0 : 1; arms[g.id] = rng() < L.short ? s : 1 - s; }
  const o = { arms, look: L.look, lead: L.late * L.guess, r: 20, picks: L.picks, wise: L.wise, off: 0 };
  let want = 0, wantT = 0, since = 1, away = 0, next = rng.range(0.5, 1.5) * L.lapse, w0 = 0, w1 = 0, wt = 1;
  return {
    level,
    /** One fixed step: returns -1 or 1 when it leans the other way, else 0. */
    step(q, by, t, dt) {
      since += dt; wt += dt / 0.9; if (wt >= 1) { wt -= 1; w0 = w1; w1 = (rng() * 2 - 1) * L.aim; }
      next -= dt; if (next <= 0) { next = rng.range(0.5, 1.5) * L.lapse; away = L.away * rng.range(0.7, 1.2); }
      if (want) { wantT -= dt; if (wantT <= 0) { const d = want; want = 0; since = 0; return d; } return 0; }
      if (away > 0) { away -= dt; return 0; }
      if (since < Math.max(0, L.tap - L.late)) return 0;
      const f = wt * wt * (3 - 2 * wt); o.off = w0 + (w1 - w0) * f; o.r = q.r + 5;
      const e = steerErr(q, D, by, t, o), d = e > 0 ? -1 : 1;
      if (d !== q.steer && Math.abs(e) > L.dull) { want = d; wantT = L.late; }
      return 0;
    },
    /** The lean to come out of a stall or a flush with. */
    fresh() { want = 0; since = 1; },
  };
}
