// Look Out Below: boot, the save, the app object and the frame loop (CONTRACT.md). The shell is poohockey/js/main.js cut to this game.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second
//   ?start         straight into a run       &pace=gentle|regular|spicy  &seed=<n>
//   ?world=park|tokyo|village|brooklyn|suburbs     where (js/core/worlds.js)
//   ?auto          a bot flies
//   ?zoom=0..4  ?at=<x>  ?card=<name>        the zoom, where the pigeon starts, the first card ('redhead', 'jogger', 'general', 'cake', ...)
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line, and the testing keys (js/ui/debug.js)
//
// HEAT: the loop only runs while a run is on screen and not paused, draws at most 60 times a second (beat()), and not at all on a hidden page. Menus are
// still pictures; the canvas never holds more pixels than the screen shows or the quality allows.
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, STEP = 1 / 60, SAVE_KEY = 'poopigeon.save', TAG = '[poopigeon]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now();

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 1, vol: { music: 0.6, fx: 0.8 }, quality: 1, zoom: 2, ease: true, mark: true, world: 'park', pace: 'regular', best: Object.fromEntries(catalog.WORLD_IDS.map((w) => [w, { gentle: 0, regular: 0, spicy: 0 }])), played: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s; if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
    if (isFinite(v.zoom)) s.zoom = clamp(v.zoom | 0, 0, 4); s.ease = v.ease !== false; if (catalog.PACES[v.pace]) s.pace = v.pace; s.mark = v.mark !== false; if (catalog.WORLDS[v.world]) s.world = v.world; if (v.best) for (const w in s.best) { const b = v.best[w] || (w === 'park' ? v.best : 0); if (b) for (const k in s.best[w]) if (isFinite(b[k])) s.best[w][k] = b[k] | 0; }      // before there were worlds the bests were the park's if (isFinite(v.played)) s.played = v.played | 0;
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ a stand-in */
/** Outlines on the 2D canvas, straight from the run: `?render=debug`, and what you get if the renderer fails. */
function createDebugRenderer() {
  return { isStandIn: true, stats: {}, frames: {}, setQuality() {}, resize() {}, draw(stage, g, r) {
    g.fillStyle = '#9fd0d0'; g.fillRect(0, 0, VIEW.w, VIEW.h); if (!r) return; const Z = stage.cam ? stage.cam.z : 0.5, at = (x, y) => (stage.onSheet ? stage.onSheet(x, y) : [x, y]), box = (x0, y0, x1, y1, c) => { const [a, b] = at(x0, y1), [u, v] = at(x1, y0); g.fillStyle = c; g.fillRect(a, b, u - a, v - b); }, dot = (x, y, k, c) => { const [a, b] = at(x, y); g.fillStyle = c; g.beginPath(); g.arc(a, b, k * Z, 0, 7); g.fill(); };
    box(-500, -900, r.world.w + 500, 0, '#7a5'); for (const c of r.park.shapes) if (c.r) dot(c.x, c.y, c.r, '#385'); else box(c.x0, c.y0, c.x1, c.y1, '#a86'); for (const p of r.people) { box(p.x - 30, 0, p.x + 30, 110 + p.sit, `rgb(${catalog.COATS[p.coat]})`); dot(p.x, 142 + p.sit, 30, p.hair === 'red' ? '#e51' : '#fdb'); } for (const q of r.poops) dot(q.x, q.y, 13, '#fff'); const b = r.birds[0]; dot(b.x, b.y, 34, '#76a'); dot(b.x + 34 * b.h, b.y + 14, 18, '#548');
  } };
}
const still = () => ({ list: new Float32Array(0), views: [], count: 0, state: { busy: false }, step() {}, resize() {}, settle() {} });

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil'), save = readSave(); let octx = null; if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2); if (params.has('zoom')) save.zoom = clamp(Number(params.get('zoom')) | 0, 0, 4); if (catalog.WORLDS[params.get('world')]) save.world = params.get('world');
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, run: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, result: null, bot: null, mods: {}, screen: 'loading', paused: false, time: 0, view: { left: 0, top: 0, width: 0, height: 0, scale: 1, upright: false } };
  window.app = app; app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  // at most `quality` pixels to a sheet unit, and never more than the screen can show
  const setGLSize = () => { const v = app.view, k = Math.min([0.6, 0.85, 1.2][save.quality] || 0.85, (v.scale || 1) * Math.min(2, window.devicePixelRatio || 1)), pw = Math.max(2, Math.round(VIEW.w * k)), ph = Math.max(2, Math.round(VIEW.h * k)); if (glCanvas.width === pw && glCanvas.height === ph) return false; glCanvas.width = pw; glCanvas.height = ph; return true; };
  function layout() {      // the sheet takes the window's shape: at least 1600 x 900 lying down, 900 wide and as tall as the window when it stands upright
    const v = app.view, e = getComputedStyle($('safe')), ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0), W = Math.max(1, innerWidth - ins[1] - ins[3]), H = Math.max(1, innerHeight - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : clamp(Math.round(900 * W / H), 1600, 2120), vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : clamp(Math.round(1600 * H / W), 900, 1400); VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s); v.left = Math.floor(ins[3] + (W - w) / 2); v.top = Math.floor(ins[0] + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw;
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    setGLSize(); if (app.stage) safe(() => { app.stage.resize(); app.stage.step(0); }, 'stage.resize'); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); if (app.stage) draw();
  }
  window.addEventListener('resize', layout); layout(); app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  const veilLine = $('veilline'), veilBar = $('veilbar'), progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const [gameM, stageM, artM, renderM, audioM, uiM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui'].map(load)); Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });
  if (uiM) app.ui = safe(() => uiM.createUI(app), 'createUI') || null; const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined); ui('show', 'loading'); progress(0.02, 'Rolling out the clay');
  if (params.get('render') !== 'debug' && artM && renderM) { try { app.art = await artM.bakeArt({ world: save.world, progress: (f, l) => progress(0.05 + 0.9 * f, l), cache: !params.has('nocache') }); app.renderer = renderM.createRenderer(glCanvas, { art: app.art }); app.renderer.onReady = () => { if (app.stage) draw(); }; } catch (err) { console.error(`${TAG} the picture did not start`, err); } }
  if (!app.renderer) app.renderer = createDebugRenderer(); if (app.renderer.isStandIn) { overlay.hidden = false; overlay.width = 1600; overlay.height = 1600; octx = overlay.getContext('2d'); }

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, isStandIn: true }; app.audio = (!params.has('mute') && audioM && safe(() => audioM.createAudio(), 'createAudio')) || noAudio; for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); app.saveNow(); if (app.stage) draw(); };
  /** which of the five zooms; app.zoom() tells */
  app.zoom = (i) => { if (i === undefined) return save.zoom; const z = clamp(Math.round(i), 0, 4); if (z === save.zoom) return z; save.zoom = z; app.saveNow(); ui('zoomed', z); if (app.stage && (app.paused || MANUAL)) { app.stage.resize(); app.stage.step(0); draw(); } return z; };
  app.setMark = (on) => { save.mark = !!on; app.saveNow(); if (app.stage) { app.stage.mark = save.mark; if (app.paused) { app.stage.step(0); draw(); } } };
  app.setEase = (on) => { save.ease = !!on; app.saveNow(); if (app.stage && app.paused) { app.stage.resize(); app.stage.step(0); draw(); } };
  app.map = (on) => { if (app.stage && app.screen === 'play') app.stage.map = !!on; };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock'); for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  /* ---- a run */
  let musicOf = '', shown = false; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  /** the pictures of a world, if they are not up yet: baked the first time, out of the cupboard after that */
  async function travel(world) {
    if (app.renderer.isStandIn || !app.art || app.art.world === world) return true; app.run = null; app.stage = null; app.screen = 'loading'; ui('show', 'loading'); await new Promise((r) => setTimeout(r, 30));
    try { app.art = await artM.bakeArt({ world, progress: (f, l) => ui('progress', f, l), cache: !params.has('nocache') }); app.renderer.setArt(app.art); return true; } catch (err) { console.error(`${TAG} the pictures of ${world} did not come`, err); return false; }
  }
  /** start({ mode: 'one', world, pace, seed, card, at }) */
  app.start = async (o = {}) => {
    if (!gameM) { fatal('The game itself did not load. Reload to try again.'); return null; } const pace = catalog.PACES[o.pace] ? o.pace : save.pace, seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0), first = !o.seed && save.played < 3, world = catalog.WORLDS[o.world] ? o.world : save.world; if (!(await travel(world))) { app.menu('setup'); return null; }
    let run; try { run = gameM.createRun({ world, pace, seed, first, card: o.card || '', at: +o.at || 0 }); } catch (err) { console.error(`${TAG} the run did not start`, err); fatal('The park would not open. Reload to try again.'); return null; }
    app.game = { mode: 'one', world, pace, seed }; app.run = run; app.bot = params.has('auto') ? gameM.createBot(run, { seed }) : null; app.stage = (stageM && safe(() => stageM.createStage({ run, frames: app.renderer.frames, max: app.renderer.MAX, save }), 'createStage')) || still(); app.paused = false; shown = false; save.pace = pace; save.world = world; save.played++; app.saveNow();
    app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); safe(() => app.stage.step(0), 'stage.step'); draw(); loop(); return run;
  };
  app.again = () => app.start({ world: app.game ? app.game.world : save.world, pace: app.game ? app.game.pace : save.pace });
  /** the world after this one */
  app.nextWorld = (w = app.game ? app.game.world : save.world) => catalog.WORLD_IDS[(catalog.WORLD_IDS.indexOf(w) + 1) % catalog.WORLD_IDS.length];
  app.onward = () => app.start({ world: app.nextWorld(), pace: app.game ? app.game.pace : save.pace });
  app.menu = (screen = 'title') => { app.run = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.run || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && app.run.state.phase === 'over') return; app.paused = !!on; if (on) app.stage.map = false; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); app.stage.step(0); draw(); if (!on) loop(); };
  function runOver(r) { const S = r.state, g = app.game, before = save.best[g.world][g.pace] || 0, counts = !params.has('auto') && !r.cheated; if (counts && S.score > before) { save.best[g.world][g.pace] = S.score; app.saveNow(); } app.screen = 'result'; app.result = { ...g, score: S.score, before, record: counts && S.score > before, results: r.results.slice(), specials: { ...r.specials }, best: S.best, rings: S.rings, dropped: S.dropped }; ui('show', 'result', app.result); safe(() => app.stage.settle(), 'stage.settle'); draw(); music('result', S.score >= 350 ? 'won' : 'lost'); }

  /* ---- one tick, and one picture */
  function logic(dt) {
    const r = app.run, s = app.stage; if (!r || !s || app.paused) return; if (app.bot) safe(() => app.bot.tick(dt), 'bot'); else ui('tick', dt); safe(() => r.step(dt), 'run.step'); safe(() => s.step(dt), 'stage.step');
    safe(() => app.audio.handle(r.events, r, s), 'audio.handle'); ui('handle', r.events, r, dt); if (r.state.phase === 'over' && r.state.t > 0.7 && !shown) { shown = true; runOver(r); }
  }
  let drawMs = 0;
  function draw() {
    const t0 = now(), s = app.stage; if (!s) return; if (app.renderer.isStandIn) { octx.setTransform(1600 / VIEW.w, 0, 0, 1600 / VIEW.h, 0, 0); safe(() => app.renderer.draw(s, octx, app.run), 'debug draw'); } else safe(() => app.renderer.draw(s), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1; if (DEBUG) ui('labels');
  }
  app.redraw = () => { if (app.stage) { app.stage.step(0); draw(); } };

  /* The loop. Alive only while there is something moving to show: a run that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.run && !app.paused && !document.hidden && app.screen === 'play';
  function loop() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!moving()) { alive = false; return; } requestAnimationFrame(beat); if (!last) { last = lastDrawn = due = t; return; } if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a 120 Hz screen: every other call does nothing at all
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); lastDrawn = t; app.time += dt; logic(dt); draw(); fpsN++; fpsT += dt; if (stat && fpsT > 0.25) tell();
  }
  function tell() { const s = app.stage, b = app.run && app.run.birds[0]; if (!stat || !s || !b) return; let seen = 0; const c = s.cam, hw = VIEW.w / c.z / 2; for (const p of app.run.people) if (Math.abs(p.x - c.cx) < hw) seen++; stat.textContent = `${app.run.worldId}  ${Math.round(fpsN / Math.max(0.01, fpsT))} fps  zoom ${save.zoom} (${c.z.toFixed(2)})  speed ${Math.round(b.s)}  height ${Math.round(b.y)}  x ${Math.round(b.x)}  people ${seen}  sprites ${s.count}  draws ${app.renderer.stats.draws}  js ${drawMs.toFixed(1)} ms${app.run.stopped ? '  CLOCK STOPPED' : ''}`; fpsN = fpsT = 0; }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); if (stat) tell(); return app.run ? app.run.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, c = 0, worst = 0; const gl = app.renderer.gl, px = new Uint8Array(4); let items = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(); const t2 = now(); if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t3 = now(); a += t1 - t0; b += t2 - t1; c += t3 - t2; worst = Math.max(worst, t3 - t0); items = Math.max(items, app.stage ? app.stage.count : 0); } return { frames: n, simMs: +(a / n).toFixed(3), drawJsMs: +(b / n).toFixed(3), gpuWaitMs: +(c / n).toFixed(3), worstMs: +worst.toFixed(1), items, draws: app.renderer.stats.draws, gl: `${glCanvas.width}x${glCanvas.height}` }; };

  const onKey = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (ui('key', e) === true) e.preventDefault(); }; window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === glCanvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else loop(); });

  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto') || params.has('card') || params.has('at')) await app.start({ world: save.world, pace: params.get('pace'), seed: params.get('seed') | 0, card: params.get('card') || '', at: params.get('at') }); else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('Look Out Below could not start. ' + (err && err.message ? err.message : '')); });
