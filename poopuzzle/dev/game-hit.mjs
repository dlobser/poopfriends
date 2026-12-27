// How hard one attack hits: in the middle of an even round, one player is sent what a chain of n fours is worth, out of nowhere.
//   node poopuzzle/dev/game-hit.mjs [level=2] [matches=48]
import { createMatch } from '../js/game/index.js';
import { TUNE } from '../js/game/tune.js';
import { ANIMALS, ANIMAL_IDS } from '../js/core/catalog.js';
const lv = +process.argv[2] || 2, N = +process.argv[3] || 48;
for (const steps of [0, 1, 2, 3, 4, 5]) {
  let raw = 0, lost = 0, n = 0, soon = 0, used = 0; const t = [];
  for (let s = 0; s < steps; s++) raw += 2 * TUNE.chainMult[s];
  for (let k = 0; k < N; k++) {
    const f = [ANIMAL_IDS[k % 8], ANIMAL_IDS[(k * 3 + 1) % 8]], p = k & 1, m = createMatch({ players: f.map((x) => ({ friend: x, cpu: lv })), seed: 300 + k });
    while (m.state.phase !== 'play' || m.state.time < 28) { m.step(); if (m.state.phase === 'roundover') break; }
    if (m.state.phase !== 'play') continue;
    n++;
    if (steps) m.debug.give(p, raw * ANIMALS[f[1 - p]].attack.mult);
    const from = m.state.time;
    while (m.state.phase === 'play') m.step();
    if (m.state.winner === 1 - p) { lost++; t.push(m.state.time - from); if (m.state.time - from < 25) soon++; }
  }
  t.sort((a, b) => a - b);
  console.log(`${steps} steps (${raw} units): hit player lost ${lost}/${n}, ${soon} within 25 s, median ${t[t.length >> 1]?.toFixed(0)} s after`);
}
