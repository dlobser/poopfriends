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
];
export const STAGE_IDS = STAGES.map((s) => s.id);
export const stageOf = (id) => STAGES.find((s) => s.id === id) || STAGES.find((s) => s.id === 'wall');
export const nextStage = (id) => { const i = STAGE_IDS.indexOf(id); return i >= 0 && i + 1 < STAGES.length ? STAGES[i + 1] : null; };
