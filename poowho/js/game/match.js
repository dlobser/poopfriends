// First to three rounds. Each with another friend and another arrangement; a draw is played again and counts for nobody.
import { TUNE as T, ANIMAL_IDS } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { createRound } from './round.js';

export function createMatch({ mode = 'two', cpu = 1, auto = 0, seed = 1, tall = false, friend } = {}) {
  const r = createRng(mix(seed, 9)), order = r.shuffle([...ANIMAL_IDS]); if (ANIMAL_IDS.includes(friend)) { order.splice(order.indexOf(friend), 1); order.unshift(friend); }
  const m = { mode, cpu, seed, tall, n: 0, score: [0, 0], log: [], over: false, winner: -1, round: null, friend: order[0], nextFriend: order[1 % order.length] };
  const of = (n) => createRound({ seed: mix(seed, 1000 + n), tall: m.tall, friend: order[n % order.length], first: n === 0, cpu: [auto, mode === 'one' ? cpu : auto] });
  let ahead = null; const make = () => { m.friend = order[m.n % order.length]; m.nextFriend = order[(m.n + 1) % order.length]; m.round = ahead && ahead.n === m.n ? ahead.round : of(m.n); ahead = null; };
  /** the round after this one, made ahead of time so that its pictures can be */
  m.peek = () => { ahead ||= { n: m.n + 1, round: of(m.n + 1) }; return ahead.round; };
  /** the round on show is over: put it in the book (once) */
  m.count = () => { const o = m.round.over; if (!o || m.log.length > m.n) return; m.log.push({ ...o, friend: m.friend }); if (o.winner >= 0) { m.score[o.winner]++; if (m.score[o.winner] >= T.wins) { m.over = true; m.winner = o.winner; } } };
  m.next = () => { m.count(); if (m.over) return false; m.n++; make(); return true; };
  make(); return m;
}
