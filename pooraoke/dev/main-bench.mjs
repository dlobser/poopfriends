// How fast can a browser LIST a real folder? Three ways, on the same folder dropped on a blank page of this site (numbers only):
// the new way (handles: dir.values()), the old way (entries: readEntries), and handles with getFile() left out.  node dev/main-bench.mjs <folder> [max folders]
import { open } from './browser.mjs';
const folder = process.argv[2], max = +process.argv[3] || 12, b = await open({ prefix: 'main-', hz: 60 });
try {
  await b.size(800, 600); await b.go('&bare'); 
  await b.run(`window.__got = new Promise((ok) => { window.addEventListener('drop', (e) => { e.preventDefault(); e.stopImmediatePropagation(); const i = e.dataTransfer.items[0]; ok({ entry: i.webkitGetAsEntry(), hand: i.getAsFileSystemHandle ? i.getAsFileSystemHandle() : null }); }, true); window.addEventListener('dragover', (e) => e.preventDefault(), true); }); return 1`);
  const data = { items: [], files: [folder], dragOperationsMask: 1 }; for (const type of ['dragEnter', 'dragOver', 'drop']) await b.send('Input.dispatchDragEvent', { type, x: 300, y: 300, data });
  console.log('dropped', await b.run(`const g = await window.__got; window.__entry = g.entry; window.__hand = await g.hand; return JSON.stringify({ entry: !!g.entry, dir: g.entry && g.entry.isDirectory, hand: !!window.__hand })`));
  // the old way, first: the whole tree by entries, up to max folders
  console.log('entries', await b.run(`const t0 = performance.now(); let dirs = 0, files = 0, biggest = 0; const queue = [window.__entry];
    const list = (d) => new Promise((ok, no) => { const r = d.createReader(), all = []; const more = () => r.readEntries((some) => { if (!some.length) ok(all); else { all.push(...some); more(); } }, no); more(); });
    while (queue.length && dirs < ${max}) { const d = queue.shift(), t = performance.now(), all = await list(d); dirs++; biggest = Math.max(biggest, performance.now() - t); for (const e of all) { if (e.isDirectory) queue.push(e); else files++; } }
    return JSON.stringify({ folders: dirs, files, seconds: +((performance.now() - t0) / 1000).toFixed(2), slowestFolderMs: Math.round(biggest), left: queue.length })`));
  console.log('handles', await b.run(`const t0 = performance.now(); let dirs = 0, files = 0, biggest = 0; const queue = [window.__hand];
    while (queue.length && dirs < ${max}) { const d = queue.shift(), t = performance.now(); for await (const e of d.values()) { if (e.kind === 'directory') queue.push(e); else files++; } dirs++; biggest = Math.max(biggest, performance.now() - t); }
    return JSON.stringify({ folders: dirs, files, seconds: +((performance.now() - t0) / 1000).toFixed(2), slowestFolderMs: Math.round(biggest), left: queue.length })`));
  console.log('handles, keys only', await b.run(`const t0 = performance.now(); let dirs = 0, names = 0; const queue = [window.__hand], subs = [];
    for await (const e of window.__hand.values()) if (e.kind === 'directory') subs.push(e);
    for (const d of subs.slice(0, ${max} - 1)) { for await (const k of d.keys()) names++; dirs++; }
    return JSON.stringify({ folders: dirs + 1, names, seconds: +((performance.now() - t0) / 1000).toFixed(2) })`));
  console.log('errors', b.errors.length);
} finally { await b.close(); }
