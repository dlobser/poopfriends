// node angrypoop/dev/levels-test.mjs: every level and 200 Poo Wars maps pass the static checks; maps are the same for the same seed.
import { LEVELS, warsMap, check } from '../js/levels/index.js';
let bad = 0;
const ids = new Set();
for (const L of LEVELS) {
  const p = check(L);
  if (ids.has(L.id)) p.push('id used twice');
  ids.add(L.id);
  if (!L.hint || !L.name || !L.queue.length || !L.toilets.some((t) => t.goal)) p.push('missing hint, name, queue or goal');
  if (p.length) { bad++; console.log(`${L.id} ${L.name}`); for (const s of p) console.log('   ' + s); }
}
const kinds = {}; let w = 0;
for (let s = 1; s <= 200; s++) {
  const L = warsMap(s), p = check(L), d = L.spawns[1].x - L.spawns[0].x;
  if (d < 1800 || d > 2600) p.push('spawns ' + d + ' apart');
  if (JSON.stringify(L) !== JSON.stringify(warsMap(s))) p.push('not the same twice');
  kinds[L.name] = (kinds[L.name] || 0) + 1;
  if (p.length) { w++; if (w < 6) console.log('wars', s, L.name, p.join('; ')); }
}
console.log(`${LEVELS.length} levels, ${bad} with problems; 200 wars maps, ${w} with problems`, kinds);
process.exit(bad || w ? 1 : 0);
