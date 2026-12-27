// node sketches/flushed/climb/dev/level-golden.mjs [--write] [--seeds=40]     NEXT=1: the side copy level.next.js
// What generate() gives for the stage `wall`, seeds 1 to 40, and the playground, as hashes: everything that is data, and (from a stand-in for the baked
// kit) which picture goes where. The record is dev/level-golden.json, written before round 7. A change meant for another stage must not change it.
// --write replaces the record: only when the wall itself is meant to change.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parse } from '../../../../claycraft/js/io/project.js';
import { itemPolygons, itemCanvasBounds, pointInPolys } from '../../../../claycraft/js/geom/path.js';
import { toLocal } from '../../../../claycraft/js/core/doc.js';
globalThis.ImageData ??= class { constructor(a, b, c) { if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } else { this.data = a; this.width = b; this.height = c; } } };
const { readKit, pieceOf, generate, playground } = await import(process.env.NEXT ? '../level.next.js' : '../level.js');

const args = process.argv.slice(2), seeds = +(args.find(a => a.startsWith('--seeds='))?.slice(8) || 40), file = new URL('./level-golden.json', import.meta.url);
const { doc } = parse(readFileSync(new URL('../kit.claycraft', import.meta.url), 'utf8')), K = readKit(doc), items = K.of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint').map(i => ({ i, b: itemCanvasBounds(i), g: itemPolygons(i, .25) }));
let n = 1; const noise = (w, h, a = 255) => { const o = new Uint32Array(w * h), k = n++; for (let i = 0; i < o.length; i++) o[i] = (Math.imul(i + k, 2654435761) >>> 8 | a << 24) >>> 0; return o; }, img = (w, h) => { const i = new ImageData(w, h); new Uint32Array(i.data.buffer).set(noise(w, h)); return i; };
const pieces = K.boxes.filter(b => b.kind !== 'wall' && b.kind !== 'far').map(b => { const own = items.filter(q => q.b.x1 > b.x0 && q.b.x0 < b.x1 && q.b.y1 > b.y0 && q.b.y0 < b.y1), p = pieceOf(b, (x, y) => own.some(q => pointInPolys(q.g, ...toLocal(q.i, b.x0 + x, b.y0 + y))) ? 1 : 0); for (const k of ['albedo', 'relief', 'mat']) p[k] = noise(p.w * 4, p.h * 4); return p; });
const kit = { ...K, name: doc.name, pieces, farColor: [0, 0, 0], panels: Array.from({ length: 9 }, () => ({ h: 660, albedo: noise(1280, 660), relief: noise(1280, 660), mat: noise(1280, 660) })), far: [.2, .4, .65].map(parallax => ({ parallax, panels: Array.from({ length: 4 }, () => img(640, 330)) })), front: Array.from({ length: 12 }, (_, i) => ({ side: i & 1 ? 1 : -1, image: img(64, 64), parallax: 1.3 })) };

const DATA = ['W', 'H', 'name', 'seed', 'playground', 'materials', 'pools', 'streams', 'lamps', 'enemies', 'pickups', 'checkpoints', 'hints', 'food', 'spawn', 'spawns', 'exit', 'boss', 'arena', 'ambient', 'sun'];
const hashes = l => { const d = createHash('sha1').update(l.cells), info = { ...l.info, ms: 0 }; for (const k of DATA) d.update(k + JSON.stringify(l[k] ?? null)); d.update(JSON.stringify(info));
  const p = createHash('sha1'); for (const s of [l.set, l.wall]) for (const k of ['albedo', 'relief', 'mat']) p.update(s[k].data); for (const f of l.far) p.update(f.image.data).update(`${f.parallax} ${f.scale}`); for (const f of l.front) p.update(f.image.data.subarray(0, 64)).update(`${f.x} ${f.y} ${f.parallax}`); return d.digest('hex').slice(0, 16) + ' ' + p.digest('hex').slice(0, 16); };
const now = { levels: {}, playgrounds: {} }; for (let s = 1; s <= seeds; s++) { now.levels[s] = hashes(generate(kit, { seed: s })); if (s <= 10) now.playgrounds[s] = hashes(playground(kit, { seed: s })); }
if (args.includes('--write')) { writeFileSync(file, JSON.stringify(now, null, 1)); console.log(`written: ${seeds} levels, 10 playgrounds`); process.exit(); }
const was = JSON.parse(readFileSync(file, 'utf8')); let bad = 0, all = 0; for (const k of ['levels', 'playgrounds']) for (const s in now[k]) { all++; if (was[k][s] !== now[k][s]) { bad++; const [a, b] = was[k][s].split(' '), [c, d] = now[k][s].split(' '); console.log(`  ${k} ${s}: ${a === c ? '' : 'the data differ '}${b === d ? '' : 'the pictures differ'}`); } }
console.log(bad ? `${bad} of ${all} are NOT as they were` : `all ${all} exactly as they were`); process.exit(bad ? 1 : 0);
