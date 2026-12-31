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
export const GUT = Object.freeze({ walk: 1200, suit: 1, travel: 2 });      // suit: loads it costs to put a suit on or take it off. travel: loads to go from one outhouse to another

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
  // round three (CONTRACT.md 13): two that are tools. cloud: hangs there for `secs`; every animal within r backs out of it and does nothing else. breaks: what lands near a THINGS[].breaks breaks it
  gas:    { name: 'Gas',     kind: 'lob', sprite: 'shot.blob', range: 210, flight: 0.45, blast: 0,   dmg: 0,   r: 13, splat: 0,  color: 0x8ea63c, cd: 0.8, cloud: { r: 150, secs: 7 },
            text: 'A cloud that hangs about. No animal will stand in it. In the garden: beans.' },
  brick:  { name: 'Bricks',  kind: 'lob', sprite: 'shot.cube', range: 230, flight: 0.85, blast: 60,  dmg: 4,   r: 20, splat: 30, color: 0x4a3426, cd: 1.3, breaks: true,
            text: 'Slow, heavy, hard. Breaks log piles and rockfalls, and most animals.' },
  // round four (CONTRACT.md 14). light: it lies there shining for `secs`: it lights the dark within r, and beasts with `shuns: 'light'` keep out of it. late: the HUD does not show it before you have had some
  glow:   { name: 'Glow',    kind: 'lob', sprite: 'shot.blob', range: 300, flight: 0.6,  blast: 70,  dmg: 1,   r: 16, splat: 46, color: 0x9ce85a, cd: 0.5, light: { r: 190, secs: 240 }, late: true,
            text: 'It shines for a long time. Raptors keep out of its light. In the garden: nothing.' },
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
  chili:   { name: 'Bean chili',   secs: 90,  needs: { bean: 2 },             poop: 'gas',   loads: 3, text: 'Needs two beans, from the woods or the garden. Makes gas.' },
  toastie: { name: 'Cheese toastie', secs: 150, needs: { cheese: 1 },         poop: 'brick', loads: 2, text: 'Needs cheese. Somebody leaves it lying on tree stumps. Makes bricks.' },
  // at: 'cauldron': only the witch's pot on the Moon makes these, no oven does
  fondue:  { name: 'Moon fondue', secs: 60, needs: { mooncheese: 1, starfruit: 1 }, poop: 'glow', loads: 4, at: 'cauldron', text: 'Needs moon cheese and star fruit. What it turns into shines.' },
  jelly:   { name: 'Star jelly',  secs: 30, needs: { starfruit: 1 },                poop: 'plop', loads: 4, at: 'cauldron', text: 'Needs star fruit. Four plops in a wobble.' },
};
export const RECIPE_IDS = Object.keys(RECIPES);
export const OVEN_IDS = RECIPE_IDS.filter((id) => !RECIPES[id].at), POT_IDS = RECIPE_IDS.filter((id) => RECIPES[id].at === 'cauldron');      // what an oven can bake; what the cauldron can
export const INGREDIENTS = { egg: { name: 'Egg' }, milk: { name: 'Milk' }, berry: { name: 'Berry' }, pumpkin: { name: 'Pumpkin' }, bean: { name: 'Bean' }, cheese: { name: 'Cheese' }, mooncheese: { name: 'Moon cheese' }, starfruit: { name: 'Star fruit' }, 'tuft.cow': { name: 'Cow hair' }, 'tuft.goose': { name: 'Goose feather' }, 'tuft.wombat': { name: 'Wombat hair' }, 'tuft.rabbit': { name: 'Rabbit fluff' }, 'tuft.raptor': { name: 'Raptor fuzz' } };      // everything the basket and the stock can hold
export const INGREDIENT_IDS = Object.keys(INGREDIENTS);
export const KITCHEN = Object.freeze({
  tap: 1,               // a tap knocks this many seconds off a bake
  start: { pantry: { bun: 4 }, stock: {} },      // what is in the house when you first get in ("leftovers")
  awayMax: 24 * 3600,   // the most real time one catch-up counts
  potCap: 6,            // how many finished things the witch's cauldron holds
  awayTell: 60,         // an absence longer than this gets a "while you were away" card
  ovenSpots: [[340, 150], [520, 150], [700, 150], [880, 150]],      // where ovens stand in the kitchen (the first UPGRADES.oven level of them exist)
  cookAt: [250, 400], navAt: [1040, 430], mechAt: [250, 720], docAt: [900, 780], driveAt: [460, 540],        // where found friends stand in the kitchen
});

/* ------------------------------------------------------------------ the bus flies (CONTRACT.md 14.1) */
// tank: loads of gas it takes to fill (with the Mechanic found). near: gas of yours landing this near the bus goes into it. up, home: seconds the lift-off and the drive home last.
// It is spent as you lift off for the Moon; the way back is always free. at: where you stand after landing at home.
export const BUS = Object.freeze({ tank: 4, near: 110, up: 2, home: 8, at: [700, 1260] });
export const SWAP = Object.freeze({ need: 4 });      // the Seamstress on the Moon: any suit for this many tufts of any kind, from your basket and from the house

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
  bean:    { name: 'Beans',    from: 'gas',    secs: 900,  gives: 'bean',    n: 4, s: 'crop.bean',    s2: 'crop.bean.ripe',    size: [90, 150] },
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
  outhouse: 'Use an outhouse once and you can come back to it from any other.',
  shortcut: 'The short way up the hill. A brick would open it. The long way is through the woods.',
  wombat: 'Wombats run in a straight line. Stand in front of something hard, then step aside.',
  squirrel: 'Squirrels sit in the oaks and throw. Bump the trunk and down they come.',
  beans:  'Beans make gas. Nobody stands in gas.',
  logs:   'Cheese makes bricks. Bricks break logs. So does a wombat. Or walk round, to the south.',
  goat:   'Goats roll it down the hill at you. Jump over it. Do not stand close.',
  rabbit: 'Rabbits do everything together. Dressed as one you run faster.',
  rocks:  'Bricks break rocks. Without one, walk along to where the ledge ends.',
  moon:   'Nothing weighs much here. Jump over the holes.',
  potwitch: 'Moon cheese and star fruit go in my pot. That is fondue. What it turns into shines.',
  seamstress: 'Any suit for four tufts. Any tufts. I fetch them from your house. Do not ask how.',
  healer: 'Hold still. There. Once a visit, no more.',
  bronto: 'The big one drops them from high up. Watch for the ring. Dressed as a dinosaur, you can ride its tail over the rocks.',
  dark:   'Dark from here on, and full of holes. Glow poop shows them. Raptors hate it.',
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
  boots:  { name: 'Good boots',       cost: [80, 250, 600],         speed: [1, 1.08, 1.16, 1.25],    text: 'Walk faster.' },
  sauce:  { name: 'Hot sauce',        cost: [100, 300, 800],        dmg: [1, 1.25, 1.5, 2],          text: 'Everything you poop hits harder.' },
};
export const UPGRADE_IDS = Object.keys(UPGRADES);

/* ------------------------------------------------------------------ suits */
// Poop friends are aliens who dress as animals to fit in. A suit is sewn at home from `need` tufts of that animal (they drop from a
// dazed one). Wearing it, animals in `calm` leave you alone, until you hit one of them. figure: which figure of the cast you are drawn as.
export const HERO = Object.freeze({ figure: 'kengo', name: 'Kengo' });      // with no suit on
export const SUITS = {
  cow:   { name: 'Cow suit',   figure: 'cow',   tuft: 'tuft.cow',   need: 3, calm: ['cow'],   text: 'Cows leave you alone.' },
  goose: { name: 'Goose suit', figure: 'goose', tuft: 'tuft.goose', need: 3, calm: ['goose'], swim: true, text: 'Geese leave you alone. You can swim.' },
  wombat: { name: 'Wombat suit', figure: 'wombat', tuft: 'tuft.wombat', need: 3, calm: ['wombat'], text: 'Wombats leave you alone.' },
  rabbit: { name: 'Rabbit suit', figure: 'rabbit', tuft: 'tuft.rabbit', need: 3, calm: ['rabbit'], speed: 1.2, text: 'Rabbits leave you alone. You run faster.' },
  dino:  { name: 'Dino suit',  figure: 'dino',  tuft: 'tuft.raptor', need: 3, calm: ['raptor'], rides: 'bronto', text: 'Raptors leave you alone. The big one gives you a lift.' },      // rides: beside one of these, `use` has it throw you to its area's `over`
};
export const SUIT_IDS = Object.keys(SUITS);
export const BLOWN = Object.freeze({ secs: 10, r: 320 });      // hit an animal while dressed as one: it and its kind within r are angry for this long

/* ------------------------------------------------------------------ the crew: five lost friends */
// They are aliens on a road trip, in a little bus that has come to rest on the farm. The bus goes nowhere until all five are back.
// Each hides in a suit among the animals of an area. Touch them to find them. Found, they live at the house and help.
export const CREW = {
  cook:      { name: 'The Cook',      area: 'pasture', at: [2560, 1160], figure: 'cow',   bonus: { bake: 1.5 },  text: 'Ovens bake half as fast again.', hint: 'Among the cows, at the far end of the pasture.' },
  navigator: { name: 'The Navigator', area: 'pond',    at: [1400, 1230], figure: 'goose', bonus: { walk: 1.4 },  text: 'Knows the short cuts: your gut lasts 40% longer on the road.', hint: 'On the island in the pond. Only geese swim there.' },
  mechanic:  { name: 'The Mechanic',  area: 'woods',   at: [2560, 420],  figure: 'wombat', bonus: { tap: 3 },     text: 'Oiled the ovens: a tap knocks off three seconds.', hint: 'In the woods, past the pasture. Behind the thicket.' },
  // heal: seconds for a heart to come back on the road; and coming home fills them all
  doctor:    { name: 'The Doctor',    area: 'hill',    at: [1300, 330],  figure: 'rabbit', heal: 45,              text: 'Patches you up at home, and a heart comes back every 45 seconds on the road.', hint: 'At the top of the hill, among the rabbits.' },
  // free: the bus needs no gas any more
  driver:    { name: 'The Driver',    area: 'moon',    at: [3010, 1240], figure: 'dino', free: true,            text: 'Drives on fumes: the bus needs no gas any more.', hint: 'On the Moon, at the far end of the dark, among the raptors.' },
};
export const CREW_IDS = Object.keys(CREW);

/* ------------------------------------------------------------------ what to do next (CONTRACT.md 14.3) */
// In order. The first that is not `done(game)` is the next thing: the bus card and the pause card say its `text` (a string, or a function of the game). One line, plain words, from the first minute to the end.
const got = (g, id) => !!g.crew[id], onMoon = (g) => g.area === 'moon', seek = (id) => ({ id, done: (g) => got(g, id), text: `Find ${CREW[id].name.replace('The', 'the')}. ${CREW[id].hint}` });
export const GOALS = [
  { id: 'eat',  done: (g) => g.stats.eaten > 0, text: 'Eat something. The farmhouse kitchen is up the path.' },
  { id: 'bake', done: (g) => g.stats.baked > 0, text: 'Bake something. The ovens in the kitchen start by themselves.' },
  seek('cook'), seek('navigator'), seek('mechanic'), seek('doctor'),
  { id: 'tank', done: (g) => got(g, 'driver') || onMoon(g) || g.tank >= BUS.tank, text: (g) => `Fill the tank of the bus with gas: ${g.tank} of ${BUS.tank}. Bean chili makes gas.${g.outhouses.moon ? ' Or take the outhouse to the Moon.' : ''}` },
  { id: 'fly',  done: (g) => got(g, 'driver') || onMoon(g), text: 'The tank is full. Fly to the Moon: the last one is up there.' },
  { id: 'glow', done: (g) => got(g, 'driver') || g.player.gut.glow > 0 || g.stats['ate.fondue'] > 0, text: 'Cook fondue in the witch\'s pot, from moon cheese and star fruit, and eat it. The far side is dark.' },
  { id: 'driver', done: (g) => got(g, 'driver'), text: 'Find the Driver, at the far end of the dark. Glow poop shows the holes.' },
  { id: 'home', done: (g) => g.done, text: (g) => (onMoon(g) ? 'Everybody is found. Fly home in the bus.' : 'Everybody is back. Go to the bus and drive home.') },
  { id: 'free', done: () => false, text: 'You could go home any time. The trip can wait.' },
];
export const nextGoal = (g) => { const q = GOALS.find((o) => !o.done(g)); return { id: q.id, text: typeof q.text === 'function' ? q.text(g) : q.text }; };

/* ------------------------------------------------------------------ the animals of the world (real ones, not friends in suits) */
// r: the circle that collides. size: [w, h] of the picture (anchor: the middle of its feet). hits: how much dmg dazes it.
// speed: walking; see: how far it notices you; leash: how far from its herd's middle it will go.
// daze: seconds it sits out; then it gets up calm. drops: corn (by value) and the chance of a tuft each time it is dazed.
// ai (CONTRACT.md 3.4): 'shy' runs from you, harmless. 'lob' turns its back and lobs a pie at where you stand.
// 'chase' runs you down, bites, and squirts.
// Round three: 'charge' runs at you in a straight line and cannot turn: into a tree or a rock and it is dazed (a log pile breaks); past you, its rear faces you and it shoots.
// 'perch' sits up in its tree (`up`: how high) and throws; a bump on the trunk brings it down. 'roll' turns its back and lets go things that roll a long way (jump over them), and butts
// who comes close, hard. 'flock' does everything together: runs through where you are, dropping sticky bits, turns round, and all let go at once.
// squirt.n, spread: that many at once in a fan. squirt.over: it rolls over rocks and ledges.
export const BEASTS = {
  chicken: { name: 'Chicken', ai: 'shy',   r: 24, size: [84, 80],   hits: 1, speed: 150, see: 150, leash: 420, daze: 12, corn: 2, tuft: null, tuftChance: 0, swims: false },
  cow:     { name: 'Cow',     ai: 'lob',   r: 78, size: [300, 210], hits: 4, speed: 55,  see: 460, leash: 800, daze: 20, corn: 6, tuft: 'tuft.cow', tuftChance: 0.7, swims: false,
             lob: { sprite: 'shot.pat', every: 3.6, wind: 0.9, flight: 1.0, blast: 95, dmg: 1, color: 0x62421e, splat: 90, pat: { r: 95, secs: 6, slow: 0.5 } } },      // its pie also leaves a patch that slows YOU
  goose:   { name: 'Goose',   ai: 'chase', r: 34, size: [120, 130], hits: 2, speed: 200, see: 400, leash: 750, daze: 16, corn: 4, tuft: 'tuft.goose', tuftChance: 0.7, swims: true,
             bite: { dmg: 1, every: 1.2 }, squirt: { sprite: 'shot.drop', every: 3.2, wind: 0.5, speed: 430, range: 520, r: 12, dmg: 1, color: 0x688434, splat: 22 } },
  wombat:  { name: 'Wombat',  ai: 'charge', r: 42, size: [170, 120], hits: 3, speed: 70, see: 430, leash: 700, daze: 14, corn: 7, tuft: 'tuft.wombat', tuftChance: 0.7, swims: false,
             charge: { wind: 0.8, speed: 500, secs: 1.35, dmg: 1, knock: 620, every: 1.6 }, squirt: { sprite: 'shot.cube', n: 3, spread: 0.6, every: 0, wind: 0, speed: 380, range: 460, r: 13, dmg: 1, color: 0x4a3426, splat: 16 } },
  squirrel: { name: 'Squirrel', ai: 'perch', r: 30, size: [80, 84],  hits: 0.5, speed: 90, see: 480, leash: 200, daze: 12, corn: 3, tuft: null, tuftChance: 0, swims: false, up: 175,
             lob: { sprite: 'shot.drop', every: 2.4, wind: 0.45, flight: 0.75, blast: 55, dmg: 1, color: 0x5c381e, splat: 20 } },
  goat:    { name: 'Goat',    ai: 'roll',  r: 40, size: [150, 150], hits: 3, speed: 90,  see: 620, leash: 500, daze: 16, corn: 7, tuft: null, tuftChance: 0, swims: false,
             bite: { dmg: 1, every: 1.4, knock: 1100 }, squirt: { sprite: 'shot.blob', n: 3, spread: 0.55, every: 3, wind: 0.75, speed: 300, range: 950, r: 17, dmg: 1, color: 0x3c2a1c, splat: 26, over: true } },
  rabbit:  { name: 'Rabbit',  ai: 'flock', r: 20, size: [78, 86],   hits: 1, speed: 290, see: 380, leash: 650, daze: 10, corn: 2, tuft: 'tuft.rabbit', tuftChance: 0.35, swims: false,
             trail: { r: 34, secs: 4, slow: 0.55, color: 0x4a3018 }, squirt: { sprite: 'shot.drop', every: 2.6, wind: 0.5, speed: 340, range: 420, r: 10, dmg: 1, color: 0x4a3018, splat: 14 } },
  // round four, on the Moon. raptor: a flock of three that also `bite`s as it runs through you, and kicks dust back. bronto ('drop'): walks about, does not care, and lets one fall from high up. tough: nothing dazes it
  raptor:  { name: 'Raptor',  ai: 'flock', r: 26, size: [130, 110], hits: 2, speed: 270, see: 400, leash: 520, daze: 14, corn: 5, tuft: 'tuft.raptor', tuftChance: 0.6, swims: false, shuns: 'light',
             bite: { dmg: 1, every: 1.5 }, trail: { r: 30, secs: 3, slow: 0.6, color: 0x9a96a4 }, squirt: { sprite: 'shot.blob', every: 3, wind: 0.6, speed: 300, range: 380, r: 13, dmg: 1, color: 0x9a96a4, splat: 20 } },
  bronto:  { name: 'Bronto',  ai: 'drop',  r: 110, size: [400, 340], hits: 99, speed: 40, see: 420, leash: 300, daze: 1, corn: 0, tuft: null, tuftChance: 0, swims: false, tough: true,
             lob: { sprite: 'shot.pat', every: 5, wind: 1.0, flight: 1.3, high: 260, blast: 105, dmg: 1, color: 0x5c4a34, splat: 120 } },
};
export const BEAST_IDS = Object.keys(BEASTS);

/* ------------------------------------------------------------------ things that stand about */
// s: its picture (s2: when it is ready / ripe, s1: while growing). size: [w, h] of the picture. Blocking: `r` a circle, or
// `box: [w, d]` a footprint (x - w/2 .. x + w/2, y - d .. y); neither: you walk through it.
// gives: walk into it when ready and it goes in the basket (an ingredient) or the purse ('corn', n). regrow: REAL seconds until ready again.
// shake: a tree: run into it (or land a poop on it) while it is ready and `n` of that FRUIT drop out; it has fruit again after `regrow` real seconds.
export const THINGS = {
  house:    { s: 'prop.house',    size: [640, 520], box: [600, 230] },
  bus:      { s: 'prop.bus',      size: [460, 300], box: [400, 120], prompt: 'bus' },      // the bus: `use` beside it shows the crew, the tank and where it can go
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
  // round three: plain placeholders. breaks: gone for good once a brick (`by: 'charge'`: or a charging wombat) hits it
  outhouse: { s: 'prop.outhouse', size: [130, 210], box: [110, 70], prompt: 'outhouse' },
  pine:     { s: 'prop.pine',     size: [180, 330], r: 34 },
  oak:      { s: 'prop.oak',      size: [260, 330], r: 36 },                // a squirrel sits in it (a herd of one, at the same place)
  logs:     { s: 'prop.logs',     size: [240, 120], box: [220, 90], breaks: true, by: 'charge' },
  rockfall: { s: 'prop.rockfall', size: [420, 150], box: [400, 80], breaks: true },
  crag:     { s: 'prop.crag',     size: [210, 200], r: 90 },
  ledge:    { s: 'prop.ledge',    size: [400, 100], box: [400, 60] },       // a piece of a step in the hill
  beans:    { s: 'prop.beans',    s2: 'prop.beans.ripe', size: [80, 130], gives: 'bean', n: 2, regrow: 150 },
  stump:    { s: 'prop.stump',    s2: 'prop.stump.cheese', size: [90, 70], gives: 'cheese', regrow: 180 },
  stash:    { s: 'prop.stash',    s2: 'prop.stash.full', size: [90, 80],  gives: 'corn', n: 30, regrow: 6 * 3600 },      // somebody's secret corn
  spring:   { s: 'prop.spring',   s2: 'prop.spring.full', size: [130, 70], gives: 'heart', regrow: 60 },                 // a drink gives a heart back (only if you miss one)
  // round four, on the Moon: plain placeholders. The witches are teachers with something to give: `prompt` opens a card, `heals` fills your hearts (once a visit). pit: [rx, ry], a hole you fall into on foot and jump over
  potwitch: { s: 'prop.witch.pot',  size: [110, 160], r: 24 },
  seamstress: { s: 'prop.witch.sew', size: [110, 160], r: 24, prompt: 'seamstress' },
  healer:   { s: 'prop.witch.heal', size: [110, 160], r: 24, heals: true },
  cauldron: { s: 'prop.cauldron', size: [140, 130], r: 50, prompt: 'cauldron' },
  moontree: { s: 'prop.moontree', s2: 'prop.moontree.fruit', size: [200, 280], r: 30, shake: { fruit: 'starfruit', n: 3, regrow: 120 } },
  mooncheese: { s: 'prop.mooncheese', s2: 'prop.mooncheese.ripe', size: [80, 60], gives: 'mooncheese', regrow: 150 },
  pit:      { s: 'prop.pit', size: [240, 140], flat: true, pit: [104, 56] },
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
/** bushes in a line downward, close enough that nobody gets through: runs of [y of the first, how many] */
const THICKET = (runs) => runs.flatMap(([y, n]) => Array.from({ length: n }, (_, i) => ['bush', 2050 + (i % 2) * 12, y + i * 84]));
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
    things: [['house', 560, 520], ['outhouse', 140, 660], ['worm', 270, 700, { tip: 'outhouse' }], ['bus', 420, 1190], ['henhouse', 1880, 430],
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
    exits: [{ x: 0, y: 850, w: 50, h: 300, to: 'yard', at: [2070, 1000], name: 'The Farmyard' },
            { x: 3150, y: 850, w: 50, h: 300, to: 'woods', at: [130, 500], name: 'The Woods' },
            { x: 1750, y: 0, w: 300, h: 50, to: 'hill', at: [500, 2230], name: 'The Hill' }],      // behind a rockfall; from above you can climb down over it
    things: [['crag', 1650, 60], ['crag', 2150, 60], ['rockfall', 1900, 190], ['worm', 1720, 330, { tip: 'shortcut' }], ['sign', 2090, 290, { text: 'The Hill' }], ['outhouse', 2330, 330], ['stump', 2940, 520], ['sign', 3050, 820, { text: 'The Woods' }],
      ['shed', 2700, 430], ['pail', 2440, 640], ['pail', 2900, 720], ['pail', 2300, 1560], ['pail', 1250, 520],
      ['tree', 600, 380], ['tree', 1500, 300], ['tree', 900, 1700], ['tree', 3000, 1750], ['hay', 1900, 520], ['hay', 2040, 600], ['bush', 400, 1500], ['bush', 1700, 1800], ['rock', 1100, 1250],
      ['worm', 330, 1010, { tip: 'cow' }], ['worm', 620, 760, { tip: 'jump' }], ['cob', 1000, 700], ['cob', 1800, 1500], ['cob', 2900, 1300], ['cob', 2100, 300],
      ['sign', 150, 820, { text: 'The Farmyard' }]],
    herds: [{ kind: 'cow', n: 2, x: 1350, y: 900, r: 300 }, { kind: 'cow', n: 5, x: 2450, y: 1150, r: 520 }], water: [], islands: [] },
  pond: { name: 'The Pond', w: 2800, h: 2200, floor: 'pond', start: [1400, 130], wants: 'A goose suit to swim',
    exits: [{ x: 1200, y: 0, w: 400, h: 50, to: 'yard', at: [1100, 1370], name: 'The Farmyard' },
            { x: 2750, y: 950, w: 50, h: 300, to: 'woods', at: [130, 1800], name: 'The Woods' }],
    things: [['outhouse', 1720, 190], ['sign', 2650, 920, { text: 'The Woods' }], ['tree', 300, 420], ['tree', 2500, 500], ['tree', 250, 1900], ['tree', 2550, 1950], ['rock', 520, 1500], ['rock', 2300, 900], ['bush', 800, 380], ['bush', 2100, 2050],
      ['reeds', 520, 1000], ['reeds', 640, 1640], ['reeds', 2260, 1560], ['reeds', 2330, 1100], ['reeds', 1000, 700], ['reeds', 1800, 1840],
      ['cob', 400, 800], ['cob', 2450, 1500], ['cob', 1400, 2050], ['worm', 1560, 300, { tip: 'goose' }], ['nest', 1330, 1300], ['nest', 1480, 1180],
      ['sign', 1150, 150, { text: 'The Farmyard' }]],
    herds: [{ kind: 'goose', n: 3, x: 700, y: 620, r: 320 }, { kind: 'goose', n: 3, x: 2100, y: 1900, r: 300 }, { kind: 'goose', n: 2, x: 1400, y: 1900, r: 200 }],
    water: [[1400, 1250, 950, 600]], islands: [[1400, 1250, 270, 170]] },
  // Round three. The way in from the pasture is at the top left, from the pond at the bottom left; up the middle to the hill. A thicket from the top down to the middle hides the Mechanic: a log pile
  // stops the gap in it, and the long way round is to the south.
  woods: { name: 'The Woods', w: 3000, h: 2200, floor: 'woods', tune: 'pond', start: [130, 500], wants: 'A wombat suit, or quick feet',
    exits: [{ x: 0, y: 350, w: 50, h: 300, to: 'pasture', at: [3070, 1000], name: 'The Pasture' },
            { x: 0, y: 1650, w: 50, h: 300, to: 'pond', at: [2670, 1100], name: 'The Pond' },
            { x: 1350, y: 0, w: 300, h: 50, to: 'hill', at: [2100, 2230], name: 'The Hill' }],
    things: [['outhouse', 420, 330], ['sign', 150, 310, { text: 'The Pasture' }], ['sign', 150, 1620, { text: 'The Pond' }], ['sign', 1290, 130, { text: 'The Hill' }],
      ['worm', 330, 560, { tip: 'wombat' }], ['worm', 690, 700, { tip: 'squirrel' }], ['worm', 1870, 610, { tip: 'logs' }], ['worm', 480, 1640, { tip: 'beans' }],
      ...THICKET([[40, 5], [590, 7]]), ['logs', 2050, 545],
      ['oak', 830, 830], ['oak', 1650, 880], ['oak', 2330, 1500], ['oak', 1230, 1720], ['oak', 2760, 1130],
      ...[[240, 900], [420, 1050], [230, 1250], [600, 1180], [640, 250], [860, 330], [1090, 240], [1150, 760], [1380, 1330], [1780, 1280], [1830, 220], [1720, 330], [950, 1480], [760, 1950], [1060, 2060], [1520, 2030], [1820, 1850], [2080, 2060], [2420, 1950], [2720, 1820], [2880, 1500], [2890, 880], [2240, 200], [2880, 260], [2280, 760]].map(([x, y]) => ['pine', x, y]),
      ['beans', 560, 1760], ['beans', 1000, 1130], ['beans', 1960, 1560], ['beans', 2580, 1700], ['stump', 1330, 560], ['stump', 700, 1420], ['stump', 2700, 640], ['stash', 2170, 80], ['cob', 960, 560], ['cob', 1560, 1500], ['cob', 2200, 1250], ['cob', 2860, 2060],
      ['rock', 1480, 1000], ['rock', 2080, 1700], ['rock', 340, 2050], ['bush', 1000, 900], ['bush', 1930, 1420], ['bush', 2550, 1180], ['nest', 1690, 1660], ['pail', 2380, 330]],
    patches: [['patch.dirt', 420, 500, 440, 95], ['patch.dirt', 1120, 480, 420, 95], ['patch.dirt', 1500, 260, 120, 270], ['patch.dirt', 1760, 520, 260, 80], ['patch.dirt', 380, 1800, 400, 95], ['patch.dirt', 1050, 1600, 420, 110], ['patch.dirt', 1750, 1420, 420, 100], ['patch.dirt', 2480, 1330, 420, 110],
      ['patch.dirt', 2480, 900, 120, 380], ['patch.grass', 1050, 1050, 330, 220], ['patch.grass', 2520, 470, 330, 240], ['patch.grass', 560, 1450, 280, 180], ['patch.grass', 2250, 1800, 330, 180]],
    herds: [{ kind: 'wombat', n: 3, x: 1150, y: 1080, r: 300 }, { kind: 'wombat', n: 3, x: 2560, y: 620, r: 260 }, { kind: 'wombat', n: 2, x: 2150, y: 1720, r: 220 },
      ...[[830, 830], [1650, 880], [2330, 1500], [1230, 1720], [2760, 1130]].map(([x, y]) => ({ kind: 'squirrel', n: 1, x, y, r: 0 }))], water: [], islands: [] },
  // Up in steps: from the bottom along to the right end of the first ledge, back along to the left end of the second. A rockfall in each is the short way.
  hill: { name: 'The Hill', w: 2600, h: 2400, floor: 'hill', tune: 'pasture', start: [500, 2230], wants: 'Bricks, and a spare heart',
    exits: [{ x: 350, y: 2350, w: 300, h: 50, to: 'pasture', at: [1900, 300], name: 'The Pasture' },
            { x: 1950, y: 2350, w: 300, h: 50, to: 'woods', at: [1500, 130], name: 'The Woods' }],
    things: [['outhouse', 860, 2180], ['sign', 700, 2280, { text: 'The Pasture' }], ['sign', 1890, 2280, { text: 'The Woods' }],
      ['worm', 640, 2080, { tip: 'goat' }], ['worm', 1190, 1760, { tip: 'rocks' }], ['worm', 1980, 1960, { tip: 'rabbit' }],
      ['ledge', 200, 1650], ['ledge', 600, 1650], ['rockfall', 1000, 1650], ['ledge', 1400, 1650], ['ledge', 1800, 1650], ['ledge', 2200, 1650],
      ['ledge', 400, 950], ['ledge', 800, 950], ['ledge', 1200, 950], ['rockfall', 1600, 950], ['ledge', 2000, 950], ['ledge', 2400, 950],
      ['spring', 2330, 1290], ['stump', 220, 1240], ['stump', 1560, 2160], ['stash', 2480, 160], ['beans', 140, 1900], ['beans', 1750, 1180], ['pail', 760, 1240], ['pail', 2250, 420],
      ['crag', 1000, 1330], ['crag', 1950, 1400], ['crag', 500, 480], ['crag', 1750, 240], ['rock', 300, 1980], ['rock', 1300, 2040], ['rock', 2350, 1900], ['rock', 1480, 1250], ['rock', 700, 720], ['rock', 2100, 700], ['rock', 1000, 260],
      ['pine', 120, 2150], ['pine', 1240, 2270], ['pine', 2480, 2130], ['pine', 560, 1130], ['pine', 1680, 1480], ['pine', 180, 250], ['pine', 2330, 780], ['bush', 1700, 1900], ['bush', 330, 760], ['bush', 1500, 720], ['cob', 1050, 1900], ['cob', 2450, 1750], ['cob', 100, 1450], ['cob', 1250, 1180], ['cob', 80, 700], ['cob', 1950, 480]],
    patches: [['patch.dirt', 700, 2170, 420, 90], ['patch.dirt', 1500, 1840, 520, 90], ['patch.dirt', 2300, 1740, 280, 110], ['patch.dirt', 2490, 1500, 90, 220], ['patch.dirt', 1700, 1330, 700, 80], ['patch.dirt', 600, 1130, 560, 80], ['patch.dirt', 100, 850, 90, 260], ['patch.dirt', 700, 620, 520, 90],
      ['patch.dirt', 1300, 380, 330, 120], ['patch.grass', 1650, 2080, 340, 180], ['patch.grass', 2050, 560, 330, 200], ['patch.grass', 330, 1350, 260, 160]],
    herds: [{ kind: 'goat', n: 2, x: 1250, y: 1350, r: 380 }, { kind: 'goat', n: 1, x: 2200, y: 1200, r: 160 }, { kind: 'goat', n: 2, x: 800, y: 560, r: 300 }, { kind: 'rabbit', n: 7, x: 1600, y: 2000, r: 200 }, { kind: 'rabbit', n: 6, x: 1500, y: 480, r: 220 }], water: [], islands: [] },
  // Round four: only the bus gets you here (and, once you have used its outhouse, the outhouses). gravity: times the pull at home; the rules read it (jumps, lobs, being thrown). dark: from this x to the right it is dark. over: where a
  // bronto throws you: into the ring of rocks, whose only way out on foot opens on the dark.
  moon: { name: 'The Moon', w: 3200, h: 2400, floor: 'moon', tune: 'pasture', start: [720, 1400], wants: 'Fondue, for the dark', gravity: 0.4, dark: 2130, over: [1920, 480],
    exits: [],
    things: [['bus', 420, 1330], ['outhouse', 200, 900], ['worm', 800, 1270, { tip: 'moon' }],
      ['potwitch', 960, 900, { tip: 'potwitch' }], ['cauldron', 1100, 930], ['seamstress', 660, 620, { tip: 'seamstress' }], ['healer', 940, 1880, { tip: 'healer' }], ['worm', 1130, 640, { tip: 'bronto' }], ['worm', 1990, 1340, { tip: 'dark' }],
      ['moontree', 1330, 1020], ['moontree', 560, 1760], ['moontree', 960, 330], ['moontree', 1840, 420],
      ['mooncheese', 420, 460], ['mooncheese', 1230, 1330], ['mooncheese', 1760, 1240], ['mooncheese', 760, 2130], ['mooncheese', 1560, 2050], ['mooncheese', 2000, 590], ['stash', 1960, 350],
      ...Array.from({ length: 11 }, (_, i) => { const a = (35 + i * 29) * Math.PI / 180; return ['crag', Math.round(1920 + Math.cos(a) * 290), Math.round(480 + Math.sin(a) * 290)]; }),
      ['pit', 1010, 1540], ['pit', 1640, 1500], ['pit', 1290, 2220], ['pit', 480, 2230], ['pit', 330, 300],
      ['pit', 2400, 1310], ['pit', 2620, 1130], ['pit', 2640, 1450], ['pit', 2850, 1290], ['pit', 2330, 1580], ['pit', 2460, 930], ['pit', 2880, 960], ['pit', 2960, 1640], ['pit', 2680, 1800], ['pit', 2420, 2020], ['pit', 2900, 2080], ['pit', 2520, 500], ['pit', 2820, 640], ['pit', 2380, 240],
      ['crag', 2060, 980], ['crag', 2080, 1760], ['crag', 1760, 2240], ['crag', 130, 1700], ['crag', 2740, 260], ['crag', 3080, 1900], ['crag', 2250, 2280],
      ['rock', 1420, 180], ['rock', 700, 1000], ['rock', 1500, 1300], ['rock', 300, 1980], ['rock', 1180, 1720], ['rock', 2560, 1660], ['rock', 3060, 760], ['rock', 2260, 1130]],
    herds: [{ kind: 'bronto', n: 1, x: 1300, y: 640, r: 40 }, { kind: 'raptor', n: 3, x: 1500, y: 1780, r: 160 }, { kind: 'raptor', n: 3, x: 2820, y: 1820, r: 160 }, { kind: 'raptor', n: 3, x: 2660, y: 760, r: 160 }], water: [], islands: [] },
};
export const AREA_IDS = Object.keys(AREAS);
// What a patch of ground looks like: the renderer shows the area's own ground there in another colour (tint: times its brightness, linear
// r g b; strength 0..1), with a ragged edge. They are part of the ground: the mess goes over them. 16 an area at most.
export const PATCHES = { 'patch.dirt': { tint: [1.02, 0.76, 0.52], strength: 0.8 }, 'patch.grass': { tint: [0.66, 1.12, 0.42], strength: 0.85 } };
export const HOME = 'kitchen', FIRST = 'yard';      // where you wake up after being knocked out; where a new game starts (by the bus, starving)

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
  dino:     { name: 'Rex',       animal: 'Dinosaur', size: 1, poo: { color: [104, 96, 60] } },      // (a plain placeholder, round four)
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
  ...BEAST_IDS.flatMap((b) => [`a.${b}`, `a.${b}.b`, `a.${b}.z`].slice(0, BEASTS[b].tough ? 2 : 3)),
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
  'shot.cube',                                     // a brick in flight, 40 across, pale so it tints
  'shot.pat',                                      // a pie in flight, 56 x 30, pale so it tints
  'drop.corn1', 'drop.corn5',                      // a kernel 20 across; a cob 34 long
  'drop.egg', 'drop.milk',                         // an egg 30 tall; a little bottle of milk 40 tall
  'drop.tuft.cow', 'drop.tuft.goose', 'drop.tuft.wombat', 'drop.tuft.rabbit', 'drop.tuft.raptor', 'drop.starfruit',              // a tuft of black and white hair, 36 across; a white feather, 44 long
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
  ...BEAST_IDS.flatMap((b) => [`a.${b}`, `a.${b}.b`, `a.${b}.z`].slice(0, BEASTS[b].tough ? 2 : 3).map((n) => [n, BEASTS[b].size])),
  ...THING_IDS.filter((t) => !THINGS[t].flat).flatMap((t) => [THINGS[t].s, THINGS[t].s1, THINGS[t].s2].filter(Boolean).map((n) => [n, THINGS[t].size])),
  ...CROP_IDS.flatMap((c) => [[CROPS[c].s, CROPS[c].size], [CROPS[c].s2, CROPS[c].size]]),
]);
// The pictures the UI needs, finished and lit, 96 x 96: art.icons[name]
export const ICONS = [...RECIPE_IDS.map((r) => `f.${r}`), ...POOP_IDS.map((p) => `p.${p}`), ...INGREDIENT_IDS, 'apple',
  'corn', 'heart', 'heart.empty', 'poo', 'oven', 'pantry', 'belly', 'pack', 'clock', 'bus', ...UPGRADE_IDS.map((u) => `u.${u}`)];
