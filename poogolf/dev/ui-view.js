// Every screen and HUD state of js/ui with a made-up app, world and save (30 holes on the card).
// ?s=<state> picks one, &bare hides the bar, &manual stops the clock (window.tick(n) steps it), &fresh an empty save, &first hole 1, &theme=kitchen.
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
const { VIEW, GOLF, scoreName, placeOf } = catalog, Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const log = document.createElement('span'); log.id = 'log'; window.calls = [];
const note = (...a) => { const s = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' '); window.calls.push(s); log.textContent = s.slice(0, 110); };

const HOLES = 30, PARS = [2, 3, 3, 4, 3, 5, 4, 3, 6], OFF = [0, -1, 0, 1, 0, -2, 2, 0, 1, -1, 0, 0, 3, -1, 0, 1, 0, 0, -1, 2, 0, 0, -1, 7, 0, 0, 1, -1, 0, 0];
const card = Array.from({ length: HOLES }, (_, i) => { const par = PARS[i % 9]; return { n: i + 1, par, strokes: i === 9 ? 1 : par + OFF[i], gaveUp: OFF[i] === 7 }; });
const blank = Q.has('fresh') || Q.has('first'), sum = (k) => card.reduce((a, c) => a + c[k], 0);
const save = { seed: 5, hole: blank ? 1 : HOLES + 1, animal: 'rabbit', strokes: 0, total: blank ? { holes: 0, strokes: 0, par: 0 } : { holes: HOLES, strokes: sum('strokes'), par: sum('par') }, aces: 1, run: 2, bestRun: 6, bestNine: -2, card: blank ? [] : card, vol: { music: 0.6, fx: 0.8 }, quality: 1 };

function world(state = {}, cam = {}) {
  const theme = Q.get('theme') || placeOf(save.hole), par = 3;
  return {
    theme, level: { theme, par }, W: 4200, H: 1500, cam: { x: 1200, y: 1040, zoom: VIEW.w > VIEW.h ? 0.84 : 0.69, ...cam }, events: [], items: [], itemN: 0, fx: { texts: [], ponds: [{ x0: 1500, x1: 1900, y: 1170, depth: 120 }] }, figures: [{ id: save.animal, x: 700, y: 1150, face: -1, pose: 'bend', pull: 0 }],
    state: { phase: 'aim', n: save.hole, par, strokes: 2, lie: { x: 700, y: 1150 }, from: 'lie', cup: { x: 3300, y: 1080 }, dist: 2600, held: [], fed: [], last: null, canGiveUp: false, result: null, done: false, look: false, time: 3, ...state },
    useFood(i) { note('useFood', i); const s = this.state; if (s.held[i] == null || s.fed.length > 1) return false; s.fed.push(s.held.splice(i, 1)[0]); return true; }, look() { this.state.look = !this.state.look; note('look', this.state.look); return this.state.look; },
    snapshot() { return {}; }, wheel() {}, key() {}, pointer() {}, step() {},
  };
}
const res = (strokes, par, gaveUp = false) => ({ phase: 'holed', strokes, par, result: { strokes, par, diff: strokes - par, name: scoreName(strokes, par), gaveUp } });
const STATES = {
  tee: () => world({ strokes: 0, from: 'tee' }), aim: () => world(), snacks: () => world({ held: ['chili', 'magnet', 'marshmallow'] }), fed: () => world({ held: ['magnet'], fed: ['chili'] }), won: () => { const w = world(); setTimeout(() => { ui.handle([{ type: 'food', id: 'gum', x: 1200, y: 800 }], w); w.state.held = ['gum']; frame(0.016); }, 60); return w; },
  pull: () => { const w = world({ phase: 'pull' }); w.figures[0].pull = 1; return w; }, flight: () => { const w = world({ phase: 'flight' }, { y: 500 }); w.fx.texts = [{ x: 1200, y: 500, text: 'Bonk!', kind: 'trick', t: 0.4 }]; return w; }, near: () => world({ dist: 700 }, { x: 3000 }), above: () => world({ cup: { x: 1300, y: -400 }, dist: 1600 }),
  look: () => world({ look: true }, { x: 2100, y: 800, zoom: 0.36 }), water: () => world({ last: 'water' }), far: () => world({ last: 'far', from: 'tee' }), lost: () => world({ last: 'lost' }), stuck: () => world({ last: 'stuck' }), giveUp: () => world({ strokes: 9, canGiveUp: true, held: ['gum'] }),
  ace: () => world(res(1, 3)), royal: () => world(res(2, 5)), flusher: () => world(res(2, 3)), regular: () => world(res(3, 3)), skid: () => world(res(4, 3)), plumber: () => world(res(8, 3)), gaveUp: () => world(res(10, 3, true)),
};
const MENUS = ['loading', 'title', 'sure', 'card', 'nine', 'how', 'settings', 'pause', 'wipe .3', 'wipe .7', 'wipe 1', 'intro', 'wipe!'];

const app = {
  catalog, params: Q, save, saveNow() {}, debug: true, world: null, golf: null, art: null, figures: null, audio: null, view: { scale: 1, dpr: 1 }, paused: false,
  setVolume(k, v) { note('setVolume', k, v); save.vol[k] = v; }, setQuality(q) { note('setQuality', q); save.quality = q; }, setAnimal(a) { note('setAnimal', a); save.animal = a; if (app.world) app.world.figures[0].id = a; return true; },
  async play() { note('play'); play('tee'); return app.world; }, async newCourse() { note('newCourse'); Object.assign(save, { hole: 1, card: [], total: { holes: 0, strokes: 0, par: 0 }, run: 0 }); play('tee'); return app.world; }, giveUp() { note('giveUp'); play('gaveUp'); },
  menu(s = 'title') { note('menu', s); app.world = app.golf = null; ui.show(s); }, pause(on) { note('pause', on); app.paused = on; ui.show(on ? 'pause' : 'play', app.golf); },
  toScreen(x, y) { const c = app.world ? app.world.cam : { x: 0, y: 0, zoom: 1 }; return [VIEW.w / 2 + (x - c.x) * c.zoom, VIEW.h / 2 + (y - c.y) * c.zoom]; },
};
window.app = app;
function play(name) { const w = STATES[name](); app.world = w; app.paused = false; app.golf = { hole: save.hole, par: w.state.par, name: Q.get('name') || 'The Soggy Dogleg', place: w.theme, level: w.level }; ui.show('play', app.golf); frame(0); if (!ui.wiping) for (let i = 0; i < 160 && name !== 'tee' && name !== 'won'; i++) ui.update(w, 1 / 60); frame(0.016); }
function go(name) {
  for (const b of $('bar').querySelectorAll('button')) b.classList.toggle('on', b.textContent === name); document.querySelector('.pg-wipe').hidden = true;
  if (STATES[name]) return play(name);
  if (name === 'pause') { play('aim'); app.pause(true); return; } if (name === 'intro') { play('aim'); ui.show('title'); play('tee'); return; }
  if (name.startsWith('wipe .') || name === 'wipe 1') { play('aim'); ui.still(+name.split(' ')[1], 1.4); return; } if (name === 'wipe!') { play('aim'); ui.wipe(true).then(() => new Promise((r) => setTimeout(r, 200))).then(() => { play('tee'); return ui.wipe(false); }).then(() => note('wiped')); return; }
  app.world = null; if (name === 'nine') { ui.show('card', { nine: true, next: 'kitchen', from: 19 }); return; }
  ui.show(name === 'sure' ? 'title' : name); if (name === 'sure') document.querySelector('[data-act=new]').click(); if (name === 'loading') ui.progress(0.45, 'Baking the elephant'); frame(0);
}
const ui = createUI(app); app.ui = ui; window.go = go; window.ui = ui;

const ov = $('overlay'), g = ov.getContext('2d'), gl = $('gl'), bg = gl.getContext('2d');
function layout() {      // as js/main.js does it
  const bar = Q.has('bare') ? 0 : 54, W = innerWidth, H = innerHeight - bar, up = H > W * 1.15, v = app.view; VIEW.w = up ? 900 : 1600; VIEW.h = up ? Math.min(2000, Math.max(1035, Math.round(900 * H / W))) : 900;
  const s = Math.min(W / VIEW.w, H / VIEW.h), w = Math.floor(VIEW.w * s), h = Math.floor(VIEW.h * s), S = $('sheet').style; document.documentElement.classList.toggle('is-upright', up);
  Object.assign(v, { upright: up, width: w, height: h, scale: w / VIEW.w, dpr: Math.min(2, devicePixelRatio || 1) }); S.width = w + 'px'; S.height = h + 'px'; S.left = (W - w) / 2 + 'px'; S.top = (H - h) / 2 + 'px'; S.setProperty('--u', v.scale + 'px');
  ov.width = w * v.dpr; ov.height = h * v.dpr; gl.width = VIEW.w; gl.height = VIEW.h; ui.resize();
}
addEventListener('resize', () => { layout(); frame(0); });
function scene(w) {
  const T = catalog.THEMES[w.theme], css = (c) => `rgb(${c})`, gr = bg.createLinearGradient(0, 0, 0, VIEW.h); gr.addColorStop(0, css(T.sky[0])); gr.addColorStop(1, css(T.sky[1])); bg.fillStyle = gr; bg.fillRect(0, 0, VIEW.w, VIEW.h);
  const box = (x, y, ww, h, c) => { const [a, b] = app.toScreen(x, y), z = w.cam.zoom; bg.fillStyle = c; bg.beginPath(); bg.roundRect(a, b, ww * z, h * z, 10 * z); bg.fill(); };
  box(-3000, 1150, 11000, 2600, css(T.crust)); box(-3000, 1175, 11000, 2600, css(T.dirt)); box(1500, 1165, 400, 120, '#35b3b0'); const f = w.figures[0]; box(f.x - 35, f.y - 150, 70, 150, '#ead9cb');
  const c = w.state.cup; box(c.x - 70, c.y, 140, 70, '#f4eee0'); box(c.x - 4, c.y - 210, 8, 215, '#7a4524'); box(c.x, c.y - 208, 60, 44, '#fbf5e8');
}
function frame(dt) {
  const w = app.world, v = app.view; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); g.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);
  if (!w) { bg.clearRect(0, 0, VIEW.w, VIEW.h); return; } scene(w); ui.update(w, dt); ui.overlay(g, w, v);
}
window.tick = (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60); };
addEventListener('keydown', (e) => { if (ui.key(e)) { e.preventDefault(); return; } note('to the world', e.code); if (/^Digit[1-3]$/.test(e.code) && app.world) app.world.useFood(+e.code[5] - 1); if (/^(Escape|KeyP)$/.test(e.code) && app.world) app.pause(!app.paused); });
if (Q.has('bare')) $('bar').style.display = 'none';
for (const n of [...MENUS, ...Object.keys(STATES)]) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => go(n); $('bar').append(b); } $('bar').append(log);
layout(); go(Q.get('s') || 'title');
// the golfers' real portraits, if the figure module works on its own
if (!Q.has('plain')) import('../js/figure/index.js').then((m) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('webgl2'); if (!x || !m.createFigures) return; app.figures = m.createFigures(x); ui.refresh(); }).catch((e) => console.warn('no portraits', e));
if (!Q.has('manual')) { let last = 0; const loop = (t) => { requestAnimationFrame(loop); frame(Math.min(0.05, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); }
