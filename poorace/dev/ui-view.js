// Every screen and HUD state of js/ui with a made-up app, race and save; the layout is the stage's own (js/stage/layout.js) if it is there.
// ?s=<state> picks one, &bare hides the bar, &manual stops the clock (window.tick(n) steps it), &fresh an empty save, &two two players, &plain no real portraits,
// &sound the real sound. Hands can be tried too: with a finger or keys on 'play', what the game would hear is logged (window.calls).
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
const { VIEW, THEMES, THINGS } = catalog, Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), log = document.createElement('span'); log.id = 'log'; window.calls = [];
const note = (...a) => { const s = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' '); window.calls.push(s); log.textContent = s.slice(0, 110); };
const layoutM = await import('../js/stage/layout.js').catch(() => null), audio = Q.has('sound') ? (await import('../js/audio/index.js')).createAudio() : null;
if (audio) for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => audio.unlock(), true);

const fresh = Q.has('fresh'), save = { best: fresh ? {} : { trot: { won: 3, clean: 51, streak: 22 }, dash: { won: 1, clean: 40, streak: 9 } }, vol: { music: 0.6, fx: 0.8 }, quality: 1, keys: null, offset: 0, seen: {}, last: { friend: 'rabbit', friend2: 'cow', mode: 'one', song: 'dash', cpu: 2 }, played: 3 };
const THING = (id, beat, lane, kind, snack) => ({ id, beat, lane, kind, snack, state: 'there', by: -1 });
function makeRace(o = {}, a = {}, b = {}) {
  const T = [THING(1, 11, 1, 'block'), THING(2, 12, 2, 'snack', 'beans'), THING(3, 14, 0, 'low'), THING(4, 16, -1, 'wall')], beat = o.beat ?? 8.3;
  const R = (friend, x) => ({ friend, state: 'run', lane: 1, from: 1, to: 1, laneT: 1, y: 0, pos: Math.max(0, beat), gut: 0.4, streak: 3, clean: 12, near: 4, off: 2, best: 8, trips: 1, snacks: 3, ...x });
  return { track: { id: 'dash', bpm: 120, beats: 144 }, time: beat / 2, beat, length: 136, runners: [R(app.game.friends[0], a), R(app.game.friends[1], b)], things: [o.things || T, T], state: { phase: beat < 0 ? 'count' : 'run', leader: -1, gap: 0, ...o.state } };
}
const LESSONS = ['block', 'low', 'wall', 'poo', 'snack', 'full', 'throw', 'beat', 'jet', 'flyer', 'roller', 'lob'], only = (kind, lane = 1, beat = 11) => [{ ...THING(1, beat, lane, kind, 'beans'), rate: THINGS[kind].rate, len: THINGS[kind].len && 2 }], text = (x, y, t, kind, player = 0) => ({ x, y, text: t, kind, t: 0.3, player });
let texts = [], busy = false;
/** what is on: [race, the lessons to clear, texts] */
const STATES = {
  count: () => [makeRace({ beat: -2.7 }, { state: 'wait' }, { state: 'wait' }), [], (l) => [text(l.count ? l.count.x : 800, l.count ? l.count.y : 450, '3', 'count', -1)]], play: () => [makeRace()],
  words: () => [makeRace({ state: { leader: 0, gap: 3 } }, { pos: 11.3 }), [], (l) => [text(500, l.strips[0].y + 130, 'clean!', 'clean'), text(700, l.strips[0].y + 90, '8 in a row!', 'streak'), text(500, l.strips[1].y + 130, 'Oof!', 'trip', 1)]],
  full: () => [makeRace({}, { gut: 1 }, { gut: 1 })], 'l beat': () => [makeRace({ beat: 2.2, things: [] }), ['beat']], 'l block': () => [makeRace({ things: only('block') }), ['block']], 'l low': () => [makeRace({ things: only('low') }), ['low']], 'l wall': () => [makeRace({ things: only('wall', -1) }), ['wall']], 'l snack': () => [makeRace({ things: only('snack', 2) }), ['snack']], 'l poo': () => [makeRace({ things: only('poo') }), ['poo']], 'l full': () => [makeRace({ things: [] }, { gut: 1 }), ['full']], 'l throw': () => [makeRace({ things: [] }, { gut: 0.6 }), ['throw']],
  'l jet': () => [makeRace({ things: only('jet', 0) }), ['jet']], 'l flyer': () => [makeRace({ things: only('flyer', 1, 10) }), ['flyer']], 'l roller': () => [makeRace({ things: only('roller', 2, 9.6) }), ['roller']], 'l lob': () => [makeRace({ things: only('lob', 1, 10.2) }), ['lob']],
  finish: () => [makeRace({ state: { phase: 'over', winner: 0, gap: 3, leader: 0 } })],
};
const MENUS = ['loading', 'title', 'one', 'two', 'pause', 'won', 'lost', 'two won', 'offer', 'how', 'settings', 'keys', 'timing', 'wipe .7'];

const app = {
  catalog, params: Q, save, saveNow() {}, race: null, stage: null, game: null, art: null, figures: null, audio, view: { scale: 1, dpr: 1 }, paused: false,
  setVolume(k, v) { note('setVolume', k, v); save.vol[k] = v; if (audio) audio.setVolume(k, v); }, setQuality(q) { note('setQuality', q); save.quality = q; },
  async start(o) { note('start', o); game(o.mode, o.friends[0], o.friends[1] || 'goose'); play('play'); return app.race; }, async again() { note('again'); play('play'); return app.race; },
  menu(s = 'title') { note('menu', s); app.race = app.stage = app.game = null; ui.show(s); }, pause(on) { note('pause', on); app.paused = on; ui.show(on ? 'pause' : 'play', app.game); },
  press(p, k, t) { note('press', p, k, Math.round(t)); }, skip() { note('skip'); busy = false; },
};
window.app = app;
function game(mode = Q.has('two') ? 'two' : 'one', a = 'rabbit', b = 'goose') { const cpu = mode === 'two' ? 0 : 2; app.game = { mode, players: [{ friend: a, name: a, cpu: 0 }, { friend: b, name: b, cpu }], friends: [a, b], cpu, song: 'dash', theme: 'bathroom', track: null }; }
function play(name) {
  const [r, learn, words] = STATES[name](); save.seen = learn || fresh ? {} : Object.fromEntries(LESSONS.map((k) => [k, 9])); if (learn) for (const k of LESSONS) if (!learn.includes(k)) save.seen[k] = 9;
  busy = name === 'finish'; app.race = r; app.paused = false; const at = [0, 1].map((p) => ({ ...L.strips[p], get scroll() { return r.runners[p].pos * L.strips[p].beatPx - L.strips[p].runnerX; } }));
  app.stage = { get layout() { return L; }, strips: at, state: { get busy() { return busy; } }, fx: { texts: [] } }; if (L.gap) Object.assign(L.gap, { al: r.state.gap ? 1 : 0, lead: r.state.gap, text: '+' + r.state.gap, leader: r.state.leader, k: 1 });
  ui.show('title'); ui.show('play', app.game); app.stage.fx.texts = texts = words ? words(L) : []; if (name !== 'count') { ui.update(r, app.stage, 0); for (const p of [0, 1]) ui.input.did[p].jump = 1; } for (let i = 0; i < (busy ? 120 : 2); i++) ui.update(r, app.stage, 1 / 60); frame(0.016);
}
const result = (o) => ({ mode: 'one', players: app.game.players, friends: app.game.friends, song: 'dash', cpu: 2, winner: 0, won: true, gap: 3, runners: [{ clean: 61, best: 22, trips: 2, snacks: 9 }, { clean: 48, best: 13, trips: 5, snacks: 7 }], best: {}, ...o });
function go(name) {
  for (const b of $('bar').querySelectorAll('button')) b.classList.toggle('on', b.textContent === name); document.querySelector('.ru-wipe').hidden = true; texts = []; busy = false; app.paused = false;
  game(); if (STATES[name]) return play(name); if (name === 'pause') { play('play'); app.pause(true); return; } if (name.startsWith('wipe')) { play('play'); ui.still(+name.split(' ')[1], 1.4); return; }
  const R = { won: {}, lost: { winner: 1, won: false }, 'two won': { mode: 'two', winner: 1, won: false }, offer: {} }[name];
  if (R) { play('play'); if (name === 'offer') { save.seen.timing = 0; Object.defineProperty(ui.input, 'habit', { configurable: true, value: { n: 40, ms: 70, steady: true } }); } ui.show('result', result(R)); return; }
  app.race = null; ui.show('title'); app.game = null; if (name === 'one' || name === 'two') ui.show('setup', { mode: name }); else ui.show(name); if (name === 'loading') ui.progress(0.45, 'Baking the plungers'); frame(0);
}
let L = null; const ui = createUI(app); app.ui = ui; window.go = go; window.ui = ui;

const ov = $('overlay'), g = ov.getContext('2d'), gl = $('gl'), bg = gl.getContext('2d');
function makeLayout() { if (layoutM && layoutM.createLayout) return layoutM.createLayout(); const h = VIEW.h / 2; return { upright: VIEW.h > VIEW.w, strips: [0, 1].map((p) => ({ x: 0, y: p * h, w: VIEW.w, h, runnerX: 300, beatPx: 180, laneY: [0.62, 0.76, 0.9].map((k) => p * h + h * k) })), names: [], guts: [], gap: { x: VIEW.w / 2, y: h } }; }
function layout() {      // as js/main.js does it
  const bar = Q.has('bare') ? 0 : 54, W = innerWidth, H = innerHeight - bar, up = H > W * 1.15, v = app.view; VIEW.w = up ? 900 : 1600; VIEW.h = up ? Math.min(2000, Math.max(1035, Math.round(900 * H / W))) : 900;
  const s = Math.min(W / VIEW.w, H / VIEW.h), w = Math.floor(VIEW.w * s), h = Math.floor(VIEW.h * s), S = $('sheet').style; document.documentElement.classList.toggle('is-upright', up);
  Object.assign(v, { upright: up, left: (W - w) / 2, top: (H - h) / 2, width: w, height: h, scale: w / VIEW.w, dpr: Math.min(2, devicePixelRatio || 1) }); S.width = w + 'px'; S.height = h + 'px'; S.left = v.left + 'px'; S.top = v.top + 'px'; S.setProperty('--u', v.scale + 'px');
  ov.width = w * v.dpr; ov.height = h * v.dpr; gl.width = VIEW.w; gl.height = VIEW.h; L = makeLayout(); ui.resize();
}
addEventListener('resize', () => { layout(); frame(0); });
function scene(r) {
  const T = THEMES.bathroom; L.strips.forEach((S, p) => {
    bg.fillStyle = `rgb(${T.sky[p]})`; bg.fillRect(S.x, S.y, S.w, S.h); bg.fillStyle = `rgb(${T.dirt})`; bg.fillRect(S.x, S.laneY[0] - 40, S.w, S.y + S.h); bg.strokeStyle = '#8d4552'; bg.lineWidth = 4; for (const y of S.laneY) { bg.beginPath(); bg.moveTo(0, y + 8); bg.lineTo(S.w, y + 8); bg.stroke(); }
    const q = r.runners[p], X = (t) => S.runnerX + (t.beat - q.pos) * (t.rate || 1) * S.beatPx; for (const t of r.things[p]) for (const l of t.lane < 0 ? [0, 1, 2] : [t.lane]) { const k = THINGS[t.kind]; bg.fillStyle = t.kind === 'snack' ? '#fabc34' : '#f4eee0'; bg.fillRect(X(t) - k.w / 2, S.laneY[l] - k.h - (k.high || 0), k.w * (t.len || 1), k.h); }
    bg.fillStyle = p ? '#289a9c' : '#f0227a'; bg.fillRect(S.runnerX - 30, S.laneY[q.lane] - 150, 60, 150);
  });
}
function frame(dt) {
  const r = app.race, v = app.view; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); g.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);
  if (!r) { bg.clearRect(0, 0, VIEW.w, VIEW.h); return; } bg.clearRect(0, 0, VIEW.w, VIEW.h); scene(r); ui.update(r, app.stage, app.paused ? 0 : dt); ui.overlay(g, r, app.stage, v);
}
window.tick = (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60); };
for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => { if (ui.key(e)) e.preventDefault(); });
if (Q.has('bare')) $('bar').style.display = 'none';
for (const n of [...MENUS, ...Object.keys(STATES)]) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => go(n); $('bar').append(b); } $('bar').append(log);
layout(); go(Q.get('s') || 'title');
// the friends' real portraits, if the figure module works on its own
if (!Q.has('plain')) import('../js/figure/index.js').then((m) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('webgl2'); if (!x || !m.createFigures) return; app.figures = m.createFigures(x); ui.refresh(); }).catch((e) => console.warn('no portraits', e));
if (!Q.has('manual')) { let last = 0; const loop = (t) => { requestAnimationFrame(loop); frame(Math.min(0.05, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); }
