// The rules (CONTRACT.md section 1). Fixed steps of 1 / TUNE.hz: the same number and the same hands give the same run at any frame rate. No DOM.
import { TUNE as T, TAU, ZONES, PACES, POINTS, wrap, hurts, ANIMALS } from '../core/catalog.js';
import { buildCourse, angleAt } from './course.js';
import { BURP } from './stomach.js';

export function createRun({ players = [{ friend: 'rabbit' }], pace = 'regular', seed = 1 } = {}) {
  if (!PACES[pace]) pace = 'regular'; const course = buildCourse({ seed, pace }), H = 1 / T.hz, all = course.things, N = Math.min(2, Math.max(1, players.length)), warn = PACES[pace].warn;
  const state = { phase: 'count', why: '', t: 0, time: -T.countIn, count: 3, zone: 0, depth: 0, dist: course.dist(-T.countIn), speed: 0, pool: 0, mid: 0, poolSoon: 0, midSoon: 0, burp: 0, burpIn: 9, burpDir: 0, winner: -1 }, events = [], things = [], burning = []; // burning: what has landed and is not over (th.last)
  const P = players.slice(0, N).map((q, i) => ({
    friend: q.friend, name: q.name || (ANIMALS[q.friend] || {}).name || 'Somebody', a: N === 1 ? 0 : i ? -0.6 : 0.6, v: 0, dir: 0, hearts: T.hearts, flips: T.flips, score: 0, points: 0,
    safe: 0, held: 0, fly: -1, from: 0, away: 0, gone: false, depth: 0, hits: 0, nears: 0, sweets: 0, clean: 0, shoves: 0, outs: 0, zoneHits: 0, pushed: 0, wet: 0, out: 1, coat: 0, hiss: 0 }));
  let bigSaid = false, acc = 0, head = 0, tail = 0, touching = false;

  const say = (type, p, o) => { events.push(o ? { type, p, ...o } : { type, p }); };
  const on = (q) => !q.gone && q.fly < 0;      // sitting on the rim
  function give(p, n) { const q = P[p]; q.points = Math.max(0, q.points + n); }

  function gone(p) {
    const q = P[p]; q.gone = true; q.outs++; q.held = 0; q.v = 0; q.depth = state.depth;
    if (N === 1) { state.phase = 'out'; state.why = 'lost'; state.t = 0; say('lost', p, { a: q.a }); } else { q.away = T.back; give(p, POINTS.gone); say('gone', p, { a: q.a }); }
  }
  function hit(p, th, what) {
    const q = P[p]; if (q.safe > 0 || !on(q)) return false; if (q.coat > 0 && (what === 'pool' || (th && th.fam === 'acid'))) { if (what !== 'pool' && q.hiss <= 0) { q.hiss = 0.5; say('coat', p, { a: q.a }); } return false; } q.hearts--; q.hits++; q.zoneHits++; q.safe = T.safe; const o = P[1 - p]; say('hit', p, { a: q.a, what, id: th ? th.id : 0, hearts: q.hearts });
    if (o && q.pushed > 0) { o.shoves++; give(1 - p, POINTS.shove); say('shove', 1 - p, { a: q.a }); q.pushed = 0; } if (q.hearts <= 0) gone(p); return true;
  }
  function pick(p, th) {
    const q = P[p]; th.taken = p + 1; if (th.kind === 'heart') { if (q.hearts < T.hearts) q.hearts++; else give(p, POINTS.full); } else if (th.kind === 'flip') { if (q.flips < T.maxFlips) q.flips++; else give(p, POINTS.full); } else if (th.kind === 'milk') q.coat = T.coat; else { q.sweets++; give(p, POINTS.sweet); }
    say('pick', p, { a: q.a, kind: th.kind, id: th.id });
  }
  /** something reaches the rim */
  function land(th) {
    let best = -1, bestD = 9; th.landed = true; if (th.last) burning.push(th);
    for (let p = 0; p < N; p++) {
      const q = P[p]; if (!on(q)) continue; const d = Math.abs(wrap(q.a - th.a)) - th.w; if (th.fam === 'pick') { if (d < T.half && d < bestD) { best = p; bestD = d; } continue; }
      if (d < T.hit) { if (th.fam === 'gum') { if (q.safe <= 0 && q.held <= 0) { q.held = T.gum; say('gum', p, { a: q.a, id: th.id }); } } else if (hit(p, th, th.kind)) th.did = true; } else if (hurts(th) && d < T.hit + T.near && q.safe <= 0 && q.near !== th.t) { q.near = th.t; q.nears++; give(p, POINTS.near); say('near', p, { a: q.a }); }
    }
    if (best >= 0) pick(best, th); if (hurts(th)) say('land', -1, { a: th.a, w: th.w, kind: th.kind, id: th.id, fall: th.fall });
  }
  /** the best place on the rim to drop somebody back in: far from what lands soon, out of the pool, not on their friend */
  function haven(p) {
    let best = 0, top = -9; const o = P[1 - p]; for (let i = 0; i < 48; i++) { const a = wrap(i * TAU / 48); let m = 1.2; for (let j = head; j < all.length && all[j].t < state.time + 1.9; j++) if (all[j].fam !== 'pick') m = Math.min(m, Math.abs(wrap(a - all[j].a)) - all[j].w); m = Math.min(m, Math.abs(wrap(a - state.midSoon)) - state.poolSoon); for (const th of burning) m = Math.min(m, Math.abs(wrap(a - th.a)) - th.w); if (o && on(o)) m = Math.min(m, Math.abs(wrap(a - o.a)) - 0.2); if (m > top + 1e-9) { top = m; best = a; } } return best;
  }

  /** everybody goes round, and shoves */
  function move(slide) {
    const k = 1 - Math.exp(-H / T.ease * 1.6), two = N === 2 && on(P[0]) && on(P[1]); let gap = 0, s = 1, over = -1; if (two) { gap = wrap(P[1].a - P[0].a); s = gap < 0 ? -1 : 1; over = 2 * T.half - Math.abs(gap); }
    for (let p = 0; p < N; p++) {
      const q = P[p]; if (q.gone) continue; q.safe = Math.max(0, q.safe - H); q.coat = Math.max(0, q.coat - H); q.hiss = Math.max(0, q.hiss - H); q.pushed = Math.max(0, q.pushed - H);
      if (q.fly >= 0) { q.fly += H / T.flip; if (q.fly >= 1) { q.fly = -1; q.a = wrap(q.from + Math.PI); q.v = 0; say('flop', p, { a: q.a }); } continue; }
      let want = q.held > 0 ? 0 : -q.dir * T.spin; if (q.wet > 0) { q.wet -= H; q.v = q.out * T.spin * 0.8; if (q.wet <= 0) q.v *= 0.3; continue; } if (q.held > 0 && (q.held -= H) <= 0) { q.held = 0; say('free', p); } if (!q.dir && !q.held && slide) want = -Math.sin(q.a) * slide;
      if (over > -0.004 && !q.dir) { const o = P[1 - p], toMe = p ? s : -s; if (-o.dir * toMe > 0 && !o.held) want = -o.dir * T.spin * (2 * T.push - 1); }      // somebody who only sits there gives way a little faster than half
      q.v += (want - q.v) * k;
    }
    if (two && over > -0.0005) {
      const rel = (P[1].v - P[0].v) * s; if (rel < 0) { // closing: from here on they go as one
        if (!touching && rel < -T.spin * 0.3) { const p = Math.abs(P[0].v) > Math.abs(P[1].v) ? 0 : 1; say('bump', p, { a: wrap(P[0].a + gap / 2), k: Math.min(1, -rel / T.spin / 1.6) }); }
        const u = (P[0].v + P[1].v) / 2; P[0].v = P[1].v = u; for (let p = 0; p < 2; p++) { const to = p ? -s : s; if (-P[p].dir * to > 0 && !P[p].held && u * to > T.spin * 0.2) P[1 - p].pushed = T.blame; } }
      touching = true;
    } else if (two && over < -0.03) touching = false; else if (!two) touching = false;
    for (let p = 0; p < N; p++) if (on(P[p])) P[p].a = wrap(P[p].a + (P[p].v + (P[p].held > 0 ? 0 : state.burp)) * H);      // a burp takes everybody along, but for who is stuck
    if (two) { gap = wrap(P[1].a - P[0].a); s = gap < 0 ? -1 : 1; over = 2 * T.half - Math.abs(gap); if (over > 0) { const c = Math.min(over / 2, T.apart * H); P[0].a = wrap(P[0].a - s * c); P[1].a = wrap(P[1].a + s * c); } }
  }

  function tick() {
    const S = state; S.t += H; if (S.phase === 'over') return; if (S.phase === 'out') { if (S.why === 'lost') { S.time += H * 0.35; S.dist = course.dist(S.time); } if (S.t >= (S.why === 'lost' ? T.lost : T.out)) finish(); return; }
    S.time += H; if (S.phase === 'count') { S.dist = course.dist(0) - 0.0001; const n = Math.max(1, Math.ceil(-S.time - 1e-9)); if (n !== S.count || S.t <= H * 1.5) { S.count = n; if (S.time < -1e-6) say('count', -1, { n }); } move(0); if (S.time >= -1e-9) { S.phase = 'run'; S.count = 0; S.time = 0; S.t = 0; say('go', -1); say('zone', -1, { zone: 0 }); } return; }
    S.dist = course.dist(S.time); S.speed = course.speed(S.time); S.depth = Math.min(1, S.time / course.total);
    const z = course.zoneAt(S.time); if (z !== S.zone) { tidy(); S.zone = z; say('zone', -1, { zone: z }); }
    S.pool = 0; S.poolSoon = 0; S.burp = 0; S.burpIn = 9; if (z === 1) { // where the acid is, and all the places it will have been to before the warning is up
      S.pool = course.pool(S.time); S.mid = course.mid(S.time); let lo = 9, hi = -9; for (let i = 0; i <= 12; i++) { const u = S.time + warn * i / 12, w = course.pool(u), m = course.mid(u); if (w > 0.02) { lo = Math.min(lo, m - w); hi = Math.max(hi, m + w); } } if (hi > lo) { S.midSoon = (lo + hi) / 2; S.poolSoon = (hi - lo) / 2; }
      for (const b of course.burps) { const left = b.t - S.time; if (left > -BURP.len && left < S.burpIn) { S.burpIn = left; S.burpDir = b.dir; } if (left <= 0 && left > -H) say('burp', -1, { dir: b.dir }); } S.burp = course.push(S.time); if (!bigSaid && S.time >= course.bigAt) { bigSaid = true; if (S.time < course.bigAt + 1) say('big', -1, { name: course.big }); }
    }
    move(ZONES[z].slide);
    while (head < all.length && all[head].t <= S.time) land(all[head++]); for (let i = burning.length - 1; i >= 0; i--) { const th = burning[i]; if (S.time > th.t + th.last) { burning.splice(i, 1); say('done', -1, { a: th.a, w: th.w, kind: th.kind, id: th.id }); } else for (let p = 0; p < N; p++) if (on(P[p]) && Math.abs(wrap(P[p].a - th.a)) - th.w < T.hit * 0.8 && hit(p, th, th.kind)) th.did = true; }
    while (tail < all.length && all[tail].D < S.dist + T.far) tail++;
    for (let p = 0; p < N; p++) {
      const q = P[p]; if (q.gone) { if (N === 2 && (q.away -= H) <= 0) { q.gone = false; q.away = 0; q.hearts = T.hearts; q.flips = Math.max(1, q.flips); q.a = haven(p); q.v = 0; q.safe = T.safe; say('back', p, { a: q.a }); } }
      else { q.points += POINTS.sec * H; if (S.pool > 0.06 && on(q)) { const d = wrap(q.a - S.mid), in_ = S.pool - Math.abs(d); if (in_ > 0) { if (q.coat > 0) q.points += POINTS.wade * H; else if (hit(p, null, 'pool')) { q.out = d < 0 ? -1 : 1; q.wet = Math.max(0.36, (in_ + 0.35) / T.spin / 0.8); } } } } q.score = Math.round(q.points); if (!q.gone) q.depth = S.depth; if (S.phase !== 'run') return;
    }
    if (S.time >= course.total) { tidy(); for (const q of P) { q.depth = 1; q.score = Math.round(q.points); } S.depth = 1; S.phase = 'out'; S.why = 'out'; S.t = 0; say('out', -1); }
  }
  /** the end of a stretch: whoever was not hit in it is paid */
  function tidy() { for (let p = 0; p < N; p++) { const q = P[p]; if (!q.zoneHits && !q.gone) { q.clean++; give(p, POINTS.clean); q.score = Math.round(q.points); say('clean', p, { a: q.a }); } q.zoneHits = 0; } }
  function finish() { state.phase = 'over'; state.t = 0; state.winner = N === 2 ? (P[0].score === P[1].score ? -1 : P[0].score > P[1].score ? 0 : 1) : state.why === 'out' ? 0 : -1; say('over', -1, { winner: state.winner, why: state.why }); }

  const run = {
    course, players: P, things, state, events, pace, seed, warn, angleAt: (th) => angleAt(th, th.t - state.time),
    turn(p, dir) { if (P[p]) P[p].dir = dir > 0 ? 1 : dir < 0 ? -1 : 0; },
    flip(p) { const q = P[p]; if (!q || state.phase !== 'run' || !on(q)) return false; if (q.flips < 1) { say('empty', p, { a: q.a }); return false; } q.flips--; q.fly = 0; q.from = q.a; q.held = 0; q.v = 0; say('flip', p, { a: q.a }); return true; },
    skip() { if (state.phase === 'out') { events.length = 0; finish(); return true; } return false; },
    step(dt) {
      if (fresh) fresh = false; else events.length = 0; if (early.length) { for (const e of early) events.push(e); early.length = 0; } acc += Math.min(0.1, Math.max(0, dt)); while (acc >= H - 1e-9) { acc -= H; tick(); }
      let n = 0; for (let i = Math.max(0, head - 30); i < tail; i++) { const th = all[i]; if (th.t + (th.last || 0) > state.time || state.dist - th.D < T.eye * 0.8) things[n++] = th; } things.length = n;
    },
    debug: { warp(t) { state.time = t; state.phase = 'run'; state.zone = course.zoneAt(t); state.dist = course.dist(t); head = 0; while (head < all.length && all[head].t <= t) head++; tail = head; burning.length = 0; bigSaid = t > course.bigAt; }, hit: (p) => hit(p, null, 'test'), get head() { return head; } },
  };
  let fresh = true; const early = []; { const f = run.flip; run.flip = (p) => { const n = events.length, v = f(p); while (events.length > n) early.push(events.splice(n, 1)[0]); return v; }; }      // a flip between two steps is told in the next one
  return run;
}
