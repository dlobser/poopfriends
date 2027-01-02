// Looking ahead, for the better drivers: a handful of ways to go on ("that way for a moment, then at the ball"), each driven through in the head with the real
// kart and the real ball for about a second, and the one that ends best is taken. It knows only what is on the floor, never what anybody is pressing.
import { PITCH as P, KART as K, BALL as B, RULE, pointsOf } from '../core/catalog.js';
import { createKart, createHand, drive } from './kart.js';
import { createBall, rollOn, wallOff, createForesight, foresee } from './ball.js';
import { touching, knock, kartWall } from './hits.js';
import { way, far, solids } from './pitch.js';
const CY = P.W / 2, STEP = 1 / 40, NONE = () => {}, clamp = (v, a, b) => (v < a ? a : v > b ? b : v); void RULE;
const KEEP = ['x', 'y', 'a', 'vx', 'vy', 'w', 'boost', 'boosting', 'reverse', 'ram', 'ramWait', 'spin', 'spinDir', 'proof', 'grip', 'kick', 'sliding', 'slideT', 'slideTop', 'slideV'];

export function createLook(m, me, dir, home) {
  const k = createKart(me.i, {}), b = createBall(), h = createHand(), G = createForesight(1 / 12, 2), W = createForesight(1 / 10, 4), there = P.L - home; let last = null;
  // the way round what stands on the floor, looked up now and then while driving through in the head and every time when it is for real
  const turnAt = { x: 0, y: 0, direct: true }; let ask = 0; const to = (K0, x, y) => { if (ask <= 0) { const q = way(K0.x, K0.y, x, y); turnAt.x = q.x; turnAt.y = q.y; turnAt.direct = q.direct; } return turnAt; };
  /** home past the ball: to a place between it and the bowl, by its side s (-1, 1), clear of it all the way */
  function round(K0, b0, o, s) {
    const lead = clamp(Math.hypot(b0.x - K0.x, b0.y - K0.y) / 700, 0, 0.4), bx = b0.x + b0.vx * lead, by = b0.y + b0.vy * lead, dh = Math.abs(home - bx), clear = b0.r + (dh < 420 ? 88 : 62), gap = Math.min(110, Math.max(20, dh - 45)), past = (bx - K0.x) * dir; let x = bx - dir * gap, y = by + (CY - by) * clamp(gap / Math.max(dh, 1), 0, 1);
    if (past < clear * 0.6) { x = bx + dir * (past < -clear ? 10 : -clear * 0.8); y = by + s * clear; if (y < K.hw + 8 || y > P.W - K.hw - 8) y = by - s * clear; }
    let p = 0; if (solids()) { const q = to(K0, x, y); if (!q.direct) { x = q.x; y = q.y; p = 1; } } const dx = x - K0.x, dy = y - K0.y, l = Math.hypot(dx, dy) || 1; p = Math.max(p, clamp(l / 70, 0.25, 1)); o.x = dx / l * p; o.y = dy / l * p;
  }
  /** what the stick does t seconds into a way: { a, t: that way for so long; then at the ball, `off` to its side; ram, boost, brake } */
  function hand(w, t, K0, b0, o) {
    if (w.round) { round(K0, b0, o, w.round); o.boost = w.boost && Math.cos(K0.a) * o.x + Math.sin(K0.a) * o.y > 0.9; o.ram = o.brake = false; return; }
    o.brake = !!w.brake && t < w.t; o.ram = false; if (t < w.t) { o.x = Math.cos(w.a); o.y = Math.sin(w.a); o.boost = false; return; }
    const lead = clamp((Math.hypot(b0.x - K0.x, b0.y - K0.y) - b0.r - 40) / Math.max(200, Math.hypot(K0.vx - b0.vx, K0.vy - b0.vy)), 0, 0.8); let dx = b0.x + b0.vx * lead - K0.x, dy = b0.y + b0.vy * lead - K0.y; if (solids()) { const q = to(K0, K0.x + dx, K0.y + dy); if (!q.direct) { dx = q.x - K0.x; dy = q.y - K0.y; const n = Math.hypot(dx, dy) || 1; o.x = dx / n; o.y = dy / n; o.boost = false; return; } } const l = Math.hypot(dx, dy) || 1, x = dx - dy / l * w.off, y = dy + dx / l * w.off, q = Math.hypot(x, y) || 1; o.x = x / q * w.push; o.y = y / q * w.push; const f = (Math.cos(K0.a) * dx + Math.sin(K0.a) * dy) / l; o.boost = w.boost && f > 0.9;
    if (w.ram && f > 0.93) { const gap = l - b0.r - 40; o.ram = gap < 34 + Math.hypot(K0.vx, K0.vy) * 0.05 && K0.ramWait <= 0; }
  }
  function drivethrough(w, C, secs) {
    for (const n of KEEP) k[n] = me[n]; k.ramAsk = 0; k.ramWas = false; const o = m.ball; b.x = o.x; b.y = o.y; b.vx = o.vx; b.vy = o.vy; b.r = o.r; b.m = o.m; let hit = -1, blind = 0, own = -1, v = 0, late = 0; const N = Math.round(secs / STEP);
    for (let n = 0; n < N; n++) {
      const t = n * STEP; ask = n % 6; hand(hit >= 0 && w.after ? w.after : w, t, k, b, h); if (hit >= 0 && t > hit + 0.12) { h.x *= 0.4; h.y *= 0.4; h.boost = h.ram = false; } drive(k, h, STEP, NONE); rollOn(b, STEP); const v2 = Math.max(Math.hypot(k.vx, k.vy), Math.hypot(b.vx, b.vy)), sub = v2 > 700 ? 2 : 1, q = STEP / sub;
      for (let i = 0; i < sub; i++) { k.x += k.vx * q; k.y += k.vy * q; k.a += k.w * q; b.x += b.vx * q; b.y += b.vy * q; const c = touching(k, b); if (c) { b.x += c.nx * c.pen; b.y += c.ny * c.pen; const e = knock(k, b, c); if (e) { if (hit < 0) { hit = t; blind = (k.x - b.x) * dir > b.r * 0.3 && Math.abs(b.x - home) < 300 ? 1 : 0; } v = Math.max(v, e.dv); } } wallOff(b); kartWall(k); }
      if (b.x < 0 || b.x > P.L) { own = (b.x < 0 ? 0 : 1) === me.team ? 1 : 0; late = t; break; } if (hit >= 0 && t > hit + 0.25) { late = t; break; } late = t;
    }
    ask = 0; // how good is that?
    const { V, F, foes } = C, size = m.ball.s; let s = 0; const worth = 34 + 15 * pointsOf(size); if (own >= 0) return own ? -170 - worth : worth + 60 - late * 20;
    foresee(b, G); if (G.goal >= 0) { if (G.goal === me.team) s -= (150 + worth) * clamp(1.5 - G.t * 0.35, 0.35, 1); else { let stop = false; for (let j = 0; j < G.n && G.dt * j < G.t; j += 2) for (const f of foes) { const d = Math.hypot(G.x[j] - f.x, G.y[j] - f.y) - 70; if (d < (late + G.dt * j - 0.12) * 330) stop = true; } s += worth * (stop ? 0.45 : 1) + 12 - (late + G.t) * 9; } }
    const j = Math.min(G.n - 1, Math.round(1.1 / G.dt)), ex = (G.goal >= 0 ? b.x : G.x[j]), ey = G.goal >= 0 ? b.y : G.y[j], up = ahead(ex, ey); s += up * 46 - (up > 0.6 ? Math.abs(ey - CY) * 0.035 : up < 0.3 ? -Math.abs(ey - CY) * 0.03 : 0);
    if (blind && F.goal !== me.team) s -= 50 * clamp(1.4 - Math.abs(b.y - CY) / 330, 0.3, 1);      // at the ball from upfield, in front of our own bowl: a hair off and it is in
    if (hit >= 0) { s += 7 - hit * 16 - clamp(-b.vx * dir / 350, 0, 1) * (up < 0.4 ? 45 : 14); if (size < V.herd && !C.late && G.goal < 0) { let n = 0; for (const p of m.piles) { if (p.fall > 0.6) continue; for (let i = 0; i < Math.min(G.n, 22); i++) if (Math.hypot(G.x[i] - p.x, G.y[i] - p.y) < b.r + 14) { n++; break; } } s += n * (C.safe ? 22 : 9); } }
    else { const q = solids() ? way(b.x, b.y, there, CY) : null, dx = (q ? q.x : there) - b.x, dy = (q ? q.y : CY) - b.y, l = Math.hypot(dx, dy) || 1, bx = b.x - dx / l * 95, by = b.y - dy / l * 95; s -= 12 + far(k.x, k.y, bx, by) * 0.055 + Math.max(0, (k.x - b.x) * dir + 20) * 0.07; if (F.goal === me.team) s -= 60; }
    return s;
  }
  /** how far up the ball is, 0 at home .. 1 in their bowl: by the way it would have to roll */
  function ahead(x, y) { if (!solids()) return (x - home) * dir / P.L; const a = far(x, y, there, CY), b = far(x, y, home, CY); return b / Math.max(1, a + b); }
  const others = m.karts.filter((q) => q !== me).map((q) => ({ q, k: createKart(q.i, {}), on: false }));
  let roomy = 5, ghost = false; const o2 = createHand(), ASIDE = [[0.5, 1, false], [-0.5, 1, false], [1, 1, false], [-1, 1, false], [1.6, 1, false], [-1.6, 1, false], [0, 0, false], [2.4, 1, false], [-2.4, 1, false], [Math.PI, 1, false], [0, 0, true], [1.6, 1, true], [-1.6, 1, true]];
  /** how much a push held for secs harms us by touching the ball: 0 not at all .. 4 into our own bowl */
  function harm(x, y, boost, ram, brake, secs, was, vh) {
    for (const n of KEEP) k[n] = me[n]; k.ramAsk = 0; k.ramWas = false; const o = m.ball; b.x = o.x; b.y = o.y; b.vx = o.vx; b.vy = o.vy; b.r = o.r + roomy; b.m = o.m; o2.x = x; o2.y = y; o2.boost = boost; o2.ram = ram; o2.brake = brake; let hit = -1, up = false; const N = Math.ceil(secs * 60); for (const e of others) { const q = e.q; e.on = Math.hypot(q.x - o.x, q.y - o.y) < 330 || Math.hypot(q.x - me.x, q.y - me.y) < 200; if (e.on) for (const n of KEEP) e.k[n] = q[n]; }
    for (let n = 0; n < N; n++) {
      drive(k, o2, 1 / 60, NONE); rollOn(b, 1 / 60); k.x += k.vx / 60; k.y += k.vy / 60; k.a += k.w / 60; b.x += b.vx / 60; b.y += b.vy / 60; for (const e of others) if (e.on) { const q = e.k; q.x += q.vx / 60; q.y += q.vy / 60; const c = touching(q, b); if (c) { b.x += c.nx * c.pen; b.y += c.ny * c.pen; knock(q, b, c); } }      // the others just roll on as they go now
      const c = ghost ? null : touching(k, b); if (c) { b.x += c.nx * c.pen; b.y += c.ny * c.pen; const e = knock(k, b, c); if (e && e.dv > 4 && hit < 0) { hit = n; up = (k.x - b.x) * dir > b.r * 0.3; } } wallOff(b); kartWall(k);
      if (hit >= 0 && ((b.x < 0 || b.x > P.L) || n > hit + 3)) break;
    }
    if (hit < 0) return 0; const soon = 1 - hit / N * 0.3; if (b.x < 0 || b.x > P.L) return (b.x < 0 ? 0 : 1) === me.team ? 4 * soon : 0; foresee(b, W); const now = -b.vx * dir; if (W.goal === me.team) return (was ? (now > vh + 20 ? 1.5 : 0) : 4) * soon;
    const dh = Math.abs(b.x - home), off = b.y - CY; if (up && !was && dh < 220 && Math.abs(off) < P.mouth + 170 && !(Math.abs(off) > P.mouth * 0.7 && off * b.vy > 0)) return 0.9 * soon;      // from upfield, and not clearly away from the mouth
    if (dh < 260 && Math.abs(b.y - CY) < P.mouth + 90 && now > 15 && now > vh + 8) return (1 + Math.min(1, now / 250)) * soon;      // in front of the bowl: not even a nudge
    return dh < P.L * 0.36 && now > 90 && now > vh + 30 ? Math.min(2, now / 250) * soon : 0;
  }
  return {
    best(C) {
      const { V, rng } = C, b0 = m.ball, toB = Math.atan2(b0.y - me.y, b0.x - me.x), ways = [], dist = Math.hypot(b0.x - me.x, b0.y - me.y), ram = rng() < V.ram && me.ramWait < 0.7, boost = rng() < V.boost && me.boost > 15, add = (o) => ways.push({ a: 0, t: 0, off: 0, push: V.push, ram: false, boost: false, brake: false, what: 'shoot', ...o });
      if (last && last.t > 0) add({ ...last }); for (const off of V.ways > 8 ? [0, 14, -14, 28, -28] : [0, 20, -20]) { add({ off }); if (ram) add({ off, ram }); } if (boost && dist > 170) { add({ boost }); add({ boost, ram }); } add({ push: 0.55, what: 'herd' }); if ((b0.x - me.x) * dir < 60) for (const s of [-1, 1]) { add({ round: s, what: 'round' }); if (boost) add({ round: s, boost, what: 'round' }); }
      const secs = clamp(dist / 420 + 0.55, 0.8, 1.5); for (let i = 0; i < V.ways; i++) { const a = toB + (i - (V.ways - 1) / 2) / V.ways * Math.PI * 2 + rng.range(-0.15, 0.15); add({ a, t: 0.22, what: 'round', ram }); if (dist > 150 || V.ways > 8) add({ a, t: clamp(dist / 700, 0.35, 0.7), what: 'round', ram }); } if (V.ways > 8 && Math.hypot(me.vx, me.vy) > 330) for (const q of [2.4, -2.4, 3.1]) add({ a: me.a + q, t: 0.25, brake: true, what: 'round' });
      let top = -1e9, best = ways[0]; for (const w of ways) { let s = drivethrough(w, C, secs) + (w === ways[0] && last && last.t > 0 ? 2.5 : 0); if (V.wild) s += rng.range(-V.wild, V.wild); if (s > top) { top = s; best = w; } } last = best; best.now = 0; best.s = top; if (V.miss) best.off += (rng() + rng() - 1) * V.miss * 90; return best;
    },
    /** Would the next moment, going on with o, knock the ball towards our own bowl? Then o becomes the nearest push that does not. -> true if it had to. */
    mind(o, secs, room = 5) {
      if (o.x === 0 && o.y === 0 && Math.hypot(me.vx, me.vy) < 30) return false; const b0 = m.ball; if (Math.hypot(b0.x - me.x, b0.y - me.y) > b0.r + 60 + (Math.hypot(me.vx, me.vy) + Math.hypot(b0.vx, b0.vy) + 200) * secs) return false;
      roomy = room;  ghost = true; harm(0, 0, false, false, false, secs, false, 0); ghost = false; const bvh = -b.vx * dir, bgo = (b.x < 0 || b.x > P.L) ? (b.x < 0 ? 0 : 1) === me.team : foresee(b, W).goal === me.team; let bad = harm(o.x, o.y, o.boost, o.ram, o.brake, secs, bgo, bvh); if (bad <= 0) return false;
      const a = o.x || o.y ? Math.atan2(o.y, o.x) : me.a; let bx = o.x, by = o.y, bh = o.brake, found = false; for (const [q, l, hb] of ASIDE) { const x = Math.cos(a + q) * l, y = Math.sin(a + q) * l, e = harm(x, y, false, false, hb, secs, bgo, bvh) + 0.02; if (e < bad) { bad = e; bx = x; by = y; bh = hb; found = true; if (e < 0.03) break; } }
      if (found) { o.x = bx; o.y = by; o.brake = bh; } o.boost = o.ram = false; return true;
    },
    act(w, o, dt) { ask = 0; hand({ ...w, t: w.t }, w.now, me, m.ball, o); w.now += dt; if (w.t > 0) w.t = Math.max(0, w.t - dt), w.now = 0; o.scheme = 'point'; void B; void K; },
  };
}
