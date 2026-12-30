// Down the Hatch: every number and name (CONTRACT.md). Places round the tube are angles in radians: 0 at the bottom of the rim, growing the way LEFT goes
// (bottom, left side, top, right side). Distance down the tube is in rim radii, time in seconds since GO.

export const VIEW = { w: 1600, h: 900 };      // LIVE, set by main: 1600 x 900 lying down, 900 x 1035..2000 upright. Read it when you need it
export const TAU = Math.PI * 2;
/** an angle brought to -PI..PI */
export const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

export const TUNE = Object.freeze({
  hz: 120,
  spin: 3.93, ease: 0.06,     // round the rim: radians a second (a full turn in 1.6 s), seconds to get there and to stop
  half: 0.145, hit: 0.10,     // half of the rim a player takes up; half of what counts when something lands (a little kinder than it looks)
  push: 0.58,                 // shoving somebody who only sits there: part of the full speed
  apart: 6,                   // two who land on one place slide apart this fast, radians a second
  hearts: 3, flips: 1, maxFlips: 3,
  flip: 0.35, safe: 1.5, back: 3, gum: 0.8, coat: 5,      // seconds; coat: how long milk keeps the acid off
  countIn: 3, out: 3.4, lost: 1.7,      // the count; the scene at the far end; the end of somebody alone
  near: 0.15, blame: 0.9,     // how close is a near miss (radians); a hit this soon after a shove is the shover's
  react: 0.26,                // what the course allows a person to notice where to go next, on top of going there
  eye: 1.15, far: 15,         // the picture: how far the eye is behind the rim, how far down it sees (rim radii)
});
export const POINTS = { sec: 17, sweet: 20, near: 25, clean: 300, full: 100, shove: 100, gone: -250, wade: 40 };      // wade: a second, in the acid with a coat of milk

/** speed of the tube; seconds between rows; how long before it lands a place on the rim is marked; how long the whole journey; half a squeeze's gap */
export const PACES = {
  gentle:  { name: 'Gentle',  say: 'chew your food', speed: 0.84, gap: 1.42, warn: 1.9, long: 1.1, hole: 0.72 },
  regular: { name: 'Regular', say: 'like clockwork', speed: 1, gap: 1.0, warn: 1.6, long: 1, hole: 0.6 },
  spicy:   { name: 'Spicy',   say: 'you will regret it', speed: 1.2, gap: 0.7, warn: 1.3, long: 0.88, hole: 0.52 },
};
export const PACE_IDS = Object.keys(PACES);

/* The stretches. secs: at the middle pace. speed: rim radii a second. tight: times the pace's gap. wide: the tube's radius. slide: radians a second toward the
   bottom when nobody presses. mix: what comes (js/game/course.js PATTERNS) and how often. a, b: the two colours its rings take turns in, dark: far down.
   lobes, amp / frill, fine: the shape of a ring's hole. bend: how far the tube sways */
export const ZONES = [
  { id: 'throat',  name: 'The Throat', secs: 25, speed: 2.7, tight: 1.12, wide: 0.95, slide: 0, bend: 0.16, a: [226, 104, 92], b: [204, 80, 78], dark: [70, 16, 34], lobes: 3, amp: 0.05, frill: 14, fine: 0.012,
    mix: { scatter: 4, squeeze: 3, half: 1, noodle: 2 } },
  // The stomach is a script (js/game/stomach.js): its mix only names what can turn up. tints: its colours on the way through [how far, a, b]; wet: how much
  // its walls shine; churn: how deep the squeeze that runs down them is
  { id: 'stomach', name: 'The Stomach', secs: 30, speed: 2.9, tight: 1, wide: 1.05, slide: 0.35, bend: 0.12, a: [232, 128, 74], b: [208, 100, 66], dark: [92, 18, 44], lobes: 7, amp: 0.06, frill: 26, fine: 0.022, wet: 0.45, churn: 0.10,
    tints: [[0, [234, 134, 100], [212, 104, 84]], [0.3, [238, 152, 72], [214, 122, 58]], [0.5, [214, 84, 66], [186, 62, 58]], [0.72, [226, 122, 66], [200, 94, 60]], [1, [188, 70, 92], [160, 52, 78]]],
    mix: { flotsam: 1, scatter: 1, cross: 1, crawl: 1, drop: 1, bubbles: 1, bubble: 1, peas: 1, drip: 1, string: 1, jet: 1, tablet: 1, wave: 1, folds: 1, churn: 1, valve: 1 } },
  { id: 'small',   name: 'The Small Intestine', secs: 34, speed: 3.6, tight: 0.94, wide: 0.88, slide: 0, bend: 0.4, a: [58, 148, 150], b: [42, 124, 130], dark: [6, 38, 50], lobes: 0, amp: 0, frill: 34, fine: 0.03,
    mix: { spiral: 5, beads: 3, crawl: 2, turnback: 1, scatter: 2 } },
  { id: 'appendix', name: 'The Appendix', secs: 24, speed: 3.3, tight: 0.94, wide: 0.92, slide: 0, bend: 0.3, a: [138, 84, 150], b: [116, 66, 130], dark: [36, 12, 46], lobes: 7, amp: 0.035, frill: 0, fine: 0,
    mix: { odds: 5, roll: 3, gum: 2, pair: 2, turnback: 2 } },
  { id: 'colon',   name: 'The Colon', secs: 40, speed: 3.8, tight: 0.9, wide: 1.05, slide: 0, bend: 0.28, a: [180, 100, 58], b: [156, 82, 48], dark: [50, 20, 12], lobes: 3, amp: 0.13, frill: 0, fine: 0,
    mix: { big: 5, zigzag: 3, cross: 2, pair: 2, odds: 2, half: 2, gum: 1 } },
  { id: 'exit',    name: 'The Way Out', secs: 22, speed: 4.4, tight: 0.86, wide: 0.92, slide: 0, bend: 0.18, a: [126, 62, 72], b: [104, 48, 60], dark: [30, 8, 18], lobes: 0, amp: 0, frill: 18, fine: 0.035,
    mix: { squeeze: 4, spiral: 2, big: 2, zigzag: 2 } },
];

/* What rides the rings. w: half of the rim it lands on. fam: food, worm, odd, wall, acid (hurt), gum, pick. An arc's w is given by the course. */
export const THINGS = {
  pea: { fam: 'food', w: 0.13 }, corn: { fam: 'food', w: 0.15 }, sprout: { fam: 'food', w: 0.24 }, lettuce: { fam: 'food', w: 0.36 }, meat: { fam: 'food', w: 0.32 },
  noodle: { fam: 'food', arc: true }, bone: { fam: 'food', arc: true }, squeeze: { fam: 'wall', arc: true },
  worm: { fam: 'worm', w: 0.21 },
  coin: { fam: 'odd', w: 0.18 }, marble: { fam: 'odd', w: 0.14 }, button: { fam: 'odd', w: 0.16 }, key: { fam: 'odd', w: 0.23 }, brick: { fam: 'odd', w: 0.26 },
  gum: { fam: 'gum', w: 0.24 },
  // the stomach's own. acid: a coat of milk keeps it off. last: it goes on hurting for so long after it lands. rim: it does not ride a ring but is made on the rim (its mark is the first that is seen of it; a lot of them is marked all at once)
  molar: { fam: 'odd', w: 0.17 }, fold: { fam: 'wall', arc: true }, string: { fam: 'gum', arc: true },
  bubble: { fam: 'acid', w: 0.34, rim: 1 }, spray: { fam: 'acid', w: 0.13, rim: 1 }, jet: { fam: 'acid', w: 0.2, last: 0.8, rim: 1 }, tablet: { fam: 'acid', w: 0.42, last: 1.1 }, wave: { fam: 'acid', w: 0.3, last: 0.15 },
  milk: { fam: 'pick', w: 0.17 },
  flip: { fam: 'pick', w: 0.17 }, heart: { fam: 'pick', w: 0.17 }, sweet: { fam: 'pick', w: 0.13 },
};
export const hurts = (th) => th.fam !== 'pick' && th.fam !== 'gum';

/* the friends: names and poo colours as in poohockey/js/core/catalog.js; food: the colour their mouthful starts in */
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   poo: { color: [104, 62, 34] },    food: [255, 146, 52],  dish: 'a carrot' },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   poo: { color: [92, 56, 30] },     food: [166, 208, 74],  dish: 'some grass' },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  poo: { color: [226, 120, 150] },  food: [140, 196, 226], dish: 'a fish' },
  goose:    { name: 'Honk',      animal: 'Goose',    poo: { color: [104, 132, 52] },   food: [246, 220, 150], dish: 'stale bread' },
  cow:      { name: 'Patty',     animal: 'Cow',      poo: { color: [98, 66, 30] },     food: [250, 214, 66],  dish: 'a buttercup' },
  hippo:    { name: 'Propeller', animal: 'Hippo',    poo: { color: [86, 58, 34] },     food: [110, 196, 104], dish: 'a melon' },
  bird:     { name: 'Splat',     animal: 'Pigeon',   poo: { color: [236, 232, 220] },  food: [246, 178, 90],  dish: 'a chip' },
  elephant: { name: 'Dumpy',     animal: 'Elephant', poo: { color: [100, 78, 40] },    food: [240, 120, 112], dish: 'an apple' },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 168, 170]];      // player 1 hot pink, player 2 teal: the ring they wear

export const KEYS = [{ KeyA: -1, KeyD: 1, KeyW: 'flip' }, { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 'flip' }];      // alone: either set, and Space flips
/** how far down somebody is, for people: a real one is about nine metres long */
export const metres = (depth) => (Math.min(1, depth) * 9).toFixed(1);

/* ---- where the rim lies on the sheet: LIVE, set by place(). R: a tube as wide as 1 */
export const LAY = { upright: false, two: false, x: 800, y: 450, R: 372 };
export function place(two = LAY.two) {
  const up = VIEW.h > VIEW.w; LAY.upright = up; LAY.two = two; LAY.x = VIEW.w / 2; LAY.R = up ? 384 : Math.min(384, VIEW.h * 0.413);
  LAY.y = !up || two ? VIEW.h / 2 : Math.min(VIEW.h / 2, 120 + 440 + (VIEW.h - 1035) * 0.36); return LAY;
}
/** a thing d rim radii down the tube is this much smaller than on the rim */
export const shrink = (d) => TUNE.eye / (TUNE.eye + d);
