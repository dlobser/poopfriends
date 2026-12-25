// Poopainter: the catalog. Every named thing a player can pick lives here: materials, rooms, tools,
// colours, animals, surfaces, facts. Modules read it; only this file defines ids.
// Facts are real unless the preset is obviously made up.
import { MAT } from './consts.js';

/* ───────────────────────────── MATERIALS ─────────────────────────────
   Abstract properties, all 0..1 except size. sim/ maps them to solver numbers, render/ to looks,
   audio/ to how wet it sounds.
     runny    0 = holds its shape forever, 1 = water
     solid    1 = separate hard lumps that bounce and stack, 0 = goo
     sticky   how hard it grips the paper (1 = never slides, even on a wall)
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

/* ───────────────────────────── ROOMS (physics presets) ─────────────────────────────
   gravity   in-plane pull, world units / s². y is down the screen.
   grip      0..1 how much the surface holds on to what lies on it (multiplied by material sticky).
             1 = a wall you painted on, 0 = nothing holds anything: a tank seen from the side.
   nbodyG    0 = off. Above 0 every particle pulls on every other one (Barnes-Hut). 1 = lively.
   bounds    'open' (what leaves the page is gone) | 'box' (walls) | 'wrap' (comes back on the far side)
   autoDry   particles that lie still become part of the painting (bake) after dryTime seconds
   timeScale 1 = real time
*/
export const ENVS = {
  wall:  { id: 'wall',  name: 'Bathroom Wall', blurb: 'Sticks where you put it. Runny stuff drips down.',
           gravity: [0, 620], grip: 1.0, nbodyG: 0, bounds: 'open', autoDry: true,  dryTime: 1.1, timeScale: 1 },
  table: { id: 'table', name: 'Kitchen Table', blurb: 'Flat. Nothing drips. Good for careful work.',
           gravity: [0, 0],   grip: 0.9, nbodyG: 0, bounds: 'open', autoDry: true,  dryTime: 1.3, timeScale: 1 },
  tank:  { id: 'tank',  name: 'Fish Tank',     blurb: 'Everything falls to the bottom and piles up.',
           gravity: [0, 980], grip: 0.0, nbodyG: 0, bounds: 'box',  autoDry: false, dryTime: 4,   timeScale: 1 },
  space: { id: 'space', name: 'Outer Space',   blurb: 'No up, no down. Every bit pulls on every other bit.',
           gravity: [0, 0],   grip: 0.0, nbodyG: 1, bounds: 'wrap', autoDry: false, dryTime: 4,   timeScale: 1 },
};
export const ENV_ORDER = ['wall', 'table', 'tank', 'space'];

/* ───────────────────────────── TOOLS ─────────────────────────────
   uses: which brush controls matter for the tool (ui/ shows only these):
     color consistency size flow corn fx symmetry
*/
export const TOOLS = {
  // make
  spray:   { id: 'spray',   group: 'make', key: 'S', name: 'Splatter Cannon', blurb: 'Sprays it everywhere.',
             uses: ['color', 'consistency', 'size', 'flow', 'corn', 'fx', 'symmetry'] },
  tube:    { id: 'tube',    group: 'make', key: 'T', name: 'Soft Serve',      blurb: 'Squeezes out one long tube. Hold still and it coils.',
             uses: ['color', 'consistency', 'size', 'flow', 'corn', 'fx', 'symmetry'] },
  pellets: { id: 'pellets', group: 'make', key: 'P', name: 'Pellet Popper',   blurb: 'Fires little lumps that bounce.',
             uses: ['color', 'consistency', 'size', 'flow', 'fx', 'symmetry'] },
  fling:   { id: 'fling',   group: 'make', key: 'F', name: 'Flinger',         blurb: 'Pull back, let go, splat.',
             uses: ['color', 'consistency', 'size', 'corn', 'fx', 'symmetry'] },
  drip:    { id: 'drip',    group: 'make', key: 'D', name: 'Dribbler',        blurb: 'Fat drops that run.',
             uses: ['color', 'consistency', 'size', 'flow', 'fx', 'symmetry'] },
  stamp:   { id: 'stamp',   group: 'make', key: 'C', name: 'The Classic',     blurb: 'One perfect swirl.',
             uses: ['color', 'consistency', 'size', 'corn', 'fx', 'symmetry'] },
  fart:    { id: 'fart',    group: 'make', key: 'R', name: 'Fart Brush',      blurb: 'Paints with gas. It swirls while you hold down and freezes when you let go.',
             uses: ['color', 'size', 'flow', 'symmetry'] },
  // mess
  finger:  { id: 'finger',  group: 'mess', key: 'G', name: 'Finger',          blurb: 'Smears it around.',
             uses: ['size'] },
  fan:     { id: 'fan',     group: 'mess', key: 'B', name: 'Toot Blaster',    blurb: 'Blows everything the way you drag.',
             uses: ['size', 'flow'] },
  plunger: { id: 'plunger', group: 'mess', key: 'U', name: 'Plunger',         blurb: 'Sucks it all in. Let go for the pop.',
             uses: ['size', 'flow'] },
  hose:    { id: 'hose',    group: 'mess', key: 'W', name: 'Hose',            blurb: 'Water. Washes paint thin and makes it run again.',
             uses: ['size', 'flow'] },
  dryer:   { id: 'dryer',   group: 'mess', key: 'Y', name: 'Hair Dryer',      blurb: 'Dries it to a crust.',
             uses: ['size'] },
  zap:     { id: 'zap',     group: 'mess', key: 'Z', name: 'Microwave',       blurb: 'Reheats dried paint until it flows again.',
             uses: ['size'] },
  wipe:    { id: 'wipe',    group: 'mess', key: 'E', name: 'Toilet Paper',    blurb: 'Wipes it clean.',
             uses: ['size'] },
  // friends: things that stay in the painting and keep doing what they do
  eyes:    { id: 'eyes',    group: 'friends', key: 'O', name: 'Googly Eyes',  blurb: 'Stick a pair on anything. They wobble.',
             uses: ['size'] },
  flies:   { id: 'flies',   group: 'friends', key: 'L', name: 'Flies',        blurb: 'They find the fresh stuff by themselves.',
             uses: ['flow'] },
  stink:   { id: 'stink',   group: 'friends', key: 'K', name: 'Stink Lines',  blurb: 'So everyone knows.',
             uses: ['color', 'size'] },
  dripper: { id: 'dripper', group: 'friends', key: 'I', name: 'Leaky Spot',   blurb: 'A spot that never stops dripping.',
             uses: ['color', 'consistency', 'size', 'flow', 'fx'] },
  well:    { id: 'well',    group: 'friends', key: 'N', name: 'Poo Planet',   blurb: 'A lump so heavy that everything falls toward it.',
             uses: ['size'] },
};
export const TOOL_GROUPS = [
  { id: 'make',    name: 'Make',    tools: ['spray', 'tube', 'pellets', 'fling', 'drip', 'stamp', 'fart'] },
  { id: 'mess',    name: 'Mess',    tools: ['finger', 'fan', 'plunger', 'hose', 'dryer', 'zap', 'wipe'] },
  { id: 'friends', name: 'Friends', tools: ['eyes', 'flies', 'stink', 'dripper', 'well'] },
];

/* ───────────────────────────── DIETS (colour presets) ─────────────────────────────
   "What did you eat?" Each one patches the brush: color, and optionally color2, colorMode, corn,
   glow, sparkle, steam. It does not change the tool or the consistency.
*/
export const DIETS = [
  { id: 'classic',  name: 'Classic',         color: [0.36, 0.22, 0.11],
    fact: 'Poo is brown because of stercobilin, which is what is left of your worn-out red blood cells.' },
  { id: 'choc',     name: 'Double Chocolate', color: [0.2, 0.11, 0.06],
    fact: 'Darker usually just means it waited longer and dried out more.' },
  { id: 'caramel',  name: 'Caramel',         color: [0.62, 0.4, 0.16],
    fact: 'About three quarters of a poo is water. The rest is mostly bacteria, alive and dead.' },
  { id: 'spinach',  name: 'Spinach Smoothie', color: [0.24, 0.4, 0.12],
    fact: 'Green happens after lots of leafy vegetables, or when food rushes through too fast to turn brown.' },
  { id: 'slushie',  name: 'Blue Slushie',    color: [0.1, 0.42, 0.72],
    fact: 'Enough blue food dye will come out blue or bright green. Birthday frosting does it too.' },
  { id: 'beets',    name: 'Beet Salad',      color: [0.62, 0.09, 0.26],
    fact: 'Beets can turn it red. It scares people so often that it has a name: beeturia.' },
  { id: 'carrot',   name: 'Carrot Crush',    color: [0.9, 0.46, 0.08],
    fact: 'Orange comes from beta-carotene: carrots, sweet potato, pumpkin.' },
  { id: 'corndog',  name: 'Corn Dog',        color: [0.5, 0.33, 0.12], corn: 0.55,
    fact: 'The skin of a corn kernel is cellulose, which people cannot digest. The inside does get eaten.' },
  { id: 'cheese',   name: 'Too Much Cheese', color: [0.84, 0.7, 0.3],
    fact: 'Lots of fat can make it yellow, greasy, and able to float.' },
  { id: 'licorice', name: 'Black Licorice',  color: [0.06, 0.055, 0.05],
    fact: 'Black licorice and iron pills both turn it black.' },
  { id: 'ghost',    name: 'Ghost',           color: [0.85, 0.82, 0.74],
    fact: 'Bile is what makes poo brown. No bile, no colour.' },
  { id: 'grape',    name: 'Grape Soda',      color: [0.33, 0.16, 0.5],
    fact: 'A big bowl of blueberries can turn it deep purple-black.' },
  { id: 'candy',    name: 'Cotton Candy',    color: [0.98, 0.5, 0.74], color2: [0.45, 0.8, 0.98], colorMode: 'mix',
    fact: 'Not a real one. Please stop eating only cotton candy.' },
  { id: 'unicorn',  name: 'Unicorn',         color: [1.0, 0.35, 0.7], colorMode: 'rainbow', sparkle: true,
    fact: 'Scientists have never recovered a sample.' },
  { id: 'nuclear',  name: 'Radioactive',     color: [0.55, 1.0, 0.1], glow: true,
    fact: 'If yours glows, tell an adult. Then tell a newspaper.' },
  { id: 'gold',     name: 'Golden Nugget',   color: [0.95, 0.72, 0.16], sparkle: true,
    fact: 'Sewage sludge really does contain tiny amounts of gold. Nobody has got rich yet.' },
  { id: 'lava',     name: 'Extra Spicy',     color: [0.85, 0.2, 0.05], color2: [1.0, 0.62, 0.05], colorMode: 'mix', steam: true, glow: true,
    fact: 'Capsaicin, the hot part of chilli, is not fully digested. It burns twice.' },
];

/* ───────────────────────────── ANIMALS (whole-brush presets) ─────────────────────────────
   "Who did it?" Each one picks a tool and patches the brush.
*/
export const ANIMALS = [
  { id: 'rabbit',  name: 'Rabbit',  tool: 'pellets',
    brush: { color: [0.3, 0.2, 0.1], consistency: 1, size: 0.22, flow: 0.7, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'A rabbit makes 200 to 300 pellets a day, and eats some of them again to get the vitamins.' },
  { id: 'wombat',  name: 'Wombat',  tool: 'pellets', cubes: true,
    brush: { color: [0.27, 0.2, 0.12], consistency: 1, size: 0.5, flow: 0.35, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'Wombats make cubes. About a hundred a night, stacked up to mark their patch.' },
  { id: 'cow',     name: 'Cow',     tool: 'fling',
    brush: { color: [0.3, 0.27, 0.1], consistency: 6, size: 0.95, flow: 1, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: true },
    fact: 'One cow makes about 30 kg of manure a day. That is a whole kid.' },
  { id: 'bird',    name: 'Bird',    tool: 'drip', bird: true,
    brush: { color: [0.95, 0.95, 0.92], color2: [0.2, 0.22, 0.14], colorMode: 'mix', consistency: 7, size: 0.45, flow: 0.5, corn: 0, glow: false, sparkle: false, steam: false },
    fact: 'The white part of a bird dropping is not poo. It is bird pee. The dark blob in the middle is the poo.' },
  { id: 'hippo',   name: 'Hippo',   tool: 'spray', propeller: true,
    brush: { color: [0.33, 0.3, 0.13], consistency: 6, size: 0.6, flow: 1, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'A hippo spins its tail like a propeller while it goes, to spread it as far as possible.' },
  { id: 'penguin', name: 'Penguin', tool: 'spray', jet: true,
    brush: { color: [0.93, 0.72, 0.68], consistency: 7, size: 0.3, flow: 0.9, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'An Adélie penguin can shoot it more than a metre from the nest. It is pink from all the krill.' },
  { id: 'goose',   name: 'Goose',   tool: 'tube',
    brush: { color: [0.3, 0.42, 0.14], color2: [0.9, 0.9, 0.85], colorMode: 'mix', consistency: 4, size: 0.2, flow: 0.6, corn: 0, glow: false, sparkle: false, steam: false },
    fact: 'A goose can go every twelve minutes. This is why the park looks like that.' },
  { id: 'elephant', name: 'Elephant', tool: 'fling',
    brush: { color: [0.42, 0.37, 0.2], consistency: 2, size: 1, flow: 1, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: true },
    fact: 'An elephant drops about 100 kg a day. People make paper out of it.' },
  { id: 'dog',     name: 'Dog',     tool: 'tube',
    brush: { color: [0.4, 0.25, 0.1], consistency: 3, size: 0.42, flow: 0.6, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: true },
    fact: 'Dogs like to line up north to south when they go. Nobody is sure why.' },
  { id: 'sloth',   name: 'Sloth',   tool: 'stamp',
    brush: { color: [0.25, 0.2, 0.1], consistency: 3, size: 0.9, flow: 1, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'A sloth climbs down about once a week, and can lose a third of its weight in one go.' },
  { id: 'parrotfish', name: 'Parrotfish', tool: 'spray',
    brush: { color: [0.97, 0.94, 0.84], consistency: 1, size: 0.05, flow: 1, corn: 0, colorMode: 'solid', glow: false, sparkle: true, steam: false },
    fact: 'Parrotfish eat coral and poo out sand. A lot of white tropical beach is exactly that.' },
  { id: 'caterpillar', name: 'Caterpillar', tool: 'pellets',
    brush: { color: [0.2, 0.34, 0.1], consistency: 1, size: 0.06, flow: 1, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'Some caterpillars fling their droppings forty body lengths away so wasps cannot sniff them out.' },
  { id: 'whale',   name: 'Blue Whale', tool: 'spray',
    brush: { color: [0.95, 0.42, 0.2], color2: [0.98, 0.62, 0.4], colorMode: 'mix', consistency: 7, size: 1, flow: 1, corn: 0, glow: false, sparkle: false, steam: false },
    fact: 'Blue whale poo is a bright orange cloud that floats. It feeds the plankton that feed the krill that feed the whale.' },
  { id: 'trex',    name: 'T. rex',  tool: 'tube',
    brush: { color: [0.5, 0.46, 0.4], consistency: 2, size: 1, flow: 0.8, corn: 0, colorMode: 'solid', glow: false, sparkle: false, steam: false },
    fact: 'Fossil poo is called a coprolite. The biggest T. rex one found is longer than your arm, with bits of bone in it.' },
  { id: 'unicorn', name: 'Unicorn', tool: 'tube',
    brush: { color: [1, 0.35, 0.7], colorMode: 'rainbow', consistency: 4, size: 0.5, flow: 0.7, corn: 0, glow: false, sparkle: true, steam: false },
    fact: 'Soft serve, rainbow, slightly warm. No further questions.' },
];

/* ───────────────────────────── SURFACES ───────────────────────────── */
export const SURFACES = {
  tile:      { id: 'tile',      name: 'Bathroom Tile', dark: false },
  paper:     { id: 'paper',     name: 'Paper',         dark: false },
  porcelain: { id: 'porcelain', name: 'Porcelain',     dark: false },
  sidewalk:  { id: 'sidewalk',  name: 'Sidewalk',      dark: false },
  lawn:      { id: 'lawn',      name: 'The Lawn',      dark: false },
  board:     { id: 'board',     name: 'Chalkboard',    dark: true },
  night:     { id: 'night',     name: 'Night Sky',     dark: true },
  clear:     { id: 'clear',     name: 'See-through',   dark: false }, // PNG keeps the transparency
};
export const SURFACE_ORDER = ['tile', 'paper', 'porcelain', 'sidewalk', 'lawn', 'board', 'night', 'clear'];

/* ───────────────────────────── ACTIONS ─────────────────────────────
   app.actions.run(id, arg). Who implements each one is in the comment.
*/
export const ACTIONS = {
  undo:        'Undo',                       // core
  redo:        'Redo',                       // core
  flush:       'Flush it all away',          // core (runs the swirl, then clears everything)
  'new':       'New painting',               // core: arg {shape: 'screen'|'square'|'wide'|'tall'}
  shake:       'Shake',                      // core: kicks every loose bit
  'env':       'Change room',                // core: arg = ENVS id
  'surface':   'Change surface',             // core: arg = SURFACES id | {color:[r,g,b]} | {image: ImageBitmap|HTMLImageElement}
  'save-png':  'Save picture',               // io: a PNG that is also alive (drop it back in)
  'save-flat': 'Save flat picture',          // io: plain PNG, no life inside
  open:        'Open a painting',            // io: file picker; also accepts a dropped file as arg
  record:      'Record a video',             // io: toggles
  gallery:     'My masterpieces',            // ui opens the panel; io supplies the data
  fullscreen:  'Full screen',                // ui
  museum:      'Museum mode',                // ui toggles store 'museum'
  mute:        'Sound on / off',             // ui toggles store 'audio.muted'
  pause:       'Freeze time',                // ui toggles store 'paused'
  'hide-ui':   'Hide the buttons',           // ui toggles store 'hideUi'
};

/** Shown on the loading card and whenever there is nothing better to say. */
export const TAGLINES = [
  'Art you can smell from here.',
  'Everybody does it. Few do it this well.',
  'Wash your hands after.',
  'The gallery is going to have questions.',
  'It dries. It does not get better.',
  'Please keep this away from the good towels.',
];
