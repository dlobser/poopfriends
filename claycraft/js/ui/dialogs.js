// Help, the export dialog and yes / no questions, all as <dialog>.
import { el, plural, closePopup } from './util.js';
import { slider, checkInput, selectInput } from './controls.js';

function dialog(title, cls, body, foot) {
  const d = el('dialog', { class: 'dlg ' + cls, 'aria-label': title }, [
    el('div', { class: 'dlg-head' }, [el('h2', { text: title }), el('button', { text: 'Close', title: 'Close (Escape)', onclick: () => d.close() })]), body, foot]);
  d.addEventListener('keydown', e => e.stopPropagation());        // the canvas tools must not see these keys
  d.addEventListener('close', () => { closePopup(); d.remove(); });
  document.body.append(d); d.showModal();
  return d;
}

export function confirmDialog(title, text, yes) {
  return new Promise(done => {
    let ok = false;
    const go = el('button', { class: 'primary', text: yes, onclick: () => { ok = true; d.close(); } });
    const d = dialog(title, 'dlg-ask', el('div', { class: 'dlg-text', text }), el('div', { class: 'dlg-foot' }, [el('button', { text: 'Cancel', onclick: () => d.close() }), go]));
    d.addEventListener('close', () => done(ok)); go.focus();
  });
}

const HELP = [
  ['Tools', [['V', 'Select'], ['A', 'Edit points'], ['O', 'Outline'], ['L', 'Line'], ['B', 'Paint'], ['I', 'Lights'], ['H', 'Pan'], ['[  ]', 'Brush size, or line width']]],
  ['Edit', [['Ctrl Z', 'Undo'], ['Ctrl Shift Z, Ctrl Y', 'Redo'], ['Ctrl D', 'Duplicate the selected items or light in place: drag the copy away'], ['Ctrl C, Ctrl V, Ctrl X', 'Copy, paste and cut the selected items or light'], ['Ctrl G', 'Group the selected items'], ['Ctrl Shift G', 'Ungroup'], ['Ctrl A', 'Select everything in the active layer'], ['Delete, Backspace', 'Delete the selected points, items or light'], ['Ctrl ]', 'Bring forward'], ['Ctrl [', 'Send back'], ['Arrow keys', 'Move the selection by 1 pixel; with Shift by 10']]],
  ['File', [['Ctrl S', 'Save'], ['Ctrl O', 'Open'], ['Ctrl E', 'Export'], ['File, Import SVG...', 'Bring an SVG drawing in as shapes: each colour becomes its own material'], ['Drop an SVG on the window', 'The same']]],
  ['View', [['F, Ctrl 0', 'Fit the canvas'], ['Ctrl 1', 'Actual size'], ['+  -', 'Zoom in and out'], ['1 to 6', 'Lit, Colour, Normal, Height, Material, Distance'], ['Tab', 'Hide or show the side panels'], ['Space, middle button', 'Hold and drag to pan'], ['Wheel', 'Zoom at the pointer'], ['?', 'This list']]],
  ['Select tool', [['Click', 'Select an item, or the whole group it is in; Shift adds or removes'], ['Ctrl click', 'Select one piece of a group by itself'], ['Drag', 'Move an item or a group, or select with a rectangle'], ['Alt drag', 'Move a copy'], ['Handles', 'Scale, stretch and rotate; Shift turns in steps of 15 degrees'], ['Double-click', 'Edit the points of the item, or of all shapes of a group']]],
  ['Edit points', [['Click another shape', 'Show its points too; Shift click takes a shape away again'], ['Drag beside the points', 'Pick points of all these shapes with a rectangle; Shift adds'], ['Click a curve', 'Add a point'], ['Drag a curve', 'Bend it'], ['Double-click a point', 'Switch between corner and smooth'], ['Alt drag a point', 'Pull out new handles'], ['Alt drag a handle', 'Move it without the other one']]],
  ['Outline and line', [['Shift', 'Square, circle, or steps of 45 degrees'], ['Alt', 'Draw from the centre'], ['Pen', 'Click for corners, drag for curves'], ['Enter, double-click', 'Finish the pen path'], ['Ctrl Z, Delete', 'Take back the last pen point'], ['Escape', 'Cancel what is in progress, else clear the selection']]],
  ['Shapes and lines', [['Unite, Subtract', 'Buttons in the options bar for two or more shapes: make them one, or cut the upper ones out of the bottom one'], ['Intersect, Exclude', 'Keep only the overlap, or everything but the overlap'], ['Stroke section', 'A line of clay along the outline of a shape. It follows the points; Separate makes it a line of its own'], ['Edge section', 'Waves or noise along the edge, with frequency and size. New lines: Edge... in the options bar'], ['Type: Shape, Line', 'Fill the inside of a line, or turn a shape into a line along its outline. The points stay'], ['Trace line edge', 'Turn a line into a shape that looks the same, with points along its edge']]],
  ['Colour picker', [['Click a swatch', 'Open it: square, hue, hex and palette'], ['+', 'Add the colour to the palette, which is kept with the document'], ['Click a palette colour', 'Use it; drag to move it, right-click or Alt-click to remove it'], ['Arrow keys', 'Nudge the square or the hue; with Shift by ten']]],
  ['Colour and material', [['Colour swatch (top bar)', 'Colour of the selected items, or of new shapes when nothing is selected'], ['Click a material', 'Apply it to the selected items; new shapes use it too'], ['Reset', 'Go back to the colour of the material'], ['Material section', 'Edit the material itself: finish and base colour, for every item that uses it'], ['See-through', 'Clear, how thickness closes it up, and refraction. Start from the kind Glass, or raise Clear on any material'], ['Texture', 'Tiling pictures for colour, normals and height: click a slot or drop a picture on it']]],
  ['Paint tool', [['Shift N, New paint', 'Start a new paint item in this layer; the next strokes go into it'], ['Click a paint item in the Layers list', 'The next strokes go into that one'], ['Cog button', 'Brush settings: how dense, scattered and uneven paint and splatter are, and how colour varies along a stroke and from stroke to stroke'], ['Pen...', 'How much the pressure of a pen changes size and flow']]],
  ['Lights tool', [['Drag', 'Move a light'], ['Drag a sun', 'Turn it: a sun shines from its handle toward the canvas centre'], ['Shift drag a sun', 'Turn it at the same distance from the centre'], ['Alt drag, wheel', 'Raise or lower the selected light. Below zero it is behind the clay and shines through where it is thin (Subsurface)'], ['Drag the target of a spot', 'Aim it'], ['Click a light in the Lights list', 'Show its handles in every tool'], ['Light section', 'The exact numbers: angles of a sun, cone of a spot, reach, softness of shadows, size of highlights']]],
  ['In the panels', [['Click', 'Select a row; Ctrl adds or removes, Shift selects a range'], ['Double-click a name', 'Rename'], ['Drag a row', 'Reorder items, groups and layers, or move an item into or out of a group'], ['Click a group', 'Select all of it; Shift adds it. The arrow folds it. Click an item in it to select only that item'], ['Double-click a label', 'Reset that setting to its default'], ['Up, Down in a number', 'Change by one step; with Shift by ten']]],
];
export function openHelp() {
  if (document.querySelector('dialog[open]')) return;
  dialog('Shortcuts and gestures', 'dlg-help', el('div', { class: 'help-grid' }, HELP.map(([h, rows]) => el('section', {}, [el('h3', { text: h }), el('dl', {}, rows.flatMap(([k, t]) => [el('dt', { text: k }), el('dd', { text: t })]))]))));
}

const kept = {};   // the options last used, per format
let lastFormat = null;
const optionDefault = o => o.default !== undefined ? o.default : o.type === 'bool' ? false : o.type === 'number' ? o.min ?? 0 : choices(o)[0]?.value;
const choices = o => (typeof o.choices === 'function' ? o.choices() : o.choices || []).map(c => c && typeof c === 'object' ? { value: c.value ?? c.id, label: c.label ?? String(c.value ?? c.id) } : { value: c, label: String(c) });

/** A scale as presets and as the size of the picture in pixels: typing either side sets the scale, and the other side follows. */
function scaleInput(app, o, get, set) {
  const ch = choices(o), cv = () => app.store.doc.canvas, at = () => ch.findIndex(x => x.value === get());
  const pick = selectInput(o.label, () => [...ch.map((x, i) => ({ value: String(i), label: x.label })), ...(at() < 0 ? [{ value: 'c', label: `Custom (${+get().toFixed(3)}x)` }] : [])], () => at() < 0 ? 'c' : String(at()), v => { if (v !== 'c') set(ch[+v].value); }, { title: o.description });
  const side = (k, label, other) => slider(label, () => Math.max(1, Math.round(cv()[k] * get())), v => { if (v >= 1) set(Math.min(o.max ?? 64, Math.max(o.min ?? 0.05, v / cv()[k]))); },
    { min: 1, max: 16384, lo: 1, hi: 65536, step: 1, range: false, title: `${label} of the picture of the whole canvas, in pixels. Type any size: the ${other} follows, the proportions stay` });
  const w = side('w', 'Width', 'height'), h = side('h', 'Height', 'width');
  return { el: el('div', {}, [pick.el, w.el, h.el]), refresh() { pick.refresh(); w.refresh(); h.refresh(); } };
}

export function openExport(app) {
  if (document.querySelector('dialog[open]')) return;
  const formats = app.io && Array.isArray(app.io.formats) ? app.io.formats : [];
  if (!formats.length || typeof app.io.export !== 'function') { dialog('Export', 'dlg-ask', el('div', { class: 'dlg-text', text: 'Export is unavailable: the file module is not loaded.' })); return; }
  const list = el('div', { class: 'fmt-list', role: 'listbox', 'aria-label': 'Format' }), opts = el('div', { class: 'fmt-opts' });
  const msg = el('div', { class: 'fmt-msg', role: 'status' }), bar = el('div', { class: 'busy', hidden: true }), go = el('button', { class: 'primary', text: 'Export', onclick: run });
  let fmt = formats.find(f => f.id === lastFormat) || formats[0], values, busy = false;
  const rows = formats.map(f => el('button', { class: 'fmt', role: 'option', onclick: () => { if (!busy) show(f); } }, [el('b', { text: f.label }), el('span', { text: f.description || '' })]));
  list.append(...rows);
  const d = dialog('Export', 'dlg-export', el('div', { class: 'dlg-cols' }, [list, opts]), el('div', { class: 'dlg-foot' }, [msg, bar, go]));
  show(fmt); go.focus();

  function show(f) {
    fmt = f; lastFormat = f.id;
    values = kept[f.id] = kept[f.id] || Object.fromEntries((f.options || []).map(o => [o.key, optionDefault(o)]));
    rows.forEach((r, i) => { r.classList.toggle('sel', formats[i] === f); r.setAttribute('aria-selected', formats[i] === f); });
    const make = o => {
      const get = () => values[o.key], set = v => { values[o.key] = v; c.refresh(); };
      let c;
      if (o.type === 'bool') c = checkInput(o.label, get, set, { title: o.description });
      else if (o.type === 'scale') c = scaleInput(app, o, get, set);
      else if (o.type === 'choice') { const ch = choices(o); c = selectInput(o.label, ch.map((x, i) => ({ value: String(i), label: x.label })), () => String(ch.findIndex(x => x.value === values[o.key])), v => set(ch[+v].value), { title: o.description }); }
      else c = slider(o.label, get, set, { min: o.min ?? 0, max: o.max ?? 100, lo: o.min ?? -Infinity, hi: o.max ?? Infinity, step: o.step ?? 1, def: optionDefault(o), title: o.description, range: o.min !== undefined && o.max !== undefined });
      c.refresh(); return c.el;
    };
    opts.replaceChildren(el('h3', { text: f.label }), ...((f.options || []).length ? f.options.map(make) : [el('div', { class: 'note', text: 'This format has no options.' })]));
    say('');
  }
  function say(t, level = '') { msg.textContent = t; msg.title = t; msg.dataset.level = level; }
  async function run() {
    if (busy) return;
    busy = true; go.disabled = true; bar.hidden = false; say('Exporting');
    await new Promise(r => setTimeout(r, 30));                    // let the page show it before the heavy work starts
    try {
      const r = await app.io.export(fmt.id, { ...values }), files = r && r.files || [];
      const names = files.map(f => f.name).join(', '); say(files.length ? `${plural(files.length, 'file')}: ${names}` : 'Export finished', 'ok'); app.status('Exported ' + (names || fmt.label), 'ok');
    } catch (e) { say('Export failed: ' + (e && e.message || e), 'error'); app.status('Export failed: ' + (e && e.message || e), 'error'); }
    busy = false; go.disabled = false; bar.hidden = true;
  }
  return d;
}
