// breakables: what gives way when it is hit. See ./index.js for what a kind is, CONTRACT.md 7.5 for the brief and dev/r8-breakables.md for how a level uses these.
//   pegs    a group of pegs that go into the board at one touch and are back for the next poo. plain | kick (throws) | slow (deadens) | split (two poos) | pearl (pays well)
//   gunk    a clump that stops up a gap or sits round something. A hit knocks off what is near; what is off stays off for the whole game
//   shell   tiles round something the level puts inside. One hit a tile, and they stay off for the whole game
//   knobs   a few solid knobs, somewhere else every game
//   scatter(sim, { zone, n, r, keep })   -> [[x, y] ...]: places from the seed where nothing fixed is near enough to wedge a poo
// Why none of it can be a trap: a peg or a tile is gone at the first touch, however soft, so nothing can lean on one. Gunk bears weight, so a poo that lies on it for a moment is burped off it and takes
// blobs along: every rest makes the clump smaller. Knobs are solid, and stand BIG away from everything.
import { BIG, XL, XR, topOf } from '../layout.js';
import { CAT, SCORE, DROOP } from '../sim.js';      // (only used when something is called: sim.js imports this file, too)
import { PUFF, DROP } from '../../game/fx.js';
import { INK, clamp, lerp, shade, segD } from '../ink.js';

const TAU = Math.PI * 2;
const near = (x, y, p) => { let d = 1e9; for (let i = 1; i < p.length; i++) d = Math.min(d, segD(x, y, p[i - 1], p[i])); return d; };
const rect = (x, y, x0, y0, x1, y1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
const spread = (l, m) => [Math.min(...l.map((q) => q[0])) - m, Math.min(...l.map((q) => q[1])) - m, Math.max(...l.map((q) => q[0])) + m, Math.max(...l.map((q) => q[1])) + m];

/* ------------------------------------------------------------ places from the seed */
/** How much room there is between (x, y) and the nearest thing that is there for good on table n: walls, pins, the whole swing of a flipper, whatever moves with all it needs, and the toys made before this one. */
export function room(sim, x, y, n, self = null) {
  const L = sim.L, top = topOf(n); let d = Math.min(x - XL, XR - x, y - top); const at = (e) => { if (e < d) d = e; };
  for (const w of L.walls) if (w.kind !== 'side') at(near(x, y, w.p) - w.t / 2);
  for (const [a, b, r] of L.pins) if (Math.abs(b - y) < 400) at(Math.hypot(x - a, y - b) - r);
  for (const s of sim.spots) { if (s.table !== n && s.band === undefined) continue; if (s.kind === 'target') at(rect(x, y, s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2)); else if (s.slide) at(segD(x, y, [s.slide[0], s.y], [s.slide[1], s.y]) - s.r); else at(Math.hypot(x - s.x, y - s.y) - (s.kind === 'cup' ? 46 : s.r)); }
  for (const p of sim.parts) { if (p.table !== n) continue;
    if (p.kind === 'flipper') for (const s of [p.a[1], 0, p.a[0] + DROOP]) { const a = p.dir > 0 ? s : Math.PI - s, l = p.len + (p.more || []).reduce((u, v) => u + v, 0); at(segD(x, y, [p.x, p.y], [p.x + Math.cos(a) * l, p.y + Math.sin(a) * l]) - 20); }
    else if (p.kind === 'gate') at(segD(x, y, p.a, p.b) - 8); else if (p.kind === 'cross') at(Math.hypot(x - p.x, y - p.y) - p.len - 8); else if (p.kind === 'tip') at(Math.hypot(x - p.x, y - p.y) - p.len / 2 - 9); else if (p.kind === 'jet') at(Math.hypot(x - p.x, y - p.y) - 44); }
  for (const p of L.props) { if (p.table !== n) continue; if (p.kind === 'plank') { at(segD(x, y, [p.hx, p.hy], [p.hx + Math.cos(p.a0) * p.len, p.hy + Math.sin(p.a0) * p.len]) - 9); at(segD(x, y, [p.hx, p.hy], [p.hx + Math.cos(p.a1) * p.len, p.hy + Math.sin(p.a1) * p.len]) - 9); } else if (p.kind === 'web') at(segD(x, y, p.a, p.b) - 4); else at(rect(x, y, p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2)); }
  for (const o of sim.toys) if (o !== self && o.table === n) for (const b of o.solid ? o.solid(sim, o) : [o.box]) at(rect(x, y, ...b));
  return d;
}
/** Is (x, y) in the way of something a player has learnt: a mouth and the last stretch before it, what a cup spits out, a path at the bottom, the place just over a flipper? */
function inWay(sim, x, y, n, r) {
  for (const e of sim.exits) { if (e.table !== n) continue; if (e.kind === 'chute') { const [a, b, m] = e.from; if (Math.hypot(x - a, y - b) < m + r + 20 || segD(x, y, [a, b], [a - e.dir[0] * 170, b - e.dir[1] * 170]) < r + 44) return true; } else if (e.kind === 'bottom' && x > e.zone[0] - r && x < e.zone[1] + r && y > e.zone[2] - 90) return true; }
  for (const s of sim.spots) if (s.kind === 'cup' && s.table === n) { const l = Math.hypot(...s.out) || 1; if (segD(x, y, [s.x, s.y], [s.x + s.out[0] / l * 130, s.y + s.out[1] / l * 130]) < r + 44) return true; }
  for (const p of sim.flippers) if (p.table === n && x > Math.min(p.x, p.x + p.dir * p.len) - 20 && x < Math.max(p.x, p.x + p.dir * p.len) + 20 && y > p.y - 170 && y < p.y + 90) return true;
  return false;
}
/** n places in zone [x0, y0, x1, y1] (the simulator's numbers, as a toy gets them) for things of radius r, out of sim.rnd(). keep: how much room there has to be between two of them and between one and anything fixed;
    the usual is the biggest poo and a little. Less is only right for what is gone at a touch. May give fewer than n when the zone is full: never one that breaks the rule. */
export function scatter(sim, { zone, n = 5, r = 14, keep = BIG + 6, table = null, self = null }) {
  const [x0, y0, x1, y1] = zone, out = [], t = table ?? clamp(Math.floor((y0 - topOf(0)) / (topOf(1) - topOf(0))), 0, 4);
  for (let k = 0; out.length < n && k < 60 * n; k++) { const x = lerp(x0 + r, x1 - r, sim.rnd()), y = lerp(y0 + r, y1 - r, sim.rnd()); if (out.some((q) => Math.hypot(q[0] - x, q[1] - y) < 2 * r + keep) || inWay(sim, x, y, t, r) || room(sim, x, y, t, self) < r + keep) continue; out.push([x, y]); }
  return out;
}

/* ------------------------------------------------------------ what they share */
/** the speed of a ball just before it touched, from what is left of it after */
const before = (b, h) => { const vn = b.vx * h.nx + b.vy * h.ny, d = -h.speed - vn; return [b.vx + h.nx * d, b.vy + h.ny * d]; };
/** was it flipped, a moment ago? Then what it does is the player's doing */
const shot = (sim, ball) => !!ball.last && sim.t - ball.last.t < 1.6;
/** it leaves along the normal with v, and keeps what it has across */
const along = (b, h, v) => { const vn = b.vx * h.nx + b.vy * h.ny; b.vx += h.nx * (v - vn); b.vy += h.ny * (v - vn); };
/** A gate of the level opens, as it does for a set of plates. quiet: it was open already when the last poo left (what stays off for the game keeps its gate open) */
function unlock(sim, id, quiet) { const p = id && sim.by[id]; if (!p || !p.g) return; sim.phys.removeBody(p.g); p.g = null; p.open = quiet ? 1 : 0.001; if (!quiet) { sim.add(SCORE.gate, p.x, p.y, 'gate'); sim.emit('gate', p.x, p.y, { id: p.id, name: p.name }); } }

/* ------------------------------------------------------------ pegs */
/** r: how big. pay: what one is worth (times the run). */
export const PEGS = { plain: { r: 13, pay: 20 }, kick: { r: 17, pay: 20 }, slow: { r: 17, pay: 20 }, split: { r: 16, pay: 40 }, pearl: { r: 15, pay: 100 } };
const KICK = 600, THROUGH = 0.94;
const pegs = {
  /** pts: [[x, y, 'kick'?] ...], or zone and n (somewhere new each game). pick: only so many of pts, others each game. mix: { kick: 1, split: 1 }: so many of the plain ones are that, others each game. bonus, opens: when all are down. stay: true: they stay down from poo to poo till all are down, and then all come back (for a group too big for one drop) */
  make(sim, d) {
    const t = { id: d.id, name: d.name || 'All the pegs!', bonus: d.bonus ?? 150, opens: d.opens, down: 0, all: false, stay: !!d.stay }; let l = d.pts ? d.pts.map((q) => q.slice()) : scatter(sim, { zone: d.zone, n: d.n || 6, r: 17, keep: d.keep ?? 30, table: d.table });
    const take = (from) => from.splice(Math.floor(sim.rnd() * from.length), 1)[0]; if (d.pick && d.pick < l.length) { const all = l.map((q, i) => i), s = []; while (s.length < d.pick) s.push(take(all)); l = s.sort((a, b) => a - b).map((i) => l[i]); }
    const free = l.filter((q) => !q[2]); for (const [k, n] of Object.entries(d.mix || {})) for (let i = 0; i < n && free.length; i++) take(free)[2] = k;
    t.pegs = l.map(([x, y, kind = 'plain'], i) => ({ i, x, y, kind, ...PEGS[kind], b: null, at: -9 })); t.box = l.length ? spread(l, 30) : [0, 0, 0, 0]; t.solid = () => t.pegs.map((p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]); pegs.reset(sim, t); return t;
  },
  reset(sim, t) { t.T = sim; if (t.stay && t.down && !t.all) return; t.down = 0; t.all = false; for (const p of t.pegs) { p.at = -9; if (!p.b) p.b = sim.phys.addBody({ shape: 'circle', r: p.r, x: p.x, y: p.y, type: 'static', friction: 0.1, restitution: 0.3, cat: CAT.KNOB, user: { toy: t, kind: 'toy', part: p, quiet: true } }); } },
  touch(sim, t, ball, h) {
    const p = h.part, b = ball.b; if (!p.b) return; sim.phys.removeBody(p.b); p.b = null; p.at = sim.t; t.down++; sim.good(p.pay, p.x, p.y, 'peg', ball); let did = false;
    if (ball.mode === 'air') {
      if (p.kind === 'kick') along(b, h, KICK * Math.pow(ball.def.lift, 0.3)); else if (p.kind === 'slow') { const [x, y] = before(b, h); b.vx = x * 0.16; b.vy = y * 0.16; b.av *= 0.2; }
      else if (p.kind === 'split') { did = !!sim.split(ball); if (!did) along(b, h, KICK * 0.7); }      // there are two already: then it is a lesser kick
      else along(b, h, h.speed > 200 && shot(sim, ball) ? -h.speed * THROUGH : h.speed * 0.45 + 50);      // a ball that was flipped and is on its way goes through with hardly a bend, so a good shot rakes a line of them; one that falls hops off, as off any pin
    }
    sim.emit('peg', p.x, p.y, { id: t.id, what: p.kind, n: t.down, of: t.pegs.length, split: did });
    if (t.down === t.pegs.length && !t.all) { t.all = true; sim.good(t.bonus, p.x, p.y, 'pegs', ball); sim.emit('pegs-down', p.x, p.y, { id: t.id, name: t.name }); unlock(sim, t.opens); }
  },
  blocked(sim, t, x, y, r) { for (const p of t.pegs) if (p.b && Math.hypot(x - p.x, y - p.y) < r + p.r) return true; return false; },
  draw(X, t, time) {
    const now = t.T.t; for (const p of t.pegs) { const { x, y } = p, u = p.b ? 0 : clamp((now - p.at) / 0.22, 0, 1), k = p.r * (1 - u); X.u = true; X.pip(x, y, p.r + 4, INK.dark, 0, p.b ? 0.85 : 0.5); X.u = false; if (u >= 1) continue; const l = u ? 0 : 1, yy = y + u * 5;
      if (p.kind === 'kick') { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + 0.3, c = Math.cos(a) * k * 1.22, s = Math.sin(a) * k * 1.22; X.band(x - c, yy - s, x + c, yy + s, k * 0.5, INK.hot, l); } X.pip(x, yy, k * 0.86, INK.hot, l); X.pip(x, yy, k * 0.4, INK.lamp, l); }      // a burr
      else if (p.kind === 'slow') { X.pip(x, yy, k, INK.slime, l); X.pip(x - k * 0.5, yy + k * 0.95, k * 0.34, INK.slime, l); X.pip(x + k * 0.35, yy + k * (1.1 + 0.12 * Math.sin(time * 2 + x)), k * 0.42, INK.slime, l); X.pip(x - k * 0.3, yy - k * 0.35, k * 0.28, 0xe2f5b0, l); }      // a blob that runs
      else if (p.kind === 'split') { X.pip(x - k * 0.62, yy, k * 0.74, INK.violet, l); X.pip(x + k * 0.62, yy, k * 0.74, 0xb79ae6, l); X.band(x, yy - k * 0.7, x, yy + k * 0.7, 3.5, INK.dark, l); }      // two halves
      else if (p.kind === 'pearl') { const a = time * 2.4 + p.i; X.pip(x, yy, k * 1.25, 0x5fb4d8, l, 0.9); X.pip(x, yy, k * 0.95, INK.pearl, l); X.pip(x + Math.cos(a) * k * 0.5, yy + Math.sin(a) * k * 0.5, k * 0.28, 0xffffff, l); }
      else { X.pip(x, yy, k, INK.blue, l); X.pip(x, yy - k * 0.12, k * 0.5, 0xa9c4f0, l); } }
  },
};

/* ------------------------------------------------------------ gunk */
const WAY = 26, REST = 0.5;      // so long may a poo lie about on a clump
const gunk = {
  /** a, b: the two sides of the gap it stops up, thick: how deep. Or at, r: a round clump, hole: how much is left free in the middle for what is in there. pay: a blob. bonus, opens, name: when the way is open */
  make(sim, d) {
    const t = { id: d.id, name: d.name || 'Unblocked!', pay: d.pay ?? 10, bonus: d.bonus ?? 300, opens: d.opens, done: false, hit: -9, T: sim, d }, R = sim.rnd, l = [];
    if (d.a) { const [ax, ay] = d.a, len = Math.hypot(d.b[0] - ax, d.b[1] - ay), c = (d.b[0] - ax) / len, s = (d.b[1] - ay) / len, T = d.thick || 80, k = Math.max(2, Math.round(len / 25)), sp = len / k, rows = Math.max(1, Math.round(T / 21)), f = [0, 1, 2, 3].map(() => R() * TAU); t.len = len; t.c = c; t.s = s; t.thick = T;
      for (let j = 0; j < rows; j++) { const v = (j - (rows - 1) / 2) * 21, odd = j & 1; for (let i = 0; i < k + odd; i++) { const u = clamp((i + (odd ? 0 : 0.5)) * sp + (R() - 0.5) * 7, 0, len), w = v + (R() - 0.5) * 7, q = v < 0 ? 0 : 2, edge = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(u / len * 5 + f[q]) * Math.cos(u / len * 3 + f[q + 1])); if (j !== (rows >> 1) && Math.abs(v) > T / 2 * edge + 4) continue; l.push([ax + c * u - s * w, ay + s * u + c * w, 13.5 + 4 * R(), u < sp * 0.6 || u > len - sp * 0.6]); } }
    } else { const [cx, cy] = d.at, H = d.hole || 0, O = d.r || 70, f = R() * TAU, g = R() * TAU; for (let q = H ? H + 14 : 0, j = 0; q < O + 4; q += 22, j++) { const n = q ? Math.max(3, Math.round(TAU * q / 25)) : 1, a0 = R() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; if (j && q > O * (0.78 + 0.22 * Math.sin(a * 2 + f) * Math.cos(a + g))) continue; const e = q + (R() - 0.5) * 6, x = cx + Math.cos(a) * e, y = cy + Math.sin(a) * e; l.push([x, y, 13.5 + 4 * R(), !j]); } } }
    for (let i = l.length; i--;) { const [x, y] = l[i]; if (x < XL - 6 || x > XR + 6) l.splice(i, 1); }
    t.blobs = l.map(([x, y, r, root]) => ({ x, y, r, root, tone: 0.82 + 0.36 * R(), b: null })); for (const q of t.blobs) q.b = sim.phys.addBody({ shape: 'circle', r: q.r, x: q.x, y: q.y, type: 'static', friction: 0.5, restitution: 0.12, cat: CAT.KNOB, user: { toy: t, kind: 'toy', part: q, quiet: true } });
    t.n = t.left = l.length; t.box = spread(l, 24); return t;
  },
  reset(sim, t) { if (t.done) unlock(sim, t.opens, true); },      // what is off stays off
  touch(sim, t, ball, h) {
    const q = h.part, b = ball.b; if (!q.b || t.done) return; const g = ball.gunk || (ball.gunk = { x: 1e9, y: 0, from: 0, last: -9, hit: -9 });
    if (sim.t - g.last > 0.7 || Math.hypot(b.x - g.x, b.y - g.y) > 26) { g.x = b.x; g.y = b.y; g.from = sim.t; } g.last = sim.t;      // since when it has been about here
    if (h.began && h.speed > 90 && sim.t - g.hit > 0.1 && sim.t - g.from <= REST) { g.hit = sim.t; const n = clamp(Math.round(h.speed / 130), 1, 6), got = gunk.knock(sim, t, h.x, h.y, n); const meant = h.ny > 0.3 || shot(sim, ball); if (meant) sim.good(t.pay * got, h.x, h.y, 'gunk', ball); else sim.add(t.pay * got, h.x, h.y, 'gunk'); gunk.open(sim, t, ball, h.x, h.y); if (ball.mode === 'air') along(b, h, 110 + h.speed * 0.3); return; }
    if (sim.t - g.from > REST && ball.mode === 'air') { g.from = sim.t; const got = gunk.knock(sim, t, h.x, h.y, 2, true); sim.add(t.pay * got, h.x, h.y, 'gunk'); const side = b.x < 420 ? 1 : -1; b.vx = side * 270 + h.nx * 100; b.vy = h.ny > 0.5 ? 200 : -640 * Math.pow(ball.def.lift, 0.3); b.av = side * 6; sim.emit('gunk-burp', h.x, h.y, { id: t.id, vx: b.vx, vy: b.vy }); gunk.open(sim, t, ball, h.x, h.y); }      // it does not like being lain on
  },
  /** the n blobs nearest to (x, y) come off, and whatever then hangs on nothing. -> how many */
  knock(sim, t, x, y, n, soft) {
    const on = t.blobs.filter((q) => q.b).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)), off = on.slice(0, n), stay = on.slice(n), held = stay.filter((q) => q.root), seen = new Set(held); for (let i = 0; i < held.length; i++) for (const q of stay) if (!seen.has(q) && Math.hypot(q.x - held[i].x, q.y - held[i].y) < q.r + held[i].r + 9) { seen.add(q); held.push(q); }
    for (const q of stay) if (!seen.has(q)) off.push(q); gunk.off(sim, t, off); t.hit = sim.t; if (off.length) sim.emit('gunk', x, y, { id: t.id, n: off.length, left: t.left, of: t.n, soft: !!soft, blobs: off.map((q) => [q.x, q.y, q.r, q.tone]) }); return off.length;
  },
  off(sim, t, l) { for (const q of l) if (q.b) { sim.phys.removeBody(q.b); q.b = null; t.left--; } },
  /** Can an ordinary poo get through now? (The two big ones knock off what is left at the sides.) Then the rest goes too: what is left of a clump once the way is open would only be crumbs to trip over. */
  open(sim, t, ball, x, y) {
    if (t.done || t.left > t.n * 0.12 && !gunk.way(sim, t)) return; t.done = true; const rest = t.blobs.filter((q) => q.b), blobs = rest.map((q) => [q.x, q.y, q.r, q.tone]); gunk.off(sim, t, rest); const c = [(t.box[0] + t.box[2]) / 2, (t.box[1] + t.box[3]) / 2]; sim.good(t.bonus, ...c, 'unblocked', ball); sim.emit('unblocked', ...c, { id: t.id, name: t.name, blobs }); unlock(sim, t.opens);
  },
  /** a walk over small squares from one side of the clump to the other (or from outside to the middle), for a ball of radius WAY */
  way(sim, t) {
    const S = 9, d = t.d, on = t.blobs.filter((q) => q.b), gap = !!d.a, R = gap ? Math.min(WAY, t.len / 2 - 8) : WAY, O = (d.r || 70) + R + 14, [cx, cy] = gap ? d.a : d.at, H = Math.max(20, (d.hole || 0) * 0.6), W = gap ? Math.floor((t.len - 2 * R) / S) + 1 : Math.ceil(2 * O / S), N = gap ? Math.ceil((t.thick + 2 * R + 30) / S) : W, seen = new Uint8Array(W * N), q = [];
    const at = (i, j) => { if (gap) { const u = R + i * S, v = (j - (N - 1) / 2) * S; return [cx + t.c * u - t.s * v, cy + t.s * u + t.c * v]; } return [cx - O + i * S, cy - O + j * S]; }, far = (x, y) => Math.hypot(x - cx, y - cy);
    const go = (i, j) => { if (i < 0 || j < 0 || i >= W || j >= N || seen[j * W + i]) return; seen[j * W + i] = 1; const [x, y] = at(i, j); for (const o of on) if (Math.hypot(o.x - x, o.y - y) < o.r + R) return; if (!gap) { if (x < XL + R * 0.7 || x > XR - R * 0.7) return; for (const w of sim.L.walls) if (w.kind !== 'side' && near(x, y, w.p) < w.t / 2 + R * 0.7) return; } q.push([i, j]); };
    for (let i = 0; i < W; i++) { go(i, 0); if (!gap) { go(i, N - 1); go(0, i); go(W - 1, i); } } for (let k = 0; k < q.length; k++) { const [i, j] = q[k]; if (gap ? j === N - 1 : far(...at(i, j)) < H) return true; go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); } return false;
  },
  blocked(sim, t, x, y, r) { if (t.done) return false; for (const q of t.blobs) if (q.b && Math.hypot(x - q.x, y - q.y) < r + q.r) return true; return false; },
  draw(X, t, time) {
    if (t.done) return; const w = clamp(1 - (t.T.t - t.hit) / 0.5, 0, 1); let i = 0; for (const q of t.blobs) { i++; if (!q.b) continue; const s = w * 3 * Math.sin(time * 38 + i * 1.7); X.pip(q.x + s, q.y + s * 0.6, q.r + 2.5, shade(INK.gunk, q.tone), 1); if (i % 3 === 0) X.pip(q.x + s - q.r * 0.3, q.y - q.r * 0.34, q.r * 0.3, 0xa9c47e, 1); }
  },
};

/* ------------------------------------------------------------ shells */
const shell = {
  /** at, r: a ring of n tiles (arc: [from, to] in turns, 0 = right, 0.25 = down), or zone: a box of them. Put the plate, the cup or the mouth in the middle yourself. gone: so many are missing, others each game. back: true: whole again for each poo */
  make(sim, d) {
    const t = { id: d.id, name: d.name || 'Shell off!', pay: d.pay ?? 30, bonus: d.bonus ?? 200, opens: d.opens, back: !!d.back, done: false, w: d.w || 20, T: sim, left: 0 }, l = [], W = d.size || 44;
    if (d.zone) { const [x0, y0, x1, y1] = d.zone, side = (ax, ay, bx, by) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / W)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; l.push([lerp(ax, bx, u), lerp(ay, by, u), Math.atan2(by - ay, bx - ax), L / n]); } }; side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0); }
    else { const [cx, cy] = d.at, r = d.r || 72, [f, g] = d.arc || [0, 1], full = g - f >= 1, n = d.n || Math.max(3, Math.round(TAU * (g - f) * r / W)), a0 = full ? sim.rnd() : 0, len = 2 * r * Math.tan(Math.PI * (g - f) / n); for (let i = 0; i < n; i++) { const a = (f + (g - f) * (i + 0.5 + a0) / n) * TAU; l.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + Math.PI / 2, len]); } }
    for (let i = l.length; i--;) { const [x, y] = l[i]; if (x < XL + 8 || x > XR - 8 || sim.L.walls.some((w) => w.kind !== 'side' && near(x, y, w.p) < w.t / 2 + 6) || sim.L.pins.some((p) => Math.hypot(x - p[0], y - p[1]) < p[2] + 8)) l.splice(i, 1); }      // where a wall is already, no tile
    for (let i = 0; i < (d.gone || 0) && l.length > 2; i++) l.splice(Math.floor(sim.rnd() * l.length), 1);
    t.bricks = l.map(([x, y, a, len]) => { const c = Math.cos(a) * (len / 2 - 2), s = Math.sin(a) * (len / 2 - 2); return { x, y, a, len, p: [x - c, y - s], q: [x + c, y + s], b: null }; }); t.box = spread(l, 40); shell.up(sim, t); return t;
  },
  up(sim, t) { for (const q of t.bricks) if (!q.b) q.b = sim.phys.addBody({ shape: 'box', w: q.len - 3, h: t.w, x: q.x, y: q.y, a: q.a, type: 'static', friction: 0.1, restitution: 0.35, cat: CAT.KNOB, user: { toy: t, kind: 'toy', part: q, quiet: true } }); t.left = t.bricks.length; t.done = false; },
  reset(sim, t) { if (t.back) shell.up(sim, t); else if (t.done) unlock(sim, t.opens, true); },
  touch(sim, t, ball, h) {
    const q = h.part, b = ball.b; if (!q.b) return; sim.phys.removeBody(q.b); q.b = null; t.left--; sim.good(t.pay, q.x, q.y, 'tile', ball); if (ball.mode === 'air') along(b, h, 150 + h.speed * 0.35);      // it costs the ball the way in: one hit, one tile
    sim.emit('tile', q.x, q.y, { id: t.id, left: t.left, of: t.bricks.length, a: q.a }); if (!t.left) { t.done = true; sim.good(t.bonus, h.x, h.y, 'shell', ball); sim.emit('shell-off', h.x, h.y, { id: t.id, name: t.name }); unlock(sim, t.opens); }
  },
  blocked(sim, t, x, y, r) { for (const q of t.bricks) if (q.b && segD(x, y, q.p, q.q) < r + t.w / 2) return true; return false; },
  draw(X, t) { const c = t.w * 0.5; for (const q of t.bricks) if (q.b) { const k = (q.len / 2 - c - 1) / (q.len / 2 - 2), ax = lerp(q.x, q.p[0], k), ay = lerp(q.y, q.p[1], k), bx = lerp(q.x, q.q[0], k), by = lerp(q.y, q.q[1], k); X.band(ax, ay, bx, by, t.w + 5, INK.dark, 0, 0.9); X.band(ax, ay, bx, by, t.w, INK.tile, 1); X.band(lerp(q.x, ax, 0.6) - 1, lerp(q.y, ay, 0.6) - 3, lerp(q.x, bx, 0.6) - 1, lerp(q.y, by, 0.6) - 3, 5, 0xc9efe0, 1); } },
};

/* ------------------------------------------------------------ knobs: the plain use of scatter, for a level that wants something solid to stand somewhere else each game */
const knobs = {
  make(sim, d) { const r = d.r || 18, l = scatter(sim, { zone: d.zone, n: d.n || 3, r, table: d.table }), t = { r, l, box: l.length ? spread(l, r + 4) : [0, 0, 0, 0] }; t.solid = () => l.map(([x, y]) => [x - r, y - r, x + r, y + r]); for (const [x, y] of l) sim.phys.addBody({ shape: 'circle', r, x, y, type: 'static', friction: 0.1, restitution: 0.55, cat: CAT.KNOB, user: { toy: t, kind: 'toy' } }); return t; },
  touch(sim, t, ball, h) { const b = ball.b; if (!h.began) { if (Math.abs(b.vx) + Math.abs(b.vy) < 30) b.vx += (b.x >= h.body.x ? 1 : -1) * 8; return; } b.vx += (sim.rnd() - 0.5) * 60; },      // nothing sits on a knob
  blocked(sim, t, x, y, r) { return t.l.some((q) => Math.hypot(x - q[0], y - q[1]) < r + t.r); },
  draw(X, t) { for (const [x, y] of t.l) { X.pip(x, y, t.r + 3, INK.dark, 0, 0.9); X.pip(x, y, t.r, 0xaab4bf, 1); X.pip(x, y - 2, t.r * 0.5, 0xe6ecf2, 1); } },
};

export const KINDS = { pegs, gunk, shell, knobs };

/* ------------------------------------------------------------ what the game does about it */
const COLOR = { plain: INK.blue, kick: INK.hot, slow: INK.slime, split: INK.violet, pearl: INK.pearl };
/** lumps of gunk let go: one drop for each, heavy, and a run down the wall for the big ones */
const shed = (w, blobs, v = 150) => { const X = w.fxs; blobs.forEach(([x, y, r, tone], i) => { const c = shade(INK.gunk, tone); X.part(DROP[i & 1], x, y, (Math.random() - 0.5) * v * 2, -v * Math.random(), 0.9, r / 11, r / 20, c, 1200, 0.2); if (i % 3 === 0) { X.mark(0, x, y, r * 1.3, r * 1.1, Math.random() * 3, c); w.muck.run(x, y, 4, 30 + 60 * Math.random(), 60, c); } }); };
export const HEAR = {
  peg(w, e) {
    const X = w.fxs, { x, y } = e, c = COLOR[e.what]; X.burst(PUFF, x, y, 2, 110, 0.35, 0.25, 0.6, 0xffffff, 0, 3, 0.45);
    if (e.what === 'kick') { w.emit('spring', x, y); X.burst(['star'], x, y, 5, 340, 0.5, 0.35, 0.1, 0, 500, 1); X.shake = Math.max(X.shake, 2); } else if (e.what === 'slow') { w.emit('bounce', x, y, { speed: 200, material: 'soap' }); X.burst(DROP, x, y, 7, 190, 0.6, 0.8, 0.25, c, 900, 0.4); X.mark(0, x, y, 20, 17, 0, c); }
    else if (e.what === 'pearl') { w.emit('food', x, y); X.burst(['star'], x, y, 8, 300, 0.7, 0.4, 0.1, 0, 500, 1); } else if (e.what === 'split' && e.split) { w.emit('plop', x, y, { toilet: 'potty', points: 0, bounces: 0 }); X.text(x, y - 70, 'Split!', 'trick', 1.1); X.burst(DROP, x, y, 9, 300, 0.6, 0.8, 0.25, c, 900, 0.4); } else w.emit('bounce', x, y, { speed: 320, material: 'wood' });
  },
  'pegs-down'(w, e) { w.emit('sweep', e.x, e.y); w.fxs.text(e.x, e.y - 80, e.name, 'trick', 1.3); w.fxs.burst(['star'], e.x, e.y, 12, 420, 0.8, 0.42, 0.1, 0, 500, 1); if (e.id) w.lights.run(e.id, { how: 'fill', times: 2 }); },
  gunk(w, e) { w.emit('splat', e.x, e.y, { size: e.soft ? 0.5 : 0.6 + 0.06 * e.n }); shed(w, e.blobs); if (e.n > 4) w.fxs.shake = Math.max(w.fxs.shake, 2); },
  'gunk-burp'(w, e) { w.emit('spring', e.x, e.y); w.fxs.burst(PUFF, e.x, e.y, 5, 200, 0.5, 0.35, 0.9, 0xd7c9a0, 0, 3, 0.6); w.fxs.text(e.x, e.y - 50, 'Burp', 'small', 0.8); },
  unblocked(w, e) { shed(w, e.blobs, 260); w.emit('crumble', e.x, e.y); w.emit('sweep', e.x, e.y); w.fxs.shake = Math.max(w.fxs.shake, 4); w.fxs.text(e.x, e.y - 70, e.name, 'trick', 1.5); w.fxs.burst(['star'], e.x, e.y, 12, 420, 0.8, 0.42, 0.1, 0, 500, 1); if (e.id) w.lights.run(e.id, { how: 'fill', times: 2 }); },
  tile(w, e) { const X = w.fxs; w.emit('crumble', e.x, e.y); X.burst(DROP, e.x, e.y, 6, 260, 0.6, 0.7, 0.3, INK.tile, 1100, 0.3); X.burst(PUFF, e.x, e.y, 2, 120, 0.4, 0.3, 0.7, 0xffffff, 0, 3, 0.5); },
  'shell-off'(w, e) { w.emit('sweep', e.x, e.y); w.fxs.text(e.x, e.y - 80, e.name, 'trick', 1.3); w.fxs.burst(['star'], e.x, e.y, 12, 420, 0.8, 0.42, 0.1, 0, 500, 1); if (e.id) w.lights.run(e.id, { how: 'fill', times: 2 }); },
};
