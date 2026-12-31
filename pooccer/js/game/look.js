// Looking ahead, for the better drivers: a handful of ways to go on ("that way for a moment, then at the ball"), each driven through in the head with the real
// kart and the real ball for about a second, and the one that ends best is taken. It knows only what is on the floor, never what anybody is pressing.
import { PITCH as P, KART as K, BALL as B, RULE, pointsOf } from '../core/catalog.js';
import { createKart, createHand, drive } from './kart.js';
import { createBall, rollOn, wallOff, createForesight, foresee } from './ball.js';
import { touching, knock, kartWall } from './hits.js';
const CY = P.W / 2, STEP = 1 / 40, NONE = () => {}, clamp = (v, a, b) => (v < a ? a : v > b ? b : v); void RULE;
const KEEP = ['x', 'y', 'a', 'vx', 'vy', 'w', 'boost', 'boosting', 'reverse', 'ram', 'ramWait', 'spin', 'spinDir', 'proof', 'grip', 'kick', 'sliding', 'slideT', 'slideTop', 'slideV'];

export function createLook(m, me, dir, home) {
  const k = createKart(me.i, {}), b = createBall(), h = createHand(), G = createForesight(1 / 12, 2), there = P.L - home; let last = null;
  /** what the stick does t seconds into a way: { a, t: that way for so long; then at the ball, `off` to its side; ram, boost, brake } */
  function hand(w, t, K0, b0, o) {
    o.brake = !!w.brake && t < w.t; o.ram = false; if (t < w.t) { o.x = Math.cos(w.a); o.y = Math.sin(w.a); o.boost = false; return; }
    const lead = clamp((Math.hypot(b0.x - K0.x, b0.y - K0.y) - b0.r - 40) / Math.max(200, Math.hypot(K0.vx - b0.vx, K0.vy - b0.vy)), 0, 0.8), dx = b0.x + b0.vx * lead - K0.x, dy = b0.y + b0.vy * lead - K0.y, l = Math.hypot(dx, dy) || 1, x = dx - dy / l * w.off, y = dy + dx / l * w.off, q = Math.hypot(x, y) || 1; o.x = x / q * w.push; o.y = y / q * w.push; const f = (Math.cos(K0.a) * dx + Math.sin(K0.a) * dy) / l; o.boost = w.boost && f > 0.9;
    if (w.ram && f > 0.93) { const gap = l - b0.r - 40; o.ram = gap < 34 + Math.hypot(K0.vx, K0.vy) * 0.05 && K0.ramWait <= 0; }
  }
  function drivethrough(w, C, secs) {
    for (const n of KEEP) k[n] = me[n]; k.ramAsk = 0; k.ramWas = false; const o = m.ball; b.x = o.x; b.y = o.y; b.vx = o.vx; b.vy = o.vy; b.r = o.r; b.m = o.m; let hit = -1, own = -1, v = 0, late = 0; const N = Math.round(secs / STEP);
    for (let n = 0; n < N; n++) {
      const t = n * STEP; hand(hit >= 0 && w.after ? w.after : w, t, k, b, h); if (hit >= 0 && t > hit + 0.12) { h.x *= 0.4; h.y *= 0.4; h.boost = h.ram = false; } drive(k, h, STEP, NONE); rollOn(b, STEP); const v2 = Math.max(Math.hypot(k.vx, k.vy), Math.hypot(b.vx, b.vy)), sub = v2 > 700 ? 2 : 1, q = STEP / sub;
      for (let i = 0; i < sub; i++) { k.x += k.vx * q; k.y += k.vy * q; k.a += k.w * q; b.x += b.vx * q; b.y += b.vy * q; const c = touching(k, b); if (c) { b.x += c.nx * c.pen; b.y += c.ny * c.pen; const e = knock(k, b, c); if (e) { if (hit < 0) hit = t; v = Math.max(v, e.dv); } } wallOff(b); kartWall(k); }
      if (b.x < 0 || b.x > P.L) { own = (b.x < 0 ? 0 : 1) === me.team ? 1 : 0; late = t; break; } if (hit >= 0 && t > hit + 0.25) { late = t; break; } late = t;
    }
    // how good is that?
    const { V, F, foes } = C, size = m.ball.s; let s = 0; const worth = 34 + 15 * pointsOf(size); if (own >= 0) return own ? -170 - worth : worth + 60 - late * 20;
    foresee(b, G); if (G.goal >= 0) { if (G.goal === me.team) s -= (150 + worth) * clamp(1.5 - G.t * 0.35, 0.35, 1); else { let stop = false; for (let j = 0; j < G.n && G.dt * j < G.t; j += 2) for (const f of foes) { const d = Math.hypot(G.x[j] - f.x, G.y[j] - f.y) - 70; if (d < (late + G.dt * j - 0.12) * 330) stop = true; } s += worth * (stop ? 0.45 : 1) + 12 - (late + G.t) * 9; } }
    const j = Math.min(G.n - 1, Math.round(1.1 / G.dt)), ex = (G.goal >= 0 ? b.x : G.x[j]), ey = G.goal >= 0 ? b.y : G.y[j], up = (ex - home) * dir / P.L; s += up * 46 - (up > 0.6 ? Math.abs(ey - CY) * 0.035 : up < 0.3 ? -Math.abs(ey - CY) * 0.03 : 0);
    if (hit >= 0) { s += 7 - hit * 16 - clamp(-b.vx * dir / 350, 0, 1) * (up < 0.4 ? 45 : 14); if (size < V.herd && !C.late && G.goal < 0) { let n = 0; for (const p of m.piles) { if (p.fall > 0.6) continue; for (let i = 0; i < Math.min(G.n, 22); i++) if (Math.hypot(G.x[i] - p.x, G.y[i] - p.y) < b.r + 14) { n++; break; } } s += n * (C.safe ? 22 : 9); } }
    else { const dx = there - b.x, dy = CY - b.y, l = Math.hypot(dx, dy) || 1, bx = b.x - dx / l * 95, by = b.y - dy / l * 95; s -= 12 + Math.hypot(k.x - bx, k.y - by) * 0.055 + Math.max(0, (k.x - b.x) * dir + 20) * 0.07; if (F.goal === me.team) s -= 60; }
    return s;
  }
  return {
    best(C) {
      const { V, rng } = C, b0 = m.ball, toB = Math.atan2(b0.y - me.y, b0.x - me.x), ways = [], dist = Math.hypot(b0.x - me.x, b0.y - me.y), ram = rng() < V.ram && me.ramWait < 0.7, boost = rng() < V.boost && me.boost > 15, add = (o) => ways.push({ a: 0, t: 0, off: 0, push: V.push, ram: false, boost: false, brake: false, what: 'shoot', ...o });
      if (last && last.t > 0) add({ ...last }); for (const off of V.ways > 8 ? [0, 14, -14, 28, -28] : [0, 20, -20]) { add({ off }); if (ram) add({ off, ram }); } if (boost && dist > 170) { add({ boost }); add({ boost, ram }); } add({ push: 0.55, what: 'herd' });
      const secs = clamp(dist / 420 + 0.55, 0.8, 1.5); for (let i = 0; i < V.ways; i++) { const a = toB + (i - (V.ways - 1) / 2) / V.ways * Math.PI * 2 + rng.range(-0.15, 0.15); add({ a, t: 0.22, what: 'round', ram }); if (dist > 150 || V.ways > 8) add({ a, t: clamp(dist / 700, 0.35, 0.7), what: 'round', ram }); } if (V.ways > 8 && Math.hypot(me.vx, me.vy) > 330) for (const q of [2.4, -2.4, 3.1]) add({ a: me.a + q, t: 0.25, brake: true, what: 'round' });
      let top = -1e9, best = ways[0]; for (const w of ways) { let s = drivethrough(w, C, secs) + (w === ways[0] && last && last.t > 0 ? 2.5 : 0); if (V.wild) s += rng.range(-V.wild, V.wild); if (s > top) { top = s; best = w; } } last = best; best.now = 0; best.s = top; if (V.miss) best.off += (rng() + rng() - 1) * V.miss * 90; return best;
    },
    act(w, o, dt) { hand({ ...w, t: w.t }, w.now, me, m.ball, o); w.now += dt; if (w.t > 0) w.t = Math.max(0, w.t - dt), w.now = 0; o.scheme = 'point'; void B; void K; },
  };
}
