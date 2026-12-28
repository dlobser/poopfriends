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
  boil:   { tint: [0.42, 0.74, 0.76], hurt: 1, look: 'boil' },      // ROUND 8: boiling water: clear blue-green, bubbling hard, steam coming off it
  grease: { tint: [0.62, 0.40, 0.08], tint2: [1.0, 0.86, 0.45], hurt: 0, look: 'oil', slow: 0.6 },      // ROUND 9, the Drain: amber fat with pale blobs in it; it slows him and does not hurt
  blue:   { tint: [0.24, 0.62, 0.98], hurt: 1, look: 'bleach' },      // ROUND 9, the Bathroom: toilet cleaner, bright blue and fizzing; it hurts as bleach does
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
// ROUND 8 frames for the Boiler Room (R8.5). NOT part of FRAMES: baked for that stage only. Sprites face RIGHT; atlas px = world px
// unless the frame carries s.
export const FRAMES_BOILER = [
  'cinder.0', 'cinder.1', 'cinder.flat',                  // enemy: a lump of coal on two stubby feet, cross, a dull red glow in its cracks (same size and anchor as soap.*)
  'ember.0', 'ember.1', 'ember.flat',                     // enemy: a hopping flame with a face, a teardrop of fire (as sponge.*: crouched, in the air, squashed: a puff of smoke)
  'wisp.0', 'wisp.1', 'wisp.pop',                         // enemy: a drifting puff of steam with a face (as bubble.*)
  'spark',                                                // what Boiler enemies throw: a small glowing coal with a tail of sparks, about 40 px, anchor = centre
  'scald.0', 'scald.splat',                               // a scalding drop from a pipe joint overhead, and its splash with a curl of steam (as drip.0, drip.splat)
  'clinker.0', 'clinker.stuck',                           // a jagged lump of clinker that falls from above, and stuck in the ground (as brush.0, brush.stuck)
  'lamp.bulb',                                            // a bare amber bulb in a wire guard on a short cord (same anchor as 'lamp': centre of the glass)
  'spout.brass',                                          // a brass pipe mouth that water pours from (same anchor as 'spout')
  'vent',                                                 // a round iron grate set in a ledge top, about 72 px wide, seen a little from above. Anchor = the middle of its top
  'steam.0', 'steam.1', 'steam.2',                        // a puff of steam, about 70 px, soft and see-through: young, grown, thinning. Anchor = centre
  'valve.0', 'valve.1', 'valve.done',                     // a red valve wheel on a stub of pipe, about 64 px, at two angles; the same turned, with a green tag. Anchor = centre
  'coal.hot', 'coal.cool',                                // a lump of coal in the air, about 44 px: glowing orange; gone dark (it can be eaten then). Anchor = centre
  'jet.0', 'jet.1',                                       // a blast of steam going RIGHT, 220 x 70, made to be drawn end to end. Anchor = the middle of its left end
  // The boss's room. The furnace is level clay (iron); these go on it.
  'fire.0', 'fire.1', 'fire.low', 'fire.out',             // the furnace door, about 130 x 110: roaring (two frames), sulking, dark with a wisp of smoke. Anchor = centre
  'flue', 'flue.half', 'flue.shut',                       // the mouth of a wide flue pipe, about 96 px, opening to the RIGHT: clear, half stuffed with poop, plugged. Anchor = centre of the mouth
  // The boss: the Stoker, a big fire salamander (R8.2). Anchor = the floor point under the middle of his body. Each frame carries s (world
  // px per atlas px), fx, fy (the face), hx, hy (the blade of the shovel: where coals leave it), tx, ty, tw, th (the tail he can bite:
  // its middle, width and height) and bw, bh (his body's box, standing on the anchor), all relative to the anchor in world px.
  'stoker.sleep',                                         // curled up nose to tail, about 170 px tall
  'stoker.walk0', 'stoker.walk1',                         // on all fours, scuttling: about 170 tall and 420 long with the tail
  'stoker.stoke0', 'stoker.stoke1',                       // up on his hind legs, about 340 tall: the shovel loaded and drawn back; the shovel thrust forward into the fire
  'stoker.fling0', 'stoker.fling1',                       // the shovel low and heaped with glowing coals; the shovel swung up and over, coals gone
  'stoker.valve',                                         // both hands on a big wheel, heaving at it, looking back over his shoulder at the hero with a grin
  'stoker.lash',                                          // spun round, the tail whipping out flat along the floor
  'stoker.cold0', 'stoker.cold1',                         // the fire is out: hugging himself, shivering, his colours gone dull and blue-grey, eyes half shut
  'stoker.doze',                                          // too cold to move: slumped forward asleep on his shovel, a bubble at his mouth, the tail limp along the floor. His guard is down
  'stoker.stub',                                          // doze with the tail bitten off (CAST's addition; the tail has grown back when he wakes)
  'stoker.relight',                                       // cheeks puffed, blowing a spark from his mouth
  'stoker.hurt', 'stoker.out',                            // flinching; on his back, belly up, tongue out, asleep for good
  // The friend he was holding (as the Sump's: about the hero's size, anchor = the middle of the feet). 'jar' and 'jar.broken' are baked for this stage too.
  'friend.momo.sad', 'friend.momo.cheer', 'friend.momo.hop',
];
// Sprite frames sprites.js must provide (atlas pixels = world pixels; sprites face RIGHT).
// ROUND 9 frames: the Laundry, the Kitchen Drain and the Bathroom (CONTRACT.md R9). NOT part of FRAMES: each is baked for its own stage
// only, as the Sump's and the Boiler's are. Same rules: sprites face RIGHT, atlas px = world px unless the frame carries s.
export const FRAMES_LAUNDRY = [
  'sock.0', 'sock.1', 'sock.flat',                        // enemy: an odd striped sock inching along like a caterpillar, a face on the toe (same size and anchor as soap.*)
  'iron.0', 'iron.1', 'iron.flat',                        // enemy: a little steam iron with a face that hops on its plate, a puff of steam as it lands (as sponge.*)
  'moth.0', 'moth.1', 'moth.pop',                         // enemy: a dusty, fluffy laundry moth (as bubble.*: two flaps and a puff of dust)
  'button',                                               // what Laundry enemies throw: a four-hole button on edge, about 40 px, anchor = centre
  'peg.0', 'peg.stuck',                                   // a wooden clothes peg that falls from above, and stuck in the ground (as brush.0, brush.stuck)
  'powder.0', 'powder.splat',                             // a scoop's worth of washing powder falling, and its heap: pastel blue with coloured specks, edible (as the Sump's goo frames)
  'lamp.tube',                                            // a short white tube light in an enamel shade (same anchor as 'lamp': centre of the glass)
  'spout.tap',                                            // a chrome tap with a cross handle that water pours from (same anchor as 'spout')
  'rope',                                                 // a length of washing line going RIGHT, 32 x 8, made to be drawn end to end along a curve. Anchor = the middle of its left end
  'pegpost',                                              // the hook on the wall that a line is tied to, about 30 px. Anchor = where the line leaves it
  'wash.shirt', 'wash.sock', 'wash.towel', 'wash.pants',  // washing pegged on a line, 50 to 90 px tall, hanging DOWN from its anchor (the peg): decoration that sways
  'belt.0', 'belt.1',                                     // the top of a conveyor belt going RIGHT, 64 x 16, two frames of its ribs moving, drawn end to end. Anchor = the middle of its left end
  'door.0', 'door.1', 'door.spin',                        // a washer's round glass door, about 110 px: shut, swung open, shut with the wash a blur inside. Anchor = centre
  'ball.0', 'ball.1',                                     // a wet ball of screwed-up laundry in the air, about 60 px, two tumble frames. Anchor = centre
  'soapjet.0', 'soapjet.1',                               // a jet of soapy water going RIGHT, 220 x 70, drawn end to end (as jet.*). Anchor = the middle of its left end
  'shock',                                                // a low ring of dust and suds running along the floor, about 90 x 40. Anchor = bottom middle
  'sudspatch',                                            // a slippery patch of foam on the floor, about 120 x 30. Anchor = bottom middle
  'grime.1', 'grime.2', 'grime.3',                        // brown smears on a round glass door of 150 px across, see-through: a little, half, filthy. Anchor = centre (drawn over the Washer's door)
  'bag', 'bag.open',                                      // a net laundry bag hanging from a hook, the friend's face pressed to the net; the same split and empty (same size and anchor as 'jar', 'jar.broken')
  // The boss: the Washer, a huge old front-loading washing machine with a face (R9.1). Anchor = the floor point under its middle. Each frame
  // carries s (world px per atlas px), fx, fy (the face: its dial eyes), dx, dy, dr (the middle of its round door and the door's radius),
  // bw, bh (its body's box, standing on the anchor), all relative to the anchor in world px.
  'washer.sleep',                                         // switched off: dials dark, door shut, a little slumped. About 330 px tall, 300 wide
  'washer.idle0', 'washer.idle1',                         // on: rocking from one front foot to the other, dial eyes following the hero
  'washer.hop',                                           // in the air, tilted, feet tucked: how it gets about
  'washer.fill',                                          // its hose reared up over its head like a trunk, spraying
  'washer.open',                                          // the door swung wide, the drum a big open mouth: THE OPENING (poop goes in)
  'washer.spit',                                          // the door open, leaning forward, a ball of laundry just leaving
  'washer.spin0', 'washer.spin1',                         // the drum a blur, the whole body shaking, dial eyes wide
  'washer.wobble0', 'washer.wobble1',                     // a dirty load: lurching corner to corner, a side panel hanging off, bolts and suds flying
  'washer.dizzy',                                         // stopped dead, the door hanging open with socks spilling out of it, spirals for eyes. Its guard is down
  'washer.hurt', 'washer.out',                            // flinching; flat on its back, door open, suds dribbling, a sock on its dial
  // The friend it was holding (as the others: about the hero's size, anchor = the middle of the feet). Reference: /menu/runs-rabbit.png
  'friend.rabbit.sad', 'friend.rabbit.cheer', 'friend.rabbit.hop',
];
export const FRAMES_DRAIN = [
  'roach.0', 'roach.1', 'roach.flat',                     // enemy: a glossy brown cockroach with a cheeky face, quick on its feet (same size and anchor as soap.*)
  'meatball.0', 'meatball.1', 'meatball.flat',            // enemy: a hopping meatball in gravy with a scowl (as sponge.*)
  'fly.0', 'fly.1', 'fly.pop',                            // enemy: a fat fruit fly with red eyes (as bubble.*)
  'pip',                                                  // what Drain enemies throw: a melon pip, about 40 px, anchor = centre
  'fork.0', 'fork.stuck',                                 // a fork falling tines first, and stuck in the ground (as brush.0, brush.stuck)
  'grease.0', 'grease.splat',                             // a drop of hot amber grease, and its splash (as drip.0, drip.splat)
  'peel.0', 'peel.splat',                                 // a banana skin falling, and lying on the ground: edible (as the Sump's goo frames)
  'lamp.strainer',                                        // a round sink strainer in the ceiling with cold daylight coming through its holes (same anchor as 'lamp')
  'spout.elbow',                                          // a chrome pipe elbow that water pours from (same anchor as 'spout')
  'noodle', 'noodle.end',                                 // a length of fat noodle hanging DOWN, 18 x 48, drawn end to end; and its curled end. Anchor = the middle of its top
  'tooth',                                                // one of the shark's teeth knocked out, about 34 px, anchor = centre (the world spins it)
  'trash.bone', 'trash.can', 'trash.fishbone', 'trash.core',      // what the shark spits, about 52 px, anchor = centre: a bone and a squashed can (they hurt), a fish skeleton and an apple core (food where they land)
  'whirl.0', 'whirl.1',                                   // a whirlpool on the water seen from the side, about 260 x 60, two frames. Anchor = centre
  'wave',                                                 // a wave crest running RIGHT along the water, about 120 x 60. Anchor = bottom middle
  'splash.0', 'splash.1',                                 // a big splash, about 200 x 160, rising then falling. Anchor = bottom middle
  // The boss: the Disposal, a big shark who lives in the grease trap (R9.2). ONLY WHAT IS ABOVE THE WATER is drawn: anchor = the point on
  // the waterline under the middle of what shows. Each frame carries s, mx, my, mw, mh (its open mouth's box; 0 when shut), tx, ty, tw, th
  // (the back fin he can bite: its middle, width and height), bw, bh (what can be hit), relative to the anchor in world px.
  'shark.fin0', 'shark.fin1',                             // only the back fin cutting the water, two frames
  'shark.peek',                                           // eyes and snout up, looking for him
  'shark.lunge0',                                         // coming up out of the water, mouth opening
  'shark.lunge1',                                         // at the top of the lunge, about 360 px of shark out of the water, the mouth as wide as it goes: rows of teeth. THE OPENING
  'shark.snap',                                           // the jaws shut on nothing, eyes crossed
  'shark.gulp0', 'shark.gulp1',                           // head back at the surface, mouth wide, sucking everything in. THE OPENING
  'shark.spit',                                           // cheeks full, blowing rubbish up into the air
  'shark.thrash',                                         // rolled over, the tail slapping the water
  'shark.ache0', 'shark.ache1',                           // toothache: lying still at the surface with the back fin up, a flipper on its jaw, a tear. Its guard is down
  'shark.hurt', 'shark.out',                              // flinching; belly up, a gummy grin, not one tooth left
  // The friend (reference: /menu/skid-cow.png). 'jar' and 'jar.broken' are baked for this stage too.
  'friend.cow.sad', 'friend.cow.cheer', 'friend.cow.hop',
];
export const FRAMES_BATH = [
  'roll.0', 'roll.1', 'roll.flat',                        // enemy: a toilet roll with a face, a tail of paper behind it (same size and anchor as soap.*)
  'plunger.0', 'plunger.1', 'plunger.flat',               // enemy: a plunger that hops on its cup, a face on the cup (as sponge.*)
  'spray.0', 'spray.1', 'spray.pop',                      // enemy: a smug puff of air freshener, lilac, with a flower on it (as bubble.*)
  'tab',                                                  // what Bathroom enemies throw: a blue toilet tablet, about 40 px, anchor = centre
  'paste.0', 'paste.splat',                               // a blob of striped toothpaste falling, and its splat (as drip.0, drip.splat)
  'comb.0', 'comb.stuck',                                 // a comb falling teeth first, and stuck in the ground (as brush.0, brush.stuck)
  'lamp.globe',                                           // a round white glass globe on a chrome stub (same anchor as 'lamp')
  'spout.chrome',                                         // a chrome overflow mouth that water pours from (same anchor as 'spout')
  'torrent.0', 'torrent.1',                               // THE FLUSH: a sheet of falling white water, 256 x 256, see-through, drawn side by side and end to end, two frames. Anchor = top left
  'smear',                                                // a brown smear, about 46 px, see-through at the edge. Anchor = centre (drawn on a dirty fingertip, on the lever)
  'lever.0', 'lever.1',                                   // a chrome flush lever on a white plate, about 120 px: up; pulled down. Anchor = the pivot
  'shadow',                                               // a soft dark oval, 220 x 50, see-through: where a slap is about to land. Anchor = centre
  'shock',                                                // a low ring of water and dust running along a ledge, about 90 x 40. Anchor = bottom middle
  'toy.duck', 'toy.boat', 'toy.brush',                    // what the Hand flicks, about 52 px, anchor = centre: a rubber duck, a toy boat, a toothbrush
  // The boss: the Hand, a giant hand in a yellow rubber glove that comes down from above (R9.3). Anchor = the middle of the palm. Each frame
  // carries s, f0..f4 as [x, y] (the five fingertips, thumb first), wx, wy (where the wrist leaves the top of the picture), pw, ph (the
  // palm's box), relative to the anchor in world px. About 420 px from wrist to fingertips.
  'hand.wait0', 'hand.wait1',                             // hanging over the room, fingers drumming the air
  'hand.point',                                           // one finger out, pointing at the hero: it has picked its target
  'hand.slap0', 'hand.slap1',                             // raised flat, fingers together; flat on the ground, fingers spread
  'hand.grab0', 'hand.grab1',                             // an open claw; a closed fist
  'hand.flick0', 'hand.flick1',                           // finger cocked behind the thumb; finger out straight
  'hand.reach', 'hand.pull',                              // stretched out sideways for the lever; hauling it down
  'hand.eww0', 'hand.eww1',                               // DISGUST: fingers splayed stiff, shaking, flecks flying. Its guard is down
  'hand.wipe',                                            // scrubbing itself on a towel, still not looking. Its guard is down
  'hand.hurt',                                            // a bitten finger held up, throbbing
  'hand.fist',                                            // shaking a fist at him
  'hand.out',                                             // limp, the glove half off, a floppy little wave goodbye
  'hand.arm',                                             // a 128 px piece of arm (anchor bottom middle): drawn at the wrist (x + wx, y + wy) and again every 128 px upward, BEFORE the hand
  // The friend (reference: /menu/studio-wombat.png). 'jar' and 'jar.broken' are baked for this stage too.
  'friend.wombat.sad', 'friend.wombat.cheer', 'friend.wombat.hop',
];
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
