// Stall Wars: the rules. createWorld gives a match to play (wars.js). No DOM: runs under node.
import { War } from './wars.js';

export const createWorld = (opts = {}) => new War(opts);
