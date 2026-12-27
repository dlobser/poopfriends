// Every screen and HUD state of js/ui with a made-up app, match and save; the layout is the stage's own (js/stage/layout.js) if it is there.
// ?s=<state> picks one, &bare hides the bar, &manual stops the clock (window.tick(n) steps it), &fresh an empty save, &two two players, &plain no real portraits.
// Hands can be tried too: with a finger or keys on 'play', what the game would hear is logged (window.calls).
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
import { foodSVG } from '../js/ui/art.js';
const { VIEW, BOARD, ANIMALS, FOOD_IDS, MATCH, THEMES } = catalog, Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const log = document.createElement('span'); log.id = 'log'; window.calls = [];
const note = (...a) => { const s = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' '); window.calls.push(s); log.textContent = s.slice(0, 110); };
const layoutM = await import('../js/stage/layout.js').catch(() => null);

const fresh = Q.has('fresh'), save = { ladder: fresh ? {} : { rabbit: 3, cow: 7 }, vol: { music: 0.6, fx: 0.8 }, quality: 1, keys: null, seen: fresh ? {} : { basics: 1, tank: 1, wet: 1, crust: 1, cube: 1, chain: 1, danger: 1 }, last: { friend: 'rabbit', friend2: 'cow', mode: 'one' } };
function makeLayout() {
  if (layoutM && layoutM.createLayout) return layoutM.createLayout();
  const up = VIEW.h > VIEW.w, W = VIEW.w, H = VIEW.h, w = (x, y, cell) => ({ x, y, cell, w: cell * 6, h: cell * 12 });
  return up ? { upright: true, wells: [w(60, H - 150 - 1080, 90), w(620, 90, 41)], portraits: [], tanks: [], next: [], pips: [], names: [] } : { upright: false, wells: [w(64, 148, 60), w(W - 424, 148, 60)], portraits: [], tanks: [], next: [], pips: [], names: [] };
}
/** a board from rows, top first: r y g b d foods, k crust, q cube; wet: units on each column */
function board(rows, o = {}) {
  const C = BOARD.cols, cells = new Uint8Array((BOARD.rows + BOARD.hidden) * C), h = new Uint8Array(C), v = { r: 1, y: 2, g: 3, b: 4, d: 5, k: 8, q: 9 };
  rows.slice().reverse().forEach((s, r) => [...s].forEach((ch, c) => { if (v[ch]) { cells[r * C + c] = v[ch]; h[c] = Math.max(h[c], r + 1); } }));
  return { cols: C, rows: BOARD.rows, hidden: BOARD.hidden, cells, ids: new Int32Array(cells.length), h, wet: new Uint16Array(o.wet || C), dry: new Float32Array(C), tank: 0, aim: -1, pair: { col: 2, row: 8.4, rot: 0, a: 1, b: 3 }, next: [[1, 2], [3, 4]], phase: 'drop', chain: 0, score: 1240, sent: 22, cleared: 31, best: 3, danger: 0.1, submerged: 0, ...o, ...(o.wet ? { wet: new Uint16Array(o.wet) } : {}) };
}
const LOW = ['r.....', 'rg..b.', 'gyb.by'], MID = ['...k..', 'r..kq.', 'rg.yb.', 'gybrby', 'yybgrg'];
function match(state = {}, a = {}, b = {}) { return { state: { phase: 'play', round: 1, wins: [0, 0], winner: null, champion: null, time: 12, pairs: 8, level: 1, ...state }, boards: [board(MID, a), board(LOW, { score: 860, ...b })], events: [], players: app.game.players }; }
const text = (x, y, t, kind, k = 0.4) => ({ x, y, text: t, kind, t: k });
let texts = [], busy = false;
/** what is on: [match, events to send, texts] */
const STATES = {
  count: () => [match({ phase: 'ready' }), [], (L) => [text(L.card ? L.card.x : 800, L.card ? L.card.y : 300, '3', 'count')]],
  play: () => [match()], chain: () => [match({}, { chain: 3 }), [], (L) => [text(L.wells[0].x + 180, L.wells[0].y + 300, 'x3', 'chain'), text(L.wells[1].x + 100, L.wells[1].y + 200, 'x5', 'chain'), text(L.wells[0].x + 240, L.wells[0].y + 420, '+18', 'send')]],
  tanks: () => [match({}, { tank: 9 }, { tank: 38 })],
  'l move': () => [match(), 'basics'], 'l turn': () => [match(), 'basics', null, { left: 1 }], 'l drop': () => [match(), 'basics', null, { left: 1, cw: 1 }], 'l four': () => [match(), 'basics', null, { left: 1, cw: 1, drop: 1 }], 'l gone': () => [match(), 'basics', null, { left: 1 }, [{ type: 'digest', p: 0, step: 1 }]],
  'l tank': () => [match({}, { tank: 14 }), 'tank', null, {}, [{ type: 'send', p: 1, to: 0, units: 14 }]], 'l wet': () => [match({}, { wet: [0, 6, 6, 0, 0, 0] }), 'wet', null, {}, [{ type: 'pour', p: 0, kind: 'wet', units: 12 }]], 'l crust': () => [match(), 'crust', null, {}, [{ type: 'skin', p: 0, col: 3 }]], 'l cube': () => [match(), 'cube', null, {}, [{ type: 'land', p: 0, kind: 'cube' }]], 'l danger': () => [match({}, { danger: 0.8 }), 'danger', null, {}, [{ type: 'dangeron', p: 0 }]],
  ceremony: () => [match({ phase: 'roundover', winner: 0 })],
};
const MENUS = ['loading', 'title', 'one', 'two', 'pause', 'won', 'lost', 'top', 'two won', 'how', 'settings', 'keys', 'wipe .7'];

const app = {
  catalog, params: Q, save, saveNow() {}, debug: true, match: null, stage: null, game: null, art: null, figures: null, audio: null, view: { scale: 1, dpr: 1 }, paused: false,
  ladderOf: (f) => MATCH.ladder.map((q, i) => ({ friend: q, cpu: MATCH.ladderCpu[i] })).filter((o) => o.friend !== f),
  setVolume(k, v) { note('setVolume', k, v); save.vol[k] = v; }, setQuality(q) { note('setQuality', q); save.quality = q; },
  async start(o) { note('start', o); game(o.mode, o.friends[0], o.friends[1] || 'goose'); play('play'); return app.match; }, async rematch() { note('rematch'); play('play'); return app.match; }, async nextRung() { note('nextRung'); play('play'); return app.match; },
  menu(s = 'title') { note('menu', s); app.match = app.stage = app.game = null; ui.show(s); }, pause(on) { note('pause', on); app.paused = on; ui.show(on ? 'pause' : 'play', app.game); },
  press(p, k, d) { note('press', p, k, d); }, skip() { note('skip'); busy = false; },
};
window.app = app;
function game(mode = Q.has('two') ? 'two' : 'one', a = 'rabbit', b = 'goose') { const cpu = mode === 'two' ? 0 : 1; app.game = { mode, players: [{ friend: a, name: a, cpu: 0 }, { friend: b, name: b, cpu }], friends: [a, b], cpu, rung: mode === 'two' ? -1 : 2, theme: 'bathroom', ladder: app.ladderOf(a) }; }
function play(name) {
  if (!app.game) game(); const [m, learn, words, did, events] = STATES[name](); if (typeof learn === 'string') delete save.seen[learn]; busy = name === 'ceremony';
  app.match = m; app.paused = false; app.stage = { get layout() { return L; }, state: { get busy() { return busy; } }, fx: { texts } }; ui.show('title'); ui.show('play', app.game); frame(0); Object.assign(ui.input.did[0], did || {});
  texts = words ? words(L) : []; app.stage.fx.texts = texts; if (events) ui.handle(events, m, app.stage); for (let i = 0; i < (busy ? 120 : 2); i++) ui.update(m, app.stage, 1 / 60); if (name === 'play') for (let i = 0; i < 400; i++) ui.update(m, app.stage, 1 / 60); frame(0.016);
}
const result = (o) => ({ mode: 'one', players: app.game.players, friends: app.game.friends, rung: 2, ladder: app.game.ladder, champion: 0, wins: [2, 1], won: true, hasNext: true, top: false, rounds: [0, 1, 0], sent: [186, 122], best: [4, 2], score: [5120, 3300], cleared: [94, 71], ...o });
function go(name) {
  for (const b of $('bar').querySelectorAll('button')) b.classList.toggle('on', b.textContent === name); document.querySelector('.bu-wipe').hidden = true; texts = []; busy = false; app.paused = false;
  game(); if (STATES[name]) return play(name); if (name === 'pause') { play('play'); app.pause(true); return; } if (name.startsWith('wipe')) { play('play'); ui.still(+name.split(' ')[1], 1.4); return; }
  const R = { won: {}, lost: { champion: 1, won: false, wins: [0, 2], hasNext: false }, top: { hasNext: false, top: true, rung: 6 }, 'two won': { mode: 'two', champion: 1, won: false, wins: [1, 2], hasNext: false } }[name];
  if (R) { play('play'); ui.show('result', result(R)); return; }
  app.match = null; ui.show('title'); app.game = null; if (name === 'one' || name === 'two') ui.show('setup', { mode: name }); else ui.show(name); if (name === 'loading') ui.progress(0.45, 'Baking the elephant'); frame(0);
}
const ui = createUI(app); app.ui = ui; window.go = go; window.ui = ui;

let L = null; const ov = $('overlay'), g = ov.getContext('2d'), gl = $('gl'), bg = gl.getContext('2d');
function layout() {      // as js/main.js does it
  const bar = Q.has('bare') ? 0 : 54, W = innerWidth, H = innerHeight - bar, up = H > W * 1.15, v = app.view; VIEW.w = up ? 900 : 1600; VIEW.h = up ? Math.min(2000, Math.max(1035, Math.round(900 * H / W))) : 900;
  const s = Math.min(W / VIEW.w, H / VIEW.h), w = Math.floor(VIEW.w * s), h = Math.floor(VIEW.h * s), S = $('sheet').style; document.documentElement.classList.toggle('is-upright', up);
  Object.assign(v, { upright: up, left: (W - w) / 2, top: (H - h) / 2, width: w, height: h, scale: w / VIEW.w, dpr: Math.min(2, devicePixelRatio || 1) }); S.width = w + 'px'; S.height = h + 'px'; S.left = v.left + 'px'; S.top = v.top + 'px'; S.setProperty('--u', v.scale + 'px');
  ov.width = w * v.dpr; ov.height = h * v.dpr; gl.width = VIEW.w; gl.height = VIEW.h; L = makeLayout(); ui.resize();
}
addEventListener('resize', () => { layout(); frame(0); });
const pics = {}; for (const k of [...FOOD_IDS, 'crust', 'cube']) { const i = pics[k] = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(foodSVG(k).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ')); i.onload = () => frame(0); }
function scene(m) {
  const T = THEMES.bathroom, gr = bg.createLinearGradient(0, 0, 0, VIEW.h); gr.addColorStop(0, `rgb(${T.sky[0]})`); gr.addColorStop(1, `rgb(${T.sky[1]})`); bg.fillStyle = gr; bg.fillRect(0, 0, VIEW.w, VIEW.h);
  const box = (r, c) => { if (!r) return; bg.fillStyle = c; bg.beginPath(); bg.roundRect(r.x, r.y, r.w, r.h, 12); bg.fill(); }; for (const r of L.portraits || []) box(r, '#fabc34'); for (const r of L.next || []) box(r, '#e9ddc6'); for (const r of L.tanks || []) box(r, '#187679');
  for (const p of L.pips || []) for (let i = 0; i < 2; i++) { bg.fillStyle = '#fff'; bg.beginPath(); bg.arc(p.x + i * (p.dx || 50), p.y, 20 * (p.k || 1), 0, 7); bg.fill(); }
  L.wells.forEach((w, p) => { box(w, '#2c2330'); const b = m.boards[p], c = w.cell, at = (v, col, row) => { const k = v === 8 ? 'crust' : v > 8 ? 'cube' : FOOD_IDS[v - 1]; if (pics[k] && pics[k].complete) bg.drawImage(pics[k], w.x + col * c + 2, w.y + w.h - (row + 1) * c + 2, c - 4, c - 4); };
    b.cells.forEach((v, i) => v && at(v, i % 6, Math.floor(i / 6))); at(b.pair.a, b.pair.col, b.pair.row); at(b.pair.b, b.pair.col, b.pair.row + 1); bg.fillStyle = 'rgba(122,74,42,.85)'; b.wet.forEach((u, i) => u && bg.fillRect(w.x + i * c, w.y + w.h - (b.h[i] + u / 4) * c, c, u / 4 * c)); });
}
function frame(dt) {
  const m = app.match, v = app.view; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); g.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);
  if (!m) { bg.clearRect(0, 0, VIEW.w, VIEW.h); return; } scene(m); ui.update(m, app.stage, app.paused ? 0 : dt); ui.overlay(g, m, app.stage, v);
}
window.tick = (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60); };
for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => { if (ui.key(e)) e.preventDefault(); });
if (Q.has('bare')) $('bar').style.display = 'none';
for (const n of [...MENUS, ...Object.keys(STATES)]) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => go(n); $('bar').append(b); } $('bar').append(log);
layout(); go(Q.get('s') || 'title');
// the friends' real portraits, if the figure module works on its own
if (!Q.has('plain')) import('../js/figure/index.js').then((m) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('webgl2'); if (!x || !m.createFigures) return; app.figures = m.createFigures(x); ui.refresh(); }).catch((e) => console.warn('no portraits', e));
if (!Q.has('manual')) { let last = 0; const loop = (t) => { requestAnimationFrame(loop); frame(Math.min(0.05, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); }
