// node poofps/dev/check.mjs <level id> : can it be played to the end? CONTRACT.md 4.5. Ends with 1 when something is wrong.
import { loadLevel } from '../js/map/index.js';
import { checkMap } from '../js/map/check.js';
const id = process.argv[2]; if (!id) { console.log('which level? node poofps/dev/check.mjs e1m1'); process.exit(1); }
let map; try { map = await loadLevel(id); } catch (e) { console.log(e.mistakes || /^level /.test(e.message) ? e.message : e.stack); process.exit(1); }
const t = performance.now(), { errors, warnings, counts: c } = checkMap(map), three = (l) => l.join(' / '), share = c.need.map((n, i) => (n ? ((c.ammo[i] + c.start) / n).toFixed(1) : '-'));
console.log(`${id} "${map.title}": ${errors.length ? errors.length + ' WRONG' : 'fine'}, ${warnings.length} to look at (${Math.round(performance.now() - t)} ms)`);
for (const e of errors) console.log('  WRONG  ' + e); for (const e of warnings) console.log('  look   ' + e);
console.log(`  ${c.sectors} sectors, ${c.lines} lines, ${c.triangles} floor triangles, ${c.things} things, ${c.items} pickups, ${c.secrets} secrets`);
console.log(`  each on Easy / Normal / Messy:\n  friends ${three(c.friends)}   ${Object.entries(c.kinds).map(([k, n]) => `${k} ${three(n)}`).join(', ')}`);
console.log(`  clean to take off them ${three(c.need)}; ammo here is good for ${three(c.ammo)} if all of it hits, plus ${c.start} of nuggets at the start: ${three(share)} times enough (2 or more is easy going)`);
console.log(`  clean on offer ${three(c.clean)}, coat ${three(c.coat)}`);
process.exit(errors.length ? 1 : 0);
