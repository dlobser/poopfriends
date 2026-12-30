// One poo, played by one player: a whole drop from the bowl, or one table alone. Times that come back are the PLAYER's seconds (the game runs at `pace`: 0.8 is what the settings call 100%).
import { LEVEL, NO, ARGS } from './level.mjs';
import { Sim, setPace, rng } from '../js/shaft/sim.js';
import { topOf } from '../js/shaft/layout.js'; import { PLAYERS } from './players.mjs';
export const PACE = 0.8;
export function drop({ player, animal, seed, late, table = null, via = null, pace = PACE, sim = new Sim({ level: LEVEL, seed }), track = null, max = 40000 }) {
  setPace(pace); const me = PLAYERS[player](sim, seed, late, pace), r = rng(seed * 77 + 1), q = table == null ? sim.launch(animal, -1 + r() * 1.7, 0.1 + r() * 0.9) : sim.table(table, animal, via); let n = 0, idle = 0, worst = 0, where = '';
  while (q.alive && n < max && (table == null || q.table === table && !(q.mode === 'ride' && q.ride.to > table))) {
    if (q.mode !== 'bowl') me.act(); sim.events.length = 0; sim.step(); n++; if (track) track(q, sim);
    if (!q.pins && (q.mode === 'air' || q.mode === 'cup')) {      // a wait: nothing within a flipper's reach, nor about to be
      const near = sim.flippers.some((p) => p.table === q.table && Math.hypot(q.b.x - p.x - p.dir * p.len / 2, q.b.y - p.y) < p.len / 2 + 150); if (near) idle = 0; else { idle += 1 / 120; if (idle > worst) { worst = idle; where = `${q.table + 1}:${Math.round(q.b.x)},${Math.round(q.b.y - topOf(q.table))}`; } } } else idle = 0;
  }
  return { q, sim, secs: q.t / pace, tab: (q.log.at(-1) || {}).t / pace, exit: (q.log.at(-1) || {}).exit, worst, where, alive: n >= max };
}
