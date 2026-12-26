// Poofighter: the catalog. Materials (shared with the forked Poopainter engine), what food turns into,
// the cast and their abilities, the keys. Modules read it; only this file defines ids.
// Everything a 12-year-old can read on screen is written here, so the jokes are in one place.
import { MAT, FX } from './consts.js';

/** The playing field, in world units. Fixed: one screen, no scrolling. y grows downward. */
export const WORLD = Object.freeze({ w: 1600, h: 900 });

/* ───────────────────────────── MATERIALS ─────────────────────────────
   Same table as Poopainter (the engine is a fork of it). All 0..1 except size.
     runny    0 = holds its shape forever, 1 = water
     solid    1 = separate hard lumps that bounce and stack, 0 = goo
     sticky   how hard it grips
     elastic  how strongly neighbours hold their arrangement (tubes keep their shape, jiggle)
     size     particle radius = BASE_R * size
     gloss    1 = wet mirror shine, 0 = dry matte
     lumpy    surface bumpiness
     crack    how much it cracks as it dries
     spread   how far it splats out when it lands
     merge    1 = neighbouring particles flow into one smooth blob, 0 = each stays a distinct lump
*/
export const MATERIALS = [];
MATERIALS[MAT.B1] = { id: MAT.B1, key: 'b1', bristol: 1, name: 'Rabbit Rocks',  blurb: 'Separate hard lumps. They rattle.',
  runny: 0.0,  solid: 1.0,  sticky: 0.35, elastic: 0.0, size: 1.7,  gloss: 0.22, lumpy: 0.45, crack: 0.35, spread: 0.0,  merge: 0.0 };
MATERIALS[MAT.B2] = { id: MAT.B2, key: 'b2', bristol: 2, name: 'Lumpy Log',     blurb: 'A sausage made of lumps.',
  runny: 0.04, solid: 0.55, sticky: 0.8,  elastic: 0.9, size: 1.35, gloss: 0.3,  lumpy: 1.0,  crack: 0.6,  spread: 0.03, merge: 0.55 };
MATERIALS[MAT.B3] = { id: MAT.B3, key: 'b3', bristol: 3, name: 'Crackle Log',   blurb: 'A sausage with cracks in it.',
  runny: 0.08, solid: 0.3,  sticky: 0.85, elastic: 0.8, size: 1.15, gloss: 0.42, lumpy: 0.5,  crack: 1.0,  spread: 0.06, merge: 0.85 };
MATERIALS[MAT.B4] = { id: MAT.B4, key: 'b4', bristol: 4, name: 'Smooth Snake',  blurb: 'Soft and smooth. The gold standard.',
  runny: 0.16, solid: 0.08, sticky: 0.85, elastic: 0.6, size: 1.0,  gloss: 0.7,  lumpy: 0.12, crack: 0.15, spread: 0.12, merge: 1.0 };
MATERIALS[MAT.B5] = { id: MAT.B5, key: 'b5', bristol: 5, name: 'Soft Blobs',    blurb: 'Soft blobs with clean edges.',
  runny: 0.34, solid: 0.0,  sticky: 0.7,  elastic: 0.3, size: 1.0,  gloss: 0.8,  lumpy: 0.25, crack: 0.05, spread: 0.3,  merge: 1.0 };
MATERIALS[MAT.B6] = { id: MAT.B6, key: 'b6', bristol: 6, name: 'Mushy Mash',    blurb: 'Fluffy mush with ragged edges.',
  runny: 0.62, solid: 0.0,  sticky: 0.5,  elastic: 0.08, size: 0.9, gloss: 0.88, lumpy: 0.7,  crack: 0.0,  spread: 0.6,  merge: 1.0 };
MATERIALS[MAT.B7] = { id: MAT.B7, key: 'b7', bristol: 7, name: 'Total Liquid',  blurb: 'No solid bits at all. Run.',
  runny: 0.95, solid: 0.0,  sticky: 0.22, elastic: 0.0, size: 0.8,  gloss: 1.0,  lumpy: 0.0,  crack: 0.0,  spread: 1.0,  merge: 1.0 };
MATERIALS[MAT.WATER] = { id: MAT.WATER, key: 'water', bristol: 0, name: 'Water', blurb: 'Washes things away.',
  runny: 1.0,  solid: 0.0,  sticky: 0.05, elastic: 0.0, size: 0.8,  gloss: 1.0,  lumpy: 0.0,  crack: 0.0,  spread: 1.0,  merge: 1.0 };
MATERIALS[MAT.CORN] = { id: MAT.CORN, key: 'corn', bristol: 0, name: 'Corn', blurb: 'Comes out the way it went in.',
  runny: 0.0,  solid: 1.0,  sticky: 0.6,  elastic: 0.0, size: 0.9,  gloss: 0.75, lumpy: 0.0,  crack: 0.0,  spread: 0.0,  merge: 0.0 };
MATERIALS[MAT.CUBE] = { id: MAT.CUBE, key: 'cube', bristol: 0, name: 'Wombat Cube', blurb: 'Square. Really.',
  runny: 0.0,  solid: 1.0,  sticky: 0.7,  elastic: 0.0, size: 2.2,  gloss: 0.25, lumpy: 0.5,  crack: 0.3,  spread: 0.0,  merge: 0.0 };
MATERIALS[MAT.SEED] = { id: MAT.SEED, key: 'seed', bristol: 0, name: 'Seed', blurb: 'A little hard bit.',
  runny: 0.0,  solid: 1.0,  sticky: 0.5,  elastic: 0.0, size: 0.55, gloss: 0.5,  lumpy: 0.0,  crack: 0.0,  spread: 0.0,  merge: 0.0 };

/** Bristol type (1..7) -> material id */
export const bristolToMat = (type) => Math.max(1, Math.min(7, Math.round(type))) - 1;


/* ───────────────────────────── THE ROOM ─────────────────────────────
   What the sim is told every step. A side view: gravity pulls down the screen, nothing grips the back
   wall, the edges of the world are solid. Poo falls a little slower than fighters do, so a lob hangs in
   the air long enough to be dodged. */
export const ENV = Object.freeze({
  id: 'arena', gravity: [0, 1500], grip: 0, nbodyG: 0, bounds: 'box', autoDry: false, dryTime: 4, timeScale: 1,
});

/* ───────────────────────────── POO ─────────────────────────────
   A fighter poops what it ate. Each thing in the gut is one LOAD of one of these kinds.
     mat      sim material of its particles (boulder and gas have none)
     strand   comes out as a tube (particles linked by springs)
     count    particles in one whole load
     rate     particles per second while it is coming out (a load takes count / rate seconds)
     r        particle radius multiplier on the material's own size
     speed    how fast it leaves, relative to the move's base speed
     recoil   push on the fighter per whole load, relative (what makes a poop jump)
     points   points for each fresh particle that hits the other fighter
     cap      most points one load can score from particle hits (before multipliers)
     slime    how much "slimed" a full hit adds to the victim (0..1, slows them)
     slip     0..1 how slippery it makes the floor it lies on
     stand    true: a settled pile of it carries a fighter (an obstacle); false: you sink in and wade
     life     seconds a settled bit of it lasts before it starts to shrink away
*/
export const POO = {
  pellets:   { id: 'pellets',   name: 'Pellets',    mat: MAT.B1, strand: false, count: 38,  rate: 42,  r: 1.0,  speed: 1.25, recoil: 0.35,
               points: 0.625,    cap: 14, slime: 0.25, slip: 0.5, stand: true,  life: 17,
               blurb: 'Lots of little hard ones, fast. They roll under your feet.' },
  log:       { id: 'log',       name: 'Log',        mat: MAT.B3, strand: true,  count: 54,  rate: 70,  r: 1.25, speed: 0.9,  recoil: 0.6,
               points: 0.313,  cap: 12, slime: 0.35, slip: 0,   stand: true,  life: 28,
               blurb: 'A proper sausage. It piles up into a wall you can stand on.' },
  softserve: { id: 'softserve', name: 'Soft Serve', mat: MAT.B4, strand: true,  count: 74,  rate: 96,  r: 1.2,  speed: 0.85, recoil: 0.6,
               points: 0.219, cap: 12, slime: 0.6,  slip: 0,   stand: false, life: 22,
               blurb: 'Sticky coils. Step in it and your feet stay there.' },
  mush:      { id: 'mush',      name: 'Mush',       mat: MAT.B6, strand: false, count: 112,  rate: 240, r: 1.15, speed: 1.0,  recoil: 0.8,
               points: 0.137, cap: 12, slime: 0.8,  slip: 0.3, stand: false, life: 15,
               blurb: 'A big wet pie. Covers everything.' },
  squirts:   { id: 'squirts',   name: 'The Squirts', mat: MAT.B7, strand: false, count: 176, rate: 384, r: 1.1,  speed: 1.35, recoil: 1.25,
               points: 0.075, cap: 10, slime: 0.5,  slip: 1,   stand: false, life: 11,
               blurb: 'Pure liquid. The floor turns into an ice rink, and it is a rocket if you are in the air.' },
  boulder:   { id: 'boulder',   name: 'Boulder',    mat: -1,     strand: false, count: 1,   rate: 1.4, r: 34,   speed: 0.6,  recoil: 0.9,
               points: 12,   cap: 12, slime: 0.2,  slip: 0,   stand: true,  life: 34,
               blurb: 'One enormous hard one. Push it, roll it, drop it on somebody.' },
  gas:       { id: 'gas',       name: 'Gas',        mat: -1,     strand: false, count: 1,   rate: 2.5, r: 120,  speed: 1,    recoil: 2.2,
               points: 4,    cap: 4,  slime: 0,    slip: 0,   stand: false, life: 6,
               blurb: 'No poo at all. A blast that launches you, and a cloud nobody wants to stand in.' },
};
export const POO_ORDER = ['pellets', 'log', 'softserve', 'mush', 'squirts', 'boulder', 'gas'];

/* ───────────────────────────── FOOD ─────────────────────────────
   Food appears around the level. Touch it to eat it: it goes into the gut as one load.
     poo      POO id it turns into ('' = not a load, see `special`)
     color    sRGB 0..1 of what comes out
     fx       FX bits for the particles
     weight   how often it appears (relative)
     mult     score multiplier of that load
     special  'wipe' = toilet paper: cleans the slime off you, does not go in the gut
     corn     true: kernels come out with it (MAT.CORN particles mixed in)
     hot      true: comes out faster, and whoever it hits jumps (a small pop upward)
*/
export const FOODS = [
  { id: 'carrot',   name: 'Carrot',        poo: 'pellets',   color: [0.31, 0.20, 0.10], fx: 0,          weight: 10, mult: 1 },
  { id: 'banana',   name: 'Banana',        poo: 'log',       color: [0.36, 0.24, 0.10], fx: 0,          weight: 8,  mult: 1 },
  { id: 'corn',     name: 'Corn Dog',      poo: 'log',       color: [0.40, 0.27, 0.10], fx: 0,          weight: 6,  mult: 1, corn: true },
  { id: 'icecream', name: 'Ice Cream',     poo: 'softserve', color: [0.42, 0.28, 0.14], fx: 0,          weight: 8,  mult: 1 },
  { id: 'donut',    name: 'Sprinkle Donut', poo: 'softserve', color: [0.88, 0.42, 0.62], fx: FX.SPARKLE, weight: 4,  mult: 1 },
  { id: 'burrito',  name: 'Burrito',       poo: 'mush',      color: [0.33, 0.25, 0.10], fx: 0,          weight: 8,  mult: 1 },
  { id: 'goo',      name: 'Mystery Meat',  poo: 'mush',      color: [0.38, 0.92, 0.20], fx: FX.GLOW,    weight: 3,  mult: 1 },
  { id: 'chili',    name: 'Ghost Pepper',  poo: 'squirts',   color: [0.62, 0.22, 0.05], fx: FX.STEAM,   weight: 6,  mult: 1, hot: true },
  { id: 'slushie',  name: 'Blue Slushie',  poo: 'squirts',   color: [0.14, 0.46, 0.88], fx: 0,          weight: 5,  mult: 1 },
  { id: 'cheese',   name: 'Whole Cheese',  poo: 'boulder',   color: [0.30, 0.21, 0.11], fx: 0,          weight: 6,  mult: 1 },
  { id: 'beans',    name: 'Can of Beans',  poo: 'gas',       color: [0.62, 0.68, 0.22], fx: 0,          weight: 7,  mult: 1 },
  { id: 'gold',     name: 'Golden Corn',   poo: 'log',       color: [0.98, 0.78, 0.16], fx: FX.SPARKLE | FX.GLOW, weight: 2, mult: 2, corn: true },
  { id: 'tp',       name: 'Toilet Paper',  poo: '',          color: [1, 1, 1],          fx: 0,          weight: 4,  mult: 1, special: 'wipe' },
];
export const FOOD_BY_ID = Object.fromEntries(FOODS.map((f) => [f.id, f]));

/* ───────────────────────────── THE CAST ─────────────────────────────
   Placeholders until the real characters are drawn: the animals of Poopainter.
     size      hit box, world units (w, h). The fighter's position is the middle of its feet.
     speed     run speed, units/s          jump   jump speed, units/s (gravity is TUNING in game/)
     weight    1 = normal. Heavier ones are knocked back less and push boulders harder.
     gut       how many loads fit
     airJumps  extra jumps in the air
     color     body, accent: the placeholder art uses them, and the HUD
     poo       default colour of what comes out when the food has no opinion (abilities use it)
     abilities two ability ids, implemented in js/cast/. `a` is the first key, `b` the second.
               cd = cooldown in seconds. `needs` = '' or 'load' (uses up the front gut load).
*/
export const CAST = [
  { id: 'rabbit', name: 'Bun-Bun', animal: 'Rabbit', title: 'The Pellet Gun',
    size: [60, 89], speed: 470, jump: 1240, weight: 0.75, gut: 3, airJumps: 1,
    color: [0.93, 0.86, 0.78], accent: [0.96, 0.62, 0.70], poo: [0.30, 0.20, 0.10],
    fact: 'A rabbit makes 200 to 300 pellets a day, and eats some of them again to get the vitamins.',
    abilities: [
      { id: 'pelletStorm', name: 'Pellet Storm', cd: 6, needs: '', text: 'A machine gun of pellets out the back. No food needed: rabbits never run out.' },
      { id: 'thump', name: 'Thump', cd: 7, needs: '', text: 'A giant hop. Where it lands, everything loose jumps into the air, and so does anyone standing close.' },
    ] },
  { id: 'wombat', name: 'Cubby', animal: 'Wombat', title: 'The Bricklayer',
    size: [74, 84], speed: 360, jump: 1120, weight: 1.3, gut: 4, airJumps: 0,
    color: [0.52, 0.42, 0.33], accent: [0.30, 0.24, 0.20], poo: [0.27, 0.20, 0.12],
    fact: 'Wombats make cubes. About a hundred a night, stacked up to mark their patch.',
    abilities: [
      { id: 'cube', name: 'Cube', cd: 4.5, needs: '', text: 'Lays a square block. Stack them into a wall, or shove one off a ledge onto a head.' },
      { id: 'buttShield', name: 'Iron Bum', cd: 9, needs: '', text: 'A wombat\'s rear end is armour. For two seconds everything that hits it bounces back, and now it is yours.' },
    ] },
  { id: 'cow', name: 'Patty', animal: 'Cow', title: 'The Pie Maker',
    size: [101, 115], speed: 330, jump: 1100, weight: 1.6, gut: 5, airJumps: 0,
    color: [0.96, 0.95, 0.92], accent: [0.16, 0.14, 0.13], poo: [0.30, 0.27, 0.10],
    fact: 'One cow makes about 30 kg of manure a day. That is a whole kid.',
    abilities: [
      { id: 'cowPie', name: 'Cow Pie', cd: 8, needs: '', text: 'One enormous wet pie, right now, straight down. Best used from above.' },
      { id: 'stampede', name: 'Stampede', cd: 8, needs: '', text: 'Charges head down. Boulders, piles and other fighters all get shoved out of the way.' },
    ] },
  { id: 'bird', name: 'Splat', animal: 'Pigeon', title: 'The Bomber',
    size: [58, 74], speed: 340, jump: 1020, weight: 0.6, gut: 3, airJumps: 4,
    color: [0.62, 0.66, 0.74], accent: [0.45, 0.78, 0.66], poo: [0.95, 0.95, 0.92],
    fact: 'The white part of a bird dropping is not poo. It is bird pee. The dark blob in the middle is the poo.',
    abilities: [
      { id: 'bombRun', name: 'Bombing Run', cd: 7, needs: '', text: 'Two seconds of white splats falling straight down wherever it flies.' },
      { id: 'gust', name: 'Wing Gust', cd: 6, needs: '', text: 'One big flap. Poo in the air turns round and goes back where it came from.' },
    ] },
  { id: 'hippo', name: 'Propeller', animal: 'Hippo', title: 'The Spreader',
    size: [108, 110], speed: 320, jump: 1080, weight: 1.8, gut: 5, airJumps: 0,
    color: [0.62, 0.56, 0.62], accent: [0.90, 0.66, 0.70], poo: [0.33, 0.30, 0.13],
    fact: 'A hippo spins its tail like a propeller while it goes, to spread it as far as possible.',
    abilities: [
      { id: 'propeller', name: 'Tail Propeller', cd: 8, needs: '', text: 'Spins its tail and sprays in every direction at once. Stand back. Further.' },
      { id: 'bellyFlop', name: 'Belly Flop', cd: 8, needs: '', text: 'Jumps and lands flat. The shock wave throws poo, boulders and fighters outward.' },
    ] },
  { id: 'penguin', name: 'Squirt', animal: 'Penguin', title: 'The Pressure Washer',
    size: [60, 86], speed: 380, jump: 1140, weight: 0.85, gut: 3, airJumps: 0,
    color: [0.14, 0.16, 0.22], accent: [0.98, 0.72, 0.20], poo: [0.93, 0.72, 0.68],
    fact: 'An Adélie penguin can shoot it more than a metre from the nest. It is pink from all the krill.',
    abilities: [
      { id: 'jet', name: 'Krill Jet', cd: 6, needs: '', text: 'A pink jet straight out the back, flat and fast, most of the way across the screen.' },
      { id: 'bellySlide', name: 'Belly Slide', cd: 5, needs: '', text: 'Toboggans along the floor, under anything flying, faster still on anything wet. Trips whoever is in the way.' },
    ] },
  { id: 'goose', name: 'Honk', animal: 'Goose', title: 'The Menace',
    size: [70, 103], speed: 400, jump: 1160, weight: 1.0, gut: 4, airJumps: 1,
    color: [0.95, 0.94, 0.90], accent: [0.95, 0.55, 0.12], poo: [0.30, 0.42, 0.14],
    fact: 'A goose can go every twelve minutes. This is why the park looks like that.',
    abilities: [
      { id: 'honk', name: 'HONK', cd: 9, needs: '', text: 'So loud the other fighter is scared poopless: they freeze and drop their next load on their own feet.' },
      { id: 'carpet', name: 'Twelve Minutes', cd: 7, needs: '', text: 'Runs flat out for two seconds leaving a green trail behind, the way geese do.' },
    ] },
  { id: 'elephant', name: 'Dumpy', animal: 'Elephant', title: 'The Heavyweight',
    size: [120, 132], speed: 300, jump: 1060, weight: 2.2, gut: 6, airJumps: 0,
    color: [0.58, 0.60, 0.66], accent: [0.96, 0.80, 0.84], poo: [0.32, 0.26, 0.12],
    fact: 'An elephant makes about 100 kg a day. Dung beetles consider this a miracle.',
    abilities: [
      { id: 'megaDump', name: 'Mega Dump', cd: 12, needs: '', text: 'Strains for a moment, then lays a boulder the size of a fridge.' },
      { id: 'trunk', name: 'Trunk Hoover', cd: 6, needs: '', text: 'Sucks up every loose bit in front of it, then blows it all back out the trunk. The only one who shoots forwards.' },
    ] },
];
export const CAST_BY_ID = Object.fromEntries(CAST.map((c) => [c.id, c]));

/* ───────────────────────────── KEYS ─────────────────────────────
   KeyboardEvent.code values, so the layout works on any keyboard language. Each hand stays where it
   lies: moving on E S D F (I J K L), POOP under the thumb on C (M), the first ability under the little
   finger on A (;), the second, the special, one key up from the first finger on R (U). The two sides
   mirror each other. `a` and `b` are the two abilities. Any gamepad also works (see core/input.js). */
export const DEFAULT_KEYS = [
  { left: 'KeyS', right: 'KeyF', up: 'KeyE', down: 'KeyD', poop: 'KeyC', a: 'KeyA', b: 'KeyR' },
  { left: 'KeyJ', right: 'KeyL', up: 'KeyI', down: 'KeyK', poop: 'KeyM', a: 'Semicolon', b: 'KeyU' },
];
/** The keys in use now. The Keys screen (js/ui/keys.js) changes these two objects in place: always read them live. */
export const KEYS = DEFAULT_KEYS.map((k) => ({ ...k }));
/** Kept for the game itself: nobody can have these. */
const FIXED = new Set(['Escape', 'Enter', 'Tab', 'KeyT', 'KeyH', 'Digit0', 'Backspace', 'Delete', 'MetaLeft', 'MetaRight', 'ContextMenu', 'PrintScreen', 'Unidentified', '']);
export const isFixedKey = (code) => !code || FIXED.has(code) || /^F\d+$/.test(code);
const KEYS_SAVE = 'poofighter.keys', ACTIONS = Object.keys(DEFAULT_KEYS[0]);
try {
  const saved = JSON.parse(localStorage.getItem(KEYS_SAVE) || 'null');
  const all = Array.isArray(saved) && saved.length === 2 ? saved.flatMap((k) => ACTIONS.map((b) => k && k[b])) : [];
  // two whole sets, every key a different one, or none of it counts
  if (new Set(all).size === 14 && all.every((c) => typeof c === 'string' && !isFixedKey(c))) saved.forEach((k, i) => { for (const b of ACTIONS) KEYS[i][b] = k[b]; });
} catch (e) { /* nothing saved, or no storage: the usual keys */ }
const saveKeys = () => { try { localStorage.setItem(KEYS_SAVE, JSON.stringify(KEYS)); } catch (e) { /* they last until the page closes */ } };
/** Who has this key: { i, b }, or null. */
export function keyOwner(code) {
  for (let i = 0; i < 2; i++) for (const b of ACTIONS) if (KEYS[i][b] === code) return { i, b };
  return null;
}
/** Gives action b of player i a new key. If another action had it, that one gets the old key: returned as { i, b }, else null. */
export function bindKey(i, b, code) {
  const other = keyOwner(code);
  if (other) KEYS[other.i][other.b] = KEYS[i][b];
  KEYS[i][b] = code;
  saveKeys();
  return other && (other.i !== i || other.b !== b) ? other : null;
}
export function resetKeys() { DEFAULT_KEYS.forEach((k, i) => Object.assign(KEYS[i], k)); saveKeys(); }
/** Menu shortcuts that step aside when a player takes their key: the first set nobody is using. */
const SPARE = {
  world: [['KeyQ', 'KeyW'], ['KeyZ', 'KeyX'], ['Digit1', 'Digit2'], ['Digit3', 'Digit4'], ['BracketLeft', 'BracketRight'], ['Comma', 'Period']],
  keys: [['Digit9'], ['Digit8'], ['Digit7'], ['Digit6'], ['Digit5'], ['Minus'], ['Equal']],
};
export const spareKeys = (what) => SPARE[what].find((set) => !set.some(keyOwner)) || [];

const LABELS = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter', PageUp: 'Pg Up', PageDown: 'Pg Dn', Insert: 'Ins', MetaLeft: 'The system key', MetaRight: 'The system key' };
/** What to print on a key cap. */
export const KEY_LABEL = (code) => LABELS[code] || (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');

/** The four poop moves. Which one happens depends on where the fighter is and what is held. */
export const MOVES = {
  lob:   { id: 'lob',   name: 'Bend-over Lob', how: 'on the ground: hold POOP and the arc swings up and down, let go when it points right',
           text: 'Out the back in a big arc. Your bum points away from where you face, so turn your back on them.' },
  squat: { id: 'squat', name: 'Squat',         how: 'on the ground: DOWN + POOP',
           text: 'Lay it right where you stand: a pile, a wall, a slick, a boulder.' },
  bomb:  { id: 'bomb',  name: 'Bombs Away',    how: 'in the air: POOP',
           text: 'Straight down, and it kicks you upward. A poop jump.' },
  slam:  { id: 'slam',  name: 'Butt Slam',     how: 'in the air: DOWN + POOP',
           text: 'Drop like a stone, bum first. Land on a head for a DIRECT DEPOSIT.' },
};

/** Shown on the title screen, one at random. */
export const TAGLINES = [
  'You are what you eat. So is the floor.',
  'Eat. Aim. Regret nothing.',
  'Turn the other cheek.',
  'Two enter. Nobody leaves clean.',
  'Please wash your hands after playing.',
  'A game of skill, timing and fibre.',
  'Number two player game.',
];
