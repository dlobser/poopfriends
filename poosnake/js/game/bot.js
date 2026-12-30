// Hands made of numbers: the second friend against the computer, and the players of the tests. It sees what a person sees (the floor, the things on it) and
// answers through run.hands like everybody else.
//   random   steers anywhere          dodge   turns away from what is right in front of it
//   good     looks along thirteen ways it could go, prefers long clear ones, big places and food; clenches now and then so that its own trail has doors in it
import { TUNE as T, CELL, COARSE } from '../core/catalog.js';
import { createRng } from './rng.js';
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createBot({ run, p = 0, level = 'good', seed = 1, late = 0, doors = true }) {
  const rng = createRng(seed), F = run.field, f = run.friends[p], h = run.hands[p]; let think = 0, to = f.a, hold = 0, rest = 2, plan = 0, wx = 0, wy = 0;
  const end = { x: 0, y: 0, d: 0, near: 1e9 };
  const goal = { x: 0, y: 0, on: false, w: 1 };
  /** how far it gets, turning towards the heading `want`, before it is in something; where it ends; how near it comes to the goal */
  function look(want, reach) {
    let x = f.x, y = f.y, a = f.a, d = 0; const fast = Math.max(90, f.v * (f.prunes > 0 ? 1.38 : 1) * (1 + (f.boostT > 0 ? f.boost * 0.8 : hold > 0 ? 0.25 : 0))), v = fast, k = Math.min(T.turn, v / T.tight) / v, step = 9, free = f.chili > 0 ? f.chili * v - 60 : 0, r = run.room, o = run.robot, b = run.beetle && run.beetle.ball, q = run.friends[1 - p]; end.near = 1e9;
    for (; d < reach; d += step) {
      const t = wrap(want - a), w = k * step; a += clamp(t, -w, w); x += Math.cos(a) * step; y += Math.sin(a) * step; if (x < 13 || y < 13 || x > run.w - 13 || y > run.h - 13) break;
      if (d > free) { if (F.touch(x, y, T.feet + 3) > 0) { if (!(f.grace > 0.3 && d < f.grace * v * 0.8)) break; } } const s = d / v;
      if (o) { const X = o.x + Math.cos(o.a) * s * 110, Y = o.y + Math.sin(o.a) * s * 110; if (Math.hypot(x - X, y - Y) < 52 || (s < 0.6 && Math.hypot(x - o.x, y - o.y) < 48)) break; } if (b && s < 1.6) { const B = run.beetle, X = b.x + Math.cos(B.a) * s * 122, Y = b.y + Math.sin(B.a) * s * 122; if (Math.hypot(x - X, y - Y) < 38) break; }
      if (q && q.state === 'go' && Math.hypot(x - q.x, y - q.y) < 40) break; if (goal.on) { const g = Math.hypot(goal.x - x, goal.y - y); if (g < end.near) end.near = g; }
    }
    end.x = x; end.y = y; end.d = d; void r; return d;
  }
  function good() {
    const alive = f.v, reach = clamp(alive * 2.1, 260, 520); F.survey(run.room); const here = F.piece(f.x, f.y);
    // what to go for: the nearest that is worth it and can be walked to
    goal.on = false; let bv = 1e9; for (const o of run.food) { if (here && F.piece(o.x, o.y) !== here && f.chili <= 0) continue; const d = Math.hypot(o.x - f.x, o.y - f.y), v = d * (o.kind === 'corn' ? 1 : o.kind === 'chili' || o.kind === 'soap' ? 0.7 : 0.85); if (v < bv) { bv = v; goal.on = true; goal.x = o.x; goal.y = o.y; } }
    const g0 = goal.on ? Math.hypot(goal.x - f.x, goal.y - f.y) : 0; let best = -1e9, way = f.a, far = 0; const u = CELL * COARSE;
    for (let i = -8; i <= 8; i++) {
      const w = f.a + i * TAU / 17 * 1.02, d = look(w, reach); let s = Math.min(d, reach) * 1.0; const room = F.sizes[F.piece(end.x - Math.cos(w) * 14, end.y - Math.sin(w) * 14)] || 0; s += 190 * Math.min(1, room / 420) + 60 * Math.min(1, room / 1600); if (d < 120) s -= 260;
      if (goal.on) s += clamp(g0 - end.near, -60, 420) * 0.85 + (end.near < T.bite ? 70 : 0); s -= Math.abs(i) * 3.2; const m = Math.min(end.x - run.room.x0, end.y - run.room.y0, run.room.x1 - end.x, run.room.y1 - end.y); if (m < 60) s -= (60 - m) * 0.8; void u; if (s > best) { best = s; way = w; far = d; }
    }
    plan = far; return way;
  }
  return {
    get plan() { return plan; },
    step(dt) {
      think -= dt; if (hold > 0) hold -= dt; rest -= dt;
      if (think <= 0) {
        if (level === 'random') { think = rng.range(0.3, 1.1); to = rng() * TAU; if (rng() < 0.15) hold = rng.range(0.2, 1.4); }
        else if (level === 'dodge') { think = 0.12; goal.on = false; const d = look(to, 170); if (d < 160) { let b = -1, w = to; for (let i = 0; i < 9; i++) { const q = f.a + (i - 4) * 0.7, e = look(q, 260) - Math.abs(i - 4) * 4; if (e > b) { b = e; w = q; } } to = w; } else if (rng() < 0.04) to = f.a + rng.range(-1.2, 1.2); }
        else { think = 0.07 + late; to = good(); if (doors && rest <= 0 && f.cheese <= 0 && f.chili <= 0 && f.paper <= 0 && f.skid <= 0 && plan > 300 && f.boostT <= 0 && f.prunes <= 0) { hold = rng.range(0.42, 0.6); rest = hold + rng.range(1.5, 2.6); } }
        wx = Math.cos(to); wy = Math.sin(to);
      }
      h.x = wx; h.y = wy; h.hold = hold > 0;
    },
  };
}
