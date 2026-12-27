// node dev/ui-test.mjs: the interface's sums, and the whole interface built on a tiny stand-in for the DOM (no layout, no pictures).
import assert from 'node:assert/strict';
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.parent = null; this.on = {}; this.attrs = {}; this.dataset = {}; this.style = { setProperty() {} }; this.className = ''; this.value = ''; this.hidden = false; this._t = '';
    const has = () => this.className.split(' ').filter(Boolean), set = l => { this.className = l.join(' '); };
    this.classList = { add: (...c) => set([...new Set([...has(), ...c])]), remove: (...c) => set(has().filter(x => !c.includes(x))), contains: c => has().includes(c), toggle: (c, v = !has().includes(c)) => { this.classList.remove(c); if (v) this.classList.add(c); return v; } }; }
  append(...l) { for (const c of l) { if (c instanceof El) { c.remove(); c.parent = this; this.children.push(c); } else this._t += c; } }
  replaceChildren(...l) { for (const c of [...this.children]) c.remove(); this.append(...l); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; } }
  setAttribute(k, v) { this.attrs[k] = v; if (['title', 'type', 'hidden'].includes(k)) this[k] = k === 'hidden' ? true : v; if (k.startsWith('data-')) this.dataset[k.slice(5)] = v; }
  addEventListener(t, f) { (this.on[t] ||= []).push(f); } removeEventListener() {}
  fire(t, e = {}) { for (const f of this.on[t] || []) f({ target: this, preventDefault() {}, stopPropagation() {}, ...e }); }
  get textContent() { return this._t + this.children.map(c => c.textContent).join(''); } set textContent(s) { this.replaceChildren(); this._t = s; } set innerHTML(s) { this._t = ''; }
  get isConnected() { let e = this; while (e.parent) e = e.parent; return e === document.body; } get offsetParent() { return this.isConnected ? this.parent : null; }
  get firstElementChild() { return this.children[0] || null; } get options() { return this.children; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 100, height: 20 }; }
  all() { return [this, ...this.children.flatMap(c => c.all())]; } contains(e) { return this.all().includes(e); }
  querySelector() { return null; } querySelectorAll() { return []; } closest() { return null; } matches() { return false; } blur() {} focus() {} select() {} scrollIntoView() {} setPointerCapture() {}
}
const win = {}, timers = []; Object.assign(globalThis, { innerWidth: 1200, innerHeight: 800, addEventListener: (t, f) => { (win[t] ||= []).push(f); }, removeEventListener: (t, f) => { win[t] = (win[t] || []).filter(x => x !== f); }, location: { search: '?manual' }, localStorage: { getItem: () => null, setItem() {} }, setInterval: f => { timers.push(f); return 0; } });
const ids = {}; globalThis.document = { createElement: t => new El(t), body: new El('body'), activeElement: null, getElementById: id => ids[id] ||= new El('div'), querySelector: () => null, elementFromPoint: () => under };
let under = null;                                                     // what lies under the pointer, for dragging a swatch

const { toTrack, fromTrack, toLog, fromLog, hexToHsv, hsvToHex, parseHex, turnSun, paintColor, recolourPaint } = await import('../js/ui/calc.js');
const D = await import('../js/core/doc.js'), F = await import('../js/core/field.js'), P = await import('../js/core/particles.js');
const canvas = { w: 1280, h: 720 }, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

// the Live blobs track: every end and the default come back, and it only goes up
{ const L = D.PAINT_LIMIT, f = t => fromTrack(t, L.min, L.max, 1000, 3); assert.equal(f(0), L.min); assert.equal(f(400), L.max); assert.equal(f(Math.round(toTrack(L.def, L.min, L.max, 3))), L.def);
  for (let t = 1; t <= 400; t++) assert.ok(f(t) >= f(t - 1)); }
// logarithmic tracks: the ends, the way back, and only up
for (const [a, b, st] of [[0.05, 50, 0.01], [4, 8192, 1]]) { assert.equal(fromLog(0, a, b, st), a); assert.equal(fromLog(400, a, b, st), b); assert.equal(fromLog(toLog(2 * a, a, b), a, b, st), 2 * a); assert.equal(toLog(0, a, b), 0); for (let t = 1; t <= 400; t++) assert.ok(fromLog(t, a, b, st) >= fromLog(t - 1, a, b, st)); }
assert.equal(fromLog(toLog(256, 4, 8192), 4, 8192, 1), 256);
// colours: there and back for every kind, and what may be typed
for (let i = 0; i < 4096; i++) { const c = '#' + [i >> 8, i >> 4 & 15, i & 15].map(v => (v * 17).toString(16).padStart(2, '0')).join(''); assert.equal(hsvToHex(hexToHsv(c)), c); }
assert.deepEqual([' #0aF ', 'AABBCC', '#12345', 'red', ''].map(parseHex), ['#00aaff', '#aabbcc', null, null, null]);
// a sun: each angle changes alone, the distance stays
{ let l = { x: 1100, y: 500, z: 500 }; const a = D.sunAngles(l, canvas);
  for (const dir of [0, 45, 90, 200, 359]) { l = turnSun(l, canvas, { dir }); const b = D.sunAngles(l, canvas); near(Math.cos((b.dir - dir) * Math.PI / 180), 1); near(b.elev, a.elev); near(b.dist, a.dist, 1e-4); }
  for (const elev of [1, 30, 89]) { l = turnSun(l, canvas, { elev }); const b = D.sunAngles(l, canvas); near(b.elev, elev); near(b.dir, 359); near(b.dist, a.dist, 1e-4); }
  l = turnSun({ x: 20000, y: 360, z: 10 }, canvas, { elev: 80 }); assert.ok(l.z <= 5000); near(D.sunAngles(l, canvas).elev, 80); }
// behind the clay: a negative elevation round trip, and turning a backlight keeps it behind
{ let l = { x: 1100, y: 500, z: 500 }; const a = D.sunAngles(l, canvas);
  for (const elev of [-1, -30, -89, 45, -45]) { l = turnSun(l, canvas, { elev }); const b = D.sunAngles(l, canvas); assert.equal(Math.sign(l.z), Math.sign(elev)); near(b.elev, elev); near(b.dir, a.dir, 1e-4); near(b.dist, a.dist, 1e-4); }
  l = turnSun(l, canvas, { dir: 10 }); near(D.sunAngles(l, canvas).elev, -45); near(D.sunAngles(l, canvas).dir, 10); }
// the colour of live and baked paint, and recolouring that leaves a snapshot alone
const filled = (n = 40) => { const s = P.newPaintSet(64); for (let i = 0; i < n; i++) { s.x[i] = i * 3; s.y[i] = 5; s.r[i] = 6; s.cr[i] = 200; s.cg[i] = 100; s.cb[i] = 50; s.n++; } return s; };
{ const s = filled(); assert.equal(paintColor(s), '#c86432'); P.bakeBlobs(s); s.version++; assert.equal(s.n, 0); assert.equal(paintColor(s), '#c86432');
  const snap = P.clonePaint(s); recolourPaint(s, 0, 0, 255); s.version++; assert.equal(paintColor(s), '#0000ff'); assert.equal(paintColor(snap), '#c86432');
  assert.equal(paintColor(P.newPaintSet()), null); assert.equal(paintColor(undefined), null); }

// ---- the interface itself ----
const { createStore } = await import('../js/core/store.js'), { createCommands } = await import('../js/core/commands.js'), geom = await import('../js/geom/path.js'), { init } = await import('../js/ui/index.js');
const store = createStore(), said = [], calls = [], els = Object.fromEntries(['topbar', 'toolbar', 'left', 'right', 'optbar', 'statusbar', 'viewport'].map(k => [k, new El('div')])); document.body.append(...Object.values(els));
const app = { store, doc: D, field: F, particles: P, geom, els, missing: [], status: m => said.push(m), requestRender() {}, viewSize: () => [800, 600], fitView() {}, zoomAt() {}, tools: {}, io: {}, renderer: {}, paint: { rewet: () => 0, dry: () => 0, wetCount: () => 0 } };
app.cmd = createCommands(app); const ui = init(app), tick = () => timers.forEach(f => f());
const find = (root, tag, text) => root.all().find(e => e.tagName === tag && e.textContent === text), key = (k, o = {}) => win.keydown.forEach(f => f({ key: k, target: document.body, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...o }));
const box = t => els.optbar.children.find(e => e.dataset.tool === t), rowOf = (root, label) => root.all().find(e => e.className.split(' ')[0] === 'row' && e.children[0]?.textContent === label), type = (row, v) => { const n = row.all().find(e => e.type === 'number'); n.value = String(v); n.fire('change'); };
const sec = k => els.right.children.find(e => e.dataset.section === k), popup = () => document.body.children.find(e => e.className.startsWith('popup')), status = () => { tick(); return els.statusbar.textContent; };

assert.match(status(), /No paint/);
app.cmd.addLight({ type: 'sun', x: 1100, y: 500, z: 500 });           // a light is selected when New paint is pressed
{ const s = sec('light'), dist = () => D.sunAngles(store.doc.lights.at(-1), store.doc.canvas).dist, d0 = dist(); assert.equal(rowOf(s, 'Direction').hidden, false);
  type(rowOf(s, 'Direction'), 90); near(D.sunAngles(store.doc.lights.at(-1), store.doc.canvas).dir, 90); type(rowOf(s, 'Elevation'), 20); near(D.sunAngles(store.doc.lights.at(-1), store.doc.canvas).elev, 20); near(dist(), d0, 1e-4);
  store.selectLight(store.doc.lights[0].id); assert.equal(rowOf(s, 'Direction').hidden, true); }
// the light section: which rows each type has, Auto boxes, heights below zero
{ const s = sec('light'), L = () => store.doc.lights.find(l => l.id === store.ui.light), seg = t => find(rowOf(s, 'Type'), 'BUTTON', t).fire('click'), part = (label, t) => rowOf(s, label).all().find(e => e.type === t), hid = (...l) => l.map(k => rowOf(s, k).hidden);
  const lampRow = () => els.left.all().find(e => e.className.split(' ').includes('li') && e.textContent.startsWith(L().name)).textContent, spotRows = ['Target X', 'Target Y', 'Cone', 'Edge'];
  const auto = (label, k, v) => { const c = part(label, 'checkbox'); assert.equal(L()[k], null); assert.equal(c.checked, true); assert.equal(part(label, 'range').disabled, true); c.checked = false; c.fire('change'); assert.equal(typeof L()[k], 'number'); assert.equal(part(label, 'number').disabled, false); type(rowOf(s, label), v); assert.equal(L()[k], v); c.checked = true; c.fire('change'); assert.equal(L()[k], null); store.undo(); assert.equal(L()[k], v); store.redo(); assert.equal(L()[k], null); };
  assert.deepEqual(hid(...spotRows, 'Reach'), [true, true, true, true, false]); auto('Reach', 'range', 250); auto('Highlight size', 'highlight', 0); type(rowOf(s, 'Shadow softness'), 80); assert.equal(L().size, 80);
  seg('Spot'); assert.equal(L().type, 'spot'); assert.deepEqual(hid(...spotRows, 'Reach', 'Direction'), [false, false, false, false, false, true]); assert.deepEqual([L().tx, L().ty], [L().x, L().y]); type(rowOf(s, 'Target X'), 900); type(rowOf(s, 'Cone'), 500); type(rowOf(s, 'Edge'), 0.6); assert.deepEqual([L().tx, L().cone, L().blend], [900, 170, 0.6]); assert.ok(lampRow().endsWith('Spot'));
  type(rowOf(s, 'Height'), -9999); assert.equal(L().z, -5000); assert.ok(lampRow().endsWith('Spot, behind'));
  type(rowOf(s, 'Height'), 1); const r = part('Height', 'range'); r.fire('keydown', { key: 'ArrowDown' }); assert.equal(L().z, -1); r.fire('keydown', { key: 'ArrowUp' }); assert.equal(L().z, 1); r.fire('keydown', { key: 'ArrowUp' }); assert.equal(L().z, 2);
  { const n0 = L().z; r.fire('pointerdown', { button: 0 }); for (const t of ['100', '50', '0']) { r.value = t; r.fire('input'); } r.fire('change'); assert.equal(L().z, -1200); store.undo(); assert.equal(L().z, n0, 'a drag is one step'); }
  seg('Sun'); assert.deepEqual(hid(...spotRows, 'Reach', 'Direction', 'Elevation'), [true, true, true, true, true, false, false]); type(rowOf(s, 'Elevation'), -35); near(D.sunAngles(L(), store.doc.canvas).elev, -35, 1e-4); assert.ok(lampRow().endsWith('Sun, behind'));
  type(rowOf(s, 'Elevation'), 1); part('Elevation', 'range').fire('keydown', { key: 'ArrowDown' }); near(D.sunAngles(L(), store.doc.canvas).elev, -1, 1e-4);
  const n = store.doc.lights.length; els.left.all().find(e => e.title === 'Add a light').fire('click'); popup().all().find(e => e.className === 'menu-item' && e.textContent === 'Spot').fire('click'); assert.equal(store.doc.lights.length, n + 1); assert.equal(L().type, 'spot'); }
// see-through materials
{ const s = sec('material'), m = () => ui.actions.currentMaterial(), dis = k => ['range', 'number'].map(t => rowOf(s, k).all().find(e => e.type === t).disabled);
  assert.equal(m().clear, 0); assert.deepEqual([...dis('Density'), ...dis('Refraction')], [true, true, true, true]); assert.equal(rowOf(s, 'Density').hidden, false);
  const k0 = m().density; rowOf(s, 'Density').children[0].fire('dblclick'); assert.equal(m().density, k0);
  type(rowOf(s, 'Clear'), 0.5); assert.deepEqual([...dis('Density'), ...dis('Refraction')], [false, false, false, false]); type(rowOf(s, 'Refraction'), 9); assert.equal(m().ior, 4); /* typed past the slider's 2.5: kept up to the document's hard limit, doc.js LIMITS */
  els.left.all().find(e => e.title === 'Add a material').fire('click'); popup().all().find(e => e.className === 'menu-item' && e.textContent === 'Glass').fire('click'); assert.equal(m().kind, 'glass');
  type(rowOf(s, 'Refraction'), 2); rowOf(s, 'Refraction').children[0].fire('dblclick'); assert.equal(m().ior, D.MATERIAL_PRESETS.glass.ior);
  const kind = rowOf(s, 'Kind').all().find(e => e.tagName === 'SELECT'); assert.deepEqual(kind.children.map(o => o.textContent), ['Clay', 'Matte', 'Plastic', 'Shiny', 'Wet', 'Glass']); }
// File, Import SVG: says so when it is missing, else hands the file over
{ const file = find(els.topbar, 'BUTTON', 'File'), go = () => { file.fire('click'); popup().all().find(e => e.className === 'menu-item' && e.textContent === 'Import SVG...').fire('click'); };
  go(); assert.equal(said.at(-1), 'SVG import is not available'); const got = []; app.io.importSVG = async f => { got.push(f); }; El.prototype.click = function () { this.files = ['a.svg']; this.fire('change'); };
  go(); assert.deepEqual(got, ['a.svg']); assert.ok(!document.body.children.some(e => e.type === 'file')); delete app.io.importSVG; }
key('N', { shiftKey: true });
const id = store.ui.selection[0]; assert.equal(store.ui.tool, 'paint'); assert.equal(store.ui.light, null); assert.equal(store.item(id).item.name, 'Paint 1');
const bar = box('paint'); assert.ok(find(bar, 'SPAN', 'Into Paint 1')); store.select([]); assert.ok(find(bar, 'SPAN', 'Into new paint')); store.select([id]);
{ const b = bar.all().find(e => e.attrs['aria-label'] === 'Brush settings'), lit = () => b.classList.contains('on'), set = k => popup().all().find(e => e.dataset.set === k); assert.ok(!lit());
  b.fire('click'); type(rowOf(set('vary'), 'Hue'), 0.4); type(rowOf(set('varyStart'), 'Size'), 0.7); type(rowOf(set('lay'), 'Strays'), 0); type(rowOf(set('splat'), 'Reach'), 9);
  assert.deepEqual([store.ui.brush.vary, store.ui.brush.varyStart, store.ui.brush.lay, store.ui.brush.splat], [{ ...D.DEFAULT_VARY, hue: 0.4 }, { ...D.DEFAULT_VARY_START, size: 0.7 }, { ...D.DEFAULT_LAY, stray: 0 }, { ...D.DEFAULT_SPLAT, reach: 1 }]);
  b.fire('click'); assert.equal(popup(), undefined); assert.ok(lit(), 'stays lit when closed'); b.fire('click');
  for (const k of ['vary', 'varyStart', 'lay', 'splat']) { assert.ok(lit()); const reset = find(set(k), 'BUTTON', 'Reset'); assert.equal(reset.disabled, false); reset.fire('click'); assert.equal(reset.disabled, true); }
  b.fire('click'); assert.ok(!lit()); assert.deepEqual(store.ui.brush, D.DEFAULT_BRUSH);
  const p = find(bar, 'BUTTON', 'Pen...'); p.fire('click'); type(rowOf(popup(), 'Size'), 0); assert.deepEqual(store.ui.brush.pressure, { size: 0, flow: 0.6 }); p.fire('click'); }
// blobs, baking, rewetting
store.paint.set(id, filled()); store.touchPaint(id); assert.match(status(), /40 blobs, 0 wet/); const ps = sec('paint'); assert.match(ps.textContent, /40 blobs, 0 wet\.(?! Has)/);
const bake = find(ps, 'BUTTON', 'Bake'); assert.equal(bake.disabled, false);
app.paint.bake = i => { calls.push(i); const s = store.paint.get(i); store.checkpointPaint('Bake', [i]); const n = P.bakeBlobs(s); store.touchPaint(i); return n; };
bake.fire('click'); assert.deepEqual(calls, [id]); assert.match(status(), /Baked paint/); assert.match(ps.textContent, /Has baked paint/); assert.equal(bake.disabled, true); assert.equal(ui.actions.itemColor(store.item(id).item), '#c86432');
find(ps, 'BUTTON', 'Re-wet').fire('click'); assert.equal(said.at(-1), 'Baked paint cannot be rewetted');
// Live blobs: a drag sets the value once, at its end
{ find(sec('scene'), 'BUTTON', 'Scene').fire('click'); const row = rowOf(sec('scene'), 'Live blobs'), r = row.all().find(e => e.type === 'range'), n0 = store.doc.paint.limit; r.fire('pointerdown', { button: 0 }); r.value = '0'; r.fire('input'); assert.equal(store.doc.paint.limit, n0); r.value = '400'; r.fire('input'); r.fire('change'); assert.equal(store.doc.paint.limit, 400000); store.undo(); assert.equal(store.doc.paint.limit, n0); type(row, 12345.6); assert.equal(store.doc.paint.limit, 12346); }
// lines
store.setUI({ tool: 'line' }); { const row = rowOf(box('line'), 'Pressure'); assert.equal(row.hidden, false); type(row, 0.2); assert.equal(store.ui.shape.pressure, 0.2); store.setUI({ draw: { line: 'pen' } }); assert.equal(row.hidden, true); }
{ const b = box('line').all().find(e => e.attrs['aria-label'] === 'Edge of new lines'); b.fire('click'); assert.equal(rowOf(popup(), 'Size').all().find(e => e.type === 'number').disabled, true); find(popup(), 'BUTTON', 'Noise').fire('click'); type(rowOf(popup(), 'Size'), 120); type(rowOf(popup(), 'Frequency'), 0.001); assert.deepEqual(store.ui.shape.edge, { ...D.DEFAULT_EDGE, kind: 'noise', amp: 120, freq: D.LIMITS.edgeFreq[0] }); /* typed below the slider's 0.05: kept down to the document's hard limit */ b.fire('click'); assert.ok(b.classList.contains('on')); }
// the same edge is what new shapes start with: the outline tool has the cog too, and a selected item can hand its edge on ("For new")
{ store.setUI({ tool: 'outline' }); const b = box('outline').all().find(e => e.attrs['aria-label'] === 'Edge of new shapes'); assert.ok(b && b.classList.contains('on')); b.fire('click'); assert.equal(rowOf(popup(), 'Mirror').hidden, true); find(popup(), 'BUTTON', 'Clean').fire('click'); assert.equal(store.ui.shape.edge.kind, 'none'); b.fire('click'); assert.ok(!b.classList.contains('on'));
  const it = D.newItem('tube', { width: 20, edge: { kind: 'sine', freq: 3, amp: 9 }, paths: [{ closed: false, nodes: [D.newNode(0, 0), D.newNode(200, 0)] }] }); app.cmd.addItem(it); store.setUI({ tool: 'select' }); store.select([it.id]);
  const sec = els.right.all().find(e => e.dataset && e.dataset.section === 'edge') || els.right, row = rowOf(sec, 'For new'), box2 = row.all().find(e => e.type === 'checkbox'); assert.equal(box2.checked, false);
  box2.checked = true; box2.fire('change'); assert.deepEqual(store.ui.shape.edge, store.item(it.id).item.edge); assert.equal(rowOf(sec, 'For new').all().find(e => e.type === 'checkbox').checked, true);
  type(rowOf(sec, 'Size'), 14); assert.equal(store.item(it.id).item.edge.amp, 14); assert.equal(store.ui.shape.edge.amp, 14);                       // linked: both change
  const c = rowOf(sec, 'For new').all().find(e => e.type === 'checkbox'); c.checked = false; c.fire('change'); assert.equal(store.ui.shape.edge.kind, 'none'); assert.equal(store.item(it.id).item.edge.kind, 'sine');
  type(rowOf(sec, 'Size'), 5); assert.equal(store.item(it.id).item.edge.amp, 5); assert.equal(store.ui.shape.edge.amp, 14);                         // not linked: only the item
  store.undo(); store.undo(); store.undo(); store.select([]); }

// ---- shapes: type, stroke, edge ----
const square = () => ({ closed: true, nodes: [[0, 0], [50, 0], [50, 50], [0, 50]].map(([x, y]) => D.newNode(x, y)) }), M = store.doc.materials, sideOf = k => store.item(k).item;
const s1 = app.cmd.addItem(D.newItem('outline', { material: M[0].id, paths: [square()] })), s2 = app.cmd.addItem(D.newItem('outline', { material: M[1].id, paths: [square()] }));
{ const s = sec('stroke'), on = rowOf(s, 'Stroke').all().find(e => e.type === 'checkbox'); store.select([s1, s2]); assert.equal(rowOf(s, 'Width').hidden, true);
  on.checked = true; on.fire('change'); assert.deepEqual([sideOf(s1).stroke, sideOf(s2).stroke], [D.DEFAULT_STROKE, D.DEFAULT_STROKE]); assert.equal(rowOf(s, 'Width').hidden, false);
  const r = rowOf(s, 'Width').all().find(e => e.type === 'range'); r.fire('pointerdown', { button: 0 }); for (const t of ['100', '300', '400']) { r.value = t; r.fire('input'); } r.fire('change'); assert.deepEqual([sideOf(s1).stroke.width, sideOf(s2).stroke.width], [100, 100]); store.undo(); assert.equal(sideOf(s1).stroke.width, 10, 'a drag is one step');
  const m = rowOf(s, 'Material').all().find(e => e.tagName === 'SELECT'); assert.equal(m.children[0].textContent, 'Same as shape'); const n0 = ui.actions.materialUse(M[2].id); m.value = M[2].id; m.fire('change'); assert.equal(ui.actions.materialUse(M[2].id), n0 + 2, 'strokes count');
  find(s, 'BUTTON', 'Edit material').fire('click'); assert.equal(ui.actions.currentMaterial().id, M[2].id); ui.actions.separateMaterial(); assert.notEqual(sideOf(s1).stroke.material, M[2].id); assert.equal(sideOf(s1).material, M[0].id); store.undo(); assert.equal(sideOf(s1).stroke.material, M[2].id);
  const c = rowOf(s, 'Colour'), box = c.all().find(e => e.type === 'checkbox'); assert.equal(c.all().find(e => e.className === 'color-btn').disabled, true); box.checked = true; box.fire('change'); assert.equal(sideOf(s1).stroke.color, M[2].color);
  store.select([s1]); find(s, 'BUTTON', 'Separate').fire('click'); assert.equal(sideOf(s1).stroke, null); assert.equal(store.primary().item.type, 'tube'); store.undo(); }
{ const s = sec('edge'); store.select([s1]); assert.equal(rowOf(s, 'Mirror').hidden, true); find(rowOf(sec('item'), 'Type'), 'BUTTON', 'Line').fire('click'); assert.equal(sideOf(s1).type, 'tube'); assert.equal(rowOf(s, 'Mirror').hidden, false); assert.equal(sec('stroke').hidden, true);
  assert.equal(find(s, 'BUTTON', 'New pattern').parent.hidden, true); find(s, 'BUTTON', 'Noise').fire('click'); const seed = () => sideOf(s1).edge.seed, a = seed(); for (let i = 0; i < 5 && seed() === a; i++) find(s, 'BUTTON', 'New pattern').fire('click'); assert.notEqual(seed(), a); assert.equal(sideOf(s1).edge.kind, 'noise'); }

// ---- the colour popover and the palette ----
{ store.select([s2]); const swatch = rowOf(sec('item'), 'Colour').all().find(e => e.className === 'color-btn'), part = c => popup().all().find(e => e.className.split(' ')[0] === c), pals = () => part('palette').children.slice(0, -1), at = (x, y) => ({ button: 0, pointerId: 1, clientX: x, clientY: y }), col = () => sideOf(s2).color;
  swatch.fire('click'); const sv = part('sv'), hue = part('hue'), hex = part('hex'), undo0 = store.undoLabel;
  sv.fire('pointerdown', at(10, 10)); for (const x of [40, 70, 100]) sv.fire('pointermove', at(x, 0)); sv.fire('pointerup', at(100, 0)); const c1 = col(); assert.match(c1, /^#[0-9a-f]{6}$/); assert.equal(hexToHsv(c1).s, 1); assert.equal(hexToHsv(c1).v, 1); store.undo(); assert.equal(col(), null, 'a drag is one step'); assert.equal(store.undoLabel, undo0); store.redo();
  hex.value = '888'; hex.fire('change'); assert.equal(col(), '#888888'); hue.fire('pointerdown', at(50, 5)); hue.fire('pointerup', at(50, 5)); assert.equal(col(), '#888888'); sv.fire('pointerdown', at(100, 0)); sv.fire('pointerup', at(100, 0)); assert.equal(col(), '#00ffff', 'grey keeps the hue of the strip');
  hex.value = 'nonsense'; hex.fire('change'); assert.equal(col(), '#00ffff'); sv.fire('keydown', { key: 'ArrowLeft', shiftKey: true }); assert.equal(col(), '#19ffff');
  store.update('p', d => { d.palette = []; }); assert.equal(pals().length, 0); part('palette').children.at(-1).fire('click'); assert.deepEqual(store.doc.palette, ['#19ffff']); assert.equal(part('palette').children.at(-1).disabled, true);
  const from = find(popup(), 'BUTTON', 'From materials'); from.fire('click'); const n = new Set(store.doc.materials.map(m => m.color)).size; assert.equal(store.doc.palette.length, n + 1); assert.equal(pals().length, n + 1); assert.equal(from.disabled, true); store.undo(); assert.equal(pals().length, 1, 'follows undo'); store.redo();
  const p0 = store.doc.palette; pals()[0].fire('pointerdown', at(0, 0)); under = pals()[2]; win.pointermove.forEach(f => f(at(40, 0))); win.pointerup.forEach(f => f(at(40, 0))); assert.deepEqual(store.doc.palette.slice(0, 3), [p0[1], p0[2], p0[0]]);
  await new Promise(r => setTimeout(r, 5)); pals()[1].fire('click'); assert.equal(col(), p0[2]); pals()[1].fire('contextmenu'); pals()[0].fire('click', { altKey: true }); assert.equal(store.doc.palette.length, n - 1); assert.equal(store.doc.palette[0], p0[0]); assert.equal(col(), p0[2]);
  key('Escape'); assert.equal(popup(), undefined); store.select([s2]); }
// shapes and paint together: one step, whatever is in the selection
{ store.setUI({ tool: 'select' }); store.paint.set(id, filled()); store.select([id, s2]); const was = sideOf(s2).color, label = store.undoLabel; store.beginGesture('k'); for (const c of ['#111111', '#222222', '#333333']) ui.actions.setFillColor(c, { coalesce: 'k' }); store.endGesture();
  assert.deepEqual([paintColor(store.paint.get(id)), sideOf(s2).color], ['#333333', '#333333']); store.undo(); assert.deepEqual([paintColor(store.paint.get(id)), sideOf(s2).color, store.undoLabel], ['#c86432', was, label]); }

// ---- textures ----
{ const s = sec('material'), m = () => ui.actions.currentMaterial(), slot = k => s.all().find(e => e.dataset.slot === k), dis = k => rowOf(s, k).all().find(e => e.tagName === 'INPUT').disabled; store.addAsset = async (u, name) => { store.assets.set('A1', { id: 'A1', name, dataURL: u, w: 64, h: 32 }); return 'A1'; };
  globalThis.FileReader = class { readAsDataURL() { this.result = 'data:image/png;base64,AA'; this.onload(); } };
  assert.deepEqual(['Tile size', 'Turn', 'Amount', 'Tint', 'Bump', 'Green down'].map(dis), Array(6).fill(true)); await ui.actions.loadTexture(m().id, 'normal', { name: 'n.gif', type: 'image/gif' }); assert.equal(m().texture, null); assert.match(said.at(-1), /^Texture failed/);
  slot('normal').fire('drop', { dataTransfer: { types: ['Files'], files: [{ name: 'n.png', type: 'image/png' }] } }); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(m().texture, { ...D.DEFAULT_TEXTURE, normal: 'A1' }); assert.match(slot('normal').all().find(e => e.className === 'tex-pic').title, /^n\.png, 64 x 32/);
  assert.deepEqual(['Tile size', 'Turn', 'Amount', 'Tint', 'Bump', 'Green down'].map(dis), [false, false, true, true, false, false]); type(rowOf(s, 'Tile size'), 99999); assert.equal(m().texture.size, D.LIMITS.texSize[1]); find(s, 'BUTTON', 'Remove texture').fire('click'); assert.equal(m().texture, null); }
// duplicate in place
{ store.select([s2]); key('d', { ctrlKey: true }); const c = store.primary().item; assert.notEqual(c.id, s2); assert.deepEqual([c.x, c.y], [sideOf(s2).x, sideOf(s2).y]); assert.match(said.at(-1), /in place/); }
// ---- groups: the panel's rows, the buttons, the shortcuts; shape arithmetic; points of several shapes ----
{ store.setUI({ tool: 'select' }); app.cmd.addLayer('Groups'); const bar = box('select'), b = t => find(bar, 'BUTTON', t), L = () => store.activeLayer(), row = (k, v) => els.left.all().find(e => e.dataset[k] === v), has = (e, c) => e.classList.contains(c), mini = (r, i) => r.children[i].fire('click'), listed = () => els.left.all().filter(e => e.dataset.item && L().items.some(i => i.id === e.dataset.item)).length;
  const g = [0, 60, 120, 180].map(x => app.cmd.addItem(D.newItem('outline', { name: 'P' + x, x, paths: [square()] })));
  assert.ok(els.left.all().some(e => e.title === 'New paint sub layer'));
  store.select([g[0]]); assert.deepEqual([b('Group').disabled, b('Ungroup').disabled], [true, true]); store.select([g[0], s1]); assert.equal(b('Group').disabled, true, 'two layers');
  store.select([g[0], g[1]]); assert.equal(b('Group').disabled, false); b('Group').fire('click'); const G = L().groups[0].id, R = () => row('group', G); assert.deepEqual([b('Group').disabled, b('Ungroup').disabled], [true, false]);
  assert.ok(has(R(), 'sel') && has(R(), 'primary') && has(row('item', g[0]), 'member') && has(row('item', g[0]), 'end') && !has(row('item', g[1]), 'end') && !has(row('item', g[2]), 'member')); assert.match(status(), /Group 1 \(2 items\)/);
  const n = store.undoLabel; key('g', { ctrlKey: true }); assert.equal(store.undoLabel, n); assert.equal(L().groups[0].id, G, 'grouping a group again does nothing');
  mini(R(), 0); assert.equal(listed(), 2); assert.equal(store.undoLabel, n, 'folding is no undo step'); mini(R(), 0); assert.equal(listed(), 4);
  row('item', g[0]).fire('click'); assert.deepEqual(store.ui.selection, [g[0]]); assert.ok(!has(R(), 'sel')); row('item', g[3]).fire('click'); R().fire('click', { shiftKey: true }); assert.deepEqual([...store.ui.selection].sort(), [g[0], g[1], g[3]].sort()); R().fire('click', { shiftKey: true }); assert.deepEqual(store.ui.selection, [g[3]]); R().fire('click'); assert.deepEqual(store.ui.selection, [g[0], g[1]]);
  mini(row('item', g[0]), 0); assert.equal(R().children[1].dataset.icon, 'eyeSome'); mini(R(), 1); assert.ok(L().items.every(i => i.visible)); mini(R(), 1); assert.deepEqual(L().items.map(i => i.visible), [false, false, true, true]); store.undo(); assert.ok(L().items.every(i => i.visible), 'one step');
  mini(R(), 2); assert.deepEqual(L().items.map(i => i.locked), [true, true, false, false]); assert.equal(b('Ungroup').disabled, true); store.undo();
  key('G', { ctrlKey: true, shiftKey: true }); assert.equal(L().groups.length, 0); assert.equal(R(), undefined); store.undo(); assert.equal(L().groups.length, 1);
  const ops = ['Unite', 'Subtract', 'Intersect', 'Exclude'].map(t => bar.all().find(e => e.tagName === 'BUTTON' && (e.title || '').startsWith(t + ':'))), real = app.geom, asked = []; store.select([g[0]]); assert.ok(ops.every(o => o.disabled)); store.select([g[2], g[3]]); assert.ok(ops.every(o => !o.disabled));
  for (const o of ops) { app.geom = { ...real, booleanItems: (items, op) => { asked.push([op, items.map(i => i.id)]); return [square()]; } }; o.fire('click'); assert.deepEqual(store.ui.selection, [g[2]]); store.undo(); assert.equal(L().items.length, 4); store.select([g[2], g[3]]); } app.geom = real;
  assert.deepEqual(asked, ['unite', 'subtract', 'intersect', 'exclude'].map(o => [o, [g[2], g[3]]]));
  store.setUI({ tool: 'node' }); const nb = box('node'), kinds = () => [g[0], g[3]].map(i => sideOf(i).paths[0].nodes[1].c); store.selectNodes([]); store.select([g[0], g[3], g[1]]); assert.equal(find(nb, 'BUTTON', 'Smooth').disabled, true); store.selectNodes([{ item: g[0], path: 0, node: 1 }, { item: g[3], path: 0, node: 1 }]); assert.match(status(), /3 items selected, 2 points/);
  const k0 = kinds(), to = k0[0] ? 'Smooth' : 'Corner'; find(nb, 'BUTTON', to).fire('click'); assert.deepEqual(kinds(), [1 - k0[0], 1 - k0[0]]); assert.equal(store.ui.nodes.length, 2); store.undo(); assert.deepEqual(kinds(), k0, 'points of two shapes, one step'); store.setUI({ tool: 'select' }); }
console.log('ui: all passed');
