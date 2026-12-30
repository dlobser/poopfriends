// Don't Step In It: boot, the save, the app object and the frame loop (CONTRACT.md). The shell is Poop Hockey's.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second
//   ?start         straight into a run     &mode=one|two|cpu  &pace=easy|regular|nasty  &shoe (one shoe)  &seed=<n>  &f=rabbit,cow
//   ?auto[=random|dodge|good]   the bot has every pair of hands
//   ?food=chili    only that special comes up      ?who=beetle|robot|none      ?mop=10 (seconds between waves; 0: never)
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  the cells on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line, and keys: 1..7 drop a food at the friend's feet, 8 beetle, 9 robot, 0 mop, L a shoe back, C the cells and the feet's circle
//
// HEAT: the loop only runs while a run is on screen and not paused, draws at most 60 times a second (beat()), and not at all on a hidden page. Menus are
// still pictures; the canvas never holds more pixels than the screen shows or the quality allows.
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, LAY = catalog.LAY, STEP = 1 / 60, SAVE_KEY = 'poosnake.save', TAG = '[poosnake]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };
const MODES = ['one', 'two', 'cpu'], STILL = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false }, step() {}, resize() { catalog.place(); }, settle() {} };

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 1, vol: { music: 0.7, fx: 0.8 }, quality: 1, seen: {}, last: { mode: 'one', pace: 'easy', oneShoe: false, friend: 'rabbit', friend2: 'penguin' }, best: {}, played: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s;
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (v.seen && typeof v.seen === 'object') s.seen = v.seen; if (isFinite(v.played)) s.played = v.played | 0; if (v.best && typeof v.best === 'object') for (const p in catalog.PACES) for (const k of [p, p + '1']) if (isFinite(v.best[k])) s.best[k] = v.best[k] | 0;
    const l = v.last, L = s.last; if (l && typeof l === 'object') { if (MODES.includes(l.mode)) L.mode = l.mode; if (catalog.PACES[l.pace]) L.pace = l.pace; L.oneShoe = !!l.oneShoe; if (catalog.ANIMAL_IDS.includes(l.friend)) L.friend = l.friend; if (catalog.ANIMAL_IDS.includes(l.friend2)) L.friend2 = l.friend2; }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
/** The cells themselves on the 2D canvas, straight from the run: `?render=debug`, and what you get if the renderer fails. */
function createDebugRenderer() {
  return {
    isStandIn: true, stats: {}, setLevel() {}, setFriend() {}, resize() {},
    draw(stage, g, run) {
      g.fillStyle = '#dfe9df'; g.fillRect(0, 0, VIEW.w, VIEW.h); if (!run) return; const z = LAY.z, F = run.field, C = catalog.CELL * z, X = (x) => LAY.x + x * z, Y = (y) => LAY.y + y * z, dot = (x, y, r, c) => { g.beginPath(); g.arc(X(x), Y(y), r * z, 0, 7); g.fillStyle = c; g.fill(); };
      for (let y = 0, i = 0; y < F.rows; y++) for (let x = 0; x < F.cols; x++, i++) if (F.amt[i] || F.paper[i] || F.burn[i]) { g.fillStyle = F.paper[i] ? '#fff' : F.amt[i] >= run.TRIP ? (F.wet[i] ? '#7a4418' : '#5a3616') : F.amt[i] ? '#cbb18c' : '#999'; g.fillRect(X(x * catalog.CELL), Y(y * catalog.CELL), C + 1, C + 1); }
      g.strokeStyle = '#234'; g.lineWidth = 4; g.strokeRect(X(run.room.x0), Y(run.room.y0), (run.room.x1 - run.room.x0) * z, (run.room.y1 - run.room.y0) * z); for (const o of run.food) { dot(o.x, o.y, 22, '#fc4'); g.fillStyle = '#000'; g.font = '700 20px system-ui'; g.fillText(o.kind, X(o.x) - 20, Y(o.y) + 6); }
      if (run.robot) dot(run.robot.x, run.robot.y, 30, run.robot.dirty > 0 ? '#e22' : '#eee'); if (run.beetle) { dot(run.beetle.x, run.beetle.y, 16, '#247'); if (run.beetle.ball) dot(run.beetle.ball.x, run.beetle.ball.y, run.beetle.ball.r, '#742'); } run.friends.forEach((f, p) => { dot(f.x, f.y, catalog.TUNE.feet, p ? '#19b' : '#f27'); });
    },
  };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil'), save = readSave(); let octx = null;
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, run: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, result: null, mods: {}, screen: 'loading', paused: false, time: 0, view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false } };
  window.app = app; app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  // at most `quality` pixels to a sheet unit, and never more than the screen can show
  const setGLSize = () => {
    const v = app.view, k = Math.min([0.6, 0.85, 1.2][save.quality] || 0.85, (v.scale || 1) * Math.min(2, window.devicePixelRatio || 1)), pw = Math.max(2, Math.round(VIEW.w * k)), ph = Math.max(2, Math.round(VIEW.h * k)); if (glCanvas.width === pw && glCanvas.height === ph) return false; glCanvas.width = pw; glCanvas.height = ph; return true;
  };
  function layout() {      // the sheet takes the window's shape: at least 1600 x 900 lying down, 900 wide and as tall as the window when it stands upright
    const v = app.view, e = getComputedStyle($('safe')), ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0), W = Math.max(1, innerWidth - ins[1] - ins[3]), H = Math.max(1, innerHeight - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : clamp(Math.round(900 * W / H), 1600, 2120), vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : clamp(Math.round(1600 * H / W), 900, 1400), changed = VIEW.w !== vw || VIEW.h !== vh; VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright); catalog.place(app.run ? app.run.upright : upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s); v.left = Math.floor(ins[3] + (W - w) / 2); v.top = Math.floor(ins[0] + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const sized = setGLSize(); if ((changed || sized) && app.renderer) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage) safe(() => { app.stage.resize(); app.stage.step(0); }, 'stage.resize'); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); if (app.stage) draw(0);
  }
  window.addEventListener('resize', layout); layout(); app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  const veilLine = $('veilline'), veilBar = $('veilbar'), progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const [gameM, stageM, artM, renderM, audioM, uiM, figureM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui', 'figure'].map(load)); Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });
  if (uiM) app.ui = safe(() => uiM.createUI(app), 'createUI') || null; const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined); ui('show', 'loading'); progress(0.02, 'Mopping the floor');
  if (params.get('render') !== 'debug' && artM && renderM) { try { app.art = await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.88 * f, l), upright: app.view.upright, cache: !params.has('nocache') }); app.renderer = renderM.createRenderer(glCanvas, { art: app.art }); app.renderer.onReady = () => { if (app.stage) draw(0); }; } catch (err) { console.error(`${TAG} the picture did not start`, err); } }
  if (!app.renderer) app.renderer = createDebugRenderer(); if (app.renderer.isStandIn) { overlay.hidden = false; overlay.width = 1600; overlay.height = 1600; octx = overlay.getContext('2d'); }

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, isStandIn: true }; app.audio = (!params.has('mute') && audioM && safe(() => audioM.createAudio(), 'createAudio')) || noAudio; for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); if (setGLSize()) safe(() => app.renderer.resize(), 'renderer.resize'); app.saveNow(); if (app.stage) draw(0); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock'); for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  /* ---- the friends: photographed once each, then kept; and their portraits for the menus */
  if (!app.renderer.isStandIn) app.figures = safe(() => figureM.createFigures(app.renderer.gl), 'createFigures') || null; const faces = new Map();
  /** a canvas with that friend standing in it */
  app.portrait = (id, px = 200) => { const k = id + px; let c = faces.get(k); if (!c && app.figures) { c = safe(() => app.figures.portrait(id, px), 'portrait') || null; if (app.stage) draw(0); if (c) faces.set(k, c); } if (!c) return null; const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d; };

  /* ---- a run */
  let musicOf = '', shown = false, gen = 0; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); }, pick = (not) => { const l = catalog.ANIMAL_IDS.filter((f) => f !== not); return l[(Math.random() * l.length) | 0]; };
  /** start({ mode: 'one' | 'two' | 'cpu', pace, oneShoe, friends: [id, id], seed }) */
  app.start = async (o = {}) => {
    if (!gameM) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const L = save.last, mode = MODES.includes(o.mode) ? o.mode : L.mode, pace = catalog.PACES[o.pace] ? o.pace : L.pace, oneShoe = o.oneShoe == null ? L.oneShoe : !!o.oneShoe, F = o.friends || NONE, has = (id) => catalog.ANIMAL_IDS.includes(id), me = has(F[0]) ? F[0] : L.friend, other = has(F[1]) && F[1] !== me ? F[1] : mode === 'two' && L.friend2 !== me ? L.friend2 : pick(me), seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0), upright = app.view.upright, mine = ++gen, friends = mode === 'one' ? [me] : [me, other];
    catalog.place(upright);
    if (app.figures) { try { const s = []; for (let p = 0; p < friends.length; p++) { let told = false; s.push(await app.art.friend(app.figures, friends[p], (f) => { if (!told) { told = true; ui('show', 'loading'); } progress((p + f) / friends.length, catalog.ANIMALS[friends[p]].name + ' gets dressed'); })); } if (mine !== gen) return null; s.forEach((q, p) => app.renderer.setFriend(p, q)); app.sheets = s; } catch (err) { console.error(`${TAG} the friends were not photographed`, err); } }
    let run; try { run = gameM.createRun({ mode, pace, oneShoe, upright, seed, only: catalog.SPECIALS.includes(params.get('food')) ? params.get('food') : '', who: ['beetle', 'robot', 'none'].includes(params.get('who')) ? params.get('who') : '', mop: params.has('mop') ? Math.max(0, +params.get('mop') || 0) : -1 }); } catch (err) { console.error(`${TAG} the run did not start`, err); fatal('The door is stuck. Reload to try again.'); return null; }
    app.game = { mode, pace, oneShoe, friends, seed, key: pace + (oneShoe ? '1' : ''), best: save.best[pace + (oneShoe ? '1' : '')] || 0 }; app.run = run; app.bots = params.has('auto') ? run.friends.filter((f) => mode !== 'cpu' || !f.p).map((f) => gameM.createBot({ run, p: f.p, level: ['random', 'dodge'].includes(params.get('auto')) ? params.get('auto') : 'good', seed: seed + f.p })) : NONE;
    const fr = app.renderer.frames; app.stage = (stageM && fr && safe(() => stageM.createStage({ run, half: (n) => (fr[n] ? fr[n].half : 20) }), 'createStage')) || STILL; app.stage.words = app.renderer.words && app.renderer.words.at; if (app.sheets) app.stage.sheets = app.sheets; app.stage.friends = friends; app.stage.names = friends.map((id) => catalog.ANIMALS[id].name); app.paused = false; shown = false;
    Object.assign(L, { mode, pace, oneShoe, friend: me }); if (mode === 'two') L.friend2 = other; save.played++; app.saveNow(); safe(() => app.renderer.setLevel(run), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); safe(() => app.stage.step(0), 'stage.step'); draw(); go(); return run;
  };
  app.again = () => (app.game ? app.start({ ...app.game, seed: 0 }) : null);
  app.menu = (screen = 'title') => { gen++; app.run = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.run || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && app.run.state.phase === 'over') return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(); if (!on) go(); };
  function runOver(run) {
    const g = app.game, S = run.state, f = run.friends[0]; app.screen = 'result'; const best = save.best[g.key] || 0, record = g.mode === 'one' && f.score > best; if (record) { save.best[g.key] = f.score; app.saveNow(); }
    app.result = { ...g, score: f.score, best: Math.max(best, f.score), record: record && best > 0, first: record && !best, cause: S.end.cause, loser: S.end.p, winner: S.winner, wins: S.wins.slice(), waves: S.waves, time: S.clock, stats: { ...f.stats } }; safe(() => app.stage.settle(), 'stage.settle'); draw(); ui('show', 'result', app.result); music('result', g.mode === 'one' ? (record ? 'won' : 'lost') : g.mode === 'two' || S.winner === 0 ? 'won' : 'lost');
  }
  const DROPS = Object.keys(catalog.FOODS);
  /** ?debug: true = used */
  app.tryKey = (c) => { const r = app.run; if (!DEBUG || !r) return false; const n = c.startsWith('Digit') ? +c[5] : -1, f = r.friends[0]; if (n >= 1 && n <= 7) r.debug.drop(DROPS[n - 1], f.x + Math.cos(f.a) * 60, f.y + Math.sin(f.a) * 60); else if (n === 8) r.debug.beetle(); else if (n === 9) r.debug.robot(); else if (n === 0) r.debug.mop(); else if (c === 'KeyL') r.debug.shoe(0); else if (c === 'KeyC') { const m = app.renderer.muck; if (m) { m.show = !m.show; app.stage.feet = m.show; } } else return false; return true; };

  /* ---- one tick, and one picture */
  const evs = [];
  function logic(dt) {
    const r = app.run, s = app.stage; if (!r || !s || app.paused) return; ui('tick', dt); for (const b of app.bots) if (r.state.phase === 'play') b.step(dt); safe(() => r.step(dt), 'run.step'); safe(() => s.step(dt), 'stage.step'); evs.length = 0; for (const e of r.events) evs.push(e); for (const e of s.events) evs.push(e);
    safe(() => app.audio.handle(evs, r, s), 'audio.handle'); ui('handle', evs, r); if (r.state.phase === 'over' && !shown) { shown = true; runOver(r); }
  }
  let drawMs = 0;
  function draw() {
    const t0 = now(), s = app.stage; if (!s) return; if (app.renderer.isStandIn) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, 1600, 1600); octx.setTransform(1600 / VIEW.w, 0, 0, 1600 / VIEW.h, 0, 0); safe(() => app.renderer.draw(s, octx, app.run), 'debug draw'); } else safe(() => app.renderer.draw(s), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1;
  }
  app.draw = draw;

  /* The loop. Alive only while there is something moving to show: a match that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.run && !app.paused && !document.hidden && app.screen === 'play';
  function go() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!moving()) { alive = false; return; } requestAnimationFrame(beat); if (!last) { last = lastDrawn = due = t; return; }
    if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a 120 Hz screen: every other call does nothing at all; 90 Hz: two of three are drawn
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); lastDrawn = t; app.time += dt; logic(dt); draw();
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  items ${app.stage ? app.stage.itemN : 0}  gl ${glCanvas.width}x${glCanvas.height}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); return app.run ? app.run.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, c = 0, worst = 0; const gl = app.renderer.gl, px = new Uint8Array(4); for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(); const t2 = now(); if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t3 = now(); a += t1 - t0; b += t2 - t1; c += t3 - t2; worst = Math.max(worst, t3 - t0); } return { frames: n, simMs: +(a / n).toFixed(3), drawJsMs: +(b / n).toFixed(3), gpuWaitMs: +(c / n).toFixed(3), worstMs: +worst.toFixed(1), items: app.stage ? app.stage.itemN : 0, gl: `${glCanvas.width}x${glCanvas.height}` }; };

  const onKey = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (ui('key', e) === true) e.preventDefault(); }; window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === glCanvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else go(); });

  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto')) await app.start({ mode: params.get('mode') || 'one', pace: params.get('pace') || undefined, oneShoe: params.has('shoe') || undefined, friends: (params.get('f') || '').split(','), seed: params.get('seed') | 0 }); else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('The game could not start. ' + (err && err.message ? err.message : '')); });
