// Somebody to play it: for the tests, for ?auto, and the computer friend on the right. It sees what the player sees and moves the mark with a hand that
// has a speed, waits, and misses by a little.
//   level: 'none' does nothing; 'straight' has the good one's hands but poops AT things, not ahead of them; 'first' somebody who has only just sat down: slow, far off, leads by too little; 'fair' an average player after a few flushes; 'good'; 'pal' the computer friend
//   tools: false: bombs only; 'pellets': nothing but the stream
import { TUNE as T } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
import { launch } from './run.js';
import { APART } from './things.js';

/* see: seconds to make up its mind; hand: how fast the mark goes; miss: how far off it is, units, give or take; lead: how much of the way ahead it allows for; slip: how unsure it is of that; group: looks for two at once; big: how often it thinks of the cannonball and the floater */
const LEVELS = {
  none: null,
  straight: { see: 0.3, hand: 1300, miss: 12, lead: 0, slip: 0, group: 0, big: 1, careful: true },
  first: { see: 1.2, hand: 440, miss: 45, lead: 0.65, slip: 0.4, group: 0, big: 0.15, careful: false },
  fair: { see: 0.9, hand: 560, miss: 30, lead: 0.85, slip: 0.3, group: 0, big: 0.35, careful: false },
  pal: { see: 1.1, hand: 560, miss: 26, lead: 0.95, slip: 0.2, group: 0.3, big: 0.5, careful: true },
  good: { see: 0.3, hand: 1300, miss: 12, lead: 1, slip: 0.06, group: 1, big: 1, careful: true },
};
export function createBot({ run, p = 0, level = 'good', seed = 1, tools = true }) {
  const L = LEVELS[level], rng = createRng(mix(seed, 31, p)), h = run.hands[p], q = run.players[p], sent = new Map(), bell = () => rng() + rng() + rng() - 1.5; let plan = null, think = 0.6, lift = -1;
  /** where it will be in t seconds, from the points of its foreseen way */
  function when(o, t) { const S = o.seen, i = t * 60 / APART - 1, k = Math.floor(i); if (k < 0) { const f = i + 1; return S.n ? [o.x + (S.px[0] - o.x) * f, o.y + (S.py[0] - o.y) * f] : [o.x + o.vx * t, o.y + o.vy * t]; } if (k + 1 >= S.n) return [S.px[S.n - 1] ?? o.x, S.py[S.n - 1] ?? o.y]; const f = i - k; return [S.px[k] + (S.px[k + 1] - S.px[k]) * f, S.py[k] + (S.py[k + 1] - S.py[k]) * f]; }
  const danger = (o) => o.state === 'air' && o.y > 15 && o.x > 20 && o.x < run.room.W - 20 && o.kind !== 'plunger' && o.seen.fate === 'in', left = (o) => { const s = sent.get(o.id); return o.hits - (s ? s.filter((t) => t > run.state.clock).length : 0); };
  function choose() {
    let best = null, u = 1e9; for (const o of run.things) { if (!danger(o) || left(o) <= 0) continue; const far = run.players.length > 1 && (o.x - run.room.W / 2) * q.dir > 60 ? 2.5 : 0, v = o.seen.t + far; if (v < u) { u = v; best = o; } } if (!best) return null;
    const heavy = best.K.m > 4; let slot = 0; if (tools === 'pellets') slot = 1; else if (tools && rng() < L.big) { if (!q.wait[2] && (heavy || !q.bombs || u < 2.2)) slot = 2; else if (!q.wait[3] && !heavy && (!q.bombs || u < 3.2)) slot = 3; } if (!slot && !q.bombs) slot = tools ? 1 : 0;
    return { o: best, slot, lead: L.lead + bell() * L.slip * 1.6, ex: bell() * 1.6 * L.miss, ey: bell() * 1.6 * L.miss, group: rng() < L.group, t: 0 };
  }
  function place(m, walk = 0) {
    const o = m.o, kind = ['bomb', 'pellets', 'cannon', 'floater'][m.slot]; let x = o.x, y = o.y, t = 0; for (let i = 0; i < 4; i++) { t = launch(q, kind, x, y).T + walk + (m.slot === 0 ? T.bomb.grow * 0.5 : m.slot === 3 ? 0.6 : 0); [x, y] = when(o, t); } const all = [o];
    if (m.slot === 0 && m.group) { let n = 1, sx = x, sy = y; for (const b of run.things) { if (b === o || !danger(b) || left(b) <= 0) continue; const [bx, by] = when(b, t); if (Math.hypot(bx - x, by - y) < 125) { sx += bx; sy += by; n++; all.push(b); } } x = sx / n; y = sy / n; }
    x = o.x + (x - o.x) * m.lead + m.ex; y = o.y + (y - o.y) * m.lead + m.ey; return { x, y, t, all };
  }
  return {
    level, step(dt) {
      if (!L) return; if (lift >= 0) { h.fire[lift] = false; lift = -1; } if (run.state.phase !== 'play') { h.fire[1] = false; plan = null; return; } h.mark = h.mark || [q.mx, q.my];
      if (!plan) { h.fire[1] = false; if ((think -= dt) > 0) return; plan = choose(); if (!plan) { think = 0.15; return; } }
      const o = plan.o; plan.t += dt; if (!danger(o) || (plan.slot === 1 && plan.t > 4)) { plan = null; think = L.see * 0.5; return; }
      const g = place(plan, plan.slot === 1 ? 0 : 0.03), dx = g.x - q.mx, dy = g.y - q.my, d = Math.hypot(dx, dy), go = L.hand * dt; if (d > go) { h.mark[0] = q.mx + dx / d * go; h.mark[1] = q.my + dy / d * go; } else { h.mark[0] = g.x; h.mark[1] = g.y; }
      if (plan.slot === 1) { h.fire[1] = d < 60; return; } if (d > go + 3 && plan.t < 2.5) return;
      if (L.careful && plan.slot === 0 && run.things.some((b) => { if (b.kind !== 'plunger' || b.state !== 'air') return false; const [bx, by] = when(b, g.t + 0.3); return Math.hypot(bx - g.x, by - g.y) < T.bomb.reach + 25; })) { if (o.seen.t > 3) { think = 0.4; plan = null; } return; }
      h.fire[plan.slot] = true; lift = plan.slot; for (const b of g.all) { const s = sent.get(b.id) || []; s.push(run.state.clock + g.t + 1.0); if (plan.slot === 2) s.push(run.state.clock + g.t + 1, run.state.clock + g.t + 1); sent.set(b.id, s); } plan = null; think = L.see * (0.7 + 0.6 * rng());
    },
  };
}
