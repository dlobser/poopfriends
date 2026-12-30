// When each part of a battle cry begins in the game, in seconds after the first one, with the fighters 300 apart. (The clock of a fight holds its breath now and then; that is left out.)
import { MOVES } from '../js/core/catalog.js'; import { CRIES } from '../js/core/cries.js';
export const TIMES = { blast: [0, MOVES.blast.wind], brown: [0, MOVES.brown.wind, MOVES.brown.wind + 1.35], bomb: [0, 0.34], gey: [0, MOVES.gey.wind], spin: [0, MOVES.spin.wind + CRIES.spin.late], hat: [0, 0.41, 0.82] };
