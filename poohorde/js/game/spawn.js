// Who turns up, when and where; and the furniture of each room.
import * as C from '../core/catalog.js';
import { T, X } from './tune.js';
import { makeRng, mix } from './rng.js';
import { addCleaner, setState } from './enemies.js';
import { addBoss } from './bosses.js';

/** The furniture of a room: the same for a given seed. The middle and the door at the bottom stay clear, and everybody fits between any two. */
export function furnish(run, seed) {
  const { w, h } = run.arena, rng = makeRng(mix(seed, 77 + C.ROOM_IDS.indexOf(run.room))), list = C.ROOMS[run.room].props, out = [], want = list.length + 2;
  for (let n = 0; n < want; n++) {
    const q = list[n % list.length], edgeX = Math.max(q.size[0] / 2 + 30, q.r + 95), edgeY = q.r + 95;
    for (let k = 0; k < 60; k++) {
      const x = edgeX + rng() * (w - edgeX * 2), y = edgeY + rng() * (h - edgeY * 2); if (Math.hypot((x - w / 2) / 1.25, y - h / 2) < 300 + q.r || (Math.abs(x - w / 2) < 220 && y > h / 2)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + q.r + 190)) continue;
      out.push({ s: q.s, x: Math.round(x), y: Math.round(y), r: q.r, size: [q.size[0], q.size[1]] }); break;
    }
  }
  return out;
}

export function addArrivals(g) {
  const { run, rng } = g, SPECIAL = { robovac: 1, freshener: 1, bleach: 1 };
  /** One cleaner comes in over the edge. side 0..3 (top, right, bottom, left), u along it; -1: anywhere. Never near a friend. */
  g.arrive = (type, side, u) => {
    const { w, h } = run.arena; let x = 0, y = 0, s = 0;
    for (let k = 0; k < 8; k++) {
      let q = u; if (side < 0) { const r = rng() * 2 * (w + h); s = r < w ? 0 : r < w + h ? 1 : r < 2 * w + h ? 2 : 3; q = rng(); } else { s = side; if (u < 0) q = rng(); }
      q = 0.03 + q * 0.94; x = s === 0 || s === 2 ? q * w : s === 1 ? w + 40 : -40; y = s === 1 || s === 3 ? q * h : s === 2 ? h + 40 : -40;
      const f = g.nearestFriend(x, y); if (f < 0 || (run.players[f].x - x) ** 2 + (run.players[f].y - y) ** 2 > 300 ** 2 || (side >= 0 && u >= 0)) break;
    }
    const e = addCleaner(g, type, x, y); setState(e, 'in', 0.6); e.wx = s === 1 ? -150 : s === 3 ? 150 : 0; e.wy = s === 0 ? 150 : s === 2 ? -150 : 0; return e;
  };
  g.startWave = () => { g.spawnAcc = 1; g.packT = X.packEvery[0] * 0.8; g.mixSum = 0; const W = T.WAVES[run.wave]; for (const k in W.mix) g.mixSum += W.mix[k] / (k === 'roll' ? 3 : 1); if (W.boss) { const e = addBoss(g, W.boss, run.arena.w / 2, -60); setState(e, 'in', 1.6); e.wy = 200; g.emit('bossin', e.x, 0).boss = W.boss; } };
  g.stepArrivals = (dt) => {
    const W = T.WAVES[run.wave], S = run.state, u = Math.min(1, S.t / W.secs), k = g.two ? T.TWO.rate : 1, cap = Math.min(X.mostAlive, Math.round(W.cap * k));
    if (g.boss && g.bossDone) return;
    const Q = X.swell, tide = W.boss || run.wave < Q.from || S.t < Q.high ? 1 : S.t % (Q.high + Q.low) < Q.high ? Q.up : Q.down;      // in swells, with a breather between
    g.spawnAcc = Math.min(6, g.spawnAcc + (W.rate[0] + (W.rate[1] - W.rate[0]) * u) * k * tide * dt);
    if (!W.boss && S.left < 2.5) return;      // nobody bothers to come for the last moments
    while (g.spawnAcc >= 1 && run.enemyN < cap) {
      let r = rng() * g.mixSum, type = 'soap'; for (const id in W.mix) { const q = W.mix[id] / (id === 'roll' ? 3 : 1); if (r < q) { type = id; break; } r -= q; }
      if (type === 'roll') { const e = g.arrive('roll', -1, -1); for (let i = 0; i < 2; i++) { const o = g.arrive('roll', -1, -1); o.x = e.x + (rng() - 0.5) * 60; o.y = e.y + (rng() - 0.5) * 60; o.wx = e.wx; o.wy = e.wy; } g.spawnAcc -= 3; }
      else { const e = g.arrive(type, -1, -1); g.spawnAcc -= 1; if (SPECIAL[type]) g.emit('spawn', e.x, e.y).enemy = type; }
    }
    if (W.boss || run.wave < 1) return;
    g.packT -= dt; if (g.packT > 0 || tide < 1 || run.enemyN > cap * 0.8) return; g.packT = X.packEvery[0] + rng() * (X.packEvery[1] - X.packEvery[0]);
    const ring = W.mix.roll && (!W.mix.soap || rng() < 0.55), n = Math.round((7 + run.wave) * (g.two ? 1.3 : 1)), type = ring ? 'roll' : W.mix.soap ? 'soap' : 'roll', side = (rng() * 4) | 0, at = 0.15 + rng() * 0.35;
    for (let i = 0; i < n; i++) ring ? g.arrive(type, i % 4, (((i / 4) | 0) + 0.5) / Math.ceil(n / 4)) : g.arrive(type, side, at + i * 0.04);
    g.spawnAcc -= n * 0.5; const v = g.emit('spawn', run.arena.w / 2, run.arena.h / 2); v.enemy = type; v.n = n;
  };
}
