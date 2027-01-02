// Pooccer: boot, the save, the app object and the frame loop (CONTRACT.md).
//   ?manual        no animation loop: app.step(n) advances n pictures (sixtieths of a second), each of them two steps of the match, or none while the picture holds still at a hit
//   ?start         straight into a match    &size=1|2 (a side)  &players=0..4 (people, seated left, right, left, right; the rest are computers)  &level=easy|fair|good  &mins=<n, 0.5 is fine>  &seed=<n>  &arena=<id of core/arenas.js>|random  &scheme=point|wheel  &f=rabbit,cow,..
//   ?auto          the same with computers in every seat
//   ?nohold        never stand still at a hit      ?slow=<n>  the match n times slower than life (to look at hits)
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?debug         a stats line, and keys: 7 a pile into the ball, 8 a burp, 9 ten seconds left
//
// The match (js/game) always goes in steps of 1/120 s; the picture is drawn between the last two of them (alpha). stage.hold (seconds) stops the match, not the picture.
// HEAT: the loop only runs while a match is on screen and not paused, draws at most 60 times a second (beat()), and not at all on a hidden page.
import * as catalog from './core/catalog.js';
import { ARENAS, ARENA_IDS, anyArena } from './core/arenas.js';

const VIEW = catalog.VIEW, LAY = catalog.LAY, STEP = 1 / 60, SAVE_KEY = 'pooccer.save', TAG = '[pooccer]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };
const ANIMALS = catalog.ANIMAL_IDS, NOHOLD = params.has('nohold'), SLOW = Math.max(0.05, +params.get('slow') || 1);

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 2, vol: { music: 0.7, fx: 0.8 }, quality: 1, scheme: 'point', mins: 3, shake: 1, keys: true, seen: {}, last: { arena: 'random', size: 1, seats: ['person', 'cpu', 'cpu', 'cpu'], level: 'fair', friends: ['rabbit', 'penguin', 'cow', 'goose'] }, played: 0, won: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s;
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (v.scheme === 'wheel' && v.v >= 2) s.scheme = 'wheel'; if (catalog.RULE.mins.includes(v.mins)) s.mins = v.mins; if (isFinite(v.shake)) s.shake = clamp(+v.shake, 0, 1); if (v.keys === false) s.keys = false; if (v.seen && typeof v.seen === 'object') s.seen = v.seen; for (const k of ['played', 'won']) if (isFinite(v[k])) s[k] = v[k] | 0;
    const l = v.last, L = s.last; if (l && typeof l === 'object') { if (l.size === 2) L.size = 2; if (ARENAS[l.arena]) L.arena = l.arena; if (catalog.LEVELS[l.level]) L.level = l.level; if (Array.isArray(l.seats) && l.seats.length === 4) L.seats = l.seats.map((w) => (w === 'person' ? w : 'cpu')); if (Array.isArray(l.friends) && l.friends.length === 4 && new Set(l.friends).size === 4 && l.friends.every((f) => ANIMALS.includes(f))) L.friends = l.friends.slice(); }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), canvas = $('view'), veil = $('veil'), save = readSave();
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, match: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, result: null, mods: {}, screen: 'loading', paused: false, time: 0, view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false } };
  window.app = app; app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  // at most `quality` pixels to a sheet unit, and never more than the screen can show
  const setGLSize = () => {
    const v = app.view, k = Math.min([0.6, 0.85, 1.2][save.quality] || 0.85, (v.scale || 1) * Math.min(2, window.devicePixelRatio || 1)), pw = Math.max(2, Math.round(VIEW.w * k)), ph = Math.max(2, Math.round(VIEW.h * k)); if (canvas.width === pw && canvas.height === ph) return false; canvas.width = pw; canvas.height = ph; return true;
  };
  function layout() {      // the sheet takes the window's shape: at least 1600 x 900 lying down, 900 wide and as tall as the window when it stands upright
    const v = app.view, e = getComputedStyle($('safe')), ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0), W = Math.max(1, innerWidth - ins[1] - ins[3]), H = Math.max(1, innerHeight - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : clamp(Math.round(900 * W / H), 1600, 2120), vh = upright ? clamp(Math.round(900 * H / W), 1035, 2050) : clamp(Math.round(1600 * H / W), 900, 1400), changed = VIEW.w !== vw || VIEW.h !== vh; VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright); catalog.place(upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s); v.left = Math.floor(ins[3] + (W - w) / 2); v.top = Math.floor(ins[0] + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const sized = setGLSize(); if ((changed || sized) && app.renderer) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage) safe(() => { app.stage.resize(); }, 'stage.resize'); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); if (app.stage) draw(0);
  }
  window.addEventListener('resize', layout); layout(); app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  let lastArena = ''; const pickArena = (a) => (ARENAS[a] ? a : anyArena(lastArena));
  const veilLine = $('veilline'), veilBar = $('veilbar'), progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const [gameM, stageM, artM, renderM, audioM, uiM, figureM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui', 'figure'].map(load)); Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });
  if (uiM) app.ui = safe(() => uiM.createUI(app), 'createUI') || null; const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined); ui('show', 'loading'); progress(0.02, 'Putting the seats down');
  if (!artM || !renderM) throw new Error('The picture did not load.'); app.art = await artM.bakeArt({ arena: (app.nextArena = pickArena(params.get('arena') || save.last.arena)), progress: (f, l) => progress(0.05 + 0.88 * f, l), upright: app.view.upright, cache: !params.has('nocache') }); app.renderer = renderM.createRenderer(canvas, { art: app.art }); app.renderer.onReady = () => { if (app.stage) draw(); };

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, isStandIn: true }; app.audio = (!params.has('mute') && audioM && safe(() => audioM.createAudio(), 'createAudio')) || noAudio; for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); if (setGLSize()) safe(() => app.renderer.resize(), 'renderer.resize'); app.saveNow(); if (app.stage) draw(0); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock'); for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  /* ---- portraits of the friends for the menus, from the living figures on a canvas of their own, made when first asked for */
  const faces = new Map(); let figures; const figure = () => { if (figures === undefined) { const gl = figureM && document.createElement('canvas').getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' }); figures = (gl && safe(() => figureM.createFigures(gl), 'createFigures')) || null; } return figures; };
  app.portrait = (id, px = 200) => { const k = id + px; let c = faces.get(k); if (!c && figure()) { c = safe(() => figures.portrait(id, px), 'portrait') || null; if (c) faces.set(k, c); } if (!c) return null; const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); return d; };

  /* ---- a match */
  let musicOf = '', shown = false, starting = 0, acc = 0, alpha = 1; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  /** start({ arena: an id of core/arenas.js or 'random', size: 1 | 2, seats: ['person' | 'cpu', ..4], level, friends: [id, ..4], mins, seed }): anything left out is as it was last time */
  app.start = async (o = {}) => {
    if (!gameM || !stageM) { fatal('The game itself did not load. Reload to try again.'); return null; } const mine = ++starting;
    const L = save.last, size = o.size === 2 || (o.size == null && L.size === 2) ? 2 : 1, level = catalog.LEVELS[o.level] ? o.level : L.level, seats = catalog.SEATS.map((i) => ((o.seats || L.seats)[i] === 'person' ? 'person' : 'cpu')), friends = [], mins = o.mins > 0 ? o.mins : save.mins, seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0); for (const i of catalog.SEATS) { const w = (o.friends || L.friends)[i]; friends.push(ANIMALS.includes(w) && !friends.includes(w) ? w : ANIMALS.find((f) => !friends.includes(f) && !(o.friends || L.friends).includes(f)) || ANIMALS.find((f) => !friends.includes(f))); }
    // the place: by lot, one that was not just played (the first time the one that is ready already)
    const wish = ARENAS[o.arena] || o.arena === 'random' ? o.arena : L.arena, arena = ARENAS[wish] ? wish : app.nextArena && app.nextArena !== lastArena ? app.nextArena : pickArena(); app.nextArena = null;
    { let told = false; const wait = setTimeout(() => { told = true; veil.hidden = false; veil.classList.remove('gone'); progress(0, 'Getting ' + ARENAS[arena].name + ' ready'); }, 120); try { await app.art.room(arena, app.view.upright, (f) => told && progress(f)); } catch (e) { console.error(`${TAG} the place was not made`, e); } clearTimeout(wait); if (mine !== starting) return null; }
    lastArena = arena;
    catalog.place(app.view.upright); const n = size * 2, list = seats.slice(0, n).map((who, i) => ({ who, friend: friends[i] })); let m; try { m = gameM.createMatch({ seats: list, mins, seed, arena }); } catch (err) { console.error(`${TAG} the match did not start`, err); fatal('The floor is still wet. Reload to try again.'); return null; } if (mine !== starting) return null;
    app.match = m; app.bots = []; list.forEach((s, i) => { if (s.who === 'cpu') app.bots.push(gameM.createDriver({ match: m, i, level, seed })); }); app.game = { arena, wish, size, level, seats, friends, mins, seed, people: list.map((s, i) => (s.who === 'person' ? i : -1)).filter((i) => i >= 0) }; app.stage = stageM.createStage({ match: m, friends: friends.slice(0, n), art: app.art }); app.paused = false; shown = false; acc = 0; alpha = 1;
    if (!params.has('auto')) { Object.assign(L, { arena: ARENAS[wish] ? wish : 'random', size, level, seats, friends }); save.played++; app.saveNow(); } safe(() => app.renderer.setMatch(m), 'renderer.setMatch'); app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); draw(); go(); return m;
  };
  app.again = () => (app.game ? app.start({ ...app.game, arena: app.game.wish, seed: 0 }) : null);
  app.menu = (screen = 'title') => { starting++; app.match = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.match || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && app.match.phase === 'over') return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(); if (!on) go(); };
  function matchOver(m) {
    const g = app.game, w = m.winner, solo = g.people.length === 1 ? g.people[0] & 1 : -1; if (solo >= 0 && solo === w) { save.won++; app.saveNow(); } app.screen = 'result';
    app.result = { ...g, score: m.score.slice(), winner: w, golden: m.golden, stats: m.karts.map((k) => ({ i: k.i, team: k.team, who: k.who, friend: k.friend, ...k.stats })), goals: m.stats.goals.slice() }; safe(() => app.stage.settle(), 'stage.settle'); draw(); ui('show', 'result', app.result); music('result', w < 0 ? 'draw' : solo >= 0 && solo !== w ? 'lost' : 'won');
  }
  /** ?debug: true = used */
  app.tryKey = (c) => { const m = app.match; if (!DEBUG || !m) return false; if (c === 'Digit7') m.debug.sizeBall(m.ball.s + 1); else if (c === 'Digit8') m.debug.burp(); else if (c === 'Digit9') m.clock = Math.min(m.clock, 10); else return false; return true; };

  /* ---- one picture's worth of match, and the picture */
  const evs = [];
  function logic(dt) {
    const m = app.match, s = app.stage; if (!m || !s || app.paused) return; evs.length = 0;
    if (s.hold > 0 && !NOHOLD) s.hold -= dt;
    else { s.hold = 0; acc = Math.min(acc + dt * SLOW, 0.12); if (acc >= m.dt - 1e-9) app.ui && safe(() => app.ui.write(m), 'ui.write'); while (acc >= m.dt - 1e-9) { acc -= m.dt; for (const b of app.bots) b.step(); m.step(); for (const e of m.events) evs.push(e); } alpha = clamp(acc / m.dt, 0, 1); if (SLOW === 1 && MANUAL) alpha = 1; }
    safe(() => s.step(dt, evs, m), 'stage.step'); safe(() => app.audio.handle(evs, m, s), 'audio.handle'); ui('handle', evs, m); if (m.phase === 'over' && m.t > 1.6 && !shown) { shown = true; matchOver(m); }
  }
  let drawMs = 0; app.drawn = 0;
  function draw() { const s = app.stage; if (!s || !app.match) return; const t0 = now(); app.drawn++; safe(() => app.renderer.draw(s, app.match, alpha), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1; }
  app.draw = draw;

  /* The loop. Alive only while there is something moving to show: a match that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.match && !app.paused && !document.hidden && app.screen === 'play';
  function go() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!moving()) { alive = false; return; } requestAnimationFrame(beat); if (!last) { last = lastDrawn = due = t; return; }
    if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a 120 Hz screen: every other call does nothing at all; 90 Hz: two of three are drawn
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : due + FRAME_MS; lastDrawn = t; app.time += dt; logic(dt); draw();
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ball ${app.match ? Math.round(Math.hypot(app.match.ball.vx, app.match.ball.vy)) : 0} u/s  ${canvas.width}x${canvas.height}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); return app.match ? app.match.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t0); } return { frames: n, matchMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstMs: +worst.toFixed(1), canvas: `${canvas.width}x${canvas.height}` }; };

  const onKey = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (ui('key', e) === true) e.preventDefault(); }; window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === canvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else go(); });

  progress(1, 'Ready');
  if (['point', 'wheel'].includes(params.get('scheme'))) save.scheme = params.get('scheme');
  if (!app.ui || params.has('start') || params.has('auto')) { const size = params.get('size') === '2' ? 2 : 1, people = params.has('auto') ? 0 : params.has('players') ? params.get('players') | 0 : 1; await app.start({ arena: params.get('arena') || undefined, size, seats: catalog.SEATS.map((i) => (i < people ? 'person' : 'cpu')), level: params.get('level') || undefined, mins: +params.get('mins') || undefined, seed: params.get('seed') | 0, friends: params.has('f') ? params.get('f').split(',') : undefined }); } else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('The game could not start. ' + (err && err.message ? err.message : '')); });
