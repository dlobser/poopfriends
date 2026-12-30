// Bowl Patrol: every number, name and word (CONTRACT.md). Seconds and room units; 0, 0 is the top left corner of the room, y DOWN.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 or more lying down, 900 x 1035..2000 upright. Read it when you need it
/** the room, all of it on screen. toilets: their middles; seat: where it comes out of player 1 (player 2 is the mirror of it) */
export const ROOMS = {
  wide: { W: 1600, H: 900, floor: 806, toilets: [530, 800, 1070], seat: [138, 470], fall: 1 },
  tall: { W: 900, H: 1440, floor: 1346, toilets: [265, 450, 635], seat: [128, 800], fall: 1.4 },
};
/** a toilet: how high its rim is, half its opening, where the two ends of the rim are and how thick */
export const BOWL = { rim: 122, mouth: 40, end: 62, thick: 13, side: 72, full: 3 };

export const TUNE = Object.freeze({
  hz: 60, tall: 172,           // how high a friend is drawn, standing
  v: 1580, g: 1300,            // every shot leaves this fast and falls like this: one arc for all four
  low: -1.45, high: 1.5,       // how far down and up a behind can point, radians (0: level, at the other wall)
  swing: 11,                   // radians a second towards where a pointer or a stick says
  turn: [0.65, 2.3, 0.4],      // keys: at first, at most, and how long it takes to get there
  tap: 0.16,                   // a press shorter than this is a tap: then the bomb waits for the second press
  pellet: { every: 0.09, push: 72, spread: [0.018, 0.06], warm: 1.6, r: 9 },
  bomb: { wait: 4, fuse: 1.7, reach: 215, push: 1500, shards: 12, shard: 40, r: 17 },
  cannon: { wait: 3, push: 3700, r: 21 },
  floater: { wait: 7, fuse: 1.0, life: 5, r: 48, rise: 15, kick: 270, heavy: 4.5 },
  most: 1150,                  // the most speed one knock can give
  flinch: 0.8, proof: 2.5,     // hit by the other one's poop; and how long nothing more happens to them
  breath: 3.4, first: 3.8, fall: 2.6,
  chain: 25, juggle: 15, plunge: 100, clean: 100, plop: 1, plopEvery: 0.4,
});

/** the four poops, in the order of the slots */
export const POOPS = [
  { id: 'pellets', name: 'Pellets', wait: 0 }, { id: 'bomb', name: 'Bomb', wait: TUNE.bomb.wait }, { id: 'cannon', name: 'Cannonball', wait: TUNE.cannon.wait }, { id: 'floater', name: 'Floater', wait: TUNE.floater.wait },
];

/** every: seconds between things at the start; fall: how fast they come; more: how much quicker both get with every flush; aim: how many of them are headed for a toilet */
export const PACES = {
  easy:    { name: 'Easy', say: 'a quiet morning', every: 2.35, fall: 0.8, more: 0.06, aim: 0.7 },
  regular: { name: 'Regular', say: 'the usual traffic', every: 1.75, fall: 1, more: 0.075, aim: 0.8 },
  nasty:   { name: 'Nasty', say: 'chili night', every: 1.3, fall: 1.2, more: 0.09, aim: 0.88 },
};
export const PACE_IDS = Object.keys(PACES);
export const ROUND = { secs: 29, more: 1.5, most: 40, two: 0.9, plunger: [20, 30], lull: 0.5 };

/** What falls. r: size, m: weight, fall: how fast it wants to fall, k: how soon it does, drag: sideways, bounce, pts, soft: how much of a pellet it feels,
    from: the flush it first turns up in, w: how often after that. say: the line on the card. */
export const KINDS = {
  towel:   { name: 'Paper towel', r: 33, m: 0.7, fall: 96, k: 2.2, drag: 0.5, bounce: 0.2, pts: 30, soft: 1, from: 1, w: 1, flutter: [150, 1.7], say: 'Light. It flutters, and pellets move it easily.' },
  sock:    { name: 'Sock', r: 29, m: 1, fall: 135, k: 1.7, drag: 0.4, bounce: 0.25, pts: 30, soft: 1, from: 1, w: 1, say: 'One of a pair. The other one went down already.' },
  brick:   { name: 'Brick', r: 32, m: 5, fall: 300, k: 1.3, drag: 0.25, bounce: 0.12, pts: 60, soft: 0.5, from: 2, w: 0.75, say: 'Pellets hardly move it. Give it the cannonball.' },
  hair:    { name: 'Hair clump', r: 33, m: 0.6, fall: 112, k: 2, drag: 0.6, bounce: 0.1, pts: 40, soft: 1, holes: 0.5, from: 3, w: 0.9, flutter: [420, 0.75], say: 'Drifts from side to side. Half the pellets go straight through.' },
  duck:    { name: 'Rubber duck', r: 30, m: 0.9, fall: 205, k: 1.6, drag: 0.2, bounce: 0.86, pts: 45, soft: 1, floors: 3, from: 3, w: 0.9, say: 'Bounces off everything. The floor, too.' },
  wipes:   { name: 'Wet wipes', r: 36, m: 2, fall: 165, k: 1.5, drag: 0.4, bounce: 0.15, pts: 30, soft: 0.8, from: 4, w: 0.7, say: '“Flushable”. One hard hit, and it is three wipes.' },
  phone:   { name: 'Phone', r: 27, m: 1.6, fall: 185, k: 1.5, drag: 0.3, bounce: 0.2, pts: 55, soft: 0.9, from: 5, w: 0.75, ring: [1.1, 1.7], say: 'It rings, and buzzes itself off course.' },
  car:     { name: 'Toy car', r: 30, m: 2.2, fall: 200, k: 1.2, drag: 0.08, bounce: 0.45, pts: 60, soft: 0.8, from: 6, w: 0.75, side: 1, say: 'Comes in from the side, at speed.' },
  teeth:   { name: 'False teeth', r: 28, m: 1.3, fall: 170, k: 1.6, drag: 0.25, bounce: 0.3, pts: 60, soft: 1, hops: 2, from: 7, w: 0.75, say: 'On the floor they hop back to the nearest toilet.' },
  ball:    { name: 'Bowling ball', r: 41, m: 12, fall: 230, k: 0.9, drag: 0.15, bounce: 0.1, pts: 120, soft: 0.35, from: 8, w: 0.4, say: 'All of the cannonball. Then all of it again.' },
  wipe:    { name: 'Wipe', r: 23, m: 0.4, fall: 92, k: 2.4, drag: 0.6, bounce: 0.1, pts: 20, soft: 1, from: 0, w: 0, flutter: [170, 1.4], say: '' },
  plunger: { name: 'Plunger', r: 29, m: 1.2, fall: 118, k: 2, drag: 0.5, bounce: 0.2, pts: 0, soft: 1, from: 0, w: 0, say: 'The one thing you WANT in a toilet. It clears one clog.' },
};
export const KIND_IDS = Object.keys(KINDS);

/* the friends: names as everywhere on the site; size against each other (the figures count it) */
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   size: 0.92, hood: [234, 48, 130] },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   size: 0.96, hood: [190, 98, 60] },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  size: 0.90, hood: [96, 76, 70] },
  goose:    { name: 'Honk',      animal: 'Goose',    size: 1.00, hood: [250, 226, 200] },
  cow:      { name: 'Patty',     animal: 'Cow',      size: 1.04, hood: [250, 226, 206] },
  hippo:    { name: 'Propeller', animal: 'Hippo',    size: 1.12, hood: [178, 80, 130] },
  bird:     { name: 'Splat',     animal: 'Pigeon',   size: 0.88, hood: [24, 132, 130] },
  elephant: { name: 'Dumpy',     animal: 'Elephant', size: 1.20, hood: [42, 176, 172] },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
Object.defineProperty(ANIMALS, 'kengo', { value: { name: 'Kengo', animal: 'Kengo', size: 0.92, hood: [90, 60, 50] } });      // the figures know him; he is not on the list
export const STAGE = { figure: 0.19 };      // js/figure: how tall a friend is at scale 1, of 900
export const PLAYER_COLORS = [[240, 34, 122], [30, 150, 190]];      // their arc, their slots and their name

/* KeyboardEvent.code. up, down: turn the aim; fire: the four slots. One player may use either set, and 1 2 3 4 */
export const KEYS = [
  { up: ['KeyW', 'KeyA'], down: ['KeyS'], fire: [['Space'], ['KeyD'], ['KeyF'], ['KeyG']], caps: ['Space', 'D', 'F', 'G'] },
  { up: ['ArrowUp', 'ArrowLeft'], down: ['ArrowDown', 'ArrowRight'], fire: [['KeyJ', 'Enter', 'NumpadEnter'], ['KeyK'], ['KeyL'], ['Semicolon', 'ShiftRight']], caps: ['J', 'K', 'L', ';'] },
];
export const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
export const PAD_CAPS = ['A', 'X', 'B', 'Y'], MOUSE_CAPS = ['Left', 'Right', 'Middle', 'Wheel'];

/* ---- where the room lies on the sheet: LIVE, set by place() */
export const LAY = { upright: false, x: 0, y: 0, z: 1, room: ROOMS.wide };      // x, y: the room's top left corner on the sheet; z: sheet units to a room unit
export function place(upright = LAY.upright) {
  const R = upright ? ROOMS.tall : ROOMS.wide, up = VIEW.h > VIEW.w; LAY.upright = upright; LAY.room = R;
  const top = up ? 92 : 0, foot = up ? Math.max(0, Math.min(460, VIEW.h - top - R.H * 0.62)) : 0; LAY.z = Math.min(VIEW.w / R.W, (VIEW.h - top - foot) / R.H);      // upright: thumbs live below the room
  LAY.x = (VIEW.w - R.W * LAY.z) / 2; LAY.y = up ? top + Math.max(0, (VIEW.h - top - foot - R.H * LAY.z) / 2) : (VIEW.h - R.H * LAY.z) / 2; return LAY;
}
/** the four slots of player p on the sheet: { x, y, r }. Laid out like the buttons of a controller. On glass (touch) they are what is pressed. */
const SLOT = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, r: 0 }));
export function slotAt(p, i, touch) {
  const o = SLOT[i], z = LAY.z;
  if (touch) { const r = LAY.upright ? 86 : 74, cx = VIEW.w - (LAY.upright ? 268 : 190), cy = VIEW.h - (LAY.upright ? 232 : 190), d = r * 1.46; o.r = i ? r : r * 1.12; o.x = cx + [0, -d, d, 0][i] * 1.08; o.y = cy + [d, 0, 0, -d][i] * 1.0; return o; }
  const r = 38 * z, cx = LAY.x + (LAY.upright ? 100 : 158) * z, d = r * 1.42; o.r = r; o.x = p ? VIEW.w - cx + [0, -d, d, 0][i] : cx + [0, -d, d, 0][i]; o.y = LAY.y + (LAY.room.H - (LAY.upright ? 150 : 130)) * z + [d, 0, 0, -d][i]; return o;
}
