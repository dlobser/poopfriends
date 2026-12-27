// Shared numbers for Flushed: the climb. World units are level pixels, y DOWN, origin at the top-left of the LEVEL.
// The level is exactly as wide as the view (no sideways scrolling) and several views tall.
export const VW = 1280, VH = 720;                       // the LEVEL's width, and the view when it lies down (round 6: read VIEW for the view)
/** ROUND 6: the view, in level px. LIVE: main.js changes it when the window changes shape, so read it where you use it and never keep a copy.
 *  Lying down { w: 1280, h: 720 }: the whole width, as always. Upright (a phone held up) about { w: 640, h: 1385 }: cam.x pans across the level. */
export const VIEW = { w: VW, h: VH, upright: false };
export const CELL = 4, GW = VW / CELL;                   // the clay grid: 320 cells wide; its height is level.H / CELL
export const RELIEF = 40;                                // px of height that 1.0 in a relief image's alpha stands for
export const HERO = { w: 30, h: 54 };                    // collision box; position is the middle of the feet
export const GUT = 8;                                    // slots in the gut
export const HEARTS = 4;                                 // full health
export const MAT = { NONE: 0, POO: 1, SET: 128 };        // ids 2..127 are the level's materials; SET | m = set poop made from material m
// sRGB 0..1. skin = the pressed outer face, flesh / flesh2 = what a fresh cut shows (rim, then deeper).
// tough = how many times longer it takes to eat than soft clay.
export const POO = { name: 'poo', skin: [0.37, 0.21, 0.12], flesh: [0.47, 0.29, 0.16], flesh2: [0.29, 0.15, 0.08], tough: 1 };
// What the hero can do (measured in world.js). Keep ledge-to-ledge rises at 88 px or less, gaps at 120 px or less.
export const MOVE = { run: 240, jumpV: 568, gUp: 1560, gFall: 2150, apex: 98, step: 8 };
// Liquids. tint = sRGB colour of the body of the liquid, hurt = hearts lost per second inside it.
// ROUND 7: look = how the renderer draws it ('water' clear and rippled, 'bleach' pale and fizzing, 'oil' dark and glossy with slow pale
// swirls and fat bubbles); slow = how much of his speed he keeps in it (1 when left out); lifts = it blows bubbles he can ride.
export const POOLS = {
  water:  { tint: [0.10, 0.52, 0.55], hurt: 0, look: 'water' },
  bleach: { tint: [0.80, 0.93, 0.55], hurt: 1, look: 'bleach' },
  oil:    { tint: [0.09, 0.06, 0.12], tint2: [0.80, 0.74, 0.92], hurt: 0, look: 'oil', slow: 0.5, lifts: true },      // tint2: the pale swirls
};
// ROUND 4 frames (baked since 2026-12-25; also part of FRAMES below).
export const FRAMES_R4 = [
  // Thrown things, about 52 px, anchor = centre: what enemies lob, what the monkey flings, what he pulls from behind his back
  'suds', 'dung', 'toss.banana', 'toss.coconut', 'toss.boot', 'toss.fish', 'toss.pie',
  'exit.shut',                              // the way out with its lid on (same size and anchor as 'exit'): shown until the boss is beaten
  // The boss: a monkey about 400 px tall (5x the hero). Anchor = the middle of the bottom. Each frame also has hx, hy (the throwing
  // hand, relative to the anchor), bx, by (the butt) and s (world px per atlas px: it may be baked small and drawn bigger).
  'monkey.sit0', 'monkey.sit1', 'monkey.squat', 'monkey.pick', 'monkey.wind', 'monkey.throw', 'monkey.reach', 'monkey.hurt',
  'monkey.roar', 'monkey.jump', 'monkey.out',
];
// ROUND 5 frames (baked, and part of FRAMES).
export const FRAMES_R5 = [
  'kengo.tuft',                              // the hero's kewpie curl: a small teardrop of hair, about 26 px, drawn on top of his head and turned to point at the target. Anchor = its root. Points UP when unrotated.
  'pop.0', 'pop.1',                          // a thrown thing bursting: two frames, about 72 px, anchor = centre
  'feast.melon', 'feast.cake', 'feast.ham',  // BIG food that falls into the boss room, about 110 px, anchor = centre
  // more monkey (same rules as the round 4 monkey frames: s, hx, hy, bx, by; anchor = the floor point under him)
  'monkey.walk0', 'monkey.walk1',            // knuckle walk across the room
  'monkey.eat0', 'monkey.eat1',              // sitting at a pile, stuffing his face: cheeks full, eyes shut (his guard is down)
  'monkey.roll',                             // curled into a ball, about 300 px across, anchor = CENTRE (the world spins it)
  'monkey.pound0', 'monkey.pound1',          // both fists high over his head; both fists on the floor
  'monkey.moon',                             // turned away, bent over, pink bottom at the hero, looking back over his shoulder with a grin
];
// ROUND 6 frames. NOT part of FRAMES until sprites.js bakes them (a name in FRAMES that is not baked stops the page): the sprite agent adds
// `...FRAMES_R6` to FRAMES in the same swap that makes them. Until then the world falls back to the plain duck (see R6.5).
export const FRAMES_R6 = [
  'dduck.0', 'dduck.1', 'dduck.flat',       // the dirty duck: a rubber duck gone wrong (same size and anchor as duck.*: middle of the feet). Two waddle frames, squashed.
  'dduck.aim',                              // turned away, tail up, looking back over its shoulder: about to poop (held about 0.6 s)
  'dduck.push',                             // the same, straining, eyes screwed shut: the frame the poop leaves on
  'dpoop.0', 'dpoop.1',                     // its poop in the air: a glossy lump about 30 px, two tumble frames. Anchor = centre. Plain clay brown; the world tints nothing, so see R6.5 for the badge
];
// ROUND 7 frames for the Sump. NOT part of FRAMES: a stage's cast is baked for that stage only (R7.5). Same rules as the others: sprites
// face RIGHT, atlas px = world px unless the frame carries s.
export const FRAMES_SUMP = [
  'shroomling.0', 'shroomling.1', 'shroomling.flat',      // enemy: a small mushroom on two stubby feet that patrols a ledge (same size and anchor as soap.*)
  'slimer.0', 'slimer.1', 'slimer.flat',                  // enemy: a hopping blob of slime with a face (as sponge.*: crouched, in the air, squashed)
  'puff.0', 'puff.1', 'puff.pop',                         // enemy: a drifting spore puff, a round fuzzy ball with a face (as bubble.*)
  'spore',                                                // what Sump enemies throw: a small fuzzy ball, about 40 px, anchor = centre
  'pod.0', 'pod.stuck',                                   // a seed pod that falls from above, point down (as brush.0, brush.stuck)
  'lift.0', 'lift.1', 'lift.pop',                         // a bubble he can ride: about 84 px across, thin, oily, rainbow-edged; two wobble frames, popped. Anchor = centre
  'lamp.cage',                                            // a caged green-glass lamp (same anchor as 'lamp': centre of the glass)
  'grate',                                                // a round grate in the wall that water pours from (same anchor as 'spout': the middle of the bottom of its mouth)
  // The boss: a mushroom about 400 px tall when awake. Anchor = the middle of the foot of the stalk. Each frame carries s (world px per
  // atlas px), cx, cy, cw (the middle of the top of the cap and its width: what he bounces on), fx, fy (the face, under the cap) and
  // sx, sy, sw, sh (the stalk he eats: its middle, width and height), all relative to the anchor in world px.
  'shroom.sleep',                                         // shut tight, a fat button about 170 px tall
  'shroom.idle0', 'shroom.idle1',                         // swaying, breathing
  'shroom.puff0', 'shroom.puff1',                         // cap swollen, cheeks full; then blown out, spores leaving the gills
  'shroom.spawn',                                         // shaking, gills open: its young drop out
  'shroom.lean', 'shroom.slam',                           // leaning over toward him; the cap's rim on the floor
  'shroom.dazed',                                         // stuck after a slam: eyes in spirals, the stalk bare and bent. His guard is down
  'shroom.hurt', 'shroom.out',                            // flinching; toppled, cap on the floor
  'cloud.0', 'cloud.1',                                   // a drifting spore cloud, about 90 px, soft, anchor = centre
  // The friend it was holding. About the hero's size. Anchor = the middle of the feet (jar: the middle of its foot).
  'jar', 'jar.broken',                                    // a big glass jar with a cork, about 110 x 150; the same, cracked open
  'friend.junji.sad', 'friend.junji.cheer', 'friend.junji.hop',
];
// Sprite frames sprites.js must provide (atlas pixels = world pixels; sprites face RIGHT).
export const FRAMES = [
  'kengo.stand', 'kengo.run0', 'kengo.run1', 'kengo.jump', 'kengo.squat', 'kengo.eat', 'kengo.swim', 'kengo.hurt',
  // firing: he turns his butt to the target. Each has bx, by (the butt, relative to the anchor) and ba (butt direction, degrees, 0 = right, 90 = down)
  'kengo.poop', 'kengo.poopdiagup', 'kengo.poopup', 'kengo.poopdiagdown', 'kengo.poopdown',
  'lamp',                                   // hanging lamp: shade + glowing glass. Anchor = centre of the glass.
  'soap.0', 'soap.1', 'soap.flat',          // enemy: a bar of soap that patrols a ledge (two walk frames, squashed)
  'bubble.0', 'bubble.1', 'bubble.pop',     // enemy: a drifting soap bubble with a face (two wobble frames, popped)
  'sponge.0', 'sponge.1', 'sponge.flat',    // enemy: a hopping sponge (crouched, in the air, squashed). Anchor = middle of the feet.
  'tap', 'drip.0', 'drip.splat',            // a tap that drips bleach: anchor = its mouth; the falling drop and its splash: anchor = centre
  'exit',                                   // the way out at the top: the mouth of a pipe. Anchor = centre of the opening.
  'flag.off', 'flag.on',                    // checkpoint. Anchor = foot of the pole.
  'heart',                                  // pickup. Anchor = centre.
  'duck.0', 'duck.1', 'duck.flat',          // enemy that falls from above: a rubber duck (two waddle frames, squashed). Anchor = middle of the feet.
  'brush.0', 'brush.stuck',                 // a falling toilet brush, bristles down (anchor = centre), and stuck in the ground (anchor = where it meets the ground)
  'warn',                                   // a small warning mark shown at the top edge where something is about to fall. Anchor = centre.
  'helmet',                                 // worn by armoured enemies (a thimble or bottle cap). Anchor = middle of its bottom edge; drawn on the enemy's head.
  'shield',                                 // carried by poop-proof enemies: a glossy bubble about 96 px across drawn over them. Anchor = centre.
  'spout',                                  // the mouth of a pipe that water pours from. Anchor = the middle of the mouth (bottom).
  ...FRAMES_R4, ...FRAMES_R5, ...FRAMES_R6,
  'pu.coffee', 'pu.nugget', 'pu.chili', 'pu.lemon', 'pu.gum', 'pu.marshmallow', 'pu.nut', 'pu.sprinkles', 'pu.prune', 'pu.magnet',   // power-up pickups, about 44 px. Anchor = centre.
];
// Power-ups: what goes in a cannon's three slots (slot 0 = out of the butt, 1 = in the air, 2 = where it lands).
export const POWERUPS = {
  coffee:      { name: 'Coffee bean', does: 'fast',              slots: ['faster out of the butt', 'a second kick in the air', 'skips off what it hits'] },
  nugget:      { name: 'Gold nugget', does: 'clumps',            slots: ['comes out in lumps', 'clumps together in the air', 'lands as a firm lump: stacks high'] },
  chili:       { name: 'Chili', does: 'explodes',                slots: ['goes off at your butt: a rocket', 'bursts in the air', 'a bomb where it lands'] },
  lemon:       { name: 'Lemon', does: 'acid',                    slots: ['an acid drill: bores straight in', 'an acid cloud: strips a wide patch', 'sets, then burrows down'] },
  gum:         { name: 'Bubble gum', does: 'sets at once',       slots: ['sticks to the first thing it touches', 'sets in mid-air and hangs there', 'a bouncy pad: jump off it'] },
  marshmallow: { name: 'Marshmallow', does: 'light',             slots: ['floats flat and far', 'lobs, then floats', 'puffs up to twice the size'] },
  nut:         { name: 'Iron nut', does: 'heavy',                slots: ['heavy: hits hard, kicks back', 'dives in mid-air', 'lands like a hammer'] },
  sprinkles:   { name: 'Sprinkles', does: 'splits',              slots: ['a fan of three', 'splits in the air', 'bursts into bouncing bits where it lands'] },
  prune:       { name: 'Prune', does: 'runny',                   slots: ['slurry: flows, slippery', 'rains straight down', 'lands as a slick puddle'] },
  magnet:      { name: 'Magnet', does: 'homing',                 slots: ['aimed for you at the enemy by the target', 'turns in mid-air to the enemy by the target', 'a last nudge onto the enemy'] },
};
export const START = { library: ['nugget', 'coffee'], cannons: [[null, null, 'nugget'], ['coffee', null, null]] };
// The developer's numbers (world.tune). main.js has a panel for them.
export const TUNE = { heroSpeed: 1, enemySpeed: 1, enemyCount: 1, armoured: 0.3, proof: 0.15, drops: 1, streams: 1, gutBlocks: 0,
  throwers: 0.3, bossHealth: 1, bossSpeed: 1,
  powerups: 0.4, goo: 1, bossFood: 1,
  poopers: 0.35 };   // round 6: share of rubber ducks that are dirty ducks (they poop a power-up at you)   // round 5: share of a shaft's power-up pickups that are there (restart); how much edible goo falls from above; how much food falls in the boss room   // round 4: share of soaps and sponges that throw (restart); the boss's health (restart) and how fast he acts
export const ARENA = 720;                                // round 4's boss room height. From round 5 the generator owns the height (about 1200): read level.arena and level.H, not this
export const BOSS_FOODS = ['banana', 'coconut', 'boot', 'fish', 'pie'];
export const FEASTS = ['melon', 'cake', 'ham'];           // feast.<name> sprites; materials 'Food <name>' with rich 5: one fills most of a gut   // toss.<name> sprites; materials 'Food <name>' (rich) in the level
// The poop stream: every value 0..1. main.js lets the player change them (world.stream); these are the defaults.
export const STREAM = { size: 0.4, weight: 0.5, spread: 0.2, runny: 0.15, power: 0.5 };
export const RECIPES = [
  { name: 'House blend', size: 0.4, weight: 0.5, spread: 0.2, runny: 0.15, power: 0.5 },
  { name: 'Pellets', size: 0.1, weight: 0.7, spread: 0.12, runny: 0, power: 0.7 },
  { name: 'Cannonballs', size: 1, weight: 1, spread: 0.05, runny: 0.05, power: 0.45 },
  { name: 'Slurry', size: 0.45, weight: 0.4, spread: 0.45, runny: 1, power: 0.3 },
  { name: 'Shotgun', size: 0.3, weight: 0.5, spread: 1, runny: 0.1, power: 0.75 },
  { name: 'Fire hose', size: 0.2, weight: 0.25, spread: 0, runny: 0.55, power: 1 },
];
