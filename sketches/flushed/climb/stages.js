// Flushed: the stages (ROUND 7 in CONTRACT.md). A stage is one level of the game as DATA: its clay kit, the shape of its shaft,
// who lives in it, what falls on you, what is in its pools, its boss, its friend, its tunes and its light.
// Owned by the main session. Modules read the record they are given (`level.stage`); nobody tests `stage.id === '...'`.
//
// The story: everyone gets flushed. Each stage is a place on the way back up, and its boss is holding one of your friends.

export const STAGES = [
  {
    id: 'sump', name: 'The Sump', n: 1,
    line: 'Slime, mould and mushrooms. Mind the big one.',
    kit: './kit-sump.claycraft',
    // the generator (level.js). Anything left out here is as in 'wall'.
    gen: {
      shaft: 2880,                       // px of climb under the boss room (the wall stage has 3600): the first stage is the shortest
      flags: 4, streams: [2, 4], lamps: 9,
      lampColours: [[0.62, 1.0, 0.70], [1.0, 0.78, 0.62], [0.72, 0.80, 1.0]],      // green glass, a peach one, a pale blue one: sRGB, the renderer scales them
      pools: ['oil', 'oil', 'water'],    // what fills the bowls and the pond at the bottom, in the order the generator makes them (cycled)
      shrooms: 14,                       // bouncy mushrooms standing on ledges (kit pieces of kind `shroom`)
      slick: 0.3,                        // share of ledges with a coat of slime on top (slippery)
      drips: 26,                         // strings of slime hanging off ledge ends (soft, edible, in three colours)
      mould: 1.4,                        // how much soft filling there is, against the wall stage's clay fill
      lifts: 5,                          // pools or pans that blow bubbles he can ride
      food: 30, powerups: 1, hearts: 1,
    },
    foes: { count: 44, mix: { shroomling: 0.5, slimer: 0.3, puff: 0.2 }, armoured: 0.1, proof: 0, throwers: 0.15, toss: 'spore' },
    falls: { rate: 0.7, mix: { goo: 0.7, pod: 0.3 } },
    boss: { kind: 'mushroom', name: 'The Big Mushroom', health: 1 },
    friend: 'junji',
    music: { climb: 'climb-sump', boss: 'boss-spore', victory: 'victory' },
    props: { lamp: 'lamp.cage', spout: 'grate' },
    look: { haze: [0.72, 0.84, 0.70], exposure: 1, motes: { n: 46, color: [1.0, 0.86, 0.62] } },      // pale mossy air with slow glowing specks in it
    text: {
      wake: 'The Big Mushroom wakes!', lock: 'Locked in with the Big Mushroom!', open: 'It is dazed: eat its stalk!',
      down: 'The Big Mushroom is down! The way out is open', upstairs: 'Something big is growing up there', kills: 'Sump things squashed',
    },
  },
  {
    id: 'wall', name: 'Behind the Wall', n: 2,
    line: 'Ledges, lamps, bleach and a monkey.',
    kit: './kit.claycraft',
    gen: { shaft: 3600 },                // everything else is what level.js did before round 7 (the LEVEL agent moves those numbers into its own table)
    foes: { count: 72, mix: { soap: 0.33, sponge: 0.2, bubble: 0.31, drip: 0.16 }, toss: 'suds' },      // armoured, proof and throwers come from the developer's numbers, as before
    falls: { rate: 1, mix: { bleach: 0.42, duck: 0.28, brush: 0.30 } },
    boss: { kind: 'monkey', name: 'The Monkey', health: 1 },
    friend: null,
    music: { climb: null, boss: null, victory: null },      // null: the first theme of that kind, as before
    props: { lamp: 'lamp', spout: 'spout' },
    look: {},
    text: {
      wake: 'The Monkey wakes!', lock: 'Locked in with the Monkey!', open: 'He is eating: hit him now!',
      down: 'The Monkey is down! The way out is open', upstairs: null, kills: 'Cleaners squashed',
    },
  },
  {
    id: 'boiler', name: 'The Boiler Room', n: 3,
    line: 'Steam, hot pipes and somebody shovelling.',
    kit: './kit-boiler.claycraft',
    gen: {
      shaft: 3600,                       // as tall as the wall stage: it is harder by what is in it, not by its height (a taller level costs a phone memory)
      shape: 'zigzag',                   // long catwalks that leave a gap at one end, the gap changing sides: he crosses the room on every floor, round big tanks
      flags: 4, streams: [1, 3], lamps: 8,
      lampColours: [[1.0, 0.72, 0.38], [1.0, 0.86, 0.62], [0.55, 0.85, 0.80]],      // amber bulbs, a paler one, one verdigris green
      pools: ['boil', 'water', 'boil'],  // boiling water hurts as bleach does; one pool in three is plain water
      steam: 9,                          // steam vents set in ledge tops: a column of steam that lifts him, on and off in turn (level.steam)
      hot: 7,                            // runs of red-hot pipe across the way: touching one hurts and throws him off; poop cools one for a while (level.pipes)
      valves: 5,                         // valve wheels, each wired to one hot pipe or one vent near it: poop on it to turn it (level.valves)
      coal: 1.2,                         // how much filling there is against the wall stage's clay fill: soft ash, with seams of hard coal in it
      food: 26, powerups: 2, hearts: 1,
    },
    foes: { count: 60, mix: { cinder: 0.4, ember: 0.35, wisp: 0.25 }, armoured: 0.35, proof: 0.18, throwers: 0.35, toss: 'spark' },
    falls: { rate: 1, mix: { scald: 0.5, clinker: 0.3, goo: 0.2 } },
    boss: { kind: 'stoker', name: 'The Stoker', health: 1 },
    friend: 'momo',
    music: { climb: 'climb-boiler', boss: 'boss-stoker', victory: 'victory' },
    props: { lamp: 'lamp.bulb', spout: 'spout.brass' },
    look: { haze: [0.86, 0.62, 0.48], exposure: 1, motes: { n: 30, color: [1.0, 0.62, 0.26], rise: true } },      // warm, sooty air with sparks drifting UP in it
    text: {
      wake: 'The Stoker wakes!', lock: 'Locked in with the Stoker!', open: 'His fire is out: get him!',
      down: 'The Stoker is out cold! The way out is open', upstairs: 'Somebody is shovelling up there', kills: 'Cinders stamped out',
    },
    // ROUND 11: the layout it has now (layouts.js; the table LAID in level.js has the rest of its numbers). What is here comes over gen, foes and falls above, which are the first layout's: tune.gen.classic, ?classic
    layout: { kind: 'maze', gen: { steam: 6, lamps: 11, hot: 11 }, foes: { count: 63, mix: { cinder: 0.38, ember: 0.28, wisp: 0.34 }, armoured: 0.42, proof: 0.2, throwers: 0.55 }, falls: { rate: 1.1 } },
  },
  {
    id: 'laundry', name: 'The Laundry', n: 4,
    line: 'Suds, washing lines and one very big machine.',
    kit: './kit-laundry.claycraft',
    gen: {
      shaft: 3600,
      shape: 'hang',                     // stacks of machines up both sides (their tops are the firm ground), sagging sheets slung across the room between them (R9.1)
      flags: 4, streams: [1, 2], lamps: 9,
      lampColours: [[0.86, 0.95, 1.0], [1.0, 0.96, 0.86], [0.80, 1.0, 0.92]],      // cool white tubes, a warm one, a minty one
      pools: ['water', 'bleach', 'water'],
      lines: 12,                         // washing lines between pegs: he lands on them from above, they dip and spring; he drops through with Down (level.lines)
      belts: 7,                          // conveyor belts on ledge tops that carry whatever stands on them (level.belts)
      chutes: 4,                         // pairs of washer doors: in at one, spun, shot out of the other higher up (level.chutes)
      suds: 1.3,                         // how much filling there is against the wall stage's clay fill: soft foam, with bars of hard soap in it
      slick: 0.15,                       // share of ledge tops that are soapy
      food: 26, powerups: 2, hearts: 1,
    },
    foes: { count: 66, mix: { sock: 0.4, iron: 0.3, moth: 0.3 }, armoured: 0.38, proof: 0.2, throwers: 0.38, toss: 'button' },
    falls: { rate: 1.05, mix: { peg: 0.4, bleach: 0.3, powder: 0.3 } },
    layout: { kind: 'towers', gen: { belts: 3, food: 32 }, foes: { mix: { sock: 0.27, iron: 0.18, moth: 0.55 } } },      // its own layout since round 11 (R11.4): thin columns with pegs up their sides; food: so many tries, about as many scraps as before; more moths, as there is little ground to walk on
    boss: { kind: 'washer', name: 'The Washer', health: 1 },
    friend: 'rabbit',
    music: { climb: 'climb-laundry', boss: 'boss-washer', victory: 'victory' },
    props: { lamp: 'lamp.tube', spout: 'spout.tap', jar: 'bag' },
    look: { haze: [0.80, 0.90, 0.96], exposure: 1.05, motes: { n: 40, color: [1.0, 1.0, 1.0], rise: true, bubbles: true } },      // bright, clean air with soap bubbles drifting up in it
    text: {
      wake: 'The Washer starts up!', lock: 'Locked in with the Washer!', open: 'It is dizzy: get in there!',
      down: 'The Washer is done! The way out is open', upstairs: 'Something is rumbling up there', kills: 'Odd socks paired off',
    },
  },
  {
    id: 'drain', name: 'The Kitchen Drain', n: 5,
    line: 'Grease, leftovers and something with teeth.',
    kit: './kit-drain.claycraft',
    gen: {
      shaft: 3600,
      shape: 'tilt',                     // cutlery and crockery jammed across a pipe at angles: slopes, discs and tines, hardly a level ledge; two wide trap rooms with pools (R9.2)
      flags: 4, streams: [2, 3], lamps: 7,
      lampColours: [[0.80, 0.92, 1.0], [0.92, 1.0, 0.80], [1.0, 0.90, 0.70]],      // cold light through the strainer, a sickly green one, one warm
      pools: ['grease', 'water', 'grease'],
      ropes: 10,                         // hanging noodles: he climbs them, and can eat them (level.ropes)
      blades: 8,                         // knives and graters stuck in the wall: the edge hurts, the flat is ground (cells of a `sharp` material)
      surges: 4,                         // falls of water that come and go as somebody runs the tap upstairs (level.surges)
      scraps: 1.5,                       // how much filling: soft leftovers in many colours, with bones in it
      slick: 0.3,                        // greasy tops
      food: 40, powerups: 2, hearts: 1,  // the richest level: he poops the most here
    },
    foes: { count: 76, mix: { roach: 0.4, meatball: 0.3, fly: 0.3 }, armoured: 0.42, proof: 0.24, throwers: 0.4, toss: 'pip' },
    falls: { rate: 1.15, mix: { fork: 0.3, grease: 0.4, peel: 0.3 } },
    layout: { kind: 'goo', foes: { count: 84 }, falls: { rate: 1.35 } },      // its own layout since round 11 (R11.6): great masses of leftovers with cutlery in them, and the way up is eaten; foes: so many tries, about as many creatures as before
    boss: { kind: 'shark', name: 'The Disposal', health: 1 },
    friend: 'cow',
    music: { climb: 'climb-drain', boss: 'boss-shark', victory: 'victory' },
    props: { lamp: 'lamp.strainer', spout: 'spout.elbow' },
    look: { haze: [0.62, 0.74, 0.70], exposure: 0.98, motes: { n: 34, color: [0.9, 1.0, 0.7] } },      // dim, damp air; the food is the colour
    text: {
      wake: 'The Disposal surfaces!', lock: 'Locked in with the Disposal!', open: 'Toothache: bite its fin!',
      down: 'The Disposal is toothless! The way out is open', upstairs: 'Something is circling up there', kills: 'Pests squashed',
    },
  },
  {
    id: 'bath', name: 'The Bathroom', n: 6,
    line: 'Nearly out. Somebody keeps flushing.',
    kit: './kit-bath.claycraft',
    gen: {
      shaft: 3600,
      shape: 'bowl',                     // big smooth porcelain curves and tiled alcoves: he stands in the bottoms of curves and on tile shelves (R9.3)
      flags: 5, streams: [1, 2], lamps: 9,
      lampColours: [[1.0, 0.98, 0.92], [0.86, 0.96, 1.0], [1.0, 0.88, 0.92]],      // bathroom globes: warm white, cool white, one pink
      pools: ['blue', 'water', 'blue'],
      flush: { period: 38, warn: 3, dur: 3.2, drop: 420 },      // THE FLUSH: every `period` s a torrent comes down the whole shaft; out of shelter he is washed down up to `drop` px (level.flush)
      paper: 1.2,                        // how much filling: soft wet paper, with limescale in it
      slick: 0.35,                       // wet porcelain
      food: 28, powerups: 3, hearts: 2,
    },
    foes: { count: 84, mix: { roll: 0.35, plunger: 0.3, spray: 0.35 }, armoured: 0.45, proof: 0.26, throwers: 0.42, toss: 'tab' },
    falls: { rate: 1.2, mix: { paste: 0.35, comb: 0.3, duck: 0.35 } },
    layout: { kind: 'bubbles', gen: { food: 38 } },      // its own layout since round 11 (R11.5): open air, few things to stand on, bubbles that carry him from a pan to a landing far over it; food: so many tries, about as many scraps as before
    boss: { kind: 'hand', name: 'The Hand', health: 1 },
    friend: 'wombat',
    last: true,                          // beating this one ends the game: main shows the ending instead of "On to ..."
    music: { climb: 'climb-bath', boss: 'boss-hand', victory: 'finale' },
    props: { lamp: 'lamp.globe', spout: 'spout.chrome' },
    look: { haze: [0.92, 0.96, 0.98], exposure: 1.08, motes: { n: 26, color: [1.0, 1.0, 1.0] } },      // the brightest level: white tile and daylight at the top
    text: {
      wake: 'The Hand reaches in!', lock: 'Locked in with the Hand!', open: 'Eww! It cannot stand it: bite a finger!',
      down: 'The Hand has had enough! The lid is open', upstairs: 'Somebody is up there', kills: 'Bathroom things squashed',
    },
  },
];
export const STAGE_IDS = STAGES.map((s) => s.id);
export const stageOf = (id) => STAGES.find((s) => s.id === id) || STAGES.find((s) => s.id === 'wall');
export const nextStage = (id) => { const i = STAGE_IDS.indexOf(id), n = i >= 0 ? STAGES[i + 1] : null; return n && !n.wip ? n : null; };      // a stage still being built is not led to
