// Every shared name and number. Mine (the orchestrator's): builders import from here and do not retype. See CONTRACT.md.
export const TITLE = 'P(doom)';
export const DT = 1 / 60;

export const PLAYER = { who: 'kengo', r: 16, h: 60, eye: 44, step: 20, run: 520, walk: 260, accel: 0.25, slide: 0.35, turn: 2.6, gravity: 900, bob: 6, use: 64, clean: 100, cleanMax: 150, coatMax: 150 };

export const SKILLS = [
  { id: 1, name: 'Easy', hurt: 0.6, ammo: 1.75 },
  { id: 2, name: 'Normal', hurt: 1, ammo: 1.25 },
  { id: 3, name: 'Messy', hurt: 1.4, ammo: 1 },
];

// colours of poop, as [r, g, b] 0..1; TINTS[i] is what `tint: i` means everywhere
export const TINTS = [
  [0.42, 0.26, 0.13],   // 0 plain brown
  [0.30, 0.18, 0.09],   // 1 dark
  [0.58, 0.40, 0.18],   // 2 mustard (the cow, the soft-serve)
  [0.36, 0.40, 0.14],   // 3 green (gas, the goose)
  [0.74, 0.58, 0.20],   // 4 gold (the Golden Toilet)
];

export const AMMO = {
  nuggets: { name: 'Nuggets', max: 200, start: 50 },
  scoops: { name: 'Scoops', max: 50, start: 0 },
  logs: { name: 'Logs', max: 50, start: 0 },
  gas: { name: 'Gas', max: 300, start: 0 },
};

// Our own arsenal: every one works differently. rate: shots a second; damage: clean taken from a friend a poop (rolled between
// the two); count: poops a shot; spread in radians; speed units/s; arc: gravity on the shot (0 flies straight); size: the splat it
// leaves, in units across; use: ammo a shot.
export const WEAPONS = [
  null,
  { id: 1, key: 'mitts', name: 'Bare Mitts', what: 'a handful flung by hand, in an arc: weak, never runs out', ammo: null, use: 0, rate: 2.5, damage: [8, 12], count: 1, spread: 0.03, speed: 640, arc: 520, size: 26, tint: 0 },
  { id: 2, key: 'squeezy', name: 'Squeezy', what: 'a squeezy sauce bottle: a tidy straight nugget a squeeze; hold the squeeze for one fat squirt', ammo: 'nuggets', use: 1, rate: 4, damage: [10, 14], count: 1, spread: 0.015, speed: 1400, arc: 0, size: 22, tint: 0, charge: { time: 1.0, use: 3, damage: [50, 60], size: 52 } },
  { id: 3, key: 'bucket', name: 'Bucket Blaster', what: 'a bucket on a plunger handle: six scoops in a wide fan that soon drop; shoves friends back; for close work', ammo: 'scoops', use: 1, rate: 1.2, damage: [9, 13], count: 6, spread: 0.14, speed: 1100, arc: 260, size: 26, tint: 0, push: 140 },
  { id: 4, key: 'softserve', name: 'Soft Serve', what: 'an ice-cream gun with a crank: a fast wobbly stream that arcs like a hose, so you walk it onto them', ammo: 'nuggets', use: 1, rate: 12, damage: [6, 9], count: 1, spread: 0.03, speed: 900, arc: 340, size: 20, tint: 2 },
  { id: 5, key: 'logger', name: 'Log Launcher', what: 'a toilet-roll tube on the shoulder: a log that bounces and rolls, and bursts on a friend or when its time is up (you too, if you stand near)', ammo: 'logs', use: 1, rate: 1.1, damage: [30, 40], count: 1, spread: 0, speed: 640, arc: 700, size: 100, tint: 1, bounce: 0.45, fuse: 1.6, burst: { radius: 140, damage: 120, drops: 40 } },
  { id: 6, key: 'horn', name: 'Honker', what: 'a brass horn with a rubber bulb: puffs of green cloud that drift, hang for a while and cover whoever stands in them', ammo: 'gas', use: 1, rate: 8, damage: [0, 0], count: 1, spread: 0.08, speed: 380, arc: 0, size: 30, tint: 3, cloud: { life: 2.5, radius: 44, persecond: 30 } },
  { id: 7, key: 'throne', name: 'The Golden Toilet', what: 'a small golden toilet held in both arms: pull the chain and it heaves out one golden glob; where that lands a wave rolls out across the floor', ammo: 'gas', use: 50, rate: 0.5, damage: [60, 80], count: 1, spread: 0, speed: 560, arc: 300, size: 120, tint: 4, wave: { radius: 420, time: 1.2, damage: [80, 250], drops: 80 } },
];

// The eight friends you fight (Kengo is you). clean: how much poop until they flop; wince: chance a hit stops them a moment.
// `how` tells GAME what sets each apart; `shot` is what they throw (a thing name for its sprite).
export const FRIENDS = {
  rabbit:   { name: 'Bun-Bun',   clean: 25,   speed: 250, r: 14, h: 44, wince: 0.8,  tint: 0, how: 'hops in fast in zigzags and slaps up close; never throws; comes in packs', melee: [6, 12] },
  penguin:  { name: 'Squirt',    clean: 45,   speed: 110, r: 16, h: 50, wince: 0.7,  tint: 0, how: 'waddles; lobs a slow round poop in an arc; the common one', shot: 'shot_blob', shotSpeed: 420, arc: 300, damage: [8, 14] },
  goose:    { name: 'Honk',      clean: 60,   speed: 130, r: 16, h: 64, wince: 0.6,  tint: 3, how: 'stands back, stretches its neck and spits a fast straight green one; backs off to keep its distance', shot: 'shot_spit', shotSpeed: 900, arc: 0, damage: [12, 18] },
  bird:     { name: 'Splat',     clean: 55,   speed: 200, r: 14, h: 40, wince: 0.5,  tint: 0, flies: true, how: 'flies at head height, swoops over you and drops one from above; hard to hit', shot: 'shot_blob', shotSpeed: 0, arc: 900, damage: [10, 16] },
  cow:      { name: 'Patty',     clean: 140,  speed: 120, r: 22, h: 64, wince: 0.4,  tint: 2, how: 'plods; throws three flat pats in a fan; slow to wind up', shot: 'shot_pat', shotSpeed: 620, arc: 0, count: 3, fan: 0.24, damage: [9, 15] },
  wombat:   { name: 'Cubby',     clean: 220,  speed: 170, r: 22, h: 56, wince: 0.25, tint: 1, how: 'a tank: lowers its head and charges in a straight line, then has to stop and turn; sidestep it', melee: [15, 30], charge: 500 },
  elephant: { name: 'Dumpy',     clean: 500,  speed: 100, r: 30, h: 84, wince: 0.1,  tint: 0, big: true, how: 'a hose: sprays a stream from the trunk, eight quick ones sweeping across; stomps when you are close', shot: 'shot_blob', shotSpeed: 820, arc: 120, burstOf: 8, damage: [5, 9], stomp: [15, 25] },
  hippo:    { name: 'Propeller', clean: 1500, speed: 90,  r: 38, h: 96, wince: 0.03, tint: 1, big: true, boss: true, how: 'the last one: spins its tail and sprays a ring of poop all round, lobs big bursting ones from far, stomps near; the level ends when it flops', shot: 'shot_big', shotSpeed: 520, arc: 400, damage: [12, 20], burst: { radius: 96, damage: 50 }, stomp: [20, 40] },
};

export const KEYS = ['red', 'yellow', 'blue'];

// What can be picked up. give: what it adds. Names are also thing types and sprite frames in the things sheet.
export const PICKUPS = {
  roll:        { name: 'a toilet roll', give: { clean: 15 } },
  rolls:       { name: 'a pack of rolls', give: { clean: 40 } },
  shower:      { name: 'a hot shower', give: { clean: 150, over: true } },             // right up to cleanMax
  patch:       { name: 'a coat patch', give: { coat: 25 } },
  raincoat:    { name: 'a raincoat', give: { coat: 100 } },                            // a coat soaks up half of every hit while it lasts
  umbrella:    { name: 'an umbrella hat', give: { coat: 150, over: true } },
  key_red:     { name: 'the red key', give: { key: 'red' } },
  key_yellow:  { name: 'the yellow key', give: { key: 'yellow' } },
  key_blue:    { name: 'the blue key', give: { key: 'blue' } },
  nuggets:     { name: 'a cup of nuggets', give: { ammo: { nuggets: 10 } } },
  nuggets_box: { name: 'a box of nuggets', give: { ammo: { nuggets: 50 } } },
  scoops:      { name: 'four scoops', give: { ammo: { scoops: 4 } } },
  scoops_tub:  { name: 'a tub of scoops', give: { ammo: { scoops: 20 } } },
  log:         { name: 'a log', give: { ammo: { logs: 1 } } },
  logs_crate:  { name: 'a crate of logs', give: { ammo: { logs: 5 } } },
  gas:         { name: 'a can of gas', give: { ammo: { gas: 20 } } },
  gas_tank:    { name: 'a tank of gas', give: { ammo: { gas: 100 } } },
  bumbag:      { name: 'a bum bag', give: { carry: 1.5, ammo: { nuggets: 20, scoops: 6, logs: 2, gas: 20 } } }, // you can carry half as much again
  w_squeezy:   { name: 'the Squeezy', give: { weapon: 2, ammo: { nuggets: 20 } } },
  w_bucket:    { name: 'the Bucket Blaster', give: { weapon: 3, ammo: { scoops: 8 } } },
  w_softserve: { name: 'the Soft Serve', give: { weapon: 4, ammo: { nuggets: 20 } } },
  w_logger:    { name: 'the Log Launcher', give: { weapon: 5, ammo: { logs: 2 } } },
  w_horn:      { name: 'the Honker', give: { weapon: 6, ammo: { gas: 40 } } },
  w_throne:    { name: 'the Golden Toilet', give: { weapon: 7, ammo: { gas: 40 } } },
  sauce:       { name: 'hot sauce', give: { power: 'sauce', time: 20 } },              // your poops do double
  boots:       { name: 'rubber boots', give: { power: 'boots', time: 45 } },           // muck and bleach do not hurt
  fresh:       { name: 'air freshener', give: { power: 'fresh', time: 20 } },          // nothing sticks to you
  skates:      { name: 'roller skates', give: { power: 'skates', time: 15 } },         // 1 v 1 only: a third faster
  steam:       { name: 'a cloud of steam', give: { power: 'steam', time: 15 } },       // 1 v 1 only: hard to see
  plan:        { name: 'the cleaner\'s plan', give: { map: true } },                   // the whole map is seen
};

// Things that just stand there. solid: blocks bodies (radius r). light: [r, g, b, radius] a point light. hang: from the ceiling.
export const DECOR = {
  lamp_floor:   { r: 10, solid: true, light: [1.0, 0.85, 0.55, 220] },
  lamp_tall:    { r: 10, solid: true, light: [1.0, 0.9, 0.7, 300] },
  lamp_hang:    { r: 8, hang: true, light: [1.0, 0.95, 0.8, 260] },
  bulb_red:     { r: 6, hang: true, light: [1.0, 0.25, 0.2, 200] },
  bulb_blue:    { r: 6, hang: true, light: [0.3, 0.5, 1.0, 200] },
  bulb_green:   { r: 6, hang: true, light: [0.35, 1.0, 0.45, 200] },
  candle:       { r: 6, light: [1.0, 0.7, 0.3, 120] },
  toilet:       { r: 18, solid: true },
  sink:         { r: 16, solid: true },
  bin:          { r: 12, solid: true },
  mop_bucket:   { r: 14, solid: true },
  cone:         { r: 10, solid: true },
  plant:        { r: 12, solid: true },
  roll_stack:   { r: 14, solid: true },
  crate:        { r: 20, solid: true },
  duck:         { r: 8 },
  plunger:      { r: 6 },
  puddle:       { r: 0 },
  pipe_drip:    { r: 0, hang: true },
  potty:        { r: 14, solid: true, clean: 20, burst: { radius: 128, damage: 128, drops: 50 } }, // a full potty: pops when hit
};

// Sprites that are not things you place: shots in flight, puffs, splashes.
export const FX = ['shot_nugget', 'shot_blob', 'shot_spit', 'shot_pat', 'shot_big', 'shot_log', 'shot_gold', 'cloud0', 'cloud1', 'cloud2', 'cloud3', 'splash0', 'splash1', 'splash2', 'splash3', 'puff0', 'puff1', 'puff2',
  // 1 v 1: the plate under a thing that comes back, with so many of its eight lamps lit
  'pad0', 'pad1', 'pad2', 'pad3', 'pad4', 'pad5', 'pad6', 'pad7', 'pad8'];

// every thing type a level may place
export const THINGS = ['player', 'spot', ...Object.keys(FRIENDS), ...Object.keys(PICKUPS), ...Object.keys(DECOR)];

// Texture names. ART may add more (and must tell me); it may not drop or rename these.
export const TEX = {
  walls: [
    // tiles and plain walls
    'tile_white', 'tile_blue', 'tile_mint', 'tile_pink', 'tile_yellow', 'tile_check', 'tile_grubby', 'tile_band',
    'plaster_cream', 'plaster_mint', 'plaster_peach', 'paper_ducks', 'paper_stripes',
    'brick_red', 'brick_yellow', 'brick_grey', 'block_white', 'concrete', 'concrete_stain',
    'wood_plank', 'wood_panel', 'cardboard',
    // works
    'metal_panel', 'metal_rivet', 'metal_rust', 'metal_yellow', 'pipes_across', 'pipes_up', 'boiler', 'gauges', 'vent',
    'sewer_brick', 'sewer_slime', 'drain_pipe',
    // furniture as walls
    'stall', 'mirror', 'sinks', 'urinals', 'towels', 'washer', 'dryer', 'shelves', 'fridge', 'oven', 'cupboards', 'lockers', 'crates',
    'curtain_red', 'gold_tile', 'throne_wall',
    // signs and pictures
    'poster_wash', 'poster_flush', 'poster_wet', 'sign_exit', 'sign_staff', 'sign_arrow', 'clock',
    // doors, tracks, steps, switches
    'door_wood', 'door_metal', 'door_stall', 'door_red', 'door_yellow', 'door_blue', 'door_exit', 'doortrack', 'lift_side', 'step_edge', 'step_wood', 'step_metal',
    'switch_off', 'switch_on', 'switch_exit', 'switch_exit_on', 'lamp_wall', 'tile_crack',
    // see-through
    'bars', 'grate', 'window_frame', 'chain_fence',
  ],
  flats: [
    'floor_check', 'floor_white', 'floor_blue', 'floor_lino', 'floor_wood', 'floor_concrete', 'floor_metal', 'floor_grate', 'floor_carpet', 'floor_mat', 'floor_dirt', 'floor_gold', 'floor_drain',
    'ceil_plaster', 'ceil_panel', 'ceil_light', 'ceil_pipes', 'ceil_concrete', 'ceil_wood',
    'muck', 'bleach', 'water', 'foam',
    'sky',
  ],
};
// which switch texture a pressed switch turns into
export const SWITCHED = { switch_off: 'switch_on', switch_on: 'switch_off', switch_exit: 'switch_exit_on' };
export const SKIES = ['day', 'dusk', 'night'];
export const MUSIC = ['title', 'inter', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'flop', 'clear'];
