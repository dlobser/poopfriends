// The Runs (the Poop Friends rhythm race): what exists in the game. Numbers every module agrees on (see ../../CONTRACT.md; the engine it
// was copied from is described in ../../ENGINE.md and ../../PUZZLE.md). Owned by the main session. Agents: read it, do not edit it; ask in your report.
//
// Units: 1 unit = 1 px on the 1600 x 900 sheet. x right, y DOWN on the sheet. Along the track everything is counted in BEATS of the song.

export const VIEW = { w: 1600, h: 900 };      // LIVE: main sets it to the window's shape (1600 x 900 lying down, 900 x 1035..2000 upright). Read VIEW.w / VIEW.h when you need them, never keep a copy

/* ------------------------------------------------------------------ the race */
// The track is measured in beats: a runner who never trips covers one beat of track for every beat of the song, so everything on the
// track arrives exactly on a beat (or a half). A trip stops a runner for a whole number of beats and a boost carries them a whole number
// further, so they stay on the grid whatever happens. Lanes: 0 the far one (highest on the screen), 1 the middle, 2 the near one.
export const RACE = Object.freeze({
  lanes: 3, startLane: 1,
  lead: 8,              // beats of open track before the first thing on it
  countIn: 4,           // beats counted in before beat 0 (the race clock starts at minus this many beats)
  finishTail: 8,        // the finish line is this many beats before the end of the song
  jump: 0.86,           // beats in the air, from the press
  jumpClear: [0.06, 0.84],      // a jump clears what lies between these beats after the press
  switch: 0.22,         // beats a lane change takes; the runner counts as in the new lane after half of it
  trip: 1,              // beats stopped after running into something (then `tripSafe` beats nothing can hurt them)
  slip: 2,              // beats stopped after stepping in a poo
  tripSafe: 0.75,
  boost: 1,             // beats of track gained by a boost (it takes `boost` beats, at double speed, and nothing can hurt them meanwhile)
  boostClean: 2,        // ... if the boost itself was pressed on the beat
  clean: 0.075,         // seconds: a press this close to a half-beat is CLEAN
  near: 0.14,           // seconds: this close is merely fine (no reward, the streak holds)
  gutClean: 0.125,      // gut gained by a clean press that did something (a lane change or a jump); the gut is full at 1
  gutSnack: 0.25,
  gutBehind: 1.5,       // whoever is behind gains this many times as much
  boostCost: 1,         // a boost needs a full gut and empties it
  dropCost: 0.5,        // dropping a poo for the other runner needs half a gut
  dropAhead: 2,         // it lands on their track at least this many beats ahead of them, in the lane the dropper is in
  streak: 8,            // clean presses in a row for a "streak" call-out; each further one counts double towards the score
  maxGap: 16,           // beats: the lead is capped here (the one behind is carried along)
});

// What can lie on the track. lane: one lane, or 'all' (right across). jump: can be jumped. Sizes in units for a lane 110 units deep.
export const THINGS = {
  block: { lane: 'one', jump: false, w: 90,  h: 190, hurts: 'trip', name: 'a stack of toilet rolls' },      // tall: change lane
  low:   { lane: 'one', jump: true,  w: 110, h: 60,  hurts: 'trip', name: 'a plunger lying across the lane' },
  wall:  { lane: 'all', jump: true,  w: 80,  h: 70,  hurts: 'trip', name: 'a pipe across all three lanes' },      // jump it
  snack: { lane: 'one', jump: false, w: 60,  h: 60,  hurts: null,   name: 'a snack: beans, chili or a donut (fills the gut)' },
  poo:   { lane: 'one', jump: true,  w: 80,  h: 50,  hurts: 'slip', name: 'what the other runner left for you' },
};
export const THING_IDS = Object.keys(THINGS);

/* ------------------------------------------------------------------ the songs (the audio module makes them, with the exact times) */
// level: how busy the track is (1 gentle .. 3 a handful). beats: the length of the race's song, without the count-in.
export const SONGS = {
  trot:   { name: 'The Trot',   bpm: 100, beats: 112, level: 1, theme: 'garden',   text: 'Gentle. Learn the ropes.' },
  dash:   { name: 'The Dash',   bpm: 120, beats: 144, level: 2, theme: 'bathroom', text: 'Brisk. Things in pairs.' },
  sprint: { name: 'The Sprint', bpm: 138, beats: 176, level: 3, theme: 'sewer',    text: 'Urgent. You know the feeling.' },
};
export const SONG_IDS = Object.keys(SONGS);

/* ------------------------------------------------------------------ the friends (as in the other games; who you run as changes nothing but the look) */
export const ANIMALS = {
  rabbit:   { name: 'Bun-Bun',   animal: 'Rabbit',   poo: { color: [104, 62, 34] } },
  wombat:   { name: 'Cubby',     animal: 'Wombat',   poo: { color: [92, 56, 30] } },
  penguin:  { name: 'Squirt',    animal: 'Penguin',  poo: { color: [226, 120, 150] } },
  goose:    { name: 'Honk',      animal: 'Goose',    poo: { color: [104, 132, 52] } },
  cow:      { name: 'Patty',     animal: 'Cow',      poo: { color: [98, 66, 30] } },
  hippo:    { name: 'Propeller', animal: 'Hippo',    poo: { color: [86, 58, 34] } },
  bird:     { name: 'Splat',     animal: 'Pigeon',   poo: { color: [236, 232, 220] } },
  elephant: { name: 'Dumpy',     animal: 'Elephant', poo: { color: [100, 78, 40] } },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const PLAYER_COLORS = [[240, 34, 122], [40, 154, 156]];      // player 1 hot pink, player 2 teal

/* ------------------------------------------------------------------ places: each is a long corridor to run down */
export const THEMES = {
  bathroom: { name: 'The hallway',  wall: true,  sky: [[86, 200, 194], [213, 196, 168]], dirt: [208, 124, 132], crust: [244, 238, 224], key: [1.00, 0.95, 0.86] },
  kitchen:  { name: 'The kitchen',  wall: true,  sky: [[250, 188, 52], [233, 221, 198]], dirt: [186, 128, 86],  crust: [240, 34, 122],  key: [1.00, 0.93, 0.80] },
  garden:   { name: 'The garden',   wall: false, sky: [[120, 196, 214], [246, 226, 190]], dirt: [140, 86, 54],  crust: [120, 176, 74],  key: [1.00, 0.97, 0.90] },
  sewer:    { name: 'The sewer',    wall: true,  sky: [[40, 96, 100], [70, 30, 68]],     dirt: [98, 54, 35],    crust: [86, 200, 194],  key: [0.86, 0.96, 1.00] },
};
export const THEME_IDS = Object.keys(THEMES);

/* ------------------------------------------------------------------ the keys (KeyboardEvent.code); the UI may let the player change them */
// What a player can press: 'up' / 'down' (a lane further away / nearer), 'jump', 'boost' (needs a full gut), 'drop' (a poo for the other runner).
// Two players on one keyboard use Poofighter's two hands. One player may use either hand, or the arrows.
export const KEYS = [
  { up: 'KeyE', down: 'KeyD', jump: 'KeyA', boost: 'KeyF', drop: 'KeyS' },
  { up: 'KeyI', down: 'KeyK', jump: 'Semicolon', boost: 'KeyL', drop: 'KeyJ' },
];
export const KEYS_SOLO = { up: 'ArrowUp', down: 'ArrowDown', jump: 'Space', boost: 'ArrowRight', drop: 'ArrowLeft' };      // one player: these work as well

/* ------------------------------------------------------------------ every picture the game asks the art for */
// Things on the track are anchored at the middle of their bottom edge (where they stand on the lane). White things are tinted when drawn.
export const SPRITES = [
  'thing.block', 'thing.block.hit',                // a stack of toilet rolls, 90 x 190; .hit: toppling
  'thing.low', 'thing.low.hit',                    // a plunger lying across the lane, 110 x 60
  'thing.wall', 'thing.wall.hit',                  // one lane's length of a fat pipe lying across the track: 80 x 70, drawn once in each lane so the runner passes between the pieces in depth
  'snack.beans', 'snack.chili', 'snack.donut',     // 60 x 60, floating a little above the lane, a small face each
  'thing.poo', 'thing.poo.hit',                    // a fresh one, 80 x 50, pale so the dropper's colour tints it; .hit: trodden flat with a skid
  'finish.arch',                                   // the finish: a clay arch over all three lanes with a chequered ribbon, 260 x 520, anchor the middle of its bottom
  'finish.stall', 'finish.door',                   // the only free toilet: a little cubicle with a toilet in it, 300 x 420, anchor the middle of its bottom; and its door (140 x 300, anchor its hinge side's middle) that slams shut
  'finish.sign',                                   // "OCCUPIED" turned to on the door: a small red tab, 90 x 40
  'finish.mat',                                    // the doormat in front of the stall, lying flat on the lane, 220 x 60, anchor its middle (where the loser has the accident)
  'beat', 'beat.bar',                              // a stud set in the lane at every beat, 26 across (it will be pulsed); a wider stripe at every fourth, 110 x 14
  'divider',                                       // the slab between the two floors: 1700 x 56, anchor the middle, clay in cross-section with a few pipe ends
  'gap.tag',                                       // a small clay tag the lead is written on: 150 x 60
  'shadow',                                        // a soft dark oval for under feet and things, 160 x 40
  'splat.0', 'splat.1', 'splat.2', 'splat.3',      // smears, white
  'drop.0', 'drop.1',                              // a flying droplet, white
  'puff.0', 'puff.1', 'puff.2',                    // dust / gas, white
  'spark.0', 'spark.1', 'star',                    // a little clay star and a ring, white; a toilet roll (the game's star)
  'note', 'sweat', 'stink',                        // little effects, about 50 across
];
