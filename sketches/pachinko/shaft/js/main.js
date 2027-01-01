// Poochinko: the long drop. Boot, the app object, the frame loop, input. Grown from Angry Poop 2's main.js.
//   ?manual   no animation loop: call app.step(n) yourself (tests; a hidden tab throttles rAF)      ?start   straight into a game
//   ?speed=0.6..1.4   how fast the game runs (1 = the usual; without it, what the settings say)
//   ?level=1..5   with ?start: which level      ?table=1..5   every poo starts above that table, in its pins      ?exits   every way out drawn: its number, its pipe, where it comes out      ?fresh   nothing saved is read
//   ?lab=<name>   with ?start: the try-out table js/shaft/lab/<name>.js in place of a level (add &table=1)
//   ?mute     no sound          ?seed=<n>          ?q=0|1|2   picture quality          ?debug   a stats line in the corner
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, STEP = 1 / 60, SAVE_KEY = 'poochinko-shaft.save';
const params = new URLSearchParams(location.search);
const MANUAL = params.has('manual'), DEBUG = params.has('debug');
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const s = document.createElement('div'); s.className = 'pf-slab'; s.textContent = msg; d.appendChild(s); document.body.appendChild(d); }
async function load(name) {
  try { return await import(`./${name}/index.js`); } catch (err) { console.error(`[poochinko] module "${name}" did not load`, err); return null; }
}
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`[poochinko] ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ saved progress */
function readSave() {
  const s = { bests: {}, level: 1, games: 0, found: {}, vol: { music: 0.6, fx: 0.8 }, quality: 1, rate: 1, dots: true, pv: 5, seen: {} };
  if (params.has('fresh')) return s;
  try { const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (v && typeof v === 'object') { if (v.bests && typeof v.bests === 'object') s.bests = v.bests; else if (+v.best > 0) s.bests = { 1: +v.best };      /* there was one level once */ if (isFinite(v.level)) s.level = +v.level; if (isFinite(v.games)) s.games = +v.games; if (v.found && typeof v.found === 'object') s.found = v.found; if (v.seen && typeof v.seen === 'object') s.seen = v.seen; if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.rate)) s.rate = v.pv === 5 || +v.rate === 1 ? clamp(+v.rate, 0.6, 1.4) : clamp(Math.round(v.rate * 0.75 * 20) / 20, 0.6, 1.4);      /* 100% is a third faster than it was: a speed somebody chose stays the speed they chose */ if (typeof v.dots === 'boolean') s.dots = v.dots; if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); } } catch { /* private mode */ }
  return s;
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const stage = $('stage'), sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil');
  const octx = overlay.getContext('2d');
  const save = readSave();
  if (Number(params.get('speed')) > 0) save.rate = clamp(Number(params.get('speed')), 0.6, 1.4);
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);

  const app = {
    catalog, params, save, debug: DEBUG, manual: MANUAL,
    world: null, renderer: null, audio: null, ui: null, art: null, figures: null, mods: {},
    screen: 'loading', paused: false, play: null, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false },     // the sheet in CSS px; scale = CSS px per sheet unit; upright: the sheet is 900 wide and taller than that
  };
  window.app = app;
  app.saveNow = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  const setGLSize = () => { const k = [0.6, 0.8, 1][save.quality] || 0.8, pw = Math.round(VIEW.w * k), ph = Math.round(VIEW.h * k); if (glCanvas.width !== pw || glCanvas.height !== ph) { glCanvas.width = pw; glCanvas.height = ph; } };
  setGLSize();
  function layout() {
    // The sheet takes the window's shape: 1600 x 900 lying down (fitted, with bars if the window is another shape), 900 wide and as tall as the window when it stands upright
    const W0 = window.innerWidth, H0 = window.innerHeight, v = app.view, e = getComputedStyle($('safe'));
    const ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0);       // notch and home bar: the field stays out of them
    const X0 = ins[3], Y0 = ins[0], W = Math.max(1, W0 - ins[1] - ins[3]), H = Math.max(1, H0 - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : 1600, vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : 900, changed = VIEW.w !== vw || VIEW.h !== vh;
    VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s);
    v.left = Math.floor(X0 + (W - w) / 2); v.top = Math.floor(Y0 + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const ow = Math.max(1, Math.round(w * v.dpr)), oh = Math.max(1, Math.round(h * v.dpr)); if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
    if (changed) { setGLSize(); if (app.renderer && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.world && app.world.resize) safe(() => app.world.resize(), 'world.resize'); }
    if (app.ui && app.ui.resize) app.ui.resize();
    if (app.world && (MANUAL || app.screen !== 'play')) draw(0);      // while nothing runs, a picture that lost its canvas is drawn once more
  }
  window.addEventListener('resize', layout); layout();

  /* where things are: sheet units (0..1600, 0..900) <-> world units, through the world's camera */
  app.toScreen = (x, y) => { const c = app.world ? app.world.cam : { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }; return [VIEW.w / 2 + (x - c.x) * c.zoom, VIEW.h / 2 + (y - c.y) * c.zoom]; };
  app.toWorld = (sx, sy) => { const c = app.world ? app.world.cam : { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }; return [c.x + (sx - VIEW.w / 2) / c.zoom, c.y + (sy - VIEW.h / 2) / c.zoom]; };
  const sheetXY = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  /* loading line */
  const veilLine = $('veilline'), veilBar = $('veilbar');
  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };

  /* ---- modules ---- */
  const [gameM, artM, figureM, renderM, audioM, uiM] = await Promise.all(['game', 'art', 'figure', 'render', 'audio', 'ui'].map(load));
  Object.assign(app.mods, { game: gameM, art: artM, figure: figureM, render: renderM, audio: audioM, ui: uiM });

  if (uiM && uiM.createUI) app.ui = safe(() => uiM.createUI(app), 'createUI') || null;
  const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined);
  if (app.ui) { ui('show', 'loading'); }
  progress(0.02, 'Rolling out the clay');

  const noArt = { atlas: null, frames: {}, icons: {}, backdrop: async () => ({ layers: [], sky: null }), missing: true };
  app.art = noArt;
  if (artM && artM.bakeArt) { try { app.art = (await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.8 * f, l) })) || noArt; } catch (err) { console.error('[poochinko] the art did not bake', err); } }
  progress(0.88, 'Waking the cast');

  if (renderM && renderM.createRenderer) {
    try { app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality, figures: (gl) => (figureM && figureM.createFigures ? safe(() => figureM.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error('[poochinko] the renderer did not start', err); }
  }
  if (!app.renderer) { fatal('This game needs WebGL2, and could not have it.'); return; }
  app.figures = app.renderer.figures || null;
  if (app.figures && app.figures.stills && app.renderer.setStills) { try { app.stills = await app.figures.stills(); app.renderer.setStills(app.stills); } catch (err) { console.error('[poochinko] no stills', err); } }
  progress(0.96, 'Tuning the band');

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); app.saveNow(); if (MANUAL) draw(0); };
  app.setSpeed = (k) => { save.rate = clamp(Math.round(k * 20) / 20, 0.6, 1.4); app.saveNow(); };
  app.setDots = (on) => { save.dots = !!on; app.saveNow(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);       // a finger only counts as a gesture (and may start sound) when it lifts

  /* ---- starting and ending a game ---- */
  let ended = 0, endT = 0, gen = 0;
  const music = (scene, theme) => safe(() => app.audio.music(scene, theme), 'audio.music');

  app.start = async (opts = {}) => {
    const my = ++gen, seed = opts.seed != null ? opts.seed : (Number(params.get('seed')) || ((Math.random() * 1e9) | 0) || 1);
    let world, lab = null; save.level = opts.level || Number(params.get('level')) || save.level || 1; if (params.get('lab')) { try { lab = (await import(`./shaft/lab/${params.get('lab').replace(/[^a-z0-9-]/gi, '')}.js`)).default; } catch (err) { console.error('[poochinko] no such lab', err); } }      /* ?lab=<name>: a table for trying things (js/shaft/lab/) */
    try { world = gameM.createWorld({ seed, level: lab || save.level, found: save.found, table: clamp(Number(params.get('table')) | 0, 0, 5) }); } catch (err) { console.error('[poochinko] the game did not start', err); fatal('The game would not start. Reload to try again.'); return null; }
    const backdrop = null;      // the rooms are the renderer's (js/render/rooms.js)
    if (my !== gen) return null;
    app.world = world; app.play = { seed, theme: world.theme }; app.paused = false; ended = 0; endT = 0;
    app.backdrop = backdrop; safe(() => app.renderer.setLevel(world, backdrop), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.play); music('level', world.theme); veil.classList.add('gone');
    if (MANUAL) draw(0); else play();
    return world;
  };
  app.retry = () => app.start();
  app.menu = (screen = 'title') => { gen++; app.world = null; app.play = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); if (MANUAL) draw(0); };
  app.pause = (on = !app.paused) => { if (!app.world || app.screen !== 'play' && app.screen !== 'pause') return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; ui('show', on ? 'pause' : 'play', app.play); if (on) letGo(); else if (!MANUAL) play(); };
  function finish() {
    const w = app.world, score = w.state.score[0], no = w.L.no, was = save.bests[no] || 0, isBest = score > was; save.bests[no] = Math.max(was, score); save.games++; Object.assign(save.found, w.found); app.saveNow();
    app.result = { score, level: no, best: save.bests[no], was, isBest, drops: w.state.drops, fresh: w.fresh, found: save.found, broken: w.sim.toppled || 0, cups: w.cups, chutes: w.chutes, runs: !!w.L.runs, run: w.bestRun || 0, splits: w.splits || 0 }; app.screen = 'result'; ui('show', 'result', app.result); music(isBest ? 'won' : 'lost', w.theme);
  }

  /* ---- one tick of the game, and one picture ---- */
  function logic() {
    const w = app.world; if (!w || app.paused) return;
    w.pace = save.rate * gameM.NORMAL; w.dots = save.dots; safe(() => w.step(STEP), 'world.step');
    const ev = w.events || NONE; safe(() => app.audio.handle(ev, w), 'audio.handle');      // every step, even with nothing new: footsteps and hums run on it
    if (ev.length) ui('handle', ev, w);
    const ph = w.state && w.state.phase;
    if (!ended && ph === 'over') { endT += STEP; if (endT > 0.5) { ended = 1; finish(); } }
  }
  let drawMs = 0;
  function draw(dt) {
    const w = app.world, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units, 1600 x 900
    if (w) {
      safe(() => app.renderer.draw(w, app.time, dt), 'renderer.draw');
      if (app.screen === 'play') { ui('update', w, dt); octx.save(); ui('overlay', octx, w, v); octx.restore(); }
    }
    drawMs += (now() - t0 - drawMs) * 0.1;
  }

  let acc = 0, last = 0, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  /* The loop runs only in play: on the title, on pause and under the result nothing moves, so nothing is drawn. A step is a sixtieth of a second, and a picture belongs to a step: never more than 60 a second */
  let going = 0; const play = () => { if (!going) { last = now(); going = requestAnimationFrame(frame); } };
  function frame(t) {
    going = 0; if (!app.world || app.screen !== 'play' || app.paused) return; going = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; app.time += dt; acc += dt;
    let n = 0; while (acc >= STEP - 0.003 && n < 4) { logic(); acc -= STEP; n++; } if (acc > STEP) acc = 0;
    if (!n || app.screen !== 'play') return; draw(STEP * n);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const w = app.world; stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${w ? `${w.state.phase} items ${w.itemN} parts ${w.fx ? w.fx.partN : 0}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(); } draw(STEP * n); return app.world ? app.world.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  /* ---- input: the pointer in world units, straight to the world. info also says where it is on the sheet (sx, sy: sheet units), which does not
     move when the camera does: the world pulls the sling by that. Two fingers look around: they pinch to zoom and slide to pan (world.pan) ---- */
  const fingers = new Set(), info = (e) => { const [sx, sy] = sheetXY(e); return { id: e.pointerId, button: e.button, touch: e.pointerType !== 'mouse', sx, sy }; };
  const toW = (e) => { const [sx, sy] = sheetXY(e); return app.toWorld(sx, sy); };
  const live = () => app.world && app.screen === 'play' && !app.paused;
  glCanvas.addEventListener('pointerdown', (e) => {      // every finger counts by itself: two flippers can be held at once
    if (!live()) return; e.preventDefault(); try { glCanvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
    fingers.add(e.pointerId); const [x, y] = toW(e); safe(() => app.world.pointer('down', x, y, info(e)), 'world.pointer');
  });
  glCanvas.addEventListener('pointermove', (e) => { if (!live() || !fingers.has(e.pointerId)) return; const [x, y] = toW(e); safe(() => app.world.pointer('move', x, y, info(e)), 'world.pointer'); });
  const up = (kind) => (e) => { if (!fingers.delete(e.pointerId) || !app.world) return; const [x, y] = toW(e); safe(() => app.world.pointer(app.paused ? 'cancel' : kind, x, y, info(e)), 'world.pointer'); };
  glCanvas.addEventListener('pointerup', up('up')); glCanvas.addEventListener('pointercancel', up('cancel'));
  const letGo = () => { if (app.world) app.world.freeAll(); for (const id of fingers) if (app.world) safe(() => app.world.pointer('cancel', 0, 0, { id }), 'world.pointer'); fingers.clear(); };
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // the page itself holds still: no menu on a long press, no page zoom (Safari has its own events for that), no pull-to-refresh. A slider still slides, and the part of a menu that scrolls (.pf-scroll) still scrolls
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true);
  document.addEventListener('contextmenu', (e) => { if (finger) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  const rolls = (n) => { const s = n && n.closest && n.closest('.pf-scroll'); return !!s && s.scrollHeight > s.clientHeight + 1; };
  document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range') && !rolls(e.target)) e.preventDefault(); }, { passive: false });
  glCanvas.addEventListener('wheel', (e) => { if (!live()) return; e.preventDefault(); safe(() => app.world.wheel(e.deltaMode ? e.deltaY * 30 : e.deltaY), 'world.wheel'); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui && app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) { e.preventDefault(); return; }
    if (app.screen === 'play' || app.screen === 'pause') {
      if (e.code === 'Escape' || e.code === 'KeyP') { app.pause(); e.preventDefault(); return; }
      if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) { app.retry(); e.preventDefault(); return; }
    }
    if (live()) { if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (!e.repeat) safe(() => app.world.key(e.code, true), 'world.key'); }
  });
  window.addEventListener('keyup', (e) => { if (app.world) safe(() => app.world.key(e.code, false), 'world.key'); });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => {
    const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false;
    if (at === 'play') { letGo(); app.pause(true); return true; }
    if (at === 'pause') { app.menu('title'); return true; }
    return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' }));
  };
  window.addEventListener('blur', () => { if (app.world) app.world.freeAll(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) return; letGo(); if (app.screen === 'play' && !MANUAL) app.pause(true); });

  /* ---- go ---- */
  progress(1, 'Ready');
  if (params.has('start')) await app.start(); else { app.screen = 'title'; ui('show', 'title'); music('title'); veil.classList.add('gone'); }

  /* Controllers (/menu/pad.js): its mark walks the menus. Before a throw the stick pulls the poo back and A lets it go; on a table the bumpers and the triggers are the two hands (or d-pad left and A) */
  if (window.pfPad) {
    const hand = (h, who) => (down) => { const w = app.world; if (!w || !live()) return; if (down) { wake(); w.grab(who, h); } else w.free(who); }, aiming = () => live() && /aim|pull/.test(app.world.state.phase);
    window.pfPad.setup({
      playing: () => app.screen !== 'loading', menu: () => (app.ui && app.ui.screen !== 'play' ? app.ui.node : null), home: () => app.ui.home,
      keys: [{ lb: hand('L', 'padLB'), lt: hand('L', 'padLT'), dleft: hand('L', 'padDL'), rb: hand('R', 'padRB'), rt: hand('R', 'padRT'), a: (d) => { if (d && live() && app.world.state.phase === 'land') app.world.pointer('down', 0, 0); else hand('R', 'padA')(d); }, dright: hand('R', 'padDR'), start: 'Escape' }], assign: () => 0,
      pointer: aiming, aim: () => { if (!aiming()) return null; const [sx, sy] = app.toScreen(app.world.pouch.x, app.world.pouch.y), v = app.view; return { x: v.left + sx * v.scale, y: v.top + sy * v.scale, pull: 215 * app.world.cam.zoom * v.scale }; },
    });
  }
}

boot().catch((err) => { console.error(err); fatal('Poochinko could not start. ' + (err && err.message ? err.message : '')); });
