// Soft things: points joined by sticks, moved by Verlet steps with a fixed number of passes. (./index.js says what a kind is; CONTRACT.md 7.6.) They feel the balls and nothing else, never each other
// or a wall, so no strand can wind itself round a pin. A ball is pushed by changing its speed, never its place. No luck but where the hairs grow (sim.rnd in make), no clock: each goes by its own state.
//   hair    a clog: fast, a ball tears hairs out and each one costs it speed; slow, it hangs in them a moment and sinks out. Enough gone: the way is open for the rest of the game
//   tramp   a band between two posts: throws a ball up, highest from the pale piece in the middle; near an end, low and out over that end
//   rope    a weight on a chain: a bumper that swings away when it is hit; knocked far enough it rings its bell
//   jelly   takes the speed out of a ball and gives it back softly; hit again while it still wobbles, it pays, more each time
import { G, CAT } from '../sim.js';
import { INK, clamp, lerp, shade } from '../ink.js';

const PASSES = 3;
/** the radius a soft thing feels: a cube counts as a circle */
const rad = (q) => q.r;
/** the balls this toy may touch now: on its table, in the air, and not being let through by the simulator's second shake */
const mine = (sim, o, f) => { for (const q of sim.balls) if (q.table === o.table && !(q.ghost > 0)) f(q); };
/** what a toy remembers of a ball while it is at it. There are never more than two */
const noteOf = (o, q) => { for (const n of o.notes) if (n.q === q) return n; return null; };

/* ---- a string of points. fixed: how many at the head stay put (1), and whether the last does too */
const cord = (pts, slack = 1) => { const c = { n: pts.length, x: [], y: [], ox: [], oy: [], l: [], w: [] }; pts.forEach(([x, y], i) => { c.x.push(x); c.y.push(y); c.ox.push(x); c.oy.push(y); c.w.push(1); if (i) c.l.push(Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]) * slack); }); return c; };
/** k: the step now against the step before (the pace can change in the middle of a game); drag: how much of the speed is lost in a second */
function move(c, dt, k, g, drag) { const f = k * Math.max(0, 1 - drag * dt), gg = g * dt * dt; for (let i = 0; i < c.n; i++) { if (!c.w[i]) { c.ox[i] = c.x[i]; c.oy[i] = c.y[i]; continue; } const x = c.x[i], y = c.y[i]; c.x[i] += clamp((x - c.ox[i]) * f, -16, 16); c.y[i] += clamp((y - c.oy[i]) * f, -16, 16) + gg; c.ox[i] = x; c.oy[i] = y; } }
function hold(c, stiff = 1, n = PASSES) { for (let p = 0; p < n; p++) for (let i = 1; i < c.n; i++) { const a = i - 1, w = c.w[a] + c.w[i]; if (!w) continue; const dx = c.x[i] - c.x[a], dy = c.y[i] - c.y[a], d = Math.hypot(dx, dy) || 1e-6, m = (d - c.l[a]) / d / w * stiff; c.x[a] += dx * m * c.w[a]; c.y[a] += dy * m * c.w[a]; c.x[i] -= dx * m * c.w[i]; c.y[i] -= dy * m * c.w[i]; } }
/** out of the ball's way, k of the way at once: a point that has been overtaken slips out behind, so nothing stays wrapped round a ball */
function aside(c, x, y, r, k) { for (let i = 0; i < c.n; i++) if (c.w[i]) { const dx = c.x[i] - x, dy = c.y[i] - y, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue; const d = Math.sqrt(d2) || 1e-6, m = (r - d) / d * k; c.x[i] += dx * m; c.y[i] += dy * m; } }
const step = (o, dt) => { const k = o.dt ? dt / o.dt : 1; o.dt = dt; return k; };

/* ------------------------------------------------------------------------------------------------ into something soft and out again.
   The ball's speed against the surface is a given function of how deep it is: in, from `vin` to nothing at depth `deep`; out, from nothing to `vout` at the surface. So the same arrival is the same throw, whatever
   the step is, and nothing can blow up. n: { q, vin, deep, vout, out, t }; d: how deep now. -> the speed away from the surface it should have */
function press(n, d, dt) {
  n.t += dt; if (!n.out && (d >= n.deep * 0.97 || n.t > 0.5)) { n.out = true; n.top = Math.max(d, 4); }
  return n.out ? n.vout * Math.max(0.3, Math.sqrt(Math.max(0, 1 - (d / n.top) ** 2))) : -n.vin * Math.max(0.15, Math.sqrt(Math.max(0, 1 - (d / n.deep) ** 2)));
}

/* ================================================================================================ hair */
const HAIRS = [0x2e2630, 0x4b3f52, 0x8a8494, 0xd8cfae];      // black, dark, grey and one fair strand: brown is the poo and nothing else
const hair = {
  make(sim, d) {
    const { a, b } = d, wide = Math.hypot(b[0] - a[0], b[1] - a[1]), len = d.len || 90, n = d.n || clamp(Math.round(wide / 12), 8, 14), cross = !!d.cross, S = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5 + (sim.rnd() - 0.5) * 0.7) / n, v = sim.rnd(), l = len * (0.78 + 0.3 * sim.rnd()), p = [], k = cross ? 6 : 5;
      if (cross) { const y0 = len * u, y1 = clamp(y0 + (v - 0.5) * len * 0.7, 0, len); for (let j = 0; j <= k; j++) { const t = j / k; p.push([lerp(a[0], b[0], t), lerp(a[1] + y0, b[1] + y1, t)]); } }
      else for (let j = 0; j <= k; j++) p.push([lerp(a[0], b[0], u) + (v - 0.5) * 30 * j / k, lerp(a[1], b[1], u) + l * j / k]);
      const c = cord(p, cross ? 1.1 : 1); c.w[0] = 0; if (cross) c.w[c.n - 1] = 0; S.push({ c, root: cross ? [p[0], p[k]] : [p[0]], col: HAIRS[Math.floor(sim.rnd() * HAIRS.length)], thick: 10 + 3 * sim.rnd(), off: false, t: 0, curl: (sim.rnd() - 0.5) * 2 });
    }
    const m = 40, o = { ...d, S, n, len, cross, left: n, need: d.need || Math.ceil(n * 0.7), toll: d.toll ?? 140, tough: d.tough ?? 300, sink: d.sink || 95, mat: d.mat ?? 22, pay: d.pay ?? 25, bonus: d.bonus ?? 500, open: false, notes: [], t: 0, glow: 0 };
    o.box = [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + len * 1.1 + m]; o.cx = (a[0] + b[0]) / 2; o.cy = (a[1] + b[1]) / 2 + len / 2; return o;
  },
  reset(sim, o) { o.notes.length = 0; },      // what is out stays out: clearing is work that lasts
  step(sim, o, dt) {
    const k = step(o, dt); o.t += dt; if (o.glow > 0) o.glow -= dt; for (const s of o.S) { if (s.off && (s.t += dt) > 1) continue; move(s.c, dt, k, G * 0.8, s.off ? 1 : 5); if (!s.off && !o.cross) { const c = s.c, f = Math.sin(o.t * 1.3 + s.curl * 3) * 9 * dt * dt * 60; for (let j = 2; j < c.n; j++) c.x[j] += f * (j / c.n) * 0.1; } }
    if (!o.open) mine(sim, o, (q) => hair.ball(sim, o, q, dt));
    for (const s of o.S) if (!(s.off && s.t > 1)) hold(s.c);
    for (let i = o.notes.length; i--;) { const n = o.notes[i]; n.away += dt; n.since += dt; if (n.torn && (n.since > 0.14 || n.away > 0.05 || o.open)) hair.settle(sim, o, n); if (n.away > 0.25 || !sim.balls.includes(n.q)) o.notes.splice(i, 1); }
    if (!o.open && o.n - o.left >= o.need) { o.open = true; o.glow = 1; for (const s of o.S) if (!s.off) { s.off = true; s.t = 0; s.c.w[0] = s.c.w[s.c.n - 1] = 1; } for (const n of o.notes) if (n.torn) hair.settle(sim, o, n); o.left = 0; if (sim.poo) sim.good(o.bonus, o.cx, o.cy, 'hair', o.last || undefined); sim.emit('hairopen', o.cx, o.cy, { id: o.id, name: o.name }); o.last = null; }
  },
  ball(sim, o, q, dt) {
    const b = q.b, r = rad(q); if (b.x + r < o.box[0] || b.x - r > o.box[2] || b.y + r < o.box[1] || b.y - r > o.box[3]) return;
    const reach = (r + o.mat) ** 2, hit = []; for (const s of o.S) if (!s.off) { const c = s.c; let best = 1e9; for (let j = 0; j < c.n; j++) { const e = (c.x[j] - b.x) ** 2 + (c.y[j] - b.y) ** 2; if (e < best) best = e; } if (best < reach) { s.near = best; hit.push(s); } aside(c, b.x, b.y, r + 3, 0.5); }
    if (!hit.length) return; let n = noteOf(o, q); if (!n) { n = { q, held: 0, since: 0, torn: 0, away: 0, worn: false, shakes: q.nudges || 0, next: 1.1 }; o.notes.push(n); } n.away = 0;
    const v = Math.hypot(b.vx, b.vy), nearest = () => hit.reduce((a, s) => (!s.off && (!a || s.near < a.near) ? s : a), null);
    if ((q.nudges || 0) > n.shakes) { n.shakes = q.nudges; for (let i = 0; i < 3; i++) { const s = nearest(); if (s) hair.tear(sim, o, q, s, n); } }      // the simulator's own shake tears hair
    if (v > o.tough) { hair.tear(sim, o, q, nearest(), n); const w = Math.max(o.tough * 0.6, v - o.toll * Math.sqrt(q.def.lift)) / v; b.vx *= w; b.vy *= w; return; }
    // slow: it hangs there, and sinks. Two hairs that hold are as good as all of them
    const g = Math.min(1, hit.length / 2), f = Math.min(1, 8 * g * dt); b.vy -= G * dt * g; b.vx -= b.vx * f; b.vy += (o.sink - b.vy) * f; n.held += dt;
    if (n.held > n.next || n.held > 0.5 && !n.worn) { if (n.worn) n.next = n.held + 0.15; n.worn = true; hair.tear(sim, o, q, nearest(), null); }      // its own weight pulls one out, and after a second all that hold it
  },
  tear(sim, o, q, s, n) {
    if (!s || s.off) return; const c = s.c; s.off = true; s.t = 0; o.left--; o.last = q; if (o.cross) c.w[s.curl > 0 ? 0 : c.n - 1] = 1; c.w[0] = 1; c.w[c.n - 1] = 1;
    for (let j = 0; j < c.n; j++) { c.ox[j] = c.x[j] - q.b.vx * o.dt * 0.5; c.oy[j] = c.y[j] - q.b.vy * o.dt * 0.5; } if (n) { n.torn++; n.since = 0; } else sim.add(5, q.b.x, q.b.y, 'hair'); sim.emit('hairrip', q.b.x, q.b.y, { left: Math.max(0, o.need - (o.n - o.left)), col: s.col, slow: !n });
  },
  /** one tug, one good thing, however many came out with it */
  settle(sim, o, n) { const k = n.torn; n.torn = 0; if (!sim.poo) return; sim.good(o.pay * k, n.q.b.x, n.q.b.y, 'hair', n.q); sim.emit('hairtug', n.q.b.x, n.q.b.y, { n: k, left: Math.max(0, o.need - (o.n - o.left)) }); },
  blocked(sim, o, x, y, r) { if (o.open) return false; for (const s of o.S) if (!s.off) for (let j = 1; j < s.c.n; j++) if ((s.c.x[j] - x) ** 2 + (s.c.y[j] - y) ** 2 < r * r) return true; return false; },
  draw(X, o) {
    const { a, b } = o; if (!o.cross) X.band(a[0], a[1], b[0], b[1], 11, INK.dark, 1); for (const s of o.S) for (const [x, y] of s.root) X.pip(x, y, s.off ? 4.5 : 7, shade(s.col, 0.75), 1);      // the stubs stay for good
   
    for (const s of o.S) { if (s.off && s.t > 1) continue; const c = s.c, al = s.off ? clamp(2 - 2 * s.t, 0, 1) : 1, l = s.off ? 3 : 1; for (let j = 1; j < c.n; j++) X.band(c.x[j - 1], c.y[j - 1], c.x[j], c.y[j], s.thick * (o.cross ? 1 : 1.15 - 0.09 * j), s.col, l, al); }
  },
};

/* ================================================================================================ trampoline */
const tramp = {
  make(sim, d) {
    const a = d.a, b = d.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, N = clamp(Math.round(L / 20), 7, 14), p = []; for (let i = 0; i <= N; i++) p.push([lerp(a[0], b[0], i / N), lerp(a[1], b[1], i / N)]);
    const o = { ...d, L, tx, ty, nx: ty, ny: -tx, c: cord(p, 0.97), v: d.v || 1150, low: d.low || 520, saves: d.saves || 0, pay: d.pay ?? 50, push: d.push ?? 230, lean: d.lean || 0, used: 0, slack: 0, lit: 0, notes: [], row: 0, rowT: 9, box: [Math.min(a[0], b[0]) - 30, Math.min(a[1], b[1]) - 60, Math.max(a[0], b[0]) + 30, Math.max(a[1], b[1]) + 110] };
    if (o.ny > 0) { o.nx = -o.nx; o.ny = -o.ny; } o.c.w[0] = o.c.w[N] = 0; o.posts = [a, b].map(([x, y]) => sim.phys.addBody({ shape: 'circle', r: 11, x, y, type: 'static', friction: 0.1, restitution: 0.4, cat: CAT.KNOB, user: { toy: o, kind: 'toy', part: 'post' } })); return o;
  },
  reset(sim, o) { o.notes.length = 0; o.row = 0; o.rowT = 9; o.used = 0; if (o.slack) { o.slack = 0; const c = o.c, n = c.n - 1; c.w[n] = 0; for (let i = 0; i <= n; i++) { c.x[i] = c.ox[i] = lerp(o.a[0], o.b[0], i / n); c.y[i] = c.oy[i] = lerp(o.a[1], o.b[1], i / n); } } },
  step(sim, o, dt) {
    const k = step(o, dt), c = o.c; o.rowT += dt; if (o.lit > 0) o.lit -= dt * 2; if (o.slack) o.slack += dt; move(c, dt, k, o.slack ? G : 0, o.slack ? 3 : 2.5); for (let i = o.notes.length; i--;) if (!sim.balls.includes(o.notes[i].q)) o.notes.splice(i, 1);
    mine(sim, o, (q) => tramp.ball(sim, o, q, dt));
    hold(c, o.slack ? 1 : 0.8);
    for (const n of o.notes) if (n.on) { const { x, y } = n.q.b, r = rad(n.q) + 5; for (let i = 1; i < c.n - 1; i++) { const u = (c.x[i] - x) * o.tx + (c.y[i] - y) * o.ty; if (Math.abs(u) >= r) continue; const h = (c.x[i] - x) * o.nx + (c.y[i] - y) * o.ny, w = -Math.sqrt(r * r - u * u); if (h > w) { c.x[i] += o.nx * (w - h); c.y[i] += o.ny * (w - h); } } }
  },
  ball(sim, o, q, dt) {
    const b = q.b, r = rad(q), dx = b.x - o.a[0], dy = b.y - o.a[1], u = dx * o.tx + dy * o.ty, h = dx * o.nx + dy * o.ny, d = r - h; let n = noteOf(o, q); const vn = b.vx * o.nx + b.vy * o.ny, vt = b.vx * o.tx + b.vy * o.ty;
    if (!n) {
      if (u < -r || u > o.L + r || d < 0 || h < -r) return; if (o.slack || h < 0 || vn >= 0 || u < 0 || u > o.L) { aside(o.c, b.x, b.y, r + 4, 0.6); return; }      // from below it lifts the band and goes through: the way is only closed from above
      const vin = Math.max(-vn, 220), hit = clamp((-vn - 120) / 560, 0, 1), deep = Math.max(d + 8, 20 + 44 * hit), e = 2 * u / o.L - 1, mid = clamp((1 - Math.abs(e)) * 1.28, 0, 1); if (o.rowT > 2.6) o.row = 0; o.row++; o.rowT = 0; o.used++;
      n = { q, on: true, t: 0, out: false, vin, deep, e, mid, vt, hit, vout: (o.low + (o.v - o.low) * hit) * (0.5 + 0.5 * mid) * Math.pow(q.def.lift, 0.16), good: mid > 0.97 && hit > 0.35 }; o.notes.push(n); sim.emit('trampin', b.x, b.y + r, { hit });
    }
    if (n.t > 0.9 || u < -8 || u > o.L + 8) { o.notes.splice(o.notes.indexOf(n), 1); return; }      // something is in its way, or it slid off an end: let it go
    let to = press(n, d, dt), side = vt * (1 - 4 * dt);
    if (n.out && d <= 2) {      // off it goes
      o.rowT = 0; to = n.vout; const s = n.e < 0 ? -1 : 1; side = n.vt * (0.5 - 0.25 * n.mid) + s * (1 - n.mid) * o.push + o.lean; if (o.row > 4) side += s * 240;      // five in a row: out it goes, so it never hops on one spot for ever
      o.notes.splice(o.notes.indexOf(n), 1); o.lit = 1; if (n.good && o.row < 4) sim.good(o.pay, b.x, b.y, 'tramp', q); sim.emit('trampout', b.x, b.y + r, { mid: n.mid, good: n.good, v: to, row: o.row, left: o.saves ? o.saves - o.used : -1 });
      if (o.saves && o.used >= o.saves) { o.slack = 0.001; o.c.w[o.c.n - 1] = 1; sim.emit('trampsnap', o.b[0], o.b[1]); }
    }
    b.vx = o.nx * to + o.tx * side; b.vy = o.ny * to + o.ty * side - G * dt;
  },
  /** nothing rests on a post: it rolls off on to the band */
  touch(sim, o, q, h) { if (h.part !== 'post' || o.slack || Math.hypot(q.b.vx, q.b.vy) > 90) return; const k = (h.body === o.posts[0] ? 1 : -1) * 2400 * o.dt; q.b.vx += o.tx * k; q.b.vy += o.ty * k; },
  /** for the dots. A line that comes up from under the band goes through it, as the ball will */
  blocked(sim, o, x, y, r, t) { const was = o.sT < t ? o.under : false; o.sT = t; if (o.slack) return false; const u = (x - o.a[0]) * o.tx + (y - o.a[1]) * o.ty, h = (x - o.a[0]) * o.nx + (y - o.a[1]) * o.ny; o.under = h < 0 || was && h < r; return Math.hypot(x - o.a[0], y - o.a[1]) < r + 11 || Math.hypot(x - o.b[0], y - o.b[1]) < r + 11 || u > 0 && u < o.L && h < r && !o.under; },
  draw(X, o) {
    const c = o.c, n = c.n - 1, on = o.lit > 0.3, [a, b] = [o.a, o.b]; for (const p of [a, b]) X.band(p[0], p[1] + 2, p[0], p[1] + 34, 15, INK.wood, 1);
    for (let i = 1; i <= n; i++) X.band(c.x[i - 1], c.y[i - 1], c.x[i], c.y[i], 15, INK.blue, 1); const lo = Math.round(n * 0.36), hi = n - lo; for (let i = lo + 1; i <= hi; i++) X.band(c.x[i - 1], c.y[i - 1] - 2, c.x[i], c.y[i] - 2, 9, on ? INK.lamp : INK.cream, 1);
    for (const p of [a, b]) { X.pip(p[0], p[1], 13, INK.dark, 1); X.pip(p[0], p[1], 9, INK.teal, 1); } if (o.saves) for (let i = 0; i < o.saves; i++) X.pip(a[0], a[1] + 16 + i * 13, 5, i < o.saves - o.used ? INK.lamp : INK.dark, 1);
  },
};

/* ================================================================================================ a weight on a rope */
const rope = {
  make(sim, d) {
    const len = d.len || 150, r = d.r || 26, n = clamp(Math.round(len / 22), 4, 9), p = []; for (let i = 0; i <= n; i++) p.push([d.x, d.y + len * i / n]); const c = cord(p); c.w[0] = 0; for (let i = 1; i < n; i++) c.w[i] = 1; c.w[n] = 0.12;
    const swing = d.swing || 1, bells = d.bell === 'both' ? [-1, 1] : d.bell === 'L' ? [-1] : d.bell === 'R' ? [1] : [], o = { ...d, len, r, c, swing, bells, pay: d.pay ?? 150, points: d.points ?? 10, look: d.look || 'plug', lit: 0, rung: 0, from: null, hot: 0, quiet: 0, notes: [] }, s = Math.sin(swing) * len, e = Math.cos(swing) * len;
    o.at = bells.map((k) => { const R = len + 2, A = swing + (r + 15) / len; return { k, x: d.x + k * Math.sin(A) * R, y: d.y + Math.cos(A) * R, lit: 0 }; }); for (const q of o.at) sim.phys.addBody({ shape: 'circle', r: 15, x: q.x, y: q.y, type: 'static', friction: 0.1, restitution: 0.5, cat: CAT.KNOB, user: { toy: o, kind: 'toy', part: 'bell' } });
    const m = r + (bells.length ? 40 : 8); o.box = [d.x - s - m, d.y - 12 + Math.min(0, e - m), d.x + s + m, d.y + len + r + 8]; return o;
  },
  reset(sim, o) { o.notes.length = 0; o.hot = 0; o.from = null; },
  step(sim, o, dt) {
    const k = step(o, dt), c = o.c, n = c.n - 1; if (o.lit > 0) o.lit -= dt * 2.4; if (o.hot > 0) o.hot -= dt; if (o.quiet > 0) o.quiet -= dt; for (const b of o.at) if (b.lit > 0) b.lit -= dt * 1.6; move(c, dt, k, G, 0.35);
    mine(sim, o, (q) => rope.ball(sim, o, q, dt)); hold(c); rope.tie(sim, o, dt);
  },
  /** the weight is never further than the rope is long, nor higher than it may swing */
  tie(sim, o, dt) {
    const c = o.c, n = c.n - 1, dx = c.x[n] - o.x, dy = c.y[n] - o.y, d = Math.hypot(dx, dy) || 1e-6, a = Math.atan2(dx, dy); if (d > o.len) { c.x[n] = o.x + dx / d * o.len; c.y[n] = o.y + dy / d * o.len; } if (Math.abs(a) <= o.swing) return;
    const s = Math.sign(a), vx = (c.x[n] - c.ox[n]) / dt, vy = (c.y[n] - c.oy[n]) / dt, A = o.swing * s, along = (vx * Math.cos(A) - vy * Math.sin(A)) * s; c.x[n] = o.x + Math.sin(A) * o.len; c.y[n] = o.y + Math.cos(A) * o.len; const back = along > 0 ? -along * 0.45 : along; c.ox[n] = c.x[n] - Math.cos(A) * s * back * dt; c.oy[n] = c.y[n] + Math.sin(A) * s * back * dt;
    const b = o.at.find((q) => q.k === s); if (along < 50) return; if (b && o.quiet <= 0) { o.quiet = 0.4; b.lit = 1; if (o.hot > 0 && sim.poo) { o.hot = 0; o.rung++; sim.good(o.pay, b.x, b.y, 'bell', o.from || undefined); sim.emit('ropebell', b.x, b.y, { n: o.rung, paid: true }); } else sim.emit('ropebell', b.x, b.y, { n: 0, paid: false }); }
  },
  ball(sim, o, q, dt) {
    const c = o.c, n = c.n - 1, b = q.b, r = rad(q); for (let i = 1; i < n; i++) { const dx = c.x[i] - b.x, dy = c.y[i] - b.y, d = Math.hypot(dx, dy) || 1e-6; if (d < r) { const m = (r - d) / d * 0.3; c.x[i] += dx * m; c.y[i] += dy * m; } }      // the rope itself only brushes past
    const dx = b.x - c.x[n], dy = b.y - c.y[n], d = Math.hypot(dx, dy) || 1e-6, over = r + o.r - d; if (over < 0) return; const nx = dx / d, ny = dy / d, wx = (c.x[n] - c.ox[n]) / dt, wy = (c.y[n] - c.oy[n]) / dt, rel = (b.vx - wx) * nx + (b.vy - wy) * ny, want = 60 + over * 10;
    if (rel >= want) return; const hard = -rel, m = Math.pow(q.def.lift, -1), out = Math.max(want, hard > 40 ? Math.max(hard * 0.72, 190 + o.r * 1.6) : 0), j = out - rel, kb = 1 / (1 + 0.45 * m), kw = 1 - kb;      // the lighter of the two gives way more; the weight is the heavier
    b.vx += nx * j * kb; b.vy += ny * j * kb; let px = -nx * j * kw, py = -ny * j * kw; const l = Math.hypot(wx + px, wy + py), top = 820; if (l > top) { px = (wx + px) * top / l - wx; py = (wy + py) * top / l - wy; } c.ox[n] -= px * dt; c.oy[n] -= py * dt;
    if (hard > 60) { o.hot = 1.6; o.from = q; if (o.lit <= 0.2) { sim.add(o.points, c.x[n], c.y[n], 'bumper'); sim.emit('ropehit', c.x[n], c.y[n], { speed: hard }); } o.lit = 1; }
  },
  blocked(sim, o, x, y, r) { const c = o.c, n = c.n - 1; if (Math.hypot(x - c.x[n], y - c.y[n]) < r + o.r) return true; for (const b of o.at) if (Math.hypot(x - b.x, y - b.y) < r + 15) return true; return false; },
  draw(X, o) {
    const c = o.c, n = c.n - 1, x = c.x[n], y = c.y[n], soap = o.look === 'soap', on = o.lit > 0.2, dx = x - c.x[n - 1], dy = y - c.y[n - 1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    for (const b of o.at) { const l = b.lit > 0.1, w = l ? Math.sin(b.lit * 40) * 5 * b.lit : 0; const k = l ? INK.lamp : INK.orange; X.pip(b.x + w * 2, b.y + 17, 6, INK.cream, 1); X.pip(b.x, b.y - 17, 5, INK.dark, 1); X.pip(b.x + w * 0.5, b.y - 4, 14, k, 1); X.band(b.x + w * 0.7 - 6, b.y + 3, b.x + w * 0.7 + 6, b.y + 3, 18, k, 1); X.band(b.x + w - 17, b.y + 11, b.x + w + 17, b.y + 11, 9, l ? 0xffffff : shade(k, 1.2), 1); }
    for (let i = 1; i <= n; i++) X.band(c.x[i - 1], c.y[i - 1], c.x[i], c.y[i], soap ? 9 : 6, soap ? INK.cream : 0x9aa8ad, 1); if (!soap) for (let i = 1; i < n; i++) X.pip(c.x[i], c.y[i], 6.5, 0xc9d3d6, 1); X.pip(o.x, o.y, 12, INK.dark, 1); X.pip(o.x, o.y, 8, INK.teal, 1);
    if (soap) { const k = o.r * 0.55; X.band(x - uy * k, y + ux * k, x + uy * k, y - ux * k, o.r * 1.7, on ? INK.lamp : 0xbfe39a, 1); X.band(x - uy * k * 0.7 - ux * 5, y + ux * k * 0.7 - uy * 5, x + uy * k * 0.5 - ux * 5, y - ux * k * 0.5 - uy * 5, 6, 0xf0fbe0, 1); }
    else { X.pip(x, y, o.r + 2, INK.dark, 1); X.pip(x, y, o.r, on ? INK.lamp : 0x6f7f9a, 1); X.pip(x - ux * 4, y - uy * 4, o.r * 0.62, on ? 0xffffff : 0x9fb0c8, 1); X.pip(x - ux * o.r * 0.7, y - uy * o.r * 0.7, 6, 0xc9d3d6, 1); }
  },
};

/* ================================================================================================ jelly */
const RING = 14;
const jelly = {
  make(sim, d) { const r = d.r || 46, P = []; for (let i = 0; i < RING; i++) { const a = i / RING * Math.PI * 2; P.push({ c: Math.cos(a), s: Math.sin(a), d: 0, v: 0 }); } return { ...d, r, P, pay: d.pay ?? 40, color: d.color || INK.slime, wob: 0, n: 0, sx: 0, sy: 0, ux: 0, uy: 0, lit: 0, notes: [], box: [d.x - r * 1.5, d.y - r * 1.5, d.x + r * 1.5, d.y + r * 1.5] }; },
  reset(sim, o) { o.notes.length = 0; o.n = 0; o.wob = 0; },
  step(sim, o, dt) {
    step(o, dt); if (o.lit > 0) o.lit -= dt * 2; if (o.wob > 0 && (o.wob -= dt) <= 0) o.n = 0; const P = o.P, f = Math.max(0, 1 - 3.2 * dt); o.ux = (o.ux - o.sx * 300 * dt) * f; o.uy = (o.uy - o.sy * 300 * dt) * f; o.sx += o.ux * dt; o.sy += o.uy * dt;      // the whole lump leans and comes back; its skin has springs of its own, tied to the ones beside them
    for (let i = 0; i < RING; i++) { const a = P[i], l = P[(i + RING - 1) % RING].d, r = P[(i + 1) % RING].d; a.v = (a.v + ((l + r) / 2 - a.d) * 900 * dt - a.d * 240 * dt) * Math.max(0, 1 - 3 * dt); } for (const a of P) a.d = clamp(a.d + a.v * dt, -o.r * 0.6, o.r * 0.4);
    for (let i = o.notes.length; i--;) if (!sim.balls.includes(o.notes[i].q)) o.notes.splice(i, 1); mine(sim, o, (q) => jelly.ball(sim, o, q, dt));
  },
  ball(sim, o, q, dt) {
    const b = q.b, r = rad(q), dx = b.x - o.x, dy = b.y - o.y, l = Math.hypot(dx, dy) || 1e-6, nx = dx / l, ny = dy / l, d = r + o.r - l; let n = noteOf(o, q); if (d <= 0) { if (n) o.notes.splice(o.notes.indexOf(n), 1); return; } const vn = b.vx * nx + b.vy * ny, tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty;
    if (!n) { if (vn >= 0) return; const hit = clamp(-vn / 800, 0, 1); n = { q, t: 0, out: false, vin: Math.max(-vn, 160), deep: Math.max(d + 6, (0.25 + 0.4 * hit) * o.r), vout: clamp(-vn * 0.42, 170, 330) }; o.notes.push(n); o.ux -= nx * 160 * (0.3 + hit); o.uy -= ny * 160 * (0.3 + hit); o.lit = 1; if (-vn > 90) { const again = o.wob > 0; o.n = again ? Math.min(5, o.n + 1) : 1; o.wob = 2.6; if (again) sim.good(o.pay * (o.n - 1), b.x, b.y, 'jelly', q); else sim.add(10, b.x, b.y, 'jelly'); sim.emit('jelly', o.x, o.y, { n: o.n, speed: -vn }); } }
    if (n.t > 1) return; let to = press(n, d, dt), side = vt * (1 - 2.5 * dt); if (n.out && d < 2) to = n.vout; b.vx = nx * to + tx * side; b.vy = ny * to + ty * side - G * dt;
    for (const a of o.P) { const k = a.c * nx + a.s * ny; if (k > 0.3) { const e = -(d * (k - 0.3) / 0.7) * 0.9; if (a.d > e) { a.d = e; a.v = Math.min(a.v, 0); } } }
  },
  blocked(sim, o, x, y, r) { return Math.hypot(x - o.x, y - o.y) < r + o.r - 4; },
  draw(X, o) {
    const P = o.P, c = o.lit > 0.5 ? shade(o.color, 1.2) : o.color, at = (i, k) => { const a = P[i % RING], e = (o.r + a.d) * k; return [o.x + o.sx + a.c * e, o.y + o.sy + a.s * e]; }, w = o.r * 0.66, top = Math.min(0, P[10].d, P[11].d);
    X.band(o.x - o.r * 0.9, o.y + o.r * 0.98, o.x + o.r * 0.9, o.y + o.r * 0.98, 12, INK.cream, 1);      // a plate, and three rolls one on another: each leans further than the one under it, and is as wide as the skin is there
    for (const [l, r, y, m, f] of [[5, 2, 0.56, 0.4, 0.84], [7, 0, 0.06, 1, 0.94], [8, 13, -0.44, 1.7, 1.06]]) { const q = P[r], e = P[l], yy = o.y + y * o.r + o.sy * m - (y < 0.5 ? top * (0.5 - y) * 0.8 : 0), x0 = o.x + o.sx * m + e.c * (o.r + e.d) + w * 0.5, x1 = o.x + o.sx * m + q.c * (o.r + q.d) - w * 0.5, g = y > 0.5 ? o.r * 0.24 : 0; X.band(Math.min(x0, x1 - 2) - g, yy, Math.max(x1, x0 + 2) + g, yy, w, shade(c, f), 1); }
    const g = at(9, 0.62); X.pip(g[0] + o.sx, g[1], o.r * 0.12, 0xf4ffe0, 1); for (let i = 0; i < Math.min(4, o.n); i++) X.pip(o.x + (i - (Math.min(4, o.n) - 1) / 2) * 15, o.y + o.r * 0.98, 4.5, INK.orange, 1);
  },
};

export const KINDS = { hair, tramp, rope, jelly };

/* ---- what the game does about it. bits: the drop sprites every splash is made of */
const DROPS = ['drop.0', 'drop.1'];
export const HEAR = {
  hairrip(w, e) { const X = w.fxs; w.emit('fan', e.x, e.y); w.emit('bounce', e.x, e.y, { speed: 260, material: 'soap' }); for (let i = 0; i < 2; i++) X.part(DROPS[i], e.x, e.y, (Math.random() - 0.5) * 260, -120 * Math.random(), 0.5, 0.5, 0.2, e.col, 700, 0.5); },
  hairtug(w, e) { w.emit('chain', e.x, e.y, { n: Math.min(9, 1 + e.n) }); if (e.left > 0) w.fxs.text(e.x, e.y + 50, `${e.left} to go`, 'small', 1.1); w.lights.near(e.x, e.y); },
  hairopen(w, e) { const X = w.fxs; w.emit('sweep', e.x, e.y); w.emit('crumble', e.x, e.y); X.text(e.x, e.y - 50, 'Unblocked!', 'trick', 1.5); X.shake = Math.max(X.shake, 4); X.burst(['star'], e.x, e.y, 10, 360, 0.8, 0.42, 0.1, 0, 500, 1); if (e.id) w.lights.run(e.id); w.lights.near(e.x, e.y); },
  trampin(w, e) { w.emit('bounce', e.x, e.y, { speed: 200 + 300 * e.hit, material: 'soap' }); },
  trampout(w, e) { const X = w.fxs; w.emit('spring', e.x, e.y); X.burst(['puff.0', 'puff.1'], e.x, e.y, 2 + e.mid * 3 | 0, 150, 0.35, 0.3, 0.7, 0xffffff, 0, 3, 0.5); if (e.good) { w.emit('chain', e.x, e.y, { n: Math.min(9, 2 + e.row * 2) }); X.text(e.x, e.y - 90, 'Dead centre!', 'trick', 0.9); w.lights.near(e.x, e.y); } },
  trampsnap(w, e) { w.emit('crumble', e.x, e.y); w.fxs.text(e.x - 60, e.y - 40, 'Twang', 'small', 1); },
  ropehit(w, e) { w.emit('bounce', e.x, e.y, { speed: Math.max(300, e.speed), material: 'wood' }); w.emit('chain', e.x, e.y, { n: 1 }); },
  ropebell(w, e) { w.emit('chain', e.x, e.y, { n: e.paid ? 7 : 2 }); if (e.paid) { w.fxs.text(e.x, e.y - 50, 'Ding!', 'trick', 1); w.fxs.burst(['star'], e.x, e.y, 6, 280, 0.6, 0.36, 0.1, 0, 500, 1); w.lights.near(e.x, e.y); } },
  jelly(w, e) { w.emit('bounce', e.x, e.y, { speed: 200 + e.speed * 0.4, material: 'soap' }); if (e.n > 1) { w.emit('chain', e.x, e.y, { n: e.n * 2 - 1 }); w.fxs.text(e.x, e.y - 70, ['', '', 'Wobble', 'Wobble wobble', 'Jiggle!', 'Full jiggle!'][e.n], 'trick', 0.9); w.lights.near(e.x, e.y); } },
};
