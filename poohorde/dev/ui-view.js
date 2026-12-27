// Every screen and HUD state of js/ui with a made-up app, run and stage in the shapes of CONTRACT.md. ?s=<state> picks one, &two two players, &bare hides the
// bar, &manual stops the clock (window.tick(n) steps it), &fresh an empty save, &plain no real art or portraits, &touch as if a finger was used last.
// What the game would hear is in window.calls. In 'play' the made-up friends really walk by app.move; in 'break' cards really are taken.
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
const { VIEW, ANIMALS, WEAPONS, FOODS, WAVES } = catalog, Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), log = document.createElement('span'); log.id = 'log'; window.calls = [];
const note = (...a) => { const s = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' '); window.calls.push(s); log.textContent = s.slice(0, 90); };
const fresh = Q.has('fresh'), DONE = { walk: 9, full: 9, down: 9, trail: 9, corn: 9, level: 9, floor: 9, soak: 9, cards: 9, 'boss.plunger': 9, 'boss.sponge': 9, 'boss.washer': 9, 'boss.vacuum': 9 };
const save = { best: { wave: fresh ? 0 : 7, won: 0, kills: 812, covered: 0.6, time: 500 }, byFriend: fresh ? {} : { rabbit: { wave: 7, won: 0 }, cow: { wave: 12, won: 2 } }, vol: { music: 0, fx: 0 }, quality: 1, keys: null, seen: fresh ? {} : { ...DONE }, last: { friends: ['rabbit'], friend2: 'cow' }, runs: 3, run: null };
let two = Q.has("two");

const W = (id, level) => ({ id, level, cool: 0, on: false });
const P = (friend, x, y, o) => ({ friend, x, y, vx: 0, vy: 0, dirX: 1, dirY: 0, face: 1, moving: false, hp: 84, hpMax: 100, down: false, revive: 0, safe: 0, hurtT: 9, gut: 0.45, bigT: -1, weapons: [W(ANIMALS[friend].start, 3), W('flies', 1)], foods: { beans: 2, bran: 1 }, stats: {}, kills: 212, dealt: 9000, painted: 4000, color: 0x683e22, ...o });
const CARD = (kind, id, level, o) => { const T = kind === 'weapon' ? WEAPONS[id] : FOODS[id]; return { kind, id, level, isNew: level === 1, name: T.name, text: kind === 'weapon' ? T.up[level - 1] + (level > 1 ? ` Damage ${(T.dmg || T.dps)[level - 2]} to ${(T.dmg || T.dps)[level - 1]}.` : '') : T.text, rare: !!T.rare, ...o }; };
const DEALS = [[CARD('weapon', 'pats', 1), CARD('weapon', 'squirt', 4), CARD('food', 'undies', 1)], [CARD('food', 'coffee', 2), CARD('weapon', 'cloud', 1), CARD('food', 'chili', 1), CARD('weapon', 'runs', 1)], [CARD('weapon', 'sprinkler', 1), CARD('food', 'donut', 3), CARD('weapon', 'log', 5)], [CARD('food', 'gum', 1), CARD('food', 'prunes', 1), CARD('food', 'yoghurt', 1)]]; let dealt = 0;
function makeRun(o = {}, a = {}, b = {}) {
  const wave = o.wave ?? 3, st = { phase: 'wave', t: 12, left: 38.4, level: 6, corn: 30, need: 70, banked: 2, boss: null, picks: [], tally: null, newRoom: false, ...o.state };
  const r = { arena: { w: 2400, h: 1500 }, room: WAVES[wave].room, wave, time: 140, seed: 7, state: st, players: [P(app.game.players[0], 1000, 750, a), ...(two ? [P(app.game.players[1], 1400, 700, b)] : [])], enemies: o.enemies || [], enemyN: (o.enemies || []).length, drops: [], dropN: o.dropN || 0, mess: { covered: 0.37 }, events: [], ax: [[0, 0], [0, 0]],
    pick(p, i) { const k = st.picks[p]; if (!k || !k.left) return; const c = k.cards[i], q = r.players[p]; if (c.kind === 'food') q.foods[c.id] = c.level; else { const w = q.weapons.find((x) => x.id === c.id); if (w) w.level = c.level; else q.weapons.push(W(c.id, 1)); } next(p); }, next(p) { next(p); } };
  function next(p) { const k = st.picks[p]; k.left--; k.cards = DEALS[++dealt % 4]; if (st.picks.every((x) => !x || !x.left)) setTimeout(() => { if (app.run === r) { st.phase = 'intro'; r.wave++; st.t = 0; app.screen = 'play'; ui.show('play', app.game); setTimeout(() => { st.phase = 'wave'; }, 1500); } }, 600); }
  return r;
}
const T = (x, y, text, kind, player = 0, t = 0.3) => ({ x, y, text, kind, t, player });
const breakState = (n = 2) => ({ phase: 'break', picks: [{ left: n, cards: DEALS[0], rerolls: 2 }, ...(two ? [{ left: 1, cards: DEALS[1], rerolls: 0 }] : [])], tally: { kills: 143, covered: 0.37, bonus: 15, levels: 1 } });
/** [run, texts, off, what there still is to learn] */
const STATES = {
  play: () => [makeRun({}, {}, { gut: 0.8 })], ready: () => [makeRun({}, { gut: 1 }, { gut: 1 })],
  busy: () => [makeRun({}, { hurtT: 0.2, hp: 22 }, { hp: 60, hurtT: 1 }), [...Array(30)].map((_, i) => T(300 + (i * 197) % 1000, 260 + (i * 131) % 480, String(5 + i * 3 % 24), i % 7 ? 'dmg' : 'crit', 0, (i * 0.13) % 1)).concat([T(500, 500, '+25', 'heal'), T(620, 420, '+5', 'corn'), T(800, 330, 'Level 7!', 'level')]), [{ kind: 'lunchbox', x: 1580, y: 500, a: 0 }, { kind: 'friend', x: 20, y: 700, a: 2.8, player: 1 }, { kind: 'boss', x: 900, y: 890, a: 1.57 }]],
  boss: () => [makeRun({ wave: 5, state: { boss: { type: 'sponge', hp: 700, hpMax: 1800, rage: false }, left: 22 } }), [T(VIEW.w / 2, 400, 'Big Sponge', 'boss')], [{ kind: 'boss', x: 1590, y: 300, a: -0.3 }]],
  rage: () => [makeRun({ wave: 11, state: { boss: { type: 'vacuum', hp: 1500, hpMax: 5200, rage: true } } })], intro: () => [makeRun({ wave: 3, state: { phase: 'intro', t: 1.5 } }), [T(VIEW.w / 2, 350, 'Wave 4: The Kitchen', 'wave')]], down: () => [makeRun({}, { hp: 0, down: true, revive: 0.4 }, {}), , [{ kind: 'friend', x: 20, y: 400, a: 3.1, player: 0 }]],
  'l walk': () => [makeRun({ wave: 0 }), , , ['walk']], 'l trail': () => [makeRun({ wave: 0 }), , , ['trail']], 'l corn': () => [makeRun({ wave: 0, dropN: 4 }), , , ['corn']], 'l full': () => [makeRun({ wave: 0 }, { gut: 1 }, { gut: 1 }), , , ['full']], 'l down': () => [makeRun({}, { down: true, hp: 0 }), , , ['down']], 'l level': () => [makeRun(), , , ['level']], 'l soak': () => [makeRun({ enemies: [{ type: 'sponge' }] }), , , ['soak']], 'l boss': () => [makeRun({ wave: 2, state: { boss: { type: 'plunger', hp: 900, hpMax: 900 } } }), , , ['boss.plunger']],
};
const MENUS = ['loading', 'title', 'carry', 'setup', 'break', 'break1', 'pause', 'won', 'lost', 'how', 'settings', 'keys', 'wipe .7'];

const app = {
  catalog, params: Q, save, saveNow() {}, run: null, stage: null, game: null, art: { icons: {} }, figures: null, audio: null, view: { scale: 1, dpr: 1 }, paused: false, screen: 'title',
  setVolume(k, v) { note('setVolume', k, v); save.vol[k] = v; }, setQuality(q) { note('setQuality', q); save.quality = q; },
  async start(o) { note('start', o); two = o.players.length > 1; play('play', o.players); return app.run; }, async resume() { note('resume'); play('play'); return app.run; }, async again() { note('again'); play('play'); return app.run; },
  menu(s = 'title') { note('menu', s); app.run = app.stage = app.game = null; ui.show(s); }, pause(on) { note('pause', on); app.paused = on; ui.show(on ? 'pause' : 'play', app.game); },
  move(p, x, y) { note('move', p, x.toFixed(2), y.toFixed(2)); if (app.run) app.run.ax[p] = [x, y]; }, big(p) { note('big', p); const q = app.run && app.run.players[p]; if (q && q.gut >= 1) q.gut = 0; },
  pick(p, i) { note('pick', p, i); app.run.pick(p, i); }, reroll(p) { note('reroll', p); const k = app.run.state.picks[p]; if (k.rerolls) { k.rerolls--; k.cards = DEALS[++dealt % 4]; } }, skip(p) { note('skip', p); app.run.next(p); },
};
window.app = app;
const game = (f) => { app.game = { players: f || (two ? ['rabbit', 'cow'] : ['rabbit']), two, seed: 7, upright: app.view.upright }; };
function play(name, f) {
  game(f); const [r, texts, off, learn] = STATES[name](); if (learn) { save.seen = { ...DONE }; for (const k of learn) save.seen[k] = 0; } else if (!fresh) save.seen = { ...DONE };
  app.run = r; app.paused = false; app.screen = 'play'; app.stage = { run: r, layout: { players: [], boss: null, off: off || [] }, fx: { texts: texts || [] }, state: { busy: false } }; ui.show('title'); ui.show('play', app.game);
  if (name === 'l trail') { r.players[0].moving = true; for (let i = 0; i < 40; i++) ui.update(r, app.stage, 0.1); r.players[0].moving = false; } if (learn) for (let i = 0; i < 14; i++) ui.update(r, app.stage, 0.1); frame(0.016);
}
function breaks(n) { game(); app.run = makeRun({ wave: n === 1 ? 2 : 3, state: breakState(n) }, { hp: 60 }); app.stage = { layout: { players: [], off: [] }, fx: { texts: [] }, state: {} }; app.screen = 'break'; ui.show('title'); ui.show('break', { ...app.game, state: app.run.state }); }
const result = (won) => ({ won, wave: won ? 12 : 5, waves: 12, room: won ? 'showroom' : 'kitchen', players: app.game.players, two, time: won ? 812 : 301, kills: won ? 1893 : 412, covered: 0.48, level: 14, byWeapon: { squirt: 5200, flies: 3100, mess: 2900, big: 1400, ...(two ? { pats: 4100, cloud: 900 } : {}) }, builds: app.run.players.map((p) => ({ friend: p.friend, weapons: p.weapons, foods: p.foods, kills: p.kills, dealt: p.dealt, painted: p.painted })), best: save.best });
function go(name) {
  for (const b of $('bar').querySelectorAll('button')) b.classList.toggle('on', b.textContent === name); document.querySelector('.sk-wipe').hidden = true; app.paused = false; save.run = null; game();
  if (STATES[name]) return play(name); if (name === 'pause') { play('play'); app.pause(true); return; } if (name.startsWith('wipe')) { play('play'); ui.still(+name.split(' ')[1], 1.4); return; }
  if (name === 'break' || name === 'break1') return breaks(name === 'break' ? 2 : 1); if (name === 'won' || name === 'lost') { play('play'); ui.show('result', result(name === 'won')); return; }
  app.run = null; if (name === 'carry') { save.run = { wave: 6, players: [{ friend: 'rabbit' }] }; ui.show('title'); } else { ui.show('title'); app.game = null; if (name === 'setup') ui.show('setup', { mode: two ? 'two' : 'one' }); else ui.show(name); } if (name === 'loading') ui.progress(0.45, 'Baking the soap'); frame(0);
}
const ui = createUI(app); app.ui = ui; window.go = go; window.ui = ui;

const ov = $('overlay'), g = ov.getContext('2d'), gl = $('gl'), bg = gl.getContext('2d');
function layout() {      // as js/main.js does it
  const bar = Q.has('bare') ? 0 : 54, WW = innerWidth, H = innerHeight - bar, up = H > WW * 1.15, v = app.view; VIEW.w = up ? 900 : 1600; VIEW.h = up ? Math.min(2000, Math.max(1035, Math.round(900 * H / WW))) : 900;
  const s = Math.min(WW / VIEW.w, H / VIEW.h), w = Math.floor(VIEW.w * s), h = Math.floor(VIEW.h * s), S = $('sheet').style; document.documentElement.classList.toggle('is-upright', up);
  Object.assign(v, { upright: up, left: (WW - w) / 2, top: (H - h) / 2, width: w, height: h, scale: w / VIEW.w, dpr: Math.min(2, devicePixelRatio || 1) }); S.width = w + 'px'; S.height = h + 'px'; S.left = v.left + 'px'; S.top = v.top + 'px'; S.setProperty('--u', v.scale + 'px');
  ov.width = w * v.dpr; ov.height = h * v.dpr; gl.width = VIEW.w; gl.height = VIEW.h; ui.resize();
}
addEventListener('resize', () => { layout(); frame(0); });
function frame(dt) {
  const r = app.run, v = app.view; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); g.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0); bg.fillStyle = '#ecd3cd'; bg.fillRect(0, 0, VIEW.w, VIEW.h); if (!r) return;
  bg.strokeStyle = '#8fb7b2'; bg.lineWidth = 3; for (let i = 0; i < VIEW.w; i += 90) { bg.beginPath(); bg.moveTo(i, 0); bg.lineTo(i, VIEW.h); bg.stroke(); } for (let i = 0; i < VIEW.h; i += 90) { bg.beginPath(); bg.moveTo(0, i); bg.lineTo(VIEW.w, i); bg.stroke(); }
  r.players.forEach((p, i) => { if (!app.paused) { p.x += r.ax[i][0] * 235 * dt; p.y += r.ax[i][1] * 235 * dt; p.moving = !!(r.ax[i][0] || r.ax[i][1]); } const x = p.x - 1200 + VIEW.w / 2, y = p.y - 750 + VIEW.h / 2; bg.fillStyle = i ? '#289a9c' : '#f0227a'; bg.fillRect(x - 24, y - 92, 48, 92); app.stage.layout.players[i] = { x, y: y - 104 }; });
  if (!app.paused && app.screen === 'play' && r.state.phase === 'wave' && r.state.left > 0) r.state.left -= dt; ui.update(r, app.stage, dt); ui.overlay(g, r, app.stage, v);
}
window.tick = (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 60); };
for (const t of ['keydown', 'keyup']) addEventListener(t, (e) => { if (ui.key(e)) e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
if (Q.has('touch')) dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', pointerId: 99 })), dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', pointerId: 99 }));
if (Q.has('bare')) $('bar').style.display = 'none';
for (const n of [...MENUS, ...Object.keys(STATES)]) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => go(n); $('bar').append(b); } { const b = document.createElement('button'); b.textContent = '1 / 2 players'; b.onclick = () => { two = !two; go(document.querySelector('#bar .on')?.textContent || 'title'); }; $('bar').append(b, log); }
layout(); go(Q.get('s') || 'title');
// the friends' real portraits, and the real icons if the art has been baked already
if (!Q.has('plain')) import('../js/figure/index.js').then((m) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('webgl2'); if (!x || !m.createFigures) return; app.figures = m.createFigures(x); ui.refresh(); }).catch((e) => console.warn('no portraits', e));
if (Q.has('art')) import('../js/art/index.js').then((m) => m.bakeArt({})).then((a) => { app.art = a; ui.refresh(); }).catch((e) => console.warn('no art', e));
if (!Q.has('manual')) { let last = 0; const loop = (t) => { requestAnimationFrame(loop); frame(Math.min(0.05, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); }
