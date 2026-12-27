// Right panel: the settings of whatever is selected, then the layer, the material, the scene and the canvas.
import { el, setText, plural } from './util.js';
import { typed, slider, textInput, colorInput, selectInput, checkInput, segs, button, buttonRow, section, when } from './controls.js';
import { dripControls, CAPS } from './bars.js';
import { MATERIAL_KIND_LABELS, LIGHT_TYPES } from './actions.js';
import { turnSun } from './calc.js';
import { edgeControls, strokeControls, textureControls } from './panels.js';

export function buildInspector(app, act) {
  const S = app.store, D = app.doc, cmd = app.cmd, SURF = D.DEFAULT_SURFACE, { multi, editMulti, isTube, isPaint, hasPaths } = act;
  const any = () => act.selected().length > 0, nothing = () => !any() && !S.ui.light, free = () => act.editable().length > 0, prim = () => S.primary()?.item;
  const OPS = [{ value: 'over', label: 'On top', title: 'The item rests on the clay below it in the same layer, so it always shows' }, { value: 'add', label: 'Merge', title: 'The item merges with the clay below it in the same layer into one lump' }, { value: 'subtract', label: 'Cut', title: 'The item cuts into the clay below it in the same layer' }];

  // ---- surface: the same controls edit the selection or what new shapes start with ----
  const surfaceSpec = {
    height: ['Height', { min: 0, max: 200, ...typed('height'), step: 1, pow: 2, title: 'Height of the highest point, in pixels. For an item that cuts: how deep it cuts' }],
    bevel: ['Bevel', { min: 0, max: 200, ...typed('bevel'), step: 1, pow: 2, auto: true, autoStart: 12, autoTitle: 'Rise all the way to the middle, like a pillow', title: 'Width of the rising edge, in pixels. Further in, the shape is flat' }],
    round: ['Round', { ...typed('round'), title: 'Profile of the edge. 0: a straight ramp. 1: a quarter circle. Typed past the slider: above 1 it bulges, below 0 it is scooped out' }],
    fuse: ['Fuse', { min: 0, max: 120, ...typed('fuse'), step: 1, pow: 1.5, title: 'How widely the item melts into the others in its layer, in pixels. 0: they only overlap' }],
    soft: ['Soft', { min: 0, max: 60, ...typed('soft'), step: 0.5, pow: 1.5, title: 'Rounds off the corners of the outline by about this many pixels' }],
  };
  const surface = (get, set) => Object.entries(surfaceSpec).map(([k, [label, o]]) => slider(label, () => get(k), (v, x) => set(k, v, x), { def: SURF[k], ...o }));
  const itemSurface = surface(k => multi(i => i.surface[k]), (k, v, x) => editMulti(surfaceSpec[k][0], i => { i.surface[k] = v; }, x));
  const heightRefresh = itemSurface[0].refresh; itemSurface[0].refresh = () => { itemSurface[0].setLabel(prim()?.op === 'subtract' ? 'Depth' : 'Height'); heightRefresh(); };

  // how much an item or a layer takes on the relief it lies on: 1 everything, 0 nothing
  const follow = (what, get, set) => slider('Follow below', () => { const v = get(); return typeof v === 'number' ? Math.round(v * 1000) / 10 : v; }, (v, x) => set(v / 100, x),
    { min: 0, max: 100, step: 1, def: 100, title: `In percent: how much the clay underneath shapes this ${what}. 100 %: every bump shows. 50 %: only the broad lie of what is under it. 0 %: nothing: it lies flat, like a stiff piece resting on the highest clay under its edge` });
  const lies = i => i.op === 'over' && !isPaint(i), itemFollow = when(follow('piece', () => multi(i => i.surface.follow, lies), (v, x) => editMulti('Follow below', i => { i.surface.follow = v; }, x, lies)), () => act.selected().some(lies));

  const field = (label, name, read, write, o, test) => slider(label, () => multi(read, test), (v, x) => editMulti(name, i => write(i, v), x, test), o);
  const C = () => S.doc.canvas;
  const transform = [
    field('X', 'Move', i => i.x, (i, v) => { i.x = v; }, { min: 0, max: () => C().w, lo: -1e5, hi: 1e5, step: 1, title: 'Position from the left edge of the canvas, in pixels' }),
    field('Y', 'Move', i => i.y, (i, v) => { i.y = v; }, { min: 0, max: () => C().h, lo: -1e5, hi: 1e5, step: 1, title: 'Position from the top edge of the canvas, in pixels' }),
    field('Rotation', 'Rotate', i => i.rot, (i, v) => { i.rot = v; }, { min: -180, max: 180, lo: -3600, hi: 3600, step: 1, def: 0, title: 'Turn in degrees, clockwise' }),
    field('Scale', 'Scale', i => i.scale, (i, v) => { i.scale = v; }, { min: 0.05, max: 5, lo: 0.01, hi: 100, step: 0.01, pow: 2, def: 1, title: 'Size. 1 is as drawn' })];

  const counts = el('div', { class: 'note' });
  const paintCounts = { el: counts, refresh() { const l = act.selected().filter(isPaint); let n = 0, w = 0, baked = false; for (const i of l) { const s = act.paintStats(i.id); n += s.live; w += s.wet; baked = baked || s.baked; } setText(counts, `${plural(n, 'blob')}, ${w.toLocaleString('en')} wet.${baked ? ' Has baked paint.' : ''}`); } };
  const freePaint = () => act.editable().some(isPaint);
  const paintButtons = buttonRow(button('Re-wet', 'Make this paint run again for its drip time. Baked paint cannot be rewetted', act.rewet, { enabled: freePaint }), button('Dry now', 'Set this paint where it is', act.dry, { enabled: freePaint }),
    button('Bake', 'Fold all set paint of this item into its baked paint now. Frees blobs; baked paint cannot be rewetted. One undo step', act.bake, { enabled: () => act.bakeable().length > 0 }));

  const TYPES = [{ value: 'outline', label: 'Shape', title: 'A filled shape. A line becomes the area inside it; the points stay' }, { value: 'tube', label: 'Line', title: 'A line of clay. A shape becomes a line along its outline; the points stay' }];
  const itemSection = section('item', 'Item', [
    when(textInput('Group', () => act.wholeGroup().group.name, v => cmd.editGroup(act.wholeGroup().group.id, 'Rename group', g => { g.name = v; }), { title: 'Name of the group in the layer list' }), () => !!act.wholeGroup()),
    when(textInput('Name', () => multi(i => i.name), v => editMulti('Rename', i => { i.name = v; }), { title: 'Name in the layer list and in exports' }), any),
    when(segs('Type', TYPES, () => multi(i => i.type, hasPaths), v => cmd.setType(v), { title: 'What it is, and what to turn it into. A shape becomes a line along its outline, a line becomes a filled shape. The points stay' }), () => act.selected().some(hasPaths)),
    selectInput('Material', act.materialOptions, () => act.fillMaterial(), v => act.chooseMaterial(v), { title: 'What it is made of: the finish (clay, matte, plastic, shiny, glass) and its base colour. Edit the material itself in the Material section below' }),
    colorInput('Colour', () => act.fillColor(), (v, x) => act.setFillColor(v, x), { title: 'Click the swatch to give the item a colour of its own. Without one it shows the colour of its material' }),
    when(buttonRow(button('Use the material\'s colour', 'Drop the colour of its own and show the colour of its material again', () => act.clearFillColor())), () => act.fillOwn()),
    segs('Operation', OPS, () => multi(i => i.op), v => editMulti({ over: 'Lay on top', add: 'Merge clay', subtract: 'Cut clay' }[v], i => { i.op = v; }), { title: 'How the item meets the clay below it in the same layer: rest on top of it, merge with it into one lump, or cut into it' }), itemFollow],
    { shown: any, enabled: free, heading: () => { const l = act.selected(); return (l.length > 1 ? plural(l.length, 'item') : { outline: 'Shape', tube: 'Line', paint: 'Paint item' }[l[0].type]) + (free() ? '' : ' (locked)'); } });

  // ---- material ----
  const mat = act.currentMaterial, editMat = (label, fn, x) => cmd.editMaterial(mat().id, label, fn, x);
  const matSlider = (k, label, title, o) => slider(label, () => mat()[k], (v, x) => editMat(label, m => { m[k] = v; }, x), { def: () => D.MATERIAL_PRESETS[mat().kind][k], title, ...o }), clear = { enabled: () => mat().clear > 0 };
  const sharedNote = el('div', { class: 'note' });
  const shared = when({ el: el('div', {}, [sharedNote, button('Make separate', 'Give the selected items a copy of this material of their own. Changes below then no longer change the other items. One undo step', act.separateMaterial).el]),
    refresh() { const n = act.materialShared(); setText(sharedNote, `Shared with ${plural(n, 'other item')}. Changes here change ${n === 1 ? 'it' : 'them'} too.`); } }, () => act.materialShared() > 0);
  const material = section('material', 'Material', [shared,
    textInput('Name', () => mat().name, v => editMat('Rename material', m => { m.name = v; }), { title: 'Name of the material' }),
    selectInput('Kind', D.MATERIAL_KINDS.map(k => ({ value: k, label: MATERIAL_KIND_LABELS[k] })), () => mat().kind, v => cmd.setMaterialKind(mat().id, v), { title: 'Sets all the numbers below to those of this kind. Name and colours stay' }),
    colorInput('Colour', () => mat().color, (v, x) => editMat('Material colour', m => { m.color = v; }, x), { title: 'The base colour' }),
    colorInput('Second', () => mat().color2, (v, x) => editMat('Second colour', m => { m.color2 = v; }, x), { nullable: true, nullTitle: 'On: patches drift toward this colour. Off: toward a darker shade', start: () => mat().color, title: 'Second colour: what the patches made by Mottle drift toward' }),
    matSlider('rough', 'Rough', '0: a mirror. 1: chalk. Typed below 0: the highlights get tighter still, down to -1 for the sharpest', typed('rough')), matSlider('spec', 'Shine', 'Strength of the highlights', typed('shine')), matSlider('coat', 'Coat', 'A clear glossy layer on top', typed('coat')), matSlider('sss', 'Subsurface', 'Light that shines through thin and edge-on clay, also from a light behind it', typed('sss')),
    matSlider('lumps', 'Lumps', 'Broad, hand-made unevenness', typed('detail')), matSlider('prints', 'Fingerprints', 'Ridges of fingerprints pressed into the surface', typed('detail')), matSlider('grain', 'Grain', 'Fine speckle in the surface', typed('detail')), matSlider('mottle', 'Mottle', 'Patchy variation of the colour', typed('detail')),
    slider('Detail size', () => mat().detailScale, (v, x) => editMat('Detail size', m => { m.detailScale = v; }, x), { min: 0.2, max: 5, ...typed('detailScale'), step: 0.05, pow: 2, def: 1, title: 'Size of the lumps, fingerprints, grain and patches' }),
    el('h3', { text: 'See-through' }),
    matSlider('clear', 'Clear', 'How much of what lies under it shows through. 0: solid'),
    matSlider('density', 'Density', 'How thickness closes it up. 0: equally clear at any thickness. Higher: thick parts turn solid, thin parts and runny paint stay clear', clear),
    matSlider('ior', 'Refraction', 'Index of refraction: bends what is seen through it. 1: none, 1.33: water, 1.5: glass', { min: 1, max: 2.5, ...typed('ior'), ...clear }),
    el('h3', { text: 'Texture', title: 'Pictures that repeat over the canvas, laid over the material' }), ...textureControls(app, act, mat)],
    { heading: () => { const n = act.materialUse(mat().id); return `Material: ${mat().name} (${n ? 'used by ' + n : 'unused'})`; } });

  // ---- light ----
  const light = () => S.doc.lights.find(l => l.id === S.ui.light), L = k => () => light()[k], editL = (label, k) => (v, x) => cmd.editLight(S.ui.light, label, l => { l[k] = v; }, x);
  // the two angles of a sun: written as x, y and z together, so they are one step like any other slider
  const sun = (k, label, o) => when(slider(label, () => D.sunAngles(light(), C())[k], (v, x) => { const p = turnSun(light(), C(), { [k]: v }); cmd.editLight(S.ui.light, 'Turn light', l => { Object.assign(l, p); }, x); }, { step: 1, ...o }), () => light().type === 'sun');
  const spot = c => when(c, () => light().type === 'spot'), across = (k, label, name, title) => slider(label, L(k), editL(name, k), { min: () => -C().w / 2, max: () => C().w * 1.5, lo: -1e5, hi: 1e5, step: 1, title }), down = (k, label, name, title) => slider(label, L(k), editL(name, k), { min: () => -C().h / 2, max: () => C().h * 1.5, lo: -1e5, hi: 1e5, step: 1, title });
  const lightSection = section('light', 'Light', [
    textInput('Name', L('name'), editL('Rename light', 'name'), { title: 'Name of the light' }), checkInput('On', L('on'), editL('Light on or off', 'on'), { title: 'Whether it shines' }),
    segs('Type', LIGHT_TYPES, L('type'), editL('Light type', 'type'), { title: 'Point: a lamp. Sun: light from one direction, equal everywhere. Spot: a cone of light aimed at a target' }),
    colorInput('Colour', L('color'), editL('Light colour', 'color'), { title: 'Colour of the light' }), slider('Power', L('power'), editL('Light power', 'power'), { min: 0, max: 4, ...typed('lightPower'), step: 0.05, pow: 1.5, def: 1, title: 'How bright it is' }),
    slider('Shadow softness', L('size'), editL('Shadow softness', 'size'), { min: 0, max: 300, ...typed('lightSize'), step: 1, pow: 1.5, def: 40, title: 'How soft the edges of its shadows are' }),
    slider('Highlight size', L('highlight'), editL('Highlight size', 'highlight'), { auto: true, autoStart: 0.3, autoTitle: 'Follows Shadow softness', def: null, title: 'The size of the highlights this light makes: 0 = a pin point, 1 = a broad sheen. Auto: follows Shadow softness' }),
    sun('dir', 'Direction', { min: 0, max: 360, lo: -360, title: 'The way the light travels across the canvas, in degrees: 0 right, 90 down, 180 left, 270 up' }), sun('elev', 'Elevation', { min: -89, max: 89, gap: 1, title: 'How high it stands above the canvas, in degrees. Low gives long shadows. Below zero it is behind the clay' }),
    across('x', 'X', 'Move light', 'Position from the left edge of the canvas'), down('y', 'Y', 'Move light', 'Position from the top edge of the canvas'),
    slider('Height', L('z'), editL('Light height', 'z'), { min: -1200, max: 1200, lo: -5000, hi: 5000, step: 1, gap: 1, def: 320, title: 'How high the light stands above the canvas. Lower gives longer shadows. Below zero it is behind the clay: a backlight, which shines through thin clay (needs Subsurface on the material)' }),
    spot(across('tx', 'Target X', 'Aim light', 'The point it aims at, from the left edge of the canvas')), spot(down('ty', 'Target Y', 'Aim light', 'The point it aims at, from the top edge of the canvas')),
    spot(slider('Cone', L('cone'), editL('Light cone', 'cone'), { min: 1, max: 170, step: 1, def: 50, title: 'The full angle of the cone, in degrees' })), spot(slider('Edge', L('blend'), editL('Light edge', 'blend'), { def: 0.3, title: 'How much of the cone is soft edge. 0: a hard edge' })),
    when(slider('Reach', L('range'), editL('Light reach', 'range'), { min: 10, max: 3000, ...typed('lightRange'), step: 1, pow: 2, auto: true, autoStart: 600, autoTitle: 'Only its natural falloff', def: null, title: 'Where the light has faded to nothing, in pixels from the light. Auto: only its natural falloff. A short reach on a low light makes a pool of light' }), () => light().type !== 'sun'), checkInput('Shadows', L('shadows'), editL('Light shadows', 'shadows'), { title: 'Whether clay casts shadows in this light' })],
    { shown: () => !!light(), heading: () => 'Light: ' + light().name });

  // ---- layer, scene, canvas ----
  const layer = () => S.activeLayer(), layerSlider = (k, label, o) => slider(label, () => layer()[k], (v, x) => cmd.editLayer(layer().id, 'Layer ' + label.toLowerCase(), l => { l[k] = v; }, x), { step: 1, pow: 2, def: 0, ...o });
  const fresh = D.normalizeDoc({}).render;
  const scene = (label, read, write, o) => slider(label, () => read(S.doc.render), (v, x) => cmd.editScene(label, d => write(d.render, v), x), { def: read(fresh), ...o }), S1 = (k, label, title, o) => scene(label, r => r[k], (r, v) => { r[k] = v; }, { title, ...o });
  const canvas = (label, fn) => (v, x) => cmd.editScene(label, d => fn(d.canvas, v), x), ref = (label, k) => (v, x) => cmd.editScene('Reference ' + label.toLowerCase(), d => { d.reference[k] = v; }, x);
  const R = () => S.doc.reference, hasRef = () => !!R().image, picName = id => S.assets.get(id)?.name || 'Picture';
  const bgFile = el('span', { class: 'file-name' }), refFile = el('span', { class: 'file-name' }), pick = as => () => act.picture(as);
  const fileRow = (label, title, node, id, as) => { const b = button('Choose...', title, pick(as)); return { el: el('div', { class: 'row' }, [el('label', { class: 'lbl', text: label }), el('div', { class: 'ctl' }, [node, b.el])]), refresh() { const n = id() ? picName(id()) : 'None'; setText(node, n); node.title = n; } }; };
  const canvasSize = (label, k) => slider(label, () => C()[k], canvas('Canvas size', (c, v) => { c[k] = Math.round(v); }), { min: 16, max: 4096, step: 1, range: false, title: `${label} of the canvas in pixels, 16 to 4096` });

  const blobs = slider('Live blobs', () => S.doc.paint.limit, (v, x) => cmd.editScene('Live blobs', d => { d.paint.limit = Math.round(v); }, x), { min: D.PAINT_LIMIT.min, max: D.PAINT_LIMIT.max, step: 1000, pow: 3, late: true, def: D.PAINT_LIMIT.def,
    title: 'The most blobs one paint item keeps as separate, editable blobs. Past that, its oldest paint is baked into the item: it looks the same and still follows height, material and lighting, but can no longer be rewetted. More: more paint stays fully editable, and drawing gets slower' });
  blobs.el.classList.add('wide');

  const lineEdge = edgeControls(D, k => S.ui.shape.edge[k], act.setEdge);
  const newLineEdge = when({ el: el('div', {}, [el('h3', { text: 'Edge' }), ...lineEdge.map(c => c.el)]), refresh: () => lineEdge.forEach(c => c.refresh()) }, () => S.ui.tool === 'line' || S.ui.tool === 'outline');
  // "For new": the selected item's edge is also what the next lines and shapes start with (ui.shape.edge). While it is on, the two stay the same.
  const EDGE = ['kind', 'freq', 'amp', 'mirror', 'seed'], edgeOf = () => { const l = act.selected().filter(hasPaths); return l.length ? l[l.length - 1].edge : null; };
  const forNew = () => { const e = edgeOf(), n = S.ui.shape.edge; return !!e && e.kind !== 'none' && EDGE.every(k => e[k] === n[k]); };
  const setItemEdge = (p, x) => { const linked = forNew(), q = typeof p === 'function' ? p() : p; editMulti('Edge', i => { i.edge = { ...i.edge, ...q }; }, x, hasPaths); if (linked) act.setEdge(q); };
  const edgeForNew = checkInput('For new', forNew, v => { const e = edgeOf(); if (v && e) act.setEdge({ ...e }); else act.setEdge({ kind: 'none' }); },
    { title: 'What you draw next gets this edge too: new lines and shapes start with it, and changing it here changes both.\nOff: new ones are drawn clean. The cog in the line and outline tools has the same settings', enabled: () => { const e = edgeOf(); return !!e && e.kind !== 'none'; } });
  const sections = [
    itemSection, section('surface', 'Surface', itemSurface, { shown: any, enabled: free }),
    section('tube', 'Line', [field('Width', 'Line width', i => i.width, (i, v) => { i.width = v; }, { min: 1, max: 200, ...typed('width'), step: 1, pow: 2, def: 26, title: 'Thickness of the line, in pixels ([ and ])' }, isTube), segs('Caps', CAPS, () => multi(i => i.caps, isTube), v => editMulti('Line caps', i => { i.caps = v; }, {}, isTube), { title: 'The ends of the line' })], { shown: () => act.selected().some(isTube), enabled: free }),
    section('stroke', 'Stroke', strokeControls(app, act), { shown: () => act.selected().some(i => i.type === 'outline'), enabled: free }),
    section('edge', 'Edge', [...edgeControls(D, k => multi(i => i.edge[k], k === 'mirror' ? isTube : hasPaths), setItemEdge, () => act.selected().some(isTube)), edgeForNew], { shown: () => act.selected().some(hasPaths), enabled: free }),
    section('paint', 'Paint', [paintCounts, ...dripControls(act, ['on', 'time', 'length', 'speed', 'angle', 'runny', 'trail', 'fingers']), paintButtons], { shown: () => act.selected().some(isPaint), enabled: free }),
    section('transform', 'Transform', transform, { shown: any, enabled: free }),
    lightSection,
    section('new', 'New shapes', [selectInput('Material', act.materialOptions, () => S.ui.shape.material, v => act.chooseMaterial(v), { title: 'The material new shapes get' }),
      colorInput('Colour', () => act.fillColor(), (v, x) => act.setFillColor(v, x), { title: 'The colour new shapes get. Click the swatch to choose one; without one they take the colour of the material' }),
      when(buttonRow(button('Use the material\'s colour', 'New shapes take the colour of their material again', () => act.clearFillColor())), () => act.fillOwn()), ...surface(k => S.ui.shape.surface[k], (k, v) => act.setSurface(k, v)),
      newLineEdge], { shown: nothing }),
    material,
    section('layer', 'Layer', [textInput('Name', () => layer().name, v => cmd.editLayer(layer().id, 'Rename layer', l => { l.name = v; }), { title: 'Name of the active layer' }), layerSlider('z', 'Lift', { min: 0, max: 200, ...typed('lift'), title: 'Raises the whole layer on a straight wall, in pixels' }), layerSlider('fuse', 'Fuse', { min: 0, max: 120, ...typed('fuse'), title: 'Width of the fillet where the layer meets what is below it. 0: a crisp edge' }), follow('layer', () => layer().follow, (v, x) => cmd.editLayer(layer().id, 'Layer follow below', l => { l.follow = v; }, x))], { heading: () => 'Layer: ' + layer().name }),
    section('scene', 'Scene', [
      S1('exposure', 'Exposure', 'Overall brightness of the picture', { min: 0.05, max: 4, ...typed('exposure'), step: 0.05, pow: 2 }),
      colorInput('Ambient', () => S.doc.render.ambient.color, (v, x) => cmd.editScene('Ambient colour', d => { d.render.ambient.color = v; }, x), { title: 'Colour of the light that comes from everywhere' }),
      scene('Ambient power', r => r.ambient.power, (r, v) => { r.ambient.power = v; }, { min: 0, max: 2, ...typed('ambient'), title: 'Strength of the light that comes from everywhere' }),
      S1('ao', 'Occlusion', 'Darkening in creases and where shapes meet'), S1('shadow', 'Shadows', 'How dark the shadows on the clay are'), S1('bounce', 'Bounce', 'Coloured light thrown from one shape onto the next', typed('bounce')), S1('groundShadow', 'Ground shadow', 'The shadow the clay drops on the background'),
      S1('depth', 'Depth', 'Multiplies every height, for the lighting only', { min: 0.1, max: 4, ...typed('depth'), step: 0.05, pow: 2 }), S1('grain', 'Grain', 'Fine noise over the finished picture', typed('grain')),
      el('h3', { text: 'Paint' }), blobs], { open: false }),
    section('canvas', 'Canvas', [canvasSize('Width', 'w'), canvasSize('Height', 'h'),
      segs('Background', [{ value: 'transparent', label: 'Transparent', title: 'No background: exports keep the alpha' }, { value: 'color', label: 'Colour', title: 'One flat colour' }, { value: 'image', label: 'Picture', title: 'A picture that covers the canvas' }], () => C().bg.mode, v => { if (v === 'image' && !C().bg.image) return act.picture('background'); canvas('Background', (c, m) => { c.bg.mode = m; })(v); }, { title: 'What lies behind the clay' }),
      when(colorInput('Colour', () => C().bg.color, canvas('Background colour', (c, v) => { c.bg.color = v; }), { title: 'Background colour' }), () => C().bg.mode === 'color'),
      when(fileRow('Picture', 'Choose a background picture', bgFile, () => C().bg.image, 'background'), () => C().bg.mode === 'image'),
      when(checkInput('Lit', () => C().bg.lit, canvas('Lit background', (c, v) => { c.bg.lit = v; }), { title: 'The lights and the shadows of the clay fall on the background' }), () => C().bg.mode !== 'transparent')], { open: false }),
    section('reference', 'Reference picture', [fileRow('Picture', 'Choose a picture to trace. It is never exported', refFile, () => R().image, 'reference'), ...[
      checkInput('Show', () => R().show, ref('Show', 'show'), { title: 'Show the reference picture while working' }), slider('Opacity', () => R().opacity, ref('Opacity', 'opacity'), { def: 0.5, title: 'How strongly it shows' }),
      slider('Scale', () => R().scale, ref('Scale', 'scale'), { min: 0.05, max: 5, lo: 0.01, hi: 100, step: 0.01, pow: 2, def: 1, title: 'Size of the picture' }), slider('X', () => R().x, ref('Position', 'x'), { min: () => -C().w, max: () => C().w, lo: -1e5, hi: 1e5, step: 1, def: 0, title: 'Position of its left edge' }), slider('Y', () => R().y, ref('Position', 'y'), { min: () => -C().h, max: () => C().h, lo: -1e5, hi: 1e5, step: 1, def: 0, title: 'Position of its top edge' }),
      checkInput('Above', () => R().above, ref('Above', 'above'), { title: 'On: in front of the clay. Off: behind it' }), buttonRow(button('Remove', 'Take the reference picture out of the document', () => ref('Remove', 'image')(null), { cls: 'danger' }))].map(c => when(c, hasRef))], { open: false }),
  ];
  app.els.right.append(...sections.map(s => s.el));
  return { refresh: () => sections.forEach(s => s.refresh()), tick() { if (counts.offsetParent) { paintCounts.refresh(); paintButtons.refresh(); } } };
}
