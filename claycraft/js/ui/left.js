// Left panel: the layer tree, the materials and the lights.
import { el, setText, renameInPlace, toggleMenu, plural } from './util.js';
import { section, button } from './controls.js';
import { ICONS } from './icons.js';
import { MATERIAL_KIND_LABELS, LIGHT_TYPES, lightLabel, TYPE_LABEL } from './actions.js';
import { paintColor } from './calc.js';

const TYPE_ICON = { outline: ICONS.outline, tube: ICONS.tube, paint: ICONS.paint };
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
  const cache = rowCache(), shut = new Set(); let anchor = null, lastPrimary = null, suppress = false;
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
  const visibleItems = () => [...tree.children].filter(e => e.dataset.item).map(e => e.dataset.item);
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
    const keys = []; for (const l of [...S.doc.layers].reverse()) { keys.push('L' + l.id); if (!shut.has(l.id)) for (let i = l.items.length - 1; i >= 0; i--) keys.push('I' + l.items[i].id); }
    cache.sync(tree, keys, k => k[0] === 'L' ? layerRow(k.slice(1)) : itemRow(k.slice(1)));
    const sel = new Set(S.ui.selection), prim = S.ui.selection[S.ui.selection.length - 1];
    for (const l of S.doc.layers) {
      const r = cache.rows.get('L' + l.id), c = r.el.classList, closed = shut.has(l.id);
      if (!r.name.firstElementChild) setText(r.name, l.name); setText(r.count, String(l.items.length)); r.count.title = plural(l.items.length, 'item');
      r.el.title = (S.ui.layer === l.id ? 'Active layer: new items go here' : 'Click to make this the active layer') + '. Double-click to rename, drag to reorder';
      c.toggle('active', S.ui.layer === l.id); c.toggle('off', !l.visible); c.toggle('has-sel', closed && l.items.some(i => sel.has(i.id)));
      r.tw.classList.toggle('open', !closed); setIcon(r.tw, 'arrow', closed ? 'Expand' : 'Collapse', true); r.el.setAttribute('aria-expanded', !closed);
      setIcon(r.eye, l.visible ? 'eye' : 'eyeOff', l.visible ? 'Hide layer' : 'Show layer', !l.visible); setIcon(r.lock, l.locked ? 'lock' : 'unlock', l.locked ? 'Unlock layer' : 'Lock layer', l.locked);
      if (closed) continue;
      for (const it of l.items) {
        const q = cache.rows.get('I' + it.id), k = q.el.classList;
        if (!q.name.firstElementChild) setText(q.name, it.name);
        q.el.title = `${it.name}: ${TYPE_LABEL[it.type]}${it.stroke ? ' with a stroke' : ''}${it.op === 'subtract' ? ', cuts into the clay below it' : ''}`;
        const col = swatch(it); if (q.color !== col) q.sw.style.background = q.sw.style.color = q.color = col; q.sw.classList.toggle('cut', it.op === 'subtract');
        if (q.kind !== it.type) { q.kind = it.type; q.type.innerHTML = TYPE_ICON[it.type]; }
        k.toggle('sel', sel.has(it.id)); k.toggle('primary', it.id === prim); k.toggle('off', !it.visible || !l.visible); q.el.setAttribute('aria-selected', sel.has(it.id));
        setIcon(q.eye, it.visible ? 'eye' : 'eyeOff', it.visible ? 'Hide' : 'Show', !it.visible); setIcon(q.lock, it.locked ? 'lock' : 'unlock', it.locked ? 'Unlock' : 'Lock', it.locked);
      }
    }
    if (prim !== lastPrimary) { lastPrimary = prim; const r = prim && cache.rows.get('I' + prim); if (r) r.el.scrollIntoView({ block: 'nearest' }); }
  }

  // ---- drag to reorder ----
  wrap.addEventListener('pointerdown', e => {
    const row = e.target.closest('.li'); if (e.button || !row || e.target.closest('button, input')) return;
    const start = { x: e.clientX, y: e.clientY }, isLayer = !!row.dataset.layer, id = row.dataset.layer || row.dataset.item; let drag = false, drop = null, pt = start, timer = null;
    const ids = isLayer ? [id] : S.ui.selection.includes(id) ? S.doc.layers.flatMap(l => l.items).filter(i => S.ui.selection.includes(i.id)).map(i => i.id) : [id];
    const move = m => {
      pt = { x: m.clientX, y: m.clientY };
      if (!drag) {
        if (Math.hypot(pt.x - start.x, pt.y - start.y) < 4) return;
        if (!isLayer && ids.some(x => { const f = itemOf(x); return f.item.locked || f.layer.locked; })) { stop(); app.status('Locked items cannot be moved to another place', 'warn'); return; }
        drag = true; document.body.classList.add('row-dragging'); ids.forEach(x => cache.rows.get((isLayer ? 'L' : 'I') + x)?.el.classList.add('dragged'));
        timer = setInterval(() => { const r = tree.getBoundingClientRect(), d = pt.y < r.top + 14 ? -8 : pt.y > r.bottom - 14 ? 8 : 0; if (d) { tree.scrollTop += d; aim(); } }, 30);
      }
      aim();
    };
    const aim = () => { drop = (isLayer ? aimLayer : aimItem)(pt.y); showDrop(drop); };
    const key = k => { if (k.key === 'Escape') { k.preventDefault(); k.stopImmediatePropagation(); drop = null; stop(); } };
    const up = () => { const d = drop; if (drag) { suppress = true; setTimeout(() => { suppress = false; }, 0); } stop(); if (drag && d) commit(isLayer, ids, d); };
    const stop = () => { clearInterval(timer); document.body.classList.remove('row-dragging'); for (const r of cache.rows.values()) r.el.classList.remove('dragged'); showDrop(null); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); removeEventListener('keydown', key, true); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop); addEventListener('keydown', key, true);
  });
  // A drop is { layer, index (in the present list, 0 = bottom), y (of the line) | into (row to outline), bad }.
  const rectOf = k => cache.rows.get(k)?.el.getBoundingClientRect();
  function aimItem(y) {
    let hit = null; const rows = [...tree.children];
    for (const r of rows) { const b = r.getBoundingClientRect(); if (y < b.bottom || r === rows[rows.length - 1]) { hit = [r, b]; break; } }
    if (!hit) return null; const [r, b] = hit;
    if (r.dataset.layer) { const l = D.findLayer(S.doc, r.dataset.layer), first = tree.firstElementChild === r; if (y < b.top + b.height * 0.3 && !first) { const above = r.previousElementSibling, la = above.dataset.layer ? above.dataset.layer : itemOf(above.dataset.item).layer.id; return ok(la, 0, b.top); } return shut.has(l.id) || !l.items.length ? { ...ok(l.id, l.items.length, 0), into: r } : ok(l.id, l.items.length, b.bottom); }
    const f = itemOf(r.dataset.item); return y < b.top + b.height / 2 ? ok(f.layer.id, f.index + 1, b.top) : ok(f.layer.id, f.index, b.bottom);
  }
  const ok = (layer, index, y) => ({ layer, index, y, bad: D.findLayer(S.doc, layer).locked });
  function aimLayer(y) {
    const L = S.doc.layers;
    for (let i = L.length - 1; i >= 0; i--) { const top = rectOf('L' + L[i].id).top, last = shut.has(L[i].id) || !L[i].items.length ? rectOf('L' + L[i].id) : rectOf('I' + L[i].items[0].id); if (y < (top + last.bottom) / 2) return { index: i + 1, y: top }; if (y < last.bottom) return { index: i, y: last.bottom }; if (!i) return { index: 0, y: last.bottom }; }
    return null;
  }
  function showDrop(d) {
    for (const r of cache.rows.values()) r.el.classList.toggle('drop-into', !!d && d.into === r.el && !d.bad);
    marker.hidden = !d || !!d.into || !!d.bad; if (!marker.hidden) marker.style.top = d.y - wrap.getBoundingClientRect().top - 1 + 'px';
  }
  function commit(isLayer, ids, d) {
    if (d.bad) { app.status('That layer is locked', 'warn'); return; }
    if (isLayer) { const from = S.doc.layers.findIndex(l => l.id === ids[0]), to = d.index > from ? d.index - 1 : d.index; if (to !== from) cmd.moveLayer(ids[0], to); return; }
    const set = new Set(ids), to = D.findLayer(S.doc, d.layer), index = d.index - to.items.slice(0, d.index).filter(i => set.has(i.id)).length;
    const rest = to.items.filter(i => !set.has(i.id)), next = [...rest.slice(0, index).map(i => i.id), ...ids, ...rest.slice(index).map(i => i.id)];
    if (next.length === to.items.length && next.every((x, i) => x === to.items[i].id)) return;
    if (ids.length === 1) cmd.moveItem(ids[0], d.layer, index);
    else S.update('Reorder', doc => { const got = ids.map(x => { const f = D.findItem(doc, x); return f.layer.items.splice(f.index, 1)[0]; }); D.findLayer(doc, d.layer).items.splice(index, 0, ...got); });
    if (S.ui.selection.some(x => set.has(x))) S.setUI({ layer: d.layer });
  }
  tree.addEventListener('click', e => { if (e.target === tree && !suppress) S.select([]); });

  const layers = section('left.layers', 'Layers', [{ el: wrap, refresh: refreshTree }], { cls: 'grow', actions: [
    button('', 'New layer above the active one', () => cmd.addLayer(), { icon: 'plus' }),
    button('', 'New paint sub-layer in the active layer: the next strokes go into it, and it can be moved, hidden, reordered and given a material on its own (Shift+N)', () => act.newPaint(), { icon: 'sublayer' }), button('', 'Duplicate the active layer', () => cmd.duplicateLayer(), { icon: 'copy' }),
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
