// Poop Hockey: every number and name (CONTRACT.md). x along the table (player 1 has the -x half), y across it, 0,0 the middle. Seconds, units.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 lying down, 900 x 1035..2000 upright. Read it when you need it
/** the table: half its length and width, how round its corners are, half a drain's opening, how thick the walls are drawn (sides, ends) */
export const TABLE = Object.freeze({ L: 720, W: 360, corner: 120, mouth: 150, post: 12, wall: 42, end: 74 });

export const TUNE = Object.freeze({
  hz: 120, bite: 9,           // steps a second; nothing moves further than `bite` units between two looks
  r: 35, big: 56, tiny: 23, grow: 0.3,      // the poop, and seconds to change size
  R: 60,                      // a plunger
  top: 1850,                  // the poop's top speed
  drag: 0.24,                 // the wet floor: part of the speed lost a second
  wall: 0.93, bounce: 0.82,   // what is left after a wall; how lively a plunger is
  follow: 44, reach: 2700,    // a plunger after a mouse or a finger: how eagerly, and its top speed
  slope: 520,                 // the floor falls away just in front of a drain: a poop on the lip rolls in
  walk: 1020, ease: 0.075,    // with keys or a stick: top speed, seconds to get there
  countIn: 3, goalWait: 1.35, // seconds
  stuck: 7, dripWarn: 0.8, dripAgain: 2.5, dripPush: 640,
  // the messy table: one thing at a time
  first: 6, gap: [5, 8], warn: 1,
  puddle: { r: 128, last: 9, turn: 2.1, speed: 1.35, min: 260 },      // in it: radians a second, times the speed (by and by), never slower than min
  twin: { last: 13, fade: 1.6 }, size: { last: 8 },
  // the streaks (2026-12-29, the owner: "it should leave behind streaks of poop that alter how it behaves when it travels back across"). A poop faster than
  // `min` smears the floor in pieces `seg` long and `w` of its own radius wide, which stay for `last` seconds (the last `fade` of them weaker) and are
  // washed away by a puddle. A streak is a rail of something sticky: a poop that touches one not its own of the last `fresh` seconds loses the part of
  // its speed that goes ACROSS the streak (`grip` of it a second) and keeps the part that goes along it, so it is dragged round to run along the
  // streak; no streak makes it slower than `keep`. `max` pieces at once, the oldest go first.
  streak: { min: 300, seg: 64, w: 0.46, reach: 0.5, last: 15, fade: 4, fresh: 0.6, grip: 5, keep: 240, wash: 7, max: 220 },
  // breaking apart (2026-12-29, the owner: "maybe sometimes if it's been hit hard enough it'll break apart into multiple pieces"). A plunger that meets
  // the poop at `hard` or more breaks it, `chance` of the time, into three pieces of `size` of its radius that fan out by `fan` radians. It is still one
  // poop: the first piece down a drain is the goal and the others go with it. Not while there are two poops or one of another size, and not again
  // within `again` seconds.
  split: { hard: 1540, chance: 0.6, size: 0.64, fan: 0.42, again: 12 },
});
export const MESS = { puddle: 'Slippery!', twin: 'Two poops!', big: 'Big poop!', tiny: 'Tiny poop!' };
export const MESS_IDS = Object.keys(MESS);

export const TABLES = { messy: { name: 'Messy', say: 'puddles and surprises' }, clean: { name: 'Plain', say: 'only the streaks' } };
export const TABLE_IDS = Object.keys(TABLES);
export const GOALS = [5, 7, 11];
/** the computer. late: seconds behind it sees the poop; speed: its plunger's top speed; blur: how far off it aims at a drain, miss: how far off it judges a shot it has to stop (units); looks: how many walls it can think round */
export const CPUS = [null,
  { name: 'Sleepy', say: 'just woke up', late: 0.3, speed: 340, strike: 520, blur: 80, miss: 330, looks: 0, rest: 0.95 },
  { name: 'Steady', say: 'has a system', late: 0.17, speed: 700, strike: 900, blur: 30, miss: 185, looks: 1, rest: 0.3 },
  { name: 'Sharp', say: 'has a trophy', late: 0.08, speed: 1050, strike: 1420, blur: 12, miss: 125, looks: 3, rest: 0.08 },
];

/* the friends: names and poo colours as in poodrain/js/core/catalog.js. The colour is the plunger's and the name tag's */
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Pigeon',   poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', poo: { color: [100, 78, 40] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 168, 170]];      // player 1 hot pink, player 2 teal: the ring round their plunger and their end of the table

export const KEYS = [      // KeyboardEvent.code: up, left, down, right ON THE SCREEN. One player: either set
  { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] },
  { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] },
];
/** speed in the units of the result screen: made up, and it sounds right */
export const kmh = (v) => Math.round(v * 0.052);

/* ---- where the table lies on the sheet: LIVE, set by place() */
export const LAY = { upright: false, x: 800, y: 494, z: 1 };
export function place() {
  const up = VIEW.h > VIEW.w, long = 2 * (TABLE.L + TABLE.end), wide = 2 * (TABLE.W + TABLE.wall); LAY.upright = up;
  if (up) { const bar = 96; LAY.z = Math.min((VIEW.w - 16) / wide, (VIEW.h - 2 * bar) / long); LAY.x = VIEW.w / 2; LAY.y = VIEW.h / 2; }
  else { const bar = 82; LAY.z = Math.min((VIEW.w - 8) / long, (VIEW.h - bar - 8) / wide); LAY.x = VIEW.w / 2; LAY.y = bar + (VIEW.h - bar) / 2 - 2; }
  return LAY;
}
/** a place on the table -> on the sheet. Upright: player 1's end is at the bottom */
export const sheetX = (x, y) => LAY.x + (LAY.upright ? y : x) * LAY.z;
export const sheetY = (x, y) => LAY.y + (LAY.upright ? -x : y) * LAY.z;
export const tableX = (sx, sy) => (LAY.upright ? LAY.y - sy : sx - LAY.x) / LAY.z;
export const tableY = (sx, sy) => (LAY.upright ? sx - LAY.x : sy - LAY.y) / LAY.z;
