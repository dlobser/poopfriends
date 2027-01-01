// The quick way for a big library on a slow drive, on a REAL folder (numbers only): a list made outside the browser (tools/make-list.mjs)
// is imported, gets its folder WITHOUT the folder being read, a song opens, and a reload still has it.   node dev/main-fast.mjs <folder> <list file>
import { readFileSync } from 'node:fs';
import { open } from './browser.mjs';
const folder = process.argv[2], text = readFileSync(process.argv[3], 'utf8'), b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__walks = 0; { const v = FileSystemDirectoryHandle.prototype.values; FileSystemDirectoryHandle.prototype.values = function () { window.__walks++; return v.call(this); }; }` });
  await b.go(''); await b.until(`window.app.songs.list.length >= 3`, 20000);
  await b.run(`window.__t = []; return 1`); for (let i = 0; i < text.length; i += 1 << 19) await b.run(`window.__t.push(${JSON.stringify(text.slice(i, i + (1 << 19)))}); return 1`);
  console.log('import', await b.run(`const a = window.app.songs, t = performance.now(), v = await a.importList(window.__t.join('')), ms = performance.now() - t, t2 = performance.now(), arts = a.artists(v.id), ms2 = performance.now() - t2; window.__id = v.id;
    return JSON.stringify({ ms: Math.round(ms), songs: v.count, needsFolder: v.needsFolder, artists: arts.length, artistsMs: +ms2.toFixed(1), noArtist: (arts.find((x) => !x.key) || { ids: [] }).ids.length, oneSong: arts.filter((x) => x.ids.length === 1).length, biggest: arts.map((x) => x.ids.length).sort((p, q) => q - p).slice(0, 5) })`));
  // the real folder's handle, by dropping the folder with the browser's test interface; the page's own drop handling is kept out of it
  await b.run(`window.__got = new Promise((ok) => { window.addEventListener('drop', (e) => { e.preventDefault(); e.stopImmediatePropagation(); ok(e.dataTransfer.items[0].getAsFileSystemHandle()); }, true); }); return 1`);
  const data = { items: [], files: [folder], dragOperationsMask: 1 }; for (const type of ['dragEnter', 'dragOver', 'drop']) await b.send('Input.dispatchDragEvent', { type, x: 300, y: 300, data });
  console.log('its folder', await b.run(`const h = await window.__got; window.showDirectoryPicker = async () => h; const a = window.app.songs, t = performance.now(), ok = await a.unlock(window.__id), ms = performance.now() - t, g = a.groups.find((x) => x.id === window.__id);
    return JSON.stringify({ ok, ms: Math.round(ms), needsFolder: g.needsFolder, wrongFolder: g.wrongFolder, saved: g.saved > 0, walks: window.__walks })`));
  console.log('a song', await b.run(`const a = window.app.songs, mine = a.list.filter((s) => s.group === window.__id && s.kind === 'cdg'), s = mine[Math.floor(mine.length / 2)], t = performance.now(); let out; try { const o = await a.open(s.id); const size = (await (await fetch(o.url)).blob()).size; out = { ms: Math.round(performance.now() - t), soundMB: +(size / 1048576).toFixed(1), words: o.words && o.words.kind, wordsKB: o.words && Math.round(o.words.bytes.byteLength / 1024) }; o.release(); } catch (e) { out = { failed: e.message }; } return JSON.stringify(out)`));
  await sleep(2500); console.log('page', await b.shotOK?.() ?? '', await b.run(`return JSON.stringify({ rows: document.querySelectorAll('button').length > 20, text: /songs, saved/.test(document.body.innerText) })`));
  const t1 = Date.now(); await b.go(''); await b.until(`window.app.songs.groups.some((x) => !x.builtin && x.count > 0)`, 30000); const shown = Date.now() - t1; await sleep(1200);
  console.log('after a reload', await b.run(`const a = window.app.songs, g = a.groups.find((x) => !x.builtin); return JSON.stringify({ songs: g.count, walks: window.__walks, busy: g.busy, locked: g.locked, needsFolder: g.needsFolder, saved: g.saved > 0 })`), 'list shown', shown, 'ms after the reload began');
  console.log('errors', b.errors.length, b.errors.slice(0, 3).map((e) => String(e).replace(/[^\x20-\x7e]/g, '?').slice(0, 160)));
} finally { await b.close(); }
