// Who Dealt It?: boot, the save, the app object and the frame loop. The shell is Round the Bend's (poodrain/js/main.js), cut to this game.
//   ?manual        no loop: app.step(n) advances n sixtieths of a second       ?start   straight into a match  &mode=one|two &cpu=1..3 &seed=<n> &f=cow
//   ?auto[=1..3]   the computer plays the first player too        ?fresh  ignore the save and save nothing     ?mute  no sound     ?q=0|1|2  picture quality
//   ?render=debug  dots and boxes on a 2D canvas        ?debug  a stats line        ?touch  show the touch controls
//
// HEAT: the loop only runs while a round is on and not paused; it draws at most 60 times a second on any screen; menus, the pause and the cards draw nothing.
import * as catalog from './core/catalog.js';
import { createMatch } from './game/index.js';
import { createStage } from './stage/index.js';
import { bakeSheet } from './stage/sheet.js';
import { createRenderer } from './render/index.js';
import { createDebugRenderer } from './render/debug.js';
import { createFigures } from './figure/index.js';
import { bakeThings, bakeRoom, edgeOf } from './art/index.js';
import { composePics } from './art/pics.js';
import { createUI } from './ui/index.js';
import { frameOf, bestShape } from './ui/frame.js';

const VIEW = catalog.VIEW, T = catalog.TUNE, STEP = 1 / 60, SAVE_KEY = 'poowho.save', TAG = '[poowho]', FRAME_MS = 1000 / 60;
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), PLAIN = params.get('render') === 'debug';
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now();
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };
function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }

function readSave() {
  const s = { v: 1, vol: { music: 0.6, fx: 0.8 }, quality: 1, last: { mode: 'one', cpu: 1 }, wins: [0, 0, 0, 0], played: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') { if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (v.last && v.last.mode === 'two') s.last.mode = 'two'; if (v.last && isFinite(v.last.cpu)) s.last.cpu = clamp(v.last.cpu | 0, 1, 3); if (Array.isArray(v.wins)) for (let i = 1; i < 4; i++) s.wins[i] = v.wins[i] | 0; s.played = v.played | 0; }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

async function boot() {
  const sheetEl = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil'), save = readSave(); if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, match: null, round: null, stage: null, renderer: null, audio: null, ui: null, pics: {}, game: null, screen: 'loading', paused: false, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false }, frame: null, touch: params.has('touch') };
  window.app = app; app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } };
  let things = null, figures = null, gen = 0;

  /* ---- the sheet: 900 high and 1600 to 2000 wide lying down, 900 wide standing up */
  const glSize = () => { const v = app.view, k = Math.min([0.7, 1.1, 1.6][save.quality], v.scale * Math.min([1, 2, 3][save.quality], window.devicePixelRatio || 1)); return [Math.max(2, Math.round(VIEW.w * k)), Math.max(2, Math.round(VIEW.h * k))]; };
  const sizeGL = () => { if (app.renderer) app.renderer.resize(...glSize()); };
  app.place = () => { if (app.round) { app.frame = frameOf(VIEW, app.view.upright, app.touch, app.game.mode === 'two', app.round.room); const q = app.frame.room; if (app.stage) app.stage.place(q.x, q.y, q.w, q.h); } if (app.ui) safe(() => app.ui.place(), 'ui.place'); };
  function layout() {
    const W0 = window.innerWidth, H0 = window.innerHeight, v = app.view, e = getComputedStyle($('safe')), ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0);
    const X0 = ins[3], Y0 = ins[0], W = Math.max(1, W0 - ins[1] - ins[3]), H = Math.max(1, H0 - ins[0] - ins[2]), up = H > W * 1.15; VIEW.w = up ? 900 : clamp(Math.round(900 * W / H), 1600, 2000); VIEW.h = up ? clamp(Math.round(900 * H / W), 1035, 2000) : 900; v.upright = up; document.documentElement.classList.toggle('is-upright', up);
    const s = Math.min(W / VIEW.w, H / VIEW.h), w = Math.floor(VIEW.w * s), h = Math.floor(VIEW.h * s); v.left = Math.floor(X0 + (W - w) / 2); v.top = Math.floor(Y0 + (H - h) / 2); v.width = w; v.height = h; v.scale = w / VIEW.w; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheetEl.style.left = v.left + 'px'; sheetEl.style.top = v.top + 'px'; sheetEl.style.width = w + 'px'; sheetEl.style.height = h + 'px'; sheetEl.style.setProperty('--u', v.scale + 'px');
    sizeGL(); if (app.ui) safe(() => app.ui.resize(), 'ui.resize'); app.place(); if (app.stage) { app.stage.step(0); draw(); }
  }
  app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];
  window.addEventListener('resize', layout); layout();
  const progress = (f, label) => { $('veilbar').style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label) $('veilline').textContent = label; if (app.ui) app.ui.progress(f, label); };

  app.ui = createUI(app); app.ui.show('loading'); progress(0.03, 'Rolling out the clay');
  if (PLAIN) { glCanvas.hidden = true; app.renderer = createDebugRenderer(overlay); } else { app.renderer = createRenderer(glCanvas); figures = createFigures(app.renderer.gl); } sizeGL();
  things = PLAIN ? null : await bakeThings({ progress: (f) => progress(0.05 + 0.75 * f, 'Putting out the chairs') }); if (things) { app.renderer.setThings(things); progress(0.84, 'Hiding the air freshener'); app.pics = composePics(figures, things); }

  const quiet = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, play() {} }; app.audio = quiet;
  if (!params.has('mute')) try { app.audio = (await import('./audio/index.js')).createAudio(); } catch (err) { console.error(`${TAG} no sound`, err); }
  for (const b of ['music', 'fx']) safe(() => app.audio.setVolume(b, save.vol[b]), 'volume');
  app.setVolume = (b, v) => { save.vol[b] = clamp(v, 0, 1); safe(() => app.audio.setVolume(b, save.vol[b]), 'volume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); sizeGL(); app.saveNow(); draw(); };
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, () => safe(() => app.audio.unlock(), 'unlock'), true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  /* ---- what a round needs: the friend, twenty times over, and the room. Made ahead of time while the card is up */
  const sheets = new Map(), rooms = new Map(); let busy = Promise.resolve();
  const noSheet = { frames: null, picOf: () => null };
  function ready(friend, place, tall, say = () => {}) {
    if (PLAIN) return Promise.resolve();
    const px = clamp(app.view.scale * Math.min(2, window.devicePixelRatio || 1) * 1.05, 1, [1.1, 1.4, 1.7][save.quality]), k = friend, rk = place + tall;
    const job = busy.then(async () => {
      if (!rooms.has(rk)) { rooms.set(rk, await bakeRoom(place, tall, (f) => say(0.3 * f))); if (rooms.size > 3) rooms.delete(rooms.keys().next().value); }
      const old = sheets.get(k); if (!old || old.px < px * 0.8) { const t = now(), s = await bakeSheet(figures, friend, Math.round(px * 20) / 20, { progress: (f) => say(0.3 + 0.7 * f), slice: 12 }); s.ms = Math.round(now() - t); sheets.delete(k); sheets.set(k, s); if (sheets.size > 3) sheets.delete(sheets.keys().next().value); } say(1);
    }); busy = job.catch(() => {}); return job;
  }
  function openRound() {
    const m = app.match, r = m.round; app.round = r; let sheet = noSheet;
    if (PLAIN) { app.stage = { items: null, itemN: 0, view: { x: 0, y: 0, s: 1 }, round: r, tags: [{}, {}], step() {}, place(x, y, w, h) { const s = Math.min(w / r.room.w, h / r.room.h); this.view = { s, x: x + (w - r.room.w * s) / 2, y: y + (h - r.room.h * s) / 2 }; }, toSheet: (x, y, o) => o }; }
    else { sheet = sheets.get(r.friend); app.renderer.setSheet(sheet); app.renderer.setRoom(rooms.get(r.room.place + r.room.tall), edgeOf(r.room.place)); app.stage = createStage({ round: r, sheet, things }); }
    app.sheet = sheet; app.paused = false; overDone = false; app.screen = 'play'; app.ui.show('play'); app.place(); safe(() => app.audio.music('play'), 'music'); app.stage.step(0); draw(); run();
  }
  let overDone = false;
  const say = (m) => (f) => { if (m === gen) app.ui.progress(f, `${catalog.ANIMALS[app.match.friend].name}, twenty times: ${Math.min(20, Math.round(f * 20))}`); };

  /** start({ mode: 'one' | 'two', cpu: 1..3, seed, friend }) */
  app.start = async (o = {}) => {
    const my = ++gen, mode = o.mode === 'two' ? 'two' : o.mode === 'one' ? 'one' : save.last.mode, cpu = clamp((o.cpu | 0) || save.last.cpu, 1, 3), seed = (o.seed | 0) || 1 + ((Math.random() * 1e6) | 0), auto = params.has('auto') ? clamp((params.get('auto') | 0) || 2, 1, 3) : 0;
    app.game = { mode, cpu, seed }; save.last = { mode, cpu }; save.played++; app.saveNow(); app.round = app.stage = null; app.paused = false;
    app.match = createMatch({ mode, cpu, auto, seed, friend: o.friend, tall: bestShape(VIEW, app.view.upright, app.touch, mode === 'two') });
    app.screen = 'loading'; app.ui.show('loading'); unveil(); app.ui.progress(0, 'Filling the waiting room'); const r = app.match.round;
    try { await ready(r.friend, r.room.place, r.room.tall, say(my)); } catch (err) { console.error(TAG, err); fatal('The waiting room did not open. Reload to try again.'); return null; }
    if (my !== gen) return null; openRound(); return app.match;
  };
  app.again = () => (app.game ? app.start({ mode: app.game.mode, cpu: app.game.cpu }) : null);
  app.next = async () => {
    const m = app.match; if (!m || app.screen !== 'card') return null; const my = ++gen; if (!m.next()) return null; const r = m.round;
    const slow = setTimeout(() => { if (my !== gen) return; app.round = app.stage = null; app.screen = 'loading'; app.ui.show('loading'); }, 150);      // mostly it is ready, made while the card was up
    await ready(r.friend, r.room.place, r.room.tall, say(my)); clearTimeout(slow); if (my !== gen) return null; openRound(); return m;
  };
  app.menu = (screen = 'title') => { gen++; app.match = app.round = app.stage = app.game = null; app.paused = false; app.screen = screen; app.ui.show(screen); safe(() => app.audio.music('title'), 'music'); };
  app.pause = (on = !app.paused) => { if (!app.round || (app.screen !== 'play' && app.screen !== 'pause')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'pause'); app.ui.show(app.screen); if (!on) run(); };

  function roundOver() {
    overDone = true; const m = app.match; m.count(); app.screen = m.over ? 'result' : 'card'; if (m.over && app.game.mode === 'one' && m.winner === 0) { save.wins[app.game.cpu]++; app.saveNow(); }
    app.ui.show(app.screen); safe(() => app.audio.music('result', !m.over ? 'none' : app.game.mode === 'two' || m.winner === 0 ? 'won' : 'lost'), 'music');
    if (!m.over) { const n = m.peek(); ready(n.friend, n.room.place, n.room.tall).catch(() => {}); }
  }
  function logic(dt) {
    const r = app.round, s = app.stage; if (!r || !s || app.paused) return; app.ui.input.write(r, dt); r.step(dt); s.step(dt); safe(() => app.audio.handle(r.events, r), 'audio'); if (r.events.length) safe(() => app.ui.handle(r.events, r), 'ui.handle');
    if (r.phase === 'over' && !overDone && r.overT > T.endTime) roundOver();
  }
  let drawMs = 0; app.draws = 0;
  function draw() { const s = app.stage; if (!s || !app.round) return; const t0 = now(); app.draws++; app.renderer.draw(s); if (app.screen === 'play') app.ui.update(app.round, s); drawMs += (now() - t0 - drawMs) * 0.1; }
  app.renderer.back = () => draw();

  /* ---- the loop: alive only while a round is on */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.round && !app.paused && !document.hidden && app.screen === 'play';
  function run() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(frame); }
  function frame(t) {
    if (!moving()) { alive = false; return; } requestAnimationFrame(frame); if (!last) { last = lastDrawn = due = t; return; }
    if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;      // a faster screen: skip this one
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); lastDrawn = t; app.time += dt; logic(dt); draw();
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  items ${app.stage ? app.stage.itemN : 0}  gl ${glCanvas.width}x${glCanvas.height}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(); return app.round ? app.round.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; const px = new Uint8Array(4); for (let i = 0; i < n; i++) { const t0 = now(); logic(STEP); const t1 = now(); draw(); if (app.renderer.gl) app.renderer.gl.readPixels(0, 0, 1, 1, 6408, 5121, px); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t0); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstMs: +worst.toFixed(1), items: app.stage ? app.stage.itemN : 0, gl: `${glCanvas.width}x${glCanvas.height}`, sheet: app.sheet && app.sheet.ms, sheetSize: app.sheet && `${app.sheet.W}x${app.sheet.H}` }; };

  /* ---- hands */
  const key = (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (safe(() => app.ui.key(e), 'ui.key') === true) e.preventDefault(); };
  window.addEventListener('keydown', key); window.addEventListener('keyup', key);
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true); document.addEventListener('contextmenu', (e) => { if (finger || e.target === glCanvas) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** the phone app's Back button. false: not used, leave the page */
  window.appBack = () => { const at = app.ui.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause' || at === 'card') { app.menu('title'); return true; } return !!app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' }); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else run(); });

  progress(1, 'Ready');
  if (params.has('start') || params.has('auto')) await app.start({ mode: params.get('mode') || undefined, cpu: params.get('cpu') | 0, seed: params.get('seed') | 0, friend: params.get('f') || undefined });
  else { app.screen = 'title'; app.ui.show('title'); safe(() => app.audio.music('title'), 'music'); unveil(); }
}
boot().catch((err) => { console.error(err); fatal('Who Dealt It? could not start. ' + (err && err.message ? err.message : '')); });
