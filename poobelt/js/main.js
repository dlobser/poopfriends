// Brown Belt: boot, the save, the frame loop (CONTRACT.md).
//   ?manual   no loop: app.step(dt) moves everything on     ?start  straight into a fight  &mode=one|two &cpu=1..3 &f=rabbit,cow &seed=
//   ?auto[=1..3]  the computer has both     ?mute  no sound     ?fresh  ignore the save and save nothing     ?debug  a line of numbers
// HEAT: the loop lives only while a fight is on screen; at most 60 pictures a second; a menu, a pause and a result are one last picture.
import { KEY, CAST_BY_ID, ROOM } from './core/catalog.js';
import { createBout, noHands } from './game/bout.js';
import { createInput } from './core/input.js';
import { createRenderer } from './render/index.js';
import { createUI } from './ui/index.js';
import { createCrier } from './core/cries.js';

const Q = new URLSearchParams(location.search), MANUAL = Q.has('manual'), NOSAVE = Q.has('fresh'), FRAME = 1000 / 60, STEP = 1 / 60, $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fatal = (msg) => { const d = document.createElement('div'); d.className = 'bb-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.append(b); document.body.append(d); };

function readSave() {
  const s = { v: 1, vol: { music: 0.5, fx: 0.8 }, quality: 1, shake: 1, last: { mode: 'one', cpu: 1, f: ['rabbit', 'cow'] }, played: 0 }; if (NOSAVE) return s;
  try { const v = JSON.parse(localStorage.getItem(KEY + '.save') || 'null'); if (v && typeof v === 'object') { for (const k in s.vol) if (isFinite(v.vol?.[k])) s.vol[k] = clamp(+v.vol[k], 0, 1); if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2); s.shake = v.shake === 0 ? 0 : 1; s.played = v.played | 0; const L = v.last || {}; if (L.mode === 'two') s.last.mode = 'two'; s.last.cpu = clamp(L.cpu | 0 || 1, 1, 3); if (Array.isArray(L.f) && CAST_BY_ID[L.f[0]] && CAST_BY_ID[L.f[1]] && L.f[0] !== L.f[1]) s.last.f = L.f.slice(0, 2); } } catch { /* private mode */ }
  return s;
}

async function boot() {
  const canvas = $('gl'), veil = $('veil'), save = readSave(), app = window.app = { screen: 'loading', save, input: createInput(), game: null, bout: null, result: null, audio: null, paused: false, auto: Q.has('auto') ? clamp(Q.get('auto') | 0 || 2, 1, 3) : 0, frames: 0, slow: 0 };
  const keep = () => { if (NOSAVE) return; try { localStorage.setItem(KEY + '.save', JSON.stringify(save)); } catch { /* private mode */ } };
  let R = null, still = null, kind = '';
  /* The page: wide, the fight fills it. Upright it is the top part, no taller than it is wide, and buttons or menus are below. */
  function layout() {
    const e = getComputedStyle($('safe')), [t, r, b, l] = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0), W = innerWidth, H = innerHeight, tall = H > W * 1.1, w = W, h = tall ? Math.round(Math.min(H * 0.5, W * 0.9)) : H, root = document.documentElement;
    root.classList.toggle('is-tall', tall); root.style.setProperty('--fs', (tall ? Math.min(W / 21.5, H / 42) : Math.min(W / 58, H / 33)).toFixed(2) + 'px'); root.style.setProperty('--gh', h + 'px'); for (const [k, v] of [['--st', t], ['--sr', r], ['--sb', b], ['--sl', l]]) root.style.setProperty(k, v + 'px');
    const most = [420e3, 922e3, 1700e3][save.quality], dpr = Math.min(2, devicePixelRatio || 1), k = Math.min(dpr, Math.sqrt(most / (w * h))); if (R) { R.budget?.([4.5, 7.5, 12][save.quality]); R.size(w * k, h * k); repaint(); } else { canvas.width = Math.round(w * k / 2) * 2; canvas.height = Math.round(h * k / 2) * 2; }
  }
  const progress = (f) => { $('veilbar').style.width = Math.round(f * 100) + '%'; };
  layout(); addEventListener('resize', layout); R = app.R = await createRenderer(canvas, { progress }); R.steady = !save.shake; layout();

  /* ---- sound */
  const store = { state: { audio: { muted: false, volume: 1, sfx: save.vol.fx }, picks: [] }, on(t, f) { store.f = f; } }; app.store = store; app.doc = { w: ROOM.w };
  if (!Q.has('mute')) try { app.audio = (await import('./audio/index.js')).init(app); } catch (err) { console.error('[belt] no sound', err); }
  const loud = () => { store.state.audio.sfx = save.vol.fx; store.f?.(); const m = app.audio?.musicBus; if (m) m.gain.value = save.vol.music * 0.8; }; for (const t of ['keydown', 'pointerup', 'click']) addEventListener(t, () => { app.audio?.unlock(); loud(); }, true);
  app.setVolume = (k, v) => { save.vol[k] = v; loud(); keep(); }; app.setOption = (k, v) => { save[k] = v; R.steady = !save.shake; keep(); if (k === 'quality') layout(); };

  /* ---- the still picture behind a menu */
  const pose = (f, x, face, state, t, cover) => { f.x = x; f.facing = face; f.state = state; f.t = t; f.vx = 0; if (cover) still.dirty(f.i, cover, { head: 0.27, front: 0.24, back: 0.17, arms: 0.13, legs: 0.19 }); };
  app.scene = (k, ids) => {
    kind = k; const L = save.last; still = createBout({ fighters: k === 'setup' ? ids : ['elephant', 'rabbit'], cpu: [0, 0], seed: 5 }); still.state = 'fight'; still.freeze = 0; const [p, q] = still.fighters, mid = ROOM.w / 2; void L; R.fresh();
    if (k === 'setup') { pose(p, mid - 95, 1, 'idle', 0); pose(q, mid + 95, -1, 'idle', 0); } else {      // the title: a real Butt Blast, a moment after it has landed
      pose(p, mid - 175, 1, 'idle', 0, 12); pose(q, mid + 130, -1, 'idle', 0, 34); const h = still.hands[0] = noHands(); h.blast = true; still.step(STEP); h.blast = false; for (let i = 0; i < 90 && q.state !== 'hit'; i++) { still.step(STEP); R.draw(still, STEP); R.hear(still.events, still); R.bitsStep(STEP, still); } for (let i = 0; i < 15; i++) { still.step(STEP); R.hear(still.events, still); R.draw(still, STEP); if (still.freeze <= 0) R.bitsStep(STEP, still); } }
    repaint();
  };
  function repaint() { if (!R) return; if (app.bout) { R.draw(app.bout, 0.0001, app.screen === 'result' ? { frame: ends() } : {}); return; } if (!still) return; const tall = document.documentElement.classList.contains('is-tall'), frame = kind === 'setup' ? { w: tall ? 400 : 640, x: ROOM.w / 2, low: tall ? 0 : 0.42 } : { w: tall ? 640 : 820, x: ROOM.w / 2 + (tall ? 26 : 0) }; if (kind === 'setup') for (let i = 0; i < 24; i++) R.pose(still, STEP); R.draw(still, STEP, { frame }); }

  /* the result: both of them in the gap between the two cards */
  const ends = () => { const [p, q] = app.bout.fighters, tall = document.documentElement.classList.contains('is-tall'); return { w: tall ? Math.max(480, Math.abs(p.x - q.x) + 300) : Math.min(1240, Math.max(760, (Math.abs(p.x - q.x) + 230) * 2)), x: (p.x + q.x) / 2 }; };
  const ui = app.ui = createUI(app);
  /* ---- a fight */
  app.start = (o = {}) => {
    const L = save.last, mode = o.mode === 'two' ? 'two' : o.mode === 'one' ? 'one' : L.mode, a = CAST_BY_ID[o.fighters?.[0]] ? o.fighters[0] : L.f[0]; let b = CAST_BY_ID[o.fighters?.[1]] ? o.fighters[1] : L.f[1]; if (a === b) b = a === 'cow' ? 'rabbit' : 'cow'; const cpu = clamp(o.cpu | 0 || L.cpu, 1, 3), seed = (o.seed | 0) || 1 + ((Math.random() * 1e9) | 0);
    app.game = { mode, fighters: [a, b], cpu, seed }; Object.assign(L, { mode, f: [a, b], cpu }); save.played++; keep(); still = null; app.bout = createBout({ fighters: [a, b], cpu: app.auto ? [app.auto, app.auto] : [0, mode === 'one' ? cpu : 0], seed }); app.result = null; app.paused = false; app.screen = 'play'; app.input.setOn(true, mode === 'two'); R.fresh(); ui.show('play'); store.state.picks = [a, b]; crier = createCrier(); app.audio?.music('fight', app.bout);
    ui.hud.hear([{ type: 'round', n: 1 }], app.bout); app.audio?.hear([{ type: 'round', n: 1 }], app.bout); for (let i = 0; i < 12; i++) R.pose(app.bout, STEP); picture(STEP); run(); return app.bout;
  };
  app.again = () => app.start(app.game || {});
  app.menu = (name = 'title', d) => { app.bout = null; app.paused = false; app.screen = name; app.input.setOn(false, false); app.audio?.music('menu'); ui.show(name, d); };
  app.pause = (on = !app.paused) => { if (!app.bout || (app.screen !== 'play' && app.screen !== 'pause') || on === app.paused) return; app.paused = on; app.screen = on ? 'pause' : 'play'; app.input.setOn(!on, app.game.mode === 'two'); app.audio?.music(on ? '' : 'fight', app.bout); ui.show(on ? 'pause' : 'play'); if (on) picture(0.0001); else run(); };
  function over() { const b = app.bout, F = b.fighters, fav = (f) => Object.entries(f.used).filter(([k]) => k !== 'grab' && k !== 'jump' && k !== 'dry').sort((x, y) => y[1] - x[1])[0]?.[0] || ''; app.result = { ...app.game, winner: b.winner, rounds: F.map((f) => f.wins), cover: F.map((f) => f.cover), best: F.map((f) => f.best), favourite: F.map(fav), history: b.history }; app.screen = 'result'; app.input.setOn(false, false); app.audio?.music(b.winner < 0 ? 'even' : 'win'); ui.show('result'); { const d = ROOM.w / 2 - (F[0].x + F[1].x) / 2; for (const f of F) f.x += d; } R.cut(); for (let i = 0; i < 6; i++) R.draw(b, STEP, { frame: ends() }); }

  let acc = 0, crier = createCrier(); const live = () => !!app.bout && !app.paused && app.screen === 'play';
  /** dt seconds of the wall's time */
  function tick(dt) {
    const b = app.bout; acc += (Math.abs(dt - STEP) < 0.004 ? STEP : dt) * (b.state === 'over' && b.t < 0.32 ? 0.35 : 1); let n = 0;
    while (acc > STEP * 0.98 && n++ < 5) { acc -= STEP; const h = app.input.read(); for (let i = 0; i < 2; i++) if (!b.cpu[i]) b.hands[i] = h[i]; const held = b.freeze > 0; b.step(STEP); if (b.events.length) { R.hear(b.events, b); ui.hud.hear(b.events, b); app.audio?.hear(b.events, b); } const cues = crier.step(b); if (cues.length) { app.audio?.cry(cues, b); ui.hud.cry(cues, b); } if (!held) R.bitsStep(STEP, b); } if (n > 5) acc = 0;
    if (b.state === 'done' && b.t > 0.3) over();
  }
  function picture(dt) { if (!app.bout) return; const t0 = performance.now(); R.draw(app.bout, dt); app.frames++; app.slow += (performance.now() - t0 - app.slow) * 0.1; if (app.screen === 'play') ui.hud.paint(app.bout, dt); }
  let alive = false, last = 0, drawn = 0, due = 0, stat = null; if (Q.has('debug')) { stat = document.createElement('div'); stat.id = 'stat'; document.body.append(stat); }
  function run() { if (MANUAL || alive || !live() || document.hidden) return; alive = true; last = 0; requestAnimationFrame(beat); }
  function beat(t) {
    if (!live() || document.hidden) { alive = false; return; } requestAnimationFrame(beat); if (!last) { last = drawn = due = t; return; } if (t - drawn < FRAME - 3 && t < due - 3) return; const dt = Math.min(0.1, (t - last) / 1000); last = drawn = t; due = t - due > FRAME ? t + FRAME : Math.min(due + FRAME, t + FRAME);
    tick(dt); if (live()) { R.cam.late(dt); picture(dt); } if (stat && !(app.frames % 20)) stat.textContent = `${Math.round(1 / dt)} fps  js ${app.slow.toFixed(1)} ms  gpu ${R.stats.gpuMs.toFixed(1)}  ss ${R.stats.ss}  bits ${R.bits.n}  ${canvas.width}x${canvas.height}`;
  }
  app.step = (dt = STEP) => { for (let left = dt; left > 1e-6 && live(); left -= STEP) tick(STEP); picture(dt); return app.bout ? app.bout.state : app.screen; };

  const onKey = (e) => { if (ui.key(e) === true) e.preventDefault(); }; addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('blur', () => app.input.clearKeys());
  for (const t of ['gesturestart', 'dblclick', 'selectstart', 'dragstart', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else run(); }); canvas.addEventListener('webglcontextrestored', () => setTimeout(repaint, 50));
  /** the phone app's Back button. false: not used, leave the page */
  window.appBack = () => { const at = ui.screen; if (at === 'title' || !at) return false; if (at === 'play') { app.pause(true); return true; } if (at === 'pause') { app.menu('title'); return true; } ui.key({ type: 'keydown', code: 'Escape' }); return true; };

  progress(1); if (Q.has('start') || app.auto) app.start({ mode: Q.get('mode') || 'one', fighters: (Q.get('f') || '').split(','), cpu: Q.get('cpu') | 0, seed: Q.get('seed') | 0 }); else app.menu('title'); veil.classList.add('gone'); setTimeout(() => { veil.hidden = true; }, 500);
}
boot().catch((err) => { console.error(err); fatal('Brown Belt could not start. ' + (err?.message || '')); });
