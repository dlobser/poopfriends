// Poople: the rules, and nothing else: no time, no pictures, no chance (the dice come in from outside). CONTRACT.md has the same in words.
//   judge(faces) -> what a roll is worth;  offerFor(faces, j, stack) -> the gamble it brings, or null;  chance(kind, ...) -> the real chance of winning it
import { FACES, SETS, TIMES, PUSH, FLY, BUFFET, SQUEEZE, GAMBLES_ON } from '../core/catalog.js';

export const counts = (faces) => { const c = [0, 0, 0, 0, 0, 0]; for (const f of faces) c[f]++; return c; };
/** worth of `n` (3, 4, 5) of face f that came in one roll */
export const setWorth = (f, n) => SETS[f] * TIMES[n];

/** What a roll is worth when every scoring die is set aside: { lumps, used: [true, ..] (which dice), set: face or -1, setN, parts: [[face, how many dice, lumps], ..] }.  lumps 0: a Poople. */
export function judge(faces) {
  const c = counts(faces), out = { lumps: 0, used: faces.map(() => false), set: -1, setN: 0, parts: [], c };
  for (let f = 0; f < 6; f++) {
    if (!c[f]) continue; let w = 0; if (c[f] >= 3 && SETS[f]) { w = setWorth(f, c[f]); out.set = f; out.setN = c[f]; } else if (FACES[f].one) w = FACES[f].one * c[f]; if (!w) continue;
    out.lumps += w; out.parts.push([f, c[f], w]); faces.forEach((g, i) => { if (g === f) out.used[i] = true; });
  }
  return out;
}

/** the chance that at least one of n dice shows one certain face */
export const hit = (n) => 1 - Math.pow(5 / 6, n);

/** The gamble in a roll, the first of this list that is there. stack: the lumps on the seat BEFORE this roll, what was scooped from the floor included.
 *   { kind, face, roll: how many dice are rolled once, hold: how many stay, p: the chance to win, win: lumps added when it is won (the least), wins: [..by how many match], sure: what the other button brings (may be < 0: flies) } */
export function offerFor(faces, j, stack = 0) {
  const n = faces.length, c = j.c; if (!j.lumps || !GAMBLES_ON) return null;
  if (n === 5 && c.every((v) => v < 2)) { const face = c.indexOf(0); return { kind: 'buffet', face, roll: 5, hold: 0, p: hit(5), win: BUFFET.win, sure: BUFFET.sure }; }
  if (j.setN === 3 && n === 5) { const w = SETS[j.set]; return { kind: 'push', face: j.set, roll: 2, hold: 3, p: hit(2), win: w * PUSH[4], wins: [w * PUSH[4], w * PUSH[5]], sure: j.lumps }; }
  if (c[FLY.face] >= FLY.from) { const k = c[FLY.face], eat = Math.min(stack + j.lumps, FLY.eats * k); return { kind: 'swat', face: FLY.face, roll: k, hold: n - k, p: Math.pow(5 / 6, k), win: j.lumps + FLY.pays * k, sure: j.lumps - eat, eat }; }
  if (n >= SQUEEZE.from) for (const f of SQUEEZE.order) if (c[f] === 2) return { kind: 'squeeze', face: f, roll: n - 2, hold: 2, p: hit(n - 2), win: SQUEEZE.win[f], sure: j.lumps };
  return null;
}
/** how a gamble came out: the lumps won, 0: lost. faces: the dice that were rolled for it */
export function settle(o, faces) {
  const k = faces.filter((f) => f === o.face).length;
  if (o.kind === 'swat') return k ? 0 : o.win; if (!k) return 0; return o.wins ? o.wins[k - 1] : o.win;
}
/** what the dice alone say, for a roll-off: no gambles, no flies */
export const plain = (faces) => judge(faces).lumps;

/** every different roll of n dice, with its chance: [[faces], p] */
const ALL = []; const fact = [1, 1, 2, 6, 24, 120];
export function rolls(n) {
  if (ALL[n]) return ALL[n]; const out = [], go = (f, left, l) => { if (f === 5) { const all = [...l, ...Array(left).fill(5)], c = counts(all); out.push([all, fact[n] / c.reduce((a, v) => a * fact[v], 1) / Math.pow(6, n)]); return; } for (let k = left; k >= 0; k--) go(f + 1, left - k, [...l, ...Array(k).fill(f)]); }; go(0, n, []); return (ALL[n] = out);
}
/** the chance that n dice show nothing at all */
const BUST = []; export const bust = (n) => (BUST[n] ??= rolls(n).reduce((a, [f, p]) => a + (judge(f).lumps ? 0 : p), 0));
