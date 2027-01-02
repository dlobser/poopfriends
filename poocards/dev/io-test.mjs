// node poocards/dev/io-test.mjs        history, links and files in node; then the store through one headless page ("node" as an argument: leave the page out)
import assert from 'node:assert/strict';
import { TEMPLATES, fromTemplate } from '../js/templates/index.js';
import { newCard, clone, makePaint, makeText, makeFigure } from '../js/core/model.js';
import { createIO, createHistory } from '../js/io/index.js';

/* history */
{
  const h = createHistory(60), c = newCard(); assert.equal(h.canUndo, false); assert.equal(h.undo(), null);
  h.push(c); assert.equal(h.push({ ...c, changed: c.changed + 5 }), false);
  for (let i = 0; i < 100; i++) h.push({ ...c, name: 'n' + i });
  let n = 0, last; while (h.canUndo) { last = h.undo(); n++; } assert.equal(n, 59); assert.equal(last.name, 'n40'); assert.equal(h.undo(), null);
  assert.equal(h.redo().name, 'n41'); last.name = 'spoilt'; assert.equal(h.undo().name, 'n40'); h.push({ ...c, name: 'new' }); assert.equal(h.canRedo, false); assert.equal(h.redo(), null); assert.equal(h.undo().name, 'n40'); h.clear(); assert.equal(h.canUndo || h.canRedo, false);
  assert.equal(h.undo(), null); assert.equal(h.push(c), true);
}
/* links: every template, tall and wide. A link rounds places to a thousandth of the face, sizes to a hundredth, letters to a tenth of a unit. */
const io = createIO(), step = (k) => (k === 'x' || k === 'y' ? 1e3 : k === 'size' || k === 'rot' || k === 'arc' ? 10 : 100), exact = (c) => { const o = clone(c); for (const k of ['id', 'made', 'changed']) delete o[k]; for (const f in o.faces) for (const i of o.faces[f].items) delete i.id; return o; };
const near = (c) => { const o = exact(c); for (const f in o.faces) for (const b of [o.faces[f].bg]) b.colors = b.colors.map((q) => q.toLowerCase()); for (const f in o.faces) for (const i of o.faces[f].items) { for (const k in i) { if (typeof i[k] === 'number') i[k] = Math.round(i[k] * step(k)) / step(k); if (/^#/.test(i[k])) i[k] = i[k].toLowerCase(); } if (i.tail) i.tail = { x: Math.round(i.tail.x * 1e3) / 1e3, y: Math.round(i.tail.y * 1e3) / 1e3 }; if (i.outline) i.outline.c = i.outline.c.toLowerCase(); if (i.auto) i.auto.color = i.auto.color.toLowerCase(); } return o; };
const len = [];
for (const t of TEMPLATES) for (const s of ['half-letter', 'half-letter-top']) { const c = fromTemplate(t.id, s), p = await io.link.pack(c), b = await io.link.unpack(p); assert.match(p, /^1[A-Za-z0-9_-]+$/); assert.equal(encodeURIComponent(p), p); assert.deepEqual(near(b), near(c)); assert.equal(b.sound, c.sound); assert.notEqual(b.id, c.id); len.push([p.length, t.id]); }
len.sort((a, b) => a[0] - b[0]); console.log(`links: ${len[0][0]} to ${len.at(-1)[0]} characters (${len.at(-1)[1]}), middle ${len[len.length >> 1][0]}`); assert.ok(len.at(-1)[0] < 2000);
{ const c = fromTemplate('bday-poo-ray'); for (const f of ['front', 'inL', 'inR']) for (let i = 0; i < 12; i++) c.faces[f].items.push(makeFigure({ who: 'cow', pose: 'dance' + (1 + i % 5), x: Math.random(), y: Math.random(), k: 1 + Math.random() * 3, rot: Math.random() * 90, turn: Math.random() }), makeText({ text: 'Another line of words number ' + i * 7919, x: Math.random(), y: Math.random(), size: 60 + i })); const p = await io.link.pack(c); assert.deepEqual(near(await io.link.unpack(p)), near(c)); console.log(`a heavy card (${Object.values(c.faces).reduce((n, f) => n + f.items.length, 0)} things): ${p.length}`); }
{ const CS = globalThis.CompressionStream; delete globalThis.CompressionStream; const c = fromTemplate(TEMPLATES[0].id), p = await io.link.pack(c); globalThis.CompressionStream = CS; assert.equal(p[0], '0'); assert.deepEqual(near(await io.link.unpack(p)), near(c)); console.log('without squeezing: ' + p.length); }
{
  const c = fromTemplate('any-warning', 'custom', { unit: 'mm', w: 120, h: 90, fold: 'top' }), png = 'data:image/png;base64,iVBORw0KGgo='; c.sound = 'none'; c.name = 'For <Zoë>'; c.faces.front.items.push(makePaint({ key: 'px' }), makeText({ text: 'Zoë 💩 "quotes" <b>\n日本', color: '#123456', outline: { c: '#abcdef', w: 0.15 } })); c.faces.back.items.push(makeFigure({ pt: 1.25, flip: true, shadow: false }));
  const n = c.faces.front.items.length, b = await io.link.unpack(await io.link.pack(c)); assert.deepEqual(b.size, c.size); assert.equal(b.sound, 'none'); assert.equal(b.name, c.name); assert.equal(b.faces.front.items.length, n - 1); assert.deepEqual(near(b).faces.front.items.at(-1), near(c).faces.front.items.at(-1)); assert.deepEqual(near(b).faces.back, near(c).faces.back);
  const d = await io.link.unpack(await io.link.pack(c, { pictures: { px: png } })), k = d.faces.front.items[n - 2].key; assert.equal(d.faces.front.items.length, n); assert.ok(k && !k.startsWith('link:')); assert.equal((await io.images.blob(k)).size, 8);
}
for (const junk of ['', null, 'hello', '1zzzz', '0' + btoa('[1,2,3]'), '0' + btoa('{}'), '0e30', '1' + 'A'.repeat(5000)]) assert.equal(await io.link.unpack(junk), null);
assert.ok(await io.link.unpack('0' + btoa('[0,9999,9999,0,["b1e9","",["9x",{}],null,7,["2n<nope>c999",{}]]]').replace(/=/g, '')));      // half nonsense still makes a sound card
/* files, with the store in memory (node has no IndexedDB) */
{
  await io.ready; assert.equal(io.kept, false);
  const png = new Blob([Uint8Array.from([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' }), key = await io.images.put(png);
  for (const t of TEMPLATES) { const c = fromTemplate(t.id), b = await io.file.open(await io.file.save(c)); assert.deepEqual(exact(b), exact(c)); assert.notEqual(b.id, c.id); }
  const c = fromTemplate(TEMPLATES[3].id); c.faces.front.items.unshift(makePaint({ key })); c.faces.inL.items.unshift(makePaint({ key: 'missing' }));
  const b = await io.file.open(await io.file.save(c)), k2 = b.faces.front.items[0].key; assert.ok(k2 && k2 !== key); assert.deepEqual(new Uint8Array(await (await io.images.blob(k2)).arrayBuffer()), new Uint8Array(await png.arrayBuffer())); assert.ok(!b.faces.inL.items.some((i) => i.t === 'pnt'));
  for (const junk of ['', 'hello', '{}', '[]', 'null', '{"app":"other"}']) await assert.rejects(io.file.open(new Blob([junk])), /not a Card Shop card/); await assert.rejects(io.file.open(new Blob(['{"app":"poocard","card":{}}'])), /damaged/); await assert.rejects(io.file.open(null), /not a/);
  await io.cards.save(c); assert.equal((await io.cards.list()).length, 1); assert.equal((await io.cards.load(c.id)).name, c.name); assert.equal(await io.cards.load('no'), null); await io.cards.remove(c.id); assert.equal((await io.cards.list()).length, 0); assert.equal(await io.images.blob(key), null);
}
console.log('history, links, files: all good');
if (process.argv[2] === 'node') process.exit();

/* the store, in a page */
const { open } = await import('./browser.mjs'), b = await open({ tag: 'io' });
try {
  assert.ok(await b.go('dev/templates.html?blank', 'document.body'));
  const setup = `const { createIO } = await import('/poocards/js/io/index.js'), { fromTemplate } = await import('/poocards/js/templates/index.js'), { makePaint } = await import('/poocards/js/core/model.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));`;
  const one = await b.run(setup + `await new Promise((r) => { const q = indexedDB.deleteDatabase('poocards-test'); q.onsuccess = q.onerror = q.onblocked = r; });
    const io = createIO({ name: 'poocards-test' }), cv = document.createElement('canvas'); cv.width = 300; cv.height = 200; const g = cv.getContext('2d'); g.fillStyle = '#683E22'; g.fillRect(50, 50, 100, 100);
    const key = await io.images.put(cv), stray = await io.images.put(cv), c = fromTemplate('love-quiet-poo'); c.faces.front.items.unshift(makePaint({ key })); await io.cards.save(c, cv); const d = fromTemplate('any-warning'); d.changed += 1000; await io.cards.save(d); io.cards.setLast(c.id);
    return { key, stray, id: c.id, kept: io.kept, same: io.images.now(key) === cv, list: (await io.cards.list()).map((l) => [l.id === c.id, l.name, (l.thumb || '').slice(0, 22)]) };`);
  console.log(JSON.stringify(one)); assert.equal(one.kept, true); assert.equal(one.same, true); assert.deepEqual(one.list.map((l) => l[0]), [false, true]); assert.equal(one.list[1][2], 'data:image/jpeg;base64');
  await b.go('dev/templates.html?blank&again', 'document.body');      // a new page: only what is really in the store
  const two = await b.run(setup + `const io = createIO({ name: 'poocards-test' }), K = ${JSON.stringify(one)}, got = []; io.images.onload = (k) => got.push(k); const before = io.images.now(K.key); await wait(600); const p = io.images.now(K.key), cv = document.createElement('canvas'); cv.width = 300; cv.height = 200; const g = cv.getContext('2d'); g.drawImage(p, 0, 0); const px = [...g.getImageData(100, 100, 1, 1).data, ...g.getImageData(5, 5, 1, 1).data];
    const swept = await io.tidy(), c = await io.cards.load(io.cards.last()), f = await io.file.open(await io.file.save(c)), k2 = f.faces.front.items[0].key, q = await io.images.get(k2);
    await io.cards.remove(c.id); const after = [await io.images.blob(K.key), io.cards.last(), (await io.cards.list()).length, io.images.now('nothing')]; await wait(100);
    return { before, got: got.length, px, swept, k2: k2 !== K.key, w: q.width, kind: q.constructor.name, after };`);
  console.log(JSON.stringify(two)); assert.equal(two.before, null); assert.equal(two.got, 1); assert.deepEqual(two.px, [104, 62, 34, 255, 0, 0, 0, 0]); assert.equal(two.swept, 1); assert.ok(two.k2); assert.equal(two.w, 300); assert.deepEqual(two.after, [null, null, 1, null]);
  const three = await b.run(setup + `indexedDB.deleteDatabase('poocards-test'); Object.defineProperty(window, 'indexedDB', { value: { open() { throw new Error('refused'); } } }); let said = ''; const io = createIO({ name: 'x' }); io.onproblem = (m) => { said = m; }; await io.ready; const c = fromTemplate('any-warning'); await io.cards.save(c); return [io.kept, said, (await io.cards.list()).length];`);
  console.log(JSON.stringify(three)); assert.equal(three[0], false); assert.ok(three[1]); assert.equal(three[2], 1);
  // pictures of the maker's own: kept, made smaller, once each; they go through a file, never through a link, and go when nothing uses them
  await b.go('dev/templates.html?blank&own', 'document.body');
  const own = await b.run(setup + `const { makePic, ownPics } = await import('/poocards/js/core/model.js'), { makeLink } = await import('/poocards/js/view/link.js'), del = (n) => new Promise((r) => { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = q.onblocked = r; }); await del('poocards-test'); await del('poocards-test-own');
    const io = createIO({ name: 'poocards-test' }), pic = async (w, h, type, c) => { const v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d'); g.fillStyle = c; g.fillRect(w / 4, h / 4, w / 2, h / 2); return new Promise((r) => v.toBlob(r, type)); }, file = async (...a) => new File([await pic(...a)], 'my dog.png');
    const A = await file(5000, 2500, 'image/png', '#3080d0'), a = await io.own.add(A), twice = await io.own.add(A), jp = await io.own.add(await file(300, 200, 'image/jpeg', '#d03030')), bad = []; for (const f of [new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'x.png'), new File([], 'e.png'), new File([(await A.arrayBuffer()).slice(0, 900)], 'cut.png')]) await io.own.add(f).then(() => bad.push('took it'), (e) => bad.push(e.message));
    const p = await io.images.get(a.key), v = document.createElement('canvas'); v.width = p.width; v.height = p.height; const g = v.getContext('2d'); g.drawImage(p, 0, 0); const clear = g.getImageData(3, 3, 1, 1).data[3], blue = [...g.getImageData(p.width / 2, p.height / 2, 1, 1).data];
    const c = fromTemplate('love-quiet-poo'); c.faces.front.items.push(makePic({ key: a.key, name: a.name, w: a.w, h: a.h })); await io.cards.save(c, null); const l = await makeLink(c, io), back = await io.link.unpack(/#c=(.+)/.exec(l.url)[1]);
    const saved = await io.file.save(c); await io.own.unlist(a.key); await io.own.unlist(jp.key); await io.tidy(); await wait(300); const kept = [!!(await io.own.blob(a.key)), !!(await io.own.blob(jp.key)), (await io.own.list()).length];
    await io.cards.remove(c.id); await io.tidy(); await wait(300); const gone = !(await io.own.blob(a.key)), f = await io.file.open(new File([saved], 'c.poocard')), q = f.faces.front.items.at(-1), again = await createIO({ name: 'poocards-test' }).images.get(q.key);
    return { a, same: twice.key === a.key, jp: [jp.w, jp.h], bad, clear, blue, n: ownPics(c), dropped: l.dropped, url: l.url.includes('own.'), types: back.faces.front.items.map((i) => i.t), count: c.faces.front.items.length, kept, gone, q: [q.t, q.w, again && again.width] };`);
  console.log(JSON.stringify(own)); assert.deepEqual([own.a.w, own.a.h, own.a.name], [2400, 1200, 'my dog']); assert.ok(own.same); assert.deepEqual(own.jp, [300, 200]); assert.equal(own.bad.length, 3); assert.ok(own.bad.every((m) => /picture/.test(m))); assert.equal(own.clear, 0); assert.equal(own.blue[3], 255); assert.equal(own.n, 1);
  assert.equal(own.dropped.length, 1); assert.ok(!own.url); assert.ok(!own.types.includes('pic')); assert.equal(own.types.length, own.count - 1); assert.deepEqual(own.kept, [true, false, 0]); assert.ok(own.gone); assert.deepEqual(own.q, ['pic', 2400, 2400]);
  assert.deepEqual(b.errors, []);
  console.log('the store: all good');
} finally { await b.close(); }
