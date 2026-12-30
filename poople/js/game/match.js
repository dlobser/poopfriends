// Poople: a whole game, turn by turn. Pure and without time: each call does its thing at once and answers with what happened; the stage takes as long as it
// likes to show it.
//   createMatch({ players: n, target, leftovers, seed }) -> match
//   match.phase   'start' (only a roll) | 'choose' (roll or keep) | 'offer' (a gamble: yes or no) | 'rolloff' (a roll each) | 'over'
//   match.roll(), match.keep(), match.yes(), match.no()  -> [events] ([] = not now)
// Events: { type } turn (p, last, need) · roll (p, idx: which dice, faces, why: 'roll' | the gamble) · scoop (n) · offer (o) · aside (idx, parts, lumps, set, setN) · eat (n) · won (o, lumps, k) · clean · poople (lost, left, o) · keep (n, bank)
//         · last (p: who got there) · tie (who) · rolled (p, lumps) · win (p)
import { createRng } from './rng.js';
import { judge, offerFor, settle, plain, bust } from './rules.js';
import { LEFT } from '../core/catalog.js';

export function createMatch({ players = 2, target = 50, leftovers = true, seed = 1, first = -1 } = {}) {
  const rng = createRng(seed), n = players, m = { n, target, leftovers, seed, phase: 'start', cur: first >= 0 ? first % n : rng.int(n), turn: 1, bank: Array(n).fill(0), stack: 0, floor: 0, faces: [0, 1, 2, 3, 4], free: [true, true, true, true, true], offer: null, rolls: 0, last: null, tie: null, winner: -1, stats: Array.from({ length: n }, () => ({ turns: 0, poopled: 0, lost: 0, best: 0, dared: 0, won: 0, tall: 0 })) };
  let ev = [], pend = null, wait = []; const die = m.die = () => rng.int(6), S = () => m.stats[m.cur], idx = () => m.free.map((f, i) => (f ? i : -1)).filter((i) => i >= 0), all = () => m.free.fill(true), done = () => { const e = ev; ev = []; return e; }, say = (type, o = {}) => ev.push({ type, p: m.cur, ...o });
  m.left = () => m.free.filter(Boolean).length; m.risk = () => bust(m.left());
  /** in the last round: the lumps the stack must have to be level with the best, else 0 */
  m.need = () => (m.last ? Math.max(0, Math.max(...m.bank) - m.bank[m.cur]) : 0);
  m.maynot = () => m.last && m.stack < m.need();      // keeping now would lose the game for certain
  /** throw the dice in `list` */
  function toss(list, why) { for (const i of list) m.faces[i] = die(); say('roll', { idx: list, faces: list.map((i) => m.faces[i]), why }); return list.map((i) => m.faces[i]); }
  function tall() { S().tall = Math.max(S().tall, m.stack); }
  function begin() { m.stack = 0; m.rolls = 0; m.offer = pend = null; all(); m.phase = 'start'; S().turns++; say('turn', { last: !!m.last, need: m.need() }); }
  function next() {
    if (m.last) { m.last.left = m.last.left.filter((p) => p !== m.cur); if (!m.last.left.length) { finish(); return; } } m.cur = (m.cur + 1) % n; if (m.last) while (!m.last.left.includes(m.cur)) m.cur = (m.cur + 1) % n; m.turn++; begin();
  }
  function finish() { const top = Math.max(...m.bank), who = m.bank.map((b, p) => (b === top ? p : -1)).filter((p) => p >= 0); if (who.length === 1) win(who[0]); else tied(who); }
  function win(p) { m.winner = p; m.phase = 'over'; m.cur = p; say('win'); }
  function tied(who) { m.tie = { who, got: [] }; wait = who.slice(); say('tie', { who }); m.cur = wait[0]; m.phase = 'rolloff'; all(); m.stack = 0; say('turn', { off: true }); }
  function poople(o = null) { const lost = m.stack, left = m.leftovers ? Math.floor(lost * LEFT.part) : 0; S().poopled++; S().lost += lost; m.stack = 0; m.floor += left; m.offer = null; say('poople', { lost, left, o }); next(); }
  /** the scoring dice go aside, their lumps go on */
  function sure() { const { list, j, o } = pend, k = list.filter((_, i) => j.used[i]), lumps = o && o.kind === 'buffet' ? o.sure : j.lumps; for (const i of k) m.free[i] = false; m.stack += lumps; say('aside', { idx: k, parts: j.parts, lumps, set: j.set, setN: j.setN }); if (o && o.eat) { m.stack = Math.max(0, m.stack - o.eat); say('eat', { n: o.eat }); } tall(); pend = null; m.offer = null; if (!idx().length) { all(); say('clean'); } m.phase = 'choose'; }
  m.roll = () => {
    if (m.phase === 'rolloff') { const f = toss([0, 1, 2, 3, 4], 'off'), v = plain(f); m.tie.got.push([m.cur, v]); say('rolled', { lumps: v }); wait.shift(); if (wait.length) { m.cur = wait[0]; say('turn', { off: true }); return done(); } const top = Math.max(...m.tie.got.map((g) => g[1])), who = m.tie.got.filter((g) => g[1] === top).map((g) => g[0]); if (who.length === 1) win(who[0]); else tied(who); return done(); }
    if (m.phase !== 'start' && m.phase !== 'choose') return []; const list = idx(), f = toss(list, 'roll'), j = judge(f); m.rolls++; if (!j.lumps) { poople(); return done(); }
    if (m.floor && m.rolls === 1) { m.stack += m.floor; say('scoop', { n: m.floor }); m.floor = 0; }
    const o = offerFor(f, j, m.stack); pend = { list, j, o }; if (o) { m.offer = o; o.idx = list.filter((_, i) => (o.kind === 'buffet' ? true : o.kind === 'push' || o.kind === 'squeeze' ? f[i] !== o.face : f[i] === o.face)); o.after = Math.max(0, m.stack + o.sure); m.phase = 'offer'; say('offer', { o }); } else sure(); return done();
  };
  m.no = () => { if (m.phase !== 'offer') return []; sure(); return done(); };
  m.yes = () => {
    if (m.phase !== 'offer') return []; const o = m.offer; S().dared++; const f = toss(o.idx, o.kind), w = settle(o, f); if (!w) { poople(o); return done(); } S().won++; pend = null; m.offer = null; m.stack += w; tall(); all(); say('won', { o, lumps: w, k: f.filter((x) => x === o.face).length }); m.phase = 'choose'; return done();
  };
  m.keep = () => {
    if (m.phase !== 'choose' || m.maynot()) return []; const p = m.cur, k = m.stack; m.bank[p] += k; m.stack = 0; S().best = Math.max(S().best, k); say('keep', { n: k, bank: m.bank[p] }); if (!m.last && m.bank[p] >= m.target) { m.last = { by: p, left: m.bank.map((_, q) => q) }; say('last'); } next(); return done();
  };
  begin(); m.first = done();
  return m;
}
