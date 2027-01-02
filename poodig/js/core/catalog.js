// Poop Dig: every number, name and word (CONTRACT.md). Seconds, radians and FIELD UNITS: 0, 0 is the top left corner of the field, x right, y DOWN, 1200 x 900.
// An angle of 0 looks right and grows clockwise. place() and aim() say where the field lies on the sheet.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 or more lying down, 900 wide and up to 2050 high upright

/** the field: its size, how deep the open air above the icing is, the size of a cell, and how deep the plate and the walls around it are drawn (they lie OUTSIDE 0..W, 0..H) */
export const FIELD = Object.freeze({ W: 1200, H: 900, air: 110, cell: 6, plate: 34, wall: 16 });
/** what a cell is made of. Everything but AIR stops a lump; only WALL (whatever is outside the field) can never be eaten. */
export const MAT = Object.freeze({ AIR: 0, SPONGE: 1, JAM: 2, CHOC: 3, FUDGE: 4, POOP: 5, NUGGET: 6, SWEET: 7, CRUMB: 8, WALL: 9,
  BISCUIT: 10, FONDANT: 11, BITTEN: 12, MOUSSE: 13, DOUGH: 14, GOO: 15, TOFFEE: 16 });      // BISCUIT: hard maze walls. FONDANT: the first bite only cracks it (BITTEN), the second eats it. MOUSSE: gone in no time. DOUGH: rises again. GOO: runny jam, it flows. TOFFEE: what a fallen toffee leaves in the way
export const MATS = 17;
export const BANDS = ['Sponge', 'Jam sponge', 'Chocolate', 'Fudge'];
/** where the four bands begin (field y), and how far a border may wave up and down */
export const BAND = Object.freeze({ at: [110, 300, 490, 690], wave: 14 });

export const HERO = Object.freeze({
  r: 22, eat: 24,                       // his body; what he clears around him: a tunnel is 48 wide
  open: 230,
  //      air sponge jam choc fudge poop nugget sweet crumb: how fast he gets through a whole tunnel's width of it
  //      then: wall(-) biscuit fondant(he stops and cracks it) bitten mousse dough goo toffee
  speed: [230, 170, 155, 135, 115, 150, 90, 60, 190, 0, 46, 60, 185, 225, 150, 165, 50],
  hose: 155,                            // no faster than this while it comes out of him (he cannot sprint and poop: a new player would outrun what he means to hit)
  quick: 0.5,                           // share of the way to a new speed and direction in one step
  dead: 0.18, straight: 14, lane: 20,   // the stick's dead middle; degrees off a straight line that still count as straight; how far off the middle of a tunnel he is still slid into it
  apart: 40,                            // two heroes nearer than this drift apart while they move
  safe: 2, down: 1.3, lives: 3, spare: [20000, 40000],
});
/** the gut: a list of lumps, oldest first, each the colour of what it was. bite: cells to a bite (half a body-length of tunnel); one bite is one lump, times `gives` for what it was made of */
export const GUT = Object.freeze({ holds: 30, start: 15, bite: 29, gives: [0, 1, 1.1, 1.2, 1.35, 0.6, 1.2, 0.5, 1.6, 0, 1.2, 1, 1, 0.7, 0.9, 1.3, 1.2] });
export const POOP = Object.freeze({ rate: 7, speed: 520, range: 260, r: 6, blob: 9, spread: 0.1, drift: 300, reach: 44, assist: 0.7, turn: 220, strain: 0.5 });      // blob: how big it sticks; assist: this far off straight back (radians) it still finds a creature by itself; turn: standing still, he turns his back on one this near
/** the Push button. tap: shorter than this is a dash; ready: held so long the Big One is ready. dash: lumps it costs, speed in the open and how many times faster than eating in cake, seconds, seconds until the next, how far behind him a creature is blown still */
export const PUSH = Object.freeze({ tap: 0.4, soon: 0.22, ready: 0.75, dash: 3, fast: 620, dig: 2.3, secs: 0.2, cool: 0.6, blow: 105, blown: 0.6, slow: 150 });
/** the Big One: lumps it costs, speed, range, size, hits it counts for, what it smashes round itself when it meets something hard, the plug it leaves in soft cake, seconds a snail lies on its back */
export const BIG = Object.freeze({ cost: 8, speed: 430, range: 560, r: 15, hits: 2, smash: 38, blob: 24, flip: 3.5 });
export const FONDANT = Object.freeze({ bite: 0.24, crack: 38 });      // seconds he stands before it; how much one bite cracks
export const DOUGH = Object.freeze({ rise: 8, room: 10 });            // seconds until it grows back; never nearer than this to anybody
/** what he finds and carries (one at a time), and what he finds and eats */
export const TOOLS = Object.freeze({ bell: { secs: 5 }, trap: { r: 24, secs: 45, holds: 4.5 }, nugget: {} });
export const FOODS = Object.freeze({ pepper: { secs: 7, speed: 1.35, hose: 205 }, mouth: { secs: 8, eat: 40, speed: 170 }, jelly: {} });
export const THING_R = 15;
export const SLICK = Object.freeze({ r: 78, secs: 16, daze: 1.4, grip: 0.045, fast: 1.2 });
export const COAT = Object.freeze({ steps: 4, hold: 0.35, shed: 0.9, slow: 0.15, grace: 0.4 });      // grace: after the last step has fallen off it cannot hurt him yet for so long
export const NUGGET = Object.freeze({ r: 17, gone: 0.55 });      // eaten when this share of it is
export const SWEET = Object.freeze({ r: 30, wide: 24, deep: 3, least: 0.35, firm: 0.6, wobble: 0.85, pull: 1500, top: 620, gone: 0.5, reach: [0.95, 0.72], many: [4, 6] });      // reach: how much of a creature's, of a hero's own radius counts when it comes down on them (kinder to him); the strip below it: wide to each side, deep in cells; under `least` it wobbles, above `firm` it settles again
/** everything that drops. r: size. How it moves and what it does when it lands is in js/game/sweets.js */
export const DROPS = Object.freeze({
  boil: { name: 'Boiled sweet', r: 30 }, roller: { name: 'Gobstopper', r: 22, roll: 205, secs: 3.6 }, mallow: { name: 'Marshmallow', r: 30, top: 105, pull: 220 }, jelly: { name: 'Jelly', r: 26, hop: [190, -310] },
  toffee: { name: 'Toffee', r: 27 }, popper: { name: 'Popper', r: 23, fuse: 0.6, clear: 92, hits: 125, hurts: 78 }, glass: { name: 'Sugar glass', r: 27 }, bead: { name: 'Beads', r: 16, chain: 4, quick: 0.2 }, nug: { name: 'Nugget', r: 17 },
});
export const DROP_IDS = ['boil', 'roller', 'mallow', 'jelly', 'toffee', 'popper', 'glass', 'bead'];
export const TREAT = Object.freeze({ r: 13, many: 3 });

/* how fast a creature gets through the new insides: biscuit, fondant, bitten, mousse, dough, goo, toffee */
const more = (a, hard = 14, soft = 90) => [...a, 0, hard, Math.max(hard, 24), 60, soft, 50, 45, 12];
/** r: body; open: speed in tunnels; chew: how fast it gets through a full width of each material (as HERO.speed; 0: not at all); from: the first cake it is in */
export const KINDS = Object.freeze({
  mite:   { name: 'Mite',   r: 17, open: 150, chew: more([150, 55, 52, 48, 44, 25, 25, 0, 90]), from: 1 },
  fizzer: { name: 'Fizzer', r: 18, open: 120, chew: more([120, 50, 47, 44, 40, 25, 25, 0, 80]), from: 3 },
  borer:  { name: 'Borer',  r: 18, open: 110, chew: more([110, 150, 138, 120, 102, 110, 60, 0, 110], 40), from: 5 },
  scooter: { name: 'Scooter', r: 16, open: 188, chew: more([188, 6, 6, 6, 6, 6, 6, 0, 60], 4, 6), last: 45, taste: 1, from: 2 },                 // only ever follows open tunnels, and fast: plug them
  guzzler: { name: 'Guzzler', r: 19, open: 125, chew: more([125, 62, 58, 54, 50, 30, 60, 0, 90]), taste: 1, eats: 1.1, more: 0.12, from: 4 },      // after whatever drops, and after food, before it is after him
  snail:   { name: 'Snail',   r: 19, open: 88,  chew: more([88, 46, 44, 42, 40, 30, 30, 0, 80]), taste: 0, from: 6 },                              // nothing sticks to it from the front
  lurker:  { name: 'Lurker',  r: 18, open: 82,  chew: more([82, 46, 44, 42, 40, 25, 25, 0, 80]), taste: 1, sees: 165, aim: 0.55, lunge: 440, far: 0.5, tired: 1.9, cool: 2.6, from: 7 },      // lies in the cake and waits
  doubler: { name: 'Doubler', r: 21, open: 118, chew: more([118, 50, 48, 46, 44, 25, 25, 0, 80]), taste: 0, splits: 'bit', from: 8 },              // four hits make two of it
  bit:     { name: 'Half',    r: 13, open: 165, chew: more([165, 50, 48, 46, 44, 25, 25, 0, 80]), need: 2, taste: 1, from: 99 },
  plasterer: { name: 'Plasterer', r: 18, open: 112, chew: more([112, 60, 56, 52, 48, 40, 40, 0, 90]), taste: 1, from: 9 },                        // walks where he walked and fills the tunnel behind it
});
/** hits it takes to set one */
export const needOf = (kind) => KINDS[kind].need || COAT.steps;
export const KIND_IDS = Object.keys(KINDS);
export const FIZZ = Object.freeze({ range: 300, warn: 0.6, spray: 0.8, wait: 3, wide: 13, grow: 1100, near: 60 });
export const RISE = Object.freeze({ wait: [1.5, 4], after: 2.2, cake: 0.04, most: 0.4, last: 1.2, cap: 215, touch: 0.78 });      // after: and each one waits so much longer than the one before (they come one by one, not in a crowd). cap: no creature is ever faster than this; touch: share of the two bodies' reach at which it has him

export const POINTS = Object.freeze({ cell: 10 * 36 / (44 * 48), set: [200, 300, 400, 500], nugget: 150, flat: [0, 800, 2000, 4000], treat: 500, split: 100, food: 50 });      // cell: ten for a body-length of tunnel
export const RULE = Object.freeze({ hz: 60, serve: 0.9, cleared: 2.4, over: 1.6 });

/** the cakes, one after the other, then round again. icing, the four bands from top to bottom, the hard sweets, the air in the tunnels */
export const FLAVOURS = [
  { name: 'Birthday',   icing: [255, 244, 236], bands: [[244, 205, 118], [232, 104, 134], [150, 88, 52], [98, 54, 40]],    sweet: [66, 176, 226] },
  { name: 'Lemon',      icing: [255, 250, 214], bands: [[252, 226, 92], [255, 164, 62], [166, 118, 48], [112, 74, 34]],    sweet: [226, 62, 112] },
  { name: 'Mint',       icing: [226, 255, 240], bands: [[150, 222, 184], [240, 236, 214], [62, 138, 118], [84, 52, 44]],   sweet: [238, 74, 74] },
  { name: 'Blueberry',  icing: [240, 234, 255], bands: [[214, 196, 240], [116, 106, 206], [92, 66, 128], [62, 44, 82]],    sweet: [250, 204, 66] },
  { name: 'Carrot',     icing: [255, 246, 228], bands: [[238, 158, 84], [250, 232, 196], [186, 96, 44], [116, 66, 40]],    sweet: [104, 190, 86] },
  { name: 'Red velvet', icing: [255, 250, 246], bands: [[206, 54, 62], [250, 226, 220], [138, 34, 52], [84, 30, 44]],      sweet: [92, 214, 206] },
  { name: 'Pistachio',  icing: [250, 255, 226], bands: [[182, 206, 98], [244, 142, 160], [116, 130, 60], [82, 64, 38]],    sweet: [172, 96, 214] },
  { name: 'Gingerbread', icing: [255, 252, 248], bands: [[222, 146, 78], [190, 108, 54], [160, 82, 44], [108, 56, 36]],   sweet: [214, 40, 58], top: 3 },
  { name: 'Battenberg', icing: [255, 226, 150], bands: [[252, 170, 190], [255, 224, 122], [240, 132, 164], [240, 196, 92]], sweet: [70, 150, 220], top: 2, checks: 1 },
  { name: 'Banana bread', icing: [255, 238, 176], bands: [[250, 226, 142], [226, 180, 100], [184, 126, 72], [124, 80, 50]], sweet: [120, 92, 214], top: 3, fleck: [70, 40, 30], flecks: 0.45 },
  { name: 'Cheesecake', icing: [214, 46, 80], bands: [[255, 242, 206], [255, 226, 170], [246, 190, 124], [184, 116, 62]],  sweet: [60, 170, 150], top: 1 },
  { name: 'Trifle',     icing: [255, 255, 255], bands: [[255, 206, 218], [255, 230, 140], [212, 66, 96], [128, 44, 78]],   sweet: [96, 190, 90], top: 2, fleck: [240, 50, 80], flecks: 0.35 },
  { name: 'Rocky road', icing: [120, 72, 54],   bands: [[126, 82, 62], [92, 56, 46], [150, 98, 78], [66, 42, 40]],         sweet: [255, 176, 60], top: 3, fleck: [255, 226, 224], flecks: 0.42 },
];
/** colours that are the same in every cake: a tint from EXTRA on. In the order of TINT */
export const EXTRA = 240, TINT = Object.freeze({ biscuit: 240, fondant: 241, mousse: 242, dough: 243, goo: 244, toffee: 245, roller: 246, glass: 247, jelly: 248, popper: 249, mallow: 250, bead: 251 });
const EXTRAS = [[250, 206, 134], [255, 150, 196], [255, 250, 236], [238, 212, 152], [222, 20, 62], [186, 96, 22], [255, 92, 60], [150, 214, 250], [92, 206, 96], [226, 40, 60], [255, 244, 246], [176, 96, 226]];
/** a tint is one colour of one cake: flavour * 8 + 1..4 for a band, + 5 for its sweets. Cells, lumps and the gut hold tints, so poop keeps its colour. */
export const tintOf = (flavour, k) => flavour * 8 + k;
export const colorOf = (tint) => { if (tint >= EXTRA) return EXTRAS[tint - EXTRA] || EXTRAS[0]; const f = FLAVOURS[tint >> 3], k = tint & 7; return !f ? [120, 80, 50] : k === 5 ? f.sweet : f.bands[Math.max(0, k - 1)] || f.bands[0]; };

/** For the picture: how long (seconds) to hold everything still at a hit. The simulation knows nothing of it; main does it when stage.hold says so. */
export const stopOf = (e) => (e.type === 'burst' ? 0.09 : e.type === 'thud' ? 0.03 : e.type === 'land' ? (e.n || e.heroes ? 0.05 + 0.07 * e.power : 0) : e.type === 'set' ? 0.04 : e.type === 'hurt' || e.type === 'saved' ? 0.1 : 0);
/** For the picture, LIVE: how much it shakes. 0: it stands still, 1: all of it (Settings writes it) */
export const FEEL = { shake: 1 };

export const WORDS = {
  title: 'Poop Dig', tag: 'Eat your way through the cake. Poop on whatever follows you.', loading: 'Baking the cake', wet: 'The cake did not come out. Reload to try again.',
  play: 'Play', two: 'Two players', twoSay: 'together in one cake', how: 'How to play', settings: 'Settings', music: 'Music', fx: 'Effects', shake: 'Shake', picture: 'Picture', done: 'Done', gotIt: 'Got it', back: 'Back', letsEat: "Let's eat!",
  paused: 'Paused', resume: 'Resume', restart: 'Restart', quit: 'Quit to title', again: 'Play again', over: 'All out of lives', best: 'Best', newBest: 'New best!', oldBest: 'The best before was',
  cake: 'Cake', score: 'Score', lives: 'Lives', gut: 'Gut', empty: 'Nothing left. Eat something!', blocked: 'No room back there', hosed: 'Poop', cleared: 'Cake finished!', spare: 'One more life!',
  hungry: 'Empty! Eat', eatFirst: 'Eat first', last: 'The last one. It hurries!', eatThem: 'Eat the nuggets while you can',
  who: 'Who is hungry?', player: 'Player', change: 'Change', taken: 'Player',
  reached: 'reached', set: 'set hard', flat: 'flattened', nuggets: 'nuggets eaten', most: 'ate the most', even: 'Fair shares!', together: 'Together you got to cake',
  shakes: ['Off', 'Some', 'Full'], pictures: ['Plain', 'Good', 'Best'], off: 'off', full: 'Full screen', turn: 'For two players, turn the screen on its side.',
  tips: [
    ['Eat', 'Push into the cake. All of it is food, and it fills your gut.'],
    ['Run and poop', 'Hold Poop. It comes out behind you, onto whatever chases you.'],
    ['Four hits', 'Four hits set one hard. Stop too soon and it shakes them off.'],
    ['Drop a sweet', 'Eat the cake from under a big sweet, then get out of the way.'],
  ],
  more: 'Push: tap to dash right through them, hold it and let go for the Big One. Use: ring a bell, lay a trap, or pick up a nugget and drop it.',
  push: 'Push', use: 'Use', carry: 'Start from cake', itemNames: { bell: 'Bell', trap: 'Trap', nugget: 'Nugget' },
  /* one line each, shown once, the first time it matters. {push} {use} {poop}: that button */
  hints: {
    dash: '{push} Tap Push to dash, right through anything. It costs three lumps.',
    big: '{push} Hold Push, then let go: the Big One. It flies far and smashes biscuit.',
    nugget: '{use} Stand by a nugget and press Use to pick it up. Press again to drop it on somebody.',
    bell: '{use} A bell! Press Use to ring it. They all go and look.',
    trap: '{use} Sticky toffee! Press Use to leave it behind you. The next one is stuck.',
    pepper: 'Hot pepper: you are quick for a while.', mouth: 'Big mouth: huge bites, even of biscuit.', jelly: 'Jelly coat: the next bump does not count.',
    mite: 'Mites follow you. Poop on them.',
    scooter: 'Scooters are fast, but never dig. Plug the tunnel behind you.', fizzer: 'Fizzers shake, then spray in a straight line. Step aside.', guzzler: 'Guzzlers eat whatever could drop. Get there first.',
    borer: 'Borers dig almost as fast as you.', snail: 'Nothing sticks to a snail from the front. Get behind it, or give it the Big One.', lurker: 'Eyes in the cake? A lurker. It jumps, then it is tired.',
    doubler: 'Four hits make two of a doubler. Two more for each half.', plasterer: 'Plasterers fill your tunnels up behind you.',
    roller: 'Gobstoppers roll on when they land, away from you.', mallow: 'Marshmallows float down and take along whoever they touch. They never hurt you.', jellydrop: 'Jellies bounce once.', toffee: 'Toffee stays where it lands and blocks the way.',
    popper: 'Poppers go off when they land. Keep away!', glass: 'Sugar glass breaks into a slippery patch.', bead: 'Beads come down one after another.',
    mousse: 'Mousse is gone in one gulp.', maze: 'Biscuit walls are hard. Follow the soft cake, or gnaw right through.', jam: 'Runny jam flows into your tunnels. It slows them down.', fondant: 'Fondant takes two bites: crack it, then eat it.', dough: 'Dough rises again behind you.',
    hollow: 'There is a big hole in this cake, with something in it.', rings: 'Rings of biscuit, one inside the other. Each has a gap.',
  },
  stuck: 'You are never stuck: you can eat through anything, even poop.',
  ways: { move: 'move and eat', poop: 'poop', push: 'push', use: 'use', thumb: 'Left thumb: move and eat', other: 'Right thumb: poop, push, use', stick: 'stick or d-pad', arrows: 'arrows', keys: 'the keys', thumbs: 'your thumbs', pad: 'controller', none: 'plug in a controller' },
};

/* KeyboardEvent.code. One person alone may use either set. */
export const KEYS = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], poop: ['Space', 'KeyF'], push: ['KeyE'], use: ['KeyQ'], move: 'W A S D', cap: 'Space', pushCap: 'E', useCap: 'Q' },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], poop: ['Enter', 'NumpadEnter', 'ShiftRight'], push: ['Slash', 'Numpad0'], use: ['Period', 'NumpadDecimal'], move: 'the arrows', cap: 'Enter', pushCap: '/', useCap: '.' },
];
export const PAD_CAP = 'A', PAD_PUSH = 'X', PAD_USE = 'Y';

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
export const MARKS = [[240, 48, 127], [40, 158, 190]];      // player 1, player 2

/* ---- where the field lies on the sheet: LIVE. place() decides the size (main calls it when the window changes), aim() moves the camera of an upright phone. */
/** x, y: where the field's 0, 0 is on the sheet; z: sheet units to a field unit; win: the part of the sheet the field is seen in; whole: all of it is in view; top: the strip for the score; foot: what is left below for thumbs; side: how wide the margin at each side is */
export const LAY = { upright: false, whole: true, x: 0, y: 0, z: 1, win: { x: 0, y: 0, w: 1600, h: 900 }, top: 0, foot: 0, side: 0 };
export const ACROSS = 620;      // field units across an upright phone
export function place(upright = VIEW.h > VIEW.w, players = 1) {
  const F = FIELD, L = LAY, w = F.W + 2 * F.wall, h = F.H + F.plate; L.upright = upright; L.whole = !upright || players > 1;
  if (!upright) { L.top = L.foot = 0; L.z = Math.min(VIEW.h / h, (VIEW.w - 300) / w); L.side = (VIEW.w - w * L.z) / 2; L.win = { x: L.side, y: (VIEW.h - h * L.z) / 2, w: w * L.z, h: h * L.z }; }
  else { L.top = 112; L.side = 0; L.z = VIEW.w / (L.whole ? w : ACROSS); const room = VIEW.h - L.top, high = Math.min(h * L.z, Math.max(room * 0.6, room - 330)); L.win = { x: 0, y: L.top, w: VIEW.w, h: high }; L.foot = room - high; }
  return aim(F.W / 2, 0);
}
/** the camera looks at x, y (field); it never shows more than the walls and the plate */
export function aim(x, y) {
  const F = FIELD, L = LAY, V = L.win, hw = V.w / L.z / 2, hh = V.h / L.z / 2, mid = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : v < lo ? lo : v > hi ? hi : v), cx = mid(x, hw - F.wall, F.W + F.wall - hw), cy = mid(y, hh, F.H + F.plate - hh);
  L.x = V.x + V.w / 2 - cx * L.z; L.y = V.y + V.h / 2 - cy * L.z; return L;
}
/** field -> sheet */
export const toX = (x) => LAY.x + x * LAY.z, toY = (y) => LAY.y + y * LAY.z;

/* ---- LOOK's own numbers and colours (js/art, js/stage, js/render). Lengths in field units, times in seconds; p is an event's `power`. */
export const LOOK = {
  sun: [-0.492, -0.586, 0.643],      // where the light comes from, y down
  beast: { mite: [158, 208, 46], fizzer: [58, 150, 232], borer: [150, 84, 214], scooter: [255, 138, 40], guzzler: [244, 120, 168], snail: [226, 190, 120], lurker: [196, 40, 96], doubler: [40, 190, 180], bit: [40, 190, 180], plasterer: [240, 236, 226] },      // the creatures' main colours, for icons and the like
  room: { wall: [58, 138, 142], stripe: [46, 118, 126], table: [96, 52, 88], plate: [246, 238, 224], rim: [240, 48, 127], post: [255, 246, 232], twist: [240, 48, 127] },
  icing: { deep: 15, drip: 30 },      // how thick it lies on the cake, how far the longest tongue hangs down
  shake: { land: [5, 15], hurt: 9, set: 2.5, serve: 7, fall: 1.5, max: 20, gone: 0.32 },      // sheet units; land: [at p 0, more by p]; gone: seconds to a third of it
  zoom: { land: 0.022, set: 0.004 },
  drop: 0.5,      // when in the `serve` second the cake lands on its plate
  many: { bits: 420, puffs: 60, pops: 26 },
};
