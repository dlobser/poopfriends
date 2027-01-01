// The song library: built-in songs, the visitor's folders, dropped files; opening a song and measuring it (CONTRACT.md, section 7).
//   createSongs({ onChange }) -> songs
// A group's `busy` is true while its folder is being read (`found`: sound files seen so far). A folder that has gone has `missing: true`.
// THE LIST IS KEPT (the owner, 2026-12-31: a remote drive took "a very llong time"; "definitely save the list - and make it
// exportable/importable"): a folder is read ONCE, its list of songs goes into the browser with the folder, and the next visit shows it
// without touching the drive. `saved` is when; `refresh(id)` reads the drive again; `exportList` / `importList` carry the list in a file.
// A list with no folder yet (imported) has `needsFolder: true`; a folder the browser wants permission for again has `locked: true`.
// Both show their songs, and the first song opened asks.
import { isSound, matters, pair, plain, readName, readTags, split, TYPES } from './names.js';
import { readPulse } from './pulse.js';
import { decode, listen } from './ear.js';
import { VERSION } from './measure.js';
import * as store from './store.js';

const OWN = new URL('../../songs/', import.meta.url), LIST = 1, STOP = Symbol('stop');
// not setTimeout: a tab that is hidden has its timers slowed to one a second (later one a minute), and a folder of 10,000 files took for ever
const pause = () => (typeof scheduler !== 'undefined' && scheduler.yield ? scheduler.yield() : new Promise((r) => { if (typeof MessageChannel === 'undefined') { setTimeout(r, 0); return; } const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }));
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const hash = (s) => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const order = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
function text(bytes) {
  const b = new Uint8Array(bytes); if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
const gone = (e) => (e?.name === 'NotFoundError' ? new Error('That file is not there any more.') : e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? new Error('The browser wants permission for that folder again.') : e instanceof Error ? e : new Error(String(e)));
/** one artist, however it is spelt: no capitals or accents, "The", "&" or "and", a guest ("feat. Somebody") left off, and the words in any
 *  order, because discs write "Surname, First name" where files write "First name Surname" (one song in nine of the owner's test folder) */
export function artistKey(a) {
  const w = plain(String(a).replace(/\s[([]?\b(feat|featuring|ft)\b\.?\s.*$/i, '')).split(' ').filter((x) => x && x !== 'the' && x !== 'and');
  return w.length ? w.sort().join(' ') : plain(a);
}
const pathOf = (f) => ((f.dir || '') + '/' + f.name).replace(/^\/+/, '');
const safe = (p) => typeof p === 'string' && p.length > 0 && p.length < 1000 && !/(^|\/)\.\.?(\/|$)|\\|^\/|\/$|\/\//.test(p);
/** rows of a saved list, from the browser or from a file: [[sound path, words path or '', title, artist], ...], only the ones that can be used */
function tidyRows(rows) {
  const out = []; if (!Array.isArray(rows)) return out;
  for (const r of rows) {
    if (!Array.isArray(r) || !safe(r[0]) || !isSound(r[0].slice(r[0].lastIndexOf('/') + 1))) continue;
    out.push([r[0], safe(r[1]) && /\.(cdg|lrc)$/i.test(r[1]) ? r[1] : '', typeof r[2] === 'string' ? r[2].slice(0, 300) : '', typeof r[3] === 'string' ? r[3].slice(0, 300) : '']); if (out.length >= 300000) break;
  }
  return out;
}

export function createSongs({ onChange } = {}) {
  const groups = new Map(), byId = new Map(), measured = new Map(), played = new Set(), jobs = []; let list = [], views = [], restoring = null, working = false, count = 0, lastPicked = null, told = 0, telling = 0;
  const shout = () => { told = clock(); clearTimeout(telling); telling = 0; try { onChange?.(); } catch (e) { console.warn('songs: onChange failed', e); } };
  const murmur = () => { if (telling) return; const wait = 300 - (clock() - told); if (wait <= 0) shout(); else telling = setTimeout(shout, wait); };
  function gather() {
    views = []; list = []; byId.clear();
    for (const g of groups.values()) { views.push(g.view); for (const s of g.songs) { list.push(s.song); byId.set(s.song.id, s); } }
    for (const id of played) if (!byId.has(id)) played.delete(id);
  }
  function group(id, name, more = {}) { const g = { view: { id, name, count: 0, builtin: false, locked: false, busy: false, missing: false, needsFolder: false, wrongFolder: false, saved: 0, found: 0 }, songs: [], files: [], handle: null, turn: 0, whole: false, made: new Map(), dirs: new Map(), ...more }; if (more.builtin) g.view.builtin = true; delete g.builtin; groups.set(id, g); return g; }
  const sort = (g) => { g.art = null; g.songs.sort((a, b) => order.compare(a.song.artist, b.song.artist) || order.compare(a.song.title, b.song.title)); };
  const label = (s) => { s.key = plain(s.song.title + ' ' + s.song.artist); s.art = s.song.artist ? artistKey(s.song.artist) || s.song.artist.toLowerCase() : ''; };
  const here = (g) => groups.get(g.view.id) === g;

  // ---- the list that is kept with the folder
  const rowsOf = (g) => g.songs.map((s) => [pathOf(s.sound), s.words ? pathOf(s.words) : '', s.song.title, s.song.artist]);
  async function save(g, partial = false) {
    if ((!g.handle && !g.view.needsFolder) || g.dead) return; const at = Date.now();
    const ok = await store.put('folders', g.view.id, { id: g.view.id, name: g.view.name, handle: g.handle || null, count: g.songs.length, at: g.at, list: { v: LIST, at, partial, songs: rowsOf(g) } });
    if (g.dead) { store.drop('folders', g.view.id); return; }
    if (!partial && here(g)) { g.view.saved = ok === undefined ? 0 : at; murmur(); }
  }
  /** a file of a folder by its path, without reading the folder: the way to a song of a kept list */
  async function handleOf(g, path) {
    const parts = path.split('/'), name = parts.pop(); let d = g.handle, key = '';
    for (const p of parts) { key += '/' + p; let n = g.dirs.get(key); if (!n) { n = await d.getDirectoryHandle(p); g.dirs.set(key, n); } d = n; }
    return d.getFileHandle(name);
  }
  async function reach(g, path, ask = true) {
    if (g.fileMap) { const f = g.fileMap.get(path); if (!f) { const e = new Error('gone'); e.name = 'NotFoundError'; throw e; } return f; }
    if (!g.handle) throw new Error('These songs need their folder: choose it first.');
    try { return await (await handleOf(g, path)).getFile(); }
    catch (e) {
      if (!ask || (e?.name !== 'NotAllowedError' && e?.name !== 'SecurityError') || !g.handle.requestPermission) throw e;
      let may = 'denied'; try { may = await g.handle.requestPermission({ mode: 'read' }); } catch { /* not from a tap: the same as no */ }
      if (may !== 'granted') throw e; if (g.view.locked) { g.view.locked = false; shout(); }
      return (await handleOf(g, path)).getFile();
    }
  }
  const fileAt = (g, p) => { const c = p.lastIndexOf('/'); return { name: p.slice(c + 1), dir: c < 0 ? '' : '/' + p.slice(0, c), get: (ask) => reach(g, p, ask) }; };
  /** rows -> g.songs, at once and without the drive */
  async function fromList(g, rows) {
    const out = [], ids = new Set(); let t = clock();
    for (const r of rows) {
      const id = `${g.view.id}:${hash('/' + r[0])}`; if (ids.has(id)) continue; ids.add(id);
      const named = r[2] ? null : readName(r[0].slice(r[0].lastIndexOf('/') + 1));
      const s = { song: { id, group: g.view.id, title: named ? named.title : r[2], artist: named ? named.artist : r[3] || '', kind: r[1] ? (/\.cdg$/i.test(r[1]) ? 'cdg' : 'lrc') : 'none', builtin: false }, sound: fileAt(g, r[0]), words: r[1] ? fileAt(g, r[1]) : null }; label(s); out.push(s);
      if (clock() - t > 12) { await pause(); t = clock(); }
    }
    g.turn++; g.made = new Map(); g.songs = out; sort(g); g.view.count = out.length;
  }

  /** files ([{ name, dir, get() }]) -> g.songs, in slices; then the tags inside the .lrc files. `interim`: the folder is still being read */
  async function build(g, files = g.files, interim = false) {
    const turn = ++g.turn, out = [], ids = new Set(), made = g.made; let t = clock();
    for (const p of pair(files)) {
      const path = (p.sound.dir || '') + '/' + p.sound.name; let s = made.get(path);
      if (!s || s.sound !== p.sound || s.words !== p.words) {
        let id = `${g.view.id}:${hash(path)}`; while (ids.has(id)) id += '+';
        s = { song: { id, group: g.view.id, ...readName(p.sound.name), kind: p.kind, builtin: false }, sound: p.sound, words: p.words }; label(s); made.set(path, s);
      }
      ids.add(s.song.id); out.push(s);
      if (clock() - t > 10) { await pause(); t = clock(); if (turn !== g.turn) return false; }
    }
    if (!here(g)) return false;
    g.songs = out; sort(g); g.view.count = out.length;
    if (interim) { gather(); shout(); return true; }
    g.view.busy = false; g.whole = true; gather(); shout(); save(g);
    const todo = out.filter((s) => s.song.kind === 'lrc'); let changed = false;
    await Promise.all([0, 1, 2, 3].map(async () => {
      for (let s; (s = todo.pop()) && turn === g.turn;) try { const f = await s.words.get(), tag = readTags(text(await f.slice(0, 2048).arrayBuffer())); if (tag.title || tag.artist) { if (tag.title) s.song.title = tag.title; if (tag.artist) s.song.artist = tag.artist; label(s); changed = true; } } catch { /* its name will do */ }
    }));
    if (changed && turn === g.turn && here(g)) { sort(g); gather(); shout(); save(g); }
    return true;
  }
  /** read the folder from the drive: six folders at a time (a drive far away answers slowly, not little), songs shown as they are found
   *  when there was no whole list yet, and what is found so far kept every 20 s so that a closed tab does not lose it all */
  const scan = (g) => (g.scanning ||= walk(g).finally(() => { g.scanning = null; }));
  async function walk(g) {
    const files = [], queue = [[g.handle, '', 0]], fresh = !g.whole; let sounds = 0, active = 0, fail = null, t = clock(), shown = clock(), kept = clock(), cost = 0, building = false;
    g.view.busy = true; g.view.missing = false; g.view.wrongFolder = false; g.view.found = 0; g.made = new Map(); g.dirs = new Map(); gather(); shout();
    const look = async ([dir, path, deep]) => {
      const mine = [];
      for await (const e of dir.values()) {
        if (g.dead) throw STOP;
        if (e.kind === 'directory') { if (deep < 12 && !e.name.startsWith('.')) queue.push([e, path + '/' + e.name, deep + 1]); }
        else if (matters(e.name)) { mine.push({ name: e.name, dir: path, get: () => e.getFile() }); if (isSound(e.name)) sounds++; }
        if (clock() - t > 40) { g.view.found = sounds; murmur(); await pause(); t = clock(); }
      }
      for (const f of mine) files.push(f); g.view.found = sounds; murmur();      // a folder's files go in together: a sound and its words are never apart
      if (fresh && !building && sounds > g.songs.length && clock() - shown > Math.max(2500, cost * 25)) {
        building = true; const t0 = clock(); try { await build(g, files, true); } finally { building = false; cost = clock() - t0; shown = clock(); }
        if (clock() - kept > 20000 && !fail) { kept = clock(); save(g, true); }
      }
    };
    await new Promise((done) => {
      const next = () => {
        while (!fail && active < 6 && queue.length) { const job = queue.pop(); active++; look(job).catch((e) => { if (e === STOP || job[2] === 0) fail = e; }).finally(() => { active--; next(); }); }
        if (!active && (fail || !queue.length)) done();
      };
      next();
    });
    g.view.found = sounds;
    if (fail === STOP || !here(g)) return false;
    if (!fail && !sounds && g.songs.length) fail = { name: 'NotFoundError' };      // a drive that is not there can look like an empty folder: the list stays
    if (fail) { g.view.busy = false; if (fail?.name === 'NotAllowedError' || fail?.name === 'SecurityError') g.view.locked = true; else g.view.missing = true; gather(); shout(); return false; }
    g.view.locked = false; g.files = files; return build(g);
  }

  async function builtin() {
    let index; try { const r = await fetch(new URL('index.json', OWN)); if (!r.ok) return; index = await r.json(); } catch { return; }
    if (!Array.isArray(index) || !index.length) return;
    const g = groups.get('own') || group('own', 'Poop Friends originals', { builtin: true });
    g.songs = index.filter((e) => e && e.id && e.file).map((e) => { const s = { song: { id: 'own:' + e.id, group: 'own', title: e.title || e.id, artist: e.artist || '', kind: e.lrc ? 'lrc' : 'none', builtin: true, seconds: +e.seconds || 0 }, own: e }; label(s); return s; });
    g.view.count = g.songs.length; gather(); shout();
  }
  async function folders() {
    const kept = (await store.all('folders')).filter((k) => k && k.id && (k.handle?.values || k.list?.songs?.length)).sort((a, b) => (a.at || 0) - (b.at || 0)), scans = [];
    for (const k of kept) {
      if (groups.has(k.id)) continue; const g = group(k.id, k.name, { handle: k.handle?.values ? k.handle : null, at: k.at }); g.view.count = k.count || 0;
      let may = 'prompt'; if (g.handle) try { may = (await g.handle.queryPermission?.({ mode: 'read' })) ?? 'granted'; } catch { /* ask again */ }
      const rows = tidyRows(k.list?.songs);
      if (rows.length) { await fromList(g, rows); g.whole = !k.list.partial; g.view.saved = g.whole ? k.list.at || 0 : 0; }
      if (!g.handle) g.view.needsFolder = true; else if (may !== 'granted') g.view.locked = true; else if (!g.whole) scans.push(g);
      gather(); shout();
    }
    for (const g of scans) await scan(g);
  }
  /** an imported list gets its folder. Not the right one (or its parent): `wrongFolder` */
  async function link(g, given) {
    if (typeof window === 'undefined') return false; g.view.wrongFolder = false;
    if (!given && !window.showDirectoryPicker) {
      const fs = await pick(); if (!fs) return false; const map = new Map(); for (const f of fs) map.set((f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, f);
      if (!g.songs.slice(0, 40).some((s) => map.has(pathOf(s.sound)))) { g.view.wrongFolder = true; shout(); return false; }
      g.fileMap = map; g.view.needsFolder = false; shout(); return true;
    }
    let h = given; if (!h) try { h = await window.showDirectoryPicker({ id: 'pooraoke', mode: 'read' }); } catch { return false; }
    const fits = async (dir) => { const old = [g.handle, g.dirs]; g.handle = dir; g.dirs = new Map(); for (const s of g.songs.slice(0, 4)) try { await handleOf(g, pathOf(s.sound)); return true; } catch { /* the next one */ } [g.handle, g.dirs] = old; return false; };
    let ok = await fits(h); if (!ok) try { ok = await fits(await h.getDirectoryHandle(g.view.name)); } catch { /* not its parent either */ }
    if (!ok) { g.view.wrongFolder = true; shout(); return false; }
    g.view.needsFolder = false; g.view.locked = false; g.at ||= Date.now(); shout(); await save(g, !g.whole); return true;
  }

  /** an <input webkitdirectory> for browsers with no folder picker */
  function pick() {
    return new Promise((ok) => {
      const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.webkitdirectory = true; i.style.display = 'none'; document.body.append(i);
      const end = (v) => { i.remove(); ok(v); };
      i.onchange = () => { const f = Array.from(i.files); end(f.length ? f : null); }; i.oncancel = () => end(null); i.click();
    });
  }
  const choose = async () => { const f = await pick(); return f ? songs.addFiles(f, f[0].webkitRelativePath?.split('/')[0] || 'A folder') : null; };

  const wrap = (f, dir) => ({ name: f.name, dir: dir ?? (f.webkitRelativePath || '').split('/').slice(0, -1).join('/'), get: async () => f });
  async function unpack(entry, dir, out) {
    if (entry.isFile) { if (matters(entry.name)) out.push({ name: entry.name, dir, get: () => new Promise((ok, no) => entry.file(ok, no)) }); return; }
    const r = entry.createReader(); for (;;) { const some = await new Promise((ok, no) => r.readEntries(ok, no)); if (!some.length) break; for (const e of some) await unpack(e, dir + '/' + entry.name, out); murmur(); }
  }

  const file = async (s, which, ask = true) => { try { const f = await s[which].get(ask), type = TYPES[split(s[which].name)[1]]; return which === 'sound' && type && f.type !== type ? new File([f], f.name, { type, lastModified: f.lastModified }) : f; } catch (e) { throw gone(e); } };
  const own = async (name, how) => { const r = await fetch(new URL(name, OWN)); if (!r.ok) throw new Error('A built-in song is missing a file.'); return r[how](); };

  async function hear(s) {      // -> pulseData
    let key, bytes;
    if (s.own) {
      if (s.own.pulse) try { const d = readPulse(await own(s.own.pulse, 'json')); if (d) return d; } catch { /* measure it, then */ }
      key = `${VERSION}|own|${s.own.file}|${s.own.seconds || 0}`;
    } else { const f = await file(s, 'sound', false); key = `${VERSION}|${f.name}|${f.size}|${f.lastModified}`; bytes = () => f.arrayBuffer(); }
    const old = readPulse(await store.get('pulses', key)); if (old) return old;
    const { samples, rate } = await decode(await (bytes ? bytes() : own(s.own.file, 'arrayBuffer'))), d = await listen(samples, rate);
    await store.put('pulses', key, d); return d;
  }
  async function work() {      // one at a time, the last one asked for first: that is the one somebody waits for
    if (working) return; working = true;
    for (let j; (j = jobs.pop());) try { j.ok(await hear(j.s)); } catch (e) { j.no(gone(e)); }
    working = false;
  }

  const songs = {
    get groups() { return views; },
    get list() { return list; },
    get: (id) => byId.get(id)?.song || null,
    /** ids of the songs whose title and artist hold every word typed; the ones where each word typed BEGINS a word come first */
    search(what) {
      const w = plain(what).split(' ').filter(Boolean), first = [], rest = []; if (!w.length) return list.map((x) => x.id); const lead = w.map((x) => ' ' + x);
      for (const s of list) { const k = byId.get(s.id).key; if (!w.every((x) => k.includes(x))) continue; const sp = ' ' + k; (lead.every((x) => sp.includes(x)) ? first : rest).push(s.id); }
      return rest.length ? first.concat(rest) : first;
    },
    restore: () => (restoring ||= Promise.all([builtin().then(() => { if (groups.has('own')) { const g = groups.get('own'); groups.delete('own'); const rest = [...groups]; groups.clear(); groups.set('own', g); for (const [k, v] of rest) groups.set(k, v); gather(); shout(); } }), folders()]).then(() => {})),
    /** the artists of one group, by name: [{ key, name, ids }], the songs of each by title; songs with no artist last, under key '' */
    artists(id) {
      const g = groups.get(id); if (!g) return []; if (g.art) return g.art;
      const by = new Map();
      for (const s of g.songs) { let e = by.get(s.art); if (!e) by.set(s.art, e = { key: s.art, name: '', ids: [], of: [], n: new Map() }); e.of.push(s); e.n.set(s.song.artist, (e.n.get(s.song.artist) || 0) + 1); }
      const out = [];
      for (const e of by.values()) {
        let most = 0; for (const [name, n] of e.n) if (n > most || (n === most && e.name.includes(',') && !name.includes(','))) { most = n; e.name = name; }
        if (e.n.size > 1) e.of.sort((a, b) => order.compare(a.song.title, b.song.title));
        out.push({ key: e.key, name: e.key ? e.name : '', ids: e.of.map((s) => s.song.id) });
      }
      const by1 = (n) => n.replace(/^the\s+(?=\S)/i, ''); out.sort((a, b) => (!a.key) - (!b.key) || order.compare(by1(a.name), by1(b.name)));
      return (g.art = out);
    },
    /** read a folder from the drive again (slow on a drive far away; the list stays up meanwhile) */
    async refresh(id) {
      const g = groups.get(id); if (!g || !g.handle) return false;
      try { if (g.handle.requestPermission && (await g.handle.queryPermission?.({ mode: 'read' })) !== 'granted' && await g.handle.requestPermission({ mode: 'read' }) !== 'granted') return false; } catch { return false; }
      g.view.locked = false; return scan(g);
    },
    /** the list of one folder as a file: { name, text }, or null when there is nothing that a file could carry */
    exportList(id) {
      const g = groups.get(id); if (!g || g.view.builtin || !g.songs.length || (!g.handle && !g.view.needsFolder && !g.fileMap)) return null;
      const name = (g.view.name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() || 'songs') + '.pooraoke.json';
      return { name, text: `{"app":"pooraoke","what":"song list","v":${LIST},"folder":${JSON.stringify(g.view.name)},"saved":${g.view.saved || Date.now()},"partial":${!g.whole},"songs":[\n${rowsOf(g).map((r) => JSON.stringify(r)).join(',\n')}\n]}\n` };
    },
    /** a list from a file -> its group. It joins the folder of the same name when there is one, else it waits for its folder (`needsFolder`) */
    async importList(what) {
      let d; try { d = JSON.parse(String(what).replace(/^\uFEFF/, '')); } catch { throw new Error('That file is not a Pooraoke song list.'); }
      if (!d || d.app !== 'pooraoke' || !Array.isArray(d.songs)) throw new Error('That file is not a Pooraoke song list.');
      const rows = tidyRows(d.songs); if (!rows.length) throw new Error('That list has no songs in it.');
      const name = String(d.folder || 'A saved list').slice(0, 120), same = [...groups.values()].filter((x) => x.view.name === name && (x.handle || x.view.needsFolder));
      let g = same.length === 1 ? same[0] : null;
      if (!g) { const at = Date.now(); g = group('i' + at.toString(36) + Math.random().toString(36).slice(2, 6), name, { at }); g.view.needsFolder = true; }
      await fromList(g, rows); g.whole = !d.partial; gather(); shout(); await save(g, !g.whole); return g.view;
    },
    async addFolder() {
      if (typeof window === 'undefined') return null; if (!window.showDirectoryPicker) return choose();
      let handle; try { handle = await window.showDirectoryPicker({ id: 'pooraoke', mode: 'read' }); } catch (e) { if (e?.name === 'AbortError') return null; return choose(); }
      return songs.addHandle(handle);
    },
    /** a folder the browser gave a handle for (the picker, or a folder dropped on the page) */
    async addHandle(handle, g0) {
      for (const g of groups.values()) if (g !== g0 && g.handle && await g.handle.isSameEntry(handle).catch(() => false)) { if (g0) { g0.dead = true; groups.delete(g0.view.id); gather(); shout(); } g.handle = handle; g.view.locked = false; if (g.whole && !g.view.missing) { gather(); shout(); return g.view; } await scan(g); return g.view; }
      for (const g of groups.values()) if (g !== g0 && g.view.needsFolder && g.view.name === handle.name && await link(g, handle)) { if (g0) { g0.dead = true; groups.delete(g0.view.id); gather(); shout(); } return g.view; }      // a list that was waiting for exactly this folder
      const at = Date.now(), g = g0 || group('f' + at.toString(36) + Math.random().toString(36).slice(2, 6), handle.name || 'A folder', { at });
      g.handle = handle; g.at ||= at; gather(); shout(); await scan(g); return g.view;
    },
    /** -> the group at once (it fills while folders are read: `await group.ready`), or null when there is no sound in it */
    addFiles(what, name) {
      const items = what?.items && what.files ? what.items : what, loose = [], entries = []; let hand = null;
      if (what?.items && what.files && !what.items.length) loose.push(...what.files);
      else for (const i of Array.from(items || [])) { if (typeof i?.webkitGetAsEntry === 'function') { if (i.kind !== 'file') continue; const e = i.webkitGetAsEntry(), f = e?.isDirectory ? null : i.getAsFile(); if (f) loose.push(f); else if (e) { entries.push(e); if (e.isDirectory && typeof i.getAsFileSystemHandle === 'function') try { hand = i.getAsFileSystemHandle(); hand.catch(() => {}); } catch { hand = null; } } } else if (i?.name) loose.push(i); }
      const files = loose.filter((f) => matters(f.name)).map((f) => wrap(f)), one = !files.length && entries.length === 1 ? entries[0].name : null, title = name || one;
      const old = title ? null : groups.get('drop'); if (!entries.length && !files.length) return null; if (!entries.length && !old && !files.some((f) => isSound(f.name))) return null;
      const whole = hand && entries.length === 1 && !files.length && !old;      // one folder, and the browser can remember it: an id of its own, like a chosen folder
      const g = old || group(whole ? 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : title ? 'd' + (++count) : 'drop', title || 'Dropped here'); g.view.busy = true; gather(); shout();
      const ready = (async () => {
        if (whole) { let h = null; try { h = await hand; } catch { /* then the old way */ } if (h && h.kind === 'directory' && h.values) { const v = await songs.addHandle(h, g); if (!g.view.count && here(g) && !g.view.locked && !g.view.missing) await songs.remove(g.view.id); return v; } }
        for (const e of entries) try { await unpack(e, '', files); } catch { /* what could be read is there */ }
        const seen = new Set(files.map((f) => f.dir + '/' + f.name)); g.files = g.files.filter((f) => !seen.has(f.dir + '/' + f.name)).concat(files);
        await build(g); if (!g.view.count && groups.get(g.view.id) === g) { groups.delete(g.view.id); gather(); shout(); }
        return g.view;
      })();
      Object.defineProperty(g.view, 'ready', { value: ready, enumerable: false, configurable: true }); return g.view;
    },
    async unlock(id) {
      const g = groups.get(id); if (!g) return false; if (g.view.needsFolder) return link(g);
      if (!g.view.locked && !g.view.missing) return true; if (!g.handle) return false;
      try { if (g.handle.requestPermission && await g.handle.requestPermission({ mode: 'read' }) !== 'granted') return false; } catch { return false; }
      g.view.locked = false; if (g.whole && !g.view.missing) { shout(); return true; }      // its list is here already: nothing to read
      return scan(g);
    },
    async remove(id) { const g = groups.get(id); if (!g || g.view.builtin) return; g.turn++; g.dead = true; groups.delete(id); gather(); shout(); await store.drop('folders', id); },
    async open(id) {
      const s = byId.get(id); if (!s) throw new Error('That song is not in the library any more.');
      if (s.own) { let words = null; if (s.own.lrc) try { words = { kind: 'lrc', text: await own(s.own.lrc, 'text') }; } catch { /* it plays without */ } // the whole file, as a blob: a server that does not answer range requests (python's, the one this site is tried on at home) leaves the player
        // unable to jump about in a plain address, and a song from the visitor's own folder is a blob too
        let url = new URL(s.own.file, OWN).href, mine = false; try { url = URL.createObjectURL(await own(s.own.file, 'blob')); mine = true; } catch { /* then the address itself */ }
        return { song: s.song, url, words, release() { if (mine && url) URL.revokeObjectURL(url); url = null; } }; }
      const g = groups.get(s.song.group);
      if (g?.view.needsFolder && !(await link(g))) throw new Error(g.view.wrongFolder ? `That folder does not hold these songs. Choose the folder called “${g.view.name}”.` : 'These songs need their folder: choose it first.');
      const f = await file(s, 'sound'); let words = null;
      if (s.words) try { const b = await (await file(s, 'words')).arrayBuffer(); words = s.song.kind === 'cdg' ? { kind: 'cdg', bytes: b } : { kind: 'lrc', text: text(b) }; } catch (e) { console.warn('songs: the words of this song could not be read'); }
      let url = URL.createObjectURL(f); return { song: s.song, url, words, release() { if (url) URL.revokeObjectURL(url); url = null; } };
    },
    measure(id) {
      const s = byId.get(id); if (!s) return Promise.reject(new Error('That song is not in the library any more.'));
      const j = jobs.findIndex((x) => x.s === s); if (j >= 0) jobs.push(jobs.splice(j, 1)[0]);      // asked again: now it is wanted sooner
      if (measured.has(id)) return measured.get(id);
      const p = new Promise((ok, no) => jobs.push({ s, ok, no })); measured.set(id, p); p.then(() => { if (measured.size > 12) measured.delete(measured.keys().next().value); }, () => measured.delete(id)); work(); return p;
    },
    random(not) {
      const can = list.filter((s) => { const v = groups.get(s.group)?.view; return !v || !(v.locked || v.needsFolder || v.missing); });      // nobody is there to answer a question about a folder
      if (!can.length) return null; let left = can.filter((s) => !played.has(s.id) && s.id !== not);
      if (!left.length) { played.clear(); left = can.filter((s) => s.id !== not && s.id !== lastPicked); if (!left.length) left = can; }
      const s = left[Math.floor(Math.random() * left.length)]; played.add(s.id); lastPicked = s.id; return s.id;
    },
  };
  return songs;
}
