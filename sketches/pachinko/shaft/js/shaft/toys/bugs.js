// The animals that live down here (CONTRACT.md 7.7). They help: a bug never costs anything, does the same thing every time, and shows beforehand what that is.
//   beetle   a dung beetle. Walks a path; takes the ball it meets, rolls it to the LAST point of the path and tosses it from there to where the level says
//   spider   hangs from a point; comes down when a ball is under it, carries it up and throws it, always from the same point to the same place
//   fly      one or more round a loop; a ball that hits one bounces, pays, and the fly is off for a while. All of them away at once: a bonus
//   pill     a pill bug. Walks a path; hit, it curls up and is a rubber ball: it throws the ball off its ledge
// How to write each in a level: dev/r8-bugs.md. None of them has a body in the physics: they push a ball's speed and never its place, so they cannot press one into a wall.
import { DT, G, DAMP, FALL } from '../sim.js';
import { CX, topOf } from '../layout.js';
import { INK, clamp, lerp, shade } from '../ink.js';

const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mine = (t) => t.has && t.has.mode === 'held' && t.has.by === t;
const C = { shell: 0x9b6fe0, shell2: 0xc3a4f4, head: 0x3a2350, leg: 0x2c1a3c, eye: 0xfff8e6, black: 0x1c1018, spider: 0xf0813a, sock: 0xffe2a8, fly: 0xa9d84e, wing: 0xdff3f7, eyes: 0xa8382c, pill: 0x6f95d8, pill2: 0xa9c6f2 };

/* ------------------------------------------------------------ throwing: the same sums as Sim.step, so that it lands where it is said to */
/** From (x, y) to (X, Y), over a top `high` above the higher of the two: how fast must it leave? -> [vx, vy] */
export function aim(x, y, X, Y, high) {
  const k = 1 / (1 + DT * DAMP), up = Math.max(4, y - Math.min(y, Y) + high), rise = (v) => { let s = 0; for (let i = 0; i < 600 && v < 0; i++) { v = (v + G * DT) * k; if (v < 0) s -= v * DT; } return s; };
  let a = 0, b = 1580; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (rise(-m) < up) a = m; else b = m; }
  const vy = -(a + b) / 2; let v = vy, h = y, f = 1, s = 0; for (let i = 0; i < 900 && (v < 0 || h < Y); i++) { v = (v + G * DT) * k; h += v * DT; f *= k; s += f * DT; if (v > FALL) v += (FALL - v) * Math.min(1, 8 * DT); } return [(X - x) / (s || 1), vy];
}
/** The line a throw flies, as points about `gap` apart: for the marks on the table */
function arc(x, y, [vx, vy], to, gap = 34, max = 12) { const k = 1 / (1 + DT * DAMP), o = []; let d = 0; for (let i = 0; i < 900 && o.length < max; i++) { vx *= k; vy = (vy + G * DT) * k; if (vy > FALL) vy += (FALL - vy) * Math.min(1, 8 * DT); x += vx * DT; y += vy * DT; if ((d += Math.hypot(vx, vy) * DT) > gap) { d = 0; o.push([x, y]); } if (to && vy > 0 && y > to[1] - 30) break; } return o; }
/** what the level says about the throw: to: [x, y] (the table's own numbers) and high, or toss: [vx, vy] */
const goal = (d) => { if (!d.to && !d.toss) throw new Error(`bugs: a ${d.kind} wants to: [x, y] or toss: [vx, vy]`); return d.to ? [d.to[0], d.to[1] + topOf(d.table)] : null; };
const throwFrom = (t, x, y) => (t.goal ? aim(x, y, t.goal[0], t.goal[1], t.high ?? 70) : [...t.toss]);
/** pushes a ball off (x, y): out along the line between them at no less than v. Its speed only. */
function shove(b, x, y, v, up = 0) { let nx = b.x - x, ny = b.y - y - up * 20; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const n = b.vx * nx + b.vy * ny; if (n < v) { b.vx += nx * (v - n); b.vy += ny * (v - n); } }

/* ------------------------------------------------------------ paths: a line along a wall, and which side of it is up */
const SIDES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** path: the line of the wall itself (its middle, as in wall([...])), or a line just off it, on the side the bug stands on. -> where a thing h above the surface is, at s along it */
function track(sim, d) {
  const p = d.path; if (!p || p.length < 2) throw new Error(`bugs: a ${d.kind} wants a path of two points or more`); const seg = [], at = [0]; let len = 0, big = 0;
  for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], l = Math.hypot(dx, dy); seg.push([dx / l, dy / l, l]); at.push(len += l); if (l > seg[big][2]) big = i - 1; }
  const [tx, ty] = seg[big], m = [(p[big][0] + p[big + 1][0]) / 2, (p[big][1] + p[big + 1][1]) / 2]; let near = null, dist = 46;
  for (const w of sim.L.walls) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), f = [a[0] + dx * u, a[1] + dy * u], e = Math.hypot(m[0] - f[0], m[1] - f[1]) - w.t / 2; if (e < dist) { dist = e; near = { f, t: w.t }; } }
  const way = d.side ? SIDES[d.side] : near && dist + near.t / 2 > 2.5 ? [m[0] - near.f[0], m[1] - near.f[1]] : Math.abs(ty) > 0.8 ? [CX - m[0], 0] : [0, -1], hand = way[0] * ty - way[1] * tx >= 0 ? 1 : -1, n = seg.map(([x, y]) => [y * hand, -x * hand]);      // hand: 1 when up is on the left of the way it goes
  const off = near ? near.t / 2 - ((m[0] - near.f[0]) * n[big][0] + (m[1] - near.f[1]) * n[big][1]) : 0;
  const bend = p.map((_, i) => { const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], k = 1 / Math.max(0.45, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) * k, (a[1] + b[1]) * k]; });
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return { len, hand, box: [Math.min(...xs) - 90, Math.min(...ys) - 90, Math.max(...xs) + 90, Math.max(...ys) + 90],
    at(s, h, o = {}) {
      let i = 1; while (i < p.length - 1 && s > at[i]) i++; const u = (s - at[i - 1]) / seg[i - 1][2], a = bend[i - 1], b = bend[i], e = h + off; o.x = lerp(p[i - 1][0] + a[0] * e, p[i][0] + b[0] * e, u); o.y = lerp(p[i - 1][1] + a[1] * e, p[i][1] + b[1] * e, u);
      let g = n[i - 1]; const r = 26, l = s - at[i - 1], q = at[i] - s, j = l < r && i > 1 ? i - 2 : q < r && i < p.length - 1 ? i : -1; if (j >= 0) { const k = 0.5 - 0.5 * (l < r ? l : q) / r, v = n[j]; let x = lerp(g[0], v[0], k), y = lerp(g[1], v[1], k); const m = Math.hypot(x, y) || 1; g = [x / m, y / m]; }
      o.nx = g[0]; o.ny = g[1]; o.tx = -g[1] * hand; o.ty = g[0] * hand; return o;
    },
    /** how far along is (x, y), and how high over the surface? */
    find(x, y) { let best = { s: 0, h: 999 }, e = 1e9; for (let i = 1; i < p.length; i++) { const [cx, cy, l] = seg[i - 1], u = clamp((x - p[i - 1][0]) * cx + (y - p[i - 1][1]) * cy, 0, l), f = Math.hypot(x - p[i - 1][0] - cx * u, y - p[i - 1][1] - cy * u); if (f < e) { e = f; best = { s: at[i - 1] + u, h: (x - p[i - 1][0]) * n[i - 1][0] + (y - p[i - 1][1]) * n[i - 1][1] - off, out: f }; } } return best; } };
}
/** to and fro along a track, with a little stop at each end */
function walk(t, v, dt) { if (t.stop > 0) { t.stop -= dt; if (t.stop <= 0) t.dir = t.s > t.tr.len / 2 ? -1 : 1; return; } t.s += t.dir * v * dt; t.legs += v * dt; if (t.s < 0 || t.s > t.tr.len) { t.s = clamp(t.s, 0, t.tr.len); t.stop = 0.4; } }
/** where it will be in `dt` seconds if nothing happens (stops left out) */
const ahead = (t, v, dt) => { const l = t.tr.len, u = (((t.dir > 0 ? t.s : 2 * l - t.s) + v * dt) % (2 * l)); return u > l ? 2 * l - u : u; };
const P = {}, Q = {};      // filled again and again: nothing is made in a step

export const KINDS = {
  /* path, to or toss, high; speed 70 (walking), roll 230 (with a ball), times 3 (a poo), pay 50, size 1, side */
  beetle: {
    make(sim, d) {
      const t = { speed: 70, roll: 230, times: 3, pay: 50, size: 1, ...d, tr: track(sim, d), goal: goal(d), has: null, last: null, mode: 'walk', dir: 1, stop: 0, legs: 0, u: 0, cool: 0, n: 0, t: 0, bs: 0, glad: 0, look: 0 }; t.s = t.tr.len * (0.15 + 0.5 * sim.rnd()); t.box = t.tr.box;
      t.tr.at(t.tr.len, 24, P); t.from = [P.x, P.y]; t.marks = arc(P.x, P.y, throwFrom(t, P.x, P.y), t.goal); return t;
    },
    reset(sim, t) { t.has = null; t.mode = 'walk'; t.cool = 0; t.n = 0; t.last = null; },
    step(sim, t, dt) {
      t.t += dt; t.cool = Math.max(0, t.cool - dt); t.glad = Math.max(0, t.glad - dt); if (t.has && !mine(t)) { t.has = null; t.mode = 'walk'; t.cool = 1; } const L = t.tr.len;
      if (t.mode === 'walk') { if (t.n >= t.times && !t.glad) { t.mode = 'nap'; t.tr.at(t.s, 20, P); sim.emit('bugnap', P.x, P.y); return; } if (t.look) { t.dir = t.look; t.stop = 0; walk(t, t.speed * 2.3, dt); t.look = 0; } else walk(t, t.speed, dt); return; }
      if (t.mode === 'nap') return; const q = t.has, r = q.r, heavy = r > 33; t.u += dt;
      if (t.mode === 'roll') {
        const v = Math.max(t.roll * (heavy ? 0.5 + 0.38 * Math.sin(t.u * 10) : 1), (L - t.bs0) / 3.4), was = t.bs; if (t.u > 0.14) t.bs = Math.min(L, t.bs + v * dt); const k = ease(t.u / 0.2); t.tr.at(t.bs, r, P); q.b.x = lerp(t.x0, P.x, k); q.b.y = lerp(t.y0, P.y, k); q.b.a += (t.bs - was) / r * t.tr.hand;
        const want = t.bs - r * 0.8 - 17 * t.size; t.s += clamp(want - t.s, -420 * dt, 420 * dt); t.legs += v * dt * 1.4; if (t.bs >= L && t.u > 0.2) { t.mode = 'wind'; t.u = 0; } return;
      }
      if (t.mode === 'wind') {      // it leans back, and heaves
        const k = Math.min(1, t.u / 0.34); t.tr.at(L - 11 * Math.sin(k * Math.PI), r, P); q.b.x = P.x; q.b.y = P.y; if (k < 1) return; t.tr.at(L, r + 2, P); q.b.x = P.x; q.b.y = P.y; const [vx, vy] = throwFrom(t, P.x, P.y);
        sim.release(q, vx, vy); q.b.av = 3; t.has = null; t.last = q; t.mode = 'walk'; t.stop = 0.7; t.glad = 0.7; t.cool = 1; t.n++; sim.emit('bugtoss', P.x, P.y, { who: 'beetle', vx, vy }); sim.good(t.pay, P.x, P.y, 'beetle', q);
      }
    },
    after(sim, t, ball) {
      if (t.mode === 'nap') return; const b = ball.b; t.tr.at(t.s, 15 * t.size, P); const e = Math.hypot(b.x - P.x, b.y - P.y); if (t.has) { if (e < ball.r + 17) shove(b, P.x, P.y, 150); return; } if (t.cool > 0) return;
      if (e < ball.r + 21 * t.size) { const f = t.tr.find(b.x, b.y); sim.seize(ball, t); t.has = ball; t.mode = 'roll'; t.u = 0; t.stop = 0; t.dir = 1; t.bs = t.bs0 = clamp(f.s, 0, t.tr.len); t.x0 = b.x; t.y0 = b.y; sim.emit('bugtake', P.x, P.y, { who: 'beetle', heavy: ball.r > 33 }); sim.good(t.pay, P.x, P.y, 'beetle', ball); return; }
      const f = t.tr.find(b.x, b.y); if (f.out < ball.r + 40 && f.h > 0 && Math.abs(f.s - t.s) < 200 && Math.abs(f.s - t.s) > 4) t.look = f.s > t.s ? 1 : -1;      // one lies on its ledge: it hurries there
    },
    blocked(sim, t, x, y, r, dt) { if (t.has || t.mode === 'nap' || t.cool > dt) return false; t.tr.at(ahead(t, t.speed, dt), 15, Q); return Math.hypot(x - Q.x, y - Q.y) < r + 20; },
    draw(X, t, time) { marks(X, t, time); drawBeetle(X, t, time); },
  },

  /* x, y: where its thread hangs from. to or toss, high; drop 260 (how far down it comes), hold 120 (how far down it throws from), sense 46 (half the width it watches), times 3, pay 50 */
  spider: {
    make(sim, d) {
      const t = { drop: 260, hold: 120, sense: 46, times: 3, pay: 50, ...d, goal: goal(d), has: null, last: null, mode: 'home', u: 0, cool: 0, n: 0, t: sim.rnd() * 6, ox: 0, want: 0, seen: 0, glad: 0, eye: 0 }; t.home = t.y + 36; t.low = t.y + t.drop; t.sy = t.home; t.box = [t.x - t.sense - 50, t.y, t.x + t.sense + 50, t.low + 80];
      t.from = [t.x, t.y + t.hold]; const v = throwFrom(t, ...t.from); t.way = Math.sign(v[0]) || 1; t.marks = arc(...t.from, v, t.goal); return t;
    },
    reset(sim, t) { t.has = null; t.mode = 'home'; t.cool = 0; t.n = 0; t.last = null; t.seen = 0; },
    step(sim, t, dt) {
      t.t += dt; t.cool = Math.max(0, t.cool - dt); t.glad = Math.max(0, t.glad - dt); if (t.has && !mine(t)) { t.has = null; t.mode = 'home'; t.cool = 1; }
      if (t.mode === 'home') { if (t.n >= t.times && !t.glad) { t.mode = 'nap'; sim.emit('bugnap', t.x, t.sy); return; } const go = t.seen > 0 ? t.want : t.home, v = t.seen > 0 ? 820 : 240; t.seen = Math.max(0, t.seen - dt); t.sy += clamp(go - t.sy, -v * dt, v * dt); t.ox *= 1 - 6 * dt; return; }
      if (t.mode === 'nap') { t.sy += clamp(t.home - 8 - t.sy, -200 * dt, 200 * dt); t.ox *= 1 - 6 * dt; return; }
      const q = t.has, r = q.r, heavy = r > 33, top = t.y + t.hold - r - 10; t.u += dt;
      if (t.mode === 'haul') { const k = ease(t.u / 0.16), v = Math.max((heavy ? 190 + 150 * Math.sin(t.u * 13) : 380), Math.abs(t.sy0 - top) / 1.1); t.sy += clamp(top - t.sy, -v * dt, v * dt); q.b.x = lerp(t.x0, t.x, k); q.b.y = lerp(t.y0, t.sy + r + 10, k); q.b.a += 2 * dt; if (k >= 1 && Math.abs(t.sy - top) < 0.5) { t.mode = 'swing'; t.u = 0; } return; }
      const k = Math.min(1, t.u / 0.5); t.ox = -t.way * 24 * Math.sin(k * Math.PI); t.sy = top; q.b.x = t.x + t.ox; q.b.y = t.y + t.hold - 5 * Math.sin(k * Math.PI); if (k < 1) return;      // back, and away with it
      q.b.x = t.x; q.b.y = t.y + t.hold; const [vx, vy] = throwFrom(t, q.b.x, q.b.y); sim.release(q, vx, vy); q.b.av = t.way * 3; t.has = null; t.last = q; t.mode = 'home'; t.cool = 1; t.glad = 0.7; t.n++; t.ox = t.way * 8; sim.emit('bugtoss', q.b.x, q.b.y, { who: 'spider', vx, vy }); sim.good(t.pay, q.b.x, q.b.y, 'spider', q);
    },
    after(sim, t, ball) {
      if (t.mode === 'nap') return; const b = ball.b, e = Math.hypot(b.x - t.x - t.ox, b.y - t.sy); if (t.has) { if (e < ball.r + 17) shove(b, t.x + t.ox, t.sy, 150); return; } if (t.cool > 0 || Math.abs(b.x - t.x) > t.sense + ball.r * 0.5 || b.y < t.y + ball.r + 4 || b.y > t.low + ball.r + 24) return;
      if (e < ball.r + 24) { sim.seize(ball, t); t.has = ball; t.mode = 'haul'; t.u = 0; t.x0 = b.x; t.y0 = b.y; t.sy0 = t.sy; t.seen = 0; sim.emit('bugtake', b.x, b.y, { who: 'spider', heavy: ball.r > 33 }); sim.good(t.pay, b.x, b.y + ball.r + 76, 'spider', ball); return; }
      t.seen = 0.3; t.want = clamp(b.y - ball.r - 6, t.home, t.low);
    },
    blocked(sim, t, x, y, r, dt) { return !t.has && t.mode !== 'nap' && t.cool <= dt && Math.abs(x - t.x) < t.sense && Math.hypot(x - t.x, y - clamp(y, t.home, t.low)) < r + 8; },
    draw(X, t, time) { marks(X, t, time); drawSpider(X, t, time); },
  },

  /* at: [x, y] and rx 90, ry 40, eight (a figure of eight), or path: a closed line. n 1, gap 0.13 (how far one is behind the next, in laps: together they can be had in one go; 1 / n spreads them out), sec 6 (a lap; minus: the other way), away 6, push 330, pay 50, all 250 */
  fly: {
    make(sim, d) {
      const t = { n: 1, gap: 0.13, sec: 6, rx: 90, ry: 40, away: 6, push: 330, pay: 50, all: 250, ...d, t: 0, ph: sim.rnd() }; t.flies = Array.from({ length: t.n }, (_, i) => ({ i, gone: 0, x: 0, y: 0, dx: 1, hx: 0, hy: 0 }));
      if (t.path) { const p = t.path, at = [0]; let l = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; at.push(l += Math.hypot(b[0] - a[0], b[1] - a[1])); } t.cum = at; t.box = [Math.min(...p.map((q) => q[0])) - 40, Math.min(...p.map((q) => q[1])) - 40, Math.max(...p.map((q) => q[0])) + 40, Math.max(...p.map((q) => q[1])) + 40]; }
      else { if (!t.at) throw new Error('bugs: a fly wants at: [x, y] or a path'); t.box = [t.at[0] - t.rx - 40, t.at[1] - t.ry - 44, t.at[0] + t.rx + 40, t.at[1] + t.ry + 44]; } for (const f of t.flies) this.put(t, f, 0); return t;
    },
    put(t, f, dt, o = f) {
      let u = (t.ph + (t.t + dt) / t.sec + f.i * t.gap) % 1; if (u < 0) u++; const was = o.x; if (t.path) { const c = t.cum, p = t.path, s = u * c.at(-1); let i = 1; while (i < c.length - 1 && s > c[i]) i++; const k = (s - c[i - 1]) / (c[i] - c[i - 1] || 1), a = p[i - 1], b = p[i % p.length]; o.x = lerp(a[0], b[0], k); o.y = lerp(a[1], b[1], k); }
      else { const a = u * 6.28318; o.x = t.at[0] + Math.cos(a) * t.rx; o.y = t.at[1] + (t.eight ? Math.sin(a * 2) : Math.sin(a)) * t.ry; } o.y += Math.sin((t.t + dt) * 7 + f.i * 2) * 4; if (o === f && Math.abs(o.x - was) > 0.02) f.dx = o.x > was ? 1 : -1; return o;
    },
    reset(sim, t) { for (const f of t.flies) f.gone = 0; },
    step(sim, t, dt) { t.t += dt; for (const f of t.flies) { if (f.gone > 0) f.gone -= dt; this.put(t, f, 0); } },
    after(sim, t, ball) {
      const b = ball.b; for (const f of t.flies) if (f.gone <= 0 && Math.hypot(b.x - f.x, b.y - f.y) < ball.r + 15 && Math.hypot(b.vx, b.vy) > 80) {      // one that only lies there it flies round
        shove(b, f.x, f.y, t.push * Math.sqrt(ball.def.lift), 0.3); f.gone = t.away; f.hx = f.x; f.hy = f.y; sim.emit('bughit', f.x, f.y, { who: 'fly' }); sim.good(t.pay, f.x, f.y, 'fly', ball); if (t.n > 1 && t.flies.every((o) => o.gone > 0)) { sim.emit('bugswarm', f.x, f.y, { n: t.n }); sim.good(t.all, f.x, f.y - 30, 'flies', ball); } return;
      }
    },
    blocked(sim, t, x, y, r, dt) { for (const f of t.flies) if (f.gone <= dt) { this.put(t, f, dt, Q); if (Math.hypot(x - Q.x, y - Q.y) < r + 14) return true; } return false; },
    draw(X, t, time) { for (const f of t.flies) drawFly(X, t, f, time); },
  },

  /* path; speed 46, push 460, pay 50, times 4, side */
  pill: {
    make(sim, d) { const t = { speed: 46, push: 460, pay: 50, times: 4, ...d, tr: track(sim, d), dir: 1, stop: 0, legs: 0, ball: 0, cool: 0, n: 0, t: 0, lit: 0 }; t.s = t.tr.len * sim.rnd(); t.box = t.tr.box; return t; },
    reset(sim, t) { t.ball = 0; t.cool = 0; t.n = 0; },
    step(sim, t, dt) { t.t += dt; t.cool = Math.max(0, t.cool - dt); t.lit = Math.max(0, t.lit - dt * 2.4); if (t.ball > 0) { if (t.n < t.times) t.ball -= dt; } else walk(t, t.speed, dt); },
    after(sim, t, ball) {
      if (t.n >= t.times || t.cool > 0) return; const b = ball.b; t.tr.at(t.s, 15, P); if (Math.hypot(b.x - P.x, b.y - P.y) > ball.r + 19) return;
      let nx = P.nx + (b.x - P.x) / (ball.r + 19) * 0.45, ny = P.ny + (b.y - P.y) / (ball.r + 19) * 0.45; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const v = t.push * Math.sqrt(ball.def.lift), n = b.vx * nx + b.vy * ny; if (n < v) { b.vx += nx * (v - n); b.vy += ny * (v - n); }
      t.ball = 2; t.cool = 0.25; t.n++; t.lit = 1; sim.emit('bughit', P.x, P.y, { who: 'pill' }); sim.good(t.pay, P.x, P.y, 'pill', ball);
    },
    blocked(sim, t, x, y, r, dt) { if (t.n >= t.times) return false; t.tr.at(t.ball > dt ? t.s : ahead(t, t.speed, dt), 15, Q); return Math.hypot(x - Q.x, y - Q.y) < r + 18; },
    draw(X, t, time) { drawPill(X, t, time); },
  },
};

/* ------------------------------------------------------------ for the eye. Of one layer all rolls lie under all balls, and the poo under both */
/** A worn track of crumbs where it will throw. While it has a ball they light up one after another */
function marks(X, t, time) {
  const nap = t.mode === 'nap', on = !!t.has, c = t.kind === 'spider' ? C.sock : C.shell2, n = t.marks.length; X.u = true;
  for (let i = 0; i < n - 1; i++) { const [x, y] = t.marks[i], k = on ? 0.5 + 0.5 * Math.sin(time * 14 - i * 0.9) : 0, r = lerp(7.5, 4.5, i / n); X.pip(x, y, r + 3, INK.dark, 0, nap ? 0.2 : 0.5); X.pip(x, y, r + 2 * k, k > 0.5 ? 0xfffbe0 : c, 0, nap ? 0.25 : on ? 1 : 0.7); }
  if (n > 1) { const [x, y] = t.marks[n - 1], [u, v] = t.marks[n - 2], a = Math.atan2(y - v, x - u); for (const [w, k] of [[14, INK.dark], [8, c]]) for (const s of [-1, 1]) X.band(x, y, x - Math.cos(a + s * 0.65) * 20, y - Math.sin(a + s * 0.65) * 20, w, k, 0, nap ? 0.25 : 0.9); } X.u = false;
}
/** a thing at (x, y) turned so that (1, 0) is the way it faces and (0, 1) is up from what it stands on */
function pen(X, x, y, fx, fy, ux, uy, k = 1) { const at = (a, b) => [x + (fx * a + ux * b) * k, y + (fy * a + uy * b) * k]; return { at, band(a, b, c, d, w, col, l = 1, al = 1) { const p = at(a, b), q = at(c, d); X.band(p[0], p[1], q[0], q[1], w * k, col, l, al); }, pip(a, b, r, col, l = 1, al = 1) { const p = at(a, b); X.pip(p[0], p[1], r * k, col, l, al); } }; }
const eye = (g, a, b, r, la, lb, shut) => { if (shut) { g.band(a - r * 0.8, b, a + r * 0.8, b - 1, 3.4, C.eye, 3); return; } g.pip(a, b, r, C.eye); g.pip(a + la, b + lb, r * 0.55, C.black); };
function zzz(X, x, y, time) { for (let i = 0; i < 2; i++) { const u = (time * 0.5 + i * 0.5) % 1, a = x + 10 + u * 14, b = y - 10 - u * 34, s = 4 + 4 * u, al = Math.sin(u * 3.14); for (const [p, q, v, w] of [[-s, -s, s, -s], [s, -s, -s, s], [-s, s, s, s]]) X.band(a + p, b + q, a + v, b + w, 3.2, 0xfffaf0, 3, al); } }
const S = {};
function drawBeetle(X, t, time) {
  const K = t.size * 1.2, roll = !!t.has, nap = t.mode === 'nap', o = t.tr.at(t.s, 0, S), d = roll ? -1 : t.dir, wob = roll ? Math.sin(time * 17) * 0.07 : 0, tilt = roll ? -0.55 + wob + (t.mode === 'wind' ? -0.3 * Math.sin(Math.min(1, t.u / 0.34) * 3.14) : 0) : t.glad ? 0.35 * Math.sin(time * 22) : 0, hop = t.glad ? 8 * Math.abs(Math.sin(time * 11)) : nap ? -3 : 0;      // with a ball it does what dung beetles do: head down, walking backwards, its hind legs on the ball
  const c = Math.cos(tilt), s = Math.sin(tilt), fx = o.tx * d, fy = o.ty * d, g = pen(X, o.x + o.nx * (17 * K + hop), o.y + o.ny * (17 * K + hop), fx * c + o.nx * s, fy * c + o.ny * s, o.nx * c - fx * s, o.ny * c - fy * s, K), a = t.legs * 0.16;
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 12, w = nap ? 0 : Math.sin(a + i * 2.1) * 6; if (roll && i === 0) { g.band(-12, -2, -30, 2 + w * 0.7, 6, C.leg, 2); g.band(-12, 8, -28, 17 - w * 0.7, 6, C.leg, 2); continue; } g.band(x, -2, x + w + (i - 1) * 4, -16 + Math.max(0, Math.cos(a + i * 2.1)) * 4, 6.5, C.leg); }
  g.band(-12, 0, 13, 0, 26, C.leg); g.band(-11, 3, 7, 4, 27, t.glad ? C.shell2 : C.shell); g.band(-12, 10, 3, 11, 7, C.shell2); g.band(8, -3, 5, 15, 3.5, C.head);      // the shell, its shine and the line across it
  g.pip(19, 0, 11, C.head); g.band(23, 6, 29, 15, 4, C.leg); g.band(20, 8, 21, 18, 4, C.leg); g.pip(30, 16, 4, C.shell2); g.pip(21, 19, 4, C.shell2); eye(g, 21, 4, 6.5, 2, roll ? -1.5 : 0.5, nap); g.pip(-9, 1, 3.2, C.head); g.pip(-1, 5, 3.2, C.head);
  if (nap) zzz(X, o.x + o.nx * 30, o.y + o.ny * 30 - 6, time);
}
function drawSpider(X, t, time) {
  const nap = t.mode === 'nap', has = t.has, bob = has || t.seen ? 0 : Math.sin(time * 2 + t.x) * 4, x = t.x + t.ox * 0.7, y = t.sy + bob, r = has ? has.r : 0;
  if (!has && !nap) { X.u = true; const n = 5; for (let i = 1; i <= n; i++) { const v = lerp(t.home + 30, t.low + 20, i / n); if (v > y + 26) X.pip(t.x, v, i === n ? 6 : 3.5, i === n ? C.sock : 0xffffff, 0, i === n ? 0.7 : 0.4); } X.u = false; }      // how far down it comes
  X.band(t.x, t.y, x, y - 12, 3.4, 0xfff6e6, 1, 0.9); X.pip(t.x, t.y + 3, 7, C.leg, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {      // four legs a side: folded up, reaching down, or round a ball
    const w = nap ? 0 : Math.sin(time * (t.seen || has ? 16 : 3) + i * 1.5 + s) * 2, root = [x + s * 9, y + (i - 1.5) * 4]; let kx, ky, ex, ey;
    if (has && i > 1) { const a = i === 2 ? 0.1 : 0.75; kx = x + s * (r * 0.75 + 15); ky = y - 2 + i * 2; ex = has.b.x + s * Math.cos(a) * (r + 1); ey = has.b.y + Math.sin(a) * r + w; } else if (t.seen > 0 && i > 1) { kx = x + s * 24; ky = y + 4 + i * 3; ex = x + s * (28 - i * 4); ey = y + 30 + i * 3 + w; } else { const u = [-0.95, -0.45, 0.1, 0.6][i]; kx = x + s * 23; ky = y - 12 + i * 5 + w * 0.5; ex = x + s * (30 - Math.abs(i - 1.5) * 3); ey = y + 16 * u + 12 + w; }
    const l = has && i > 1 ? 2 : 1; X.band(root[0], root[1], kx, ky, 5.5, C.leg, 1); X.band(kx, ky, ex, ey, 5.5, C.leg, l); X.pip(ex, ey, 4.6, C.sock, l);
  }
  const g = pen(X, x, y, 1, 0, 0, 1, 1.15), la = clamp((has ? t.way * 2 : Math.sin(time * 0.9) * 1.6), -2, 2), lb = has || t.seen ? 2 : 0.5; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.4; g.pip(Math.cos(a) * 14, Math.sin(a) * 13, 5.5, shade(C.spider, 0.8)); }
  g.pip(0, 0, 17, C.spider); g.pip(-3, -8, 6, shade(C.spider, 1.25)); eye(g, -7, 1, 6.8, la, lb, nap); eye(g, 7, 1, 6.8, la, lb, nap); g.band(-4, 11, 4, 11, 3, C.leg, 3); if (nap) zzz(X, x + 12, y - 10, time);
}
function drawFly(X, t, f, time) {
  let x = f.x, y = f.y, al = 1, spin = 0; if (f.gone > 0) { const u = t.away - f.gone; if (u < 0.7) { x = f.hx + Math.sin(u * 16) * 26 + u * 60 * f.dx; y = f.hy - u * 170; al = 1 - u / 0.7; spin = u * 20; } else if (f.gone < 0.5) al = 1 - f.gone / 0.5; else return; }
  const d = f.dx, c = Math.cos(spin), s = Math.sin(spin), g = pen(X, x, y, d * c, s, d * -s, c, 1.12), w = Math.sin(time * 55 + f.i * 2);      // up is minus here: wings go up
  X.u = true; g.pip(0, 0, 21, INK.dark, 1, 0.22 * al); X.u = false; g.band(-2, -7, -13, -21 - 5 * w, 14, C.wing, 1, 0.9 * al); g.band(2, -7, 6, -23 + 5 * w, 14, C.wing, 1, 0.9 * al); for (const a of [-5, 2]) g.band(a, 8, a - 3, 15, 3.4, C.black, 1, al);
  g.pip(-10, 3, 8.5, shade(C.fly, 0.72), 1, al); g.pip(-2, 1, 11, C.fly, 1, al); g.pip(10, -1, 8.5, shade(C.fly, 0.8), 1, al); g.pip(12, -5, 6.2, C.eyes, 1, al); g.pip(14, -6.5, 2.2, 0xffffff, 1, al);
}
function drawPill(X, t, time) {
  const o = t.tr.at(t.s, 0, S), d = t.dir, flat = t.n >= t.times, k = 1 + 0.18 * t.lit * Math.sin(time * 40), a = t.legs * 0.3;
  if (t.ball > 0) { const g = pen(X, o.x + o.nx * 18, o.y + o.ny * 18, o.tx * d, o.ty * d, o.nx, o.ny, k), hot = t.lit > 0.25; g.pip(0, 0, 20, C.leg); g.pip(0, 0, 17.5, hot ? 0xe8f2ff : C.pill); for (const [x, h] of [[-8, 12], [0, 15], [8, 12]]) g.band(x, -h, x * 1.25, h, 3.4, C.leg, 2); g.pip(-6, 9, 4, hot ? 0xffffff : C.pill2, 3); if (flat) zzz(X, o.x + o.nx * 34, o.y + o.ny * 34 - 4, time); return; }
  const g = pen(X, o.x + o.nx * 12.5, o.y + o.ny * 12.5, o.tx * d, o.ty * d, o.nx, o.ny, 1.25); for (let i = 0; i < 5; i++) { const x = -14 + i * 7; g.band(x, -2, x + Math.sin(a + i * 1.7) * 4, -10, 4, C.leg); }
  g.band(-15, -1, 16, -1, 14, C.leg); for (let i = 0; i < 5; i++) { const x = -16 + i * 7.5, h = [1, 4, 5, 4, 1][i]; g.pip(x, h, 10.5, i & 1 ? C.pill2 : C.pill); } g.pip(20, 0, 8.5, shade(C.pill, 0.7)); g.band(23, 5, 32, 12, 3.6, C.leg); g.band(20, 6, 24, 16, 3.6, C.leg); eye(g, 22, 2, 5, 1.6, 0, false);
}

/* ------------------------------------------------------------ what the game does about them */
const NAMES = { beetle: 'Rolling!', spider: 'Got you!' };
export const HEAR = {
  bugtake(w, e) { w.fxs.text(e.x, e.y - 100, e.heavy ? 'Oof!' : NAMES[e.who], 'trick', 1); w.emit('plop', e.x, e.y, { toilet: 'potty', points: 0, bounces: 0 }); w.fxs.burst(['puff.0', 'puff.1'], e.x, e.y, 3, 120, 0.4, 0.3, 0.7, 0xffffff, 0, 3, 0.5); },
  bugtoss(w, e) { w.emit('spring', e.x, e.y); const l = Math.hypot(e.vx, e.vy) || 1; for (let i = 0; i < 7; i++) { const v = 120 + Math.random() * 260, s = (Math.random() - 0.5) * 0.6; w.fxs.part(i % 2 ? 'puff.1' : 'drop.0', e.x, e.y, (e.vx - e.vy * s) / l * v, (e.vy + e.vx * s) / l * v, 0.45, 0.45, 0.2, i % 2 ? 0xffffff : 0x6d4526, 500, 0.8, i % 2 ? 0.5 : 1); } if (w.lights) w.lights.near(e.x, e.y); },
  bughit(w, e) { w.emit(e.who === 'pill' ? 'spring' : 'bounce', e.x, e.y, { speed: 420, material: 'soap' }); w.fxs.burst(['star'], e.x, e.y, 4, 260, 0.5, 0.32, 0.1, 0, 500, 1); },
  bugswarm(w, e) { w.fxs.text(e.x, e.y - 84, 'Buzz off!', 'big', 1.4); w.fxs.burst(['star'], e.x, e.y, 12, 380, 0.7, 0.42, 0.1, 0, 500, 1); w.emit('sweep', e.x, e.y); if (w.lights) w.lights.near(e.x, e.y, { how: 'flash', times: 3 }); },
  bugnap(w, e) { w.fxs.text(e.x, e.y - 50, 'Worn out', 'small', 1); },
};
