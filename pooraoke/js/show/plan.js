// The choreographer: who dances what, in phrases, and where everybody stands. After the idea of PooToones' dance.js (a plan every few bars, the same
// step for all in a chorus, neighbours mirrored) and grown from there: formations, solos, one half against the other, a round (each a beat later),
// one who starts and the others who join in, and a last bar that ends in a pose struck on the next "one".
//   part 0 quiet, 1 a groove, 2 big: from now.energy, with some stickiness
//   bar()  at every bar line: goes on with the plan, or makes the next one
import { ANIMALS, ACCENTS } from '../core/catalog.js';
import { clamp, num } from './parts.js';
import { choose, LIKES, dance, timeOf, MOMENTS } from './moves.js';

/* ------------------------------------------------------------------ where they stand */
// c: -1 .. 1 across the row, i of n from the left -> z
const SHAPES = {
  line: () => 95, vee: (c) => 50 + 115 * Math.abs(c), arrow: (c) => 165 - 110 * Math.abs(c), left: (c) => 105 + 62 * c, right: (c) => 105 - 62 * c, zig: (c, i) => (i % 2 ? 62 : 158), zag: (c, i) => (i % 2 ? 158 : 62), pairs: (c, i) => (i % 4 < 2 ? 70 : 145), bow: (c) => 60 + 110 * c * c,
};
const NAMES = Object.keys(SHAPES);

export function createPlan(S) {
  const me = { part: 0, plan: null, shape: '', side: -1, shapeAge: 9, used: [], n: 0, last: '', soloT: 0, soloN: 0 };
  const d = (n) => n / S.m;

  /** Everybody's place in this formation (in a narrow frame, with many of them: two rows): the singer's column is kept free of dancers, and the big ones go to the back and the outside. */
  function places(shape, side) {
    const W = S.W / S.U, l = S.dancers, n = l.length, s = S.singer, all = n + (s ? 1 : 0), gap = Math.min(196, (W - 290) / Math.max(1, all - 1)), narrow = me.tight = gap < 170, out = new Map(); if (!all) return out;
    const cols = []; for (let i = 0; i < all; i++) cols.push(i - (all - 1) / 2);
    let mine = -1; if (s) { mine = all % 2 ? (all - 1) / 2 : side < 0 ? all / 2 - 1 : all / 2; const x = cols[mine] + (all % 2 ? side * 0.32 : 0); if (all % 2 && all > 1 && cols[mine + side] !== undefined) cols[mine + side] += side * 0.16; out.set(s, { x: S.W / 2 + x * gap * S.U, z: -34 }); }
    const free = []; for (let i = 0, k = 0; i < all; i++) if (i !== mine) { const c = all > 1 ? cols[i] / ((all - 1) / 2) : 0; let x = cols[i] * gap; if (shape === 'pairs' && n > 2) x += (k % 2 ? -1 : 1) * gap * 0.09; free.push({ x: S.W / 2 + x * S.U, z: narrow ? ((k % 2 === 0) === (side < 0) ? 34 : 205) : SHAPES[shape](clamp(c, -1, 1), k, n), c: Math.abs(c) }); k++; }
    // the cheapest of all the ways to share them out (24 at most, 120 in the jukebox)
    let best = null, cost = 1e9; const use = [], taken = free.map(() => false), size = l.map((a) => num(ANIMALS[a.id].size, 1) - 1), luck = l.map(() => free.map(() => S.R.range(0, 0.35)));
    const walk = (i, c) => { if (c >= cost) return; if (i === n) { cost = c; best = use.slice(); return; } for (let j = 0; j < free.length; j++) if (!taken[j]) { taken[j] = true; use[i] = j; const f = free[j]; walk(i + 1, c + luck[i][j] + Math.abs(f.x - l[i].x) / (S.W * 0.9) - size[i] * (f.z / 60 + f.c * 1.5) * 1.6 + 2); taken[j] = false; } };
    walk(0, 0); if (best) l.forEach((a, i) => out.set(a, free[best[i]])); return out;
  }
  me.places = places;
  /** to a new formation. how: 'put' at once, 'walk', 'dance' */
  me.form = (how = 'walk', shape = '', turnSides = false) => {
    if (!shape || !SHAPES[shape]) { const l = NAMES.filter((k) => k !== me.shape && (k !== 'pairs' || S.dancers.length > 2)); shape = l[S.R.int(l.length)]; } me.shape = shape; if (turnSides) me.side = -me.side; me.shapeAge = 0;
    for (const [a, q] of places(shape, me.side)) { if (how === 'put') { a.put(q.x, q.z); continue; } if (a.role === 'leaving') continue; if (a.coming) { a.go(q.x, q.z); continue; } a.go(q.x, q.z, a === S.singer && S.now.singing ? 'dance' : how === 'dance' ? 'dance' : ''); }
  };

  /* ------------------------------------------------------------------ what they dance */
  const partOf = (e) => { const p = me.part; return p === 2 ? (e < 1.05 ? (e < 0.5 ? 0 : 1) : 2) : p === 1 ? (e > 1.4 ? 2 : e < 0.55 ? 0 : 1) : e > 1.4 ? 2 : e > 0.75 ? 1 : 0; };
  const row = () => S.dancers.slice().sort((a, b) => a.home.x - b.home.x);
  const dry = (a) => S.goo.at(a.x) < 2.5 * S.U;
  const pick = (e, o) => { const id = choose(S.R, e, me.used, { sure: S.now.measured, tight: me.tight, ...o }); me.used.push(id); if (me.used.length > 5) me.used.shift(); return id; };
  const mirror = (i) => (i % 2 ? -1 : 1);
  function solo(on, a) { if (S.soloist && S.soloist !== a) { const o = S.soloist; S.soloist = null; if (o.on && o.role === 'dancer') o.go(me.back.x, me.back.z, 'dance'); } if (on) { S.soloist = a; me.back = { x: a.home.x, z: a.home.z }; const mid = S.W / 2, busy = S.now.singing || S.now.wordsIn < 3; a.go(busy || !S.singer ? a.home.x + (mid - a.home.x) * 0.12 : a.home.x + (mid - a.home.x) * 0.35, busy ? 24 : 2, 'dance'); } else if (S.soloist) { const o = S.soloist; S.soloist = null; if (o.on && o.role === 'dancer') o.go(me.back.x, me.back.z, 'dance'); } }
  const watch = (who) => { for (const o of S.dancers) o.eyes = who && o !== who ? who : null; };

  function make(big) {
    const N = S.now, R = S.R, B0 = S.B0; let l = row(); const n = l.length, e = me.part === 2 ? Math.max(1.5, N.energy) : me.part === 1 ? 1 : 0.2, sure = N.measured;
    S.m = timeOf(N.bpm); const bars = clamp(Math.round(16 / (4 * S.m)), 2, 8), left = N.left > 0 ? N.left / S.spb / 4 : 99, p = me.plan = { from: B0, bars, k: 0, kind: '', part: me.part, move: '', move2: '', end: 0, accent: '' };
    if (left < bars * 1.4 && left > 1) p.bars = Math.max(2, Math.round(left)); p.end = B0 + p.bars * 4; me.shapeAge++; me.n++;
    if (S.soloist) solo(false);
    // where
    if (n && (big ? me.shapeAge > 1 : me.shapeAge > (me.part ? 2 : 3)) && S.time > 4) { me.form(me.part && R.next() < 0.5 ? 'dance' : 'walk', '', me.shapeAge > 1 && R.next() < 0.45 && !N.singing); l = row(); }
    // what
    let k; const quiet = S.now.singing === false && (N.wordsIn > 5 || !N.hasWords), last = me.last;
    if (n < 2) k = 'all'; else if (!sure) k = 'each'; else if (big) k = 'all';
    else { const w = me.part === 2 ? { all: 5, round: 2, halves: 2, solo: quiet ? 3.5 : 1.2, pairs: 0.6 } : me.part === 1 ? { all: 2.4, round: 1, halves: 1.4, solo: quiet ? 3.2 : 1, pairs: 1.5, each: 1.2, join: 1.4 } : { each: 2.6, join: 1.8, pairs: 1.4, all: 1.2, solo: quiet ? 1 : 0.2 }; w[last] = (w[last] || 0) * 0.25; let t = 0; for (const q in w) t += w[q]; let r = R.next() * t; for (const q in w) { r -= w[q]; k = q; if (r <= 0) break; } if (N.phase === 'intro' && me.n < 3 && sure) k = 'join'; }
    p.kind = k; me.last = k; const bum = me.part === 2 || S.settings.poop > 0; const id = p.move = pick(e, { bum }), f0 = R.next() < 0.5 ? 1 : -1;
    const wide = 0.72, set = (a, i, id, o = B0) => { a.eyes = null; a.leanTo = 0; a.setMove(id, o, { face: f0 * mirror(i), turn: wide }); };
    if (k === 'all') l.forEach((a, i) => set(a, i, id));
    else if (k === 'round') l.forEach((a, i) => set(a, i, id, B0 + d(f0 > 0 ? i : n - 1 - i) - d(4 * n)));      // the same step, each a beat behind his neighbour
    else if (k === 'halves') { p.move2 = 'bop'; l.forEach((a, i) => set(a, i, i % 2 === 0 ? id : 'bop')); }
    else if (k === 'pairs') { const id2 = pick(e, { bum }); l.forEach((a, i) => { set(a, i, i < n / 2 ? id : id2); a.move.face = i % 2 ? -1 : 1; }); }
    else if (k === 'each') l.forEach((a, i) => { set(a, i, i ? pick(sure ? e : 0, { who: a.id, bum: false, floor: dry(a) && me.part > 0 }) : id); });
    else if (k === 'join') { const first = R.int(n); p.order = l.map((_, i) => (first + i) % n); l.forEach((a, i) => { if (i === first) set(a, i, id); else { set(a, i, R.next() < 0.6 ? 'bop' : 'sway'); a.eyes = l[first]; } }); }
    else if (k === 'solo') {
      let who = null, v = -1; for (const a of l) if (a.free || a.motion) { const w = S.time - (a.soloT || 0) + R.range(0, 20); if (w > v) { v = w; who = a; } } who = who || l[0]; who.soloT = S.time; const own = LIKES[who.id].filter((q) => !dance(q).floor || dry(who)), star = own[R.int(own.length)]; l.forEach((a, i) => { set(a, i, a === who ? star : R.next() < 0.75 ? 'bop' : 'clap'); }); if (me.part === 0) l.forEach((a) => { if (a !== who) a.setMove('sway', B0, { face: a.face, turn: 0.6 }); });
      who.move.face = who.x < S.W / 2 ? 1 : -1; p.move = star; solo(true, who); watch(who); S.spotOn(who, p.end); me.soloN++;
    }
    // how it ends: a pose on the next "one", or a turn before it
    const r = R.next(); p.accent = !sure || me.part === 0 ? (r < 0.15 && sure ? 'spinhop' : '') : r < 0.34 ? 'hit' : r < 0.54 ? 'spinhop' : r < 0.7 ? 'jump' : r < 0.84 ? 'drop' : '';
    S.camera.plan(p);
  }
  /** everybody who is free does this, so that it lands on beat b */
  me.accent = (id, b, list = S.dancers, rank = 1) => {
    const A = ACCENTS[id]; if (!A) return; const len = d(A.beats), lead = id === 'jump' ? d(1) : num(MOMENTS[A.pose], 0) / S.spb; if (rank === 5 && (id === 'jump' || id === 'spinhop')) b += lead;      // by hand it is the start that is on the beat
    for (let i = 0; i < list.length; i++) { const a = list[i]; if (!a.on || a.role === 'leaving' || (a.act && a.act.rank >= rank && rank < 5) || (a.motion && rank < 5)) continue; const b0 = Math.max(S.B, b - lead), skip = Math.max(0, (lead - (b - b0)) * S.spb), jump = id === 'jump', spin = id === 'spinhop', b1 = jump ? b + d(0.15) : spin ? b + 0.25 / S.spb : b + len - (id === 'hit' ? d(0.4) : 0);
      const mv = a.move, f = a.face; a.play(rank, [{ pose: A.pose, b0, b1, len: jump ? 0.96 : 0, skip, face: f, turn: 0.85, mood: 'happy' }], jump ? [{ b: b0, f: () => S.emit('boing', a.x, { who: a.id, size: 0.6 }) }, { b, f: () => a.thump(0.45) }] : spin ? [{ b: b0, f: () => S.emit('whoosh', a.x, { who: a.id }) }] : id === 'hit' ? [{ b, f: () => { a.sv += 2.6; } }] : id === 'bow' ? [{ b, f: () => S.emit('bow', a.x, { who: a.id }) }] : [], null, id); if (mv) a.move = mv; }
  };

  me.bar = () => {
    const N = S.now, R = S.R, was = me.part; if (S.finale) return; me.part = S.now.measured ? partOf(N.energy) : Math.min(1, partOf(N.energy)); const p = me.plan, up = me.part === 2 && was < 2, changed = me.part !== was;
    if (p) p.k++; const over = !p || p.k >= p.bars || S.fresh, big = up && !S.fresh;
    if (over || big || (changed && p.k >= 2)) { const hit = over && p && p.accent && !S.fresh; S.fresh = false; make(big); if (big || (hit && p.accent === 'hit')) { if (!big || !S.settings.poop) me.accent('hit', S.B0, S.dancers.filter((a) => !a.act)); } S.pooping.bar({ first: true, bars: me.plan.bars, last: me.plan.bars === 1, end: me.plan.end, big, part: me.part }); return; }
    // in the middle of a phrase
    const l = row(), half = p.k * 2 === p.bars, end = p.k === p.bars - 1;
    if (p.kind === 'join' && p.order) { for (let j = 0; j <= Math.min(p.order.length - 1, Math.ceil(p.k * p.order.length / Math.max(2, p.bars - 1))); j++) { const a = l[p.order[j]]; if (a && a.move && a.move.asked !== p.move && a.free) { a.eyes = null; a.setMove(p.move, S.B0, { face: mirror(p.order[j]) }); a.sv += 2; } } }
    else if (p.kind === 'halves' && (half || p.bars < 3)) l.forEach((a, i) => { if (a.move) { a.setMove((i % 2 === 0) !== half ? p.move : 'bop', S.B0, { face: -a.move.face }); } });
    else if (half && (p.kind === 'all' || p.kind === 'pairs') && R.next() < 0.6) { if (R.next() < 0.5 && p.bars * S.m >= 4 && me.part) { const id = pick(me.part, { bum: me.part === 2 }); l.forEach((a, i) => { if (a.move && a.move.asked === p.move) a.setMove(id, S.B0, { face: a.move.face }); }); p.move = id; } else l.forEach((a) => { if (a.move) a.move.face = -a.move.face; }); }
    S.pooping.bar({ first: false, bars: p.bars, last: end, end: p.end, big: false, part: me.part });
    if (N.hit0 > 0.6 && me.part && R.next() < 0.14 && !end) me.accent('hit', S.B0, S.dancers.filter((a) => a.free && a !== S.soloist));
    if (end && (p.accent === 'jump' || p.accent === 'spinhop' || p.accent === 'drop')) { const id = p.accent; p.accent = ''; S.at(p.end - (id === 'drop' ? d(4) : Math.max(d(1.2), 1 / S.spb)), () => { if (!S.finale) me.accent(id, id === 'drop' ? p.end - d(3.6) : p.end, S.dancers.filter((a) => a.free)); }); }
  };
  me.reset = () => { me.plan = null; me.n = 0; me.shapeAge = 9; me.last = ''; if (S.soloist) solo(false); S.soloist = null; watch(null); };
  me.unsolo = () => { if (S.soloist) solo(false); watch(null); }; me.row = row; me.d = d; return me;
}
