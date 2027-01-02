// Bowl Patrol: the rules (CONTRACT.md). Pure: no page, no clock, no Math.random; the same seed and the same hands give the same run.
//   createRun({ mode: 'one' | 'two', pal: a computer friend on the right, pace, upright, seed }) -> run
//   run.step(dt)       any dt up to 0.1; fixed steps of a sixtieth inside
//   run.hands[p] = { mark: [x, y] of the room or null (a pointer puts it there), move: [x, y] -1..1 (keys and sticks push it), fire: [4 booleans, levels], shots: [{ slot, x, y }] (presses: this one, there; x null: at the mark) }
//   run.players[p], run.things, run.shots, run.clouds, run.bowls, run.state, run.events (since the last step())
// The heart of it: a shot takes its time to get to the mark and bursts there, and the cloud grows and stays for a moment. So: aim ahead of them.
import { TUNE as T, ROOMS, BOWL, PACES, KINDS, KIND_IDS, POOPS, ROUND, flushOf } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { newThing, moveThing, foresee, drift } from './things.js';
import { createBot } from './bot.js';

const STEP = 1 / T.hz, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TOP = -50, AGAIN = 0.25;
export function createRun({ mode = 'one', pal = false, pace = 'regular', upright = false, seed = 1, only = '' } = {}) {
  const room = upright ? ROOMS.tall : ROOMS.wide, P = PACES[pace] || PACES.regular, rng = createRng(mix(seed, 77)), two = mode === 'two' || pal, rim = room.floor - BOWL.rim, W = { room, bowls: room.toilets.map((x) => ({ x, n: 0, stuff: [], plopT: 0, shake: 0 })), speed: 50 };
  const player = (p) => ({ p, dir: p ? -1 : 1, x: p ? room.W - room.seat[0] : room.seat[0], y: room.seat[1], mx: room.W / 2 + (two ? (p ? 120 : -120) : 0), my: room.H * 0.34, aim: 0.5, moveT: 0, bombs: 0, stock: 0, wait: [0, 0, 0, 0], was: [false, false, false, false], warm: 0, next: 0, pause: 0, flinch: 0, proof: 0, score: 0, stats: { kept: 0, chains: 0, best: 0, juggles: 0, plops: 0, plunged: 0, shots: [0, 0, 0, 0] } });
  const run = {
    mode, pal: !!pal && mode !== 'two', pace, seed, upright, room, bowls: W.bowls, W, players: two ? [player(0), player(1)] : [player(0)], hands: (two ? [0, 1] : [0]).map(() => ({ mark: null, move: [0, 0], fire: [false, false, false, false], shots: [] })),
    things: [], shots: [], clouds: [], events: [], state: { phase: 'breath', t: T.first, clock: 0, n: 1, kept: 0, let: 0, fresh: ['towel', 'sock'], last: null, shut: 0, played: 0, left: 0, lines: P.lines },
  };
  const S = run.state; let ids = 1, acc = 0, F = null, spawnT = 0, plungerT = rng.range(...ROUND.plunger), queue = [], group = null, tallyT = 0, held = false, out = [];
  const ev = (type, o = {}) => { o.type = type; out.push(o); };
  const real = (type, t, v) => ev(type, { x: t.x, y: t.y, kind: t.kind, v });

  /* ---- the four poops */
  function shoot(q, kind, x, y, off = 0) {
    const way = launch(q, kind, x, y), c = Math.cos(off), n = Math.sin(off), s = { kind, p: q.p, x: way.x, y: way.y, vx: way.vx * c - way.vy * n, vy: way.vx * n + way.vy * c, tx: x, ty: y, T: way.T, t: 0, r: T[kind === 'pellets' ? 'pellet' : kind].r, life: 9, gone: false, parked: false, a: rng() * 6, hit: [], id: ids++ };
    run.shots.push(s); return s;
  }
  /** a burst that grows, stays a moment and goes. chain: what it and the clouds that came out of it have caught, all together */
  function cloud(x, y, p, max, t = 0, chain = { n: 0 }) { run.clouds.push({ x, y, p, max, t, r: 0, chain, hit: [], id: ids++, told: t >= 0 }); if (t >= 0) ev('burst', { p, x, y, r: max, n: 0 }); }
  function press(q, i, x, y) {
    if (S.phase !== 'play') return;      // what there is to throw is for the flush
    if (i === 0) { if (!q.bombs) { ev('dry', { p: q.p, slot: 0, empty: true }); return; } q.bombs--; q.pause = T.bomb.gap; }
    else { if (q.wait[i] > 0) { ev('dry', { p: q.p, slot: i }); return; } q.wait[i] = POOPS[i].wait; }
    [x, y] = inRoom(q, x, y); const s = shoot(q, POOPS[i].id, x, y); q.stats.shots[i]++; ev('shoot', { p: q.p, slot: i, x: s.x, y: s.y, a: q.aim }); if (i === 0 && !q.bombs) ev('empty', { p: q.p, x: q.x, y: q.y });
  }
  const inRoom = (q, x, y) => [q.dir > 0 ? clamp(x, q.x + T.near, room.W - 20) : clamp(x, 20, q.x - T.near), clamp(y, 24, rim - 12)];

  /* ---- a push. u: which way, dv: how much speed */
  function knock(t, ux, uy, dv, p) {
    dv = Math.min(T.most, dv); const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; const up = t.vy > -40; t.vx = clamp(t.vx + ux * dv, -1300, 1300); t.vy = clamp(t.vy + uy * dv, -1100, 1300); t.w = clamp(t.w + ux * dv / 70, -11, 11);
    if (p >= 0) { t.by = p; t.chained = false; } t.hit = 1; t.seenT = 0;
    if (up && t.vy < -90 && t.age - t.jugT > 0.5 && p >= 0) { t.juggles++; t.jugT = t.age; if (t.juggles > 1) { ev('juggle', { x: t.x, y: t.y, n: t.juggles, p }); run.players[p].stats.juggles++; } }
  }
  /** caught for good: it is blown out of the room, and leaves a smaller cloud where it was */
  function away(t, ux, uy, p, chain, how) {
    t.state = 'out'; t.gone = 0; t.vx = ux * 420 + t.vx * 0.3; t.vy = -330 + uy * 160; t.w = (ux < 0 ? -1 : 1) * rng.range(7, 11); t.by = p;
    if (t.kind === 'plunger') { ev('wasted', { x: t.x, y: t.y, p }); return; }
    chain.n++; const q = run.players[p], n = chain.n, pts = t.K.pts + T.chain * Math.min(5, n - 1); q.score += pts; q.stats.kept++; q.stats.best = Math.max(q.stats.best, n); if (n > 1) q.stats.chains++; S.kept++; S.roundKept++;
    ev('out', { x: t.x, y: t.y, pts, p, kind: t.kind, n, how, chained: n > 1 }); if (how !== 'cannon') cloud(t.x, t.y, p, T.bomb.small, -T.bomb.late, chain);
  }
  function split(t) {
    t.state = 'gone'; ev('split', { x: t.x, y: t.y }); const open = W.bowls.filter((b) => b.n < BOWL.full);
    for (let i = -1; i < 2; i++) { const y = t.y + 10 * Math.abs(i), T0 = (rim - y) / (KINDS.wipe.fall * W.speed), to = open.length && rng() < P.aim ? rng.pick(open).x : t.x + i * 150, wx = clamp((to - t.x) / T0, -W.speed * 1.6, W.speed * 1.6), o = add('wipe', t.x + i * 26, y, i * 130, -90 + 40 * Math.abs(i), rng() * 6.28, wx); o.by = t.by; }
  }

  /* ---- what comes down */
  function add(kind, x, y, vx, vy, ph = rng() * 6.28, wx = vx) { const t = newThing(kind, x, y, vx, vy, ph, wx); t.id = ids++; t.w = rng.range(-0.7, 0.7); if (t.K.ring) t.ringT = rng.range(...t.K.ring); t.trail.push(x, y); run.things.push(t); foresee(t, W); return t; }
  /** to: where it is headed (the middle of a toilet, or not); from: where it comes in at the top */
  function spawn(kind, to, from) {
    const K = KINDS[kind], ph = rng() * 6.28; let y = TOP; const open = W.bowls.filter((b) => b.n < BOWL.full);
    if (to == null) { if (kind === 'plunger') { const b = W.bowls.filter((o) => o.n > 0).sort((a, c) => c.n - a.n)[0] || W.bowls[1]; to = b.x + (rng() < 0.6 ? 0 : rng.sign() * rng.range(80, 110)); from = clamp(to + rng.range(-120, 120), 60, room.W - 60); } else to = target(open); }
    if (from == null) from = rng.range(60, room.W - 60); if (K.side) { const s = to > room.W / 2 + 1 ? 1 : to < room.W / 2 - 1 ? -1 : rng.sign(); from = s > 0 ? -45 : room.W + 45; y = rng.range(50, 150); }
    const vy = K.fall * W.speed, wx = (to - from) / ((rim - y) / vy), x = clamp(to - drift(kind, wx, vy, y, ph, W), -60, room.W + 60); add(kind, x, y, wx, vy, ph); ev('drop', { kind, x });
  }
  const target = (open) => (open.length && rng() < P.aim ? rng.pick(open).x + rng.range(-20, 20) : rng.range(W.bowls[0].x - 130, W.bowls[2].x + 130));
  const known = () => KIND_IDS.filter((k) => KINDS[k].from && KINDS[k].from <= S.n);
  /** everything that will fall in this flush, in its order: what is new comes early, and twice */
  function fill() {
    const list = known(), w = (k, last) => KINDS[k].w * (k === last ? 0.35 : 1) * (S.n - KINDS[k].from < 2 ? 1.35 : 1); queue = []; while (queue.length < F.things) { if (only) { queue.push(only); continue; } const last = queue[queue.length - 1]; let sum = 0; for (const k of list) sum += w(k, last); let r = rng() * sum, got = list[0]; for (const k of list) if ((r -= w(k, last)) <= 0) { got = k; break; } queue.push(got); }
    if (!only) S.fresh.forEach((k, i) => { if (i * 3 + 2 < queue.length) { queue[i * 2] = k; queue[i * 2 + 3] = k; } });
  }
  function next() {      // a few at a time, close together and from the same side: one cloud can have them all
    if (!group || group.left <= 0) { const k = S.n === 1 && queue.length === F.things ? 1 : 1 + rng.int(F.group), from = rng.range(80, room.W - 80); group = { left: k, size: k, from, to: target(W.bowls.filter((b) => b.n < BOWL.full)) }; }
    const k = queue.shift(), lead = group.left === group.size; spawn(k, lead || rng() < 0.45 ? group.to + (lead ? 0 : rng.range(-18, 18)) : undefined, clamp(group.from + rng.range(-85, 85), 50, room.W - 50)); group.left--;
    spawnT = group.left > 0 ? rng.range(0.35, 0.8) * Math.sqrt(F.air / 14) : Math.max(0.3, F.every * group.size * rng.range(0.85, 1.15));
  }
  function begin() {
    S.phase = 'play'; F = flushOf(S.n, pace, two); W.speed = (rim - TOP) / F.air; fill(); group = null; spawnT = 0.2; S.left = queue.length; S.roundKept = S.roundLet = 0; S.plan = F;
    for (const q of run.players) { q.bombs = q.stock = F.bombs; q.was.fill(true); } for (const h of run.hands) h.shots.length = 0; ev('flush', { n: S.n });
  }
  function rest() {
    const spare = run.players.map((q) => q.bombs); S.last = { n: S.n, kept: S.roundKept, let: S.roundLet, clean: S.roundLet === 0, spare, counted: 0 }; if (S.last.clean) for (const q of run.players) q.score += T.clean; S.n++; S.phase = 'breath'; tallyT = T.look; S.t = T.look + Math.max(...spare) * T.count + T.breath; S.fresh = KIND_IDS.filter((k) => KINDS[k].from === S.n); ev('clear', S.last);
  }
  /** the bombs that were left are counted, one by one, and each is worth something */
  function tally(dt) { const L = S.last; if (!L || (tallyT -= dt) > 0) return; let any = false; for (const q of run.players) if (q.bombs > 0) { q.bombs--; q.score += T.spare; any = true; } if (any) { tallyT = T.count; L.counted++; ev('count', { n: L.counted }); } else tallyT = 1e9; }

  function credit(t, x, y) {
    S.kept++; S.roundKept++; if (t.by < 0) { ev('safe', { x, y, kind: t.kind }); return; } const q = run.players[t.by]; let pts = t.K.pts; if (t.chained) { pts += T.chain; q.stats.chains++; } if (t.juggles > 1) pts += T.juggle * (t.juggles - 1); q.score += pts; q.stats.kept++; ev('out', { x, y, pts, p: t.by, kind: t.kind, n: t.chained ? 2 : 1, how: 'nudge', chained: t.chained, juggles: t.juggles });
  }
  function landed(t, fate) {
    const b = t.at >= 0 ? W.bowls[t.at] : null; t.state = fate === 'gone' ? 'gone' : 'down'; t.gone = 0;
    if (t.kind === 'plunger') {
      if (fate !== 'in') { ev('wasted', { x: t.x, y: t.y }); return; } t.state = 'gone'; const was = b.n; if (b.n > 0) { b.n--; b.stuff.pop(); if (was >= BOWL.full) S.shut--; } b.shake = 1; const p = was ? Math.max(0, t.by) : -1; if (was) { run.players[p].score += T.plunge; run.players[p].stats.plunged++; } ev('fixed', { i: t.at, x: b.x, y: rim, p, was, n: b.n }); return;
    }
    if (fate !== 'in') { credit(t, clamp(t.x, 40, room.W - 40), Math.max(60, t.y)); ev('land', { x: t.x, y: t.y, kind: t.kind, v: t.vy, fate }); return; }
    t.state = 'gone'; b.n++; b.shake = 1; b.stuff.push({ kind: t.kind, a: rng.range(-0.7, 0.7), x: rng.range(-20, 20) }); S.let++; S.roundLet++; ev('clog', { i: t.at, x: b.x, y: rim, n: b.n, kind: t.kind });
    if (b.n >= BOWL.full) { S.shut++; plungerT = Math.min(plungerT, rng.range(3, 6)); ev('broken', { i: t.at, x: b.x, y: rim }); for (const o of run.things) o.seenT = 0; if (S.shut >= W.bowls.length) { S.phase = 'fall'; S.t = T.fall; ev('flood'); } }
  }

  /* ---- one sixtieth */
  function hands(q, h, dt) {
    if (q.flinch > 0) q.flinch -= dt; if (q.proof > 0) q.proof -= dt; if (q.pause > 0) q.pause -= dt;
    for (let i = 1; i < 4; i++) if (q.wait[i] > 0 && (q.wait[i] -= dt) <= 0) { q.wait[i] = 0; ev('ready', { p: q.p, slot: i }); }
    const stun = q.flinch > 0, mx = h.move[0], my = h.move[1], far = Math.min(1, Math.hypot(mx, my));
    if (h.mark) { [q.mx, q.my] = inRoom(q, h.mark[0], h.mark[1]); q.moveT = 0; } else if (far > 0.02) { q.moveT += dt; const v = (T.move[0] + (T.move[1] - T.move[0]) * Math.min(1, q.moveT / T.move[2])) * far * dt, l = Math.hypot(mx, my); [q.mx, q.my] = inRoom(q, q.mx + mx / l * v, q.my + my / l * v); } else q.moveT = 0;
    const way = launch(q, 'bomb', q.mx, q.my), a = clamp(Math.atan2(-way.vy, way.vx * q.dir), T.low, T.high); q.aim += clamp(a - q.aim, -T.swing * dt, T.swing * dt);
    while (h.shots.length && !stun && (h.shots[0].slot || q.pause <= 0)) { const s = h.shots.shift(); press(q, s.slot, s.x ?? q.mx, s.y ?? q.my); }
    for (let i = 0; i < 4; i++) { const on = !!h.fire[i]; if (i !== 1 && on && !q.was[i]) { if (stun || (!i && q.pause > 0)) { if (!stun) continue; } else press(q, i, q.mx, q.my); } q.was[i] = on; }      // (pressed a little too soon after the last one: it goes as soon as it can)
    if (h.fire[1] && !stun) {
      q.warm = Math.min(1, q.warm + dt / T.pellet.warm); q.next -= dt; if (q.next <= 0) { q.next = T.pellet.every; const w = T.pellet.spread[0] + (T.pellet.spread[1] - T.pellet.spread[0]) * q.warm, s = shoot(q, 'pellets', q.mx, q.my, (rng() + rng() - 1) * w); q.stats.shots[1]++; ev('shoot', { p: q.p, slot: 1, x: s.x, y: s.y, a: q.aim }); }
    } else { q.warm = Math.max(0, q.warm - dt * 2); q.next = Math.max(0, q.next - dt); }
  }
  function fly(s, dt) {
    s.t += dt;
    if (s.parked) { const e = Math.exp(-6 * dt); s.vx *= e; s.vy = s.vy * e - T.floater.rise * (1 - e); s.x += s.vx * dt; s.y += s.vy * dt; s.r = 16 + (T.floater.r - 16) * Math.min(1, s.t / 0.22); if (s.t > s.life) { s.gone = true; ev('fade', { x: s.x, y: s.y, p: s.p }); } return; }
    s.vy += T.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.kind === 'bomb') { if (s.t >= s.T) { s.gone = true; cloud(s.tx, s.ty, s.p, T.bomb.reach); } return; }      // over everybody's head, until it is where it was sent
    if (s.kind === 'floater') { if (s.t >= s.T) { s.parked = true; s.x = s.tx; s.y = s.ty; s.vx = s.vy = 0; s.t = 0; s.life = T.floater.life; ev('park', { p: s.p, x: s.x, y: s.y }); } return; }
    if (s.x < -60 || s.x > room.W + 60 || s.y < -200) { s.gone = true; return; }
    // the other one's face
    for (const o of run.players) if (o.p !== s.p && Math.hypot(s.x - o.x + o.dir * 34, s.y - o.y + 16) < 58) { s.gone = true; if (o.proof <= 0) { o.flinch = T.flinch; o.proof = T.proof; ev('splat', { p: o.p, by: s.p, x: o.x, y: o.y, kind: s.kind }); } else ev('spot', { x: s.x, y: s.y, kind: s.kind, p: s.p }); return; }
    // a toilet, or the floor
    if (s.y > rim) for (let i = 0; i < W.bowls.length; i++) {
      const b = W.bowls[i], dx = Math.abs(s.x - b.x); if (dx > BOWL.side) continue; s.gone = true;
      if (dx < BOWL.end - 6 && s.y < rim + 50) { const big = s.kind !== 'pellets'; if (S.phase === 'play' && (big || S.clock > b.plopT)) { b.plopT = S.clock + T.plopEvery; const q = run.players[s.p]; q.score += big ? 5 : T.plop; q.stats.plops++; ev('plop', { i, x: s.x, y: rim, p: s.p, big }); } else ev('spot', { x: s.x, y: rim + 6, kind: s.kind, p: s.p, wet: true }); } else ev('spot', { x: s.x, y: s.y, kind: s.kind, p: s.p, bowl: true }); return;
    }
    if (s.y > room.floor - s.r * 0.6) { s.gone = true; ev('spot', { x: s.x, y: room.floor, kind: s.kind, p: s.p, floor: true }); }
  }
  function billow(c, dt) {
    const B = T.bomb; c.t += dt; if (c.t < 0) return; if (!c.told) { c.told = true; ev('burst', { p: c.p, x: c.x, y: c.y, r: c.max, n: c.chain.n }); }
    const g = Math.min(1, c.t / B.grow), f = (c.t - B.grow - B.hold) / B.fade; c.r = c.max * (1 - (1 - g) * (1 - g)) * (f > 0 ? 1 - 0.5 * f : 1); if (f >= 1) { c.gone = true; return; } if (f > 0.4) return;
    for (const t of run.things) {
      if (t.state !== 'air' || t.y < -10 || c.hit.includes(t.id)) continue; const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy) || 1; if (d > c.r + t.K.r * 0.3) continue; c.hit.push(t.id);
      if (--t.hits > 0) { t.by = c.p; t.hit = 1; t.vy = Math.min(t.vy, -0.9 * W.speed - 60); t.vx += dx / d * 70; t.seenT = 0; ev('hit', { x: t.x, y: t.y, kind: t.kind, how: 'dent', p: c.p }); } else away(t, dx / d, dy / d, c.p, c.chain, 'cloud');
    }
  }
  function shotsOnThings() {
    for (const s of run.shots) {
      if (s.gone || s.kind === 'bomb' || (s.kind === 'floater' && !s.parked)) continue;
      for (const t of run.things) {
        if (t.state !== 'air' || s.gone) continue; const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1; if (d > t.K.r + s.r) continue;
        if (s.parked) {      // the soft bumper
          const nx = dx / d, ny = dy / d; if (t.K.m >= T.floater.heavy) { s.gone = true; t.vx *= 0.6; t.vy = -60; t.seenT = 0; ev('pop', { x: s.x, y: s.y, p: s.p }); break; }
          t.x = s.x + nx * (t.K.r + s.r); t.y = s.y + ny * (t.K.r + s.r); const vn = (t.vx - s.vx) * nx + (t.vy - s.vy) * ny; if (vn < 0) { const go = Math.max(T.floater.kick, -vn * 0.95), side = Math.abs(nx) < 0.3 ? (t.id & 1 ? 0.5 : -0.5) : 0; knock(t, nx + side, ny, -vn + go, s.p); s.life -= 0.4; s.push = 1; ev('boing', { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2, p: s.p }); } continue;
        }
        if (s.hit.includes(t.id)) continue; const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
        if (s.kind === 'cannon') { s.hit.push(t.id); s.chain = s.chain || { n: 0 }; ev('hit', { x: s.x + dx * 0.5, y: s.y + dy * 0.5, kind: t.kind, how: 'cannon', p: s.p }); away(t, ux, uy, s.p, s.chain, 'cannon'); continue; }      // it goes on, through all of them
        if (t.K.holes && rng() < t.K.holes) { s.hit.push(t.id); continue; }
        s.gone = true; knock(t, ux * 0.85 + dx / d * 0.3, uy * 0.6 + dy / d * 0.3, T.pellet.push * t.K.soft / (0.35 + t.K.m * 0.75), s.p); ev('hit', { x: s.x, y: s.y, kind: t.kind, how: 'pellet', p: s.p });
      }
    }
  }
  function thingsOnThings() {
    const L = run.things; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.state !== 'air' || b.state !== 'air' || a.y < 0 || b.y < 0) continue; const dx = b.x - a.x, dy = b.y - a.y, q = a.K.r + b.K.r; if (Math.abs(dx) > q || Math.abs(dy) > q) continue; const d = Math.hypot(dx, dy) || 1; if (d >= q) continue;
      const nx = dx / d, ny = dy / d, vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn > -110) continue;      // drifting past each other: nothing. One of them was knocked: a clack
      const M = a.K.m + b.K.m, e = 1 + Math.max(0.35, (a.K.bounce + b.K.bounce) / 2), jn = -vn * e * a.K.m * b.K.m / M; a.vx -= jn / a.K.m * nx; a.vy -= jn / a.K.m * ny; b.vx += jn / b.K.m * nx; b.vy += jn / b.K.m * ny; a.seenT = b.seenT = 0; a.w -= nx * 2; b.w += nx * 2; ev('clack', { x: a.x + dx / 2, y: a.y + dy / 2, v: -vn });
      const from = a.by >= 0 && b.by < 0 ? a : b.by >= 0 && a.by < 0 ? b : null; if (from && from.kind !== 'plunger') { const o = from === a ? b : a; o.by = from.by; o.chained = true; ev('chain', { x: o.x, y: o.y, p: o.by }); }
    }
  }
  function falls(dt) {
    for (const t of run.things) {
      if (t.state === 'down' || t.state === 'out') { t.gone += dt; if (t.state === 'out') { t.vy += 900 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.w * dt; } if (t.gone > (t.state === 'out' ? 1.1 : 1.3)) t.state = 'gone'; continue; } if (t.state !== 'air') continue; t.hit = Math.max(0, t.hit - dt * 5); t.buzz = Math.max(0, t.buzz - dt); t.a += t.w * dt; if (Math.abs(t.w) > 0.7) t.w *= Math.exp(-0.8 * dt);
      if (t.K.ring && (t.ringT -= dt) <= 0 && t.y > 40) { t.ringT = rng.range(...t.K.ring); t.buzz = 0.45; t.vx += rng.sign() * rng.range(90, 150); t.seenT = 0; ev('ring', { x: t.x, y: t.y }); }
      if (t.kind === 'wipes' && t.y > rim * 0.45) { split(t); continue; }
      const fate = moveThing(t, dt, W, real); if (fate) { landed(t, fate); continue; }
      if ((t.trailT -= dt) <= 0) { t.trailT = 0.4; t.trail.push(t.x, t.y); if (t.trail.length > 90) t.trail.splice(0, 2); }
      for (const q of run.players) { const ex = t.x - q.x + q.dir * 34, ey = t.y - q.y + 16, d = Math.hypot(ex, ey) || 1, r = t.K.r + 40; if (d < r) { const nx = ex / d, ny = ey / d, vn = t.vx * nx + t.vy * ny; t.x += nx * (r - d); t.y += ny * (r - d); if (vn < 0) { t.vx -= vn * 1.5 * nx; t.vy -= vn * 1.5 * ny; if (Math.abs(t.vx) < 60) t.vx += q.dir * 60; t.seenT = 0; if (-vn > 90 && q.proof <= 0) { q.flinch = T.flinch * 0.7; q.proof = T.proof; ev('ouch', { p: q.p, x: t.x, y: t.y }); } } } }
      if ((t.seenT -= dt) <= 0) { t.seenT = AGAIN; foresee(t, W); } else t.seen.t = Math.max(0, t.seen.t - dt);
    }
  }
  function tick(dt) {
    if (S.phase === 'over') return; S.clock += dt; for (const b of W.bowls) b.shake = Math.max(0, b.shake - dt * 2);
    if (S.phase !== 'fall') for (const q of run.players) hands(q, run.hands[q.p], dt);
    let quick = false;
    if (S.phase === 'breath') { tally(dt); if ((S.t -= dt) <= 0) begin(); }
    else if (S.phase === 'fall') { if ((S.t -= dt) <= 0) { S.phase = 'over'; ev('over'); } }
    else {
      S.played += dt; if (!held) { if (queue.length && (spawnT -= dt) <= 0) next(); S.left = queue.length; plungerT -= dt; if (plungerT <= 0 && queue.length) { if (W.bowls.some((b) => b.n > 0)) { spawn('plunger'); plungerT = rng.range(...ROUND.plunger) * (S.shut ? 0.7 : 1); } else plungerT = 3; } }
      const air = run.things.filter((t) => t.state === 'air'); if (!held && !queue.length && !air.length && !run.clouds.length && !run.shots.some((s) => s.kind === 'bomb')) rest();
      quick = !held && !queue.length && air.every((t) => t.seen.fate !== 'in' && t.kind !== 'wipes');      // what is left does no harm: no need to wait for it
    }
    for (const s of run.shots) if (!s.gone) fly(s, dt); for (const c of run.clouds.slice()) billow(c, dt); shotsOnThings(); thingsOnThings(); falls(dt); if (quick) { falls(dt); falls(dt); }
    sweep(run.things, gone); sweep(run.shots, spent); sweep(run.clouds, spent);
  }
  const gone = (t) => t.state === 'gone', spent = (s) => s.gone, sweep = (l, f) => { let n = 0; for (let i = 0; i < l.length; i++) if (!f(l[i])) l[n++] = l[i]; l.length = n; };
  run.pilot = run.pal ? createBot({ run, p: 1, level: 'pal', seed: mix(seed, 5) }) : null;
  Object.assign(run, {
    step(dt) { run.events.length = 0; acc += Math.min(0.1, dt); while (acc >= STEP - 1e-9) { acc -= STEP; if (run.pilot) run.pilot.step(STEP); tick(STEP); } if (out.length) { for (const e of out) run.events.push(e); out.length = 0; } },
    debug: { spawn, begin() { if (S.phase === 'breath') begin(); }, hush(v = true) { held = v; }, flush(n) { S.n = n; S.fresh = KIND_IDS.filter((k) => KINDS[k].from === n); }, clog(i, n) { const b = W.bowls[i]; while (b.n < n) { b.n++; b.stuff.push({ kind: known()[b.n % known().length], a: b.n - 2, x: b.n * 13 - 24 }); if (b.n === BOWL.full) S.shut++; } } },
  });
  return run;
}
/** how a shot has to leave player q to be at x, y when it gets there: { x, y (where it starts), vx, vy, T: seconds on the way } */
export function launch(q, kind, x, y) {
  const d0 = Math.hypot(x - q.x, y - q.y) || 1, sx = q.x + (x - q.x) / d0 * 24, sy = q.y + (y - q.y) / d0 * 24, dx = x - sx, dy = y - sy, t = Math.max(0.25, Math.hypot(dx, dy) / T[kind === 'pellets' ? 'pellet' : kind].speed); return { x: sx, y: sy, vx: dx / t, vy: dy / t - T.g * t / 2, T: t };
}
