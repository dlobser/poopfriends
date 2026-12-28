// Prints charts as letters:  node poorace/dev/game-look.mjs [song] [seed]
import { buildChart, defaultTrack } from '../js/game/index.js';
import { covers } from '../js/game/chart.js';
import { SONG_IDS } from '../js/core/catalog.js';
let real = {}; try { real = (await import('../js/audio/tracks.js')).TRACKS || {}; } catch { /* not there yet */ }
for (const id of process.argv[2] ? [process.argv[2]] : SONG_IDS) {
  const T = real[id] || defaultTrack(id), c = buildChart(T, { seed: +process.argv[3] || 1 }); console.log(id, real[id] ? 'real' : 'stand-in', c.length, 'things');
  for (let b = 0; b < T.beats; b += 32) { const s = T.sections.filter((x) => x.from >= b && x.from < b + 32).map((x) => `${x.from}:${x.name}(${x.energy})`).join(' '); console.log(`-- ${b}  ${s}`); for (let l = 0; l < 3; l++) { let o = ''; for (let i = 0; i < 64; i++) { const t = c.find((x) => covers(x, b + i / 2, l)); o += (i % 16 ? '' : '¦') + (t ? { block: '#', low: '_', wall: '|', snack: '*', flyer: '<', roller: '>', jet: '~' }[t.kind] : i % 2 ? ' ' : '.'); } console.log(o); } }
}
