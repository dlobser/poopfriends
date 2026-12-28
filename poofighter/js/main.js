// Poofighter: boot, the app object, the frame loop. Every module is `js/<name>/index.js` exporting
// init(app). A module that is missing or throws is replaced by a stub, so the rest still runs.
//   ?debug     window.app, and a stats line in the corner
//   ?manual    no animation loop: call app.step(dt) yourself (tests; a hidden tab throttles rAF)
//   ?mods=a,b  load only these modules
//   ?q=low|high   render resolution (default 1280x720)
import { PSTRIDE } from './core/consts.js';
import * as catalog from './core/catalog.js';
import { WORLD } from './core/catalog.js';
import { createBus } from './core/bus.js';
import { createRng } from './core/rng.js';
import { createStore } from './core/store.js';
import { createInput } from './core/input.js';

const MODULES = ['render', 'gas', 'sim', 'audio', 'music', 'cast', 'game', 'art', 'ui'];
const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const MANUAL = params.has('manual');

function fatal(msg) {
  const d = document.createElement('div');
  d.className = 'pf-table pf-fatal';
  const s = d.appendChild(document.createElement('div'));
  s.className = 'pf-slab';
  s.textContent = msg;
  document.body.appendChild(d);
}

/** Anything can be called on a stub and nothing happens: a missing module must not stop the others. */
function stub(name) {
  const f = function () {};
  const h = {
    get(t, k) {
      if (k === 'isStub') return true;
      if (k === 'name') return name;
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then') return undefined;
      return p;
    },
    apply() { return undefined; },
    set() { return true; },
  };
  const p = new Proxy(f, h);
  return p;
}

function makeDoc() {
  const q = params.get('q');
  const pw = q === 'low' ? 960 : q === 'high' ? 1600 : 1280;
  return { w: WORLD.w, h: WORLD.h, aspect: WORLD.w / WORLD.h, pw, ph: Math.round(pw * WORLD.h / WORLD.w), pxPerUnit: pw / WORLD.w };
}

async function boot() {
  const stage = document.getElementById('stage');
  const sheet = document.getElementById('sheet');
  const glCanvas = document.getElementById('gl');
  const overlay = document.getElementById('overlay');
  const doc = makeDoc();
  glCanvas.width = doc.pw; glCanvas.height = doc.ph;

  const gl = glCanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) { fatal('Poofighter needs WebGL 2. Try a newer browser.'); return; }
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');

  // two offscreen canvases the renderer takes as textures, both doc.pw x doc.ph:
  //   back    the level: wall and platforms. Drawn once per level by art.
  //   actors  fighters, food, boulders' faces... everything alive. Cleared and drawn every frame by art.
  const mk = () => { const c = document.createElement('canvas'); c.width = doc.pw; c.height = doc.ph; return c; };
  const backCanvas = mk(), actorCanvas = mk();
  const backCtx = backCanvas.getContext('2d'), actorCtx = actorCanvas.getContext('2d');
  const overlayCtx = overlay.getContext('2d');

  const app = {
    doc, gl, catalog,
    bus: createBus(),
    rng: createRng((Date.now() ^ 0x9e3779b9) >>> 0),
    store: createStore(),
    input: createInput(window),
    stage, sheet, glCanvas, overlay, backCanvas, actorCanvas,
    debug: DEBUG,
    time: 0,          // seconds of wall clock the loop has run
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1 },   // the sheet in CSS px; scale = CSS px per world unit
  };
  for (const m of MODULES) app[m] = stub(m);
  app.renderer = app.render;

  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / doc.w, H / doc.h);
    const w = Math.floor(doc.w * s), h = Math.floor(doc.h * s);
    const v = app.view;
    v.left = Math.floor((W - w) / 2); v.top = Math.floor((H - h) / 2); v.width = w; v.height = h; v.scale = w / doc.w;
    v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px';
    sheet.style.width = w + 'px'; sheet.style.height = h + 'px';
    sheet.style.setProperty('--u', v.scale + 'px');
    const ow = Math.max(1, Math.round(w * v.dpr)), oh = Math.max(1, Math.round(h * v.dpr));
    if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
    app.bus.emit('layout', v);
  }
  window.addEventListener('resize', layout);
  layout();

  const only = params.get('mods');
  const wanted = only ? only.split(',') : MODULES;
  for (const name of MODULES) {
    if (!wanted.includes(name)) continue;
    try {
      const mod = await import(`./${name}/index.js`);
      const made = await mod.init(app);
      if (made) { app[name] = made; if (name === 'render') app.renderer = made; }
    } catch (err) {
      console.error(`[poofighter] module "${name}" failed to start`, err);
    }
  }
  const { renderer, gas, sim, audio, music, game, art, ui, input, bus, store } = app;

  // a new level: the game has already told the sim about the platforms
  bus.on('level', (level) => {
    renderer.clear();
    gas.clear();
    backCtx.setTransform(1, 0, 0, 1, 0, 0);
    backCtx.clearRect(0, 0, doc.pw, doc.ph);
    backCtx.setTransform(doc.pxPerUnit, 0, 0, doc.pxPerUnit, 0, 0);
    art.drawBackdrop(backCtx, level);
    renderer.setBackdrop(backCanvas);
  });

  // the clay room was not ready in time and replaced the stand-in in backCanvas (js/art/backdrop.js)
  window.addEventListener('pf-backdrop', (e) => { if (e.detail === backCanvas) renderer.setBackdrop(backCanvas); });

  // the first key or click wakes the sound
  const wake = () => { audio.unlock(); music.unlock(); };
  window.addEventListener('keydown', wake);
  window.addEventListener('pointerdown', wake);

  const packed = new Float32Array((sim.max || 6000) * PSTRIDE);
  let acc = 0, fpsT = 0, fpsN = 0, statEl = null;
  if (DEBUG) {
    statEl = document.createElement('div');
    statEl.style.cssText = 'position:fixed;left:6px;bottom:4px;font:11px/1.3 monospace;color:#fff;background:rgba(0,0,0,.5);padding:2px 6px;z-index:50;pointer-events:none';
    document.body.appendChild(statEl);
  }

  function logic() {
    input.poll();
    const st = game.state;
    const t0 = performance.now();
    game.update(STEP);
    if (game.simActive && !store.state.paused) {
      sim.wind = gas.wind || null;
      sim.step(STEP * (game.timeScale || 1), store.state.env);
      game.afterSim(STEP);
      audio.simEvents(sim.events, sim.eventCount);
      sim.eventCount = 0;
      renderer.bake(sim.bakeBuf, sim.bakeCount);
      sim.bakeCount = 0;
    }
    store.state.stats.gameMs = performance.now() - t0 - (sim.stats ? sim.stats.stepMs || 0 : 0);
    return st;
  }

  function tick(dt, now) {
    dt = Math.min(dt, 0.1);
    app.time += dt;
    acc += dt;
    let n = 0;
    while (acc >= STEP - 1e-6 && n < 3) { logic(); acc -= STEP; n++; }
    if (acc > STEP) acc = 0; // time we cannot afford is dropped: slow motion, not a frozen tab
    const st = game.state;
    const paused = store.state.paused;

    if (!paused) gas.step(dt, { paintLive: false });
    music.update(dt, st);

    const t1 = performance.now();
    actorCtx.setTransform(1, 0, 0, 1, 0, 0);
    actorCtx.clearRect(0, 0, doc.pw, doc.ph);
    actorCtx.setTransform(doc.pxPerUnit, 0, 0, doc.pxPerUnit, 0, 0);
    art.drawActors(actorCtx, st, app.time);
    renderer.setActors(actorCanvas);
    const count = game.simActive ? sim.pack(packed) : 0;
    renderer.render(packed, count, { time: sim.time || 0, dt, gas, props: game.props || null });
    const v = app.view, k = v.scale * v.dpr;
    overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
    overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
    overlayCtx.setTransform(k, 0, 0, k, 0, 0);
    art.drawOverlay(overlayCtx, st, app.time);
    ui.update(st, dt);
    bus.emit('frame', dt);

    const S = store.state.stats;
    S.renderMs += ((performance.now() - t1) - S.renderMs) * 0.1;
    S.live = sim.n || 0;
    S.simMs += (((sim.stats && sim.stats.stepMs) || 0) - S.simMs) * 0.1;
    fpsN++; fpsT += dt;
    if (fpsT >= 0.5) {
      S.fps = fpsN / fpsT; fpsN = 0; fpsT = 0;
      if (statEl) statEl.textContent = `${S.fps.toFixed(0)} fps  ${S.live} bits  sim ${S.simMs.toFixed(1)}  draw ${S.renderMs.toFixed(1)}  game ${S.gameMs.toFixed(1)} ms`;
    }
  }

  window.addEventListener('visibilitychange', () => { if (document.hidden && game.state && game.state.phase === 'play') bus.emit('pause', true); });

  bus.emit('ready', app);
  if (DEBUG || MANUAL) window.app = app;
  if (MANUAL) {
    let clock = 0;
    app.step = (dt = STEP) => { clock += dt; tick(dt, clock * 1000); };
    return;
  }
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    try { tick(dt, now); } catch (err) { console.error('[poofighter] frame', err); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch((err) => { console.error(err); fatal('Poofighter could not start. ' + (err && err.message ? err.message : '')); });
