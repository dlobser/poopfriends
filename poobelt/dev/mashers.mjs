// The test that matters (round 2): does one button, mashed, lose? Bots for dev/game-test.mjs; `node poobelt/dev/mashers.mjs [matches]` prints the table alone.
//   masher   one button, 7.5 presses a second, for ever. 'near': walks up and mashes when in reach. 'walk': leans towards the other all the time (so Fling comes out as Face Smear)
//   answerer sees 0.2 s late, blocks what it sees coming (low ones crouching), answers a grab with a Fling, and hits back with one of three quick moves when it has blocked or the other is stuck (or reels: its block was early enough to be a parry, which it never aims for). It never starts anything
import { createBout, noHands } from '../js/game/bout.js'; import { MOVES, CAST } from '../js/core/catalog.js';
export function masher(b, me, btn, walk) { const f = b.fighters[me], o = b.fighters[1 - me]; let n = 0; return () => { n++; const h = noHands(), gap = b.gap(), near = gap < (btn === 'grab' ? 26 : btn === 'blast' ? 300 : 78); if (walk || !near) h.x = o.x > f.x ? 1 : -1; if (walk || near) h[btn] = btn === 'block' ? true : n % 8 < 4; return h; }; }
export function answerer(b, me) {
  const f = b.fighters[me], o = b.fighters[1 - me], past = []; let hold = 0, low = false, seen = -1, n = 0, calm = 0, run = 0;
  return () => {
    n++; past.push({ state: o.state, move: o.move, phase: o.phase, uid: o.uid, y: o.y }); if (past.length > 13) past.shift(); const s = past[0], h = noHands(), gap = b.gap(), to = o.x > f.x ? 1 : -1; if (hold > 0) hold--; calm = o.state === 'move' ? 0 : calm + 1; if (run > 0) run--;
    /** the answer: a Fling, a Low Fling or a Face Smear, whichever it has used least (it must not tire itself) */
    const hit = () => { const w = (k) => f.stale[k] || 0, l = [['fling', w('fling')], ['low', w('low') + 0.5], ['smear', w('smear') + (gap < 60 ? 0.2 : 9)]].sort((x, y) => x[1] - y[1])[0][0]; h.x = l === 'smear' ? to : 0; h.down = l === 'low'; h.block = false; h.fling = n % 6 < 3; };
    if (s.state === 'move' && s.phase !== 'rec' && s.uid !== seen && s.move !== 'dry') { const m = MOVES[s.move]; if (gap < m.reach + 90 || m.reach > 200 || s.move === 'skid') { seen = s.uid; if (s.move === 'grab') { h.fling = true; return h; } hold = s.move === 'lob' ? 66 : m.wind > 0.3 ? 40 : 18; low = m.high === 'low'; } }
    if (s.y > 0 && gap < 150 && f.state !== 'block') { hold = Math.max(hold, 6); low = false; }
    if (o.reel) { if (gap > 84) h.x = to; else hit(); return h; }
    if (hold) { h.block = true; h.down = low; } else if (gap > 220) { if (!run) run = 20; h.x = run > 17 || run < 14 ? to : 0; } else if (gap > 90 || calm > 70) h.x = to;
    if (f.state === 'block' || (f.state === 'move' && f.landed) || (!hold && gap < 95 && ((s.state === 'move' && s.phase === 'rec') || s.state === 'land') && o.state !== 'idle')) hit(); return h;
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
/* ---- every move, one at a time (round 4). spammer: does move `id` and nothing else, for ever: it walks into reach, presses 7.5 times a second with the right direction held, and jumps for the moves in the air.
   'near': from as close as it gets; a long shot is pressed whether it is loaded or not.  'edge': from as far away as it still reaches, and a long shot only when it is loaded */
const G = { fling: ['fling', 0, 0, 20, 78], low: ['fling', 0, 1, 20, 84], smear: ['fling', 1, 0, 20, 84], gey: ['fling', -1, 0, 20, 52], blast: ['blast', 0, 0, 60, 430], lob: ['blast', -1, 0, 120, 430], skid: ['blast', 0, 1, 60, 290], rub: ['grab', 1, 0, 10, 40], sit: ['grab', -1, 0, 10, 40], shake: ['grab', 0, 1, 30, 110] };
/** in the air: [[seconds since the jump, button, down]...], from how far away (near, edge) */
const A = { mail: [[[0.28, 'fling', 0]], 60, 140], spin: [[[0.14, 'fling', 0], [0.32, 'fling', 0]], 50, 130], dust: [[[0.13, 'blast', 0]], 30, 110], jet: [[[0.13, 'blast', 0], [0.38, 'blast', 0]], 30, 90], bomb: [[[0.27, 'blast', 1]], 50, 110], hat: [[[0.36, 'grab', 0]], 40, 110] };
export const ALL = [...Object.keys(G), ...Object.keys(A)];
export function spammer(b, me, id, edge) {
  const f = b.fighters[me], o = b.fighters[1 - me]; let n = 0, air = -1;
  return () => { n++; const h = noHands(), gap = b.gap(), to = o.x > f.x ? 1 : -1;
    if (G[id]) { const [btn, x, down, near, far] = G[id], go = edge ? far : near; if (gap > go && !(f.state === 'move')) { h.x = to; if (!edge && gap < far && n % 8 < 4) { h[btn] = true; h.x = x * to; h.down = !!down; } return h; } const wait = edge && MOVES[id]?.load !== undefined && f.load < 1; h.x = x * to; h.down = !!down; h[btn] = !wait && n % 8 < 4; if (wait) { h.x = gap < far * 0.6 ? -to : 0; } return h; }
    const [list, near, far] = A[id]; if (f.state === 'squat' || f.y > 0) { air++; h.x = f.state === 'squat' ? to : 0; for (const [at, btn, down] of list) if (air >= Math.round(at * 60) && air < Math.round(at * 60) + 4) { h[btn] = true; h.down = !!down; } return h; }
    air = -1; if (gap > (edge ? far : near)) h.x = to; else { h.up = n % 4 < 2; h.x = to; } return h; };
}
/** any two pairs of hands against each other. hand: (b, me) -> () => hands, or a computer's level */
export function match(mine, theirs, n = 40, seed = 400) {
  const r = { won: 0, lost: 0, drawn: 0, rounds: 0, roundsWon: 0, cover: [0, 0], best: 0, secs: 0, parried: 0, moves: 0 };
  for (let s = 0; s < n; s++) { const me = s & 1, lv = (h) => (typeof h === 'number' ? h : 0), b = createBout({ fighters: [CAST[s % 8].id, CAST[(s * 3 + 1) % 8].id], cpu: me ? [lv(theirs), lv(mine)] : [lv(mine), lv(theirs)], seed: seed + s }), m = lv(mine) ? null : mine(b, me), a = lv(theirs) ? null : theirs(b, 1 - me); let i = 0;
    while (b.state !== 'done' && i++ < 30000) { if (m) b.hands[me] = m(); if (a) b.hands[1 - me] = a(); b.step(1 / 60); for (const e of b.events) if (e.type === 'parry' && e.by === me) r.parried++; else if (e.type === 'move' && e.p === me) r.moves++; }
    if (b.winner < 0) r.drawn++; else if (b.winner === me) r.won++; else r.lost++; r.best = Math.max(r.best, b.fighters[me].best); for (const h of b.history) { r.rounds++; r.secs += h.time; if (h.w === me) r.roundsWon++; r.cover[0] += h.cover[me]; r.cover[1] += h.cover[1 - me]; } }
  r.cover = r.cover.map((c) => Math.round(c / r.rounds)); r.secs /= r.rounds; return r;
}
export const FOES = [['Drip', 1], ['Plumber', 2], ['Grand Flusher', 3], ['answerer', answerer]];
/** every move against everybody -> [{ id, how, r: [against Drip, Plumber, Grand Flusher, the answerer] }] */
export function everyMove(n = 40, ids = ALL) { const rows = []; for (const id of ids) for (const edge of [false, true]) rows.push({ id, how: edge ? 'edge' : 'near', r: FOES.map(([, f]) => match((b, me) => spammer(b, me, id, edge), f, n)) }); return rows; }
if (process.argv[1]?.endsWith('mashers.mjs')) {
  const n = +process.argv[2] || 40; for (const r of table(n)) console.log(line(r));
  console.log(`\none move and nothing else, ${n} matches each: matches won by it (its cover, the other's cover at the end of a round)\n  ${'move'.padEnd(14)}${FOES.map(([k]) => k.padEnd(20)).join('')}`); const sum = FOES.map(() => 0); let c = 0;
  for (const { id, how, r } of everyMove(n, process.argv[3]?.split(',') || ALL)) { c++; r.forEach((q, i) => { sum[i] += q.won; }); console.log('  ' + `${id} ${how}`.padEnd(14) + r.map((q) => `${Math.round(q.won / n * 100)}% (${q.cover.join(', ')})${q.parried ? ` p${(q.parried / q.rounds).toFixed(1)}` : ''}`.padEnd(20)).join('')); }
  console.log('  all'.padEnd(16) + sum.map((v) => `${(v / c / n * 100).toFixed(1)}%`.padEnd(20)).join(''));
}
