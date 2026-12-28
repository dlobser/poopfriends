// Angry Poop: what exists in the game. Numbers every module agrees on (see ../../CONTRACT.md).
// Owned by the main session. Agents: read it, do not edit it; ask for changes in your report.
//
// Units: 1 unit = 1 px on the 1600 x 900 sheet at zoom 1. x right, y DOWN. Angles in radians, positive = clockwise on screen.
// Every shape's origin is the middle of its box unless it says otherwise.

export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape (1600 x 900 lying down, 900 x 1035..2000 upright). Read VIEW.w / VIEW.h when you need them, never keep a copy
export const PHYS = Object.freeze({ g: 1400, hz: 120, maxLaunch: 2300, minLaunch: 420, maxPull: 190 });
export const TERRAIN = Object.freeze({ cell: 6 });      // the dirt is a grid of densities 0..255, `cell` units a square; solid where >= 128

/* ------------------------------------------------------------------ the shooters and what they make */
// trick: what one tap / click / Space does while the poo is in the air (once a shot). poo.shape: 'circle' (r) or 'box' (w, h).
// color: the poo, 0..255. face: every poo is ANGRY: big black eyes under a frown, a mouth, no nose.
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   title: 'The Pellet Gun',     poo: { shape: 'circle', r: 21, density: 1.0, color: [104, 62, 34] },   trick: 'scatter', trickName: 'Pellet storm',  text: 'Tap: bursts into a fan of six pellets.' },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   title: 'The Bricklayer',     poo: { shape: 'box', w: 42, h: 42, density: 2.2, color: [92, 56, 30] },  trick: 'brick',   trickName: 'Brick drop',    text: 'A cube. Never rolls. Tap: drops like a brick and thumps the ground.' },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  title: 'The Pressure Washer', poo: { shape: 'circle', r: 18, density: 1.1, color: [226, 120, 150] }, trick: 'jet',     trickName: 'Krill jet',     text: 'Tap: shoots dead straight, twice as fast.' },
  goose:    { name: 'Honk',      animal: 'Goose',    title: 'The Menace',         poo: { shape: 'circle', r: 19, density: 0.9, color: [104, 132, 52] },  trick: 'hop',     trickName: 'Honk hop',      text: 'Slippery and bouncy. Tap: a second hop in mid-air.' },
  cow:      { name: 'Patty',     animal: 'Cow',      title: 'The Pie Maker',      poo: { shape: 'circle', r: 30, density: 1.3, color: [98, 66, 30] },    trick: 'pie',     trickName: 'Cow pie',       text: 'Big and sticky: it clings to what it hits. Tap: bursts and blows everything away.' },
  hippo:    { name: 'Propeller', animal: 'Hippo',    title: 'The Spreader',       poo: { shape: 'circle', r: 24, density: 1.2, color: [86, 58, 34] },    trick: 'spray',   trickName: 'Tail propeller', text: 'Tap: sprays ten wet lumps down and back.' },
  bird:     { name: 'Splat',     animal: 'Pigeon',   title: 'The Bomber',         poo: { shape: 'circle', r: 17, density: 0.8, color: [236, 232, 220] }, trick: 'flap',    trickName: 'Flap',          text: 'Tap anywhere: flaps and flies off toward that spot.' },
  elephant: { name: 'Dumpy',     animal: 'Elephant', title: 'The Heavyweight',    poo: { shape: 'circle', r: 46, density: 1.6, color: [100, 78, 40] },   trick: 'trumpet', trickName: 'Trumpet',       text: 'Enormous. Tap: a blast of air ahead knocks things flat.' },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];      // player 1 hot pink, player 2 teal

/* ------------------------------------------------------------------ supercharges (bonus food) */
// Solo and Take Turns: held in a tray of three, fed to the shooter before the pull, up to two a shot.
// Poo Wars: the same ids are the upgrade cards, kept for the match, three levels each.
export const FOOD = {
  chili:       { name: 'Ghost pepper', does: 'explodes',  text: 'A bomb where it lands.',                          wars: 'Bigger blast and crater.' },
  coffee:      { name: 'Coffee bean',  does: 'fast',      text: 'Flies a third faster, and the trick works twice.', wars: 'More reach.' },
  sprinkles:   { name: 'Sprinkles',    does: 'splits',    text: 'Three poos for the price of one.',                wars: 'Each shot is one more poo.' },
  nut:         { name: 'Iron nut',     does: 'heavy',     text: 'Three times the weight. Lands like a hammer.',    wars: 'Hits harder.' },
  gum:         { name: 'Bubble gum',   does: 'bouncy',    text: 'Bounces like rubber. Trick shots love it.',       wars: 'Bounces once more before it bursts.' },
  marshmallow: { name: 'Marshmallow',  does: 'puffs up',  text: 'Twice the size, half the fall.',                  wars: 'Bigger and floatier.' },
  magnet:      { name: 'Magnet',       does: 'homing',    text: 'Curves toward the nearest open toilet.',          wars: 'Curves toward the other player.' },
  lemon:       { name: 'Lemon',        does: 'acid',      text: 'Eats through the first three things it touches.', wars: 'Digs a deep hole.' },
  prune:       { name: 'Prune',        does: 'runny',     text: 'Bursts into a slick that things slide on.',       wars: 'Leaves a slick the other player slides on.' },
  nugget:      { name: 'Gold nugget',  does: 'double',    text: 'Everything this shot scores counts double.',      wars: 'Double experience this shot.' },
};
export const FOOD_IDS = Object.keys(FOOD);

/* ------------------------------------------------------------------ blocks: what the towers are made of */
// hp: how hard a knock it takes before it breaks (Infinity = never). score: for breaking it.
export const MATERIALS = {
  soap:   { name: 'Soap',      density: 0.55, friction: 0.22, restitution: 0.10, hp: 45,  score: 60 },
  card:   { name: 'Cardboard', density: 0.35, friction: 0.60, restitution: 0.08, hp: 70,  score: 80 },
  wood:   { name: 'Wood',      density: 0.75, friction: 0.55, restitution: 0.12, hp: 130, score: 120 },
  glass:  { name: 'Glass',     density: 1.00, friction: 0.30, restitution: 0.05, hp: 40,  score: 150 },
  tile:   { name: 'Porcelain', density: 1.60, friction: 0.45, restitution: 0.05, hp: 240, score: 220 },
  iron:   { name: 'Iron',      density: 3.00, friction: 0.50, restitution: 0.05, hp: Infinity, score: 0 },
  rubber: { name: 'Rubber',    density: 0.70, friction: 0.90, restitution: 0.85, hp: Infinity, score: 0 },
};
// shape: 'box' (w, h), 'circle' (r) or 'poly' (pts, clockwise, around the origin).
export const SHAPES = {
  plank:  { shape: 'box', w: 160, h: 24 },
  short:  { shape: 'box', w: 80, h: 24 },
  slab:   { shape: 'box', w: 240, h: 32 },
  square: { shape: 'box', w: 56, h: 56 },
  big:    { shape: 'box', w: 96, h: 96 },
  wedge:  { shape: 'poly', pts: [[-40, 28], [-40, -28], [40, 28]], w: 80, h: 56 },      // a right triangle: the tall side is on the left
  ball:   { shape: 'circle', r: 30 },
  // V2 (CONTRACT.md section 14): pieces for machines and bigger buildings. They come only in the materials named in ONLY.
  domino: { shape: 'box', w: 22, h: 110 },        // stands on end (it is drawn upright: tall, not lying)
  pillar: { shape: 'box', w: 28, h: 150 },        // a tall prop, drawn upright
  beam:   { shape: 'box', w: 320, h: 24 },
  wheel:  { shape: 'circle', r: 44 },             // rolls; pinned through its middle it is a wheel
  peg:    { shape: 'box', w: 20, h: 44 },         // the little prop that holds something up until it is knocked out, drawn upright
};
export const ONLY = { domino: ['soap', 'card', 'wood', 'tile'], pillar: ['wood', 'glass', 'tile', 'iron'], beam: ['wood', 'glass', 'iron'], wheel: ['wood', 'tile', 'iron', 'rubber'], peg: ['soap', 'wood'] };
/** Which blocks exist: sprite `b.<material>.<shape>`. Rubber comes only as a ball and a plank. */
export const BLOCKS = [];
for (const m in MATERIALS) for (const s in SHAPES) if (ONLY[s] ? ONLY[s].includes(m) : (m !== 'rubber' || s === 'ball' || s === 'plank')) BLOCKS.push(`${m}.${s}`);

/** Things that never move: sprite `static.<id>`. */
export const STATICS = {
  shelf160: { shape: 'box', w: 160, h: 28 },
  shelf320: { shape: 'box', w: 320, h: 28 },
  shelf480: { shape: 'box', w: 480, h: 28 },
  post:     { shape: 'box', w: 28, h: 200 },
  crate:    { shape: 'box', w: 120, h: 120 },
  ramp:     { shape: 'poly', pts: [[-120, 50], [120, -50], [120, 50]], w: 240, h: 100 },   // rises to the right
  // V2: rails are thin and slippery, for things to roll and slide along (levels tilt them with `a`)
  rail240:  { shape: 'box', w: 240, h: 14, friction: 0.12 },
  rail480:  { shape: 'box', w: 480, h: 14, friction: 0.12 },
  hook:     { shape: 'box', w: 26, h: 26 },                                                // a bracket on the wall: what ropes and pulleys hang from
};

/* ------------------------------------------------------------------ V2: things that are not poo but belong in a toilet anyway */
// Loose bodies that sit on the buildings. One whose middle enters a toilet's sensor has LANDED, exactly as a poo does: it scores, the
// toilet flushes and is used. They never break. The things people really do drop down the loo. Sprites: `thing.<id>`.
export const THINGS = {
  phone:   { name: 'Phone',        shape: 'box', w: 36, h: 66,  density: 1.2,  friction: 0.40, restitution: 0.15, points: 1500 },
  keys:    { name: 'Keys',         shape: 'box', w: 44, h: 30,  density: 1.6,  friction: 0.50, restitution: 0.20, points: 1000 },
  ring:    { name: 'Wedding ring', shape: 'circle', r: 15,      density: 2.2,  friction: 0.30, restitution: 0.35, points: 2500 },   // small, rolls, worth it
  specs:   { name: 'Glasses',      shape: 'box', w: 66, h: 24,  density: 0.6,  friction: 0.45, restitution: 0.10, points: 900 },
  brush:   { name: 'Toothbrush',   shape: 'box', w: 96, h: 14,  density: 0.5,  friction: 0.40, restitution: 0.10, points: 700 },
  teeth:   { name: 'False teeth',  shape: 'box', w: 46, h: 34,  density: 0.9,  friction: 0.50, restitution: 0.30, points: 1800 },
  wallet:  { name: 'Wallet',       shape: 'box', w: 52, h: 40,  density: 0.9,  friction: 0.70, restitution: 0.05, points: 1200 },
  remote:  { name: 'Remote',       shape: 'box', w: 74, h: 24,  density: 0.8,  friction: 0.45, restitution: 0.10, points: 800 },
  marble:  { name: 'Marble',       shape: 'circle', r: 20,      density: 1.4,  friction: 0.20, restitution: 0.30, points: 600 },    // the runner of a marble run
  bowling: { name: 'Bowling ball', shape: 'circle', r: 36,      density: 4.0,  friction: 0.30, restitution: 0.05, points: 400 },    // a wrecker: heavy enough to smash what it rolls into
  roll:    { name: 'Toilet roll',  shape: 'circle', r: 28,      density: 0.25, friction: 0.60, restitution: 0.20, points: 500 },    // light: a fan or a gust carries it
};
export const THING_IDS = Object.keys(THINGS);

/* ------------------------------------------------------------------ toilets: the goals */
// Local coordinates as drawn with face = 1 (tank on the left, the open bowl to its right); face = -1 mirrors x.
// solids: boxes [x0, y0, x1, y1] that never move. sensor: a poo whose middle is in here has landed. mouth: the open edge, [[x, y], [x, y]].
// lid: optional, a plank hinged at `hinge`, lying shut along the mouth; a hard knock swings it open.
// points: for the first poo in. Sprites: `toilet.<id>` (all of it), `toilet.<id>.front` (the near wall of the bowl, drawn OVER the poo), `toilet.<id>.lid`.
export const TOILETS = {
  toilet:   { name: 'Toilet',        w: 170, h: 190, points: 2000, solids: [[-85, -95, -38, 20], [-38, 34, 85, 52], [70, -22, 85, 34], [-18, 52, 56, 95]], sensor: [-36, 2, 68, 32], mouth: [[-38, -22], [70, -22]], lid: { hinge: [-36, -26], len: 112, thick: 12 } },
  potty:    { name: 'Potty',         w: 110, h: 90,  points: 3000, solids: [[-55, -45, -41, 45], [41, -45, 55, 45], [-55, 31, 55, 45]],                      sensor: [-39, -8, 39, 29],  mouth: [[-41, -45], [41, -45]] },
  squat:    { name: 'Squat pan',     w: 200, h: 44,  points: 1500, solids: [[-100, -22, -84, 22], [84, -22, 100, 22], [-100, 8, 100, 22]],                   sensor: [-82, -12, 82, 6],  mouth: [[-84, -22], [84, -22]] },
  urinal:   { name: 'Urinal',        w: 110, h: 170, points: 3500, solids: [[-55, -85, -37, 85], [-55, 67, 55, 85], [37, 20, 55, 85], [-55, -85, 20, -67]],  sensor: [-35, 24, 35, 65],  mouth: [[20, -67], [55, 20]] },     // hangs on a wall: open to the upper right
  portaloo: { name: 'Portaloo',      w: 170, h: 300, points: 2500, solids: [[-85, -150, -69, 150], [69, -150, 85, 150], [-85, 132, 85, 150]],                sensor: [-67, 60, 67, 130], mouth: [[-69, -150], [69, -150]] },   // a cabin with no roof: only a high lob gets in
  throne:   { name: 'Golden throne', w: 130, h: 150, points: 6000, solids: [[-65, -75, -34, 12], [-34, 24, 65, 40], [52, -18, 65, 24], [-14, 40, 44, 75]],   sensor: [-32, -2, 50, 22],  mouth: [[-34, -18], [52, -18]] },    // small, and worth it
};

/* ------------------------------------------------------------------ creatures and flying things: points on legs */
// kind: 'sit' (a loose body that sits where it is put), 'walk' (patrols the ground it stands on), 'fly' (keeps to the air).
// Sprites: `critter.<id>.0`, `.1` (two frames of its cycle) and `.hit`.
export const CRITTERS = {
  duck:   { name: 'Rubber duck',  kind: 'sit',  shape: 'circle', r: 26,        hp: 1, points: 300 },
  roach:  { name: 'Roach',        kind: 'walk', shape: 'box', w: 52, h: 24,    hp: 1, points: 400, speed: 70 },
  rat:    { name: 'Rat',          kind: 'walk', shape: 'box', w: 84, h: 44,    hp: 3, points: 800, speed: 45 },
  fly:    { name: 'Fly',          kind: 'fly',  shape: 'circle', r: 15,        hp: 1, points: 500, speed: 160 },     // darts about a home spot
  bubble: { name: 'Soap bubble',  kind: 'fly',  shape: 'circle', r: 34,        hp: 1, points: 150, speed: 25 },      // drifts; may carry food inside
  bat:    { name: 'Bat',          kind: 'fly',  shape: 'box', w: 64, h: 30,    hp: 1, points: 700, speed: 120 },     // flies to and fro along a line
  plane:  { name: 'Paper plane',  kind: 'fly',  shape: 'box', w: 72, h: 26,    hp: 1, points: 1000, speed: 220 },    // crosses the level now and then
};

/* ------------------------------------------------------------------ gadgets: what makes a level elaborate */
// Sprites: `gadget.<id>` plus the parts named here.
export const GADGETS = {
  bouncer: { name: 'Bouncer',      shape: 'box', w: 130, h: 30, restitution: 1.12 },                 // a rubber pad: things leave faster than they came
  fan:     { name: 'Fan',          shape: 'box', w: 76, h: 76, reach: 520, width: 150, push: 2600, parts: ['blade'] },   // blows along its angle
  pipe:    { name: 'Pipe',         r: 44, parts: ['mouth'] },                                           // in at one mouth, out of the other
  spinner: { name: 'Spinner',      shape: 'box', w: 280, h: 24, speed: 1.6, parts: ['hub'] },           // a bar that turns for ever
  mover:   { name: 'Lift',         shape: 'box', w: 200, h: 28, speed: 120 },                           // a platform going to and fro; toilets can ride it
  seesaw:  { name: 'Seesaw',       shape: 'box', w: 320, h: 20, parts: ['base'] },
  beans:   { name: 'Can of beans', shape: 'box', w: 46, h: 62, radius: 230, power: 1 },                 // a hard knock sets it off
  lever:   { name: 'Lever',        shape: 'box', w: 22, h: 76 },                                        // knock it: its gate opens
  gate:    { name: 'Gate',         shape: 'box', w: 28, h: 180 },
  balloon: { name: 'Balloon',      shape: 'circle', r: 36 },                                            // holds something up on a string until it is popped
  // V2 (CONTRACT.md 14.3)
  funnel:   { name: 'Funnel',      w: 220, h: 130, gap: 72, wall: 14 },                                 // two sloping walls: in at the wide top, out of the gap at the bottom
  button:   { name: 'Button',      shape: 'box', w: 90, h: 18, weight: 40 },                            // a knock or enough weight on it presses it: what it is wired to happens
  spring:   { name: 'Spring',      shape: 'box', w: 90, h: 40, power: 1500, delay: 0.25, parts: ['pad'] },   // what lands on it is flung along its angle
  belt:     { name: 'Conveyor',    shape: 'box', w: 360, h: 26, speed: 160, parts: ['wheel'] },         // carries what lies on it
  trapdoor: { name: 'Trapdoor',    shape: 'box', w: 200, h: 20 },                                       // hinged at one end; shut until something triggers it
  bucket:   { name: 'Bucket',      w: 110, h: 100, wall: 12 },                                          // open on top; a loose body that holds what falls in
  pulley:   { name: 'Pulley',      r: 22 },                                                             // the wheel a rope runs over
  pin:      { name: 'Pin',         r: 10 },                                                             // the bolt a pinned block turns on
};

/* ------------------------------------------------------------------ places */
// dirt / crust: the clay the ground is made of and the icing on top of it. key: the main light's colour. wall: is there a wall behind (indoors)?
export const THEMES = {
  bathroom: { name: 'The bathroom', wall: true,  sky: [[86, 200, 194], [213, 196, 168]], dirt: [208, 124, 132], crust: [244, 238, 224], key: [1.00, 0.95, 0.86] },
  kitchen:  { name: 'The kitchen',  wall: true,  sky: [[250, 188, 52], [233, 221, 198]], dirt: [186, 128, 86],  crust: [240, 34, 122],  key: [1.00, 0.93, 0.80] },
  garden:   { name: 'The garden',   wall: false, sky: [[120, 196, 214], [246, 226, 190]], dirt: [140, 86, 54],  crust: [120, 176, 74],  key: [1.00, 0.97, 0.90] },
  sewer:    { name: 'The sewer',    wall: true,  sky: [[40, 96, 100], [70, 30, 68]],     dirt: [98, 54, 35],    crust: [86, 200, 194],  key: [0.86, 0.96, 1.00] },
};
export const THEME_IDS = Object.keys(THEMES);

/* ------------------------------------------------------------------ scoring */
export const SCORE = {
  spareShooter: 1500,      // for each shooter not used when the level is cleared
  bounceMult: 1,           // a toilet scores points x (1 + bounces on the way, at most 5)
  swish: 500,              // into the bowl without touching the toilet first
  extraPlop: 250,          // another piece into a toilet that is already flushing
  comboWindow: 1.6,        // seconds between two scores for them to chain
  comboStep: 0.1,          // each link is worth this much more, up to x2
  food: 100,
  // V2
  chainMax: 9,             // a landing scores points x (1 + chain, at most this): chain = bounces + steps of a machine on the way (14.4)
  flatten: 1500,           // a building brought down (flattenAt of its pieces broken, fallen or knocked away)
  flattenAt: 0.85,
  domino: 20,              // each domino toppled
  cleanSweep: 2000,        // every loose thing of the level in a bowl by the end
};

/* ------------------------------------------------------------------ Poo Wars */
export const WARS = {
  hp: 100, turnTime: 0, rounds: 3,           // turnTime 0 = no clock; rounds: first to win two
  xp: [60, 150, 270, 420, 600, 810],         // experience at which a player levels up and picks a card
  windMax: 260,                              // sideways pull on a poo in the air, units/s^2
  walk: 220,                                 // how far a player may shuffle before a shot
  direct: 34, blast: 22, blastR: 110, craterR: 46,     // damage of a direct hit; of a blast at its middle; its reach; the hole a plain poo digs
};

/* ------------------------------------------------------------------ every picture the game asks the art for */
export const SPRITES = [
  ...BLOCKS.map((b) => `b.${b}`),
  ...Object.keys(MATERIALS).flatMap((m) => [0, 1, 2].map((i) => `chunk.${m}.${i}`)),          // rubble, about 22 units across
  ...Object.keys(STATICS).map((s) => `static.${s}`),
  ...Object.keys(TOILETS).flatMap((t) => [`toilet.${t}`, `toilet.${t}.front`, ...(TOILETS[t].lid ? [`toilet.${t}.lid`] : [])]),
  ...Object.keys(CRITTERS).flatMap((c) => [`critter.${c}.0`, `critter.${c}.1`, `critter.${c}.hit`]),
  ...Object.keys(GADGETS).flatMap((g) => [`gadget.${g}`, ...((GADGETS[g].parts || []).map((p) => `gadget.${g}.${p}`))]),
  ...FOOD_IDS.map((f) => `food.${f}`),
  ...THING_IDS.map((t) => `thing.${t}`),                                                       // V2: phone, keys, ring ... (drawn lying as they would rest)
  ...ANIMAL_IDS.flatMap((a) => [`poo.${a}`, `poo.${a}.s`]),                                     // the poo with its angry face (drawn facing right); .s: a small piece of it, no face
  'splat.0', 'splat.1', 'splat.2', 'splat.3',                                                 // smears left where poo hit, drawn in white so they can be tinted
  'drop.0', 'drop.1',                                                                         // a flying droplet, white, tinted
  'sling.back', 'sling.front', 'sling.pouch',                                                 // the fork's far arm and stem; its near arm; the pouch the poo sits in
  'flag.0', 'flag.1',                                                                         // who claimed a toilet (Take Turns)
  'puff.0', 'puff.1', 'puff.2',                                                               // dust / gas, white, tinted
  'water.0', 'water.1',                                                                       // the splash of a flush
  'star',                                                                                     // a toilet roll: the game's star
];
