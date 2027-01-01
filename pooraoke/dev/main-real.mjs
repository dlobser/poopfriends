// A REAL folder dropped on the real page (read only; numbers only are printed, never a name): how long the first read takes, whether songs
// show while it runs, and that a reload shows the list without reading the drive.   node dev/main-real.mjs <folder>
import { open } from './browser.mjs';
const folder = process.argv[2], b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__walks = 0; { const v = FileSystemDirectoryHandle.prototype.values; FileSystemDirectoryHandle.prototype.values = function () { window.__walks++; return v.call(this); }; }` });
  await b.go(''); await b.until(`window.app.songs.list.length >= 3`, 20000);
  const data = { items: [], files: [folder], dragOperationsMask: 1 }, t0 = Date.now();
  for (const type of ['dragEnter', 'dragOver', 'drop']) await b.send('Input.dispatchDragEvent', { type, x: 300, y: 300, data });
  const seen = []; let last = '';
  for (let i = 0; i < 2400; i++) {
    await sleep(1000);
    const s = JSON.parse(await b.run(`const g = window.app.songs.groups.find((x) => !x.builtin); return JSON.stringify(g ? { id: g.id.slice(0, 1), busy: g.busy, found: g.found, count: g.count, saved: g.saved > 0, locked: g.locked, missing: g.missing, walks: window.__walks } : null)`));
    if (!s) { if (i > 8) { console.log('no group appeared'); break; } continue; }
    const line = `${((Date.now() - t0) / 1000).toFixed(0)}s found ${s.found} ready ${s.count}`; if (i % 10 === 0 || !s.busy) { seen.push(line); console.log(line, 'walks', s.walks); } last = s;
    if (!s.busy) break;
  }
  console.log('at the end', JSON.stringify(last), 'seconds', ((Date.now() - t0) / 1000).toFixed(1));
  await sleep(1500);
  console.log('library', await b.run(`const a = window.app.songs, g = a.groups.find((x) => !x.builtin), t = performance.now(), arts = a.artists(g.id), ms = performance.now() - t, t2 = performance.now(), hits = a.search('the').length, ms2 = performance.now() - t2, e = a.exportList(g.id);
    return JSON.stringify({ songs: g.count, saved: g.saved > 0, artists: arts.length, noArtist: (arts.find((x) => !x.key) || { ids: [] }).ids.length, oneSong: arts.filter((x) => x.ids.length === 1).length, biggest: arts.map((x) => x.ids.length).sort((p, q) => q - p).slice(0, 5), artistsMs: +ms.toFixed(1), searchMs: +ms2.toFixed(1), hits, exportKB: Math.round(e.text.length / 1024), walks: window.__walks })`));
  const t1 = Date.now(); await b.go('');
  await b.until(`window.app.songs.groups.some((x) => !x.builtin && x.count > 0)`, 30000); const shown = Date.now() - t1; await sleep(1500);
  console.log('after a reload', await b.run(`const a = window.app.songs, g = a.groups.find((x) => !x.builtin); return JSON.stringify({ songs: g.count, inList: a.list.filter((s) => !s.builtin).length, walks: window.__walks, busy: g.busy, locked: g.locked, needsFolder: g.needsFolder, saved: g.saved > 0, artists: a.artists(g.id).length })`), 'list shown', shown, 'ms after the reload began');
  console.log('errors', b.errors.length);
} finally { await b.close(); }
