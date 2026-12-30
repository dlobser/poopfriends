// Somebody to play it: for the tests, for ?auto, and the computer friend on the right. It sees what the player sees (the marks) and has slow, shaky hands.
//   level: 'none' does nothing; 'fair' somebody's first evening: slow, shaky, forgets the big ones; 'good'; 'pal' the computer friend
import { TUNE as T, BOWL } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { aimAt } from './run.js';

const LEVELS = { none: null, fair: { see: 0.5, shake: 0.075, turn: 2.6, bigs: 0.45, lead: 0.72, wait: 0.5 }, pal: { see: 0.32, shake: 0.045, turn: 3.4, bigs: 0.7, lead: 0.9, wait: 0.4 }, good: { see: 0.16, shake: 0.022, turn: 6, bigs: 1, lead: 1, wait: 0.15 } };
export function createBot({ run, p = 0, level = 'good', seed = 1 }) {
  const L = LEVELS[level], rng = createRng(mix(seed, 31, p)), h = run.hands[p], q = run.players[p]; let mark = null, seeT = 0, off = 0, wait = 0, down = -1, downT = 0;
  const flight = (x, a) => Math.min(1.6, Math.abs(x - q.x) / Math.max(120, Math.cos(a) * T.v));
  /** where it will be in t seconds, from the points of its foreseen way (one every 0.3 s) */
  function when(o, t) { const S = o.seen, i = t / 0.3 - 1, k = Math.floor(i); if (k < 0 || k + 1 >= S.n) return [o.x + o.vx * t * 0.8, o.y + o.vy * t]; const f = i - k; return [S.px[k] + (S.px[k + 1] - S.px[k]) * f, S.py[k] + (S.py[k + 1] - S.py[k]) * f]; }
  const urgent = (o) => { if (o.state !== 'air' || o.y < 10) return 1e9; if (o.kind === 'plunger') { const b = o.seen.at >= 0 ? run.bowls[o.seen.at] : null; return b && b.n > 0 ? 1e9 : run.bowls.some((c) => c.n > 0) && o.y > 200 ? 3 : 1e9; } return o.seen.fate === 'in' ? o.seen.t + (run.players.length > 1 && (o.x - run.room.W / 2) * q.dir > 0 ? 1.2 : 0) : 1e9; };
  function look() { let best = null, u = 1e9; for (const o of run.things) { const v = urgent(o) - (o === mark ? 0.5 : 0); if (v < u) { u = v; best = o; } } if (u > 1e8) best = null; if (best !== mark) off = (rng() + rng() - 1) * 2 * L.shake; else off += (rng() - 0.5) * L.shake * 0.8; mark = best; }
  const push = (i, secs) => { h.fire[i] = true; down = i; downT = secs; wait = L.wait + 0.2; };
  return {
    level, step(dt) {
      if (!L) return; if (down >= 0 && (downT -= dt) <= 0) { h.fire[down] = false; down = -1; } if (wait > 0) wait -= dt; if ((seeT -= dt) <= 0) { seeT = L.see * (0.7 + 0.6 * rng()); look(); } if (!mark || mark.state !== 'air') { h.fire[0] = false; return; }
      let a = q.aim, x = mark.x, y = mark.y, t = 0; for (let i = 0; i < 3; i++) { t = flight(x, a); [x, y] = when(mark, t * L.lead); a = aimAt(q, x, y); }
      if (mark.kind === 'plunger') { const b = run.bowls.slice().sort((c, d) => d.n - c.n)[0]; if ((b.x - x) * q.dir > 0) y += 8; else y -= 60; }
      a += off; const cur = h.aim == null ? q.aim : h.aim; h.aim = cur + Math.max(-L.turn * dt, Math.min(L.turn * dt, a - cur)); h.reach = null; const on = Math.abs(q.aim - a) < 0.06 + L.shake * 0.5, heavy = mark.K.m > 4;
      h.fire[0] = Math.abs(q.aim - a) < 0.16 && down <= 0 && !(heavy && q.wait[2] < 0.4 && L.bigs === 1);
      if (!on || down >= 0 || wait > 0 || mark.kind === 'plunger') return; if (rng() > L.bigs * dt * 14) return;
      const near = run.things.filter((o) => o !== mark && o.state === 'air' && Math.hypot(o.x - mark.x, o.y - mark.y) < 230).length;
      if (!q.wait[2] && (heavy || mark.seen.t < 1.7 || mark.K.pts >= 55)) push(2, 0.08); else if (!q.wait[1] && (near || mark.seen.t < 1.6 || mark.kind === 'hair')) push(1, Math.max(0.17, t)); else if (!q.wait[3] && mark.seen.t > t + 0.4 && !heavy && (near || mark.seen.t < 2.5)) push(3, Math.max(0.17, t - 0.04));
    },
  };
}
void BOWL;
