// Round the Bend, the rules: can a person with ONE button swim a drain? node poodrain/dev/button-test.mjs [drains per size, default 60]
// The bot is the computer's poop with slower, clumsier hands, and it only ever calls race.flip(0). Every so often it slips: a press it did not mean (a double tap, or it lost track
// of which way it was going), which it then has to notice and undo. "two keys" is the same hands with the old left and right keys, where a second press of the same key did nothing.
import { buildDrain, createRace } from '../js/game/index.js';
import { createCpu, LEVELS } from '../js/game/cpu.js';
import { listThings } from '../js/game/step.js';
import { createRng } from '../js/game/rng.js';
import { TUNE } from '../js/game/tune.js';

const base = { look: 108, short: 0.5, picks: false, wise: false }, HANDS = {
  quick: { ...base, late: 0.13, guess: 1, tap: 0.17, aim: 6, lapse: 20, away: 0.25, dull: 0.06, slip: 15 },
  ordinary: { ...base, late: 0.17, guess: 0.9, tap: 0.2, aim: 10, lapse: 12, away: 0.3, dull: 0.08, slip: 8 },
  slow: { ...base, late: 0.22, guess: 0.8, tap: 0.25, aim: 14, lapse: 8, away: 0.35, dull: 0.1, slip: 5 },
};
const at = {}; for (const k in HANDS) at[k] = LEVELS.push(HANDS[k]) - 1;
export function swim(drain, who, { old = false, pair = true, seed = 1 } = {}) {
  const r = createRace({ drain, players: [{}, { cpu: pair ? 0 : 1 }], diff: 'easy', seed }), q = r.poops[0], by = listThings(drain, r.things), H = createCpu(drain, at[who], seed * 7 + 1), rng = createRng(seed * 13 + 5), slip = () => HANDS[who].slip * rng.range(0.5, 1.5);
  while (r.state.phase === 'count') r.step(1 / 60); r.poops[1].state = 'bowl'; let presses = 0, next = slip(), hard = 0, soft = 0;
  while (r.state.phase === 'run' && r.time < 400) {
    if (q.state === 'swim' && q.flush <= 0) { let d = H.step(q, by, r.time, 1 / 120); next -= 1 / 120; if (next <= 0 && q.steer) { next = slip(); if (!old) { r.flip(0); presses++; d = 0; } } if (d) { presses++; if (old) r.steer(0, d); else r.flip(0); } }
    r.step(1 / 120); for (const e of r.events) if (e.p === 0) { if (e.type === 'hit') { if (e.soft) soft++; else hard++; } else if (e.type === 'up') H.fresh(); }
  }
  return { ok: q.state === 'done', time: r.time, presses: presses / r.time, hard, soft, depth: q.depth };
}
const n = +process.argv[2] || 60, f = (v, k = 1) => v.toFixed(k), avg = (l, k) => l.reduce((a, e) => a + e[k], 0) / l.length; let good = true;
console.log(`turn ${TUNE.turn}, ${n} drains of each size, easy`);
for (const size of ['short', 'normal', 'long']) { const D = []; for (let s = 1; s <= n; s++) D.push(buildDrain({ seed: s, size }));
  for (const who in HANDS) { const row = (o) => { const L = D.map((d, i) => swim(d, who, { ...o, seed: i + 1 })); if (o.pair !== false && L.some((e) => !e.ok)) good = false; return L; }, a = row({}), b = row({ old: true }), c = row({ pair: false });
    console.log(`  ${size.padEnd(6)} ${who.padEnd(8)} two people: out ${a.filter((e) => e.ok).length} of ${n}, ${f(avg(a, 'time'))} s, ${f(avg(a, 'hard'))} bumps, ${f(avg(a, 'soft'))} scrapes, ${f(avg(a, 'presses'))} presses a second (two keys: ${f(avg(b, 'time'))} s, ${f(avg(b, 'hard'))}, ${f(avg(b, 'soft'))}); three lives: out ${f(100 * c.filter((e) => e.ok).length / n, 0)}%, gets ${f(100 * avg(c, 'depth'), 0)}% of the way`); } }
console.log(good ? 'one button gets down every drain' : 'FAILED: somebody did not get out'); process.exit(good ? 0 : 1);
