// The shaft, as data. Units: 900 wide on an upright phone, y DOWN. Rooms run into each other; `FLOORS` says where each begins and what it is called.
// walls: { p: [[x, y] ...], t (thickness), kind: side | wall | soft (deadens) | spring (throws back) }      pins: [x, y, r] small hard things
// spots: bumper (fat, throws back, scores) | gate (gold, the better way out: pays more for every one in the same drop) | gold (a nugget)
// cups: { id, name, x, y, r, hold (s), out: [vx, vy], alt (the other way: a tap to that side while it is held picks it), pay, look }  holes that swallow a poo for a moment and spit it out, always the same way. Once a drop each
// props: things that fall over or break, once a game. kind: stack (pieces fly off) | plank (falls over and lies there as a ramp) | web (tears; slows) | cap (pops off; drips ever after). See sim.js: nothing they leave behind can hold a poo
// parts: what the player works. knob: where to press. at: [x0, y0, x1, y1], where a poo must be for the part to matter to it. key: -1 | 1, which arrow key. See sim.js.
// Between any two fixed things there is room for the biggest poo (72), or no room at all: nothing can wedge.
export const POOS = {      // heavy: how much of a blow it feels (lift). spin: how long it goes round the bowl
  rabbit:   { r: 22, lift: 1.00, rest: 0.30, spin: 1.00, tag: 'Small and lively' },
  wombat:   { w: 40, lift: 0.92, rest: 0.12, spin: 0.85, tag: 'A cube: slides, never rolls' },
  goose:    { r: 21, lift: 1.05, rest: 0.55, spin: 1.12, tag: 'Bounces off everything' },
  cow:      { r: 30, lift: 0.80, rest: 0.05, spin: 0.90, tag: 'Heavy: short spin, small bounce' },
  penguin:  { r: 18, lift: 1.10, rest: 0.30, spin: 1.22, tag: 'Tiny: spins longest, fits a hole' },
  elephant: { r: 36, lift: 0.66, rest: 0.08, spin: 0.76, tag: 'Huge: hardly spins, hard to push' },
};
export const QUEUE = ['rabbit', 'wombat', 'goose', 'cow', 'penguin', 'elephant'];
export const BIG = 72;

export const XL = 30, XR = 810, CX = 420, W = 900, H = 7560;

/* ---- the bowl at the top. A throw lands on its rim and goes round, down to the drain */
export const BOWL = { x: 420, y: 470, rx: 245, ry: 122, deep: 58, mouth: 905 };
export const LEDGE = { x0: 30, x1: 176, y: 716 };
export const HAND = { x: 152, y: 556, maxPull: 210 };
export const FAN = 70 * Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u, TAU = Math.PI * 2;
/** One throw, worked out from beginning to end. aim: the way it is thrown (0 = right, minus = up: the far rim; plus: the near rim). Up and down go round opposite ways.
    Harder: more turns, longer, and out of the drain faster. The same throw always does the same; `wob` (small) is all the luck there is. */
export function spiral(def, aim, power, wob = 0) {
  const p = clamp(power, 0, 1), off = clamp(aim + 0.2, -1.1, 1.1), s = off <= 0 ? 1 : -1, th0 = Math.PI + s * (0.45 + Math.abs(off) * 0.9), N = (1.05 + 1.35 * p) * def.spin, fly = 0.5, T = (1.75 + 1.1 * p) * (0.75 + 0.25 * def.spin);
  const n = 60, acc = [0]; const rad = (u) => 0.13 + 0.80 * Math.pow(1 - u, 0.82); for (let i = 1; i <= n; i++) acc.push(acc[i - 1] + 1 / (rad((i - 0.5) / n) + 0.6)); const turn = (u) => { const f = clamp(u, 0, 1) * n, i = Math.min(n - 1, f | 0); return lerp(acc[i], acc[i + 1], f - i) / acc[n]; };
  const at = (t) => {   // -> x, y, k (how near: size), r, th, phase
    if (t < fly) { const u = t / fly, e = pos(0); return { x: lerp(HAND.x, e.x, u), y: lerp(HAND.y, e.y, u) - 150 * 4 * u * (1 - u) * (0.6 + 0.4 * p), k: 1, r: 1, th: th0, fly: true }; }
    const u = clamp((t - fly) / T, 0, 1); return pos(u * (1.3 - 0.3 * u));      // it loses speed all the way in: the eye can follow it to the drain
  };
  const pos = (u) => { const r = rad(clamp(u, 0, 1)), th = th0 + s * TAU * N * turn(u); return { x: BOWL.x + Math.cos(th) * BOWL.rx * r, y: BOWL.y + Math.sin(th) * BOWL.ry * r + (1 - r) * BOWL.deep, k: 0.82 + 0.12 * Math.sin(th) * r - 0.10 * (1 - r), r, th, fly: false }; };
  // Where it stands on its last round is the way it goes: a fan, FAN either side of straight down, every angle as likely as the next. Harder throws leave faster
  const out = th0 + s * TAU * N + wob, g = Math.asin(Math.cos(out)) / (Math.PI / 2), a = g * FAN, v = 320 + 420 * p + 50 * Math.sin(out * 2 + 1);
  return { at, s, N, time: fly + T, fly, out: { vx: Math.sin(a) * v, vy: Math.cos(a) * v, a } };
}

export const FLOORS = [
  { y: 0,    name: 'The Bowl',        color: [150, 176, 172] },
  { y: 880,  name: 'The Splash',      color: [44, 118, 118] },
  { y: 1830, name: 'Cushions and Bumps', color: [110, 150, 182] },
  { y: 2700, name: 'The Paddle',      color: [150, 108, 78] },
  { y: 3470, name: 'The Blowhole',    color: [78, 116, 112] },
  { y: 4260, name: 'The Big Flippers', color: [156, 84, 66] },
  { y: 5300, name: 'The Seesaw',      color: [92, 72, 102] },
  { y: 6050, name: 'The Last Kick',   color: [108, 136, 72] },
  { y: 6900, name: 'The Bowls',       color: [78, 88, 110] },
];

const walls = [], pins = [], parts = [], spots = [], rides = [], props = [];
const wall = (p, o = {}) => walls.push({ p, t: 18, layer: 1, kind: 'wall', ...o }), soft = (p, t = 36) => wall(p, { kind: 'soft', t }), spring = (p, t = 24) => wall(p, { kind: 'spring', t });
const bump = (x, y, r, points = 50) => spots.push({ kind: 'bumper', x, y, r, points }), gate = (id, x0, x1, y, o = {}) => spots.push({ kind: 'gate', id, x0, x1, y, x: (x0 + x1) / 2, ...o });
const cup = (id, name, x, y, out, o = {}) => spots.push({ kind: 'cup', id, name, x, y, r: 34, hold: 0.62, pay: 100, out, ...o }), ledge = (a, b) => wall([a, b], { t: 20 });
/** a stack stands on a peg: a knob of its own (peg: its radius), or on something that is there anyway */
const stack = (id, name, x, y, w, h, pieces, o = {}) => { props.push({ id, kind: 'stack', name, x, y, w, h, pieces, pay: 100, ...o }); if (o.peg) pins.push([x, y + h / 2 + o.peg, o.peg]); };
/** hinge, how long, how it stands, how it lies */
const plank = (id, name, x, y, len, a0, a1, o = {}) => props.push({ id, kind: 'plank', name, hx: x, hy: y, len, a0, a1, x: x + Math.cos(a0) * len / 2, y: y + Math.sin(a0) * len / 2, w: 30, h: len, pay: 100, ...o });
const web = (id, name, a, b, look, o = {}) => props.push({ id, kind: 'web', name, a, b, look, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.abs(b[0] - a[0]), h: 60, pay: 50, ...o });
const cap = (id, name, x, y, side) => props.push({ id, kind: 'cap', name, x, y, w: 44, h: 52, side, pay: 100 });
const ROLLS = (h) => [[0, h / 2 - 22], [0, h / 2 - 62]].map(([x, y]) => ({ s: 'star', x, y, k: 0.82 })), SOAP = [[52, 0, 22, 0xbfe39a, 0.03], [44, 3, 1, 0xf4e6b4, -0.06], [36, -2, -19, 0xbfe39a, 0.05]].map(([w, x, y, c, a]) => ({ bar: [w, 21, c], x, y, a })),
  BOTTLE = (h, c, x = 0, y = 0) => [{ bar: [27, h - 24, c], label: 1, x, y: y + 11, a: 0 }, { bar: [14, 18, 0xfffaf0], x, y: y - h / 2 + 8, a: 0 }];
const S = Math.PI;

wall([[XL - 10, -900], [XL - 10, H]], { t: 20, kind: 'side' });
wall([[XR + 10, -900], [XR + 10, H]], { t: 20, kind: 'side' });
wall([[XL, LEDGE.y + 10], [LEDGE.x1, LEDGE.y + 10]], { t: 22, kind: 'ledge' });
wall([[XL, 880], [XR, 880]], { t: 22, kind: 'ledge' });      // what the bowl stands on: nothing gets back up

/* ---- 1 The Splash. Left: fat bumpers. Right: a hard slide and a cushion. In the middle a slow cross. The board at the bottom says which way out: right is better */
bump(238, 1176, 44); bump(372, 1300, 26); bump(150, 1400, 20);
soft([[628, 1448], [700, 1408]], 34); pins.push([424, 1150, 13], [32, 1250, 26], [810, 1150, 34]);
parts.push({ id: 'flipB', kind: 'flipper', floor: 1, x: 664, y: 1256, len: 146, v0: [-580, -760], v1: [-120, -780], a: [S - 0.36, S + 0.52], knob: [664, 1256], at: [470, 960, 790, 1350], key: 1, name: 'Flipper' });
parts.push({ id: 'cross1', kind: 'cross', auto: true, floor: 1, x: 452, y: 1440, len: 72, rate: 1.5, knob: [452, 1440] });
parts.push({ id: 'kickL', kind: 'kick', floor: 1, x: XL, y: 1570, side: 1, v: [600, -330], zone: [XL, 1490, 150, 1640], knob: [112, 1668], at: [XL, 1330, 190, 1650], key: -1, name: 'Kicker' });
parts.push({ id: 'board', kind: 'tip', floor: 1, x: 462, y: 1650, len: 236, a: [-0.42, 0.42], back: 2.6, knob: [462, 1650], at: [190, 1300, 700, 1690], name: 'Tipping board' });
wall([[250, 1836], [CX, 1752], [590, 1836]]); wall([[CX, 1752], [CX, 2640]]);
gate('g1', 600, 810, 1868);

ledge([812, 1560], [752, 1590]); pins.push([288, 1406, 14]);
cup('plug', 'The Plughole', 712, 1106, [-330, -190], { look: 'plug' }); cup('dryer', 'The Tumble Dryer', 122, 1262, [330, -400], { look: 'dryer' });
stack('rolls', 'Loo rolls', 212, 1672, 46, 84, ROLLS(84), { peg: 12 }); web('web1', 'Cobweb', [32, 1862], [244, 1842], 'web'); plank('plank1', 'Loose board', 597, 1842, 112, -S / 2 + 0.05, 0.31);

/* ---- 2 left, The Cushions: soft and slow. A puff and a flap keep it out of the snake */
soft([[XL, 1990], [172, 2046]]); soft([[CX, 2120], [282, 2176]]);
parts.push({ id: 'puff', kind: 'puff', floor: 2, x: XL, y: 2270, side: 1, v: [560, -150], zone: [XL, 2190, 250, 2370], knob: [112, 2392], at: [XL, 2100, 260, 2380], key: -1, name: 'Air puff' });
parts.push({ id: 'fork', kind: 'flap', floor: 2, x: 250, y: 2470, len: 132, a: [-S / 2 + 0.76, -S / 2 - 0.62], knob: [250, 2478], at: [XL, 1840, 411, 2400], key: 1, name: 'Flap' });
wall([[250, 2486], [156, 2546], [156, 2690]]); wall([[250, 2486], [264, 2690]]);
gate('g2l', 273, 411, 2620);
cup('sock', 'The Sock', 232, 2128, [-300, -170], { look: 'sock' });
/* ---- 2 right, The Bumps: three bumpers and one flipper. Down the left is the plain way; carried to the right it goes through the gate */
bump(546, 2006, 34); bump(684, 2086, 30); bump(556, 2236, 24); spring([[XR + 4, 2200], [XR + 4, 2330]]);
parts.push({ id: 'flipA', kind: 'flipper', floor: 2, x: 704, y: 2480, len: 156, v0: [240, -330], v1: [330, -420], a: [S - 0.42, S + 0.46], knob: [704, 2480], at: [429, 1900, 810, 2600], key: 1, name: 'Flipper' });
parts.push({ id: 'kickS', kind: 'kick', floor: 2, x: XR, y: 1975, side: -1, v: [-560, -430], zone: [640, 1890, XR, 2060], knob: [728, 2170], at: [600, 1840, XR, 2070], key: 1, name: 'Kicker' });
parts.push({ id: 'draft', kind: 'puff', floor: 2, x: CX + 9, y: 2350, side: 1, v: [430, -360], zone: [429, 2270, 620, 2430], knob: [492, 2476], at: [429, 2070, 630, 2440], key: -1, name: 'Breeze' });
wall([[704, 2500], [704, 2670]]); gate('g2r', 713, 810, 2610);

ledge([429, 2140], [468, 2154]); stack('bottles', 'Bubble bath', 450, 2108, 34, 56, BOTTLE(56, 0x7fd0b4), { glass: true });
cap('cap1', 'Pipe cap', 790, 2712, -1);

/* ---- 3 The Paddle: a wheel to turn, a loose heap of pins on the left, a fat one on the right. The floor runs left, with a way past it down the right side; the gate is a hatch in it */
parts.push({ id: 'wheel', kind: 'wheel', floor: 3, x: CX, y: 2925, len: 116, knob: [CX, 2925], at: [270, 2640, 570, 2960], name: 'Paddle' });
pins.push([146, 2850, 13], [214, 2966, 18], [140, 3084, 12]); bump(668, 3040, 44);
wall([[704, 3258], [606, 3290]]); wall([[462, 3336], [252, 3404]]);
parts.push({ id: 'hatch', kind: 'hatch', floor: 3, x: 534, y: 3313, len: 146, a: Math.atan2(-46, 144), slide: 152, knob: [534, 3388], at: [430, 3030, 810, 3340], key: 1, name: 'Hatch' });
parts.push({ id: 'kickP', kind: 'kick', floor: 3, x: XL, y: 3300, side: 1, v: [780, -560], zone: [XL, 3210, 160, 3400], knob: [112, 3436], at: [XL, 3080, 260, 3410], key: -1, name: 'Kicker' });
gate('g3', 462, 606, 3432);

ledge([812, 2830], [748, 2864]); ledge([812, 3440], [752, 3470]); cup('mouse', 'The Mouse Hole', 764, 3068, [-430, -250], { look: 'mouse' }); cup('cave', 'The Sponge Cave', 610, 2800, [330, -160], { alt: [-330, -160], hold: 1.0, look: 'cave', pay: 150 });      // left to itself the cave spits it into the side lane
stack('soap1', 'Soap tower', 214, 2914, 56, 64, SOAP); plank('plank2', 'Prop', 246, 3412, 100, -S / 2, -S - 0.36);

parts.push({ id: 'kickC', kind: 'kick', floor: 3, x: XR, y: 2960, side: -1, v: [-520, -390], zone: [650, 2872, XR, 3030], knob: [738, 2890], at: [600, 2660, XR, 3030], key: 1, name: 'Kicker' });      // out of the side, over the bumper, to the hatch

/* ---- 4 The Blowhole. Left bay: a jet throws it over the wall, a flap below lifts it back for another go. Right bay: a puff to clear the wedge */
wall([[330, 3580], [330, 4210]]); wall([[XL, 3880], [226, 3952], [226, 4000]]);
parts.push({ id: 'jet', kind: 'jet', floor: 4, x: 150, y: 3918, side: 0, v: [300, -950], zone: [60, 3690, 322, 3950], knob: [120, 3996], at: [XL, 3480, 322, 3950], key: -1, name: 'Jet' });
parts.push({ id: 'ladderflap', kind: 'flap', floor: 4, x: 322, y: 4130, len: 142, a: [-S / 2, -S / 2 - 0.72], knob: [314, 4140], at: [200, 3900, 330, 4080], key: 1, name: 'Ladder flap' });
wall([[226, 4000], [204, 4060]]); rides.push({ id: 'ladder', kind: 'ladder', needs: 'ladderflap', from: [284, 4060, 60], path: [[284, 4060], [284, 3560], [190, 3500]], speed: 400, out: [-40, 40] });
bump(606, 3650, 40); bump(452, 3760, 22); soft([[XR, 3776], [694, 3818]], 30); pins.push([575, 3872, 14]);
parts.push({ id: 'gust', kind: 'puff', floor: 4, x: 339, y: 3990, side: 1, v: [520, -330], zone: [339, 3880, 570, 4110], knob: [392, 4120], at: [339, 3720, 600, 4120], key: 1, name: 'Air puff' });
wall([[446, 4210], [530, 4110], [614, 4210]]); gate('g4', 623, 810, 4236);
rides.push({ id: 'hole', kind: 'pipe', from: [752, 3752, 34], small: 19, path: [[752, 3756], [752, 4330], [700, 4420], [700, 5150], [560, 5290], [560, 5760], [CX, 5880], [CX, 5990]], speed: 560, out: [0, 160] });      // behind the wall: only the tiny ones
spots.push({ kind: 'gold', x: 700, y: 4800, r: 26, layer: 0 });

pins.push([500, 3562, 14], [276, 3078, 12], [812, 4196, 24], [505, 4530, 11], [186, 4846, 13], [330, 4880, 12], [560, 4880, 12], [566, 3890, 13], [300, 6330, 13], [366, 4640, 12], [214, 5930, 13], [486, 4716, 12], [286, 6700, 12]); cup('bucket', 'The Bucket', 194, 3566, [330, -300], { look: 'bucket' }); cup('kettle', 'The Kettle', 644, 4104, [300, -240], { alt: [-420, -330], hold: 1.05, look: 'kettle' });
stack('bottle2', 'Last bottle', 530, 4070, 30, 62, BOTTLE(62, 0xe6b04a), { glass: true }); web('sheet', 'Wet towel', [628, 4292], [806, 4292], 'sheet');

/* ---- 5 The Big Flippers: bumpers up high, an arch that counts only from below, two long flippers to hold, to let go, and to swing in time */
bump(236, 4590, 46); bump(620, 4570, 32); bump(430, 4440, 24); spring([[XL - 4, 4500], [XL - 4, 4640]]); spring([[XR + 4, 4660], [XR + 4, 4800]]);
gate('arch', 362, 488, 4620, { up: true });
parts.push({ id: 'kickU', kind: 'kick', floor: 5, x: XR, y: 4420, side: -1, v: [-560, -260], zone: [620, 4320, XR, 4520], knob: [728, 4530], at: [600, 4240, XR, 4540], key: 1, name: 'Kicker' });
wall([[136, 4974], [196, 5030]]); wall([[704, 4974], [644, 5030]]);      // and a way down behind either of them
parts.push({ id: 'flipL', kind: 'flipper', floor: 5, x: 196, y: 5036, len: 158, v0: [690, -640], v1: [130, -1060], a: [0.42, -0.5], knob: [196, 5036], at: [XL, 4640, 420, 5170], key: -1, name: 'Left flipper' });
parts.push({ id: 'flipR', kind: 'flipper', floor: 5, x: 644, y: 5036, len: 158, v0: [-690, -660], v1: [-130, -1060], a: [S - 0.42, S + 0.5], knob: [644, 5036], at: [420, 4640, 810, 5170], key: 1, name: 'Right flipper' });

ledge([28, 4404], [92, 4434]); ledge([812, 5120], [754, 5150]); cup('teapot', 'The Teapot', 284, 4700, [-260, -330], { look: 'teapot' }); cup('boot', 'The Old Boot', 756, 5330, [-470, -330], { look: 'boot', pay: 150 });
stack('jars', 'Cold cream', 562, 4706, 46, 70, [{ bar: [44, 34, 0x8fc6de], label: 1, x: 0, y: 17, a: 0 }, { bar: [36, 26, 0xfffaf0], x: 2, y: -15, a: 0.04 }], { glass: true, hangs: true });
cap('cap2', 'Pipe cap', 50, 5612, 1);

/* ---- 6 The Seesaw: a long floor to tip, and a guard that shoots out for a moment to the side the poo is on: over it, it comes back to the middle */
parts.push({ id: 'seesaw', kind: 'tip', floor: 6, x: CX, y: 5560, len: 450, a: [-0.42, 0.42], knob: [CX, 5560], at: [160, 5180, 680, 5560], name: 'Seesaw' });
parts.push({ id: 'guard', kind: 'slide', floor: 6, x: CX, y: 5760, len: 196, rest: [CX, 5722, 0], pos: [[712, 5762, -0.36], [128, 5762, 0.36]], knob: [CX, 5722], at: [XL, 5560, 810, 5740], name: 'Guard' });
parts.push({ id: 'kickT', kind: 'kick', floor: 5, x: XL, y: 5270, side: 1, v: [730, -500], zone: [XL, 5170, 190, 5370], knob: [112, 5400], at: [XL, 5060, 210, 5380], key: -1, name: 'Kicker' });
parts.push({ id: 'burp', kind: 'puff', floor: 6, x: XL, y: 5870, side: 1, v: [400, -210], zone: [XL, 5780, 260, 5960], knob: [112, 5992], at: [XL, 5600, 270, 5970], key: -1, name: 'Burp' });      // over to the gate
bump(330, 5880, 30); bump(700, 5880, 22); pins.push([32, 5480, 20], [808, 5440, 24]);
gate('g6', 236, 604, 5985);

ledge([812, 6020], [758, 6048]); pins.push([572, 5876, 16]); cup('ubend', 'The U-Bend', 764, 5940, [-520, -280], { look: 'ubend', pay: 150 });      // over to the gate

parts.push({ id: 'kickG', kind: 'kick', floor: 6, x: XR, y: 5820, side: -1, v: [-440, -270], zone: [640, 5730, XR, 5910], knob: [724, 5640], at: [600, 5560, XR, 5910], key: 1, name: 'Kicker' });

/* ---- 7 The Last Kick: odd sizes round a slow cross, a kicker on either side, a breeze from either side, and the throne's arms */
parts.push({ id: 'cross2', kind: 'cross', auto: true, floor: 7, x: CX, y: 6250, len: 84, rate: -1.35, knob: [CX, 6250] });
pins.push([206, 6110, 14], [312, 6104, 13], [232, 6560, 14], [640, 6010, 13], [608, 6126, 18], [150, 6200, 12], [700, 6210, 12], [300, 6470, 13], [546, 6490, 20]);
parts.push({ id: 'kickA', kind: 'kick', floor: 7, x: XL, y: 6370, side: 1, v: [430, -260], zone: [XL, 6280, 210, 6460], knob: [112, 6480], at: [XL, 6060, 280, 6470], key: -1, name: 'Kicker' });
parts.push({ id: 'kickB', kind: 'kick', floor: 7, x: XR, y: 6370, side: -1, v: [-430, -260], zone: [630, 6280, XR, 6460], knob: [728, 6480], at: [560, 6060, XR, 6470], key: 1, name: 'Kicker' });
parts.push({ id: 'windL', kind: 'puff', floor: 7, x: XL, y: 6700, side: 1, v: [330, -60], zone: [XL, 6600, 340, 6800], knob: [112, 6822], at: [XL, 6470, 330, 6810], key: -1, name: 'Breeze' });
parts.push({ id: 'windR', kind: 'puff', floor: 7, x: XR, y: 6700, side: -1, v: [-330, -60], zone: [500, 6600, XR, 6800], knob: [728, 6822], at: [510, 6470, XR, 6810], key: 1, name: 'Breeze' });

cup('slipper', 'The Slipper', 88, 6560, [130, -420], { look: 'slipper' });
stack('soap2', 'Soap tower', 150, 6154, 56, 64, SOAP); stack('rolls2', 'Loo rolls', 546, 6428, 46, 84, ROLLS(84)); web('web2', 'Cobweb', [700, 6586], [808, 6560], 'web');

/* ---- 8 the bowls */
export const SLOT_Y = 6900, BOWL_Y = 7140;
export const SLOTS = [     // x0, x1: between the posts
  { id: 'gutterL', x0: 30, x1: 112, points: 0, name: 'Gutter' },
  { id: 'outerL', x0: 112, x1: 220, points: 500, name: 'Potty', bowl: 'potty', k: 0.86 },
  { id: 'sideL', x0: 220, x1: 346, points: 1500, name: 'Side bowl', bowl: 'toilet', k: 0.68 },
  { id: 'centre', x0: 346, x1: 494, points: 5000, name: 'The Throne', bowl: 'throne', k: 1.06 },
  { id: 'sideR', x0: 494, x1: 620, points: 1500, name: 'Side bowl', bowl: 'toilet', k: 0.68 },
  { id: 'outerR', x0: 620, x1: 728, points: 500, name: 'Potty', bowl: 'potty', k: 0.86 },
  { id: 'gutterR', x0: 728, x1: 810, points: 0, name: 'Gutter' },
];
for (let i = 1; i < SLOTS.length; i++) wall([[SLOTS[i].x0, SLOT_Y - (i === 3 || i === 4 ? 60 : 0)], [SLOTS[i].x0, 7230]], { t: 16, kind: 'post' });
wall([[XL, 7250], [XR, 7250]], { t: 40, kind: 'floor' });
parts.push({ id: 'arms', kind: 'arms', floor: 8, x: CX, y: 6840, half: 74, len: 122, a: [-0.60, 0.72], knob: [CX, 6975], at: [230, 6380, 610, 6740], name: 'Open wide' });

/* ---- the snake: in at the mouth, out again two rooms lower. Spat out, a poo hops over the flap and down the better way */
rides.push({ id: 'hop', kind: 'hop', from: [-999, -999, 0], path: [[100, 2560], [130, 2440], [190, 2340], [260, 2300], [320, 2350], [338, 2470]], speed: 620, out: [0, 120] });
rides.push({ id: 'snake', kind: 'snake', from: [94, 2560, 64], path: [[100, 2570], [86, 2680], [86, 2820], [120, 2960], [84, 3100], [84, 3260], [122, 3400], [88, 3560], [90, 3760], [92, 3960], [88, 4120], [96, 4330]], speed: 640, out: [60, 260], nose: [92, 2530] });

/* ---- the side slides: short trips behind the wall, in sight all the way. from: the mouth. dir, push: which way and how fast a poo must be going to get its flap open: one that only falls past never does.
   by: the part that can do it. look: how it is made (js/game draws it) */
/** a line through all of p, without corners */
const bend = (p, n = 5) => { const o = [p[0]], at = (i) => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) { const a = at(i - 1), b = p[i], c = p[i + 1], d = at(i + 2), k = 0.42 * Math.hypot(c[0] - b[0], c[1] - b[1]), tan = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[0] - u[0]) / l * k, (v[1] - u[1]) / l * k]; }, m = tan(a, c), w = tan(b, d); for (let j = 1; j <= n; j++) { const t = j / n, s = 1 - t; o.push([0, 1].map((q) => Math.round(s * s * s * b[q] + 3 * s * s * t * (b[q] + m[q]) + 3 * s * t * t * (c[q] - w[q]) + t * t * t * c[q]))); } } return o; };
const chute = (id, name, by, from, dir, path, speed, o = {}) => rides.push({ id, kind: 'chute', name, by, from, dir, push: 170, pay: 150, path: bend([[from[0], from[1]], ...path]), speed, out: [0, 120], ...o });
chute('overflow', 'The Overflow', 'flipB', [64, 1105, 56], [-1, 0], [[62, 1190], [140, 1300], [540, 1470], [690, 1590], [724, 1770]], 760, { look: 'gutter' });
chute('catflap', 'The Cat Flap', 'puff', [396, 2350, 46], [1, 0], [[470, 2330], [600, 2380], [716, 2450], [762, 2530]], 420, { look: 'grille' });
chute('backdoor', 'The Back Door', 'kickS', [448, 1936, 46], [-1, 0], [[356, 1980], [300, 2200], [336, 2400], [342, 2540]], 460, { look: 'wood' });
chute('dumbwaiter', 'The Dumbwaiter', 'kickP', [776, 3180, 50], [1, 0], [[776, 3330], [700, 3440], [628, 3530]], 420, { look: 'wood', pay: 400, out: [0, 90] });
chute('steam', 'The Steam Pipe', 'gust', [774, 4050, 50], [1, 0], [[776, 4230], [640, 4420], [430, 4650], [420, 5000], [420, 5190]], 850, { look: 'copper', pay: 200 });
chute('laundry', 'The Laundry Chute', 'flipL', [772, 4862, 58], [1, 0], [[776, 5010], [700, 5250], [600, 5500], [590, 5790], [470, 5900]], 800, { look: 'cloth', pay: 250 });
chute('whoosh', 'The Whoosh Tube', 'flipR', [68, 4862, 58], [-1, 0], [[62, 4570], [130, 4430], [260, 4380], [424, 4360]], 560, { look: 'glass', pay: 250, out: [0, 40] });
chute('longway', 'The Long Way Round', 'kickT', [640, 5230, 48], [1, 0], [[560, 5330], [320, 5400], [130, 5560], [130, 5760], [168, 5830]], 700, { look: 'gutter', out: [0, 60] });
chute('royal', 'The Royal Flush', 'kickA', [424, 6462, 22], [1, 0], [[500, 6530], [506, 6660], [440, 6780], [420, 6890]], 420, { look: 'gold', pay: 500, out: [0, 60] });

/* ---- snacks: where they may appear; two are out for each poo */
export const SNACKS = [[250, 1050], [700, 1290], [330, 2290], [640, 2380], [300, 3200], [700, 3150], [480, 3960], [180, 3620], [420, 4860], [120, 4780], [700, 5440], [150, 5440], [420, 6020], [230, 6180]];
export const PIPE = rides.find((r) => r.id === 'hole').path;
export const CUPS = spots.filter((s) => s.kind === 'cup'), PROPS = props;
export const LAYOUT = { walls, pins, parts, spots, rides, props, slots: SLOTS };
