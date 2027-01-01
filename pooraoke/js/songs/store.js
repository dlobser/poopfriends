// What is remembered in the browser (IndexedDB): the visitor's folders and the measurements of their songs. Where there is no
// IndexedDB (node, a private window) everything still works and nothing is remembered.
const NAME = 'pooraoke-songs';
let opening = null;
function open() {
  return (opening ||= new Promise((ok) => {
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => { for (const s of ['folders', 'pulses']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; ok(r.result); };
      r.onerror = () => ok(null); r.onblocked = () => ok(null);
    } catch { ok(null); }
  }));
}
async function act(store, mode, what) {
  const db = await open(); if (!db) return undefined;
  return new Promise((ok) => { try { const t = db.transaction(store, mode), r = what(t.objectStore(store)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ok(undefined); } catch { ok(undefined); } });
}
export const get = (store, key) => act(store, 'readonly', (s) => s.get(key));
export const all = async (store) => (await act(store, 'readonly', (s) => s.getAll())) || [];
export const put = (store, key, value) => act(store, 'readwrite', (s) => s.put(value, key));
export const drop = (store, key) => act(store, 'readwrite', (s) => s.delete(key));
