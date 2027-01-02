// A computer player: good enough to show the game and to test it. It only writes w.hands[k]. It hoses down what follows it, and now and then leads one under a sweet.
//   const b = createBot({ world, k, seed, drop: how fond it is of sweets, 0..1, slow: steps between two thoughts });   b.step() before every w.step()
import { FIELD as F, MAT, HERO as H, SWEET as S, KINDS, FIZZ, BIG, DROPS, needOf } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function createBot({ world: w, k = 0, seed = 1, drop = 0.85, slow = 5 } = {}) {
  const rng = createRng(mix(seed, k, 31)), hand = w.hands[k], h = w.heroes[k]; let wait = 0, plan = null, noPlan = 0, cake = 0, aimA = null, still = 0, lx = 0, ly = 0, jog = 0, jogA = 0, big = 0, used = 0;
  /** a snail that looks his way: lumps are wasted on it */
  const shell = (c) => c.kind === 'snail' && c.daze <= 0 && Math.abs(wrap(c.a - Math.atan2(h.y - c.y, h.x - c.x))) < 1.15;
  const go = (a, poop = false) => { hand.x = Math.cos(a); hand.y = Math.sin(a); hand.poop = poop; }, stop = (poop = false) => { hand.x = hand.y = 0; hand.poop = poop; }, dist = (o) => Math.hypot(o.x - h.x, o.y - h.y), to = (x, y) => Math.atan2(y - h.y, x - h.x), sees = (o) => w.grid.clear(h.x, h.y, o.x, o.y, 5);
  /** the best way away from everything that is after him */
  function away(threats) {
    let best = -1e9, b = 0; for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, dx = Math.cos(a), dy = Math.sin(a), X = h.x + dx * 90, Y = h.y + dy * 90; if (X < 24 || X > F.W - 24 || Y < F.air - 22 || Y > F.H - 24) continue; let s = 0; for (const c of threats) { const d = dist(c), t = Math.hypot(c.x - X, c.y - Y); s += (t - d) * 160 / Math.max(50, d) - (t < 60 ? 80 : 0); } w.grid.ahead(h.x, h.y, dx, dy, H.eat); s += (w.grid.pace(H.speed) - 100) * 0.35;
      for (const q of w.sweets) { const t = Math.hypot(q.x - X, q.y - Y); if (t < 80) s -= 90 - t; if (q.state !== 'rest' && Math.abs(q.x - X) < 60 && Y > q.y) s -= 200; } for (const o of w.heroes) if (o !== h && o.state === 'up') { const t = Math.hypot(o.x - X, o.y - Y); if (t < 130) s -= (130 - t) * 0.6; } if (aimA != null) s -= Math.abs(wrap(a - aimA)) * 9; if (s > best) { best = s; b = a; }
    } aimA = b; return b;
  }
  /** straight at a place, but not through or under a sweet he does not mean */
  function toward(x, y, mind = true) {
    let a = to(x, y); if (mind) for (const q of w.sweets) { const d = Math.hypot(q.x - h.x, q.y + 20 - h.y); if (d < 120 && Math.hypot(x - h.x, y - h.y) > d - 30) { const b = to(q.x, q.y + 20), o = wrap(a - b); if (Math.abs(o) < 0.95) a = b + (o < 0 ? -1 : 1) * 1.05; } } return a;
  }
  function think() {
    const live = w.creatures.filter((c) => c.state !== 'wait' && c.state !== 'lurk'), risky = live.filter((c) => c.daze < 0.5 && !(c.state === 'tired' && c.t > 0.5) && (c.coat < 1 || (c.shedT < 0.4 && c.coat < 2)));
    hand.push = big > 0; if (big > 0) { big -= slow; hand.x = hand.y = 0; hand.poop = false; if (big <= 0) hand.push = false; return; }
    for (const q of w.sweets) { const d = dist(q); if (q.state === 'fuse' && d < DROPS.popper.hurts + 40) return go(away([q])); if (q.state === 'roll' && d < 190 && (h.x - q.x) * q.dir > 0 && Math.abs(h.y - q.y) < 46) return go(h.y > q.y && h.y < F.H - 80 ? Math.PI / 2 : -Math.PI / 2); }
    for (const c of live) if (c.kind === 'lurker' && (c.state === 'aim' || c.state === 'lunge')) { const X = h.x - c.x, Y = h.y - c.y, o = X * -Math.sin(c.fa) + Y * Math.cos(c.fa); if (Math.hypot(X, Y) < 300 && Math.abs(o) < 52) { let s = o < 0 ? -1 : 1; const Y2 = h.y + Math.cos(c.fa) * s * 70, X2 = h.x - Math.sin(c.fa) * s * 70; if (Y2 < F.air - 22 || Y2 > F.H - 24 || X2 < 24 || X2 > F.W - 24) s = -s; return go(Math.atan2(Math.cos(c.fa) * s, -Math.sin(c.fa) * s)); } }
    for (const q of w.sweets) if ((q.state === 'wobble' || q.state === 'fall' || q.state === 'hop') && q.type !== 'mallow' && h.y > q.y - 10 && Math.abs(h.x - q.x) < q.r + H.r + 8 && h.y - q.y < 420) { const right = h.x - q.x + (h.moving ? Math.sign(h.vx) * 22 : 0) >= 0; return go((right && h.x < F.W - 70) || h.x < 70 ? 0 : Math.PI); }
    for (const c of live) if (c.kind === 'fizzer' && (c.state === 'warn' || c.state === 'fizz')) { const X = h.x - c.x, Y = h.y - c.y, dx = Math.cos(c.fa), dy = Math.sin(c.fa), t = X * dx + Y * dy, o = X * -dy + Y * dx; if (t > 0 && t < FIZZ.range + 20 && Math.abs(o) < 45) { if (h.gut.length && c.state === 'warn' && c.t > 0.3 && Math.hypot(X, Y) < 230 && Math.abs(wrap(h.a + Math.PI - Math.atan2(-Y, -X))) < 0.6) return stop(true); let s = o < 0 ? -1 : 1; const Yn = h.y + dx * s * 70, Xn = h.x - dy * s * 70; if (Yn < F.air - 22 || Yn > F.H - 24 || Xn < 24 || Xn > F.W - 24) s = -s; return go(Math.atan2(dx * s, -dy * s)); } }
    let near = null, d = 1e9; for (const c of live) { const q = dist(c); if (q < d) { d = q; near = c; } } if (near && shell(near) && d < 320 && d > 75 && h.gut.length >= BIG.cost && sees(near)) { big = 48; hand.push = true; hand.x = hand.y = 0; hand.poop = false; return; }
    if (h.item && used <= 0 && live.some((c) => dist(c) < 190 && !c.daze) && (h.item.what !== 'bell' || risky.length > 1)) { hand.use = true; used = 120; } if (used > 0) used -= slow;
    const danger = risky.filter((c) => dist(c) < 200 || (c.kind !== 'mite' && dist(c) < 230));
    if (noPlan > 0) noPlan -= slow; if (plan && (plan.t += slow) > 620) plan = null;
    if (plan) {      // lead it under the sweet
      const q = plan.s, c = plan.c; if (!w.sweets.includes(q) || c.gone || !live.includes(c) || (plan.leg === 0 && q.state !== 'rest')) plan = null;
      else {
        const y = q.y + q.r + H.eat + 1, A = q.x - plan.side * 92, B = q.x + plan.side * 175, dc = dist(c); if (danger.some((o) => o !== c && dist(o) < 95)) plan = null;
        else if (plan.leg === 0) { if (dc < 80) plan = null; else { const P = plan.near ? A : Math.max(40, Math.min(F.W - 40, q.x - plan.side * 230)); if (Math.hypot(P - h.x, y - h.y) > 9) return go(to(P, y)); if (plan.near) plan.leg = 1; else { plan.near = true; return go(to(A, y)); } } }      // first a straight stretch of tunnel for it to come along, then wait close by
        if (plan && plan.leg === 1) { const net = w.nav.net(c.kind, c.taste, [h], w.tick), eta = w.nav.time(net, c.x, c.y) * KINDS[c.kind].open / Math.max(40, c.speed || 150), v = Math.max(90, KINDS[c.kind].open * w.rise), T = 1.66 - 92 / v, ahead = live.some((o) => (o.x - h.x) * plan.side > 10 && Math.abs(o.y - h.y) < 120 && dist(o) < 260); if (ahead || eta < T - 0.35 || dc < 80) plan = null; else if (eta > T) return stop(); else plan.leg = 2; }
        if (plan && plan.leg === 2 && live.some((o) => (o.x - h.x) * plan.side > 0 && dist(o) < 110)) plan = null;
        if (plan && plan.leg === 2) { const under = Math.abs(c.x - q.x) < 34 && q.state === 'wobble' && c.coat < 3 && c.hold < 0.1; if (Math.abs(B - h.x) > 10) return go(to(B, y), under); if (q.state === 'wobble' && dc > 60 && (c.x - q.x) * plan.side < 40) return stop(under); plan = null; noPlan = 60; }      // a lump or two holds it there until the sweet comes down
      }
    }
    if (near && (danger.length || d < 200)) {
      const v = near.coat < needOf(near.kind) && d < 275 && sees(near) && !shell(near); if (v && h.gut.length && d > 70 && near.kind !== 'fizzer' && danger.length < 2 && (near.coat || d > 130)) return stop(true); if (danger.length || d < 90) { if (danger.length) return go(away(danger), v && Math.abs(wrap(aimA + Math.PI - to(near.x, near.y))) < 0.9); if (v) return stop(true); }
      if (v) return stop(h.gut.length > 0); if (d < 130) return go(away([near]));
    }
    aimA = null;
    if (!plan && noPlan <= 0 && live.length && rng() < 0.3 && w.sweets.length) { noPlan = 90; if (rng() < drop) { const c = near, q = w.sweets.filter((s) => s.state === 'rest' && s.type !== 'mallow' && s.type !== 'popper' && Math.hypot(s.x - h.x, s.y - h.y) < 420 && s.x > 200 && s.x < F.W - 200).sort((a, b) => dist(a) - dist(b))[0]; if (q && d > 170 && d < 620) { plan = { s: q, c, side: h.x < q.x ? 1 : -1, leg: 0, t: 0 }; return; } } }
    const bits = [...w.nuggets, ...w.treats.filter((t) => t.seen), ...w.things.filter((t) => t.food || !h.item)].sort((a, b) => dist(a) - dist(b))[0]; if (bits && dist(bits) < 260 && d > 220) return go(toward(bits.x, bits.y));
    if (h.gut.length < 10) { const a = w.grid.at(h.x + h.vx * 0.15, h.y + 34) ? Math.PI / 2 : h.x < F.W / 2 ? 0 : Math.PI; return go(a); }
    let goal = null, g = 1e9; for (const c of w.creatures) { const q = dist(c) + (w.heroes.some((o) => o !== h && o.state === 'up' && Math.hypot(o.x - c.x, o.y - c.y) < dist(c)) ? 500 : 0); if (q < g) { g = q; goal = c; } } g = goal ? dist(goal) : g; if (!goal) { return bits ? go(toward(bits.x, bits.y)) : stop(); } if (goal.state === 'wait' && g < 210 && sees(goal)) return stop(true); if (goal.state !== 'wait' && goal.state !== 'lurk' && g < 230 && ((goal.still || 0) < 1 || sees(goal)) && goal.kind !== 'plasterer') return h.y < F.air ? go(Math.PI / 2) : stop(); return go(toward(goal.x, goal.y));
  }
  return { get plan() { return plan; }, step() { hand.use = false;
    if (h.state !== 'up' || w.phase === 'serve') { big = 0; hand.push = false; return stop(); } if (w.n !== cake) { cake = w.n; plan = null; noPlan = 0; } if (--wait > 0) return; wait = slow; if (jog > 0) { jog -= slow; return go(jogA); } think();
    if (Math.hypot(h.x - lx, h.y - ly) > 12) { lx = h.x; ly = h.y; still = 0; } else if ((still += slow) > 240) { still = 0; jog = 40; jogA = rng.range(0, 6.28); plan = null; }
  } };
}
