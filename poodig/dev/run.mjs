// Helpers for the node tests: a whole game by computer players, and what is checked in every step of it.
import { createWorld, createBot } from '../js/game/index.js';
import { faults } from '../js/game/cake.js';
import { FIELD as F, MAT, GUT, needOf } from '../js/core/catalog.js';
/** the rules that hold in every step. -> words, or '' */
export function broken(w) {
  for (const o of [...w.creatures, ...w.heroes]) { if (!(o.x >= o.r - 0.01 && o.x <= F.W - o.r + 0.01 && o.y >= F.air - o.r - 0.01 && o.y <= F.H - o.r + 0.01)) return `outside: ${o.kind || 'hero'} ${o.x} ${o.y}`; if (Math.hypot(o.x - o.px, o.y - o.py) > 60 && o.state !== 'up') return 'a jump'; }
  for (const h of w.heroes) { if (h.gut.length > GUT.holds) return 'gut too full'; if (h.lives < 0) return 'lives below nothing'; if (h.state === 'up' && h.moving && w.grid.at(h.x, h.y) !== MAT.AIR) return 'a hero in the cake'; } for (const c of w.creatures) if (c.coat >= needOf(c.kind) || c.coat < 0 || c.tints.length !== c.coat) return 'coat ' + c.coat; return '';
}
export function play({ seed, players = 1, cake = 1, cakes = 99, most = 900, drop = 0.85, slow = 5, each, lives }) {
  const w = createWorld({ players, seed, cake }), bots = w.heroes.map((h, k) => createBot({ world: w, k, seed, drop, slow })), r = { w, bad: [], lost: { touch: 0, fizz: 0, sweet: 0 }, steps: 0, stuck: false, lens: [] }; if (lives) for (const h of w.heroes) h.lives = lives; let bad = faults(w.cake, w.grid, players); r.bad.push(...bad); let since = 0;
  while (w.phase !== 'over' && w.stats.cakes < cakes && r.steps < most * 60) {
    for (const b of bots) b.step(); w.step(); r.steps++; const q = broken(w); if (q && r.bad.length < 9) r.bad.push(q); since++;
    for (const e of w.events) { if (e.type === 'serve' && r.steps > 1) { bad = faults(w.cake, w.grid, players); r.bad.push(...bad.map((b) => 'cake ' + w.n + ' ' + b)); } if (e.type === 'hurt') r.lost[e.by]++; if (['hurt', 'set', 'flat', 'serve'].includes(e.type)) since = 0; } if (since > 150 * 60) { r.stuck = true; r.bad.push(`nothing has happened for 150 s: cake ${w.n}, ${w.creatures.length} left`); break; } if (each) each(w, bots, r);
  } return r;
}
/** N games and what came of them, as sums (many-worker.mjs runs this in threads; add() puts several together) */
export function many({ N, seed0 = 1, ...o }) {
  const r = { N: 0, reached: [], cakes: 0, secs: [], set: 0, flat: 0, two: 0, touch: 0, fizz: 0, sweet: 0, score: [], capped: 0, stuck: 0, bad: [], steps: 0, nuggets: 0, treats: 0, one: 0, lone: 0 };
  for (let s = seed0; s < seed0 + N; s++) { const g = play({ seed: s, ...o, each: (w) => { for (const e of w.events) if (e.type === 'land' && e.n > 1) r.two++; } }), w = g.w; r.N++; r.reached.push(w.n); r.cakes += w.stats.cakes; r.secs.push(...w.stats.secs); r.set += w.stats.set; r.flat += w.stats.flat; for (const k of ['touch', 'fizz', 'sweet']) r[k] += g.lost[k]; r.score.push(...w.heroes.map((h) => h.score)); for (const h of w.heroes) { r.nuggets += h.stats.nuggets; r.treats += h.stats.treats; } if (w.phase !== 'over' && !g.stuck) r.capped++; if (g.stuck) r.stuck++; r.steps += g.steps; r.bad.push(...g.bad.map((b) => `seed ${s}: ${b}`)); if (w.stats.cakes) r.one++; if (w.stats.how.some(([h, , n]) => h === 'flat' && n <= 5)) r.lone++; } return r;
}
export const add = (list) => list.reduce((a, b) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].concat(b[k]) : a[k] + b[k]; return o; });
