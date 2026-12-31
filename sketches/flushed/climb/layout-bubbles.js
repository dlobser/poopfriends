// The Bathroom's own layout (CONTRACT.md, "ROUND 11", R11.5): open air, few things to stand on, and bubbles that carry him up through it. Built the way layouts.js says: called by attempt() in level.js with its tools.
//
// The way up is made of legs, one after the other:
//   hops     one or two small things, each near the end of what he can jump
//   nook     an alcove in the side wall: where he waits for the flush to pass
//   ride     a pan of water or blue, and 300 to 650 px over it a small landing, and nothing between that a jump reaches: a bubble from the pan carries him, he steers it round what hangs in the way and gets off at the top (gate kind 'bubble')
//   plug, lid, build   the gates, as everywhere
import { tools } from './layout-towers.js';

const HALF = 8, UP = 9, DOWN = 8, SIDE = 9, STRAIGHT = 46;      // cells: the room a bubble with him in it is given: to each side, over its middle and under it; how far beside a landing it comes up, and how long it goes straight up there: whatever comes next begins just beyond
export function bubbles(X) {
  const { no, G, GH, GW, C, pads, gates, pools, stamps, quiet, zones, PIECES, g, R, pick, shuffle, rnd, starts, on, plug, pondOf, nook, keep, back, over, TOP, LEFT, RIGHT } = X;
  const open = [], treats = [], guards = [], held = [], forks = [], count = { rides: 0, hops: 0, nooks: 0, inWay: 0, up: [], legs: '' }, lists = [open, treats, guards, held, count.up];
  const { last, cell, wide, thick, IN, OUT, put, flat, empty, kept, hold, push } = tools(X, held);
  const cur = () => { const a = last(); return { x0: a.here ? Math.max(a.x0 >> 2, Math.min(...a.here.map(n => n % GW)) - 4) : a.x0 >> 2, x1: a.here ? Math.min(a.x1 >> 2, Math.max(...a.here.map(n => n % GW)) + 4) : a.x1 >> 2, y: a.y >> 2 }; };
  const SMALL = [...PIECES.stone, ...PIECES.block, ...PIECES.soap.filter(p => wide(p) < 40), ...PIECES.ledge.filter(p => wide(p) < 32)], FEW = [...PIECES.stone, ...PIECES.block.filter(p => wide(p) < 26), ...PIECES.ledge.filter(p => wide(p) < 31)], WAY = [...PIECES.soap, ...PIECES.rollp.filter(p => wide(p) < 36), ...PIECES.ledge.filter(p => wide(p) > 40 && wide(p) < 62)];
  const THIN = SMALL.filter(p => thick(p) < 13), ROOM = PIECES.alcove.filter(a => wide(a) < 70), PANS = [...PIECES.bowl.filter(p => wide(p) < 130), ...PIECES.dip];
  /** a small thing at columns x0 on, its top at row y; true when he can jump there */
  function thing(p, x0, y, more) { const w = wide(p); if (y < (TOP >> 2) - 8 || !empty(x0 - 2, x0 + w + 2, y - 34, y + thick(p) + 3) || kept(x0 - 1, x0 + w + 1, y, y + thick(p))) return null; put(p, x0 - p.x0, y - p.line, rnd() < .5); return flat(x0, x0 + w, y, more); }
  /** can he do it from where half of him still stands on a, not only from the last pixel of its lip? (Two levels in which he could not cost the bot nearly every fall it had there: he slides off a round lip before he jumps) */
  const sure = (a, b) => { if (a.kind === 'floor' || a.kind === 'mass') return true; C.look((a.y >> 2) - 48, (a.low >> 2) + 14, pools); const l = (a.here || starts(a)).filter(n => { const x = n % GW * 4; return x > a.x0 && x < a.x1; }); return X.joins({ ...a, here: l }, b); };
  /** the gap (cells) of a hop so many cells up: u is how much of what he can clear */
  const leap = (rise, u) => Math.round(u * 60 * (.364 + Math.sqrt(2 * Math.max(0, 96 - rise * 4) / 2150)));
  function hop(d, rise, u = R(.74, .98), from = SMALL) {
    const gap = Math.max(last().land ? 22 : 0, leap(rise, u)), s = cur(), a = last(), broad = a.kind === 'floor' || a.kind === 'mass', p = pick(broad ? THIN : from), w = wide(p); let x0 = d > 0 ? s.x1 + gap : s.x0 - gap - w; if (broad) x0 = Math.round(Math.max(IN + 2, Math.min(OUT - 2 - w, (s.x0 + s.x1 >> 1) + d * cell(R(-40, 120)) - (w >> 1)))); if (x0 < IN || x0 + w > OUT) return false;
    let y = s.y; if (broad) { y = 1e9; for (let x = x0 - 18; x < x0 + w + 18; x++) if ((x < x0 - 5 || x > x0 + w + 4) && a.top[x] >= 0) y = Math.min(y, a.top[x]); } const q = thing(p, x0, y - rise, { kind: 'small', dir: d, few: 3 }); if (!q || !push(q) || !sure(a, q)) return false; count.hops++; guards.push({ x: (q.x0 + q.x1) / 2, y: q.y }); return true;
  }
  /** an alcove beside the small thing he stands on: in to wait, and back out onto the same thing (which is in the list of his places twice, before and after) */
  const nookAt = s => { const a = last(); if (a.kind === 'floor' || a.kind === 'mass' || a.pool) return false; const n = nook(R(-30, 52), s); if (!n) return false; if (held.some(h => h[4] && n.x1 / 4 > h[0] && n.x0 / 4 < h[1] && (n.low >> 2) + 8 > h[2] && (n.y >> 2) - 42 < h[3])) { n.undo(); return false; } const m = held.length; hold(a, n); const p = { ...a, gate: null, here: null, room: 0, home: true, out: -s, undo: null }; if (!push(p)) { held.length = m; n.undo(); return false; } count.nooks++; return true; };
  /** shelter: straight from here, or after a hop or two toward a wall */
  function shelter(side) {
    for (let k = 0; k < 4; k++) { if (nookAt(side)) return true; if (!hop(side, cell(R(0, 78)))) return false; } return false;
  }
  const pan = (d, kind) => {
    const s = cur(), least = last().land ? 22 : 14; let p, w, x0, y, t = 0; for (; t < 24; t++) { p = pick(PANS); w = wide(p); const rise = cell(R(-12, 74)), gap = Math.max(least, leap(Math.max(0, rise), R(.62, .92))); x0 = d > 0 ? s.x1 + gap : s.x0 - gap - w; y = s.y - rise; if (x0 > IN && x0 + w < OUT && empty(x0 - 2, x0 + w + 2, y - 36, y + thick(p) + 14) && !kept(x0, x0 + w, y - 4, y + thick(p))) break; } if (t > 23) return null;
    put(p, x0 - p.x0, y - p.line, rnd() < .5); stamps[stamps.length - 1].firm = true; const pond = pondOf((x0 + w / 2) * 4, y, kind); if (pond.x1 - pond.x0 < g.pan || pond.y1 - pond.y0 < 24) return null; const a = flat(x0, (pond.x0 >> 2) + 1, y, { kind: 'lip', dir: d }), b = flat((pond.x1 >> 2) - 1, x0 + w, y, { kind: 'lip', dir: d }); return { x0, w, y, pond, near: d > 0 ? a : b, far: d > 0 ? b : a }; };
  /** where a bubble can take him: from column x at row y0 up to row y1, three columns to the side for every four rows, with room round it all the way. The ways are looked for from the bottom; -> for the nearest of the columns `ends` the column at each row, or null */
  function drift(x, y0, y1, ends) {
    const r0 = y1 - UP, rows = y0 + DOWN + 2 - r0, w1 = GW + 1, sum = new Int32Array((rows + 1) * w1); for (let v = 0; v < rows; v++) for (let u = 0, k = 0; u < GW; u++) { k += u < IN || u >= OUT || v + r0 >= 0 && G[(v + r0) * GW + u] ? 1 : 0; sum[(v + 1) * w1 + u + 1] = sum[v * w1 + u + 1] + k; }
    const free = (c, r) => { const a = (r - UP - r0) * w1, b = (r + DOWN + 1 - r0) * w1; return sum[b + c + HALF] - sum[a + c + HALF] - sum[b + c - HALF] + sum[a + c - HALF] === 0; }, n = y0 - y1, R0 = [new Set([x])]; if (!free(x, y0)) return null;
    for (let k = 1; k <= n; k++) { const S = new Set(), was = R0[k - 1], m = k % 4 ? 1 : 0; for (const c of was) for (let e = -m; e <= m; e++) if (!S.has(c + e) && free(c + e, y0 - k)) S.add(c + e); if (!S.size) return null; R0.push(S); }
    const at = ends.find(c => R0[n].has(c)); if (at == null) return null; const way = [at]; for (let k = n; k > 0; k--) { const c = way[way.length - 1], m = k % 4 ? 1 : 0; let b = null; for (const e of [0, -m, m]) if (R0[k - 1].has(c + e)) { b = c + e; break; } way.push(b); } return way.reverse();
  }
  /** the pond in the ground, from the bank that is nearer */
  const puddle = () => { const pond = pools[0], s = cur(), d = s.x0 + s.x1 < (pond.x0 + pond.x1) / 4 ? 1 : -1, y = pond.y0 >> 2, e = d > 0 ? pond.x0 >> 2 : pond.x1 >> 2; return { pond, d, y, near: flat(d > 0 ? e - 26 : e - 3, d > 0 ? e + 3 : e + 26, y, { kind: 'bank', dir: d }) }; };
  /** up: px from the water to the landing; side: the wall there will be shelter at, over the landing (0: none wanted) */
  function ride(d, kind, up, side) {
    const q = kind === 'floor' ? puddle() : pan(d, kind); if (!q) return false; if (q.d) d = q.d; const { pond } = q; if (kind !== 'floor') pools.push(pond); if (!push(q.near)) return false; const low = last(), Y = (pond.y0 >> 2) - cell(up), edge = d > 0 ? pond.x0 : pond.x1, x = edge + d * R(84, Math.min(128, (pond.x1 - pond.x0) / 2));      // it comes up a jump away from where he waits
    const p = pick(FEW), w = wide(p); const at = s => { const a = pick(ROOM), gap = cell(R(36, 64)), x0 = s < 0 ? (LEFT >> 2) - 2 + wide(a) + gap : (RIGHT >> 2) + 2 - wide(a) - gap - w, to = (s < 0 ? x0 + w + SIDE : x0 - SIDE) * 4 - x; return Math.abs(to) > (up - STRAIGHT * 4 - 34) * .72 ? [] : [x0]; }, l = [...at(1), ...at(-1)]; if (!l.length) return false; const x0 = pick(l); side = x0 * 4 > GW * 2 ? 1 : -1;
    const land = thing(p, x0, Y, { kind: 'landing', dir: 0, gate: 'bubble' }); if (!land) return false; stamps[stamps.length - 1].firm = true;      // firm: nobody eats or blasts away the pan and the landing, or he would have no way up any more
    // what hangs in the way: across the straight line from the pan to the landing
    const top = Y - 3, start = (pond.y0 >> 2) - 10; const things = up > 430 ? rnd() < .5 ? 2 : 1 : rnd() < .6 ? 1 : 0; for (let k = 0; k < things; k++) for (let t = 0; t < 8; t++) { const o = pick(WAY), u = (k + R(.45, .8)) / (things + .25), row = Math.round(start + (top - start) * u), c = Math.round(x / 4 + ((side > 0 ? x0 - SIDE : x0 + w + SIDE) - x / 4) * Math.min(1, u * 1.3)), a = rnd() < .5 ? c - wide(o) - Math.round(R(-7, 4)) : c + Math.round(R(-7, 4)); if (row - Y < 40 || start - row < 34 || !empty(a - 2, a + wide(o) + 2, row - 24, row + thick(o) + 20) || kept(a - 1, a + wide(o) + 1, row - 2, row + thick(o))) continue; put(o, a - o.x0, row - o.line, rnd() < .5); count.inWay++; break; }
    const into = side > 0 ? x0 - SIDE : x0 + w + SIDE;
    const way = drift(Math.round(x / 4), start, top + STRAIGHT, [into]); if (way) for (let r = top + STRAIGHT - 1; r >= top; r--) { way.push(into); if (!empty(into - HALF, into + HALF, r - UP, r - UP + 1)) return false; } if (!way) return false; const out = way[way.length - 1]; if (!empty(Math.min(out - 6, x0), Math.max(out + 6, x0 + w), Y - 36, Y)) return false;
    C.look(Y - 40, (low.low >> 2) + 14, pools); if (starts(land).length < 6 || C.go(starts(low), n => on(land, n)) >= 0) return false; C.look(Y - 20, (land.low >> 2) + 8, pools); land.here = null; land.room = 0; land.land = true; pond.lifts = Math.round((pond.y0 >> 2) - top) * 4 - 0; pond.liftX = x; pond.way = way.filter((_, k) => k % 6 === 0).map(c => c * 4);      // way: the proven way up, px, one for every 24 px of climb (for the tests and the lamps)
    gates.push({ kind: 'bubble', low, pad: land, rise: low.y - land.y }); quiet.push([side < 0 ? LEFT : x0 * 4 - 120, side < 0 ? (x0 + w) * 4 + 120 : RIGHT, land.y - 20, land.y + 250]); pads.push(land); count.rides++; count.up.push(pond.lifts);
    for (let k = 0; k < way.length; k += 6) { const l = way.slice(k, k + 7), a = Math.min(...l) - 11, b = Math.max(...l) + 11, r = [a, b, start - k - 6 - UP, start - k + DOWN]; held.push([...r, 1]); open.push(r); } const r = [Math.min(out - 11, x0 - 4), Math.max(out + 11, x0 + w + 4), Y - 36, Y]; held.push([...r, 1]); open.push(r); guards.push({ x: (land.x0 + land.x1) / 2, y: land.y }); return true;
  }

  // ---- the plan, from the bottom up
  if (!pools.length) return null; pools[0].kind = 'water';      // whoever falls all the way down falls soft
  const third = pick(['lid', 'plug']), ZONE = g.sections.bubbles.air, kinds = ['blue', 'blue', 'water', 'blue', 'blue']; let ground = true, side = rnd() < .5 ? 1 : -1, y0 = last().y;
  const zone = name => { zones.push({ y0: last().y, y1: y0, air: ZONE * R(.85, 1.15), name }); y0 = last().y; };
  const attempts = (n, f) => { const was = keep(), mine = lists.map(l => l.length), c = { ...count }; for (let k = 0; k < n; k++) { if (over()) return false; if (f(k)) return true; back(was); lists.forEach((l, i) => { l.length = mine[i]; }); Object.assign(count, c); } return false; };
  const away = () => last().home && last().out || (last().x0 + last().x1 < GW * 4 ? 1 : -1), well = () => last().x0 >= 888 || last().x1 >= 640 && last().x1 <= 1064;      // from there a ledge under the rest can be reached
  /** rides and what joins them, until he is near row goal. exact: he ends just there */
  function climb(goal, exact) {
    for (let k = 0; k < 12; k++) {
      const left = last().y - goal * 4, home = last().home; if (exact ? left <= 8 : left < 330 && home) return !exact || well();
      if (!home && !count.rides) { if (!attempts(60, () => ride(away(), 'floor', Math.min(640, Math.max(336, left > 820 ? left / 2 : left - 40)) * R(.9, 1)) && attempts(6, () => nookAt(last().x0 > GW * 2 ? 1 : -1)))) return false; count.legs += 'f'; ground = false; continue; }
      if (!home) { const wide = ground || last().kind === 'cap'; if (!attempts(40, t => { const s = t & 1 ? side : -side; return (!ground || hop(-s, cell(R(58, 82)))) && shelter(s) && (!wide || hop(away(), cell(R(76, 90)), R(.66, .94)) && (t % 6 || hop(away(), cell(R(60, 86))))); })) return false; count.legs += 'n'; last().home = true; last().out ||= last().dir || (last().x0 < GW * 2 ? 1 : -1); ground = false; continue; }
      if (exact && left < 400) { if (!attempts(60, t => { const n = Math.ceil(left / 82); for (let j = n; j > 0; j--) { const l = (last().y >> 2) - goal; if (!hop(t % 3 ? away() : rnd() < .5 ? 1 : -1, Math.round(j > 1 ? Math.min(21, l / j + R(-2, 2)) : l))) return false; } return well(); })) return false; count.legs += 'h'; continue; }
      const most = exact ? left - 60 : left;
      let up = most > 1400 ? 640 : most > 820 ? most / 2 - 40 : Math.min(640, most); if (up < 300) return false; const kind = kinds[count.rides % kinds.length];
      if (!attempts(60, t => { return ride(away(), kind, up * R(.93, 1), 0) && (attempts(6, () => nookAt(last().x0 > GW * 2 ? 1 : -1)) || exact && last().y < TOP + 260 && !!(last().home = true)); })) return false; count.legs += 'r';
    } return false;
  }
  /** too high to jump: from a mass of paper up to a shelf */
  function wall() {
    const a = last(), p = pick(PIECES.ledge.filter(q => wide(q) > 38 && wide(q) < 60)), w = wide(p); for (let t = 0; t < 20; t++) { const s = t & 1 ? 1 : -1, e = wide(pick(PIECES.alcove.filter(a => wide(a) < 70))) + cell(R(40, 90)), x0 = s < 0 ? (LEFT >> 2) - 2 + e : (RIGHT >> 2) + 2 - e - w, rise = cell(R(...g.build)); let y = 1e9; for (let q = x0 - 10; q < x0 + w + 10; q++) if (a.top[q] >= 0) y = Math.min(y, a.top[q]); const row = y - rise; if (row < (TOP >> 2) || !empty(x0 - 10, x0 + w + 10, row - 34, row + 20)) continue;
      const was = keep(); put(p, x0 - p.x0, row - p.line, rnd() < .5); const q = flat(x0, x0 + w, row, { kind: 'cap', gate: 'build' }); C.look(row - 40, (a.low >> 2) + 14, pools); if (starts(q).length < 10 || C.go(starts(a), n => on(q, n)) >= 0) { back(was); continue; } q.here = null; q.room = 0; held.push([x0 - (s < 0 ? 24 : 15), x0 + w + (s < 0 ? 15 : 24), row - 6, (a.low >> 2) + 2]); gates.push({ kind: 'build', low: a, pad: q, rise: a.y - q.y }); quiet.push([x0 * 4 - 130, (x0 + w) * 4 + 130, q.y - 20, a.low + 6]); hold(a, q); pads.push(q); return true; }
    return false;
  }
  const END = (TOP >> 2) - 1, cost = { plug: 370, lid: 230, build: 178 }, order = rnd() < .5 ? ['plug', 'build', third] : [third, 'plug', 'build'], share = Array.from({ length: 3 }, () => R(.76, 1.24));
  const stretch = i => {
    const k = order[i]; if (k !== 'build') { const part = i === order.length ? 2 : order.slice(0, i).filter(k => k !== 'build').length, h = Math.max(0, last().y - TOP - order.slice(i).reduce((s, k) => s + cost[k], 0)) * share[part] / share.slice(part).reduce((a, b) => a + b, 0), goal = i === order.length ? END : Math.round((last().y - h) / 4); if (!climb(goal, i === order.length)) return false; zone('bubbles'); }
    if (!k) return true; if (k === 'build') { if (!wall()) return false; ground = false; zone(k); return true; }
    if (!last().far && !attempts(30, t => hop(away(), cell(R(20, 76)), R(.6, .86), t < 20 ? PIECES.ledge.filter(p => wide(p) > 60 && wide(p) < 110) : WAY.concat(PIECES.ledge.filter(p => wide(p) > 40 && wide(p) < 62))))) return false;
    let ok = false; for (let t = 0; t < 8 && !ok; t++) ok = k === 'lid' ? plug(R(56, 84), true) : plug(R(...g.plug), false, R(10, 18)); if (!ok) return false; ground = true; zone(k); return true;
  };
  const saved = []; let falls = 0; for (let i = 0, here = 0; i <= order.length;) {
    saved[i] ||= { was: keep(), mine: lists.map(l => l.length), c: { ...count }, ground, side, y0 }; if (stretch(i)) { i++; here = 0; continue; }
    if (over() || ++falls > 9) return null; if (++here > 2 && i) { i -= here > 5 && i > 1 ? 2 : 1; } const q = saved[i]; back(q.was); lists.forEach((l, k) => { l.length = q.mine[k]; }); Object.assign(count, q.c); ({ ground, side, y0 } = q); saved.length = i + 1;
  }
  for (let k = 3; k < pads.length; k++) if (!pads[k].gate && !X.joins(pads[k - 1], pads[k])) return null; if (count.rides < 3) return null;
  /** the ledge under the rest: one more small thing */
  const up = end => { const p = pick(PIECES.ledge.filter(q => wide(q) < 60)), s = { x0: end.x0 >> 2, x1: end.x1 >> 2 }, d = rnd() < .5 ? 1 : -1, gap = cell(R(40, 90)), x = d > 0 ? s.x1 + gap : s.x0 - gap - wide(p), y = R(200, 208) >> 2; if (x < IN || x + wide(p) > OUT || x * 4 < LEFT + X.SOFA + 40 || !empty(x, x + wide(p), y - 20, y + 14)) return null; const was = G.slice(0, 120 * GW), n = stamps.length; put(p, x - p.x0, y - p.line, false); const q = flat(x, x + wide(p), y, { kind: 'cap' }); q.undo = () => { G.set(was); stamps.length = n; pads.pop(); }; if (!X.joins(end, q) || !sure(end, q)) { G.set(was); stamps.length = n; return null; } C.look((q.y >> 2) - 20, (q.low >> 2) + 8, pools); q.room = starts(q).length; pads.push(q); return q; };
  for (const h of held) open.push(h.slice(0, 4));
  return { up, proven: () => gates.every(g => g.real), guards, still: held.filter(h => h[4]), doors: [], closed: [], open, treats, vents: [], hot: [], forks, count };
}
