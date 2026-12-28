// Angry Poop: the rules. createWorld gives the game to play: a level alone or in turns (world.js), or Poo Wars (wars.js).
import { World } from './world.js';
import { War } from './wars.js';

export function createWorld(opts = {}) { return opts.mode === 'wars' && opts.level && opts.level.spawns ? new War(opts) : new World(opts); }
