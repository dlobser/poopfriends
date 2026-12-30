// Look Out Below: every number, name, word and place (CONTRACT.md). World units: x to the right from the left end of the park, y UP from the path. Seconds.

export const VIEW = { w: 1600, h: 900 };      // the sheet, LIVE, set by main: 1600 x 900 or more lying down, 900 wide and taller upright
export const WORLD = Object.freeze({ w: 22400, top: 1800, edge: 330 });      // edge: how near an end of the park the pigeon can get

export const TUNE = Object.freeze({
  hz: 120,
  // flying: the pigeon has a speed along its path and the angle of that path. What is held says which angle it wants
  cruise: 760,                    // the speed of a soar, for ever
  sink: 0.055,                    // the angle a soar loses height at (radians): about 42 units a second
  low: 235,                       // a soar levels out here, just over people's heads
  climb: 0.86, climbSpeed: 500,   // flapping
  dive: 1.2, top: 1750, fall: 1450,      // the dive's angle, the fastest it gets, how hard it speeds up
  swoop: 0.98,                    // the steepest way back up with speed to spare
  rise: 1.0,                      // of `fall`: the speed that height costs on the way up
  drag: 0.3, gain: 1.3,           // how fast a soar comes down to `cruise`, and up to it
  bend: 3.7, bendMax: 9.5, tip: 5.2,      // radians a second: pulling out; when the ground is near; tipping into a dive
  turn: 0.4,                      // seconds from one way to the other
  beat: 3.1,                      // wing beats a second
  bird: 30,                       // how big it is to bump into
  bump: 0.35,                     // seconds dizzy
  perch: 78, perchSpeed: 830, lampSpeed: 640, off: 0.7,      // how near a branch, how slow, and how long after a take-off before the next one
  hop: 600, peck: 1,              // the speed off a branch; seconds of berries to a full belly
  belly: 3,
  // the drop
  gravity: 1650, tail: [-34, -16], r: 13,
  slow: 0.6, slowAfter: 0.1, aimMax: 1.5, again: 0.16,
  ring: 118, ringFast: 0.022,     // how far the splatter reaches, and what the speed of the hit adds
  // people
  seeX: 330, seeY: 390, alert: 3.2, umbrella: 4.2, umbrellaIn: 0.35, flee: 235,
  settled: 1.9, wait: 7,          // between two cards; on the first branch the clock waits this long
  splats: 150,
});

/** how tall people are: the hip, the shoulder, the middle of the head and its size */
export const BODY = Object.freeze({ hip: 46, shoulder: 100, head: 142, r: 30, w: 31, lane: 18 });

export const PACES = Object.freeze({
  gentle:  { name: 'Gentle',  say: '50 seconds a card, nobody looks up much', time: 50, notice: 1.15, walk: 0.85 },
  regular: { name: 'Regular', say: '40 seconds a card', time: 40, notice: 0.75, walk: 1 },
  spicy:   { name: 'Spicy',   say: '30 seconds a card, and they are jumpy', time: 30, notice: 0.45, walk: 1.2 },
});
export const PACE_IDS = Object.keys(PACES);
export const CARDS = 6;

export const POINTS = Object.freeze({ head: 100, body: 60, named: 150, ring: 15, wrong: 25, second: 2 });
/** each once a run */
export const SPECIALS = Object.freeze({
  coffee:      { points: 150, word: 'In the coffee!',   name: 'Coffee with a splash' },
  topping:     { points: 80,  word: 'Extra topping!',   name: 'Extra topping' },
  paper:       { points: 60,  word: 'Breaking news!',   name: 'Breaking news' },
  tuba:        { points: 200, word: 'In the tuba!',     name: 'A new note for the tuba' },
  general:     { points: 50,  word: 'At ease!',         name: 'The general, at ease' },
  windscreen:  { points: 60,  word: 'Wipers on!',       name: 'A windscreen' },
  convertible: { points: 120, word: 'Nice seats!',      name: 'The open car' },
  cake:        { points: 300, word: 'Something new!',   name: 'The wedding cake' },
});
export const WORDS = Object.freeze({ head: 'Bullseye!', body: "Got 'em!", wrong: 'Wrong one!', late: 'Too slow!', empty: 'Empty!', full: 'Full!', close: 'So close!', see: '!' });
export const RANKS = [
  [0, 'Egg', 'Everyone went home clean.'],
  [150, 'Fledgling', 'The park has begun to look up.'],
  [350, 'Windowsill Regular', 'Someone is writing to the council.'],
  [600, 'Sky Menace', 'Umbrella sales are up.'],
  [900, 'Terror of the Terrace', 'They have moved the picnic indoors.'],
  [1250, 'Legend of the Lamp Post', 'There will be a statue. You know what to do with it.'],
];

/* ------------------------------------------------------------------ what people are made of */
export const SKIN = [[255, 212, 178], [240, 184, 140], [206, 142, 98], [158, 100, 66], [112, 70, 50]];
export const HAIR = { red: [238, 84, 26], black: [58, 42, 52], yellow: [252, 208, 74], grey: [196, 196, 204], none: null };
export const COATS = { pink: [246, 74, 142], teal: [36, 158, 160], green: [104, 168, 74], purple: [142, 84, 160], blue: [66, 116, 196], white: [246, 240, 228], brown: [150, 96, 60], orange: [242, 130, 44] };
export const LEGS = [[74, 60, 96], [96, 72, 58], [52, 74, 92], [120, 92, 122], [64, 60, 66]];
export const HATS = { yellow: [255, 210, 40], bowler: [66, 48, 60], cap: [226, 58, 52], sun: [246, 222, 160], keeper: [54, 110, 66], top: [54, 44, 58], veil: [255, 252, 246], band: [255, 255, 255] };

/* ------------------------------------------------------------------ the park. [kind, x, more]; what each kind is made of is in js/game/park.js */
export const PLACES = [
  ['endtree', 170], ['shelter', 1300], ['bin', 1640], ['lamp', 2150], ['bench', 2900], ['bench', 3420], ['bush', 3150], ['bench', 3940], ['lamp', 4300],
  ['tree', 5000, { side: 1, home: true }],
  ['lamp', 5830], ['cafe', 6900], ['table', 6260, { cups: [1, 1] }], ['table', 6700, { cups: [1, 1] }], ['table', 7110, { parasol: true, cups: [1, 1] }], ['table', 7600, { parasol: true, cups: [1, 0] }], ['bush', 8080],
  ['lamp', 8420], ['fountain', 9200], ['bench', 9760], ['statue', 10560], ['bush', 10250], ['bush', 10880], ['lamp', 11200],
  ['tree', 11900, { side: -1 }],
  ['stall', 12750, { color: 'pink' }], ['stall', 13330, { color: 'yellow' }], ['stall', 13910, { color: 'teal' }], ['lamp', 14500], ['bin', 14330],
  ['bandstand', 15760], ['bench', 16420], ['lamp', 16850],
  ['car', 17360, { color: [70, 150, 190] }], ['open', 17900, { color: [240, 60, 110] }], ['car', 18440, { color: [240, 190, 60] }], ['car', 18960, { color: [120, 170, 90], flip: true }],
  ['tree', 19620, { side: 1 }],
  ['arch', 20500], ['cake', 21010], ['bush', 20180], ['lamp', 21500], ['endtree', 22230],
];
/** where the ground is a street: [from, to] */
export const STREETS = [[700, 2050], [17000, 19260]];
/** where strolling people like to stop */
export const STOPS = [900, 1500, 1900, 2500, 3180, 3680, 4550, 5450, 5900, 6480, 8250, 8750, 9500, 10150, 10950, 11450, 12500, 13040, 13620, 14200, 14800, 15100, 16150, 16650, 17120, 18170, 19200, 20050, 20800, 21400];
export const HOME = 5000, BUSKER = 15160;

/* ------------------------------------------------------------------ the camera */
export const ZOOMS = [1.62, 1.28, 1, 0.8, 0.62], ZOOM_NAMES = ['Close', 'Nearer', 'Normal', 'Wider', 'Far'];

export const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], poop: ['Space'] };
