// The ways through a level, for the bot: a net of places 16 apart (the checker's: everywhere Kengo can ever stand), what lies
// between two neighbours, and what would have to be done to get over it NOW: nothing, a door to use, a lift to call, a key, a switch.
import { PLAYER, PICKUPS } from '../core/catalog.js';
import { sectorAt, linesIn } from '../map/index.js';
import { checkMap } from '../map/check.js';
import { away } from './bodies.js';

const STEP = 16, NB = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const over = (l, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0; return (l.dx * (y0 - l.y1) - l.dy * (x0 - l.x1) < 0) !== (l.dx * (y1 - l.y1) - l.dy * (x1 - l.x1) < 0) && (dx * (l.y1 - y0) - dy * (l.x1 - x0) < 0) !== (dx * (l.y2 - y0) - dy * (l.x2 - x0) < 0); };

export function createWays(g) {
  const map = g.map, proof = checkMap(map), cells = proof.cells.map((c, i) => ({ i, x: c.x, y: c.y, s: sectorAt(map, c.x, c.y), to: [] })), at = new Map();
  const bx = cells.length ? cells[0].x : 0, by = cells.length ? cells[0].y : 0, key = (x, y) => Math.round((x - bx) / STEP) + ':' + Math.round((y - by) / STEP);
  for (const c of cells) at.set(key(c.x, c.y), c);
  const near = (x, y, r) => { const out = []; for (let j = Math.floor((y - r - by) / STEP); j <= Math.ceil((y + r - by) / STEP); j++) for (let i = Math.floor((x - r - bx) / STEP); i <= Math.ceil((x + r - bx) / STEP); i++) { const c = at.get(i + ':' + j); if (c && Math.hypot(c.x - x, c.y - y) <= r) out.push(c); } return out; };
  const between = (x0, y0, x1, y1) => { const got = []; linesIn(map, Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), (l) => { if (over(l, x0, y0, x1, y1)) got.push(l); }); if (got.length > 1) { const t = (l) => (l.nx * (l.x1 - x0) + l.ny * (l.y1 - y0)) / (l.nx * (x1 - x0) + l.ny * (y1 - y0)); got.sort((a, b) => t(a) - t(b)); } return got; };
  const open = (a, b) => a && b && !between(a.x, a.y, b.x, b.y).length;
  for (const c of cells) NB.forEach(([dx, dy], k) => {
    const o = at.get(key(c.x + dx * STEP, c.y + dy * STEP)); if (!o) return; const e = { to: o.i, len: k < 4 ? STEP : STEP * 1.414, over: null };
    if (k > 3) { const p = at.get(key(c.x + dx * STEP, c.y)), q = at.get(key(c.x, c.y + dy * STEP)); if (!(open(c, p) && open(c, q) && open(p, o) && open(q, o) && open(c, o))) return; c.to.push(e); return; }
    const ls = between(c.x, c.y, o.x, o.y); if (ls.some((l) => !l.back || l.block)) return;
    for (const l of ls) { const front = l.nx * dx + l.ny * dy < 0, A = map.sectors[(front ? l.front : l.back).sector], B = map.sectors[(front ? l.back : l.front).sector]; if (A !== B || l.act) (e.over || (e.over = [])).push({ l, A, B }); }
    if (e.over) for (const { l } of e.over) if (l.act && l.act.on === 'walk' && l.act.teleport != null && map.spots[l.act.teleport]) { const t = map.spots[l.act.teleport], d = near(t.x, t.y, 40).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0]; if (d) { e.jump = l; e.to = d.i; } }
    c.to.push(e);
  });

  /* every state a sector could be in, and what it takes: null nothing, { how: 'use' | 'lift' | 'wait' } can be done on the spot, { how: 'key' | 'tag' } has to be fetched */
  const states = (s, mine) => {
    const now = { f: s.floor, c: s.ceil, need: null }, m = s.machine, w = g.works[s.i]; if (!m) return [now]; const out = [now], busy = w.moving || w.st === 'going', tag = s.tag != null ? { how: 'tag', tag: s.tag, s } : null;
    if (m.type === 'door') { if (s.ceil < m.open) out.push({ f: s.floor, c: m.open, need: w.st === 'opening' ? { how: 'wait', s } : m.by === 'tag' ? tag : m.key && !g.player.keys[m.key] ? { how: 'key', key: m.key, s } : { how: 'use', s } }); }
    else if (m.type === 'lift') { const can = m.by === 'use' ? { how: 'lift', s } : m.by === 'walk' ? (mine || w.st !== 'high' ? { how: 'lift', s } : tag) : w.st === 'high' ? tag : { how: 'wait', s }; if (can) { if (s.floor !== m.low) out.push({ f: m.low, c: s.ceil, need: can }); if (s.floor !== m.high) out.push({ f: m.high, c: s.ceil, need: w.st === 'low' || w.st === 'up' || w.st === 'down' ? { how: 'lift', s } : can }); } }
    else if (m.type === 'floor' && w.st !== 'there') out.push({ f: m.to, c: s.ceil, need: busy ? { how: 'wait', s } : tag });
    else if (m.type === 'ceil' && w.st !== 'there') out.push({ f: s.floor, c: m.to, need: busy ? { how: 'wait', s } : tag });
    else if (m.type === 'crusher' && s.ceil < s.ceil0) out.push({ f: s.floor, c: s.ceil0, need: { how: 'wait', s } });
    return out;
  };
  const DEAR = { use: 70, lift: 260, wait: 60, key: 4000, tag: 4000 };
  /** what it takes to go over an edge: null, a need, or false for never */
  function needs(e, allow) {
    if (!e.over) return null; let most = null, held = -Infinity, was = null;      // held: his feet rest on the highest thing under him, so a strip thinner than he is does not let him down
    for (const { l, A, B } of e.over) {
      const a = l.act; if (a && a.on === 'walk' && (a.exit || a.secretExit) && allow !== l.act) return false; if (A === B) continue;
      let best = false, cost = Infinity, rest = -Infinity; if (was !== A) held = -Infinity;
      for (const p of states(A, true)) for (const q of states(B, false)) { const on = Math.max(p.f, q.f); if (on - Math.max(p.f, held) > PLAYER.step || Math.min(p.c, q.c) - on < PLAYER.h) continue; const n = p.need && q.need ? (DEAR[p.need.how] > DEAR[q.need.how] ? p.need : q.need) : p.need || q.need, v = n ? DEAR[n.how] : 0; if (v < cost) { cost = v; best = n; rest = Math.max(on, held); } }
      if (best === false) return false; held = rest; was = B; if (best && (!most || DEAR[best.how] > DEAR[most.how])) most = { ...best, l, A, B };
    }
    return most;
  }
  const N = cells.length, dist = new Float64Array(N), from = new Int32Array(N), heapK = [], heapV = [];
  const push = (v, k) => { let i = heapK.length; heapK.push(k); heapV.push(v); while (i) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; };
  const pop = () => { const v = heapV[0], k = heapK.pop(), w = heapV.pop(), n = heapK.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = w; } return v; };
  /** cheapest ways from a cell to everywhere. hope: also through doors whose key is not there yet, dearly. → { dist, path(cell index) } */
  function search(start, { hope = false, allow = null } = {}) {
    dist.fill(Infinity); from.fill(-1); heapK.length = heapV.length = 0; dist[start] = 0; push(start, 0); const done = new Uint8Array(N), boots = g.player.power.boots > 6, pots = new Map();
    for (const s of g.solids) if (s.pot) for (const c of near(s.x, s.y, s.r + 20)) pots.set(c.i, 260);
    while (heapK.length) {
      const i = pop(); if (done[i]) continue; done[i] = 1; const c = cells[i];
      for (const e of c.to) {
        if (done[e.to]) continue; let w = e.len; if (e.over) { const n = needs(e, allow); if (n === false) continue; if (n) { if (!hope && (n.how === 'key' || n.how === 'tag')) continue; w += DEAR[n.how]; } if (e.jump && !(e.jump.act.once && e.jump.act.done)) w += 40; else if (e.jump) continue; }
        const o = cells[e.to]; if (o.s && o.s.damage && !boots) w += o.s.damage * 6; if (o.s && o.s.machine && o.s.machine.type === 'crusher') w += 20; if (pots.size && pots.has(e.to)) w += pots.get(e.to);
        const d = dist[i] + w; if (d < dist[e.to]) { dist[e.to] = d; from[e.to] = i; push(e.to, d); }
      }
    }
    const D = Float64Array.from(dist), F = Int32Array.from(from);
    return { start, dist: D, path(i) { if (!(D[i] < Infinity)) return null; const p = []; for (let k = i; k >= 0; k = F[k]) p.push(k); return p.reverse(); } };
  }
  const edge = (a, b) => cells[a].to.find((e) => e.to === b);

  /** the cells a line can be pressed from */
  const pressing = (l) => near((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, l.len / 2 + 50).filter((c) => { if (away(l, c.x, c.y) > 48) return false; const side = (c.x - l.x1) * l.nx + (c.y - l.y1) * l.ny; if (side <= 0 && !l.back) return false; const t = Math.max(0.1, Math.min(0.9, ((c.x - l.x1) * l.dx + (c.y - l.y1) * l.dy) / (l.len * l.len))), x = l.x1 + l.dx * t, y = l.y1 + l.dy * t; return !between(c.x, c.y, c.x + (x - c.x) * 0.97, c.y + (y - c.y) * 0.97).length; }).map((c) => c.i);
  /** the edges that go over a line: [from, to, beyond x, y] */
  const crossing = (l) => { const out = []; for (const c of near((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, l.len / 2 + 24)) for (const e of c.to) if (e.over && e.over.some((o) => o.l === l)) { const k = NB.map(([dx, dy]) => [c.x + dx * STEP, c.y + dy * STEP]).slice(0, 4).find(([x, y]) => over(l, c.x, c.y, x, y)); if (k) out.push([c.i, k[0], k[1]]); } return out; };
  const levers = []; for (const a of new Set(map.lines.map((l) => l.act).filter(Boolean))) { const ls = map.lines.filter((l) => l.act === a), cs = new Map(); for (const l of ls) { if (a.on === 'use') for (const i of pressing(l)) cs.set(i, { line: l }); else for (const [i, x, y] of crossing(l)) cs.set(i, { line: l, x, y }); } levers.push({ a, lines: ls, cells: cs }); }
  const around = (t, r = 26) => near(t.x, t.y, r).filter((c) => !between(c.x, c.y, t.x, t.y).some((l) => !l.back || l.block)).map((c) => c.i);
  /** the cell he is in, or the nearest he can step to */
  const here = (x, y) => near(x, y, near(x, y, 24).length ? 24 : 90).map((c) => ({ c, d: Math.hypot(c.x - x, c.y - y) + (between(x, y, c.x, c.y).some((l) => !l.back || l.block) ? 1000 : 0) })).sort((a, b) => a.d - b.d)[0]?.c.i ?? -1;
  return { cells, near, search, needs, edge, levers, around, here, between, proof, keys: Object.fromEntries(['red', 'yellow', 'blue'].map((k) => [k, map.things.filter((t) => PICKUPS[t.type] && PICKUPS[t.type].give.key === k)])) };
}
