// node dev/io-test.mjs     Tests of the pure parts of js/io.
import assert from 'node:assert/strict';
import { inflateSync, inflateRawSync, crc32 as zcrc } from 'node:zlib';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demoDoc } from '../js/core/demo.js';
import { createStore } from '../js/core/store.js';
import { createCommands } from '../js/core/commands.js';
import * as geom from '../js/geom/path.js';
import { newItem, newLayer, toCanvas, strokeItem, DEFAULT_TEXTURE } from '../js/core/doc.js';
import { packPaint, newPaintSet, growPaint, bakeBlobs } from '../js/core/particles.js';
import { TT, FIELD_THR, newField, writeTile, readTile, stampBlob, cloneField, fieldKey } from '../js/core/field.js';
import { pack, packNow, unpack, encodeTile, decodeTile, TILE_BYTES, MAX_TILES } from '../js/io/baked.js';
import { watch, restore, slot, delays } from '../js/io/autosave.js';
import { crc32, adler32, toBase64, fromBase64, zlibStored } from '../js/io/bytes.js';
import { pngRGBA, pngGrey8, pngGrey16 } from '../js/io/png.js';
import { zip } from '../js/io/zip.js';
import { serialize, parse, parseFile, toProjectBlob, decodeAssets, collect, packAll, rebuild } from '../js/io/project.js';
import { encodeRelief, encodeHeight, encodeSdf, alphaBounds, windowOf, bleed } from '../js/io/maps.js';
import { cellGrid, cellOwners, buildParticles } from '../js/io/grid.js';
import { packRects } from '../js/io/pack.js';
import { reliefMesh, toOBJ } from '../js/io/mesh.js';
import { FORMATS, resolveOptions } from '../js/io/formats.js';
import { fileName, read, itemBox } from '../js/io/read.js';

let n = 0, failed = 0;
async function test(name, fn) { try { const t = performance.now(); await fn(); console.log('ok   ' + name + ` (${Math.round(performance.now() - t)} ms)`); n++; } catch (e) { failed++; console.error('FAIL ' + name + '\n', e); } }
const bytes = async b => new Uint8Array(await b.arrayBuffer());
const text = b => b.text();

/** An independent PNG reader on node's zlib. */
async function decode(blob) {
  const b = Buffer.from(await blob.arrayBuffer()); assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  let o = 8, head, idat = [], end = false;
  while (o < b.length) { const len = b.readUInt32BE(o), name = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len); assert.equal(b.readUInt32BE(o + 8 + len), zcrc(b.subarray(o + 4, o + 8 + len)), 'crc ' + name); if (name === 'IHDR') head = d; if (name === 'IDAT') idat.push(d); if (name === 'IEND') end = true; o += 12 + len; }
  assert(end);
  const w = head.readUInt32BE(0), h = head.readUInt32BE(4), depth = head[8], type = head[9], bpp = (type === 6 ? 4 : 1) * depth / 8, stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), out = new Uint8Array(stride * h), used = new Set();
  assert.equal(raw.length, (stride + 1) * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)]; used.add(f); for (let x = 0; x < stride; x++) {
    const v = raw[y * (stride + 1) + 1 + x], a = x >= bpp ? out[y * stride + x - bpp] : 0, u = y ? out[(y - 1) * stride + x] : 0, c = y && x >= bpp ? out[(y - 1) * stride + x - bpp] : 0;
    const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); out[y * stride + x] = v + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
  } }
  return { w, h, depth, type, data: out, used };
}
const noise = (len, seed = 1) => { const a = new Uint8Array(len); let s = seed; for (let i = 0; i < len; i++) a[i] = (s = (s * 16807) % 2147483647) & 255; return a; };
const same = (a, b, m) => assert.equal(Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)), 0, m);

await test('crc32, adler32, base64', () => {
  const a = noise(100003); assert.equal(crc32(a), zcrc(a)); assert.equal(crc32(a.subarray(50), crc32(a.subarray(0, 50))), zcrc(a)); assert.equal(adler32(new TextEncoder().encode('Wikipedia')), 0x11e60398);
  for (const k of [0, 1, 2, 3, 24575, 24576, 24577, 100003]) { assert.equal(toBase64(a.subarray(0, k)), Buffer.from(a.subarray(0, k)).toString('base64')); same(fromBase64(toBase64(a.subarray(0, k))), a.slice(0, k)); }
});
await test('PNG RGBA: every byte survives, also under alpha 0', async () => {
  const filters = new Set();
  for (const [w, h, make] of [[1, 1, () => noise(4)], [37, 23, () => noise(37 * 23 * 4)], [900, 700, () => { const d = new Uint8Array(900 * 700 * 4); for (let i = 0; i < 900 * 700; i++) { const x = i % 900, y = i / 900 | 0; d.set([x * 3 + y, y * 2, Math.hypot(x - 400, y - 300), x < 450 ? 0 : (y & 255)], i * 4); } return d; }]]) {
    const data = make(), p = await decode(await pngRGBA({ width: w, height: h, data })); assert.deepEqual([p.w, p.h, p.depth, p.type], [w, h, 8, 6]); same(p.data, data); for (const f of p.used) filters.add(f);
    if (w === 900) assert(data.some((v, i) => i % 4 === 0 && v && !data[i + 3]), 'has colour under alpha 0');
  }
  assert(filters.size >= 3, 'several filters exercised');
});
await test('PNG grey 8 and 16 bit', async () => {
  const g = noise(61 * 40), p = await decode(await pngGrey8({ width: 61, height: 40, data: g })); assert.deepEqual([p.depth, p.type], [8, 0]); same(p.data, g);
  const d = new Uint16Array(300 * 200).map((_, i) => (i * 40503) & 65535), q = await decode(await pngGrey16({ width: 300, height: 200, data: d })); assert.deepEqual([q.w, q.h, q.depth, q.type], [300, 200, 16, 0]);
  for (let i = 0; i < d.length; i++) if ((q.data[i * 2] << 8 | q.data[i * 2 + 1]) !== d[i]) assert.fail('pixel ' + i);
});
await test('PNG without CompressionStream', async () => {
  const cs = globalThis.CompressionStream; globalThis.CompressionStream = undefined;
  try { const data = noise(200 * 150 * 4), p = await decode(await pngRGBA({ width: 200, height: 150, data })); same(p.data, data); const z = await zip([{ name: 'a.txt', blob: new Blob(['x'.repeat(500)]) }]); assert(z.size > 500); } finally { globalThis.CompressionStream = cs; }
  assert.equal(inflateSync(await zlibStored([new Uint8Array(0)])).length, 0); assert.equal(inflateSync(await zlibStored([new Uint8Array(65535)])).length, 65535);
});
await test('ZIP opens in Python with the same contents', async () => {
  const files = [{ name: 'picture.png', blob: new Blob([noise(5000)]) }, { name: 'meta é.json', blob: new Blob([JSON.stringify({ a: 'x'.repeat(9000) })]) }, { name: 'empty.bin', blob: new Blob([]) }];
  const z = await bytes(await zip(files)), dir = mkdtempSync(join(tmpdir(), 'clayio-')), at = join(dir, 'a.zip'); writeFileSync(at, z);
  try {
    const out = JSON.parse(execFileSync('python', ['-I', '-c', 'import zipfile,json,sys,hashlib\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint(json.dumps([[i.filename,i.file_size,i.compress_type,hashlib.sha1(z.read(i)).hexdigest()] for i in z.infolist()]))', at], { encoding: 'utf8' }));
    const { createHash } = await import('node:crypto');
    for (const [i, f] of files.entries()) { assert.equal(out[i][0], f.name); assert.equal(out[i][3], createHash('sha1').update(await bytes(f.blob)).digest('hex')); }
    assert.deepEqual(out.map(o => o[2]), [0, 8, 0]);
  } finally { rmSync(dir, { recursive: true }); }
});

const makeApp = () => {
  const store = createStore(), d = demoDoc(); store.load(d.doc, d.paint);
  const app = { store, geom, status() {} }; app.cmd = createCommands(app); return app;
};
await test('project round trip', async () => {
  const app = makeApp(), { store } = app, id = store.doc.layers[1].items[2].id;
  store.assets.set('a1', { id: 'a1', name: 'bg', dataURL: 'data:image/png;base64,AAAA' }); store.assets.set('a2', { id: 'a2', name: 'unused', dataURL: 'data:image/png;base64,BBBB' });
  store.update('bg', d => { d.canvas.bg.mode = 'image'; d.canvas.bg.image = 'a1'; }); store.paint.set('ghost', store.paint.get(id));
  const p = await parseFile(new Blob([serialize(store)]));
  assert.equal(JSON.stringify(p.doc), JSON.stringify(store.doc));   // as text: JSON turns -0 into 0
  assert.deepEqual([...p.paint.keys()], [id]); assert.deepEqual(packPaint(p.paint.get(id)), packPaint(store.paint.get(id))); assert.equal(p.paint.get(id).n, 400);
  assert.deepEqual(p.assets, [{ id: 'a1', name: 'bg', dataURL: 'data:image/png;base64,AAAA' }]);
});
await test('bad project files are refused with a message', async () => {
  const good = JSON.parse(serialize(makeApp().store)), id = Object.keys(good.paint)[0], edit = f => { const g = structuredClone(good); f(g); return JSON.stringify(g); };
  for (const t of ['', 'hello', '[]', '{}', 'null', JSON.stringify({ format: 'claycraft/1' }), edit(g => { g.format = 'claycraft-file/2'; }), edit(g => { g.doc = null; }), edit(g => { g.doc.layers = {}; }), edit(g => { g.doc.format = 'x'; }), edit(g => { g.doc.canvas.w = 1e9; }),
    edit(g => { g.paint[id].n = 1e12; }), edit(g => { g.paint[id].n = 401; }), edit(g => { g.paint[id].f32 = '!!'; }), edit(g => { g.paint = 5; })]) assert.throws(() => parse(t), e => /project|paint/.test(e.message) && !(e instanceof TypeError), t.slice(0, 60));
  const g = structuredClone(good), f = new Float32Array(fromBase64(g.paint[id].f32).slice().buffer); f[3] = NaN; g.paint[id].f32 = toBase64(f); assert.equal(parse(JSON.stringify(g)).paint.get(id).n, 399, 'a broken particle is dropped');
  const h = parse(edit(g => { g.doc.canvas.bg.image = 'q'; g.assets = { q: { name: 'x', dataURL: 'https://example.com/x.png' } }; })); assert.equal(h.assets.length, 0, 'never fetches an address'); assert.equal(h.lost, 1);
});

// ---- round 4: textures, strokes, edges, palette ----
const url = (k, len = 40) => 'data:image/png;base64,' + toBase64(noise(len, k + 1));
/** The demo with everything new in it. ids: the shape with the stroke, its material and the stroke's, the pictures. */
const richApp = () => {
  const app = makeApp(), { store } = app, it = store.doc.layers[0].items.find(i => i.type === 'outline' && i.op !== 'subtract'), tube = store.doc.layers.flatMap(l => l.items).find(i => i.type === 'tube'), [m, other] = [it.material, store.doc.materials.find(x => x.id !== it.material).id];
  for (const [i, k] of ['tc', 'tn', 'th', 'bg', 'unused'].entries()) store.assets.set(k, { id: k, name: k + ' pic.png', dataURL: url(i), w: 64, h: 32 });
  store.update('rich', d => {
    d.palette = ['#112233', '#abcdef']; d.canvas.bg.image = 'bg'; d.materials.find(x => x.id === m).texture = { ...DEFAULT_TEXTURE, color: 'tc', normal: 'tn', height: 'th', size: 300, rot: 15, amount: 0.7, tint: true, bump: 2, flip: true };
    for (const i of d.layers.flatMap(l => l.items)) { if (i.id === it.id) { i.stroke = { width: 12, material: other, color: '#010203', height: 9, below: false }; i.edge = { kind: 'noise', freq: 3, amp: 5, mirror: false, seed: 42 }; } if (tube && i.id === tube.id) i.edge = { kind: 'sine', freq: 1, amp: 6, mirror: true, seed: 0 }; }
  });
  return { app, store, it: it.id, m, other };
};
const sameProject = (p, store) => { assert.equal(JSON.stringify(p.doc), JSON.stringify(store.doc)); assert.deepEqual(p.assets.map(a => [a.id, a.name, a.dataURL]).sort(), ['bg', 'tc', 'th', 'tn'].map(k => [k, k + ' pic.png', store.assets.get(k).dataURL])); assert.equal(p.lost, 0); };
await test('textures, strokes, edges, palette: project round trip', async () => {
  const { store, it } = richApp(); sameProject(await parseFile(await toProjectBlob(store)), store); sameProject(parse(serialize(store)), store);
  const d = parse(serialize(store)).doc, i = d.layers.flatMap(l => l.items).find(i => i.id === it); assert.equal(i.stroke.color, '#010203'); assert.equal(i.edge.seed, 42); assert.deepEqual(d.palette, ['#112233', '#abcdef']); assert.equal(d.materials.filter(m => m.texture).length, 1);
});
await test('a texture picture that is missing or damaged', async () => {
  const { store, m } = richApp(), raw = JSON.parse(serialize(store)); delete raw.assets.tn; raw.assets.th.dataURL = 'https://example.com/x.png'; const p = await parseFile(new Blob([JSON.stringify(raw)])); assert.equal(p.lost, 2); assert.equal(p.assets.length, 2); assert.equal(p.doc.materials.find(x => x.id === m).texture.normal, 'tn');
  const cb = globalThis.createImageBitmap, warn = console.warn; console.warn = () => {}; let k = 0; globalThis.createImageBitmap = async () => { if (!k++) throw new Error('damaged'); return { width: 8, height: 4 }; };
  try { const { map, failed } = await decodeAssets(p.assets); assert.equal(failed, 1); assert.equal(map.size, 1); const s = createStore(); s.load(p.doc, p.paint, map); assert.equal(Object.keys(collect(s).assets).length, 1); } finally { globalThis.createImageBitmap = cb; console.warn = warn; }
});
await test('a project from before opens as before', async () => {
  const { store } = makeApp(), raw = JSON.parse(serialize(store)); delete raw.doc.palette; for (const m of raw.doc.materials) delete m.texture; for (const i of raw.doc.layers.flatMap(l => l.items)) { delete i.stroke; delete i.edge; }
  const p = parse(JSON.stringify(raw)); assert.equal(JSON.stringify(p.doc), JSON.stringify(store.doc)); assert(p.doc.materials.every(m => m.texture === null)); assert(p.doc.layers.flatMap(l => l.items).every(i => i.type !== 'outline' || i.stroke === null)); assert.equal(p.lost, 0);
});
await test('too many big pictures for one file are refused with a sentence', () => {
  const { store } = richApp(), big = 'data:image/png;base64,' + 'A'.repeat(250e6); store.assets.get('tc').dataURL = big; store.assets.get('tn').dataURL = big; assert.throws(() => serialize(store), /pictures in this project are too big for one project file \(500 MB, the limit is 480\)/);
});
/** Just enough of IndexedDB for autosave. room: how many characters of pictures fit. */
function fakeIDB(room = Infinity) {
  const dbs = new Map(), log = [], later = f => setImmediate(f);
  return { dbs, log, set room(v) { room = v; }, open(name) {
    const q = {}; later(() => {
      const fresh = !dbs.has(name); if (fresh) dbs.set(name, new Map()); q.result = { close() {}, createObjectStore() {}, transaction() {
        const base = dbs.get(name), work = new Map(base), t = { error: null }; let open = 0, dead = false;
        const fail = e => { if (!dead) { dead = true; t.error = e; later(() => t.onabort && t.onabort()); } }, end = () => { if (!open && !dead) { dead = true; dbs.set(name, work); t.oncomplete && t.oncomplete(); } };
        const ask = f => { const r = {}; open++; later(() => { if (dead) return; r.result = f(); r.onsuccess && r.onsuccess(); open--; later(end); }); return r; };
        const s = { get: k => ask(() => structuredClone(work.get(k))), getAllKeys: () => ask(() => [...work.keys()]), delete: k => ask(() => { log.push('-' + k); work.delete(k); }), put: (v, k) => { v = structuredClone(v); return ask(() => { log.push('+' + k); work.set(k, v); let n = 0; for (const x of work.values()) n += (x.dataURL || '').length; if (n > room) fail(new Error('QuotaExceededError')); }); } };
        t.objectStore = () => s; return t;
      } }; if (fresh && q.onupgradeneeded) q.onupgradeneeded(); q.onsuccess();
    }); return q;
  } };
}
const withStorage = async (room, fn) => {
  const was = {}, keep = { indexedDB: fakeIDB(room), localStorage: { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); }, removeItem(k) { this.m.delete(k); } }, on: {}, createImageBitmap: async () => ({ width: 64, height: 32 }) }, warn = console.warn; console.warn = () => {};
  keep.document = { visibilityState: 'visible', addEventListener() {} }; keep.addEventListener = (k, f) => { keep.on[k] = f; }; for (const k of ['indexedDB', 'localStorage', 'createImageBitmap', 'document', 'addEventListener']) { was[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: keep[k], configurable: true, writable: true }); }
  try { await fn(keep.indexedDB, keep); } finally { console.warn = warn; for (const k in was) if (was[k]) Object.defineProperty(globalThis, k, was[k]); else delete globalThis[k]; }
};
const fresh = () => ({ store: createStore(), said: [], status(t) { this.said.push(t); } });
const sameStore = (a, b) => { assert.equal(JSON.stringify(a.doc), JSON.stringify(b.doc)); assert.deepEqual([...a.assets.values()].map(x => [x.id, x.name, x.dataURL]).sort(), [...b.assets.values()].filter(x => x.id !== 'unused').map(x => [x.id, x.name, x.dataURL]).sort()); };
await test('autosave: everything comes back, and a picture is written once', () => withStorage(Infinity, async idb => {
  const { app, store } = richApp(), box = slot('t'), w = watch(app, null, box); await w.save(); assert.deepEqual(idb.log.sort(), ['+current', '+picture:bg', '+picture:tc', '+picture:th', '+picture:tn']); idb.log.length = 0;
  store.update('x', d => { d.palette.push('#ffffff'); }); await w.save(); assert.deepEqual(idb.log, ['+current'], 'the pictures are not written again');
  const b = fresh(), box2 = slot('t'); assert.deepEqual(await restore(b, 4000, box2), { lost: 0, damaged: 0 }); sameStore(b.store, store); idb.log.length = 0; const w2 = watch(b, null, box2); await w2.save(); assert.deepEqual(idb.log, ['+current'], 'nor after opening');
  store.update('no texture', d => { for (const m of d.materials) m.texture = null; }); idb.log.length = 0; await w.save(); assert.deepEqual(idb.log.sort(), ['+current', '-picture:tc', '-picture:th', '-picture:tn']); store.undo(); await w.save(); assert.deepEqual([...idb.dbs.get('t').keys()].sort(), ['current', 'picture:bg', 'picture:tc', 'picture:th', 'picture:tn'], 'undo brings them back');
  idb.dbs.get('t').delete('picture:tn'); assert.deepEqual(await restore(fresh(), 4000, slot('t')), { lost: 1, damaged: 0 }); assert.equal(await restore(fresh(), 4000, slot('nothing')), false);
}));
await test('autosave: a save from before, with the pictures inside', () => withStorage(Infinity, async idb => {
  const { store } = richApp(); idb.dbs.set('old', new Map([['current', structuredClone({ time: 5, ...await packAll(collect(store)) })]])); const b = fresh(); assert.deepEqual(await restore(b, 4000, slot('old')), { lost: 0, damaged: 0 }); sameStore(b.store, store);
}));
await test('autosave: no room for the pictures keeps the rest and says so once', () => withStorage(50, async idb => {
  const { app, store } = richApp(), said = []; app.status = (t, k) => said.push([t, k]); const w = watch(app, null, slot('t')); await w.save(); await w.save(); assert.deepEqual(said, [['Autosave has no room for 4 pictures of this project; everything else is kept. Save the project to a file.', 'warn']]);
  const b = fresh(); assert.deepEqual(await restore(b, 4000, slot('t')), { lost: 4, damaged: 0 }); assert.equal(JSON.stringify(b.store.doc), JSON.stringify(store.doc)); assert.equal(b.store.paint.size, store.paint.size);
}));
await test('autosave: a picture added just before the page goes', () => withStorage(Infinity, async (idb, env) => {
  const { app, store } = richApp(), w = watch(app, null, slot('t')); await w.save(); await new Promise(setImmediate); store.assets.set('late', { id: 'late', name: 'late', dataURL: url(9), w: 1, h: 1 }); store.update('late', d => { d.reference.image = 'late'; });
  const before = new Map(idb.dbs.get('t')); env.on.pagehide(); const note = JSON.parse(env.localStorage.getItem('t.tail')); assert.deepEqual(Object.keys(note.assets), ['late']); await new Promise(ok => setTimeout(ok, 30)); assert(idb.dbs.get('t').has('picture:late'), 'the last-moment save'); const a = fresh(); await restore(a, 4000, slot('t')); assert(a.store.assets.has('late'));
  idb.dbs.set('t', before); const b = fresh(); assert.deepEqual(await restore(b, 4000, slot('t')), { lost: 0, damaged: 0 }, 'the note alone will do'); assert.equal(b.store.assets.get('late').dataURL, url(9)); assert.equal(b.store.assets.size, 5); await w.save();
}));
await test('big textures: time and size', () => withStorage(Infinity, async () => {
  const { store } = richApp(), big = url(3, 45e6); store.assets.get('tc').dataURL = big; let t = performance.now(); const text = serialize(store), save = performance.now() - t; t = performance.now(); const p = parse(text), open = performance.now() - t; assert.equal(p.assets.find(a => a.id === 'tc').dataURL.length, big.length);
  console.log(`     a picture of 45 MB (${(big.length / 1e6).toFixed(0)} MB as text): project ${(text.length / 1e6).toFixed(0)} MB, written in ${save.toFixed(0)} ms, read in ${open.toFixed(0)} ms (without decoding)`);
}));

// ---- baked paint ----
/** Strokes of many sizes and colours (one of them nearly black, one a deep pool), around the local origin. */
function paintedSet(strokes = 40, per = 200, w = 1200, h = 700) {
  const s = growPaint(newPaintSet(), strokes * per); let q = 9; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < strokes; k++) {
    let x = (R() - 0.5) * w, y = (R() - 0.5) * h, a = R() * 6.3; const c = k ? [R() * 255, R() * 255, R() * 90] : [2, 1, 1], size = 4 + R() * 12, pool = k === 1;
    for (let i = 0; i < per; i++) { a += (R() - 0.5) * 0.4; if (!pool) { x += Math.cos(a) * 2.5; y += Math.sin(a) * 2.5; } const j = s.n++; s.x[j] = x + (R() - 0.5) * size; s.y[j] = y + (R() - 0.5) * size; s.r[j] = pool ? 30 : size * (0.3 + R() * 0.7); ['cr', 'cg', 'cb'].forEach((n, m) => { s[n][j] = Math.max(0, Math.min(255, c[m] + (k ? R() - 0.5 : 0) * 30)); }); }
  }
  return s;
}
const top = f => { const m = [0, 0, 0, 0, 0, 0]; for (const t of f.tiles.values()) for (let i = 0; i < TT; i++) { for (let k = 0; k < 4; k++) m[k] = Math.max(m[k], t.c[i * 4 + k]); m[4] = Math.max(m[4], t.w[i * 2]); m[5] = Math.max(m[5], t.w[i * 2 + 1]); } return m; };
function sameField(a, b, m = '') {
  assert.equal(b.res, a.res); assert.deepEqual([...b.tiles.keys()].sort((x, y) => x - y), [...a.tiles.keys()].sort((x, y) => x - y)); const max = top(a); let edge = 0;
  for (const [key, t] of a.tiles) { const u = b.tiles.get(key); for (let i = 0; i < TT; i++) { for (let k = 0; k < 6; k++) { const v = k < 4 ? t.c[i * 4 + k] : t.w[i * 2 + k - 4], g = k < 4 ? u.c[i * 4 + k] : u.w[i * 2 + k - 4]; if (!(Math.abs(v - g) <= max[k] / 2000)) assert.fail(`${m} channel ${k}: ${v} -> ${g}, max ${max[k]}`); } const W = t.w[i * 2]; if (Math.abs(W - FIELD_THR) < 0.05) edge = Math.max(edge, Math.abs(W - u.w[i * 2])); } }
  assert(edge <= 0.002, 'edge ' + edge); return { max, edge };
}
const withoutStreams = async fn => { const c = globalThis.CompressionStream, d = globalThis.DecompressionStream; globalThis.CompressionStream = globalThis.DecompressionStream = undefined; try { return await fn(); } finally { globalThis.CompressionStream = c; globalThis.DecompressionStream = d; } };
/** The demo, with its paint half baked, plus an item that is only baked paint. */
const bakedApp = () => {
  const app = makeApp(), { store } = app, live = store.doc.layers[1].items[2].id; let only;
  const s = store.paint.get(live), big = paintedSet(); bakeBlobs(big); s.baked = big.baked;
  store.update('add', d => { const it = newItem('paint', { x: 300, y: 200, rot: 30, scale: 1.5, material: d.materials[2].id }); only = it.id; d.layers[0].items.push(it); });
  const o = newPaintSet(); o.n = 0; o.baked = newField(4); for (let i = 0; i < 50; i++) stampBlob(o.baked, i * 2 - 50, 0, 6, 200, 100, 50); store.paint.set(only, o); return { app, store, live, only };
};
await test('baked paint: project round trip', async () => {
  const { store, live, only } = bakedApp(), a = store.paint.get(live).baked, b = store.paint.get(only).baked; assert(a.tiles.size > 300, a.tiles.size + ' tiles'); assert([...a.tiles.keys()].some(k => k < fieldKey(0, -32768)), 'negative tiles');
  const blob = await toProjectBlob(store), p = await parseFile(blob); assert.equal(p.damaged, 0); assert.deepEqual([...p.paint.keys()].sort(), [live, only].sort());
  assert.equal(p.paint.get(live).n, 400); assert.equal(p.paint.get(only).n, 0); assert.deepEqual(packPaint(p.paint.get(live)), packPaint(store.paint.get(live)));
  const e = sameField(a, p.paint.get(live).baked, 'deflate'); sameField(b, p.paint.get(only).baked);
  console.log(`     ${a.tiles.size} tiles at ${a.res} texels a pixel, largest W ${e.max[4].toFixed(1)}, M ${e.max[5].toFixed(0)}; worst error of W at the edge ${e.edge.toExponential(1)}`);
  // the synchronous text, and a platform that cannot compress
  sameField(a, (await parseFile(new Blob([serialize(store)]))).paint.get(live).baked, 'plain'); sameField(a, parse(serialize(store)).paint.get(live).baked, 'plain, at once');
  await withoutStreams(async () => { const q = await parseFile(await toProjectBlob(store)); sameField(a, q.paint.get(live).baked, 'no streams'); await assert.rejects(parseFile(blob), /too old/); });
  // what main.js does for ?open=
  const m = parse(await blob.text()), d = await decodeAssets(m.assets); assert.equal(d.map.size, 0); sameField(a, m.paint.get(live).baked, 'parse + decodeAssets');
  // opening and saving again changes nothing
  const again = createStore(); again.load(p.doc, p.paint); assert(await (await toProjectBlob(again)).text() === await blob.text(), 'the same file again');
});
await test('baked paint: size and time', async () => {
  const s = paintedSet(150, 400, 1600, 900); bakeBlobs(s); const f = s.baked, all = [...f.tiles]; f.tiles = new Map(all.slice(0, 1000)); const N = f.tiles.size; assert.equal(N, 1000);
  let worst = 0, last = performance.now(), on = true; const beat = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; if (on) setImmediate(beat); }; setImmediate(beat);
  let t = performance.now(); const z = await pack(cloneField(f), 5), cold = performance.now() - t; on = false;
  t = performance.now(); await pack(cloneField(f), 5); const warm = performance.now() - t; stampBlob(f, 0, 0, 20, 1, 2, 3); t = performance.now(); await pack(cloneField(f), 5); const few = performance.now() - t;
  t = performance.now(); const raw = packNow(f), now = performance.now() - t; t = performance.now(); const u = unpack(z); await u.finish(); const open = performance.now() - t; assert.equal(u.field.tiles.size, N);
  console.log(`     bytes a tile: ${TT * 24} in memory, ${raw.data.length / N} packed, ${Math.round(z.data.length / N)} deflated, ${Math.round(z.data.length / N * 4 / 3)} in the file (base64)`);
  console.log(`     ${N} tiles: pack ${cold.toFixed(0)} ms, longest hold ${worst.toFixed(1)} ms; again unchanged ${warm.toFixed(1)} ms; after one blob ${few.toFixed(1)} ms; packed at once, not deflated ${now.toFixed(0)} ms; open ${open.toFixed(0)} ms`);
  assert(z.data.length < raw.data.length / 2);
});
await test('baked paint: extreme values', () => {
  const f = newField(1), t = writeTile(f, -1, 0), g = newField(1), u = writeTile(g, 0, 0); t.w.set([1e6, 3e7, 0.3714, 5, 1e-5, 1e-9, 0, 0]); t.c.set([1, 0.0001, 1.0000001, 0.004]); decodeTile(encodeTile(t), u);
  for (let i = 0; i < 6; i++) assert(Math.abs(u.w[i] - t.w[i]) <= Math.max(t.w[i] / 2000, 0.001), i + ': ' + t.w[i] + ' -> ' + u.w[i]); for (let i = 0; i < 4; i++) assert(Math.abs(u.c[i] - t.c[i]) <= t.c[i] / 2000); assert(u.c[2] <= 1);
  t.w[0] = NaN; t.w[1] = Infinity; t.c[0] = -1; decodeTile(encodeTile(t), u); assert.deepEqual([u.w[0], u.w[1], u.c[0]], [0, 0, 0]);
  const x = noise(TILE_BYTES); decodeTile(x, u); assert(u.c.every(v => v >= 0 && v <= 1)); assert(u.w.every(v => v >= 0 && isFinite(v)), 'noise gives finite values');
});
await test('baked paint: old files, and damaged fields', async () => {
  const old = parse(serialize(makeApp().store)); assert.equal([...old.paint.values()][0].baked, null);
  const { store, live } = bakedApp(); store.paint.get(live).baked.tiles = new Map([...store.paint.get(live).baked.tiles].slice(0, 20));
  const flat = JSON.parse(serialize(store)), small = JSON.parse(await (await toProjectBlob(store)).text()), edit = (g, f) => { g = structuredClone(g); f(g.paint[live].baked, g); return new Blob([JSON.stringify(g)]); };
  for (const g of [flat, small]) for (const f of [b => { b.res = 3; }, b => { b.res = null; }, b => { b.res = 1e9; }, b => { b.n = 19; }, b => { b.n = -1; }, b => { b.n = 1e12; }, b => { b.n = MAX_TILES + 1; }, b => { b.keys.pop(); }, b => { b.keys[0] = 1e6; }, b => { b.keys[0] = 'x'; }, b => { b.keys = null; }, b => { b.enc = 'x'; }, b => { delete b.v; }, b => { b.data = b.data.slice(0, 400); }, b => { b.data = '!!'; }, b => { b.data = null; }, (b, g) => { g.paint[live].baked = 5; }, (b, g) => { g.paint[live].baked = []; }])
    await assert.rejects(parseFile(edit(g, f)), e => /^The baked paint in the project file is (damaged|cut short)\.$/.test(e.message), f.toString());
  await assert.rejects(parseFile(edit(small, b => { b.v = 2; })), /newer version/); await assert.rejects(parseFile(edit(small, b => { b.sizes[0]++; })), /cut short/); await assert.rejects(parseFile(edit(small, b => { b.sizes = null; })), /damaged/);
  // a tile that went bad is left out, the rest opens
  const warn = console.warn; console.warn = () => {};
  try {
    const p = await parseFile(edit(small, b => { const d = fromBase64(b.data); d[b.sizes[0] + 200] ^= 255; b.data = toBase64(d); })); assert.equal(p.damaged, 1); assert.equal(p.paint.get(live).baked.tiles.size, 19);
    const { deflateSync } = await import('node:zlib'), z = deflateSync(Buffer.alloc(3e7)); const q = await parseFile(edit(small, b => { const d = fromBase64(b.data), s = b.sizes[0]; b.data = toBase64(Buffer.concat([z, d.subarray(s)])); b.sizes[0] = z.length; })); assert.equal(q.damaged, 1, 'a tile that swells is stopped');
  } finally { console.warn = warn; }
  const empty = await parseFile(edit(small, b => { b.n = 0; b.keys = []; b.sizes = []; b.data = ''; })); assert.equal(empty.paint.get(live).baked, null);
});
await test('autosave: a snapshot, off the main path, only what changed', async () => {
  const { app, store, live, only } = bakedApp(), before = store.paint.get(live).baked, n0 = before.tiles.size, saved = []; let hold = null;
  const doc = globalThis.document; globalThis.document = { visibilityState: 'visible', addEventListener() {} };
  try {
    const w = watch(app, async r => { saved.push(structuredClone(r)); if (hold) await hold; }), keep = cloneField(before), going = w.save(); await new Promise(setImmediate);
    stampBlob(store.paint.get(live).baked, 5000, 5000, 9, 255, 0, 0); stampBlob(store.paint.get(live).baked, 0, 0, 90, 255, 0, 0); store.paint.get(live).n = 7; await going;   // painting goes on while it saves
    assert.equal(saved.length, 1); const p = rebuild(saved[0]); await decodeAssets(p.assets); assert.equal(p.paint.get(live).baked.tiles.size, n0); assert.equal(p.paint.get(live).n, 400); sameField(keep, p.paint.get(live).baked, 'snapshot'); assert.equal(p.paint.get(only).n, 0); assert(p.paint.get(only).baked);
    await w.save(); const q = rebuild(saved[1]); await decodeAssets(q.assets); assert(readTile(q.paint.get(live).baked, 10000 >> 6, 10000 >> 6) || q.paint.get(live).baked.res !== 2); assert(q.paint.get(live).baked.tiles.size > n0);
  } finally { globalThis.document = doc; }
  assert(delays(0).wait === 600 && delays(0).max === 10000 && delays(1000).wait > 4000 && delays(1e9).max === 60000);
});
await test('baked paint: particles, owners, item box', () => {
  const app = makeApp(), doc = structuredClone(app.store.doc), it = newItem('paint', { x: 100, y: 60, scale: 2, rot: 90, material: doc.materials[2].id }), under = newItem('outline', { material: doc.materials[1].id, paths: [{ closed: true, nodes: [[0, 0], [200, 0], [200, 120], [0, 120]].map(([x, y]) => ({ x, y, c: 1 })) }] });
  doc.layers = [newLayer('A', { items: [under] }), newLayer('B', { items: [it] })]; const set = growPaint(newPaintSet(), 60); for (let i = 0; i < 60; i++) { const j = set.n++; set.x[j] = (i % 12) * 2 - 11; set.y[j] = Math.floor(i / 12) * 2 - 4; set.r[j] = 1.5; set.cr[j] = 200; set.cg[j] = 100; set.cb[j] = 40; }
  const live = structuredClone(set); bakeBlobs(set); assert.equal(set.n, 0); set.n = 1; set.x[0] = 3; set.y[0] = 1; set.r[0] = 2; set.cr[0] = 9; set.cg[0] = 8; set.cb[0] = 7;
  const grid = { gw: 50, gh: 30, solid: new Uint8Array(1500).fill(1) }, own = p => cellOwners(doc, doc.layers, new Map([[it.id, p]]), i => geom.itemPolygons(i), grid, 4), o = own(set), was = own(live), p = buildParticles(doc, doc.layers, new Map([[it.id, set]]), { grid, owners: o, cell: 4, color: () => [0, 0, 0] });
  assert.equal(p.grid, 1500); assert.equal(p.paint, p.baked + 1); assert(p.baked > 60 && p.baked < 85, p.baked + ' baked');   // about 50 x 22 px of paint in 4 px cells
  assert.equal(p.data.length, p.count * 5); const seen = new Set();
  for (let i = 1500; i < 1500 + p.baked; i++) { const [x, y, r, m, l] = p.data.subarray(i * 5, i * 5 + 5); assert(x > 100 - 14 && x < 100 + 14 && y > 60 - 28 && y < 60 + 28, x + ',' + y); assert(r >= 2 && r <= 4); assert(Math.abs(r - 3) < 0.05, 'the size of the blobs'); assert.deepEqual([m, l], [2, 1]); assert([200, 100, 40, 1].every((v, k) => Math.abs(p.colors[i * 4 + k] - v) <= 1)); seen.add(Math.round(x * 8) + ' ' + Math.round(y * 8)); }
  assert.equal(seen.size, p.baked, 'no place twice'); const e = p.count - 1, at = toCanvas(it, 3, 1); assert.deepEqual([...p.data.subarray(e * 5)], [at[0], at[1], 4, 2, 1]); assert.deepEqual([...p.colors.subarray(e * 4)], [9, 8, 7, 1]);
  let mine = 0, off = 0; for (let g = 0; g < 1500; g++) { mine += o.layer[g] === 1; off += o.layer[g] !== was.layer[g]; } assert(mine > 40, mine + ' cells'); assert(off <= mine * 0.35, `${off} of ${mine} cells differ from the live blobs`); assert.equal(o.layer[15 * 50 + 25], 1); assert.equal(o.material[15 * 50 + 25], 2); assert.equal(o.layer[0], 0);
  app.store.paint.set(it.id, { n: 0, baked: set.baked }); const b = itemBox(app, it); assert(b && b.x < 88 && b.x + b.w > 112 && b.y < 35 && b.y + b.h > 85);
});
await test('relief, height and sdf encodings', async () => {
  const enc = (x, y, z) => [x, y, z].map(v => Math.round((v * 0.5 + 0.5) * 255));
  const normal = { width: 4, height: 1, data: new Uint8ClampedArray([...enc(0, 0, 1), 255, ...enc(0.6, -0.8, 0), 255, ...enc(-1, 0, 0), 128, 9, 9, 9, 0]) }, cover = { width: 4, height: 1, data: new Uint8ClampedArray([1, 1, 1, 255, 1, 1, 1, 255, 1, 1, 1, 128, 0, 0, 0, 0]) };
  const r = await encodeRelief(normal, new Float32Array([20, 40, 99, 7]), cover, 40);
  assert.deepEqual([...r.data], [128, 128, 255, 128, 204, 25, 128, 255, 0, 128, 128, 255, 128, 128, 255, 0]);
  const h = encodeHeight(new Float32Array([0, 12.5, 49.2, -3]), 4, 1); assert.equal(h.range, 50); assert.deepEqual([...h.data], [0, 16384, 64486, 0]); assert.equal(encodeHeight(new Float32Array(1), 1, 1).range, 1);
  const s = encodeSdf(new Float32Array([0, -32, 32, -64, 64, 16]), 6, 1, 32); assert.deepEqual([...s.data], [128, 255, 1, 255, 1, 65]);
});
await test('bounds, window, bleed', async () => {
  const w = 9, h = 7, d = new Uint8ClampedArray(w * h * 4); for (const [x, y] of [[3, 2], [5, 4]]) d.set([200, 100, 50, 255], (y * w + x) * 4);
  assert.deepEqual(alphaBounds({ width: w, height: h, data: d }), { x: 3, y: 2, w: 3, h: 3 }); assert.equal(alphaBounds({ width: 1, height: 1, data: new Uint8Array(4) }), null);
  const a = Float32Array.from({ length: 12 }, (_, i) => i); assert.deepEqual([...windowOf(a, 4, 3, 1, 2, 1, 3, 3, 64)], [6, 7, 64, 10, 11, 64, 64, 64, 64]); assert.deepEqual([...windowOf(a, 4, 3, 1, -1, -1, 2, 2)], [0, 0, 0, 0]);
  const b = await bleed({ width: w, height: h, data: d }, 2), at = (x, y) => [...b.data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)]; assert.deepEqual(at(2, 2), [200, 100, 50, 0]); assert.deepEqual(at(1, 2), [200, 100, 50, 0]); assert.deepEqual(at(0, 2), [0, 0, 0, 0]); assert.deepEqual(at(3, 2), [200, 100, 50, 255]); assert.equal(d[(2 * w + 2) * 4], 0, 'source untouched');
});
await test('solid grid from a synthetic cover', () => {
  const W = 18, H = 8;
  for (const scale of [0.5, 1, 2]) {   // left 8 px fully covered, column 8..11 half covered, a 2 px sliver at 16
    const w = W * scale, h = H * scale, c = new Uint8ClampedArray(w * h * 4), z = new Float32Array(w * h), s = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x / scale, i = y * w + x; c[i * 4 + 3] = X < 10 || X >= 16 ? 255 : 0; z[i] = c[i * 4 + 3] ? 10 : 0; s[i] = X < 10 ? -3 : 5; }
    const g = cellGrid({ cover: { width: w, height: h, data: c }, height: z, sdf: s }, scale, 4, W, H); assert.deepEqual([g.gw, g.gh], [5, 2]); assert.deepEqual([...g.solid], [1, 1, 1, 0, 1, 1, 1, 1, 0, 1]); assert.deepEqual([...g.height].slice(0, 5), [10, 10, 10, 0, 10]); assert.deepEqual([...g.sdf].slice(0, 5), [-3, -3, 1, 5, 5]);
  }
});
await test('owners and particles', () => {
  const app = makeApp(), rect = (x, y, w, h, o) => newItem('outline', { x, y, paths: [{ closed: true, nodes: [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => ({ x, y, c: 1 })) }], ...o });
  const doc = structuredClone(app.store.doc), [m0, m1, m2] = doc.materials.map(m => m.id), S = height => ({ height, fuse: 0 });
  const paintItem = newItem('paint', { x: 5, y: 6, scale: 2, rot: 90, material: m2 }), set = { n: 1, x: [3], y: [1], r: [2], cr: [9], cg: [8], cb: [7] };
  doc.layers = [newLayer('A', { items: [rect(0, 0, 40, 20, { material: m0, surface: S(20) })] }), newLayer('B', { items: [rect(20, 0, 20, 20, { material: m1, surface: S(20) }), rect(28, 0, 4, 20, { op: 'subtract', surface: S(30) }), rect(36, 0, 4, 20, { op: 'subtract', surface: S(5) })] }), newLayer('C', { items: [paintItem] })];
  const grid = { gw: 11, gh: 5, solid: new Uint8Array(55).fill(1) }, paint = new Map([[paintItem.id, set]]), o = cellOwners(doc, doc.layers, paint, i => geom.itemPolygons(i), grid, 4);
  const row = a => [...a].slice(44, 55); assert.deepEqual(row(o.layer), [0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1], 'a deep cut uncovers layer A, a shallow one does not, the last cell copies its neighbour'); assert.deepEqual(row(o.material), [0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1]);
  const [px, py] = toCanvas(paintItem, 3, 1), p = buildParticles(doc, doc.layers, paint, { grid, owners: o, cell: 4, color: x => [x, 0, 0] });
  assert.equal(p.grid, 55); assert.equal(p.paint, 1); assert.equal(p.data.length, 56 * 5); assert.deepEqual([...p.data.subarray(0, 3)], [2, 2, 2]); assert.deepEqual([...p.data.subarray(275)], [Math.fround(px), Math.fround(py), 4, 2, 2]); assert.deepEqual([...p.colors.subarray(220)], [9, 8, 7, 1]);
  const none = buildParticles(doc, doc.layers, new Map(), {}); assert.equal(none.count, 0, 'a missing paint set is fine');
});
await test('owners: a stroke has its own material, above or below its shape', () => {
  const app = makeApp(), doc = structuredClone(app.store.doc), [m0, m1] = doc.materials.map(m => m.id), sq = (stroke, o = {}) => newItem('outline', { material: m0, surface: { height: 20, fuse: 0 }, stroke, paths: [{ closed: true, nodes: [[20, 20], [80, 20], [80, 80], [20, 80]].map(([x, y]) => ({ x, y, c: 1 })) }], ...o });
  const at = (items, x, y) => { doc.layers = [newLayer('A', { items })]; const g = { gw: 25, gh: 25, solid: new Uint8Array(625).fill(1) }, o = cellOwners(doc, doc.layers, new Map(), i => geom.itemPolygons(i), g, 4); return o.material[Math.floor(y / 4) * 25 + Math.floor(x / 4)]; }, st = { width: 16, material: m1, height: 5 };
  assert.deepEqual([at([sq(st)], 50, 50), at([sq(st)], 26, 50), at([sq(st)], 14, 50)], [0, 1, 1]); assert.deepEqual([at([sq({ ...st, below: true })], 26, 50), at([sq({ ...st, below: true })], 14, 50)], [0, 1]); assert.equal(at([sq({ ...st, material: '' })], 26, 50), 0);
  const cut = newItem('outline', { op: 'subtract', surface: { height: 10 }, stroke: st, paths: [{ closed: true, nodes: [[0, 0], [40, 0], [40, 99], [0, 99]].map(([x, y]) => ({ x, y, c: 1 })) }] }); assert.equal(at([sq(st), cut], 26, 50), 1, 'a cut that is not through the shape does not go through the stroke on it');
  const it = sq(st), b = itemBox(app, it), n = itemBox(app, { ...it, stroke: null }); assert(b.x <= n.x - 7 && b.w >= n.w + 15, 'the box holds the stroke');
});
await test('sprite packer: nothing overlaps, nothing sticks out', () => {
  let s = 5; const r = k => (s = (s * 16807) % 2147483647) % k + 1;
  for (const [count, gutter] of [[1, 0], [2, 1], [60, 1], [200, 0]]) {
    const z = Array.from({ length: count }, () => ({ w: r(200), h: r(150) })), p = packRects(z, { gutter }), used = new Uint8Array(p.w * p.h);
    z.forEach((b, i) => { for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const X = p.pos[i].x + x, Y = p.pos[i].y + y; assert(X < p.w && Y < p.h); if (used[Y * p.w + X]++) assert.fail('overlap'); } });
    if (count > 50) assert(z.reduce((a, b) => a + b.w * b.h, 0) / (p.w * p.h) > 0.7, 'tight enough');
  }
  assert.throws(() => packRects([{ w: 9000, h: 2 }]), /do not fit/);
});
await test('mesh is closed and faces outward', async () => {
  const w = 40, h = 30, c = new Uint8ClampedArray(w * h * 4), z = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - 18, y - 15); if ((d < 13 && d > 4) || (x > 36 && y > 26)) { c[(y * w + x) * 4 + 3] = 255; z[y * w + x] = 8; } }
  for (const step of [1, 2, 4]) {
    const m = reliefMesh({ cover: { width: w, height: h, data: c }, height: z }, step), edges = new Map(), quads = [...m.front, ...m.back, ...m.walls]; let vol = 0; const P = i => [m.v[i * 3], m.v[i * 3 + 1], m.v[i * 3 + 2]];
    for (let i = 0; i < quads.length; i += 4) { const q = quads.slice(i, i + 4); for (let k = 0; k < 4; k++) { const e = q[k] + '>' + q[(k + 1) % 4]; assert(!edges.has(e), 'edge used twice the same way'); edges.set(e, 1); } for (const [a, b, d] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const [A, B, D] = [P(a), P(b), P(d)]; vol += (A[0] * (B[1] * D[2] - B[2] * D[1]) - A[1] * (B[0] * D[2] - B[2] * D[0]) + A[2] * (B[0] * D[1] - B[1] * D[0])) / 6; } }
    for (const e of edges.keys()) assert(edges.has(e.split('>').reverse().join('>')), 'open edge'); assert(vol > 1000, 'volume ' + vol);
    const obj = await text(await toOBJ(m, 'x', 'x.mtl')); assert.equal((obj.match(/^v /gm) || []).length, m.v.length / 3); assert.equal((obj.match(/^f /gm) || []).length, quads.length / 4);
  }
});

// ---- whole exports against a made-up renderer that follows the contract ----
function fakeRenderer(app, { offset = 0 } = {}) {
  const calls = [];
  return { calls, async readMaps(o) {
    calls.push(o); const d = app.store.doc, r = o.rect || { x: 0, y: 0, w: d.canvas.w, h: d.canvas.h }, w = Math.round(r.w * o.scale), h = Math.round(r.h * o.scale);
    const discs = d.layers.filter(l => l.visible && (!o.layers || o.layers.includes(l.id))).flatMap(l => l.items.filter(i => i.visible && i.op !== 'subtract' && (!o.items || o.items.includes(i.id)))).map(i => ({ x: i.type === 'paint' ? 1040 : i.x, y: i.type === 'paint' ? 180 : i.y, r: 40, h: i.surface.height, c: d.materials.findIndex(m => m.id === i.material) }));
    const out = { w, h, scale: o.scale, rect: r }, img = () => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }); for (const k of o.maps) out[k] = k === 'height' || k === 'sdf' ? new Float32Array(w * h) : img();
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const X = r.x + (x + 0.5) / o.scale, Y = r.y + (y + 0.5) / o.scale; let e = 64, top = null; for (const q of discs) { const t = Math.hypot(X - q.x, Y - q.y) - q.r; e = Math.min(e, t); if (t <= 0) top = q; }
      if (out.sdf) out.sdf[i] = Math.max(-64, e); if (!top) continue; if (out.height) out.height[i] = top.h; out.albedo?.data.set([top.c * 10, 5, 5, 255], i * 4); out.normal?.data.set([128, 128, 255, 255], i * 4); out.lit?.data.set([top.c * 20, 9, 9, 255], i * 4); out.material?.data.set([1, 2, 3, 0], i * 4); }
    return out;
  } };
}
const run = async (app, id, given = {}) => { const f = FORMATS.find(f => f.id === id), ctx = { name: 'Demo', lost: [], async step() {} }, files = await f.run(app, resolveOptions(f, given), ctx); return { get: n => { const x = files.find(f => f.name === n); assert(x, n + ' missing from ' + files.map(f => f.name)); return x.blob; }, names: files.map(f => f.name), lost: ctx.lost }; };

await test('format list is well formed', () => { for (const f of FORMATS) { assert(f.id && f.label && f.description.endsWith('.')); for (const o of f.options) { assert(o.key && o.label && ['bool', 'choice', 'number', 'scale'].includes(o.type) && o.default !== undefined); if (o.type === 'choice') assert(o.choices.some(c => c.value === o.default)); } resolveOptions(f); } assert.deepEqual(FORMATS.map(f => f.id), ['image', 'maps', 'game', 'sprites', 'project', 'mesh']);
  assert.equal(resolveOptions(FORMATS[0], { scale: '2', background: 'false' }).scale, 2); assert.equal(resolveOptions(FORMATS[0], { scale: 3.25 }).scale, 3.25); assert.equal(resolveOptions(FORMATS[0], { scale: 1e6 }).scale, 64); assert.throws(() => resolveOptions(FORMATS[0], { scale: 'x' }), /number above 0/); assert.equal(fileName('a/b: c?'), 'ab-c'); assert.equal(fileName(''), 'untitled'); assert.equal(fileName('CON'), 'untitled-CON'); });
await test('export: picture', async () => {
  const app = makeApp(); app.renderer = fakeRenderer(app);
  let p = await decode(await (await run(app, 'image', { scale: 0.5 })).get('Demo.png')); assert.deepEqual([p.w, p.h], [640, 360]);
  const t = await run(app, 'image', { region: 'trimmed', layers: 'each', depth: true, shadow: false }); assert.deepEqual(t.names, ['Demo_01-Back.png', 'Demo_01-Back_depth.png', 'Demo_02-Front.png', 'Demo_02-Front_depth.png', 'Demo_scene.json']);
  const s = JSON.parse(await text(t.get('Demo_scene.json'))); assert.deepEqual(s.rect, { x: 210, y: 140, w: 870, h: 460 }); assert.equal(s.lights.length, 2); p = await decode(t.get('Demo_02-Front_depth.png')); assert.deepEqual([p.w, p.h, p.depth], [870, 460, 16]);
  await assert.rejects(run(app, 'image', { region: 'selection' }), /selected/); const it = app.store.doc.layers[0].items[4]; app.store.select([it.id]); p = await decode((await run(app, 'image', { region: 'selection' })).get('Demo.png')); assert.deepEqual([p.w, p.h], [80, 80]);
  for (const l of app.store.doc.layers) app.cmd.editLayer(l.id, 'hide', l => { l.visible = false; }); await assert.rejects(run(app, 'image', { region: 'trimmed' }), /no visible clay/);
});
await test('export: maps', async () => {
  const app = makeApp(); app.renderer = fakeRenderer(app); const r = await run(app, 'maps', { lit: true }), j = JSON.parse(await text(r.get('maps.json'))); assert.equal(r.names.length, 8); assert.equal(j.files.length, 7); assert.equal(j.files.find(f => f.map === 'height').range, 46);
  const m = await decode(r.get('material.png')); let hit = false; for (let i = 0; i < m.data.length; i += 4) if (m.data[i]) { assert.deepEqual([...m.data.subarray(i, i + 4)], [1, 2, 3, 0]); hit = true; break; } assert(hit, 'data under alpha 0 kept');
  const h = await decode(r.get('height.png')), o = (380 * 1280 + 420) * 2; assert.equal((h.data[o] << 8 | h.data[o + 1]) / 65535 * 46, 46);
  const s = await decode(r.get('sdf.png')); assert.equal(s.data[380 * 1280 + 420], 255); assert.equal(s.data[0], 1);
  const e = await run(app, 'maps', { layers: 'each', albedo: true, normal: false, height: false, relief: false, material: false, sdf: false }); assert.deepEqual(e.names, ['01-Back_albedo.png', '02-Front_albedo.png', 'maps.json']);
  const real = app.renderer.readMaps; app.renderer.readMaps = async o => ({ ...(await real(o)), normal: null, height: null, sdf: null, material: null }); const q = await run(app, 'maps'); assert.deepEqual(q.names, ['albedo.png', 'maps.json']); assert.deepEqual(q.lost, ['normal', 'height', 'relief', 'material', 'sdf']); await assert.rejects(run(app, 'maps', { albedo: false }), /cannot provide/); await assert.rejects(run(app, 'mesh'), /height map/);
});
await test('export: game bundle', async () => {
  const app = makeApp(); app.renderer = fakeRenderer(app); const r = await run(app, 'game', { cell: 4 }), j = JSON.parse(await text(r.get('meta.json'))); assert.deepEqual(r.names, ['albedo.png', 'relief.png', 'solid.bin', 'height.bin', 'sdf.bin', 'lit.png', 'particles.bin', 'particle_colors.bin', 'meta.json']);
  assert.deepEqual([j.format, j.w, j.h, j.cell, j.gw, j.gh, j.heightRange], ['claycraft-game/1', 1280, 720, 4, 320, 180, 40]);
  const solid = await bytes(r.get('solid.bin')), height = new Float32Array(await r.get('height.bin').arrayBuffer()), p = new Float32Array(await r.get('particles.bin').arrayBuffer()), c = await bytes(r.get('particle_colors.bin')); assert.equal(solid.length, 57600); assert.equal(height.length, 57600); assert.equal(solid[95 * 320 + 105], 1); assert.equal(height[95 * 320 + 105], 46); assert.equal(solid[0], 0);
  assert.equal(p.length, j.particles.count * 5); assert.equal(j.particles.grid, solid.reduce((a, b) => a + b)); assert.equal(j.particles.paint, 400); assert.equal(c.length, j.particles.count * 4); const L = j.particles.grid * 5; assert.deepEqual([p[L + 3], p[L + 4]], [3, 1]); assert.deepEqual([...c.subarray(j.particles.grid * 4, j.particles.grid * 4 + 4)], [94, 54, 29, 1]);
  const e = await run(app, 'game', { layers: 'each', particles: 'paint', cell: '8' }), k = JSON.parse(await text(e.get('meta.json'))); assert.equal(k.sets.length, 2); assert.equal(k.sets[1].files.solid, '02-Front_solid.bin'); assert.equal(k.particles.count, 400); assert(!('file' in JSON.parse(await text((await run(app, 'game', { particles: 'none' })).get('meta.json'))).particles));
});
await test('exports tell strokes, edges and textures', async () => {
  const { app, store, it, m, other } = richApp(); app.renderer = fakeRenderer(app); const idx = id => store.doc.materials.findIndex(x => x.id === id), j = JSON.parse(await text((await run(app, 'game')).get('meta.json'))), list = j.layers[0].items, k = list.findIndex(i => i.id === it), a = list[k], b = list[k + 1];
  assert.deepEqual(a.stroke, { id: it + '~stroke', width: 12, material: idx(other), color: '#010203', height: 9, below: false }); assert.equal(a.edge.seed, 42); assert.deepEqual([b.id, b.type, b.owner, b.material, b.color, b.width, b.height], [it + '~stroke', 'tube', it, idx(other), '#010203', 12, 9]); assert.equal(list.filter(i => i.owner).length, 1); assert(!('stroke' in list.find(i => i.id !== it && !i.owner)));
  const pic = (k, file = null) => ({ name: k + ' pic.png', w: 64, h: 32, file }), want = f => ({ color: pic('tc', f && f[0]), normal: pic('tn', f && f[1]), height: pic('th', f && f[2]), size: 300, rot: 15, amount: 0.7, tint: true, bump: 2, flip: true }); assert.deepEqual(j.materials[idx(m)].texture, want()); assert(j.materials.every((x, i) => i === idx(m) || x.texture === null));
  let r = await run(app, 'maps'), q = JSON.parse(await text(r.get('maps.json'))); assert(!r.names.some(n => /texture/.test(n))); assert.deepEqual(q.materials[idx(m)].texture, want());
  r = await run(app, 'maps', { textures: true }); q = JSON.parse(await text(r.get('maps.json'))); const files = ['texture_1_tc-pic.png', 'texture_2_tn-pic.png', 'texture_3_th-pic.png']; assert.deepEqual(r.names.filter(n => /texture/.test(n)), files); assert.deepEqual(q.materials[idx(m)].texture, want(files)); same(await bytes(r.get(files[1])), fromBase64(store.assets.get('tn').dataURL.split(',')[1]));
  store.assets.delete('tn'); q = JSON.parse(await text((await run(app, 'maps', { textures: true })).get('maps.json'))); assert.equal(q.materials[idx(m)].texture.normal, null, 'a picture that is not there');
  app.renderer.calls.length = 0; store.select([it]); await run(app, 'sprites', { what: 'selected' }); const c = app.renderer.calls[0], s = geom.itemCanvasBounds(strokeItem(store.item(it).item)); assert(c.items.includes(it) && !c.items.some(i => i.endsWith('~stroke'))); assert(c.rect.x <= s.x0 && c.rect.y <= s.y0 && c.rect.x + c.rect.w >= s.x1 && c.rect.y + c.rect.h >= s.y1, 'the sprite is read with its stroke');
});
await test('export: game bundle with baked paint', async () => {
  const { app } = bakedApp(); app.renderer = fakeRenderer(app); for (const layers of ['merged', 'each']) {
    const r = await run(app, 'game', { cell: 4, layers }), j = JSON.parse(await text(r.get('meta.json'))), p = new Float32Array(await r.get('particles.bin').arrayBuffer()), c = await bytes(r.get('particle_colors.bin'));
    assert(j.particles.baked > 1000); assert.equal(j.particles.paint, j.particles.baked + 400); assert.equal(p.length, j.particles.count * 5); assert(p.every(isFinite)); for (let i = 0; i < j.particles.count; i++) if (c[i * 4 + 3] !== (i < j.particles.grid ? 0 : 1)) assert.fail('kind of ' + i); assert(/baked paint/.test(j.encodings.particles)); }
});
await test('export: sprites', async () => {
  const app = makeApp(); app.renderer = fakeRenderer(app); app.store.setUI({ layer: app.store.doc.layers[0].id }); const r = await run(app, 'sprites', { padding: 3 }), j = JSON.parse(await text(r.get('atlas.json'))); assert.deepEqual(r.names, ['atlas_albedo.png', 'atlas_relief.png', 'atlas_lit.png', 'atlas.json']);
  assert.deepEqual(Object.keys(j.frames), ['Slab', 'Plum blob', 'Teal blob', 'Pink tile', 'Glazed ring']); for (const f of Object.values(j.frames)) assert.deepEqual([f.w, f.h, f.ax, f.ay], [86, 86, 43, 43]);
  const a = await decode(r.get('atlas_albedo.png')), rl = await decode(r.get('atlas_relief.png')), f = j.frames['Teal blob'], o = ((f.y + 43) * a.w + f.x + 43) * 4; assert.deepEqual([...a.data.subarray(o, o + 4)], [20, 5, 5, 255]); assert.deepEqual([...rl.data.subarray(o, o + 4)], [128, 128, 255, 230]); assert.deepEqual([...rl.data.subarray(0, 4)], [128, 128, 255, 0]);
  const cuts = app.renderer.calls.find(c => c.items && c.items.length > 1); assert(cuts, 'a cut goes with the item under it');
  const l = JSON.parse(await text((await run(app, 'sprites', { what: 'layers', scale: 2 })).get('atlas.json'))); assert.deepEqual(Object.keys(l.frames), ['Back', 'Front']); await assert.rejects(run(app, 'sprites', { what: 'selected' }), /Select/);
});
await test('export: mesh and project', async () => { const app = makeApp(); app.renderer = fakeRenderer(app); assert.deepEqual((await run(app, 'mesh', { step: 4 })).names, ['Demo.obj', 'Demo.mtl', 'albedo.png']); assert.equal(JSON.stringify(parse(await text((await run(app, 'project')).get('Demo.claycraft'))).doc), JSON.stringify(app.store.doc)); });
await test('a big read in pieces equals the renderer in one go', async () => {
  const app = makeApp(); app.renderer = fakeRenderer(app); const maps = ['albedo', 'height', 'sdf'];
  for (const o of [{ scale: 2 }, { scale: 2, rect: { x: 101, y: 33, w: 1003, h: 651 } }, { scale: 0.5 }]) {
    const one = await app.renderer.readMaps({ ...o, maps }); app.renderer.calls.length = 0; const m = await read(app, { ...o, maps });
    assert.deepEqual([m.w, m.h], [one.w, one.h]); same(m.albedo.data, one.albedo.data); same(m.height, one.height); same(m.sdf, one.sdf); if (!o.rect) assert.equal(app.renderer.calls.length > 1, o.scale === 2);   // the 2x rect case now fits in one 2048 px piece
  }
});
await test('4096 x 4096 PNG', async () => { const w = 4096, d = new Uint8Array(w * w * 4); for (let i = 0; i < d.length; i++) d[i] = (i >> 9) + (i & 3) * 40; const b = await pngRGBA({ width: w, height: w, data: d }); console.log('     ' + (b.size / 1e6).toFixed(1) + ' MB'); });

console.log(`${n} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
