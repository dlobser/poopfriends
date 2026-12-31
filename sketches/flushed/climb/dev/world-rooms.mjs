// Boss fights in REAL generated rooms, by the scripted players of the boss tests: what world-laundry-real.mjs and world-drain-real.mjs share.
// SECS=900: when a fight is given up. CLASSIC=1: the layouts before round 11. WORLD=../world.next.js: a side copy. LEVEL=../level.next.js: another generator. ROOMS=<folder>: keeps the generated levels there and reads them again (before and after are then the very same rooms, whatever level.js does)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { parse } from '../../../../claycraft/js/io/project.js';
import { itemPolygons, itemCanvasBounds, pointInPolys } from '../../../../claycraft/js/geom/path.js';
import { toLocal } from '../../../../claycraft/js/core/doc.js';
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const ENV = process.env, { createWorld } = await import(ENV.WORLD || '../world.js'), { readKit, pieceOf, generate } = await import(ENV.LEVEL || '../level.js'), { stageOf } = await import('../stages.js');
const kits = new Map(), kitOf = (stage) => { if (!kits.has(stage.id)) {
  const { doc } = parse(readFileSync(new URL('../' + stage.kit, import.meta.url), 'utf8')), K = readKit(doc), items = K.of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint').map(i => ({ i, b: itemCanvasBounds(i), g: itemPolygons(i, .25) }));
  kits.set(stage.id, { ...K, name: doc.name, panels: [], far: [], front: [], pieces: K.boxes.filter(b => b.kind !== 'wall' && b.kind !== 'far').map(b => { const own = items.filter(q => q.b.x1 > b.x0 && q.b.x0 < b.x1 && q.b.y1 > b.y0 && q.b.y0 < b.y1); return pieceOf(b, (x, y) => own.some(q => pointInPolys(q.g, ...toLocal(q.i, b.x0 + x, b.y0 + y))) ? 1 : 0); }) }); } return kits.get(stage.id); };
/** the level of this stage and seed as the game makes it, as a world without pictures */
export function room(id, seed) {
  const stage = stageOf(id), file = ENV.ROOMS && `${ENV.ROOMS}/${id}-${seed}.bin`; let l;
  if (file && existsSync(file)) l = { ...deserialize(readFileSync(file)), stage }; else { l = generate(kitOf(stage), { seed, stage, tune: ENV.CLASSIC ? { gen: { classic: true } } : null, look: false }); if (file) writeFileSync(file, serialize(JSON.parse(JSON.stringify(l, (k, v) => k === 'stage' ? undefined : ArrayBuffer.isView(v) ? { $: v.constructor.name, a: [...v] } : v), (k, v) => v && v.$ ? new globalThis[v.$](v.a) : v))); }
  return createWorld({ ...l, stage, sprites: null, exit: { ...l.exit } });
}
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
/** fight(seed, world, seconds) for every seed of the command line (1,2,3 or 1-24), a line each and then all of them. LATE=16: a slower player */
export function rooms(id, fight, aim) {
  const seeds = (process.argv[2] || '1-24').split(',').flatMap(s => { const [a, b = a] = s.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, k) => a + k); }), secs = +(ENV.SECS || 900), l = [], by = {};
  for (const seed of seeds) { const r = fight(seed, room(id, seed), secs, +(ENV.LATE || 12)); l.push(r); for (const k in r.hurt) by[k] = (by[k] || 0) + r.hurt[k]; if (!ENV.BRIEF) console.log(`seed ${seed}: ${r.won ? 'won' : 'NOT WON, left at ' + r.left.toFixed(0)} ${r.time.toFixed(0)} s, ${r.lost} hearts, try ${r.tries}, ${JSON.stringify(r.hurt)} ${r.hp ? r.hp.join(' ') : 'openings at ' + r.marks.join(' ') + ' s'}`); }
  const won = l.filter(r => r.won).length, T = l.map(r => r.time), H = l.map(r => r.lost), t = mean(T), h = mean(H), pass = won >= l.length * 22 / 24 && t >= aim.t[0] && t <= aim.t[1] && h <= aim.h[1];
  console.log(`${pass ? 'on target' : 'OFF TARGET'}: ${won} of ${l.length} won, mean ${t.toFixed(0)} s (median ${mid(T).toFixed(0)}, ${Math.min(...T).toFixed(0)} to ${Math.max(...T).toFixed(0)}), hearts mean ${h.toFixed(1)} (median ${mid(H)}, worst ${Math.max(...H)}), tries ${mean(l.map(r => r.tries)).toFixed(1)}; per fight ${Object.entries(by).map(([k, v]) => k + ' ' + (v / l.length).toFixed(1)).join(', ')}`); process.exitCode = pass ? 0 : 1;
}
