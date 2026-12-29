// Poop Quest: what exists in the game. Names, shapes and starting numbers every module agrees on (see ../../CONTRACT.md).
// Owned by the main session. Agents: read it, do not edit it; ask in your report. The RULES agent may change BALANCE numbers
// (damage, health, speed, time, cost) in its own js/game/tune.js and must list what it changed.
// THIS IS A FIRST PASS: the owner will change things. Keep everything that reads this table-driven, so a new area, animal,
// recipe or suit is a new entry here and not new code.
//
// Units: 1 unit = 1 px on the 1600 x 900 sheet at zoom 1. x right, y DOWN (further down the screen is nearer to us). The ground is
// seen from above and a little from the front: things stand upright on it and are drawn sorted by y.
// Scale of the world: a poop friend is about 3 feet tall = PLAYER.tall units, so a foot is about 30 units. Real animals are BIG.

export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape (1600 x 900 lying down, 900 x 1035..2000 upright). Read VIEW.w / VIEW.h when needed, never keep a copy

// wall: how tall the far wall (a hedge, a kitchen wall) is drawn above y = 0. edge: how much surround the renderer can show beyond the ground.
export const ARENA = Object.freeze({ wide: { w: 2400, h: 1500 }, wall: 220, edge: 600 });

/* ------------------------------------------------------------------ you */
export const PLAYER = Object.freeze({
  r: 22,                // the circle that collides and gets hurt
  tall: 92,             // how tall a poop friend is drawn, in units (the figure module's 150-unit figure at scale tall / 150)
  hp: 3,                // hearts (UPGRADES.heart adds)
  speed: 235,
  hungry: 0.6,          // speed times this with an empty gut
  swim: 0.7,            // speed times this in water
  safe: 1.0,            // seconds nothing can hurt you after a hit
  knock: 380,           // how hard a hit throws you (units a second, dying away in about 0.3 s)
  pickup: 70,           // things lying about within this fly to you
  jump: { secs: 0.5, high: 70, stompR: 14, bounce: 0.35 },      // a hop: seconds in the air, height; landing within an animal's r + stompR stomps it and you bounce (a second, shorter hop)
  outSecs: 2.2,         // knocked out for this long before you wake up at home
});

// The gut is ONE bar for walking energy and ammo: a number of LOADS, each of a poop type. Eating adds loads; pooping spends one;
// walking burns one every `walk` units (anywhere but the kitchen), the plainest first (POOP_IDS order).
export const GUT = Object.freeze({ walk: 1200, suit: 1 });      // suit: loads it costs to put a suit on or take it off

/* ------------------------------------------------------------------ poop: a weapon and a tool */
// It leaves the BACK: it flies opposite to the way you face. Aim help: if an animal is within `aim.cone` radians of that line and in
// range, it goes for that animal (no animal there: for an empty garden bed). kind 'lob': flies high (z) for `flight` s and lands `range` away (or on the target); everything within
// `blast` of the landing is hit. kind 'fan': `n` straight shots spread over `spread` radians.
// dmg is in HITS (see BEASTS[].hits). splat: radius of the mess left where it lands. color: 0xRRGGBB.
export const AIM = Object.freeze({ cone: 0.6, range: 520 });
export const POOPS = {
  plop:   { name: 'Plop',    kind: 'lob', sprite: 'shot.blob', range: 300, flight: 0.55, blast: 70,  dmg: 1,   r: 16, splat: 46, color: 0x683e22, cd: 0.35,
            text: 'One honest lump. Hits what it lands on. In the garden it grows corn.' },
  pellet: { name: 'Pellets', kind: 'fan', sprite: 'shot.drop', n: 5, spread: 0.5, speed: 700, range: 520, dmg: 0.5, r: 9, splat: 12, color: 0x5c381e, cd: 0.45,
            text: 'Five fast ones in a fan. Good from far away. In the garden: berries.' },
  pie:    { name: 'Cow pie', kind: 'lob', sprite: 'shot.pat',  range: 260, flight: 0.7,  blast: 120, dmg: 2,   r: 26, splat: 110, color: 0x62421e, cd: 0.8,
            pat: { r: 110, secs: 12, slow: 0.4 },      // leaves a sticky patch: animals in it move at `slow` times their speed
            text: 'A big wet one. Leaves a sticky patch that slows animals down. In the garden: pumpkins.' },
};
export const POOP_IDS = Object.keys(POOPS);

/* ------------------------------------------------------------------ the kitchen: the idle half */
// An oven bakes its recipe over and over, in REAL time, also while the page is closed (CONTRACT.md 3.1).
// secs: seconds a bake takes at heat 0 with no cook. needs: ingredients taken from the stock when a bake starts.
// loads: what eating one gives the gut, of poop type `poop`.
export const RECIPES = {
  bun:     { name: 'Bun',      secs: 8,  needs: {},          poop: 'plop',   loads: 1, text: 'Flour and water. Makes plops.' },
  eggroll: { name: 'Egg roll', secs: 20, needs: { egg: 1 },  poop: 'pellet', loads: 2, text: 'Needs an egg. Makes pellets.' },
  pie:     { name: 'Milk pie', secs: 40, needs: { milk: 1 }, poop: 'pie',    loads: 2, text: 'Needs milk. Makes cow pies.' },
  tart:    { name: 'Berry tart',   secs: 60,  needs: { berry: 1 },            poop: 'plop', loads: 3, text: 'Needs a berry from the garden. Three plops in one bite: a good snack for the road.' },
  stew:    { name: 'Pumpkin stew', secs: 300, needs: { pumpkin: 1, milk: 1 }, poop: 'pie',  loads: 5, text: 'Needs a pumpkin and milk. Five cow pies.' },
};
export const RECIPE_IDS = Object.keys(RECIPES);
export const INGREDIENTS = { egg: { name: 'Egg' }, milk: { name: 'Milk' }, berry: { name: 'Berry' }, pumpkin: { name: 'Pumpkin' }, 'tuft.cow': { name: 'Cow hair' }, 'tuft.goose': { name: 'Goose feather' } };      // everything the basket and the stock can hold
export const INGREDIENT_IDS = Object.keys(INGREDIENTS);
export const KITCHEN = Object.freeze({
  tap: 1,               // a tap knocks this many seconds off a bake
  start: { pantry: { bun: 4 }, stock: {} },      // what is in the house when you first get in ("leftovers")
  awayMax: 24 * 3600,   // the most real time one catch-up counts
  awayTell: 60,         // an absence longer than this gets a "while you were away" card
  ovenSpots: [[340, 150], [520, 150], [700, 150], [880, 150]],      // where ovens stand in the kitchen (the first UPGRADES.oven level of them exist)
  cookAt: [250, 400], navAt: [1040, 430],        // where found friends stand in the kitchen
});

/* ------------------------------------------------------------------ the garden: poop grows food (CONTRACT.md 12.2) */
// Beds of soil beside the farmhouse. Land a poop on an empty bed and the crop that poop grows (`from`) is planted; it grows for `secs`
// REAL seconds, also while you are away or the page is closed; walk onto a ripe one and it `gives` n (corn to the purse, the rest to the basket).
// spots: where the beds lie in `area`; the first UPGRADES.garden.n[level] of them exist. r: a poop landing this near a bed's middle plants
// it, and walking this near a ripe one picks it.
export const GARDEN = Object.freeze({ area: 'yard', r: 75,
  spots: [[1010, 430], [1190, 430], [1010, 570], [1190, 570], [1370, 430], [1370, 570], [1550, 430], [1550, 570]] });
// s: its picture while it grows (the stage draws it small at first, full size when ripe); s2: ripe. size: [w, h] of both.
export const CROPS = {
  corn:    { name: 'Corn',     from: 'plop',   secs: 240,  gives: 'corn',    n: 8, s: 'crop.corn',    s2: 'crop.corn.ripe',    size: [90, 170] },
  berry:   { name: 'Berries',  from: 'pellet', secs: 1200, gives: 'berry',   n: 4, s: 'crop.berry',   s2: 'crop.berry.ripe',   size: [120, 100] },
  pumpkin: { name: 'Pumpkins', from: 'pie',    secs: 7200, gives: 'pumpkin', n: 3, s: 'crop.pumpkin', s2: 'crop.pumpkin.ripe', size: [130, 100] },
};
export const CROP_IDS = Object.keys(CROPS);
// Fruit: knocked out of a tree (THINGS.tree.shake). It lies there for `lie` seconds; walk near and you eat it on the spot, if there is room.
export const FRUIT = { apple: { name: 'Apple', poop: 'plop', loads: 1, sprite: 'drop.apple', lie: 45 } };

/* ------------------------------------------------------------------ teachers: worms that tell you one thing (CONTRACT.md 12.4) */
// A worm stands in an area (`['worm', x, y, { tip }]`). Come within TALK.r of it and it says its tip, for as long as you stay.
export const TALK = Object.freeze({ r: 90 });
export const TIPS = {
  bus:    'The bus is wrecked and your friends ran off. Eat first: the farmhouse is up the path.',
  garden: 'Poop on the soil and something grows. Different poop, different plant.',
  tree:   'Run into a tree. Apples fall out. Eat them to fill your gut.',
  aim:    'It comes out the back. Turn your back on a chicken, then poop. They drop corn.',
  nest:   'Eggs are for baking. Carry them home to the kitchen.',
  gut:    'Walking empties your gut, and empty is slow. Pack a snack before a long walk.',
  cow:    'Cows throw pies. Knock one down for hair. Three hairs sew a cow suit at home.',
  jump:   'You can jump on their heads, too.',
  goose:  'Geese bite. Only geese swim: dress as one to reach the island.',
};

// Bought with corn, in the kitchen. cost[i]: corn to go from level i to i + 1 (level starts at 0; there are cost.length levels to buy).
// The other arrays are the value AT each level (one longer than cost).
export const UPGRADES = {
  oven:   { name: 'Another oven',     cost: [15, 60, 200],          n: [1, 2, 3, 4],                 text: 'One more oven baking.' },
  heat:   { name: 'Hotter ovens',     cost: [10, 30, 80, 200, 500], speed: [1, 1.3, 1.7, 2.2, 3, 4], text: 'Everything bakes faster.' },
  pantry: { name: 'Bigger pantry',    cost: [12, 40, 120, 400],     cap: [12, 24, 48, 100, 250],     text: 'Holds more food, so the ovens can run longer without you.' },
  belly:  { name: 'Bigger belly',     cost: [10, 35, 100, 300],     cap: [8, 12, 16, 22, 30],        text: 'Hold more. Walk further, shoot more.' },
  pack:   { name: 'Bigger backpack',  cost: [25, 120],              cap: [2, 3, 4],                  text: 'One more slot for a suit or a snack.' },
  heart:  { name: 'Thicker skin',     cost: [40, 150, 500],         hp: [3, 4, 5, 6],                text: 'One more heart.' },
  garden: { name: 'More garden',      cost: [30, 120],              n: [4, 6, 8],                    text: 'Two more beds to poop on.' },
};
export const UPGRADE_IDS = Object.keys(UPGRADES);

/* ------------------------------------------------------------------ suits */
// Poop friends are aliens who dress as animals to fit in. A suit is sewn at home from `need` tufts of that animal (they drop from a
// dazed one). Wearing it, animals in `calm` leave you alone, until you hit one of them. figure: which figure of the cast you are drawn as.
export const HERO = Object.freeze({ figure: 'kengo', name: 'Kengo' });      // with no suit on
export const SUITS = {
  cow:   { name: 'Cow suit',   figure: 'cow',   tuft: 'tuft.cow',   need: 3, calm: ['cow'],   text: 'Cows leave you alone.' },
  goose: { name: 'Goose suit', figure: 'goose', tuft: 'tuft.goose', need: 3, calm: ['goose'], swim: true, text: 'Geese leave you alone. You can swim.' },
};
export const SUIT_IDS = Object.keys(SUITS);
export const BLOWN = Object.freeze({ secs: 10, r: 320 });      // hit an animal while dressed as one: it and its kind within r are angry for this long

/* ------------------------------------------------------------------ the crew: five lost friends (two in this first pass) */
// They are aliens on a road trip, in a little bus that has crashed into the farm. The bus goes nowhere until all five are back.
// Each hides in a suit among the animals of an area. Touch them to find them. Found, they live at the house and help.
export const CREW = {
  cook:      { name: 'The Cook',      area: 'pasture', at: [2560, 1160], figure: 'cow',   bonus: { bake: 1.5 },  text: 'Ovens bake half as fast again.' },
  navigator: { name: 'The Navigator', area: 'pond',    at: [1400, 1230], figure: 'goose', bonus: { walk: 1.4 },  text: 'Knows the short cuts: your gut lasts 40% longer on the road.' },
  mechanic:  { name: 'The Mechanic',  area: null, text: 'Somewhere past the woods.' },      // not in the game yet: shown as missing
  doctor:    { name: 'The Doctor',    area: null, text: 'Somewhere up the hill.' },
  driver:    { name: 'The Driver',    area: null, text: 'Not on this planet.' },
};
export const CREW_IDS = Object.keys(CREW);

/* ------------------------------------------------------------------ the animals of the world (real ones, not friends in suits) */
// r: the circle that collides. size: [w, h] of the picture (anchor: the middle of its feet). hits: how much dmg dazes it.
// speed: walking; see: how far it notices you; leash: how far from its herd's middle it will go.
// daze: seconds it sits out; then it gets up calm. drops: corn (by value) and the chance of a tuft each time it is dazed.
// ai (CONTRACT.md 3.4): 'shy' runs from you, harmless. 'lob' turns its back and lobs a pie at where you stand.
// 'chase' runs you down, bites, and squirts.
export const BEASTS = {
  chicken: { name: 'Chicken', ai: 'shy',   r: 24, size: [84, 80],   hits: 1, speed: 150, see: 150, leash: 420, daze: 12, corn: 2, tuft: null, tuftChance: 0, swims: false },
  cow:     { name: 'Cow',     ai: 'lob',   r: 78, size: [300, 210], hits: 4, speed: 55,  see: 460, leash: 800, daze: 20, corn: 6, tuft: 'tuft.cow', tuftChance: 0.7, swims: false,
             lob: { sprite: 'shot.pat', every: 3.6, wind: 0.9, flight: 1.0, blast: 95, dmg: 1, color: 0x62421e, splat: 90, pat: { r: 95, secs: 6, slow: 0.5 } } },      // its pie also leaves a patch that slows YOU
  goose:   { name: 'Goose',   ai: 'chase', r: 34, size: [120, 130], hits: 2, speed: 200, see: 400, leash: 750, daze: 16, corn: 4, tuft: 'tuft.goose', tuftChance: 0.7, swims: true,
             bite: { dmg: 1, every: 1.2 }, squirt: { sprite: 'shot.drop', every: 3.2, wind: 0.5, speed: 430, range: 520, r: 12, dmg: 1, color: 0x688434, splat: 22 } },
};
export const BEAST_IDS = Object.keys(BEASTS);

/* ------------------------------------------------------------------ things that stand about */
// s: its picture (s2: when it is ready / ripe, s1: while growing). size: [w, h] of the picture. Blocking: `r` a circle, or
// `box: [w, d]` a footprint (x - w/2 .. x + w/2, y - d .. y); neither: you walk through it.
// gives: walk into it when ready and it goes in the basket (an ingredient) or the purse ('corn', n). regrow: REAL seconds until ready again.
// shake: a tree: run into it (or land a poop on it) while it is ready and `n` of that FRUIT drop out; it has fruit again after `regrow` real seconds.
export const THINGS = {
  house:    { s: 'prop.house',    size: [640, 520], box: [600, 230] },
  bus:      { s: 'prop.bus',      size: [460, 300], box: [400, 120], prompt: 'bus' },      // the crashed bus: `use` beside it shows the crew
  henhouse: { s: 'prop.henhouse', size: [260, 230], box: [240, 110] },
  shed:     { s: 'prop.shed',     size: [440, 320], box: [420, 150] },
  tree:     { s: 'prop.tree',     s2: 'prop.tree.fruit', size: [240, 340], r: 34, shake: { fruit: 'apple', n: 3, regrow: 150 } },      // s: no fruit on it; s2: apples
  bush:     { s: 'prop.bush',     size: [140, 110], r: 46 },
  hay:      { s: 'prop.hay',      size: [160, 130], r: 60 },
  rock:     { s: 'prop.rock',     size: [130, 95],  r: 50 },
  reeds:    { s: 'prop.reeds',    size: [110, 140] },
  fence:    { s: 'prop.fence',    size: [220, 100], box: [220, 24] },      // one panel of a fence running left to right
  sign:     { s: 'prop.sign',     size: [80, 120],  r: 14 },                // a signpost; carries `text`
  nest:     { s: 'prop.nest',     s2: 'prop.nest.egg',  size: [90, 56],  gives: 'egg',  regrow: 90 },
  pail:     { s: 'prop.pail',     s2: 'prop.pail.milk', size: [64, 76],  gives: 'milk', regrow: 120, r: 20 },
  cob:      { s: 'prop.cobs',     s2: 'prop.cobs.ripe', size: [70, 50],  gives: 'corn', n: 3, regrow: 240 },      // a few cobs lying in the grass
  bed:      { s: 'prop.bed',      size: [160, 100], flat: true },           // a garden bed lying flat (placed from GARDEN.spots, not from an area's things); its crop stands on it
  worm:     { s: 'prop.worm',     size: [60, 76] },                         // a teacher: you walk through it; carries `tip`
  // in the kitchen (the ovens are placed from KITCHEN.ovenSpots; their picture is prop.oven, or prop.oven.hot while baking)
  oven:     { s: 'prop.oven',     s2: 'prop.oven.hot', size: [160, 180], box: [150, 70] },
  fridge:   { s: 'prop.fridge',   size: [130, 240], box: [120, 70] },
  pantry:   { s: 'prop.pantry',   size: [230, 240], box: [220, 60] },
  table:    { s: 'prop.table',    size: [240, 130], r: 84 },
  sewing:   { s: 'prop.sewing',   size: [100, 80],  r: 36 },
  mat:      { s: 'mat',           size: [200, 70], flat: true },            // a doormat lying flat: marks the way out
};
export const THING_IDS = Object.keys(THINGS);

/* ------------------------------------------------------------------ the world: areas joined by exits */
// Everything is open from the start. `wants` is only advice, shown on the sign as you go in.
// w, h: the ground. floor: which ground art.floor() bakes. tune: the music.
// exits: walk into the rectangle (x, y, w, h) and you are in `to` at `at`.
// things: [kind, x, y, extra]. herds: animals placed around (x, y) within r. water / islands: ellipses [x, y, rx, ry]; water can only be
// entered in a suit that swims (islands are dry land inside water).
const row = (kind, x0, y, n, step, extra) => Array.from({ length: n }, (_, i) => [kind, x0 + i * step, y, extra]);
export const AREAS = {
  // 1260 wide: exactly what the camera shows beside the kitchen panel lying down (zoom 0.76), so the room never scrolls sideways
  kitchen: { name: 'The Kitchen', indoors: true, w: 1260, h: 1000, floor: 'kitchen', start: [630, 820], wants: null,
    exits: [{ x: 530, y: 950, w: 200, h: 50, to: 'yard', at: [560, 640], name: 'Outside' }],
    things: [['fridge', 130, 190], ['pantry', 1100, 180], ['table', 630, 580], ['sewing', 1100, 720], ['mat', 630, 965]],
    herds: [], water: [], islands: [] },
  // Smaller than it was and in pieces: the house and the garden at the top left, the hens top right, an orchard in the middle, the bus bottom left.
  // patches: pieces of other ground, [a PATCHES id, x, y, rx, ry] (an ellipse): trodden paths and lawns. The renderer colours the ground there.
  yard: { name: 'The Farmyard', w: 2200, h: 1500, floor: 'yard', start: [700, 1250], wants: null,
    exits: [{ x: 480, y: 522, w: 160, h: 60, to: 'kitchen', at: [630, 860], name: 'The Kitchen' },
            { x: 2150, y: 850, w: 50, h: 300, to: 'pasture', at: [130, 1000], name: 'The Pasture' },
            { x: 900, y: 1450, w: 400, h: 50, to: 'pond', at: [1400, 130], name: 'The Pond' }],
    things: [['house', 560, 520], ['bus', 420, 1190], ['henhouse', 1880, 430],
      ['nest', 1700, 600], ['nest', 1880, 690], ['nest', 2050, 600], ['nest', 1990, 830],
      ['tree', 1350, 960], ['tree', 1570, 1070], ['tree', 1330, 1200], ['tree', 120, 400], ['tree', 2090, 1390],
      ['hay', 1760, 1290], ['hay', 1890, 1360], ['bush', 260, 820], ['bush', 1560, 1400], ['rock', 880, 1400], ['cob', 200, 1040], ['cob', 1900, 1130],
      ...row('fence', 1060, 330, 3, 220),
      ['sign', 2060, 810, { text: 'The Pasture' }], ['sign', 850, 1400, { text: 'The Pond' }], ...row('fence', 2090, 760, 1, 0), ...row('fence', 2090, 1240, 1, 0),
      ['worm', 800, 1120, { tip: 'bus' }], ['worm', 900, 640, { tip: 'garden' }], ['worm', 1180, 1040, { tip: 'tree' }], ['worm', 1560, 760, { tip: 'aim' }],
      ['worm', 2080, 720, { tip: 'nest' }], ['worm', 1860, 1010, { tip: 'gut' }]],
    patches: [['patch.dirt', 660, 1060, 120, 230], ['patch.dirt', 580, 740, 120, 190], ['patch.dirt', 900, 760, 300, 90], ['patch.dirt', 1450, 790, 320, 85],
      ['patch.dirt', 1960, 960, 250, 95], ['patch.dirt', 1090, 1010, 100, 230], ['patch.dirt', 1100, 1340, 120, 150],
      ['patch.grass', 1440, 1090, 330, 230], ['patch.grass', 1880, 700, 330, 220], ['patch.grass', 240, 900, 220, 300], ['patch.grass', 1950, 1330, 240, 150], ['patch.dirt', 1280, 500, 420, 170]],
    herds: [{ kind: 'chicken', n: 6, x: 1860, y: 790, r: 300 }], water: [], islands: [] },
  pasture: { name: 'The Pasture', w: 3200, h: 2000, floor: 'pasture', start: [130, 1000], wants: 'A cow suit, or a full belly',
    exits: [{ x: 0, y: 850, w: 50, h: 300, to: 'yard', at: [2070, 1000], name: 'The Farmyard' }],
    things: [['shed', 2700, 430], ['pail', 2440, 640], ['pail', 2900, 720], ['pail', 2300, 1560], ['pail', 1250, 520],
      ['tree', 600, 380], ['tree', 1500, 300], ['tree', 900, 1700], ['tree', 3000, 1750], ['hay', 1900, 520], ['hay', 2040, 600], ['bush', 400, 1500], ['bush', 1700, 1800], ['rock', 1100, 1250],
      ['worm', 330, 1010, { tip: 'cow' }], ['worm', 620, 760, { tip: 'jump' }], ['cob', 1000, 700], ['cob', 1800, 1500], ['cob', 2900, 1300], ['cob', 2100, 300],
      ['sign', 150, 820, { text: 'The Farmyard' }]],
    herds: [{ kind: 'cow', n: 2, x: 1350, y: 900, r: 300 }, { kind: 'cow', n: 5, x: 2450, y: 1150, r: 520 }], water: [], islands: [] },
  pond: { name: 'The Pond', w: 2800, h: 2200, floor: 'pond', start: [1400, 130], wants: 'A goose suit to swim',
    exits: [{ x: 1200, y: 0, w: 400, h: 50, to: 'yard', at: [1100, 1370], name: 'The Farmyard' }],
    things: [['tree', 300, 420], ['tree', 2500, 500], ['tree', 250, 1900], ['tree', 2550, 1950], ['rock', 520, 1500], ['rock', 2300, 900], ['bush', 800, 380], ['bush', 2100, 2050],
      ['reeds', 520, 1000], ['reeds', 640, 1640], ['reeds', 2260, 1560], ['reeds', 2330, 1100], ['reeds', 1000, 700], ['reeds', 1800, 1840],
      ['cob', 400, 800], ['cob', 2450, 1500], ['cob', 1400, 2050], ['worm', 1560, 300, { tip: 'goose' }], ['nest', 1330, 1300], ['nest', 1480, 1180],
      ['sign', 1150, 150, { text: 'The Farmyard' }]],
    herds: [{ kind: 'goose', n: 3, x: 700, y: 620, r: 320 }, { kind: 'goose', n: 3, x: 2100, y: 1900, r: 300 }, { kind: 'goose', n: 2, x: 1400, y: 1900, r: 200 }],
    water: [[1400, 1250, 950, 600]], islands: [[1400, 1250, 270, 170]] },
};
export const AREA_IDS = Object.keys(AREAS);
// What a patch of ground looks like: the renderer shows the area's own ground there in another colour (tint: times its brightness, linear
// r g b; strength 0..1), with a ragged edge. They are part of the ground: the mess goes over them. 16 an area at most.
export const PATCHES = { 'patch.dirt': { tint: [1.02, 0.76, 0.52], strength: 0.8 }, 'patch.grass': { tint: [0.66, 1.12, 0.42], strength: 0.85 } };
export const HOME = 'kitchen', FIRST = 'yard';      // where you wake up after being knocked out; where a new game starts (by the crashed bus, starving)

/* ------------------------------------------------------------------ keys (KeyboardEvent.code) */
export const KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  poop: ['Space', 'KeyJ'], jump: ['ShiftLeft', 'ShiftRight', 'KeyK'], use: ['KeyE', 'Enter'], next: ['KeyQ', 'Tab'],
  pack: ['Digit1', 'Digit2', 'Digit3', 'Digit4'], pause: ['Escape', 'KeyP'], dev: ['Backquote'],
};

/* ------------------------------------------------------------------ the cast (the figure module's people; work in progress: add, do not redesign) */
// size: their height against the standard. In this game every poop friend is the SAME height whatever the suit ("won't grow or shrink
// based on animal outfits"): the stage draws them all PLAYER.tall units tall. poo.color: what they leave.
export const ANIMALS = {
  kengo:    { name: 'Kengo',     animal: 'Poop friend', size: 1, poo: { color: [107, 69, 39] } },
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   size: 1, poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   size: 1, poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  size: 1, poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    size: 1, poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      size: 1, poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    size: 1, poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Pigeon',   size: 1, poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', size: 1, poo: { color: [100, 78, 40] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];
// every pose the figure module must have. `swim`: up to the chest in water, paddling (the stage also sets `clip`). `jump`: a hop, knees up.
export const POSES = ['idle', 'waddle', 'squat', 'push', 'relief', 'hurt', 'down', 'rise', 'cheer', 'eat', 'sit', 'jump', 'swim'];

/* ------------------------------------------------------------------ every picture the game asks the art for */
// Things that stand are anchored at the middle of their feet; things that fly or lie flat, at their middle. White things are tinted
// when drawn. Animals face RIGHT (the renderer mirrors them) and are seen like everything else, from above and a little in front.
// Each animal three times: going about; `.b` in the act (the cow has turned her rear to us with her tail up; the goose has her neck
// out, honking; the chicken flaps in a panic); `.z` dazed (sitting down, eyes spinning, covered in it).
export const SPRITES = [
  ...BEAST_IDS.flatMap((b) => [`a.${b}`, `a.${b}.b`, `a.${b}.z`]),
  ...[...new Set(THING_IDS.flatMap((t) => [THINGS[t].s, THINGS[t].s1, THINGS[t].s2].filter(Boolean)))],
  ...CROP_IDS.flatMap((c) => [CROPS[c].s, CROPS[c].s2]),      // a crop growing (leaves, no fruit) and ripe; anchored at the middle of its feet
  'drop.apple',                                    // an apple, 34 across
  'water',                                         // a piece of pond lying flat, 400 x 240, an ellipse, clay blue with a few ripples; stretched to fit (kx, ky)
  'island',                                        // dry land in the pond, 400 x 240, an ellipse, grass with a muddy rim
  'zone.pat',                                      // a cow pie lying where it landed, 220 across, pale so it tints, glistening
  'zone.mark',                                     // where something is about to land: a thin ring with a cross, 120 across, white
  'ring',                                          // a thin white ring, 200 across
  'shot.blob',                                     // a flying lump, 34 across, white (tinted)
  'shot.drop',                                     // a flying droplet, 24 long, pointing right, white (tinted)
  'shot.pat',                                      // a pie in flight, 56 x 30, pale so it tints
  'drop.corn1', 'drop.corn5',                      // a kernel 20 across; a cob 34 long
  'drop.egg', 'drop.milk',                         // an egg 30 tall; a little bottle of milk 40 tall
  'drop.tuft.cow', 'drop.tuft.goose',              // a tuft of black and white hair, 36 across; a white feather, 44 long
  'mark.arrow',                                    // a fat little arrow, 40 long, white: points the way out of an area
  'shadow',                                        // a soft dark oval for under everything, 160 x 60
  'splat.0', 'splat.1', 'splat.2', 'splat.3',      // smears, white (flying bits; the ground itself is painted by the renderer)
  'drop.0', 'drop.1',                              // a small flying droplet, white
  'puff.0', 'puff.1', 'puff.2',                    // gas, dust, steam from the bus, steam from an oven: white
  'spark.0', 'spark.1', 'star',                    // a hit, a bigger hit, a gold star
  'heart', 'sweat', 'stink', 'tear', 'zzz', 'feather',      // little effects, about 40 across
];
// How big a standing picture is, for the renderer and the art: name -> [w, h]
export const SIZES = Object.fromEntries([
  ...BEAST_IDS.flatMap((b) => [`a.${b}`, `a.${b}.b`, `a.${b}.z`].map((n) => [n, BEASTS[b].size])),
  ...THING_IDS.filter((t) => !THINGS[t].flat).flatMap((t) => [THINGS[t].s, THINGS[t].s1, THINGS[t].s2].filter(Boolean).map((n) => [n, THINGS[t].size])),
  ...CROP_IDS.flatMap((c) => [[CROPS[c].s, CROPS[c].size], [CROPS[c].s2, CROPS[c].size]]),
]);
// The pictures the UI needs, finished and lit, 96 x 96: art.icons[name]
export const ICONS = [...RECIPE_IDS.map((r) => `f.${r}`), ...POOP_IDS.map((p) => `p.${p}`), ...INGREDIENT_IDS, 'apple',
  'corn', 'heart', 'heart.empty', 'poo', 'oven', 'pantry', 'belly', 'pack', 'clock', 'bus', ...UPGRADE_IDS.map((u) => `u.${u}`)];
