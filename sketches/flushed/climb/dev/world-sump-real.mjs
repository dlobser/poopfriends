// The Big Mushroom in real generated Sumps, by the scripted player of world-sump-test.mjs; and what is in such a level. NEXT=1: level.next.js. node dev/world-sump-real.mjs [seeds, e.g. 1,2,3]
import { readFileSync } from 'node:fs';
import { parse } from '../../../../claycraft/js/io/project.js';
import { itemPolygons, itemCanvasBounds, pointInPolys } from '../../../../claycraft/js/geom/path.js';
import { toLocal } from '../../../../claycraft/js/core/doc.js';
const { fight } = await import('./world-sump-test.mjs'), { createWorld } = await import(process.env.WORLD || '../world.js'), { readKit, pieceOf, generate } = await import(process.env.NEXT ? '../level.next.js' : '../level.js'), { stageOf } = await import('../stages.js'), stage = stageOf('sump');
const { doc } = parse(readFileSync(new URL('../kit-sump.claycraft', import.meta.url), 'utf8')), K = readKit(doc), items = K.of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint').map(i => ({ i, b: itemCanvasBounds(i), g: itemPolygons(i, .25) }));
export const kit = { ...K, name: doc.name, panels: [], far: [], front: [], pieces: K.boxes.filter(b => b.kind !== 'wall' && b.kind !== 'far').map(b => { const own = items.filter(q => q.b.x1 > b.x0 && q.b.x0 < b.x1 && q.b.y1 > b.y0 && q.b.y0 < b.y1); return pieceOf(b, (x, y) => own.some(q => pointInPolys(q.g, ...toLocal(q.i, b.x0 + x, b.y0 + y))) ? 1 : 0); }) };
let bad = 0;
for (const seed of (process.argv[2] || '1,2,3,4').split(',').map(Number)) {
  const l = generate(kit, { seed, stage, look: false }), w = createWorld({ ...l, sprites: null, exit: { ...l.exit } }), D = w.debug, kinds = {}; for (const f of D.foes) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
  let oil = 0, water = 0; for (const p of l.pools) p.kind === 'oil' ? oil++ : water++; const slick = l.materials.map(m => m && m.slick), bounce = l.materials.map(m => m && m.bounce); let sl = 0, bo = 0; for (const m of l.cells) { if (slick[m]) sl++; if (bounce[m]) bo++; }
  const r = fight(seed, 20, .4, w, { inside: true }); if (!r.won) bad++;
  console.log(`seed ${seed}: H ${l.H}, foes ${JSON.stringify(kinds)}, pools oil ${oil} water ${water}, vents ${D.vents.length}, slime ${sl} cap ${bo} cells, friend ${l.friend && l.friend.kind}; boss ${r.won ? 'won' : 'LOST'} ${r.time.toFixed(0)} s, try ${r.tries}, ${r.lost} hearts ${JSON.stringify(r.states)}`);
}
process.exitCode = bad ? 1 : 0;
