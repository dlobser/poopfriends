// How the eight friends do against each other when the players are equal:  node poopuzzle/dev/game-friends.mjs [level=2] [matches a pair=3]
import { playMatches } from './game-tune.mjs';
import { ANIMAL_IDS } from '../js/core/catalog.js';
const lv = +process.argv[2] || 2, n = +process.argv[3] || 3, won = {}, all = {};
for (const a of ANIMAL_IDS) for (const b of ANIMAL_IDS) {
  if (a === b) continue;
  for (let k = 0; k < n; k++) {
    const r = playMatches(1, lv, lv, [a, b], 7000 + k * 101 + ANIMAL_IDS.indexOf(a) * 8 + ANIMAL_IDS.indexOf(b));
    won[a] = (won[a] || 0) + r.roundWins[0]; won[b] = (won[b] || 0) + r.roundWins[1];
    for (const x of [a, b]) all[x] = (all[x] || 0) + r.roundWins[0] + r.roundWins[1];
  }
}
for (const a of ANIMAL_IDS) console.log(a.padEnd(9), (100 * won[a] / all[a]).toFixed(0) + '% of', all[a], 'rounds');
