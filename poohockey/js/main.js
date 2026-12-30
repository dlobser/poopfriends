// Cake Hockey: boot, the save, the app object and the frame loop (CONTRACT.md). The shell is poodrain/js/main.js cut down to this game.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second
//   ?start         straight into a match     &mode=one|two  &cpu=1..3  &table=messy|clean  &goals=5|7|11  &seed=<n>  &f=rabbit,cow
//   ?auto[=1..3]   the computer has both plungers
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)      ?debug  a stats line
//
// HEAT: the loop only runs while a match is on screen and not paused, draws at most 60 times a second (beat()), and not at all on a hidden page. Menus are
// still pictures; the canvas never holds more pixels than the screen shows or the quality allows.
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, LAY = catalog.LAY, T = catalog.TABLE, STEP = 1 / 60, SAVE_KEY = 'poohockey.save', TAG = '[poohockey]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 1, vol: { music: 0.7, fx: 0.8 }, quality: 1, seen: {}, last: { mode: 'one', cpu: 1, table: 'messy', goals: 7, friend: 'rabbit', friend2: 'penguin' }, played: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s;
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (v.seen && typeof v.seen === 'object') s.seen = v.seen; if (isFinite(v.played)) s.played = v.played | 0;
    const l = v.last, L = s.last; if (l && typeof l === 'object') { if (l.mode === 'two') L.mode = 'two'; if (isFinite(l.cpu)) L.cpu = clamp(l.cpu | 0, 1, 3); if (catalog.TABLES[l.table]) L.table = l.table; if (catalog.GOALS.includes(l.goals)) L.goals = l.goals; if (catalog.ANIMALS[l.friend]) L.friend = l.friend; if (catalog.ANIMALS[l.friend2]) L.friend2 = l.friend2; }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
/** Outlines on the 2D canvas, straight from the match: `?render=debug`, and what you get if the renderer fails. */
function createDebugRenderer() {
  return {
    isStandIn: true, stats: {}, setLevel() {}, setQuality() {}, resize() {},
    draw(stage, g, m) {
      g.fillStyle = '#2b2440'; g.fillRect(0, 0, VIEW.w, VIEW.h); if (!m) return; const z = LAY.z, X = catalog.sheetX, Y = catalog.sheetY; g.lineWidth = 4;
      const box = (x0, y0, x1, y1, c) => { const a = X(x0, y0), b = Y(x0, y0), u = X(x1, y1), v = Y(x1, y1); g.strokeStyle = c; g.strokeRect(Math.min(a, u), Math.min(b, v), Math.abs(u - a), Math.abs(v - b)); }, dot = (x, y, r, c, fill) => { g.beginPath(); g.arc(X(x, y), Y(x, y), r * z, 0, 7); if (fill) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.stroke(); } };
      box(-T.L, -T.W, T.L, T.W, '#fff'); box(0, -T.W, 0, T.W, '#889'); for (const s of [-1, 1]) box(s * T.L, -T.mouth, s * (T.L + 60), T.mouth, '#fc3'); if (m.puddle) dot(m.puddle.x, m.puddle.y, m.puddle.r, '#6cf'); if (m.warn) dot(m.warn.x, m.warn.y, 60, '#fff');
      for (const c of m.cakes) dot(c.x, c.y, c.r, c.twin ? '#c9f' : '#fe8', true); m.pushers.forEach((q, p) => dot(q.x, q.y, catalog.TUNE.R, p ? '#2aa' : '#f27', true));
      g.fillStyle = '#fff'; g.font = '700 40px system-ui'; g.fillText(m.state.score.join(' : ') + '  ' + m.state.phase + ' ' + (m.state.count || ''), 20, 50);
    },
  };
}
const STILL = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false }, step() {}, resize() { catalog.place(); }, skip() {}, settle() {} };

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil'), save = readSave(); let octx = null;
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, match: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, result: null, mods: {}, screen: 'loading', paused: false, time: 0, view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false } };
  window.app = app; app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  // at most `quality` pixels to a sheet unit, and never more than the screen can show
  const setGLSize = () => {
    const v = app.view, k = Math.min([0.6, 0.85, 1.2][save.quality] || 0.85, (v.scale || 1) * Math.min(2, window.devicePixelRatio || 1)), pw = Math.max(2, Math.round(VIEW.w * k)), ph = Math.max(2, Math.round(VIEW.h * k)); if (glCanvas.width === pw && glCanvas.height === ph) return false; glCanvas.width = pw; glCanvas.height = ph; return true;
  };
  function layout() {      // the sheet takes the window's shape: at least 1600 x 900 lying down, 900 wide and as tall as the window when it stands upright
    const v = app.view, e = getComputedStyle($('safe')), ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0), W = Math.max(1, innerWidth - ins[1] - ins[3]), H = Math.max(1, innerHeight - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : clamp(Math.round(900 * W / H), 1600, 2120), vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : clamp(Math.round(1600 * H / W), 900, 1400), changed = VIEW.w !== vw || VIEW.h !== vh; VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright); catalog.place();
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s); v.left = Math.floor(ins[3] + (W - w) / 2); v.top = Math.floor(ins[0] + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const sized = setGLSize(); if ((changed || sized) && app.renderer) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage) safe(() => { app.stage.resize(); app.stage.step(0); }, 'stage.resize'); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); if (app.stage) draw(0);
  }
  window.addEventListener('resize', layout); layout(); app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  const veilLine = $('veilline'), veilBar = $('veilbar'), progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const [gameM, stageM, artM, renderM, audioM, uiM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui'].map(load)); Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });
  if (uiM) app.ui = safe(() => uiM.createUI(app), 'createUI') || null; const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined); ui('show', 'loading'); progress(0.02, 'Rolling out the clay');
  if (params.get('render') !== 'debug' && artM && renderM) { try { app.art = await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.88 * f, l), upright: app.view.upright, cache: !params.has('nocache') }); app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality }); app.renderer.onReady = () => { if (app.stage) draw(0); }; } catch (err) { console.error(`${TAG} the picture did not start`, err); } }
  if (!app.renderer) app.renderer = createDebugRenderer(); if (app.renderer.isStandIn) { overlay.hidden = false; overlay.width = 1600; overlay.height = 1600; octx = overlay.getContext('2d'); }

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, isStandIn: true }; app.audio = (!params.has('mute') && audioM && safe(() => audioM.createAudio(), 'createAudio')) || noAudio; for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); if (setGLSize()) safe(() => app.renderer.resize(), 'renderer.resize'); app.saveNow(); if (app.stage) draw(0); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock'); for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  /* ---- a match */
  let musicOf = '', shown = false; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); }, pick = (not) => { const l = catalog.ANIMAL_IDS.filter((f) => f !== not); return l[(Math.random() * l.length) | 0]; };
  /** start({ mode: 'one' | 'two', friends: [id, id], cpu: 1..3, table, goals, seed }) */
  app.start = async (o = {}) => {
    if (!gameM) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const L = save.last, mode = o.mode === 'two' || o.mode === 'one' ? o.mode : L.mode, table = catalog.TABLES[o.table] ? o.table : L.table, goals = catalog.GOALS.includes(+o.goals) ? +o.goals : L.goals, F = o.friends || NONE, me = catalog.ANIMALS[F[0]] ? F[0] : L.friend, other = catalog.ANIMALS[F[1]] && F[1] !== me ? F[1] : mode === 'two' && L.friend2 !== me ? L.friend2 : pick(me), cpu = mode === 'one' ? clamp(o.cpu == null ? L.cpu : o.cpu | 0, 1, 3) : 0, seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0);
    const auto = params.has('auto') ? clamp(params.get('auto') | 0 || 2, 1, 3) : 0, players = [{ friend: me, name: catalog.ANIMALS[me].name, cpu: auto }, { friend: other, name: catalog.ANIMALS[other].name, cpu: cpu || auto }];
    let match; try { match = gameM.createMatch({ players, table, goals, seed }); } catch (err) { console.error(`${TAG} the match did not start`, err); fatal('The table would not open. Reload to try again.'); return null; }
    app.game = { mode, players, friends: [me, other], cpu, table, goals, seed }; app.match = match; app.stage = (stageM && safe(() => stageM.createStage({ match, view: app.view }), 'createStage')) || STILL; app.stage.words = app.renderer.words && app.renderer.words.at; app.paused = false; shown = false;
    Object.assign(L, { mode, table, goals, friend: me }); if (mode === 'two') L.friend2 = other; else L.cpu = cpu; save.played++; app.saveNow(); safe(() => app.renderer.setLevel(match), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); safe(() => app.stage.step(0), 'stage.step'); draw(0); run(); return match;
  };
  app.again = () => (app.game ? app.start({ ...app.game, seed: 0 }) : null);
  app.menu = (screen = 'title') => { app.match = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.match || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && app.match.state.phase === 'over') return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(0); if (!on) run(); };
  const playing = () => app.match && !app.paused && app.screen === 'play';
  /** a plunger goes to a place on the SHEET */
  app.aim = (p, sx, sy) => { if (playing()) app.match.aim(p, catalog.tableX(sx, sy), catalog.tableY(sx, sy)); };
  /** a stick or keys: a direction on the SCREEN */
  app.push = (p, dx, dy) => { if (playing()) { if (LAY.upright) app.match.push(p, -dy, dx); else app.match.push(p, dx, dy); } };
  app.skip = () => { if (app.stage && app.stage.state.busy) safe(() => app.stage.skip(), 'stage.skip'); };
  function matchOver(m) { const g = app.game, S = m.state; app.screen = 'result'; app.result = { ...g, score: S.score.slice(), winner: S.winner, won: S.winner === 0, rally: S.bestRally, fastest: { ...S.fastest }, time: S.time }; ui('show', 'result', app.result); safe(() => app.stage.settle(), 'stage.settle'); draw(); music('result', S.winner === 0 || g.mode === 'two' ? 'won' : 'lost'); }

  /* ---- one tick, and one picture */
  const evs = [];
  function logic(dt) {
    const m = app.match, s = app.stage; if (!m || !s || app.paused) return; ui('tick', dt); safe(() => m.step(dt), 'match.step'); safe(() => s.step(dt), 'stage.step'); evs.length = 0; for (const e of m.events) evs.push(e); for (const e of s.events) evs.push(e);
    safe(() => app.audio.handle(evs, m, s), 'audio.handle'); ui('handle', evs, m); if (m.state.phase === 'over' && !s.state.busy && m.state.t > 0.1 && !shown) { shown = true; matchOver(m); }
  }
  let drawMs = 0;
  function draw() {
    const t0 = now(), s = app.stage; if (!s) return; if (app.renderer.isStandIn) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, 1600, 1600); octx.setTransform(1600 / VIEW.w, 0, 0, 1600 / VIEW.h, 0, 0); safe(() => app.renderer.draw(s, octx, app.match), 'debug draw'); } else safe(() => app.renderer.draw(s), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1;
  }

  /* The loop. Alive only while there is something moving to show: a match that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.match && !app.paused && !document.hidden && app.screen === 'play';
  function run() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!moving()) { alive = false; return; } requestAnimationFrame(beat); if (!last) { last = lastDrawn = due = t; return; }
    if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a 120 Hz screen: every other call does nothing at all; 90 Hz: two of three are drawn
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); lastDrawn = t; app.time += dt; logic(dt); draw();
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  items ${app.stage ? app.stage.itemN : 0}  gl ${glCanvas.width}x${glCanvas.height}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); return app.match ? app.match.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, c = 0, worst = 0; const gl = app.renderer.gl, px = new Uint8Array(4); for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(); const t2 = now(); if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t3 = now(); a += t1 - t0; b += t2 - t1; c += t3 - t2; worst = Math.max(worst, t3 - t0); } return { frames: n, simMs: +(a / n).toFixed(3), drawJsMs: +(b / n).toFixed(3), gpuWaitMs: +(c / n).toFixed(3), worstMs: +worst.toFixed(1), items: app.stage ? app.stage.itemN : 0, gl: `${glCanvas.width}x${glCanvas.height}` }; };

  const onKey = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (ui('key', e) === true) e.preventDefault(); }; window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === glCanvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { if (app.stage && app.stage.state.busy) app.skip(); else app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else run(); });

  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto')) await app.start({ mode: params.get('mode') || 'one', friends: (params.get('f') || '').split(','), cpu: params.has('cpu') ? params.get('cpu') | 0 : undefined, table: params.get('table'), goals: params.get('goals'), seed: params.get('seed') | 0 }); else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('Cake Hockey could not start. ' + (err && err.message ? err.message : '')); });
