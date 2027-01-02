// Bowl Patrol: every number, name and word (CONTRACT.md). Seconds and room units; 0, 0 is the top left corner of the room, y DOWN.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 or more lying down, 900 x 1035..2000 upright. Read it when you need it
/** the room, all of it on screen. toilets: their middles; seat: where it comes out of player 1 (player 2 is the mirror of it) */
export const ROOMS = {
  wide: { W: 1600, H: 900, floor: 806, toilets: [530, 800, 1070], seat: [138, 470] },
  tall: { W: 900, H: 1440, floor: 1346, toilets: [265, 450, 635], seat: [128, 800] },
};
/** a toilet: how high its rim is, half its opening, where the two ends of the rim are and how thick */
export const BOWL = { rim: 122, mouth: 40, end: 62, thick: 13, side: 72, full: 3 };

export const TUNE = Object.freeze({
  hz: 60, tall: 172,           // how high a friend is drawn, standing
  g: 300,                      // a little lob: every shot is thrown so that it is AT the mark when it gets there
  low: -1.45, high: 1.5,       // how far down and up a behind can point, radians (0: level, at the other wall)
  swing: 11,                   // radians a second the behind turns after the mark
  move: [240, 900, 0.5],       // keys and sticks push the mark: units a second at first, at most, and how long it takes to get there
  near: 40,                    // the mark stays at least this far in front of the seat
  bomb: { speed: 400, gap: 0.3, r: 17, reach: 92, small: 66, grow: 0.5, hold: 1.1, fade: 0.4, late: 0.1 },      // reach: the cloud; small: the one a caught thing leaves, `late` seconds later
  pellet: { every: 0.11, speed: 760, push: 11, spread: [0.014, 0.045], warm: 1.6, r: 9 },
  cannon: { wait: 11, speed: 1250, r: 22 },
  floater: { wait: 16, speed: 460, life: 8, r: 48, rise: 15, kick: 170, heavy: 4.5 },
  most: 1150,                  // the most speed one knock can give
  flinch: 0.8, proof: 2.5,     // hit by the other one's poop; and how long nothing more happens to them
  first: 4.6, look: 1.3, count: 0.09, breath: 3.4, fall: 2.6,      // between two flushes: a look at the card, then the bombs left are counted, then a breath
  chain: 25, juggle: 15, plunge: 100, clean: 100, spare: 5, plop: 1, plopEvery: 0.4,
});

/** the four poops, in the order of the slots. wait: it comes back by itself; the bomb does not: so many a flush (flushOf) */
export const POOPS = [
  { id: 'bomb', name: 'Bomb', wait: 0 }, { id: 'pellets', name: 'Pellets', wait: 0 }, { id: 'cannon', name: 'Cannonball', wait: TUNE.cannon.wait }, { id: 'floater', name: 'Floater', wait: TUNE.floater.wait },
];

/** speed: how fast they come; crowd: how many, how close together; aim: how many of them are headed for a toilet; stock: bombs; lines: until which flush the way ahead is dotted */
export const PACES = {
  easy:    { name: 'Easy', say: 'a quiet morning', speed: 0.85, crowd: 0.85, aim: 0.7, stock: 1.15, lines: 99 },
  regular: { name: 'Regular', say: 'the usual traffic', speed: 1, crowd: 1, aim: 0.8, stock: 1, lines: 2 },
  nasty:   { name: 'Nasty', say: 'chili night', speed: 1.3, crowd: 1.25, aim: 0.88, stock: 0.95, lines: 0 },
};
export const PACE_IDS = Object.keys(PACES);
export const ROUND = { two: 1.25, each: 0.68, plunger: [16, 24] };
/** Flush n. air: seconds from the top to the rims; things: how many; every: seconds from one to the next; group: how many come close together at most; bombs: for each player */
export function flushOf(n, pace = 'regular', two = false) {
  const P = PACES[pace], k = n - 1, air = Math.max(3.4, 14 * Math.pow(0.92, k)) / P.speed, things = Math.round(Math.min(36, 7 + 1.4 * k) * P.crowd * (two ? ROUND.two : 1)), every = Math.max(0.62, 4.2 * Math.pow(0.88, k)) / P.crowd / (two ? ROUND.two : 1);
  return { air, things, every, group: Math.min(4, 2 + (k / 3 | 0)), bombs: Math.round((things * 1.25 + 3) * P.stock * (two ? ROUND.each : 1)) };
}

/** What falls. r: size, m: weight, fall: its speed against the others', k: how soon it has it again after a knock, drag: the same sideways, hits: how many bursts it takes, bounce, pts,
    soft: how much of a pellet it feels, flutter: [push, how often] it sways about its line, from: the flush it first turns up in, w: how often after that. say: the line on the card. */
export const KINDS = {
  towel:   { name: 'Paper towel', r: 33, m: 0.7, fall: 0.85, k: 2.2, drag: 1.4, hits: 1, bounce: 0.2, pts: 30, soft: 1, from: 1, w: 1, flutter: [60, 0.5], say: 'Light and slow. Poop where it is going, not where it is.' },
  sock:    { name: 'Sock', r: 29, m: 1, fall: 1, k: 1.7, drag: 1.3, hits: 1, bounce: 0.25, pts: 30, soft: 1, from: 1, w: 1, say: 'One of a pair. The other one went down already.' },
  hair:    { name: 'Hair clump', r: 33, m: 0.6, fall: 0.8, k: 2, drag: 1.3, hits: 1, bounce: 0.1, pts: 40, soft: 1, holes: 0.5, from: 2, w: 0.9, flutter: [120, 0.42], say: 'Sways from side to side on its way down.' },
  brick:   { name: 'Brick', r: 32, m: 5, fall: 1.25, k: 1.3, drag: 1.2, hits: 2, bounce: 0.12, pts: 60, soft: 0.5, from: 3, w: 0.7, say: 'Two bombs, or one cannonball.' },
  duck:    { name: 'Rubber duck', r: 30, m: 0.9, fall: 1, k: 1.3, drag: 0.8, hits: 1, bounce: 0.86, pts: 45, soft: 1, floors: 3, from: 4, w: 0.9, say: 'Bounces off the floor, and may come down in a toilet.' },
  wipes:   { name: 'Wet wipes', r: 36, m: 2, fall: 0.9, k: 1.5, drag: 1.2, hits: 1, bounce: 0.15, pts: 50, soft: 0.8, from: 5, w: 0.6, say: '“Flushable”. Comes apart into three: catch it early.' },
  phone:   { name: 'Phone', r: 27, m: 1.6, fall: 1.05, k: 1.5, drag: 1.1, hits: 1, bounce: 0.2, pts: 55, soft: 0.9, from: 6, w: 0.75, ring: [2.2, 3.6], say: 'It rings, and buzzes itself off course.' },
  car:     { name: 'Toy car', r: 30, m: 2.2, fall: 1.05, k: 1.2, drag: 0.8, hits: 1, bounce: 0.45, pts: 60, soft: 0.8, from: 7, w: 0.75, side: 1, say: 'Comes in from the side.' },
  teeth:   { name: 'False teeth', r: 28, m: 1.3, fall: 1, k: 1.6, drag: 1.2, hits: 1, bounce: 0.3, pts: 60, soft: 1, hops: 2, from: 8, w: 0.75, say: 'On the floor they hop back to the nearest toilet.' },
  ball:    { name: 'Bowling ball', r: 41, m: 12, fall: 0.95, k: 0.9, drag: 0.9, hits: 3, bounce: 0.1, pts: 120, soft: 0.35, from: 10, w: 0.35, say: 'Three bombs, or one cannonball.' },
  wipe:    { name: 'Wipe', r: 23, m: 0.4, fall: 0.8, k: 2.4, drag: 1.4, hits: 1, bounce: 0.1, pts: 20, soft: 1, from: 0, w: 0, flutter: [50, 0.6], say: '' },
  plunger: { name: 'Plunger', r: 29, m: 1.2, fall: 0.95, k: 2, drag: 1.3, hits: 1, bounce: 0.2, pts: 0, soft: 1, from: 0, w: 0, say: 'The one thing you WANT in a toilet. It clears one clog. Do not hit it.' },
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

/* KeyboardEvent.code. move: the mark goes left, right, up, down; fire: the four slots. One player may use either set, and 1 2 3 4 */
export const KEYS = [
  { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], fire: [['Space'], ['KeyE'], ['KeyR'], ['KeyQ']], caps: ['Space', 'E', 'R', 'Q'] },
  { move: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], fire: [['KeyJ', 'Enter', 'NumpadEnter'], ['KeyK'], ['KeyL'], ['Semicolon', 'ShiftRight']], caps: ['J', 'K', 'L', ';'] },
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
