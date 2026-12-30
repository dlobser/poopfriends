// The test that matters (round 2): does one button, mashed, lose? Bots for dev/game-test.mjs; `node poobelt/dev/mashers.mjs [matches]` prints the table alone.
//   masher   one button, 7.5 presses a second, for ever. 'near': walks up and mashes when in reach. 'walk': leans towards the other all the time (so Fling comes out as Face Smear)
//   answerer sees 0.2 s late, blocks what it sees coming (low ones crouching), answers a grab with a Fling, and hits back when it has blocked or the other is stuck. It never starts anything
import { createBout, noHands } from '../js/game/bout.js'; import { MOVES, CAST } from '../js/core/catalog.js';
export function masher(b, me, btn, walk) { const f = b.fighters[me], o = b.fighters[1 - me]; let n = 0; return () => { n++; const h = noHands(), gap = b.gap(), near = gap < (btn === 'grab' ? 26 : btn === 'blast' ? 300 : 78); if (walk || !near) h.x = o.x > f.x ? 1 : -1; if (walk || near) h[btn] = btn === 'block' ? true : n % 8 < 4; return h; }; }
export function answerer(b, me) {
  const f = b.fighters[me], o = b.fighters[1 - me], past = []; let hold = 0, low = false, seen = -1, n = 0, calm = 0;
  return () => {
    n++; past.push({ state: o.state, move: o.move, phase: o.phase, uid: o.uid, y: o.y }); if (past.length > 13) past.shift(); const s = past[0], h = noHands(), gap = b.gap(), to = o.x > f.x ? 1 : -1; if (hold > 0) hold--; calm = o.state === 'move' ? 0 : calm + 1;
    if (s.state === 'move' && s.phase !== 'rec' && s.uid !== seen && s.move !== 'dry') { const m = MOVES[s.move]; if (gap < m.reach + 90 || m.reach > 200 || s.move === 'skid') { seen = s.uid; if (s.move === 'grab') { h.fling = true; return h; } hold = m.wind > 0.3 ? 40 : 18; low = m.high === 'low'; } }
    if (f.state === 'block' || (f.state === 'move' && f.landed)) h.fling = n % 6 < 3; else if (!hold && gap < 95 && ((s.state === 'move' && s.phase === 'rec') || s.state === 'land') && o.state !== 'idle') h.fling = n % 6 < 3;
    if (hold) { h.block = true; h.down = low; } else if (gap > 90 || calm > 70) h.x = to; return h;
  };
}
/** n matches, sides and fighters changing -> { won, lost, drawn, rounds, roundsWon, cover: [masher's, the other's] at the end of a round } */
export function contest(btn, walk, against, n = 40) {
  const r = { won: 0, lost: 0, drawn: 0, rounds: 0, roundsWon: 0, cover: [0, 0], best: 0 };
  for (let s = 0; s < n; s++) { const me = s & 1, b = createBout({ fighters: [CAST[s % 8].id, CAST[(s * 3 + 1) % 8].id], cpu: [0, 1].map((i) => (i !== me && against > 0 ? against : 0)), seed: 400 + s }), m = masher(b, me, btn, walk), a = against ? null : answerer(b, 1 - me); let i = 0;
    while (b.state !== 'done' && i++ < 30000) { b.hands[me] = m(); if (a) b.hands[1 - me] = a(); b.step(1 / 60); }
    if (b.winner < 0) r.drawn++; else if (b.winner === me) r.won++; else r.lost++; r.best = Math.max(r.best, b.fighters[me].best); for (const h of b.history) { r.rounds++; if (h.w === me) r.roundsWon++; r.cover[0] += h.cover[me]; r.cover[1] += h.cover[1 - me]; } }
  r.cover = r.cover.map((c) => Math.round(c / r.rounds)); return r;
}
export function table(n = 40) { const rows = []; for (const btn of ['fling', 'blast', 'grab', 'block']) for (const walk of [false, true]) for (const against of [2, 0]) { if (btn === 'block' && (walk || !against)) continue; rows.push({ btn, how: walk ? 'walk' : 'near', against: against ? 'Plumber' : 'answerer', ...contest(btn, walk, against, n) }); } return rows; }
export const line = (r) => `  mashing ${r.btn} (${r.how}) v ${r.against}: won ${r.won}, lost ${r.lost}, drawn ${r.drawn}; rounds ${r.roundsWon} of ${r.rounds}; cover at the end of a round, masher ${r.cover[0]}, other ${r.cover[1]}`;
if (process.argv[1]?.endsWith('mashers.mjs')) for (const r of table(+process.argv[2] || 40)) console.log(line(r));
