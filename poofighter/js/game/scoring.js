// Points: fresh poo that lands on somebody (from sim.hits), direct deposits, squashes, and the popups.
import { POO } from '../core/catalog.js';
import { MAT } from '../core/consts.js';
import { clamp, num } from './util.js';

const SHOTS = 1024;   // ids are reused after this many loads: long after the last bit of the old one is gone

/** What a particle counts as when it was picked up off the floor and thrown back (shield, gust, trunk...). */
const KIND_OF = [];
KIND_OF[MAT.B1] = KIND_OF[MAT.CORN] = KIND_OF[MAT.CUBE] = KIND_OF[MAT.SEED] = POO.pellets;
KIND_OF[MAT.B2] = KIND_OF[MAT.B3] = POO.log;
KIND_OF[MAT.B4] = KIND_OF[MAT.B5] = POO.softserve;
KIND_OF[MAT.B6] = POO.mush;
KIND_OF[MAT.B7] = KIND_OF[MAT.WATER] = POO.squirts;

export function createScoring(G) {
  const { T, state } = G;
  const H = T.hit;
  const shots = Array.from({ length: SHOTS }, () => ({ owner: -1, kind: 'mush', load: false, mult: 1, cap: 0, used: 0, head: 0, headDone: false, hot: false, hits: 0, knock: 0, posed: false }));
  let next = 1;

  /** One scoring budget. Ids start at 1; 0 means "cannot score". */
  function newShot(p, { kind = 'mush', mult = 1, cap, hot = false, load = false } = {}) {
    const id = next; next = next + 1 >= SHOTS ? 1 : next + 1;
    const s = shots[id], k = POO[kind] || POO.mush;
    s.owner = p.i; s.kind = k.id; s.load = load; s.mult = num(mult, 1); s.cap = num(cap, k.cap) * s.mult * H.capMul;
    s.used = s.head = s.hits = s.knock = 0; s.headDone = s.posed = false; s.hot = hot;
    return id;
  }

  /** Points in, whatever they are for. Only during play. */
  function add(p, pts, o = {}) {
    pts = num(pts);
    if (state.phase !== 'play' || !(pts > 0)) return;
    const before = Math.floor(p.score + 1e-6);
    p.score += pts;
    const now = Math.floor(p.score + 1e-6);
    if (!o.quiet) {
      const e = state.players[1 - p.i];
      G.popup(num(o.x, e.x), num(o.y, e.y - e.h - 20), o.text || `+${Math.max(1, Math.round(pts))}`, o.kind || 'score', p.i);
    }
    if (now !== before) G.emit({ type: 'score', p: p.i, score: now, delta: now - before });
  }

  const canHit = (o) => state.phase === 'play' && !(o.invuln > 0) && !o.flags.armor;

  function biggest(i, v) { const s = state.stats[i]; if (v > s.biggest) s.biggest = Math.round(v); }

  /** Read what the sim says touched whom. */
  function hits(dt) {
    const sim = G.app.sim, n = num(sim.hitCount), buf = sim.hits, st = num(sim.HITSTRIDE, 8);
    if (n > 0 && buf && buf.length) for (let q = 0; q < n; q++) one(buf, q * st);
    sim.hitCount = 0;
    for (const p of state.players) flush(p, dt);
  }

  function one(b, q) {
    const v = state.players[b[q]], by = b[q + 1];
    if (!v || (by !== 0 && by !== 1) || by === v.i || !(b[q + 7] > 0) || !canHit(v)) return;
    const id = b[q + 2], s = shots[id];
    if (!(id > 0) || !s || s.owner !== by) return;
    const kind = (!s.load && KIND_OF[b[q + 3]]) || POO[s.kind]; // corn in a log is still log
    const x = num(b[q + 4], v.x), y = num(b[q + 5], v.y), speed = clamp(num(b[q + 6]), 0, 2500);
    const head = y < v.y - v.h * H.headLine;
    const A = state.players[by], k = v.int;

    const pts = Math.max(0, Math.min(kind.points * s.mult * (head ? H.headMul : 1), s.cap - s.used));
    s.used += pts;
    if (s.hits++ === 0) {
      state.stats[by].hits++;
      A.combo++; A.int.comboT = H.comboTime;
      v.lastHitBy = by;
      if (s.hot && v.onGround && !v.flags.unstoppable && !k.isBuried) { v.vy = -T.hotHop; G.leaveGround(v); }
    }
    if (head) s.head += pts;
    if (pts > 0) { add(A, pts, { quiet: true }); biggest(by, s.used); }

    v.slime = Math.min(1, v.slime + kind.slime / (kind.count * H.slimeShare));
    v.hitFlash = H.flash;
    if (!v.flags.unstoppable && !k.isBuried && s.knock < H.knockMax) {
      const j = Math.min(H.knockMax - s.knock, speed * H.knock);
      s.knock += j;
      v.vx += (x < v.x ? 1 : -1) * j / v.char.weight;
    }
    if (!s.posed && s.used >= H.bigPoints) { s.posed = true; k.hitT = H.pose; }
    if (!s.headDone && s.head >= H.headPoints) {
      s.headDone = true;
      state.stats[by].headshots++;
      G.popup(v.x, v.y - v.h - 46, 'HEADSHOT!', 'big', by);
      G.fx('stars', v.x, v.y - v.h, { owner: v.i });
      G.hitStop(H.stopHead); G.shake(T.shake.head);
    }
    const P = k.pend;
    P.pts += pts; P.fresh += pts; P.n++; P.head = P.head || head; P.x = x; P.y = y; P.kind = kind.id; P.by = by;
  }

  /** Hundreds of bits become a few events: what landed since the last report. */
  function flush(v, dt) {
    const P = v.int.pend;
    P.wait -= dt;
    if (!P.n || P.wait > 0) return;
    G.emit({ type: 'hit', p: v.i, by: P.by, kind: P.kind, points: P.fresh, head: P.head, x: P.x, y: P.y });
    G.fx('splat', P.x, P.y, { r: 16 + P.fresh * 4, owner: P.by });
    P.n = 0; P.head = false; P.fresh = 0; P.wait = H.report;
    // less than a point stays in the sum for the next popup
    if (P.pts >= 0.95) { G.popup(P.x, v.y - v.h - 14, `+${Math.round(P.pts)}`, 'score', P.by); P.pts = 0; }
  }

  /** Bum on head, load on hair. */
  function deposit(p, o) {
    const load = p.gut[0], D = T.deposit;
    if (!load) return;
    const pts = D.points * load.mult, H0 = o.char.size[1], move = p.move ? p.move.id : 'squat', R = POO.boulder.r;
    G.emit({ type: 'poop', p: p.i, move, kind: load.poo, on: true });
    if (load.poo === 'gas') G.clouds.fart(p, o.x, o.y - o.h, 0, 1, load, true);
    else if (load.poo === 'boulder') G.boulders.add(p, { x: o.x, y: o.y - o.h - R - 10, r: R, vx: -p.facing * 180, vy: -260, color: load.color, fx: load.fx, mult: load.mult });
    else G.poo.spillLoad(load, { mode: 'over', x: o.x, y: o.y - o.h * 0.6, owner: p.i, shot: 0, ignore: p.i, time: 0.15 });
    load.left = 0;
    G.emit({ type: 'poop', p: p.i, move, kind: load.poo, on: false });
    G.moves.finishLoad(p); G.moves.end(p);
    p.int.moveCd = 0.2;

    G.interrupt(o);
    o.stun = D.stun; o.squash = D.squash; o.invuln = D.invuln; o.slime = 1; o.hitFlash = H.flash; o.lastHitBy = p.i;
    o.vx = 0; o.int.stunPose = '';
    state.stats[p.i].deposits++; biggest(p.i, pts);
    G.emit({ type: 'deposit', p: o.i, by: p.i });
    G.emit({ type: 'stun', p: o.i });
    add(p, pts, { quiet: true });
    G.popup(o.x, o.y - H0 - 60, 'DIRECT DEPOSIT!', 'big', p.i);
    G.popup(o.x, o.y - H0 - 16, `+${Math.round(pts)}`, 'score', p.i);
    G.fx('stars', o.x, o.y - H0, { owner: o.i, life: D.stun });
    G.fx('splat', o.x, o.y - o.h, { r: 80, owner: p.i });
    G.hitStop(H.stopDeposit); G.shake(T.shake.deposit);
    G.app.renderer.setFx({ flash: 0.35 });
  }

  /** Flattened by a boulder. `by` = -1 when it belonged to nobody. */
  function squash(o, by, pts, x, y) {
    const S = T.squash, H0 = o.char.size[1];
    G.interrupt(o);
    o.squash = S.time; o.invuln = S.invuln; o.vx = 0; o.hitFlash = H.flash;
    G.emit({ type: 'squash', p: o.i, by });
    if (by === 0 || by === 1) {
      o.lastHitBy = by;
      state.stats[by].squashes++; biggest(by, pts);
      add(state.players[by], pts, { x: o.x, y: o.y - H0 - 6 });
    }
    G.popup(o.x, o.y - H0 - 50, 'SQUASHED!', 'big', by);
    G.fx('stars', o.x, o.y - 40, { owner: o.i, life: S.time });
    G.fx('shock', x, y, { r: 90 });
    G.hitStop(H.stopSquash); G.shake(T.shake.squash);
  }

  return { newShot, add, canHit, hits, deposit, squash, shots };
}
