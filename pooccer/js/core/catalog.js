// Pooccer: every number, name and word (CONTRACT.md). Seconds, radians and PITCH UNITS: 0, 0 is the top left corner of the floor, x along the pitch towards
// the right goal, y DOWN. The simulation only ever knows this one lying-down pitch; place() says where it lies on the sheet, and turns it on an upright phone.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 or more lying down, 900 wide and up to 2000 high upright

/** the floor, wall to wall. corner: how round its corners are. mouth: half the width of a goal; post: how thick the end of its rim is; bowl: how deep it is drawn */
export const PITCH = { L: 1440, W: 780, corner: 170, mouth: 94, post: 9, bowl: 84, wall: 20 };

/** a kart: half its length and width, the roundness of its corners, and what it does. Speeds in units a second. */
export const KART = Object.freeze({
  hl: 40, hw: 27, round: 10, m: 1,
  top: 520, engine: 1420, brake: 2100, coast: 520, carry: 130, drag: 0.5, over: 2.4,      // over: how soon it comes back to its top speed from above it, per second
  back: 370, backEngine: 2300,                                                // reversing
  face: 24, snap: 42,                    // By screen: it turns to where it is pushed at up to this many radians a second, and eases into the last bit; the SPEED it has goes on and is worn off by the tyres (grip): that is the slide
  turn: 4.9, turnFast: 4.1, turnBoost: 3.6, turnHand: 8.6, quick: 30,       // By kart: radians a second at a crawl, at top speed, boosted, on the handbrake; how soon it gets there
  grip: 1750, hold: 10, gripHand: 480, gripBack: 0.14, save: 0.5,           // the most sideways pull of the tyres; how firmly they hold below that; on the handbrake; how long grip takes to come back; how much of what a slide takes comes back as speed
  slide: { on: 130, off: 46, speed: 220, long: 0.2, wide: 0.45, kick: 175, plain: 0.3 },      // sideways speed at which a slide begins and ends; long and wide enough for the kick; plain: how much of the kick there is without the handbrake
  boost: { top: 830, engine: 2500, use: 36, fill: 7, start: 45, least: 5, can: 45 },      // of 100; per second
  ram: { hop: 330, window: 0.2, wait: 1.5, early: 0.14, most: 1130 },         // early: a press this long before it is ready still counts
  spin: { least: 540, time: 0.9, rate: 15, proof: 1.6 },                      // speed towards the other that a boosted hit needs; how long the other spins; and how long nobody can do it again
});

/** the ball. s is its size: how many piles are in it, 0..full. */
export const BALL = Object.freeze({
  r: [24, 27], m: [0.07, 0.5], full: 10, grow: 0.85,      // radius and weight at size 0, and how much more at full size
  roll: 0.45, stop: 34,                 // it loses this share of its speed a second, and this much on top
  wall: 0.78, e: [0.05, 0.36, 90, 360], ram: 0.72, rub: 0.07,      // how much life a wall leaves in it; a kart (from a nudge to a knock, at what speeds); a ram; how much a glancing touch drags it along
  soft: 700, give: 0.46, most: 1500,    // above soft, only this share of a hit's speed counts
  swing: 8,                            // a kart turns on the spot much faster than this (radians a second), but its tail strikes the ball no harder than if it did not
  nose: 20,                            // the round of a kart's nose: how far ahead of its middle the ball is pushed away from. Higher: a sharper angle off centre
  spring: 430,                         // something bouncy throws it back at least this fast
  nudge: [26, 80, 95],                 // a slow ball this close to a wall, slower than this, is rolled inward this hard
});
export const radiusOf = (s) => BALL.r[0] + BALL.r[1] * Math.pow(Math.min(1, s / BALL.full), BALL.grow);
export const massOf = (s) => BALL.m[0] + BALL.m[1] * Math.pow(Math.min(1, s / BALL.full), 1.15);
/** what a goal with this ball is worth: 1 bare, one more for every two piles, 6 at the most */
export const MOST = 6, pointsOf = (s) => Math.min(MOST, 1 + Math.floor(s / 2));

export const PILE = { r: 20, start: 10, most: 13, every: 1.5, fall: 0.95, ball: 150, kart: 70, apart: 95, wall: 62, goal: 170 };      // every: seconds between two; the rest: how far from everything a new one stays
export const CAN = { r: 24, back: 8 };      // where they stand: core/arenas.js
export const RULE = { count: [3, 1.8], goal: 2.3, late: 1.3, stall: 3.2, stallR: 72, burp: 470, blast: 210, mins: [2, 3, 5], hz: 120 };
/** where a kart stands at kick-off: [from its own goal, from the middle], parts of the floor. one: 1 against 1 */
export const SPOTS = { one: [[0.2, 0]], two: [[0.22, -0.16], [0.13, 0.17]] };

/** For the picture: how long (seconds) to hold everything still at a hit. The simulation knows nothing of it; main does it when stage.hold says so. */
export const stopOf = (e) => (e.type === 'hit' ? (e.power < 0.38 ? 0 : 0.015 + 0.055 * e.power + (e.ram ? 0.015 : 0)) : e.type === 'spin' ? 0.08 : e.type === 'goal' ? 0.14 : e.type === 'bump' && e.power > 0.6 ? 0.03 : 0);

/** For the picture, LIVE: how much it shakes, is pushed and comes nearer at a hit. 0 = it stands still, 1 = all of it (Settings may write it; js/stage reads it every frame) */
export const FEEL = { shake: 1 };

export const LEVELS = { easy: { name: 'Easy', say: 'forgets to brake' }, fair: { name: 'Regular', say: 'knows the way' }, good: { name: 'Nasty', say: 'has done this before' } };
export const LEVEL_IDS = Object.keys(LEVELS);
export const TEAMS = [{ name: 'Pink', color: [240, 34, 122], dark: [165, 15, 80] }, { name: 'Teal', color: [30, 160, 190], dark: [13, 90, 110] }];
/** seats in the order of match.karts: even ones are the left team's, odd ones the right team's */
export const SEATS = [0, 1, 2, 3], teamOf = (seat) => seat & 1;

/* KeyboardEvent.code. One person alone may use either set. */
export const KEYS = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], boost: ['Space', 'KeyF'], ram: ['KeyG', 'KeyE'], brake: ['KeyH', 'ShiftLeft', 'KeyQ'], move: 'W A S D', caps: ['Space', 'G', 'H'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], boost: ['Enter', 'NumpadEnter', 'KeyK'], ram: ['ShiftRight', 'KeyL'], brake: ['Slash', 'ControlRight', 'Semicolon'], move: 'the arrows', caps: ['Enter', 'Shift', '/'] },
];
export const PAD_CAPS = ['A', 'X or B', 'LB or RB'], DOES = ['boost', 'ram', 'handbrake'];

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

/* ---- where the pitch lies on the sheet: LIVE, set by place(). Lying down: as it is. Upright: a quarter turn, so that the right goal is at the top. */
export const LAY = { upright: false, x: 0, y: 0, z: 1, top: 0, foot: 0 };      // x, y: where the pitch's 0, 0 is on the sheet; z: sheet units to a pitch unit; top: the strip for the score; foot: what is left below for thumbs
export function place(upright = VIEW.h > VIEW.w) {
  const P = PITCH, w = P.L + 2 * P.bowl + 8, h = P.W + 2 * P.wall; LAY.upright = upright;
  if (upright) { LAY.top = 104; const foot = Math.min(330, Math.max(0, VIEW.h - 104 - w * 0.8)); LAY.z = Math.min((VIEW.w - 8) / h, (VIEW.h - LAY.top - foot) / w); LAY.x = (VIEW.w - P.W * LAY.z) / 2; LAY.y = LAY.top + (w / 2 + P.L / 2) * LAY.z; LAY.foot = VIEW.h - LAY.top - w * LAY.z; }
  else { LAY.top = 78; LAY.z = Math.min(VIEW.w / w, (VIEW.h - LAY.top) / h); LAY.x = (VIEW.w - P.L * LAY.z) / 2; LAY.y = LAY.top + (VIEW.h - LAY.top - P.W * LAY.z) / 2; LAY.foot = 0; } return LAY;
}
/** pitch -> sheet */
export const toX = (x, y) => (LAY.upright ? LAY.x + y * LAY.z : LAY.x + x * LAY.z), toY = (x, y) => (LAY.upright ? LAY.y - x * LAY.z : LAY.y + y * LAY.z);
/** a heading on the pitch -> on the sheet */
export const toA = (a) => (LAY.upright ? a - Math.PI / 2 : a);
/** a push on the screen (right, down) -> on the pitch */
export const pushOf = (x, y) => (LAY.upright ? [-y, x] : [x, y]);
