// Brown Belt: every number and every name. Rules (js/game), pictures (js/art, js/clay, js/render), sound and screens read this; nothing here imports anything.
// Lengths are world units (a fighter is 125 to 170 tall), times are seconds, cover is 0..100.
// Reach is measured between the two bodies (`gap`), not between their middles.

export const TITLE = 'Brown Belt', KEY = 'poobelt';
export const ROOM = { w: 1240, h: 640, wall: 52, floor: 128 };       // width; height of the picture; how near a wall a body can come; how much floor is seen below the line they stand on
export const FAR = 600;                                              // the two can never be further apart: the camera has to hold them both
export const RULES = { round: 60, sudden: 20, tie: 1, wins: 2, maxRounds: 5, intro: 1.5, over: 3.4, start: 300, buffer: 0.14, both: 0.07, comboFade: 0.84, splash: 0.10,
  guardMax: 100, guardRest: 15, guardHold: 5, broken: 1.0, breakGrab: 0.15, meterTime: 1.0, meterMax: 100, slipTime: 6, dash: 0.17, dashBack: 0.20, tap: 0.24,
  fall: 0.62, down: 0.42, rise: 0.42, fleckNear: 150, fleckCap: 1.2, counter: 1.15,
  // jumping: a crouch you can see, about 0.6 s in the air (up to the other one's head), a landing that can be punished
  squat: 0.083, jumpUp: 770, grav: 2480, land: 0.15, airBuffer: 0.24,
  comboMax: 5,                                                       // the fifth hit in one go always knocks down
  noGrab: 0.4,                                                       // nobody is grabbed the moment he gets up
  loadTime: 5,                                                       // a long shot charges for this long
  // the same move again and again: staleFree uses are free, every one after that is one step more tired (up to staleMax). A step is a slower start (share), a longer follow-through (seconds; in the air, stuck on landing),
  // less cover and a shorter reach (shares). Anything else he does takes a use off at once; left alone for stalePause seconds it comes back by staleRest uses a second (a long shot only once it is loaded again). From staleSoft steps on it knocks nobody down.
  staleFree: 3, staleMax: 4, stalePause: 2, staleRest: 1, staleOther: 1, staleWind: 0.28, staleRec: 0.10, staleCover: 0.20, staleReach: 0.08, staleSoft: 2,
  // a parry: Block pressed (not held) at most `parry` seconds before the hit, more for every step the move is tired. The attacker reels. Pressed again within parryWait seconds it is only a block: no hammering
  parry: 0.12, parryTired: 0.045, parryWait: 0.40, parryFree: 0.07, reel: 0.80, reelTired: 0.06, parryMeter: 9, breakTired: 0.05 };
/** moves that tire together: the second press of a jump is as tired as the first */
export const TIRES = { spin: 'mail', jet: 'dust', rub: 'grab', sit: 'grab' };
export const WALK = { fwd: 176, back: 138, dash: 640, dashBack: 560, jump: 330, jumpBack: 280, accel: 2600, slip: 260 };

/* Where on a body poop can be, and how much of the body each part is (adds up to 1). */
export const PARTS = ['head', 'front', 'back', 'arms', 'legs'];
export const AREA = { head: 0.27, front: 0.24, back: 0.17, arms: 0.13, legs: 0.19 };

/* THE MOVES. Every one has three parts: a wind-up that can be seen, the hit, and a follow-through in which its owner can do nothing.
   wind, act, rec    wind-up, the time it can hit, follow-through.  chainWind: the wind-up when it follows a hit
   reach             how big a gap it crosses.  step: how far the body goes forward during the wind-up.  lo, hi: from how high to how high it hits (a jumper whose feet are above hi is clear of it)
   high              'mid' any block stops it, 'low' only a crouching one, 'high' only a standing one, 'grab' none
   cover, on         how much it covers, and where (shares)
   stun, bstun, push the other's stun when hit, when blocked, and how fast they are pushed apart. bstun is always much shorter than what is left of the attacker's own move: block, then hit back
   bopen             extra follow-through when it was blocked.  open: the same when it was blocked or missed
   stop              hit-stop: the world holds its breath.  shake: the camera
   down              knocks down.  chain: what may follow when it has hit (nothing ever follows a blocked one).  meter: how much pressure a hit gives
   load              a long shot: it needs a full charge, and leaves this much of it (RULES.loadTime is how long a whole one takes)
   IN THE AIR (aloft): rec is only what is left of the pose; what counts is `land`, how long he is stuck after touching down (bopen on top when blocked, less when it hit: landHit).
   chain: what may be pressed next in the same jump, hit or not.  back: how far behind himself it reaches.  hover: how much of his weight he feels meanwhile */
export const MOVES = {
  fling:  { name: 'Fling', wind: 0.15, chainWind: 0.12, act: 0.06, rec: 0.28, bopen: 0.24, reach: 92, step: 10, lo: 45, hi: 95, high: 'mid', cover: 5, on: { head: 0.45, front: 0.45, arms: 0.10 }, stun: 0.60, bstun: 0.20, push: 190, stop: 0.05, shake: 3,
    chain: ['fling', 'smear', 'low', 'blast', 'skid'], meter: 7, light: true },
  low:    { name: 'Low Fling', wind: 0.17, chainWind: 0.13, act: 0.07, rec: 0.30, bopen: 0.24, reach: 98, step: 8, lo: 0, hi: 34, high: 'low', cover: 4.6, on: { legs: 0.85, front: 0.15 }, stun: 0.60, bstun: 0.20, push: 180, stop: 0.05, shake: 3,
    chain: ['fling', 'smear', 'low', 'blast', 'skid'], meter: 7, light: true },
  smear:  { name: 'Face Smear', wind: 0.25, chainWind: 0.19, act: 0.10, rec: 0.36, bopen: 0.30, reach: 42, step: 62, lo: 40, hi: 90, high: 'mid', cover: 10, on: { head: 0.9, front: 0.1 }, stun: 1.0, bstun: 0.24, push: 150, stop: 0.09, shake: 6,
    chain: ['blast', 'skid'], meter: 11 },
  gey:    { name: 'Geyser', wind: 0.17, act: 0.20, rec: 0.42, bopen: 0.22, reach: 62, step: 0, lo: 50, hi: 300, high: 'mid', cover: 12, on: { legs: 0.35, back: 0.25, front: 0.4 }, stun: 0.5, bstun: 0.22, push: 260, stop: 0.10, shake: 8,
    chain: [], meter: 10, low: 0.5 },
  blast:  { name: 'Butt Blast', wind: 0.60, chainWind: 0.32, act: 0.30, rec: 0.50, open: 0.36, reach: 520, step: 0, lo: 28, hi: 82, high: 'mid', cover: 20, on: { head: 0.25, front: 0.5, arms: 0.1, legs: 0.15 }, stun: 0.5, bstun: 0.34, push: 440, stop: 0.15, shake: 17,
    down: true, chain: ['brown'], meter: 14, stream: 1500, load: 0 },
  lob:    { name: 'Lob', wind: 0.44, act: 0.08, rec: 0.44, reach: 900, step: 0, lo: 0, hi: 200, high: 'high', cover: 15, on: { head: 0.75, back: 0.15, arms: 0.10 }, stun: 1.15, bstun: 0.28, push: 90, stop: 0.12, shake: 9,
    chain: [], meter: 11, air: 0.72, radius: 62, load: 0.3 },
  dry:    { name: 'Dry Puff', wind: 0.16, act: 0.06, rec: 0.30, reach: 0, step: 0, lo: 0, hi: 0, high: 'mid', cover: 0, on: {}, stun: 0, bstun: 0, push: 0, stop: 0, shake: 0, chain: [], meter: 0 },
  skid:   { name: 'Skid', wind: 0.24, act: 0.46, rec: 0.42, open: 0.32, reach: 14, step: 0, lo: 0, hi: 44, high: 'low', cover: 9, on: { legs: 0.7, back: 0.1, front: 0.2 }, stun: 0.5, bstun: 0.26, push: 230, bpush: 0.4, stop: 0.10, shake: 9,
    down: true, chain: ['brown'], meter: 10, slide: 880 },
  grab:   { name: 'Grab', wind: 0.20, act: 0.08, rec: 0.48, reach: 34, step: 30, lo: 0, hi: 14, high: 'grab', cover: 0, on: {}, stun: 0, bstun: 0, push: 0, stop: 0.05, shake: 2, chain: [], meter: 0 },
  shake:  { name: 'Shake Off', wind: 0.24, act: 0.50, rec: 0.42, reach: 120, step: 0, lo: 0, hi: 200, high: 'mid', cover: 0, on: {}, stun: 0.35, bstun: 0.15, push: 210, stop: 0.03, shake: 4, chain: [], meter: 4,
    off: 0.36, offMax: 17, stick: 0.32 },
  brown:  { name: 'Code Brown', wind: 1.05, chainWind: 0.50, act: 1.05, rec: 0.72, reach: 900, step: 0, lo: 0, hi: 170, high: 'mid', cover: 31, on: { head: 0.26, front: 0.36, arms: 0.14, legs: 0.24 }, stun: 0.5, bstun: 0.4, push: 120, stop: 0.22, shake: 20,
    down: true, chain: [], meter: 0, stream: 2100, ticks: 10, stuck: 0.33 },
  mail:   { name: 'Air Mail', aloft: true, wind: 0.10, act: 0.07, rec: 0.16, land: 0.20, landHit: 0.05, bopen: 0.44, reach: 78, back: 8, high: 'high', cover: 7, on: { head: 0.6, front: 0.3, arms: 0.1 }, stun: 0.80, bstun: 0.24, push: 130, stop: 0.07, shake: 5,
    chain: ['spin', 'bomb', 'hat', 'dust'], meter: 8 },
  dust:   { name: 'Crop Duster', aloft: true, wind: 0.09, act: 0.34, rec: 0.12, land: 0.28, landHit: 0.14, bopen: 0.24, reach: 0, back: 0, high: 'high', cover: 13, on: { head: 0.6, back: 0.2, arms: 0.2 }, stun: 0.55, bstun: 0.22, push: 40, stop: 0.03, shake: 3,
    chain: ['jet', 'bomb'], meter: 11, lumps: 6 },
  bomb:   { name: 'Cannonbum', aloft: true, wind: 0.20, act: 0.24, rec: 0.10, land: 0.56, landHit: 0.26, bopen: 0.24, reach: 0, back: 0, high: 'high', cover: 14, on: { head: 0.7, front: 0.2, arms: 0.1 }, stun: 0.6, bstun: 0.30, push: 230, stop: 0.13, shake: 13,
    down: true, chain: [], meter: 12, hover: 0, drop: 980 },
  spin:   { name: 'Sprinkler', aloft: true, wind: 0.08, act: 0.26, rec: 0.12, land: 0.34, landHit: 0.18, bopen: 0.24, reach: 84, back: 84, high: 'mid', cover: 10, on: { head: 0.35, front: 0.35, arms: 0.2, back: 0.1 }, stun: 0.6, bstun: 0.26, push: 300, stop: 0.10, shake: 9,
    down: true, chain: [], meter: 11, hover: 0.25 },
  jet:    { name: 'Second Wind', aloft: true, wind: 0.09, act: 0.22, rec: 0.12, land: 0.36, landHit: 0.20, bopen: 0.24, reach: 6, back: 6, high: 'high', cover: 13, on: { head: 0.7, back: 0.2, arms: 0.1 }, stun: 0.6, bstun: 0.30, push: 90, stop: 0.12, shake: 10,
    down: true, chain: [], meter: 12, hover: 0.3, kick: 420 },
  hat:    { name: 'Party Hat', aloft: true, wind: 0.10, act: 0.18, rec: 0.14, land: 0.48, landHit: 0.2, bopen: 0, reach: -14, back: 0, high: 'grab', cover: 0, on: {}, stun: 0, bstun: 0, push: 0, stop: 0.06, shake: 3, chain: [], meter: 0 },
};
/* The throws a Grab turns into. at: when the cover lands (seconds, share). */
export const THROWS = {
  rub: { name: 'Nose Dive', cover: 14, on: { head: 0.8, front: 0.2 }, time: 1.42, at: [[0.52, 0.4], [0.76, 0.3], [1.0, 0.3]], free: 1.42, meter: 13 },
  sit: { name: 'Hot Seat', cover: 14, on: { head: 0.35, front: 0.35, back: 0.1, legs: 0.2 }, time: 1.5, at: [[0.70, 0.55], [1.02, 0.45]], free: 1.5, meter: 13 },
  hat: { name: 'Party Hat', cover: 15, on: { head: 0.85, front: 0.15 }, time: 1.2, at: [[0.24, 0.4], [0.58, 0.3], [0.92, 0.3]], free: 1.2, meter: 13 },
};
export const MOVE_IDS = Object.keys(MOVES);
export const LONG = MOVE_IDS.filter((k) => MOVES[k].load !== undefined);      // what the charge is for
/** What to press, in words, for the list of moves. T: towards, A: away, D: down, J: up. */
export const HOW = [
  ['fling', ['fling'], 'Quick. Three that hit join up.'], ['low', ['D', 'fling'], 'At the shins. Only a crouching block stops it.'], ['smear', ['T', 'fling'], 'Up close: a handful, all over the face. They stagger for a second.'],
  ['gey', ['A', 'fling'], 'Straight up. It knocks a jumper out of the air.'],
  ['blast', ['blast'], 'Turn round, hold it, FIRE. Strong and long, then it has to load up again.'], ['lob', ['A', 'blast'], 'Comes down on the head. Block it standing up. Uses the load too.'], ['skid', ['D', 'blast'], 'Slide on your bum. The streak stays slippery. Jump over it.'],
  ['grab', ['grab'], 'Goes straight through a block. Away: sit on them.'], ['shake', ['D', 'grab'], 'Shake some of it off, onto them. You are wide open.'], ['brown', ['fling', '+', 'blast'], 'With a full gut only. Stand back.'],
];
export const HOW_AIR = [
  ['mail', ['fling'], 'A handful, thrown down at them. If it hits, land and carry on.'], ['spin', ['fling', 'then', 'fling'], 'Spin and spray all round you. Knocks down.'],
  ['dust', ['blast'], 'A string of lumps, strewn along your jump.'], ['jet', ['blast', 'then', 'blast'], 'Fire straight down and shoot up a second time.'],
  ['bomb', ['D', 'blast'], 'Tuck in, then drop bum first. Miss, and you sit there.'], ['hat', ['grab'], 'Close, over them: sit on their head. Goes through a block.'],
];

/* THE CAST. size: how wide and high the rig is; hw: half the body; speed: walking; soak: how much of a hit stays on him; reach: arms. `own` is where a move of his own will go: { id, ... } or null.
   weight is what the voices are made from (js/audio/voice.js). */
export const CAST = [
  { id: 'rabbit', name: 'Bun-Bun', animal: 'Rabbit', size: [94, 140], hw: 45, speed: 1.16, soak: 1.10, reach: 0.98, weight: 0.75, own: null },
  { id: 'wombat', name: 'Cubby', animal: 'Bear', size: [114, 130], hw: 50, speed: 0.98, soak: 0.98, reach: 0.98, weight: 1.3, own: null },
  { id: 'cow', name: 'Patty', animal: 'Cow', size: [134, 153], hw: 46, speed: 0.98, soak: 1.00, reach: 1.04, weight: 1.6, own: null },
  { id: 'bird', name: 'Splat', animal: 'Pigeon', size: [97, 124], hw: 48, speed: 1.12, soak: 1.10, reach: 0.96, weight: 0.6, own: null },
  { id: 'hippo', name: 'Propeller', animal: 'Hippo', size: [146, 149], hw: 56, speed: 0.90, soak: 0.93, reach: 1.02, weight: 1.8, own: null },
  { id: 'penguin', name: 'Squirt', animal: 'Penguin', size: [94, 135], hw: 41, speed: 1.04, soak: 1.05, reach: 0.96, weight: 0.85, own: null },
  { id: 'goose', name: 'Honk', animal: 'Goose', size: [102, 150], hw: 39, speed: 1.10, soak: 1.04, reach: 1.02, weight: 1.0, own: null },
  { id: 'elephant', name: 'Dumpy', animal: 'Elephant', size: [150, 165], hw: 59, speed: 0.84, soak: 0.95, reach: 1.04, weight: 2.2, own: null },
];
export const CAST_BY_ID = Object.fromEntries(CAST.map((c) => [c.id, c]));

/* THE COMPUTER. jump: how much it likes to jump in; up: does it answer a jumper. see: how old what it sees is; think: time between two ideas; block: does it block what it saw coming; read: does it get high and low right; combo: does it go on after a hit;
   punish: does it use an opening; bold: attacks against waiting; brk: does it break a grab; parry: does it parry what it can see coming (surer the more tired the move); guess: how soon it knows a tired move, which it has seen often enough, for what it is */
export const CPUS = [null,
  { name: 'Drip', blurb: 'Presses things and hopes.', see: 0.42, think: [0.34, 0.95], block: 0.16, read: 0.45, combo: 0.22, punish: 0.2, bold: 0.50, brk: 0.04, jump: 0.5, up: 0.12, parry: 0.34, guess: 0.14 },
  { name: 'Plumber', blurb: 'Knows where the pipes go.', see: 0.27, think: [0.18, 0.55], block: 0.48, read: 0.72, combo: 0.55, punish: 0.6, bold: 0.72, brk: 0.22, jump: 0.9, up: 0.45, parry: 0.5, guess: 0.10 },
  { name: 'Grand Flusher', blurb: 'Nothing gets past the U-bend.', see: 0.17, think: [0.10, 0.34], block: 0.76, read: 0.92, combo: 0.86, punish: 0.92, bold: 0.86, brk: 0.5, jump: 1.0, up: 0.75, parry: 0.75, guess: 0.06 },
];

/* HANDS. KeyboardEvent.code. */
export const KEYS = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', fling: 'KeyF', blast: 'KeyG', grab: 'KeyH', block: 'Space' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', fling: 'KeyK', blast: 'KeyL', grab: 'Semicolon', block: 'ShiftRight' },
];
export const PAD = { fling: 'X', blast: 'Y', grab: 'B', block: 'RB' };
export const KEY_NAME = (c) => ({ ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Semicolon: ';', ShiftRight: 'Right Shift', Space: 'Space' })[c] || c.replace(/^Key|^Digit/, '');

/** The poop itself, sRGB 0..1: a little different for each fighter's own. */
export const POO = [[0.40, 0.235, 0.095], [0.335, 0.205, 0.10]];
