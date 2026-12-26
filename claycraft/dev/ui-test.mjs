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
  querySelector() { return null; } querySelectorAll() { return []; } closest() { return null; } matches() { return false; } blur() {} focus() {} select() {} scrollIntoView() {}
}
const win = {}, timers = []; Object.assign(globalThis, { innerWidth: 1200, innerHeight: 800, addEventListener: (t, f) => { (win[t] ||= []).push(f); }, removeEventListener() {}, location: { search: '?manual' }, localStorage: { getItem: () => null, setItem() {} }, setInterval: f => { timers.push(f); return 0; } });
const ids = {}; globalThis.document = { createElement: t => new El(t), body: new El('body'), activeElement: null, getElementById: id => ids[id] ||= new El('div'), querySelector: () => null };

const { toTrack, fromTrack, turnSun, paintColor, recolourPaint } = await import('../js/ui/calc.js');
const D = await import('../js/core/doc.js'), F = await import('../js/core/field.js'), P = await import('../js/core/particles.js');
const canvas = { w: 1280, h: 720 }, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

// the Live blobs track: every end and the default come back, and it only goes up
{ const L = D.PAINT_LIMIT, f = t => fromTrack(t, L.min, L.max, 1000, 3); assert.equal(f(0), L.min); assert.equal(f(400), L.max); assert.equal(f(Math.round(toTrack(L.def, L.min, L.max, 3))), L.def);
  for (let t = 1; t <= 400; t++) assert.ok(f(t) >= f(t - 1)); }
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
  type(rowOf(s, 'Clear'), 0.5); assert.deepEqual([...dis('Density'), ...dis('Refraction')], [false, false, false, false]); type(rowOf(s, 'Refraction'), 9); assert.equal(m().ior, 2.5);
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
{ const b = find(bar, 'BUTTON', 'Scatter...'); b.fire('click'); type(rowOf(popup(), 'Hue'), 0.4); assert.deepEqual(store.ui.brush.vary, { hue: 0.4, sat: 0, val: 0, freq: 0.5 }); b.fire('click'); assert.equal(popup(), undefined); assert.ok(b.classList.contains('on'), 'stays lit when closed');
  b.fire('click'); find(popup(), 'BUTTON', 'Reset').fire('click'); assert.equal(store.ui.brush.vary.hue, 0); b.fire('click'); assert.ok(!b.classList.contains('on'));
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
console.log('ui: all passed');
