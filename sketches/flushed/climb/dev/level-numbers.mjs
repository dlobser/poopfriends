// node sketches/flushed/climb/dev/level-numbers.mjs [seeds = 20] [stage ...]     The layouts in numbers: each stage as it was (classic) and as it is, the median over the seeds. NEXT=1: level.next.js
import { readFileSync } from 'node:fs';
import { parse } from '../../../../claycraft/js/io/project.js';
import { itemPolygons, itemCanvasBounds, pointInPolys } from '../../../../claycraft/js/geom/path.js';
import { toLocal } from '../../../../claycraft/js/core/doc.js';
import { STAGES } from '../stages.js';
import { numbers, line } from './level-shape-numbers.mjs';
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const { readKit, pieceOf, generate, climber } = await import(process.env.NEXT ? '../level.next.js' : '../level.js'), A = process.argv.slice(2), seeds = +(A.find(a => /^\d+$/.test(a)) || 20), only = A.filter(a => !/^\d+$/.test(a)), mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];
for (const stage of STAGES.filter(s => !only.length || only.includes(s.id))) {
  const { doc } = parse(readFileSync(new URL('../' + stage.kit, import.meta.url), 'utf8')), K = readKit(doc), items = K.of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint').map(i => ({ i, b: itemCanvasBounds(i), g: itemPolygons(i, .25) }));
  const kit = { ...K, name: doc.name, panels: [], far: [], front: [], pieces: K.boxes.filter(b => b.kind !== 'wall' && b.kind !== 'far').map(b => { const own = items.filter(q => q.b.x1 > b.x0 && q.b.x0 < b.x1 && q.b.y1 > b.y0 && q.b.y0 < b.y1); return pieceOf(b, (x, y) => own.some(q => pointInPolys(q.g, ...toLocal(q.i, b.x0 + x, b.y0 + y))) ? 1 : 0); }) };
  for (const classic of stage.layout ? [true, false] : [true]) { const l = [], ms = []; for (let seed = 1; seed <= seeds; seed++) { const t = performance.now(), v = generate(kit, { seed, stage, look: false, tune: classic ? { gen: { classic } } : null }); ms.push(performance.now() - t); l.push(numbers(v, 1200, climber)); } console.log(`${stage.n} ${stage.id}, ${stage.layout ? classic ? 'classic' : 'new: ' + stage.layout.kind : 'as always'}: ${line(Object.fromEntries(Object.keys(l[0]).map(k => [k, mid(l.map(q => q[k]))])))}; made in ${Math.round(mid(ms))} ms (slowest ${Math.round(Math.max(...ms))})`); }
}
