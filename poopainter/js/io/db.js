// IndexedDB, wrapped just enough. Two stores with the same keys: `meta` (small, listed often) and
// `files` (the paintings). Every call rejects when storage is missing or full; callers carry on without.
const NAME = 'poopainter';
let opening = null;

function connect() {
  if (opening) return opening;
  opening = new Promise((ok, no) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) throw new Error('no IndexedDB');
    const q = indexedDB.open(NAME, 1);
    q.onupgradeneeded = () => {
      q.result.createObjectStore('meta', { keyPath: 'id' });
      q.result.createObjectStore('files', { keyPath: 'id' });
    };
    q.onsuccess = () => {
      const db = q.result;
      db.onversionchange = () => { db.close(); opening = null; };
      db.onclose = () => { opening = null; };
      ok(db);
    };
    q.onerror = () => no(q.error);
    q.onblocked = () => no(new Error('database is blocked'));
  });
  opening.catch(() => { opening = null; }); // try again next time
  return opening;
}

/** fn(stores) queues requests on one transaction; resolves with the result of the request it returns. */
async function tx(mode, fn) {
  const db = await connect();
  return new Promise((ok, no) => {
    const t = db.transaction(['meta', 'files'], mode);
    let req = null;
    t.oncomplete = () => ok(req ? req.result : undefined);
    t.onerror = () => no(t.error);
    t.onabort = () => no(t.error || new Error('storage gave up'));
    req = fn({ meta: t.objectStore('meta'), files: t.objectStore('files') }) || null;
  });
}

const asBlob = (v, type) => (v instanceof Blob ? v : v ? new Blob([v], { type }) : null);

export const db = {
  async put(meta, file) {
    const write = (m, f) => tx('readwrite', (s) => { s.meta.put(m); s.files.put({ id: m.id, file: f }); });
    try { await write(meta, file); } catch (err) {
      if (err && err.name === 'QuotaExceededError') throw err;
      // some private modes refuse Blobs but take plain bytes
      await write({ ...meta, thumb: meta.thumb ? await meta.thumb.arrayBuffer() : null }, await file.arrayBuffer());
    }
  },
  async list() {
    const all = (await tx('readonly', (s) => s.meta.getAll())) || [];
    for (const m of all) m.thumb = asBlob(m.thumb, 'image/jpeg');
    return all;
  },
  async file(id) {
    const r = await tx('readonly', (s) => s.files.get(id));
    return r ? asBlob(r.file, 'image/png') : null;
  },
  meta: (id) => tx('readonly', (s) => s.meta.get(id)),
  remove: (id) => tx('readwrite', (s) => { s.meta.delete(id); s.files.delete(id); }),
};
