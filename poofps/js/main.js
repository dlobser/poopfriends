// The shell: loads what exists, runs the clock, passes each step's events round. Mine (the orchestrator's). CONTRACT.md section 13.
import { DT, TITLE, SKILLS } from './core/catalog.js';

const q = new URLSearchParams(location.search);
const has = (k) => q.has(k);
const SAVE = 'poofps.save';
const canvas = document.getElementById('view');

/** a module that is not there yet is skipped, so every builder can run the page with what exists */
const failed = [];
async function part(path, name) {
  // a busy or flaky server can refuse one file of many: try again before giving up, and then load the whole page again (twice at
  // most), so that no module is ever half there. A page that plays without its menus or its splats is worse than a slow start.
  let err;
  for (let i = 0; i < 4; i++) {
    try { return await import(path); } catch (e) { err = e; await new Promise((r) => setTimeout(r, 300 + i * 700)); }
  }
  console.warn(`[main] no ${name}:`, err && err.message); failed.push(`no ${name}: ${err && err.message}`);
  return null;
}

const defaults = { music: 0.7, fx: 0.9, lines: 240, look: 1, mouse: true, run: true, shake: true };
function loadSave() {
  if (has('fresh')) return { settings: { ...defaults }, reached: 0, best: {} };
  try { const s = JSON.parse(localStorage.getItem(SAVE) || '{}'); return { settings: { ...defaults, ...(s.settings || {}) }, reached: s.reached | 0, best: s.best || {}, duel: s.duel }; } catch { return { settings: { ...defaults }, reached: 0, best: {} }; }
}

const app = window.app = {
  title: TITLE, screen: 'loading', manual: has('manual'), mute: has('mute'),
  game: null, map: null, level: 0, skill: 2, duel: null, bots: [], ui: null, audio: null, renderer: null, splat: null, art: null, cast: null, bot: null,
  save: loadSave(), arenas: [], levels: [{ id: 'test', title: 'Test', blurb: '' }],
  get settings() { return this.save.settings; },
  store() { if (!has('fresh')) try { localStorage.setItem(SAVE, JSON.stringify(this.save)); } catch { /* full or private */ } },
  time: 0, frames: 0, errors: [],
};

let M = {};          // the modules
let acc = 0, last = 0, flopAt = -1, keys = new Set();

function show(screen) { app.screen = screen; if (app.ui) app.ui.show(screen); }

app.start = async function start(level = 0, skill = app.skill) {
  single();
  let id = null;                                   // a level by name need not be in the list (the test level is not)
  if (typeof level === 'string') { id = level; level = app.levels.findIndex((l) => l.id === id); }
  else id = app.levels[level] ? app.levels[level].id : 'test';
  app.level = level; app.skill = skill; app.levelId = id;
  const map = app.map = await M.map.loadLevel(id);
  const seed = has('seed') ? +q.get('seed') : 1 + Math.max(0, level) * 7919 + skill;
  app.game = M.game ? M.game.createGame({ map, skill, seed, cast: app.cast, god: has('god'), all: has('all') }) : null;
  app.splat = M.splat ? M.splat.createSplat(map, {}) : null;
  if (app.renderer) app.renderer.setMap(map, app.splat);
  app.place = (x, y, a = 0) => {                   // a place to stand, for pictures: only if it is inside the level
    const sec = M.map.sectorAt(map, x, y);
    let room = !!sec && sec.ceil - sec.floor >= 60;      // and with room for his whole body: not against a wall
    for (let i = 0; room && i < 8; i++) { const n = M.map.sectorAt(map, x + Math.cos(i * Math.PI / 4) * 20, y + Math.sin(i * Math.PI / 4) * 20); room = !!n && Math.abs(n.floor - sec.floor) <= 20 && n.ceil - Math.max(n.floor, sec.floor) >= 60; }
    if (room && app.game) Object.assign(app.game.player, { x, y, z: sec.floor, angle: a || 0 });
    return room && !!app.game;
  };
  if (app.game && has('pos')) {
    const [x, y, a] = q.get('pos').split(',').map(Number);
    if (!app.place(x, y, a)) { app.errors.push(`pos ${x},${y} is in solid, against a wall or on an edge: standing at the start instead`); console.warn('[main] bad ?pos'); }
  }
  app.bot = has('bot') && M.bot && app.game ? M.bot.createBot(app.game) : null;
  if (app.audio) { app.audio.pause(false); app.audio.music(map.music || 'm1'); }
  acc = 0; flopAt = -1; show('play');
  if (app.manual) app.step(1);
  return map;
};
/** back to one player, one picture */
function single() { if (!app.duel) return; app.duel = null; app.bots = []; if (app.ui) app.ui.seats(null); if (app.renderer) { app.renderer.split = false; app.renderer.resize(); } }
/** 1 v 1 (CONTRACT.md section 20): { arena, who: [friend, friend], to, minutes, level (of a computer player), hold: what each player holds, or 'bot' } */
app.startDuel = async function startDuel(o) {
  const [D, B] = await Promise.all([part('./duel/index.js', 'duel'), part('./duel/bot.js', 'duel bot')]), map = await M.map.loadLevel(o.arena), split = !o.hold.includes('bot') || !!o.split;
  app.duel = o; app.map = map; app.levelId = o.arena; app.level = -1; app.bot = null;
  const g = app.game = D.createDuel({ map, seed: has('seed') ? +q.get('seed') : (Date.now() % 1e6) + 1, cast: app.cast, who: o.who, to: o.to, minutes: o.minutes, near: split ? null : [0] });
  app.bots = o.hold.map((d, i) => (d === 'bot' ? B.createDuelBot(g, i, { level: o.level || 2, seed: g.r.int(1e6) }) : null)); app.splat = M.splat ? M.splat.createSplat(map, {}) : null;
  if (app.ui) app.ui.seats(split && o.split ? ['bot2', 'bot2'] : o.hold); if (app.renderer) { app.renderer.split = split; app.renderer.resize(); app.renderer.setMap(map, app.splat); }
  if (app.audio) { app.audio.pause(false); app.audio.music(map.music || 'm1'); } acc = 0; flopAt = -1; show('play'); if (app.manual) app.step(1); return map;
};
app.restart = () => (app.duel ? app.startDuel(app.duel) : solo());
const solo = () => app.start(app.level < 0 ? app.levelId : app.level, app.skill);
app.next = () => (app.duel ? app.startDuel({ ...app.duel, arena: nextArena() }) : app.level >= 0 && app.level + 1 < app.levels.length ? app.start(app.level + 1, app.skill) : (app.audio && app.audio.music('title'), show('end')));
const nextArena = () => { const A = app.arenas, id = A[(A.findIndex((a) => a.id === app.duel.arena) + 1) % A.length].id; if (app.save.duel) { app.save.duel.arena = id; app.store(); } return id; };
app.quit = () => { single(); app.game = null; if (app.audio) { app.audio.pause(false); app.audio.music('title'); } show('title'); };
app.pause = (on = true) => { if (on && app.screen === 'play') show('pause'); else if (!on && app.screen === 'pause') show('play'); if (app.audio) app.audio.pause(app.screen === 'pause'); };

// when there is no UI yet: arrows / WASD, Ctrl or F fires, Space or E uses, 1..7 weapons
function plainInput() {
  const k = (c) => (keys.has(c) ? 1 : 0); let weapon = 0;
  for (let i = 1; i <= 7; i++) if (keys.has('Digit' + i)) weapon = i;
  return { move: k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), strafe: k('KeyD') - k('KeyA'), turn: (k('ArrowLeft') - k('ArrowRight')) * 2.6 * DT, fire: !!(k('ControlLeft') || k('KeyF')), use: !!(k('Space') || k('KeyE')), run: !!k('ShiftLeft'), weapon };
}

function one() {                                   // one game step
  const g = app.game; if (!g) return; if (app.duel) { two(g); return; }
  const input = app.bot ? app.bot.input() : app.ui ? app.ui.input() : plainInput();
  g.step(input);
  const ev = g.events;
  if (ev.length) {
    if (app.audio) app.audio.handle(ev, g);
    if (app.splat) app.splat.handle(ev, g);
    if (app.ui) app.ui.handle(ev, g);
  }
  if (app.splat) app.splat.step(DT, g.time);
  ev.length = 0;
  if (g.state === 'done' && app.screen === 'play') finish();
  else if (g.state === 'flopped' && app.screen === 'play') { if (flopAt < 0) { flopAt = g.time; if (app.audio) app.audio.music('flop'); } else if (g.time - flopAt > 2) show('flopped'); }
}

/** one step of 1 v 1 */
function two(g) {
  const own = app.ui ? app.ui.inputs() : []; g.step(app.bots.map((b, i) => (b ? b.input() : own[i]))); const ev = g.events, alone = app.duel.hold.includes('bot') && !app.duel.split;
  if (ev.length) {
    if (app.audio) {      // the computer's own noises are not ours: it cries out like any friend, and what it picks up is its own business
      app.audio.handle(alone ? ev.filter((e) => e.seat !== 1 || !/^(pickup|swap|weapon|empty|ouch|teleport|secret)$/.test(e.type)).concat(ev.filter((e) => e.seat === 1 && e.type === 'ouch').map((e) => ({ ...e, type: 'hurt', who: g.players[1].type, id: g.players[1].id }))) : ev, g);
      for (const e of ev) { const n = { score: 'get_key', last: 'switch', go: 'start', over: 'cheer' }[e.type]; if (n) app.audio.play(n, {}); }
    }
    if (app.splat) app.splat.handle(ev, g); if (app.ui) app.ui.handle(ev, g);
  }
  if (app.splat) app.splat.step(DT, g.time); ev.length = 0;
  if (g.state === 'done' && app.screen === 'play' && g.time - g.doneAt > 2.2) { if (app.audio) app.audio.music('inter'); show('won'); }
}

function finish() {
  const g = app.game, id = app.map.id, t = g.stats.time;
  if (app.level >= 0) app.save.reached = Math.max(app.save.reached, Math.min(app.level + 1, app.levels.length - 1));
  if (!(app.save.best[id] <= t)) app.save.best[id] = t;
  app.store();
  if (app.audio) app.audio.music('inter');
  show('tally');
}

function draw(t) {
  const g = app.game;
  if (g && app.renderer && g.scene) {
    const scene = g.scene; scene.drops = app.splat ? app.splat.drops : [];
    if (app.duel) for (const s of g.seats) s.scene.drops = scene.drops;
    try { if (app.renderer.split) app.renderer.drawTwo(g.seats[0].scene, g.seats[1].scene, g.time); else app.renderer.draw(scene, g.time); } catch (e) { if (app.errors.length < 5) { app.errors.push(String(e && e.stack || e)); console.error(e); } }
  }
  if (app.ui) app.ui.draw(g, t); else plainHud();
  app.frames++;
}

let plain;
function plainHud() {
  const g = app.game; if (!g) return;
  if (!plain) { plain = document.createElement('div'); plain.id = 'plainhud'; document.getElementById('ui').append(plain); }
  const p = g.player;
  plain.textContent = `${app.map.id}  clean ${Math.round(p.clean)}  coat ${Math.round(p.coat)}  weapon ${p.weapon}  ${JSON.stringify(p.ammo)}\n${g.message || ''}  [${g.state}]  ${Math.round(p.x)},${Math.round(p.y)}`;
}

/** for tests: n game steps, then one picture */
app.step = function step(n = 1) { for (let i = 0; i < n; i++) if (app.screen === 'play' || app.screen === 'flopped') one(); app.time += n * DT; draw(app.time); return app.game ? app.game.time : 0; };
app.shot = () => canvas.toDataURL('image/jpeg', 0.85);

function frame(now) {
  requestAnimationFrame(frame);
  const t = now / 1000; let dt = Math.min(0.1, t - last); last = t; app.time = t;
  if (document.hidden) return;
  if (app.screen === 'play' || app.screen === 'flopped') { acc += dt; let n = 0; while (acc >= DT && n < 6) { one(); acc -= DT; n++; } if (n === 6) acc = 0; }
  draw(t);
}

async function boot() {
  const [map, art, cast, audio, render, splat, game, bot, ui, levels] = await Promise.all([
    part('./map/index.js', 'map'), part('./art/index.js', 'art'), part('./cast/index.js', 'cast'), part('./audio/index.js', 'audio'), part('./render/index.js', 'render'),
    part('./splat/index.js', 'splat'), part('./game/index.js', 'game'), part('./game/bot.js', 'bot'), part('./ui/index.js', 'ui'), part('./levels/index.js', 'levels'),
  ]);
  if (failed.length) {
    let n = 0; try { n = +sessionStorage.getItem('poofps-again') || 0; sessionStorage.setItem('poofps-again', n + 1); } catch { n = 9; }
    if (n < 2) { location.reload(); return; }
    app.errors.push(...failed);
  } else { try { sessionStorage.removeItem('poofps-again'); } catch { /* no storage */ } }
  M = { map, art, cast, audio, render, splat, game, bot, ui, levels };
  if (levels && levels.LEVELS && levels.LEVELS.length) app.levels = levels.LEVELS; if (levels && levels.ARENAS) app.arenas = levels.ARENAS;
  const soft = async (f, name) => { try { return await f(); } catch (e) { console.warn(`[main] ${name} failed:`, e); app.errors.push(`${name}: ${e && e.message}`); return null; } };
  [app.art, app.cast] = await Promise.all([art ? soft(() => art.loadArt(), 'art') : null, cast ? soft(() => cast.loadCast(), 'cast') : null]);
  if (audio && !app.mute) app.audio = await soft(() => audio.createAudio({}), 'audio');
  if (app.audio) { app.audio.setVolume('music', app.settings.music); app.audio.setVolume('fx', app.settings.fx); }
  if (render) app.renderer = await soft(() => render.createRenderer(canvas, { art: app.art, cast: app.cast, lines: +q.get('lines') || app.settings.lines, debug: q.get('render') === 'debug' }), 'render');
  if (ui) app.ui = await soft(() => ui.createUI(app), 'ui');
  addEventListener('resize', () => { if (app.renderer) app.renderer.resize(); if (app.ui) app.ui.resize(); });
  if (!app.ui) { addEventListener('keydown', (e) => { keys.add(e.code); if (app.audio) app.audio.unlock(); }); addEventListener('keyup', (e) => keys.delete(e.code)); }
  if (has('skill')) app.skill = Math.min(SKILLS.length, Math.max(1, +q.get('skill') || 2));
  if (has('duel') && map) { const [arena, lv] = q.get('duel').split(','); await soft(() => app.startDuel({ arena: arena || 'a1', who: (q.get('who') || 'rabbit,goose').split(','), to: +q.get('to') || 10, minutes: 5, level: +lv || 2, hold: ['bot', 'bot'], split: !has('one') }), 'duel'); }      // two computer players on a split screen: for pictures and tests
  else if (has('level') || !app.ui) { if (map) await soft(() => app.start(q.get('level') || 0, app.skill), 'start'); else show('title'); }
  else { if (app.audio) app.audio.music('title'); show('title'); }
  if (app.screen === 'loading') show('title');       // a level that would not start must not leave the page stuck
  if (!app.manual) requestAnimationFrame((now) => { last = now / 1000; frame(now); });
}
boot();
