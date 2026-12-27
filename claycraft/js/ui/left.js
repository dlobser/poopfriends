// Left panel: the layer tree, the materials and the lights.
import { el, setText, renameInPlace, toggleMenu, plural } from './util.js';
import { section, button } from './controls.js';
import { ICONS } from './icons.js';
import { MATERIAL_KIND_LABELS, LIGHT_TYPES, lightLabel, TYPE_LABEL } from './actions.js';
import { paintColor } from './calc.js';

const TYPE_ICON = { outline: ICONS.outline, tube: ICONS.tube, paint: ICONS.paint };
const LINE_AT = { layer: 4, item: 22, member: 38 };   // where the line that shows a drop starts: as far in as the row will be
const setIcon = (b, name, label, on) => { if (b.dataset.icon !== name) { b.dataset.icon = name; b.innerHTML = ICONS[name]; } b.title = label; b.setAttribute('aria-label', label); b.classList.toggle('lit', on); };

/** Keep the rows of a list by key: make(key) builds one, the same element is reused while the key lives. */
function rowCache() {
  const rows = new Map();
  return { rows, sync(box, keys, make) {
    const live = new Set(keys); for (const [k, r] of rows) if (!live.has(k)) { r.el.remove(); rows.delete(k); }
    const want = keys.map(k => { let r = rows.get(k); if (!r) { r = make(k); rows.set(k, r); } return r.el; });
    if (box.children.length !== want.length || want.some((e, i) => box.children[i] !== e)) box.replaceChildren(...want);
  } };
}
const rowButton = run => el('button', { class: 'mini', tabindex: '-1', onclick: e => { e.stopPropagation(); run(e); }, ondblclick: e => e.stopPropagation() });

export function buildLeft(app, act) {
  const S = app.store, D = app.doc, cmd = app.cmd;

  // ---- layers ----
  const tree = el('div', { class: 'list tree', role: 'tree', 'aria-label': 'Layers' }), marker = el('div', { class: 'drop-line', hidden: true }), wrap = el('div', { class: 'tree-wrap' }, [tree, marker]);
  const cache = rowCache(), shut = new Set(), folded = new Set(); let anchor = null, lastPrimary = null, suppress = false;
  const itemOf = id => D.findItem(S.doc, id);

  function itemRow(id) {
    const eye = rowButton(() => { const f = itemOf(id); cmd.editItems([id], f.item.visible ? 'Hide' : 'Show', i => { i.visible = !i.visible; }); });
    const lock = rowButton(() => { const f = itemOf(id); cmd.editItems([id], f.item.locked ? 'Unlock' : 'Lock', i => { i.locked = !i.locked; }); });
    const sw = el('span', { class: 'swatch' }), type = el('span', { class: 'type' }), name = el('span', { class: 'name' });
    const e = el('div', { class: 'li item', role: 'treeitem', 'data-item': id }, [eye, lock, sw, type, name]);
    e.addEventListener('click', ev => { if (!suppress) clickItem(ev, id); });
    e.addEventListener('dblclick', () => renameInPlace(name, v => cmd.editItems([id], 'Rename', i => { i.name = v; })));
    return { el: e, eye, lock, sw, type, name };
  }
  function groupRow(id) {
    const get = () => D.findGroup(S.doc, id), edit = (yes, no, k, want) => { const G = get(), all = G.items.every(i => i[k] === want); cmd.editItems(G.items.map(i => i.id), all ? yes : no, i => { i[k] = all ? !want : want; }); };   // a mixed state goes to "all shown", "all locked" first
    const tw = rowButton(() => { folded.has(id) ? folded.delete(id) : folded.add(id); refreshTree(); }); tw.classList.add('tw');
    const eye = rowButton(() => edit('Hide group', 'Show group', 'visible', true)), lock = rowButton(() => edit('Unlock group', 'Lock group', 'locked', true));
    const name = el('span', { class: 'name' }), count = el('span', { class: 'count' });
    const e = el('div', { class: 'li group', role: 'treeitem', 'data-group': id }, [tw, eye, lock, el('span', { class: 'type', html: ICONS.group }), name, count]);
    e.addEventListener('click', ev => { if (!suppress) clickGroup(ev, get()); });
    e.addEventListener('dblclick', () => renameInPlace(name, v => cmd.editGroup(id, 'Rename group', g => { g.name = v; })));
    return { el: e, tw, eye, lock, name, count };
  }
  function layerRow(id) {
    const get = () => D.findLayer(S.doc, id);
    const tw = rowButton(() => { shut.has(id) ? shut.delete(id) : shut.add(id); refreshTree(); }); tw.classList.add('tw');
    const eye = rowButton(() => cmd.editLayer(id, get().visible ? 'Hide layer' : 'Show layer', l => { l.visible = !l.visible; })), lock = rowButton(() => cmd.editLayer(id, get().locked ? 'Unlock layer' : 'Lock layer', l => { l.locked = !l.locked; }));
    const name = el('span', { class: 'name' }), count = el('span', { class: 'count' });
    const e = el('div', { class: 'li layer', role: 'treeitem', 'data-layer': id }, [tw, eye, lock, name, count]);
    e.addEventListener('click', () => { if (suppress) return; const p = S.primary(); if (p && p.layer.id !== id) S.select([]); S.setUI({ layer: id }); });   // or new paint would still go into the item of the other layer
    e.addEventListener('dblclick', () => renameInPlace(name, v => cmd.editLayer(id, 'Rename layer', l => { l.name = v; })));
    return { el: e, tw, eye, lock, name, count };
  }
  /** The items as listed, top first; a folded group stands for its members. */
  const visibleItems = () => [...tree.children].flatMap(e => e.dataset.item || (e.dataset.group && folded.has(e.dataset.group) ? D.findGroup(S.doc, e.dataset.group).items.map(i => i.id).reverse() : []));
  function clickGroup(e, G) {
    const ids = G.items.map(i => i.id), sel = S.ui.selection, all = ids.every(x => sel.includes(x)); anchor = ids[ids.length - 1];
    if (e.shiftKey || e.ctrlKey || e.metaKey) { if (all) S.select(sel.filter(x => !ids.includes(x))); else S.select([...sel.filter(x => !ids.includes(x)), ...ids]); }
    else cmd.selectGroup(G.group.id);
  }
  function clickItem(e, id) {
    if (e.shiftKey) {
      const flat = visibleItems(), a = flat.indexOf(anchor && itemOf(anchor) ? anchor : S.ui.selection[S.ui.selection.length - 1]), b = flat.indexOf(id);
      if (a >= 0 && b >= 0) { const r = flat.slice(Math.min(a, b), Math.max(a, b) + 1).filter(x => x !== id); S.select([...r, id]); return; }
    }
    anchor = id; lastPrimary = id;
    S.select([id], { toggle: e.ctrlKey || e.metaKey });
  }
  /** Paint carries its own colours: show their average rather than the material's. */
  const swatch = item => item.type === 'paint' && !item.color && paintColor(S.paint.get(item.id)) || D.itemColor(S.doc, item);
  function refreshTree() {
    const keys = []; for (const l of [...S.doc.layers].reverse()) { keys.push('L' + l.id); if (shut.has(l.id)) continue;
      for (const r of D.layerRows(l).reverse()) { if (r.group) keys.push('G' + r.group.id); if (!r.group || !folded.has(r.group.id)) for (let i = r.items.length - 1; i >= 0; i--) keys.push('I' + r.items[i].id); }
    }
    cache.sync(tree, keys, k => ({ L: layerRow, G: groupRow, I: itemRow })[k[0]](k.slice(1)));
    const sel = new Set(S.ui.selection), prim = S.ui.selection[S.ui.selection.length - 1]; let primGroup = null;
    for (const l of S.doc.layers) {
      const r = cache.rows.get('L' + l.id), c = r.el.classList, closed = shut.has(l.id);
      if (!r.name.firstElementChild) setText(r.name, l.name); setText(r.count, String(l.items.length)); r.count.title = plural(l.items.length, 'item');
      r.el.title = (S.ui.layer === l.id ? 'Active layer: new items go here' : 'Click to make this the active layer') + '. Double-click to rename, drag to reorder';
      c.toggle('active', S.ui.layer === l.id); c.toggle('off', !l.visible); c.toggle('has-sel', closed && l.items.some(i => sel.has(i.id)));
      r.tw.classList.toggle('open', !closed); setIcon(r.tw, 'arrow', closed ? 'Expand' : 'Collapse', true); r.el.setAttribute('aria-expanded', !closed);
      setIcon(r.eye, l.visible ? 'eye' : 'eyeOff', l.visible ? 'Hide layer' : 'Show layer', !l.visible); setIcon(r.lock, l.locked ? 'lock' : 'unlock', l.locked ? 'Unlock layer' : 'Lock layer', l.locked);
      if (closed) continue;
      const edge = new Set();                                      // the bottom member of each group: its guide line ends there
      for (const r of D.layerRows(l)) if (r.group) {
        const q = cache.rows.get('G' + r.group.id), k = q.el.classList, n = r.items.length, on = r.items.filter(i => sel.has(i.id)).length, seen = r.items.filter(i => i.visible).length, held = r.items.filter(i => i.locked).length, shutG = folded.has(r.group.id);
        edge.add(r.items[0].id); if (on === n && r.items.some(i => i.id === prim)) primGroup = r.group.id;
        if (!q.name.firstElementChild) setText(q.name, r.group.name); setText(q.count, String(n)); q.count.title = plural(n, 'item');
        q.el.title = `${r.group.name}: group of ${plural(n, 'item')}. Click to select all of it, double-click to rename, drag to move it`;
        k.toggle('sel', on === n); k.toggle('primary', primGroup === r.group.id); k.toggle('has-sel', shutG && on > 0 && on < n); k.toggle('off', !seen || !l.visible); q.el.setAttribute('aria-selected', on === n);
        q.tw.classList.toggle('open', !shutG); setIcon(q.tw, 'arrow', shutG ? 'Expand' : 'Collapse', true); q.el.setAttribute('aria-expanded', !shutG);
        setIcon(q.eye, seen === n ? 'eye' : seen ? 'eyeSome' : 'eyeOff', seen === n ? 'Hide group' : seen ? 'Some items are hidden: show them all' : 'Show group', seen < n);
        setIcon(q.lock, held === n ? 'lock' : held ? 'lockSome' : 'unlock', held === n ? 'Unlock group' : held ? 'Some items are locked: lock them all' : 'Lock group', held > 0);
      }
      for (const it of l.items) {
        if (it.group && folded.has(it.group)) continue;
        const q = cache.rows.get('I' + it.id), k = q.el.classList;
        if (!q.name.firstElementChild) setText(q.name, it.name);
        q.el.title = `${it.name}: ${TYPE_LABEL[it.type]}${it.stroke ? ' with a stroke' : ''}${it.op === 'subtract' ? ', cuts into the clay below it' : ''}`;
        const col = swatch(it); if (q.color !== col) q.sw.style.background = q.sw.style.color = q.color = col; q.sw.classList.toggle('cut', it.op === 'subtract');
        if (q.kind !== it.type) { q.kind = it.type; q.type.innerHTML = TYPE_ICON[it.type]; }
        k.toggle('sel', sel.has(it.id)); k.toggle('primary', it.id === prim && it.group !== primGroup); k.toggle('member', !!it.group); k.toggle('end', edge.has(it.id)); k.toggle('off', !it.visible || !l.visible); q.el.setAttribute('aria-selected', sel.has(it.id));
        setIcon(q.eye, it.visible ? 'eye' : 'eyeOff', it.visible ? 'Hide' : 'Show', !it.visible); setIcon(q.lock, it.locked ? 'lock' : 'unlock', it.locked ? 'Unlock' : 'Lock', it.locked);
      }
    }
    if (prim !== lastPrimary) { lastPrimary = prim; for (const k of ['I' + prim, 'G' + (itemOf(prim)?.item.group || '')]) cache.rows.get(k)?.el.scrollIntoView({ block: 'nearest' }); }
  }

  // ---- drag to reorder ----
  wrap.addEventListener('pointerdown', e => {
    const row = e.target.closest('.li'); if (e.button || !row || e.target.closest('button, input')) return;
    const start = { x: e.clientX, y: e.clientY }, isLayer = !!row.dataset.layer, gid = row.dataset.group; let drag = false, drop = null, pt = start, timer = null;
    const { ids, keep } = isLayer ? { ids: [row.dataset.layer], keep: new Set() } : carried(gid, row.dataset.item);
    const move = m => {
      pt = { x: m.clientX, y: m.clientY };
      if (!drag) {
        if (Math.hypot(pt.x - start.x, pt.y - start.y) < 4) return;
        if (!isLayer && ids.some(x => { const f = itemOf(x); return f.item.locked || f.layer.locked; })) { stop(); app.status(gid ? 'A group with locked items cannot be moved to another place' : 'Locked items cannot be moved to another place', 'warn'); return; }
        drag = true; document.body.classList.add('row-dragging'); [...ids.map(x => (isLayer ? 'L' : 'I') + x), ...[...keep].map(x => 'G' + x)].forEach(k => cache.rows.get(k)?.el.classList.add('dragged'));
        timer = setInterval(() => { const r = tree.getBoundingClientRect(), d = pt.y < r.top + 14 ? -8 : pt.y > r.bottom - 14 ? 8 : 0; if (d) { tree.scrollTop += d; aim(); } }, 30);
      }
      aim();
    };
    const aim = () => { drop = isLayer ? aimLayer(pt.y) : aimItem(pt.y, keep.size > 0); showDrop(drop); };
    const key = k => { if (k.key === 'Escape') { k.preventDefault(); k.stopImmediatePropagation(); drop = null; stop(); } };
    const up = () => { const d = drop; if (drag) { suppress = true; setTimeout(() => { suppress = false; }, 0); } stop(); if (drag && d) isLayer ? commitLayer(ids[0], d) : commitItems(ids, keep, d); };
    const stop = () => { clearInterval(timer); document.body.classList.remove('row-dragging'); for (const r of cache.rows.values()) r.el.classList.remove('dragged'); showDrop(null); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); removeEventListener('keydown', key, true); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop); addEventListener('keydown', key, true);
  });
  /** What a drag of a row carries: { ids (bottom first), keep: the groups that travel whole }. The row of a group carries all of it. The row
   *  of an item in a group that is selected as a whole carries that item alone, so it can be pulled out. Otherwise: everything selected. */
  function carried(gid, id) {
    const sel = new Set(S.ui.selection), own = D.findGroup(S.doc, gid || itemOf(id).item.group), whole = own && own.items.every(i => sel.has(i.id)), all = S.doc.layers.flatMap(l => l.items);
    if (gid ? !whole : whole || !sel.has(id)) return gid ? { ids: own.items.map(i => i.id), keep: new Set([gid]) } : { ids: [id], keep: new Set() };
    const inside = new Set(all.filter(i => i.group && !sel.has(i.id)).map(i => i.group)), list = all.filter(i => sel.has(i.id));   // inside: groups of which something stays behind
    return { ids: list.map(i => i.id), keep: new Set(list.map(i => i.group).filter(g => g && !inside.has(g))) };
  }
  // A drop is { layer, index (in the present list, 0 = bottom), y (of the line) | into (row to outline), group ('' = none), at (kind of row it becomes), bad }.
  const rectOf = k => cache.rows.get(k)?.el.getBoundingClientRect();
  /** whole: a group is being dragged, which cannot go into another group. */
  function aimItem(y, whole) {
    let hit = null; const rows = [...tree.children];
    for (const r of rows) { const b = r.getBoundingClientRect(); if (y < b.bottom || r === rows[rows.length - 1]) { hit = [r, b]; break; } }
    if (!hit) return null; const [r, b] = hit;
    if (r.dataset.layer) { const l = D.findLayer(S.doc, r.dataset.layer), first = tree.firstElementChild === r; if (y < b.top + b.height * 0.3 && !first) { return ok(layerOf(r.previousElementSibling), 0, b.top); } return shut.has(l.id) || !l.items.length ? { ...ok(l.id, l.items.length, 0), into: r } : ok(l.id, l.items.length, b.bottom); }
    const f = r.dataset.item && itemOf(r.dataset.item), G = D.findGroup(S.doc, f ? f.item.group : r.dataset.group), t = (y - b.top) / b.height;   // t: how far down the row
    if (!G) return t < 0.5 ? ok(f.layer.id, f.index + 1, b.top) : ok(f.layer.id, f.index, b.bottom);
    const g = G.group.id, lid = G.layer.id, base = G.layer.items.indexOf(G.items[0]), top = base + G.items.length, head = rectOf('G' + g), foot = folded.has(g) ? head : rectOf('I' + G.items[0].id);
    const over = () => ok(lid, top, head.top), under = () => ok(lid, base, foot.bottom);
    if (whole) return y < (head.top + foot.bottom) / 2 ? over() : under();
    if (!f) return t < 0.35 ? over() : !folded.has(g) ? ok(lid, top, b.bottom, g) : t > 0.75 ? under() : { ...ok(lid, top, 0, g), into: r };
    return t < 0.5 ? ok(lid, f.index + 1, b.top, g) : f.index === base && t > 0.75 ? under() : ok(lid, f.index, b.bottom, g);   // the last bit of the bottom row is already below the group
  }
  const layerOf = r => r.dataset.layer || (r.dataset.group ? D.findGroup(S.doc, r.dataset.group) : itemOf(r.dataset.item)).layer.id;
  const ok = (layer, index, y, group = '') => ({ layer, index, y, group, at: group ? 'member' : 'item', bad: D.findLayer(S.doc, layer).locked });
  function aimLayer(y) {
    const L = S.doc.layers;
    for (let i = L.length - 1; i >= 0; i--) { const top = rectOf('L' + L[i].id).top, low = L[i].items[0], last = rectOf(shut.has(L[i].id) || !low ? 'L' + L[i].id : low.group && folded.has(low.group) ? 'G' + low.group : 'I' + low.id); if (y < (top + last.bottom) / 2) return { index: i + 1, y: top }; if (y < last.bottom) return { index: i, y: last.bottom }; if (!i) return { index: 0, y: last.bottom }; }
    return null;
  }
  function showDrop(d) {
    for (const [k, r] of cache.rows) { r.el.classList.toggle('drop-into', !!d && d.into === r.el && !d.bad); r.el.classList.toggle('drop-group', !!d && !!d.group && !d.into && k === 'G' + d.group && !d.bad); }
    marker.hidden = !d || !!d.into || !!d.bad; if (!marker.hidden) { marker.style.top = d.y - wrap.getBoundingClientRect().top - 1 + 'px'; marker.style.left = LINE_AT[d.at || 'layer'] + 'px'; }
  }
  function commitLayer(id, d) { const from = S.doc.layers.findIndex(l => l.id === id), to = d.index > from ? d.index - 1 : d.index; if (to !== from) cmd.moveLayer(id, to); }
  function commitItems(ids, keep, d) {
    if (d.bad) { app.status('That layer is locked', 'warn'); return; }
    const newGroup = i => keep.has(i.group) ? i.group : d.group;
    const set = new Set(ids), to = D.findLayer(S.doc, d.layer), index = d.index - to.items.slice(0, d.index).filter(i => set.has(i.id)).length;
    const rest = to.items.filter(i => !set.has(i.id)), next = [...rest.slice(0, index).map(i => i.id), ...ids, ...rest.slice(index).map(i => i.id)];
    if (next.length === to.items.length && next.every((x, i) => x === to.items[i].id) && ids.every(x => { const i = itemOf(x).item; return i.group === newGroup(i); })) return;
    const [g] = keep, one = keep.size === 1 && D.findGroup(S.doc, g).items.length === ids.length;
    if (one) cmd.moveGroup(g, d.layer, index);
    else if (ids.length === 1) cmd.moveItem(ids[0], d.layer, index, d.group);
    else S.update('Reorder', doc => {                              // several at once: whole groups stay groups, the rest joins the group it lands in
      const L = D.findLayer(doc, d.layer), metas = [...keep].map(k => D.findGroup(doc, k)).filter(G => G.layer !== L).map(G => G.group);
      const got = ids.map(x => { const f = D.findItem(doc, x); f.item.group = newGroup(f.item); return f.layer.items.splice(f.index, 1)[0]; }); L.items.splice(index, 0, ...got); L.groups = [...L.groups, ...metas];
    });
    if (S.ui.selection.some(x => set.has(x))) S.setUI({ layer: d.layer });
  }
  tree.addEventListener('click', e => { if (e.target === tree && !suppress) S.select([]); });

  const layers = section('left.layers', 'Layers', [{ el: wrap, refresh: refreshTree }], { cls: 'grow', actions: [
    button('', 'New layer above the active one', () => cmd.addLayer(), { icon: 'plus' }),
    button('', 'New paint sub layer', () => act.newPaint(), { icon: 'sublayer' }), button('', 'Duplicate the active layer', () => cmd.duplicateLayer(), { icon: 'copy' }),
    button('', 'Merge the active layer into the one below it', () => cmd.mergeDown(), { icon: 'merge', enabled: () => S.doc.layers.findIndex(l => l.id === S.ui.layer) > 0 }),
    button('', 'Delete the active layer and everything in it', () => cmd.deleteLayer(), { icon: 'trash', cls: 'danger', enabled: () => S.doc.layers.length > 1 })] });

  // ---- materials ----
  const matList = el('div', { class: 'list', role: 'listbox', 'aria-label': 'Materials' }), mats = rowCache();
  function matRow(id) {
    const sw = el('span', { class: 'swatch' }), name = el('span', { class: 'name' }), kind = el('span', { class: 'count' });
    const e = el('div', { class: 'li', role: 'option', title: 'Click to edit it and use it for new shapes. Double-click to rename' }, [sw, name, kind]);
    e.addEventListener('click', () => act.chooseMaterial(id)); e.addEventListener('dblclick', () => renameInPlace(name, v => cmd.editMaterial(id, 'Rename material', m => { m.name = v; })));
    return { el: e, sw, name, kind };
  }
  function refreshMats() {
    mats.sync(matList, S.doc.materials.map(m => m.id), matRow); const cur = act.currentMaterial().id;
    for (const m of S.doc.materials) { const r = mats.rows.get(m.id); if (!r.name.firstElementChild) setText(r.name, m.name); setText(r.kind, MATERIAL_KIND_LABELS[m.kind]); r.sw.style.background = m.color; const on = m.id === cur; if (on && !r.el.classList.contains('primary')) r.el.scrollIntoView({ block: 'nearest' }); r.el.classList.toggle('primary', on); r.el.setAttribute('aria-selected', on); }
  }
  const addMat = button('', 'Add a material', () => toggleMenu(addMat.el, D.MATERIAL_KINDS.map(k => ({ label: MATERIAL_KIND_LABELS[k], run: () => act.pickMaterial(cmd.addMaterial(k)) }))), { icon: 'plus' });
  const materials = section('left.materials', 'Materials', [{ el: matList, refresh: refreshMats }], { actions: [
    addMat,
    button('', 'Duplicate this material', () => act.pickMaterial(cmd.duplicateMaterial(act.currentMaterial().id)), { icon: 'copy' }),
    button('', 'Delete this material. Items that use it change to the first one in the list, strokes to the material of their shape', () => act.deleteMaterial(), { icon: 'trash', cls: 'danger', enabled: () => S.doc.materials.length > 1 })] });

  // ---- lights ----
  const lightList = el('div', { class: 'list', role: 'listbox', 'aria-label': 'Lights' }), lamps = rowCache();
  function lightRow(id) {
    const get = () => S.doc.lights.find(l => l.id === id), on = el('input', { type: 'checkbox', title: 'On or off', 'aria-label': 'On' }), sw = el('span', { class: 'swatch round' }), name = el('span', { class: 'name' }), type = el('span', { class: 'count' });
    on.addEventListener('change', () => cmd.editLight(id, get().on ? 'Light off' : 'Light on', l => { l.on = !l.on; }));
    const e = el('div', { class: 'li', role: 'option', title: 'Click to select: its handles show in every tool. Double-click to rename' }, [on, sw, name, type]);
    e.addEventListener('click', x => { if (x.target !== on) S.selectLight(id); }); e.addEventListener('dblclick', x => { if (x.target !== on) renameInPlace(name, v => cmd.editLight(id, 'Rename light', l => { l.name = v; })); });
    return { el: e, on, sw, name, type };
  }
  function refreshLights() {
    if (!S.doc.lights.length) { lamps.sync(lightList, [], lightRow); lightList.replaceChildren(el('div', { class: 'note', text: 'No lights' })); return; }
    lamps.sync(lightList, S.doc.lights.map(l => l.id), lightRow);
    for (const l of S.doc.lights) { const r = lamps.rows.get(l.id), sel = S.ui.light === l.id; r.on.checked = l.on; r.sw.style.background = l.color; if (!r.name.firstElementChild) setText(r.name, l.name); setText(r.type, lightLabel(l)); r.el.classList.toggle('primary', sel); r.el.classList.toggle('off', !l.on); r.el.setAttribute('aria-selected', sel); }
  }
  const addLight = button('', 'Add a light', () => toggleMenu(addLight.el, LIGHT_TYPES.map(t => ({ label: t.label, title: t.title, run: () => cmd.addLight({ type: t.value }) }))), { icon: 'plus' });
  const lights = section('left.lights', 'Lights', [{ el: lightList, refresh: refreshLights }], { actions: [addLight, button('', 'Duplicate the selected light in place (Ctrl D)', () => act.duplicate(), { icon: 'copy', enabled: () => !!S.ui.light }), button('', 'Delete the selected light', () => { const id = S.ui.light; cmd.deleteLight(id); S.selectLight(null); }, { icon: 'trash', cls: 'danger', enabled: () => !!S.ui.light })] });

  app.els.left.append(layers.el, materials.el, lights.el);
  return { refresh() { layers.refresh(); materials.refresh(); lights.refresh(); } };
}
