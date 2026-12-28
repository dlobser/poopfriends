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
  dropTries: 6,            // a poo is moved on at most this many beats to find a fair place
  // The finish line is set by whoever leads: always so far off that they get there `finishTail` beats before the song ends, however many boosts and
  // trips they have had, so the race lasts as long as the song and is won in its finale. It is settled once they are this near (nobody sees further than about 8).
  view: 12,
  home: 4,                 // a fun run: nobody else brings the race to its end, so a runner who would still be out about this many beats before the song's end is hurried home (one more if the last fall is right before the line)
  extra: 40,               // beats of track kept in hand past the song's own length, for that
};
export const TUNE = { ...RACE, ...CHANGED, ...MORE };

// The charts, by level. each: things to do in 8 beats, quiet .. loud. gap: the least beats between them, quiet .. loud. half: the energy from
// which half-beats are used, and from which beat. wide: how often a block brings a second one, leaving one lane. squeeze: how often a low
// has blocks beside it, so it must be jumped. snacks: in 8 beats. teach: beats between the first lessons. rest: solver's beats between presses.
export const CHART = [null,
  { each: [1.4, 5], gap: [2, 1], loud: 0.75, half: 9,    halfFrom: 0,  wide: [0, 0.25],    squeeze: 0,    snacks: 1.6, teach: 4, rest: 1 },
  { each: [2.6, 6.8], gap: [1, 1], loud: 0.75, half: 0.75, halfFrom: 40, wide: [0.35, 0.65], squeeze: 0.35, snacks: 1.5, teach: 2, rest: 0.5 },
  { each: [3.4, 7.9], gap: [1, 0.5], loud: 0.4, half: 0.4, halfFrom: 24, wide: [0.4, 0.75],  squeeze: 0.65, snacks: 1.5, teach: 2, rest: 0.5 },
];

// The computer. see: beats it reads ahead. out: seconds its presses are out (deviation). blind: how often it does not notice a thing at all
// (wall: ... a wall; a poo, which was not there a moment ago, twice as often). react: seconds before it notices a poo just dropped. greed: what a snack is worth to it (a trip costs 10).
// boost: chance each half-beat that it uses a full gut; save: waits for a busy stretch, at most that many half-beats. drop: chance each
// half-beat with half a gut; aim: only drops where it hurts. band: how much its attention slips for each beat it leads by past 2.
// chase: how much it sharpens for each beat it is behind past 1, down to floor times its usual slips. The two keep a race alive: levels 1 and 2 are
// clumsy by nature and pull themselves together when they are losing.
export const CPU = [null,
  { see: 3.5, out: 0.14,  blind: 0.62,  wall: 0.66,  react: 0.6,  greed: 0.4, boost: 0.08, save: 0,  drop: 0.02, aim: false, band: 0.5, chase: 0.22, floor: 0.25 },
  { see: 5,   out: 0.08,  blind: 0.26,  wall: 0.3,   react: 0.4,  greed: 0.8, boost: 0.22, save: 0,  drop: 0.06, aim: false, band: 1.2, chase: 0.45, floor: 0.08 },
  { see: 6,   out: 0.042, blind: 0.022, wall: 0.022, react: 0.28, greed: 1.2, boost: 1,    save: 10, drop: 0.5,  aim: true,  band: 0.1, chase: 0.03, floor: 0.4 },
];
