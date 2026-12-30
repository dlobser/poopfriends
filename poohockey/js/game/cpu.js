// Poop Hockey: the computer's hand. It sees the poops a moment late, thinks thirty times a second, and only says where its plunger should go and how fast:
// the plunger then moves by the same physics as a person's. It works in its own mirror: X grows towards ITS drain, whichever end that is.
import { TABLE as T, TUNE, CPUS } from '../core/catalog.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), KEEP = 48, THINK = 4;      // steps remembered; steps between two thoughts

export function createCpu(match, p, rng) {
  const s = p ? 1 : -1, past = [], me = { level: 2, x: 0, y: 0, speed: 0 };
  let head = 0, tick = p * 2, off = 0, wrong = 0, aimY = 0, bank = 0, hits = -1, rest = 0, held = 0, strike = 0, idle = 0, sx = 0, sy = 0;
  for (let i = 0; i < KEEP; i++) past.push({ n: 0, c: [0, 1, 2].map(() => ({ id: 0, X: 0, y: 0, VX: 0, vy: 0, r: 0 })) });
  const seen = { X: 0, y: 0, VX: 0, vy: 0, r: 0 };

  function remember() {
    head = (head + 1) % KEEP; const f = past[head]; f.n = 0;
    for (const c of match.poops) if (c.state === 'live' && f.n < 3) { const o = f.c[f.n++]; o.id = c.id; o.X = c.x * s; o.y = c.y; o.VX = c.vx * s; o.vy = c.vy; o.r = c.r; }
  }
  /** the poop that matters most: the one that will be at my drain first */
  function look(C) {
    const back = Math.min(KEEP - 1, Math.round(C.late * TUNE.hz)), f = past[(head - back + KEEP) % KEEP]; let best = null, bt = 1e9;
    for (let i = 0; i < f.n; i++) { const o = f.c[i], t = o.VX > 60 ? (T.L - o.X) / o.VX : o.X > 0 ? 3 - o.X / T.L : 9 - o.X / T.L; if (t < bt) { bt = t; best = o; } }
    if (!best) return null; const k = C.late * (C.looks ? 1 : 0.35);
    seen.X = clamp(best.X + best.VX * k, -T.L, T.L); seen.y = best.y + best.vy * k; seen.VX = best.VX; seen.vy = best.vy; seen.r = best.r;
    const lim = T.W - best.r; if (Math.abs(seen.y) > lim) { seen.y = Math.sign(seen.y) * (2 * lim) - seen.y; seen.vy = -seen.vy; } return seen;
  }
  /** where it will cross the line X = at, after up to `walls` bounces off the sides */
  function crossing(c, at, walls) {
    const t = (at - c.X) / c.VX, lim = T.W - c.r; let y = c.y + c.vy * t;
    for (let i = 0; i < walls && Math.abs(y) > lim; i++) y = Math.sign(y) * 2 * lim - y;
    return clamp(y, -lim, lim);
  }
  const go = (X, y, speed) => { me.x = clamp(X, TUNE.R, T.L - TUNE.R) * s; me.y = clamp(y, TUNE.R - T.W, T.W - TUNE.R); me.speed = speed; };
  function fresh(C) { off = (rng() + rng() - 1) * C.blur; wrong = (rng() + rng() - 1) * C.miss; aimY = rng.range(-1, 1) * (T.mouth - 40) + (rng() + rng() - 1) * C.blur * 2; bank = C.looks && rng() < 0.16 * C.looks ? rng.sign() : 0; }

  function think(dt) {
    const C = CPUS[me.level], q = match.pushers[p], X = q.x * s, y = q.y, c = look(C), home = T.L - (me.level === 1 ? 150 : 190);
    if (match.hits !== hits) { hits = match.hits; fresh(C); }
    rest -= dt; strike -= dt; held = c && c.X > 0 ? held + dt : 0;
    if (!c || match.state.phase !== 'play') { go(home, 0, C.speed * 0.7); return; }
    const near = TUNE.R + c.r, speed = Math.hypot(c.VX, c.vy);
    // on its way here, and quick: get in front of it
    if (c.VX > 240 && speed > 420 && c.X < home + 40) { strike = 0; go(home, clamp(crossing(c, home, C.looks) + wrong, -T.mouth - 30, T.mouth + 30), C.speed); return; }
    idle = speed < 70 && c.X > -26 && c.X < 14 ? idle + dt : 0;      // lying on the middle line: the other side may have it first, but not for ever
    if ((c.X < 14 && idle < 1.4) || rest > 0) { strike = 0; go(home, clamp(c.y * 0.42 + off * 0.4, -T.mouth, T.mouth), C.speed * 0.8); return; }
    // it is in my half and slow enough: hit it
    if (strike > 0) { go(sx, sy, C.strike); if (strike < 0.05) rest = C.rest * rng.range(0.6, 1.4); return; }
    const cx = c.X + c.VX * 0.05, cy = clamp(c.y + c.vy * 0.05, c.r - T.W, T.W - c.r);
    if (cx > T.L - TUNE.R - near * 0.72) {      // tight against my own end wall: never from outside, that is an own goal. From the drain's side, along the wall and round the corner
      if (Math.abs(cy) < T.mouth) { go(home, cy > 0 ? -90 : 90, C.speed); return; }      // on the lip: anything I do pushes it in
      const w = Math.abs(cy) < 8 ? 1 : Math.sign(cy), by = cy - w * (near + 12);
      if (Math.abs(y - by) < 22 && X > T.L - TUNE.R - 26 || (y - cy) * w < -near * 0.9 && X > cx - 30) { strike = 0.3; sx = cx - 20; sy = cy + w * 90; } else if ((y - cy) * w > -near * 0.7) go(cx - near - 30, by, C.speed); else go(T.L - TUNE.R, by, C.speed);
      return;
    }
    let tx = -T.L, ty = aimY; if (bank) ty = bank * 2 * (T.W - c.r) - aimY; let dx = tx - cx, dy = ty - cy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    if (X < cx + 12) {      // I am on the wrong side of it: go round, not through
      const w = y === cy ? 1 : Math.sign(y - cy) || 1, room = w > 0 ? T.W - cy : T.W + cy, v = room > near + TUNE.R + 6 ? w : -w;
      if (Math.abs(y - cy) < near + 8) go(X, cy + v * (near + 30), C.speed); else go(cx + near + 30, cy + v * (near + 30), C.speed); if (held > 5) { strike = 0.25; sx = cx + 40; sy = cy; } return;
    }
    const bx = clamp(cx - dx * (near + 16), 0, T.L - TUNE.R), by = clamp(cy - dy * (near + 16), TUNE.R - T.W, T.W - TUNE.R), gap = Math.hypot(X - bx, y - by), ready = (gap < 24 + C.blur * 0.6 && X > cx + near * 0.45) || (held > 2.5 && X > cx + near * 0.6);
    if (ready) { const ux = cx - X, uy = cy - y, l = Math.hypot(ux, uy) || 1; strike = 0.1 + near * 1.3 / C.strike; sx = X + ux / l * (near + 110); sy = y + uy / l * (near + 110); go(sx, sy, C.strike); } else go(bx, by, C.speed);
  }
  return { me, step(dt) { remember(); if (++tick % THINK === 0) think(dt * THINK); return me; } };
}
