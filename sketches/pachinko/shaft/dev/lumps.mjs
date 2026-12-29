// Can build-up ever trap a poo? The same shaft is played game after game WITHOUT being cleaned, by a player who hits everything, until it can take no more;
// then every kind of player drops on that. node dev/lumps.mjs [drops each = 300]
import { QUEUE, LAYOUT } from '../js/shaft/layout.js'; import { Sim, LUMP } from '../js/shaft/sim.js'; import { drop } from './run.mjs';
const N = +(process.argv[2] || 300), med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
for (const seed of [11, 22, 33]) {
  const full = new Sim({ seed }), grown = []; for (let i = 0; i < 360; i++) { drop({ player: i % 2 ? 'knows' : 'random', animal: QUEUE[i % 6], seed: seed * 1000 + i, sim: full }); if (i % 60 === 59 || i === 5) grown.push(`${i + 1}: ${full.lumps.length}`); }
  console.log(`\nshaft ${seed}: lumps after so many poos  ${grown.join('  ')}   (cap ${LUMP.max}, biggest ${Math.max(...full.lumps.map((l) => l.r)).toFixed(0)}), broken off ${full.broke}`);
  let tight = 1e9; for (const l of full.lumps) for (const [x, y, r] of LAYOUT.pins) { const d = Math.hypot(l.x - x, l.y - y) - r - l.r; if (d > 0 && d < tight) tight = d; } console.log('   narrowest gap between a lump and a pin it is not on:', tight.toFixed(0), '(the biggest poo is 72)');
  for (const [player, late] of [['nothing', 0], ['random', 0], ['knows', 0.2]]) for (const [name, make] of [['clean', () => new Sim({ seed, lumps: false })], ['built up', () => full]]) { const sim = make(), was = sim.broke, R = []; for (let i = 0; i < N; i++) R.push(drop({ player, late, animal: QUEUE[i % 6], seed: 9000 + i, sim })); console.log(`   ${player.padEnd(8)}${name.padEnd(9)} median ${med(R.map((r) => r.q.t)).toFixed(1)} s  worst ${Math.max(...R.map((r) => r.q.t)).toFixed(1)}  nudged ${R.filter((r) => r.q.nudges).length}  plunged ${R.filter((r) => r.plunged).length}  mean score ${Math.round(R.reduce((a, r) => a + r.q.total, 0) / N)}  lumps broken off ${sim.broke - was}`); }
}
