// Computer against computer: do matches finish, and does each level beat the one below? node poowho/dev/cpu-test.mjs [matches]
import { createMatch, createRound } from '../js/game/index.js';
import { mix, createRng } from '../js/game/rng.js';
import { person, dealer, beginner } from './person.mjs';
const N = +process.argv[2] || 40;
const why = {}; let bad = 0, rounds = 0, len = 0;
for (let s = 1; s <= N; s++) {
  const m = createMatch({ mode: 'one', cpu: 2, auto: 2, seed: s, tall: s % 2 === 0 }); let g = 0;
  while (!m.over && g++ < 40) { let k = 0; while (!m.round.over && k++ < 200 * 60) m.round.step(1 / 60); if (!m.round.over) { bad++; break; } rounds++; len += m.round.time; why[m.round.over.why] = (why[m.round.over.why] || 0) + 1; m.next(); }
  if (!m.over) bad++;
}
console.log(`${N} matches, level 2 against itself: ${N - bad} finished, ${(rounds / N).toFixed(1)} rounds each, ${(len / rounds).toFixed(0)} s a round, ended by`, why);
const duel = (a, b, n) => { let w = [0, 0, 0], y = {}; for (let s = 1; s <= n; s++) { const sw = s % 2, R = createRound({ seed: mix(s, a, b), tall: s % 3 === 0, cpu: sw ? [b, a] : [a, b] }); let k = 0; while (!R.over && k++ < 9000) R.step(1 / 60); const o = R.over; const who = o.winner < 0 ? 2 : (o.winner ^ sw); w[who]++; y[o.why] = (y[o.why] || 0) + 1; if (o.why==='caught') y['by'+(who?b:a)] = (y['by'+(who?b:a)]||0)+1; } return [w, y]; };
for (const [a, b] of [[2, 1], [3, 2], [3, 1], [1, 1], [3, 3]]) { const [w, y] = duel(a, b, N * 4); console.log(`level ${a} against ${b}: ${w[0]} won, ${w[1]} lost, ${w[2]} drawn`, y); }
// a scripted person who only hides and deals, and never once accuses: how often does he get away with it?
for (const kind of ['careful', 'beginner']) for (const lv of [1, 2, 3]) { let w = 0, l = 0, d = 0; for (let q = 1; q <= N * 4; q++) { const R = createRound({ seed: mix(q, 31), tall: q % 3 === 0, cpu: [0, lv] }), r = createRng(mix(q, 8)), legs = kind === 'beginner' ? beginner(r) : person(kind, r), hand = dealer(r), b = R.bodies[R.me[0]]; let k = 0; while (!R.over && k++ < 9000) { R.input[0].dir = legs(b, R, 1 / 60); R.input[0].hold = hand(R, 0, 1 / 60); R.step(1 / 60); } if (R.over.winner === 0) w++; else if (R.over.winner === 1) l++; else d++; } console.log(`a ${kind} hider who never accuses, against level ${lv}: wins ${w}, loses ${l}, draws ${d}`); }
if (bad) process.exit(1);
