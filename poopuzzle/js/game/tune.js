// Backed Up, the rules: every number that is a matter of taste (CONTRACT.md section 3). Times in seconds, speeds in rows a second,
// liquid in units (BOARD.unit = 4 fill a cell). Tuned by computer against computer: `node poopuzzle/dev/game-tune.mjs`.

export const TUNE = {
  need: 4,                                         // touching bites of a colour that are digested

  /* the round */
  countTime: 0.8,                                  // each of 3, 2, 1
  fallStart: 1.15, fallGrow: 1.17, fallMax: 15,    // the falling pair: speed at level 0, times this each level, never more
  pairsPerLevel: 8,                                // a level is this many pairs locked by the faster player

  /* the hands */
  softSpeed: 17,                                   // 'down' held
  lockDelay: 0.5, lockSoft: 3,                     // resting this long locks it; 'down' held on the ground runs that clock faster
  lockResets: 8,                                   // moves and turns that start the lock clock again, until it falls to a new low
  repeatDelay: 0.18, repeatEvery: 0.05,            // left / right held
  ledge: 0.3,                                      // a pair this little too low still slides onto a step beside it
  wetDrag: 0.55,                                   // fall speed in liquid

  /* the beats between */
  lockPause: 0.09, fallBase: 0.09, fallPerRoot: 0.075,      // a fall of n rows takes base + perRoot * sqrt(n)
  digestTime: 0.42, waitTime: 0.08,

  /* what a clear sends */
  chainMult: [1, 3, 7, 15, 30, 40, 50, 60, 70, 80],
  // So that a round ends: after heavyFrom seconds everything sent (and pourMax) grows. x = (seconds past it) / heavyEach: times 1 + x + heavyMore x^2
  heavyFrom: 30, heavyEach: 21, heavyMore: 0.2,
  sizeLess: 2,                                     // (bites - this) x chainMult[step]

  /* what arrives */
  pourMax: 40,
  pourBase: 0.25, pourPerUnit: 0.025, pourLongest: 1.2,              // how long a pour of liquid takes
  dropTime: 0.34, dropEvery: 0.05,                 // pellets and cubes: the first lands after dropTime, then one every dropEvery
  pelletUnits: 4, cubeUnits: 4,

  /* liquid */
  flowEvery: 2,                                    // steps between moves of the liquid finding its level (a unit a column each time)
  dryTime: 6, dryFade: 0.5,                        // a column that falls under a cell of liquid forgets its drying this fast
  dryDeep: 0.6,                                    // the weight of deep liquid packs its bottom hard: this much faster for every cell past the first
  filmTime: 4,                                     // a film (under a cell) loses a unit this often, each column
  flushPerBite: 3,                                 // times the chain step, for every digested bite that touches the pool

  /* how close to the end */
  dangerFrom: 0.5, dangerTo: 0.95, dangerOn: 0.6, dangerOff: 0.42,
};

// The computer, by level. see: pairs it looks ahead. hop: seconds between presses. look: before the first one. slip: how often it picks
// a poor place. noise: how unsure it is of every place. work: board trials a step (what keeps it under a millisecond).
export const CPU = [null,
  { see: 1, look: 0.6,  hop: 0.24, slip: 0.12, noise: 3.0, hard: 0.0, work: 12, unit: 1.0, small: 3,  pot: 0,    aim: 0,    guard: 0,   flush: 0.1, height: 0.10 },
  { see: 2, look: 0.32, hop: 0.12, slip: 0.03, noise: 0.6, hard: 0.9, work: 30, unit: 1.0, small: 0,  pot: 0.5,  aim: 0,    guard: 0.6, flush: 0.5, height: 0.12 },
  { see: 2, look: 0.28, hop: 0.115, slip: 0.0,  noise: 0.4, hard: 1.0, work: 40, unit: 1.0, small: -1, pot: 0.55, aim: 0.25, guard: 0.8, flush: 0.6, height: 0.12 },
];
