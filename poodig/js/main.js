// Poop Dig: boot, the save, the app object and the frame loop (CONTRACT.md).
//   ?manual        no animation loop: app.step(n) advances n pictures (sixtieths of a second), each of them one step of the game, or none while the picture holds still at a hit
//   ?start         straight into a game    &players=1|2  &seed=<n>  &cake=<n>  &f=rabbit,penguin
//   ?auto          the same with a computer in every hero   &drop=<0..1> how fond it is of sweets
//   ?nohold        never stand still at a hit      ?slow=<n>  the game n times slower than life
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?debug         a stats line, and keys: 7 a full gut, 8 the next cake, 9 a spare life
//
// The game (js/game) always goes in steps of 1/60 s; the picture is drawn between the last two of them (alpha). stage.hold (seconds) stops the game, not the picture.
// HEAT: the loop only runs while a game is on screen and not paused, draws at most 60 times a second (beat()), and not at all on a hidden page.
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, LAY = catalog.LAY, STEP = 1 / 60, SAVE_KEY = 'poodig.save', TAG = '[poodig]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };
const ANIMALS = catalog.ANIMAL_IDS, NOHOLD = params.has('nohold'), SLOW = Math.max(0.05, +params.get('slow') || 1);

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 1, vol: { music: 0.7, fx: 0.8 }, quality: 1, shake: 1, keys: true, seen: {}, last: { players: 1, friends: ['rabbit', 'penguin'] }, played: 0, best: 0, bestCake: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s;
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (isFinite(v.shake)) s.shake = clamp(+v.shake, 0, 1); if (v.keys === false) s.keys = false; if (v.seen && typeof v.seen === 'object') s.seen = v.seen; for (const k of ['played', 'best', 'bestCake']) if (isFinite(v[k])) s[k] = v[k] | 0;
    const l = v.last, L = s.last; if (l && typeof l === 'object') { if (l.players === 2) L.players = 2; if (Array.isArray(l.friends) && l.friends.length === 2 && l.friends[0] !== l.friends[1] && l.friends.every((f) => ANIMALS.includes(f))) L.friends = l.friends.slice(); }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), canvas = $('view'), veil = $('veil'), save = readSave();
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, world: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, result: null, mods: {}, screen: 'loading', paused: false, time: 0, view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false } };
  window.app = app; app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  // at most `quality` pixels to a sheet unit, and never more than the screen can show
  const setGLSize = () => {
    const v = app.view, k = Math.min([0.6, 0.85, 1.2][save.quality] || 0.85, (v.scale || 1) * Math.min(2, window.devicePixelRatio || 1)), pw = Math.max(2, Math.round(VIEW.w * k)), ph = Math.max(2, Math.round(VIEW.h * k)); if (canvas.width === pw && canvas.height === ph) return false; canvas.width = pw; canvas.height = ph; return true;
  };
  function layout() {      // the sheet takes the window's shape: at least 1600 x 900 lying down, 900 wide and as tall as the window when it stands upright
    const v = app.view, e = getComputedStyle($('safe')), ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0), W = Math.max(1, innerWidth - ins[1] - ins[3]), H = Math.max(1, innerHeight - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : clamp(Math.round(900 * W / H), 1600, 2120), vh = upright ? clamp(Math.round(900 * H / W), 1035, 2050) : clamp(Math.round(1600 * H / W), 900, 1400), changed = VIEW.w !== vw || VIEW.h !== vh; VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright); catalog.place(upright, app.game ? app.game.players : 1);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s); v.left = Math.floor(ins[3] + (W - w) / 2); v.top = Math.floor(ins[0] + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const sized = setGLSize(); if ((changed || sized) && app.renderer) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage) safe(() => { app.stage.resize(); }, 'stage.resize'); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); if (app.stage) draw(0);
  }
  window.addEventListener('resize', layout); layout(); app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  const veilLine = $('veilline'), veilBar = $('veilbar'), progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const [gameM, stageM, artM, renderM, audioM, uiM, figureM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui', 'figure'].map(load)); Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });
  if (uiM) app.ui = safe(() => uiM.createUI(app), 'createUI') || null; const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined); ui('show', 'loading'); progress(0.02, catalog.WORDS.loading);
  if (!artM || !renderM) throw new Error('The picture did not load.'); app.art = await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.88 * f, l), upright: app.view.upright, cache: !params.has('nocache') }); app.renderer = renderM.createRenderer(canvas, { art: app.art }); app.renderer.onReady = () => { if (app.stage) draw(); };

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, isStandIn: true }; app.audio = (!params.has('mute') && audioM && safe(() => audioM.createAudio(), 'createAudio')) || noAudio; for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); if (setGLSize()) safe(() => app.renderer.resize(), 'renderer.resize'); app.saveNow(); if (app.stage) draw(0); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock'); for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  /* ---- portraits of the friends for the menus, from the living figures on a canvas of their own, made when first asked for */
  const faces = new Map(); let figures; const figure = () => { if (figures === undefined) { const gl = figureM && document.createElement('canvas').getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' }); figures = (gl && safe(() => figureM.createFigures(gl), 'createFigures')) || null; } return figures; };
  app.portrait = (id, px = 200) => { const k = id + px; let c = faces.get(k); if (!c && figure()) { c = safe(() => figures.portrait(id, px), 'portrait') || null; if (c) faces.set(k, c); } if (!c) return null; const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d; };

  /* ---- a game */
  let musicOf = '', shown = false, starting = 0, acc = 0, alpha = 1; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  /** start({ players: 1 | 2, friends: [id, id], seed, cake, auto }): anything left out is as it was last time. Two only where the whole field is on screen. */
  app.start = async (o = {}) => {
    if (!gameM || !stageM) { fatal('The game itself did not load. Reload to try again.'); return null; } const mine = ++starting, L = save.last, players = (o.players || L.players) === 2 && !app.view.upright ? 2 : 1, f = (o.friends || L.friends).slice(0, 2), friends = [ANIMALS.includes(f[0]) ? f[0] : 'rabbit']; friends.push(ANIMALS.includes(f[1]) && f[1] !== friends[0] ? f[1] : ANIMALS.find((a) => a !== friends[0]));
    const seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0), cake = Math.max(1, o.cake | 0), auto = o.auto ?? params.has('auto'); let w; try { w = gameM.createWorld({ players, friends, seed, cake }); } catch (err) { console.error(`${TAG} the game did not start`, err); fatal(catalog.WORDS.wet); return null; } if (mine !== starting) return null;
    app.world = w; app.bots = auto ? w.heroes.map((_, k) => gameM.createBot({ world: w, k, seed, drop: params.has('drop') ? +params.get('drop') : undefined })) : []; app.game = { players, friends, seed, cake, auto, people: auto ? [] : w.heroes.map((h) => h.k) }; catalog.place(app.view.upright, players); app.stage = stageM.createStage({ world: w, friends, art: app.art }); app.paused = false; shown = false; acc = 0; alpha = 1;
    if (!auto) { Object.assign(L, { players, friends }); save.played++; app.saveNow(); } safe(() => app.renderer.setWorld(w), 'renderer.setWorld'); app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); draw(); go(); return w;
  };
  app.again = () => (app.game ? app.start({ ...app.game, seed: 0 }) : null);
  app.menu = (screen = 'title') => { starting++; app.world = null; app.stage = null; app.game = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.world || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && app.world.phase === 'over') return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(); if (!on) go(); };
  function gameOver(w) {
    const top = Math.max(...w.heroes.map((h) => h.score)), first = !app.game.auto && top > save.best; app.result = { ...app.game, scores: w.heroes.map((h) => h.score), stats: w.heroes.map((h) => ({ ...h.stats })), n: w.n, cakes: w.stats.cakes, best: Math.max(save.best, top), newBest: first && top > 0, winner: w.heroes.length < 2 || w.heroes[0].score === w.heroes[1].score ? -1 : w.heroes[0].score > w.heroes[1].score ? 0 : 1 };
    if (!app.game.auto) { save.best = Math.max(save.best, top); save.bestCake = Math.max(save.bestCake, w.n); app.saveNow(); } app.screen = 'result'; safe(() => app.stage.settle(), 'stage.settle'); draw(); ui('show', 'result', app.result); music('result', first ? 'best' : 'over');
  }
  /** ?debug: true = used */
  app.tryKey = (c) => { const w = app.world; if (!DEBUG || !w) return false; const h = w.heroes[0]; if (c === 'Digit7') while (h.gut.length < catalog.GUT.holds) h.gut.push(catalog.tintOf(w.cake.flavour, 1 + (h.gut.length >> 3))); else if (c === 'Digit8') w.debug.clear(); else if (c === 'Digit9') h.lives++; else return false; return true; };

  /* ---- one picture's worth of game, and the picture */
  const evs = [];
  function logic(dt) {
    const w = app.world, s = app.stage; if (!w || !s || app.paused) return; evs.length = 0;
    if (s.hold > 0 && !NOHOLD) s.hold -= dt;
    else { s.hold = 0; acc = Math.min(acc + dt * SLOW, 0.12); while (acc >= w.dt - 1e-9) { acc -= w.dt; if (app.ui) safe(() => app.ui.write(w), 'ui.write'); for (const b of app.bots) b.step(); w.step(); for (const e of w.events) evs.push(e); } alpha = clamp(acc / w.dt, 0, 1); if (SLOW === 1 && MANUAL) alpha = 1; }
    safe(() => s.step(dt, evs, w), 'stage.step'); safe(() => app.audio.handle(evs, w, s), 'audio.handle'); ui('handle', evs, w); if (w.phase === 'over' && w.t > catalog.RULE.over && !shown) { shown = true; gameOver(w); }
  }
  let drawMs = 0; app.drawn = 0;
  function draw() { const s = app.stage; if (!s || !app.world) return; const t0 = now(); app.drawn++; safe(() => app.renderer.draw(s, app.world, alpha), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1; }
  app.draw = draw;

  /* The loop. Alive only while there is something moving to show: a game that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.world && !app.paused && !document.hidden && app.screen === 'play';
  function go() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!moving()) { alive = false; return; } requestAnimationFrame(beat); if (!last) { last = lastDrawn = due = t; return; }
    if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a 120 Hz screen: every other call does nothing at all; 90 Hz: two of three are drawn
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : due + FRAME_MS; lastDrawn = t; app.time += dt; logic(dt); draw();
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${app.world ? app.world.creatures.length : 0} creatures  ${canvas.width}x${canvas.height}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); return app.world ? app.world.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t0); } return { frames: n, gameMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstMs: +worst.toFixed(1), canvas: `${canvas.width}x${canvas.height}` }; };

  const onKey = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (ui('key', e) === true) e.preventDefault(); }; window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === canvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else go(); });

  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto')) await app.start({ players: params.get('players') === '2' ? 2 : 1, seed: params.get('seed') | 0, cake: params.get('cake') | 0, friends: params.has('f') ? params.get('f').split(',') : undefined });
  else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('The game could not start. ' + (err && err.message ? err.message : '')); });
