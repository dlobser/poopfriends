// Every screen of js/ui with a made-up app and made-up worlds. ?s=<state> picks one, &bare hides the bar, &manual stops the
// clock (window.tick(n) steps it), &first makes it the first level, &longnames, &fresh an empty save, &many 28 levels.
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const log = document.createElement('span'); log.id = 'log';
window.calls = [];
const note = (...a) => { const s = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' '); window.calls.push(s); log.textContent = s.slice(0, 110); };

const NAMES = ['First Flush', 'Second Floor', 'Soap Opera', 'Lid Problem', 'Bath Time', 'Soup of the Day', 'Fridge Raid', 'Toast', 'Pan Handle', 'The Shed', 'Compost', 'Garden Party', 'Wasps', 'Down the Drain', 'Rat Run', 'Pipe Dream', 'The Big Pipe'];
const N = Q.has('many') ? 28 : 17;
const levels = Array.from({ length: N }, (_, i) => ({ id: 'L' + i, name: NAMES[i % NAMES.length], theme: catalog.THEME_IDS[Math.min(3, Math.floor(i / (N / 4)))], W: 2400, H: 1100, sling: { x: 420, y: 800 }, rolls: [8000, 14000, 21000], hint: i ? 'Bounce it off the pink pad.' : 'Lob one into the toilet.' }));
const save = { levels: {}, vol: { music: 0.6, fx: 0.8 }, quality: 1 };
if (!Q.has('fresh')) for (let i = 0; i < 7; i++) save.levels['L' + i] = { stars: [3, 2, 1, 3, 2, 0, 1][i], best: 9000 + i * 2100, cleared: true };

function world(mode, state, level = levels[Q.has('first') ? 0 : 3]) {
  const wars = mode === 'wars';
  const w = {
    mode, level, theme: level.theme, W: level.W, H: level.H, cam: { x: 960, y: 640, zoom: 0.82 }, events: [], itemN: 0, items: [],
    fx: { texts: [], dots: { n: 0, xy: [] } },
    figures: wars ? [{ id: 'goose', x: 420, y: 900, face: 1, scale: 1, player: 0, pull: 0 }, { id: 'cow', x: 1560, y: 900, face: -1, scale: 1, player: 1, pull: 0 }] : [{ id: 'rabbit', x: 340, y: 900, face: 1, scale: 1, player: 0, pull: 0 }],
    state: { phase: 'aim', turn: 0, shot: 1, time: 3, queue: [['rabbit', 'wombat', 'penguin'], ['rabbit', 'wombat', 'cow', 'hippo']], shooter: 'rabbit', score: [12450, 9800], combo: 0, held: [['chili', 'marshmallow'], ['gum']], fed: [], toilets: { total: 4, used: 1 }, stars: 0, best: 18000, trick: { ready: false, left: 0 }, canSkip: false, winner: null,
      hp: [72, 28], xp: [170, 95], rank: [2, 1], perks: [{ chili: 2, gum: 1, coffee: 1, lemon: 3, nut: 1 }, { magnet: 1 }], cards: null, wind: 150, round: 2, rounds: [1, 0], walkLeft: 140, ...state },
    useFood(i) { note('useFood', i); const h = this.state.held[this.state.turn]; if (h[i] == null || this.state.fed.length > 1) return false; this.state.fed.push(h.splice(i, 1)[0]); return true; },
    pickCard(i) { note('pickCard', i, this.state.cards[i]); const p = this.state.perks[this.state.turn], id = this.state.cards[i]; p[id] = (p[id] || 0) + 1; this.state.cards = null; this.state.phase = 'aim'; },
    wheel(d) { note('wheel', d); this.cam.zoom = Math.max(0.5, Math.min(1.6, this.cam.zoom * Math.exp(-d / 900))); },
    key(c, down) { note('key', c, down); this.walk = down ? c : ''; },
    pointer() {}, step() {},
  };
  return w;
}
const P2 = [{ animal: 'goose', name: 'Player 1', cpu: 0 }, { animal: 'cow', name: 'Player 2', cpu: 0 }], PC = [{ animal: 'goose', name: 'You', cpu: 0 }, { animal: 'cow', name: 'Computer', cpu: 2 }];
const T = (x, y, text, kind, player = 0) => ({ x, y, text, kind, t: 0, player });
const flying = (w) => { w.items = [{ s: 'poo.rabbit', x: 900, y: 520, layer: 2 }]; w.itemN = 1; return w; };
/* name -> [mode, world, players, what to show on top, its data, texts] */
const STATES = {
  aim: () => ['solo', world('solo', {})],
  noFood: () => ['solo', world('solo', { held: [[], []], shot: 0 })],
  pull: () => { const w = world('solo', { phase: 'pull' }); w.figures[0].pull = 0.6; return ['solo', w]; },
  flight: () => ['solo', flying(world('solo', { phase: 'flight', trick: { ready: true, left: 1 }, combo: 4 })), null, null, null, true],
  settle: () => ['solo', world('solo', { phase: 'settle', canSkip: true })],
  intro: () => ['solo', world('solo', { phase: 'intro', shot: 0, shooter: null, score: [0, 0], held: [[], []] })],
  won: () => ['solo', world('solo', { phase: 'won', toilets: { total: 4, used: 4 }, score: [22340, 0], stars: 3 }), null, 'result', { won: true, stars: 3, hasNext: true, best: 22340, isBest: true }],
  won1: () => ['solo', world('solo', { phase: 'won', toilets: { total: 4, used: 4 }, score: [11200, 0], stars: 1 }), null, 'result', { won: true, stars: 1, hasNext: false, best: 18000, isBest: false }],
  lost: () => ['solo', world('solo', { phase: 'lost', toilets: { total: 4, used: 2 }, score: [6120, 0] }), null, 'result', { won: false, stars: 0, hasNext: true, best: 18000, isBest: false }],
  turns1: () => ['turns', world('turns', {}), P2],
  turns2: () => ['turns', world('turns', { turn: 1, shooter: 'wombat' }), P2],
  turnsEnd: () => ['turns', world('turns', { phase: 'over', winner: 1, score: [12450, 15800] }), P2, 'result', { winner: 1, hasNext: true }],
  wars1: () => ['wars', world('wars', { phase: 'aim', score: [0, 0] }), P2],
  wars2: () => ['wars', world('wars', { phase: 'aim', turn: 1, wind: -60, held: [[], []] }), P2, null, null, 'wars'],
  cards: () => ['wars', world('wars', { phase: 'cards', cards: ['chili', 'prune', 'sprinkles'] }), P2],
  cards2: () => ['wars', world('wars', { phase: 'cards', turn: 1, cards: ['nugget', 'magnet', 'lemon'] }), P2],
  cpu: () => ['wars', world('wars', { phase: 'aim', turn: 1 }), PC],
  warsEnd: () => ['wars', world('wars', { phase: 'over', winner: 0, rounds: [2, 1] }), PC, 'result', { winner: 0 }],
  draw: () => ['turns', world('turns', { phase: 'over', winner: -1, score: [9800, 9800] }), P2, 'result', { winner: -1, hasNext: false }],
};
const MENUS = ['loading', 'title', 'levels', 'setup', 'how', 'settings', 'pause'];

const app = {
  catalog, params: Q, save, saveNow() {}, levels, world: null, play: null, result: null, art: null, figures: null, audio: null, view: { scale: 1, dpr: 1 },
  setVolume(k, v) { note('setVolume', k, v); save.vol[k] = v; }, setQuality(q) { note('setQuality', q); save.quality = q; },
  async start(o) { note('start', o); await new Promise((r) => setTimeout(r, 500)); const m = o.mode; go(m === 'solo' ? 'noFood' : m === 'turns' ? 'turns1' : o.players[1].cpu ? 'cpu' : 'wars1', o.players); return app.world; },
  retry() { note('retry'); return app.start({ mode: app.play.mode, index: app.play.index, players: app.play.players }); }, next() { note('next'); return app.start({ mode: 'solo', index: 4 }); },
  menu(s = 'title') { note('menu', s); app.world = null; app.play = null; ui.show(s); }, pause(on) { note('pause', on); ui.show(on ? 'pause' : 'play', app.play); },
  toScreen(x, y) { const c = app.world ? app.world.cam : { x: 800, y: 450, zoom: 1 }; return [800 + (x - c.x) * c.zoom, 450 + (y - c.y) * c.zoom]; },
};
window.app = app;
if (Q.has('art')) { const pic = (f) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = f; g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fill(); return c; }; app.art = { icons: new Proxy({}, { get: () => pic('#8a5a2c') }) }; app.figures = { portrait: () => pic('#ead9cb') }; }

let texts = null, clock = 0;
function go(name, players) {
  for (const b of $('bar').querySelectorAll('button')) b.classList.toggle('on', b.textContent === name);
  if (name === 'pause') { go('aim'); app.pause(true); return; }
  if (MENUS.includes(name)) { app.world = null; ui.show(name); if (name === 'loading') ui.progress(0.45, 'Baking the elephant'); return; }
  const [mode, w, P, top, data, tx] = STATES[name]();
  app.world = w; app.play = { mode, index: Q.has('first') ? 0 : 3, level: w.level, players: players && players[0].animal ? players : P || [{ name: 'Player 1', cpu: 0 }], theme: w.theme };
  texts = tx || null; clock = 0;
  ui.show('play', app.play);
  frame(0);
  if (tx) ui.handle([{ type: 'plop', x: 1300, y: 560, points: 6000, bounces: 2, swish: true }], w);
  if (top) { app.result = { mode, level: w.level, index: app.play.index, state: w.state, phase: w.state.phase, score: w.state.score.slice(), stars: 0, winner: null, hasNext: false, best: 0, isBest: false, ...data }; ui.show('result', app.result); }
}
const ui = createUI(app); app.ui = ui; window.go = go;

const ov = $('overlay'), g = ov.getContext('2d'), gl = $('gl'), bg = gl.getContext('2d');
function layout() {
  const bar = Q.has('bare') ? 0 : 54, s = Math.min(innerWidth / 1600, (innerHeight - bar) / 900), S = $('sheet').style, v = app.view;
  v.scale = s; v.dpr = Math.min(2, devicePixelRatio || 1);
  S.width = 1600 * s + 'px'; S.height = 900 * s + 'px'; S.left = (innerWidth - 1600 * s) / 2 + 'px'; S.top = (innerHeight - bar - 900 * s) / 2 + 'px'; S.setProperty('--u', s + 'px');
  ov.width = 1600 * s * v.dpr; ov.height = 900 * s * v.dpr; gl.width = 1600; gl.height = 900;
}
addEventListener('resize', () => { layout(); frame(0); });
function scene(w) {
  const T = catalog.THEMES[w.theme], gr = bg.createLinearGradient(0, 0, 0, 900), css = (c) => `rgb(${c})`;
  gr.addColorStop(0, css(T.sky[0])); gr.addColorStop(1, css(T.sky[1])); bg.fillStyle = gr; bg.fillRect(0, 0, 1600, 900);
  const box = (x, y, ww, h, c) => { const [a, b] = app.toScreen(x, y), z = w.cam.zoom; bg.fillStyle = c; bg.beginPath(); bg.roundRect(a, b, ww * z, h * z, 10); bg.fill(); };
  box(-2000, 900, 7000, 900, css(T.crust)); box(-2000, 925, 7000, 900, css(T.dirt));
  for (const f of w.figures) box(f.x - 35, f.y - 150, 70, 150, '#ead9cb');
  if (w.level.sling && w.mode !== 'wars') { box(412, 810, 16, 90, '#7a4524'); box(398, 782, 44, 36, '#68402a'); }
  for (const x of [1200, 1500]) box(x, 760, 110, 140, '#f4eee0');
  for (let i = 0; i < w.itemN; i++) box(w.items[i].x - 21, w.items[i].y - 21, 42, 42, '#68402a');
}
function frame(dt) {
  const w = app.world; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); g.setTransform(app.view.scale * app.view.dpr, 0, 0, app.view.scale * app.view.dpr, 0, 0);
  if (!w) { bg.clearRect(0, 0, 1600, 900); return; }
  clock += dt;
  if (texts) { const t = (clock / 2) % 1; w.fx.texts = texts === 'wars' ? [T(420, 700, '-34', 'damage'), T(1560, 660, '+25', 'heal', 1)] : [T(1300, 700, '6,000', 'toilet'), T(1000, 700, '120', 'score'), T(1100, 560, 'Combo x4', 'combo'), T(900, 420, 'Pellet storm', 'trick')]; w.fx.texts.forEach((x) => { x.t = t; }); }
  if (w.walk) { w.state.walkLeft = Math.max(0, w.state.walkLeft - 2); w.figures[w.state.turn].x += w.walk === 'KeyA' ? -2 : 2; }
  scene(w); ui.update(w, dt); if (ui.screen === 'play') ui.overlay(g, w, app.view);
}
window.tick = (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60); };
addEventListener('keydown', (e) => { if (ui.key(e)) { e.preventDefault(); return; } note('to the world', e.code); if (/^Digit[1-3]$/.test(e.code) && app.world) app.world.useFood(+e.code[5] - 1); if (e.code === 'Escape' && app.world) app.pause(true); });
if (Q.has('bare')) $('bar').hidden = true, $('bar').style.display = 'none';
for (const n of [...MENUS, ...Object.keys(STATES)]) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => go(n); $('bar').append(b); }
$('bar').append(log);
layout(); go(Q.get('s') || 'title');
if (!Q.has('manual')) { let last = 0; const loop = (t) => { requestAnimationFrame(loop); frame(Math.min(0.05, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); }
