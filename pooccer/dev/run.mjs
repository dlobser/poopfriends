// Helpers for the node tests: a whole match between computer drivers.
import { createMatch, createDriver } from '../js/game/index.js';
export function play({ levels, seed, mins = 3, most = 900, each }) {
  const m = createMatch({ seats: levels.map(() => ({ who: 'cpu' })), mins, seed }), ds = levels.map((level, i) => createDriver({ match: m, i, level, seed })); let n = 0;
  while (m.phase !== 'over' && n++ < most * 120) { for (const d of ds) d.step(); m.step(); if (each) each(m, ds); } m.steps = n; return m;
}
/** N matches at once and what came of them. swap: the two sides change ends every other match (levels[0] and [1] change places) */
export function many({ levels, N = 40, mins = 3, swap = false, seed0 = 1, raw = false }) {
  const r = { levels: levels.join(' '), N, goals: 0, pts: [0, 0], win: [0, 0, 0], left: 0, right: 0, by: [0, 0, 0, 0, 0, 0], own: 0, gaps: [], burps: 0, golden: 0, goldSecs: 0, shots: 0, saves: 0, rams: 0, spins: 0, piles: 0, cans: 0, unfinished: 0, stuck: 0 };
  for (let s = seed0; s < seed0 + N; s++) {
    const f = swap && s & 1, l = f ? levels.map((_, i) => levels[i ^ 1]) : levels, m = play({ levels: l, seed: s, mins }), S = m.stats; r.goals += S.goals.length; const a = m.score[f ? 1 : 0], b = m.score[f ? 0 : 1]; r.pts[0] += a; r.pts[1] += b; r.win[a > b ? 0 : a < b ? 1 : 2]++; if (m.winner === 0) r.left++; else if (m.winner === 1) r.right++;
    for (const g of S.goals) { r.by[g.pts - 1]++; if (g.own) r.own++; } r.gaps.push(...S.gaps); r.burps += S.burps; r.golden += S.golden; if (S.golden) r.goldSecs += S.play - mins * 60; r.shots += S.shots; r.saves += S.saves; for (const k of m.karts) { r.rams += k.stats.rams; r.spins += k.stats.spins; r.piles += k.stats.piles; r.cans += k.stats.cans; } if (m.phase !== 'over') r.unfinished++;
  }
  return raw ? r : summary([r]);
}
/** several raw answers of many() for the same pairing, as one, a match */
export function summary(list) {
  const r = list.reduce((a, b) => { const o = {}; for (const k in a) o[k] = k === 'levels' ? a[k] : k === 'gaps' ? a[k].concat(b[k]) : Array.isArray(a[k]) ? a[k].map((v, i) => v + b[k][i]) : a[k] + b[k]; return o; }), N = r.N;
  r.gaps.sort((a, b) => a - b); const at = (q) => r.gaps[Math.min(r.gaps.length - 1, (r.gaps.length * q) | 0)] || 0, n = (v) => +(v / N).toFixed(1); return { ...r, gaps: undefined, goals: n(r.goals), pts: r.pts.map(n), by: r.by.map((v) => Math.round(100 * v / Math.max(1, r.goals))), own: Math.round(100 * r.own / Math.max(1, r.goals)), gap: [at(0.5), at(0.95), at(1)].map((v) => +v.toFixed(1)), burps: +(r.burps / N).toFixed(2), shots: n(r.shots), saves: n(r.saves), rams: n(r.rams), spins: n(r.spins), piles: n(r.piles), cans: n(r.cans), goldSecs: r.golden ? +(r.goldSecs / r.golden).toFixed(1) : 0 };
}
export const line = (r) => `${r.levels.padEnd(20)} goals ${r.goals}  points ${r.pts.join('-')}  wins ${r.win.join('/')} (left ${r.left}, right ${r.right})  goals worth 1..6 ${r.by.join(' ')}%  own ${r.own}%  touches apart ${r.gap.join(' / ')} s  burps ${r.burps}  next-goal-wins ${r.golden} (${r.goldSecs} s)  shots ${r.shots} saves ${r.saves} rams ${r.rams} spins ${r.spins} piles ${r.piles} cans ${r.cans}${r.unfinished ? '  UNFINISHED ' + r.unfinished : ''}`;
