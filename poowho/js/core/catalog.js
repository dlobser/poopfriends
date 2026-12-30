// Who Dealt It? : every number and name in the game (see ../../CONTRACT.md).
// Units: world units, 1 = one px of the 1600 x 900 sheet. x right, y DOWN. Seconds. Directions 0..7: 0 east, then clockwise on the screen.
export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape. Read it when needed, never keep a copy

export const TUNE = Object.freeze({
  hz: 60, crowd: 20,
  r: 24,                 // a body's radius on the floor
  tall: 122,             // how tall everybody is drawn, floor to hood
  speed: 128, ease: 0.07, notch: 0.045,       // walking; seconds to get going or stop; seconds for each eighth of a turn
  findFirst: 5, find: 4, time: 90,
  // The bell (2026-12-29, the owner: "i fart - but then - i don't fart right away? And there's a counter that doesn't seem related to anything?"):
  // the ring round the clock fills every gasEvery; when it is full BOTH players get gas for one (never more than gasMost held) and the score at the
  // top counts up. A press lets one go at once, right where the dealer stands. There are no big ones any more (bigLife, bigSmell, wobble: unused).
  gasEvery: 8, gasMost: 1, need: 5,
  scatter: 10,           // a cloud shows up to this far from where it was dealt
  cloudDelay: 0, cloudLife: 7, bigLife: 10, smell: 125, bigSmell: 170,
  tellMin: 2.5, tellMax: 10.5,                // the score counts a cloud at the first bell that is tellMin after it: so at most gasEvery + tellMin later
  wobble: 0.55, wave: 1.1,
  reach: 95, cone: 50 * Math.PI / 180, point: 1.0, blush: 3, again: 1.2,      // accusing
  fidget: 9, fidgetSit: 16, fidgetMost: 2.5, shift: 50,      // see CONTRACT.md 1: fidgets
  settle: 0.35, near: 30,                     // standing still this long, this near to a chair (or the cooler ...) uses it
  decoys: 1.8, decoyBig: 0,                // clouds of the game's own animals for each gas that comes in (18 animals), and how many are big
  huff: 1.3, endTime: 3.6, wins: 3,
});
export const DIRX = [1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2], DIRY = [0, Math.SQRT1_2, 1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2];

export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   many: 'Bun-Buns',   size: 0.92 },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   many: 'Cubbies',    size: 0.96 },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  many: 'Squirts',    size: 0.90 },
  goose:    { name: 'Honk',      animal: 'Goose',    many: 'Honks',      size: 1.00 },
  cow:      { name: 'Patty',     animal: 'Cow',      many: 'Patties',    size: 1.04 },
  hippo:    { name: 'Propeller', animal: 'Hippo',    many: 'Propellers', size: 1.12 },
  bird:     { name: 'Splat',     animal: 'Pigeon',   many: 'Splats',     size: 0.88 },
  elephant: { name: 'Dumpy',     animal: 'Elephant', many: 'Dumpies',    size: 1.20 },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];      // player 1 hot pink, player 2 teal

/** The room's two shapes: for a screen lying down and for one standing up. x0..y1: the floor. */
export const ROOMS = {
  wide: { w: 1600, h: 900, x0: 40, y0: 216, x1: 1560, y1: 872 },
  tall: { w: 900, h: 1300, x0: 36, y0: 216, x1: 864, y1: 1272 },
};
/** What stands about. w, d: its foot on the floor (0: nothing to walk into). */
export const THINGS = {
  chair:  { w: 66, d: 46, name: 'the chairs' },
  chairE: { w: 46, d: 60, name: 'the side chairs' }, chairW: { w: 46, d: 60, name: 'the side chairs' },
  cooler: { w: 56, d: 44, name: 'the water cooler' },
  plant:  { w: 56, d: 44, name: 'the plant' },
  table:  { w: 132, d: 74, name: 'the magazines' },
  board:  { w: 0, d: 0, name: 'the notice board' },
  toilet: { w: 0, d: 0, name: 'the toilet door' },
  exit:   { w: 0, d: 0, name: 'the way out' },
};
/** four waiting rooms: the walls' and floor's colours (js/art/room.js) */
export const PLACES = ['mint', 'peach', 'sky', 'lilac'];

export const LEVELS = [null, { name: 'Dozy', say: 'misses most of it' }, { name: 'Awake', say: 'keeps an eye out' }, { name: 'Sharp', say: 'never blinks' }];

/** Keyboard (KeyboardEvent.code). One player: the first set, and the arrows walk too. */
export const KEYS = [
  { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', deal: 'KeyF', accuse: 'KeyG' },
  { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight', deal: 'KeyK', accuse: 'KeyL' },
];
