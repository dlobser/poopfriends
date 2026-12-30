// Don't Step In It: every number, name and word (CONTRACT.md). Seconds and floor units; 0, 0 is the top left corner of the floor, y down the screen.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 or more lying down, 900 x 1035..2000 upright. Read it when you need it
export const CELL = 6, COARSE = 3;            // one cell of the muck; cells to one square of the grid the reach of things is judged on
/** the floor, and the picture it lies in: how much wall there is to the left and above, and the whole of it */
export const ROOMS = {
  wide: { w: 1482, h: 756, left: 59, top: 116, W: 1600, H: 900 },
  tall: { w: 840, h: 1380, left: 30, top: 116, W: 900, H: 1524 },
};

export const TUNE = Object.freeze({
  hz: 60,
  feet: 11, body: 21,          // what can step in it (the circle under a friend); what bumps
  tall: 104,                   // how high a friend is drawn
  turn: 4.6, tight: 36,        // radians a second, and the smallest circle a friend can walk
  behind: 38, trail: 17,       // how far behind the feet it comes out; half its width
  dry: 6,                      // seconds until it is crusted
  // holding it in
  hold: { tap: 0.09, max: 2.5, small: 19, big: 47, burst: 52, push: [0.2, 0.95], last: [0.3, 0.75] },
  // stepping in it
  skid: 0.45, shoes: 3, wallSkid: 0.32, slow: 0.72, slowFor: 1.6, forget: 0.4,      // forget: how much of the speed won by eating a slip costs
  // eating
  bite: 32, foods: 3, stay: 17, combo: 4.2,
  chili: 5, cheese: 6, prunes: 6, beans: 2, blast: 128, paper: 5, soak: 10, soap: 640,
  // the mop
  warn: 3, cross: 1.9, carry: 0.6,
  bank: { x: 118, y: 80, pack: 0.6, most: 0.25 },
  full: 0.33,                  // as much of the floor as this under muck, and the mop comes early
  squeeze: 15, wave: 50, corn: 10, yard: 40,      // points; yard: so much trail for a point
  countIn: 3, fall: 1.7, roundWait: 2.6, rounds: 3,
});

/** v: speed at the start, more: for each thing eaten, top; grace: after a slip; mop: seconds between waves, first and then each time less by `sooner`, never under `least`; visit: seconds between visitors; special: how likely a food is a special one */
export const PACES = {
  easy:    { name: 'Easy', say: 'a stroll', v: 122, more: 1.9, top: 205, grace: 1.5, mop: 42, sooner: 2, least: 26, visit: [15, 22], special: 0.5 },
  regular: { name: 'Regular', say: 'a brisk walk', v: 148, more: 2.6, top: 265, grace: 1.1, mop: 33, sooner: 2.5, least: 18, visit: [11, 17], special: 0.5 },
  nasty:   { name: 'Nasty', say: 'cannot wait', v: 184, more: 3.4, top: 330, grace: 0.85, mop: 26, sooner: 2.5, least: 14, visit: [7, 12], special: 0.45 },
};
export const PACE_IDS = Object.keys(PACES);

/** say: shown over the friend when it is eaten */
export const FOODS = {
  corn:   { name: 'Corn', say: '' },
  chili:  { name: 'Chili', say: 'Hot feet!' },
  cheese: { name: 'Cheese', say: 'Blocked up!' },
  prunes: { name: 'Prunes', say: 'The runs!' },
  beans:  { name: 'Beans', say: 'Uh-oh...' },
  roll:   { name: 'Paper', say: 'Paper trail!' },
  soap:   { name: 'Soap', say: 'Whoosh!' },
};
export const SPECIALS = ['chili', 'cheese', 'prunes', 'beans', 'roll', 'soap'];
export const ROBOT = 'Nigel';      // the robot vacuum

/** whose muck a cell holds (field.who, the low bits) and what sort it is (+ KIND.x) */
export const WHO = Object.freeze({ one: 0, two: 1, robot: 2, beetle: 3, bank: 4, paper: 5 }), LUMP = 8, RUNNY = 16;
/** what did you in, for the result; %: the other one's name */
export const CAUSES = {
  own: 'Stepped in your own trail.', lump: 'Tripped over your own boulder.', runny: 'Slipped in your own runs.', theirs: 'Stepped in what % left behind.', bank: 'Waded into the bank the mop left.', wall: 'Walked into the wall.',
  robot: `Bumped into ${ROBOT} the vacuum.`, robotmuck: `Stepped in what ${ROBOT} smeared about.`, ball: 'Run over by a beetle and its ball.', beetle: 'Stepped in what the beetle left.', paper: 'The paper had soaked through.',
};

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
export const PLAYER_COLORS = [[240, 34, 122], [30, 150, 190]];      // the ring round their feet, their shoes and their name

export const KEYS = [      // KeyboardEvent.code: which way on the screen; hold: clench
  { ways: { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] }, hold: ['Space', 'ShiftLeft'] },
  { ways: { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] }, hold: ['Enter', 'ShiftRight', 'NumpadEnter'] },
];

/* ---- where the room lies on the sheet: LIVE, set by place() */
export const LAY = { upright: false, x: 0, y: 0, z: 1, room: ROOMS.wide };      // x, y: the floor's top left corner on the sheet; z: sheet units to a floor unit
export function place(upright = LAY.upright) {
  const R = upright ? ROOMS.tall : ROOMS.wide, up = VIEW.h > VIEW.w; LAY.upright = upright; LAY.room = R;
  // the window may have been turned round since the run began: then the room is simply fitted in
  const top = up ? 96 : 0, foot = up && upright ? Math.max(0, Math.min(210, VIEW.h - top - R.H)) : 0; LAY.z = Math.min(VIEW.w / R.W, (VIEW.h - top - foot) / R.H);
  LAY.x = (VIEW.w - R.W * LAY.z) / 2 + R.left * LAY.z; LAY.y = top + (VIEW.h - top - foot - R.H * LAY.z) / 2 + R.top * LAY.z; return LAY;
}
