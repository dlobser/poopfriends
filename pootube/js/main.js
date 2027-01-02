// Down the Hatch: boot, the save, the app object and the frame loop (CONTRACT.md). The shell is poohockey/js/main.js made into this game's.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second
//   ?start         straight into a run     &mode=one|two  &pace=gentle|regular|spicy  &seed=<n>  &f=rabbit,cow      &at=<seconds> begins that far in
//   ?auto          a pair of made-up hands plays        ?fresh   ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?rings=a|b|c|old   how the rings of the tube look (js/render/rings.js); also in Settings
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)      ?debug  a stats line
//
// HEAT: the loop only runs while a run is on screen and not paused, draws at most 60 times a second (beat()), and not at all on a hidden page. Menus are
// still pictures; the canvas never holds more pixels than the screen shows or the quality allows.
import * as catalog from './core/catalog.js';
import { setRings, look } from './render/rings.js';

const VIEW = catalog.VIEW, LAY = catalog.LAY, STEP = 1 / 60, SAVE_KEY = 'pootube.save', TAG = '[pootube]';
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), FRAME_MS = 1000 / 60;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) { try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; } }
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ the save */
function readSave() {
  const s = { v: 1, vol: { music: 0.7, fx: 0.8 }, quality: 1, stick: 'round', rings: '', seen: {}, best: { gentle: 0, regular: 0, spicy: 0 }, last: { mode: 'one', pace: 'gentle', friend: 'rabbit', friend2: 'cow' }, played: 0 }; if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!v || typeof v !== 'object') return s;
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); if (v.stick === 'point') s.stick = 'point'; if (typeof v.rings === 'string') s.rings = v.rings; if (v.seen && typeof v.seen === 'object') s.seen = v.seen; if (isFinite(v.played)) s.played = v.played | 0; if (v.best) for (const k in s.best) if (isFinite(v.best[k])) s.best[k] = Math.max(0, v.best[k] | 0);
    const l = v.last, L = s.last; if (l && typeof l === 'object') { if (l.mode === 'two') L.mode = 'two'; if (catalog.PACES[l.pace]) L.pace = l.pace; if (catalog.ANIMALS[l.friend]) L.friend = l.friend; if (catalog.ANIMALS[l.friend2]) L.friend2 = l.friend2; }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
/** Outlines on the 2D canvas, straight from the run: `?render=debug`, and what you get if the renderer fails. */
function createDebugRenderer() {
  return {
    isStandIn: true, stats: {}, setLevel() {}, setQuality() {}, resize() {},
    draw(stage, g, m) {
      g.fillStyle = '#2b1430'; g.fillRect(0, 0, VIEW.w, VIEW.h); if (!m) return; const S = m.state, arc = (r, a, w, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(LAY.x, LAY.y, Math.max(1, r), Math.PI / 2 + a - w, Math.PI / 2 + a + w); g.stroke(); };
      for (let i = 0; i < 16; i++) arc(LAY.R * catalog.shrink((Math.ceil(S.dist) - S.dist) + i), 0, Math.PI, '#855', 2); arc(LAY.R, 0, Math.PI, '#fff', 4); if (S.pool) arc(LAY.R, 0, S.pool, '#cf3', 14);
      for (const th of m.things) if (!th.taken) { const left = th.t - S.time, d = th.D - S.dist; arc(LAY.R * catalog.shrink(d) * 0.94, m.angleAt(th), th.w, th.fam === 'pick' ? '#6fa' : th.fam === 'gum' ? '#f9c' : '#fb3', 26 * catalog.shrink(d)); if (left > 0 && left < m.warn) arc(LAY.R + 16, th.a, th.w, th.fam === 'pick' ? '#6fa' : '#f63', 22 * (1 - left / m.warn)); }
      m.players.forEach((q, p) => { if (!q.gone) { const r = q.fly < 0 ? LAY.R - 50 : (LAY.R - 50) * (1 - 2 * q.fly), a = q.fly < 0 ? q.a : q.from; g.fillStyle = p ? '#2aa' : '#f27'; g.globalAlpha = q.safe > 0 ? 0.5 : 1; g.beginPath(); g.arc(LAY.x - Math.sin(a) * r, LAY.y + Math.cos(a) * r, 46, 0, 7); g.fill(); g.globalAlpha = 1; } });
      g.fillStyle = '#fff'; g.font = '700 40px system-ui'; g.fillText(m.players.map((q) => q.score + ' h' + q.hearts + ' f' + q.flips).join('   ') + '  ' + S.phase + ' ' + (S.count || ''), 20, 50);
    },
  };
}
const STILL = { items: [], itemN: 0, flash: { r: 0, g: 0, b: 0, a: 0 }, events: [], state: { busy: false }, step() {}, resize() { catalog.place(); }, skip() {}, settle() {} };

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil'), save = readSave(); let octx = null;
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  setRings(params.get('rings') || save.rings);
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, run: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, result: null, mods: {}, screen: 'loading', paused: false, time: 0, view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false } };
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
  if (params.get('render') !== 'debug' && artM && renderM) { try { app.art = await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.88 * f, l), cache: !params.has('nocache') }); app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality }); app.renderer.onReady = () => { if (app.stage) draw(0); }; } catch (err) { console.error(`${TAG} the picture did not start`, err); } }
  if (!app.renderer) app.renderer = createDebugRenderer(); if (app.renderer.isStandIn) { overlay.hidden = false; overlay.width = 1600; overlay.height = 1600; octx = overlay.getContext('2d'); }

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, isStandIn: true }; app.audio = (!params.has('mute') && audioM && safe(() => audioM.createAudio(), 'createAudio')) || noAudio; for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); if (setGLSize()) safe(() => app.renderer.resize(), 'renderer.resize'); app.saveNow(); if (app.stage) draw(0); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock'); for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };

  app.setRings = (id) => { save.rings = setRings(id); app.saveNow(); if (app.stage) { safe(() => app.stage.step(0), 'stage.step'); draw(0); } }; Object.defineProperty(app, 'rings', { get: () => look.id });
  app.setStick = (s) => { save.stick = s === 'point' ? 'point' : 'round'; app.saveNow(); };

  /* ---- a run */
  let musicOf = '', shown = false, bots = null; const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); }, pick = (not) => { const l = catalog.ANIMAL_IDS.filter((f) => f !== not); return l[(Math.random() * l.length) | 0]; };
  /** start({ mode: 'one' | 'two', friends: [id, id], pace, seed }) */
  app.start = async (o = {}) => {
    if (!gameM) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const L = save.last, mode = o.mode === 'two' || o.mode === 'one' ? o.mode : L.mode, pace = catalog.PACES[o.pace] ? o.pace : L.pace, F = o.friends || NONE, me = catalog.ANIMALS[F[0]] ? F[0] : L.friend, other = catalog.ANIMALS[F[1]] && F[1] !== me ? F[1] : L.friend2 !== me ? L.friend2 : pick(me), seed = (o.seed | 0) || 10000 + ((Math.random() * 89999) | 0);
    const friends = mode === 'two' ? [me, other] : [me], players = friends.map((f) => ({ friend: f, name: catalog.ANIMALS[f].name }));
    let run; try { run = gameM.createRun({ players, pace, seed }); } catch (err) { console.error(`${TAG} the run did not start`, err); fatal('Nobody would swallow. Reload to try again.'); return null; }
    bots = params.has('auto') ? players.map((_, p) => gameM.createBot({ late: p ? 0.4 : 0, blur: p ? 0.2 : 0, greedy: true, seed: p + 3 })) : null; app.game = { mode, players, friends, pace, seed }; app.run = run; app.stage = (stageM && safe(() => stageM.createStage({ run, view: app.view, mode }), 'createStage')) || STILL; app.stage.words = app.renderer.words && app.renderer.words.at; app.paused = false; shown = false;
    Object.assign(L, { mode, pace, friend: me }); if (mode === 'two') L.friend2 = other; save.played++; app.saveNow(); if (params.has('at') && !o.again) run.debug.warp(+params.get('at') || 1);
    app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play'); unveil(); safe(() => app.stage.step(0), 'stage.step'); draw(0); loop(); return run;
  };
  /** the same meal again, or a new one with the same people */
  app.again = () => (app.game ? app.start({ ...app.game, again: true }) : null); app.next = () => (app.game ? app.start({ ...app.game, seed: 0, again: true }) : null);
  app.menu = (screen = 'title') => { app.run = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); };
  app.pause = (on = !app.paused) => { if (!app.run || (app.screen !== 'play' && app.screen !== 'pause')) return; if (on && (app.run.state.phase === 'over' || app.run.state.phase === 'out')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; safe(() => app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(0); if (!on) loop(); };
  const playing = () => app.run && !app.paused && app.screen === 'play';
  /** player p goes round: -1 left, 0 stays, 1 right */
  app.turn = (p, dir) => { if (playing() && !bots) app.run.turn(p, dir); };
  app.flip = (p) => { if (playing() && !bots) app.run.flip(p); };
  app.skip = () => { if (app.run && app.run.state.phase === 'out') { app.run.skip(); if (MANUAL || !alive) logic(0); } };
  function runOver(m) {
    const g = app.game, S = m.state, best = save.best[g.pace], Q = m.players; app.screen = 'result'; const top = Math.max(...Q.map((q) => q.score)), record = !bots && !params.has('at') && top > best; if (record) { save.best[g.pace] = top; app.saveNow(); }
    app.result = { ...g, why: S.why, winner: S.winner, zone: S.zone, depth: Math.max(...Q.map((q) => q.depth)), best: save.best[g.pace], record, people: Q.map((q) => ({ score: q.score, hits: q.hits, nears: q.nears, sweets: q.sweets, clean: q.clean, shoves: q.shoves, outs: q.outs })) }; safe(() => app.stage.settle(), 'stage.settle'); draw(); ui('show', 'result', app.result); music('result', S.why === 'out' ? 'won' : 'lost');
  }

  /* ---- one tick, and one picture */
  const evs = [];
  function logic(dt) {
    const m = app.run, s = app.stage; if (!m || !s || app.paused) return; ui('tick', dt); if (bots) for (let p = 0; p < bots.length; p++) bots[p](m, p); safe(() => m.step(dt), 'run.step'); safe(() => s.step(dt), 'stage.step'); evs.length = 0; for (const e of m.events) evs.push(e); for (const e of s.events) evs.push(e);
    safe(() => app.audio.handle(evs, m, s), 'audio.handle'); ui('handle', evs, m); if (m.state.phase === 'over' && !shown) { shown = true; runOver(m); }
  }
  let drawMs = 0;
  function draw() {
    const t0 = now(), s = app.stage; if (!s) return; if (app.renderer.isStandIn) { octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, 1600, 1600); octx.setTransform(1600 / VIEW.w, 0, 0, 1600 / VIEW.h, 0, 0); safe(() => app.renderer.draw(s, octx, app.run), 'debug draw'); } else safe(() => app.renderer.draw(s), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1;
  }

  /* The loop. Alive only while there is something moving to show: a run that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null; if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.run && !app.paused && !document.hidden && app.screen === 'play';
  function loop() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(beat); }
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
  window.appBack = () => { const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false; if (at === 'play') { if (app.run && app.run.state.phase === 'out') app.skip(); else app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' })); };
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else loop(); });

  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto')) await app.start({ mode: params.get('mode') || 'one', friends: (params.get('f') || '').split(','), pace: params.get('pace'), seed: params.get('seed') | 0 }); else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
}

boot().catch((err) => { console.error(err); fatal('Down the Hatch could not start. ' + (err && err.message ? err.message : '')); });
