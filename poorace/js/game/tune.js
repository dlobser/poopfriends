// The Runs, the rules: every number that is a matter of taste. TUNE is the catalog's RACE with CHANGED laid over it and MORE added, so
// the difference from the catalog is exactly what CHANGED says. Measured with `node poorace/dev/game-tune.mjs`.
import { RACE } from '../core/catalog.js';

/** Where the rules differ from catalog.RACE: nowhere now (the catalog took over jump, jumpClear and dropAhead). A place to try a number out. */
export const CHANGED = {};

/** What the catalog has no number for. */
export const MORE = {
  late: 0.05,              // seconds the verdict on a hit waits, for a press made in time that a late frame (or a swipe being read) delivers after it
  bounce: 0.25,            // beats to be knocked back from where the verdict found them to the thing they hit
  boostSafe: 1.05,         // beats nothing can hurt them after a boost: whatever stands within a beat of the landing is waved through
  buffer: 0.5,             // a lane change, jump or boost pressed in the last beats of a fall is kept for the moment they are up
  rejump: 0.62,            // a jump may follow a jump once this many beats of it are over (jumps a beat apart, the second a little early)
  useAhead: 4,             // a clean press "did something" when it deals with a thing (or heads for a snack) at most this many beats ahead...
  gutIdle: 0.015,          // ... each thing pays once; a clean press at nothing fills the gut only this much, and does not grow the streak
  snackReach: 0.2,         // beats after a snack that somebody arriving in its lane still gets it
  rattle: 0.45,            // a second lane change less than this many beats after the first: no grace while between lanes
  dodge: 1,                // leaving a thing's lane at most this many beats before it is a `clear`
  dropTries: 6,            // a thrown poo is moved on at most this many beats to find a fair place
  jetTail: 0.15,           // the last bit of a jet hurts nobody: a lane change into its lane, clean but early, is not punished
  // The finish line is set by whoever leads: always so far off that they get there `finishTail` beats before the song ends, however many boosts and
  // trips they have had, so the race lasts as long as the song and is won in its finale. It is settled once they are this near (nobody sees further than about 8).
  view: 12,
  home: 4,                 // a fun run: nobody else brings the race to its end, so a runner who would still be out about this many beats before the song's end is hurried home (one more if the last fall is right before the line)
  extra: 40,               // beats of track kept in hand past the song's own length, for that
};
export const TUNE = { ...RACE, ...CHANGED, ...MORE };

// The charts, by level. each: things to do in 8 beats, quiet .. loud; cap: never more than this many in any 8. gap: the least beats between them, quiet .. loud
// (loud: the energy that counts as loud). pairs: how many hits of a phrase bring a second one half a beat later, in parts with at least `half` energy, from beat halfFrom on.
// wide: how often a block brings a second one, leaving one lane; side: ... or a low. squeeze: how often a low has blocks beside it, so it must be jumped. snacks: in 8 beats.
// teach: beats between the first lessons. rest: solver's beats between presses.
// moving: the part of all hits that is a flyer, a roller or a jet, from beat `from` on (under 1: that part of the song); lessons: the phrases after that in which each kind comes
// for the first time, alone; only: after its lesson no other kind comes again.
export const CHART = [null,
  { each: [1.4, 4.8], cap: 5, gap: [2, 1], loud: 0.75, half: 9,    halfFrom: 0,  pairs: 0,   wide: [0, 0.25],   side: 0,    squeeze: 0,    snacks: 1.6, teach: 4, rest: 1,   moving: 0.3, from: 0.5, lessons: { 0: 'roller', 2: 'jet' }, only: 'roller' },
  { each: [2.2, 5.4], cap: 6, gap: [1, 1], loud: 0.75, half: 0.75, halfFrom: 40, pairs: 0.6, wide: [0.3, 0.5],  side: 0.25, squeeze: 0.3,  snacks: 1.5, teach: 2, rest: 0.5, moving: 0.2,  from: 32,  lessons: { 0: 'roller', 1: 'flyer', 3: 'jet' } },
  { each: [2.9, 5.9], cap: 6, gap: [1, 1], loud: 0.4,  half: 0.4,  halfFrom: 24, pairs: 1,   wide: [0.3, 0.55], side: 0.25, squeeze: 0.45, snacks: 1.5, teach: 2, rest: 0.5, moving: 0.3,  from: 24,  lessons: { 0: 'flyer', 1: 'roller', 2: 'jet' } },
];

// The computer. see: beats it reads ahead. out: seconds its presses are out (deviation). blind: how often it does not notice a thing at all
// (wall: ... a wall). react: seconds before it notices a poo just thrown. greed: what a snack is worth to it (a trip costs 10).
// boost: chance each half-beat that it uses a full gut; save: waits for a busy stretch, at most that many half-beats. drop: chance each
// half-beat with half a gut that it throws; aim: only throws where it hurts. band: how much its attention slips for each beat it leads by past 2.
// chase: how much it sharpens for each beat it is behind past 1, down to floor times its usual slips. The two keep a race alive: levels 1 and 2 are
// clumsy by nature and pull themselves together when they are losing. quick: how many times as often it misses a thing that
// moves (and as many times again as it comes faster: `rate`) or a jet. duck: how often it does not see a poo coming down on it (without it: twice as often as anything else).
export const CPU = [null,
  { see: 3.5, out: 0.14,  blind: 0.62,  wall: 0.66,  react: 0.6,  greed: 0.4, boost: 0.08, save: 0,  drop: 0.05, quick: 1, aim: false, band: 0.5, chase: 0.22, floor: 0.25 },
  { see: 5,   out: 0.08,  blind: 0.26,  wall: 0.3,   react: 0.4,  greed: 0.8, boost: 0.22, save: 0,  drop: 0.1,  quick: 1, aim: false, band: 1.2, chase: 0.45, floor: 0.08 },
  { see: 6,   out: 0.042, blind: 0.022, wall: 0.022, react: 0.28, greed: 1.2, boost: 1,    save: 10, drop: 0.35, quick: 1, duck: 0.2, aim: true,  band: 0.1, chase: 0.03, floor: 0.4 },
];
