// Card Shop's own copy of the Studio's list (poostudio/js/core/catalog.js): only js/figure and js/art read it. Everybody else reads ../core/catalog.js.
// Poop Friends Studio: what exists in the studio. Words and numbers every module agrees on (see ../../CONTRACT.md; the engine it was
// copied from is described in ../../ENGINE.md and ../../PUZZLE.md). Owned by the main session. Agents: read it, do not edit it; ask in your report.
//
// Units: 1 unit = 1 px on the sheet. x right, y DOWN. The sheet is the film's frame, and its shape is the film's format.

export const FORMATS = {
  upright: { name: 'Upright', w: 900,  h: 1600, px: [1080, 1920] },      // phones: the default
  square:  { name: 'Square',  w: 1200, h: 1200, px: [1080, 1080] },
  wide:    { name: 'Wide',    w: 1600, h: 900,  px: [1920, 1080] },
};
export const FORMAT_IDS = Object.keys(FORMATS);
export const VIEW = { w: 900, h: 1600 };      // LIVE: main sets it to the film's format. Read VIEW.w / VIEW.h when you need them, never keep a copy

/* ------------------------------------------------------------------ time */
export const TIME = Object.freeze({
  beat: 0.5,            // "wait a beat"; the grid every length is a multiple of a quarter of
  maxFilm: 90,          // seconds: a script that runs longer is told so
  cross: { walk: 4.0, run: 1.8, sneak: 6.0, hop: 3.2, waddle: 5.0 },      // seconds to cross the whole width of the frame at each gait
  word: 0.32, sayMin: 1.2, sayTail: 0.7,      // a bubble stays for sayMin, or word * its words, plus sayTail after the last letter
  slowly: 1.8, quickly: 0.55,                 // what the two adverbs do to a line's length
});

/* ------------------------------------------------------------------ the stage */
// The floor is a line across the frame; friends stand on it. Places are fractions of the frame's width, so a script reads the same in any format.
export const STAGE = Object.freeze({
  floor: 0.80,                                 // y of the floor line, as a fraction of VIEW.h
  figure: 0.19,                                // a friend's height as a fraction of the SHORT side of the frame, times their own `size`
  maxOnStage: 4,                               // friends on stage at one time
  maxProps: 8,
});
export const PLACES = {                        // where somebody can stand: x as a fraction of the width
  'far left': 0.10, left: 0.26, middle: 0.50, right: 0.74, 'far right': 0.90,
};
export const EDGES = ['left', 'right', 'top', 'bottom', 'top left', 'top right'];      // where somebody can come in from or leave by. top: they drop in. bottom: they rise through the floor
export const GAITS = ['walk', 'run', 'sneak', 'hop', 'waddle'];

/* ------------------------------------------------------------------ the friends */
// words: what a script may call them when it does not use a name ("the rabbit"). voice: the pitch of their babble, in semitones about middle C.
// size: against the others. poo.color tints what they leave. The names are placeholders: a script can rename anybody ("Unko is the rabbit").
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   words: ['rabbit', 'bunny'],     size: 0.92, voice: 9,   poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   words: ['wombat', 'bear'],      size: 0.96, voice: -3,  poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  words: ['penguin'],             size: 0.90, voice: 6,   poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    words: ['goose', 'duck'],       size: 1.00, voice: 4,   poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      words: ['cow'],                 size: 1.04, voice: -5,  poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    words: ['hippo'],               size: 1.12, voice: -9,  poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Pigeon',   words: ['pigeon', 'bird'],      size: 0.88, voice: 11,  poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', words: ['elephant'],            size: 1.20, voice: -12, poo: { color: [100, 78, 40] } },
  kengo:    { name: 'Kengo',     animal: 'Poop friend', words: ['kengo'],            size: 0.92, voice: 2,   poo: { color: [107, 69, 39] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);

/* ------------------------------------------------------------------ what a friend can do on the spot */
// An act is a pose held or looped for a while. The words for them belong to the script module; what they look like belongs to the figure
// module (pose) and the stage (fx: little things around the friend; sound: an event the audio module answers).
//   dur: seconds it takes unless the line says otherwise.  loop: true = it goes on until the friend's next line (dances, sleeping, sitting).
//   target: true = it may be aimed ("waves at Cubby", "points at the toilet").   fx: one of the stage's little effects.
export const ACTS = {
  wave:     { pose: 'wave',    dur: 1.5, target: true },
  point:    { pose: 'point',   dur: 1.5, target: true },
  laugh:    { pose: 'laugh',   dur: 2.0, fx: 'ha',     sound: 'laugh', target: true },
  cry:      { pose: 'cry',     dur: 2.5, fx: 'tears',  sound: 'cry' },
  gasp:     { pose: 'gasp',    dur: 1.0, fx: 'shock',  sound: 'gasp' },
  cheer:    { pose: 'cheer',   dur: 1.5, fx: 'stars',  sound: 'cheer' },
  wince:    { pose: 'wince',   dur: 1.2 },
  shrug:    { pose: 'shrug',   dur: 1.2 },
  nod:      { pose: 'nod',     dur: 1.0 },
  shake:    { pose: 'shake',   dur: 1.2 },                                    // shakes their head
  bow:      { pose: 'bow',     dur: 1.5 },
  jump:     { pose: 'jump',    dur: 0.9, sound: 'boing' },
  spin:     { pose: 'spin',    dur: 1.0, sound: 'whoosh' },
  tremble:  { pose: 'tremble', dur: 1.5, fx: 'sweat' },
  faint:    { pose: 'faint',   dur: 1.6, sound: 'thud', stays: 'down' },      // stays: the pose they are left in afterwards
  getup:    { pose: 'getup',   dur: 1.0 },
  sit:      { pose: 'sit',     dur: 0.8, stays: 'sit', target: true },        // on the floor, or on a prop that can be sat on
  stand:    { pose: 'getup',   dur: 0.8 },
  sleep:    { pose: 'sleep',   dur: 1.2, loop: true, fx: 'zzz', sound: 'snore', stays: 'sleep' },
  wake:     { pose: 'getup',   dur: 1.0, fx: 'shock' },
  think:    { pose: 'ponder',  dur: 2.0, fx: 'dots' },                        // chin in hand (not the thought bubble: that is `think: words`)
  sniff:    { pose: 'sniff',   dur: 1.5, fx: 'whiff', sound: 'sniff', target: true },
  strain:   { pose: 'strain',  dur: 1.6, fx: 'sweat', sound: 'strain' },      // trying, and nothing comes
  fart:     { pose: 'fart',    dur: 0.9, fx: 'gas',   sound: 'fart' },
  bigfart:  { pose: 'fart',    dur: 1.6, fx: 'gasbig', sound: 'bigfart' },    // it lifts them off the floor
  love:     { pose: 'love',    dur: 1.8, fx: 'hearts', target: true },
  angry:    { pose: 'angry',   dur: 1.6, fx: 'steam', sound: 'grr', target: true },
  hide:     { pose: 'hide',    dur: 1.0, stays: 'hide' },                     // hands over the eyes
  flex:     { pose: 'flex',    dur: 1.5 },
  dance:    { pose: 'dance1',  dur: 4.0, loop: true, sound: 'dance' },
  twerk:    { pose: 'dance2',  dur: 4.0, loop: true, sound: 'dance' },
  wiggle:   { pose: 'dance3',  dur: 4.0, loop: true, sound: 'dance' },
  moonwalk: { pose: 'dance4',  dur: 4.0, loop: true, sound: 'dance' },
  worm:     { pose: 'dance5',  dur: 4.0, loop: true, sound: 'dance' },
};
export const ACT_IDS = Object.keys(ACTS);

/* ------------------------------------------------------------------ pooping */
// kind: what comes out. The stage makes it; liquid is real liquid (a fluid), the rest are sprites that land and stay.
export const POOPS = {
  poop:    { name: 'a poop',     kind: 'pile',    dur: 1.8 },      // squat, strain, one neat pile
  squirt:  { name: 'a squirt',   kind: 'liquid',  dur: 1.6 },      // a jet, sideways if a side is given
  pellets: { name: 'pellets',    kind: 'pellets', dur: 1.4 },      // a handful that bounce
  cube:    { name: 'a cube',     kind: 'cube',    dur: 1.6 },
  flood:   { name: 'a flood',    kind: 'flood',   dur: 3.0 },      // a great deal of liquid: it pools along the floor
  mountain:{ name: 'a mountain', kind: 'huge',    dur: 3.2 },      // a pile taller than they are
};
export const POOP_IDS = Object.keys(POOPS);

/* ------------------------------------------------------------------ things on the stage */
// w, h: size in units on the 900-wide upright frame (the stage scales them with the frame's short side / 900). sit: somebody can sit on it at
// that height. eat: somebody can eat it. hold: somebody can pick it up and throw it.
export const PROPS = {
  toilet:  { name: 'toilet',      words: ['toilet', 'loo'],          w: 150, h: 190, sit: 110 },
  plunger: { name: 'plunger',     words: ['plunger'],                w: 60,  h: 150, hold: true },
  roll:    { name: 'toilet roll', words: ['toilet roll', 'roll'],    w: 70,  h: 70,  hold: true },
  chili:   { name: 'chili',       words: ['chili', 'pepper'],        w: 60,  h: 70,  hold: true, eat: true },
  donut:   { name: 'donut',       words: ['donut', 'doughnut'],      w: 70,  h: 70,  hold: true, eat: true },
  beans:   { name: 'can of beans', words: ['beans', 'can of beans', 'can'], w: 70, h: 90, hold: true, eat: true },
  cake:    { name: 'cake',        words: ['cake'],                   w: 150, h: 130, eat: true },
  duck:    { name: 'rubber duck', words: ['rubber duck', 'duck toy'], w: 80, h: 80,  hold: true },
  bucket:  { name: 'bucket',      words: ['bucket'],                 w: 90,  h: 100, hold: true },
  box:     { name: 'box',         words: ['box', 'crate'],           w: 140, h: 120, sit: 120 },
  sign:    { name: 'sign',        words: ['sign'],                   w: 130, h: 220 },      // a wooden sign: `the sign says: wet floor`
  flower:  { name: 'flower',      words: ['flower'],                 w: 60,  h: 110, hold: true },
  fly:     { name: 'fly',         words: ['fly', 'flies'],           w: 40,  h: 30 },       // it buzzes about on its own, drawn to poop
};
export const PROP_IDS = Object.keys(PROPS);

/* ------------------------------------------------------------------ sets (the backdrops are the engine's rooms) and tunes */
export const THEMES = {
  bathroom: { name: 'The bathroom', wall: true,  sky: [[86, 200, 194], [213, 196, 168]], dirt: [208, 124, 132], crust: [244, 238, 224], key: [1.00, 0.95, 0.86] },
  kitchen:  { name: 'The kitchen',  wall: true,  sky: [[250, 188, 52], [233, 221, 198]], dirt: [186, 128, 86],  crust: [240, 34, 122],  key: [1.00, 0.93, 0.80] },
  garden:   { name: 'The garden',   wall: false, sky: [[120, 196, 214], [246, 226, 190]], dirt: [140, 86, 54],  crust: [120, 176, 74],  key: [1.00, 0.97, 0.90] },
  sewer:    { name: 'The sewer',    wall: true,  sky: [[40, 96, 100], [70, 30, 68]],     dirt: [98, 54, 35],    crust: [86, 200, 194],  key: [0.86, 0.96, 1.00] },
  // Added 2026-12-27 at the owner's request: places that have nothing to do with poop (CONTRACT.md section 10, "Round 2")
  tokyo:    { name: 'Tokyo',        wall: false, sky: [[30, 26, 76], [240, 34, 122]],    dirt: [72, 68, 88],    crust: [86, 200, 194],  key: [0.94, 0.90, 1.00] },      // a side street at night: signs, lanterns, wet tarmac
  forest:   { name: 'The forest',   wall: false, sky: [[150, 200, 150], [238, 232, 190]], dirt: [96, 72, 46],   crust: [104, 150, 70],  key: [1.00, 0.98, 0.86] },      // great trunks, ferns, shafts of light
  cave:     { name: 'The crystal cave', wall: true, sky: [[36, 42, 86], [150, 196, 214]], dirt: [84, 76, 110],  crust: [214, 236, 244], key: [0.86, 0.94, 1.00] },      // giant pale crystal beams criss-crossing a cavern
  space:    { name: 'Outer space',  wall: false, sky: [[8, 8, 24], [40, 30, 70]],        dirt: [150, 148, 156], crust: [226, 226, 232], key: [1.00, 1.00, 1.00] },      // standing on a little moon: stars, a ringed planet, the Earth
  stage:    { name: 'The theatre',  wall: true,  sky: [[120, 24, 40], [60, 14, 28]],     dirt: [150, 104, 62],  crust: [240, 196, 70],  key: [1.00, 0.92, 0.78] },      // bare boards, red curtains, footlights
};
export const THEME_IDS = Object.keys(THEMES);
export const TUNES = {                         // `music: sneaky`. The audio module makes them (songs/<id>.scraggle); `none` is silence
  happy:  { name: 'Happy' },
  sneaky: { name: 'Sneaky' },
  sad:    { name: 'Sad' },
  chase:  { name: 'Chase' },
  grand:  { name: 'Grand' },
};
export const TUNE_IDS = Object.keys(TUNES);

/* ------------------------------------------------------------------ the camera */
// What `camera ...` can do. The stage moves stage.cam; zoom 1 shows the whole frame, and it never shows beyond the frame.
export const CAMERA = {
  moves: ['cuts to', 'pushes in on', 'pulls back', 'pans to', 'follows', 'shakes', 'goes wide'],
  near: 2.2,            // the closest a push goes (the pictures are not sharp enough for more)
  push: 1.6,            // what "pushes in" means when it does not say how far
};

/* ------------------------------------------------------------------ every pose the figure module must have (names used by ACTS, the stage and the script) */
export const POSES = [
  'idle', 'walk', 'run', 'sneak', 'hop', 'waddle', 'fall', 'land', 'rise',
  ...new Set(Object.values(ACTS).map((a) => a.pose)),
  'down', 'sit', 'sleep', 'hide',                // what `stays` leaves somebody in
  'talk', 'shout', 'whisper', 'thinking',        // while a bubble is up (the mouth moves with talk, shout and whisper)
  'squat', 'push', 'relief',                     // pooping: getting down, the effort (bum toward the side the poop goes), afterwards
  'eat', 'take', 'hold', 'throw', 'hit', 'hurt', 'hug', 'shove', 'slip',
];

/* ------------------------------------------------------------------ every picture the studio asks the art for */
// Anchors are the middle of the bottom edge for things that stand on the floor (props, piles), the middle otherwise. White things are tinted.
export const SPRITES = [
  ...PROP_IDS.map((p) => `prop.${p}`),             // sizes in PROPS; `prop.toilet` has a seat somebody can sit on and a `prop.toilet.front` (the near rim, drawn over whoever sits)
  'prop.toilet.front',
  'pile.0', 'pile.1', 'pile.2',                    // a neat soft-serve poop in three sizes (60, 90, 130 tall), pale so the pooper's colour tints it; a tiny face is welcome
  'pile.huge',                                     // a mountain of it, 420 tall
  'pellet', 'cube',                                // 26 across; 60 x 60
  'splat.0', 'splat.1', 'splat.2', 'splat.3',      // smears, white
  'drop.0', 'drop.1',                              // a flying droplet, white
  'puff.0', 'puff.1', 'puff.2',                    // dust / gas, white
  'spark.0', 'spark.1', 'star',                    // little clay star and ring, white; a gold star
  'heart', 'tear', 'sweat', 'zzz', 'note', 'steam', 'shock', 'dot', 'ha', 'whiff',      // the little effects around a friend, each about 50 across; `ha` and `zzz` are clay letters
  'shadow',                                        // a soft dark oval for under feet, 160 x 40
];
