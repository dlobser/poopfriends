// Poo Golf: the rules. createWorld gives one hole to play (world.js); what moves on it is in sim.js.
import { World } from './world.js';

export function createWorld(opts = {}) { return new World(opts); }
