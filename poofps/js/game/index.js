// The rules of the game. CONTRACT.md section 9. No DOM: runs in node.
//   const game = createGame({ map, skill, seed, cast, god, all });   game.step(input) once every DT
// The parts: player.js (Kengo's feet, hands on the Use button), machines.js (doors, lifts, lights, triggers), weapons.js (what he
// holds), shots.js (everything in the air, bursts, clouds, waves), friends.js (the eight), pickups.js (items, furniture, powers),
// scene.js (what RENDER draws). Each part keeps its own things on `game`; the numbers are the catalog's.
import { DT, AMMO, SKILLS, WEAPONS } from '../core/catalog.js';
import { rng, clamp } from '../core/util.js';
import { sectorAt } from '../map/index.js';
import { castSheets } from '../cast/index.js';
import { createPlayer, stepPlayer } from './player.js';
import { createMachines, stepMachines } from './machines.js';
import { createWeapons, stepWeapons } from './weapons.js';
import { createShots, stepShots } from './shots.js';
import { createFriends, stepFriends } from './friends.js';
import { createThings, stepThings } from './pickups.js';
import { createSeen, stepSeen } from './seen.js';
import { createScene, fillScene } from './scene.js';

const num = (v) => (Number.isFinite(v) ? v : 0);

export function createGame({ map, skill = 2, seed = 1, cast = null, god = false, all = false }) {
  skill = clamp(Math.round(num(skill)) || 2, 1, SKILLS.length);
  let ids = 0;
  const game = {
    map, skill, god: !!god, SK: SKILLS[skill - 1], r: rng(seed), sheets: cast && cast.rabbit ? cast : castSheets(),
    time: 0, steps: 0, state: 'play', heat: 0, events: [], message: '', messageAt: 0, secretExit: false, doneAt: -1,
    stats: { covered: 0, friends: 0, items: 0, itemsAll: 0, secrets: 0, secretsAll: map.stats.secrets, time: 0, par: map.par },
    friends: [], items: [], decor: [], shots: [], clouds: [], waves: [], puffs: [],
    newId: () => ++ids,
    emit(type, x, y, z, more) { const e = { type, x, y, z }; if (more) Object.assign(e, more); game.events.push(e); return e; },
    say(text) { game.message = text; game.messageAt = game.time; game.emit('say', game.player.x, game.player.y, game.player.z, { text }); },
    tell(text) { game.message = text; game.messageAt = game.time; },      // the line without the event: when another event says it too
    finish(x, y, z, secret = false) {
      if (game.state !== 'play') return; game.state = 'done'; game.doneAt = game.time; game.secretExit = secret; game.emit('exit', x, y, z, { secret });
    },
  };
  createPlayer(game, map.things.find((t) => t.type === 'player'));
  createMachines(game); createThings(game); createFriends(game); createWeapons(game); createShots(game); createSeen(game); createScene(game);
  const p = game.player;
  for (const k in AMMO) p.ammo[k] = all ? AMMO[k].max : AMMO[k].start;
  if (all) { p.has = WEAPONS.filter(Boolean).map((w) => w.id); for (const k in p.keys) p.keys[k] = true; }

  const empty = { move: 0, strafe: 0, turn: 0, fire: false, use: false, run: false, weapon: 0 }, clean = { ...empty };
  game.step = function step(input = empty) {
    const play = game.state === 'play', i = play ? input : empty;
    clean.move = clamp(num(i.move), -1, 1); clean.strafe = clamp(num(i.strafe), -1, 1); clean.turn = num(i.turn); clean.fire = !!i.fire; clean.use = !!i.use; clean.run = !!i.run; clean.weapon = i.weapon || 0;
    game.time += DT; game.steps++; if (play) game.stats.time = game.time;
    stepPlayer(game, clean, DT);
    stepMachines(game, DT);
    stepWeapons(game, clean, DT);
    stepShots(game, DT);
    stepFriends(game, DT);
    stepThings(game, DT);
    stepSeen(game);
    fillScene(game, DT);
  };
  p.sector = sectorAt(map, p.x, p.y); fillScene(game, 0);
  return game;
}
