// The best that can be done, worked out by going over every roll: the average number of lumps a turn still brings home from every height of the stack and
// every number of dice; and, for the last round, the chance to get as far as is needed. The computer players and dev/game-test.mjs live off it.
//   best() -> { V[n][s], keepFrom[n], roll(s, n), yes(s, o), no(s, o, m), take(s, o, m) }      s: lumps on the seat, n: dice to roll, m: dice left if the gamble is not taken
//   reach(need) -> { P[n][s], roll, take } the same for the chance of a stack of at least `need`
import { rolls, judge, offerFor, settle, bust } from './rules.js';
import { FLY } from '../core/catalog.js';
const wins = new Map(), key = (o) => `${o.kind} ${o.roll} ${o.win} ${o.wins}`;
const ways = (o) => { let w = wins.get(key(o)); if (!w) { const m = new Map(); for (const [f, p] of rolls(o.roll)) { const v = settle(o, f); if (v) m.set(v, (m.get(v) || 0) + p); } wins.set(key(o), w = [...m]); } return w; };
export const after = (n, j) => { const k = j.used.filter(Boolean).length; return n === k ? 5 : n - k; };
let table = null; const T = () => (table ||= [0, 1, 2, 3, 4, 5].map((n) => (n ? rolls(n).map(([f, p]) => { const j = judge(f), o = offerFor(f, j, 1000); return { j, o, p, m: j.lumps ? after(n, j) : 0 }; }).filter((q) => q.j.lumps) : [])));
/** goal(s): what a stack of s is worth when it is kept; fall: what a poople is worth; top: from this height on nobody rolls; tol: how exact */
export function work(goal, { fall = 0, top: TOP = 160, tol = 1e-7 } = {}) {
  const V = [0, 1, 2, 3, 4, 5].map(() => new Float64Array(TOP + 1)), at = (n, s) => Math.max(goal(s), s > TOP ? 0 : V[n][s]);
  const yes = (s, o) => { let a = 0, all = 0; for (const [w, p] of ways(o)) { a += p * at(5, s + w); all += p; } return a + (1 - all) * fall; }, sure = (s, o, lumps) => (o.kind === 'swat' ? Math.max(0, s + lumps - FLY.eats * o.roll) : s + o.sure);
  for (let it = 0; it < 80; it++) { let d = 0; for (let s = TOP; s >= 0; s--) for (let n = 1; n < 6; n++) { let v = fall * bust(n); for (const q of T()[n]) { let x = at(q.m, q.o ? sure(s, q.o, q.j.lumps) : s + q.j.lumps); if (q.o) x = Math.max(x, yes(s, q.o)); v += q.p * x; } d = Math.max(d, Math.abs(v - V[n][s])); V[n][s] = v; } if (d < tol) break; }
  const no = (s, o, m) => at(m, Math.max(0, s + o.sure)); return { V, at, yes, no, roll: (s, n) => s <= TOP && V[n][s] > goal(s) + 1e-9, take: (s, o, m) => yes(s, o) > no(s, o, m) };
}
let made = null; export function best() { if (!made) { made = work((s) => s); made.keepFrom = [0, 1, 2, 3, 4, 5].map((n) => { let s = 0; while (n && made.roll(s, n)) s++; return s; }); } return made; }
const far = new Map(); export function reach(need) { let r = far.get(need); if (!r) far.set(need, r = work((s) => (s > need ? 1 : s === need ? 0.5 : 0))); return r; }
