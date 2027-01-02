// The Kitchen Drain's own layout, `goo` (CONTRACT.md, R11.6 and R11.8): the drain is clogged. Great masses of leftovers right across it, one over the other. Through every one of them a crack leads up, a flight of
// steps he hops: nobody has to eat his way. Whoever does eat goes where he likes, round the cutlery and crockery that lie in it. Beside the steps, shut in the goo, live the roaches: they smell him and eat their way to him.
//
//   clog     a mass with a flight of steps through it (stairs), cutlery in it and nests beside the steps. Proven: from the place below it he gets on top of it with jumps alone, and with nine tenths of his jump
//   shelf    goo to stand on, grown out of the wall or round a small firm thing; bitten away it is gone
//   curtain  goo that hangs down onto a bridge of goo between two firm ends: he eats through the one and must leave the other
//   heap     a firm place too high to jump to: he builds the pile himself

import { tools } from './layout-towers.js';
import { surely } from './layouts.js';

const BODY = 4, BITE = 7, TALL = 17;      // cells: half of him, half of the shaft his bite makes, and the height of it
/** a tunnel as wide as his bite through everything he can eat, clear of what he cannot and of the edges of knives, with as few corners as can be: from: [[cell, cost]] where he can begin; done(x, y): he is there; side(x, y): may he go sideways there?
 *  bad(i): a cell nobody can eat. tight: where there is no room for his bite, room for him will do. down: he may dig down as well. -> its corners [[x, y]] in px, or null. (The bot of dev/level-play.mjs finds its way with it too) */
export function burrow({ GW, top, end, bad, blades, from, done, side, tight, down }) {
  const H = end - top, S = new Int32Array((H + 1) * (GW + 1)); for (let y = 0; y < H; y++) for (let x = 0, s = 0; x < GW; x++) { s += bad((y + top) * GW + x) ? 1 : 0; S[(y + 1) * (GW + 1) + x + 1] = S[y * (GW + 1) + x + 1] + s; }
  const sum = (x0, y0, x1, y1) => S[y1 * (GW + 1) + x1] - S[y0 * (GW + 1) + x1] - S[y1 * (GW + 1) + x0] + S[y0 * (GW + 1) + x0], edges = blades.map(b => [(b.x0 >> 2) - 5, (b.x1 >> 2) + 5, (b.y0 >> 2) - 4, (b.y1 >> 2) + 4]);
  const fits = (x, y) => x - BITE >= 11 && x + BITE <= GW - 11 && y - TALL >= top && y < end && sum(x - BITE, y - TALL - top, x + BITE, y - top) === 0 && !edges.some(e => x + BITE > e[0] && x - BITE < e[1] && y > e[2] && y - TALL < e[3]), slim = (x, y) => tight && x - BODY >= 8 && x + BODY <= GW - 8 && y - 14 >= top && y < end && sum(x - BODY, y - 14 - top, x + BODY, y - top) === 0;
  const cost = new Float32Array(H * GW).fill(1e9), back = new Int32Array(H * GW).fill(-1), Q = Array.from({ length: 5000 }, () => []); for (const [n, c] of from) { const x = n % GW, y = n / GW | 0; if (y >= top && y < end && (fits(x, y) || slim(x, y)) && c < cost[(y - top) * GW + x]) { cost[(y - top) * GW + x] = c; Q[Math.min(4999, c | 0)].push((y - top) * GW + x); } }
  for (let c = 0; c < Q.length; c++) for (const i of Q[c]) { if (cost[i] < c) continue; const x = i % GW, y = (i / GW | 0) + top;
    if (done(x, y)) {
      const way = []; let q = i; while (q >= 0) { way.push([q % GW, (q / GW | 0) + top]); q = back[q]; } way.reverse();
      // as few corners as can be: from each one straight on, or round one corner, to the furthest place that can be reached so
      const run = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) if (!fits(x0 + Math.sign(x1 - x0) * k, y0 + Math.sign(y1 - y0) * k) && !(k < 26 && slim(x0 + Math.sign(x1 - x0) * k, y0 + Math.sign(y1 - y0) * k))) return false; return true; }, l = [way[0]]; let k = 0;
      while (k < way.length - 1) { let hit = null; const [x, y] = way[k]; for (let j = way.length - 1; j > k && !hit; j--) { const [u, v] = way[j]; if (u === x || v === y ? run(x, y, u, v) : side((x + u) >> 1, v) && run(x, y, x, v) && run(x, v, u, v)) hit = [j, u === x || v === y ? [] : [[x, v]]]; else if (side((x + u) >> 1, y) && run(x, y, u, y) && run(u, y, u, v)) hit = [j, [[u, y]]]; } l.push(...(hit ? hit[1] : []), way[hit ? hit[0] : k + 1]); k = hit ? hit[0] : k + 1; }
      return l.map(([x, y]) => [x * 4, y * 4]);
    }
    for (const [d, e, w] of [[0, -1, 3], ...(side(x, y) ? [[-1, 0, 2], [1, 0, 2]] : []), ...(down ? [[0, 1, 4]] : [])]) { const j = (y + e - top) * GW + x + d; if (y + e - TALL < top || y + e >= end || cost[j] <= c + w) continue; const v = fits(x + d, y + e) ? c + w : slim(x + d, y + e) ? c + w * 4 : 1e9; if (v >= cost[j]) continue; cost[j] = v; back[j] = i; if (v < Q.length) Q[v].push(j); } }
  return null;
}
export function goo(X) {
  const { no, G, GH, GW, C, pads, gates, pools, stamps, quiet, zones, noFill, M, PIECES, materials, looks, own, knives, g, R, J, pick, shuffle, rnd, starts, joins, on, plug, pondOf, keep, back, over, TOP, LEFT, RIGHT } = X;
  const open = [], treats = [], guards = [], held = [], blades = [], clogs = [], lanes = [], count = { clogs: 0, cutlery: 0, knives: 0, shelves: 0, cores: 0, steps: 0, nests: 0, legs: '' }, lists = [open, treats, guards, held, blades, clogs, lanes];
  const { last, cell, wide, thick, IN, OUT, put, topAt, low, flat, empty, kept, hold, push } = tools(X, held, true);
  const cur = () => { const a = last(); return { x0: a.here ? Math.max(a.x0 >> 2, Math.min(...a.here.map(n => n % GW)) - 4) : a.x0 >> 2, x1: a.here ? Math.min(a.x1 >> 2, Math.max(...a.here.map(n => n % GW)) + 4) : a.x1 >> 2, y: a.y >> 2 }; }, ground = a => a.kind === 'floor' || a.kind === 'mass';
  const attempts = (n, f) => { const was = keep(), mine = lists.map(l => l.length), c = { ...count }; for (let k = 0; k < n; k++) { if (over()) return false; if (f(k)) return true; back(was); lists.forEach((l, i) => { l.length = mine[i]; }); Object.assign(count, c); } return false; };

  // ---- what lies in the goo: cutlery and crockery nobody can eat
  const set = new Map(), hard = look => { const m = looks[look]; if (!set.has(m)) set.set(m, materials.push({ ...materials[m], tough: 99, inedible: true }) - 1); return set.get(m); }, no0 = i => { const m = materials[G[i]]; return !!m && (m.inedible || m.art || m.tough > 4); };
  const LONG = [...PIECES.plate, ...PIECES.spoon, ...PIECES.fork, ...PIECES.stick, ...PIECES.arc, ...PIECES.ledge.filter(p => wide(p) > 40 && wide(p) < 80), ...PIECES.wave].filter(p => wide(p) > 44 && wide(p) < 126 && thick(p) < 33), KNIVES = (knives || []).filter(p => wide(p) > 50);
  /** a piece in the goo: it takes the goo's place. Knives keep their edge, which hurts */
  const sink = (p, x0, y, flip) => { const gx = Math.round(x0 - (flip ? p.w - p.x1 : p.x0)), gy = Math.round(y) - p.line, m = p.part ? 0 : hard(p.look); let X0 = GW, X1 = 0, Y0 = GH, Y1 = 0; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const k = j * p.w + (flip ? p.w - 1 - i : i), x = gx + i, y = gy + j; if (!p.mask[k] || x < 8 || x >= GW - 8 || y < 0 || y >= GH) continue; const v = p.part ? own[p.part[k] - 1] : m; G[y * GW + x] = v; if (materials[v].sharp) { X0 = Math.min(X0, x); X1 = Math.max(X1, x + 1); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y + 1); } } stamps.push({ p, gx, gy, flip: !!flip }); if (X1) { blades.push({ x0: X0 * 4, y0: Y0 * 4, x1: X1 * 4, y1: Y1 * 4 }); count.knives++; } count.cutlery++; };
  /** is any of this box (cells, and m more all round) part of the steps through a clog? */
  const inLane = (x0, x1, y0, y1, m = 0) => lanes.some(l => x1 + m > l[0] && x0 - m < l[1] && y1 + m > l[2] && y0 - m < l[3]);
  /** a dish sunk into the top of a mass, its rim in the goo's surface at row y, and what is in it */
  function dish(p, x0, y, kind, tops) { const gx = x0 - p.x0, gy = y - p.line; for (let i = p.x0; i < p.x1; i++) { const x = gx + i; for (let j = 0; j < p.h && !p.mask[j * p.w + i]; j++) G[(gy + j) * GW + x] = 0; for (let j = y - 8; j < y; j++) G[j * GW + x] = 0; for (const t of tops) t.top[x] = -1; } sink(p, x0, y, false); const pond = pondOf((x0 + wide(p) / 2) * 4, y, kind); if (pond.x1 - pond.x0 < g.pan || pond.y1 - pond.y0 < 24) return false; pools.push(pond); return true; }

  const HEAD = 26, BACK = 9, SLAB = 7;      // cells: the room over a step; how far that room reaches back over the step before it (he jumps from there); how thick a step is where it hangs under the mass
  /** the crack: flights of steps from the place below (he lands on the near half of it, the far half bears the first step), up through the mass and out on top. Each step is a hop of 48 to 64 px onto 40 px or more,
   *  now and then a landing. Where a flight comes to the wall, or just so, it turns: one more step on, and from that back up onto a step that hangs over the way he came, and on the other way. Under the mass the steps hang
   *  from it as a tongue of goo. q: the stretch on top that the way goes on from. -> the steps [{ x0, x1, y, d, turn }] (cells; d: the way the flight goes, turn: the first of a flight that goes back), or null: no room */
  function stairs(a, p, q) {
    let d = a.dir || 1; const ax = ((a.x0 + a.x1) >> 3) + d * 2; let e = -1, ya = 0; for (let k = 0; k < 16 && e < 0; k++) { const x = ax - d * k; if (a.top[x] >= 0) { e = x; ya = a.top[x]; } } if (e < 0) return null;
    const S = [], LO = IN + 7, HI = OUT - 7, d0 = d, surf = (x0, x1) => { let s = 1e9; for (let c = Math.max(IN, x0); c < Math.min(OUT, x1); c++) if (p.top[c] >= 0) s = Math.min(s, p.top[c]); return s; };
    let x = e + d, y = ya, since = 0, turns = 0, out = false;      // x: the first column of the next step (going right), or its last (going left)
    for (let k = 0; k < 60 && !out; k++) {
      const room = d > 0 ? HI - x : x - LO + 1, r = Math.round(R(12, 16)), w = Math.round(R(10, 14)) + (since > 0 && rnd() < .22 ? Math.round(R(6, 12)) : 0);
      if (room < w + 10 || since > 2 && turns < 4 && rnd() < .14 && (d > 0 ? x - LO : HI - x) > 70) {      // the turn
        if (room < 9) return null; const rs = Math.round(R(13, 14)), rg = Math.round(R(14, 16)), s0 = d > 0 ? x : x - 8, g0 = d > 0 ? s0 - 22 : s0 + 19; if (g0 < LO || g0 + 12 > HI) return null;
        if (y - rs <= surf(s0, s0 + 9) + 1) { out = true; break; } S.push({ x0: s0, x1: s0 + 9, y: y - rs, d });
        if (y - rs - rg <= surf(g0, g0 + 12) + 1) { out = true; break; } S.push({ x0: g0, x1: g0 + 12, y: y - rs - rg, d: -d, turn: true });
        y -= rs + rg; d = -d; x = d > 0 ? g0 + 12 : g0 - 1; since = 0; turns++; continue;
      }
      const x0 = d > 0 ? x : x - w + 1; if (y - r <= surf(x0, x0 + w) + 1) { out = true; break; }      // the top of the mass is the next step
      y -= r; S.push({ x0, x1: x0 + w, y, d }); x += d * w; since++;
    }
    if (!out || S.length < 3) return null;
    // first the room: over the place below as far as the foot of the mass stands on it, and over every step, reaching back over the end of the one before, where he jumps from
    for (let k = 0; k < 26; k++) { const c = e - d0 * k, t = a.top[c]; if (t < 0) continue; for (let r = t - HEAD; r < t; r++) if (G[r * GW + c] === M.soft) G[r * GW + c] = 0; } lanes.push([Math.min(e, e - d0 * 25), Math.max(e, e - d0 * 25) + 1, ya - HEAD - 2, ya + 1]);
    S.forEach((t, k) => { const back = t.turn ? 19 : BACK, b0 = t.d > 0 ? t.x0 - back : t.x0, b1 = t.d > 0 ? t.x1 : t.x1 + back;
      for (let c = Math.max(IN - 2, b0); c < Math.min(OUT + 2, b1); c++) { const top = t.y - HEAD - Math.round(1.6 + 1.6 * Math.sin(c * .61 + k * 2.1)); for (let r = top; r < t.y; r++) if (G[r * GW + c] === M.soft) G[r * GW + c] = 0; for (const o of [p, q]) if (o.top[c] >= top && o.top[c] < t.y) o.top[c] = -1; }
      lanes.push([b0, b1, t.y - HEAD - 4, t.y]); if (k % 3 === 1) guards.push({ x: (t.x0 + t.x1) * 2, y: t.y * 4 }); });
    // then the steps themselves, where there is no goo: under the mass, in a hollow of it, and the one that hangs over the turn
    S.forEach((t, k) => { const was = k ? S[k - 1].y : ya;
      for (let c = t.x0; c < t.x1; c++) for (let r = t.y; r < t.y + SLAB; r++) if (!G[r * GW + c]) G[r * GW + c] = M.soft;
      if (!t.turn) for (let c = t.d > 0 ? t.x0 : t.x1 - 5; c < (t.d > 0 ? t.x0 + 5 : t.x1); c++) for (let r = t.y; r < was + 3; r++) if (!G[r * GW + c]) G[r * GW + c] = M.soft; });      // a riser down to the one before
    // what nobody who lives in the goo may eat (world.js, gnaw): the room over every step, the step itself and its riser
    S.keep = [[Math.min(e, e - d0 * 25), Math.max(e, e - d0 * 25) + 1, ya - HEAD, ya + SLAB]];      /* to the cell: a skin of goo round the room would shut it */ S.forEach((t, k) => { const back = t.turn ? 19 : BACK, was = k ? S[k - 1].y : ya; S.keep.push([Math.max(IN - 2, t.d > 0 ? t.x0 - back : t.x0), Math.min(OUT + 2, t.d > 0 ? t.x1 : t.x1 + back), t.y - HEAD, t.y + SLAB]); if (!t.turn) S.keep.push([t.d > 0 ? t.x0 : t.x1 - 5, t.d > 0 ? t.x0 + 5 : t.x1, t.y, was + 3]); });
    count.steps += S.length; count.turns = (count.turns || 0) + turns; return S;
  }
  /** is this step part of something big: 400 cells or more hang together with it */
  const seen2 = new Int32Array(GW * GH); let mark2 = 0;
  function held2(t) { const q = [t.y * GW + t.x0 + 1]; mark2++; seen2[q[0]] = mark2; let n = 0; while (q.length && n < 400) { const i = q.pop(); n++; for (const j of [i + 1, i - 1, i + GW, i - GW]) if (j >= 0 && j < GW * GH && G[j] && seen2[j] !== mark2) { seen2[j] = mark2; q.push(j); } } return n >= 400; }
  /** a mass of goo with so many rows of cutlery in it, and the steps through it. wet: what is in the dish on top of it, if there is one */
  function clog(rows, wet) {
    const a = last(), T = rows > 2 ? R(330, 370) : R(250, 290), p = plug(T, false, R(8, 20)); if (!p) return false; const y1 = (a.y - 122) >> 2, lo = (Math.max(...p.top) + 7), y0 = p.y >> 2, up0 = y0 - 14, end = Math.min(GH, y1 + 44), was = G.slice(up0 * GW, end * GW), tops = [p, last()].map(t => [t, t.top.slice()]), np = pools.length, BOWLS = PIECES.bowl.filter(b => wide(b) > 80 && wide(b) < 130), nb = blades.length, ns = stamps.length, nl = lanes.length, ng = guards.length, c0 = { ...count };
    for (let t = 0; t < 12; t++) {
      if (t) { G.set(was, up0 * GW); pools.length = np; for (const [q, l] of tops) q.top.set(l); blades.length = nb; stamps.length = ns; lanes.length = nl; guards.length = ng; Object.assign(count, c0); } if (over()) return false;
      const S = stairs(a, p, last()); if (!S) return false;
      let box = null; const big = rnd() < .7 ? 1 : -1; if (wet) for (const b of shuffle(BOWLS.slice()).sort((u, v) => big * (wide(v) - wide(u)))) {      /* never a sort by chance: node and a browser do not ask the same questions */ const w = wide(b); let tried = false;      // the dish first: anywhere on top where the steps do not come out, a smaller one where the big one has no room
        for (const x of shuffle(Array.from({ length: Math.max(0, (OUT - 12 - w - IN - 12) / 5 | 0) }, (_, i) => IN + 12 + i * 5))) { let y = 0, cut = false; for (let q = x; q < x + w && !cut; q++) { if (p.top[q] < 0) cut = true; y += p.top[q]; } y = Math.round(y / w); if (cut || inLane(x, x + w, y - b.line - 8, y - b.line + b.h, 5)) continue; tried = true; if (dish(b, x, y, wet, [p, last()])) box = [x - 3, x + w + 3, y - b.line - 8, y - b.line + b.h + 3]; break; }
        if (tried) break; }
      if (wet && !box) continue;
      const dens = nests(S, y0, y1, g.nests, box), hits = (x0, x1, y0, y1, m) => inLane(x0, x1, y0, y1, m) || box !== null && x1 > box[0] && x0 < box[1] && y1 > box[2] && y0 < box[3] || dens.some(n => x1 + 4 > n[0] && x0 - 4 < n[1] && y1 + 4 > n[2] && y0 - 4 < n[3]);      // the nests before the cutlery: nothing is laid through where something lives
      let knife = 0; const rowY = r => y1 - 22 + (lo + 2 - y1 + 22 + 2) * r / (rows - 1);      // the top of a piece in row r, from the lowest up
      for (let row = 0; row < rows; row++) for (let x = IN - 2 + Math.round(R(0, 30)); x < OUT - 5;) {      // every row runs from wall to wall, with gaps: whoever eats, and whoever lives in there, gets through
        const room = OUT + 4 - x; let l = LONG.filter(q => wide(q) <= room); const k = knife < g.knives && x > 60 && x < 220 && rnd() < .3 ? KNIVES.filter(q => wide(q) <= room - 44) : []; if (k.length) l = k; if (!l.length) break;
        const q = pick(l), h = thick(q), y = Math.round(Math.max(lo, Math.min(y1 - 8 - h, rowY(row) - (h > 14 ? (h - 14) / 2 : 0) + J(5))));
        if (hits(x, x + wide(q), y - q.line, y - q.line + q.h, q.part ? 10 : 3)) { x += 8; continue; }      // the steps and the nests stay clear, and a knife keeps well away from the steps
        sink(q, x, y, rnd() < .5); if (q.part) knife++; x += wide(q) + Math.round(R(16, 44));
      }
      if ((C.look(y0 - 60, y1, pools), starts(last()).length < 12)) continue;
      // up the steps with jumps alone, and with nine tenths of his jump
      C.look(y0 - 60, (a.low >> 2) + 14, pools); C.weak = .9; const got = C.go((a.here || starts(a)).filter(n => C.stands(n % GW, n / GW | 0)), n => on(p, n)); C.weak = 1; if (got < 0) continue;
      if (!S.every(held2)) continue;      // a step that hangs on nothing would be cleared away with the crumbs (level.js, hang)
      p.crack = S.map(s => [(s.x0 + s.x1) * 2, s.y * 4]); p.gate = null; { const k = gates.findIndex(q => q.pad === p); if (k >= 0) gates.splice(k, 1); } for (let k = nl; k < lanes.length; k++) held.push(lanes[k].slice());
      clogs.push({ y0: y0 * 4, y1: y1 * 4, rows, keep: S.keep }); level(y1); count.clogs++; count.legs += 'C' + rows; return true;
    }
    return false;
  }

  /** hollows in the goo beside the steps, shut all round, and a roach lives in each: it smells him and eats its way to him (world.js, gnaw), and what it has eaten is a way for him. Each has a flat floor and goo all round it; nothing nobody can eat is touched */
  function nests(S, y0, y1, n, box) {
    const made = [], dens = []; for (let t = 0; t < 500 && made.length < n; t++) { const w = Math.round(R(13, 19)), up = Math.round(R(19, 24)), s = S[rnd() * S.length | 0], c = Math.round((s.x0 + s.x1) / 2 + -s.d * R(32, 100))      /* on the side the flight comes from: over the lower steps, where its tunnel comes out into the room over them and not under a step */, y = Math.round(s.y + R(-30, 14)); if (c - w < IN + 5 || c + w > OUT - 5 || y - up < y0 + 10 || y > y1 - 14 || box && c + w + 8 > box[0] && c - w - 8 < box[1] && y + 8 > box[2] && y - up - 8 < box[3] || made.some(q => Math.hypot(q[0] - c, (q[1] - y) * 1.5) < 58)) continue;
      let good = true; for (let j = y - up - 5; j < y + 6 && good; j++) for (let q = c - w - 6; q <= c + w + 5; q++) if (!G[j * GW + q] || no0(j * GW + q)) { good = false; break; } if (!good) continue;
      for (let j = y - up; j < y; j++) for (let q = c - w; q < c + w; q++) { const u = Math.abs(q + .5 - c) / w, v = (y - j) / up; if (u < Math.sqrt(1 - v * v * .8) - (v < .12 ? .06 : 0)) { G[j * GW + q] = 0; noFill[j * GW + q] = 1; } }      /* noFill: the clay that level.js lays far from his way would fill the hollow again */
      made.push([c, y]); dens.push([c - w, c + w, y - up, y], [Math.min(c, s.x0), Math.max(c, s.x1), y - up + 2, y - 2]);      /* and the way from it to the steps: no cutlery there, it is to get through */ guards.push({ x: c * 4, y: y * 4, nest: true }); count.nests++; }
    return dens;
  }

  /** its underside is made level in a few places: water comes out there, and lamps hang there */
  function level(y1) { for (let k = 0, t = 0; k < 5 && t < 90; t++) { const x = Math.round(R(IN + 14, OUT - 14)), l = []; if (inLane(x - 14, x + 15, y1 - 24, y1 + 40)) continue; for (let q = x - 10; q <= x + 10; q++) { let y = y1 - 16; while (y < y1 + 24 && G[y * GW + q]) y++; l.push(y); } const b = Math.max(...l); let f = b; while (f < GH && !G[f * GW + x]) f++; if (b - Math.min(...l) > 9 || b > y1 + 14 || k < 4 && t < 60 && (f - b < 64 || !empty(x - 8, x + 9, b + 1, b + 48))) continue; if (k < 4) for (let y = b; y < f; y++) for (let q = x - 9 - Math.round(5 + 5 * Math.sin(y / 9 + k)); q < x + 10 + Math.round(5 + 5 * Math.sin(y / 12 + 2 * k)); q++) if (q > 8 && q < GW - 8) noFill[y * GW + q] = 1; l.forEach((y, i) => { for (; y < b; y++) G[y * GW + x - 10 + i] = M.soft; }); k++; } }

  // ---- the caverns
  const leap = (rise, u) => Math.round(u * 60 * (.364 + Math.sqrt(2 * Math.max(0, 96 - rise * 4) / 2150)));      // the gap of a hop so many cells up: u is how much of what he can clear
  const CORE = [...PIECES.stone, ...PIECES.cap, ...PIECES.block].filter(p => wide(p) < 30 && thick(p) < 17), FIRM = [...PIECES.ledge.filter(p => wide(p) < 44), ...PIECES.cap, ...PIECES.stone];
  /** goo to stand on: columns x0 to x1, its top at row y. It grows out of a wall near by, or round something firm */
  function lump(x0, x1, y) {
    const wall = x0 - IN < 12 ? -1 : OUT - x1 < 12 ? 1 : 0; if (wall < 0) x0 = IN - 3; if (wall > 0) x1 = OUT + 3; const w = x1 - x0, mid = (x0 + x1) / 2, h = R(9, 13); if (!empty(Math.max(x0, IN - 2), Math.min(x1, OUT + 2), y - 34, y + 15) || kept(x0, x1, y, y + 15)) return null;
    if (!wall) { const p = pick(CORE); put(p, Math.round(mid - wide(p) / 2 + J(w * .2)) - p.x0, y + 2 - p.line, rnd() < .5); count.cores++; }
    for (let x = Math.max(4, x0); x < Math.min(GW - 4, x1); x++) { const u = wall < 0 ? Math.max(0, (x - x0) / w) : wall > 0 ? Math.max(0, (x1 - x) / w) : Math.abs(x + .5 - mid) / (w / 2), a = y + Math.round(3 * u ** 6), b = Math.round(y + 3 + h * (wall ? 1.9 * (1 - u) ** .7 + .3 : Math.sqrt(Math.max(0, 1 - u * u)))); for (let j = a; j < b; j++) if (!G[j * GW + x]) G[j * GW + x] = M.soft; }
    return flat(Math.max(IN, x0), Math.min(OUT, x1), y, { kind: 'shelf', dir: 0, few: 3 });
  }
  function hop(d, rise, u, w, firm, at) {      // at: from broad ground, where its middle is to be (cells)
    const a = last(), s = cur(), gap = leap(rise, u); let p = null; if (firm) { p = pick(FIRM); w = wide(p); } let x0 = d > 0 ? s.x1 + gap : s.x0 - gap - w, y = s.y; if (ground(a)) { x0 = Math.round(Math.max(IN + 2, Math.min(OUT - 2 - w, (at ?? (s.x0 + s.x1 >> 1) + d * cell(R(-40, 120))) - (w >> 1)))); y = 1e9; for (let x = Math.max(IN, x0 - 14); x < Math.min(OUT, x0 + w + 14); x++) y = Math.min(y, topAt(x, s.y - 26)); } if (x0 < IN || x0 + w > OUT) return false; y -= rise; if (y < (TOP >> 2) - 8) return false;
    let q = null; if (firm) { if (!empty(x0 - 2, x0 + w + 2, y - 34, y + thick(p) + 3) || kept(x0 - 1, x0 + w + 1, y, y + thick(p))) return false; put(p, x0 - p.x0, y - p.line, rnd() < .5); q = flat(x0, x0 + w, y, { kind: 'small', few: 3 }); } else q = lump(x0, x0 + w, y); if (!q) return false; q.dir = d; if (!push(q)) return false; if (firm) count.firm = (count.firm || 0) + 1; else count.shelves++; guards.push({ x: (q.x0 + q.x1) / 2, y: q.y }); return true;
  }
  const roomier = () => { const s = cur(), c = (s.x0 + s.x1) / 2; return c < 96 ? 1 : c > GW - 96 ? -1 : rnd() < .7 ? last().dir || 1 : -(last().dir || 1); };
  /** hops until he is `up` cells higher; exact: the last one just there */
  function climb(goal, exact) {
    for (let k = 0; k < 14; k++) { const left = (last().y >> 2) - goal; if (left <= (exact ? 1 : 6)) return !exact || well(); const n = Math.max(1, Math.ceil(left / 21.5)), c = cur(), d = exact ? c.x0 + c.x1 < 410 ? 1 : -1 : roomier(); if (!attempts(26, t => { const rise = Math.round(left / n) + (exact && n === 1 ? 0 : Math.round(J(1.6))); return rise < 24 && hop(t % 3 === 2 ? -d : d, exact && n === 1 ? left : rise, R(.72, .97), Math.round(t > 16 ? R(18, 30) : R(24, 46)), rnd() < g.firmly, exact ? R(160, 250) : undefined) && (!exact || n > 1 || well()); })) return false; } return false;
  }
  const well = () => last().x0 >= 888 || last().x1 >= 640 && last().x1 <= 1064;      // from there a ledge under the rest can be reached
  /** a firm place too high to jump to, over goo there is enough of to build with */
  function heap() {
    const a = last(); if (!ground(a)) return false; const p = pick(PIECES.ledge.filter(q => wide(q) > 38 && wide(q) < 60)), w = wide(p), x = Math.round(R(IN + 50, OUT - 50)), rise = cell(R(...g.build)); let y = 1e9; for (let q = x - 40; q < x + 40; q++) y = Math.min(y, topAt(q, (a.y >> 2) - 30)); const row = y - rise, x0 = x - (w >> 1); if (!empty(x - 34, x + 34, row - 34, row + 20)) return false;
    put(p, x0 - p.x0, row - p.line, rnd() < .5); const q = flat(x0, x0 + w, row, { kind: 'cap', gate: 'build' }); C.look(row - 40, (a.low >> 2) + 14, pools); if (starts(q).length < 6 || C.go(starts(a), n => on(q, n)) >= 0) return false; q.here = null; q.room = 0; held.push([x - 64, x + 64, row + 10, (a.low >> 2) + 2]); gates.push({ kind: 'build', low: a, pad: q, rise: a.y - q.y }); quiet.push([(x - 66) * 4, (x + 66) * 4, q.y - 20, a.low + 6]); hold(a, q); pads.push(q); count.legs += 'H'; return true;
  }
  /** a bridge of goo between two firm ends, longer than a jump, and a curtain of goo that hangs down onto it from above. He eats through the curtain, level: who eats too low has no bridge left. up: how far the curtain goes up (cells) */
  function bridge(d) {
    const a = last(), s = cur(); if (ground(a)) return false; const L = Math.round(R(66, 82)), p = pick(PIECES.ledge.filter(q => wide(q) < 32)), q = pick(PIECES.ledge.filter(q => wide(q) > 26 && wide(q) < 44)), w = wide(p), v = wide(q), rise = cell(R(20, 60)), gap = leap(rise, R(.6, .9)), y = s.y - rise, x0 = d > 0 ? s.x1 + gap : s.x0 - gap - w, x1 = d > 0 ? x0 + w + L + v : x0 - L - v, A = Math.min(x0, x1), B = Math.max(x0 + w, x1); if (A < IN + (d < 0 ? 66 : 4) || B > OUT - (d > 0 ? 66 : 4) || !empty(A - 2, B + 2, y - 60, y + 16) || kept(A, B, y, y + 16)) return false;
    const f = topAt(d > 0 ? B - 20 : A + 20, y + 4); if (f - y < 31) return false;      // from the ground under the far end no jump reaches it
    put(p, x0 - p.x0, y - p.line, rnd() < .5); const far = d > 0 ? B - v : A; put(q, far - q.x0, y - q.line, rnd() < .5); const u0 = d > 0 ? x0 + w - 3 : far + v - 3, u1 = d > 0 ? far + 3 : x0 + 3, m = (u0 + u1) / 2, h = (u1 - u0) / 2; for (let x = u0; x < u1; x++) { const u = (x - m) / h, sag = Math.round(3 * (1 - u * u)), b = 7 + Math.round(3 * u * u); for (let j = y + sag; j < y + sag + b; j++) if (!G[j * GW + x]) G[j * GW + x] = M.soft; }
    const near = flat(x0, x0 + w, y, { kind: 'small', dir: d, few: 3 }); if (!push(near)) return false; const e = flat(far, far + v, y, { kind: 'small', dir: d, gate: 'door' }); curtains.push({ m, y, near, e, d, A, B }); e.here = null; C.look(y - 20, y + 20, pools); if (starts(e).length < 5) return false; pads.push(e); held.push([A, B, y - 60, y + 12]); quiet.push([(d > 0 ? m - 6 : A - 30) * 4, (d > 0 ? B + 30 : m + 6) * 4, y * 4 - 20, f * 4 + 8]); count.legs += 'B'; guards.push({ x: m * 4, y: y * 4 }); return true;
  }
  const curtains = []; lists.push(curtains);
  /** the curtains hang from the mass that has been laid over them since */
  function hang() { for (const c of curtains) { if (c.done) continue; const w = R(14, 19), was = G.slice(); let y = c.y - 20, top = 0; while (y > 0 && !G[y * GW + (c.m | 0)]) y--; top = y; for (let x = Math.floor(c.m - w * 1.8); x < c.m + w * 1.8; x++) { const u = Math.abs(x - c.m), wide = j => w * (1 + .8 * Math.max(0, 1 - (j - top) / 16) ** 2); for (let j = top - 6; j < c.y + 6; j++) if (u < wide(j) && !G[j * GW + x] && x > 8 && x < GW - 8 && !inLane(x, x + 1, j, j + 1)) G[j * GW + x] = M.soft; } const { near: a, e: b } = c; C.look(top - 4, (a.low >> 2) + 60, pools); if (C.go(a.here || starts(a), n => on(b, n)) >= 0) { G.set(was); return false; } gates.push({ kind: 'door', low: a, pad: b, rise: a.y - b.y, x: c.m * 4, y: c.y * 4 - 28 }); c.done = true; } return true; }

  // ---- the plan, from the bottom up
  let y0 = last().y; const zone = (name, air) => { zones.push({ y0: last().y, y1: y0, air: air * R(.85, 1.15), name }); y0 = last().y; }, air = g.sections.goo.air, END = (TOP >> 2) - 1;
  const caverns = shuffle(['bridge', 'heap', 'shelves']), rows = shuffle([2, 2, 3, 3, pick([2, 3])]),      /* five masses, thinner than the four there were: what lies between them stays as short as it was */ kinds = shuffle([...new Set(g.pools)]), dishes = shuffle([0, 1, 2]).slice(0, 2);
  const T = r => (r > 2 ? 350 : 270) + 122, room = (last().y - TOP) - rows.reduce((s, r) => s + T(r), 0) - 70 - 170, share = rows.map(() => R(.9, 1.1)), sum = share.reduce((a, b) => a + b, 0) , tallOf = i => room * share[i] / sum;
  /** cavern i: from the floor or the top of a mass up to where the next mass begins */
  function cavern(i) {
    const kind = i ? caverns[i - 1] || 'shelves' : 'start', goal = (last().y - tallOf(i)) / 4 | 0, wet = dishes.includes(i) ? kinds[dishes.indexOf(i) % kinds.length] : null;
    if (kind === 'heap' && !attempts(20, heap)) return false;
    // from beside a wall, out over the room: onto the bridge, or across the dish
    const aside = f => { const side = rnd() < .5 ? -1 : 1; return attempts(20, t => { const d = t % 4 === 3 ? -side : side, w = Math.round(R(24, 36)); return (!ground(last()) || hop(1, cell(R(56, 84)), 1, w, false, d < 0 ? OUT - (w >> 1) : IN + (w >> 1))) && f(ground(a) ? d : last().x0 + last().x1 < 1280 ? 1 : -1); }); }, a = last();
    if (kind === 'bridge' && !aside(bridge) ) return false;
    if (!climb(goal + 20, false)) return false; zone(kind, air); if (!attempts(20, t => hop(t % 3 === 2 ? -roomier() : roomier(), Math.max(8, Math.min(21, (last().y >> 2) - goal)), R(.7, .92), Math.round(R(44, 58)), false))) return false; last().foot = last().dir; if (!attempts(4, () => clog(rows[i], wet) && hang())) return false; zone('clog', 40); return true;
  }
  const saved = []; for (let i = 0, here = 0, falls = 0; i <= rows.length;) {
    saved[i] ||= { was: keep(), mine: lists.map(l => l.length), c: { ...count }, y0, done: curtains.map(c => c.done) }; if (i < rows.length ? cavern(i) : climb(END, true)) { if (i === rows.length) zone('end', air); i++; here = 0; continue; }
    if (over() || ++falls > 14) return null; if (++here > 3 && i) { i -= here > 6 && i > 1 ? 2 : 1; } const q = saved[i]; back(q.was); lists.forEach((l, k) => { l.length = q.mine[k]; }); curtains.forEach((c, k) => { c.done = q.done[k]; }); Object.assign(count, q.c); y0 = q.y0; saved.length = i + 1;
  }
  for (let k = 3; k < pads.length; k++) if (!pads[k].gate && (!joins(pads[k - 1], pads[k]) || !surely(X, pads[k - 1], pads[k]))) return null;
  /** the ledge under the rest: one more top */
  const up = end => { const p = pick(PIECES.ledge.filter(q => wide(q) < 60)), s = { x0: end.x0 >> 2, x1: end.x1 >> 2 }, d = rnd() < .5 ? 1 : -1, gap = cell(R(40, 90)), x = d > 0 ? s.x1 + gap : s.x0 - gap - wide(p), y = R(200, 208) >> 2; if (x < IN || x + wide(p) > OUT || x * 4 < LEFT + X.SOFA + 40 || !empty(x, x + wide(p), y - 20, y + 14)) return null; const was = G.slice(0, 120 * GW), n = stamps.length; put(p, x - p.x0, y - p.line, false); const q = flat(x, x + wide(p), y, { kind: 'cap' }); q.undo = () => { G.set(was); stamps.length = n; pads.pop(); }; if (!joins(end, q) || !surely(X, end, q)) { G.set(was); stamps.length = n; return null; } C.look((q.y >> 2) - 20, (q.low >> 2) + 8, pools); q.room = starts(q).length; pads.push(q); return q; };
  for (const [x0, x1, a, b] of held) { const s = rnd() * 9; for (let y = a; y < b; y += 3) open.push([Math.round(x0 - 7 * (1 + Math.sin(y / 11 + s))), Math.round(x1 + 7 * (1 + Math.sin(y / 14 + 2 * s))), y, Math.min(b, y + 3)]); }      // what is kept free, with sides that wave
  /** with all the clay in: what he must build up to or eat through is still in his way (that the steps still lead up, level.js asks of every place) */
  const proven = () => gates.every(g => g.real || no > 90);
  /** under a mass nothing that falls from the top of the view ever gets to him: near these places it comes from the ceiling (level.drips, as in the maze): over the gap of a hop, and beside the pile he has to build */
  const drips = []; for (let k = 3; k < pads.length; k++) { const a = pads[k - 1], b = pads[k]; if (b.gate === 'build') drips.push(...[-1, 1].map(d => ({ x: (b.x0 + b.x1) / 2 + d * 50, y: a.y - 70 }))); else if (b.kind !== 'mass' && b.kind !== 'rest') drips.push({ x: a.kind === 'mass' || a.kind === 'floor' ? b.x0 > 640 ? b.x0 - 34 : b.x1 + 34 : a.x1 < b.x0 ? (a.x1 + b.x0) / 2 : b.x1 < a.x0 ? (b.x1 + a.x0) / 2 : (a.x0 + a.x1) / 2, y: Math.min(a.y, b.y) - 50 }); }
  return { up, proven, guards, drips, blades, doors: [], closed: [], open, treats, vents: [], hot: [], forks: [], count, keep: clogs.flatMap(c => c.keep) };
}
