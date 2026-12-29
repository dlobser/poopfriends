// Poopainter: boot, the frame loop, and the few actions that touch every module at once.
//
// Each feature module lives in its own folder and exports `init(app)` (sync or async), which returns
// the module's API. main puts it on `app` under the name in MODS. A module that fails to load, or
// that keeps throwing in the loop, is replaced by a stub that does nothing, so the rest carries on.
//
//   ?mods=ui,render   load only these (the others are stubs). For working on one module alone.
//   ?debug            log more, window.app
//   ?manual           no animation loop: call app.step(dt) to run a frame
import { PSTRIDE, P, EV, EVSTRIDE } from './core/consts.js';
import { createBus } from './core/bus.js';
import { createStore } from './core/store.js';
import { createRng } from './core/rng.js';
import { createDoc, aspectFor, screenPixels } from './core/doc.js';
import { createSmell } from './core/smell.js';
import * as catalog from './core/catalog.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const ONLY = params.get('mods') ? new Set(params.get('mods').split(',')) : null;

/** load order matters: later modules may use earlier ones inside init */
const MODS = [
  // [folder, name on app]
  ['render', 'renderer'],
  ['gas', 'gas'],
  ['sim', 'sim'],
  ['audio', 'audio'],
  ['life', 'life'],
  ['tools', 'tools'],
  ['io', 'io'],
  ['ui', 'ui'],
];

const NUMERIC = new Set(['n', 'count', 'bakeCount', 'eventCount', 'time', 'maxSnapshots', 'max']);
/** A stand-in for a module that is missing: every method does nothing, every count is 0. */
function stub(name) {
  const noop = () => undefined;
  return new Proxy({ stub: true, name }, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'symbol' || k === 'then') return undefined;
      if (NUMERIC.has(k)) return 0;
      if (k === 'wind' || k === 'gasLive' || k === 'busy') return null;
      return noop;
    },
    set() { return true; },
  });
}

const els = {
  stage: document.getElementById('stage'),
  sheet: document.getElementById('sheet'),
  gl: document.getElementById('gl'),
  overlay: document.getElementById('overlay'),
  ui: document.getElementById('ui'),
};

const bus = createBus();
const store = createStore();
const doc = createDoc(aspectFor('screen'), { screenPixels: screenPixels() });
const smell = createSmell(doc);

/** @type {any} */
const app = {
  bus, store, doc, smell, catalog, els,
  rng: createRng((Date.now() ^ 0x5bd1e995) >>> 0),
  gl: null,
  /** true once anything has been painted on this document */
  dirty: false,
  view: {
    /** CSS pixels: where the sheet sits in the window */
    left: 0, top: 0, width: 1, height: 1,
    /** CSS pixels per world unit */
    scale: 1,
    dpr: 1,
    toWorld(clientX, clientY, out = {}) {
      out.x = (clientX - app.view.left) / app.view.scale;
      out.y = (clientY - app.view.top) / app.view.scale;
      return out;
    },
    toScreen(wx, wy, out = {}) {
      out.x = wx * app.view.scale + app.view.left;
      out.y = wy * app.view.scale + app.view.top;
      return out;
    },
  },
  actions: null,
  undo: null,
};
for (const [, name] of MODS) app[name] = stub(name);
if (DEBUG) window.app = app;

/* ───────────────────────────── actions ───────────────────────────── */
const handlers = new Map();
app.actions = {
  /** a module claims an action id (catalog ACTIONS). The last one to register wins. */
  register(id, fn) { handlers.set(id, fn); },
  has: (id) => handlers.has(id),
  run(id, arg) {
    const fn = handlers.get(id);
    if (!fn) { console.warn(`[actions] nobody handles "${id}"`); return undefined; }
    try {
      const r = fn(arg);
      bus.emit('action', id, arg);
      return r;
    } catch (err) { console.error(`[actions] "${id}" threw`, err); return undefined; }
  },
};

/* ───────────────────────────── undo ─────────────────────────────
   A checkpoint is the whole world just before a stroke: paint layers, gas paint, loose particles, props.
   tools/ calls app.undo.checkpoint() when a stroke that changes anything begins. */
const undoStack = [], redoStack = [];
function capture() {
  return { r: app.renderer.snapshot(), g: app.gas.snapshot(), s: app.sim.snapshot(), l: app.life.snapshot() };
}
function release(c) {
  if (!c) return;
  app.renderer.release(c.r);
  app.gas.release(c.g);
}
function restore(c) {
  app.renderer.restore(c.r);
  app.gas.restore(c.g);
  app.sim.restore(c.s);
  app.life.restore(c.l);
}
function undoLimit() { return Math.max(2, Math.min(24, app.renderer.maxSnapshots || 6)); }
app.undo = {
  checkpoint() {
    while (redoStack.length) release(redoStack.pop());
    undoStack.push(capture());
    while (undoStack.length > undoLimit()) release(undoStack.shift());
    app.dirty = true;
    bus.emit('undo:change', undoStack.length, redoStack.length);
  },
  undo() {
    if (!undoStack.length) return false;
    redoStack.push(capture());
    const c = undoStack.pop();
    restore(c); release(c);
    bus.emit('undo:change', undoStack.length, redoStack.length);
    return true;
  },
  redo() {
    if (!redoStack.length) return false;
    undoStack.push(capture());
    const c = redoStack.pop();
    restore(c); release(c);
    bus.emit('undo:change', undoStack.length, redoStack.length);
    return true;
  },
  reset() {
    while (undoStack.length) release(undoStack.pop());
    while (redoStack.length) release(redoStack.pop());
    bus.emit('undo:change', 0, 0);
  },
  get canUndo() { return undoStack.length > 0; },
  get canRedo() { return redoStack.length > 0; },
};

/* ───────────────────────────── layout ───────────────────────────── */
function layout() {
  const ww = window.innerWidth, wh = window.innerHeight;
  const s = Math.min(ww / doc.w, wh / doc.h);
  const v = app.view;
  v.scale = s;
  v.width = doc.w * s; v.height = doc.h * s;
  v.left = (ww - v.width) / 2; v.top = (wh - v.height) / 2;
  v.dpr = Math.min(2, window.devicePixelRatio || 1);
  Object.assign(els.sheet.style, { left: v.left + 'px', top: v.top + 'px', width: v.width + 'px', height: v.height + 'px' });
  const ow = Math.max(1, Math.round(v.width * v.dpr)), oh = Math.max(1, Math.round(v.height * v.dpr));
  if (els.overlay.width !== ow || els.overlay.height !== oh) { els.overlay.width = ow; els.overlay.height = oh; }
  bus.emit('layout', v);
}

/** Replace the document. Everything is emptied: every module gets setDoc(doc) and starts clean. */
function setDoc(d) {
  app.undo.reset();
  Object.assign(doc, { w: d.w, h: d.h, aspect: d.aspect || d.w / d.h, pw: d.pw, ph: d.ph, pxPerUnit: d.pxPerUnit || d.pw / d.w });
  els.gl.width = doc.pw; els.gl.height = doc.ph;
  smell.setDoc(doc);
  for (const [, name] of MODS) call(name, 'setDoc', doc);
  app.dirty = false;
  layout();
  bus.emit('doc', doc);
}
/** io/ uses this when it opens a saved painting (then fills the modules back in). */
app.setDoc = setDoc;

/** Start a new document. shape: 'screen' | 'square' | 'wide' | 'tall' */
function newDoc(shape = 'screen') {
  setDoc(createDoc(aspectFor(shape), { screenPixels: screenPixels() }));
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  layout();
  clearTimeout(resizeTimer);
  // an untouched "fit the screen" sheet follows the window; a painting keeps its shape
  resizeTimer = setTimeout(() => { if (!app.dirty && Math.abs(aspectFor('screen') - doc.aspect) > 0.02) newDoc('screen'); }, 250);
});

/* ───────────────────────────── safe calls ───────────────────────────── */
const errors = Object.create(null);
/** Call app[name][method](...args); a module that throws 40 times is swapped for a stub. */
function call(name, method, ...args) {
  const m = app[name];
  if (!m || m.stub || typeof m[method] !== 'function') return undefined;
  try { return m[method](...args); } catch (err) {
    const n = (errors[name] = (errors[name] || 0) + 1);
    if (n <= 3) console.error(`[${name}.${method}]`, err);
    if (n === 40) { console.error(`[main] ${name} keeps failing: switched off`); app[name] = stub(name); }
    return undefined;
  }
}

/* ───────────────────────────── core actions ───────────────────────────── */
let flush = null; // {t, dur}
app.actions.register('undo', () => app.undo.undo());
app.actions.register('redo', () => app.undo.redo());
app.actions.register('new', (arg) => newDoc((arg && arg.shape) || 'screen'));
app.actions.register('env', (id) => {
  const e = catalog.ENVS[id];
  if (!e) return;
  store.set('env', { ...e });
  // the night sky comes with space, and goes away with it
  const s = store.state.surface;
  if (id === 'space' && s !== 'night') app.actions.run('surface', 'night');
  else if (id !== 'space' && s === 'night') app.actions.run('surface', 'tile');
});
app.actions.register('surface', (arg) => {
  if (typeof arg === 'string') store.set('surface', arg);
  else if (arg && arg.color) { store.set('surfaceColor', arg.color); store.set('surface', 'color'); }
  else if (arg && arg.image) store.set('surface', 'image');
  call('renderer', 'setSurface', arg);
});
app.actions.register('shake', (strength = 1) => {
  call('sim', 'shake', 900 * strength);
  call('renderer', 'setFx', { shake: strength });
  call('audio', 'oneShot', 'rumble', { gain: Math.min(1, strength) });
  bus.emit('shake', strength);
});
app.actions.register('flush', () => {
  if (flush) return;
  app.undo.checkpoint();
  flush = { t: 0, dur: 2.2 };
  call('audio', 'oneShot', 'flush', {});
  bus.emit('flush:start');
});

function stepFlush(dt) {
  flush.t += dt;
  const k = Math.min(1, flush.t / flush.dur);
  const cx = doc.w / 2, cy = doc.h / 2;
  call('renderer', 'setFx', { swirl: k, swirlX: cx, swirlY: cy });
  call('sim', 'vortex', cx, cy, Math.hypot(doc.w, doc.h), 2600 * (0.3 + k), 1900 * k);
  call('gas', 'splat', cx + Math.cos(flush.t * 9) * 160, cy + Math.sin(flush.t * 9) * 160,
    -Math.sin(flush.t * 9) * 900, Math.cos(flush.t * 9) * 900, 220, null);
  if (k >= 1) {
    flush = null;
    call('renderer', 'clear');
    call('gas', 'clear');
    call('sim', 'clear');
    call('life', 'clear');
    smell.clear();
    call('renderer', 'setFx', { swirl: 0 });
    bus.emit('flush:end');
  }
}

/* ───────────────────────────── the loop ───────────────────────────── */
let liveBuf = new Float32Array(PSTRIDE * 4096);
let last = 0, statT = 0, statN = 0, statSim = 0;
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"): a frame at most 60 times a second, also on a 120 Hz screen,
// which used to run the paint, the tools and the whole picture twice as often for nothing anyone asked for.
const FRAME_MS = 1000 / 60;
let due = 0, drawnAt = 0;
/** Is a frame due? Every one on a 60 Hz screen; 60 a second on a faster one (120 Hz: every other frame, 90 Hz: two of three). */
const beat = (t) => { if (t - drawnAt < FRAME_MS - 3 && t < due - 3) return false; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); drawnAt = t; return true; };
const octx = els.overlay.getContext('2d');

function frame(now) {
  requestAnimationFrame(frame);
  if (!beat(now)) return;
  now /= 1000;
  let dt = now - last;
  last = now;
  if (!(dt > 0)) return;
  if (dt > 0.05) dt = 0.05; // a hitch or a hidden tab must not explode the physics
  tick(dt, now);
}

function tick(dt, now) {
  const st = store.state;
  const sim = app.sim;

  call('tools', 'update', dt);
  call('life', 'update', dt);
  if (flush) stepFlush(dt);

  if (!st.paused && !sim.stub) {
    const t0 = performance.now();
    sim.wind = app.gas.wind || null;
    call('sim', 'step', dt * (st.env.timeScale || 1), st.env);
    statSim += performance.now() - t0;

    // what happened this step: sounds, flies taking fright, and smell where things landed
    const ne = sim.eventCount | 0;
    if (ne) {
      call('audio', 'simEvents', sim.events, ne);
      call('life', 'simEvents', sim.events, ne);
      const ev = sim.events;
      for (let i = 0; i < ne; i += 4) { // every fourth one is plenty
        const o = i * EVSTRIDE;
        if (ev[o] === EV.LAND) smell.add(ev[o + 1], ev[o + 2], 0.05);
      }
      sim.eventCount = 0;
    }
    // what dried this step becomes part of the painting
    const nb = sim.bakeCount | 0;
    if (nb) {
      call('renderer', 'bake', sim.bakeBuf, nb);
      const bb = sim.bakeBuf;
      for (let i = 0; i < nb; i += 6) smell.add(bb[i * PSTRIDE + P.X], bb[i * PSTRIDE + P.Y], 0.04);
      sim.bakeCount = 0;
    }
    smell.update(dt);
  }
  // the gas does not need the particles: it runs whenever time does
  if (!st.paused) call('gas', 'step', dt, { paintLive: !!app.tools.gasLive });

  let n = 0;
  if (!sim.stub) {
    const need = (sim.n | 0) * PSTRIDE;
    if (need > liveBuf.length) liveBuf = new Float32Array(Math.max(need, liveBuf.length * 2));
    n = call('sim', 'pack', liveBuf) | 0;
  }
  call('renderer', 'render', liveBuf, n, { time: sim.stub ? now : sim.time, dt, gas: app.gas.stub ? null : app.gas });

  // overlay: drawn in world units
  const v = app.view, k = v.scale * v.dpr;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.clearRect(0, 0, els.overlay.width, els.overlay.height);
  octx.setTransform(k, 0, 0, k, 0, 0);
  call('life', 'draw', octx);
  call('tools', 'draw', octx);

  bus.emit('frame', dt, now);

  statN++; statT += dt;
  if (statT >= 0.5) {
    store.set('stats', { fps: Math.round(statN / statT), live: sim.stub ? 0 : sim.n | 0, simMs: +(statSim / statN).toFixed(2) });
    statN = 0; statT = 0; statSim = 0;
  }
}

/* ───────────────────────────── boot ───────────────────────────── */
async function boot() {
  els.gl.width = doc.pw; els.gl.height = doc.ph;
  layout();
  const gl = els.gl.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    preserveDrawingBuffer: false, powerPreference: 'high-performance', desynchronized: true,
  });
  if (!gl) {
    const d = document.createElement('div');
    d.className = 'pp-fatal';
    d.textContent = 'Poopainter needs WebGL 2, and this browser will not give it one. Try another browser.';
    document.body.appendChild(d);
    return;
  }
  app.gl = gl;

  for (const [folder, name] of MODS) {
    if (ONLY && !ONLY.has(folder)) continue;
    try {
      const mod = await import(`./${folder}/index.js`);
      const api = await mod.init(app);
      if (api) app[name] = api;
      if (DEBUG) console.log(`[main] ${folder} ready`);
    } catch (err) {
      console.error(`[main] ${folder} failed to start`, err);
    }
  }

  // the first touch anywhere wakes the sound (browsers insist)
  const wake = () => { call('audio', 'unlock'); };
  window.addEventListener('pointerdown', wake, { capture: true });
  window.addEventListener('keydown', wake, { capture: true });

  call('renderer', 'setSurface', store.state.surface);
  bus.emit('ready', app);
  last = performance.now() / 1000;
  if (params.has('manual')) {
    // ?manual: nothing moves by itself; app.step(dt) runs one frame. For tests and for filming.
    let clock = last;
    app.step = (dt = 1 / 60) => { clock += dt; tick(dt, clock); };
    window.app = app;
    return;
  }
  requestAnimationFrame(frame);
}

boot();
