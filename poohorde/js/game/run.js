// One run: its flow from wave to wave, and everything the other modules may ask of it (CONTRACT 3).
import * as C from '../core/catalog.js';
import { T, X } from './tune.js';
import { makeRng, mix } from './rng.js';
import { makeWorld } from './world.js';
import { makeMess } from './mess.js';
import { makePlayer, newWeapon, restat, heal, placeFriends, stepFriends, stepDrops, gainCorn, getUp, fillGut } from './players.js';
import { stepWeapons, stepShots, stepZones } from './weapons.js';
import { addFighting, addCleaner, stepEnemies, setState } from './enemies.js';
import { addBoss, bossBar } from './bosses.js';
import { addArrivals, furnish } from './spawn.js';
import { deal, give } from './cards.js';
import { makeBot, stepBot } from './bots.js';

const EARNED = [0, 3, 6, 9, 12, 15, 17, 20, 23, 25, 28, 31];      // picks a friend has usually had by the start of each wave (bot 2, measured)
const SWEEP = 2, INTRO = 2.5, INTRO_ROOM = 4, WAVES = C.WAVES.length;

/** Keep going: the snapshot of the start of a lost wave, made ready for another try: everybody on their feet and well, and the cleaners not in quite the same places. */
export function anotherTry(snap) {
  const s = JSON.parse(JSON.stringify(snap)); s.tries = Math.max(1, s.tries | 0) + 1; s.rng = mix(s.rng >>> 0, s.tries) >>> 0; for (const p of s.players) { p.hp = 1e6; p.down = false; } return s;
}

export function createRun(o = {}) {
  const snap = o.resume && typeof o.resume === 'object' && o.resume.v === 1 && Array.isArray(o.resume.players) && o.resume.players.length ? o.resume : null;
  const seed = (snap ? snap.seed : o.seed) >>> 0 || 1, upright = snap ? !!snap.upright : !!o.upright, dims = upright ? C.ARENA.tall : C.ARENA.wide, rng = makeRng(mix(seed, 1));
  const list = (snap ? snap.players : o.players && o.players.length ? o.players : [{ friend: 'rabbit' }]).slice(0, 2);
  const run = {
    mode: (snap ? snap.mode : o.mode) === 'keep' ? 'keep' : 'one', tries: snap ? Math.max(1, snap.tries | 0) : 1,      // 'keep': Keep going (main puts a lost wave back as it began, CONTRACT 3.1); tries: how many starts it has taken
    arena: { w: dims.w, h: dims.h }, room: 'bathroom', wave: 0, time: 0, seed, upright,
    state: { phase: 'intro', t: 0, left: 0, level: 1, corn: 0, need: T.GROW.need(1), banked: 0, boss: null, picks: list.map(() => null), tally: null, newRoom: true },
    players: list.map((q) => makePlayer(typeof q === 'string' ? q : q.friend)), enemies: [], enemyN: 0, shots: [], shotN: 0, zones: [], zoneN: 0, jets: [], drops: [], dropN: 0, props: [], mess: null, events: [],
    tallyAll: { kills: 0, time: 0, painted: 0, levels: 0, byWeapon: {}, mess: 0, big: 0 },
    // Two friends: how far apart the camera can still show them (upright the floor is taller than the widest view)
    leashX: 1e9, leashY: upright ? 900 / 0.6 * 1035 / 900 - 60 : 1e9,
  };
  const g = makeWorld(run, rng), S = run.state, P = run.players; g.corn = 0; g.waveKills = 0; g.waveLevels = 0; g.boss = null; g.bossDone = false; g.spawnAcc = 0; g.packT = 0; g.mixSum = 1; g.skipIntro = false;
  run.mess = makeMess(g); const m = run.mess; addFighting(g); addArrivals(g);

  const phase = (name) => { S.phase = name; S.t = 0; };
  function clearFloor() { run.enemyN = run.shotN = run.zoneN = run.dropN = 0; run.jets.length = 0; g.bosses.length = 0; g.boss = null; g.bossDone = false; S.boss = null; g.buildGrid(); }
  function intro(n, fresh) {
    run.wave = n; const room = T.WAVES[n].room, moved = fresh || room !== run.room; clearFloor(); run.room = room; S.newRoom = moved; S.tally = null; S.left = T.WAVES[n].boss ? 0 : T.WAVES[n].secs; S.banked = 0; g.waveKills = g.waveLevels = 0; g.skipIntro = false;
    for (let i = 0; i < P.length; i++) { S.picks[i] = null; if (P[i].down) getUp(g, i, T.PLAYER.reviveHp); }
    if (moved) { m.wipe(); run.props = furnish(run, seed); if (!fresh || n > 0) g.emit('room', run.arena.w / 2, run.arena.h / 2).id = room; }
    placeFriends(g, moved); g.waveNumbers(); phase('intro');
  }
  function begin() {
    phase('wave'); g.waveNumbers(); g.startWave(); const W = T.WAVES[run.wave], e = g.emit('wave', run.arena.w / 2, run.arena.h / 2); e.n = run.wave; e.room = run.room; e.boss = W.boss || null; for (const p of P) p.wantBig = false;
  }
  function sweep() {
    phase('sweep'); S.boss = null; g.emit('sweep', run.arena.w / 2, run.arena.h / 2);
    for (let i = 0; i < run.enemyN; i++) { const e = run.enemies[i]; if (e.dead) continue; if (e.state === 'in') { e.dead = true; continue; } setState(e, 'off'); e.offT = 0.15 + rng() * 1.0; }
    for (let i = 0; i < run.shotN; i++) if (run.shots[i].owner < 0) run.shots[i].dead = true; for (let i = 0; i < run.zoneN; i++) { const z = run.zones[i]; if (z.owner < 0 || z.kind === 'pat' || z.kind === 'revive') z.dead = true; }
    g.compact(run.enemies, 'enemyN'); for (let i = 0; i < P.length; i++) getUp(g, i, T.PLAYER.reviveHp);
  }
  function rest() {
    for (let i = 0; i < run.dropN; i++) { const d = run.drops[i]; if (d.v > 0) gainCorn(g, d.v); else if (d.kind === 'lunchbox') { S.banked++; for (const p of P) p.rerolls++; } }      // nothing is left lying
    const bonus = Math.round(m.covered * T.MESS.tallyCorn); if (bonus > 0) gainCorn(g, bonus);
    for (const p of P) { heal(p, p.hpMax * T.GROW.breakHeal); p.vx = p.vy = p.mx = p.my = 0; p.moving = false; p.boost = 1; if (p.bot) p.bot.pickT = 0; }
    const levels = g.waveLevels; S.tally = { kills: g.waveKills, covered: m.covered, bonus, levels }; clearFloor(); for (const p of P) for (const w of p.weapons) { w.flies.length = 0; w.zone = null; w.on = false; }
    if (run.wave >= WAVES - 1) { phase('won'); g.emit('won', P[0].x, P[0].y); return; }
    phase('break'); g.emit('break', run.arena.w / 2, run.arena.h / 2);
    for (let i = 0; i < P.length; i++) { S.picks[i] = { left: S.banked + 1, cards: [], rerolls: P[i].rerolls }; hand(i); }
  }
  function hand(i) { const k = S.picks[i]; if (k.left <= 0) { k.cards = []; return; } k.cards = deal(g, P[i]); if (!k.cards.length) k.left = 0; }
  const picking = (i) => (S.phase === 'break' && S.picks[i] && S.picks[i].left > 0 ? S.picks[i] : null);

  run.move = (p, x, y) => { const q = P[p]; if (!q) return; x = +x; y = +y; if (!(Math.abs(x) <= 1e6)) x = 0; if (!(Math.abs(y) <= 1e6)) y = 0; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } q.mx = x; q.my = y; };
  run.big = (p) => { const q = P[p]; if (!q) return false; if (S.phase === 'intro') { if (S.t > 0.3) g.skipIntro = true; return true; } if (S.phase !== 'wave' || q.down || q.gut < 1) return false; q.wantBig = true; return true; };
  run.pick = (i, c) => { const k = picking(i), card = k && k.cards[c]; if (!card || !give(P[i], card.id)) return false; const e = g.emit('card', P[i].x, P[i].y); e.p = i; e.kind = card.kind; e.id = card.id; e.level = card.level; k.left--; hand(i); return true; };
  run.reroll = (i) => { const k = picking(i); if (!k || P[i].rerolls <= 0) return false; P[i].rerolls--; k.rerolls = P[i].rerolls; hand(i); g.emit('reroll', P[i].x, P[i].y).p = i; return true; };
  run.skip = (i) => { const k = picking(i); if (!k) return false; heal(P[i], T.GROW.skipHeal); k.left--; hand(i); return true; };

  run.step = (dt) => {
    dt = dt > 0 ? Math.min(dt, 0.05) : 0; if (!dt) return;
    g.beginEvents(); m.begin(); run.time += dt; S.t += dt;
    for (let i = 0; i < P.length; i++) if (P[i].bot) stepBot(g, i, dt);
    if (S.phase === 'break') { let left = 0; for (let i = 0; i < P.length; i++) left += S.picks[i] ? S.picks[i].left : 0; if (left <= 0) intro(run.wave + 1, false); g.endEvents(); m.finish(); return; }
    if (S.phase === 'won') { for (const p of P) { p.hurtT += dt; p.vx = p.vy = 0; } g.endEvents(); m.finish(); return; }
    if (S.phase === 'intro' && (g.skipIntro || S.t >= (S.newRoom ? INTRO_ROOM : INTRO))) begin();
    if (S.phase !== 'lost') run.tallyAll.time += dt;
    if (S.phase === 'wave') { const W = T.WAVES[run.wave]; S.left = W.boss ? S.t : Math.max(0, W.secs - S.t); g.stepArrivals(dt); }
    stepFriends(g, dt); g.buildGrid(); if (S.phase !== 'lost') stepWeapons(g, dt); else run.jets.length = 0;
    stepShots(g, dt); stepZones(g, dt); stepEnemies(g, dt); stepDrops(g, dt);
    g.compact(run.enemies, 'enemyN'); g.compact(run.shots, 'shotN'); g.compact(run.zones, 'zoneN'); g.compact(run.drops, 'dropN');
    if (S.phase === 'wave') {
      let up = 0; for (let i = 0; i < P.length; i++) if (!P[i].down) up++;
      if (g.boss) bossBar(g);
      if (!up) { phase('lost'); g.emit('lost', P[0].x, P[0].y); }
      else if (T.WAVES[run.wave].boss ? g.bossDone : S.left <= 0) sweep();
    } else if (S.phase === 'sweep' && S.t >= SWEEP) rest();
    g.endEvents(); m.finish();
  };

  run.snapshot = () => {
    if (S.phase !== 'break' && S.phase !== 'intro') return null; const c = (v) => JSON.parse(JSON.stringify(v));
    return { v: 1, mode: run.mode, tries: run.tries, seed, upright, wave: run.wave, room: run.room, time: run.time, phase: S.phase, t: S.t, newRoom: S.newRoom, level: S.level, corn: g.corn, banked: S.banked, tally: c(S.tally), picks: c(S.picks), rng: rng.get(), uid: g.uid, mess: m.save(), tallyAll: c(run.tallyAll),
      players: P.map((p) => ({ friend: p.friend, x: p.x, y: p.y, dirX: p.dirX, dirY: p.dirY, face: p.face, hp: p.hp, gut: p.gut, down: p.down, usedRevives: p.usedRevives, rerolls: p.rerolls, kills: p.kills, dealt: p.dealt, painted: p.painted, weapons: p.weapons.map((w) => ({ id: w.id, level: w.level })), foods: { ...p.foods } })) };
  };
  function resume(s) {
    const n = Math.max(0, Math.min(WAVES - 1, s.wave | 0)); s.players.slice(0, 2).forEach((q, i) => {
      const p = P[i]; p.foods = {}; for (const id in q.foods || {}) if (T.FOODS[id]) p.foods[id] = Math.min(T.FOODS[id].max, q.foods[id] | 0); p.weapons = (q.weapons || []).filter((w) => T.WEAPONS[w.id]).slice(0, C.WEAPON_SLOTS).map((w) => newWeapon(w.id, Math.max(1, Math.min(5, w.level | 0)))); restat(p);
      for (const k of ['x', 'y', 'dirX', 'dirY', 'face', 'hp', 'gut', 'usedRevives', 'rerolls', 'kills', 'dealt', 'painted']) if (isFinite(q[k]) && q[k] !== null) p[k] = +q[k]; p.hp = Math.max(1, Math.min(p.hpMax, p.hp));
    });
    const keep = P.map((p) => [p.x, p.y, p.dirX, p.dirY, p.face]); intro(n, true); m.load(s.mess); g.flushEvents();
    P.forEach((p, i) => { [p.x, p.y, p.dirX, p.dirY, p.face] = keep[i]; });
    run.time = +s.time || 0; S.level = Math.max(1, s.level | 0); S.need = T.GROW.need(S.level); g.corn = +s.corn || 0; S.corn = Math.floor(g.corn); S.banked = s.banked | 0; S.newRoom = !!s.newRoom; S.tally = s.tally || null; Object.assign(run.tallyAll, JSON.parse(JSON.stringify(s.tallyAll || {})));
    rng.set(s.rng >>> 0); g.uid = s.uid | 0;
    if (s.phase === 'break' && n < WAVES - 1) { phase('break'); S.t = +s.t || 0; P.forEach((p, i) => { const k = s.picks && s.picks[i]; S.picks[i] = k ? { left: k.left | 0, cards: k.cards || [], rerolls: p.rerolls } : { left: 0, cards: [], rerolls: p.rerolls }; }); } else S.t = +s.t || 0;
  }

  /* ---- for tests, bots and the page's own switches ---- */
  run.debug = {
    give: (p, id) => (P[p] ? give(P[p], id) : false),
    /** Straight to the start of wave n (0..11). From the very start of a run each friend is also given about the picks they would have earned by then (bare: true: nothing). */
    setWave: (n, bare = false) => { n = Math.max(0, Math.min(WAVES - 1, n | 0)); const first = run.time === 0; if (first && !bare && n > 0) { for (let i = 0; i < P.length; i++) run.debug.grow(i, EARNED[n]); S.level = Math.max(1, EARNED[n] - n + 1); S.need = T.GROW.need(S.level); } intro(n, true); if (first && n < 3) g.flushEvents(); },
    spawn: (type, x, y) => { if (T.BOSSES[type]) { const e = addBoss(g, type, x, y); return e; } if (!T.ENEMIES[type]) return null; return addCleaner(g, type, x, y); },
    kill: () => { for (let i = 0; i < run.enemyN; i++) if (run.enemies[i].state !== 'off') g.beat(run.enemies[i], 0); },
    bot: (p, skill) => { if (P[p]) { P[p].bot = skill ? makeBot(Math.max(1, Math.min(4, skill | 0)), seed, p) : null; P[p].mx = P[p].my = 0; } },
    /** Dirty this share (0..1) of the floor at once, in big splats. */
    fill: (amount = 1) => { const st = 170, nx = Math.ceil(run.arena.w / st), ny = Math.ceil(run.arena.h / st), n = Math.round(nx * ny * Math.max(0, Math.min(1, amount))); for (let i = 0; i < n; i++) { const k = (i * 37) % (nx * ny); m.stamp('splat', (k % nx + 0.5) * st, (((k / nx) | 0) + 0.5) * st, 125, rng() * 6.283, 0, 0.9, P[0].color, 0); } },
    gut: (p, v = 1) => { if (P[p]) fillGut(g, p, v); },
    /** n picks taken at once as bot 2 would choose them: a build to try a late wave with. */
    grow: (p, n) => { const q = P[p]; if (!q) return; const was = q.bot, k = { left: 1, cards: [], rerolls: 0 }, ph = S.phase, old = S.picks[p]; q.bot = q.bot || makeBot(2, seed, p); for (let i = 0; i < n; i++) { S.phase = 'break'; S.picks[p] = k; k.left = 2; k.cards = deal(g, q); if (k.cards.length) { let t = 0; while (k.left === 2 && t++ < 60) stepBot(g, p, 0.5); } } S.phase = ph; S.picks[p] = old; q.bot = was; q.hp = q.hpMax; },
    /** One more shot, one more kernel: only to make a busy step for the timing test. */
    shot: (kind, x, y, a) => { const s = g.shot(kind, 'shot.drop', 0, x, y); s.vx = Math.cos(a) * 60; s.vy = Math.sin(a) * 60; s.life = 5; s.dmg = 1; s.pierce = 99; return s; }, corn: (x, y) => { const d = g.drop('corn1', x, y, 1); d.t = 1; return d; },
    tune: T, extra: X,
  };

  for (const p of P) p.weapons.push(newWeapon(T.ANIMALS[p.friend].start));
  if (snap) resume(snap); else intro(0, true);
  return run;
}
