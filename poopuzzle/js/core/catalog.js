// Backed Up (the Poop Friends puzzle game): what exists in the game. Numbers every module agrees on (see ../../CONTRACT.md; the engine
// it was copied from is described in ../../ENGINE.md). Owned by the main session. Agents: read it, do not edit it; ask in your report.
//
// Units: 1 unit = 1 px on the 1600 x 900 sheet. x right, y DOWN on the sheet. Board rows count UP from the floor (row 0 is the bottom).

export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape (1600 x 900 lying down, 900 x 1035..2000 upright). Read VIEW.w / VIEW.h when you need them, never keep a copy

/* ------------------------------------------------------------------ the board */
// A well is a pipe seen in cross-section: BOARD.cols x BOARD.rows cells that show, and BOARD.hidden more rows above them where a pair enters.
// Liquid is counted in units: BOARD.unit units fill one cell.
export const BOARD = Object.freeze({ cols: 6, rows: 12, hidden: 2, unit: 4, spawnCol: 2, cell: 64 });      // cell: units a cell's picture is made for (the stage scales the well to fit)

// What a cell of board.cells holds.
export const CELL = Object.freeze({ empty: 0, food: 1 /* 1..5 = FOOD_IDS[n - 1] */, crust: 8, cube: 9, cubeCracked: 10 });

/* ------------------------------------------------------------------ the pieces: bites of food, one colour each */
// Each has its own outline as well as its colour, so it reads without colour. They fit a 64-unit cell with a little air (about 56 across).
// All have a small face (two black eyes, a mouth, no nose). The fifth is only used on the hardest setting.
export const FOOD = {
  chili: { name: 'Chili',    color: [222, 58, 48],   shape: 'a fat red chili, curled, green stalk' },
  corn:  { name: 'Corn',     color: [246, 196, 52],  shape: 'a squarish yellow kernel' },
  pea:   { name: 'Pea',      color: [104, 178, 78],  shape: 'a round green pea with a dimple' },
  berry: { name: 'Berry',    color: [92, 96, 204],   shape: 'a blueberry with its little crown' },
  donut: { name: 'Donut',    color: [240, 112, 172], shape: 'a pink iced ring with a hole' },
};
export const FOOD_IDS = Object.keys(FOOD);

/* ------------------------------------------------------------------ the friends and how each one backs you up */
// poo.color tints everything this friend sends into the other well.
// attack: what arrives in the OTHER player's well when this friend's player clears pieces.
//   kind:   'wet'     liquid: pools on top of the stack, dries into crust after a while, can be flushed while wet
//           'pellets' arrives already hard, one crust cell a time
//           'cubes'   arrives hard as cubes that take two clears next to them
//   mult:   how much arrives for the same clear (wet is worth more because it can be flushed)
//   dry:    wet only: its drying time as a multiple of the usual
//   spread: 'aim' (the column opposite where the clear happened), 'even' (across every column), 'scatter' (columns by chance)
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   title: 'The Pellet Gun',      poo: { color: [104, 62, 34] },   attack: { kind: 'pellets', mult: 0.9,  dry: 1,   spread: 'scatter' }, attackName: 'Pellet rain',   text: 'Hard pellets, all over the place.' },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   title: 'The Bricklayer',      poo: { color: [92, 56, 30] },    attack: { kind: 'cubes',   mult: 0.66, dry: 1,   spread: 'aim' },     attackName: 'Bricks',        text: 'Cubes. Each takes two clears to shift.' },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  title: 'The Pressure Washer', poo: { color: [226, 120, 150] }, attack: { kind: 'wet',     mult: 1.12, dry: 1.5, spread: 'aim' },     attackName: 'The runs',      text: 'Thin and pink. Lots of it, slow to dry.' },
  goose:    { name: 'Honk',      animal: 'Goose',    title: 'The Menace',          poo: { color: [104, 132, 52] },  attack: { kind: 'wet',     mult: 1.0,  dry: 1,   spread: 'scatter' }, attackName: 'Green slip',    text: 'Slippery. You never know where it lands.' },
  cow:      { name: 'Patty',     animal: 'Cow',      title: 'The Pie Maker',       poo: { color: [98, 66, 30] },    attack: { kind: 'wet',     mult: 0.9,  dry: 0.6, spread: 'aim' },     attackName: 'Cow pie',       text: 'Thick. It dries before you know it.' },
  hippo:    { name: 'Propeller', animal: 'Hippo',    title: 'The Spreader',        poo: { color: [86, 58, 34] },    attack: { kind: 'wet',     mult: 1.0,  dry: 1,   spread: 'even' },    attackName: 'Tail propeller', text: 'Sprayed evenly over everything.' },
  bird:     { name: 'Splat',     animal: 'Pigeon',   title: 'The Bomber',          poo: { color: [236, 232, 220] }, attack: { kind: 'pellets', mult: 0.86, dry: 1,   spread: 'aim' },     attackName: 'Bombing run',   text: 'White and hard, right where it is aimed.' },
  elephant: { name: 'Dumpy',     animal: 'Elephant', title: 'The Heavyweight',     poo: { color: [100, 78, 40] },   attack: { kind: 'wet',     mult: 1.05, dry: 0.85, spread: 'aim' },    attackName: 'The big one',   text: 'A great deal, all in one place.' },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];      // player 1 hot pink, player 2 teal

/* ------------------------------------------------------------------ places (the backdrops are the engine's rooms) */
// dirt / crust are left from the engine (the art's rooms use them); key: the main light's colour.
export const THEMES = {
  bathroom: { name: 'The bathroom', wall: true,  sky: [[86, 200, 194], [213, 196, 168]], dirt: [208, 124, 132], crust: [244, 238, 224], key: [1.00, 0.95, 0.86] },
  kitchen:  { name: 'The kitchen',  wall: true,  sky: [[250, 188, 52], [233, 221, 198]], dirt: [186, 128, 86],  crust: [240, 34, 122],  key: [1.00, 0.93, 0.80] },
  garden:   { name: 'The garden',   wall: false, sky: [[120, 196, 214], [246, 226, 190]], dirt: [140, 86, 54],  crust: [120, 176, 74],  key: [1.00, 0.97, 0.90] },
  sewer:    { name: 'The sewer',    wall: true,  sky: [[40, 96, 100], [70, 30, 68]],     dirt: [98, 54, 35],    crust: [86, 200, 194],  key: [0.86, 0.96, 1.00] },
};
export const THEME_IDS = Object.keys(THEMES);

/* ------------------------------------------------------------------ the keys (KeyboardEvent.code); the UI may let the player change them */
// What a player can press: 'left', 'right', 'down' (fall faster while held), 'cw', 'ccw' (turn), 'drop' (all the way down at once).
// Two players on one keyboard use Poofighter's two hands. One player may use either hand, or the arrows.
export const KEYS = [
  { left: 'KeyS', right: 'KeyF', down: 'KeyD', drop: 'KeyE', cw: 'KeyC', ccw: 'KeyA' },
  { left: 'KeyJ', right: 'KeyL', down: 'KeyK', drop: 'KeyI', cw: 'Semicolon', ccw: 'KeyM' },
];
export const KEYS_SOLO = { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', drop: 'Space', cw: 'ArrowUp', ccw: 'KeyZ' };      // one player: these work as well

/* ------------------------------------------------------------------ the match */
export const MATCH = Object.freeze({
  wins: 2,                                         // rounds to win the match (best of three)
  ladder: ['rabbit', 'goose', 'cow', 'bird', 'hippo', 'penguin', 'wombat', 'elephant'],      // one player: the friends in the order they are met; the player's own friend is skipped
  ladderCpu: [1, 1, 1, 2, 2, 2, 3, 3],             // how sharp each is
  places: ['bathroom', 'kitchen', 'garden', 'sewer'],
});

/* ------------------------------------------------------------------ every picture the game asks the art for */
// Sizes are in units for a 64-unit cell. Anchors are the middle unless it says otherwise. White things are tinted when drawn.
export const SPRITES = [
  ...FOOD_IDS.flatMap((f) => [`food.${f}`, `food.${f}.pop`, `link.${f}`]),      // a bite (about 56 across, face, looking at you); .pop: the same, eyes shut tight and puffed up (the moment before it is digested); link: a neck of the same clay, 30 long x 34 thick, laid between two touching bites of one colour (drawn turned 90 degrees for up-and-down)
  'crust',                                         // a hard dry poo block, 60 x 60, cracked surface; white-ish brown so the sender's colour can tint it
  'cube', 'cube.cracked',                          // a wombat cube, 60 x 60, sharp edges; cracked: after the first clear next to it
  'ghost',                                         // where the falling bite will land: a pale ring, 50 across
  'well.back',                                     // the inside of the pipe behind the pieces: 384 x 768 (6 x 12 cells), dark glazed clay with a faint grid of dimples; anchor the middle
  'well.wall',                                     // one side wall of the pipe: 40 x 800, anchor the middle (mirrored for the other side)
  'well.floor',                                    // the bottom of the pipe, a U-bend: 464 x 70, anchor the middle of its top edge
  'well.rim',                                      // the lip across the top of the well, in front of entering pieces: 464 x 44, anchor the middle
  'tank',                                          // the pipe above a well that what is coming waits in: a fat clay pipe with a glass window, 300 x 90; anchor the middle; the window is the middle 240 x 50
  'nozzle',                                        // the spout the tank pours from: 60 x 50, anchor the middle of its mouth (bottom)
  'frame',                                         // a portrait box: a thick clay picture frame with an open middle, 300 x 340 outside, 250 x 290 inside; anchor the middle
  'frame.back',                                    // what is behind the friend in the box: 250 x 290 wallpaper, quiet
  'nextbox',                                       // the little tray the next two pairs wait in: 110 x 250, anchor the middle
  'pip', 'pip.won',                                // a round won or not yet: a toilet roll, 44 across; .won lit
  'eyes.open', 'eyes.shut',                        // a pair of big black eyes with white glints, 70 x 34, for looking out through the poo
  'splat.0', 'splat.1', 'splat.2', 'splat.3',      // smears, white
  'drop.0', 'drop.1',                              // a flying droplet, white
  'puff.0', 'puff.1', 'puff.2',                    // dust / gas, white
  'spark.0', 'spark.1',                            // a little clay star and a ring, white: for clears and chains
  'star',                                          // a toilet roll: the game's star
];
