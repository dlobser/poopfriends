// Who else is on the floor. The dung beetle: walks in, rolls a ball out of the trail (which leaves a gap in it), pushes the ball away in a straight line and
// lets it lie. The robot vacuum: straight lines, turns at walls, sucks up what is dry; what is fresh gets into its brushes, and then it smears.
//   run.beetle = { x, y, a, state: 'come' | 'eat' | 'push' | 'leave', t, ball: { x, y, r, spin } | null }     run.robot = { x, y, a, aim, dirty (seconds left), state: 'come' | 'go' | 'turn' | 'leave', t }
import { TUNE as T, WHO } from '../core/catalog.js';
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ROLL = { r: 30, v: 104, fast: 1.65, dirty: 8, stay: 27 }, BUG = { v: 92, push: 122, ball: 20, time: 7.5, eat: 78 };

export function createVisitors(run, only) {
  const F = run.field, rng = run.rng, P = run.P; let next = 0, turn = 0;
  const gap = () => rng.range(P.visit[0], P.visit[1]);
  function door() { const r = run.room, s = rng.int(4), x = rng.range(r.x0 + 90, r.x1 - 90), y = rng.range(r.y0 + 90, r.y1 - 90); return s === 0 ? [-40, y, 0] : s === 1 ? [x, -40, Math.PI / 2] : s === 2 ? [run.w + 40, y, Math.PI] : [x, run.h + 40, -Math.PI / 2]; }
  function call(kind) {
    const [x, y, a] = door(); if (kind === 'beetle' && !run.beetle) { run.beetle = { x, y, a, state: 'come', t: 0, to: null, ball: null, eaten: 0, vx: 0, vy: 0 }; run.emit('beetle', { x, y }); }
    if (kind === 'robot' && !run.robot) { run.robot = { x, y, a, aim: a, dirty: 0, state: 'come', t: 0, out: 0, wait: 0, turned: 9 }; run.emit('robot', { x, y }); }
  }
  /** the nearest bit of trail to x, y, of some tried at random: not a bank, not under anybody's feet */
  function find(x, y, reach, out) {
    let bd = 1e9; const r = run.room; for (let k = 0; k < 90; k++) { const X = reach ? x + rng.range(-reach, reach) : rng.range(r.x0, r.x1), Y = reach ? y + rng.range(-reach, reach) : rng.range(r.y0, r.y1); if (X < r.x0 || Y < r.y0 || X > r.x1 || Y > r.y1 || !F.muck(X, Y)) continue; const i = F.at(X, Y); if (F.hard[i]) continue; const d = Math.hypot(X - x, Y - y); if (d >= bd) continue; if (!reach && run.friends.some((f) => Math.hypot(f.x - X, f.y - Y) < 110)) continue; bd = d; out.x = X; out.y = Y; } return bd < 1e9;
  }
  const go = (b, x, y, v, dt, rate = 5) => { const d = wrap(Math.atan2(y - b.y, x - b.x) - b.a); b.a = wrap(b.a + clamp(d, -rate * dt, rate * dt)); b.x += Math.cos(b.a) * v * dt; b.y += Math.sin(b.a) * v * dt; };
  const mark = { x: 0, y: 0 };

  function beetle(b, dt) {
    b.t += dt; const r = run.room;
    if (b.state === 'come') {
      if (!b.to || !F.muck(b.to.x, b.to.y)) { b.look = (b.look || 0) - dt; if (b.look <= 0 || b.to) { b.look = 0.6; b.to = null; if (find(b.x, b.y, 0, mark)) b.to = { x: mark.x, y: mark.y }; } }
      if (b.to) go(b, b.to.x, b.to.y, BUG.v, dt); else go(b, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, BUG.v * 0.7, dt, 2);
      if (b.to && Math.hypot(b.to.x - b.x, b.to.y - b.y) < 14) { b.state = 'eat'; b.t = 0; b.eaten = 0; b.ball = { x: b.x, y: b.y, r: 6, spin: 0 }; run.emit('munch', { x: b.x, y: b.y }); } else if (b.t > 14) leave(b);
    } else if (b.state === 'eat') {
      const c = Math.cos(b.a), s = Math.sin(b.a); if (!b.to || F.touch(b.to.x, b.to.y, 7) < 2) { b.to = null; if (find(b.x, b.y, 44, mark)) b.to = { x: mark.x, y: mark.y }; } if (b.to) go(b, b.to.x, b.to.y, 74, dt, 7); b.eaten += 74 * dt; F.wipe(b.x + c * 8, b.y + s * 8, 25);
      b.ball.r = 6 + (BUG.ball - 6) * Math.min(1, b.eaten / BUG.eat); b.ball.x = b.x + c * (b.ball.r + 18); b.ball.y = b.y + s * (b.ball.r + 18); b.ball.spin += dt * 5; if (b.eaten > BUG.eat || (!b.to && b.t > 0.7)) { b.state = 'push'; b.t = 0; b.a = clearest(b); b.wait = 0.35; run.emit('roll', { x: b.x, y: b.y }); }
    } else if (b.state === 'push') {
      const o = b.ball; if (b.wait > 0) b.wait -= dt; else { const v = BUG.push * clamp((BUG.time - b.t) / 1.2, 0.25, 1); b.x += Math.cos(b.a) * v * dt; b.y += Math.sin(b.a) * v * dt; o.spin += v / o.r * dt; }
      o.x = b.x + Math.cos(b.a) * (o.r + 22); o.y = b.y + Math.sin(b.a) * (o.r + 22); F.stain(o.x, o.y, 7); let c = Math.cos(b.a), s = Math.sin(b.a), hit = false; const q = o.r + 3; if ((o.x < r.x0 + q && c < 0) || (o.x > r.x1 - q && c > 0)) { c = -c; hit = true; } if ((o.y < r.y0 + q && s < 0) || (o.y > r.y1 - q && s > 0)) { s = -s; hit = true; }
      if (hit) { b.a = Math.atan2(s, c); b.x = clamp(o.x - c * (o.r + 22), r.x0 + 6, r.x1 - 6); b.y = clamp(o.y - s * (o.r + 22), r.y0 + 6, r.y1 - 6); run.emit('bonk', { x: o.x, y: o.y }); }
      for (const f of run.friends) if (f.state === 'go' && f.chili <= 0 && Math.hypot(f.x - o.x, f.y - o.y) < o.r + T.feet) { if (run.slip(f, 'ball')) { b.a = Math.atan2(b.y - f.y, b.x - f.x); } }
      if (b.t > BUG.time) { F.dab(o.x, o.y, o.r, WHO.beetle, 255, 190); run.emit('rest', { x: o.x, y: o.y }); b.ball = null; leave(b); }
    } else { go(b, b.out[0], b.out[1], BUG.v, dt, 4); if (b.x < -36 || b.y < -36 || b.x > run.w + 36 || b.y > run.h + 36 || b.t > 25) { run.beetle = null; } }
  }
  function leave(b) { b.state = 'leave'; b.t = 0; const d = [b.x, b.y, run.w - b.x, run.h - b.y], k = d.indexOf(Math.min(...d)); b.out = k === 0 ? [-90, b.y] : k === 1 ? [b.x, -90] : k === 2 ? [run.w + 90, b.y] : [b.x, run.h + 90]; }
  /** the way with the longest free run */
  function clearest(b) { let best = -1, a = 0; for (let k = 0; k < 14; k++) { const q = k / 14 * TAU + 0.1; let d = 40; for (; d < 420; d += 16) { const x = b.x + Math.cos(q) * d, y = b.y + Math.sin(q) * d, r = run.room; if (x < r.x0 + 25 || y < r.y0 + 25 || x > r.x1 - 25 || y > r.y1 - 25 || F.muck(x, y)) break; } d += rng() * 60; if (d > best) { best = d; a = q; } } return a; }

  function robot(o, dt) {
    o.t += dt; o.turned += dt; const r = run.room; if (o.dirty > 0 && (o.dirty -= dt) <= 0) { o.dirty = 0; run.emit('cleaned', { x: o.x, y: o.y }); }
    if (o.state === 'turn') { const d = wrap(o.aim - o.a), w = 3.6 * dt; o.a = wrap(o.a + clamp(d, -w, w)); if (Math.abs(d) < 0.02) { o.state = o.t > ROLL.stay ? 'leave' : 'go'; o.turned = 0; } }
    else {
      const v = ROLL.v * (o.dirty > 0 ? ROLL.fast : 1), c = Math.cos(o.a), s = Math.sin(o.a), x = o.x + c * v * dt, y = o.y + s * v * dt, m = ROLL.r + 2, inside = o.x > r.x0 + m && o.x < r.x1 - m && o.y > r.y0 + m && o.y < r.y1 - m;
      if (o.state === 'come' && inside) o.state = 'go';
      if (o.state === 'go' && ((x < r.x0 + m && c < 0) || (x > r.x1 - m && c > 0) || (y < r.y0 + m && s < 0) || (y > r.y1 - m && s > 0))) spin(o); else { o.x = x; o.y = y; }
      if (o.state === 'leave' && (o.x < -50 || o.y < -50 || o.x > run.w + 50 || o.y > run.h + 50)) { run.robot = null; run.emit('bye', { x: o.x, y: o.y }); return; }
    }
    if (o.dirty <= 0) { F.touch(o.x, o.y, 22); if (F.hit.n > 3 && F.hit.wet > 120 && !F.hit.hard && (F.hit.who & 7) !== WHO.robot) { o.dirty = ROLL.dirty; run.emit('dirty', { x: o.x, y: o.y }); } else F.suck(o.x, o.y, 28); }
    else { o.out += dt; if (o.out > 0.05) { o.out = 0; const X = o.x - Math.cos(o.a) * 30, Y = o.y - Math.sin(o.a) * 30; if (!run.friends.some((f) => Math.hypot(f.x - X, f.y - Y) < 26)) F.dab(X + rng.range(-2, 2), Y + rng.range(-2, 2), 8 + 2 * rng(), WHO.robot, 160); } }
    for (const f of run.friends) if (f.state === 'go' && Math.hypot(f.x - o.x, f.y - o.y) < ROLL.r + T.feet) { if (run.slip(f, 'robot')) spin(o, Math.atan2(o.y - f.y, o.x - f.x)); }
  }
  function spin(o, a) { const r = run.room; o.state = 'turn'; if (a === undefined) { a = Math.atan2((r.y0 + r.y1) / 2 - o.y + rng.range(-0.42, 0.42) * (r.y1 - r.y0), (r.x0 + r.x1) / 2 - o.x + rng.range(-0.42, 0.42) * (r.x1 - r.x0)); if (o.t > ROLL.stay) { const d = [o.x, o.y, run.w - o.x, run.h - o.y], k = d.indexOf(Math.min(...d)); a = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][k]; } run.emit('turn', { x: o.x, y: o.y }); } o.aim = a; }

  return {
    call, reset() { run.beetle = run.robot = null; next = rng.range(8, 12) * (P.visit[0] / 11); turn = rng.int(2); },
    step(dt) {
      if (run.beetle) beetle(run.beetle, dt); if (run.robot) robot(run.robot, dt); if (run.state.phase !== 'play' || only === 'none') return;
      if ((next -= dt) <= 0) { const k = only || (turn++ & 1 ? 'robot' : 'beetle'); next = gap(); call(k); }
    },
    blast(x, y, r) { const b = run.beetle, o = run.robot; if (b && Math.hypot(b.x - x, b.y - y) < r + 20) { b.ball = null; if (b.state !== 'leave') leave(b); b.a = Math.atan2(b.y - y, b.x - x); } if (o && Math.hypot(o.x - x, o.y - y) < r + 20) spin(o, Math.atan2(o.y - y, o.x - x)); },
    soap(s) { const b = run.beetle; if (b && b.ball && b.state === 'push' && Math.hypot(b.ball.x - s.x, b.ball.y - s.y) < 42) b.a = Math.atan2(s.vy, s.vx); },
    /** the wave goes over them: the ball dissolves in it, both are carried along */
    wave(st) { const sg = st.dx + st.dy, on = (q) => { const d = (st.pos - (st.dx ? q.x : q.y)) * sg; return d > -12 && d < 70; }, b = run.beetle, o = run.robot; for (const q of [b, o]) if (q && on(q)) { q.x += st.dx * st.speed * 0.5 / T.hz; q.y += st.dy * st.speed * 0.5 / T.hz; if (q === b && b.state !== 'leave') { b.ball = null; leave(b); } } },
    waved() { const r = run.room, o = run.robot, m = ROLL.r + 3; if (o && o.state !== 'leave' && o.state !== 'come') { o.x = clamp(o.x, r.x0 + m, r.x1 - m); o.y = clamp(o.y, r.y0 + m, r.y1 - m); spin(o); } },
  };
}
