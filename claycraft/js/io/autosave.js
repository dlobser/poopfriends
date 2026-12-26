// Keeps the current work in IndexedDB so that a closed tab loses nothing. One slot. The caller decides whether it runs at all.
import { collect, packAll, rebuild, decodeAssets } from './project.js';
import { packNow } from './baked.js';
import { toBase64 } from './bytes.js';

// The storage is not dependable in the last moment of a page: a big record handed over while the page goes away often never
// arrives. So leaving also writes a "tail" to localStorage, which is immediate: the document and the blobs of the paint items
// that changed since the last full save (not baked paint: too big). Restoring puts the tail on top of the full save it was made for.
const TAIL = 'claycraft.tail', TAIL_MAX = 4e6;
const marks = store => { const m = new Map(); for (const [id, s] of store.paint) m.set(id, [s.version, s.baked ? s.baked.rev : 0]); return m; };
const readTail = () => { try { const t = JSON.parse(localStorage.getItem(TAIL) || 'null'); return t && typeof t === 'object' && t.doc && typeof t.paint === 'object' ? t : null; } catch { return null; } };
const dropTail = () => { try { localStorage.removeItem(TAIL); } catch { /* no storage, no tail */ } };
let restored = { time: 0, carry: new Set() };     // what the page started from: the full save's time, and the paint items a tail supplied

const NAME = 'claycraft', STORE = 'autosave', KEY = 'current', WAIT = 600, MAX_WAIT = 10000, SLICE = 5;   // ms

function connect() {
  return new Promise((ok, no) => {
    const q = indexedDB.open(NAME, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); };
    q.onerror = () => no(q.error); q.onblocked = () => no(new Error('the database is blocked'));
  });
}
async function tx(mode, fn) {
  const db = await connect();
  try { return await new Promise((ok, no) => { const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error || new Error('storage gave up')); }); }
  finally { db.close(); }
}

/** Load the last work into the store. Returns true when there was some. Only the storage gets a time limit: a big painting may take a while to unpack. */
export async function restore(app, patience = 4000) {
  let timer; const saved = await Promise.race([tx('readonly', s => s.get(KEY)), new Promise((_, no) => { timer = setTimeout(() => no(new Error('storage does not answer')), patience); })]).finally(() => clearTimeout(timer));
  let tail = readTail(); if (tail && tail.base !== (saved ? saved.time : 0)) tail = null;     // made for another full save: that one is newer (the save at leaving went through), or not ours
  if (!saved && !tail) return false;
  let raw = saved || { paint: {}, assets: {} };
  if (tail) { raw = { ...raw, doc: tail.doc, paint: { ...raw.paint } }; for (const id in tail.paint) raw.paint[id] = { ...tail.paint[id], baked: saved && saved.paint && saved.paint[id] ? saved.paint[id].baked : undefined }; }
  const p = rebuild(raw), { map } = await decodeAssets(p.assets);
  app.store.load(p.doc, p.paint, map); restored = { time: saved ? saved.time : 0, carry: new Set(tail ? Object.keys(tail.paint) : []) }; return true;
}
/** When to save next: soon after the last change, but at least every so often while paint keeps running. A document that takes long to save is saved less often. */
export const delays = cost => ({ wait: Math.min(10000, WAIT + 4 * cost), max: Math.min(60000, MAX_WAIT + 20 * cost) });
/** Start watching the store. put: where the snapshot goes (tests). */
export function watch(app, put = rec => tx('readwrite', s => s.put(rec, KEY))) {
  let timer = 0, first = 0, running = null, again = false, complained = false, cost = 0, db = null, unsaved = false;
  let saved = { time: restored.time, marks: marks(app.store) }, carry = restored.carry;     // the last full save that is known to have arrived
  // Leaving the page (a refresh, a closed tab) gives no time for anything that waits: the save must be handed to the storage in
  // the same breath. So a connection is kept open, and the snapshot is packed at once (baked paint not compressed).
  if (typeof indexedDB !== 'undefined') connect().then(d => { db = d; d.onclose = () => { db = null; }; }, () => {});
  function saveNow() {
    if (!unsaved || !db) return false;
    try {
      const c = collect(app.store); for (const id in c.paint) { const o = c.paint[id]; if (o.field) o.baked = packNow(o.field); delete o.field; }
      const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put({ time: Date.now(), ...c }, KEY);
      if (t.commit) t.commit();     // without it the storage waits for this page to answer, and a page that is going away never does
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
      const text = JSON.stringify({ base: saved.time, time: Date.now(), doc: c.doc, paint });
      if (text.length <= TAIL_MAX) localStorage.setItem(TAIL, text);
    } catch (e) { console.warn('[claycraft] the last-moment note failed', e); }
  }
  async function write() {
    const t = performance.now();
    try { unsaved = false; const now = { time: Date.now(), marks: marks(app.store) }; await put({ time: now.time, ...await packAll(collect(app.store), SLICE) }); saved = now; carry = new Set(); dropTail(); complained = false; }     // collect() is a snapshot: painting goes on while it is packed
    catch (e) { unsaved = true; console.warn('[claycraft] autosave failed', e); if (!complained) app.status('Autosave is not working (' + (e && e.message || e) + '). Save the project to a file.', 'warn'); complained = true; }
    cost = performance.now() - t;
  }
  async function save() {
    clearTimeout(timer); timer = 0; first = 0;
    if (running) { again = true; return running; }
    running = write(); await running; running = null;
    if (again) { again = false; if (document.visibilityState === 'hidden') return save(); touch(); }     // leaving the page: no time to wait
  }
  const touch = () => { const now = performance.now(), d = delays(cost); if (!first) first = now; clearTimeout(timer); timer = setTimeout(save, Math.max(0, Math.min(d.wait, first + d.max - now))); };   // running paint fires all the time
  app.store.subscribe(kind => { if (kind === 'doc' || kind === 'paint') { unsaved = true; touch(); } });
  if (carry.size) { unsaved = true; touch(); }     // what the tail brought back is not in a full save yet
  // hidden: perhaps only another tab, so the ordinary save, at once. pagehide: the page is going, so everything at once.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && (unsaved || timer)) { saveTail(); save(); } });
  if (typeof addEventListener === 'function') addEventListener('pagehide', () => { saveTail(); saveNow(); });
  return { save, saveNow };
}
