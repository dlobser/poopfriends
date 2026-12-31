// Poople: boot, the save, the app object and the frame loop (CONTRACT.md). The shell is Bowl Patrol's.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second
//   ?start         straight into a game     &players=4 (you and computers)  &humans=2  &length=short|regular|long  &left=0  &seed=<n>  &f=rabbit,cow
//   ?auto          computers in every seat     ?training  the training game     &coach=1  the coach in any game
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  no renderer (the game goes on, unseen)  ?debug  a stats line
//
// HEAT: the loop only runs while a game is on screen and not paused, and draws at most 60 times a second (beat()); while everybody waits for a press and only
// the stack sways, 24 times; after 20 seconds of that not at all, until something is pressed. Menus are still pictures.
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, LAY = catalog.LAY, STEP = 1 / 60, SAVE_KEY = 'poople.save', TAG = '[poople]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };
const STILL = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], busy: false, calm: true, show: { rev: 1, bank: [], stack: 0, floor: 0 }, push() {}, finish() {}, step() {}, resize() { catalog.place(); }, settle() {}, release() { return false; }, hush() {} };

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 1, vol: { music: 0.7, fx: 0.8 }, quality: 1, left: true, coach: false, seen: {}, length: 'regular', seats: [{ f: 'rabbit', who: 'me' }, { f: 'penguin', who: 'steady' }], played: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s;
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (v.seen && typeof v.seen === 'object') s.seen = v.seen; if (isFinite(v.played)) s.played = v.played | 0; for (const k of ['left', 'coach']) if (typeof v[k] === 'boolean') s[k] = v[k]; if (catalog.LENGTHS[v.length]) s.length = v.length;
    if (Array.isArray(v.seats)) { const seen = new Set(), l = v.seats.filter((q) => q && catalog.ANIMAL_IDS.includes(q.f) && (q.who === 'me' || catalog.TEMPERS[q.who]) && !seen.has(q.f) && seen.add(q.f)).slice(0, catalog.MOST).map((q) => ({ f: q.f, who: q.who })); if (l.length > 1) s.seats = l; }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/** what you get if the renderer fails: the HUD alone still tells the whole game */
const createDebugRenderer = () => ({ isStandIn: true, stats: {}, setLevel() {}, setFriends() {}, resize() {}, draw(stage, g) { g.fillStyle = '#2f8d92'; g.fillRect(0, 0, VIEW.w, VIEW.h); } });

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
    const upright = H > W * 1.15, vw = upright ? 900 : clamp(Math.round(900 * W / H), 1600, 2120), vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : clamp(Math.round(1600 * H / W), 900, 1400), changed = VIEW.w !== vw || VIEW.h !== vh; VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright); catalog.place(upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s); v.left = Math.floor(ins[3] + (W - w) / 2); v.top = Math.floor(ins[0] + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const sized = setGLSize(); if ((changed || sized) && app.renderer) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage) safe(() => { app.stage.resize(); app.stage.step(0); }, 'stage.resize'); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); if (app.stage) draw(0);
  }
  window.addEventListener('resize', layout); layout(); app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  const veilLine = $('veilline'), veilBar = $('veilbar'), progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const [gameM, stageM, artM, renderM, audioM, uiM, figureM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui', 'figure'].map(load)); Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });
  if (uiM) app.ui = safe(() => uiM.createUI(app), 'createUI') || null; const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined); ui('show', 'loading'); progress(0.02, 'Warming the seat');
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

  /* ---- a game */
  let musicOf = '', shown = false, gen = 0; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  /** start({ seats: [{ f: friend, who: 'me' | 'careful' | 'steady' | 'greedy' }], length, left, seed, coach, training }) */
  app.start = async (o = {}) => {
    if (!gameM) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const seats = (o.seats || save.seats).slice(0, catalog.MOST), length = catalog.LENGTHS[o.length] ? o.length : save.length, left = o.left == null ? save.left : !!o.left, seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0), upright = app.view.upright, training = !!o.training, coached = training ? o.coach !== false : o.coach == null ? save.coach : !!o.coach, mine = ++gen, target = catalog.targetFor(length, seats.length); catalog.LAY.coach = coached; catalog.place(upright);
    if (app.figures) { try { const s = []; let told = false; for (let p = 0; p < seats.length; p++) s.push(await app.art.friend(app.figures, seats[p].f, (f) => { if (!told) { told = true; ui('show', 'loading'); } progress((p + f) / seats.length, catalog.ANIMALS[seats[p].f].name + ' gets dressed'); })); if (mine !== gen) return null; app.renderer.setFriends(s); app.sheets = s; } catch (err) { console.error(`${TAG} the friends were not photographed`, err); } }
    let run; try { run = gameM.createMatch({ players: seats.length, target, leftovers: left, seed, first: training ? 0 : -1 }); } catch (err) { console.error(`${TAG} the game did not start`, err); fatal('The dice are stuck. Reload to try again.'); return null; }
    app.run = run; app.game = { seats, length, left, target, seed, training, coach: coached, friends: seats.map((q) => q.f) }; app.bots = seats.map((q, i) => (q.who === 'me' && !params.has('auto') ? null : gameM.createBot(q.who === 'me' ? 'steady' : q.who, seed * 7 + i)));
    const fr = app.renderer.frames; app.stage = (stageM && safe(() => stageM.createStage({ run, half: (n) => (fr && fr[n] ? fr[n].half : 20) }), 'createStage')) || STILL; app.stage.words = app.renderer.words && app.renderer.words.at; if (app.sheets) app.stage.sheets = app.sheets; app.stage.friends = app.game.friends; app.paused = false; shown = false; think = -1; idle = 0;
    if (!training) { save.seats = seats.map((q) => ({ ...q })); save.length = length; } save.played++; hire(); app.saveNow(); safe(() => app.renderer.setLevel(run), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); app.stage.push(app.coach ? app.coach.first(run.first, run) : run.first); safe(() => app.stage.step(0), 'stage.step'); draw(); go(); return run;
  };
  app.again = () => (app.game ? app.start({ ...app.game, left: app.game.training ? true : null, seed: 0 }) : null);
  /** Training: at once, you against the careful one, short, with the coach */
  app.train = (o = {}) => { const f = save.seats[0].f, T = catalog.TRAINING, them = [save.seats[1].f, ...catalog.ANIMAL_IDS].find((q) => q !== f && q !== catalog.COACHES[0]); return app.start({ seats: [{ f, who: 'me' }, { f: them, who: T.who }], length: T.length, left: true, training: true, coach: true, ...o }); };
  /* ---- the coach (js/game/coach.js): he only talks; what he says goes between what the match says */
  function hire() {
    const g = app.game; if (!g.coach || !gameM.createCoach) { app.coach = null; return; } const f = catalog.COACHES.find((q) => !g.friends.includes(q)), name = (q) => catalog.ANIMALS[q].name; g.coachFriend = f;
    app.coach = gameM.createCoach({ names: g.friends.map(name), bots: app.bots.map(Boolean), training: g.training, seen: save.seen, target: g.target, me: name(f) });
  }
  /** on or off, in the middle of a game too. A normal game's switch is remembered; in Training it is only for this one */
  app.setCoach = (on) => {
    const g = app.game, playing = app.run && app.run.phase !== 'over' && (app.screen === 'play' || app.screen === 'pause'); if (!playing || !g.training) { save.coach = !!on; app.saveNow(); } if (!playing || g.coach === !!on) return;
    g.coach = !!on; hire(); if (!on) app.stage.hush(); else if (!app.bots[app.run.cur]) app.stage.push([{ type: 'say', card: app.coach.still(app.run) }]); catalog.LAY.coach = !!on; layout(); safe(() => app.renderer.resize(), 'renderer.resize'); draw();
  };
  app.menu = (screen = 'title') => { gen++; app.run = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.run || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && app.run.phase === 'over' && !app.stage.busy) return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(); if (!on) go(); };
  function runOver(run) {
    const g = app.game, order = run.bank.map((b, p) => ({ p, f: g.seats[p].f, who: g.seats[p].who, points: b, ...run.stats[p] })).sort((a, b) => (b.p === run.winner) - (a.p === run.winner) || b.points - a.points); app.screen = 'result';
    app.result = { ...g, order, winner: run.winner, turns: run.turn, rolloff: !!run.tie }; safe(() => app.stage.settle(), 'stage.settle'); draw(); ui('show', 'result', app.result); music('result', g.seats[run.winner].who === 'me' || !g.seats.some((q) => q.who === 'me') ? 'won' : 'lost');
  }
  /** Whoever's turn it is presses: 'go' (roll, or yes to a gamble) or 'keep' (keep, or the sure thing). true: something happened. The computer comes through do() below. */
  app.mine = () => !!app.run && !app.bots[app.run.cur];
  app.press = (what) => { idle = 0; go(); const r = app.run, s = app.stage; if (!r || app.paused || app.screen !== 'play') return false; if (s.release()) { ui('handle'); return true; } if (s.busy || app.bots[r.cur]) return false; return act(what === 'go' ? (r.phase === 'offer' ? 'yes' : 'roll') : r.phase === 'offer' ? 'no' : 'keep'); };
  function act(how) { const r = app.run, s = app.stage, c = app.coach, advice = c && c.before(r), e = r[how](); if (!e.length) { ui('refused', how, r); return false; } s.push(c ? c.weave(e, r, how, advice) : e); if (c) app.saveNow(); evs.length = 0; ui('handle', e, r); return true; }
  let think = -1, idle = 0;
  /* ---- one tick, and one picture */
  const evs = [];
  function logic(dt) {
    const r = app.run, s = app.stage; if (!r || !s || app.paused) return; const bot = app.bots[r.cur]; s.rate = bot && !app.bots.every(Boolean) ? 1.2 : 1; safe(() => s.step(dt), 'stage.step'); evs.length = 0; for (const e of s.events) evs.push(e); safe(() => app.audio.handle(evs, r, s), 'audio.handle'); ui('tick', dt);
    if (s.holding) { think = -1; idle += dt; return; } if (r.phase === 'over') { if (!shown && !s.busy) { shown = true; runOver(r); } return; }
    if (s.busy) { think = -1; idle = 0; return; } idle += dt; if (!bot) return; if (think < 0) { think = r.phase === 'offer' ? 1.7 : r.phase === 'start' || r.phase === 'rolloff' ? 0.35 : 0.55 + Math.min(0.8, r.stack / 40); idle = 0; } think -= dt; if (think <= 0) { think = -1; act(bot.decide(r)); }
  }
  let drawMs = 0;
  function draw() {
    const t0 = now(), s = app.stage; if (!s) return; if (app.renderer.isStandIn) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, 1600, 1600); octx.setTransform(1600 / VIEW.w, 0, 0, 1600 / VIEW.h, 0, 0); safe(() => app.renderer.draw(s, octx), 'debug draw'); } else safe(() => app.renderer.draw(s), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1;
  }
  app.draw = draw;

  /* The loop. Alive only while there is something moving to show: a match that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.run && !app.paused && !document.hidden && app.screen === 'play';
  function go() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!moving()) { alive = false; return; } if (!last) { last = lastDrawn = due = t; requestAnimationFrame(beat); return; }
    const calm = app.stage.calm; if (calm && idle > catalog.TIME.rest) { alive = false; return; }      // nobody there: stand still. go() wakes it
    requestAnimationFrame(beat);
    if (calm && t - lastDrawn < 1000 / catalog.TIME.calm - 3) return; if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a 120 Hz screen: every other call does nothing at all; 90 Hz: two of three are drawn
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : due + FRAME_MS; lastDrawn = t; app.time += dt; logic(dt); draw();
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  items ${app.stage ? app.stage.itemN : 0}  gl ${glCanvas.width}x${glCanvas.height}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); return app.run ? app.run.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, c = 0, worst = 0; const gl = app.renderer.gl, px = new Uint8Array(4); for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(); const t2 = now(); if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t3 = now(); a += t1 - t0; b += t2 - t1; c += t3 - t2; worst = Math.max(worst, t3 - t0); } return { frames: n, simMs: +(a / n).toFixed(3), drawJsMs: +(b / n).toFixed(3), gpuWaitMs: +(c / n).toFixed(3), worstMs: +worst.toFixed(1), items: app.stage ? app.stage.itemN : 0, gl: `${glCanvas.width}x${glCanvas.height}` }; };

  const onKey = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (ui('key', e) === true) e.preventDefault(); }; window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === glCanvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else go(); });

  // looking about with the mouse is not a press, but somebody is there
  for (const t of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(t, () => { if (idle > 2) { idle = 0; go(); } }, { passive: true }); app.stir = () => { idle = 0; go(); }; app.idleFor = (s) => { idle += s; };

  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto') || params.has('training')) {
    const f = (params.get('f') || '').split(',').filter((q) => catalog.ANIMAL_IDS.includes(q)), ids = [...new Set([...f, ...catalog.ANIMAL_IDS])], k = clamp(params.get('players') | 0 || 2, 2, catalog.MOST), me = clamp(params.get('humans') | 0 || 1, 1, k);
    if (params.has('training')) await app.train({ seed: params.get('seed') | 0 }); else await app.start({ coach: params.has('coach') ? params.get('coach') !== '0' : undefined, seats: Array.from({ length: k }, (_, i) => ({ f: ids[i], who: i < me ? 'me' : catalog.TEMPER_IDS[(i + 0) % 3] })), length: params.get('length') || undefined, left: params.has('left') ? params.get('left') !== '0' : undefined, seed: params.get('seed') | 0 });
  } else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('The game could not start. ' + (err && err.message ? err.message : '')); });
