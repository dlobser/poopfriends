// What the buttons, menus and shortcuts do, where app.cmd alone is not enough. `createActions(app)` -> plain functions,
// plus the shared questions about the selection. Every call into another module is guarded: it may be a stand-in.
import { MIXED, common } from './controls.js';
import { el, clamp, plural, round } from './util.js';
import { paintColor, recolourPaint } from './calc.js';
import { fieldEmpty } from '../core/field.js';
import { openExport, openHelp, confirmDialog } from './dialogs.js';

export const MATERIAL_KIND_LABELS = { clay: 'Clay', matte: 'Matte', plastic: 'Plastic', shiny: 'Shiny', wet: 'Wet', glass: 'Glass' };
export const LIGHT_TYPES = [
  { value: 'point', label: 'Point', title: 'A lamp at a place above the canvas' },
  { value: 'sun', label: 'Sun', title: 'Parallel light from its position toward the canvas centre, equal everywhere' },
  { value: 'spot', label: 'Spot', title: 'A lamp that shines in a cone toward a target on the canvas' }];
/** The type of a light in one or two words. A height below zero is behind the clay. */
export const lightLabel = l => LIGHT_TYPES.find(t => t.value === l.type).label + (l.z < 0 ? ', behind' : '');
export const VIEW_LABELS = {
  lit: ['Lit', 'The finished look: materials, lights and shadows'], albedo: ['Colour', 'The base colour without any light'],
  normal: ['Normal', 'Which way the surface faces, as colours'], height: ['Height', 'How high the surface is: white is highest'],
  material: ['Material', 'Roughness, shine, coat and subsurface as colour channels'], sdf: ['Distance', 'Distance to the nearest clay edge'],
};
export const TOOL_INFO = {
  select: ['Select', 'V', 'Select, move, scale and rotate items'], node: ['Edit points', 'A', 'Edit the points and handles of an outline or tube'],
  outline: ['Outline', 'O', 'Draw a closed shape'], line: ['Line', 'L', 'Draw a line that becomes an editable tube'],
  paint: ['Paint', 'B', 'Lay down, splatter, erase or smear paint'], light: ['Lights', 'I', 'Move and add lights on the canvas'], pan: ['Pan', 'H', 'Move the view'],
};

export function createActions(app) {
  const S = app.store, D = app.doc;
  const has = (o, f) => !!o && typeof o[f] === 'function';
  const missing = what => app.status(what + ' is not available', 'warn');

  // ---- the selection, looked up once per change ----
  let cache = { doc: null, sel: null, all: [], free: [] };
  function look() {
    if (cache.doc === S.doc && cache.sel === S.ui.selection) return cache;
    const all = S.ui.selection.map(id => D.findItem(S.doc, id)).filter(Boolean);
    return (cache = { doc: S.doc, sel: S.ui.selection, all: all.map(f => f.item), free: all.filter(f => !f.item.locked && !f.layer.locked).map(f => f.item) });
  }
  const selected = () => look().all, editable = () => look().free;
  /** get / edit a value over the selected items that pass `test`. Locked items are shown but not changed. */
  const multi = (fn, test) => common(test ? selected().filter(test) : selected(), fn);
  const editMulti = (label, fn, opts, test) => { const ids = (test ? editable().filter(test) : editable()).map(i => i.id); if (ids.length) app.cmd.editItems(ids, label, fn, opts); };

  const isTube = i => i.type === 'tube', isPaint = i => i.type === 'paint', hasPaths = i => !!i.paths;
  let recolour = { key: null, t: 0 };

  // ---- wet paint ----
  function wetCount(id) {
    if (has(app.paint, 'wetCount')) return app.paint.wetCount(id);
    let n = 0; for (const [k, s] of S.paint) if (id === null || k === id) for (let i = 0; i < s.n; i++) if (s.life[i] > 0) n++;
    return n;
  }
  /** { live, wet, baked } of one paint item, or of all of them (null). */
  function paintStats(id) {
    if (has(app.paint, 'stats') && !app.paint.stub) return app.paint.stats(id);
    let live = 0, baked = false; for (const [k, s] of S.paint) if (id === null || k === id) { live += s.n; if (!fieldEmpty(s.baked)) baked = true; }
    return { live, wet: live ? wetCount(id) : 0, baked };
  }
  const paintIds = () => S.doc.layers.flatMap(l => l.items.filter(isPaint).map(i => i.id));
  let settling = null;
  function pickFile(accept, use) {
    const f = el('input', { type: 'file', accept, hidden: true });
    f.addEventListener('change', () => { if (f.files[0]) use(f.files[0]); f.remove(); });
    f.addEventListener('cancel', () => f.remove());
    document.body.append(f); f.click();
  }

  const act = {
    S, D, has, missing, selected, editable, multi, editMulti, isTube, isPaint, hasPaths, wetCount, paintStats, MIXED,
    itemMeta: i => ({ outline: 'outline', tube: 'tube', paint: 'paint' }[i.type]),

    // ---- file ----
    paintDirty: false,
    get dirty() { return app.io && typeof app.io.dirty === 'boolean' ? app.io.dirty : S.dirty || act.paintDirty; },   // the file module also knows about paint and restored work
    async ask(title, text, yes) { return !act.dirty || confirmDialog(title, text, yes); },
    async newProject() { if (!has(app.io, 'newProject')) return missing('New'); if (await act.ask('New document', 'The open document has changes that are not saved. They will be lost.', 'Discard and start new')) await act.run('New', () => app.io.newProject({ ask: false })); },
    async open() { if (!has(app.io, 'openDialog')) return missing('Open'); if (await act.ask('Open a document', 'The open document has changes that are not saved. They will be lost if you open another one.', 'Continue')) await act.run('Open', () => app.io.openDialog({ ask: false })); },
    async save() { if (!has(app.io, 'saveProject')) return missing('Save'); await act.run('Save', () => app.io.saveProject()); },
    exportDialog() { openExport(app); },
    help() { openHelp(); },
    picture(as) {
      if (!has(app.io, 'importImage')) return missing('Picture import');
      pickFile('image/*', file => act.run('Picture', () => app.io.importImage(file, as)));
    },
    importSVG() {
      if (!has(app.io, 'importSVG')) return missing('SVG import');
      pickFile('.svg,image/svg+xml', file => act.run('SVG import', () => app.io.importSVG(file)));
    },
    /** Run something that may fail and say so in the status bar. */
    async run(what, fn) { try { return await fn(); } catch (e) { if (e && e.name === 'AbortError') return; app.status(`${what} failed: ${e && e.message || e}`, 'error'); } },

    // ---- view ----
    zoom(f) { const [w, h] = app.viewSize(); app.zoomAt(w / 2, h / 2, f); },
    zoom100() { act.zoom(1 / S.ui.view.zoom); },
    fit() { app.fitView(); },
    togglePanels() { document.body.classList.toggle('panels-hidden'); app.requestRender(); },
    tool(t) { S.setUI({ tool: t }); },

    // ---- dripping ----
    pause() { S.setUI({ simPaused: !S.ui.simPaused }); },
    get settling() { return !!settling; },
    /** Let everything that is wet run to its end, in slices so the page stays usable. */
    async settle() {
      if (settling) { settling.stop = true; return; }
      if (!has(app.paint, 'advance')) return missing('Settle');
      const ids = paintIds().filter(id => wetCount(id) > 0); if (!ids.length) return app.status('No wet paint');
      S.checkpointPaint('Settle paint', ids);
      const job = settling = { stop: false }; let t = 0; S.setUI({});
      try {
        while (!job.stop && wetCount(null) > 0 && t < 180) {
          const until = performance.now() + 40; do { app.paint.advance(0.25); t += 0.25; } while (performance.now() < until && t < 180 && wetCount(null) > 0);
          app.status(`Settling: ${plural(wetCount(null), 'blob')} still wet`); app.requestRender();
          await new Promise(r => setTimeout(r, 0));
        }
        app.status(job.stop ? 'Settling stopped' : wetCount(null) ? 'Some paint is still wet' : 'Paint has settled', 'ok');
      } catch (e) { app.status('Settle failed: ' + e.message, 'error'); }
      settling = null; for (const id of ids) S.touchPaint(id); S.setUI({});
    },
    dryAll() { if (!has(app.paint, 'dry')) return missing('Dry all'); if (!wetCount(null)) return app.status('No wet paint'); app.paint.dry(null); app.requestRender(); },
    rewet() {
      if (!has(app.paint, 'rewet')) return missing('Re-wet');
      const l = editable().filter(isPaint); if (!l.length) return;
      let n = 0, baked = false, idle = false;
      for (const i of l) { const s = paintStats(i.id); if (s.baked) baked = true; if (s.live && !(i.drip.on && i.drip.time > 0)) idle = true; n += app.paint.rewet(i.id) || 0; }
      if (n) app.status(`${plural(n, 'blob')} wet again${baked ? '. Baked paint stays as it is' : ''}`);
      else app.status(idle ? 'Nothing runs: Drips is off or Drip time is 0' : baked ? 'Baked paint cannot be rewetted' : 'No paint to rewet', 'warn');   // say why nothing happened
      app.requestRender();
    },
    /** The selected paint items with set blobs that can be baked. */
    bakeable: () => editable().filter(i => { if (!isPaint(i)) return false; const s = paintStats(i.id); return s.live - s.wet > 0; }),
    bake() {
      if (!has(app.paint, 'bake')) return missing('Bake');
      let n = 0; for (const i of act.bakeable()) n += app.paint.bake(i.id) || 0;
      app.status(n ? `${plural(n, 'blob')} baked` : 'No set blobs to bake');
      app.requestRender();
    },
    /** A new, empty paint item for the next strokes, whatever tool is active. */
    newPaint() {
      if (S.ui.tool !== 'paint') act.tool('paint');
      if (S.ui.light) S.selectLight(null);                         // or the light would stay selected next to the new item, and Delete would take it
      const id = app.cmd.newPaint(); if (!id) return;              // the command has said why not
      app.status(`The next strokes go into "${D.findItem(S.doc, id).item.name}"`);
    },
    dry() { if (!has(app.paint, 'dry')) return missing('Dry now'); for (const i of editable().filter(isPaint)) if (wetCount(i.id)) app.paint.dry(i.id); app.requestRender(); },

    // ---- drip settings: of the selected paint, or of the brush for new paint ----
    drip: k => { const l = selected().filter(isPaint); return l.length ? common(l, i => i.drip[k]) : S.ui.brush.drip[k]; },
    setDrip: (k, v, o) => { if (selected().some(isPaint)) editMulti('Drip ' + k, i => { i.drip[k] = v; }, o, isPaint); else act.setBrush({ drip: { ...S.ui.brush.drip, [k]: v } }); },
    setBrush: p => S.setUI({ brush: p }),
    setVary: p => act.setBrush({ vary: { ...S.ui.brush.vary, ...p } }),                 // setUI merges one level deep only
    setPressure: p => act.setBrush({ pressure: { ...S.ui.brush.pressure, ...p } }),
    varies: () => { const v = S.ui.brush.vary; return v.hue > 0 || v.sat > 0 || v.val > 0; },
    setShape: p => S.setUI({ shape: p }),
    setSurface: (k, v) => S.setUI({ shape: { surface: { ...S.ui.shape.surface, [k]: v } } }),

    // ---- paths ----
    setNodeKind(corner) {
      const p = S.primary(), nodes = S.ui.nodes; if (!p || !p.item.paths || !nodes.length || !editable().includes(p.item)) return;
      if (!has(app.geom, 'setNodeKind')) return missing('Point type');
      app.cmd.editItems([p.item.id], corner ? 'Corner points' : 'Smooth points', it => { for (const n of nodes) if (it.paths[n.path]?.nodes[n.node]) it.paths[n.path] = app.geom.setNodeKind(it.paths[n.path], n.node, corner ? 1 : 0); });
    },
    simplify() {
      if (!has(app.geom, 'simplifyPath')) return missing('Simplify');
      const items = editable().filter(hasPaths), count = l => l.reduce((n, i) => n + i.paths.reduce((m, p) => m + p.nodes.length, 0), 0); if (!items.length) return;
      const made = new Map(items.map(i => [i.id, i.paths.map(p => app.geom.simplifyPath(p, 1.5 / i.scale))])), before = count(items);
      const after = [...made.values()].flat().reduce((n, p) => n + p.nodes.length, 0);
      if (after >= before) return app.status(`Already simple: ${plural(before, 'point')}`);
      S.selectNodes([]); app.cmd.editItems([...made.keys()], 'Simplify', it => { it.paths = made.get(it.id); });
      app.status(`Simplified from ${before} to ${after} points`, 'ok');
    },

    // ---- [ and ] ----
    size(dir) {
      const step = (v, lo, hi) => { const n = round(v * (dir > 0 ? 1.12 : 1 / 1.12), v < 10 ? 1 : 0); return clamp(n === v ? v + dir : n, lo, hi); };
      const t = S.ui.tool;
      if (t === 'paint') { const v = step(S.ui.brush.size, 1, 400); act.setBrush({ size: v }); app.status('Brush size ' + v); }
      else if (t === 'line') { const v = step(S.ui.shape.width, 0.5, 600); act.setShape({ width: v }); app.status('Line width ' + v); }
      else if (editable().some(isTube)) { editMulti('Tube width', i => { i.width = step(i.width, 0.5, 600); }, { coalesce: 'key-width' }, isTube); }
    },

    // ---- materials: which one the inspector edits (the last one picked, or that of the last item selected) ----
    material: null,
    pickMaterial(id) { act.material = id; S.setUI({ shape: { material: id } }); },
    currentMaterial: () => S.doc.materials.find(m => m.id === act.material) || S.doc.materials[0],
    applyMaterial() { const id = act.currentMaterial().id; editMulti('Apply material', i => { i.material = id; }); },
    /** Choose a material: the selected items take it (and give up a colour of their own), and new shapes will use it. */
    chooseMaterial(id) {
      const m = S.doc.materials.find(x => x.id === id); if (!m) return; act.material = id; S.setUI({ shape: { material: id, color: null } });
      const n = editable().length; if (!n) return app.status(`New shapes will be ${m.name}`);
      editMulti('Material', i => { i.material = id; i.color = null; }); app.status(`${m.name} applied to ${plural(n, 'item')}`);
    },

    // ---- fill: the colour and material of the selection, or of new shapes when nothing is selected ----
    /** The colour an item shows: its own, else its material's. Paint shows the average of its blobs, or of its baked paint. */
    itemColor(i) {
      return isPaint(i) && paintColor(S.paint.get(i.id)) || D.itemColor(S.doc, i);
    },
    fillColor() { const l = selected(); return l.length ? common(l, i => act.itemColor(i)) : S.ui.shape.color || D.findMaterial(S.doc, S.ui.shape.material).color; },
    /** True when the colour shown is a colour of its own, not the material's. */
    fillOwn() { const l = selected(); return l.length ? l.some(i => !isPaint(i) && i.color) : !!S.ui.shape.color; },
    fillMaterial() { const l = selected(); return l.length ? common(l, i => i.material) : S.ui.shape.material; },
    setFillColor(v, opts = {}) {
      if (!selected().length) return act.setShape({ color: v });
      editMulti('Colour', i => { i.color = v; }, opts, i => !isPaint(i));
      const paints = editable().filter(isPaint); if (!paints.length) return;   // paint has no colour of its own: recolour its blobs and its baked paint
      const now = performance.now(), key = opts.coalesce || null;
      if (!key || key !== recolour.key || now - recolour.t > 1200) S.checkpointPaint('Paint colour', paints.map(i => i.id));
      recolour = { key, t: now };
      const r = parseInt(v.slice(1, 3), 16), g = parseInt(v.slice(3, 5), 16), b = parseInt(v.slice(5, 7), 16);
      for (const it of paints) { const s = S.paint.get(it.id); if (!s) continue; recolourPaint(s, r, g, b); S.touchPaint(it.id); }
      app.requestRender();
    },
    clearFillColor() { if (!selected().length) return act.setShape({ color: null }); editMulti('Material colour', i => { i.color = null; }, {}, i => !isPaint(i)); },
    /** How many items use a material. */
    /** How many items outside the selection use the material being edited, when the selection uses it too: an edit would change those as well. */
    materialShared() { const id = act.currentMaterial().id, mine = new Set(editable().filter(i => i.material === id).map(i => i.id)); return mine.size ? act.materialUse(id) - mine.size : 0; },
    separateMaterial() {
      const id = act.currentMaterial().id, ids = editable().filter(i => i.material === id).map(i => i.id), c = app.cmd.separateMaterial(id, ids); if (!c) return;
      act.material = c; S.setUI({ shape: { material: c } }); app.status(`${plural(ids.length, 'item')} now ${ids.length === 1 ? 'has' : 'have'} "${S.doc.materials.find(m => m.id === c).name}" to ${ids.length === 1 ? 'itself' : 'themselves'}`);
    },
    materialUse: id => S.doc.layers.reduce((n, l) => n + l.items.filter(i => i.material === id).length, 0),
    materialOptions: () => S.doc.materials.map(m => ({ value: m.id, label: m.name })),
    deleteMaterial() {
      const m = act.currentMaterial(), used = S.doc.layers.reduce((n, l) => n + l.items.filter(i => i.material === m.id).length, 0);
      if (app.cmd.deleteMaterial(m.id) && used) app.status(`${plural(used, 'item')} now use${used === 1 ? 's' : ''} ${S.doc.materials[0].name}`);
    },
  };
  return act;
}
