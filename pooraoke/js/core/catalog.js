// Pooraoke: what exists. Words and numbers every module agrees on (see ../../CONTRACT.md; the engine it was copied from is the
// Studio's, described in ../../docs/). Owned by the main session. Agents: read it, do not edit it; ask in your report.
//
// Units: 1 unit = 1 px on the sheet. x right, y DOWN. The sheet is the picture's frame.

export const FORMATS = {
  wide:    { name: 'Wide',    w: 1600, h: 900,  px: [1920, 1080] },      // a television, a projector, the control window's preview: the default
  square:  { name: 'Square',  w: 1200, h: 1200, px: [1080, 1080] },
  upright: { name: 'Upright', w: 900,  h: 1600, px: [1080, 1920] },      // a phone held upright
};
export const FORMAT_IDS = Object.keys(FORMATS);
/** which format suits a window of this shape */
export const formatFor = (w, h) => (w >= h * 1.25 ? 'wide' : h >= w * 1.25 ? 'upright' : 'square');
export const VIEW = { w: 1600, h: 900 };      // LIVE: the theatre sets it to the window's format. Read VIEW.w / VIEW.h when you need them, never keep a copy

/* ------------------------------------------------------------------ the stage */
// The friends stand on a plane square to the camera (docs/ENGINE.md, js/art/lens.js). The floor line of that plane is at STAGE.floor.
// A friend further back (depth z, units away from us) is drawn 1 / (1 + z / D) as big with his feet at lens.line(z): js/art/lens.js.
export const STAGE = Object.freeze({
  floor: 0.80,                                 // y of the floor line, as a fraction of VIEW.h
  figure: 0.19,                                // a friend's height as a fraction of the SHORT side of the frame, times their own `size`
  maxOnStage: 5,                               // the singer and up to four dancers
  maxProps: 8,
});
export const DANCERS = Object.freeze({ max: 4, usual: 3 });

/* ------------------------------------------------------------------ the friends */
// voice: the pitch of their babble, in semitones about middle C. size: against the others. poo.color tints what they leave.
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   words: ['rabbit', 'bunny'],     size: 0.92, voice: 9,   poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Bear',     words: ['wombat', 'bear'],      size: 0.96, voice: -3,  poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  words: ['penguin'],             size: 0.90, voice: 6,   poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    words: ['goose', 'duck'],       size: 1.00, voice: 4,   poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      words: ['cow'],                 size: 1.04, voice: -5,  poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    words: ['hippo'],               size: 1.12, voice: -9,  poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Bird',     words: ['pigeon', 'bird'],      size: 0.88, voice: 11,  poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', words: ['elephant'],            size: 1.20, voice: -12, poo: { color: [100, 78, 40] } },
  kengo:    { name: 'Kengo',     animal: 'Poop friend', words: ['kengo'],            size: 0.92, voice: 2,   poo: { color: [107, 69, 39] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);

/* ------------------------------------------------------------------ dancing */
// A dance is a pose of the figure module that reads `beat` on its entry (beats gone by, a float that runs smoothly), so that
// what lands on a beat lands on it at any tempo. The show chooses; the figure module makes each one look like something.
//   beats:  one round of the move lasts this many beats (the show changes moves on a multiple of it)
//   energy: 0 gentle (a verse, an intro), 1 a groove, 2 big (a chorus, a drop)
//   bum:    it is danced with the back to us          floor: it is danced lying down (not next to a puddle, not twice in a row)
//   poop:   a spray or a drop sits well in it (the show may let it go on beat `poop` of the round, from the pose's 'butt' point)
// NEW = the Studio did not have it; the figure agent makes it. The first five are the Studio's (PooToones' before that).
export const DANCES = {
  sway:      { pose: 'sway',      beats: 4, energy: 0 },                    // NEW weight from foot to foot, arms loose, head tips with it
  bop:       { pose: 'bop',       beats: 2, energy: 0 },                    // NEW knees dip on every beat, head nods, forearms pump a little
  steptouch: { pose: 'steptouch', beats: 4, energy: 0 },                    // NEW step to the side and close, back again; a clap on 2 and 4
  disco:     { pose: 'dance1',    beats: 8, energy: 1 },                    // a finger to the ceiling, a finger to the floor
  hips:      { pose: 'hips',      beats: 4, energy: 1 },                    // NEW hands on hips, the hips go round in a circle
  clap:      { pose: 'clap',      beats: 4, energy: 1 },                    // NEW claps over the head on 2 and 4, a bounce in between
  shimmy:    { pose: 'shimmy',    beats: 2, energy: 1 },                    // NEW shoulders shake fast, leaning forward then back
  chicken:   { pose: 'chicken',   beats: 4, energy: 1 },                    // NEW elbows flap, knees knock, the head pecks
  robot:     { pose: 'robot',     beats: 8, energy: 1 },                    // NEW stiff: one joint at a time, a stop on every beat
  moonwalk:  { pose: 'dance4',    beats: 8, energy: 1 },                    // slides backward, turns on a heel
  floss:     { pose: 'dance3',    beats: 2, energy: 2 },                    // straight arms one way and the hips the other
  pump:      { pose: 'pump',      beats: 2, energy: 2 },                    // NEW a fist to the sky and a small jump on every beat
  skyarms:   { pose: 'skyarms',   beats: 4, energy: 2 },                    // NEW both arms up, waving slowly from side to side
  runman:    { pose: 'runman',    beats: 2, energy: 2 },                    // NEW running on the spot: a knee comes up as the other foot slides back
  kicks:     { pose: 'kicks',     beats: 4, energy: 2 },                    // NEW the chorus line: a knee, a high kick, the other side
  twerk:     { pose: 'dance2',    beats: 2, energy: 2, bum: true, poop: 1 },   // the one with the bum
  bumshake:  { pose: 'bumshake',  beats: 4, energy: 2, bum: true, poop: 3 },   // NEW bent right over, hands on knees, the bum up high and shaking: a fountain comes out of this one
  worm:      { pose: 'dance5',    beats: 4, energy: 2, floor: true },       // on the belly, a wave from the chin to the toes
};
export const DANCE_IDS = Object.keys(DANCES);
// One-off moves that land on a beat (a one-shot: poseT 0..1 across `beats` beats, or `beat` counted from its start as the figure agent prefers: see CONTRACT.md 5)
export const ACCENTS = {
  hit:     { pose: 'hit8',    beats: 2 },      // NEW a pose struck ON the beat and held: one arm thrown up, the other out, a hip out
  spinhop: { pose: 'spin',    beats: 2 },      // the Studio's spin
  jump:    { pose: 'jump',    beats: 2 },
  drop:    { pose: 'drop',    beats: 4 },      // NEW down to a low squat on the beat, up again over three
  cheer:   { pose: 'cheer',   beats: 4 },
  bow:     { pose: 'bow',     beats: 4 },
  wave:    { pose: 'wave',    beats: 4 },
};
// What the one with the microphone does. All of them hold the microphone ('hand' is where it is; `talk` 0..1 opens the mouth).
export const SINGING = {
  sing:     { pose: 'sing' },        // NEW the usual: mic at the mouth, the free hand speaks, the weight shifts on the beat
  croon:    { pose: 'croon' },       // NEW quiet lines: both hands round the mic, eyes shut, swaying
  belt:     { pose: 'belt' },        // NEW the big note: leaning back, the free arm thrown wide, head up, mouth as wide as it goes
  singout:  { pose: 'singout' },     // NEW to the crowd: steps forward, points at us
  mictap:   { pose: 'mictap' },      // NEW nothing to sing: mic held low, nods to the beat, taps a foot, looks at the dancers
};

/* ------------------------------------------------------------------ pooping */
// kind: what comes out. The show makes it; liquid is real liquid (a fluid), the rest are sprites that land and stay.
export const POOPS = {
  poop:    { name: 'a poop',     kind: 'pile',    dur: 1.8 },      // one neat pile
  squirt:  { name: 'a squirt',   kind: 'liquid',  dur: 1.6 },      // a jet
  pellets: { name: 'pellets',    kind: 'pellets', dur: 1.4 },      // a handful that bounce
  cube:    { name: 'a cube',     kind: 'cube',    dur: 1.6 },
  flood:   { name: 'a flood',    kind: 'flood',   dur: 3.0 },      // a great deal of liquid: it pools along the floor
  mountain:{ name: 'a mountain', kind: 'huge',    dur: 3.2 },      // a pile taller than they are
};
export const POOP_IDS = Object.keys(POOPS);
// How much of it there is (settings.poop). per: about how many poops a minute for the whole stage at energy 1.
export const POOP_LEVELS = [
  { id: 'none',  name: 'None',     per: 0 },
  { id: 'some',  name: 'A little', per: 3 },
  { id: 'lots',  name: 'Plenty',   per: 9 },      // the default
  { id: 'flood', name: 'A flood',  per: 22 },
];

/* ------------------------------------------------------------------ acts (kept from the Studio: the audio module's event sounds are named after them) */
export const ACTS = {
  wave:     { pose: 'wave',    dur: 1.5 },
  point:    { pose: 'point',   dur: 1.5 },
  laugh:    { pose: 'laugh',   dur: 2.0, fx: 'ha',     sound: 'laugh' },
  cry:      { pose: 'cry',     dur: 2.5, fx: 'tears',  sound: 'cry' },
  gasp:     { pose: 'gasp',    dur: 1.0, fx: 'shock',  sound: 'gasp' },
  cheer:    { pose: 'cheer',   dur: 1.5, fx: 'stars',  sound: 'cheer' },
  wince:    { pose: 'wince',   dur: 1.2 },
  shrug:    { pose: 'shrug',   dur: 1.2 },
  nod:      { pose: 'nod',     dur: 1.0 },
  shake:    { pose: 'shake',   dur: 1.2 },
  bow:      { pose: 'bow',     dur: 1.5 },
  jump:     { pose: 'jump',    dur: 0.9, sound: 'boing' },
  spin:     { pose: 'spin',    dur: 1.0, sound: 'whoosh' },
  tremble:  { pose: 'tremble', dur: 1.5, fx: 'sweat' },
  faint:    { pose: 'faint',   dur: 1.6, sound: 'thud', stays: 'down' },
  getup:    { pose: 'getup',   dur: 1.0 },
  sit:      { pose: 'sit',     dur: 0.8, stays: 'sit' },
  sleep:    { pose: 'sleep',   dur: 1.2, loop: true, fx: 'zzz', sound: 'snore', stays: 'sleep' },
  think:    { pose: 'ponder',  dur: 2.0, fx: 'dots' },
  sniff:    { pose: 'sniff',   dur: 1.5, fx: 'whiff', sound: 'sniff' },
  strain:   { pose: 'strain',  dur: 1.6, fx: 'sweat', sound: 'strain' },
  fart:     { pose: 'fart',    dur: 0.9, fx: 'gas',   sound: 'fart' },
  bigfart:  { pose: 'fart',    dur: 1.6, fx: 'gasbig', sound: 'bigfart' },
  love:     { pose: 'love',    dur: 1.8, fx: 'hearts' },
  angry:    { pose: 'angry',   dur: 1.6, fx: 'steam', sound: 'grr' },
  hide:     { pose: 'hide',    dur: 1.0, stays: 'hide' },
  flex:     { pose: 'flex',    dur: 1.5 },
  dance:    { pose: 'dance1',  dur: 4.0, loop: true },
  twerk:    { pose: 'dance2',  dur: 4.0, loop: true },
  wiggle:   { pose: 'dance3',  dur: 4.0, loop: true },
  moonwalk: { pose: 'dance4',  dur: 4.0, loop: true },
  worm:     { pose: 'dance5',  dur: 4.0, loop: true },
};
export const ACT_IDS = Object.keys(ACTS);

/* ------------------------------------------------------------------ things on the stage */
// w, h: size in units at scale 1 (a 900-unit short side). The Studio's props stay (the art still bakes them); the karaoke's own follow.
export const PROPS = {
  toilet:  { name: 'toilet',      words: ['toilet'],  w: 150, h: 190, sit: 110 },
  plunger: { name: 'plunger',     words: ['plunger'], w: 60,  h: 150, hold: true },
  roll:    { name: 'toilet roll', words: ['roll'],    w: 70,  h: 70,  hold: true },
  bucket:  { name: 'bucket',      words: ['bucket'],  w: 90,  h: 100, hold: true },
  box:     { name: 'box',         words: ['box'],     w: 140, h: 120, sit: 120 },
  fly:     { name: 'fly',         words: ['fly'],     w: 40,  h: 30 },
  // the karaoke's own
  mic:     { name: 'microphone',  words: ['mic'],     w: 34,  h: 86,  hold: true },      // held in the singer's hand: drawn at point(entry, 'hand'), head upward. Anchor: the middle of the grip
  speaker: { name: 'speaker',     words: ['speaker'], w: 170, h: 300 },                  // a loudspeaker stack for each side of the stage; the cone can pump (the show scales it on the bass)
  mop:     { name: 'mop',         words: ['mop'],     w: 120, h: 260 },                  // goes across the floor between songs and takes the mess with it
};
export const PROP_IDS = Object.keys(PROPS);

/* ------------------------------------------------------------------ sets */
// The Studio's nine, and two of the karaoke's own (the art agent bakes them: CONTRACT.md 6).
export const THEMES = {
  club:     { name: 'The karaoke bar', wall: true, sky: [[70, 26, 86], [30, 18, 54]],    dirt: [84, 52, 70],    crust: [240, 34, 122],  key: [1.00, 0.90, 0.86] },      // NEW a small stage in a bar: a tinsel curtain, a neon sign, little tables in the dark, a mirror ball
  arena:    { name: 'The arena',    wall: false, sky: [[10, 10, 34], [50, 26, 80]],      dirt: [46, 44, 58],    crust: [86, 200, 194],  key: [0.92, 0.94, 1.00] },      // NEW a big concert stage at night: truss and lamps overhead, a sea of tiny lights where the crowd is
  stage:    { name: 'The theatre',  wall: true,  sky: [[120, 24, 40], [60, 14, 28]],     dirt: [150, 104, 62],  crust: [240, 196, 70],  key: [1.00, 0.92, 0.78] },
  tokyo:    { name: 'Tokyo',        wall: false, sky: [[30, 26, 76], [240, 34, 122]],    dirt: [72, 68, 88],    crust: [86, 200, 194],  key: [0.94, 0.90, 1.00] },
  bathroom: { name: 'The bathroom', wall: true,  sky: [[86, 200, 194], [213, 196, 168]], dirt: [208, 124, 132], crust: [244, 238, 224], key: [1.00, 0.95, 0.86] },
  kitchen:  { name: 'The kitchen',  wall: true,  sky: [[250, 188, 52], [233, 221, 198]], dirt: [186, 128, 86],  crust: [240, 34, 122],  key: [1.00, 0.93, 0.80] },
  garden:   { name: 'The garden',   wall: false, sky: [[120, 196, 214], [246, 226, 190]], dirt: [140, 86, 54],  crust: [120, 176, 74],  key: [1.00, 0.97, 0.90] },
  sewer:    { name: 'The sewer',    wall: true,  sky: [[40, 96, 100], [70, 30, 68]],     dirt: [98, 54, 35],    crust: [86, 200, 194],  key: [0.86, 0.96, 1.00] },
  forest:   { name: 'The forest',   wall: false, sky: [[150, 200, 150], [238, 232, 190]], dirt: [96, 72, 46],   crust: [104, 150, 70],  key: [1.00, 0.98, 0.86] },
  cave:     { name: 'The crystal cave', wall: true, sky: [[36, 42, 86], [150, 196, 214]], dirt: [84, 76, 110],  crust: [214, 236, 244], key: [0.86, 0.94, 1.00] },
  space:    { name: 'Outer space',  wall: false, sky: [[8, 8, 24], [40, 30, 70]],        dirt: [150, 148, 156], crust: [226, 226, 232], key: [1.00, 1.00, 1.00] },
};
export const THEME_IDS = Object.keys(THEMES);
export const TUNES = {};      // (the Studio's films had tunes; the copied music.js still reads this name)

/* ------------------------------------------------------------------ the camera */
export const CAMERA = {
  moves: [],
  near: 2.0,            // the closest it goes (the pictures are not sharp enough for more; the owner likes it wide)
  push: 1.5,
};

/* ------------------------------------------------------------------ every pose the figure module must have */
export const POSES = [
  'idle', 'walk', 'run', 'sneak', 'hop', 'waddle', 'fall', 'land', 'rise',
  ...new Set(Object.values(ACTS).map((a) => a.pose)),
  'down', 'sit', 'sleep', 'hide', 'talk', 'shout', 'whisper', 'thinking',
  'squat', 'push', 'relief',                     // pooping: getting down, the effort (bum toward the side the poop goes), afterwards
  'eat', 'take', 'hold', 'throw', 'hit', 'hurt', 'hug', 'shove', 'slip',
  ...new Set([...Object.values(DANCES), ...Object.values(ACCENTS), ...Object.values(SINGING)].map((d) => d.pose)),
];

/* ------------------------------------------------------------------ every picture the show asks the art for */
// Anchors are the middle of the bottom edge for things that stand on the floor (props, piles), the middle otherwise. White things are tinted.
export const SPRITES = [
  ...PROP_IDS.map((p) => `prop.${p}`),
  'prop.toilet.front',
  'prop.speaker.cone',                             // the round cone of a speaker by itself (anchor its middle), so it can pump over the cabinet
  'pile.0', 'pile.1', 'pile.2', 'pile.huge',
  'pellet', 'cube',
  'splat.0', 'splat.1', 'splat.2', 'splat.3',
  'drop.0', 'drop.1',
  'puff.0', 'puff.1', 'puff.2',
  'spark.0', 'spark.1', 'star',
  'heart', 'tear', 'sweat', 'zzz', 'note', 'steam', 'shock', 'dot', 'ha', 'whiff',
  'shadow',
  // the karaoke's own
  'note.0', 'note.1',                              // a quaver and a pair of them, white (tinted), about 50 across: they float up from whoever sings
  'confetti.0', 'confetti.1', 'confetti.2',        // a curl, a square and a strip of paper, white (tinted), about 26 across
  'ball',                                          // a mirror ball, 150 across, anchor its middle (it hangs: the show draws a cord with a band)
  'beam',                                          // LIGHT: a soft cone, white, 120 wide at the far end and 600 long, anchor at its point (the lamp). Drawn with `add: 1` (CONTRACT.md 6)
  'pool',                                          // LIGHT: a soft round pool of light on the floor, white, 300 x 80, anchor its middle. Drawn with `add: 1`
  'glint',                                         // LIGHT: a small soft four-pointed sparkle, 40 across. Drawn with `add: 1` (what the mirror ball throws about)
];

/* ------------------------------------------------------------------ the show's settings: what the control window decides and the stage follows */
// Kept in the control window's save and sent whole to every stage (its own preview, the big screen).
export const SETTINGS = Object.freeze({
  singer: 'auto',            // 'auto' (somebody else for every song) or an ANIMALS id
  dancers: 'auto',           // 'auto' (others for every song) or a list of ANIMALS ids (the singer is left out of it)
  count: DANCERS.usual,      // how many dancers when `dancers` is 'auto': 0 .. DANCERS.max
  set: 'club',               // 'auto' (another for every song) or a THEMES id
  poop: 2,                   // an index into POOP_LEVELS
  lights: true,              // the lamps, the mirror ball, the dark room
  camera: 1,                 // 0 still, 1 gentle (wide, small moves, now and then a little closer), 2 lively
  lyrics: true,              // words on the picture
  lyricSize: 1,              // 0.6 .. 1.6
  lyricPos: 0.06,            // where the block of words sits: 0 the top of the picture .. 1 the bottom (the friends stand low, so the top is free)
  lyricOffset: 0,            // seconds: positive shows the words LATER (for loudspeakers that are late, such as Bluetooth)
  score: true,               // a card with a score when a song ends
  quality: 1,                // 0 | 1 | 2
});
// Things the person at the controls can set off by hand, on the next beat. The show answers every one (CONTRACT.md 4).
export const CUES = {
  poop:     { name: 'Poop!',      key: 'p' },      // every dancer leaves a pile
  squirt:   { name: 'Squirt!',    key: 's' },      // every dancer sprays
  flood:    { name: 'Flood!',     key: 'f' },      // one of them floods the floor
  fart:     { name: 'Fart!',      key: 'g' },      // one of them, big
  jump:     { name: 'Jump!',      key: 'j' },      // everybody jumps together
  spin:     { name: 'Spin!',      key: 'n' },
  cheer:    { name: 'Cheer!',     key: 'c' },      // arms up, confetti
  mop:      { name: 'Mop up',     key: 'm' },      // the mop crosses the floor and takes the mess with it
};
export const CUE_IDS = Object.keys(CUES);

/* ------------------------------------------------------------------ the score card (for fun: nobody is judged) */
export const RATINGS = [      // from: the lowest score that earns it
  { from: 0,  name: 'Constipated' },
  { from: 40, name: 'A bit blocked' },
  { from: 60, name: 'Regular' },
  { from: 80, name: 'Smooth mover' },
  { from: 93, name: 'Golden flush' },
];
export const ratingFor = (score) => RATINGS.reduce((best, r) => (score >= r.from ? r : best), RATINGS[0]);

/* ------------------------------------------------------------------ the two windows */
export const LINK = Object.freeze({
  channel: 'pooraoke.link.1',      // the BroadcastChannel both windows open (js/link/index.js)
  beat: 500,                       // ms between the control window's clock messages while a stage is listening
  lost: 4000,                      // ms without a word from the control window before the stage says so
  window: 'pooraoke-stage',        // the name of the popped-out window (so opening it twice gives the same one)
});
export const SAVE_KEY = 'pooraoke.save';
