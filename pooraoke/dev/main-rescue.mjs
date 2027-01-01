// The rescue of a list from an open page (js/songs/rescue.js), tried on a made-up folder in the browser's own private file system:
// 1. the page as it is now reads the folder, 2. the rescue saves its list, 3. (after the file named in argv[2] appears) the page is reloaded
// with whatever code is then on disk, and must show the songs at once WITHOUT walking the folder.   node dev/main-rescue.mjs <signal file>
import { existsSync } from 'node:fs';
import { open } from './browser.mjs';
const signal = process.argv[2], b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720); console.log('loaded', await b.go(''));
  await b.until(`window.app.songs.list.length >= 3`, 20000);
  console.log('made', await b.run(`const root = await navigator.storage.getDirectory(), top = await root.getDirectoryHandle('Made-up songs', { create: true });
    const put = async (dir, name) => { const f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write(name.endsWith('.lrc') ? '[ti:Tagged ' + name + ']\\n[00:01.00]la' : 'x'); await w.close(); };
    let n = 0; for (const artist of ['Aunt Mo', 'Big Trev', 'Captain Biscuit']) { const d = await top.getDirectoryHandle(artist, { create: true }), deep = await d.getDirectoryHandle('Live', { create: true });
      for (let i = 0; i < 4; i++) { await put(d, artist + ' - Song ' + i + '.mp3'); await put(d, artist + ' - Song ' + i + (i % 2 ? '.cdg' : '.lrc')); n++; }
      await put(deep, artist + ' - Encore.mp3'); await put(deep, artist + ' - Encore.cdg'); n++; }
    await put(top, 'Loose One - No Words.mp3'); n++; await put(top, 'Elsewhere - Far Words.mp3'); await put(await top.getDirectoryHandle('words', { create: true }), 'Elsewhere - Far Words.cdg'); n++;
    window.showDirectoryPicker = async () => top; const v = await window.app.songs.addFolder(); return JSON.stringify({ wrote: n, view: v })`));
  await b.until(`window.app.songs.groups.some((g) => !g.builtin && !g.busy && g.count > 0)`, 20000);
  console.log('read', await b.run(`const a = window.app.songs; return JSON.stringify({ groups: a.groups.map((g) => [g.name, g.count, g.busy]), mine: a.list.filter((s) => !s.builtin).length })`));
  console.log('rescue', await b.run(`const m = await import('/pooraoke/js/songs/rescue.js'); const out = await window.__pooraokeRescued; const box = [...document.body.children].at(-1).textContent;
    const db = await new Promise((ok) => { const r = indexedDB.open('pooraoke-songs'); r.onsuccess = () => ok(r.result); }), recs = await new Promise((ok) => { const q = db.transaction('folders').objectStore('folders').getAll(); q.onsuccess = () => ok(q.result); }); db.close();
    return JSON.stringify({ out, box, saved: recs.map((r) => ({ name: r.name, count: r.count, rows: r.list && r.list.songs.slice(0, 3), n: r.list && r.list.songs.length, far: r.list && r.list.songs.find((x) => /Far Words/.test(x[0])), tagged: r.list && r.list.songs.filter((x) => /^Tagged/.test(x[2])).length })) })`));
  console.log('errors', b.errors.slice(0, 6));
  if (signal) {
    console.log('waiting for', signal); for (let i = 0; i < 7200 && !existsSync(signal); i++) await sleep(1000);
    console.log('reloading with the code now on disk');
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__walks = 0; const v = FileSystemDirectoryHandle.prototype.values; FileSystemDirectoryHandle.prototype.values = function () { window.__walks++; return v.call(this); };` });
    console.log('loaded', await b.go('')); await sleep(2500);
    console.log('after reload', await b.run(`const a = window.app.songs, mine = a.list.filter((s) => !s.builtin); let played = null; try { const o = await a.open(mine.find((s) => /Far Words/.test(s.title)).id); played = { url: o.url.slice(0, 5), words: o.words && o.words.kind }; o.release(); } catch (e) { played = String(e); }
      return JSON.stringify({ groups: a.groups.map((g) => [g.name, g.count, g.busy, g.locked]), mine: mine.length, first: mine.slice(0, 3).map((s) => [s.title, s.artist, s.kind]), foldersWalked: window.__walks, played })`));
    console.log('errors', b.errors.slice(0, 6));
  }
} finally { await b.close(); }
