// Somebody to play against when nobody else is there, and the two who try every arena out (dev/duel-bot.mjs). CONTRACT.md section 20.
//   const b = createDuelBot(g, seat, { level: 1..3 });   b.input() once every step -> what a player's hands would do
// It knows the arena (ways.js), sees only what is in front of it, hears where the other one is now and then, and fights in the manner of the
// friend it plays: the rabbit comes right up to you, the goose keeps its distance, and so on.
import { DT, WEAPONS, PLAYER } from '../core/catalog.js';
import { wrap, clamp, rng } from '../core/util.js';
import { sight } from '../map/index.js';
import { createWays } from '../game/ways.js';
import { canFire, findAim } from '../game/weapons.js';
import { useful } from '../game/pickups.js';

/** near: how close it likes to be. keen: how much it would rather fight than fetch. weave: how often it changes sides, seconds */
export const STYLE = {
  rabbit: { near: 130, keen: 1.5, weave: 0.4 }, goose: { near: 640, keen: 0.8, weave: 1.1 }, penguin: { near: 380, keen: 1, weave: 1.2 }, cow: { near: 300, keen: 1, weave: 1.5 },
  bird: { near: 430, keen: 1.1, weave: 0.6 }, wombat: { near: 110, keen: 1.6, weave: 1.3 }, elephant: { near: 260, keen: 1.1, weave: 1.4 }, hippo: { near: 480, keen: 0.9, weave: 1.3 },
};
/** the cheapest ways from one cell to every other, a slice at a time, so that no picture has to wait for it. Distances go into drawers 8 wide instead of a sorted heap: quick, and near enough */
function createSeeker(ways) {
  const C = ways.cells, N = C.length; let n = 0; if (!ways.flat) { for (const c of C) n += c.to.length; const at = new Int32Array(N + 1), to = new Int32Array(n), len = new Float32Array(n), odd = new Array(n).fill(null); n = 0; C.forEach((c, i) => { at[i] = n; for (const e of c.to) { to[n] = e.to; len[n] = e.len; if (e.over) odd[n] = e; n++; } }); at[N] = n; ways.flat = { at, to, len, odd }; }
  const { at, to, len, odd } = ways.flat, D = new Float64Array(N), F = new Int32Array(N), done = new Uint8Array(N), cost = { use: 70, lift: 260, wait: 60 }; let drawers = [], k = 0, left = 0; const S = { ready: false, dist: D, start, run, path(i) { if (!(D[i] < Infinity)) return null; const p = []; for (let q = i; q >= 0; q = F[q]) p.push(q); return p.reverse(); } };
  const put = (i, d, from) => { D[i] = d; F[i] = from; const b = Math.floor(d / 8); (drawers[b] || (drawers[b] = [])).push(i); left++; };
  function start(i) { D.fill(Infinity); done.fill(0); drawers = []; k = 0; left = 0; S.ready = false; put(i, 0, -1); }
  function run(most) {
    while (left) { const d = drawers[k]; if (!d || !d.length) { k++; continue; } const i = d.pop(); left--; if (done[i]) continue; done[i] = 1; const di = D[i]; for (let q = at[i], z = at[i + 1]; q < z; q++) { const t = to[q]; if (done[t]) continue; let w = len[q]; if (odd[q]) { const n = ways.needs(odd[q]); if (n === false || (n && !cost[n.how])) continue; if (n) w += cost[n.how]; } if (di + w < D[t]) put(t, di + w, i); } if (--most <= 0) return false; }
    return S.ready = true;
  }
  return S;
}
const LEVEL = [null, { turn: 3.6, off: 0.11, wait: 0.55, lead: 0.2, hear: 5, rest: 0.5 }, { turn: 5.5, off: 0.055, wait: 0.3, lead: 0.6, hear: 2.6, rest: 0.25 }, { turn: 8.5, off: 0.025, wait: 0.16, lead: 0.95, hear: 1.6, rest: 0 }];
const WORTH = { w_throne: 130, w_logger: 95, w_softserve: 75, w_bucket: 75, w_horn: 60, sauce: 95, fresh: 90, skates: 65, steam: 60, umbrella: 75, raincoat: 65, patch: 18 };

export function createDuelBot(g, seat, { level = 2, seed = 11 } = {}) {
  const Q = LEVEL[clamp(level | 0, 1, 3)], r = rng(seed + seat * 977), p = g.players[seat], o = g.players[1 - seat], st = STYLE[p.type] || STYLE.cow, ways = g.ways || (g.ways = createWays(g));
  if (!ways.quick) {      // most of an arena never moves: what it takes to get over those edges is worked out once
    ways.quick = true; for (const c of ways.cells) c.to = c.to.filter((e) => { if (!e.over || e.jump || e.over.some(({ l, A, B }) => l.act || A.machine || B.machine)) return true; const n = ways.needs(e); if (n === null) e.over = null; return n !== false; });
  }
  const S = createSeeker(ways); let busy = false;
  let path = null, at = 0, goal = null, planAt = 0, sawAt = -9, since = -9, known = null, heardAt = 0, side = 1, sideAt = 0, pickAt = 0, still = 0, waits = 0, free = 0, freeTo = 0, lastX = p.x, lastY = p.y, press = 0, wob = r() * 9, restAt = 0, wasOut = false;
  const bot = { stuck: 0, longest: 0, goals: {}, get goal() { return goal; }, get path() { return path; }, input };
  const cellAt = (x, y) => ways.here(x, y);

  function plan() {
    if (!busy) { planAt = g.time + 0.6 + r() * 0.3; const from = cellAt(p.x, p.y); if (from < 0) { path = null; return; } S.start(from); busy = true; }
    if (!S.run(1500)) return; busy = false; let best = null, most = 0;
    for (const it of g.all) {
      const soon = it.here ? 0 : it.at - g.time; if (soon > 3.5 || !useful(p, it.give)) continue; const cs = ways.around(it, 30); let c = -1, d = Infinity; for (const i of cs) if (S.dist[i] < d) { d = S.dist[i]; c = i; } if (c < 0) continue;
      const v = it.give; let w = WORTH[it.type] || 0; if (v.weapon && p.has.includes(v.weapon)) w = 14;
      if (v.clean) w = Math.min(v.clean, 100 - p.clean) * (p.clean < 45 ? 2.4 : 1.1) + (v.over ? 25 : 0); if (v.ammo && !v.weapon) { for (const k in v.ammo) { const has = p.has.some((id) => WEAPONS[id].ammo === k); w = Math.max(w, has ? (p.ammo[k] < 25 ? 40 : 16) : 3); } }
      const score = w * (0.85 + r() * 0.3) / (d + soon * 300 + 260); if (score > most) { most = score; best = { it, c }; }
    }
    const t = known || null; if (t && !o.out) {
      const c = cellAt(t.x, t.y), d = c < 0 ? Infinity : S.dist[c], armed = p.has.length > 2 ? 1 : 0.6, hurt = p.clean < 35 && !p.coat ? 0.35 : 1, score = 95 * st.keen * armed * hurt / (d * 0.8 + 300); if (d < Infinity && score > most) { most = score; best = { foe: true, c }; }
    }
    if (!best) { const c = g.spawns[r.int(g.spawns.length)]; best = { roam: true, c: cellAt(c.x, c.y) }; planAt = g.time + 2; }
    const name = best.it ? best.it.type : best.foe ? 'foe' : 'roam'; bot.goals[name] = (bot.goals[name] || 0) + 1; goal = best; path = best.c >= 0 ? S.path(best.c) : null; at = 0;
  }
  /** is the straight way to a cell clear, without a climb or a long way down? */
  const plain = (c) => { const q = Math.hypot(c.x - p.x, c.y - p.y) || 1, ox = -(c.y - p.y) / q * 15, oy = (c.x - p.x) / q * 15; return clear(p.x + ox, p.y + oy, c.x + ox, c.y + oy) && clear(p.x - ox, p.y - oy, c.x - ox, c.y - oy); };      // as wide as he is
  const clear = (x0, y0, x1, y1) => { for (const l of ways.between(x0, y0, x1, y1)) { if (!l.back || l.block) return false; const a = g.map.sectors[l.front.sector], b = g.map.sectors[l.back.sector]; if (a === b) continue; if (a.machine || b.machine || Math.abs(a.floor - b.floor) > PLAYER.step || Math.min(a.ceil, b.ceil) - Math.max(a.floor, b.floor) < PLAYER.h) return false; } return true; };

  /** → { dir: the way to go or null, look: where to look for it, use } */
  function walk() {
    if (!path || at >= path.length) return null; const C = ways.cells;
    let n = at, d = Infinity; for (let i = at; i < Math.min(path.length, at + 9); i++) { const c = C[path[i]], e = Math.hypot(c.x - p.x, c.y - p.y); if (e < d) { d = e; n = i; } } at = n; if (d > 70) { planAt = 0; return null; }
    if (n >= path.length - 1) { const t = goal && goal.it; if (t && t.here && Math.hypot(t.x - p.x, t.y - p.y) > 10) return { dir: Math.atan2(t.y - p.y, t.x - p.x) }; if (t && !t.here) return { dir: null }; planAt = Math.min(planAt, g.time); path = null; return null; }
    for (let i = n; i < Math.min(path.length - 1, n + 3); i++) {      // something to work on the way?
      const e = ways.edge(path[i], path[i + 1]); if (!e) { planAt = 0; return null; } const q = ways.needs(e); if (q === false) { planAt = 0; return null; } if (!q) continue;
      const l = q.l, a = Math.atan2((l.y1 + l.y2) / 2 - p.y, (l.x1 + l.x2) / 2 - p.x), c = C[path[i]], far = Math.hypot(c.x - p.x, c.y - p.y), on = p.sector === q.s; if (far > 20 && !on && i > n) return { dir: Math.atan2(c.y - p.y, c.x - p.x) };
      press = q.how === 'wait' || (on && q.s.floor > (q.s.machine.low ?? 0) + 1 && g.works[q.s.i].st !== 'high') ? 0 : press + 1; return { dir: null, look: on ? undefined : a, use: press % 24 === 12, wait: true };
    }
    let t = n + 1; for (let i = Math.min(path.length - 1, n + 7); i > n + 1; i--) if (plain(C[path[i]])) { t = i; break; } const c = C[path[t]]; return { dir: Math.atan2(c.y - p.y, c.x - p.x) };
  }

  function arm(d) {
    if (g.time < pickAt) return 0; pickAt = g.time + 0.7; const ok = (id) => canFire(p, id); let w = 1;
    const list = d < 200 ? [3, 4, 6, 2, 5, 7] : d < 420 ? [7, 3, 4, 5, 6, 2] : d < 800 ? [7, 5, 4, 2, 3] : [2, 4, 5]; for (const id of list) if (ok(id) && !(id === 5 && d < 190)) { w = id; break; } return w === (g.hold.next || p.weapon) ? 0 : w;
  }

  function input() { return g.as(seat, think); }
  function think() {
    const out = { move: 0, strafe: 0, turn: 0, fire: false, use: false, run: false, weapon: 0 }; if (p.out || g.state !== 'play') { wasOut = true; path = null; known = null; busy = false; return out; } if (wasOut) { wasOut = false; planAt = 0; lastX = p.x; lastY = p.y; still = 0; since = -9; }
    const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy), to = Math.atan2(dy, dx), front = Math.abs(wrap(to - p.angle)) < 1.35 || g.time - p.hurtAt < 0.4 || d < 130;
    const sees = !o.out && front && !(o.hide && d > 240) && sight(g.map, p.x, p.y, p.z + PLAYER.eye, o.x, o.y, o.z + o.h * 0.6, { shots: true });
    if (sees) { if (g.time - sawAt > 0.8) since = g.time; sawAt = g.time; known = { x: o.x, y: o.y }; } else if (g.time > heardAt) { heardAt = g.time + Q.hear * (0.7 + r() * 0.6); if (!o.out) known = { x: o.x + r.range(-120, 120), y: o.y + r.range(-120, 120) }; }
    if (busy || g.time >= planAt || !path) plan();
    const w = walk(); let dir = w ? w.dir : null, look = w && w.look !== undefined ? w.look : dir; if (w && w.use) out.use = true;
    const fighting = sees && g.time - since > Q.wait;
    if (sees) {
      if (g.time > sideAt) { side = r() < 0.75 ? -side : side; sideAt = g.time + st.weave * (0.5 + r()); }
      const W = WEAPONS[p.weapon], t = d / (W.speed || 900); wob += DT; const off = (Math.sin(wob * 1.7) + Math.sin(wob * 2.9 + 1)) * 0.5 * Q.off; look = Math.atan2(o.y + o.vy * t * Q.lead - p.y, o.x + o.vx * t * Q.lead - p.x) + off;
      // dance: on the way to something worth having go on, but never in a straight line; else keep the distance it likes
      const mine = goal && goal.it && (WORTH[goal.it.type] > 50 || p.clean < 50); if (!(w && w.wait)) { if (dir === null || !mine) { const k = clamp((d - st.near) / 160, -1, 1); dir = to + (k >= 0 ? side * (Math.PI / 2 - k * 0.95) : side * (Math.PI / 2 - k * 0.9)); if (!free && edgeAhead(dir)) { side = -side; dir = to + side * Math.PI / 2; if (edgeAhead(dir)) dir = w ? w.dir : null; } } else dir += side * 0.45; }
      out.weapon = arm(d);
    } else if (g.time - p.hurtAt < 0.5 && p.lastBy) look = Math.atan2(p.lastBy.y - p.y, p.lastBy.x - p.x);
    // stuck: step aside for a moment
    const gone = Math.hypot(p.x - lastX, p.y - lastY); lastX = p.x; lastY = p.y; if (dir !== null && gone < 60 * DT) still += DT; else if (gone > 120 * DT || (w && w.wait)) still = 0; waits = w && w.wait && gone < 60 * DT ? waits + DT : 0; if (waits > 2.6) { waits = 0; free = r() * 6.283; freeTo = g.time + 0.4; planAt = 0; }      // half on a lift, half off it: nothing would ever come of waiting
    if (still > 0.35) { bot.stuck++; free = r() * 6.283; freeTo = g.time + 0.3; still = 0; planAt = 0; } bot.longest = Math.max(bot.longest, still); if (g.time < freeTo) dir = free; else free = 0;
    if (dir !== null) { const a = wrap(dir - p.angle); out.move = Math.cos(a); out.strafe = -Math.sin(a); }
    if (look !== null && look !== undefined) { const a = wrap(look - p.angle), m = Q.turn * DT; out.turn = clamp(a * 0.35, -m, m); }
    if (fighting && !g.hold.next) {
      const W = WEAPONS[p.weapon], off = Math.abs(wrap(to - p.angle)), good = off < Math.max(0.05, Math.atan2(22, d) * 1.3); if (Q.rest && g.time > restAt) restAt = g.time + 0.9 + r() * 0.9;
      if (good && !(restAt - g.time < Q.rest) && (W.id === 7 ? d > 90 : W.id === 5 ? d > 170 : W.id === 6 ? d < 420 : W.id === 3 ? d < 700 : true)) out.fire = W.charge || W.id === 1 ? g.steps % 15 < 7 : true;
    }
    void findAim; return out;
  }
  /** would a step that way take it off a ledge, or into a wall? */
  function edgeAhead(a) { const x = p.x + Math.cos(a) * 70, y = p.y + Math.sin(a) * 70; for (const l of ways.between(p.x, p.y, x, y)) { if (!l.back || l.block) return true; const q = g.map.sectors[l.front.sector], s = g.map.sectors[l.back.sector]; if (q !== s && Math.abs(q.floor - s.floor) > PLAYER.step) return true; } return false; }
  return bot;
}
