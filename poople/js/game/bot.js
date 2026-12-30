// The computer players: temperaments, not skill. steady plays by policy.js; careful keeps too soon and says no; greedy rolls on and says yes. In the last
// round all three do what gets them past the leader.
import { best, reach, after } from './policy.js';
import { judge } from './rules.js';
import { createRng } from './rng.js';
/** nerve: how much of the best stopping height; dare: how a gamble's average is weighed; shy: no gamble below this chance */
export const NERVE = { careful: { nerve: 0.5, dare: 0.85, shy: 0.4 }, steady: { nerve: 1, dare: 1, shy: 0 }, greedy: { nerve: 1.9, dare: 1.5, shy: 0 } };
export function createBot(temper = 'steady', seed = 1) {
  const N = NERVE[temper] || NERVE.steady, rnd = createRng(seed), mood = () => (temper === 'steady' ? 1 : 0.88 + 0.24 * rnd());
  return { temper,
    /** 'roll' | 'keep' | 'yes' | 'no' */
    decide(m) {
      const s = m.stack, n = m.left(), need = m.need(), last = !!m.last; if (m.phase === 'start' || m.phase === 'rolloff') return 'roll';
      if (m.phase === 'offer') { const o = m.offer, left = after(n, judge(m.faces.filter((_, i) => m.free[i]))); if (last && need > 0) return reach(need).take(s, o, left) ? 'yes' : 'no'; if (m.bank[m.cur] + o.after >= m.target) return 'no'; const B = best(); return o.p >= N.shy && B.yes(s, o) * N.dare * mood() > B.no(s, o, left) ? 'yes' : 'no'; }
      if (last) return m.maynot() || (need > 0 && reach(need).roll(s, n)) ? 'roll' : 'keep'; if (m.bank[m.cur] + s >= m.target) return 'keep';
      return s < best().keepFrom[n] * N.nerve * mood() ? 'roll' : 'keep';
    } };
}
