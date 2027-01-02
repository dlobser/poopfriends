// Where cards live: this browser's IndexedDB ('poocards'), or memory where that is refused (private windows); one-file saving; and links.
import { createOwn } from './own.js';
import { normalize, uid, clone, FACE_IDS } from '../core/model.js';
import { pack, unpackRaw } from './link.js';
export { createHistory } from './history.js';

const MAIN = ['cards', 'thumbs', 'pictures'], FULL = 'There is no room left to save in this browser. Use "Save a file" to keep this card.', LOST = 'This browser would not save the card. Use "Save a file" to keep it.';
const why = (e) => new Error(e && e.name === 'QuotaExceededError' ? FULL : LOST, { cause: e });
const NOT_OURS = 'That file is not a Card Shop card.', BROKEN = 'That card file is damaged and cannot be opened.';

function openStore(name, onlose, STORES = MAIN) {
  const mem = Object.fromEntries(STORES.map((s) => [s, new Map()])); let kept = true;
  const db = new Promise((yes) => {
    const no = () => { if (!kept) return; kept = false; yes(null); queueMicrotask(onlose); };
    try {
      if (typeof indexedDB === 'undefined' || !indexedDB) return no();
      const slow = setTimeout(no, 5000), r = indexedDB.open(name, 1);      // some private windows never answer
      r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
      r.onerror = () => { clearTimeout(slow); no(); };
      r.onsuccess = () => { clearTimeout(slow); if (!kept) return r.result.close(); r.result.onversionchange = () => r.result.close(); yes(r.result); };
    } catch { no(); }
  });
  /** one transaction over some stores; f(store) may return a request, whose result is the answer */
  const run = async (stores, mode, f) => { const d = await db; return new Promise((yes, no) => { let q; const t = d.transaction(stores, mode); t.oncomplete = () => yes(q && q.result); t.onerror = t.onabort = () => no(t.error || (q && q.error) || new Error('stopped')); q = f((s) => t.objectStore(s)); }); };
  const kinds = (rows) => [...new Set(rows.map((r) => r[0]))];
  return {
    ready: db, get kept() { return kept; },
    async get(s, k) { return (await db) ? run([s], 'readonly', (o) => o(s).get(k)) : mem[s].get(k); },
    async all(s) { return (await db) ? run([s], 'readonly', (o) => o(s).getAll()) : [...mem[s].values()]; },
    async keys(s) { return (await db) ? run([s], 'readonly', (o) => o(s).getAllKeys()) : [...mem[s].keys()]; },
    async put(rows) { if (await db) await run(kinds(rows), 'readwrite', (o) => { for (const [s, k, v] of rows) o(s).put(v, k); }); else for (const [s, k, v] of rows) mem[s].set(k, v); },
    async del(rows) { if (!rows.length) return; if (await db) await run(kinds(rows), 'readwrite', (o) => { for (const [s, k] of rows) o(s).delete(k); }); else for (const [s, k] of rows) mem[s].delete(k); },
  };
}

const keysOf = (card) => FACE_IDS.flatMap((f) => (card.faces?.[f]?.items || []).filter((i) => i.t === 'pnt' && i.key).map((i) => i.key));
const ownKeys = (card) => FACE_IDS.flatMap((f) => (card.faces?.[f]?.items || []).filter((i) => i.t === 'pic').map((i) => i.key));
const toBlob = (c, type = 'image/png', q) => (c instanceof Blob ? Promise.resolve(c) : c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error('The picture could not be saved.'))), type, q)));
const toUrl = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return `data:${blob.type || 'image/png'};base64,${btoa(s)}`; };
const fromUrl = (url) => { const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(url); return m ? new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] }) : null; };

/** name: the database (tests use their own). roomFor: how many pixels of opened pictures are kept in memory. */
export function createIO({ name = 'poocards', roomFor = 90e6 } = {}) {
  const io = { onproblem: null }, tell = (m) => { if (io.onproblem) io.onproblem(m); };
  const store = openStore(name, () => tell('This browser will not keep cards after you close the page. Use "Save a file" to keep one.'));

  /* ---------- pictures: PNGs in the store, a few of them opened up in memory */
  const open = new Map(), asked = new Map(), gone = new Set(), spare = new Map();      // open: key -> picture, the last used at the end; spare: what the store had no room for
  const area = (p) => p.width * p.height;
  const keep = (key, pic) => { open.delete(key); open.set(key, pic); let sum = 0; for (const p of open.values()) sum += area(p); for (const [k, p] of open) { if (sum <= roomFor || k === key) break; sum -= area(p); open.delete(k); } return pic; };
  const images = io.images = {
    onload: null,
    /** keep a picture; answers its key. A store that is full does not lose it: it stays in memory and io.onproblem is told. */
    async put(pic, key = uid('p')) {
      const blob = await toBlob(pic); gone.delete(key); asked.delete(key);
      if (pic instanceof Blob) open.delete(key); else keep(key, pic);
      try { await store.put([['pictures', key, blob]]); spare.delete(key); } catch (e) { spare.set(key, blob); tell(why(e).message); }
      return key;
    },
    async get(key) {
      if (open.has(key)) return keep(key, open.get(key));
      if (!key || gone.has(key)) return null;
      if (!asked.has(key)) {
        const job = (async () => { let p = null; try { const b = await images.blob(key); p = b ? await createImageBitmap(b) : null; } catch { /* not a picture */ } if (asked.get(key) === job) { asked.delete(key); if (p) keep(key, p); else gone.add(key); } return p; })();
        asked.set(key, job);
      }
      return asked.get(key);
    },
    /** the picture if it is open now; otherwise null, and images.onload(key) when it is */
    now(key) {
      if (open.has(key)) return keep(key, open.get(key));
      if (key && !gone.has(key) && !asked.has(key)) images.get(key).then((p) => { if (p && images.onload) images.onload(key); });
      return null;
    },
    /** the picture as it is stored (a PNG blob), or null */
    async blob(key) { if (/^own\./.test(key)) return io.own.blob(key); return spare.get(key) || (await store.get('pictures', key).catch(() => null)) || null; },
    async remove(key) { open.delete(key); asked.delete(key); spare.delete(key); gone.add(key); await store.del([['pictures', key]]).catch(() => {}); },
  };

  /* ---------- pictures of the maker's own (own.js): in a database of their own, so that the cards' one need not change */
  io.own = createOwn({ open: () => openStore(name + '-own', () => {}, ['pics']), why, uid, onput: (key) => { gone.delete(key); } });

  /* ---------- cards */
  const thumbOf = async (c) => { if (!c) return null; try { return typeof c === 'string' ? c : await toUrl(await toBlob(c, 'image/jpeg', 0.82)); } catch { return null; } };
  io.cards = {
    /** newest first. thumb: a data: address for an <img>, or null */
    async list() { const [cards, keys, thumbs] = await Promise.all([store.all('cards'), store.keys('thumbs'), store.all('thumbs')]), T = new Map(keys.map((k, i) => [k, thumbs[i]])); return cards.map((c) => ({ id: c.id, name: c.name, changed: c.changed, thumb: T.get(c.id) || null })).sort((a, b) => b.changed - a.changed); },
    async load(id) { const c = await store.get('cards', id).catch(() => null); return c ? normalize(c) : null; },
    /** thumb: a small canvas, or nothing to leave the old one. Rejects with words to show when the browser has no room. */
    async save(card, thumb) { const c = clone(card), t = await thumbOf(thumb), rows = [['cards', c.id, c]]; if (t) rows.push(['thumbs', c.id, t]); try { await store.put(rows); } catch (e) { throw why(e); } },
    /** the card, its thumb, and the pictures no other card uses */
    async remove(id) {
      const all = await store.all('cards'), mine = all.find((c) => c.id === id), others = new Set(all.filter((c) => c.id !== id).flatMap(keysOf));
      await store.del([['cards', id], ['thumbs', id]]); for (const k of mine ? keysOf(mine) : []) if (!others.has(k)) await images.remove(k);
      if (io.cards.last() === id) io.cards.setLast(null);
    },
    last() { try { return localStorage.getItem(name + '.last') || null; } catch { return null; } },
    setLast(id) { try { if (id) localStorage.setItem(name + '.last', id); else localStorage.removeItem(name + '.last'); } catch { /* no matter */ } },
  };
  /** throw away pictures no saved card uses (paint that was painted over). Only at the start, before a card is opened: undo may still want them later. */
  io.tidy = async () => { const cards = await store.all('cards'); io.own.tidy(new Set(cards.flatMap(ownKeys))).catch(() => {}); const used = new Set(cards.flatMap(keysOf)), old = (await store.keys('pictures')).filter((k) => !used.has(k)); await store.del(old.map((k) => ['pictures', k])); return old.length; };
  io.ready = store.ready.then(() => {});
  Object.defineProperty(io, 'kept', { get: () => store.kept });      // false: nothing outlives the page

  /** give a card pictures of its own: want(key) answers a data address or nothing, and a layer without a picture (or automatic paint) goes */
  async function adopt(card, want) {
    const keys = new Map();
    for (const f of FACE_IDS) {
      const out = [];
      for (const it of card.faces[f].items) {
        if (it.t === 'pnt' && it.key) {
          if (!keys.has(it.key)) { const u = want(it.key), b = typeof u === 'string' ? fromUrl(u) : null; keys.set(it.key, b ? await images.put(b) : null); }
          it.key = keys.get(it.key); if (!it.key && !it.auto) continue;
        }
        // the maker's own picture: put it with theirs, or find it there already; without it there is nothing to show
        if (it.t === 'pic') { const u = want(it.key), b = typeof u === 'string' ? fromUrl(u) : null, r = b ? await io.own.keep(b, { name: it.name }).catch(() => null) : await io.own.get(it.key); if (!r) continue; it.key = r.key; it.w = r.w; it.h = r.h; }
        out.push(it);
      }
      card.faces[f].items = out;
    }
    return card;
  }
  /* ---------- one file */
  io.file = {
    async save(card) {
      const pictures = {}; for (const k of new Set([...keysOf(card), ...ownKeys(card)])) { const b = await images.blob(k); if (b) pictures[k] = await toUrl(b); }
      return new Blob([JSON.stringify({ app: 'poocard', v: 1, card, pictures })], { type: 'application/json' });
    },
    /** a file (or blob) -> a fresh card, never the one already in the store. Rejects with words to show. */
    async open(file) {
      if (!file || !file.size || file.size > 120e6) throw new Error(NOT_OURS);
      let d; try { d = JSON.parse(await file.text()); } catch { throw new Error(NOT_OURS); }
      if (!d || d.app !== 'poocard') throw new Error(NOT_OURS);
      if (!d.card || !d.card.faces || !d.card.faces.front || !Array.isArray(d.card.faces.front.items)) throw new Error(BROKEN);
      const card = normalize(d.card), has = d.pictures && typeof d.pictures === 'object' ? d.pictures : {}; card.id = uid('c'); card.changed = Date.now();
      return adopt(card, (k) => (Object.hasOwn(has, k) ? has[k] : null));
    },
  };
  /* ---------- links */
  io.link = {
    pack,
    async unpack(str) { const r = await unpackRaw(str); return r && adopt(r.card, (k) => r.pictures[+k.slice(5)]); },
  };
  return io;
}
