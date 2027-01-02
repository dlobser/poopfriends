// 1 v 1: every number of it. CONTRACT.md section 20.
export const TO = [5, 10, 15], MINUTES = [3, 5, 10];      // what the setup screen offers
export const RULES = {
  ready: 2.4,        // seconds of "Ready" before anybody can move
  down: 2,           // flopped for so long, then back somewhere else, clean
  safe: 1.2,         // nothing sticks to him for so long after that (until he throws something himself)
  hurt: 0.9,        // what a poop takes off a player, of what it takes off a friend in the one-player game: a duel should last a few seconds
  gold: 0.5,         // the Golden Toilet, of that: it reaches a long way, and two in three floppings were its own
  self: 1,           // his own burst: SELF in shots.js has halved it already
  push: 1.6,
  swift: 1.35,       // on roller skates
  over: 60,          // level when the time is up: the next flopping wins, for so long at most
  reach: 34,
};
/** how long a power lasts here. Shorter than alone: the other one has to live with it */
export const POWER = { sauce: 14, fresh: 7, skates: 16, steam: 14 };
/** seconds until a thing is back after it was taken. The best is the slowest */
export const BACK = {
  nuggets: 10, scoops: 10, log: 14, gas: 12, nuggets_box: 18, scoops_tub: 18, logs_crate: 24, gas_tank: 24, bumbag: 40,
  roll: 12, rolls: 20, shower: 50, patch: 14, raincoat: 32, umbrella: 45,
  w_squeezy: 12, w_bucket: 14, w_softserve: 16, w_horn: 18, w_logger: 24, w_throne: 60,
  skates: 40, steam: 40, sauce: 55, fresh: 60,
};
/** these are not there at the start: the first ones come after this share of their time */
export const LATE = { w_throne: 0.35, sauce: 0.4, fresh: 0.5, skates: 0.3, steam: 0.3, shower: 0.3, umbrella: 0.3, w_logger: 0.3 };
/** every thing comes back whole: a little more in a cup than alone */
export const AMMO_SHARE = 1.5;
/** who can be played: the eight friends, all the same size and as quick as each other */
export const WHO = ['rabbit', 'goose', 'penguin', 'cow', 'bird', 'wombat', 'elephant', 'hippo'];
export const TALL = 64;      // how high each is drawn
