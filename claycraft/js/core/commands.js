// Every edit that more than one module needs (buttons, menus, shortcuts and tools all call these).
// Each is one undo step. `createCommands(app)` is called by main.js; use them as app.cmd.name(...).
import { newItem, newLayer, newMaterial, newLight, findItem, findLayer, uid, toCanvas, toLocal, MATERIAL_PRESETS } from './doc.js';
import { newPaintSet, clonePaint } from './particles.js';
import { flipField, paintEmpty } from './field.js';

export function createCommands(app) {
  const S = app.store;
  const itemsOf = ids => ids.map(id => findItem(S.doc, id)).filter(Boolean);
  const editable = f => f && !f.item.locked && !f.layer.locked;
  const paintIds = ids => itemsOf(ids).filter(f => f.item.type === 'paint').map(f => f.item.id);
  let clip = null;   // what Ctrl C took: { kind: 'items', items, paint } | { kind: 'light', light }, and n = how often it was pasted
  /** A copy of a light, beside it (a copy exactly on top could not be told from the first), selected. One undo step. */
  const putLight = (src, label, dx, dy) => {
    if (S.doc.lights.length >= 12) { if (app.status) app.status('A picture can have 12 lights at most.', 'warn'); return null; }
    const l = { ...structuredClone(src), id: uid('L'), name: src.name + ' copy' }; l.x += dx; l.y += dy; l.tx += dx; l.ty += dy;
    const at = S.doc.lights.findIndex(x => x.id === src.id); S.update(label, d => { d.lights.splice(at < 0 ? d.lights.length : at + 1, 0, l); }); S.selectLight(l.id); return l.id;
  };

  const cmd = {
    // ---- items ----
    /** Add a finished item (from doc.newItem) to a layer (default: the active one), on top, and select it. Returns its id. */
    addItem(item, layerId, label) {
      const lid = layerId || S.activeLayer().id;
      S.update(label || 'Add ' + item.type, d => { (findLayer(d, lid) || d.layers[d.layers.length - 1]).items.push(item); }, { select: [item.id] });
      return item.id;
    },
    /** Bring in shapes made elsewhere (an SVG) as ONE undo step: the new materials, then a new layer above the active one holding the
     *  items (bottom first), all selected. items and materials are finished objects (doc.newItem, doc.newMaterial). Returns the layer's id. */
    addImport(label, { name, materials = [], items = [] }) {
      if (!items.length) return null;
      const l = newLayer(name || 'Import', { items }), at = S.doc.layers.findIndex(x => x.id === S.ui.layer) + 1;
      S.update(label || 'Import', d => { d.materials.push(...materials); d.layers.splice(at || d.layers.length, 0, l); }, { select: items.map(i => i.id) });
      S.setUI({ layer: l.id }); return l.id;
    },
    /** The paint item a brush stroke should go into: the selected one if it is a usable paint item, else a new one. Returns its id.
     *  Call store.checkpointPaint yourself first if you reuse one (this does it for you: one undo step per stroke). */
    paintTarget(label = 'Paint', x = 0, y = 0) {   // (x, y): where a NEW item's origin goes (canvas), normally where the stroke starts
      const p = S.primary();
      if (p && p.item.type === 'paint' && editable(p) && p.item.visible && p.layer.visible) { S.checkpointPaint(label, [p.item.id]); return p.item.id; }
      const al = S.activeLayer(); if (al.locked || !al.visible) { app.status(`Layer "${al.name}" is ${al.locked ? 'locked' : 'hidden'}: nothing painted`, 'warn'); return null; }
      const b = S.ui.brush, it = newItem('paint', { x, y, material: S.ui.shape.material, surface: { ...S.ui.shape.surface }, drip: { ...b.drip } });
      const lid = S.activeLayer().id;
      S.update(label, d => { findLayer(d, lid).items.push(it); }, { select: [it.id], paint: [it.id] });   // recorded as "no particles yet", so undo removes them
      S.paint.set(it.id, newPaintSet());
      return it.id;
    },
    /** Start a new, empty paint item on top of the active layer and select it, so the next strokes go into it (a "sub-layer" of paint).
     *  Does nothing new when the selected item is already an empty paint item. Returns its id, or null when the layer cannot be painted on. */
    newPaint() {
      const p = S.primary(); if (p && p.item.type === 'paint' && editable(p) && p.item.visible && p.layer.visible && paintEmpty(S.paint.get(p.item.id))) return p.item.id;
      const al = S.activeLayer(); if (al.locked || !al.visible) { app.status(`Layer "${al.name}" is ${al.locked ? 'locked' : 'hidden'}: choose another layer`, 'warn'); return null; }
      const n = al.items.filter(i => i.type === 'paint').length + 1, b = S.ui.brush;
      const it = newItem('paint', { name: 'Paint ' + n, x: 0, y: 0, material: S.ui.shape.material, surface: { ...S.ui.shape.surface }, drip: { ...b.drip } });
      S.update('New paint', d => { findLayer(d, al.id).items.push(it); }, { select: [it.id], paint: [it.id] });
      S.paint.set(it.id, newPaintSet()); S.touchPaint(it.id);
      return it.id;
    },
    /** Change fields of items. fn(item, layer) mutates. opts: { coalesce } */
    editItems(ids, label, fn, opts = {}) {
      const set = new Set(ids);
      S.update(label, d => { for (const l of d.layers) for (const it of l.items) if (set.has(it.id)) fn(it, l); }, { coalesce: opts.coalesce });
    },
    deleteSelection() {
      const ui = S.ui;
      if (ui.light) { const id = ui.light; S.update('Delete light', d => { d.lights = d.lights.filter(l => l.id !== id); }); S.selectLight(null); return; }
      if (ui.nodes.length && ui.selection.length) return cmd.deleteNodes();
      const ids = itemsOf(ui.selection).filter(editable).map(f => f.item.id); if (!ids.length) return;
      const set = new Set(ids), pids = paintIds(ids);
      S.update(ids.length > 1 ? `Delete ${ids.length} items` : 'Delete', d => { for (const l of d.layers) l.items = l.items.filter(i => !set.has(i.id)); }, { paint: pids, select: [] });
      for (const id of pids) S.paint.delete(id);
    },
    /** Remove the selected nodes of the primary item. A path left with too few nodes is removed; an item left with no path is deleted. */
    deleteNodes() {
      const p = S.primary(); if (!p || !editable(p) || !p.item.paths) return;
      const kill = new Map(); for (const n of S.ui.nodes) { if (!kill.has(n.path)) kill.set(n.path, new Set()); kill.get(n.path).add(n.node); }
      const id = p.item.id, min = p.item.type === 'tube' ? 2 : 3; let gone = false;
      const drop = (path, set) => {   // highest index first; geom.removeNode re-fits the neighbours so the shape changes as little as possible
        if (!app.geom.removeNode || path.nodes.length - set.size < min) return { ...path, nodes: path.nodes.filter((_, ni) => !set.has(ni)) };
        let p = path; for (const ni of [...set].sort((a, b) => b - a)) p = app.geom.removeNode(p, ni); return p;
      };
      S.update('Delete points', d => { const f = findItem(d, id); f.item.paths = f.item.paths.map((path, pi) => kill.has(pi) ? drop(path, kill.get(pi)) : path).filter(path => path.nodes.length >= min); if (!f.item.paths.length) { f.layer.items.splice(f.index, 1); gone = true; } });
      if (!gone) S.selectNodes([]);
    },
    duplicateSelection(dx = 16, dy = 16) {
      const src = itemsOf(S.ui.selection); if (!src.length) return [];
      const made = [], pairs = [];
      for (const f of src) { const c = structuredClone(f.item); c.id = uid('s'); c.name = f.item.name + ' copy'; c.x += dx; c.y += dy; made.push({ c, layer: f.layer.id, after: f.item.id }); if (f.item.type === 'paint' && S.paint.has(f.item.id)) pairs.push([c.id, f.item.id]); }
      for (const [to, from] of pairs) S.paint.set(to, clonePaint(S.paint.get(from)));
      S.update('Duplicate', d => { for (const m of made) { const l = findLayer(d, m.layer), i = l.items.findIndex(x => x.id === m.after); l.items.splice(i + 1, 0, m.c); } }, { select: made.map(m => m.c.id) });
      return made.map(m => m.c.id);
    },
    /** Ctrl D: the selected items, or else the selected light. */
    duplicate() { return S.ui.selection.length ? cmd.duplicateSelection() : cmd.duplicateLight(); },
    duplicateLight(id = S.ui.light, dx = 24, dy = 24) { const l = S.doc.lights.find(x => x.id === id); return l ? putLight(l, 'Duplicate light', dx, dy) : null; },
    /** Copy the selected items (with their paint), or else the selected light, to paste later. Returns 'items' | 'light' | null. */
    copy() {
      const src = itemsOf(S.ui.selection), order = f => S.doc.layers.indexOf(f.layer) * 1e6 + f.index;
      if (src.length) { src.sort((a, b) => order(a) - order(b)); clip = { kind: 'items', n: 0, items: src.map(f => structuredClone(f.item)), paint: new Map(src.filter(f => f.item.type === 'paint' && S.paint.has(f.item.id)).map(f => [f.item.id, clonePaint(S.paint.get(f.item.id))])) }; return 'items'; }
      const l = S.doc.lights.find(x => x.id === S.ui.light); if (!l) return null;
      clip = { kind: 'light', n: 0, light: structuredClone(l) }; return 'light';
    },
    canPaste: () => !!clip,
    /** Paste what copy() took: items on top of the active layer, a light beside the copied one. Each paste lands a little further on. One undo step. */
    paste() {
      if (!clip) return null; const k = ++clip.n * 16;
      if (clip.kind === 'light') return putLight(clip.light, 'Paste light', k * 1.5, k * 1.5);
      const lid = S.activeLayer().id, known = new Set(S.doc.materials.map(m => m.id));
      const made = clip.items.map(i => { const c = structuredClone(i); c.id = uid('s'); c.x += k; c.y += k; if (!known.has(c.material)) c.material = S.doc.materials[0].id; if (clip.paint.has(i.id)) S.paint.set(c.id, clonePaint(clip.paint.get(i.id))); return c; });   // the material may be gone since (deleted, or another picture opened)
      S.update('Paste', d => { (findLayer(d, lid) || d.layers[d.layers.length - 1]).items.push(...made); }, { select: made.map(c => c.id) }); return made.map(c => c.id);
    },
    /** Move an item to a layer and position (index 0 = bottom). */
    moveItem(id, layerId, index) {
      S.update('Reorder', d => { const f = findItem(d, id), to = findLayer(d, layerId); if (!f || !to) return; f.layer.items.splice(f.index, 1); to.items.splice(Math.max(0, Math.min(to.items.length, index)), 0, f.item); });
    },
    /** dir: 1 forward, -1 back, Infinity to front, -Infinity to back (within its layer). */
    arrange(dir) {
      const set = new Set(S.ui.selection); if (!set.size) return;
      S.update(dir > 0 ? 'Bring forward' : 'Send back', d => { for (const l of d.layers) {
        if (!l.items.some(i => set.has(i.id))) continue;
        if (!isFinite(dir)) { const a = l.items.filter(i => set.has(i.id)), b = l.items.filter(i => !set.has(i.id)); l.items = dir > 0 ? [...b, ...a] : [...a, ...b]; continue; }
        const n = l.items.length, order = dir > 0 ? [...Array(n).keys()].reverse() : [...Array(n).keys()];
        for (const i of order) { const j = i + dir; if (set.has(l.items[i].id) && j >= 0 && j < n && !set.has(l.items[j].id)) { const t = l.items[i]; l.items[i] = l.items[j]; l.items[j] = t; } }
      } });
    },
    selectAll() { const l = S.activeLayer(); S.select(l.items.filter(i => !i.locked && i.visible).map(i => i.id)); },
    /** Flip the selection about its own centre. axis: 'h' | 'v'. Paths only (paint is mirrored by moving its particles). */
    flip(axis) {
      const ids = itemsOf(S.ui.selection).filter(editable).map(f => f.item.id), sx = axis === 'h' ? -1 : 1, sy = axis === 'v' ? -1 : 1, pids = paintIds(ids);
      S.update('Flip', d => { for (const id of ids) { const it = findItem(d, id).item; if (it.paths) for (const p of it.paths) { for (const n of p.nodes) { n.x *= sx; n.y *= sy; const ix = n.ix * sx, iy = n.iy * sy, ox = n.ox * sx, oy = n.oy * sy; n.ix = ix; n.iy = iy; n.ox = ox; n.oy = oy; } } } }, { paint: pids });
      for (const id of pids) { const s = S.paint.get(id); if (!s) continue; for (let i = 0; i < s.n; i++) { s.x[i] *= sx; s.y[i] *= sy; s.vx[i] *= sx; s.vy[i] *= sy; } if (s.baked) s.baked = flipField(s.baked, sx, sy); S.touchPaint(id); }
    },
    /** Turn tubes into plain outlines that follow the tube's edge, so the edge itself can be edited. */
    tubeToOutline(ids = S.ui.selection) {
      const tubes = itemsOf(ids).filter(f => f.item.type === 'tube' && editable(f)).map(f => f.item.id); if (!tubes.length) return;
      S.update('Convert to outline', d => { for (const id of tubes) { const it = findItem(d, id).item; const paths = []; for (const p of it.paths) paths.push(...app.geom.tubeToOutline(p, it.width, it.caps)); it.type = 'outline'; it.paths = paths; delete it.width; delete it.caps; if (it.name === 'Tube') it.name = 'Shape'; } });
    },
    /** Put the item's origin (x, y) at the centre of what it covers, without moving it on the canvas. */
    centreOrigin(ids = S.ui.selection) {
      const list = itemsOf(ids).filter(f => f.item.paths && editable(f)).map(f => f.item.id);
      S.update('Centre origin', d => { for (const id of list) { const it = findItem(d, id).item, b = app.geom.polysBounds(app.geom.itemPolygons(it).polys); if (!b) continue; const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, [nx, ny] = toCanvas(it, cx, cy); for (const p of it.paths) for (const n of p.nodes) { n.x -= cx; n.y -= cy; } it.x = nx; it.y = ny; } });
    },

    // ---- layers ----
    addLayer(name) { const l = newLayer(name || 'Layer ' + (S.doc.layers.length + 1)); const at = S.doc.layers.findIndex(x => x.id === S.ui.layer) + 1; S.update('Add layer', d => { d.layers.splice(at || d.layers.length, 0, l); }); S.setUI({ layer: l.id }); return l.id; },
    deleteLayer(id = S.ui.layer) {
      if (S.doc.layers.length < 2) return false; const l = findLayer(S.doc, id); if (!l) return false; const pids = l.items.filter(i => i.type === 'paint').map(i => i.id);
      S.update('Delete layer', d => { d.layers = d.layers.filter(x => x.id !== id); }, { paint: pids }); for (const p of pids) S.paint.delete(p); return true;
    },
    duplicateLayer(id = S.ui.layer) {
      const l = findLayer(S.doc, id); if (!l) return; const c = structuredClone(l); c.id = uid('y'); c.name = l.name + ' copy';
      for (const it of c.items) { const old = it.id; it.id = uid('s'); if (it.type === 'paint' && S.paint.has(old)) S.paint.set(it.id, clonePaint(S.paint.get(old))); }
      S.update('Duplicate layer', d => { d.layers.splice(d.layers.findIndex(x => x.id === id) + 1, 0, c); }); S.setUI({ layer: c.id }); return c.id;
    },
    moveLayer(id, index) { S.update('Reorder layers', d => { const i = d.layers.findIndex(x => x.id === id); if (i < 0) return; const [l] = d.layers.splice(i, 1); d.layers.splice(Math.max(0, Math.min(d.layers.length, index)), 0, l); }); },
    /** Put every item of the layer into the layer below it and remove the layer. */
    mergeDown(id = S.ui.layer) { const i = S.doc.layers.findIndex(x => x.id === id); if (i < 1) return false; S.update('Merge down', d => { d.layers[i - 1].items.push(...d.layers[i].items); d.layers.splice(i, 1); }); return true; },
    editLayer(id, label, fn, opts = {}) { S.update(label, d => { const l = findLayer(d, id); if (l) fn(l); }, { coalesce: opts.coalesce }); },

    // ---- materials ----
    addMaterial(kind = 'clay', color) { const m = newMaterial(kind[0].toUpperCase() + kind.slice(1), color || '#b08050', kind); S.update('Add material', d => { d.materials.push(m); }); return m.id; },
    /** Give these items a copy of material `id` of their own, in one step, so that editing it no longer changes the other items that use it. */
    separateMaterial(id, ids) {
      const m = S.doc.materials.find(x => x.id === id), set = new Set(ids); if (!m || !set.size) return;
      const c = { ...m, id: uid('m'), name: m.name + ' copy' };
      S.update('Separate material', d => { d.materials.splice(d.materials.findIndex(x => x.id === id) + 1, 0, c); for (const l of d.layers) for (const it of l.items) if (set.has(it.id) && it.material === id) it.material = c.id; });
      return c.id;
    },
    duplicateMaterial(id) { const m = S.doc.materials.find(x => x.id === id); if (!m) return; const c = { ...m, id: uid('m'), name: m.name + ' copy' }; S.update('Duplicate material', d => { d.materials.push(c); }); return c.id; },
    deleteMaterial(id) { if (S.doc.materials.length < 2) return false; S.update('Delete material', d => { d.materials = d.materials.filter(m => m.id !== id); }); return true; },   // items using it fall back to the first material
    editMaterial(id, label, fn, opts = {}) { S.update(label, d => { const m = d.materials.find(x => x.id === id); if (m) fn(m); }, { coalesce: opts.coalesce }); },
    /** Reset the look numbers of a material to those of a kind (keeps its name and colour). */
    setMaterialKind(id, kind) { cmd.editMaterial(id, 'Material kind', m => { m.kind = kind; Object.assign(m, MATERIAL_PRESETS[kind]); }); },

    // ---- lights and the scene ----
    addLight(over = {}) { const c = S.doc.canvas, l = newLight('Light ' + (S.doc.lights.length + 1), { x: c.w / 2, y: c.h / 3, ...over }); S.update('Add light', d => { d.lights.push(l); }); S.selectLight(l.id); return l.id; },
    /** fn(light) mutates. While a light is not a spot its target travels with it, so that turning it into a spot later aims
     *  where it would have before (straight down, for a light that never was a spot), not at a place it left long ago. */
    editLight(id, label, fn, opts = {}) {
      S.update(label, d => { const l = d.lights.find(x => x.id === id); if (!l) return; const x = l.x, y = l.y, tx = l.tx, ty = l.ty; fn(l); if (l.type !== 'spot' && l.tx === tx && l.ty === ty) { l.tx += l.x - x; l.ty += l.y - y; } }, { coalesce: opts.coalesce });
    },
    deleteLight(id) { S.update('Delete light', d => { d.lights = d.lights.filter(l => l.id !== id); }); },
    editScene(label, fn, opts = {}) { S.update(label, d => { fn(d); }, { coalesce: opts.coalesce }); },   // canvas, render, name
  };
  return cmd;
}
export { toCanvas, toLocal };
