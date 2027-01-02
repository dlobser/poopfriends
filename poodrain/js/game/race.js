// Round the Bend, the rules: a race. Two poops, one drain, first one out of the outfall wins (CONTRACT.md section 3). Everything moves
// in fixed steps of 1 / TUNE.hz; what is left of a frame is carried over, and the places shown are drawn on by that little bit so that
// nothing shakes on a screen whose frames are not a whole number of steps.
import { TUNE, DIFFS, ZONES } from './tune.js';
import { mix, createRng } from './rng.js';
import { where, placeAt, speedOf } from './swim.js';
import { setThing, gapTo, solidAt, makeThing } from './things.js';
import { advance, HIT, H, HZ, listThings } from './step.js';
import { createCpu } from './cpu.js';
import { plan } from './plan.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), P = { x: 0, y: 0, a: 0 };
const firstBend = (D) => { let g = D.segs[0]; for (let c = 0; c < 4; c++) { for (let i = 0; i < g.n; i++) if (Math.abs(g.k[i]) > 1e-4) return g.k[i] > 0 ? -1 : 1; if (!g.next.length) break; g = D.segs[g.next[0]]; } return -1; };      // the way the first bend goes: -1 left, 1 right
const START = 18;            // units to either side of the middle the two poops drop in at
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createRace({ drain, players = [], diff = 'easy', seed = 1 }) {
  const D = drain, segs = D.segs, hard = diff === 'hard', rng = createRng(mix(seed, 991)), last = segs.find((g) => !g.next.length) || segs[segs.length - 1];
  const things = D.things.map((t) => ({ ...t })), events = [], N = Math.max(1, Math.min(2, players.length || 2));
  const pair = N === 2 && !players.slice(0, 2).some((c) => c && c.cpu > 0), cost = pair ? TUNE.pair[hard ? 'hard' : 'easy'] : { stall: TUNE.stall, slow: TUNE.grazeSlow, rub: TUNE.pair.easy.rub, drag: TUNE.rubDrag };      // two people: no lives, a bump only costs time (TUNE.pair)
  for (const th of things) {
    if ((hard || pair) && th.kind === 'roll') { const id = th.id, n = makeThing(id, 'bubble', segs[th.seg], th.i, th.side); Object.assign(th, n); }      // one life is one life, and two people have none to add to: a bubble instead
    if (N < 2 && th.kind === 'clog') th.state = 'gone';
  }
  const first = firstBend(D), by = listThings(D, things), movers = things.filter((t) => t.move);
  const lives = (DIFFS[diff] || DIFFS.easy).lives, poops = [], own = [];
  for (let p = 0; p < N; p++) {
    const c = players[p] || {}, side = p ? START : -START;
    poops.push({ friend: c.friend || 'rabbit', name: c.name || '', cpu: c.cpu | 0, x: 0, y: 0, a: 0, v: TUNE.speed, turn: 0, steer: 0, next: first, r: TUNE.r, seg: 0, i: 0, s: 0, depth: 0, side, zone: 0,
      lives, shield: false, safe: 0, boost: 0, small: 0, flush: 0, slow: false, state: 'bowl', stateT: 0, hits: 0, picks: 0, time: 0, place: 0, wall: 0, rub: 0,
      k: 0, k2: 0, alt: -1, w: segs[0].w[0], room: segs[0].w[0] });
    own.push({ px: 0, py: 0, near: 0, slowT: 0, jet: null, fx: 0, fy: 0, fa: 0, tx: 0, ty: 0, ta: 0, back: 0, backSeg: 0, brain: c.cpu > 0 ? createCpu(D, clamp(c.cpu | 0, 1, 3), mix(seed, 17, p)) : null, forked: -1, slide: 0 });
  }
  const race = { drain: D, diff, pair, time: -TUNE.countIn, poops, things, events, state: { phase: 'count', count: Math.ceil(TUNE.countIn), leader: -1, gap: 0, winner: null, why: null } };
  const state = race.state; let ticks = Math.round(-TUNE.countIn * HZ), acc = 0, countSaid = 0, frozen = 0;
  const say = (type, p, o) => { const e = o || {}; e.type = type; if (p >= 0) e.p = p; events.push(e); return e; };

  /* ------------------------------------------------------------------ the bowl: on rails, round and down the hole */
  function bowl(p, t, out) {
    const g = segs[0], b = D.bowl, u = clamp(-t / TUNE.countIn, 0, 1), side = poops[p].side;
    const spin = (p ? Math.PI : 0) + Math.PI / 2 - (1 - u) * (6 + 5 * (1 - u)), e = 1 - (1 - u) * (1 - u), rad = (b.r - 75) * (0.12 + 0.88 * e), cx = b.x + (g.x[0] - b.x) * (1 - e), cy = b.y + (g.y[0] - 70 - b.y) * (1 - e);
    let x = cx + Math.cos(spin) * rad * 0.92, y = cy + Math.sin(spin) * rad;
    const lx = g.x[0] + g.ty[0] * side + g.tx[0] * TUNE.speed * t, ly = g.y[0] - g.tx[0] * side + g.ty[0] * TUNE.speed * t, k = smooth((t + 0.75) / 0.6);      // the last of it is the run into the hole
    out.x = x + (lx - x) * k; out.y = y + (ly - y) * k;
  }
  const B0 = { x: 0, y: 0 }, B1 = { x: 0, y: 0 };
  function ride(p, t) {
    const q = poops[p]; bowl(p, t, B1); bowl(p, t - 0.02, B0); q.x = B1.x; q.y = B1.y;
    const dx = B1.x - B0.x, dy = B1.y - B0.y; q.v = Math.hypot(dx, dy) / 0.02; const a = turnTo(q.a, Math.atan2(dy, dx)); q.turn = 0; q.a = a;
  }
  function drop(p) {      // GO: in the mouth of the pipe, swimming
    const q = poops[p], g = segs[0]; q.x = g.x[0] + g.ty[0] * q.side; q.y = g.y[0] - g.tx[0] * q.side; q.a = Math.atan2(g.ty[0], g.tx[0]); q.v = TUNE.speed; q.turn = 0; q.state = 'swim'; q.stateT = 0; q.k = 0; where(q, D); q.depth = 0;
  }

  /* ------------------------------------------------------------------ what can happen to a poop */
  const on = (p, kind, yes) => say('effect', p, { kind, on: yes });
  function endFx(p) { const q = poops[p]; if (q.boost > 0) { q.boost = 0; on(p, 'boost', false); } if (q.flush > 0) { q.flush = 0; on(p, 'flush', false); } if (q.slow || own[p].slowT > 0) { q.slow = false; own[p].slowT = 0; on(p, 'slow', false); } }
  function stop(p) { const q = poops[p]; q.v = 0; q.turn = 0; q.rub = 0; own[p].slide = 0; }
  function hit(p, th, forced) {
    const q = poops[p], g = segs[q.seg]; if (q.state !== 'swim' || (q.safe > 0 && !forced)) return;
    const sgn = q.side >= 0 ? 1 : -1, a = Math.atan2(g.ty[q.k], g.tx[q.k]), what = th ? th.kind : 'wall';
    let x = q.x + g.ty[q.k] * sgn * q.r, y = q.y - g.tx[q.k] * sgn * q.r; if (th) { const d = Math.hypot(th.x - q.x, th.y - q.y) || 1; if (!th.bar) { x = q.x + (th.x - q.x) / d * q.r; y = q.y + (th.y - q.y) / d * q.r; } else { x = q.x + Math.cos(q.a) * q.r; y = q.y + Math.sin(q.a) * q.r; } }
    if (q.shield) { q.shield = false; q.safe = TUNE.safe; say('pop', p, { what, x, y }); return; }
    // how hard: the part of its speed that goes INTO what it touched (see TUNE.graze). A bar across the pipe and a forced hit are always hard
    let into = 1; if (!forced) { if (!th) into = Math.max(0, -sgn * Math.sin(q.a - a)); else if (!th.bar) { const d = Math.hypot(th.x - q.x, th.y - q.y) || 1; into = Math.max(0, ((th.x - q.x) * Math.cos(q.a) + (th.y - q.y) * Math.sin(q.a)) / d); } }
    const soft = (!hard || pair) && !forced && into < TUNE.graze;
    if (!pair) q.lives = Math.max(0, q.lives - (hard ? q.lives : soft ? TUNE.grazeCost : 1)); q.hits++; endFx(p);
    say('hit', p, { what, id: th ? th.id : -1, x, y, a, lives: q.lives, soft: soft && q.lives > 0, into });
    if (th && th.by >= 0) th.state = 'gone';      // a thrown hairball only gets you once
    const m = own[p];
    if (q.lives <= 0) { stop(p); q.state = 'out'; q.stateT = 0; say('stuck', p, { x: q.x, y: q.y }); stuck(p); return; }
    if (soft) { q.v *= cost.slow; q.rub = Math.max(q.rub, cost.rub + (1 - cost.rub) * into); q.safe = TUNE.grazeSafe; return; }      // a scrape: it keeps swimming, slowed the more the harder it was. swim() slides it along the wall if it stays there
    stop(p); q.state = 'stall'; q.stateT = 0; m.fx = q.x; m.fy = q.y; m.fa = q.a;
    let bg = g, i = q.i - TUNE.back / g.ds; if (i < 0) { if (g.prev.length === 1) { bg = segs[g.prev[0]]; i = Math.max(0, bg.n - 1 + i); } else i = 0; }
    m.back = i; m.backSeg = bg.id; placeAt(bg, i, 0, P); m.tx = P.x; m.ty = P.y; m.ta = turnTo(q.a, P.a);
  }
  function up(p) {      // moving again after a stall
    const q = poops[p], m = own[p]; q.x = m.tx; q.y = m.ty; q.a = m.ta; q.seg = m.backSeg; q.k = m.back | 0; q.alt = -1; where(q, D); stop(p); q.state = 'swim'; q.stateT = 0; q.safe = TUNE.safe; if (m.brain) m.brain.fresh(); say('up', p, { lives: q.lives });
  }
  function out(p) {
    const q = poops[p]; q.state = 'done'; q.stateT = 0; q.time = Math.max(0.01, ticks / HZ); q.place = poops.some((o) => o.place === 1) ? 2 : 1; q.s = D.length; q.depth = 1;
    say('out', p, { place: q.place, time: q.time }); if (state.phase === 'run') over(p, 'out');
  }
  function stuck(p) {
    for (const th of things) if (th.kind === 'clog' && th.state === 'there') th.state = 'gone';      // nobody left to throw at
    if (state.phase !== 'run') return;
    if (N < 2) { over(null, null); return; }
    const o = poops[1 - p]; if (o.state === 'out') { const w = o.s >= poops[p].s ? 1 - p : p; over(w, 'further'); return; }
    // the owner, 2026-12-29: "when I lose against the CPU I don't want to wait for it to finish". A person stuck against the computer has lost: the race ends there.
    const cpu = (i) => !!(players[i] && players[i].cpu > 0); if (cpu(1 - p) && !cpu(p)) over(1 - p, 'stuck');
  }
  function over(w, why) { state.phase = 'over'; state.winner = w; state.why = why; frozen = 0; if (w != null) { poops[w].place = 1; if (N > 1) poops[1 - w].place = 2; } say('over', -1, { winner: w, why }); }

  /* ------------------------------------------------------------------ pickups */
  function give(p, kind) {
    const q = poops[p];
    if (kind === 'life' || kind === 'roll') { if (!hard && !pair) q.lives = Math.min(TUNE.maxLives, q.lives + 1); } else if (kind === 'shield' || kind === 'bubble') q.shield = true;
    else if (kind === 'boost' || kind === 'chili') { if (q.boost <= 0) on(p, 'boost', true); q.boost = TUNE.boostTime; }
    else if (kind === 'small' || kind === 'prune') { if (q.small <= 0) on(p, 'small', true); q.small = TUNE.smallTime; }
    else if (kind === 'flush') { if (q.flush <= 0) on(p, 'flush', true); q.flush = TUNE.flushTime; q.turn = 0; }
    else if (kind === 'clog') return clog(p);
    return true;
  }
  function clog(p) {      // a hairball down the other poop's pipe: somewhere it can be seen coming, with a way past that the planner has swum
    if (N < 2) return false; const to = 1 - p, q = poops[to]; if (q.state !== 'swim' && q.state !== 'stall') return false;
    for (let pass = 0; pass < 3; pass++) {
      const pad = [1.2, 0.8, 0.5][pass] * speedOf(q.zone); let g = segs[q.seg], i = q.i, d = 0, tries = 0;
      while (d < 2300) {
        i += 4; d += 4 * g.ds; if (i >= g.n - 1) { if (!g.next.length) break; i -= g.n - 1; g = segs[g.next[0]]; }
        if (d < TUNE.clogAhead || g.bridge || g.twin >= 0 || i < 10 || i > g.n - 11) continue;
        const k = i | 0, n = pad / g.ds; let ok = !(g.next.length !== 1 && i > g.n - 1 - n) && !(g.prev.length > 1 && i < n);
        for (const u of g.under) if (i > u[0] - 5 && i < u[1] + 5) ok = false;
        for (let j = Math.max(0, k - 12); ok && j <= Math.min(g.n - 1, k + 6); j++) if (Math.abs(g.k[j]) > (pass < 2 ? 1 / 260 : 1 / 200)) ok = false;
        const s = g.s0 + i * g.ds; for (let c = 0; ok && c < things.length; c++) { const th = things[c]; if (th.state === 'there' && !th.pick && Math.abs(th.s - s) < pad + (th.move === 2 ? th.span * 10 : 0)) ok = false; }
        if (!ok) continue; if (++tries > 6) break;
        for (const sgn of rng() < 0.5 ? [1, -1] : [-1, 1]) {
          const th = solidAt(things.length, 'hair', g, k, sgn, TUNE.r * 4.4, rng); if (!th) continue; th.by = p;
          if (q.state === 'swim' && q.flush <= 0) { const o = plan(D, things.concat(th), { from: q, t0: ticks / HZ, until: Math.min(D.length - 1, th.s + 120), budget: 5000, margin: 3 }); for (const m of movers) setThing(m, segs, ticks / HZ); if (!o.ok) continue; }
          things.push(th); by[g.id].push(th); say('clog', p, { to, id: th.id, x: th.x, y: th.y }); return true;
        }
      }
    }
    return false;
  }
  function pickUp(p, seg, i) {
    const q = poops[p], list = by[seg];
    for (let c = 0; c < list.length; c++) {
      const th = list[c]; if (!th.pick || th.state !== 'there' || Math.abs(th.i - i) > 8 || gapTo(th, q.x, q.y, q.r) > 0) continue;
      th.state = 'taken'; th.by = p; q.picks++; say('pick', p, { id: th.id, kind: th.kind }); give(p, th.pick);
    }
  }

  /* ------------------------------------------------------------------ one poop, one fixed step */
  function change(p, was) {      // it has gone into another pipe
    const q = poops[p], g = segs[q.seg]; if (g.bridge && !segs[was].bridge) say('bridge', p, { seg: g.id });
    if (g.zone > q.zone) { q.zone = g.zone; say('zone', p, { zone: g.zone }); }
  }
  function swim(p, t) {
    const q = poops[p], m = own[p], was = q.seg;
    q.r += ((q.small > 0 ? TUNE.smallR : TUNE.r) - q.r) * Math.min(1, H * 9); if (Math.abs(q.r - TUNE.r) < 0.02) q.r = TUNE.r;
    if (q.small > 0 && (q.small -= H) <= 0) { q.small = 0; on(p, 'small', false); }
    if (q.boost > 0 && (q.boost -= H) <= 0) { q.boost = 0; on(p, 'boost', false); }
    if (q.flush > 0) { ridden(p); if (q.seg !== was) change(p, was); return; }
    if (m.brain) { const d = m.brain.step(q, by, t, H); if (d) lean(p, q.next); }      // (the computer has the same one button)
    const mul = (q.boost > 0 ? TUNE.boost : 1) * (1 - cost.drag * q.rub), e = advance(q, D, by, t, q.r, mul), th = HIT.th;
    if (q.slow) { if (m.slowT <= 0) on(p, 'slow', true); m.slowT = 0.12; } else if (m.slowT > 0 && (m.slowT -= H) <= 0) { m.slowT = 0; on(p, 'slow', false); }
    if (HIT.jet) { if (m.jet !== HIT.jet) { m.jet = HIT.jet; say('shove', p, { id: HIT.jet.id }); } } else if (m.jet && Math.abs(m.jet.s - q.s) > 130) m.jet = null;
    if (q.seg !== was) change(p, was);
    const g = segs[q.seg]; if (g.twin >= 0 && q.alt < 0 && q.i > g.part && q.i < g.meet && m.forked !== q.seg) { m.forked = q.seg; say('fork', p, { seg: q.seg }); }
    pickUp(p, q.seg, q.i); if (q.alt >= 0) pickUp(p, q.alt, q.k2);
    // A wall it is safe from, or was already sliding along, is no new bump: it slides, and the wall drags on it. (Until 2026-12-30 sliding kept it `safe` for as long as it
    // lasted, at full speed and through everything solid on the way: nothing was faster.) A solid thing is still a hit once `safe` has run out.
    const room = q.room - q.r, thing = e < 0 && th; let press = -1;
    if (m.slide > 0) m.slide -= H;
    if (room < 0.5 && (q.safe > 0 || (m.slide > 0 && !thing))) {
      m.slide = 0.2; press = 0;
      if (room < 0) { const h = q.k, sg = q.side > 0 ? 1 : -1, tx = g.tx[h], ty = g.ty[h]; q.x += ty * sg * room; q.y -= tx * sg * room; const al = Math.atan2(ty, tx), off = Math.atan2(Math.sin(q.a - al), Math.cos(q.a - al)); press = clamp(-sg * Math.sin(off) / TUNE.rubPress, 0, 1); if (off * -sg > 0 || Math.abs(off) > 1.4) q.a -= off * Math.min(1, H * 14); where(q, D); }
    }
    if (press < 0) q.rub = Math.max(0, q.rub - H / TUNE.rubOut);
    else { const to = TUNE.rubLight + (1 - TUNE.rubLight) * press; q.rub = q.rub < to ? Math.min(to, q.rub + H / TUNE.rubIn) : Math.max(to, q.rub - H / TUNE.rubOut); }
    if (q.safe > 0) { q.safe -= H; if (q.safe <= 0) q.safe = th && e < 1 ? 0.02 : 0; }      // never let go of it while it is still inside something solid
    else if (e < 0 && (thing || press < 0)) { hit(p, th); if (q.state !== 'swim') return; }
    else if (e < 4.5 && t - m.near > 1) { m.near = t; say('near', p); }
    if (!g.next.length && q.k === g.n - 1 && (q.x - g.x[q.k]) * g.tx[q.k] + (q.y - g.y[q.k]) * g.ty[q.k] >= 0) out(p);
  }
  function ridden(p) {      // the water has it: down the middle, safe
    const q = poops[p], want = speedOf(segs[q.seg].zone) * TUNE.flushSpeed, dv = TUNE.accel * 2.5 * H; q.v = q.v < want ? Math.min(want, q.v + dv) : Math.max(want, q.v - dv);
    q.rub = 0; let g = segs[q.seg], i = q.i + q.v * H / g.ds, side = q.side * (1 - Math.min(1, H * 6)), off = false;
    while (i >= g.n - 1) { if (!g.next.length) { i = g.n - 1; off = true; break; } i = (i - (g.n - 1)) * g.ds; g = segs[g.next[g.next.length > 1 && q.side > 0 ? 1 : 0]]; i /= g.ds; }      // at a fork: the arm nearer its side
    placeAt(g, i, side, P); q.x = P.x; q.y = P.y; q.a = turnTo(q.a, P.a); q.turn = 0; q.seg = g.id; q.k = Math.min(g.n - 1, i | 0); q.i = i; q.side = side; q.alt = -1; q.w = g.w[q.k]; q.room = q.w - Math.abs(side); q.s = g.s0 + (g.s1 - g.s0) * i / (g.n - 1);
    if (g.twin >= 0 && i > g.part && i < g.meet && own[p].forked !== g.id) { own[p].forked = g.id; say('fork', p, { seg: g.id }); }
    pickUp(p, q.seg, q.i);
    if ((q.flush -= H) <= 0) { q.flush = 0; q.safe = Math.max(q.safe, 0.9); where(q, D); on(p, 'flush', false); }
    if (off) { q.flush = 0; out(p); }
  }
  function tick() {
    ticks++; const t = ticks / HZ;
    if (state.phase === 'count') {
      if (ticks >= 0) { for (let p = 0; p < N; p++) drop(p); state.phase = 'run'; state.count = 0; say('go', -1); }
      else { for (const q of poops) q.stateT += H; const n = Math.ceil(-t); state.count = n; if (n !== countSaid) { countSaid = n; say('count', -1, { n }); } }
      return;
    }
    if (state.phase === 'over') frozen += H;
    for (let p = 0; p < N; p++) {
      const q = poops[p], m = own[p]; q.stateT += H;
      if (q.state === 'stall') {
        const f = smooth((q.stateT - cost.stall + TUNE.stall - 0.2) / (TUNE.stall - 0.3)); q.x = m.fx + (m.tx - m.fx) * f; q.y = m.fy + (m.ty - m.fy) * f; q.a = m.fa + (m.ta - m.fa) * f;
        if (q.stateT >= cost.stall && state.phase === 'run') up(p);
      } else if (q.state === 'done') { q.v = Math.max(0, q.v - 260 * H); q.x += Math.cos(q.a) * q.v * H; q.y += Math.sin(q.a) * q.v * H; q.a = turnTo(q.a, q.a + (D.end.a - q.a) * H * 3); }
      else if (q.state === 'swim') {
        if (state.phase === 'over') { if (q.v > 0) { q.v = Math.max(0, q.v - 420 * H); const g = segs[q.seg], i = Math.min(g.n - 1, q.i + q.v * H / g.ds); placeAt(g, i, q.side, P); q.x = P.x; q.y = P.y; q.a += Math.atan2(Math.sin(P.a - q.a), Math.cos(P.a - q.a)) * H * 6; q.i = i; q.k = i | 0; q.turn = 0; } }      // the race is won: the other drifts to a stop
        else { swim(p, t); q.depth = clamp(q.s / D.length, 0, 1); }
      }
      if (state.phase !== 'over' && q.state === 'swim') q.depth = clamp(q.s / D.length, 0, 1);
    }
    if (N > 1) {
      const d = poops[0].s - poops[1].s; state.gap = Math.abs(d);
      const l = d > 14 ? 0 : d < -14 ? 1 : state.leader; if (l !== state.leader && state.phase === 'run') { const had = state.leader; state.leader = l; if (had >= 0 || t > 1.5) say('lead', l); }
    } else state.leader = 0;
  }
  function lean(p, dir) { const q = poops[p]; dir = dir < 0 ? -1 : 1; if (q.steer === dir) return; q.steer = dir; q.next = -dir; say('lean', p, { dir }); }

  /* ------------------------------------------------------------------ what the others call */
  let shownCount = false;
  function show(rem) {      // the places to draw: the last step's, moved on by the part of a step left over
    const t = ticks / HZ + rem; race.time = t;
    for (let p = 0; p < N; p++) {
      const q = poops[p], m = own[p];
      if (state.phase === 'count') { ride(p, Math.min(0, t)); q.depth = 0; } else { m.px = q.x; m.py = q.y; if (q.state === 'swim' && rem > 0) { q.x += Math.cos(q.a) * q.v * rem; q.y += Math.sin(q.a) * q.v * rem; } }
    }
    for (let c = 0; c < movers.length; c++) setThing(movers[c], segs, t);
    shownCount = state.phase === 'count';
  }
  race.step = (dt) => {
    if (fresh) fresh = false; else events.length = 0;
    if (!shownCount) for (let p = 0; p < N; p++) { poops[p].x = own[p].px; poops[p].y = own[p].py; }
    acc += clamp(dt || 0, 0, 0.1); while (acc >= H - 1e-7) { acc -= H; tick(); } if (acc < 0) acc = 0;
    show(acc);
  };
  let fresh = false;      // presses made between two steps are told in the next one's events
  /** The one button: turn the other way. */
  race.flip = (p) => { const q = poops[p]; if (q) race.steer(p, q.next); };
  /** A lean by name: the tests and the planner's playback. No player's hand reaches this. */
  race.steer = (p, dir) => { const q = poops[p]; if (!q || own[p].brain || state.phase !== 'run' || q.state === 'out' || q.state === 'done' || q.state === 'bowl') return; if (!fresh) { events.length = 0; fresh = true; } lean(p, dir); };
  const debug = (fn) => (...a) => { if (!shownCount) for (let p = 0; p < N; p++) { poops[p].x = own[p].px; poops[p].y = own[p].py; } if (!fresh) { events.length = 0; fresh = true; } const r = fn(...a); show(acc); return r; };
  const start = () => { if (state.phase === 'count') { ticks = -1; tick(); } };
  race.debug = {
    auto(p, level) { own[p].brain = level > 0 ? createCpu(D, clamp(level | 0, 1, 3), mix(seed, 17, p)) : null; },
    warp: debug((p, s) => { start(); s = clamp(s, 0, D.length - 20); const g = segs.find((e) => s >= e.s0 && s < e.s1) || last, i = (s - g.s0) / (g.s1 - g.s0) * (g.n - 1), q = poops[p]; placeAt(g, i, 0, P); q.x = P.x; q.y = P.y; q.a = P.a; q.seg = g.id; q.k = i | 0; q.alt = -1; q.turn = 0; q.zone = g.zone; where(q, D); q.depth = q.s / D.length; }),
    hit: debug((p) => { start(); hit(p, null, true); }),
    give: debug((p, kind) => { start(); return give(p, kind); }),
    finish: debug((p) => { start(); const q = poops[p]; if (q.state === 'done' || q.state === 'out') return; q.x = D.end.x; q.y = D.end.y; q.a = D.end.a; q.seg = last.id; q.k = last.n - 1; q.alt = -1; where(q, D); out(p); }),
    text() { return `${state.phase} ${race.time.toFixed(2)} ` + poops.map((q) => `${q.state} seg ${q.seg} i ${q.i.toFixed(1)} side ${q.side.toFixed(0)}/${q.w.toFixed(0)} s ${q.s.toFixed(0)} ${ZONES[q.zone].id} v ${q.v.toFixed(0)} lives ${q.lives}`).join(' | '); },
  };
  for (const th of things) if (th.pick) th.a = 0;
  show(0); return race;
}
