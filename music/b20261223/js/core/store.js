// Holds the one live project, with undo and a debounced save under a single localStorage key.
//
//   store.get()                      the live project; read-only outside update()
//   store.update(fn, tag, opts?)     fn(project) mutates; emits 'change' {tag}; saves (debounced).
//                                    Pushes an undo snapshot unless opts.undo === false
//                                    (used for view-ish state: locks, backdrop). Returns whether anything changed.
//   store.undo()                     back one snapshot; locks, masterUnlocked and backdrop stay as they are
//   store.canUndo()  store.flush()   flush writes any pending save right now; false when the write failed
//                                    (storage is full), so the caller can take its change back
//   store.history()                  every project state undo can still reach, oldest first (parsed copies)
//   store.restored                   true when a saved project was found in storage at start-up
//   store.reset()                    start a brand-new project (clears undo)

export const STORAGE_KEY = 'scraggle-band:v1';
const KEEP_ON_UNDO = ['locks', 'masterUnlocked', 'backdrop'];

export function createStore({ bus, key = STORAGE_KEY, storage, revive, delay = 300, maxUndo = 60 }) {
  const store = storage === undefined ? safeLocalStorage() : storage;
  let raw = null;
  try { raw = JSON.parse(store?.getItem(key) ?? 'null'); } catch { raw = null; }
  const project = revive(raw);
  const undoStack = [];
  let timer = null;
  let pending = false;

  function save() {
    pending = true;
    if (timer != null) return;
    timer = setTimeout(flush, delay);
    timer?.unref?.();              // do not keep node alive in tests
  }
  let failed = false;            // the last write did not go through
  function flush() {
    if (timer != null) { clearTimeout(timer); timer = null; }
    if (!pending) return !failed;
    pending = false;
    try { store?.setItem(key, JSON.stringify(project)); failed = false; }
    catch (err) { failed = true; console.warn('[store] save failed', err); }
    return !failed;
  }
  function overwrite(next) {
    for (const k of Object.keys(project)) delete project[k];
    Object.assign(project, next);
  }

  function update(fn, tag = '', opts = {}) {
    const before = JSON.stringify(project);
    fn(project);
    if (JSON.stringify(project) === before) return false;
    if (opts.undo !== false) {
      undoStack.push(before);
      if (undoStack.length > maxUndo) undoStack.shift();
    }
    save();
    bus.emit('change', { tag });
    return true;
  }
  function undo() {
    const snap = undoStack.pop();
    if (!snap) return false;
    const next = JSON.parse(snap);
    for (const k of KEEP_ON_UNDO) next[k] = project[k];
    overwrite(next);
    save();
    bus.emit('change', { tag: 'undo' });
    return true;
  }
  function reset() {
    undoStack.length = 0;
    overwrite(revive(null));
    save();
    bus.emit('change', { tag: 'reset' });
  }

  if (typeof addEventListener === 'function') {
    addEventListener('pagehide', flush);
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  }

  const history = () => undoStack.map((snap) => { try { return JSON.parse(snap); } catch { return null; } }).filter(Boolean);

  return { get: () => project, update, undo, canUndo: () => undoStack.length > 0, flush, reset, history, restored: raw != null };
}

function safeLocalStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}
