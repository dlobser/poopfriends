// Look Out Below: every number, name and word (CONTRACT.md); the places are in worlds.js. World units: x to the right from the left end of the park, y UP from the path. Seconds.

export const VIEW = { w: 1600, h: 900 };      // the sheet, LIVE, set by main: 1600 x 900 or more lying down, 900 wide and taller upright
export { WORLDS, WORLD_IDS } from './worlds.js';      // the places: how big, what stands where, who is there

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
  gravity: 1650, tail: [-34, -16], r: 13, kind: 9,      // kind: how much wider than they look the person of the card is to a poop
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
/** each once a run; which of them a world has is in worlds.js */
export const SPECIALS = Object.freeze({
  coffee:      { points: 150, word: 'In the coffee!',   name: 'Coffee with a splash' },
  topping:     { points: 80,  word: 'Extra topping!',   name: 'Extra topping' },
  paper:       { points: 60,  word: 'Breaking news!',   name: 'Breaking news' },
  tuba:        { points: 200, word: 'In the tuba!',     name: 'A new note for the tuba' },
  general:     { points: 50,  word: 'At ease!',         name: 'The general, at ease' },
  windscreen:  { points: 60,  word: 'Wipers on!',       name: 'A windscreen' },
  convertible: { points: 120, word: 'Nice seats!',      name: 'The open car' },
  cake:        { points: 300, word: 'Something new!',   name: 'The wedding cake' },
  noodles:     { points: 200, word: 'Extra broth!',     name: 'Extra broth' },
  cat:         { points: 80,  word: 'Bad luck!',        name: 'The lucky cat, less lucky' },
  train:       { points: 120, word: 'Express delivery!', name: 'Express delivery' },
  horn:        { points: 200, word: 'Low note!',        name: 'A low note for the horn' },
  fondue:      { points: 150, word: 'Cheese course!',   name: 'The cheese course' },
  snowman:     { points: 60,  word: 'Not snow!',        name: 'The snowman' },
  goat:        { points: 50,  word: 'Baa!',             name: 'A goat' },
  gondola:     { points: 120, word: 'Room with a view!', name: 'The cable car' },
  sax:         { points: 200, word: 'All that jazz!',   name: 'All that jazz' },
  swan:        { points: 120, word: 'Swan dive!',       name: 'The swan boat' },
  grill:       { points: 120, word: 'Well done!',       name: 'The barbecue, well done' },
  pool:        { points: 100, word: 'Floater!',         name: 'A floater in the pool' },
  gnome:       { points: 60,  word: 'Gnome alone!',     name: 'The garden gnome' },
  mower:       { points: 120, word: 'Fresh cut!',       name: 'The robot mower' },
});
export const WORDS = Object.freeze({ head: 'Bullseye!', body: "Got 'em!", wrong: 'Wrong one!', late: 'Too slow!', empty: 'Empty!', full: 'Full!', close: 'So close!', see: '!' });
export const RANKS = [
  [0, 'Egg', 'Everyone went home clean.'],
  [150, 'Fledgling', 'People have begun to look up.'],
  [350, 'Windowsill Regular', 'Someone is writing to the council.'],
  [600, 'Sky Menace', 'Umbrella sales are up.'],
  [900, 'Terror of the Terrace', 'They have moved the picnic indoors.'],
  [1250, 'Legend of the Lamp Post', 'There will be a statue. You know what to do with it.'],
];

/* ------------------------------------------------------------------ what people are made of */
export const SKIN = [[255, 212, 178], [240, 184, 140], [206, 142, 98], [158, 100, 66], [112, 70, 50]];
export const HAIR = { red: [238, 84, 26], black: [58, 42, 52], yellow: [252, 208, 74], grey: [196, 196, 204], brown: [112, 82, 66], none: null };
export const COATS = { pink: [246, 74, 142], teal: [36, 158, 160], green: [104, 168, 74], purple: [142, 84, 160], blue: [66, 116, 196], white: [246, 240, 228], brown: [150, 96, 60], orange: [242, 130, 44],
  // what plain people wear: quiet, and no word for it on any card
  stone: [176, 168, 158], slate: [134, 144, 154], fawn: [172, 152, 130], moss: [142, 148, 126] };
export const QUIET = ['stone', 'slate', 'fawn', 'moss'];
export const LEGS = [[74, 60, 96], [96, 72, 58], [52, 74, 92], [120, 92, 122], [64, 60, 66]];
export const HATS = { yellow: [255, 210, 40], bowler: [66, 48, 60], cap: [226, 58, 52], sun: [246, 222, 160], keeper: [54, 110, 66], top: [54, 44, 58], veil: [255, 252, 246], band: [255, 255, 255] };
/** the big things people hold: where (forward of them, up from their feet), how the arms go (0 down, 1.57 straight out), behind: drawn behind them; hit: where a poop counts as in
    it, when it is one of catalog.SPECIALS: forward, up, how wide. Everything small is at 51, 108 */
export const GEAR = Object.freeze({
  tuba: { at: [34, 196], arm: 1.35, hit: [34, 196, 34] }, paper: { at: [34, 92], arm: 1.35 },
  ramen: { at: [50, 104], arm: 1.45, hit: [50, 122, 36] }, paddle: { at: [46, 124], arm: 2.1 }, bear: { at: [34, 92], arm: 1.3 }, guitar: { at: [14, 76], arm: 0.9 },
  alphorn: { at: [22, 124], arm: 1.2, hit: [262, 46, 36] }, skis: { at: [-36, 100], arm: 0.5, behind: true }, key: { at: [50, 110], arm: 1.9 }, crook: { at: [48, 90], arm: 1.5 },
  fondue: { at: [50, 100], arm: 1.45, hit: [50, 118, 36] }, shovel: { at: [46, 84], arm: 1.1 }, pizza: { at: [56, 116], arm: 1.9, hit: [66, 130, 30] }, sax: { at: [30, 84], arm: 1, hit: [56, 92, 28] },
  pancakes: { at: [52, 112], arm: 1.7, hit: [52, 142, 32] }, binoculars: { at: [26, 146], arm: 2.3 }, mat: { at: [-34, 96], arm: 0.4, behind: true }, board: { at: [30, 76], arm: 0.7 },
  sausage: { at: [50, 116], arm: 1.9, hit: [58, 176, 24] }, can: { at: [46, 74], arm: 0.9 }, duckring: { at: [4, 62], arm: 1.5 }, blower: { at: [44, 70], arm: 0.9 }, party: { at: [51, 108], arm: 1.5 }, club: { at: [38, 84], arm: 0.9 }, flamingo: { at: [48, 84], arm: 1.5 },
});

/* ------------------------------------------------------------------ the camera */
export const ZOOMS = [1.62, 1.28, 1, 0.8, 0.62], ZOOM_NAMES = ['Close', 'Nearer', 'Normal', 'Wider', 'Far'];

export const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], poop: ['Space'] };
