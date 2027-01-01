// Three players for a table. PLAYERS.x(sim, seed, late) -> { act() }: called every step. They have two hands, sim.hold('L' | 'R', on), and nothing else.
//   hands    hands off: never touches anything
//   random   flips either hand now and then, whatever the poo does      masher: both, as fast as fingers go
//   aims     what a person who has learnt it does: catch the poo on a raised flipper, let it down, watch it roll, flip when the line leads into a chute.
//            late: how far off its timing is (seconds of the player's, spread evenly from -late to +late)
import { rng, DT } from '../js/shaft/sim.js';
/** A line that ends in hair or gunk near a chute that is still to be had: that is a shot at the chute, to clear the way. -> the chute */
const clogged = (sim, table, s) => (s.toy && /^(hair|gunk)$/.test(s.toy.kind) ? sim.exits.find((e) => e.table === table && e.kind === 'chute' && !e.used && Math.hypot(s.x - e.from[0], s.y - e.from[1]) < 200) : null);
export const PLAYERS = {
  hands: () => ({ act() {} }),
  random(sim, seed) { const r = rng(seed * 31 + 5), H = { L: [0.2 * r(), 0], R: [0.2 * r(), 0] }; return { act() { for (const h of ['L', 'R']) { const s = H[h]; s[0] -= DT; if (s[0] <= 0) { s[1] ^= 1; sim.hold(h, !!s[1]); s[0] = s[1] ? 0.12 + 0.3 * r() : 0.25 + 0.75 * r(); } } } }; },
  masher(sim, seed) { let t = 0, on = false; return { act() { t -= DT; if (t <= 0) { on = !on; t = 0.08; sim.hold('L', on); sim.hold('R', on); } } }; },
  aims(sim, seed, late = 0.03, pace = 0.8) {
    const r = rng(seed * 31 + 5), hand = (p) => (p.hand === 'B' ? 'L' : p.hand), up = (p, on) => sim.hold(hand(p), on), off = () => Math.max(0, (r() * 2 - 1) * late * pace); let plan = null, wait = 0, lastT = -1, goal = null, gt = 0, was = 99;
    return { act() {
      let q = sim.poo; if (sim.twin) { const two = sim.balls.filter((b) => !b.pins).sort((a, b) => b.b.y - a.b.y); q = two.find((b) => sim.under(b)) || two[0] || q; }      /* two of them: the one that lies on a flipper, or else the lower one */
      if (!q || q.mode !== 'air' || q.pins) { plan = goal = null; return; } if (q.table !== lastT) { lastT = q.table; plan = goal = null; sim.hold('L', false); sim.hold('R', false); }
      const b = q.b; if (wait > 0) wait -= DT; if (plan) { plan.t -= DT; if (plan.t <= 0) { up(plan.p, true); goal = plan = null; wait = 0.2; } return; } if (wait > 0) return;
      if (goal) {      // held up to catch: till it lies still, or has gone somewhere else
        const { u, h } = sim.along(goal, q); gt += DT; if (sim.under(q) === goal && Math.hypot(b.vx, b.vy) < 26 || u < -40 || u > goal.len + 50 || h > 240 || h < -40 || gt > 2.2) { up(goal, false); goal = null; wait = 0.03; was = 99; } return;
      }
      let best = null, bt = 9; for (const f of sim.flippers) if (f.table === q.table) {
        const { u, h } = sim.along(f, q), sp = b.vx * Math.cos(f.ang) + b.vy * Math.sin(f.ang);
        if (h < 30 && h > -12 && u > f.len * 0.1 && u < f.len + 10) {      // it rolls (or hops) along it towards the tip: is this the moment?
          if (f.on || f.s < f.a[0] - 0.12 || sp < -80) return; const ahead = Math.max(0, sp) * late * pace, s = sim.shot(f, [], undefined, q), c = s && !s.exit && clogged(sim, f.table, s), m = s && s.exit ? s.miss : c ? Math.max(0, sim.passes(c, s.x, s.y, s.vx, s.vy) - 30) : 99; if (m < 10 + ahead * 0.4 || m < 40 && m > was) { plan = { p: f, t: off() }; was = 99; return; } was = m;
          if (u > f.len * 0.9 - ahead) plan = { p: f, t: off() }; return;
        }
        const t = h / Math.max(80, b.vy + 150), at = u + b.vx * f.dir * t; if (b.vy > 40 && h > 40 && t < 0.3 && at > 0 && at < f.len + 4 && t < bt) { best = f; bt = t; }
      }
      if (best) { up(best, true); goal = best; gt = 0; }      // it comes down on one: up with it in good time
    } };
  },
};
