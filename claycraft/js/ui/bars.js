// Top bar, tool bar, tool options bar and status bar.
import { el, setText, setTitle, focused, toggleMenu, togglePopup, plural } from './util.js';
import { typed, slider, colorInput, selectInput, checkInput, segs, button, when } from './controls.js';
import { TOOL_INFO, VIEW_LABELS } from './actions.js';
import { edgeControls, brushPanel } from './panels.js';
import { ICONS } from './icons.js';
import { paintEmpty } from '../core/field.js';

const group = (label, items, cls = '') => el('div', { class: 'bar-group ' + cls, role: 'group', 'aria-label': label }, items.map(i => i.el || i));
export const CAPS = [{ value: 'round', label: 'Round', title: 'Rounded ends' }, { value: 'flat', label: 'Flat', title: 'Ends cut off straight' }, { value: 'taper', label: 'Taper', title: 'Ends that thin out to a point' }];

export function buildTopbar(app, act) {
  const S = app.store, name = el('input', { type: 'text', class: 'doc-name', title: 'Document name', 'aria-label': 'Document name', spellcheck: 'false' });
  name.addEventListener('change', () => { const v = name.value.trim(); if (v && v !== S.doc.name) app.cmd.editScene('Rename document', d => { d.name = v; }); });
  name.addEventListener('blur', () => { name.value = S.doc.name; });
  name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') name.value = S.doc.name; if (e.key === 'Escape' || e.key === 'Enter') name.blur(); });
  const file = el('button', { text: 'File', title: 'New, open, save, export and pictures', 'aria-haspopup': 'menu', onclick: () => toggleMenu(file, [
    { label: 'New', run: act.newProject, title: 'Start an empty document' }, { label: 'Open...', key: 'Ctrl O', run: act.open, title: 'Open a saved .claycraft file' }, { label: 'Save', key: 'Ctrl S', run: act.save, title: 'Save the document with its paint and pictures' }, null,
    { label: 'Export...', key: 'Ctrl E', run: act.exportDialog, title: 'Pictures, maps and game data' }, null,
    { label: 'Background picture...', run: () => act.picture('background'), title: 'Put a picture behind the clay' }, { label: 'Reference picture...', run: () => act.picture('reference'), title: 'A picture to trace: shown while working, never exported' },
    { label: 'Import SVG...', run: act.importSVG, title: 'Bring an SVG drawing in as shapes: each colour becomes its own material' }]) });
  const undo = button('', 'Undo', () => S.undo(), { icon: 'undo', enabled: () => S.canUndo }), redo = button('', 'Redo', () => S.redo(), { icon: 'redo', enabled: () => S.canRedo });
  const modes = segs('', app.doc.VIEW_MODES.map((m, i) => ({ value: m, label: VIEW_LABELS[m][0], title: `${VIEW_LABELS[m][1]} (${i + 1})` })), () => S.ui.mode, v => S.setUI({ mode: v }), { title: 'View' });
  const overlays = button('Overlays', 'Show outlines, points and light handles on top of the picture', () => S.setUI({ overlays: !S.ui.overlays }), { on: () => S.ui.overlays });
  const pct = el('button', { class: 'zoom-pct', title: 'Zoom. Click for actual size (Ctrl 1)', onclick: act.zoom100 });
  const pause = button('Pause', 'Freeze dripping everywhere until this is switched off', act.pause, { on: () => S.ui.simPaused });
  const settle = button('Settle', 'Run all wet paint to its end now. Click again to stop', act.settle, { on: () => act.settling }), dryAll = button('Dry all', 'Set all paint where it is now', act.dryAll);
  app.els.topbar.append(
    group('Document', [name, file, undo, redo]), group('View', [modes, overlays]),
    group('Zoom', [button('−', 'Zoom out (-)', () => act.zoom(1 / 1.25), { cls: 'sq' }), pct, button('+', 'Zoom in (+)', () => act.zoom(1.25), { cls: 'sq' }), button('Fit', 'Fit the canvas in the window (F)', act.fit), button('100%', 'Actual size (Ctrl 1)', act.zoom100)]),
    group('Dripping paint', [el('span', { class: 'bar-label', text: 'Drips' }), pause, settle, dryAll]), group('Help', [button('Help', 'All shortcuts and gestures (?)', act.help)], 'end'));
  const zoom = () => setText(pct, Math.round(S.ui.view.zoom * 100) + '%');
  const history = () => { undo.refresh(); redo.refresh(); setTitle(undo.el, S.canUndo ? `Undo ${S.undoLabel} (Ctrl Z)` : 'Nothing to undo'); setTitle(redo.el, S.canRedo ? `Redo ${S.redoLabel} (Ctrl Shift Z)` : 'Nothing to redo'); };
  return { zoom, history, refresh() { if (!focused(name)) name.value = S.doc.name; history(); zoom(); for (const c of [modes, overlays, pause, settle]) c.refresh(); } };
}

export function buildToolbar(app, act) {
  const S = app.store, btns = app.doc.TOOLS.map(t => { const [n, k, what] = TOOL_INFO[t]; return button('', `${n} (${k}): ${what}`, () => act.tool(t), { icon: t, cls: 'tool', on: () => S.ui.tool === t }); });
  app.els.toolbar.append(...btns.map(b => b.el));
  return { refresh: () => btns.forEach(b => b.refresh()) };
}

/** The drip sliders; used by the options bar and the inspector. */
export function dripControls(act, pick) {
  const d = act.D.DEFAULT_DRIP, s = (k, label, o) => slider(label, () => act.drip(k), (v, x) => act.setDrip(k, v, x), { def: d[k], ...o });
  const all = {
    on: () => checkInput('Drips', () => act.drip('on'), v => act.setDrip('on', v), { title: 'Whether wet paint runs at all' }),
    time: () => s('time', 'Drip time', { min: 0, max: 30, hi: 120, step: 0.1, pow: 2, title: 'How many seconds fresh paint keeps running before it sets' }),
    length: () => s('length', 'Length', { min: 0, max: 5, hi: 10, step: 0.05, title: 'How far a drip gets before it is used up' }),
    speed: () => s('speed', 'Speed', { min: 0, max: 5, hi: 10, step: 0.05, title: 'How fast the paint runs' }),
    angle: () => s('angle', 'Angle', { min: 0, max: 360, lo: -360, step: 1, title: 'The direction it runs, in degrees: 0 right, 90 down, 180 left, 270 up' }),
    runny: () => s('runny', 'Runny', { title: '0: only thick pools let go. 1: everything runs' }),
    trail: () => s('trail', 'Trail', { title: 'How much paint a drip leaves behind it' }),
    fingers: () => s('fingers', 'Fingers', { title: 'How strongly the paint gathers into separate runs' }),
  };
  return pick.map(k => all[k]());
}

export function buildOptbar(app, act) {
  const S = app.store, cmd = app.cmd, ui = S.ui, U = app.doc, surf = k => ui.shape.surface[k];
  const drawSegs = (key, list) => segs('', list, () => ui.draw[key], v => S.setUI({ draw: { [key]: v } }), { title: 'How to draw' });
  const material = () => selectInput('Material', act.materialOptions, () => ui.shape.material, v => act.pickMaterial(v), { title: 'The material new shapes get' });
  // colour and material: of the selected items, or of new shapes when nothing is selected
  const fill = () => [
    colorInput('Colour', () => act.fillColor(), (v, x) => act.setFillColor(v, x), { title: 'Colour of the selected items, or of new shapes when nothing is selected. Click the swatch to change it' }),
    button('Reset', "Go back to the material's own colour", () => act.clearFillColor(), { enabled: () => act.fillOwn() }),
    selectInput('Material', act.materialOptions, () => act.fillMaterial(), v => act.chooseMaterial(v), { title: 'Material of the selected items, or of new shapes when nothing is selected: clay, matte, plastic, shiny or glass, with its own colour' }), sep()];
  const height = () => slider('Height', () => surf('height'), v => act.setSurface('height', v), { min: 0, max: 200, ...typed('height'), step: 1, pow: 2, def: U.DEFAULT_SURFACE.height, title: 'How high new shapes are at their highest point, in pixels' });
  const smooth = () => slider('Smooth', () => ui.shape.smooth, v => act.setShape({ smooth: v }), { def: 0.5, title: 'How much a freehand stroke is smoothed into a clean curve' });
  const any = () => act.editable().length > 0, tubes = () => act.editable().some(act.isTube), paths = () => act.editable().some(act.hasPaths), nodes = () => act.pickedNodes().size > 0;
  const convert = () => button('Trace line edge', 'Turn the selected lines into shapes that look the same, with points along the edge of the line. The centre line is lost.\nTo fill the area inside a line instead, set Type to Shape in the Item section', () => cmd.tubeToOutline(), { enabled: tubes });

  const arithmetic = () => { const b = (op, label, title) => button('', `${label}: ${title}`, () => act.combine(op), { icon: op, enabled: act.canCombine }), l = [
    b('unite', 'Unite', 'make the selected shapes and lines into one shape'), b('subtract', 'Subtract', 'cut the upper shapes out of the bottom one'),
    b('intersect', 'Intersect', 'keep only where all the selected shapes overlap'), b('exclude', 'Exclude', 'keep everything except where the shapes overlap')];
    return { el: el('div', { class: 'joined', role: 'group', 'aria-label': 'Shape arithmetic' }, l.map(x => x.el)), refresh: () => l.forEach(x => x.refresh()) }; };

  const dripWho = el('span', { class: 'bar-label drip-who' });
  /** A button that opens a small panel of controls. lit(): the button is also drawn switched on while this is true. */
  const pop = (label, title, controls, lit, { icon, cls = 'panel-pop' } = {}) => {
    const box = el('div', {}, controls.map(c => c.el || c)), all = () => { for (const c of controls) if (c.refresh) c.refresh(); };
    const mark = () => { if (lit) btn.classList.toggle('on', box.isConnected || lit()); };   // closing the popup takes the switched-on look away: put it back
    const btn = el('button', { ...(icon ? { class: 'icon', html: ICONS[icon], 'aria-label': label } : { text: label }), title, 'aria-haspopup': 'dialog', onclick: () => { all(); togglePopup(btn, box, cls, mark); } });
    return { el: btn, refresh() { mark(); if (box.isConnected) all(); } };
  };
  const drip = dripControls(act, ['on', 'time']); drip[1].el.classList.add('strong');
  // where the next stroke goes: the same rule as cmd.paintTarget
  const target = () => { const p = S.primary(); return p && act.isPaint(p.item) && p.item.visible && !p.item.locked && p.layer.visible && !p.layer.locked ? p.item : null; };
  const who = { el: dripWho, refresh() {
    const t = target(), n = act.selected().filter(act.isPaint).length; setText(dripWho, 'Into ' + (t ? t.name : 'new paint'));
    setTitle(dripWho, (t ? `Strokes go into the paint item "${t.name}".` : 'The next stroke starts a new paint item in the active layer.') + (n > 1 ? ` The drip settings to the right belong to the ${n} selected paint items` : n ? ' The drip settings to the right belong to the selected paint item' : ' The drip settings to the right are for new paint'));
  } };
  const settings = brushPanel(app, act), press = (k, label, title) => slider(label, () => ui.brush.pressure[k], v => act.setBrushSet('pressure', { [k]: v }), { def: U.DEFAULT_PRESSURE[k], title });
  const brush = (k, label, o) => slider(label, () => ui.brush[k], v => act.setBrush({ [k]: v }), { def: U.DEFAULT_BRUSH[k], ...o });
  const sep = () => el('span', { class: 'bar-sep' }), note = (t, title) => el('span', { class: 'bar-label', text: t, title });

  /** The wavy edge new lines and shapes start with (ui.shape.edge): a cog, lit while the edge is not clean. */
  const edgePop = lines => pop('Edge of new ' + (lines ? 'lines' : 'shapes'), `Edge settings: a wavy edge (sine or noise) for what you draw next, ${lines ? 'lines' : 'shapes'} and ${lines ? 'shapes' : 'lines'} alike. Lit while it is not clean.\nThe Edge section on the right changes what is selected`,
    [el('h3', { text: 'Edge of new lines and shapes' }), ...edgeControls(U, k => ui.shape.edge[k], act.setEdge, () => lines)], () => ui.shape.edge.kind !== 'none', { icon: 'cog' });
  const bars = {
    select: [...fill(),
      button('Forward', 'Bring forward by one in its layer (Ctrl ])', () => cmd.arrange(1), { enabled: any }), button('Back', 'Send back by one in its layer (Ctrl [)', () => cmd.arrange(-1), { enabled: any }),
      button('To front', 'To the top of its layer', () => cmd.arrange(Infinity), { enabled: any }), button('To back', 'To the bottom of its layer', () => cmd.arrange(-Infinity), { enabled: any }), sep(),
      button('Flip H', 'Flip horizontal: mirror the selection left to right', () => cmd.flip('h'), { enabled: any }), button('Flip V', 'Flip vertical: mirror the selection top to bottom', () => cmd.flip('v'), { enabled: any }), sep(),
      button('Duplicate', 'Duplicate the selected items, or the selected light, in place: the copy lies exactly on the original and is selected (Ctrl D)', () => act.duplicate(), { enabled: () => act.selected().length > 0 || !!S.ui.light }), button('Delete', 'Delete the selection (Delete)', () => cmd.deleteSelection(), { enabled: any, cls: 'danger' }), sep(),
      button('Group', 'Group the selected items of one layer, so that they are picked and moved together (Ctrl G)', act.group, { enabled: act.canGroup }), button('Ungroup', 'Dissolve the group: its items stay where they are (Ctrl Shift G)', act.ungroup, { enabled: act.canUngroup }), sep(), arithmetic(), sep(),
      convert(), button('Centre origin', 'Put the point the item turns and scales about at its centre', () => cmd.centreOrigin(), { enabled: paths })],
    node: [...fill(),
      button('Smooth', 'Make the selected points smooth: their handles stay in line', () => act.setNodeKind(false), { enabled: nodes }), button('Corner', 'Make the selected points corners: their handles move independently', () => act.setNodeKind(true), { enabled: nodes }),
      button('Delete points', 'Delete the selected points (Delete)', () => cmd.deleteNodes(), { enabled: nodes, cls: 'danger' }), sep(),
      button('Simplify', 'Use fewer points for nearly the same shape', () => act.simplify(), { enabled: paths }), convert(), sep(), arithmetic()],
    outline: [drawSegs('outline', [{ value: 'free', label: 'Free', title: 'Drag to draw the outline by hand' }, { value: 'pen', label: 'Pen', title: 'Click to place points, drag for curves' }, { value: 'rect', label: 'Rectangle', title: 'Drag a rectangle' }, { value: 'ellipse', label: 'Ellipse', title: 'Drag an ellipse' }]),
      when(smooth(), () => ui.draw.outline === 'free'), edgePop(false), sep(), ...fill(), height()],
    line: [drawSegs('line', [{ value: 'free', label: 'Free', title: 'Drag to draw the line by hand' }, { value: 'pen', label: 'Pen', title: 'Click to place points, drag for curves' }, { value: 'straight', label: 'Straight', title: 'Drag a straight line' }]),
      slider('Width', () => ui.shape.width, v => act.setShape({ width: v }), { min: 1, max: 200, ...typed('width'), step: 1, pow: 2, def: 26, title: 'How thick new lines are, in pixels ([ and ])' }),
      segs('Caps', CAPS, () => ui.shape.caps, v => act.setShape({ caps: v }), { title: 'The ends of new lines' }), when(smooth(), () => ui.draw.line === 'free'),
      when(slider('Pressure', () => ui.shape.pressure, v => act.setShape({ pressure: v }), { def: 0.7, title: 'How much a light touch of a pen thins the line. At full pressure the line has the set Width. 0: pressure has no effect' }), () => ui.draw.line === 'free'),
      edgePop(true), sep(), ...fill(), height()],
    paint: [segs('', [{ value: 'paint', label: 'Paint', title: 'Lay paint down along the stroke' }, { value: 'splatter', label: 'Splatter', title: 'Fling droplets around the brush' }, { value: 'erase', label: 'Erase', title: 'Remove paint under the brush' }, { value: 'smear', label: 'Smear', title: 'Push paint along the stroke' }], () => ui.brush.mode, v => act.setBrush({ mode: v }), { title: 'Brush' }),
      brush('size', 'Size', { min: 1, max: 200, hi: 400, step: 1, pow: 2, title: 'Brush size in pixels ([ and ])' }), brush('flow', 'Flow', { title: 'How much paint comes out' }),
      colorInput('Colour', () => ui.brush.color, v => act.setBrush({ color: v }), { title: 'The colour of new paint' }),
      pop('Brush settings', 'Brush settings: density, spread and grain of paint and splatter, and how the colour varies. Lit while anything is away from its default', settings.controls, settings.lit, { icon: 'cog', cls: 'panel-pop brush-pop' }),
      pop('Pen...', 'How the pressure of a pen changes the brush', [
        press('size', 'Size', 'How much a light touch of a pen reduces the brush size. 0: pressure has no effect'), press('flow', 'Flow', 'How much a light touch of a pen reduces the flow. 0: pressure has no effect'),
        el('div', { class: 'note', text: 'Pressure works with a pen or stylus that the browser reports as a pen.' })]), sep(),
      button('New paint', 'Start a new paint item in this layer (Shift N). The next strokes go into it, and it can be moved, hidden and reordered on its own', act.newPaint), who, ...drip,
      pop('More...', 'Length, speed, angle, runny, trail and fingers', dripControls(act, ['length', 'speed', 'angle', 'runny', 'trail', 'fingers']))],
    light: [button('Add light', 'Add a point light in the middle of the canvas and select it', () => cmd.addLight()), note('Drag a light to move it, a sun to turn it. Alt-drag for height: below zero is behind the clay. A spot has a target handle', 'A sun shines from its handle toward the canvas centre, so dragging it around the centre turns it; Shift keeps its distance. Alt-drag or the wheel changes the height: lower gives longer shadows, and below zero the light is behind the clay and shines through where it is thin. A spot aims at its second handle. A light picked in the Lights list shows in every tool. The Light section on the right has the exact numbers')],
    pan: [note('Drag to move the view'), button('Fit', 'Fit the canvas in the window (F)', act.fit), button('100%', 'Actual size (Ctrl 1)', act.zoom100)],
  };
  const boxes = {};
  for (const t in bars) app.els.optbar.append(boxes[t] = el('div', { class: 'opts', 'data-tool': t, hidden: true }, bars[t].map(c => c.el || c)));
  return { refresh() { for (const t in boxes) boxes[t].hidden = t !== ui.tool; for (const c of bars[ui.tool] || []) if (c.refresh) c.refresh(); } };
}

export function buildStatusbar(app, act) {
  const S = app.store, cell = (cls, title) => el('span', { class: 'st ' + cls, title });
  const pos = cell('st-pos', 'Pointer position in canvas pixels'), zoom = cell('st-zoom', 'Zoom'), sel = cell('st-sel', 'Selection'), blobs = cell('st-blobs', 'Paint blobs, and how many are still wet. Baked: some paint is no longer kept as separate blobs'), ms = cell('st-ms', 'Time to draw the last picture'), dirty = cell('st-dirty', 'The document has changes that are not saved');
  app.els.statusbar.append(sel, blobs, pos, zoom, ms, dirty);
  const text = document.getElementById('status-text');
  const tick = () => {
    const p = app.tools && app.tools.pointer; setText(pos, p && p.inside ? `${Math.round(p.x)}, ${Math.round(p.y)}` : '–');
    setText(zoom, Math.round(S.ui.view.zoom * 100) + '%');
    const st = act.paintStats(null), sets = [...S.paint.values()];
    setText(blobs, sets.every(paintEmpty) ? 'No paint' : st.live ? `${plural(st.live, 'blob')}, ${st.wet.toLocaleString('en')} wet${st.baked ? ', baked' : ''}` : 'Baked paint');
    const m = app.renderer && app.renderer.stats && app.renderer.stats.ms; setText(ms, isFinite(m) && m !== null ? m.toFixed(1) + ' ms' : '– ms');
    setText(dirty, act.dirty ? 'Unsaved changes' : 'Saved'); dirty.classList.toggle('on', act.dirty);
    if (text && text.title !== text.textContent) text.title = text.textContent;
  };
  return { tick, refresh() {
    const l = act.selected(), g = S.ui.light && S.doc.lights.find(x => x.id === S.ui.light), k = S.ui.nodes.length, G = act.wholeGroup(), pts = k ? ', ' + plural(k, 'point') : '';
    setText(sel, g ? `Light: ${g.name}` : !l.length ? 'Nothing selected' : l.length === 1 ? `${l[0].name} (${act.itemMeta(l[0])})${pts}` : (G ? `${G.group.name} (${plural(l.length, 'item')})` : plural(l.length, 'item') + ' selected') + pts); tick();
  } };
}
