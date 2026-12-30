// Brown Belt: every number and every name. Rules (js/game), pictures (js/art, js/clay, js/render), sound and screens read this; nothing here imports anything.
// Lengths are world units (a fighter is 125 to 170 tall), times are seconds, cover is 0..100.
// Reach is measured between the two bodies (`gap`), not between their middles.

export const TITLE = 'Brown Belt', KEY = 'poobelt';
export const ROOM = { w: 1240, h: 640, wall: 52, floor: 128 };       // width; height of the picture; how near a wall a body can come; how much floor is seen below the line they stand on
export const FAR = 600;                                              // the two can never be further apart: the camera has to hold them both
export const RULES = { round: 60, sudden: 20, tie: 1, wins: 2, maxRounds: 5, intro: 1.5, over: 3.4, start: 300, buffer: 0.14, both: 0.07, comboFade: 0.84, splash: 0.10,
  guardMax: 100, guardRest: 15, guardHold: 5, broken: 1.0, breakGrab: 0.15, meterTime: 1.0, meterMax: 100, slipTime: 6, dash: 0.17, dashBack: 0.20, tap: 0.24,
  fall: 0.62, down: 0.42, rise: 0.42, fleckNear: 150, fleckCap: 1.2, counter: 1.15 };
export const WALK = { fwd: 176, back: 138, dash: 640, dashBack: 560, accel: 2600, slip: 260 };

/* Where on a body poop can be, and how much of the body each part is (adds up to 1). */
export const PARTS = ['head', 'front', 'back', 'arms', 'legs'];
export const AREA = { head: 0.27, front: 0.24, back: 0.17, arms: 0.13, legs: 0.19 };

/* THE MOVES.
   wind, act, rec    wind-up, the time it can hit, recovery.  chainWind: the wind-up when it follows a hit
   reach             how big a gap it crosses.  step: how far the body goes forward during the wind-up
   high              'mid' any block stops it, 'low' only a crouching one, 'high' only a standing one, 'grab' none
   cover, on         how much it covers, and where (shares)
   stun, bstun, push the other's stun when hit, when blocked, and how fast they are pushed apart
   stop              hit-stop: the world holds its breath.  shake: the camera
   down              knocks down.  chain: what may follow when it has hit.  bchain: when it was blocked.  meter: how much pressure a hit gives
   open              extra recovery when it was blocked or missed */
export const MOVES = {
  fling:  { name: 'Fling', wind: 0.11, act: 0.06, rec: 0.21, reach: 92, step: 10, high: 'mid', cover: 4.6, on: { head: 0.45, front: 0.45, arms: 0.10 }, stun: 0.36, bstun: 0.20, push: 190, stop: 0.05, shake: 3,
    chain: ['fling', 'smear', 'low', 'blast', 'skid'], bchain: ['fling', 'low', 'smear'], meter: 7, light: true },
  low:    { name: 'Low Fling', wind: 0.13, act: 0.07, rec: 0.23, reach: 98, step: 8, high: 'low', cover: 4.2, on: { legs: 0.85, front: 0.15 }, stun: 0.36, bstun: 0.20, push: 180, stop: 0.05, shake: 3,
    chain: ['fling', 'smear', 'low', 'blast', 'skid'], bchain: ['fling', 'low'], meter: 7, light: true },
  smear:  { name: 'Face Smear', wind: 0.19, act: 0.10, rec: 0.30, reach: 42, step: 62, high: 'mid', cover: 9, on: { head: 0.9, front: 0.1 }, stun: 0.50, bstun: 0.22, push: 150, stop: 0.09, shake: 6,
    chain: ['blast', 'skid'], bchain: [], meter: 11 },
  blast:  { name: 'Butt Blast', wind: 0.56, chainWind: 0.27, act: 0.30, rec: 0.42, open: 0.26, reach: 520, step: 0, high: 'mid', cover: 14, on: { head: 0.25, front: 0.5, arms: 0.1, legs: 0.15 }, stun: 0.5, bstun: 0.30, push: 420, stop: 0.15, shake: 15,
    down: true, chain: ['brown'], bchain: [], meter: 14, stream: 1500 },
  lob:    { name: 'Lob', wind: 0.40, act: 0.08, rec: 0.36, reach: 900, step: 0, high: 'high', cover: 10, on: { head: 0.75, back: 0.15, arms: 0.10 }, stun: 0.55, bstun: 0.26, push: 90, stop: 0.10, shake: 7,
    chain: [], bchain: [], meter: 10, air: 0.72, radius: 62 },
  skid:   { name: 'Skid', wind: 0.20, act: 0.46, rec: 0.36, open: 0.22, reach: 14, step: 0, high: 'low', cover: 8, on: { legs: 0.7, back: 0.1, front: 0.2 }, stun: 0.5, bstun: 0.26, push: 230, stop: 0.10, shake: 9,
    down: true, chain: ['brown'], bchain: [], meter: 10, slide: 880 },
  grab:   { name: 'Grab', wind: 0.15, act: 0.08, rec: 0.36, reach: 34, step: 30, high: 'grab', cover: 0, on: {}, stun: 0, bstun: 0, push: 0, stop: 0.05, shake: 2, chain: [], bchain: [], meter: 0 },
  shake:  { name: 'Shake Off', wind: 0.20, act: 0.50, rec: 0.36, reach: 120, step: 0, high: 'mid', cover: 0, on: {}, stun: 0.25, bstun: 0.15, push: 210, stop: 0.03, shake: 4, chain: [], bchain: [], meter: 4,
    off: 0.36, offMax: 17, stick: 0.32 },
  brown:  { name: 'Code Brown', wind: 1.05, chainWind: 0.50, act: 1.05, rec: 0.62, reach: 900, step: 0, high: 'mid', cover: 31, on: { head: 0.26, front: 0.36, arms: 0.14, legs: 0.24 }, stun: 0.5, bstun: 0.4, push: 120, stop: 0.22, shake: 20,
    down: true, chain: [], bchain: [], meter: 0, stream: 2100, ticks: 10, stuck: 0.33 },
};
/* The two throws a Grab turns into. at: when the cover lands (seconds, share). */
export const THROWS = {
  rub: { name: 'Nose Dive', cover: 13, on: { head: 0.8, front: 0.2 }, time: 1.42, at: [[0.52, 0.4], [0.76, 0.3], [1.0, 0.3]], free: 1.42, meter: 13 },
  sit: { name: 'Hot Seat', cover: 13, on: { head: 0.35, front: 0.35, back: 0.1, legs: 0.2 }, time: 1.5, at: [[0.70, 0.55], [1.02, 0.45]], free: 1.5, meter: 13 },
};
export const MOVE_IDS = Object.keys(MOVES);
/** What to press, in words, for the list of moves. T: towards, A: away, D: down. */
export const HOW = [
  ['fling', ['fling'], 'Quick. Three in a row join up.'], ['low', ['D', 'fling'], 'At the shins. Only a crouching block stops it.'], ['smear', ['T', 'fling'], 'Up close: a handful, all over the face.'],
  ['blast', ['blast'], 'Turn round, hold it, FIRE. Slow, but it crosses the room.'], ['lob', ['A', 'blast'], 'Comes down on the head. Block it standing up.'], ['skid', ['D', 'blast'], 'Slide on your bum. The streak stays slippery.'],
  ['grab', ['grab'], 'Goes straight through a block. Away: sit on them.'], ['shake', ['D', 'grab'], 'Shake some of it off, onto them. You are wide open.'], ['brown', ['fling', '+', 'blast'], 'With a full gut only. Stand back.'],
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

/* THE COMPUTER. see: how old what it sees is; think: time between two ideas; block: does it block what it saw coming; read: does it get high and low right; combo: does it go on after a hit;
   punish: does it use an opening; bold: attacks against waiting; brk: does it break a grab */
export const CPUS = [null,
  { name: 'Drip', blurb: 'Presses things and hopes.', see: 0.42, think: [0.34, 0.95], block: 0.16, read: 0.45, combo: 0.22, punish: 0.2, bold: 0.50, brk: 0.04 },
  { name: 'Plumber', blurb: 'Knows where the pipes go.', see: 0.27, think: [0.18, 0.55], block: 0.48, read: 0.72, combo: 0.55, punish: 0.6, bold: 0.72, brk: 0.22 },
  { name: 'Grand Flusher', blurb: 'Nothing gets past the U-bend.', see: 0.17, think: [0.10, 0.34], block: 0.76, read: 0.92, combo: 0.86, punish: 0.92, bold: 0.86, brk: 0.5 },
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
