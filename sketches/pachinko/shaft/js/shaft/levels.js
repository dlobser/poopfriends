// The levels there are. A level is plain data (js/shaft/layout.js says how it is written); the physics, the pictures and the tests take whichever they are given.
import { level1 } from './level1.js';
import { level2 } from './level2.js';
export const LEVELS = [level1, level2];
/** no: 1 .. */
export const levelNo = (no) => LEVELS.find((l) => l.no === +no) || LEVELS[0];
