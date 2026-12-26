// Keeps the current work in IndexedDB so that a closed tab loses nothing. One slot. The caller decides whether it runs at all.
// Pictures (background, reference, textures) can be a hundred times bigger than the rest and hardly ever change: each has a record of
// its own, written once, and the work only names them. A save while painting then costs the same with or without them.
import { collect, packAll, rebuild, decodeAssets } from './project.js';
import { usedAssets } from '../core/doc.js';
import { packNow } from './baked.js';
import { toBase64 } from './bytes.js';

// The storage is not dependable in the last moment of a page: a big record handed over while the page goes away often never
// arrives. So leaving also writes a "tail" to localStorage, which is immediate: the document and the blobs of the paint items
// that changed since the last full save (not baked paint: too big). Restoring puts the tail on top of the full save it was made for.
const TAIL_MAX = 4e6;
const marks = store => { const m = new Map(); for (const [id, s] of store.paint) m.set(id, [s.version, s.baked ? s.baked.rev : 0]); return m; };
const readTail = key => { try { const t = JSON.parse(localStorage.getItem(key) || 'null'); return t && typeof t === 'object' && t.doc && typeof t.paint === 'object' ? t : null; } catch { return null; } };
const dropTail = key => { try { localStorage.removeItem(key); } catch { /* no storage, no tail */ } };
let restored = { time: 0, carry: new Set(), pics: new Set() };     // what the page started from: the full save's time, the paint items a tail supplied, the pictures the full save has

const NAME = 'claycraft', STORE = 'autosave', KEY = 'current', PIC = 'picture:', RETRY = 60000, WAIT = 600, MAX_WAIT = 10000, SLICE = 5;   // ms

function connect(name) {
  return new Promise((ok, no) => {
    const q = indexedDB.open(name, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); };
    q.onerror = () => no(q.error); q.onblocked = () => no(new Error('the database is blocked'));
  });
}
async function tx(name, mode, fn) {
  const db = await connect(name);
  try { return await new Promise((ok, no) => { const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error || new Error('storage gave up')); }); }
  finally { db.close(); }
}

/** The storage: one piece of work under one name (tests use a name of their own). rec: { time, doc, paint, assets: { id: { name, dataURL } } } */
export function slot(name = NAME) {
  let there = new Map(), refused = -Infinity;     // the pictures known to be stored: id -> dataURL. refused: when they last did not fit
  const names = assets => { const o = {}; for (const id in assets) o[id] = { name: assets[id].name }; return o; };
  const write = (rec, pictures) => tx(name, 'readwrite', s => {
    const q = s.getAllKeys(); q.onsuccess = () => {      // asked every time: another tab may have cleared them away
      const have = new Set(q.result), { assets } = rec;
      for (const k of have) if (String(k).startsWith(PIC) && !Object.hasOwn(assets, k.slice(PIC.length))) s.delete(k);
      if (pictures) for (const id in assets) if (!have.has(PIC + id) || there.get(id) !== assets[id].dataURL) s.put({ name: assets[id].name, dataURL: assets[id].dataURL }, PIC + id);
      s.put({ ...rec, assets: names(assets) }, KEY);
    }; return q;
  });
  return {
    tail: name + '.tail', connect: () => connect(name),
    /** Resolves to { left: [ids] }: the pictures there was no room for. Everything else is stored; when even that fails it throws. */
    async put(rec) {
      rec = { ...rec, assets: rec.assets || {} }; const ids = Object.keys(rec.assets), fresh = ids.filter(id => there.get(id) !== rec.assets[id].dataURL), stored = list => { there = new Map(list.map(id => [id, rec.assets[id].dataURL])); };
      if (!fresh.length || performance.now() - refused > RETRY) {
        try { await write(rec, true); stored(ids); return { left: [] }; }
        catch (e) { if (!fresh.length) throw e; console.warn('[claycraft] autosave: trying without the new pictures', e); refused = performance.now(); }
      }
      await write(rec, false); stored(ids.filter(id => !fresh.includes(id))); return { left: fresh };
    },
    /** In the same breath, on an open connection: for a page that is going away. */
    putNow(db, rec) {
      const t = db.transaction(STORE, 'readwrite'), s = t.objectStore(STORE); for (const id in rec.assets) if (there.get(id) !== rec.assets[id].dataURL) s.put({ name: rec.assets[id].name, dataURL: rec.assets[id].dataURL }, PIC + id);
      s.put({ ...rec, assets: names(rec.assets) }, KEY);
      if (t.commit) t.commit();     // without it the storage waits for this page to answer, and a page that is going away never does
    },
    /** The record with its pictures in it, or undefined. patience: for the first answer only, big pictures may take their time. */
    async load(patience) {
      let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('storage does not answer')), patience); }), out = { result: undefined };
      const reading = tx(name, 'readonly', s => {
        const q = s.get(KEY); q.onsuccess = () => {
          clearTimeout(timer); const r = out.result = q.result, a = r && r.assets; if (!a || typeof a !== 'object') return;
          for (const id in a) if (a[id] && !a[id].dataURL) { const g = s.get(PIC + id); g.onsuccess = () => { if (g.result) { a[id] = g.result; there.set(id, g.result.dataURL); } }; }      // saves from before had the picture right here
        }; return out;
      });
      try { return await Promise.race([reading, late]); } finally { clearTimeout(timer); }
    },
  };
}

/** Load the last work into the store. Returns false when there was none, else { lost, damaged }: pictures and pieces of paint that could not be
 *  read. Only the storage gets a time limit: a big painting may take a while to unpack. */
export async function restore(app, patience = 4000, box = slot()) {
  const saved = await box.load(patience);
  let tail = readTail(box.tail); if (tail && tail.base !== (saved ? saved.time : 0)) tail = null;     // made for another full save: that one is newer (the save at leaving went through), or not ours
  if (!saved && !tail) return false;
  let raw = saved || { paint: {}, assets: {} };
  if (tail) { raw = { ...raw, doc: tail.doc, paint: { ...raw.paint }, assets: { ...raw.assets, ...tail.assets } }; for (const id in tail.paint) raw.paint[id] = { ...tail.paint[id], baked: saved && saved.paint && saved.paint[id] ? saved.paint[id].baked : undefined }; }
  const p = rebuild(raw), { map, failed } = await decodeAssets(p.assets), had = (saved && saved.assets) || {};
  app.store.load(p.doc, p.paint, map); restored = { time: saved ? saved.time : 0, carry: new Set(tail ? Object.keys(tail.paint) : []), pics: new Set(Object.keys(had).filter(id => had[id] && had[id].dataURL)) }; return { lost: p.lost + failed, damaged: p.damaged };
}
/** When to save next: soon after the last change, but at least every so often while paint keeps running. A document that takes long to save is saved less often. */
export const delays = cost => ({ wait: Math.min(10000, WAIT + 4 * cost), max: Math.min(60000, MAX_WAIT + 20 * cost) });
/** Start watching the store. put: where the snapshot goes (tests). */
export function watch(app, put = null, box = slot()) {
  put = put || box.put;
  let timer = 0, first = 0, running = null, again = false, complained = '', cost = 0, db = null, unsaved = false;
  let saved = { time: restored.time, marks: marks(app.store), pics: restored.pics }, carry = restored.carry;     // the last full save that is known to have arrived
  // Leaving the page (a refresh, a closed tab) gives no time for anything that waits: the save must be handed to the storage in
  // the same breath. So a connection is kept open, and the snapshot is packed at once (baked paint not compressed).
  if (typeof indexedDB !== 'undefined') box.connect().then(d => { db = d; d.onclose = () => { db = null; }; }, () => {});
  function saveNow() {
    if (!unsaved || !db) return false;
    try {
      const c = collect(app.store); for (const id in c.paint) { const o = c.paint[id]; if (o.field) o.baked = packNow(o.field); delete o.field; }
      box.putNow(db, { time: Date.now(), ...c });
      unsaved = false; return true;
    } catch (e) { console.warn('[claycraft] the last-moment autosave failed', e); return false; }
  }
  function saveTail() {
    if (!unsaved && !carry.size) return;
    try {
      const c = collect(app.store), paint = {};
      for (const id in c.paint) {
        const s = app.store.paint.get(id), was = saved.marks.get(id);
        if (was && was[0] === s.version && !carry.has(id)) continue;          // as the full save has it
        if ((was ? was[1] : 0) !== (s.baked ? s.baked.rev : 0)) continue;     // its baked paint changed too: the blobs alone would not fit the old baked paint
        paint[id] = { n: c.paint[id].n, f32: toBase64(c.paint[id].f32), u8: toBase64(c.paint[id].u8) };
      }
      const assets = {}; let size = 0; for (const id in c.assets) if (!saved.pics.has(id)) { assets[id] = c.assets[id]; size += c.assets[id].dataURL.length; }     // pictures the full save does not have yet: small ones fit
      const note = { base: saved.time, time: Date.now(), doc: c.doc, paint }; let text = JSON.stringify(size && size < TAIL_MAX ? { ...note, assets } : note);
      if (size && text.length > TAIL_MAX) text = JSON.stringify(note);
      if (text.length <= TAIL_MAX) localStorage.setItem(box.tail, text);
    } catch (e) { console.warn('[claycraft] the last-moment note failed', e); }
  }
  async function write() {
    const t = performance.now();
    const complain = (what, text) => { if (complained !== what) app.status(text, 'warn'); complained = what; };     // once, not at every save
    try {
      unsaved = false; const now = { time: Date.now(), marks: marks(app.store) }, c = collect(app.store), r = await put({ time: now.time, ...await packAll(c, SLICE) }), left = (r && r.left) || [];     // collect() is a snapshot: painting goes on while it is packed
      now.pics = new Set(Object.keys(c.assets).filter(id => !left.includes(id))); saved = now; carry = new Set(); dropTail(box.tail);
      if (left.length) complain('pictures', `Autosave has no room for ${left.length > 1 ? left.length + ' pictures' : 'a picture'} of this project; everything else is kept. Save the project to a file.`); else complained = '';
    } catch (e) { unsaved = true; console.warn('[claycraft] autosave failed', e); complain('all', 'Autosave is not working (' + (e && e.message || e) + '). Save the project to a file.'); }
    cost = performance.now() - t;
  }
  async function save() {
    clearTimeout(timer); timer = 0; first = 0;
    if (running) { again = true; return running; }
    running = write(); await running; running = null;
    if (again) { again = false; if (document.visibilityState === 'hidden') return save(); touch(); }     // leaving the page: no time to wait
  }
  const touch = () => { const now = performance.now(), d = delays(cost); if (!first) first = now; clearTimeout(timer); timer = setTimeout(save, Math.max(0, Math.min(d.wait, first + d.max - now))); };   // running paint fires all the time
  app.store.subscribe((kind, info) => { if (kind === 'doc' || kind === 'paint' || (kind === 'assets' && info && usedAssets(app.store.doc).has(info.id))) { unsaved = true; touch(); } });
  if (carry.size) { unsaved = true; touch(); }     // what the tail brought back is not in a full save yet
  // hidden: perhaps only another tab, so the ordinary save, at once. pagehide: the page is going, so everything at once.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && (unsaved || timer)) { saveTail(); save(); } });
  if (typeof addEventListener === 'function') addEventListener('pagehide', () => { saveTail(); saveNow(); });
  return { save, saveNow };
}
