// Poop Hockey: the rules (CONTRACT.md, sections 1 and 3). Pure: no DOM, no clock, the same seed and the same hands give the same match.
import { TABLE as T, TUNE, MESS_IDS } from '../core/catalog.js';
import { createRng } from './rng.js';
import { createCpu } from './cpu.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), DT = 1 / TUNE.hz;

export function createMatch({ players, table = 'messy', goals = 7, seed = 1 }) {
  const rng = createRng(seed), S = { phase: 'count', t: TUNE.countIn, count: 3, score: [0, 0], winner: -1, rally: 0, bestRally: 0, fastest: { speed: 0, p: -1 }, time: 0 };
  const events = [], poops = [], home = T.L - 200, K = TUNE.streak, B = TUNE.split, streaks = [];
  for (let i = 0; i < K.max; i++) streaks.push({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, ux: 1, uy: 0, len: 0, w: 0, t: 0, by: 0, twin: false });
  const pushers = [0, 1].map((p) => ({ p, side: p ? 1 : -1, x: p ? home : -home, y: 0, vx: 0, vy: 0, mode: 'push', tx: 0, ty: 0, dx: 0, dy: 0, cap: TUNE.reach }));
  const m = { players, table, goals, seed, state: S, events, poops, streaks, pushers, puddle: null, warn: null, size: null, hits: 0, debug: null };
  const hands = players.map((q, p) => (q.cpu ? createCpu(m, p, createRng(seed * 7 + p + 1)) : null)); hands.forEach((h, p) => { if (h) h.me.level = players[p].cpu; });
  let carry = 0, ids = 1, si = 0, last = -1, next = TUNE.first, lastMess = '', serveTo = 0, crackWait = 0, forced = false;
  const say = (e) => events.push(e);
  const poop = (x, y, twin = false) => { const c = { id: ids++, x, y, vx: 0, vy: 0, r: TUNE.r, want: TUNE.r, spin: 0, a: rng() * 6, twin, left: twin ? TUNE.twin.last : Infinity, state: 'live', t: 0, stay: 0, half: x < 0 ? -1 : 1, drip: 0, safe: 0, bump: 0, sx: x, sy: y, pen: false, grip: 0, gx: 1, gy: 0, skid: 0, piece: false }; poops.push(c); return c; };
  /** nothing lying there already */
  const free = (x, y) => pushers.every((q) => Math.hypot(q.x - x, q.y - y) > TUNE.R + TUNE.r + 2) && poops.every((c) => c.state !== 'live' || Math.hypot(c.x - x, c.y - y) > c.r + TUNE.r + 2);
  const lay = (x) => { let y = 0; for (const t of [0, 125, -125, 250, -250]) if (free(x, t)) { y = t; break; } return poop(x, y); };
  const live = () => { let n = 0; for (const c of poops) if (c.state === 'live') n++; return n; };

  /* ---- the streaks */
  /** the poop's smear, from where the last piece ended to here. `now`: it is about to bounce, so the piece ends here however short it is */
  function smear(c, now) {
    if (!c.pen) return; const dx = c.x - c.sx, dy = c.y - c.sy, d = Math.hypot(dx, dy); if (d < (now ? 10 : K.seg)) return;
    if (d < 240) { const s = streaks[si]; si = (si + 1) % K.max; s.on = true; s.x0 = c.sx; s.y0 = c.sy; s.x1 = c.x; s.y1 = c.y; s.ux = dx / d; s.uy = dy / d; s.len = d; s.w = c.r * K.w; s.t = 0; s.by = c.id; s.twin = c.twin; }      // (further than that in one go: it was put there, not rolled)
    c.sx = c.x; c.sy = c.y;
  }
  /** which streaks the poop is on: how strongly they hold it (0..1) and which way they run, turned the way it is going */
  function hold(c) {
    let best = 0, gx = 0, gy = 0;
    for (const s of streaks) {
      if (!s.on || (s.by === c.id && s.t < K.fresh)) continue; const px = c.x - s.x0, py = c.y - s.y0, far = s.w + c.r * K.reach, along = px * s.ux + py * s.uy; if (along < -far || along > s.len + far) continue;
      const a = along < 0 ? 0 : along > s.len ? s.len : along, ex = px - s.ux * a, ey = py - s.uy * a; if (ex * ex + ey * ey > far * far) continue;
      const k = Math.min(1, (K.last - s.t) / K.fade), way = c.vx * s.ux + c.vy * s.uy < 0 ? -k : k; gx += s.ux * way; gy += s.uy * way; if (k > best) best = k;
    }
    const g = Math.hypot(gx, gy); if (g < 1e-6) best = 0; else { c.gx = gx / g; c.gy = gy / g; } c.grip = best;
  }
  function streaky() {
    const u = m.puddle;
    for (const s of streaks) if (s.on) { s.t += DT; if (u && u.t > 0.1 && ((s.x0 + s.x1) / 2 - u.x) ** 2 + ((s.y0 + s.y1) / 2 - u.y) ** 2 < u.r * u.r) s.t += DT * K.wash; if (s.t >= K.last) s.on = false; }
    for (const c of poops) {
      if (c.state !== 'live') continue; const pen = Math.hypot(c.vx, c.vy) >= K.min; if (!pen || !c.pen) { c.sx = c.x; c.sy = c.y; } c.pen = pen; smear(c, false);
      hold(c); c.skid -= DT; if (c.grip > 0.3 && c.skid <= 0 && Math.abs(c.vx * c.gy - c.vy * c.gx) > 260) { c.skid = 0.3; say({ type: 'skid', id: c.id, x: c.x, y: c.y, a: Math.atan2(c.gy, c.gx) }); }
    }
  }

  /* ---- breaking apart */
  function crack(c, p, sure) {
    if (!sure && (S.phase !== 'play' || c.piece || c.twin || m.size || m.warn || crackWait > 0 || live() !== 1 || rng() >= B.chance)) return false;
    const v = Math.max(300, Math.hypot(c.vx, c.vy)), a = Math.atan2(c.vy, c.vx), r = TUNE.r * B.size, list = [c.id]; c.piece = true; c.r = c.want = r;
    for (const s of [-1, 1]) {
      const b = a + s * B.fan * rng.range(0.7, 1.2), u = v * rng.range(0.82, 1), o = poop(c.x - Math.sin(a) * s * r * 1.5, c.y + Math.cos(a) * s * r * 1.5); o.piece = true; o.r = o.want = r; o.vx = Math.cos(b) * u; o.vy = Math.sin(b) * u; o.by = c.by; o.own = c.own; o.safe = 0.07;
      confine(o, o.r, true); list.push(o.id);
    }
    crackWait = B.again; say({ type: 'split', id: c.id, ids: list, p, x: c.x, y: c.y, a }); return true;
  }

  /* ---- walls */
  function bump(c, nx, ny, x, y) {
    const vn = c.vx * nx + c.vy * ny; if (vn >= 0) return; smear(c, true); c.vx -= (1 + TUNE.wall) * vn * nx; c.vy -= (1 + TUNE.wall) * vn * ny; const vt = -c.vx * ny + c.vy * nx; c.spin += (vt / c.r - c.spin) * 0.35;
    if (vn < -60 && c.bump <= 0) { c.bump = 0.06; say({ type: 'wall', x, y, k: clamp(-vn / 1500, 0, 1), a: Math.atan2(ny, nx) }); }
  }
  /** keep a circle on the table. Poops bounce and may go down a drain; plungers only stop */
  function confine(o, r, isPoop) {
    const ax = Math.abs(o.x), ay = Math.abs(o.y), qx = o.x < 0 ? -1 : 1, qy = o.y < 0 ? -1 : 1, cx = T.L - T.corner, cy = T.W - T.corner;
    if (ax > cx && ay > cy) {
      const dx = ax - cx, dy = ay - cy, d = Math.hypot(dx, dy), far = T.corner - r;
      if (d > far) { const ux = dx / d, uy = dy / d; o.x = qx * (cx + ux * far); o.y = qy * (cy + uy * far); if (isPoop) bump(o, -qx * ux, -qy * uy, qx * (cx + ux * T.corner), qy * (cy + uy * T.corner)); }
      return;
    }
    if (ay > T.W - r) { o.y = qy * (T.W - r); if (isPoop) bump(o, 0, -qy, o.x, qy * T.W); }
    if (ax > T.L - r) {
      if (!isPoop || ay >= T.mouth + T.post) { o.x = qx * (T.L - r); if (isPoop) bump(o, -qx, 0, qx * T.L, o.y); }
      else { const px = T.L + T.post, py = T.mouth + T.post, dx = ax - px, dy = ay - py, d = Math.hypot(dx, dy), far = r + T.post; if (d < far && d > 0) { const ux = dx / d, uy = dy / d; o.x = qx * (px + ux * far); o.y = qy * (py + uy * far); bump(o, qx * ux, qy * uy, qx * px, qy * py); } }
    }
  }
  const keepHome = (q) => { q.x = q.side < 0 ? clamp(q.x, TUNE.R - T.L, -TUNE.R) : clamp(q.x, TUNE.R, T.L - TUNE.R); confine(q, TUNE.R, false); };

  /* ---- a plunger and a poop */
  function meet(q, c) {
    let dx = c.x - q.x, dy = c.y - q.y, d = Math.hypot(dx, dy); const near = TUNE.R + c.r; if (d >= near) return;
    if (d < 1e-6) { dx = -q.side; dy = 0; d = 1; } const nx = dx / d, ny = dy / d; c.x = q.x + nx * near; c.y = q.y + ny * near;
    const vn = (c.vx - q.vx) * nx + (c.vy - q.vy) * ny, coming = c.vx * q.side > 120;
    if (vn < 0) {
      smear(c, true); c.vx -= (1 + TUNE.bounce) * vn * nx; c.vy -= (1 + TUNE.bounce) * vn * ny; const slip = -(c.vx - q.vx) * ny + (c.vy - q.vy) * nx; c.spin += (slip / c.r - c.spin) * 0.3; limit(c);
      if (vn < -40 && c.safe <= 0) {
        c.safe = 0.07; m.hits++; if (last !== q.p) { S.rally++; S.bestRally = Math.max(S.bestRally, S.rally); } last = q.p; c.by = q.p; c.own = !coming && c.vx * q.side > 100;      // a shot that glances off the keeper is not an own goal
        const v = Math.hypot(c.vx, c.vy); if (v > S.fastest.speed) { S.fastest.speed = v; S.fastest.p = q.p; } say({ type: 'hit', p: q.p, id: c.id, x: q.x + nx * TUNE.R, y: q.y + ny * TUNE.R, k: clamp(-vn / 2200, 0, 1), a: Math.atan2(ny, nx) });
        if (-vn >= B.hard) crack(c, q.p, false);
      }
    }
  }
  /** squeezed between a plunger and a wall, or between the two plungers: whoever is pushing gives way, and the poop slips out sideways */
  function settle(c) {
    if (Math.abs(c.x) > T.L) return; confine(c, c.r, true);
    for (let round = 0; round < 8; round++) {
      let tight = false;
      for (const q of pushers) {
        const near = TUNE.R + c.r; let dx = c.x - q.x, dy = c.y - q.y, d = Math.hypot(dx, dy) || 1; if (d > near - 0.01) continue; tight = true; const ux = dx / d, uy = dy / d;
        if (!round) { const vt = -c.vx * uy + c.vy * ux, w = (vt || (rng() - 0.5)) < 0 ? -1 : 1, slide = w * Math.max(Math.abs(vt), 170); c.vx = -uy * slide; c.vy = ux * slide; }
        q.x = c.x - ux * near; q.y = c.y - uy * near; const push = q.vx * ux + q.vy * uy; if (push > 0) { q.vx -= push * ux; q.vy -= push * uy; } keepHome(q);
        dx = c.x - q.x; dy = c.y - q.y; d = Math.hypot(dx, dy) || 1; if (d < near) { c.x = q.x + dx / d * near; c.y = q.y + dy / d * near; confine(c, c.r, true); }
      }
      if (!tight) return;
    }
  }
  function touch(a, b) {      // two poops
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, near = a.r + b.r; if (d >= near) return; const nx = dx / d, ny = dy / d, g = (near - d) / 2; a.x -= nx * g; a.y -= ny * g; b.x += nx * g; b.y += ny * g;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn < 0) { const j = vn * 0.97; a.vx += j * nx; a.vy += j * ny; b.vx -= j * nx; b.vy -= j * ny; if (vn < -80) say({ type: 'wall', x: a.x + nx * a.r, y: a.y + ny * a.r, k: clamp(-vn / 1800, 0, 1), a: Math.atan2(ny, nx) }); } confine(a, a.r, true); confine(b, b.r, true);
  }
  const limit = (c) => { const v = Math.hypot(c.vx, c.vy); if (v > TUNE.top) { c.vx *= TUNE.top / v; c.vy *= TUNE.top / v; } };

  /* ---- the plungers' speed, from whatever moves them */
  function steer(q) {
    const h = hands[q.p]; let vx, vy;
    if (h) { const o = h.step(DT), dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1, v = Math.min(o.speed, d * 16); vx = q.vx + clamp(dx / d * v - q.vx, -90, 90); vy = q.vy + clamp(dy / d * v - q.vy, -90, 90); }
    else if (q.mode === 'aim') { vx = (q.tx - q.x) * TUNE.follow; vy = (q.ty - q.y) * TUNE.follow; const v = Math.hypot(vx, vy); if (v > TUNE.reach) { vx *= TUNE.reach / v; vy *= TUNE.reach / v; } }
    else { const k = 1 - Math.exp(-DT / TUNE.ease); vx = q.vx + (q.dx * TUNE.walk - q.vx) * k; vy = q.vy + (q.dy * TUNE.walk - q.vy) * k; }
    q.vx = vx; q.vy = vy;
  }
  function slide(q, h) {      // the wall takes the speed that went into it, so a plunger resting on a wall hits nothing harder than it looks
    const x = q.x, y = q.y; q.x += q.vx * h; q.y += q.vy * h; const wx = q.x, wy = q.y; keepHome(q); if (Math.abs(q.x - wx) > 1e-9) q.vx = (q.x - x) / h; if (Math.abs(q.y - wy) > 1e-9) q.vy = (q.y - y) / h;
  }

  /* ---- the messy table */
  function mess() {
    const u = m.puddle; if (u) { u.t += DT; u.left -= DT; if (u.left <= 0) { m.puddle = null; say({ type: 'messEnd', kind: 'puddle' }); } }
    if (m.size) { m.size.left -= DT; if (m.size.left <= 0) { say({ type: 'messEnd', kind: m.size.kind }); m.size = null; for (const c of poops) c.want = TUNE.r; } }
    if (S.phase !== 'play' || table !== 'messy') return; const w = m.warn;
    if (w) {
      if ((w.t -= DT) > 0) return; if (w.kind === 'twin' && !free(w.x, w.y)) { if (w.t < -1.5) { m.warn = null; say({ type: 'messEnd', kind: 'twin' }); } return; } m.warn = null;      // (somebody is standing where it would come in: it waits a moment, then thinks better of it)
      say({ type: 'mess', kind: w.kind, x: w.x, y: w.y });
      if (w.kind === 'puddle') m.puddle = { x: w.x, y: w.y, r: TUNE.puddle.r, turn: w.turn, t: 0, left: TUNE.puddle.last };
      else if (w.kind === 'twin') { const c = poop(w.x, w.y, true); c.vy = -Math.sign(w.y) * 430; c.vx = rng.range(-90, 90); }
      else { m.size = { kind: w.kind, left: TUNE.size.last }; for (const c of poops) c.want = TUNE[w.kind]; }
      return;
    }
    if (m.puddle || m.size || live() > 1 || (next -= DT) > 0) return;
    let kind; do kind = rng.pick(MESS_IDS); while (kind === lastMess); lastMess = kind; next = rng.range(TUNE.gap[0], TUNE.gap[1]);
    const c = poops.find((o) => o.state === 'live'), o = { kind, t: TUNE.warn, x: 0, y: 0, turn: rng.sign() };
    if (kind === 'puddle') { o.x = rng.range(-400, 400); o.y = rng.range(-1, 1) * (T.W - TUNE.puddle.r - 24); } else if (kind === 'twin') o.y = rng.sign() * (T.W - TUNE.r - 2); else if (c) { o.x = c.x; o.y = c.y; }
    m.warn = o; say({ type: 'warn', kind, x: o.x, y: o.y });
  }
  function tidy() { if (m.puddle) say({ type: 'messEnd', kind: 'puddle' }); m.puddle = m.warn = m.size = null; next = rng.range(TUNE.gap[0], TUNE.gap[1]); }

  function scored(c) {
    const by = c.x > 0 ? 0 : 1; c.state = 'drain'; c.t = 0; c.dx = c.vx; c.dy = c.vy; c.vx = c.vy = 0; S.score[by]++; serveTo = 1 - by; S.rally = 0; last = -1;
    if (c.piece) for (const o of poops) if (o !== c && o.piece && o.state === 'live') { o.state = 'gone'; o.t = 1; say({ type: 'clump', id: o.id, x: o.x, y: o.y }); }      // it was one poop: the rest of it goes too
    say({ type: 'goal', p: by, by: c.by ?? -1, own: !!c.own && c.by === 1 - by, x: c.x, y: c.y, score: S.score[by] });
    if (S.score[by] >= goals) { S.phase = 'over'; S.t = 0; S.winner = by; tidy(); say({ type: 'over', winner: by }); return; }
    const other = poops.find((o) => o.state === 'live'); if (other) { other.twin = false; other.left = Infinity; } else { S.phase = 'goal'; S.t = TUNE.goalWait; tidy(); }
    if (S.score[by] === goals - 1) say({ type: 'point', p: by });
  }

  function roll(c, h) {      // one poop, a small bite of time
    const u = m.puddle; let k = Math.exp(-TUNE.drag * h);
    if (u && u.t > 0.1 && (c.x - u.x) ** 2 + (c.y - u.y) ** 2 < u.r * u.r) {
      const v = Math.hypot(c.vx, c.vy), P = TUNE.puddle; if (v > 25) { const f = Math.max(v * Math.exp(Math.log(P.speed) * h / 0.32), Math.min(P.min, v + 900 * h)) / v, a = u.turn * P.turn * h, co = Math.cos(a) * f, si = Math.sin(a) * f, vx = c.vx; c.vx = vx * co - c.vy * si; c.vy = vx * si + c.vy * co; limit(c); } k = 1;
    }
    if (c.grip > 0 && k < 1) {      // on a streak: what goes across it is held back, what goes along it is not
      const v = Math.hypot(c.vx, c.vy), al = c.vx * c.gx + c.vy * c.gy, f = Math.exp(-K.grip * c.grip * h), ax = (c.vx - al * c.gx) * f, ay = (c.vy - al * c.gy) * f; c.vx = al * c.gx + ax; c.vy = al * c.gy + ay;
      const w = Math.hypot(c.vx, c.vy), least = Math.min(v, K.keep); if (w < least) { if (w > 1) { c.vx *= least / w; c.vy *= least / w; } else { c.vx = c.gx * least; c.vy = c.gy * least; } }
    }
    if (Math.abs(c.x) > T.L - c.r - 28 && Math.abs(c.y) < T.mouth) c.vx += Math.sign(c.x) * TUNE.slope * h;
    c.vx *= k; c.vy *= k; c.x += c.vx * h; c.y += c.vy * h; if (Math.abs(c.x) <= T.L) confine(c, c.r, true);
  }
  function drips(c) {
    const half = c.x < 0 ? -1 : 1; if (half !== c.half) { c.half = half; c.stay = 0; if (c.drip > 0) { c.drip = 0; say({ type: 'dripOff', id: c.id }); } }
    c.stay += DT; if (c.drip > 0) { if ((c.drip -= DT) <= 0) {
      c.drip = 0; c.stay = TUNE.stuck - TUNE.dripAgain; const dx = -half * 220 - c.x, dy = rng.range(-170, 170) - c.y * 0.3, d = Math.hypot(dx, dy) || 1; c.vx = dx / d * TUNE.dripPush; c.vy = dy / d * TUNE.dripPush; say({ type: 'drip', id: c.id, x: c.x, y: c.y });
    } } else if (c.stay > TUNE.stuck - TUNE.dripWarn) { c.drip = TUNE.dripWarn; say({ type: 'dripWarn', id: c.id, x: c.x, y: c.y }); }
  }

  function step() {
    S.time += S.phase === 'play' ? DT : 0; if (crackWait > 0) crackWait -= DT; if (forced) { forced = false; const c = poops.find((o) => o.state === 'live' && !o.piece); if (c) crack(c, 0, true); }
    if (S.phase === 'count') { S.t -= DT; const n = Math.ceil(S.t); if (n !== S.count && n > 0) { S.count = n; say({ type: 'count', n }); } if (S.t <= 0) { S.phase = 'play'; S.t = 0; S.count = 0; lay(0); say({ type: 'go' }); } }
    else if (S.phase === 'goal') { if ((S.t -= DT) <= 0) { S.phase = 'play'; S.t = 0; const x = serveTo ? 210 : -210; const c = lay(x); say({ type: 'serve', x, y: c.y }); } }
    else S.t += DT;
    if (S.phase !== 'over') for (const q of pushers) steer(q); else for (const q of pushers) { q.vx *= 0.9; q.vy *= 0.9; }
    mess(); streaky(); let fast = 1; for (const q of pushers) fast = Math.max(fast, Math.hypot(q.vx, q.vy));
    for (const c of poops) { if (c.r !== c.want) { const g = (TUNE.big - TUNE.r) / TUNE.grow * DT; c.r += clamp(c.want - c.r, -g, g); } if (c.state === 'live') fast = Math.max(fast, Math.hypot(c.vx, c.vy)); c.safe -= DT; c.bump -= DT; c.t += DT; }
    const n = Math.ceil(fast * DT / TUNE.bite), h = DT / n;
    for (let i = 0; i < n; i++) {
      for (const q of pushers) slide(q, h);
      for (const c of poops) if (c.state === 'live') { roll(c, h); for (const q of pushers) meet(q, c); settle(c); }
      for (let a = 0; a < poops.length; a++) for (let b = a + 1; b < poops.length; b++) if (poops[a].state === 'live' && poops[b].state === 'live') touch(poops[a], poops[b]);
      if (poops.length > 2) for (const c of poops) if (c.state === 'live') settle(c);      // three in a heap: pushing them apart may have pushed one into a plunger
      for (const c of poops) if (c.state === 'live' && Math.abs(c.x) > T.L && S.phase === 'play') scored(c);
    }
    for (let i = poops.length - 1; i >= 0; i--) {
      const c = poops[i]; if (c.state === 'live') { limit(c); c.a += c.spin * DT; c.spin *= 0.995; if (S.phase === 'play') drips(c); if (c.twin && (c.left -= DT) <= 0) { say({ type: 'messEnd', kind: 'twin', x: c.x, y: c.y }); poops.splice(i, 1); } }
      else if (c.t > 0.9) poops.splice(i, 1);
    }
  }

  m.step = (dt) => { events.length = 0; carry += clamp(dt, 0, 0.1); let n = Math.floor(carry * TUNE.hz + 1e-6); carry = Math.max(0, carry - n * DT); while (n--) step(); };
  m.aim = (p, x, y) => { const q = pushers[p]; if (!isFinite(x) || !isFinite(y)) return; q.mode = 'aim'; q.tx = q.side < 0 ? clamp(x, TUNE.R - T.L, -TUNE.R) : clamp(x, TUNE.R, T.L - TUNE.R); q.ty = clamp(y, TUNE.R - T.W, T.W - TUNE.R); };
  /** a still stick does not take the plunger away from a mouse or a finger */
  m.push = (p, dx, dy) => { const q = pushers[p], d = Math.hypot(dx, dy); if (!isFinite(d) || (q.mode === 'aim' && d < 0.05)) return; q.mode = 'push'; const k = d > 1 ? 1 / d : 1; q.dx = dx * k; q.dy = dy * k; };
  m.debug = { poop, split() { forced = true; }      /* at the next step, so that its event is heard */, scored(p) { const c = poops.find((o) => o.state === 'live') || poop(0, 0); c.x = p ? -T.L - 1 : T.L + 1; c.y = 0; }, mess(kind) { next = 0; m.puddle = m.size = null; m.warn = { kind, t: 0.01, x: kind === 'puddle' ? 150 : 0, y: kind === 'twin' ? 300 : 0, turn: 1 }; } };
  return m;
}
