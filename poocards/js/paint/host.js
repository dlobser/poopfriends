// A small home for Poopainter's paint engine (js/paint/engine, copied from poopainter/js), in place of its main.js: one canvas, one
// WebGL2 context, no page of its own, nothing that starts by itself. Two sizes of it: the renderer alone (automatic paintings with no
// window) and the whole thing with particles, tools and undo (paint mode).
import { PSTRIDE } from './engine/core/consts.js';
import * as catalog from './engine/core/catalog.js';
import { createBus } from './engine/core/bus.js';
import { createStore } from './engine/core/store.js';
import { createRng } from './engine/core/rng.js';
import { createDoc } from './engine/core/doc.js';
import { createSmell } from './engine/core/smell.js';
import { init as initRender } from './engine/render/index.js';
import { init as initSim } from './engine/sim/index.js';
import { init as initTools } from './engine/tools/index.js';

const GL = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
export const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** most pixels one painting may have on this device */
export const maxPixels = () => (coarse() ? 1.6e6 : 3.7e6);

/** Can this device paint at all? Asked once, with a context that is let go again. */
let can = null;
export function canPaint() {
  if (can !== null) return can;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    can = !!gl && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { can = false; }
  return can;
}

const noop = () => undefined;
const silent = (more) => ({ stub: true, loop: () => null, oneShot: noop, splat: noop, erase: noop, pushAt: noop, scare: noop, removeAt: noop, add: noop, summon: noop, ...more });

/**
 * @param {{ aspect: number, pixels: number, canvas?: HTMLCanvasElement }} o
 */
export function createHost({ aspect, pixels, canvas = document.createElement('canvas') }) {
  const doc = createDoc(aspect, { maxPixels: pixels, screenPixels: pixels });
  canvas.width = doc.pw; canvas.height = doc.ph;
  const gl = canvas.getContext('webgl2', GL);
  if (!gl) throw new Error('no WebGL2');
  const store = createStore(), stop = new AbortController();
  store.set('env', { ...catalog.ENVS.table });
  store.set('surface', 'clear');
  const app = { gl, doc, store, catalog, bus: createBus(), rng: createRng(7), els: { gl: canvas }, signal: stop.signal, smell: createSmell(doc) };
  const R = app.renderer = initRender(app);
  R.setSurface('clear');

  const empty = new Float32Array(PSTRIDE);
  const host = {
    app, doc, canvas, R,
    /** draw the paint as it lies, with nothing loose (time stands still) */
    show(time = 0, dt = 0) { R.render(empty, 0, { time, dt, gas: null }); },
    /** another sheet on the same context */
    setShape(aspect2, pixels2) {
      const d = createDoc(aspect2, { maxPixels: pixels2, screenPixels: pixels2 });
      if (d.pw === doc.pw && d.ph === doc.ph && Math.abs(d.w - doc.w) < 1e-6) return;
      Object.assign(doc, d); canvas.width = doc.pw; canvas.height = doc.ph;
      app.smell.setDoc(doc); R.setDoc(doc);
    },
    get lost() { return gl.isContextLost(); },
    destroy() { stop.abort(); if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.width = canvas.height = 1; },
  };
  return host;
}

/** Give a host hands: loose paint, tools, undo. stage hears the pointers; overlay is where the nozzle is drawn. */
export function addTools(host, { stage, overlay, onUndo = noop, extra = { save: () => null, load: noop } }) {
  const { app, R } = host, octx = overlay.getContext('2d');
  app.els.stage = stage;
  app.gas = silent(); app.life = silent(); app.audio = silent(); app.ui = { isOpen: false };
  app.view = { left: 0, top: 0, scale: 1, dpr: 1, toWorld(x, y, out = {}) { out.x = (x - app.view.left) / app.view.scale; out.y = (y - app.view.top) / app.view.scale; return out; } };
  const back = [], forth = [];
  const take = () => ({ r: R.snapshot(), s: app.sim.snapshot(), x: extra.save() });
  const put = (c) => { R.restore(c.r); app.sim.restore(c.s); extra.load(c.x); };
  const drop = (c) => R.release(c.r);
  const go = (from, to) => { if (!from.length) return false; app.tools.cancel(); to.push(take()); const c = from.pop(); put(c); drop(c); onUndo(); return true; };
  app.undo = {
    checkpoint() {
      while (forth.length) drop(forth.pop());
      back.push(take());
      while (back.length > Math.max(3, Math.min(24, R.maxSnapshots || 6))) drop(back.shift());
      onUndo();
    },
    undo: () => go(back, forth), redo: () => go(forth, back),
    /** the graphics were lost and every step with them */
    reset() { while (back.length) drop(back.pop()); while (forth.length) drop(forth.pop()); },
    get canUndo() { return back.length > 0; }, get canRedo() { return forth.length > 0; },
  };
  app.sim = initSim(app);
  app.tools = initTools(app);

  let live = new Float32Array(PSTRIDE * 4096);
  /** one frame: tools, physics, what dried, the picture. Answers false when nothing moved. */
  host.tick = (dt) => {
    const { sim, tools, store } = app;
    tools.update(dt);
    sim.step(dt, store.state.env);
    sim.eventCount = 0;
    if (sim.bakeCount) { R.bake(sim.bakeBuf, sim.bakeCount); sim.bakeCount = 0; }
    if (sim.n * PSTRIDE > live.length) live = new Float32Array(Math.max(sim.n * PSTRIDE, live.length * 2));
    const n = sim.pack(live) | 0;
    R.render(live, n, { time: sim.time, dt, gas: null });
    return sim.n > 0 || tools.busy || tools._.jobs.length > 0;
  };
  /** the nozzle, the rubber band, the ghost of a pile: over the paint, never part of it */
  host.drawOver = () => {
    const v = app.view, k = v.scale * v.dpr;
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(k, 0, 0, k, (v.padX || 0) * v.dpr, (v.padY || 0) * v.dpr);
    app.tools.draw(octx);
  };
  /** everything in the air has landed, nothing is still pouring */
  host.settle = () => {
    for (let i = 0; i < 240; i++) { host.tick(1 / 60); let up = app.tools._.jobs.length > 0; for (let j = 0; j < app.sim.n && !up; j++) up = app.sim.z[j] > 0.5; if (!up && i > 12) break; }
    app.tools.cancel(); host.tick(1 / 60);
  };
  return host;
}
