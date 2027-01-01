// The kept song list, in the real page, on a made-up folder in the browser's own private file system (names made up):
// read once -> saved -> reload shows it WITHOUT walking the folder -> artists -> export -> refresh -> remove -> import -> its folder -> reload.
//   node dev/main-list.mjs
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more ? '  ' + more : '')); };
const ART = ['Aunt Mo', 'Big Trev', 'Captain Biscuit', 'The Wobblers', 'Salt & Vinegar'];
try {
  await b.size(1280, 720);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__walks = 0; { const v = FileSystemDirectoryHandle.prototype.values; FileSystemDirectoryHandle.prototype.values = function () { window.__walks++; return v.call(this); }; }` });
  await b.go(''); await b.until(`window.app.songs.list.length >= 3`, 20000);
  const made = JSON.parse(await b.run(`const root = await navigator.storage.getDirectory(); for await (const k of root.keys()) await root.removeEntry(k, { recursive: true });
    const top = await root.getDirectoryHandle('Made-up songs', { create: true });
    const put = async (dir, name) => { const f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write(name.endsWith('.lrc') ? '[00:01.00]la' : 'x'); await w.close(); };
    let n = 0; for (const artist of ${JSON.stringify(ART)}) { const d = await top.getDirectoryHandle(artist.replace('&', 'n'), { create: true }), deep = await d.getDirectoryHandle('Live', { create: true });
      for (let i = 0; i < 4; i++) { await put(d, artist + ' - Song ' + i + '.mp3'); await put(d, artist + ' - Song ' + i + (i % 2 ? '.cdg' : '.lrc')); n++; }
      await put(deep, 'XY123-0' + n % 9 + ' - ' + artist.split(' ').reverse().join(', ') + ' - Encore.mp3'); await put(deep, 'XY123-0' + n % 9 + ' - ' + artist.split(' ').reverse().join(', ') + ' - Encore.cdg'); n++; }
    await put(top, 'No Words At All.mp3'); n++; await put(top, 'Elsewhere - Far Words.mp3'); await put(await top.getDirectoryHandle('words', { create: true }), 'Elsewhere - Far Words.cdg'); n++;
    window.__top = top; window.showDirectoryPicker = async () => top; const v = await window.app.songs.addFolder(); return JSON.stringify({ wrote: n, id: v.id, count: v.count, busy: v.busy })`));
  check('a folder is read', made.count === made.wrote && !made.busy, JSON.stringify(made));
  await sleep(600);
  const one = JSON.parse(await b.run(`const a = window.app.songs, g = a.groups.find((x) => x.id === ${JSON.stringify(made.id)}), arts = a.artists(g.id);
    return JSON.stringify({ saved: g.saved > 0, walks: window.__walks, arts: arts.map((x) => [x.name, x.ids.length]), titles: arts[0].ids.map((id) => a.get(id).title), same: a.artists(g.id) === arts,
      find: a.search('wobblers').length, find2: a.search('trev encore').length, find3: a.search('mo aunt').length, none: a.search('zzzz').length })`));
  check('the list is saved', one.saved);
  check('artists: one folder for both spellings, no artist last', JSON.stringify(one.arts) === JSON.stringify([['Aunt Mo', 5], ['Big Trev', 5], ['Captain Biscuit', 5], ['Elsewhere', 1], ['Salt & Vinegar', 5], ['The Wobblers', 5], ['', 1]]), JSON.stringify(one.arts));
  check('an artist\'s songs by title', JSON.stringify(one.titles) === JSON.stringify(['Encore', 'Song 0', 'Song 1', 'Song 2', 'Song 3']), JSON.stringify(one.titles));
  check('artists are cached', one.same);
  check('search by artist', one.find === 5 && one.find2 === 1 && one.find3 === 5 && one.none === 0, JSON.stringify([one.find, one.find2, one.find3, one.none]));
  const exp = JSON.parse(await b.run(`const e = window.app.songs.exportList(${JSON.stringify(made.id)}); window.__exp = e.text; const d = JSON.parse(e.text); return JSON.stringify({ text: e.text, name: e.name, app: d.app, folder: d.folder, n: d.songs.length, row: d.songs.find((r) => /Far Words/.test(r[0])), bytes: e.text.length })`)), listText = exp.text; delete exp.text;
  check('export', exp.name === 'Made-up songs.pooraoke.json' && exp.app === 'pooraoke' && exp.n === made.wrote && exp.row[1] === 'words/Elsewhere - Far Words.cdg', JSON.stringify(exp));

  await b.go(''); await sleep(1500);
  const two = JSON.parse(await b.run(`const a = window.app.songs, g = a.groups.find((x) => !x.builtin), mine = a.list.filter((s) => !s.builtin); let played; try { const o = await a.open(mine.find((s) => /Far Words/.test(s.title)).id); played = { url: o.url.slice(0, 5), words: o.words && o.words.kind, bytes: o.words && o.words.bytes && o.words.bytes.byteLength }; o.release(); } catch (e) { played = String(e); }
    let lrc; try { const o = await a.open(mine.find((s) => s.kind === 'lrc').id); lrc = o.words && o.words.text; o.release(); } catch (e) { lrc = String(e); }
    return JSON.stringify({ n: mine.length, walks: window.__walks, busy: g.busy, locked: g.locked, saved: g.saved > 0, id: g.id, played, lrc, arts: a.artists(g.id).length })`));
  check('after a reload the songs are there and the folder was not read', two.n === made.wrote && two.walks === 0 && !two.busy && two.saved && two.id === made.id, JSON.stringify(two));
  check('a song of the kept list opens, with its words', two.played && two.played.url === 'blob:' && two.played.words === 'cdg' && two.played.bytes === 1 && two.lrc === '[00:01.00]la', JSON.stringify([two.played, two.lrc]));

  const three = JSON.parse(await b.run(`const a = window.app.songs, root = await navigator.storage.getDirectory(), top = await root.getDirectoryHandle('Made-up songs'); const f = await top.getFileHandle('Newcomer - Just Added.mp3', { create: true }), w = await f.createWritable(); await w.write('x'); await w.close();
    const before = window.__walks, ok = await a.refresh(${JSON.stringify(made.id)}), g = a.groups.find((x) => !x.builtin); return JSON.stringify({ ok, walks: window.__walks - before, n: g.count, busy: g.busy, has: a.search('newcomer').length })`));
  check('read the folder again: it is walked and the new song is there', three.ok && three.walks >= 12 && three.n === made.wrote + 1 && !three.busy && three.has === 1, JSON.stringify(three));

  const four = JSON.parse(await b.run(`const a = window.app.songs; await a.remove(${JSON.stringify(made.id)}); const gone = a.list.filter((s) => !s.builtin).length; const errs = [];
    for (const t of ['nonsense', '{"app":"other","songs":[]}', '{"app":"pooraoke","songs":[]}', '{"app":"pooraoke","songs":[["../../etc/passwd.mp3","","x","y"],["a.txt","","x","y"],[5]]}']) try { await a.importList(t); errs.push('took it'); } catch (e) { errs.push(e.message); }
    const v = await a.importList(${JSON.stringify(listText)}), needs = v.needsFolder, mine = a.list.filter((s) => !s.builtin); let first; window.showDirectoryPicker = async () => { throw new DOMException('no', 'AbortError'); };
    try { await a.open(mine[0].id); first = 'opened'; } catch (e) { first = e.message; }
    const root = await navigator.storage.getDirectory(), wrong = await root.getDirectoryHandle('Another place', { create: true }); window.showDirectoryPicker = async () => wrong; const no = await a.unlock(v.id), g1 = a.groups.find((x) => x.id === v.id), wrongFlag = g1.wrongFolder;
    window.showDirectoryPicker = async () => root; const yes = await a.unlock(v.id), g2 = a.groups.find((x) => x.id === v.id); let played; try { const o = await a.open(mine[3].id); played = o.url.slice(0, 5); o.release(); } catch (e) { played = String(e); }
    return JSON.stringify({ gone, errs, needs, n: mine.length, first, no, wrongFlag, yes, needsAfter: g2.needsFolder, played, id: v.id })`));
  check('a file that is not a list says so', four.errs.length === 4 && four.errs.every((e) => /not a Pooraoke song list|no songs in it/.test(e)), JSON.stringify(four.errs));
  check('import: the songs are there, waiting for their folder', four.gone === 0 && four.needs === true && four.n === made.wrote, JSON.stringify([four.gone, four.needs, four.n]));
  check('a song of a list with no folder asks for it', /need their folder/.test(four.first), four.first);
  check('the wrong folder is refused, the parent of the right one is taken', four.no === false && four.wrongFlag === true && four.yes === true && four.needsAfter === false && four.played === 'blob:', JSON.stringify(four));
  await b.go(''); await sleep(1500);
  const five = JSON.parse(await b.run(`const a = window.app.songs, g = a.groups.find((x) => !x.builtin), mine = a.list.filter((s) => !s.builtin); let played; try { const o = await a.open(mine[5].id); played = o.url.slice(0, 5); o.release(); } catch (e) { played = String(e); }
    return JSON.stringify({ n: mine.length, walks: window.__walks, needs: g.needsFolder, locked: g.locked, id: g.id, played, groups: a.groups.length })`));
  check('the imported list and its folder are still there after a reload, unread', five.n === made.wrote && five.walks === 0 && !five.needs && five.played === 'blob:' && five.id === four.id && five.groups === 2, JSON.stringify(five));
  const errors = b.errors.filter((e) => !/AbortError/.test(String(e))); check('no errors on the page', errors.length === 0, JSON.stringify(errors.slice(0, 5)).slice(0, 600));
  console.log(bad ? `${bad} FAILED` : 'all good');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
