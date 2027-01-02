// A match: the clock, the score, kick-offs, piles, cans, and one step of everything. Pure: no page, no Math.random, always RULE.hz steps a second.
//   const m = createMatch({ seats: [{ who: 'person' | 'cpu', friend }, ...2 or 4], mins, seed, arena });   arena: an id of core/arenas.js
//    write m.hands[i]; m.step(); read m.events (this step's only)
// Seats and karts: 0 and 2 defend the left goal (x = 0), 1 and 3 the right one.
import { PITCH as P, KART as K, BALL as B, PILE, CAN, RULE as R, SPOTS, pointsOf } from '../core/catalog.js';
import { createRng } from './rng.js';
import { createKart, createHand, stand, drive } from './kart.js';
import { createBall, sizeBall, rollOn, wallOff, foresee, createForesight } from './ball.js';
import { touching, knock, kartWall, kartKart } from './hits.js';
import { wallAt, OUT, useArena, way, WAY } from './pitch.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), DT = 1 / R.hz, CY = P.W / 2, CX = P.L / 2;
export function createMatch({ seats = [{ who: 'cpu' }, { who: 'cpu' }], mins = 3, seed = 1, arena = 'washroom' } = {}) {
  const A = useArena(arena), place = A.D, spot = { x: CX, y: CY };
  const rng = createRng(seed), n = seats.length, karts = seats.map((s, i) => createKart(i, s)), hands = karts.map(createHand), ball = createBall(), piles = [], events = [], F = createForesight(), shotF = createForesight(1 / 30, 2.6);
  const cans = place.cans.map(([x, y], i) => ({ i, x: x * P.L, y: y * P.W, r: CAN.r, on: true, t: 0 }));
  let pid = 0, pileT = 0, came = [0, 0], nudgeT = 0, seenAt = -1, kicks = 0, burps = 0, stallT = 0, ax = 0, ay = 0, fingers = 0;
  let flying = false;
  const m = {
    arena: A.id, spot,      // where it is played, and where the ball lay at the last kick-off
    P, dt: DT, mins, n, karts, hands, ball, piles, cans, events, score: [0, 0], clock: mins * 60, phase: 'count', t: R.count[0], golden: false, late: false, winner: -1, time: 0,
    shot: null,      // { goal, by, team, t, v, pts } while the ball is on its way into a goal
    stats: { goals: [], touches: 0, gaps: [], burps: 0, saves: 0, shots: 0, golden: 0, play: 0 },
  };
  const say = (e) => { events.push(e); return e; };

  /* ---- piles */
  const fromBall = (x, y) => (ball.on ? Math.hypot(x - ball.x, y - ball.y) : 1e9);
  function room(x, y) {
    if (wallAt(x, y, PILE.wall, false) > 0 || (Math.min(x, P.L - x) < PILE.goal && Math.abs(y - CY) < P.mouth + 40) || fromBall(x, y) < PILE.ball) return false;
    for (const k of karts) if (Math.hypot(k.x - x, k.y - y) < PILE.kart) return false; for (const p of piles) if (Math.hypot(p.x - x, p.y - y) < PILE.apart) return false; for (const c of cans) if (Math.hypot(c.x - x, c.y - y) < 60) return false; return true;
  }
  function drop(x, y, fall = PILE.fall) { const p = { id: ++pid, x, y, r: PILE.r, fall, full: fall, seed: rng() }; piles.push(p); came[x < P.L / 2 ? 0 : 1]++; say({ type: 'pileFall', id: p.id, x, y, t: fall }); return p; }
  /** one more, in the half that has had fewer (level: in the one with fewer lying there, then by lot) */
  function arrive() {
    let side = came[0] - came[1]; if (!side) for (const p of piles) side += p.x < P.L / 2 ? 1 : -1; const half = side > 0 ? 1 : side < 0 ? 0 : rng.int(2);
    for (let i = 0; i < 30; i++) { const x = half * P.L / 2 + rng.range(20, P.L / 2 - 20), y = rng.range(40, P.W - 40); if (room(x, y)) { drop(x, y); return true; } } return false;
  }
  /** a kick-off's piles: pairs, each the other turned half round the middle, so both sides see the same floor */
  function lay() {
    piles.length = 0; came = [0, 0]; for (let q = 0, i = 0; q < PILE.start / 2 && i < 300; i++) {
      const x = rng.range(P.L * 0.1, P.L * 0.5 - 30), y = rng.range(60, P.W - 60); if (!room(x, y) || !room(P.L - x, P.W - y)) continue; const f = 0.35 + q * 0.17; drop(x, y, f); drop(P.L - x, P.W - y, f); q++;
    } pileT = PILE.every;
  }

  /* ---- kick-off */
  function kickoff() {
    const S = n > 2 ? SPOTS.two : SPOTS.one, flip = kicks % 2 ? -1 : 1, off = n > 2 ? 0 : rng.range(-0.05, 0.05); for (const k of karts) { const [d, w] = S[(k.i >> 1) % S.length], x = d * P.L, y = (w * flip + off) * P.W; if (k.team) stand(k, P.L - x, CY - y, Math.PI); else stand(k, x, CY + y, 0); }
    [spot.x, spot.y] = place.balls[(kicks + (seed & 1)) % place.balls.length]; ball.on = true; ball.x = ball.px = spot.x; ball.y = ball.py = spot.y; flying = false; ball.vx = ball.vy = 0; ball.touch = -1; ball.touchT = 99; sizeBall(ball, 0); m.shot = null; m.phase = 'count'; m.t = R.count[kicks ? 1 : 0]; fingers = Math.ceil(m.t); stallT = 0; ax = ball.x; ay = ball.y; seenAt = -1; lay(); kicks++; say({ type: 'kickoff', n: kicks, golden: m.golden });
  }
  function whistle() { m.phase = 'over'; m.t = 0; m.late = false; m.winner = m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1; for (const k of karts) if (k.boosting) { k.boosting = false; say({ type: 'boost', k: k.i, on: false, x: k.x, y: k.y }); } say({ type: 'whistle', winner: m.winner, score: m.score.slice(), golden: m.golden }); }
  function timeUp() { if (m.score[0] !== m.score[1]) { whistle(); return; } m.golden = true; m.stats.golden = 1; say({ type: 'golden' }); kickoff(); }
  function goal(side) {      // side: whose bowl. The other team scores
    const team = 1 - side, last = ball.touch >= 0 ? karts[ball.touch] : null, S = m.shot && m.shot.goal === side && m.shot.team === team ? m.shot : null; let by = last && last.team === team ? last : S ? karts[S.by] : null; const own = !by && !!last; by = by || last;
    const pts = pointsOf(ball.s), v = Math.hypot(ball.vx, ball.vy); m.score[team] += pts; if (by) { if (own) by.stats.own++; else { by.stats.goals++; by.stats.points += pts; } }
    say({ type: 'goal', team, side, by: by ? by.i : -1, own, pts, size: ball.s, v, x: ball.x, y: ball.y, score: m.score.slice() }); m.stats.goals.push({ team, pts, size: ball.s, v, own, at: m.mins * 60 - m.clock, golden: m.golden }); ball.on = false; m.shot = null; m.phase = 'goal'; m.t = R.goal; m.late = false;
  }

  /* ---- the ball was hit */
  function onHit(k, o, near) {
    const power = clamp(o.dv / 1250, 0, 1), was = ball.touch, S = m.shot; if (o.dv > 60 || ball.touch !== k.i) { m.stats.touches++; if (seenAt >= 0 && m.time - seenAt > 0.25) m.stats.gaps.push(m.time - seenAt); }
    seenAt = m.time; ball.touch = k.i; ball.touchT = 0; if (o.dv < 60) { if (nudgeT <= 0) { nudgeT = 0.16; say({ type: 'nudge', k: k.i, x: o.x, y: o.y, v: Math.hypot(ball.vx, ball.vy), size: ball.s }); } return; }
    k.stats.hits++; const v = Math.hypot(ball.vx, ball.vy); say({ type: 'hit', k: k.i, x: o.x, y: o.y, nx: o.nx, ny: o.ny, power, ram: k.ram > 0 && o.front > 0.5, boost: k.boosting, v, size: ball.s, front: o.front, near, was }); if (v < 160) { if (S && k.team !== S.team && S.goal === k.team) save(k, S); m.shot = null; return; }
    // is it on its way into a goal now?
    foresee(ball, shotF); const own = shotF.goal === k.team; if (S && k.team !== S.team && S.goal === k.team && shotF.goal !== S.goal) save(k, S); if (shotF.goal < 0) { m.shot = null; return; }
    if (own && S && S.goal === shotF.goal && S.team !== k.team) { S.t = shotF.t; S.v = shotF.v; return; }      // it only brushed one that was going in anyway
    m.shot = { goal: shotF.goal, by: k.i, team: k.team, t: shotF.t, v, pts: pointsOf(ball.s) }; const real = shotF.v > 170 && shotF.t < 2; m.shot.real = real; if (!real) return; if (!own) { k.stats.shots++; m.stats.shots++; } say({ type: 'shot', k: k.i, goal: shotF.goal, own, t: shotF.t, v, pts: pointsOf(ball.s), x: ball.x, y: ball.y });
  }
  function save(k, S) { if (!S.real) return; k.stats.saves++; m.stats.saves++; say({ type: 'save', k: k.i, from: S.by, pts: S.pts, x: ball.x, y: ball.y, t: S.t }); }

  /* ---- everything that touches */
  function contacts() {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = karts[i], b = karts[j], fa = a.boosting || a.ram > 0, fb = b.boosting || b.ram > 0, q = kartKart(a, b); if (!q || q.v < 50) continue; say({ type: 'bump', a: i, b: j, x: q.x, y: q.y, nx: q.nx, ny: q.ny, v: q.v, power: clamp(q.v / 1300, 0, 1) });
      if (a.team === b.team) continue; const S = K.spin; const hurt = (o, u, v, w, f) => { if (!f || v < S.least || v < w + 140 || u.proof > 0 || u.spin > 0) return; u.spin = S.time; u.proof = S.time + S.proof; u.spinDir = Math.sign((o.x - u.x) * Math.sin(u.a) - (o.y - u.y) * Math.cos(u.a)) || 1; u.stats.spun++; o.stats.spins++; say({ type: 'spin', k: u.i, by: o.i, x: u.x, y: u.y, v }); }; hurt(a, b, q.va, q.vb, fa && a.boosting); hurt(b, a, q.vb, q.va, fb && b.boosting);
    }
    if (ball.on) for (let pass = 0; pass < 3; pass++) {
      let any = false; const near = OUT.gap; for (let i = 0; i < n; i++) { const k = karts[(i + (kicks & 1)) % n], t = touching(k, ball); if (!t) continue; any = true; ball.x += t.nx * t.pen; ball.y += t.ny * t.pen; const o = knock(k, ball, t); if (o && o.dv > 4) onHit(k, o, near); }
      const w = wallOff(ball); if (w > 0 && OUT.bouncy) say({ type: 'bumper', x: ball.x - OUT.x * ball.r, y: ball.y - OUT.y * ball.r, nx: OUT.x, ny: OUT.y, v: w, power: clamp(w / 900, 0.25, 1), size: ball.s }); else if (w > 60) say({ type: 'wall', x: ball.x - OUT.x * ball.r, y: ball.y - OUT.y * ball.r, nx: OUT.x, ny: OUT.y, v: w, power: clamp(w / 1000, 0, 1), size: ball.s }); if (!any) break;
      for (const k of karts) { const t = touching(k, ball); if (!t || t.pen < 0.01) continue; if (pass < 2) { k.x -= t.nx * t.pen * 0.5; k.y -= t.ny * t.pen * 0.5; } else { k.x -= t.nx * t.pen; k.y -= t.ny * t.pen; } if (w > 0 || wallAt(ball.x, ball.y, ball.r + 2, true) > 0) { const side = -(k.x - ball.x) * OUT.y + (k.y - ball.y) * OUT.x, go = side > 0 ? -1 : 1, u = 900 * DT; ball.vx += -OUT.y * go * u; ball.vy += OUT.x * go * u; } }      // squeezed against a wall: it squirts out along it
    }
    for (const k of karts) { const v = kartWall(k); if (v > 90) say({ type: 'kartWall', k: k.i, x: kartWall.x, y: kartWall.y, nx: kartWall.nx, ny: kartWall.ny, v, power: clamp(v / 900, 0, 1) }); }
  }

  function burp() {      // stuck for too long: it lets one go, hops towards the middle and shoves away whoever is on it
    way(ball.x, ball.y, spot.x, spot.y); const a = (Math.hypot(WAY.x - ball.x, WAY.y - ball.y) > 30 ? Math.atan2(WAY.y - ball.y, WAY.x - ball.x) : rng.range(-3, 3)) + rng.range(-0.5, 0.5); ball.vx = Math.cos(a) * R.burp; ball.vy = Math.sin(a) * R.burp; m.stats.burps++; m.shot = null; for (const k of karts) { const dx = k.x - ball.x, dy = k.y - ball.y, d = Math.hypot(dx, dy) || 1; if (d < 130) { k.vx += dx / d * R.blast; k.vy += dy / d * R.blast; } } say({ type: 'burp', x: ball.x, y: ball.y, size: ball.s }); stallT = 0; ax = ball.x; ay = ball.y;
  }

  m.step = () => {
    useArena(arena); events.length = 0; m.time += DT; for (const k of karts) { k.px = k.x; k.py = k.y; k.pa = k.a; } ball.px = ball.x; ball.py = ball.y; if (!kicks) kickoff();
    if (m.phase === 'over') { m.t += DT; for (const k of karts) { drive(k, IDLE, DT, say); move(DT); } return; }
    for (let i = piles.length - 1; i >= 0; i--) { const p = piles[i]; if (p.fall > 0) { p.fall -= DT; if (p.fall <= 0) { if (ball.on && fromBall(p.x, p.y) < p.r + ball.r + 30) p.fall = DT; else { p.fall = 0; say({ type: 'pile', id: p.id, x: p.x, y: p.y }); } } } }      // never onto the ball: it hangs there until it has gone by
    for (const c of cans) if (!c.on && (c.t -= DT) <= 0) { c.on = true; c.t = 0; say({ type: 'can', i: c.i, x: c.x, y: c.y }); }
    if (m.phase === 'count') { m.t -= DT; const f = Math.ceil(m.t); if (f < fingers && f > 0) { fingers = f; say({ type: 'count', n: f }); } if (m.t <= 0) { m.phase = 'play'; m.t = 0; say({ type: 'go', n: kicks }); } for (const k of karts) k.ramWas = !!hands[k.i].ram; return; }
    if (m.phase === 'goal' && (m.t -= DT) <= 0) { if (m.golden) whistle(); else if (m.clock <= 0) timeUp(); else kickoff(); return; }

    for (const k of karts) drive(k, hands[k.i], DT, say);
    if (ball.on) { const was = flying; flying = rollOn(ball, DT); if (flying && !was) say({ type: 'launch', x: ball.x, y: ball.y, dir: ball.vx > 0 ? 1 : -1, v: Math.hypot(ball.vx, ball.vy), size: ball.s }); const [near, slow, push] = B.nudge, v = Math.hypot(ball.vx, ball.vy); if (v < slow && wallAt(ball.x, ball.y, ball.r + near, true) > 0) { ball.vx += OUT.x * push * DT; ball.vy += OUT.y * push * DT; } }
    move(DT);

    if (m.phase !== 'play') return; m.stats.play += DT; nudgeT -= DT; ball.touchT += DT; if (m.shot && (m.shot.t -= DT) < -0.4) m.shot = null;
    for (let i = piles.length - 1; i >= 0; i--) { const p = piles[i]; if (p.fall > 0 || ball.s >= B.full || fromBall(p.x, p.y) > ball.r + p.r * 0.55) continue; const from = pointsOf(ball.s); piles.splice(i, 1); sizeBall(ball, ball.s + 1); if (ball.touch >= 0) karts[ball.touch].stats.piles++; say({ type: 'grow', id: p.id, x: p.x, y: p.y, size: ball.s, pts: pointsOf(ball.s), more: pointsOf(ball.s) > from, k: ball.touch }); }
    if ((pileT -= DT) <= 0) { pileT = PILE.every; if (piles.length < PILE.most) arrive(); }
    for (const c of cans) if (c.on) for (const k of karts) if (Math.hypot(k.x - c.x, k.y - c.y) < c.r + 30 && k.boost < 99) { c.on = false; c.t = CAN.back; k.boost = Math.min(100, k.boost + K.boost.can); k.stats.cans++; say({ type: 'pickup', i: c.i, k: k.i, x: c.x, y: c.y, boost: k.boost }); break; }
    if (Math.hypot(ball.x - ax, ball.y - ay) > R.stallR) { ax = ball.x; ay = ball.y; stallT = 0; } else if (ball.touchT < 1) { if ((stallT += DT) > R.stall) burp(); }
    if (!m.golden && m.clock > 0) { m.clock -= DT; const s = Math.ceil(m.clock); if (s <= 10 && s > 0 && s !== m.lastS) { m.lastS = s; say({ type: 'last', n: s }); } if (m.clock <= 0) { m.clock = 0; m.lateT = R.late; } }
    if (!m.golden && m.clock <= 0) { m.lateT -= DT; if (m.shot && m.lateT > 0 && Math.hypot(ball.vx, ball.vy) > 200) m.late = true; else { m.late = false; timeUp(); } }      // the whistle waits for a ball that is already on its way in
  };
  const IDLE = createHand();
  function move(dt) {
    let v = Math.hypot(ball.vx, ball.vy); for (const k of karts) v = Math.max(v, Math.hypot(k.vx, k.vy)); const sub = Math.max(1, Math.ceil(v * dt / 6)), h = dt / sub;
    for (let i = 0; i < sub; i++) {
      for (const k of karts) { k.x += k.vx * h; k.y += k.vy * h; k.a += k.w * h; } if (ball.on) { ball.x += ball.vx * h; ball.y += ball.vy * h; } contacts();
      if (ball.on && (ball.x < 0 || ball.x > P.L)) { if (m.phase === 'play') goal(ball.x < 0 ? 0 : 1); else ball.x = clamp(ball.x, 0, P.L); }
    }
  }
  /** where the ball goes from here if nobody touches it (one shared answer: read it before asking again) */
  m.foresee = () => { useArena(arena); return foresee(ball, F); };
  m.arrive = arrive; m.debug = { burp, sizeBall: (s) => sizeBall(ball, s), kickoff, goal };
  void burps; void sizeBall; return m;
}
