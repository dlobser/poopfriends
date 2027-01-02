// Card Shop: every list the modules share. Ids here are what a card file holds, so an id never changes meaning once it is live.
// Who draws what: figures, 'prop.*', 'pile.*' and the other clay stickers and the 'scene.*' backdrops come from the Studio's art
// (js/studio); 'cut.*' stickers, every other backdrop and all lettering are drawn in plain 2D (js/picture). See CONTRACT.md.

/* ------------------------------------------------------------------ the friends (the Studio's cast, new designs) */
// size: against the others; a friend at scale k is about 171 * size * k units tall (1000 units = the short side of the card's face).
export const CAST = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   size: 0.92, poo: '#683E22' },
  wombat:   { name: 'Cubby',     animal: 'Bear',     size: 0.96, poo: '#5C381E' },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  size: 0.90, poo: '#E27896' },
  goose:    { name: 'Honk',      animal: 'Goose',    size: 1.00, poo: '#688434' },
  cow:      { name: 'Patty',     animal: 'Cow',      size: 1.04, poo: '#62421E' },
  hippo:    { name: 'Propeller', animal: 'Hippo',    size: 1.12, poo: '#563A22' },
  bird:     { name: 'Splat',     animal: 'Pigeon',   size: 0.88, poo: '#ECE8DC' },
  elephant: { name: 'Dumpy',     animal: 'Elephant', size: 1.20, poo: '#644E28' },
  kengo:    { name: 'Kengo',     animal: 'Poop',     size: 0.92, poo: '#6B4527' },
};
export const CAST_IDS = Object.keys(CAST);

// Every pose the figures know, in the groups the picker shows. A pose is a moment of a movement; the moment a card uses by default is
// the Studio bridge's business (item.pt === null means "the best moment"), and a slider in the editor can move it.
export const POSE_GROUPS = [
  { id: 'stand', name: 'Standing about', poses: ['idle', 'wave', 'point', 'shrug', 'nod', 'bow', 'flex', 'hold', 'talk', 'shout', 'whisper', 'thinking', 'ponder'] },
  { id: 'glad', name: 'Glad', poses: ['cheer', 'laugh', 'love', 'hug', 'jump', 'hop', 'spin', 'dance1', 'dance2', 'dance3', 'dance4', 'dance5', 'tickle'] },
  { id: 'sorry', name: 'Not glad', poses: ['cry', 'gasp', 'wince', 'angry', 'tremble', 'hide', 'hurt', 'shake', 'faint', 'down', 'slip', 'sleep'] },
  { id: 'go', name: 'On the move', poses: ['walk', 'run', 'sneak', 'waddle', 'fall', 'land', 'rise', 'getup', 'push', 'throw', 'kick', 'hit', 'shove', 'take'] },
  { id: 'loo', name: 'Business', poses: ['squat', 'strain', 'fart', 'relief', 'sniff', 'sit', 'eat'] },
];
export const POSES = POSE_GROUPS.flatMap((g) => g.poses);
export const POSE_NAMES = { idle: 'Stand', dance1: 'Dance 1', dance2: 'Dance 2', dance3: 'Dance 3', dance4: 'Dance 4', dance5: 'Dance 5', getup: 'Get up', thinking: 'Think', down: 'Lie down', hold: 'Hold out', relief: 'Relief', take: 'Reach' };
export const poseName = (p) => POSE_NAMES[p] || p[0].toUpperCase() + p.slice(1);
// the face a friend pulls where the pose leaves it free (standing, walking, sitting, talking)
export const MOODS = ['happy', 'sad', 'angry', 'scared', 'smug', 'gross', 'manic'];

/* ------------------------------------------------------------------ stickers */
// clay: pressed by the Studio's art. cut: flat paper cut-outs drawn in 2D, sharp at any size. size: about how tall it is at scale 1, in units.
// tint: the colour may be changed (item.tint). anchor: 'foot' = (x, y) is the bottom middle, otherwise the middle. own: the colour it has when none is given.
// face: it can pull any of FACES (item.face); the one named is what it does when the card names none ('' = the face it was first modelled with).
export const FACES = [
  { id: 'happy', name: 'Happy' }, { id: 'laugh', name: 'Crying laughing' }, { id: 'love', name: 'In love' }, { id: 'cheeky', name: 'Cheeky' }, { id: 'smug', name: 'Smug' }, { id: 'sleepy', name: 'Sleepy' },
  { id: 'shock', name: 'Shocked' }, { id: 'sad', name: 'Sad' }, { id: 'angry', name: 'Angry' }, { id: 'sick', name: 'Queasy' }, { id: 'none', name: 'No face' },
];
export const FACE_NAME = Object.fromEntries(FACES.map((f) => [f.id, f.name]));
export const STICKER_GROUPS = [
  { id: 'poop', name: 'Poop', items: [
    { s: 'poo.classic', name: 'Picture-book poop', size: 100, tint: true, anchor: 'foot', face: 'happy' }, { s: 'poo.tiny', name: 'Tiny plop', size: 48, tint: true, anchor: 'foot', face: 'shock' }, { s: 'poo.giant', name: 'Giant swirl', size: 170, tint: true, anchor: 'foot', face: 'smug' },
    { s: 'poo.duo', name: 'Big one, little one', size: 92, tint: true, anchor: 'foot', face: 'love' }, { s: 'poo.log', name: 'Log', size: 60, tint: true, anchor: 'foot', face: 'sleepy' }, { s: 'poo.nuggets', name: 'Rabbit droppings', size: 72, tint: true, anchor: 'foot', face: 'cheeky' },
    { s: 'poo.corn', name: 'Corn on the plop', size: 96, tint: true, anchor: 'foot', face: 'laugh' }, { s: 'poo.sparkly', name: 'Sparkly', size: 108, tint: true, anchor: 'foot', face: 'love' }, { s: 'poo.gold', name: 'Solid gold', size: 106, tint: true, own: '#F2B632', anchor: 'foot', face: 'smug' },
    { s: 'poo.rainbow', name: 'Rainbow', size: 104, anchor: 'foot', face: 'happy' }, { s: 'poo.melting', name: 'Melting', size: 78, tint: true, anchor: 'foot', face: 'sick' }, { s: 'poo.dry', name: 'Dried out', size: 100, tint: true, own: '#B08A62', anchor: 'foot', face: 'angry' },
    { s: 'poo.flies', name: 'With flies', size: 124, tint: true, anchor: 'foot', face: 'sad' }, { s: 'poo.splat', name: 'Splat with a face', size: 120, tint: true, face: 'shock' }, { s: 'poo.wiggler', name: 'Wiggler', size: 122, tint: true, anchor: 'foot', face: 'cheeky' },
    { s: 'poo.heart', name: 'Heart', size: 94, tint: true, anchor: 'foot', face: 'love' }, { s: 'poo.nappy', name: 'In a nappy', size: 100, tint: true, anchor: 'foot', face: 'laugh' }, { s: 'poo.party', name: 'Party hat', size: 130, tint: true, anchor: 'foot', face: 'laugh' },
    { s: 'poo.royal', name: 'Royal', size: 106, tint: true, anchor: 'foot', face: 'smug' }, { s: 'poo.iced', name: 'Iced, with a cherry', size: 126, tint: true, anchor: 'foot', face: 'happy' }, { s: 'poo.cone', name: 'In a cone', size: 166, tint: true, anchor: 'foot', face: 'cheeky' },
    { s: 'poo.gift', name: 'With a bow', size: 108, tint: true, anchor: 'foot', face: 'happy' }, { s: 'poo.wrapped', name: 'Wrapped in loo roll', size: 99, tint: true, anchor: 'foot', face: 'shock' }, { s: 'poo.poorly', name: 'Poorly', size: 106, tint: true, anchor: 'foot', face: 'sick' },
    { s: 'poo.clever', name: 'Clever', size: 94, tint: true, anchor: 'foot', face: 'smug' }, { s: 'poo.blooming', name: 'In bloom', size: 130, tint: true, anchor: 'foot', face: 'happy' }, { s: 'poo.woolly', name: 'Woolly hat and scarf', size: 112, tint: true, anchor: 'foot', face: 'sleepy' },
    { s: 'poo.witchy', name: 'Witchy', size: 136, tint: true, anchor: 'foot', face: 'angry' },
    { s: 'pile.0', name: 'Small pile', size: 60, tint: true, face: '', anchor: 'foot' }, { s: 'pile.1', name: 'Pile', size: 90, tint: true, face: '', anchor: 'foot' }, { s: 'pile.2', name: 'Big pile', size: 130, tint: true, face: '', anchor: 'foot' },
    { s: 'pile.huge', name: 'Mountain', size: 420, tint: true, face: '', anchor: 'foot' }, { s: 'pellet', name: 'Pellet', size: 26, tint: true, face: 'none' }, { s: 'cube', name: 'Cube', size: 44, tint: true, face: '' },
    { s: 'splat.0', name: 'Splat', size: 70, tint: true }, { s: 'splat.1', name: 'Splat 2', size: 70, tint: true }, { s: 'splat.2', name: 'Splat 3', size: 70, tint: true }, { s: 'splat.3', name: 'Splat 4', size: 70, tint: true },
    { s: 'drop.0', name: 'Drop', size: 30, tint: true }, { s: 'drop.1', name: 'Drop 2', size: 30, tint: true }, { s: 'whiff', name: 'Whiff', size: 60 }, { s: 'steam', name: 'Steam', size: 60 }, { s: 'puff.0', name: 'Puff', size: 60 }, { s: 'puff.1', name: 'Puff 2', size: 60 }, { s: 'puff.2', name: 'Puff 3', size: 60 },
  ] },
  { id: 'things', name: 'Things', items: [
    { s: 'prop.toilet', name: 'Toilet', size: 190, anchor: 'foot' }, { s: 'prop.plunger', name: 'Plunger', size: 130, anchor: 'foot' }, { s: 'prop.roll', name: 'Toilet roll', size: 60, anchor: 'foot' }, { s: 'prop.chili', name: 'Chili', size: 60, anchor: 'foot' },
    { s: 'prop.donut', name: 'Donut', size: 50, anchor: 'foot' }, { s: 'prop.beans', name: 'Beans', size: 70, anchor: 'foot' }, { s: 'prop.cake', name: 'Cake', size: 110, anchor: 'foot' }, { s: 'prop.duck', name: 'Rubber duck', size: 60, anchor: 'foot' },
    { s: 'prop.bucket', name: 'Bucket', size: 90, anchor: 'foot' }, { s: 'prop.box', name: 'Box', size: 110, anchor: 'foot' }, { s: 'prop.flower', name: 'Flower', size: 90, anchor: 'foot' }, { s: 'prop.fly', name: 'Fly', size: 30 },
    { s: 'heart', name: 'Clay heart', size: 40 }, { s: 'star', name: 'Clay star', size: 40 }, { s: 'spark.0', name: 'Sparkle', size: 40 }, { s: 'spark.1', name: 'Sparkle 2', size: 40 }, { s: 'tear', name: 'Tear', size: 26 }, { s: 'sweat', name: 'Sweat', size: 26 },
    { s: 'zzz', name: 'Zzz', size: 50 }, { s: 'note', name: 'Note', size: 40 }, { s: 'shock', name: 'Shock', size: 50 }, { s: 'ha', name: 'Ha', size: 50 },
  ] },
  { id: 'party', name: 'Cut-outs', items: [
    { s: 'cut.balloon', name: 'Balloon', size: 260, tint: true }, { s: 'cut.balloons', name: 'Bunch of balloons', size: 320 }, { s: 'cut.bunting', name: 'Bunting', size: 120 }, { s: 'cut.streamer', name: 'Toilet roll streamer', size: 160 },
    { s: 'cut.gift', name: 'Present', size: 150, tint: true }, { s: 'cut.hat', name: 'Party hat', size: 110, tint: true }, { s: 'cut.candle', name: 'Candle', size: 110, tint: true }, { s: 'cut.crown', name: 'Crown', size: 90, tint: true },
    { s: 'cut.heart', name: 'Heart', size: 120, tint: true }, { s: 'cut.star', name: 'Star', size: 120, tint: true }, { s: 'cut.burst', name: 'Burst', size: 240, tint: true }, { s: 'cut.ribbon', name: 'Ribbon', size: 110, tint: true },
    { s: 'cut.frame', name: 'Frame', size: 400, tint: true }, { s: 'cut.arrow', name: 'Arrow', size: 80, tint: true }, { s: 'cut.confetti', name: 'Confetti', size: 300 }, { s: 'cut.flies', name: 'Flies', size: 160 },
    { s: 'cut.stink', name: 'Stink lines', size: 140, tint: true }, { s: 'cut.sun', name: 'Sun', size: 200, tint: true }, { s: 'cut.cloud', name: 'Cloud', size: 140, tint: true }, { s: 'cut.moon', name: 'Moon', size: 160, tint: true },
    { s: 'cut.flower', name: 'Flower', size: 120, tint: true }, { s: 'cut.leaf', name: 'Leaf', size: 90, tint: true }, { s: 'cut.snow', name: 'Snowflake', size: 90, tint: true }, { s: 'cut.tree', name: 'Fir tree', size: 300, tint: true },
    { s: 'cut.egg', name: 'Egg', size: 110, tint: true }, { s: 'cut.pumpkin', name: 'Pumpkin', size: 150 }, { s: 'cut.ghost', name: 'Ghost', size: 160 }, { s: 'cut.cap', name: 'Graduation cap', size: 110 },
    { s: 'cut.medal', name: 'Medal', size: 150, tint: true }, { s: 'cut.banner', name: 'Banner', size: 130, tint: true }, { s: 'cut.speech', name: 'Speech bubble', size: 220, tint: true }, { s: 'cut.thought', name: 'Thought bubble', size: 220, tint: true },
  ] },
];
export const STICKERS = Object.fromEntries(STICKER_GROUPS.flatMap((g) => g.items.map((i) => [i.s, { ...i, group: g.id }])));

/* ------------------------------------------------------------------ backdrops */
// A face's ground: bg = { id, colors: ['#rrggbb', ...], seed }. colors: how many the backdrop takes and what they are when a card
// gives none. 'none' leaves the paper bare (and a saved picture transparent). 'scene.*' are the Studio's sets (colors unused).
export const BACKDROPS = [
  { id: 'none', name: 'Bare paper', colors: [] },
  { id: 'color', name: 'One colour', colors: ['#F8BC34'] },
  { id: 'fade', name: 'Fade', colors: ['#3D9DC8', '#F6EBD6'] },
  { id: 'burst', name: 'Sunburst', colors: ['#F8BC34', '#F6D772'] },
  { id: 'stripes', name: 'Stripes', colors: ['#F0307F', '#F6EBD6'] },
  { id: 'slant', name: 'Slanted stripes', colors: ['#6CC08C', '#F6EBD6'] },
  { id: 'dots', name: 'Dots', colors: ['#F6EBD6', '#F0307F'] },
  { id: 'tiles', name: 'Bathroom tiles', colors: ['#BFE3E6', '#F6EBD6'] },
  { id: 'checks', name: 'Checks', colors: ['#432536', '#F6EBD6'] },
  { id: 'confetti', name: 'Confetti', colors: ['#F6EBD6', '#F0307F', '#F8BC34', '#3D9DC8', '#6CC08C'] },
  { id: 'hearts', name: 'Hearts', colors: ['#F3B3BC', '#F0307F'] },
  { id: 'stars', name: 'Night sky', colors: ['#2B1E4A', '#F8BC34'] },
  { id: 'poops', name: 'Little poops', colors: ['#F6EBD6', '#96603C'] },
  { id: 'roll', name: 'Toilet paper', colors: ['#FBF5E9', '#DCC6A2'] },
  { id: 'sky', name: 'Sky and clouds', colors: ['#7CC4E8', '#FFFFFF'] },
  { id: 'hill', name: 'Hill and sun', colors: ['#9ED8F0', '#6CC08C', '#F8BC34'] },
  { id: 'room', name: 'Wall and floor', colors: ['#BC97CC', '#73397A'] },
  { id: 'spot', name: 'Spotlight', colors: ['#2A1030', '#F8BC34'] },
  { id: 'border', name: 'Paper with a border', colors: ['#F6EBD6', '#F0307F'] },
  { id: 'paper', name: 'Wallpaper', colors: ['#E8D5B5', '#C98F5C'] },
  { id: 'rainbow', name: 'Rainbow', colors: ['#F6EBD6'] },
  { id: 'snow', name: 'Snow', colors: ['#3D9DC8', '#FFFFFF'] },
  { id: 'clay', name: 'Pricked clay', colors: ['#22707A'] },
  { id: 'scene.bathroom', name: 'The bathroom', colors: [] }, { id: 'scene.kitchen', name: 'The kitchen', colors: [] }, { id: 'scene.garden', name: 'The garden', colors: [] },
  { id: 'scene.sewer', name: 'The sewer', colors: [] }, { id: 'scene.tokyo', name: 'Tokyo', colors: [] }, { id: 'scene.forest', name: 'The forest', colors: [] },
  { id: 'scene.cave', name: 'The crystal cave', colors: [] }, { id: 'scene.space', name: 'Outer space', colors: [] }, { id: 'scene.stage', name: 'The theatre', colors: [] },
];
export const BACKDROP = Object.fromEntries(BACKDROPS.map((b) => [b.id, b]));

/* ------------------------------------------------------------------ lettering */
// The same thirty families The AI Book Generator offers (its src/kids/fonts.js), from Google Fonts, asked for only in the weights a
// family really has (asking for one it lacks makes the whole request fail). fallback: what stands in until it loads, or offline.
export const FONT_GROUPS = [
  { id: 'fun', name: 'Playful', fonts: [
    { name: 'Fredoka', w: [400, 600, 700], fallback: 'sans-serif' }, { name: 'Baloo 2', w: [400, 600, 800], fallback: 'sans-serif' }, { name: 'Grandstander', w: [400, 700, 900], fallback: 'sans-serif' }, { name: 'Sniglet', w: [400, 800], fallback: 'sans-serif' },
    { name: 'Chewy', w: [400], fallback: 'cursive' }, { name: 'Luckiest Guy', w: [400], fallback: 'cursive' }, { name: 'Lilita One', w: [400], fallback: 'sans-serif' }, { name: 'Titan One', w: [400], fallback: 'sans-serif' },
    { name: 'Bubblegum Sans', w: [400], fallback: 'cursive' }, { name: 'Henny Penny', w: [400], fallback: 'cursive' }, { name: 'Mouse Memoirs', w: [400], fallback: 'sans-serif' } ] },
  { id: 'hand', name: 'Handwritten', fonts: [
    { name: 'Patrick Hand', w: [400], fallback: 'cursive' }, { name: 'Schoolbell', w: [400], fallback: 'cursive' }, { name: 'Gaegu', w: [400, 700], fallback: 'cursive' }, { name: 'Kalam', w: [400, 700], fallback: 'cursive' },
    { name: 'Caveat', w: [400, 700], fallback: 'cursive' }, { name: 'Short Stack', w: [400], fallback: 'cursive' }, { name: 'Amatic SC', w: [400, 700], fallback: 'cursive' } ] },
  { id: 'plain', name: 'Easy to read', fonts: [
    { name: 'Andika', w: [400, 700], fallback: 'sans-serif' }, { name: 'Atkinson Hyperlegible', w: [400, 700], fallback: 'sans-serif' }, { name: 'Lexend', w: [400, 600, 700], fallback: 'sans-serif' }, { name: 'Nunito', w: [400, 700, 800], fallback: 'sans-serif' },
    { name: 'Quicksand', w: [400, 600, 700], fallback: 'sans-serif' }, { name: 'Comic Neue', w: [400, 700], fallback: 'cursive' }, { name: 'Mali', w: [400, 600, 700], fallback: 'cursive' } ] },
  { id: 'serif', name: 'Bookish', fonts: [
    { name: 'Literata', w: [400, 600, 700], fallback: 'serif' }, { name: 'Lora', w: [400, 600, 700], fallback: 'serif' }, { name: 'EB Garamond', w: [400, 600, 700], fallback: 'serif' }, { name: 'Merriweather', w: [400, 700], fallback: 'serif' },
    { name: 'Playfair Display', w: [400, 700, 900], fallback: 'serif' } ] },
];
export const FONTS = Object.fromEntries(FONT_GROUPS.flatMap((g) => g.fonts.map((f) => [f.name, { ...f, group: g.id }])));
export const FONT_DEFAULT = 'Fredoka';
// shapes a piece of lettering can sit on (item.box)
export const TEXT_BOXES = ['none', 'say', 'think', 'shout', 'plate', 'ribbon', 'burst', 'strip'];

/* ------------------------------------------------------------------ sizes and paper */
// w, h: the folded card as you hold it, front upright. fold: 'side' (opens like a book, spine on the left), 'top' (opens upward,
// spine on top), 'none' (a flat card: front and back only). Inches or millimetres as the size says.
export const SIZES = [
  { id: 'half-letter', name: 'Half Letter, tall', note: 'One Letter sheet folded once', unit: 'in', w: 5.5, h: 8.5, fold: 'side' },
  { id: 'half-letter-top', name: 'Half Letter, wide', note: 'One Letter sheet folded once, opens upward', unit: 'in', w: 8.5, h: 5.5, fold: 'top' },
  { id: 'quarter-letter', name: 'Quarter Letter', note: 'One Letter sheet, printed on one side, folded twice', unit: 'in', w: 4.25, h: 5.5, fold: 'side' },
  { id: 'a7', name: '5 x 7 (A7 envelope)', note: 'Cut from one sheet, folded once', unit: 'in', w: 5, h: 7, fold: 'side' },
  { id: 'a7-top', name: '7 x 5, wide', note: 'Cut from one sheet, opens upward', unit: 'in', w: 7, h: 5, fold: 'top' },
  { id: 'a6', name: '4.5 x 6.25 (A6 envelope)', note: 'Cut from one sheet, folded once', unit: 'in', w: 4.5, h: 6.25, fold: 'side' },
  { id: 'a2', name: '4.25 x 5.5 (A2 envelope)', note: 'Cut from one sheet, folded once', unit: 'in', w: 4.25, h: 5.5, fold: 'side' },
  { id: 'square', name: 'Square 5 x 5', note: 'Cut from one sheet, folded once', unit: 'in', w: 5, h: 5, fold: 'side' },
  { id: 'a5', name: 'A5, tall', note: 'One A4 sheet folded once', unit: 'mm', w: 148.5, h: 210, fold: 'side' },
  { id: 'a5-top', name: 'A5, wide', note: 'One A4 sheet folded once, opens upward', unit: 'mm', w: 210, h: 148.5, fold: 'top' },
  { id: 'a6-iso', name: 'A6', note: 'Half an A4 sheet folded once, or a whole one printed on one side and folded twice', unit: 'mm', w: 105, h: 148.5, fold: 'side' },
  { id: 'dl', name: 'DL, tall', note: 'Cut from one A4 sheet, folded once', unit: 'mm', w: 99, h: 210, fold: 'side' },
  { id: 'post-4x6', name: 'Postcard 4 x 6', note: 'Flat, front and back', unit: 'in', w: 6, h: 4, fold: 'none' },
  { id: 'post-5x7', name: 'Flat card 5 x 7', note: 'Flat, front and back', unit: 'in', w: 5, h: 7, fold: 'none' },
  { id: 'post-a6', name: 'Postcard A6', note: 'Flat, front and back', unit: 'mm', w: 148.5, h: 105, fold: 'none' },
  { id: 'custom', name: 'My own size', note: 'Any width, height and fold', unit: 'in', w: 5, h: 7, fold: 'side' },
];
export const SIZE = Object.fromEntries(SIZES.map((s) => [s.id, s]));
export const SIZE_DEFAULT = 'half-letter';
export const PAPERS = [
  { id: 'letter', name: 'Letter', unit: 'in', w: 8.5, h: 11 },
  { id: 'a4', name: 'A4', unit: 'mm', w: 210, h: 297 },
  { id: 'legal', name: 'Legal', unit: 'in', w: 8.5, h: 14 },
  { id: 'tabloid', name: 'Tabloid 11 x 17', unit: 'in', w: 11, h: 17 },
  { id: 'a3', name: 'A3', unit: 'mm', w: 297, h: 420 },
  { id: 'exact', name: 'Card stock cut to size', unit: 'in', w: 0, h: 0 },      // the sheet is exactly the card laid open
];
export const MM = 25.4;
export const inches = (v, unit) => (unit === 'mm' ? v / MM : v);

/* ------------------------------------------------------------------ what a card sounds like when it is opened */
// The owner, 2026-12-31: a shared card floats in the air, "then when you click it - it opens and plays sounds". card.sound is one of
// these ids; js/view makes every one of them out of nothing (no sound files). About how long each lasts is the view module's business.
export const SOUNDS = [
  { id: 'fanfare', name: 'Toot fanfare' },
  { id: 'birthday', name: 'Birthday toots' },          // the tune everybody knows (long out of copyright), played on farts
  { id: 'plop', name: 'Plop, plop, flush' },
  { id: 'choir', name: 'Heavenly choir, one toot' },
  { id: 'party', name: 'Party horn and squeaks' },
  { id: 'cheer', name: 'A small crowd goes wild' },
  { id: 'sad', name: 'Sad trombone' },
  { id: 'kiss', name: 'Kiss and a happy sigh' },
  { id: 'spooky', name: 'Creaky door, ghostly toot' },
  { id: 'jingle', name: 'Sleigh bells and toots' },
  { id: 'lullaby', name: 'Music box' },
  { id: 'drumroll', name: 'Drum roll, then splat' },
  { id: 'none', name: 'Silence' },
];
export const SOUND = Object.fromEntries(SOUNDS.map((s) => [s.id, s]));
export const SOUND_DEFAULT = 'fanfare';

/* ------------------------------------------------------------------ what a card is for, and colours */
export const OCCASIONS = [
  { id: 'birthday', name: 'Birthday' }, { id: 'thanks', name: 'Thank you' }, { id: 'love', name: 'Love' }, { id: 'getwell', name: 'Get well' }, { id: 'congrats', name: 'Well done' },
  { id: 'sorry', name: 'Sorry' }, { id: 'thinking', name: 'Thinking of you' }, { id: 'baby', name: 'New baby' }, { id: 'home', name: 'New home' }, { id: 'luck', name: 'Good luck' },
  { id: 'bye', name: 'Goodbye' }, { id: 'school', name: 'Graduation' }, { id: 'work', name: 'Work' }, { id: 'parents', name: 'Mum and Dad' }, { id: 'winter', name: 'Winter holidays' },
  { id: 'spooky', name: 'Halloween' }, { id: 'spring', name: 'Spring' }, { id: 'newyear', name: 'New year' }, { id: 'invite', name: 'Invitations' }, { id: 'any', name: 'No reason at all' },
];
// the house clay colours first, then poo
export const PALETTE = ['#432536', '#F6EBD6', '#FFFFFF', '#F0307F', '#E07A93', '#F3B3BC', '#D93A32', '#E27B3A', '#F8BC34', '#A9C64C', '#6CC08C', '#5D9C52', '#1E9196', '#3D9DC8', '#7CC4E8', '#73397A', '#BC97CC', '#2B1E4A',
  '#6B3B26', '#96603C', '#C98F5C', '#DCC6A2', '#75808C', '#000000'];
export const POO_COLORS = ['#683E22', '#4A2A16', '#8A5630', '#C98F5C', '#688434', '#E27896', '#ECE8DC', '#F8BC34', '#D93A32', '#3D9DC8', '#73397A', '#1B1B1B'];
