// clayCraft shell: creates the store, loads the modules, sizes the viewport and runs the frame loop.
// Every module is `export function init(app)` returning its interface (it may be async). A module that is missing
// or fails to load is replaced by a stand-in so the rest keeps working; the status bar says which.
//   ?manual   no animation loop: drive with app.frame(dt)        ?mods=render,tools   load only these real modules
import { createStore } from './core/store.js';
import * as docApi from './core/doc.js';
import * as particles from './core/particles.js';
import * as field from './core/field.js';
import * as geom from './geom/path.js';
import { createCommands } from './core/commands.js';
import { demoDoc } from './core/demo.js';

const q = new URLSearchParams(location.search), bust = q.has('nocache') ? '?t=' + Date.now() : '';
const only = q.get('mods') ? q.get('mods').split(',') : null;
const $ = id => document.getElementById(id);

const app = window.app = {
  store: createStore(), doc: docApi, particles, field, geom,
  els: { topbar: $('topbar'), toolbar: $('toolbar'), left: $('left'), right: $('right'), optbar: $('optbar'), statusbar: $('statusbar'), viewport: $('viewport'), gl: $('gl'), overlay: $('overlay') },
  missing: [],
  /** viewport (CSS px, relative to the viewport element) <-> canvas (document px) */
  toCanvas(sx, sy) { const v = app.store.ui.view; return [sx / v.zoom + v.x, sy / v.zoom + v.y]; },
  toScreen(x, y) { const v = app.store.ui.view; return [(x - v.x) * v.zoom, (y - v.y) * v.zoom]; },
  viewSize() { const r = app.els.viewport.getBoundingClientRect(); return [r.width, r.height]; },
  fitView(margin = 28) {
    const [w, h] = app.viewSize(), c = app.store.doc.canvas; if (w < 10 || h < 10) return;
    const zoom = Math.min((w - margin * 2) / c.w, (h - margin * 2) / c.h);
    app.store.setUI({ view: { zoom, x: -(w / zoom - c.w) / 2, y: -(h / zoom - c.h) / 2 } });
  },
  zoomAt(sx, sy, factor) {
    const v = app.store.ui.view, [cx, cy] = app.toCanvas(sx, sy), zoom = Math.min(32, Math.max(0.05, v.zoom * factor));
    app.store.setUI({ view: { zoom, x: cx - sx / zoom, y: cy - sy / zoom } });
  },
  requestRender() { dirty = true; },
  status(msg, level = 'info') { const e = $('status-text'); if (e) { e.textContent = msg; e.dataset.level = level; } if (level === 'error') console.error('[claycraft]', msg); },
};

app.cmd = createCommands(app);
if (q.has('demo')) { const d = demoDoc(); app.store.load(d.doc, d.paint); }
// ?open=<address of a .claycraft file on this site>: start with that project (nothing is restored or autosaved over it)
let openNote = null;
if (q.get('open')) {
  try {
    const u = new URL(q.get('open'), location.href); if (u.origin !== location.origin) throw new Error('only files on this site can be opened this way');
    const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
    const { parse, decodeAssets } = await import('./io/project.js'), p = parse(await r.text()), a = await decodeAssets(p.assets);
    app.store.load(p.doc, p.paint, a.map); app.store.markSaved(); openNote = ['Opened ' + p.doc.name, 'info'];
  } catch (e) { openNote = ['Could not open ' + q.get('open') + ': ' + e.message, 'error']; }
}

let dirty = true, lastT = 0, vw = 0, vh = 0;
const noop = () => {};
const STANDINS = {
  render: () => import('./render/stub.js').then(m => m.init(app)),
  paint: async () => ({ stub: true, active: false, step: noop, advance: noop, begin: () => false, move: noop, end: noop, rewet: () => 0, dry: () => 0, wetCount: () => 0, bake: () => 0, stats: () => ({ live: 0, wet: 0, baked: false }) }),
  io: async () => ({ stub: true }),
  tools: async () => ({ stub: true, draw: noop }),
  ui: async () => ({ stub: true }),
};
async function load(name) {
  if (!only || only.includes(name)) {
    try { const m = await import(`./${name}/index.js${bust}`); return await m.init(app); }
    catch (e) { console.warn(`[claycraft] ${name} module not available, using a stand-in:`, e); app.missing.push(name); }
  }
  return STANDINS[name]();
}

function resize() {
  const [w, h] = app.viewSize(), dpr = Math.min(2, window.devicePixelRatio || 1), pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
  if (pw === vw && ph === vh) return;
  vw = pw; vh = ph;
  for (const c of [app.els.gl, app.els.overlay]) { c.width = pw; c.height = ph; c.style.width = w + 'px'; c.style.height = h + 'px'; }
  app.dpr = dpr; dirty = true;
}

function frame(dt) {
  const s = app.store;
  if (app.paint.active && !s.ui.simPaused) { app.paint.step(dt); dirty = true; }
  if (dirty || app.renderer.animating) {
    dirty = false; const t0 = performance.now();
    app.renderer.render({ doc: s.doc, paint: s.paint, view: s.ui.view, mode: s.ui.mode, width: vw, height: vh, dpr: app.dpr, time: performance.now() / 1000 });
    app.tools.draw();
    app.frameMs = performance.now() - t0;   // what the last drawn frame cost: tools that remake an item while dragging pace themselves by it
  }
}
app.frame = (dt = 1 / 60) => { resize(); dirty = true; frame(dt); };

(async function boot() {
  resize();
  app.renderer = await load('render');
  app.paint = await load('paint');
  app.io = await load('io');
  app.tools = await load('tools');
  app.ui = await load('ui');
  app.store.subscribe(() => { dirty = true; });
  new ResizeObserver(() => { resize(); }).observe(app.els.viewport);
  resize(); app.fitView();
  if (openNote) app.status(...openNote);
  if (app.missing.length) app.status('Stand-ins in use for: ' + app.missing.join(', '), 'warn');
  document.title = 'clayCraft';
  document.body.classList.add('ready');
  if (q.has('manual')) { app.frame(); return; }
  requestAnimationFrame(function loop(t) { const dt = Math.min(0.05, (t - lastT) / 1000 || 1 / 60); lastT = t; try { frame(dt); } catch (e) { console.error(e); app.status('Frame failed: ' + e.message, 'error'); } requestAnimationFrame(loop); });
})().catch(e => { console.error(e); document.title = 'clayCraft ERROR'; app.status('Could not start: ' + e.message, 'error'); });
