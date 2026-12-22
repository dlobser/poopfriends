// Blob store on IndexedDB (voice samples and face snapshots). Nothing here ever leaves the device.
//   blobs.put(key, blob)   blobs.get(key) -> Blob | null   blobs.del(key)   blobs.newKey(prefix)   blobs.keys()
// Falls back to memory (lost on reload) if IndexedDB is unavailable, e.g. some private windows.

const DB_NAME = 'scraggle-band';
const STORE = 'blobs';

export function createBlobs() {
  const memory = new Map();
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch { resolve(null); }
    });
    return dbPromise;
  }
  async function run(mode, fn) {
    const db = await open();
    if (!db) return undefined;
    return new Promise((resolve, reject) => {
      let out;
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      if (req) req.onsuccess = () => { out = req.result; };
      tx.oncomplete = () => resolve(out);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }

  async function put(key, blob) {
    if (!(await open())) { memory.set(key, blob); return key; }
    try { await run('readwrite', (s) => s.put(blob, key)); memory.delete(key); }
    catch (err) { memory.set(key, blob); console.warn('[blobs] kept in memory only', err); }
    return key;
  }
  async function get(key) {
    if (memory.has(key)) return memory.get(key);
    try { return (await run('readonly', (s) => s.get(key))) ?? null; } catch { return null; }
  }
  async function del(key) {
    memory.delete(key);
    try { await run('readwrite', (s) => s.delete(key)); } catch { /* nothing to delete */ }
  }
  async function keys() {
    let stored = [];
    try { stored = (await run('readonly', (s) => s.getAllKeys())) ?? []; } catch { stored = []; }
    return [...new Set([...stored, ...memory.keys()])];
  }
  let n = 0;
  function newKey(prefix = 'blob') {
    n = (n + 1) % 1296;
    return `${prefix}-${Date.now().toString(36)}${n.toString(36).padStart(2, '0')}${Math.floor(Math.random() * 46656).toString(36).padStart(3, '0')}`;
  }

  return { put, get, del, keys, newKey };
}
