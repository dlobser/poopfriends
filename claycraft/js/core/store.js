// One store for the whole tool: the document (undoable), the paint particles (undoable per stroke) and the
// interface state (not undoable). Everything else reads from here and is told when something changed.
import { normalizeDoc, newDoc, findItem, DEFAULT_BRUSH, DEFAULT_SURFACE, DEFAULT_EDGE } from './doc.js';
import { clonePaint } from './particles.js';

const MAX_UNDO = 200, COALESCE_MS = 1200;

// Keep the old object wherever nothing in it changed, so everyone can compare with === (item, layer, material, light).
const jsonOf = new WeakMap();
const json = o => { let s = jsonOf.get(o); if (s === undefined) { s = JSON.stringify(o); jsonOf.set(o, s); } return s; };
function shareList(next, prev) { if (!prev) return next; const byId = new Map(prev.map(o => [o.id, o])); let same = next.length === prev.length; const out = next.map((o, i) => { const p = byId.get(o.id); const r = p && json(p) === json(o) ? p : o; if (r !== prev[i]) same = false; return r; }); return same ? prev : out; }
function share(next, prev) {
  next.materials = shareList(next.materials, prev.materials); next.lights = shareList(next.lights, prev.lights);
  const old = new Map(prev.layers.map(l => [l.id, l]));
  next.layers = next.layers.map(l => { const p = old.get(l.id); if (!p) return l; l.items = shareList(l.items, p.items); if (l.items !== p.items) return l; const a = { ...l, items: 0 }, b = { ...p, items: 0 }; return JSON.stringify(a) === JSON.stringify(b) ? p : l; });
  if (next.layers.length === prev.layers.length && next.layers.every((l, i) => l === prev.layers[i])) next.layers = prev.layers;
  for (const k of ['canvas', 'render', 'reference']) if (JSON.stringify(next[k]) === JSON.stringify(prev[k])) next[k] = prev[k];
  return next;
}

export function createStore(initial) {
  const subs = new Set();
  let doc = normalizeDoc(initial || newDoc());
  const paint = new Map();                       // item id -> paint set (core/particles.js)
  const assets = new Map();                      // asset id -> { id, name, dataURL, w, h, bitmap } (pictures: background, reference). Not undoable.
  let undo = [], redo = [], last = { key: null, t: 0 }, gesture = null, gestureMark = -1, rev = 0, savedRev = 0;   // rev counts every change, paint included
  const ui = {
    tool: 'select',
    layer: doc.layers[doc.layers.length - 1].id,  // the layer new things go into
    selection: [],                                // item ids; the last one is the primary
    nodes: [],                                    // picked points of the selected items: [{ item, path, node }] (round 6)
    light: null,                                  // selected light id
    view: { zoom: 1, x: 0, y: 0 },                // screen = (canvas - [x, y]) * zoom
    mode: 'lit',                                  // what the viewport shows: doc.VIEW_MODES
    overlays: true,                               // outlines, nodes and light gizmos on top of the picture
    brush: structuredClone(DEFAULT_BRUSH),        // paint tool settings
    shape: { material: doc.materials[0].id, color: null, surface: { ...DEFAULT_SURFACE }, width: 26, caps: 'round', smooth: 0.5, pressure: 0.7, edge: { ...DEFAULT_EDGE } },   // what new outlines and tubes start with. pressure: how much a light pen touch thins a freehand line (0 = not at all); full pressure is always the set width
    draw: { outline: 'free', line: 'free' },      // how the outline and line tools take input: 'free' (drag) | 'pen' (click points) | outline also 'rect', 'ellipse'; line also 'straight'
    simPaused: false,                             // freeze dripping everywhere
  };

  const emit = (kind, info) => { for (const f of [...subs]) { try { f(kind, info || {}); } catch (e) { console.error('[claycraft] subscriber failed', e); } } };
  const snap = (label, ids) => {
    const p = new Map(); for (const id of ids || []) p.set(id, paint.has(id) ? clonePaint(paint.get(id)) : null);
    return { label, doc, paint: p, selection: [...ui.selection], nodes: ui.nodes, layer: ui.layer };   // nodes: the picked points come back with an undo (2026-12-27), so a transform of points can be undone and tried again
  };
  const restore = (s) => {
    doc = s.doc; for (const [id, set] of s.paint) { if (set) { const c = clonePaint(set); c.version = (paint.get(id)?.version || 0) + 1 + c.version; paint.set(id, c); } else paint.delete(id); }
    ui.selection = s.selection.filter(id => findItem(doc, id)); ui.nodes = (s.nodes || []).filter(n => { const f = ui.selection.includes(n.item) && findItem(doc, n.item), p = f && f.item.paths && f.item.paths[n.path]; return !!p && n.node < p.nodes.length; }); ui.layer = doc.layers.some(l => l.id === s.layer) ? s.layer : doc.layers[doc.layers.length - 1].id;
  };
  const fixUI = () => {
    ui.selection = ui.selection.filter(id => findItem(doc, id));
    if (ui.nodes.length) { const ok = n => { const f = ui.selection.includes(n.item) && findItem(doc, n.item), p = f && f.item.paths && f.item.paths[n.path]; return !!p && n.node < p.nodes.length; }; if (!ui.nodes.every(ok)) ui.nodes = ui.nodes.filter(ok); }   // round 6: points belong to items
    if (!doc.layers.some(l => l.id === ui.layer)) ui.layer = doc.layers[doc.layers.length - 1].id;
    if (ui.light && !doc.lights.some(l => l.id === ui.light)) ui.light = null;
    if (!doc.materials.some(m => m.id === ui.shape.material)) ui.shape.material = doc.materials[0].id;
  };

  const store = {
    get doc() { return doc; },
    paint, ui, assets,
    /** Decode a picture and keep it. Returns a promise of its asset id. */
    async addAsset(dataURL, name = 'image', id) {
      const blob = await (await fetch(dataURL)).blob(), bitmap = await createImageBitmap(blob);
      id = id || 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
      assets.set(id, { id, name, dataURL, w: bitmap.width, h: bitmap.height, bitmap }); emit('assets', { id }); return id;
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

    /** Change the document. fn receives a deep copy to mutate. opts: { coalesce: key, paint: [item ids whose particles this step changes], select: [ids], silent } */
    update(label, fn, opts = {}) {
      const draft = structuredClone(doc); const r = fn(draft); const next = share(normalizeDoc(draft), doc);
      const key = opts.coalesce || null, now = performance.now();
      const merge = key && key === last.key && (gesture === key || now - last.t < COALESCE_MS) && undo.length;
      if (!merge) { undo.push(snap(label, opts.paint)); if (undo.length > MAX_UNDO) undo.shift(); }
      else if (opts.paint) { const top = undo[undo.length - 1]; for (const id of opts.paint) if (!top.paint.has(id)) top.paint.set(id, paint.has(id) ? clonePaint(paint.get(id)) : null); }
      redo = []; last = { key, t: now }; doc = next; rev++;
      if (opts.select) { ui.selection = opts.select.slice(); ui.nodes = []; if (ui.selection.length) ui.light = null; }   // an item and a light are never selected together (as in select())
      fixUI(); emit('doc', { label }); if (opts.select) emit('select');
      return r;
    },
    /** Between beginGesture(key) and endGesture(), every update with that coalesce key is one undo step, however long it takes. */
    beginGesture(key) { gesture = key; gestureMark = undo.length; last = { key: null, t: 0 }; },
    endGesture() { gesture = null; gestureMark = -1; last = { key: null, t: 0 }; },
    /** Abandon the open gesture: put back the state from before it, leaving nothing in undo or redo. Returns true if anything was restored. */
    cancelGesture() {
      const mark = gestureMark; gesture = null; gestureMark = -1; last = { key: null, t: 0 };
      if (mark < 0 || undo.length <= mark) return false;
      const ids = new Set(); for (let i = mark; i < undo.length; i++) for (const id of undo[i].paint.keys()) ids.add(id);
      for (let i = undo.length - 1; i >= mark; i--) restore(undo[i]);   // newest first, so every particle set ends at its oldest recorded state
      undo.length = mark; rev++; emit('doc', { label: 'Cancel', undo: true }); emit('select'); for (const id of ids) emit('paint', { id }); return true;
    },
    /** Record the particles of these items for undo without changing the document (call before a stroke or an edit of particles). */
    checkpointPaint(label, ids) { undo.push(snap(label, ids)); if (undo.length > MAX_UNDO) undo.shift(); redo = []; last = { key: null, t: 0 }; rev++; emit('doc', { label, paintOnly: true }); },
    /** Tell everyone the particles of an item changed (no undo step). */
    touchPaint(id) { const s = paint.get(id); if (s) s.version++; rev++; emit('paint', { id }); },

    get canUndo() { return undo.length > 0; }, get canRedo() { return redo.length > 0; },
    get undoLabel() { return undo.length ? undo[undo.length - 1].label : ''; }, get redoLabel() { return redo.length ? redo[redo.length - 1].label : ''; },
    undo() { const s = undo.pop(); if (!s) return false; redo.push(snap(s.label, [...s.paint.keys()])); restore(s); last = { key: null, t: 0 }; rev++; emit('doc', { label: 'Undo ' + s.label, undo: true }); emit('select'); for (const id of s.paint.keys()) emit('paint', { id }); return true; },
    redo() { const s = redo.pop(); if (!s) return false; undo.push(snap(s.label, [...s.paint.keys()])); restore(s); last = { key: null, t: 0 }; rev++; emit('doc', { label: 'Redo ' + s.label, redo: true }); emit('select'); for (const id of s.paint.keys()) emit('paint', { id }); return true; },

    /** Replace everything (new / open). paintMap: Map of item id -> paint set. */
    load(newDocument, paintMap, assetMap) {
      doc = normalizeDoc(newDocument); paint.clear(); if (paintMap) for (const [k, v] of paintMap) paint.set(k, v);
      if (assetMap) { assets.clear(); for (const [k, v] of assetMap) assets.set(k, v); }
      undo = []; redo = []; savedRev = ++rev; ui.selection = []; ui.nodes = []; ui.light = null; ui.layer = doc.layers[doc.layers.length - 1].id; fixUI();
      emit('doc', { label: 'Open', load: true }); emit('select'); emit('ui', { keys: ['layer'] });
    },
    markSaved() { savedRev = rev; emit('ui', { keys: ['saved'] }); },
    get dirty() { return savedRev !== rev; },

    /** ids: array. opts: { add, toggle, keepNodes }. keepNodes (round 6): the picked points of items that stay selected stay picked. */
    select(ids, opts = {}) {
      ids = (ids || []).filter(id => findItem(doc, id));
      if (opts.toggle) { const s = new Set(ui.selection); for (const id of ids) s.has(id) ? s.delete(id) : s.add(id); ui.selection = [...s]; }
      else if (opts.add) ui.selection = [...new Set([...ui.selection, ...ids])];
      else ui.selection = ids;
      ui.nodes = opts.keepNodes ? ui.nodes.filter(n => ui.selection.includes(n.item)) : []; if (ui.selection.length) { ui.light = null; const f = findItem(doc, ui.selection[ui.selection.length - 1]); if (f) ui.layer = f.layer.id; }
      emit('select');
    },
    /** nodes: [{ item, path, node }] (round 6: points of any selected item; an entry without `item` means the primary item). */
    selectNodes(nodes) { const p = ui.selection[ui.selection.length - 1]; ui.nodes = (nodes || []).map(n => n.item ? n : { ...n, item: p }).filter(n => ui.selection.includes(n.item)); emit('select', { nodes: true }); },
    selectLight(id) { ui.light = id; if (id) { ui.selection = []; ui.nodes = []; } emit('select'); },
    /** Shallow patch of the interface state; nested objects (view, brush, shape) are merged one level deep. */
    setUI(patch) {
      const keys = [];
      for (const k in patch) { if (ui[k] && typeof ui[k] === 'object' && !Array.isArray(ui[k]) && patch[k] && typeof patch[k] === 'object') Object.assign(ui[k], patch[k]); else ui[k] = patch[k]; keys.push(k); }
      emit(keys.length === 1 && keys[0] === 'view' ? 'view' : 'ui', { keys });
    },
    // conveniences
    item(id) { return findItem(doc, id); },
    primary() { const id = ui.selection[ui.selection.length - 1]; return id ? findItem(doc, id) : null; },
    activeLayer() { return doc.layers.find(l => l.id === ui.layer) || doc.layers[doc.layers.length - 1]; },
  };
  return store;
}
