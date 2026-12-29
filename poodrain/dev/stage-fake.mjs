// A small made-up drain in the catalog's exact shape, and a made-up race with the contract's fields: enough to look at the stage without the rules (js/game).
// Bends, an S, a U-bend, a loop that crosses itself on a bridge, a fork that joins again, one of everything lying about. No walls: nothing here is a rule.
import { TUNE, ZONES, THINGS, DIFFS } from '../js/core/catalog.js';
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function fakeDrain() {
  let x = 0, y = 0, a = Math.PI / 2; const segs = [], ds = TUNE.ds; let xs = [x], ys = [y];
  const run = (len, turn = 0) => { const n = Math.round(len / ds), da = turn / n; for (let i = 0; i < n; i++) { a += da / 2; x += Math.cos(a) * ds; y += Math.sin(a) * ds; a += da / 2; xs.push(x); ys.push(y); } };
  const bend = (deg, r) => run(Math.abs(deg) * Math.PI / 180 * r, deg * Math.PI / 180);
  const seg = (o = {}) => { const s = make(xs, ys, o); xs = [x]; ys = [y]; return s; };
  const make = (X, Y, o) => { const n = X.length, s = { id: segs.length, n, x: Float32Array.from(X), y: Float32Array.from(Y), w: new Float32Array(n).fill(66), tx: new Float32Array(n), ty: new Float32Array(n), ds, s0: 0, s1: 0, next: [], prev: [], zone: 0, bridge: false, over: -1, ...o }; for (let i = 0; i < n; i++) { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), l = Math.hypot(X[q] - X[p], Y[q] - Y[p]) || 1; s.tx[i] = (X[q] - X[p]) / l; s.ty[i] = (Y[q] - Y[p]) / l; } segs.push(s); return s; };
  const tie = (p, q) => { p.next.push(q.id); q.prev.push(p.id); };
  run(700); bend(50, 260); bend(-100, 220); bend(50, 260); run(200); const A = seg();                                       // the lesson: a soft S
  bend(-90, 160); run(120); bend(180, 170); run(120); bend(-90, 160); run(300); const B = seg({ zone: 1 }); tie(A, B);        // a U-bend and back
  run(520); bend(270, 220); run(90); const C = seg({ zone: 2 }); tie(B, C);                                                  // round, and ...
  run(260); const D = seg({ zone: 2, bridge: true, over: C.id }); tie(C, D);                                                 // ... over itself
  run(120); bend(90, 200); run(300); const E = seg({ zone: 2 }); tie(D, E);
  const x0 = x, y0 = y, c = Math.cos(a), s = Math.sin(a), arm = (H, L) => { const X = [], Y = []; let u = 0; while (u < 1) { const h = H * Math.sin(Math.PI * u) ** 2; X.push(x0 + c * L * u - s * h); Y.push(y0 + s * L * u + c * h); const d = H * Math.PI * Math.sin(TAU * u); u += ds / Math.hypot(L, d); } X.push(x0 + c * L); Y.push(y0 + s * L); return make(X, Y, { zone: 3 }); };
  const F = arm(150, 1000), G = arm(-190, 1000); tie(E, F); tie(E, G); x = x0 + c * 1000; y = y0 + s * 1000; xs = [x]; ys = [y];
  run(200); bend(90, 300); bend(-180, 260); bend(90, 300); run(900); const Z = seg({ zone: 4 }); tie(F, Z); tie(G, Z);
  let at = 0; for (const q of segs) { if (q === G) { q.s0 = F.s0; q.s1 = F.s1; q.zone = 3; } else { q.s0 = at; at += (q.n - 1) * ds; q.s1 = at; } }
  const things = [], put = (kind, q, f, side = 0, more = {}) => { const i = Math.round((q.n - 1) * f), nx = q.ty[i], ny = -q.tx[i]; things.push({ id: things.length, kind, seg: q.id, i, s: q.s0 + (q.s1 - q.s0) * f, side, x: q.x[i] + nx * side, y: q.y[i] + ny * side, a: 0, r: THINGS[kind].r, look: 0, state: 'there', amp: 0, period: 3, phase: 0, len: 0, ...more }); return things.at(-1); };
  const across = (q, f, sign) => { const i = Math.round((q.n - 1) * f); return Math.atan2(-q.tx[i] * sign, q.ty[i] * sign); };
  put('duck', A, 0.72, 0, { amp: 30 }); put('bubble', A, 0.55, 20); put('hair', A, 0.85, -30); put('chili', B, 0.12); put('brush', B, 0.45, -66, { a: across(B, 0.45, 1), len: 66 }); put('toy', B, 0.9, 25); put('valve', E, 0.45, 0, { len: 55 }); put('jet', C, 0.12, 66, { a: across(C, 0.12, -1), len: 120 });
  put('slime', C, 0.7, 15); put('prune', E, 0.7, -20); put('flush', F, 0.5); put('roll', G, 0.5); put('fish', G, 0.8, 10, { a: Math.atan2(-s, -c) }); put('clog', Z, 0.2); put('berg', Z, 0.5, 40); put('root', Z, 0.35, 66, { a: across(Z, 0.35, -1), len: 70 });
  const all = [0, 1, 2, 3, 4].map((z) => ({ id: ZONES[z].id, from: Math.min(...segs.filter((q) => q.zone === z).map((q) => q.s0)), to: Math.max(...segs.filter((q) => q.zone === z).map((q) => q.s1)) }));
  return { seed: 7, size: 'short', length: at, segs, bowl: { x: 0, y: -190, r: 330 }, end: { x, y, a }, zones: all, things, bounds: { x0: -3000, y0: -900, x1: 3000, y1: 9000 }, fake: true };
}

export function fakeRace({ drain = fakeDrain(), players = [{ friend: 'rabbit', cpu: 0 }, { friend: 'penguin', cpu: 2 }], diff = 'easy' } = {}) {
  const R = { drain, diff, time: -TUNE.countIn, events: [], things: drain.things.map((t) => ({ ...t })), fake: true, state: { phase: 'count', count: 3, leader: -1, gap: 0, winner: null, why: null } };
  R.poops = players.map((pl, p) => ({ friend: pl.friend, name: pl.friend, cpu: pl.cpu, x: 0, y: -400, a: 0, v: 0, turn: 0, steer: p ? 1 : -1, r: TUNE.r, seg: 0, i: 0, s: 0, depth: 0, side: 0, zone: 0, lives: DIFFS[diff].lives, shield: false, safe: 0, boost: 0, small: 0, flush: 0, slow: false, state: 'bowl', stateT: 0, hits: 0, picks: 0, time: 0, place: 0, auto: true, wait: 0, arm: p }));
  const ev = (type, o) => R.events.push({ type, ...o }); let acc = 0, count = 0;
  const near = (q, id, i) => { const s = drain.segs[id]; let j = clamp(Math.round(i), 0, s.n - 1); const d = (k) => (s.x[k] - q.x) ** 2 + (s.y[k] - q.y) ** 2; while (j < s.n - 1 && d(j + 1) < d(j)) j++; while (j > 0 && d(j - 1) < d(j)) j--; return clamp(j + ((q.x - s.x[j]) * s.tx[j] + (q.y - s.y[j]) * s.ty[j]) / s.ds, 0, s.n - 1); };
  const place = (q) => { const s = drain.segs[q.seg], j = Math.min(s.n - 1, Math.round(q.i)); q.side = (q.x - s.x[j]) * s.ty[j] - (q.y - s.y[j]) * s.tx[j]; q.s = s.s0 + (s.s1 - s.s0) * q.i / (s.n - 1); q.depth = q.s / drain.length; };
  R.steer = (p, dir) => { const q = R.poops[p]; if (q.state === 'bowl' || q.state === 'out' || q.steer === dir) return; q.steer = dir; ev('lean', { p, dir }); };
  const back = (q) => { const s = drain.segs[q.seg]; q.i = Math.max(0, q.i - TUNE.back / s.ds); const j = Math.round(q.i); q.x = s.x[j]; q.y = s.y[j]; q.a = Math.atan2(s.ty[j], s.tx[j]); q.v = 0; q.turn = 0; place(q); };
  const h = 1 / TUNE.hz;
  function tick() {
    R.time += h;
    if (R.time < 0) { const c = Math.ceil(-R.time); if (c !== count) { count = c; R.state.count = c; ev('count', { n: c }); } }
    else if (R.state.phase === 'count') { R.state.phase = 'run'; R.state.count = 0; ev('go', {}); for (const q of R.poops) { q.state = 'swim'; q.x = drain.segs[0].x[0]; q.y = drain.segs[0].y[0]; q.a = Math.PI / 2; q.v = TUNE.speed; } }
    for (const t of R.things) if (t.kind === 'duck') { const s = drain.segs[t.seg], q = Math.sin(R.time * 2) * t.amp; t.x = s.x[t.i] + s.ty[t.i] * q; t.y = s.y[t.i] - s.tx[t.i] * q; } else if (t.kind === 'valve') t.a += h * 1.2;
    R.poops.forEach((q, p) => {
      q.stateT += h; for (const k of ['safe', 'boost', 'small', 'flush']) if (q[k] > 0) q[k] = Math.max(0, q[k] - h); q.r += ((q.small > 0 ? TUNE.smallR : TUNE.r) - q.r) * h * 8;
      if (q.state === 'bowl') { const u = clamp(-R.time / TUNE.countIn, 0, 1), w = p * Math.PI + (1 - u) ** 1.5 * 12, r = 230 * u; q.a = w + Math.PI / 2; q.x = drain.bowl.x * u - Math.cos(w) * r; q.y = drain.bowl.y * u - Math.sin(w) * r; return; }
      if (q.state === 'stall') { if (q.stateT > TUNE.stall) { q.state = 'swim'; q.stateT = 0; q.safe = TUNE.safe; ev('up', { p }); } return; }
      if (q.state === 'out' || q.state === 'done' || R.state.phase === 'over') return;
      const s = drain.segs[q.seg], want = ZONES[q.zone].speed * TUNE.speed * (q.boost > 0 ? TUNE.boost : q.flush > 0 ? TUNE.flushSpeed : 1); q.v += clamp(want - q.v, -TUNE.accel * h, TUNE.accel * h);
      q.wait -= h; if (q.auto && q.wait <= 0) { let f = q.i + q.v * 0.3 / s.ds, g = s; while (f > g.n - 1 && g.next.length) { f = (f - g.n + 1) * g.ds; g = drain.segs[g.next[g.next.length > 1 ? q.arm : 0]]; f /= g.ds; } const j = Math.min(g.n - 1, Math.round(f)), w = Math.atan2(g.y[j] - q.y, g.x[j] - q.x), d = Math.atan2(Math.sin(w - q.a), Math.cos(w - q.a)), dir = d > 0 ? -1 : 1; if (dir !== q.steer) { R.steer(p, dir); q.wait = 0.16; } }
      const rate = -q.steer * TUNE.turn * q.v / TUNE.speed; q.turn += (rate - q.turn) * (1 - Math.exp(-h / TUNE.turnEase * 2)); q.a += q.turn * h; q.x += Math.cos(q.a) * q.v * h; q.y += Math.sin(q.a) * q.v * h; q.i = near(q, q.seg, q.i);
      if (q.i >= s.n - 1.02) { if (!s.next.length) { q.state = 'done'; q.time = R.time; q.place = 1; ev('out', { p, place: 1, time: R.time }); R.state.phase = 'over'; R.state.winner = p; R.state.why = 'out'; ev('over', { winner: p, why: 'out' }); return; } let best = s.next[0]; if (s.next.length > 1) { const d = s.next.map((n) => { const k = near(q, n, 4); return Math.hypot(drain.segs[n].x[Math.round(k)] - q.x, drain.segs[n].y[Math.round(k)] - q.y); }); best = s.next[Math.abs(d[0] - d[1]) < 1e-3 ? q.arm : d[0] < d[1] ? 0 : 1]; } q.seg = best; q.i = near(q, best, 0); const z = drain.segs[best].zone; if (z !== q.zone) { q.zone = z; ev('zone', { p, zone: z }); } }
      else if (s.prev.length === 1 && q.i < 40) { const o = drain.segs[s.prev[0]].next.find((n) => n !== q.seg); if (o != null) { const k = near(q, o, q.i), b = drain.segs[o], j = Math.round(k), m = Math.round(q.i); if (Math.hypot(b.x[j] - q.x, b.y[j] - q.y) < Math.hypot(s.x[m] - q.x, s.y[m] - q.y) - 1) { q.seg = o; q.i = k; } } }
      place(q);
      for (const t of R.things) if (t.state === 'there' && THINGS[t.kind].pick && Math.hypot(t.x - q.x, t.y - q.y) < 36) { t.state = 'taken'; ev('pick', { p, id: t.id, kind: t.kind }); give(p, t.kind); }
    });
    const [a, b] = R.poops, l = a.s === b.s ? -1 : a.s > b.s ? 0 : 1; if (l !== R.state.leader && l >= 0) { R.state.leader = l; ev('lead', { p: l }); } R.state.gap = Math.abs(a.s - b.s);
  }
  function give(p, kind) { const q = R.poops[p]; q.picks++; if (kind === 'roll') q.lives = Math.min(TUNE.maxLives, q.lives + 1); if (kind === 'bubble') q.shield = true; if (kind === 'chili') { q.boost = TUNE.boostTime; ev('effect', { p, kind: 'boost', on: true }); } if (kind === 'prune') { q.small = TUNE.smallTime; ev('effect', { p, kind: 'small', on: true }); } if (kind === 'flush') { q.flush = TUNE.flushTime; ev('effect', { p, kind: 'flush', on: true }); } }
  R.step = (dt) => { R.events.length = 0; acc += dt; while (acc >= h - 1e-9) { acc -= h; tick(); } };
  R.debug = {
    auto(p) { R.poops[p].auto = true; }, give, text: () => '',
    warp(p, s) { const q = R.poops[p], g = drain.segs.find((e) => s >= e.s0 && s <= e.s1); if (R.time < 0) R.step(-R.time + h); q.seg = g.id; q.zone = g.zone; q.i = Math.round((s - g.s0) / (g.s1 - g.s0) * (g.n - 1)); const j = q.i; q.x = g.x[j]; q.y = g.y[j]; q.a = Math.atan2(g.ty[j], g.tx[j]); place(q); },
    hit(p) { const q = R.poops[p]; if (q.state !== 'swim') return; q.hits++; if (q.shield) { q.shield = false; q.safe = TUNE.safe; ev('pop', { p }); return; } q.lives--; const s = drain.segs[q.seg], j = Math.round(q.i), sg = q.side < 0 ? -1 : 1; ev('hit', { p, what: 'wall', x: s.x[j] + s.ty[j] * s.w[j] * sg, y: s.y[j] - s.tx[j] * s.w[j] * sg, a: Math.atan2(s.ty[j], s.tx[j]), lives: q.lives }); q.stateT = 0; if (q.lives > 0) { q.state = 'stall'; back(q); } else { q.state = 'out'; ev('stuck', { p, x: q.x, y: q.y }); if (R.poops.every((e) => e.state === 'out')) { const w = R.poops[0].s >= R.poops[1].s ? 0 : 1; Object.assign(R.state, { phase: 'over', winner: w, why: 'further' }); ev('over', { winner: w, why: 'further' }); } } },
    finish(p) { this.warp(p, drain.length - 60); },
  };
  return R;
}
