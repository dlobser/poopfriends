// Bowl Patrol: the rules (CONTRACT.md). Pure: no page, no clock, no Math.random; the same seed and the same hands give the same run.
//   createRun({ mode: 'one' | 'two', pal: a computer friend on the right, pace, upright, seed }) -> run
//   run.step(dt)       any dt up to 0.1; fixed steps of a sixtieth inside
//   run.hands[p] = { aim: radians or null (where a pointer or stick wants it), turn: -1..1 (keys), reach: room x of the pointer or null, fire: [4 booleans] }      levels, not presses
//   run.players[p], run.things, run.shots, run.bowls, run.state, run.events (since the last step())
import { TUNE as T, ROOMS, BOWL, PACES, KINDS, KIND_IDS, POOPS, ROUND } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { newThing, moveThing, foresee, drift } from './things.js';
import { createBot } from './bot.js';

const STEP = 1 / T.hz, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), NEEDED = 0.35;
export function createRun({ mode = 'one', pal = false, pace = 'regular', upright = false, seed = 1, only = '' } = {}) {
  const room = upright ? ROOMS.tall : ROOMS.wide, P = PACES[pace] || PACES.regular, rng = createRng(mix(seed, 77)), two = mode === 'two' || pal, W = { room, bowls: room.toilets.map((x) => ({ x, n: 0, stuff: [], plopT: 0, shake: 0 })), fall: P.fall }, rim = room.floor - BOWL.rim;
  const player = (p) => ({ p, dir: p ? -1 : 1, x: p ? room.W - room.seat[0] : room.seat[0], y: room.seat[1], aim: 0.75, turnT: 0, wait: [0, 0, 0, 0], was: [false, false, false, false], held: [0, 0, 0, 0], live: [null, null, null, null], warm: 0, next: 0, pause: 0, flinch: 0, proof: 0, score: 0, stats: { kept: 0, chains: 0, juggles: 0, plops: 0, plunged: 0, shots: [0, 0, 0, 0] } });
  const run = {
    mode, pal: !!pal && mode !== 'two', pace, seed, upright, room, bowls: W.bowls, W, players: two ? [player(0), player(1)] : [player(0)], hands: (two ? [0, 1] : [0]).map(() => ({ aim: null, turn: 0, reach: null, fire: [false, false, false, false] })),
    things: [], shots: [], events: [], state: { phase: 'breath', t: T.first, clock: 0, n: 1, kept: 0, let: 0, fresh: ['towel', 'sock'], last: null, shut: 0, played: 0 },
  };
  const S = run.state; let ids = 1, acc = 0, spawnT = 0, left = 0, plungerT = rng.range(...ROUND.plunger), queue = [], recent = '', out = [];
  const ev = (type, o = {}) => { o.type = type; out.push(o); };
  const real = (type, t, v) => ev(type, { x: t.x, y: t.y, kind: t.kind, v });

  /* ---- the four poops */
  const muzzle = (q) => [q.x + Math.cos(q.aim) * q.dir * 24, q.y - Math.sin(q.aim) * 24];
  function shoot(q, kind, off = 0, k = 1) { const [x, y] = muzzle(q), a = q.aim + off, v = T.v * k, s = { kind, p: q.p, x, y, vx: Math.cos(a) * q.dir * v, vy: -Math.sin(a) * v, t: 0, r: T[kind] ? T[kind].r : 8, life: 9, gone: false, parked: false, wait: false, a: rng() * 6, hit: [], id: ids++, x0: x }; run.shots.push(s); return s; }
  function burst(s) {
    if (s.gone) return; s.gone = true; const B = T.bomb, q = run.players[s.p]; if (q.live[1] === s) q.live[1] = null; ev('burst', { p: s.p, x: s.x, y: s.y });
    for (const t of run.things) { if (t.state !== 'air') continue; const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, near = d - t.K.r; if (near > B.reach) continue; const k = 1 - 0.65 * Math.max(0, near) / B.reach; knock(t, dx / d, dy / d - 0.25, B.push * k / (t.K.m + 1.5), s.p, k > 0.55 ? 'bomb' : 'blast'); }
    for (let i = 0; i < B.shards; i++) { const a = (i + rng() * 0.6) / B.shards * Math.PI * 2, v = 620 * rng.range(0.8, 1.15); run.shots.push({ kind: 'shard', p: s.p, x: s.x + Math.cos(a) * 12, y: s.y + Math.sin(a) * 12, vx: Math.cos(a) * v + s.vx * 0.15, vy: Math.sin(a) * v + s.vy * 0.15, t: 0, r: 7, life: 0.42, gone: false, parked: false, wait: false, a, hit: [], id: ids++, x0: s.x }); }
  }
  function park(s) { if (s.parked || s.gone) return; s.parked = true; s.t = 0; s.life = T.floater.life; const q = run.players[s.p]; if (q.live[3] === s) q.live[3] = null; ev('park', { p: s.p, x: s.x, y: s.y }); }
  function press(q, i, hands) {
    if (i === 1 && q.live[1]) { burst(q.live[1]); return; } if (i === 3 && q.live[3]) { park(q.live[3]); return; }
    if (q.wait[i] > 0) { ev('dry', { p: q.p, slot: i }); return; }
    const s = shoot(q, POOPS[i].id); q.wait[i] = POOPS[i].wait; q.pause = 0.12; q.stats.shots[i]++; if (i === 1 || i === 3) q.live[i] = s; s.reach = hands.reach; ev('shoot', { p: q.p, slot: i, x: s.x, y: s.y, a: q.aim });
  }
  function release(q, i) { const s = q.live[i]; if (!s || q.held[i] < T.tap) return; if (i === 1) burst(s); else if (s.reach == null) park(s); }

  /* ---- a push. u: which way, dv: how much speed */
  function knock(t, ux, uy, dv, p, how) {
    dv = Math.min(T.most, dv); const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; const up = t.vy > -40; t.vx += ux * dv; t.vy += uy * dv; t.vx = clamp(t.vx, -1300, 1300); t.vy = clamp(t.vy, -1100, 1300); t.w = clamp(t.w + ux * dv / 70, -11, 11);
    if (p >= 0) { t.by = p; t.chained = false; } t.hit = 1; t.seenT = 0;
    if (up && t.vy < -90 && t.age - t.jugT > 0.5 && p >= 0) { t.juggles++; t.jugT = t.age; if (t.juggles > 1) { ev('juggle', { x: t.x, y: t.y, n: t.juggles, p }); run.players[p].stats.juggles++; } }
    if (t.kind === 'wipes' && dv > 330) split(t, p);
    return how;
  }
  function split(t, p) { t.state = 'gone'; t.gone = 9; ev('split', { x: t.x, y: t.y, p }); for (let i = -1; i < 2; i++) { const o = add('wipe', t.x + i * 26, t.y - 8 * Math.abs(i), t.vx * 0.45 + i * 150, Math.min(t.vy * 0.5, 0) - 130 + 60 * Math.abs(i)); o.by = p; } }

  /* ---- what comes down */
  function add(kind, x, y, vx, vy, ph = rng() * 6.28) { const t = newThing(kind, x, y, vx, vy, ph); t.id = ids++; t.w = rng.range(-1.2, 1.2); if (t.K.ring) t.ringT = rng.range(...t.K.ring); run.things.push(t); foresee(t, W); return t; }
  function spawn(kind, spot) {
    const K = KINDS[kind], ph = rng() * 6.28, y = -K.r - 20; let vx = rng.range(-70, 70); const open = W.bowls.filter((b) => b.n < BOWL.full); let x = spot;
    if (x == null) { if (kind === 'plunger') { const sick = W.bowls.filter((b) => b.n > 0).sort((a, b) => b.n - a.n), b = sick[0] || W.bowls[1]; x = b.x + rng.sign() * rng.range(80, 120); } else if (open.length && rng() < P.aim) x = rng.pick(open).x + rng.range(-24, 24); else x = rng.range(W.bowls[0].x - 130, W.bowls[2].x + 130); }
    if (K.side) { const s = rng.sign(); vx = -s * rng.range(0.75, 1) * (room.W > 1000 ? 420 : 190); const d = drift(kind, vx, 0, y, ph, W); let x0 = x - d; if (x0 < -60 || x0 > room.W + 60) { x0 = clamp(x0, -60, room.W + 60); } add(kind, x0, y, vx, 0, ph); ev('drop', { kind, x: x0 }); return; }
    const x0 = clamp(x - drift(kind, vx, K.fall * 0.5, y, ph, W), K.r + 10, room.W - K.r - 10); add(kind, x0, y, vx, K.fall * 0.5, ph); ev('drop', { kind, x: x0 });
  }
  const known = () => KIND_IDS.filter((k) => KINDS[k].from && KINDS[k].from <= S.n);
  function choose() {
    if (only) return only; if (queue.length) return queue.shift(); const list = known(); let sum = 0; const w = (k) => KINDS[k].w * (k === recent ? 0.35 : 1) * (S.n - KINDS[k].from < 2 ? 1.35 : 1); for (const k of list) sum += w(k); let r = rng() * sum; for (const k of list) if ((r -= w(k)) <= 0) return (recent = k); return list[0];
  }
  const gap = () => P.every * (two ? ROUND.two : 1) / (1 + P.more * 1.25 * (S.n - 1));
  function begin() { S.phase = 'play'; left = Math.min(ROUND.most, ROUND.secs + ROUND.more * (S.n - 1)); spawnT = 0.1; W.fall = P.fall * (1 + P.more * (S.n - 1)) / 1; W.fall = Math.min(W.fall, P.fall * 2.1); queue = []; for (const k of S.fresh) queue.push(k, k); S.roundKept = S.roundLet = 0; ev('flush', { n: S.n }); }
  function rest() { S.last = { n: S.n, kept: S.roundKept, let: S.roundLet, clean: S.roundLet === 0 }; if (S.last.clean) for (const q of run.players) q.score += T.clean; S.n++; S.phase = 'breath'; S.t = T.breath; S.fresh = KIND_IDS.filter((k) => KINDS[k].from === S.n); ev('clear', S.last); }

  function credit(t, x, y) {
    S.kept++; S.roundKept++; if (t.by < 0) { ev('safe', { x, y, kind: t.kind }); return; } const q = run.players[t.by]; let pts = t.K.pts; if (t.chained) { pts += T.chain; q.stats.chains++; } if (t.juggles > 1) pts += T.juggle * (t.juggles - 1); q.score += pts; q.stats.kept++; ev('out', { x, y, pts, p: t.by, kind: t.kind, chained: t.chained, juggles: t.juggles });
  }
  function landed(t, fate) {
    const b = t.at >= 0 ? W.bowls[t.at] : null; t.state = fate === 'gone' ? 'gone' : 'down'; t.gone = 0;
    if (t.kind === 'plunger') {
      if (fate !== 'in') { ev('wasted', { x: t.x, y: t.y }); return; } t.state = 'gone'; const was = b.n; if (b.n > 0) { b.n--; b.stuff.pop(); if (was >= BOWL.full) S.shut--; } b.shake = 1; const p = t.by; if (p >= 0 && was) { run.players[p].score += T.plunge; run.players[p].stats.plunged++; } ev('fixed', { i: t.at, x: b.x, y: rim, p, was, n: b.n }); return;
    }
    if (fate !== 'in') { credit(t, clamp(t.x, 40, room.W - 40), Math.max(60, t.y)); ev('land', { x: t.x, y: t.y, kind: t.kind, v: t.vy, fate }); return; }
    t.state = 'gone'; b.n++; b.shake = 1; b.stuff.push({ kind: t.kind, a: rng.range(-0.7, 0.7), x: rng.range(-20, 20) }); S.let++; S.roundLet++; ev('clog', { i: t.at, x: b.x, y: rim, n: b.n, kind: t.kind });
    if (b.n >= BOWL.full) { S.shut++; plungerT = Math.min(plungerT, rng.range(3, 6)); ev('broken', { i: t.at, x: b.x, y: rim }); for (const o of run.things) o.seenT = 0; if (S.shut >= W.bowls.length) { S.phase = 'fall'; S.t = T.fall; ev('flood'); } }
  }

  /* ---- one sixtieth */
  function hands(q, h, dt) {
    if (q.flinch > 0) q.flinch -= dt; if (q.proof > 0) q.proof -= dt; if (q.pause > 0) q.pause -= dt;
    for (let i = 1; i < 4; i++) if (q.wait[i] > 0 && (q.wait[i] -= dt) <= 0) { q.wait[i] = 0; ev('ready', { p: q.p, slot: i }); }
    const stun = q.flinch > 0;
    if (!stun) { if (h.turn) { q.turnT += dt; q.aim += h.turn * (T.turn[0] + (T.turn[1] - T.turn[0]) * Math.min(1, q.turnT / T.turn[2])) * dt; } else { q.turnT = 0; if (h.aim != null && Number.isFinite(h.aim)) q.aim += clamp(h.aim - q.aim, -T.swing * dt, T.swing * dt); } q.aim = clamp(q.aim, T.low, T.high); }
    for (let i = 0; i < 4; i++) { const on = !!h.fire[i]; if (i && on && !q.was[i] && !stun) press(q, i, h); if (i && !on && q.was[i]) release(q, i); q.held[i] = on ? q.held[i] + dt : 0; q.was[i] = on; }
    if (h.fire[0] && !stun) {
      q.warm = Math.min(1, q.warm + dt / T.pellet.warm); q.next -= dt; if (q.next <= 0 && q.pause <= 0) { q.next = T.pellet.every; const w = T.pellet.spread[0] + (T.pellet.spread[1] - T.pellet.spread[0]) * q.warm; const s = shoot(q, 'pellets', (rng() + rng() - 1) * w, rng.range(0.985, 1.015)); s.r = T.pellet.r; q.stats.shots[0]++; ev('shoot', { p: q.p, slot: 0, x: s.x, y: s.y, a: q.aim }); }
    } else { q.warm = Math.max(0, q.warm - dt * 2); q.next = Math.max(0, q.next - dt); }
  }
  function fly(s, dt) {
    s.t += dt;
    if (s.parked) { const e = Math.exp(-6 * dt); s.vx *= e; s.vy = s.vy * e - T.floater.rise * (1 - e); s.x += s.vx * dt; s.y += s.vy * dt; s.r = 16 + (T.floater.r - 16) * Math.min(1, s.t / 0.22); if (s.t > s.life) { s.gone = true; ev('fade', { x: s.x, y: s.y, p: s.p }); } }
    else {
      s.vy += T.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; const q = run.players[s.p];
      if (s.kind === 'bomb') { if (s.t > T.bomb.fuse) { burst(s); return; } if (s.reach != null && !q.was[1] && (s.x - s.reach) * q.dir >= 0) { burst(s); return; } }
      if (s.kind === 'floater' && (s.t > T.floater.fuse || (s.reach != null && (s.x - s.reach) * q.dir >= 0))) { park(s); return; }
      if (s.kind === 'shard' && s.t > s.life) { s.gone = true; return; }
      if (s.x < -60 || s.x > room.W + 60 || s.y < -1400) { s.gone = true; if (s.kind === 'bomb') burst(s); if (q.live[3] === s) q.live[3] = null; if (q.live[1] === s) q.live[1] = null; return; }
      // the other one's face
      for (const o of run.players) if (o.p !== s.p && s.kind !== 'floater' && Math.hypot(s.x - o.x + o.dir * 34, s.y - o.y + 16) < 58) { if (s.kind === 'bomb') burst(s); s.gone = true; if (o.proof <= 0) { o.flinch = T.flinch; o.proof = T.proof; ev('splat', { p: o.p, by: s.p, x: o.x, y: o.y, kind: s.kind }); } else ev('spot', { x: s.x, y: s.y, kind: s.kind, p: s.p }); return; }
    }
    // a toilet, or the floor
    if (s.y > rim) for (let i = 0; i < W.bowls.length; i++) {
      const b = W.bowls[i], dx = Math.abs(s.x - b.x); if (dx > BOWL.side) continue;
      if (dx < BOWL.end - 6 && s.y < rim + 50 && s.vy > -200) { s.gone = true; if (s.kind === 'bomb') run.players[s.p].live[1] = null; if (s.kind === 'floater') run.players[s.p].live[3] = null; const big = s.kind !== 'pellets' && s.kind !== 'shard'; if (S.phase !== 'over' && (big || S.clock > b.plopT)) { b.plopT = S.clock + T.plopEvery; const q = run.players[s.p]; q.score += big ? 5 : T.plop; q.stats.plops++; ev('plop', { i, x: s.x, y: rim, p: s.p, big }); } else ev('spot', { x: s.x, y: rim + 6, kind: s.kind, p: s.p, wet: true }); return; }
      if (s.kind === 'bomb') burst(s); else if (s.kind !== 'floater') { s.gone = true; ev('spot', { x: s.x, y: s.y, kind: s.kind, p: s.p, bowl: true }); } return;
    }
    if (s.y > room.floor - s.r * 0.6) { if (s.kind === 'bomb') burst(s); else if (s.kind === 'floater') { s.y = room.floor - s.r; if (!s.parked) park(s); s.vy = -20; } else { s.gone = true; ev('spot', { x: s.x, y: room.floor, kind: s.kind, p: s.p, floor: true }); } }
  }
  function shotsOnThings() {
    for (const s of run.shots) {
      if (s.gone) continue;
      for (const t of run.things) {
        if (t.state !== 'air' || s.gone) continue; const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1; if (d > t.K.r + s.r) continue;
        if (s.parked) {      // the soft bumper
          const nx = dx / d, ny = dy / d; if (t.K.m >= T.floater.heavy) { s.gone = true; t.vx *= 0.6; t.vy *= 0.35; t.seenT = 0; ev('pop', { x: s.x, y: s.y, p: s.p }); break; }
          t.x = s.x + nx * (t.K.r + s.r); t.y = s.y + ny * (t.K.r + s.r); const vn = (t.vx - s.vx) * nx + (t.vy - s.vy) * ny; if (vn < 0) { const go = Math.max(T.floater.kick, -vn * 0.95); const side = Math.abs(nx) < 0.12 ? (t.id & 1 ? 0.35 : -0.35) : 0; knock(t, nx + side, ny, -vn + go, s.p, 'floater'); s.life -= 0.4; s.push = 1; ev('boing', { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2, p: s.p }); } continue;
        }
        if (s.kind === 'bomb') { burst(s); break; } if (s.kind === 'floater') { park(s); continue; } if (s.hit.includes(t.id)) continue;
        if (t.K.holes && s.kind !== 'cannon') { if (rng() < t.K.holes) { s.hit.push(t.id); continue; } }
        const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
        if (s.kind === 'cannon') { s.hit.push(t.id); const dv = T.cannon.push / (t.K.m + 1.5) * Math.min(1, v / 900 + 0.2); knock(t, ux * 0.8 + dx / d * 0.35, uy * 0.8 + dy / d * 0.35 - 0.06, dv, s.p, 'cannon'); const keep = 1 - t.K.m / (t.K.m + 5); s.vx *= keep; s.vy *= keep; ev('hit', { x: s.x + dx * 0.5, y: s.y + dy * 0.5, kind: t.kind, how: 'cannon', p: s.p }); if (keep < 0.45) s.gone = true; continue; }
        s.gone = true; knock(t, ux * 0.85 + dx / d * 0.3, uy * 0.85 + dy / d * 0.3, (s.kind === 'shard' ? T.bomb.shard : T.pellet.push) * t.K.soft / (0.35 + t.K.m * 0.75), s.p, 'pellet'); ev('hit', { x: s.x, y: s.y, kind: t.kind, how: 'pellet', p: s.p });
      }
    }
  }
  function thingsOnThings() {
    const L = run.things; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.state !== 'air' || b.state !== 'air') continue; const dx = b.x - a.x, dy = b.y - a.y, q = a.K.r + b.K.r; if (Math.abs(dx) > q || Math.abs(dy) > q) continue; const d = Math.hypot(dx, dy) || 1; if (d >= q) continue;
      const nx = dx / d, ny = dy / d, M = a.K.m + b.K.m, over = q - d; a.x -= nx * over * b.K.m / M; a.y -= ny * over * b.K.m / M; b.x += nx * over * a.K.m / M; b.y += ny * over * a.K.m / M;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn >= 0) continue; const e = 1 + Math.max(0.35, (a.K.bounce + b.K.bounce) / 2), jn = -vn * e * a.K.m * b.K.m / M; a.vx -= jn / a.K.m * nx; a.vy -= jn / a.K.m * ny; b.vx += jn / b.K.m * nx; b.vy += jn / b.K.m * ny; a.seenT = b.seenT = 0; a.w -= nx * 2; b.w += nx * 2;
      if (-vn > 60) ev('clack', { x: a.x + dx / 2, y: a.y + dy / 2, v: -vn }); if (-vn > 110) { const from = a.by >= 0 && b.by < 0 ? a : b.by >= 0 && a.by < 0 ? b : null; if (from && from.kind !== 'plunger') { const o = from === a ? b : a; o.by = from.by; o.chained = true; ev('chain', { x: o.x, y: o.y, p: o.by }); } }
    }
  }
  function tick(dt) {
    if (S.phase === 'over') return; S.clock += dt; for (const b of W.bowls) b.shake = Math.max(0, b.shake - dt * 2);
    if (S.phase !== 'fall') for (const q of run.players) hands(q, run.hands[q.p], dt);
    if (S.phase === 'breath') { if ((S.t -= dt) <= 0) begin(); }
    else if (S.phase === 'fall') { if ((S.t -= dt) <= 0) { S.phase = 'over'; ev('over'); } }
    else {
      left -= dt; S.played += dt; if (left > 0) { spawnT -= dt; if (spawnT <= 0) { spawn(choose()); spawnT = gap() * rng.range(0.6, 1.4) * (rng() < 0.18 ? NEEDED : 1); } }
      plungerT -= dt; if (plungerT <= 0 && left > 2) { if (W.bowls.some((b) => b.n > 0)) { spawn('plunger'); plungerT = rng.range(...ROUND.plunger) * (S.shut ? 0.7 : 1); } else plungerT = 4; }
      if (left <= 0 && !run.things.some((t) => t.state === 'air')) rest();
    }
    for (const s of run.shots) if (!s.gone) fly(s, dt); shotsOnThings(); thingsOnThings();
    for (const t of run.things) {
      if (t.state === 'down') { t.gone += dt; if (t.gone > 1.3) t.state = 'gone'; continue; } if (t.state !== 'air') continue; t.hit = Math.max(0, t.hit - dt * 5); t.buzz = Math.max(0, t.buzz - dt); t.a += t.w * dt; t.w *= Math.exp(-0.8 * dt);
      if (t.K.ring && (t.ringT -= dt) <= 0 && t.y > 40) { t.ringT = rng.range(...t.K.ring); t.buzz = 0.45; t.vx += rng.sign() * rng.range(110, 210); t.seenT = 0; ev('ring', { x: t.x, y: t.y }); }
      const fate = moveThing(t, dt, W, real); if (fate) { landed(t, fate); continue; }
      for (const q of run.players) { const ex = t.x - q.x + q.dir * 34, ey = t.y - q.y + 16, d = Math.hypot(ex, ey) || 1, r = t.K.r + 40; if (d < r) { const nx = ex / d, ny = ey / d, vn = t.vx * nx + t.vy * ny; t.x += nx * (r - d); t.y += ny * (r - d); if (vn < 0) { t.vx -= vn * 1.5 * nx; t.vy -= vn * 1.5 * ny; if (Math.abs(t.vx) < 60) t.vx += q.dir * 60; t.seenT = 0; if (-vn > 90 && q.proof <= 0) { q.flinch = T.flinch * 0.7; q.proof = T.proof; ev('ouch', { p: q.p, x: t.x, y: t.y }); } } } }
      if ((t.seenT -= dt) <= 0) { t.seenT = 0.1; foresee(t, W); } else t.seen.t = Math.max(0, t.seen.t - dt);
    }
    sweep(run.things, gone); sweep(run.shots, spent);
  }
  const gone = (t) => t.state === 'gone', spent = (s) => s.gone, sweep = (l, f) => { let n = 0; for (let i = 0; i < l.length; i++) if (!f(l[i])) l[n++] = l[i]; l.length = n; };
  run.pilot = run.pal ? createBot({ run, p: 1, level: 'pal', seed: mix(seed, 5) }) : null;
  Object.assign(run, {
    step(dt) { run.events.length = 0; acc += Math.min(0.1, dt); while (acc >= STEP - 1e-9) { acc -= STEP; if (run.pilot) run.pilot.step(STEP); tick(STEP); } if (out.length) { for (const e of out) run.events.push(e); out.length = 0; } },
    debug: { spawn, begin() { if (S.phase === 'breath') begin(); }, hush(v = 1e9) { spawnT = v; plungerT = v; left = 1e9; }, flush(n) { S.n = n; S.fresh = KIND_IDS.filter((k) => KINDS[k].from === n); }, clog(i, n) { const b = W.bowls[i]; while (b.n < n) { b.n++; b.stuff.push({ kind: known()[b.n % known().length], a: b.n - 2, x: b.n * 13 - 24 }); if (b.n === BOWL.full) S.shut++; } } },
  });
  return run;
}
/** the angle (0 level, up positive) at which player q's arc goes through a place, the flat way; null: out of reach */
export function aimAt(q, x, y) {
  const dx = (x - q.x) * q.dir, dy = q.y - y, v2 = T.v * T.v; if (dx < 4) return dy > 0 ? T.high : T.low; const D = v2 * v2 - T.g * (T.g * dx * dx + 2 * dy * v2);
  return Math.atan(D < 0 ? v2 / (T.g * dx) : (v2 - Math.sqrt(D)) / (T.g * dx));
}
