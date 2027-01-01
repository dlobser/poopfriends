// node sketches/flushed/climb/dev/level-golden.mjs [wall] [sump] [boiler] [laundry] [drain] [bath] [maze ...] [--write] [--seeds=40]     NEXT=1: the side copy level.next.js
// A stage's name: its first layout (round 11 set those of stages 3 to 6 aside: they are made with tune.gen.classic, and must stay as they are). A layout's name (maze, towers, goo, bubbles): the new one of its stage.
// What generate() gives for the old stages (or only the ones that are named), seeds 1 to 40, and the playground, as hashes: everything that is
// data, and (from a stand-in for the baked kit) which picture goes where. The record is dev/level-golden.json: the wall's was written before round 7, the
// Sump's before round 8. A change meant for another stage must not change it. --write replaces the record of the stages it runs for: only when they are
// meant to change. Every stage runs in a process of its own. Of a seed that is not as it was it says whether its level comes from the list of known seeds (seeds.js) now: a new list changes those and no others.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fork } from 'node:child_process';
import { parse } from '../../../../claycraft/js/io/project.js';
import { itemPolygons, itemCanvasBounds, pointInPolys } from '../../../../claycraft/js/geom/path.js';
import { toLocal } from '../../../../claycraft/js/core/doc.js';
globalThis.ImageData ??= class { constructor(a, b, c) { if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } else { this.data = a; this.width = b; this.height = c; } } };
const { stageOf, STAGES: ALL } = await import('../stages.js'), { readKit, pieceOf, generate, playground } = await import(process.env.NEXT ? '../level.next.js' : '../level.js');

const args = process.argv.slice(2), seeds = +(args.find(a => a.startsWith('--seeds='))?.slice(8) || 40), file = new URL('./level-golden.json', import.meta.url), LAID = Object.fromEntries(ALL.filter(s => s.layout).map(s => [s.layout.kind, s.id])), STAGES = ['wall', 'sump', 'boiler', 'laundry', 'drain', 'bath', ...Object.keys(LAID)].filter((s, _, all) => !all.some(q => args.includes(q)) || args.includes(s));
let n = 1; const noise = (w, h, a = 255) => { const o = new Uint32Array(w * h), k = n++; for (let i = 0; i < o.length; i++) o[i] = (Math.imul(i + k, 2654435761) >>> 8 | a << 24) >>> 0; return o; }, img = (w, h) => { const i = new ImageData(w, h); new Uint32Array(i.data.buffer).set(noise(w, h)); return i; };
function standIn(id) { n = 1;   // the kit of a stage with noise for pictures
const { doc } = parse(readFileSync(new URL('../' + stageOf(id).kit, import.meta.url), 'utf8')), K = readKit(doc), items = K.of('pieces').flatMap(r => r.layer.items).filter(i => i.visible && i.type !== 'paint').map(i => ({ i, b: itemCanvasBounds(i), g: itemPolygons(i, .25) }));
const pieces = K.boxes.filter(b => b.kind !== 'wall' && b.kind !== 'far').map(b => { const own = items.filter(q => q.b.x1 > b.x0 && q.b.x0 < b.x1 && q.b.y1 > b.y0 && q.b.y0 < b.y1), p = pieceOf(b, (x, y) => own.some(q => pointInPolys(q.g, ...toLocal(q.i, b.x0 + x, b.y0 + y))) ? 1 : 0); for (const k of ['albedo', 'relief', 'mat']) p[k] = noise(p.w * 4, p.h * 4); return p; });
return { ...K, name: doc.name, pieces, farColor: [0, 0, 0], panels: Array.from({ length: 9 }, () => ({ h: 660, albedo: noise(1280, 660), relief: noise(1280, 660), mat: noise(1280, 660) })), far: [.2, .4, .65].map(parallax => ({ parallax, panels: Array.from({ length: 4 }, () => img(640, 330)) })), front: Array.from({ length: 12 }, (_, i) => ({ side: i & 1 ? 1 : -1, image: img(64, 64), parallax: 1.3 })) };
}

const NEWER = ['steam', 'pipes', 'valves', 'furnace', 'door', 'flues', 'rows'], LATER = ['lines', 'belts', 'chutes', 'ropes', 'blades', 'surges', 'flush', 'covers', 'lever', 'rows', 'perches', 'sea', 'treats'], DATA = ['W', 'H', 'name', 'seed', 'playground', 'materials', 'pools', 'streams', 'lamps', 'enemies', 'pickups', 'checkpoints', 'hints', 'food', 'spawn', 'spawns', 'exit', 'boss', 'arena', 'ambient', 'sun'];
const hashes = (l, id) => { const d = createHash('sha1').update(l.cells), info = { ...l.info, ms: 0 }; for (const k of l.stage.id === 'wall' ? DATA : [...DATA, 'friend', ...(l.stage.id === 'sump' ? [] : NEWER), ...(['wall', 'sump', 'boiler'].includes(id) ? [] : LATER)]) d.update(k + JSON.stringify(l[k] ?? null)); d.update(JSON.stringify(info));
  const p = createHash('sha1'); for (const s of [l.set, l.wall]) for (const k of ['albedo', 'relief', 'mat']) p.update(s[k].data); for (const f of l.far) p.update(f.image.data).update(`${f.parallax} ${f.scale}`); for (const f of l.front) p.update(f.image.data.subarray(0, 64)).update(`${f.x} ${f.y} ${f.parallax}`); return d.digest('hex').slice(0, 16) + ' ' + p.digest('hex').slice(0, 16); };
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, of = (rec, id) => id === 'wall' ? rec : rec[id] ||= {}; let bad = 0;      // the wall's hashes lie at the top of the record, as they always did
/** everything of one stage: { levels: seed -> hashes, playgrounds, listed: the seeds that took theirs from the list } */
function record(id) {
  const sid = LAID[id] || id, tune = LAID[id] ? null : { gen: { classic: true } }, kit = standIn(sid), stage = id === 'wall' ? null : stageOf(sid), now = { levels: {}, playgrounds: {} }, listed = [];
  for (let s = 1; s <= seeds; s++) { const l = generate(kit, { seed: s, stage, tune }); now.levels[s] = hashes(l, id); if (l.info.proven) listed.push(s); if (s <= 10 && !LAID[id]) now.playgrounds[s] = hashes(playground(kit, { seed: s, stage }), id); } return { now, listed };
}
if (process.send && args.includes('--child')) { process.send(record(STAGES[0]), () => process.exit()); await new Promise(() => {}); }
const done = await Promise.all(STAGES.map(id => new Promise((ok, no) => { const c = fork(new URL(import.meta.url), ['--child', id, '--seeds=' + seeds]); let got = null; c.on('message', m => { got = m; }); c.on('exit', () => got ? ok([id, got]) : no(new Error(id + ' gave nothing'))); })));
for (const [id, { now, listed }] of done) {
  const was = of(old, id); if (args.includes('--write')) { Object.assign(was, now); console.log(`${id}: written, ${seeds} levels`); continue; }
  let wrong = 0, n = 0, list = 0; for (const k of ['levels', 'playgrounds']) for (const s in now[k]) { n++; if (was[k]?.[s] !== now[k][s]) { wrong++; const q = k === 'levels' && listed.includes(+s), [a, b] = (was[k]?.[s] || '- -').split(' '), [c, d] = now[k][s].split(' '); if (q) list++; console.log(`  ${id} ${k} ${s}: ${a === c ? '' : 'the data differ '}${b === d ? '' : 'the pictures differ'}${q ? ' (from the list)' : ''}`); } }
  console.log(wrong ? `${id}: ${wrong} of ${n} are NOT as they were, ${list} of them from the list of known seeds` : `${id}: all ${n} exactly as they were`); bad += wrong;
}
if (args.includes('--write')) writeFileSync(file, JSON.stringify(old, null, 1)); process.exit(bad ? 1 : 0);
