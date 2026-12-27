// Every edit that more than one module needs (buttons, menus, shortcuts and tools all call these).
// Each is one undo step. `createCommands(app)` is called by main.js; use them as app.cmd.name(...).
import { newItem, newLayer, newMaterial, newLight, findItem, findLayer, findGroup, tidyGroups, uid, toCanvas, toLocal, MATERIAL_PRESETS, DEFAULT_STROKE, DEFAULT_TEXTURE, PALETTE_MAX } from './doc.js';
import { newPaintSet, clonePaint } from './particles.js';
import { flipField, paintEmpty } from './field.js';

export function createCommands(app) {
  const S = app.store;
  const itemsOf = ids => ids.map(id => findItem(S.doc, id)).filter(Boolean);
  const editable = f => f && !f.item.locked && !f.layer.locked;
  const paintIds = ids => itemsOf(ids).filter(f => f.item.type === 'paint').map(f => f.item.id);
  /** Copies of grouped items: a group that was copied whole becomes a new group (returned as metas to add to the layer the copies go to);
   *  a copy of only some members joins the original's group when it stays in that layer (`stay`), and otherwise belongs to none. */
  const regroup = (copies, sources, stay) => {
    const metas = [], byGroup = new Map(); copies.forEach((c, i) => { if (c.group) (byGroup.get(c.group) || byGroup.set(c.group, []).get(c.group)).push([c, sources[i]]); });
    for (const [g, list] of byGroup) { const src = findGroup(S.doc, g), whole = src ? src.items.every(m => list.some(([, s]) => s && s.id === m.id)) : list.whole; 
      if (whole) { const id = uid('g'); metas.push({ id, name: ((src && src.group.name) || list[0][0].groupName || 'Group') + ' copy' }); for (const [c] of list) c.group = id; } else if (!stay) for (const [c] of list) c.group = ''; }
    for (const c of copies) delete c.groupName; return metas;
  };
  let clip = null;   // what Ctrl C took: { kind: 'items', items, paint } | { kind: 'light', light }, and n = how often it was pasted
  /** A copy of a light, moved by (dx, dy), selected. One undo step. */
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
      S.update(ids.length > 1 ? `Delete ${ids.length} items` : 'Delete', d => { for (const l of d.layers) if (l.items.some(i => set.has(i.id))) { l.items = l.items.filter(i => !set.has(i.id)); tidyGroups(l); } }, { paint: pids, select: [] });
      for (const id of pids) S.paint.delete(id);
    },
    /** Remove the picked points (round 6: of every selected item that has some). A path left with too few points is removed; an item left with no path is deleted. */
    deleteNodes() {
      const by = new Map(); for (const n of S.ui.nodes) { const f = findItem(S.doc, n.item); if (!f || !editable(f) || !f.item.paths) continue; const k = by.get(n.item) || by.set(n.item, new Map()).get(n.item); (k.get(n.path) || k.set(n.path, new Set()).get(n.path)).add(n.node); }
      if (!by.size) return; const gone = [];
      const drop = (path, set, min) => {   // highest index first; geom.removeNode re-fits the neighbours so the shape changes as little as possible
        if (!app.geom.removeNode || path.nodes.length - set.size < min) return { ...path, nodes: path.nodes.filter((_, ni) => !set.has(ni)) };
        let p = path; for (const ni of [...set].sort((a, b) => b - a)) p = app.geom.removeNode(p, ni); return p;
      };
      S.update('Delete points', d => { for (const [id, kill] of by) { const f = findItem(d, id), min = f.item.type === 'tube' ? 2 : 3; f.item.paths = f.item.paths.map((path, pi) => kill.has(pi) ? drop(path, kill.get(pi), min) : path).filter(path => path.nodes.length >= min); if (!f.item.paths.length) { f.layer.items.splice(f.index, 1); tidyGroups(f.layer); gone.push(id); } } });
      S.selectNodes([]);
    },
    /** Copies of the selected items, each right above its original and exactly on top of it (the copies are selected, so the
     *  next drag moves them away), with the Select tool chosen so that it can be dragged at once. */
    duplicateSelection(dx = 0, dy = 0) {
      const src = itemsOf(S.ui.selection); if (!src.length) return [];
      const made = [], pairs = [];
      for (const f of src) { const c = structuredClone(f.item); c.id = uid('s'); c.name = f.item.name + ' copy'; c.x += dx; c.y += dy; made.push({ c, layer: f.layer.id, after: f.item.id }); if (f.item.type === 'paint' && S.paint.has(f.item.id)) pairs.push([c.id, f.item.id]); }
      for (const [to, from] of pairs) S.paint.set(to, clonePaint(S.paint.get(from)));
      const metas = new Map(); for (const lid of new Set(made.map(m => m.layer))) { const mine = made.filter(m => m.layer === lid); metas.set(lid, regroup(mine.map(m => m.c), mine.map(m => findItem(S.doc, m.after).item), true)); }
      S.update('Duplicate', d => { for (const m of made) { const l = findLayer(d, m.layer), i = l.items.findIndex(x => x.id === m.after); l.items.splice(i + 1, 0, m.c); } for (const [lid, g] of metas) { const l = findLayer(d, lid); if (g.length) l.groups = [...l.groups, ...g]; tidyGroups(l); } }, { select: made.map(m => m.c.id) });
      if (S.ui.tool !== 'select') S.setUI({ tool: 'select' });
      return made.map(m => m.c.id);
    },
    /** Ctrl D: the selected items, or else the selected light. The copy lies exactly on the original and is selected. */
    duplicate() { return S.ui.selection.length ? cmd.duplicateSelection() : cmd.duplicateLight(); },
    duplicateLight(id = S.ui.light, dx = 0, dy = 0) { const l = S.doc.lights.find(x => x.id === id); return l ? putLight(l, 'Duplicate light', dx, dy) : null; },
    /** Copy the selected items (with their paint), or else the selected light, to paste later. Returns 'items' | 'light' | null. */
    copy() {
      const src = itemsOf(S.ui.selection), order = f => S.doc.layers.indexOf(f.layer) * 1e6 + f.index;
      if (src.length) { src.sort((a, b) => order(a) - order(b)); clip = { kind: 'items', n: 0, whole: new Set(src.filter(f => f.item.group).map(f => f.item.group).filter(g => { const G = findGroup(S.doc, g); return G && G.items.every(m => src.some(f => f.item.id === m.id)); })), items: src.map(f => { const c = structuredClone(f.item); if (c.group) { const G = findGroup(S.doc, c.group); c.groupName = G ? G.group.name : 'Group'; } return c; }), paint: new Map(src.filter(f => f.item.type === 'paint' && S.paint.has(f.item.id)).map(f => [f.item.id, clonePaint(S.paint.get(f.item.id))])) }; return 'items'; }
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
      const metas = [], ids = new Map(); for (const c of made) { if (c.group && clip.whole.has(c.group)) { if (!ids.has(c.group)) { ids.set(c.group, uid('g')); metas.push({ id: ids.get(c.group), name: c.groupName || 'Group' }); } c.group = ids.get(c.group); } else c.group = ''; delete c.groupName; }   // a group copied whole arrives as a new group
      S.update('Paste', d => { const l = findLayer(d, lid) || d.layers[d.layers.length - 1]; l.items.push(...made); if (metas.length) l.groups = [...l.groups, ...metas]; tidyGroups(l); }, { select: made.map(c => c.id) }); return made.map(c => c.id);
    },
    /** Move an item to a layer and position (index 0 = bottom; counted in the target layer's items as they are WITHOUT the moved item).
     *  group (round 6): '' = it belongs to no group afterwards (the default), or the id of a group of the target layer that it joins. */
    moveItem(id, layerId, index, group = '') {
      S.update('Reorder', d => { const f = findItem(d, id), to = findLayer(d, layerId); if (!f || !to) return; f.layer.items.splice(f.index, 1); f.item.group = group && to.groups.some(g => g.id === group) ? group : ''; to.items.splice(Math.max(0, Math.min(to.items.length, index)), 0, f.item); tidyGroups(f.layer); if (to !== f.layer) tidyGroups(to); });
    },
    /** Move a whole group, its members' order kept, to a layer and position (index counted in the target's items WITHOUT the group's members). */
    moveGroup(gid, layerId, index) {
      S.update('Reorder', d => { const G = findGroup(d, gid), to = findLayer(d, layerId); if (!G || !to) return; const set = new Set(G.items); G.layer.items = G.layer.items.filter(i => !set.has(i)); to.items.splice(Math.max(0, Math.min(to.items.length, index)), 0, ...G.items); if (to !== G.layer) { to.groups = [...to.groups, G.group]; tidyGroups(G.layer); } tidyGroups(to); });
    },
    /** dir: 1 forward, -1 back, Infinity to front, -Infinity to back (within its layer). Round 6: a group moves as one thing when all of
     *  it is selected; some members of a group move only among the members of that group. */
    arrange(dir) {
      const set = new Set(S.ui.selection); if (!set.size) return;
      const shift = (list, sel) => {   // list: things, sel(thing) -> selected; returns the list rearranged
        if (!isFinite(dir)) { const a = list.filter(sel), b = list.filter(x => !sel(x)); return dir > 0 ? [...b, ...a] : [...a, ...b]; }
        list = list.slice(); const n = list.length, order = dir > 0 ? [...Array(n).keys()].reverse() : [...Array(n).keys()];
        for (const i of order) { const j = i + dir; if (sel(list[i]) && j >= 0 && j < n && !sel(list[j])) { const t = list[i]; list[i] = list[j]; list[j] = t; } }
        return list;
      };
      S.update(dir > 0 ? 'Bring forward' : 'Send back', d => { for (const l of d.layers) {
        if (!l.items.some(i => set.has(i.id))) continue;
        let units = []; for (const it of l.items) { const u = units[units.length - 1]; if (it.group && u && u.g === it.group) u.items.push(it); else units.push({ g: it.group, items: [it] }); }
        const all = u => u.items.every(i => set.has(i.id));
        for (const u of units) if (u.g && !all(u) && u.items.some(i => set.has(i.id))) u.items = shift(u.items, i => set.has(i.id));
        units = shift(units, all); l.items = units.flatMap(u => u.items);
      } });
    },
    // ---- groups (round 6) ----
    /** Make one group of the selected items (ids). They must lie in one layer; they are gathered at the topmost one, their order kept,
     *  and leave whatever groups they were in. Returns the new group's id, or null (fewer than two items, or more than one layer). */
    group(ids = S.ui.selection) {
      const fs = itemsOf(ids); if (fs.length < 2) return null;
      if (new Set(fs.map(f => f.layer.id)).size > 1) { if (app.status) app.status('A group lives in one layer: these pieces are in different layers.', 'warn'); return null; }
      const lid = fs[0].layer.id, set = new Set(fs.map(f => f.item.id)), gid = uid('g');
      S.update('Group', d => { const l = findLayer(d, lid), mem = l.items.filter(i => set.has(i.id)), top = mem[mem.length - 1], rest = []; let at = 0; for (const i of l.items) { if (i === top) at = rest.length; if (!set.has(i.id)) rest.push(i); } for (const m of mem) m.group = gid; rest.splice(at, 0, ...mem); l.items = rest; l.groups = [...l.groups, { id: gid, name: 'Group ' + (l.groups.length + 1) }]; tidyGroups(l); });
      return gid;
    },
    /** Dissolve every group that one of the items (ids) belongs to. The items stay where they are and stay selected. Returns how many groups. */
    ungroup(ids = S.ui.selection) {
      const gs = new Set(itemsOf(ids).map(f => f.item.group).filter(Boolean)); if (!gs.size) return 0;
      S.update(gs.size > 1 ? 'Ungroup ' + gs.size + ' groups' : 'Ungroup', d => { for (const l of d.layers) { if (!l.items.some(i => gs.has(i.group))) continue; for (const i of l.items) if (gs.has(i.group)) i.group = ''; tidyGroups(l); } });
      return gs.size;
    },
    /** fn(meta) changes a group's name. */
    editGroup(gid, label, fn, opts = {}) { S.update(label, d => { const G = findGroup(d, gid); if (G) fn(G.group); }, { coalesce: opts.coalesce }); },
    /** Select every member of a group. opts as store.select. */
    selectGroup(gid, opts) { const G = findGroup(S.doc, gid); if (G) S.select(G.items.map(i => i.id), opts); },
    /** Shape arithmetic on the selected shapes and lines (round 6). op: 'unite' | 'subtract' | 'intersect' | 'exclude'. The bottom-most
     *  of them keeps its place, name, material and surface and gets the new outline; the others are deleted. 'subtract' takes all the
     *  others away from the bottom one. Paint is left alone. One undo step. Returns the kept item's id, or null with a status line. */
    boolean(op, ids = S.ui.selection) {
      const say = t => { if (app.status) app.status(t, 'warn'); return null; }, order = f => S.doc.layers.indexOf(f.layer) * 1e6 + f.index;
      const fs = itemsOf(ids).filter(f => f.item.paths && f.item.paths.length).sort((a, b) => order(a) - order(b));
      if (fs.length < 2) return say('Select two or more shapes or lines first.'); if (fs.some(f => !editable(f))) return say('One of these pieces is locked.');
      if (!app.geom.booleanItems) return say('Shape arithmetic is not there yet.');
      let paths = null; try { paths = app.geom.booleanItems(fs.map(f => f.item), op); } catch (e) { console.error('[claycraft] boolean failed', e); }
      if (!paths) return say('These shapes could not be worked out. Move one a little and try again.'); if (!paths.length) return say('Nothing would be left.');
      const keep = fs[0].item.id, kill = new Set(fs.slice(1).map(f => f.item.id)), label = { unite: 'Unite', subtract: 'Subtract', intersect: 'Intersect', exclude: 'Exclude' }[op] || 'Combine';
      S.update(label, d => { for (const l of d.layers) if (l.items.some(i => kill.has(i.id))) { l.items = l.items.filter(i => !kill.has(i.id)); tidyGroups(l); }
        const it = findItem(d, keep).item; it.paths = paths; if (it.type === 'tube') { it.type = 'outline'; delete it.width; delete it.caps; if (it.name === 'Tube' || it.name === 'Line') it.name = 'Shape'; } }, { select: [keep] });
      return keep;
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
      S.update('Convert to outline', d => { for (const id of tubes) { const it = findItem(d, id).item; const paths = []; for (const p of it.paths) paths.push(...app.geom.tubeToOutline(p, it.width, it.caps)); it.type = 'outline'; it.paths = paths; delete it.width; delete it.caps; if (it.name === 'Tube' || it.name === 'Line') it.name = 'Shape'; } });
    },
    /** Make shapes into lines or lines into shapes, keeping their paths: a shape's outline becomes the centre of a line (closed, so it
     *  runs all the way round), and a line's centre becomes the outline of a filled shape. type: 'outline' | 'tube'. A shape that had a
     *  stroke becomes a line with the stroke's width, material and colour. */
    setType(type, ids = S.ui.selection) {
      const list = itemsOf(ids).filter(f => f.item.paths && f.item.type !== type && editable(f)).map(f => f.item.id); if (!list.length || (type !== 'outline' && type !== 'tube')) return;
      S.update(type === 'tube' ? 'Make a line' : 'Make a shape', d => { for (const id of list) { const it = findItem(d, id).item;
        if (type === 'tube') { const st = it.stroke; it.type = 'tube'; it.width = st ? st.width : S.ui.shape.width; it.caps = S.ui.shape.caps; if (st) { if (st.material) it.material = st.material; it.color = st.color; it.surface.height = st.height; } delete it.stroke; if (it.name === 'Shape') it.name = 'Line'; }
        else { it.type = 'outline'; for (const p of it.paths) p.closed = true; delete it.width; delete it.caps; if (it.name === 'Tube' || it.name === 'Line') it.name = 'Shape'; }
      } });
    },
    /** Give shapes a stroke (patch: fields of doc.DEFAULT_STROKE to set; a shape that has none starts from the defaults), or take it
     *  away (patch null). Only outline items take one. opts.coalesce as in editItems. */
    setStroke(patch, ids = S.ui.selection, opts = {}) {
      const list = itemsOf(ids).filter(f => f.item.type === 'outline' && editable(f)).map(f => f.item.id); if (!list.length) return;
      S.update(patch ? 'Stroke' : 'Remove stroke', d => { for (const id of list) { const it = findItem(d, id).item; it.stroke = patch ? { ...DEFAULT_STROKE, ...(it.stroke || {}), ...patch } : null; } }, { coalesce: opts.coalesce });
    },
    /** Make the strokes of these shapes items of their own: a line right above (or below) each shape, no longer tied to it. */
    detachStroke(ids = S.ui.selection) {
      const list = itemsOf(ids).filter(f => f.item.type === 'outline' && f.item.stroke && editable(f)); if (!list.length) return [];
      const made = list.map(f => { const it = f.item, st = it.stroke; return { from: it.id, layer: f.layer.id, below: st.below, c: newItem('tube', { name: it.name + ' stroke', material: st.material || it.material, color: st.color, x: it.x, y: it.y, rot: it.rot, scale: it.scale,
        surface: { ...it.surface, height: st.height, bevel: null, round: 1 }, edge: { ...it.edge }, width: st.width, caps: 'round', paths: structuredClone(it.paths).map(p => ({ ...p, closed: true })) }) }; });
      S.update('Separate stroke', d => { for (const m of made) { const l = findLayer(d, m.layer), i = l.items.findIndex(x => x.id === m.from); l.items[i].stroke = null; l.items.splice(m.below ? i : i + 1, 0, m.c); } }, { select: made.map(m => m.c.id) });
      return made.map(m => m.c.id);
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
      for (const g of c.groups || []) { const id = uid('g'); for (const it of c.items) if (it.group === g.id) it.group = id; g.id = id; }
      S.update('Duplicate layer', d => { d.layers.splice(d.layers.findIndex(x => x.id === id) + 1, 0, c); }); S.setUI({ layer: c.id }); return c.id;
    },
    moveLayer(id, index) { S.update('Reorder layers', d => { const i = d.layers.findIndex(x => x.id === id); if (i < 0) return; const [l] = d.layers.splice(i, 1); d.layers.splice(Math.max(0, Math.min(d.layers.length, index)), 0, l); }); },
    /** Put every item of the layer into the layer below it and remove the layer. */
    mergeDown(id = S.ui.layer) { const i = S.doc.layers.findIndex(x => x.id === id); if (i < 1) return false; S.update('Merge down', d => { d.layers[i - 1].items.push(...d.layers[i].items); d.layers[i - 1].groups = [...d.layers[i - 1].groups, ...d.layers[i].groups]; tidyGroups(d.layers[i - 1]); d.layers.splice(i, 1); }); return true; },
    editLayer(id, label, fn, opts = {}) { S.update(label, d => { const l = findLayer(d, id); if (l) fn(l); }, { coalesce: opts.coalesce }); },

    // ---- materials ----
    addMaterial(kind = 'clay', color) { const m = newMaterial(kind[0].toUpperCase() + kind.slice(1), color || '#b08050', kind); S.update('Add material', d => { d.materials.push(m); }); return m.id; },
    /** Give these items a copy of material `id` of their own, in one step, so that editing it no longer changes the other items that use it. */
    separateMaterial(id, ids) {
      const m = S.doc.materials.find(x => x.id === id), set = new Set(ids); if (!m || !set.size) return;
      const c = { ...m, id: uid('m'), name: m.name + ' copy' };
      S.update('Separate material', d => { d.materials.splice(d.materials.findIndex(x => x.id === id) + 1, 0, c); for (const l of d.layers) for (const it of l.items) if (set.has(it.id)) { if (it.material === id) it.material = c.id; if (it.stroke && it.stroke.material === id) it.stroke.material = c.id; } });
      return c.id;
    },
    duplicateMaterial(id) { const m = S.doc.materials.find(x => x.id === id); if (!m) return; const c = { ...m, id: uid('m'), name: m.name + ' copy' }; S.update('Duplicate material', d => { d.materials.push(c); }); return c.id; },
    deleteMaterial(id) { if (S.doc.materials.length < 2) return false; S.update('Delete material', d => { d.materials = d.materials.filter(m => m.id !== id); }); return true; },   // items using it fall back to the first material
    editMaterial(id, label, fn, opts = {}) { S.update(label, d => { const m = d.materials.find(x => x.id === id); if (m) fn(m); }, { coalesce: opts.coalesce }); },
    /** Set fields of a material's texture (doc.DEFAULT_TEXTURE; a material without one starts from the defaults), or take the texture
     *  away (patch null). The pictures are asset ids from store.addAsset. A texture with no picture left is no texture. */
    setTexture(id, patch, opts = {}) { cmd.editMaterial(id, patch ? 'Texture' : 'Remove texture', m => { m.texture = patch ? { ...DEFAULT_TEXTURE, ...(m.texture || {}), ...patch } : null; }, opts); },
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
    // ---- the palette (doc.palette: colours kept with the picture) ----
    /** Add a colour ('#rrggbb') at the end, unless it is there already. Returns its index, or -1 when the palette is full or the colour is no colour. */
    paletteAdd(color) {
      color = typeof color === 'string' ? color.toLowerCase() : ''; if (!/^#[0-9a-f]{6}$/.test(color)) return -1;
      const at = S.doc.palette.indexOf(color); if (at >= 0) return at; if (S.doc.palette.length >= PALETTE_MAX) { if (app.status) app.status(`A palette holds ${PALETTE_MAX} colours at most.`, 'warn'); return -1; }
      S.update('Add to palette', d => { d.palette.push(color); }); return S.doc.palette.length - 1;
    },
    paletteRemove(index) { if (index >= 0 && index < S.doc.palette.length) S.update('Remove from palette', d => { d.palette.splice(index, 1); }); },
    /** Move the colour at index `from` so that it ends up at index `to`. */
    paletteMove(from, to) { const n = S.doc.palette.length; if (from >= 0 && from < n && to >= 0 && to < n && from !== to) S.update('Arrange palette', d => { d.palette.splice(to, 0, d.palette.splice(from, 1)[0]); }); },
    /** Replace the whole palette (for example with the colours of the materials). */
    paletteSet(colors, label = 'Palette') { S.update(label, d => { d.palette = [...new Set(colors)]; }); },
    editScene(label, fn, opts = {}) { S.update(label, d => { fn(d); }, { coalesce: opts.coalesce }); },   // canvas, render, name
  };
  return cmd;
}
export { toCanvas, toLocal };
