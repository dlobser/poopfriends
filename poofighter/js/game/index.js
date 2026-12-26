// game: the rules. Owns game.state, which everybody else only reads. Order of one step:
//   fighters (status, ability, keys, movement) -> boulders -> poses and bums -> poo out -> gas, food
//   -> sim.bodies -> [main steps the sim] -> afterSim: hits, burial, who won.
import { CAST, CAST_BY_ID, POO } from '../core/catalog.js';
import { MAT } from '../core/consts.js';
import { createRng } from '../core/rng.js';
import { TUNING } from './tuning.js';
import { makeLevel } from './level.js';
import { buttOf } from './butt.js';
import { makePlayer, resetPlayer, createFighters } from './fighter.js';
import { createMoves } from './moves.js';
import { createEmitter } from './emitter.js';
import { createScoring } from './scoring.js';
import { createBurial } from './burial.js';
import { createBoulders } from './boulders.js';
import { createClouds } from './clouds.js';
import { createFood } from './food.js';
import { createAbilities } from './abilities.js';
import { createEvents } from './events.js';
import { createCtx } from './ctx.js';
import { clamp, num } from './util.js';

const newStats = () => ({ hits: 0, headshots: 0, deposits: 0, squashes: 0, burials: 0, eaten: 0, loads: 0, farts: 0, slips: 0, biggest: 0 });

export function init(app) {
  const T = TUNING;
  const rng = createRng(num(app.rng && app.rng.int(1, 0x7fffffff), 12345));
  const pick = (id, d) => CAST_BY_ID[id] || CAST[d];
  const picks = (app.store && app.store.state.picks) || [];
  const state = {
    phase: 'idle', phaseT: 0, time: 0, target: 100,
    level: makeLevel(1, createRng(1), T),
    players: [makePlayer(0, pick(picks[0], 0)), makePlayer(1, pick(picks[1], 1))],
    foods: [], boulders: [], clouds: [], popups: [], fx: [],
    winner: -1, lead: -1, intensity: 0, matchPoint: false, count: 3,
    stats: [newStats(), newStats()],
  };
  const P = state.players;
  const G = { app, state, T, rng, stop: 0, passThrough: (o) => o.squash > 0 };
  const events = createEvents(G);
  G.ctx = createCtx(G);
  G.poo = createEmitter(G);
  G.scoring = createScoring(G);
  G.burial = createBurial(G);
  G.boulders = createBoulders(G);
  G.clouds = createClouds(G);
  G.moves = createMoves(G);
  G.abilities = createAbilities(G);
  G.food = createFood(G);
  const fighters = createFighters(G);

  const mkBody = (i) => ({ id: i, shape: 'box', x: 0, y: 0, hw: 10, hh: 10, r: 10, vx: 0, vy: 0, owner: i, push: T.body.simPush, active: true, touch: 0, fx: 0, fy: 0, cover: 0 });
  const bodies = [mkBody(0), mkBody(1)];
  const spare = [];
  function syncBodies() {
    const list = Array.isArray(app.sim.bodies) ? app.sim.bodies : spare, B = T.body;
    list.length = 0;
    for (const p of P) {
      const b = bodies[p.i];
      b.hw = p.w * B.simW / 2; b.hh = p.h * B.simH / 2;
      b.x = p.x; b.y = p.y - p.h * B.simUp - b.hh;
      b.vx = p.vx; b.vy = p.onGround ? 0 : p.vy;
      list.push(b);
    }
    for (const q of state.boulders) {
      const b = q.body;
      b.x = q.x; b.y = q.y; b.vx = q.vx; b.vy = q.vy;
      list.push(b);
    }
  }

  function setPhase(ph) {
    state.phase = ph; state.phaseT = 0;
    game.simActive = ph !== 'idle';
    G.emit({ type: 'phase', phase: ph });
  }
  function setPaused(v) {
    v = !!v;
    if (app.store.state.paused !== v) app.store.set('paused', v);
  }
  function setCount(n) { state.count = n; G.emit({ type: 'count', n }); }

  function clearField() {
    for (const p of P) { p.move = null; p.aim = null; p.ability = null; p.forcePose = ''; }
    G.food.clear(); G.boulders.clear(); G.clouds.clear(); G.poo.clear();
    state.popups.length = 0; state.fx.length = 0;
    app.sim.clear();
    app.sim.hitCount = 0;
    G.stop = 0; game.timeScale = 1;
  }

  function start(o = {}) {
    const opt = app.store.state.options || {};
    const chars = o.chars || app.store.state.picks || [], cpu = o.cpu || opt.cpu || [];
    const level = clamp(num(o.cpuLevel, num(opt.cpuLevel, 1)), 0, 2);
    const seed = (num(o.seed, rng.int(1, 0x7ffffffe)) >>> 0) || 1;
    rng.seed = seed;
    setPaused(false);
    clearField();
    // o.theme: a world (see WORLDS in level.js). Without one: random, never the last one again, unless a seed was asked for
    state.level = makeLevel(seed, rng, T, o.theme || opt.world, o.seed == null ? state.level.theme : '');
    state.target = Math.max(1, num(o.target, num(opt.target, 100)));
    state.time = 0; state.winner = -1; state.lead = -1; state.intensity = 0; state.matchPoint = false;
    for (let i = 0; i < 2; i++) {
      Object.assign(state.stats[i], newStats());
      const s = state.level.spawns[i];
      resetPlayer(P[i], pick(chars[i], i), s.x, s.y, i ? -1 : 1);
      P[i].cpu = !!cpu[i];
      buttOf(P[i], P[i].butt);
    }
    const life = new Array(MAT.COUNT).fill(14);
    life[MAT.CORN] = 12; life[MAT.CUBE] = 20; life[MAT.SEED] = 10; life[MAT.B2] = POO.log.life; life[MAT.WATER] = 4;
    for (const k in POO) if (POO[k].mat >= 0) life[POO[k].mat] = POO[k].life;
    app.sim.setLife(life);
    app.sim.setSolids(state.level.platforms);
    syncBodies();
    G.boulders.toProps();
    app.bus.emit('level', state.level);
    G.emit({ type: 'level' });
    for (let i = 0; i < 2; i++) {
      let bot = null;
      if (P[i].cpu) { try { bot = app.cast.createBot(app, i, level); } catch (err) { console.error('[game] no bot', err); } }
      app.input.setCpu(i, typeof bot === 'function' ? bot : null);
    }
    setPhase('intro');
    setCount(3);
    G.food.starters();
  }

  function quit() {
    for (const p of P) G.interrupt(p);
    clearField();
    app.input.setCpu(0, null); app.input.setCpu(1, null);
    if (Array.isArray(app.sim.bodies)) app.sim.bodies.length = 0;
    state.winner = -1; state.intensity = 0; state.matchPoint = false;
    setPaused(false);
    setPhase('idle');
  }

  function timeScale() {
    if (G.stop > 0) return T.hit.stopScale;
    if (state.phase === 'over' && state.phaseT < T.match.overSlowTime) return T.match.overSlow;
    return 1;
  }

  function update(dt) {
    dt = clamp(num(dt), 0, 0.1);
    const ph = state.phase;
    if ((ph === 'play' || ph === 'intro') && app.input.menu.pause) setPaused(!app.store.state.paused);
    if (app.store.state.paused || ph === 'idle') return;
    G.stop -= dt;
    game.timeScale = timeScale();
    state.phaseT += dt;
    if (ph === 'intro') {
      const n = clamp(3 - Math.floor(state.phaseT / T.match.countEvery), 0, 3);
      if (n < state.count) setCount(n);
      if (state.phaseT >= T.match.intro) setPhase('play');
    }
    dt *= game.timeScale;
    if (state.phase === 'play') state.time += dt;

    for (const p of P) fighters.step(p, app.input.players[p.i], dt);
    fighters.separate(dt);
    G.boulders.step(dt);
    for (const p of P) {
      fighters.setPose(p); p.poseT += dt;
      buttOf(p, p.butt);
      G.moves.aim(p);
      G.moves.fire(p, dt);
    }
    G.poo.stepSpills(dt);
    G.clouds.step(dt);
    G.food.step(dt);
    events.step(dt);
    G.boulders.toProps();
    syncBodies();
    pace(dt);
  }

  /** What the music and the HUD want to know. */
  function pace(dt) {
    const a = Math.floor(P[0].score + 1e-6), b = Math.floor(P[1].score + 1e-6), top = Math.max(P[0].score, P[1].score);
    state.lead = a === b ? -1 : a > b ? 0 : 1;
    state.intensity += (clamp(top / state.target, 0, 1) - state.intensity) * Math.min(1, T.match.ease * dt);
    if (state.phase === 'play' && !state.matchPoint && top >= state.target * T.match.matchPoint) {
      state.matchPoint = true;
      G.emit({ type: 'matchpoint', p: P[1].score > P[0].score ? 1 : 0 });
    }
  }

  function afterSim(dt) {
    if (!game.simActive) return;
    dt = clamp(num(dt), 0, 0.1) * game.timeScale;
    G.scoring.hits(dt);
    for (const p of P) {
      const b = bodies[p.i];
      p.int.resist = Math.abs(num(b.fx));
      G.burial.step(p, b.cover, dt);
    }
    if (state.phase === 'play' && Math.max(P[0].score, P[1].score) >= state.target - 1e-6) win(P[1].score > P[0].score ? 1 : 0);
  }

  function win(i) {
    state.winner = i;
    for (const p of P) {
      G.interrupt(p);
      if (p.int.isBuried) G.burial.release(p);
    }
    G.stop = 0;
    setPhase('over');
    G.emit({ type: 'win', p: i });
    G.shake(T.shake.deposit);
  }

  const game = {
    state, simActive: false, timeScale: 1, props: G.boulders.props, ctx: G.ctx, TUNING: T,
    start, quit, update, afterSim, buttOf,
    debug: {
      G,
      give: (i, foodId) => G.ctx.give(P[i], foodId),
      score: (i, n) => G.scoring.add(P[i], n),
      place: (i, x, y) => { P[i].x = x; P[i].y = y; P[i].vx = P[i].vy = 0; },
      play: () => { if (state.phase === 'intro') { setCount(0); setPhase('play'); } },
      boulder: (i, o) => G.boulders.add(P[i], o),
      food: (id, x, top) => { state.foods.push({ id: -1 - state.foods.length, food: id, x, y: top - T.food.r, vy: 0, age: 0, landed: true }); },
      win,
    },
  };

  app.bus.on('pause', (v) => {
    if (!v || state.phase === 'play' || state.phase === 'intro') setPaused(v);
  });
  for (const p of P) {
    const s = state.level.spawns[p.i];
    p.x = s.x; p.y = s.y; p.facing = p.i ? -1 : 1; buttOf(p, p.butt);
  }
  return game;
}
