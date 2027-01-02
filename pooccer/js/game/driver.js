// A computer driver. It looks at the match now and then (never at what the others are pressing), decides, and pushes the same stick and buttons as a person.
//   const d = createDriver({ match, i, level: 'easy' | 'fair' | 'good', seed });   d.step() before every match.step()
import { PITCH as P, KART as K, BALL as B, pointsOf } from '../core/catalog.js';
import { createLook } from './look.js';
import { createRng } from './rng.js';
import { wrap } from './kart.js';
import { wallAt, OUT, useArena, way, far as path, solids } from './pitch.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), CY = P.W / 2, WRIST = 9;      // WRIST: radians a second (Easy has 30: a slow wrist made it push the ball into its own bowl)
/* think: seconds between looks. miss: how far off it aims, radians. push: how hard it drives. ram: how often it finds the moment. boost: 0 hardly, 1 when it is a good idea. herd: how big it wants the ball before it shoots, when nobody is near. hand: uses the handbrake. mind: before it touches the ball: seconds between looks, how far ahead, how often it does look. */
const LV = {
  easy: { wide: 10, think: 0.24, miss: 0.3, push: 0.76, ram: 0.3, boost: 0, herd: 0, near: 0.86, room: 1e9, mind: [0.08, 0.55, 1] },
  fair: { plan: true, calm: true, wide: 14, think: 0.28, miss: 0.32, push: 0.9, ram: 0.45, boost: 0.4, herd: 3, near: 0.9, room: 0.55, ways: 6, wild: 28, mind: [0.07, 0.6, 1] },
  good: { plan: true, calm: true, wide: 14, think: 0.16, miss: 0.14, push: 0.96, ram: 0.8, boost: 0.7, herd: 5, near: 0.9, room: 0.35, ways: 7, wild: 12, mind: [0.05, 0.65, 1] },
};
export function createDriver({ match: m, i, level = 'fair', seed = 1 }) {
  const V = typeof level === 'object' ? { ...LV[level.like], ...level } : LV[level] || LV.fair, me = m.karts[i], h = m.hands[i], rng = createRng(seed * 7919 + i * 131 + 7), home = me.team ? P.L : 0, there = P.L - home, dir = me.team ? -1 : 1, mates = m.karts.filter((k) => k !== me && k.team === me.team), foes = m.karts.filter((k) => k.team !== me.team);
  let t = rng() * V.think, miss = 0, missT = 0, stuck = 0, backT = 0, backA = 0, want = 0, going = true, ramT = 0, fuss = 0, bold = 0, tx = 0, ty = 0, push = 0, boost = false, brake = false, what = '', avoid = false, plan = null;
  const d = { level, i, get what() { return what; }, get to() { return [tx, ty, push]; } }, reach = (k, x, y) => { const q = path(k.x, k.y, x, y), a = Math.abs(wrap(Math.atan2(y - k.y, x - k.x) - k.a)); return Math.max(0, q - 40) / 470 + a * 0.05 + (k.spin || 0); };
  const look = createLook(m, me, dir, home); const go = (x, y, p = 1, b = false) => { tx = x; ty = y; push = p; boost = b; };
  /** the first moment somebody can be at the ball, by the way it is rolling */
  function meet(k, F) { for (let j = 0; j < F.n; j++) { const T = j * F.dt; if (reach(k, F.x[j], F.y[j]) <= T + 0.06) return j; } return F.n - 1; }

  function think() {
    const b = m.ball, S = K; brake = false; boost = false; avoid = true; plan = null; if (missT <= 0) { missT = rng.range(0.7, 1.6); miss = (rng() + rng() - 1) * V.miss; }
    if (!b.on) { what = 'home'; go(home + dir * P.L * 0.2, CY + (me.i > 1 ? 120 : 0), 0.6); return; }
    const F = m.foresee(), j = meet(me, F), bx = F.x[j], by = F.y[j], mine = j * F.dt; let theirs = 9; for (const k of foes) { if (k.spin > 0.4) continue; theirs = Math.min(theirs, reach(k, b.x, b.y)); }
    // two on a side: one goes, the other holds back
    if (mates.length) { const wrong = Math.abs(bx - home) < P.L * 0.34 ? 1.1 : 0.45; let best = 9; for (const k of mates) best = Math.min(best, reach(k, bx, by) + ((k.x - bx) * dir > 0 ? wrong : 0)); const my = reach(me, bx, by) + ((me.x - bx) * dir > 0 ? wrong : 0); going = my < best + (going ? 0.22 : -0.1) || (my === best && me.i < 2); } else going = true;
    const danger = F.goal === me.team, own = Math.abs(bx - home);
    if (!going && !danger) {
      what = 'hold'; let far = clamp(Math.min(own * 0.45, own - b.r - 60), 42, P.L * 0.42), k = far / Math.max(own, 1), x = home + dir * far; let y = far < 90 ? CY + clamp(by - CY, -58, 58) : CY + (by - CY) * clamp(k + 0.15, 0, 0.75), q = Math.hypot(x - me.x, y - me.y); { const d = wallAt(x, y, K.hw + 12, false); if (d > 0) { x += OUT.x * d; y += OUT.y * d; } } go(x, y, q > 160 ? V.push : q > 40 ? 0.5 : 0, V.boost && q > 520 && me.boost > 50); return;
    }
    if (V.plan) { const r = look.best({ F, theirs, mine, safe: theirs > mine + V.room, late: m.clock < 12 && !m.golden, V, rng, foes }); what = r.what; plan = r; return; }
    if (danger && F.t < 1.9) {      // it is going in
      let at = -1; for (let q = 0; q < F.n; q++) { if ((F.x[q] - home) * dir < 30) break; if (reach(me, F.x[q] - dir * 30, F.y[q]) * 0.95 <= q * F.dt) { at = q; break; } }
      const ahead = (b.x - me.x) * dir > 0; if (ahead || at >= 0) { if (at < 0) at = Math.min(F.n - 1, Math.max(0, Math.round((F.t - 0.12) / F.dt))); what = 'save'; go(F.x[at] - dir * 34, F.y[at], 1, V.boost > 0 && me.boost > 8); avoid = !ahead; if (ahead && Math.hypot(tx - me.x, ty - me.y) < 30) push = 0.3; if (ahead || V.calm) return; }
    }

    // where should it go? into their bowl; or over a pile or two first, if there is time
    let gx = there + dir * 10, gy = CY, herd = false, blocked = false; { const f = foes.reduce((a, k) => (Math.abs(k.x - there) < Math.abs(a.x - there) ? k : a), foes[0]); if (V.sharp && f && Math.abs(f.x - there) < 420) gy = CY + (f.y > CY ? -1 : 1) * Math.max(0, P.mouth - b.r - 14); else gy = clamp(by, CY - P.mouth + b.r + 12, CY + P.mouth - b.r - 12); if (solids()) { const q = way(bx, by, there - dir * 20, CY); if (!q.direct) { gx = q.x; gy = q.y; blocked = true; } } }      // something stands between: the ball goes round it first
    const safe = theirs > mine + V.room, clock = m.clock < 12 && !m.golden; want = m.golden ? 0 : V.herd; if (V.herd && b.s < want && safe && !clock) {
      let best = 1e9; for (const p of m.piles) { if (p.fall > 0.5) continue; const dx = p.x - bx, dy = p.y - by, q = Math.hypot(dx, dy); if (q < 20 || q > 520 || Math.abs(p.x - home) < 220) continue; const a = Math.abs(wrap(Math.atan2(dy, dx) - Math.atan2(by - me.y, bx - me.x))), cost = q + a * 210 + (dx * dir < 0 ? 130 : 0); if (cost < best) { best = cost; gx = p.x; gy = p.y; herd = true; } } if (best > 640) { herd = false; gx = there + dir * 10; gy = CY; }
    }
    if (own < 150 && Math.abs(by - CY) < P.mouth + 70) { herd = false; gx = bx + dir * 60; gy = by + (Math.abs(by - CY) > 40 ? Math.sign(by - CY) : me.y > by ? -1 : 1) * 160; }      // on the line in front of its own bowl: out sideways, there is no room behind it
    let dx = gx - bx, dy = gy - by, l = Math.hypot(dx, dy) || 1; const a0 = Math.atan2(dy, dx) + miss; dx = Math.cos(a0); dy = Math.sin(a0);
    // the place behind it. In a wall: along the wall then
    const back = b.r + 40 + 26, wide = own < 420 && V.herd === 0 ? 24 : 0; let sx = bx - dx * back, sy = by - dy * back; const w = wallAt(sx, sy, K.hw + 4, false); if (w > 0) { sx += OUT.x * w; sy += OUT.y * w; const q = Math.hypot(bx - sx, by - sy) || 1; dx = (bx - sx) / q; dy = (by - sy) / q; if (dx * dir < -0.5) { dx = dir * 0.3; } }
    const rx = me.x - bx, ry = me.y - by, rl = Math.hypot(rx, ry) || 1, behind = -(rx * dx + ry * dy) / rl, off = rx * -dy + ry * dx;
    if (bold > 0) { what = 'dig'; avoid = false; go(bx - dir * 14, by, 1); return; }      // it has fussed about long enough round a ball in a corner: straight into it, whatever comes of it
    if (behind > V.near - clamp((rl - 110) / 900, 0, 0.12) || (behind > 0.75 && rl > 330)) {      // lined up: through it
      what = herd ? 'herd' : 'shoot'; avoid = false; const k = clamp((rl - 60) / 200, 0, 1), px = bx - dx * (b.r + 30) * k + dx * 10, py = by - dy * (b.r + 30) * k + dy * 10, side = clamp(off * 0.55, -34, 34) * (1 - k); go(px + -dy * side, py + dx * side, herd ? Math.min(V.push, 0.8) : V.push, !herd && V.boost > 0 && me.boost > 24 && (rl > 230 || theirs < mine + 0.3) && behind > 0.94 && rng() < V.boost + 0.2);
      const f = Math.cos(me.a) * dx + Math.sin(me.a) * dy, gap = Math.hypot(b.x - me.x, b.y - me.y) - b.r - 40, v = me.vx * dx + me.vy * dy - b.vx * dx - b.vy * dy, clear = Math.abs(there - b.x) < P.L * 0.72 || own < 420 || theirs < 0.5; if (!herd && f > 0.95 && behind > 0.93 && gap < 24 + Math.max(0, v) * 0.1 && gap > -6 && clear && me.ramWait <= 0 && rng() < V.ram * (V.think / 0.12)) ramT = 0.1;
      if (V.sharp && !herd && me.sliding === false && Math.abs(wrap(Math.atan2(ty - me.y, tx - me.x) - me.a)) > 2 && Math.hypot(me.vx, me.vy) > 330) brake = true;
    } else {      // the wrong side of it: round it, never through it
      what = 'round'; let x = sx, y = sy; const ux = sx - me.x, uy = sy - me.y, ul = Math.hypot(ux, uy) || 1, q = clamp((rx * -ux + ry * -uy) / (ul * ul), 0, 1), nx = me.x + ux * q - bx, ny = me.y + uy * q - by, clear = b.r + 40 + wide; if (Math.hypot(nx, ny) < clear) { const s = off >= 0 ? 1 : -1; let ox = -dy * s, oy = dx * s; x = bx + ox * (clear + 26) - dx * 20; y = by + oy * (clear + 26) - dy * 20; const e = wallAt(x, y, K.hw, false); if (e > 34) { ox = -ox; oy = -oy; x = bx + ox * (clear + 26); y = by + oy * (clear + 26); } }
      const q2 = Math.hypot(x - me.x, y - me.y); go(x, y, V.push * clamp(q2 / 90, 0.55, 1), V.boost > 0 && q2 > 420 && me.boost > 30 && (me.x - bx) * dir > 0); if (V.hand && Math.abs(wrap(Math.atan2(y - me.y, x - me.x) - me.a)) > 1.9 && Math.hypot(me.vx, me.vy) > 330) brake = true;
    }
    // a can on the way, for those who use them
    if (V.boost && me.boost < 40 && what === 'round' && theirs > mine + 0.8) for (const c of m.cans) if (c.on && Math.hypot(c.x - me.x, c.y - me.y) < 200) { go(c.x, c.y, 1); break; }
    void S; void l; void pointsOf;
  }
  // whatever it is up to: before a touch that would send the ball home it steers aside
  let mindT = 0, aside = false; const A = { x: 0, y: 0, boost: false, ram: false, brake: false };
  d.step = () => {
    useArena(m.arena); steer(); if (m.phase !== 'play' || !m.ball.on || me.spin > 0 || bold > 0) { aside = false; hand(); return; }
    if ((mindT -= m.dt) <= 0) { mindT = V.mind[0]; Object.assign(A, { x: h.x, y: h.y, boost: h.boost, ram: h.ram, brake: h.brake }); aside = rng() < V.mind[2] && look.mind(A, V.mind[1], V.mind[3]); }
    if (aside) { h.x = A.x; h.y = A.y; h.boost = A.boost; h.ram = A.ram; h.brake = A.brake; } hand();
  };
  /** a thumb needs a moment to go from one side of a stick to the other, so theirs does too: without this they turn on the ball so well that nothing gets past them */
  let had = 0; function hand() { const l = Math.hypot(h.x, h.y); if (l < 0.05) return; const a = Math.atan2(h.y, h.x), e = wrap(a - had), most = (level === 'easy' ? 30 : WRIST) * m.dt; had = Math.abs(e) > most ? had + Math.sign(e) * most : a; h.x = Math.cos(had) * l; h.y = Math.sin(had) * l; }
  function steer() {
    const dt = m.dt; missT -= dt; h.scheme = 'point'; if (m.phase === 'count' || m.phase === 'over') { h.x = h.y = 0; h.boost = h.ram = h.brake = false; t = 0.03 + rng() * V.think; return; }
    if ((t -= dt) <= 0) { t += V.think; think(); }
    bold -= dt; if (what === 'round' && m.ball.on && Math.hypot(m.ball.vx, m.ball.vy) < 40 && Math.hypot(m.ball.x - me.x, m.ball.y - me.y) < 240) { if ((fuss += dt) > 1.8) { fuss = 0; bold = 0.9; } } else if (what !== 'round') fuss = Math.max(0, fuss - dt);
    // stuck against something: back out, towards the middle
    const v = Math.hypot(me.vx, me.vy); if ((plan || push > 0.4) && v < 34 && me.spin <= 0) { if ((stuck += dt) > 0.55 && backT <= 0) { backT = 0.45; stuck = 0; const q = way(me.x, me.y, m.spot.x, m.spot.y); backA = Math.atan2(q.y - me.y, q.x - me.x) + rng.range(-0.7, 0.7); } } else stuck = Math.max(0, stuck - dt * 2);
    if (backT > 0) { backT -= dt; h.x = Math.cos(backA); h.y = Math.sin(backA); h.boost = h.ram = h.brake = false; return; }
    if (plan) { look.act(plan, h, dt); return; }
    const to = way(me.x, me.y, tx, ty); let dx = to.x - me.x, dy = to.y - me.y, l = Math.hypot(dx, dy) || 1; const p = l < 14 && to.direct ? 0 : push; dx /= l; dy /= l;
    // on its way round the ball: never into it
    if (avoid && m.ball.on && p) { const b = m.ball, qx = b.x + b.vx * 0.12 - me.x - me.vx * 0.12, qy = b.y + b.vy * 0.12 - me.y - me.vy * 0.12, q = Math.hypot(qx, qy) || 1, clear = b.r + 40 + V.wide + (V.calm && (me.x - b.x) * dir > 0 ? 16 : 0), in_ = (dx * qx + dy * qy) / q; if (q < clear + 40 && in_ > 0.1 && l > q - clear) { const s = dx * -qy + dy * qx > 0 ? 1 : -1, k = clamp((clear + 40 - q) / 46, 0, 1); let nx = -qy / q * s - qx / q * 0.25 * k, ny = qx / q * s - qy / q * 0.25 * k; nx = dx * (1 - k) + nx * k; ny = dy * (1 - k) + ny * k; const n = Math.hypot(nx, ny) || 1; dx = nx / n; dy = ny / n; } }
    h.x = dx * p; h.y = dy * p; h.boost = boost; h.brake = brake; h.ram = ramT > 0; ramT -= dt; void B;
  }
  return d;
}
