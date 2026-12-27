// Skid Marks (the Poop Friends horde game): what exists in the game. Names, shapes and starting numbers every module agrees on
// (see ../../CONTRACT.md). Owned by the main session. Agents: read it, do not edit it; ask in your report.
// The RULES agent may change BALANCE numbers (anything that is a number of damage, health, speed, time or chance) in its own
// js/game/tune.js and must list what it changed; names, ids, sizes of pictures and the shape of the data stay as they are here.
//
// Units: 1 unit = 1 px on the 1600 x 900 sheet at zoom 1. x right, y DOWN (further down the screen is nearer to us). The floor is
// seen from above and a little from the front: things stand upright on it and are drawn sorted by y.

export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape (1600 x 900 lying down, 900 x 1035..2000 upright). Read VIEW.w / VIEW.h when you need them, never keep a copy

/* ------------------------------------------------------------------ the room */
// The floor is `w` x `h` units, origin its top left corner. Everything that walks stays inside it. A run started on an upright screen
// gets the upright floor (the same area, turned). `wall`: how tall the far wall is drawn above y = 0. `edge`: how much dark surround the
// renderer must be able to show beyond the floor on every side (the camera may see that far out).
export const ARENA = Object.freeze({ wide: { w: 2400, h: 1500 }, tall: { w: 1500, h: 2400 }, wall: 220, edge: 600 });

// The mess. The game keeps a coarse grid of it (`cell` units a cell, values 0..255); the renderer keeps the picture of it, painted
// from the same stamps (CONTRACT.md 3.4). A cell counts as dirty from `dirty` up.
export const MESS = Object.freeze({
  cell: 20, dirty: 48,
  slow: 0.30,           // a cleaner standing in mess is this much slower ...
  dps: 3,               // ... and takes this much damage a second (both scaled by the cleaner's `mess` and the painter's foods)
  turf: 0.10,           // a friend walking on mess is this much faster
  tallyCorn: 40,        // corn paid out at the end of a wave for a floor that is 100% covered (pro rata)
});

/* ------------------------------------------------------------------ a friend in play */
export const PLAYER = Object.freeze({
  r: 22,                // the circle that collides and gets hurt
  tall: 92,             // how tall the friend is drawn, in units, at size 1 (the figure module's 150-unit figure at scale tall / 150)
  hp: 100, speed: 235,
  safe: 0.6,            // seconds nothing can hurt them after a hit
  pickup: 90,           // corn within this flies to them
  plopEvery: 26,        // units walked between plops of the trail (standing still: one every `plopStill` seconds, smaller)
  plopStill: 0.35,
  plopR: 21, plopAmount: 0.55,      // the trail's stamp: radius (times `flow`) and how thick (0..1 of full)
  gutPerCorn: 0.012,    // each corn (by value) fills the gut this much; full at 1: the Big One is ready
  big: { r: 270, dmg: 70, push: 520, safe: 1.4, splat: 250 },      // the Big One: blast radius, damage, how hard cleaners are thrown, seconds safe, how much floor it paints
  reviveR: 80, reviveSecs: 2.5, reviveHp: 0.4,      // two players: stand this close to a downed friend this long; they come back with this share of their health
  leash: 60,            // two players: nobody can walk further than this outside what the camera can show at its widest
});

// What a friend's numbers are made of. A food adds to one or more of these; weapons read them.
// dmg, rate (cooldowns are divided by it), area, flow (the trail's width and thickness, and every splat), speed, pickup are multipliers (1 = plain).
export const STATS = { hp: 100, speed: 1, dmg: 1, rate: 1, area: 1, flow: 1, pickup: 1, armor: 0, crit: 0.03, luck: 0, sticky: 1, burn: 1, turfRegen: 0, corn: 1, revives: 0 };

/* ------------------------------------------------------------------ the friends (the cast as in the other games; work in progress: add poses, do not redesign anybody) */
// start: the weapon they begin with. perk: a small difference, as STATS to add (hp, armor, crit, luck, turfRegen, revives) or multiply (the rest).
// poo.color tints everything they leave on the floor.
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   size: 0.92, start: 'squirt',    perk: { speed: 1.10 },            perkText: 'Quick on her feet.',            poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   size: 0.96, start: 'log',       perk: { hp: 25 },                 perkText: 'Sturdy. His logs are cubes.',   poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  size: 0.90, start: 'runs',      perk: { flow: 1.15 },             perkText: 'Never really stops.',           poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    size: 1.00, start: 'corn',      perk: { pickup: 1.35 },           perkText: 'Spots corn from far off.',      poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      size: 1.04, start: 'pats',      perk: { area: 1.12 },             perkText: 'Everything lands a bit wider.', poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    size: 1.12, start: 'sprinkler', perk: { hp: 15, speed: 0.95 },    perkText: 'Flings it all round.',          poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Pigeon',   size: 0.88, start: 'rain',      perk: { crit: 0.08 },             perkText: 'A very good aim, for a pigeon.', poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', size: 1.20, start: 'cloud',     perk: { hp: 40, speed: 0.90 },    perkText: 'Huge, slow and windy.',         poo: { color: [100, 78, 40] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];      // player 1 hot pink, player 2 teal (rings under feet, HUD)

/* ------------------------------------------------------------------ the weapons: every one fires by itself */
// A friend holds up to WEAPON_SLOTS, each at level 1..5; arrays below are the value at each level. `up[i]`: the few words a card
// says for going to level i + 1 (up[0]: what the weapon is). kind says how it behaves; CONTRACT.md 3.2 says what each kind does.
//   dmg: a hit.  cd: seconds between volleys.  n: how many at once.  splat: radius of the mess a hit or a landing leaves (0: none).
export const WEAPON_SLOTS = 4;
export const WEAPONS = {
  squirt:    { name: 'The Squirt',        kind: 'aim',   sprite: 'shot.drop',
               dmg: [9, 12, 15, 19, 24], cd: [0.85, 0.75, 0.66, 0.58, 0.5], n: [1, 1, 2, 2, 3], pierce: [0, 0, 0, 1, 2], speed: 640, range: 560, r: 10, splat: 20,
               up: ['Shoots the nearest cleaner.', 'Harder, faster.', 'Two at a time.', 'Goes through one.', 'Three at a time, through two.'] },
  sprinkler: { name: 'The Sprinkler',     kind: 'ring',  sprite: 'shot.drop',
               dmg: [5, 6, 8, 9, 11], cd: [1.4, 1.3, 1.15, 1.0, 0.85], n: [6, 7, 8, 10, 12], speed: 380, range: [230, 250, 270, 300, 330], r: 8, splat: 16,
               up: ['Flings it all round you. Paints fast.', 'More of it.', 'More, further.', 'Ten at a time.', 'A dozen, non-stop.'] },
  log:       { name: 'Log Lobber',        kind: 'lob',   sprite: 'shot.log',
               dmg: [22, 28, 36, 46, 60], cd: [2.6, 2.4, 2.2, 2.0, 1.7], n: [1, 1, 1, 2, 2], blast: [90, 100, 110, 125, 140], range: 620, flight: 0.7, r: 22, splat: 0.8,      // splat: share of the blast radius
               up: ['Lobs a big one into the thickest crowd.', 'Bigger bang.', 'Bigger still.', 'Two logs.', 'Two enormous logs.'] },
  cloud:     { name: 'Silent But Deadly', kind: 'aura',  sprite: 'puff.0',
               dmg: [4, 5, 7, 9, 12], tick: 0.5, radius: [110, 125, 140, 160, 185], push: [0, 0, 40, 60, 90], splat: 0,
               up: ['A cloud around you. Anything in it suffers.', 'Wider, worse.', 'It shoves them back.', 'Wider, worse.', 'A weather system.'] },
  corn:      { name: 'Corn Cannon',       kind: 'cone',  sprite: 'shot.corn',
               dmg: [7, 8, 10, 12, 14], cd: [1.3, 1.2, 1.1, 1.0, 0.85], n: [4, 5, 6, 7, 9], pierce: [1, 1, 2, 2, 3], speed: 760, range: 420, spread: 0.7, r: 7, splat: 0,
               up: ['A blast of kernels the way you are walking.', 'Five kernels.', 'Six, through two.', 'Seven.', 'Nine, through three.'] },
  flies:     { name: 'The Flies',         kind: 'orbit', sprite: 'shot.fly',
               dmg: [8, 9, 12, 14, 17], n: [2, 3, 3, 4, 5], radius: [95, 100, 110, 120, 135], turns: 0.55, again: 0.5, r: 14, splat: 0,      // turns: times round a second; again: seconds before the same fly can bite the same cleaner
               up: ['Two flies circle you and bite.', 'Three flies.', 'Angrier.', 'Four flies.', 'A swarm of five.'] },
  runs:      { name: 'The Runs',          kind: 'jet',   sprite: 'jet',
               dps: [26, 32, 40, 50, 64], on: [1.3, 1.4, 1.6, 1.8, 2.2], off: [1.6, 1.5, 1.4, 1.2, 1.0], len: [200, 230, 260, 300, 350], width: [40, 44, 50, 56, 64], boost: [1.10, 1.10, 1.15, 1.15, 1.20], splat: 0.5,      // splat: share of the width, laid as a streak; boost: the friend's speed while it runs
               up: ['A jet out the back. It pushes you along.', 'Longer.', 'Stronger, faster.', 'Longer.', 'A fire hose.'] },
  pats:      { name: 'Cow Pats',          kind: 'mine',  sprite: 'shot.pat',
               dmg: [30, 38, 48, 60, 78], cd: [2.2, 2.0, 1.8, 1.5, 1.2], live: [3, 4, 5, 6, 8], blast: [100, 110, 120, 135, 150], trigger: 55, arm: 0.4, r: 26, splat: 0.8,
               up: ['Leaves pats behind you. They go off when trodden on.', 'More, bigger.', 'Bigger.', 'Six at once.', 'A minefield.'] },
  curly:     { name: 'The Curly One',     kind: 'boomerang', sprite: 'shot.curly',
               dmg: [12, 15, 19, 24, 30], cd: [1.9, 1.75, 1.6, 1.4, 1.2], n: [1, 1, 2, 2, 3], reach: [340, 370, 400, 440, 480], speed: 560, r: 18, splat: 12,
               up: ['Flies out through everything and comes back.', 'Further.', 'Two of them.', 'Further, harder.', 'Three of them.'] },
  rain:      { name: 'Ceiling Leak',      kind: 'rain',  sprite: 'shot.blob',
               dmg: [14, 17, 21, 26, 32], cd: [2.0, 1.85, 1.7, 1.5, 1.3], n: [3, 4, 5, 7, 9], blast: [60, 64, 70, 76, 84], range: 700, fall: 0.6, splat: 1,
               up: ['It drops from above onto wherever they are.', 'Four at a time.', 'Five.', 'Seven.', 'It pours.'] },
};
export const WEAPON_IDS = Object.keys(WEAPONS);

/* ------------------------------------------------------------------ the foods: what you eat changes what you can do (stack up to `max`) */
// add: added to STATS for each one eaten. mul: multiplied in for each one. heal: health given back at once.
export const FOODS = {
  beans:   { name: 'Beans',            max: 5, mul: { rate: 1.09 },               text: 'Everything fires 9% sooner.' },
  chili:   { name: 'Chili',            max: 5, mul: { dmg: 1.12, burn: 1.2 },     text: '12% more damage. Your mess burns.' },
  bran:    { name: 'Bran Muffin',      max: 5, mul: { flow: 1.18 },               text: 'A wider trail and bigger splats.' },
  coffee:  { name: 'Coffee',           max: 5, mul: { speed: 1.07 },              text: '7% faster on your feet.' },
  donut:   { name: 'Donut',            max: 5, add: { hp: 20 }, heal: 25,         text: '20 more health, and 25 back now.' },
  gum:     { name: 'Gum',              max: 5, mul: { sticky: 1.3 },              text: 'Your mess is stickier: cleaners wade.' },
  honey:   { name: 'Honey',            max: 5, mul: { pickup: 1.3 },              text: 'Corn comes to you from further off.' },
  prunes:  { name: 'Prunes',           max: 5, mul: { area: 1.1 },                text: 'Every blast and cloud 10% bigger.' },
  cheese:  { name: 'Cheese',           max: 5, add: { armor: 1 },                 text: 'Binds you up: every hit hurts 1 less.' },
  yoghurt: { name: 'Yoghurt',          max: 5, add: { turfRegen: 0.6 },           text: 'You heal while standing in mess.' },
  pepper:  { name: 'Ghost Pepper',     max: 5, add: { crit: 0.07 },               text: '7% more hits are whoppers (double).' },
  curry:   { name: 'Curry',            max: 5, add: { luck: 1 }, mul: { corn: 1.1 }, text: 'Luckier cards, and 10% more corn.' },
  undies:  { name: 'Spare Underpants', max: 2, add: { revives: 1 }, rare: true,   text: 'Get back up once when you go down.' },
};
export const FOOD_IDS = Object.keys(FOODS);

/* ------------------------------------------------------------------ the cleaners */
// r: the circle that collides. size: [w, h] of the picture in units (anchor: the middle of the bottom edge). hp, speed (units a second),
// dmg (a touch), corn (what it drops, by value). mess: how much the floor's mess slows and hurts it (1 fully, 0 not at all).
// cleans: radius it wipes clean under itself as it goes (0: it does not clean). from: the first wave it may turn up in.
// ai: how it behaves; CONTRACT.md 3.3 says what each one does. Every cleaner is a thing with a small cross face, not a person.
export const ENEMIES = {
  soap:      { name: 'Soap',           ai: 'chase',  r: 22, size: [58, 46],  hp: 10,  speed: 100, dmg: 8,  corn: 1,  mess: 1,   cleans: 0,  from: 1 },
  roll:      { name: 'Toilet Roll',    ai: 'swarm',  r: 18, size: [44, 50],  hp: 5,   speed: 150, dmg: 5,  corn: 1,  mess: 1,   cleans: 10, from: 2 },
  sponge:    { name: 'Sponge',         ai: 'soak',   r: 30, size: [76, 58],  hp: 40,  speed: 62,  dmg: 12, corn: 3,  mess: 0,   cleans: 34, from: 2, soakHeal: 2 },
  spray:     { name: 'Spray Bottle',   ai: 'shoot',  r: 22, size: [50, 84],  hp: 16,  speed: 85,  dmg: 6,  corn: 3,  mess: 1,   cleans: 0,  from: 4, keep: [300, 380], shot: { sprite: 'shot.bubble', dmg: 9, speed: 260, every: 2.4, r: 14, cleans: 30 } },
  brush:     { name: 'Toilet Brush',   ai: 'charge', r: 24, size: [52, 96],  hp: 30,  speed: 80,  dmg: 16, corn: 4,  mess: 0.5, cleans: 16, from: 4, see: 420, wind: 0.7, dash: 520, dashSecs: 0.8, stun: 0.8 },
  mop:       { name: 'Mop',            ai: 'wipe',   r: 30, size: [90, 110], hp: 55,  speed: 90,  dmg: 12, corn: 5,  mess: 0,   cleans: 46, from: 5 },
  duck:      { name: 'Rubber Duck',    ai: 'zigzag', r: 20, size: [56, 52],  hp: 14,  speed: 130, dmg: 7,  corn: 2,  mess: 1,   cleans: 0,  from: 5, suds: { r: 80, secs: 4, dps: 4 } },
  robovac:   { name: 'Robot Vacuum',   ai: 'vacuum', r: 34, size: [84, 44],  hp: 110, speed: 55,  dmg: 14, corn: 8,  mess: 0,   cleans: 40, from: 7, armor: 2 },
  freshener: { name: 'Air Freshener',  ai: 'aura',   r: 22, size: [46, 90],  hp: 45,  speed: 70,  dmg: 6,  corn: 6,  mess: 1,   cleans: 0,  from: 8, aura: 220, haste: 1.3 },
  bleach:    { name: 'Bleach',         ai: 'lob',    r: 30, size: [70, 100], hp: 90,  speed: 60,  dmg: 12, corn: 10, mess: 0,   cleans: 0,  from: 10, lob: { sprite: 'shot.glob', every: 3.5, flight: 0.9, r: 110, secs: 7, dps: 8 } },
};
export const ENEMY_IDS = Object.keys(ENEMIES);

// The bosses, one at the end of each room. CONTRACT.md 3.3 says what each does. They ignore the mess's slow and half of its burn.
export const BOSSES = {
  plunger: { name: 'The Plunger',    r: 70,  size: [170, 260], hp: 900,  speed: 70, dmg: 20, corn: 60 },
  sponge:  { name: 'Big Sponge',     r: 90,  size: [240, 190], hp: 1800, speed: 55, dmg: 22, corn: 90 },
  washer:  { name: 'The Spin Cycle', r: 100, size: [240, 270], hp: 3000, speed: 50, dmg: 24, corn: 130 },
  vacuum:  { name: 'The Big Suck',   r: 120, size: [280, 340], hp: 5200, speed: 60, dmg: 28, corn: 0 },
};
export const BOSS_IDS = Object.keys(BOSSES);

/* ------------------------------------------------------------------ the rooms and the waves */
// Four rooms, three waves in each; the third is the room's boss. The mess stays on the floor from wave to wave and is only left
// behind when the friends move on to the next room. props: things standing on the floor that everybody walks round, each
// { s: sprite, r: the circle that blocks, size: [w, h] }; the game places them (the same for a given seed).
export const ROOMS = {
  bathroom: { name: 'The Bathroom', text: 'Pink tiles. Not for long.',
              props: [{ s: 'prop.toilet', r: 46, size: [110, 150] }, { s: 'prop.tub', r: 80, size: [260, 130] }, { s: 'prop.sink', r: 40, size: [100, 140] }, { s: 'prop.bin', r: 28, size: [64, 84] }, { s: 'prop.plant', r: 30, size: [80, 130] }] },
  kitchen:  { name: 'The Kitchen', text: 'You could eat off this floor. Once.',
              props: [{ s: 'prop.fridge', r: 60, size: [130, 240] }, { s: 'prop.table', r: 84, size: [240, 130] }, { s: 'prop.stool', r: 26, size: [60, 80] }, { s: 'prop.stove', r: 58, size: [140, 150] }, { s: 'prop.bin', r: 28, size: [64, 84] }] },
  laundry:  { name: 'The Laundry', text: 'Their home ground.',
              props: [{ s: 'prop.washer', r: 60, size: [140, 160] }, { s: 'prop.basket', r: 44, size: [110, 90] }, { s: 'prop.rack', r: 70, size: [220, 150] }, { s: 'prop.bucket', r: 30, size: [70, 70] }, { s: 'prop.board', r: 54, size: [220, 110] }] },
  showroom: { name: 'The Showroom', text: 'Spotless white marble. Their pride and joy.',
              props: [{ s: 'prop.plinth', r: 56, size: [130, 200] }, { s: 'prop.post', r: 18, size: [40, 110] }, { s: 'prop.sign', r: 30, size: [90, 120] }, { s: 'prop.plant', r: 30, size: [80, 130] }] },
};
export const ROOM_IDS = Object.keys(ROOMS);

// secs: how long the wave lasts (a boss wave lasts until the boss is beaten; `secs` is when it loses patience and gets faster).
// mix: who turns up and how often against each other. rate: [cleaners a second at the start, at the end]. cap: most alive at once.
// hp: everybody's health times this. Two players: rate and cap times TWO.rate, health times TWO.hp.
export const WAVES = [
  { room: 'bathroom', secs: 40, mix: { soap: 1 },                                              rate: [0.9, 1.8], cap: 50,  hp: 1.0 },
  { room: 'bathroom', secs: 50, mix: { soap: 4, roll: 3, sponge: 1 },                          rate: [1.3, 2.6], cap: 70,  hp: 1.1 },
  { room: 'bathroom', secs: 75, mix: { soap: 3, roll: 3 },                                     rate: [0.7, 1.2], cap: 40,  hp: 1.2, boss: 'plunger' },
  { room: 'kitchen',  secs: 55, mix: { soap: 4, roll: 3, sponge: 1, spray: 2, brush: 1 },      rate: [1.6, 3.0], cap: 90,  hp: 1.4 },
  { room: 'kitchen',  secs: 60, mix: { soap: 3, roll: 3, spray: 2, brush: 2, mop: 1, duck: 2 }, rate: [1.9, 3.4], cap: 110, hp: 1.7 },
  { room: 'kitchen',  secs: 80, mix: { soap: 3, sponge: 2, duck: 2 },                          rate: [0.9, 1.5], cap: 50,  hp: 1.9, boss: 'sponge' },
  { room: 'laundry',  secs: 60, mix: { soap: 3, roll: 4, spray: 2, brush: 2, mop: 2, duck: 2, robovac: 1 }, rate: [2.2, 3.8], cap: 130, hp: 2.3 },
  { room: 'laundry',  secs: 65, mix: { roll: 4, sponge: 2, spray: 2, brush: 2, mop: 2, robovac: 1, freshener: 1 }, rate: [2.5, 4.2], cap: 150, hp: 2.8 },
  { room: 'laundry',  secs: 90, mix: { roll: 4, spray: 2, duck: 2 },                           rate: [1.0, 1.8], cap: 60,  hp: 3.1, boss: 'washer' },
  { room: 'showroom', secs: 70, mix: { soap: 3, roll: 4, spray: 2, brush: 3, mop: 2, duck: 2, robovac: 1, freshener: 1, bleach: 1 }, rate: [2.8, 4.6], cap: 170, hp: 3.7 },
  { room: 'showroom', secs: 75, mix: { soap: 2, roll: 4, sponge: 2, spray: 3, brush: 3, mop: 3, duck: 2, robovac: 2, freshener: 1, bleach: 2 }, rate: [3.2, 5.2], cap: 200, hp: 4.4 },
  { room: 'showroom', secs: 110, mix: { roll: 4, brush: 2, mop: 2, robovac: 1 },               rate: [1.2, 2.2], cap: 70,  hp: 5.0, boss: 'vacuum' },
];
export const TWO = Object.freeze({ rate: 1.6, hp: 1.15 });

/* ------------------------------------------------------------------ growing */
// Corn is experience, shared by both players. Reaching a level banks one PICK for each player; picks are taken in the break after the
// wave (nothing interrupts a wave). Every break also gives one pick for free.
export const GROW = Object.freeze({
  need: (level) => Math.round(8 + 6 * level + 0.9 * level * level),      // corn to go from `level` to the next (level starts at 1)
  cards: 3,             // cards to choose from (4 with luck 3 or more)
  rerolls: 2,           // each player starts a run with this many; a boss gives one more
  skipHeal: 15,         // taking no card heals this much instead
  breakHeal: 0.25,      // every break gives back this share of full health
  levelHeal: 5,         // and every level, at once
});

// What a cleaner may leave behind. corn1 / corn5 / corn25: experience by value (a cleaner's corn is paid in the fewest pieces).
export const DROPS = {
  corn1:    { r: 10, name: 'a kernel' },
  corn5:    { r: 14, name: 'a cob' },
  corn25:   { r: 18, name: 'a golden cob' },
  donut:    { r: 18, chance: 0.012, heal: 25, name: 'a donut: health' },
  magnet:   { r: 18, chance: 0.004, name: 'a magnet: all the corn in the room comes to you' },
  beancan:  { r: 20, chance: 0.004, name: 'a can of beans: fills the gut at once' },
  lunchbox: { r: 26, name: 'a lunchbox (a boss leaves one): a pick and a reroll for everybody' },
};
export const DROP_IDS = Object.keys(DROPS);

/* ------------------------------------------------------------------ keys (the UI lets them be changed; KeyboardEvent.code) */
// One player: both sets move the friend and either `big` key does the Big One. In a break: left / right choose a card, `big` takes it, `alt` rerolls.
export const KEYS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', big: 'Space', alt: 'KeyQ' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', big: 'Enter', alt: 'ShiftRight' },
];

/* ------------------------------------------------------------------ every pose the figure module must have */
// turn: -1 back to us .. 0 side-on .. 1 facing us, so a friend can waddle in any direction. All of them must read at 92 units tall.
export const POSES = ['idle', 'waddle', 'squat', 'push', 'relief', 'hurt', 'down', 'rise', 'cheer', 'eat', 'sit'];

/* ------------------------------------------------------------------ every picture the game asks the art for */
// Things that stand on the floor are anchored at the middle of their bottom edge; things that fly or lie flat, at their middle.
// White things are tinted when drawn. Sizes for cleaners, bosses and props are in the tables above.
export const SPRITES = [
  ...ENEMY_IDS.flatMap((e) => [`e.${e}`, `e.${e}.b`]),      // each cleaner twice: as it goes about, and `.b` in the act (winding up, squirting, soaking, furious)
  ...BOSS_IDS.flatMap((b) => [`b.${b}`, `b.${b}.b`, `b.${b}.c`]),      // each boss three times: going about, attacking, and hurt / raging (below a third of its health)
  ...[...new Set(ROOM_IDS.flatMap((r) => ROOMS[r].props.map((p) => p.s)))],
  'shot.drop',                                     // a flying droplet, 24 long, pointing right, white (tinted with the friend's poo colour)
  'shot.log', 'shot.cube',                         // a log 50 x 26 lying on its side, pale so it tints; the wombat's is a cube 36 x 36
  'shot.corn',                                     // a kernel, 16 across, yellow
  'shot.fly',                                      // a fat fly, 30 across, wings a blur
  'shot.pat',                                      // a cow pat lying on the floor, 56 x 30, pale so it tints, with a wary little face
  'shot.curly',                                    // a curled one, 40 across, pale so it tints (it spins as it flies)
  'shot.blob',                                     // a falling blob, 34 across, white
  'jet',                                           // one puff of a jet of the stuff, 60 across, white, soft-edged (drawn many times along the jet)
  'shot.bubble',                                   // a soap bubble with a glint, 30 across (the spray bottle's)
  'shot.glob',                                     // a glob of bleach, 40 across, blue-white
  'shot.dust',                                     // a dust bunny, 34 across, grey, cross (the vacuum blows them)
  'shot.sock',                                     // a wet sock, 40 x 24 (the washer spits them)
  'zone.bleach',                                   // a puddle of bleach lying on the floor, 220 across, pale blue, see-through at the edge
  'zone.suds',                                     // a patch of foam, 160 across
  'zone.mark',                                     // where something is about to land: a thin ring with a cross, 120 across, white
  'ring',                                          // a thin white ring, 200 across (blasts, slams, the revive circle; tinted and scaled)
  'drop.corn1', 'drop.corn5', 'drop.corn25',       // a kernel 20 across; a cob 34 long; a golden cob 44 long with a glint
  'drop.donut', 'drop.magnet', 'drop.beancan', 'drop.lunchbox',      // each about 44 across
  'mark.ring',                                     // the ring on the floor under a friend, 90 x 44 (an ellipse lying flat), white: tinted with the player's colour
  'mark.arrow',                                    // a fat little arrow, 40 long, white: points at what is off the screen (the other friend, a boss, a lunchbox)
  'shadow',                                        // a soft dark oval for under everything, 160 x 60
  'splat.0', 'splat.1', 'splat.2', 'splat.3',      // smears, white (flying bits that land; the floor itself is painted by the renderer)
  'drop.0', 'drop.1',                              // a small flying droplet, white
  'puff.0', 'puff.1', 'puff.2',                    // gas and dust, white
  'bubble.0', 'bubble.1',                          // soap bubbles a beaten cleaner bursts into, 20 and 34 across
  'spark.0', 'spark.1', 'star',                    // a hit, a bigger hit, a gold star
  'heart', 'sweat', 'stink', 'tear', 'zzz',        // little effects around a friend, about 40 across
];
// The pictures the UI needs, finished and lit, 96 x 96: art.icons[name]
export const ICONS = [...WEAPON_IDS.map((w) => `w.${w}`), ...FOOD_IDS.map((f) => `f.${f}`), 'corn', 'heart', 'reroll', 'skip', 'lunchbox', 'big', 'poo'];
