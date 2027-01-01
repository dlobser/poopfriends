// The Laundry's own layout (CONTRACT.md, "ROUND 11", R11.4): thin columns with skinny tops and small pegs up their sides, and air between them. Built the way layouts.js says: called by attempt() in level.js with its tools.
//
// The way up is made of legs, one after the other:
//   chimney  two columns face to face, pegs now on one, now on the other: he hops up between them and out onto the top of one
//   poles    from skinny top to skinny top, each a jump away
//   tub      a tub of water or bleach hung in the air, to swim or to cross by its stones
//   plug, lid, build   the gates, as everywhere: a mass of foam (or hard soap) right across, and a top too high to jump to
// All columns hang: their feet end well over what is under them, so whoever falls lands on the ground below and can walk to the first step again. Nothing is closed in.
import { upright, surely } from './layouts.js';

const deep = new WeakMap();
/** what every layout that puts single pieces down needs (columns and rows are cells): put a piece, make a pad of it, prove it and keep the way to it open. held: rectangles [x0, x1, y0, y1] where nothing may stand */
export function tools(X, held, half) {
  const { G, GH, GW, C, pads, pools, stamps, looks, padOf, starts, joins, LEFT, RIGHT } = X;
  const last = () => pads[pads.length - 1], cell = v => Math.round(v / 4), wide = p => p.x1 - p.x0, thick = p => { let t = deep.get(p); if (t) return t; let b = p.h - 1; while (b > p.line && !p.mask.subarray(b * p.w, (b + 1) * p.w).some(v => v)) b--; deep.set(p, t = b + 1 - p.line); return t; };
  const IN = (LEFT >> 2) + 3, OUT = (RIGHT >> 2) - 3, SLIM = 10, PEG = 12;      // the first and last column clear of the walls; how wide a pole is; how far a peg sticks out
  const put = (p, gx, gy, flip, clip) => { const m = looks[p.look], x0 = Math.max(0, clip ? clip.x0 : 0), x1 = Math.min(GW, clip ? clip.x1 : GW), y0 = Math.max(0, clip ? clip.y0 : 0), y1 = Math.min(GH, clip ? clip.y1 : GH); for (let j = 0; j < p.h; j++) { const y = gy + j; if (y < y0 || y >= y1) continue; for (let i = 0; i < p.w; i++) { const x = gx + i; if (x >= x0 && x < x1 && p.mask[j * p.w + (flip ? p.w - 1 - i : i)] && !G[y * GW + x]) G[y * GW + x] = m; } } stamps.push({ p, gx, gy, flip: !!flip, ...(clip && { clip: { ...clip } }) }); };
  const topAt = (x, from) => { let y = Math.max(0, from); while (y < GH && !G[y * GW + x]) y++; return y; }, low = p => { p.low = Math.max(...p.top) * 4; return p; };
  const flat = (a, b, y, more) => low(padOf(a * 4, b * 4, x => { const t = topAt(x, y - 4); return t <= y + 5 ? t : -1; }, { side: 0, dir: 0, ...more }));
  const empty = (x0, x1, y0, y1) => { if (x0 < IN - 2 || x1 > OUT + 2) return false; for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) if (G[y * GW + x]) return false; return true; };
  const kept = (x0, x1, y0, y1) => held.some(h => x1 > h[0] && x0 < h[1] && y1 > h[2] && y0 < h[3]);      // where his way goes: nothing may stand there
  const hold = (a, b) => { if (a.kind === 'floor' || a.kind === 'mass') { held.push([(b.x0 >> 2) - 14, (b.x1 >> 2) + 14, (b.y >> 2) - 33, b.y >> 2]); return; } const p = [a.x0 >> 2, a.x1 >> 2, a.y >> 2], q = [b.x0 >> 2, b.x1 >> 2, b.y >> 2], m = p[0] + p[1] < q[0] + q[1] ? [Math.max(p[1] - 12, p[0]), Math.min(q[0] + 12, q[1])] : [Math.max(q[1] - 12, q[0]), Math.min(p[0] + 12, p[1])]; held.push([q[0] - 2, q[1] + 2, q[2] - 33, q[2]], [m[0], m[1], Math.min(p[2], q[2]) - 30, Math.min(p[2], q[2])]); };
  const push = p => { const a = last(); if (!joins(a, p) || half && !surely(X, a, p)) return false; C.look((p.y >> 2) - 20, (p.low >> 2) + 8, pools); p.room = starts(p).length; if (p.room < 4) return false; hold(a, p); pads.push(p); return true; };
  return { last, cell, wide, thick, IN, OUT, SLIM, PEG, put, topAt, low, flat, empty, kept, hold, push };
}
export function towers(X) {
  const { no, G, GH, GW, C, pads, gates, pools, stamps, quiet, zones, M, looks, PIECES, g, R, J, pick, shuffle, rnd, padOf, starts, joins, on, plug, pondOf, keep, back, over, TOP, LEFT, RIGHT, FLOOR } = X;
  const open = [], treats = [], vents = [], hot = [], forks = [], doors = [], closed = [], guards = [], held = [], count = { chimneys: 0, pegs: 0, poles: 0, tops: 0, wide: 0, treats: 0, legs: '' }, lists = [open, treats, guards, held, doors];
  const { last, cell, wide, thick, IN, OUT, SLIM, PEG, put, topAt, low, flat, empty, kept, hold, push } = tools(X, held, true);

  // ---- the pieces. A column is a pole (one of the kit's ledges stood on its end) or a pile of blocks
  const poles = PIECES.ledge.map(upright), pileOf = [...new Set(PIECES.block.filter(p => thick(p) > 30).map(p => p.look))].map(k => PIECES.block.filter(p => p.look === k && thick(p) > 30)[0]);
  /** a pole: columns x0 to x0 + SLIM, rows y0 to y1. Two pictures end to end when it is longer than one */
  const pole = (x0, y0, y1, look) => { const l = poles.filter(p => p.look === look).sort((a, b) => a.h - b.h), one = p => { let a = 0; while (!p.mask.subarray(a * p.w, (a + 1) * p.w).some(v => v)) a++; let b = p.h - 1; while (!p.mask.subarray(b * p.w, (b + 1) * p.w).some(v => v)) b--; return [a, b + 1]; }, L = y1 - y0, p = l.find(p => one(p)[1] - one(p)[0] >= L) || l[l.length - 1], [a, b] = one(p), m = y0 + Math.max(L - (b - a), L >> 1);
    put(p, x0 - p.x0, y0 - a, false, { x0, x1: x0 + SLIM + 2, y0, y1: Math.min(m, y1) }); put(p, x0 - p.x0, y1 - b, false, { x0, x1: x0 + SLIM + 2, y0: Math.min(m, y1), y1 }); };
  const pile = (x0, y0, y1, p) => { const t = thick(p) - 1; for (let y = y0; y + 3 < y1; y += t) put(p, x0 - p.x0, y - p.line, rnd() < .5); };
  /** a pile is as long as so many blocks are: the last row it reaches, at least `need` */
  const reach = (c, y0, y1, need) => { if (!c.pile) return y1; const t = thick(c.pile) - 1; return y0 + Math.max(1, Math.ceil((need - y0 - 3) / t), Math.floor((y1 - y0) / t)) * t + 1; };
  const width = c => c.pile ? wide(c.pile) : SLIM;
  /** a peg on the side of a column: d the way it points, at column x where the column's side is, its top at row y */
  const peg = (x, y, d, look) => { const l = PIECES.ledge.filter(p => p.look === look), p = l.sort((a, b) => wide(a) - wide(b))[0]; put(p, d > 0 ? x + PEG - p.x1 + 1 : x - PEG - p.x0 - 1, y - p.line, false, { x0: d > 0 ? x : x - PEG, x1: d > 0 ? x + PEG : x, y0: y, y1: y + 7 }); count.pegs++; };
  const LOOKS = shuffle([...new Set(PIECES.ledge.map(p => p.look))]); let turn = 0; const look = () => LOOKS[turn++ % LOOKS.length];
  /** how far down a column can hang from row y (at most `most` cells), and up: until his way, something solid or the ground is near */
  const room = (x0, x1, y, d, most) => { let n = 0; for (; n < most; n++) { const r = y + d * n; if (r < (TOP >> 2) - 30 || kept(x0 - 3, x1 + 3, r, r + 1) || !empty(x0 - 3, x1 + 3, r, r + 1)) break; } if (n < most) { const r = y + d * n; n -= d > 0 ? 28 : 30; } return n; };

  // ---- the legs
  const cur = () => { const a = last(); return { x0: a.here ? Math.max(a.x0 >> 2, Math.min(...a.here.map(n => n % GW)) - 4) : a.x0 >> 2, x1: a.here ? Math.min(a.x1 >> 2, Math.max(...a.here.map(n => n % GW)) + 4) : a.x1 >> 2, y: a.y >> 2, a }; };
  /** from broad ground: a block to begin with, somewhere on it, that can be hopped over from both sides */
  function foot(x) { const l = PIECES.block.filter(p => thick(p) < 24), p = pick(l), a = last(), w = wide(p), x0 = Math.round(Math.max(IN + 30, Math.min(OUT - 30 - w, x - w / 2))); let y = 1e9, b = 0; for (let q = x0; q < x0 + w; q++) { const t = topAt(q, (a.y >> 2) - 30); y = Math.min(y, t); b = Math.max(b, t); } const row = Math.max(b - thick(p) + 1, y - 21); put(p, x0 - p.x0, row - p.line, rnd() < .5); const q = flat(x0, x0 + w, row, { kind: 'block' }); return push(q); }
  /** the top a leg ends on */
  const crown = (c, x0, y, broad) => { const w = width(c); if (!broad) return [x0, x0 + w]; const p = pick(PIECES.ledge.filter(q => q.look === c.look && wide(q) < 46)), m = x0 + (w >> 1) - (wide(p) >> 1); put(p, m - p.x0, y - p.line, rnd() < .5); count.wide++; return [m, m + wide(p)]; };
  /** hops: how many, the last one onto a top. d: the side the far column is on. rise: cells a hop */
  function chimney(hops, d, rise, broad, out = broad ? rise : cell(R(36, 58))) {      // out: the last hop: over the gap and the length of a peg onto the skinny top, so not so high
    const s = cur(), exitFar = hops % 2 === 1, gap = cell(R(44, 62)), h = cell(R(46, 68)), A = { look: look() }, B = { look: look() }; if (rnd() < .3) { const p = pick(pileOf); (exitFar ? A : B).pile = p; }
    const tipB = d > 0 ? s.x1 + h : s.x0 - h, faceB = tipB + d * PEG, faceA = tipB - d * gap - d * PEG, bx = d > 0 ? faceB : faceB - width(B), ax = d > 0 ? faceA - width(A) : faceA; if (Math.min(ax, bx) < IN || Math.max(ax + width(A), bx + width(B)) > OUT) return false;
    const y = s.y, rows = Array.from({ length: hops }, (_, k) => Math.round(y - rise * (k + 1) + (k === hops - 1 ? rise - out : 0))), end = rows[hops - 1], E = exitFar ? B : A, F = exitFar ? A : B, ex = exitFar ? bx : ax, fx = exitFar ? ax : bx; if (end < (TOP >> 2) - 8) return false;
    // how far the two reach: the one he goes out on ends there, the other goes on up
    const lowA = hops > 2 || !exitFar ? rows[1] + 7 : end, spanA = [exitFar ? 0 : end, lowA], spanB = [exitFar ? end : 0, rows[0] + 9];
    const upF = Math.max(3, Math.min(room(fx, fx + width(F), end, -1, cell(R(60, 190))), 60, end - (end < (TOP >> 2) + 4 ? 67 : 54))); (exitFar ? spanA : spanB)[0] = end - upF;
    for (const [c, x, span] of [[A, ax, spanA], [B, bx, spanB]]) { if (span[1] - span[0] < 24) span[1] = span[0] + 24; if (!empty(x - 2, x + width(c) + 2, span[0] - 2, span[1] + 2)) { return false; } if (kept(x - 1, x + width(c) + 1, span[0], span[1])) { return false; } const n = room(x, x + width(c), span[1], 1, cell(R(180, 420))); const need = span[1]; if (n > 0) span[1] += n; if (c.pile) { span[1] = reach(c, span[0], span[1], need); if (!empty(x - 2, x + width(c) + 2, span[0] - 2, span[1] + 2) || kept(x - 1, x + width(c) + 1, span[0], span[1])) return false; } }
    if (!empty(Math.min(faceA, faceB), Math.max(faceA, faceB), end - 34, rows[0] + 7)) return false;
    for (const [c, x, span] of [[A, ax, spanA], [B, bx, spanB]]) { const y0 = span[0]; if (c.pile) pile(x, y0, span[1], c.pile); else pole(x, y0, span[1], c.look); }
    for (let k = 0; k < hops - 1; k++) { const far = k % 2 === 0, x = far ? faceB : faceA, dd = far ? -d : d; peg(x, rows[k], dd, (far ? A : B).look); const p = flat(dd > 0 ? x : x - PEG, dd > 0 ? x + PEG : x, rows[k], { kind: 'peg', few: 2, dir: 0 }); if (!push(p)) { return false; } }
    const [u, v] = crown(E, ex, end, broad), t = flat(u, v, end, { kind: broad ? 'cap' : 'top', few: 2, dir: exitFar ? d : -d, foot: exitFar ? d : -d });      // foot: the side of it that a plug over it comes down on: not the one he comes from
    if (!push(t)) return false; t.wall = exitFar ? -d : d; count.chimneys++; count.tops++; guards.push({ x: (faceA + faceB) * 2, y: y * 4 }, { x: (t.x0 + t.x1) / 2, y: t.y }); return true;
  }
  /** one skinny top further on */
  function hop(d, rise, gap, broad) {
    const s = cur(), c = { look: look() }; if (rnd() < .3) c.pile = pick(pileOf); const w = width(c), extra = broad ? 10 : 0, x0 = d > 0 ? s.x1 + gap + extra : s.x0 - gap - extra - w, y = s.y - rise; if (x0 - extra < IN || x0 + w + extra > OUT || y < (TOP >> 2) - 8) return false; if (!empty(x0 - 2 - extra, x0 + w + 2 + extra, y - 34, y + 26) || kept(x0 - 1, x0 + w + 1, y, y + 24)) { return false; }
    let n = 24 + Math.max(0, room(x0, x0 + w, y + 24, 1, cell(R(200, 460)))); if (c.pile) { n = reach(c, y, y + n, y + 24) - y; if (!empty(x0 - 2, x0 + w + 2, y, y + n + 14) || kept(x0 - 1, x0 + w + 1, y, y + n)) return false; } if (c.pile) pile(x0, y, y + n, c.pile); else pole(x0, y, y + n, c.look); const [u, v] = crown(c, x0, y, broad), t = flat(u, v, y, { kind: broad ? 'cap' : 'top', dir: d, foot: d, few: 2 }); if (!push(t)) return false; count.poles++; count.tops++; guards.push({ x: (t.x0 + t.x1) / 2, y: t.y }); return true;
  }
  function tub(kind, d) {
    const s = cur(), l = PIECES.bowl.filter(p => wide(p) < 130), p = pick(l), w = wide(p), gap = cell(R(60, 90)), x0 = d > 0 ? s.x1 + gap : s.x0 - gap - w, y = s.y - cell(R(48, 78)); if (x0 < IN + (d < 0 ? 42 : 0) || x0 + w > OUT - (d > 0 ? 42 : 0) || !empty(x0 - 2, x0 + w + 2, y - 36, y + thick(p) + 2) || kept(x0, x0 + w, y, y + thick(p))) return false;
    put(p, x0 - p.x0, y - p.line, rnd() < .5); const pond = pondOf((x0 + w / 2) * 4, y, kind); if (pond.x1 - pond.x0 < g.pan || pond.y1 - pond.y0 < 24) return false;
    if (X.hurts(kind)) { const L = pond.x1 - pond.x0 + 24, k = Math.max(1, Math.round(L / 128) - 1), q = L / (k + 1); for (let j = 1; j <= k; j++) X.stamp(pick(PIECES.stone), pond.x0 - 12 + q * j, y * 4 - R(8, 22), rnd() < .5); }
    pools.push(pond); const a = flat(x0, (pond.x0 >> 2) + 1, y, { kind: 'lip', dir: d }), b = flat((pond.x1 >> 2) - 1, x0 + w, y, { kind: 'lip', dir: d }), [near, far] = d > 0 ? [a, b] : [b, a]; far.pool = pond; if (!push(near) || !push(far)) return false; held.push([x0, x0 + w, y - 33, y]); far.wall = -d; return true;
  }
  /** too high to jump: from a mass of foam (there is enough of it to build with) up to a broad top */
  function wall() {
    const a = last(), p = pick(PIECES.ledge.filter(q => wide(q) > 38 && wide(q) < 60)), c = { look: p.look }; for (let t = 0; t < 20; t++) { const x = Math.round(R(IN + 40, OUT - 40)), rise = cell(R(...g.build)); let y = 1e9; for (let q = x - 40; q < x + 40; q++) y = Math.min(y, topAt(q, (a.y >> 2) - 30)); const row = y - rise, x0 = x - (SLIM >> 1); if (!empty(x - 30, x + 30, row - 34, row + 20)) continue;
      const was = keep(); put(p, x - (wide(p) >> 1) - p.x0, row - p.line, rnd() < .5); pole(x0, row + 4, row + 20, c.look); const q = flat(x - (wide(p) >> 1), x + (wide(p) >> 1), row, { kind: 'cap', gate: 'build' }); C.look(row - 40, (a.low >> 2) + 14, pools); if (starts(q).length < 10 || C.go(starts(a), n => on(q, n)) >= 0) { back(was); continue; } q.here = null; q.room = 0; held.push([x - 64, x + 64, row - 6, (a.low >> 2) + 2]); gates.push({ kind: 'build', low: a, pad: q, rise: a.y - q.y }); quiet.push([(x - 60) * 4, (x + 60) * 4, q.y - 20, a.low + 6]); hold(a, q); pads.push(q); count.wide++; return true; }
    return false;
  }
  /** columns he does not need: tall ones in what is still empty. Most stand a hard jump beside his way: whoever makes it finds something there (treats), or nothing */
  function extras() { let n = 0, good = 0; for (let t = 0; t < 300 && n < g.extra; t++) { const c = { look: look() }; if (rnd() < .35) c.pile = pick(pileOf); const w = width(c), by = (good < 3 && t < 90 || t % 4) && pick(pads.slice(3).filter(p => p.kind !== 'mass' && p.kind !== 'peg')), sides = by && [[-1, by.here && Math.min(...by.here.map(n => n % GW)) > (by.x0 >> 2) + 4], [1, by.here && Math.max(...by.here.map(n => n % GW)) < (by.x1 >> 2) - 4]].filter(([d, shut]) => !shut && by.wall !== d).map(([d]) => d), at = by && (pick(sides.length ? sides : [1]) < 0 ? (by.x0 >> 2) - w - cell(R(76, 124)) : (by.x1 >> 2) + cell(R(76, 124))), x0 = Math.round(by ? at : R(IN + 2, OUT - 2 - w)), y0 = by ? (by.y >> 2) - cell(R(-90, 44)) : Math.round(R((TOP >> 2) + 10, (FLOOR >> 2) - 110)); if (y0 < (TOP >> 2) + 4 || !empty(x0 - 13, x0 + w + 13, y0 - 12, y0 + 66) || kept(x0 - 3, x0 + w + 3, y0 - 6, y0 + 44)) continue; let len = 44; const most = cell(R(260, 620)); while (len < most && empty(x0 - 13, x0 + w + 13, y0 + len, y0 + len + 30) && !kept(x0 - 3, x0 + w + 3, y0 + len, y0 + len + 30)) len += 4; if (c.pile) len = reach(c, y0, y0 + len, y0 + 36) - y0; const r0 = Math.max(0, y0 - 8), r1 = Math.min(GH, y0 + len + 8), was = G.slice(r0 * GW, r1 * GW), ns = stamps.length;
    if (c.pile) pile(x0, y0, y0 + len, c.pile); else pole(x0, y0, y0 + len, c.look); if (by) { const q = flat(x0, x0 + w, y0, { kind: 'top', few: 2 }); if (joins(by, q)) { hold(by, q); good++; } else if (good < 3 && t < 90) { G.set(was, r0 * GW); stamps.length = ns; continue; } }
    treats.push({ x: (x0 + w / 2) * 4, y: y0 * 4, how: 'dead' });
    if (rnd() < .6) for (let y = y0 + Math.round(R(10, 30)), d = rnd() < .5 ? 1 : -1; y < y0 + len - 12; y += Math.round(R(40, 60)), d = -d) if (!kept(d > 0 ? x0 + w : x0 - PEG, d > 0 ? x0 + w + PEG : x0, y, y + 8)) peg(d > 0 ? x0 + w : x0, y, d, c.look); n++; } count.extra = n; }

  // ---- the plan, from the bottom up
  const third = pick(['lid', 'plug']), tubs = shuffle([...new Set(g.pools)]).slice(0, 2), ZONE = g.sections.towers.air; tubs.sort((a, b) => X.hurts(a) - X.hurts(b)); let ground = true, legs = 0, dir = rnd() < .5 ? 1 : -1, sinceWide = 0, y0 = last().y;
  const zone = name => { zones.push({ y0: last().y, y1: y0, air: ZONE * R(.85, 1.15), name }); y0 = last().y; };
  const attempts = (n, f) => { const was = keep(), mine = lists.map(l => l.length), c = { ...count }, t0 = turn; for (let k = 0; k < n; k++) { if (over()) return false; if (f(k)) return true; back(was); lists.forEach((l, i) => { l.length = mine[i]; }); Object.assign(count, c); turn = t0; } return false; };
  /** which way there is more room */
  const roomier = () => { const s = cur(), c = (s.x0 + s.x1) / 2, w = last().wall; if (w) return -w; if (c < 90) return 1; if (c > GW - 90) return -1; return rnd() < .75 ? dir : -dir; };
  const well = () => last().x0 >= 888 || last().x1 >= 640 && last().x1 <= 1064;      // from there a ledge under the rest can be reached
  function climb(goal, exact) {      // legs until he is no more than a leg under row goal; the last one ends just there
    for (let guard = 0; guard < 40; guard++) {
      const left = (last().y >> 2) - goal; if (left <= (exact ? 2 : 34)) return !exact || well();
      if (ground) { if (!attempts(14, k => foot(cell(R(200, 1080))))) return false; ground = false; continue; }
      const d0 = roomier(), broad = sinceWide >= 2, done = attempts(34, k => {
        const d = k % 3 === 2 && !last().wall ? -d0 : d0; if (exact && left <= 116) { if (left < 24) return hop(d, left, cell(R(70, 112)), true) && well(); const n = [2, 3, 4, 5].find(n => left / n >= 20.8 && left / n <= 22.8); return n && k % 4 ? chimney(n, d, left / n, true) && well() : hop(d, Math.min(left - 6, 4 + (rnd() * 19 | 0)), cell(R(84, 118)), false); }
        const s = cur(), c = (s.x0 + s.x1) / 2, ahead = d > 0 ? OUT - c : c - IN;
        if (rnd() < .42 && ahead > 60 && last().kind !== 'block') { const o = hop(d, cell(R(-8, 66)), cell(R(84, 124)), broad); if (o && rnd() < .5) hop(d, cell(R(0, 60)), cell(R(84, 122)), false); if (o) count.legs += 'p'; return o; }
        const n = ahead < 100 ? pick([2, 4, 4]) : pick([3, 3, 5, 5, 4]); if (exact && left - n * 22 < 6) return false; const o = chimney(n, d, cell(R(84, 91)), broad); if (o) count.legs += 'c' + n; return o; });
      if (!done) return false; dir = last().dir || dir; sinceWide = broad ? 0 : sinceWide + 1; legs++;
    } return false;
  }
  const END = (TOP >> 2) - 1, cost = { plug: 370, lid: 230, build: 178, water: 200, bleach: 200 }, order = (() => { const l = ['plug', 'build', ...(third === 'lid' ? ['lid'] : ['plug'])], t = rnd() < .5 ? [['plug', 'build'], [third]] : [[third], ['plug', 'build']]; const at = [0, 1, 2], seq = [t[0], t[1]], put = shuffle(at).slice(0, 2).sort(); const out = [], where = [[], [], []]; put.forEach((p, i) => where[p].push(tubs[i])); for (let i = 0; i < 3; i++) { for (const k of where[i]) out.push(k); if (seq[i]) out.push(...seq[i]); } return out; })();
  const total = (last().y - TOP) - order.reduce((s, k) => s + cost[k], 0), stretches = order.length + 1 - order.filter((k, i) => k === 'build').length, share = Array.from({ length: stretches }, () => R(.8, 1.2)), sum = share.reduce((a, b) => a + b, 0);
  /** one stretch: the climb up to the next gate or tub, and that */
  const stretch = i => {
    const k = order[i]; if (k !== 'build') { const h = Math.max(0, last().y - TOP - order.slice(i).reduce((s, k) => s + cost[k], 0)) * share[parts[i]] / share.slice(parts[i]).reduce((a, b) => a + b, 0), goal = i === order.length ? END : Math.round((last().y - h) / 4); if (!climb(goal, i === order.length)) return false; zone('towers'); }
    if (!k) return true; let ok = false; const k0 = k;
    if (k === 'plug' || k === 'lid') { if (last().kind !== 'cap' && !attempts(30, t => { const d = t % 3 === 2 && !last().wall ? -roomier() : roomier(); return t % 2 ? hop(d, cell(R(0, 60)), cell(R(70, 110)), true) : chimney(pick([2, 3]), d, cell(R(84, 91)), true); })) return false;
      for (let t = 0; t < 8 && !ok; t++) ok = k === 'lid' ? plug(R(56, 84), true) : plug(R(...g.plug), false, R(10, 18)); if (!ok) return false; ground = true; zone(k); }
    else if (k === 'build') { if (!wall()) return false; ground = false; sinceWide = 0; zone(k); }
    else { ok = attempts(24, () => { for (let k = 0; k < 4; k++) {      // from near one wall, out over the room: up beside the wall first, so that he is above what he came by
      const p = last(), c = (p.x0 + p.x1) / 8, e = c < GW / 2 ? -1 : 1; if (e < 0 ? c < 126 : c > GW - 126) { if (p.wall !== e && rnd() < .75 && !chimney(pick([2, 2, 4]), e, cell(R(84, 91)), false)) return false; return last().wall !== -e && tub(k0, -e); }
      if (!hop(p.wall ? -p.wall : e, cell(R(0, 50)), cell(R(84, 118)), false)) return false; } return false; }); if (!ok) return false; dir = last().dir; zone(k); }
    return true;
  };
  const parts = []; { let p = 0, y = last().y; for (let i = 0; i <= order.length; i++) { parts[i] = p; if (order[i] !== 'build') p++; } void y; }
  const saved = []; let falls = 0; for (let i = 0, here = 0; i <= order.length;) {
    saved[i] ||= { was: keep(), mine: lists.map(l => l.length), c: { ...count }, ground, dir, sinceWide, y0 }; if (stretch(i)) { i++; here = 0; continue; }
    if (over() || ++falls > 9) { return null; } if (++here > 2 && i) { i -= here > 5 && i > 1 ? 2 : 1; } const q = saved[i]; back(q.was); lists.forEach((l, k) => { l.length = q.mine[k]; }); Object.assign(count, q.c); ({ ground, dir, sinceWide, y0 } = q); saved.length = i + 1;
  }
  extras();
  for (let k = 3; k < pads.length; k++) if (!pads[k].gate && !joins(pads[k - 1], pads[k])) { return null; }
  /** the ledge under the rest: one more top */
  const up = end => { const p = pick(PIECES.ledge.filter(q => wide(q) < 60)), s = { x0: end.x0 >> 2, x1: end.x1 >> 2 }, d = rnd() < .5 ? 1 : -1, gap = cell(R(40, 90)), x = d > 0 ? s.x1 + gap : s.x0 - gap - wide(p), y = R(200, 208) >> 2; if (x < IN || x + wide(p) > OUT || x * 4 < LEFT + X.SOFA + 40 || !empty(x, x + wide(p), y - 20, y + 14)) return null; const was = G.slice(0, 120 * GW), n = stamps.length; put(p, x - p.x0, y - p.line, false); const q = flat(x, x + wide(p), y, { kind: 'cap' }); q.undo = () => { G.set(was); stamps.length = n; pads.pop(); }; if (!joins(end, q) || !surely(X, end, q)) { G.set(was); stamps.length = n; return null; } C.look((q.y >> 2) - 20, (q.low >> 2) + 8, pools); q.room = starts(q).length; pads.push(q); return q; };
  for (const h of held) open.push(h);
  const proven = been => { const q = treats.filter(t => been(t.x, t.y, 1)); treats.length = 0; treats.push(...q); count.treats = q.length; return (no >= 90 || gates.every(g => g.real)) && q.length >= (no < 12 ? 2 : no < 60 ? 1 : 0); };
  return { up, proven, guards, doors, closed, open, treats, vents, hot, forks, count };
}
