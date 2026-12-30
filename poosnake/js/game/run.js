// The rules (CONTRACT.md section 1). Pure: no page, no clock of its own; the same seed and the same hands give the same run.
//   createRun({ mode: 'one' | 'two' | 'cpu', pace, oneShoe, upright, seed, only (one kind of special food), who: 'beetle' | 'robot' | 'none', mop: seconds between waves, 0: never }) -> run
//   run.step(dt); run.hands[p] = { x, y, hold }; run.friends, field, food, soaps, beetle, robot, mop, room, state, events
import { ROOMS, TUNE as T, PACES, SPECIALS, WHO, LUMP, RUNNY, CELL } from '../core/catalog.js';
import { createField, TRIP } from './field.js';
import { createRng } from './rng.js';
import { createVisitors } from './visitors.js';
import { createMop } from './mop.js';
import { createBot } from './bot.js';

const DT = 1 / T.hz, PATH = 256, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - TAU * Math.round(a / TAU);

export function createRun({ mode = 'one', pace = 'regular', oneShoe = false, upright = false, seed = 1, only = '', who = '', mop = -1 } = {}) {
  const R = upright ? ROOMS.tall : ROOMS.wide, P = PACES[pace] || PACES.regular, n = mode === 'one' ? 1 : 2, rng = createRng(seed), field = createField(R.w, R.h);
  const run = { mode, pace, P, oneShoe: !!oneShoe, upright: !!upright, seed, only, field, room: { x0: 0, y0: 0, x1: R.w, y1: R.h }, w: R.w, h: R.h, hands: [], friends: [], food: [], soaps: [], events: [], rng, hold: null,
    state: { phase: 'count', t: 0, clock: 0, count: T.countIn + 1, score: 0, round: 1, wins: [0, 0], winner: -1, end: null, waves: 0 } };
  const S = run.state, ev = (type, o) => { const e = o || {}; e.type = type; run.events.push(e); return e; }; run.emit = ev;
  let owed = 0, bot = null, ids = 1, shy = 0;

  for (let p = 0; p < n; p++) {
    run.hands.push({ x: 0, y: 0, hold: false });
    run.friends.push({ p, x: 0, y: 0, a: 0, v: P.v, eaten: 0, shoes: 0, score: 0, state: 'go', stateT: 0, skid: 0, slowT: 0, grace: 0, hold: 0, holding: false, was: false, lock: false, boost: 0, boostT: 0, boostN: 1,
      chili: 0, cheese: 0, prunes: 0, beans: 0, paper: 0, carry: 0, sx: 0, sy: 0, combo: 0, comboT: 0, dist: 0, laid: 0, owedYard: 0, s: 0, out: 0, skipTo: 0, wob: 0, px: new Float32Array(PATH), py: new Float32Array(PATH), ps: new Float32Array(PATH), pn: 0, lumps: [], gaps: [], gapS: -1, gx: 0, gy: 0,
      stats: { eaten: 0, trail: 0, lumps: 0, doors: 0, slips: 0, waves: 0 }, cause: '', steps: 0 });
  }
  const other = (f) => (n > 1 ? run.friends[1 - f.p] : null);

  /* ---- points: twice as many while the prunes last */
  function points(f, v, x, y, say) { const q = Math.round(v * (f.prunes > 0 ? 2 : 1)); f.score += q; S.score = run.friends[0].score; if (say) ev('points', { p: f.p, v: q, x, y, say }); }

  /* ---- what comes out: along the way the friend has walked, `behind` units back */
  function restart(f) { f.pn = 0; f.s = 0; f.out = -T.behind; f.skipTo = 0; f.lumps.length = 0; f.gapS = -1; track(f); }
  function track(f) { const i = f.pn++ % PATH; f.px[i] = f.x; f.py[i] = f.y; f.ps[i] = f.s; }
  const spot = { x: 0, y: 0, a: 0 };
  /** where the friend was at s along its way; false: longer ago than anybody remembers, or before it began */
  function way(f, s) {
    const lo = Math.max(0, f.pn - PATH); let i = f.pn - 1; if (i < 0 || s < f.ps[lo % PATH]) return false; while (i > lo && f.ps[(i - 1) % PATH] > s) i--; const b = i % PATH, a = Math.max(lo, i - 1) % PATH, d = f.ps[b] - f.ps[a], k = d > 0 ? clamp((s - f.ps[a]) / d, 0, 1) : 1;
    spot.x = f.px[a] + (f.px[b] - f.px[a]) * k; spot.y = f.py[a] + (f.py[b] - f.py[a]) * k; spot.a = Math.atan2(f.py[b] - f.py[a], f.px[b] - f.px[a]); return true;
  }
  const runny = []; for (let i = 0; i < 160; i++) runny.push({ on: false, x: 0, y: 0, t: 0, who: 0 }); let ri = 0;
  function emit(f) {
    const stop = f.s - T.behind, blocked = f.holding || f.cheese > 0, gap = 6.5;
    while (f.out + gap <= stop) {
      f.out += gap; if (f.out < f.skipTo || !way(f, f.out)) continue; const x = spot.x, y = spot.y;
      if (f.chili > 0) { field.wipe(x, y, 17, 255); shut(f, x, y); continue; }
      if (f.paper > 0) { field.sheet(x, y, T.trail); shut(f, x, y); continue; }
      if (blocked) { if (f.gapS < 0) { f.gapS = f.out; f.gx = x; f.gy = y; } continue; }
      shut(f, x, y); f.stats.trail += gap; f.owedYard += gap; if (f.owedYard >= T.yard) { f.owedYard -= T.yard; points(f, 1); }
      f.wob += 0.35 + 0.5 * rng();
      if (f.prunes > 0) { const r = 9 + 2.5 * Math.sin(f.wob); field.dab(x, y, r, WHO.one + f.p + RUNNY, 130); const q = runny[ri]; ri = (ri + 1) % runny.length; q.on = true; q.x = x + 3 * Math.sin(f.wob * 1.7); q.y = y + 3 * Math.cos(f.wob * 2.3); q.t = 0; q.who = f.p + RUNNY; if (rng() < 0.12) { const a = rng() * TAU, d = 14 + 9 * rng(); field.dab(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + 2 * rng(), f.p + RUNNY, 130); } }
      else { const k = 1 + 0.15 * Math.sin(f.wob) + 0.08 * Math.sin(f.wob * 2.7), off = 2.4 * Math.sin(f.wob * 0.8); field.dab(x - Math.sin(spot.a) * off, y + Math.cos(spot.a) * off, (T.trail - 1) * k, WHO.one + f.p, 205 + 50 * Math.sin(f.wob * 1.3)); }
    }
    for (let i = f.lumps.length - 1; i >= 0; i--) {
      const l = f.lumps[i]; l.t += DT; if (f.s - l.s < l.r + T.feet + 9 && l.t < 1.2) continue; if (!way(f, l.s)) { f.lumps.splice(i, 1); continue; } const x = spot.x, y = spot.y; boulder(x, y, l.r, f.p); shut(f, x, y); f.stats.lumps++;
      if (l.burst) { for (let j = 0; j < 11; j++) { const a = j / 11 * TAU + rng() * 0.4, d = l.r + 13 + 24 * rng(), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; if (Math.hypot(X - f.x, Y - f.y) > 34) field.dab(X, Y, 4.5 + 5 * rng(), f.p + LUMP); } }
      ev('lump', { p: f.p, x, y, r: l.r, burst: l.burst, cheese: l.cheese }); f.lumps.splice(i, 1);
    }
  }
  /** one big round thing, of several */
  function boulder(x, y, r, owner) { field.dab(x, y, r * 0.93, owner + LUMP); for (let i = 0; i < 5; i++) { const a = i * 1.257 + rng() * 0.6; field.dab(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * (0.5 + 0.08 * rng()), owner + LUMP); } }
  /** the end of a gap: from here on something lies there again. A gap is a door: going back through it is worth a little */
  function shut(f, x, y) { if (f.gapS < 0) return; const len = f.out - f.gapS; if (len > 26) { const g = f.gaps.length > 7 ? f.gaps.shift() : {}; g.x0 = f.gx; g.y0 = f.gy; g.x1 = x; g.y1 = y; g.s = f.s; g.used = false; g.len = len; f.gaps.push(g); ev('door', { p: f.p, len }); } f.gapS = -1; }
  function doors(f, ox, oy) {
    for (const g of f.gaps) { if (g.used || f.s - g.s < 90) continue; const ax = g.x1 - g.x0, ay = g.y1 - g.y0, bx = f.x - ox, by = f.y - oy, d = ax * by - ay * bx; if (Math.abs(d) < 1e-6) continue; const cx = ox - g.x0, cy = oy - g.y0, u = (cx * by - cy * bx) / d, v = (cx * ay - cy * ax) / d; if (u >= 0 && u <= 1 && v >= 0 && v <= 1) { g.used = true; f.stats.doors++; points(f, T.squeeze, f.x, f.y, 'Squeeze!'); ev('squeeze', { p: f.p, x: f.x, y: f.y }); } }
  }
  const push = (f, k, secs) => { f.boost = Math.max(f.boost, k); f.boostN = Math.max(secs, 0.01); f.boostT = Math.max(f.boostT, secs); };
  /** how long a held button has built up to what size */
  const sizeOf = (t) => T.hold.small + (T.hold.big - T.hold.small) * clamp(t / T.hold.max, 0, 1) ** 0.8; run.sizeOf = sizeOf;
  function button(f, down) {
    const can = f.cheese <= 0 && f.chili <= 0 && f.paper <= 0 && f.carry <= 0; if (!down) f.lock = false;
    if (f.holding && (!down || !can)) { // let go
      f.holding = false; const t = f.hold; f.hold = 0; if (t > T.hold.tap && can) { const k = clamp(t / T.hold.max, 0, 1), r = sizeOf(t), s = f.s - T.behind + r * 0.55; f.lumps.push({ s, r, burst: false, cheese: false, t: 0 }); f.skipTo = s; push(f, T.hold.push[0] + (T.hold.push[1] - T.hold.push[0]) * k, T.hold.last[0] + (T.hold.last[1] - T.hold.last[0]) * k); ev('letgo', { p: f.p, k, x: f.x, y: f.y }); } return;
    }
    if (down && !f.holding && can && !f.lock && f.skid <= 0) { f.holding = true; f.hold = 0; ev('hold', { p: f.p }); }
    if (f.holding) { f.hold += DT; if (f.hold >= T.hold.max) { f.holding = false; f.hold = 0; f.lock = true; const r = T.hold.burst, s = f.s - T.behind + r * 0.3; f.lumps.push({ s, r, burst: true, cheese: false, t: 0 }); f.skipTo = s; ev('burst', { p: f.p, x: f.x, y: f.y }); } }
  }

  /* ---- stepping in it */
  const NAMES = { 2: 'robotmuck', 3: 'beetle', 4: 'bank', 5: 'paper' };
  const causeOf = (f, w) => { const o = w & 7; return o > 1 ? NAMES[o] || 'own' : o !== f.p ? 'theirs' : w & LUMP ? 'lump' : w & RUNNY ? 'runny' : 'own'; };
  function slip(f, cause) {
    if (f.grace > 0 || f.skid > 0 || f.state !== 'go') return false; f.shoes = run.oneShoe ? 0 : f.shoes - 1; f.stats.slips++; f.cause = cause; f.holding = false; f.hold = 0; f.boost = f.boostT = 0; f.combo = 0;
    f.eaten *= 1 - T.forget; ev('slip', { p: f.p, cause, x: f.x, y: f.y, shoes: f.shoes }); if (f.shoes <= 0) { f.state = 'down'; f.stateT = 0; f.skid = 0; ev('down', { p: f.p, cause, x: f.x, y: f.y }); return true; }
    f.skid = cause === 'wall' ? T.wallSkid : T.skid; f.slowT = f.skid + T.slowFor; f.grace = f.skid + P.grace; f.graceT = 0; return true;
  }
  run.slip = slip;

  /* ---- food */
  /** a clean place somebody can walk to: { x, y } or null */
  const at = { x: 0, y: 0 };
  function clean(margin = 34) {
    field.survey(run.room); const r = run.room, alive = run.friends.filter((f) => f.state === 'go'); const homes = alive.map((f) => field.piece(f.x, f.y));
    for (let k = 0; k < 40; k++) {
      const x = r.x0 + margin + rng() * (r.x1 - r.x0 - 2 * margin), y = r.y0 + margin + rng() * (r.y1 - r.y0 - 2 * margin); if (field.touch(x, y, k < 25 ? 30 : 20)) continue; if (!homes.includes(field.piece(x, y))) continue; if (k < 30 && alive.some((f) => Math.hypot(f.x - x, f.y - y) < 130)) continue; if (run.food.some((o) => Math.hypot(o.x - x, o.y - y) < 70)) continue; if (run.robot && Math.hypot(run.robot.x - x, run.robot.y - y) < 60) continue; at.x = x; at.y = y; return at;
    }
    return null;
  }
  run.clean = clean;
  let bag = []; const special = () => { if (run.only) return run.only; if (!bag.length) bag = rng.shuffle(SPECIALS.slice()); return bag.pop(); };
  function serve() {
    if (shy > 0) { shy -= DT; return; } const want = T.foods + (n > 1 ? 1 : 0); if (run.food.length >= want) return; const c = clean(); shy = 0.25; if (!c) return;
    const plain = run.food.filter((o) => o.kind === 'corn').length, kind = plain < 1 ? 'corn' : run.only || (plain >= 2 || rng() < P.special) ? special() : 'corn'; if (kind !== 'corn' && run.food.some((o) => o.kind === kind) && !run.only) { bag.push(kind); return; }
    run.food.push({ id: ids++, kind, x: c.x, y: c.y, t: 0, stay: T.stay * (0.85 + 0.4 * rng()) }); ev('serve', { kind, x: c.x, y: c.y });
  }
  function eat(f, o) {
    if (o.kind === 'soap') { ev('kick', { p: f.p, x: o.x, y: o.y }); run.soaps.push({ x: o.x + Math.cos(f.a) * 20, y: o.y + Math.sin(f.a) * 20, vx: Math.cos(f.a) * T.soap, vy: Math.sin(f.a) * T.soap, by: f.p, bounces: 0, t: 0 }); points(f, T.corn, o.x, o.y, '+'); f.stats.eaten++; return; }
    f.combo = f.comboT > 0 ? Math.min(6, f.combo + 1) : 1; f.comboT = T.combo; f.eaten++; f.stats.eaten++; points(f, T.corn * f.combo, o.x, o.y, '+'); ev('eat', { p: f.p, kind: o.kind, x: o.x, y: o.y, combo: f.combo });
    if (o.kind === 'chili') { f.chili = T.chili; f.holding = false; f.hold = 0; } else if (o.kind === 'cheese') { f.cheese = T.cheese; f.holding = false; f.hold = 0; } else if (o.kind === 'prunes') f.prunes = T.prunes; else if (o.kind === 'beans') f.beans = T.beans; else if (o.kind === 'roll') { f.paper = T.paper; f.holding = false; f.hold = 0; }
  }
  function blast(f) {
    field.wipe(f.x, f.y, T.blast); push(f, 1.35, 0.55); f.grace = Math.max(f.grace, 0.25); ev('blast', { p: f.p, x: f.x, y: f.y, r: T.blast }); const q = other(f); if (q && q.state === 'go') shove(q, f.x, f.y, T.blast * 1.25, 430); visitors.blast(f.x, f.y, T.blast);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + rng() * 0.3, d = T.blast + 4 + 26 * rng(); field.stain(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 7 + 6 * rng()); }
  }
  run.blast = blast;
  /** away from x, y: never a slip */
  function shove(q, x, y, reach, k) { const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) || 1; if (d > reach) return false; q.sx += dx / d * k; q.sy += dy / d * k; return true; }

  /* ---- one friend, one sixtieth of a second */
  function walk(f) {
    const h = run.hands[f.p], ox = f.x, oy = f.y; f.stateT += DT; if (f.state !== 'go') return;
    for (const k of ['chili', 'prunes', 'paper', 'grace', 'slowT', 'comboT', 'carry']) if (f[k] > 0) { f[k] -= DT; if (f[k] <= 0) { f[k] = 0; if (k !== 'grace' && k !== 'slowT' && k !== 'comboT') ev('worn', { p: f.p, kind: k }); } }
    if (f.cheese > 0 && (f.cheese -= DT) <= 0) { f.cheese = 0; const r = T.hold.burst, s = f.s - T.behind + r * 0.4; f.lumps.push({ s, r, burst: false, cheese: true, t: 0 }); f.skipTo = s; ev('boulder', { p: f.p, x: f.x, y: f.y }); }
    if (f.beans > 0 && (f.beans -= DT) <= 0) { f.beans = 0; blast(f); }
    button(f, !!h.hold);
    const l = Math.hypot(h.x, h.y); f.v = Math.min(P.top, P.v + P.more * f.eaten); let v = f.v;
    if (f.boostT > 0) { f.boostT -= DT; v *= 1 + f.boost * clamp(f.boostT / (f.boostN * 0.6), 0, 1); if (f.boostT <= 0) f.boost = 0; } if (f.prunes > 0) v *= 1.38; if (f.slowT > 0 && f.skid <= 0) v *= T.slow; if (f.holding) v *= 0.93;
    if (f.skid > 0) { f.skid -= DT; v *= 1.15; field.plough(f.x + Math.cos(f.a) * 6, f.y + Math.sin(f.a) * 6, T.feet + 4, Math.cos(f.a), Math.sin(f.a)); if (f.skid <= 0) f.skid = 0; }
    else if (l > 0.25 && f.carry <= 0) { const d = wrap(Math.atan2(h.y, h.x) - f.a), w = Math.min(T.turn, v / T.tight) * DT; f.a = wrap(f.a + clamp(d, -w, w)); }
    if (f.carry > 0) { v = 0; f.x += run.mop.cx * DT; f.y += run.mop.cy * DT; }
    f.x += (Math.cos(f.a) * v + f.sx) * DT; f.y += (Math.sin(f.a) * v + f.sy) * DT; const e = Math.exp(-DT * 6); f.sx *= e; f.sy *= e;
    const m = T.feet, lx = m, hx = R.w - m, ly = m, hy = R.h - m;
    if (f.x < lx || f.x > hx || f.y < ly || f.y > hy) { const sx = f.x < lx ? 1 : f.x > hx ? -1 : 0, sy = f.y < ly ? 1 : f.y > hy ? -1 : 0; f.x = clamp(f.x, lx, hx); f.y = clamp(f.y, ly, hy); const c = Math.cos(f.a), s = Math.sin(f.a); f.a = Math.atan2(sy ? Math.abs(s) * sy : s, sx ? Math.abs(c) * sx : c); if (f.carry <= 0) slip(f, 'wall'); if (f.state !== 'go') return; }
    f.s += Math.hypot(f.x - ox, f.y - oy); track(f); if (f.carry <= 0) emit(f); else restart(f);
    if (f.chili > 0) field.wipe(f.x, f.y, T.feet + 10, 255, true);
    const wasIn = field.touch(f.x, f.y, T.feet) > 1; if (wasIn && f.chili <= 0) { if (f.grace <= 0 && f.carry <= 0) slip(f, causeOf(f, field.hit.who)); else if (f.grace < 0.12 && f.skid <= 0) { f.graceT = (f.graceT || 0) + DT; if (f.graceT < 1.2) f.grace = 0.12; } }      // still in it when the second is over: a little longer
    if (f.grace <= 0) f.graceT = 0;
    for (let i = run.food.length - 1; i >= 0; i--) { const o = run.food[i]; if (o.t > 0.15 && Math.hypot(o.x - f.x, o.y - f.y) < T.bite) { run.food.splice(i, 1); eat(f, o); } }
    doors(f, ox, oy);
  }

  function things() {
    for (let i = run.food.length - 1; i >= 0; i--) { const o = run.food[i]; o.t += DT; if (o.t > o.stay || field.touch(o.x, o.y, 9) > 6) { run.food.splice(i, 1); ev('gone', { kind: o.kind, x: o.x, y: o.y }); } }
    for (let i = run.soaps.length - 1; i >= 0; i--) {
      const o = run.soaps[i], r = run.room; o.t += DT; o.x += o.vx * DT; o.y += o.vy * DT; field.wipe(o.x, o.y, 23); let b = 0; if ((o.x < r.x0 + 16 && o.vx < 0) || (o.x > r.x1 - 16 && o.vx > 0)) { o.vx = -o.vx; b = 1; } if ((o.y < r.y0 + 16 && o.vy < 0) || (o.y > r.y1 - 16 && o.vy > 0)) { o.vy = -o.vy; b = 1; } if (b) { ev('ping', { x: o.x, y: o.y }); if (++o.bounces > 1) { run.soaps.splice(i, 1); ev('pop', { x: o.x, y: o.y }); continue; } }
      for (const f of run.friends) if ((f.p !== o.by || o.bounces) && f.state === 'go' && !o.hit && Math.hypot(f.x - o.x, f.y - o.y) < 34) { o.hit = true; const k = Math.hypot(o.vx, o.vy) || 1; f.sx += o.vx / k * 520; f.sy += o.vy / k * 520; ev('soaped', { p: f.p, x: f.x, y: f.y }); } visitors.soap(o);
    }
    for (const q of runny) if (q.on) { const t = q.t; q.t += DT; for (let k = 1; k < 4; k++) if (t < k * 0.45 && q.t >= k * 0.45) field.dab(q.x, q.y, 9 + 3 * k, q.who, 120, 255 - k * 25); if (q.t > 1.5) q.on = false; }
    if (n > 1) { const [a, b] = run.friends, d = Math.hypot(a.x - b.x, a.y - b.y); if (a.state === 'go' && b.state === 'go' && d < T.body * 2 && d > 0) { const k = (T.body * 2 - d) * 14 + 90; shove(a, b.x, b.y, 99, k * 0.5); shove(b, a.x, a.y, 99, k * 0.5); if (!run.bumpT) { ev('bump', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); run.bumpT = 0.4; } } run.bumpT = Math.max(0, (run.bumpT || 0) - DT); }
  }

  /* ---- a round */
  function deal() {
    field.clear(); Object.assign(run.room, { x0: 0, y0: 0, x1: R.w, y1: R.h }); run.food.length = run.soaps.length = 0; for (const q of runny) q.on = false; shy = 0;
    run.friends.forEach((f, i) => { const s = n === 1 ? 0.5 : i ? 0.72 : 0.28; f.x = upright ? R.w * 0.5 : R.w * s; f.y = upright ? R.h * (n === 1 ? 0.6 : i ? 0.28 : 0.72) : R.h * 0.55; f.a = upright ? (i ? Math.PI / 2 : -Math.PI / 2) : i ? Math.PI : 0;
      Object.assign(f, { v: P.v, eaten: 0, shoes: run.oneShoe ? 1 : T.shoes, state: 'go', stateT: 0, skid: 0, slowT: 0, grace: 0.8, graceT: 0, hold: 0, holding: false, lock: false, boost: 0, boostT: 0, chili: 0, cheese: 0, prunes: 0, beans: 0, paper: 0, carry: 0, sx: 0, sy: 0, combo: 0, comboT: 0 }); f.gaps.length = 0; f.waved = -1; restart(f); });
    visitors.reset(); mops.reset(); S.phase = 'count'; S.t = 0; S.count = T.countIn + 1;
  }
  const visitors = createVisitors(run, who), mops = createMop(run, mop, visitors); run.mop = mops.state;

  function tick() {
    S.t += DT;
    if (S.phase === 'count') { const c = Math.ceil(T.countIn - S.t); if (c < S.count) { S.count = c; if (c > 0) ev('count', { n: c }); else { S.phase = 'play'; S.t = 0; ev('go'); } } return; }
    if (S.phase === 'over') return;
    S.clock += DT; if (bot && S.phase === 'play') bot.step(DT); for (const f of run.friends) walk(f); field.tick(DT); if (S.phase === 'over') return; things(); visitors.step(DT); mops.step(DT); if (S.phase === 'play') serve();
    const down = run.friends.filter((f) => f.state !== 'go');
    if (S.phase === 'play' && down.length) {
      S.phase = 'fall'; S.t = 0; if (n > 1) { const w = down.length === 2 ? -1 : 1 - down[0].p; S.winner = w; if (w >= 0) S.wins[w]++; ev('round', { winner: w, cause: down[0].cause, loser: down[0].p, wins: S.wins.slice() }); }
      S.end = { p: down[0].p, cause: down[0].cause };
    } else if (S.phase === 'fall') {
      for (const f of run.friends) if (f.state === 'go') { f.grace = 1; f.holding = false; }      // the one still standing has won: nothing can happen to it
      const done = n === 1 || S.wins.some((w) => w >= T.rounds); if (S.t > (done ? T.fall : T.roundWait)) { if (done) { S.phase = 'over'; S.t = 0; ev('over', { winner: S.winner, cause: S.end.cause, p: S.end.p }); } else { S.round++; deal(); ev('deal', { round: S.round }); } }
    }
  }
  Object.assign(run, {
    TRIP, CELL, beetle: null, robot: null,
    step(dt) { run.events.length = 0; owed += clamp(dt, 0, 0.1); while (owed >= DT - 1e-9) { owed -= DT; tick(); } },
    /** for tests and ?debug */
    debug: { give(p, kind) { eat(run.friends[p], { kind, x: run.friends[p].x, y: run.friends[p].y }); }, shoe(p) { run.friends[p].shoes = Math.min(T.shoes, run.friends[p].shoes + 1); }, beetle: () => visitors.call('beetle'), robot: () => visitors.call('robot'), mop: () => mops.call(), drop(kind, x, y) { run.food.push({ id: ids++, kind, x, y, t: 0, stay: 60 }); }, go() { S.phase = 'play'; S.count = 0; S.t = 0; } },
  });
  deal(); if (mode === 'cpu') bot = createBot({ run, p: 1, level: 'good', seed: seed + 77, late: 0.12 }); return run;
}
