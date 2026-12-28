// Where to look while a shot plays out (CONTRACT.md 14.5): the poo while it flies; after that whatever moves that matters most. First a thing or a
// poo on its way to a bowl, then the fastest heavy body, then the middle of a building that is coming down. Only the camera asks; the game does not care.
import { TOILETS, VIEW } from '../core/catalog.js';
import { clamp } from './rules.js';

const KEEP = 0.7, SLOW = 45, NEAR = 1100, BLINK = 0.35, SPOT = 0.6;
const gone = (sim, b) => b.x < 0 || b.x > sim.W;          // out of the level at the side: the view cannot follow
// Where things may be on the screen, as parts of its width and height from the middle: what is followed, and what only has to be in view (the score is at the top, the hint at the bottom)
const SUB = { x: 0.24, up: 0.2, down: 0.17 }, ALL = { x: 0.43, up: 0.34, down: 0.36 };
const EASE = 0.14;                            // how fast the view may close in again, a second
const m = { x: 0, y: 0 };
/** The nearest goal toilet that is still to be used. */
function bowl(sim, x, y) { let T = null, d = 1e9; for (const q of sim.toilets) { if (!q.goal || q.used) continue; const k = Math.hypot(q.x - x, q.y - y); if (k < d) { d = k; T = q; } } return T; }
/** How much there is to see in one mover. 0: nothing. */
function worth(sim, e) {
  if (!e || e.gone) return 0; if (e.hidden) return 1500; const b = e.b; if (!b) return 0; const v = Math.hypot(b.vx, b.vy); if (b.asleep || v < SLOW || gone(sim, b)) return 0;
  const far = sim.t - sim.stepT < 2 && Math.hypot(b.x - sim.stepX, b.y - sim.stepY) > 600 ? 0.4 : 1;          // the machine has moved on from here
  const base = far * Math.min(900, v * Math.sqrt(clamp(e.mass || 1500, 300, 16000) / 2000)); if (e.kind !== 'poo' && e.kind !== 'thing') return base; const T = bowl(sim, b.x, b.y); if (!T) return base;
  sim.mouthOf(T, m); const dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy); if (d > NEAR || TOILETS[T.t].h + b.y < T.y - 1400) return base;
  return base + ((b.vx * dx + Math.max(0, b.vy) * Math.max(0, dy)) / (v * d + 1) > 0.25 || d < 220 ? 1000 + (NEAR - d) : 0);
}
/** The parts of a building that are on the move, as one mover: their middle, and how far they reach. */
function falling(sim, out) {
  let x = 0, y = 0, v = 0, n = 0; out.vx = out.vy = 0; out.x0 = out.y0 = 1e9; out.x1 = out.y1 = -1e9;
  for (const e of sim.blocks) if (e.g >= 0 && !e.gone && !e.b.asleep) { const b = e.b, q = Math.hypot(b.vx, b.vy); if (q < SLOW || gone(sim, b)) continue; x += b.x; y += b.y; v += q; n++; out.vx += b.vx; out.vy += b.vy; out.x0 = Math.min(out.x0, b.x); out.x1 = Math.max(out.x1, b.x); out.y0 = Math.min(out.y0, b.y); out.y1 = Math.max(out.y1, b.y); }
  if (n < 5) return 0; out.x = x / n; out.y = y / n; out.vx /= n; out.vy /= n; return Math.min(1000, v / n * Math.sqrt(n));
}

/* What has to be in view: a box round the mover. How much of the world that takes depends on where in the frame the mover may be. */
const B = { x0: 0, x1: 0, y0: 0, y1: 0, sx: 0, sy: 0 };
const start = (x, y) => { B.sx = B.x0 = B.x1 = x; B.sy = B.y0 = B.y1 = y; };
const fit = (x0, x1, y0, y1) => Math.min(VIEW.w / Math.max(1, (x1 - x0) / (ALL.x * 2), (B.sx - x0) / (ALL.x + SUB.x), (x1 - B.sx) / (ALL.x + SUB.x)), VIEW.h / Math.max(1, (y1 - y0) / (ALL.up + ALL.down), (B.sy - y0) / (ALL.up + SUB.down), (y1 - B.sy) / (ALL.down + SUB.up)));
/** Take this in too, unless the view would have to be wider than `floor`. */
function take(xa, ya, xb, yb, floor) { const x0 = Math.min(B.x0, xa), x1 = Math.max(B.x1, xb), y0 = Math.min(B.y0, ya), y1 = Math.max(B.y1, yb); if (fit(x0, x1, y0, y1) < floor) return false; B.x0 = x0; B.x1 = x1; B.y0 = y0; B.y1 = y1; return true; }
const takeBowl = (T, floor) => { const d = TOILETS[T.t]; return take(T.x - d.w / 2, T.y - d.h / 2 - 40, T.x + d.w / 2, T.y + d.h / 2, floor); };
/** The whole contraption: whatever of it is still there. */
const M = { x0: 0, x1: 0, y0: 0, y1: 0 };
const grow = (x, y, k) => { M.x0 = Math.min(M.x0, x - k); M.x1 = Math.max(M.x1, x + k); M.y0 = Math.min(M.y0, y - k); M.y1 = Math.max(M.y1, y + k); };
function whole(sim) {
  M.x0 = M.y0 = 1e9; M.x1 = M.y1 = -1e9; for (const g of sim.gadgets) if (!g.gone) grow(g.x, g.y, 90); for (const e of sim.things) if (!e.gone && e.b) grow(e.b.x, e.b.y, 40); for (const e of sim.blocks) if (e.s === 'domino' && !e.gone) grow(e.b.x, e.b.y, 60);
  for (const T of sim.toilets) if (T.goal) grow(T.x, T.y, 95); for (const p of sim.pulleys) if (!p.gone) { grow(p.wx, p.wy, 30); grow(p.wx2, p.wy2, 30); }
}
/** On its way into a bowl, and nearly there? */
function closing(sim, e) { const b = e.b; if (e.gone || e.hidden || !b || b.asleep) return null; const T = bowl(sim, b.x, b.y); if (!T) return null; sim.mouthOf(T, m); const dx = m.x - b.x, dy = m.y - b.y; return Math.hypot(dx, dy) < 420 && b.vx * dx + b.vy * dy > 0 ? T : null; }

/** { x, y, zoom } to look at, or null: the poo (main, may be null) is the story, or nothing is. */
export function story(world, dt, main) {
  const sim = world.sim; if (!sim.machine) return null; const S = world.tale || (world.tale = { e: null, t: 9, x: 0, y: 0, vx: 0, vy: 0, on: false, hold: 0, out: { x: 0, y: 0, zoom: 0 }, heap: { x: 0, y: 0 }, spot: { x: 0, y: 0 } }); S.t += dt; const o = S.out;
  if (S.hold > 0 && S.on) { S.hold -= dt; return o; }          // something has just gone down a bowl: let them see it
  const steps = sim.steps.length > sim.bounceN, since = sim.t - sim.stepT, began = steps && since > BLINK;          // a machine has been set off: the poo is only one of its parts now
  const f = falling(sim, S.heap); if (main && !S.on && !began && !(main.first >= 0 && f > 250) && !(main.first >= 0 && Math.hypot(main.b.vx, main.b.vy) < 60)) return null;
  let best = null, top = 0; const see = (e, k = 1) => { const w = worth(sim, e) * k; if (w > top) { top = w; best = e; } };
  for (const p of sim.poos) see(p, p.small ? 0.5 : 1); for (const e of sim.things) see(e); for (const e of sim.blocks) if (!e.gone && !e.b.asleep) see(e, e.g >= 0 ? 0.6 : e.s === 'domino' ? 1.6 : 1); for (const g of sim.gadgets) if (g.t === 'bucket' || g.lift) see(g);
  if (f > top) { top = f; best = S; }
  if (steps && since < SPOT && top < 900) { top = 900; best = S.spot; S.spot.x = sim.stepX; S.spot.y = sim.stepY; }          // where the last part of the machine went off
  const now = S.e === S ? f : S.e === S.spot ? (since < SPOT ? 600 : 0) : worth(sim, S.e); if (best && best !== S.e && (S.t >= KEEP || !S.on) && top > now * 1.25) { S.e = best; S.t = 0; }
  if (!S.on) { if (!best || (best.kind === 'poo' && !steps)) return null; S.e = best; S.on = true; S.x = world.cam.x; S.y = world.cam.y; o.zoom = world.cam.zoom; }
  const e = S.e, b = e === S ? S.heap : e === S.spot ? e : e && !e.gone && e.b; if (b && (e !== S || f > 0)) { S.x = b.x; S.y = b.y; S.vx = b.vx || 0; S.vy = b.vy || 0; } else S.vx = S.vy = 0;

  // the mover (where it will be when the view gets there), where it is going, the bowl it might end in, and as much of the rest of the machine as goes in
  const up = VIEW.h > VIEW.w, low = Math.max(up ? 0.58 : 0.5, VIEW.w / world.W), some = 0.6;
  start(S.x + clamp(S.vx * 0.25, -200, 200), Math.min(S.y + clamp(S.vy * 0.2, -120, 160), Math.max(S.y, world.H - 220))); take(S.x - 60, S.y - 60, S.x + 60, S.y + 60, 0);
  { const x = S.x + clamp(S.vx, -480, 480), y = Math.min(world.H - 60, S.y + clamp(S.vy * 0.7, -260, 320)); take(Math.min(x, S.x), Math.min(y, S.y), Math.max(x, S.x), Math.max(y, S.y), low); }
  for (const l of [sim.things, sim.poos]) for (const q of l) { const T = closing(sim, q); if (T) { take(q.b.x - 40, q.b.y - 40, q.b.x + 40, q.b.y + 40, low); takeBowl(T, low); } }
  { const T = bowl(sim, S.x, S.y); if (T && Math.hypot(T.x - S.x, T.y - S.y) < NEAR) takeBowl(T, low); }
  if (e === S && f > 0) take(S.heap.x0 - 40, S.heap.y0 - 40, S.heap.x1 + 40, S.heap.y1 + 40, some);
  if (steps && since < 2) take(sim.stepX - 60, sim.stepY - 60, sim.stepX + 60, sim.stepY + 60, some);
  for (const q of sim.blocks) if (q.s === 'domino' && !q.gone && Math.hypot(q.b.x - S.x, q.b.y - S.y) < 600) take(q.b.x - 60, q.b.y - 60, q.b.x + 60, q.b.y + 60, some);
  for (const w of sim.wires) { const g = sim.gadgets[w.from]; if (!g || g.on || Math.hypot(g.x - S.x, g.y - S.y) > 600) continue; take(g.x - 50, g.y - 50, g.x + 50, g.y + 50, some); const q = sim.entity(w.to); if (q) take(q.x - 90, q.y - 90, q.x + 90, q.y + 90, some); }          // about to be pressed, and what that sets off
  for (const r of sim.pulleys) if (!r.gone) { const A = sim.bodyOf(r.a), C = sim.bodyOf(r.b); if (A && C && (Math.hypot(A.x - S.x, A.y - S.y) < 500 || Math.hypot(C.x - S.x, C.y - S.y) < 500)) take(Math.min(A.x, C.x) - 60, Math.min(A.y, C.y) - 60, Math.max(A.x, C.x) + 60, Math.max(A.y, C.y) + 60, some); }
  for (const q of sim.things) if (q !== e && worth(sim, q) > 150) take(q.b.x - 40, q.b.y - 40, q.b.x + 40, q.b.y + 40, some);
  if (!up) { whole(sim); take(M.x0, M.y0, M.x1, M.y1, some); }          // lying down, all of it: the view hardly has to move then

  const want = clamp(fit(B.x0, B.x1, B.y0, B.y1), low, up ? 0.68 : 0.76); o.zoom = want < o.zoom ? want : Math.min(want, o.zoom + EASE * dt);          // wider at once, closer only slowly
  const w = VIEW.w / o.zoom, h = VIEW.h / o.zoom, mid = (lo, hi, v) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
  o.x = mid(Math.max(B.x1 - ALL.x * w, B.sx - SUB.x * w), Math.min(B.x0 + ALL.x * w, B.sx + SUB.x * w), (B.x0 + B.x1) / 2);
  o.y = mid(Math.max(B.y1 - ALL.down * h, B.sy - SUB.down * h), Math.min(B.y0 + ALL.up * h, B.sy + SUB.up * h), Math.min((B.y0 + B.y1) / 2, world.H - (up ? 0.2 : 0.5) * h));          // no more of the dirt than it takes
  return o;
}
