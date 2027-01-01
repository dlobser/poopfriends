// What every level is made of: the measures, the poos, the bowl at the top, and the words a level is written in (js/shaft/level1.js, level2.js; js/shaft/levels.js lists them).
// A level: a bowl to throw into, five pinball tables one above the other with a field of pachinko pins above each, five places to land. Units: 900 wide on an upright phone, y DOWN.
// Each table is written in its own numbers: x 30 .. 810, y 0 (its top) .. 1290 (its floor); `on(n)` puts what follows on table n. Under it a floor 150 thick with the pipes in it, then the next field of pins
// (BAND tall, its own numbers from 0), then the next table. A poo falls out of the pins anywhere along the table's top; flaps there keep it from going back up. The pipes of the chutes run past the pins.
// walls: { p: [[x, y] ...], t (thickness), kind: side | wall | soft (deadens) | spring (throws back) }      pins: [x, y, r] small hard things
// flippers: { id, hand: 'L' | 'R' | 'B' (both), x, y: the hinge, dir: 1 points right, -1 points left, len, a: [at rest, up] (slopes: + is down), phi: [near the hinge, off the tip], how far from straight up a shot goes
//             (+ is the way the flipper points), v: how hard }. See Sim.shot.
//           A whip: more: [60] or [50, 36]: further pieces on springs at the tip (len is then the first piece alone; in the level's data len is all of it and seg the pieces). spring: how stiff (26), snap: how much harder its end throws (0.22)
//           Another one each game: vary: { len: [0.85, 1.2] (times its own), tilt: 0.12 (radians either way) }. No gap round it is made a trap by it (Sim.differ)
// walls may also be kind belt (a conveyor: v, how fast it carries what lies on it from its first point to its last)
// parts that work by themselves: gate (a wall, a to b, till every target that names it is down; back again for the next poo) | cross (turns) | tip (a seesaw: goes over when it has been left) | jet (blows every so often)
// spots: bumper (fat, throws back, scores; slide: [x0, x1, seconds] and it goes from side to side) | target (a plate that drops when hit; gate: what it opens) | tulip (in the pins: opens and pays when a poo comes by)
// cups: { id, name, x, y, hold (s), out: [vx, vy], pay, look }  holes that swallow a poo for a moment and spit it out, always the same way. Once a drop each
// props: things that fall over or break, once a game. kind: stack (pieces fly off) | plank (falls over and lies there as a ramp) | web (tears; slows) | cap (pops off; drips ever after)
// exits: every way out of a table. kind bottom: zone [x0, x1, y], whatever falls in there. kind chute: mouth [x, y, r], dir, push: only what comes that way that fast gets its flap open, and a poo that only falls never does.
//        no: its number on that table. path: the pipe. to: the table it leads to. out: how the poo leaves it.
//        hood: a roof over the mouth, and lamps that show the way in (new levels). runs: true in the head of a level: whatever pays counts for the run (Sim.good).
// Between any two fixed things there is room for the biggest poo (72), or no room at all: nothing can wedge (dev/tight.mjs).
export const POOS = {      // heavy: how much of a blow it feels (lift). live: how it jumps about in the pins
  rabbit:   { r: 22, lift: 1.00, rest: 0.30, live: 1.00, tag: 'Small and lively' },
  wombat:   { w: 40, lift: 0.92, rest: 0.12, live: 0.80, tag: 'A cube: slides, never rolls' },
  goose:    { r: 21, lift: 1.05, rest: 0.55, live: 1.30, tag: 'Bounces off everything' },
  cow:      { r: 30, lift: 0.80, rest: 0.05, live: 0.75, tag: 'Heavy: small bounce' },
  penguin:  { r: 18, lift: 1.10, rest: 0.30, live: 1.45, tag: 'Tiny: pings off every pin' },
  elephant: { r: 36, lift: 0.66, rest: 0.08, live: 0.60, tag: 'Huge: hard to lift' },
};
export const QUEUE = ['rabbit', 'wombat', 'goose', 'cow', 'penguin', 'elephant'];
export const BIG = 72;

export const XL = 30, XR = 810, CX = 420, W = 900, DECK = 1440, FLOOR = 1290, BAND = 420, TALL = DECK + BAND, FIRST = 900, TABLES_N = 5;
export const topOf = (n) => FIRST + BAND + n * TALL, pinsOf = (n) => topOf(n) - BAND;      // n: 0 .. 4: where a table begins, and the pins above it
export const H = topOf(4) + 1500;
export const inPins = (n, y) => y < topOf(n);

/* ---- the bowl at the top. A throw flies to where it lands in it, slips down the glaze and is gone */
export const BOWL = { x: 420, y: 470, rx: 245, ry: 122, deep: 58, mouth: 905 };
export const LEDGE = { x0: 30, x1: 176, y: 716 };
export const HAND = { x: 152, y: 556, maxPull: 210 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u;
/** One throw, worked out from beginning to end. aim: the way it is thrown (0 = right, minus = up, plus = down). Harder lands further to the right; up is a high lob, flat is a skim.
    Where it lands is the side it comes out on (left of the middle: to the left), and a flat hard one comes out faster than a lob. `wob` (small) is all the luck there is. */
export function toss(def, aim, power, wob = 0) {
  const p = clamp(power, 0, 1), up = clamp(-aim, -0.4, 1.2), side = clamp(-1 + 2 * p + wob, -1, 1), fly = 0.42 + 0.06 * up, slip = 0.26 + 0.12 * Math.abs(side), gulp = 0.12, y = clamp(-up * 0.55 + 0.25, -0.55, 0.45);
  const e = { x: BOWL.x + side * BOWL.rx * 0.78, y: BOWL.y + y * BOWL.ry * (1 - 0.4 * side * side) }, d = { x: BOWL.x, y: BOWL.y + BOWL.deep };
  const at = (t) => {      // -> x, y, k (how near: size)
    if (t < fly) { const u = t / fly; return { x: lerp(HAND.x, e.x, u), y: lerp(HAND.y, e.y, u) - (110 + 120 * Math.max(0, up)) * 4 * u * (1 - u), k: 1, fly: true }; }
    const u = clamp((t - fly) / slip, 0, 1), q = u * u; return { x: lerp(e.x, d.x, q), y: lerp(e.y, d.y, q) + 34 * Math.sin(u * Math.PI) * (1 - 0.5 * u), k: lerp(0.95, 0.7, u), fly: false };
  };
  return { at, side, fly, time: fly + slip, gulp, out: { x: BOWL.x + side * 40, vx: side * (440 + 160 * (1 - clamp(up, 0, 1))), vy: 90 + 160 * p * (1 - Math.abs(side) * 0.5) } };
}

/** a line through all of p, without corners */
const bend = (p, n = 5) => { const o = [p[0]], at = (i) => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) { const a = at(i - 1), b = p[i], c = p[i + 1], d = at(i + 2), k = 0.42 * Math.hypot(c[0] - b[0], c[1] - b[1]), tan = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[0] - u[0]) / l * k, (v[1] - u[1]) / l * k]; }, m = tan(a, c), w = tan(b, d); for (let j = 1; j <= n; j++) { const t = j / n, s = 1 - t; o.push([0, 1].map((q) => Math.round(s * s * s * b[q] + 3 * s * s * t * (b[q] + m[q]) + 3 * s * t * t * (c[q] - w[q]) + t * t * t * c[q]))); } } return o; };
export const ROLLS = (h) => [[0, h / 2 - 22], [0, h / 2 - 62]].map(([x, y]) => ({ s: 'star', x, y, k: 0.82 })), SOAP = [[52, 0, 22, 0xbfe39a, 0.03], [44, 3, 1, 0xf4e6b4, -0.06], [36, -2, -19, 0xbfe39a, 0.05]].map(([w, x, y, c, a]) => ({ bar: [w, 21, c], x, y, a })),
  BOTTLE = (h, c, x = 0, y = 0) => [{ bar: [27, h - 24, c], label: 1, x, y: y + 11, a: 0 }, { bar: [14, 18, 0xfffaf0], x, y: y - h / 2 + 8, a: 0 }], JARS = [{ bar: [44, 34, 0x8fc6de], label: 1, x: 0, y: 17, a: 0 }, { bar: [36, 26, 0xfffaf0], x: 2, y: -15, a: 0.04 }];
/** the pins of a pachinko board: rows of seven gaps, every other row moved half a gap. even(y), odd(y): one row; less: which to leave out (counted from the left) */
const GAP = (XR - XL) / 7;
export const even = (y, ...less) => [y, ...[1, 2, 3, 4, 5, 6].filter((k) => !less.includes(k)).map((k) => Math.round(XL + GAP * k))], odd = (y, ...less) => [y, ...[1, 2, 3, 4, 5].filter((k) => !less.includes(k)).map((k) => Math.round(XL + GAP * (k + 0.5)))];

/** head: { id, no, name, letter (of the landing places' ids), tables, floors, snacks, secrets, finds, looks }. write(kit): puts everything in its place. -> the level, as plain data */
export function makeLevel(head, write) {
const walls = [], pins = [], parts = [], spots = [], props = [], exits = [], toys = [], lamps = [], L = { ...head, walls, pins, parts, spots, props, exits, toys, lamps }; let Y = 0, N = 0;
const on = (n) => { N = n; Y = topOf(n); }, dn = (p) => p.map(([x, y]) => [x, y + Y]), flipX = (x) => 2 * CX - x;
const wall = (p, o = {}) => walls.push({ p: dn(p), t: 16, layer: 1, kind: 'wall', table: N, ...o }), soft = (p, t = 34) => wall(p, { kind: 'soft', t }), spring = (p, t = 24) => wall(p, { kind: 'spring', t });
/** the same on the other side */
const both = (f, p, ...o) => { f(p, ...o); f(p.map(([x, y]) => [flipX(x), y]), ...o); };
const pin = (...l) => { for (const [x, y, r = 12] of l) pins.push([x, y + Y, r]); }, pins2 = (...l) => { for (const [x, y, r = 12] of l) { pins.push([x, y + Y, r], [flipX(x), y + Y, r]); } };
const bump = (x, y, r, points = 25) => spots.push({ kind: 'bumper', table: N, x, y: y + Y, r, points });
/** a bumper that goes from side to side: x0 to x1 and back in `sec` seconds */
const slider = (x0, x1, sec, y, r, points = 25) => spots.push({ kind: 'bumper', table: N, x: x0, y: y + Y, r, points, slide: [x0, x1, sec] });
const flipper = (id, hand, x, y, dir, len, { more = null, ...o } = {}) => parts.push({ id, kind: 'flipper', table: N, hand, x, y: y + Y, dir, len: more ? more.reduce((u, v) => u + v, len) : len, a: [0.46, -0.50], phi: more ? [-0.62, 0.62] : [-0.62, 0.78], v: 1320, ...(more ? { seg: [len, ...more] } : {}), ...o });
const cup = (id, name, x, y, out, o = {}) => spots.push({ kind: 'cup', table: N, id, name, x, y: y + Y, r: 34, hold: 0.62, pay: 150, out, ...o });
/** a stack stands on a peg: a knob of its own (peg: its radius) */
const stack = (id, name, x, y, w, h, pieces, o = {}) => { props.push({ id, table: N, kind: 'stack', name, x, y: y + Y, w, h, pieces, pay: 100, ...o }); if (o.peg) pins.push([x, y + Y + h / 2 + o.peg, o.peg]); };
/** hinge, how long, how it stands, how it lies */
const web = (id, name, a, b, look, o = {}) => props.push({ id, table: N, kind: 'web', name, a: [a[0], a[1] + Y], b: [b[0], b[1] + Y], look, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 + Y, w: Math.abs(b[0] - a[0]), h: 60, pay: 50, ...o });
const cap = (id, name, x, y, side) => props.push({ id, table: N, kind: 'cap', name, x, y: y + Y, w: 44, h: 52, side, pay: 100 });


/** out of the bottom: between x0 and x1, down through the floor, out at `to` (x on the next table, how fast it leaves) */
const drain = (id, name, x0, x1, to, out = [0, 60], o = {}) => { const no = exits.filter((e) => e.table === N).length + 1, cx = (x0 + x1) / 2, z = o.y || 1236; exits.push({ id, no, name, table: N, to: N + 1, kind: 'bottom', zone: [x0, x1, z + Y], pay: 50, speed: 950, lands: [to, DECK + 46 + Y], path: bend([[cx, z + 24 + Y], [cx, FLOOR + 36 + Y], [to, DECK - 34 + Y], [to, DECK + 46 + Y]]), out, ...o }); };
/** higher up: a mouth, the way a poo must be going, the bends of its pipe (own numbers), where it comes out (x, y on table `to`), how */
const chute = (id, name, mouth, dir, via, to, out, o = {}) => { const no = exits.filter((e) => e.table === N).length + 1, goal = o.to ?? N + 1, l = Math.hypot(...dir), e = [to[0], to[1] + topOf(goal)]; exits.push({ id, no, name, table: N, to: goal, kind: 'chute', from: [mouth[0], mouth[1] + Y, mouth[2] || 58], dir: [dir[0] / l, dir[1] / l], push: 330, pay: 1000, speed: 1000, lands: e, path: bend([[mouth[0], mouth[1] + Y], ...dn(via), ...(goal > N ? [[e[0], e[1] - 150]] : []), e]), out, ...o }); if (o.hood) roof(mouth[0], mouth[1], mouth[2] || 58, dir[0] / l, dir[1] / l); };
/** The roof over a chute's mouth: over the side nothing comes in by. It keeps out of the way of the biggest poo on any line that goes in, it is steep enough that nothing lies on it, and near a side wall it leans on that wall, so that there is no pocket behind it */
const roof = (x, y, r, dx, dy) => {
  const xs = [-54, -27, 0, 27, 54], up = xs.map((d) => { let h = Math.sqrt(Math.max(0, 70 * 70 - d * d)); while (h < 170 && !(d * dx - h * dy >= 50 || Math.abs(d * dy + h * dx) >= r + 46)) h += 2; return h; }), L0 = x - 54 - XL < BIG + 24, R0 = XR - x - 54 < BIG + 24, fall = (i, j) => { up[i] = Math.max(up[i], up[j] + 0.42 * 27); };
  if (L0) { for (let i = 3; i >= 0; i--) fall(i, i + 1); } else if (R0) { for (let i = 1; i < 5; i++) fall(i, i - 1); } else { fall(1, 0); fall(3, 4); fall(2, 1); fall(2, 3); }
  const p = xs.map((d, i) => [x + d, y - up[i]]).filter(([a]) => a > XL + 6 && a < XR - 6); if (L0) p.unshift([XL, p[0][1] - 0.42 * (p[0][0] - XL)]); if (R0) p.push([XR, p.at(-1)[1] - 0.42 * (XR - p.at(-1)[0])]); wall(p, { t: 18, kind: 'roof' });
};
/** the floor of a table between two ways out */
const floor = (...xs) => { for (let i = 0; i < xs.length; i += 2) wall([[xs[i], FLOOR - 10], [xs[i + 1], FLOOR - 10]], { t: 20, kind: 'ledge' }); };

for (const x of [XL - 10, XR + 10]) walls.push({ p: [[x, -900], [x, H]], t: 20, layer: 1, kind: 'side', table: -1 });
walls.push({ p: [[XL, LEDGE.y + 10], [LEDGE.x1, LEDGE.y + 10]], t: 22, layer: 1, kind: 'ledge' });
for (let n = 0; n < 5; n++) { on(n); wall([[XL, -BAND - 11], [XR, -BAND - 11]], { t: 22, kind: 'ledge', table: n - 1 }); }      // the lid over a field of pins, with the pipes coming through
/** a conveyor: carries what lies on it from its first point to its last */
const belt = (p, v, t = 26) => wall(p, { kind: 'belt', v, t });
/** a plate that drops when it is hit; when all that name the same gate are down, that gate is open */
const target = (x, y, gate, o = {}) => spots.push({ kind: 'target', table: N, x, y: y + Y, w: 16, h: 52, gate, points: 100, ...o });
const gate = (id, name, a, b) => parts.push({ id, name, kind: 'gate', auto: true, table: N, a: [a[0], a[1] + Y], b: [b[0], b[1] + Y], x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 + Y, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
/** The field of pins above table n. rows: [y, x ...] each; gold: which pins (by order) are gold; tulip: [x, y] */
const field = (n, rows, { gold = [], tulip = null } = {}) => { const y0 = pinsOf(n); let i = 0; for (const [y, ...xs] of rows) for (const x of xs) pins.push([x, y + y0, 10, { band: n, gold: gold.includes(i++) }]); if (tulip) spots.push({ kind: 'tulip', band: n, table: n, id: 'tulip' + n, x: tulip[0], y: tulip[1] + y0, r: 34, pay: 100 }); };
/** the five places to land under table 5. y: where the posts between them begin */
const slots = (y, list) => { const s = y + topOf(4); L.slotY = s; L.bowlY = s + 240; L.slots = list; for (let i = 1; i < list.length; i++) walls.push({ p: [[list[i].x0, s], [list[i].x0, s + 330]], t: 16, layer: 1, kind: 'post', table: 4 }); walls.push({ p: [[XL, s + 350], [XR, s + 350]], t: 40, layer: 1, kind: 'floor' }); list.forEach((q, i) => exits.push({ id: L.letter + (i + 1), no: i + 1, name: q.name, table: 4, to: 5, kind: 'slot', zone: [q.x0, q.x1, s], slot: i, pay: 0 })); };
/** a toy (js/shaft/toys/): its kind and what that kind wants to know, in the table's own numbers. y, the points a, b, c, at, the lists of points p, path, pts and zone [x0, y0, x1, y1] are moved to where the table is */
const toy = (kind, o = {}) => { const d = { kind, table: N, ...o }, pt = (q) => [q[0], q[1] + Y, ...q.slice(2)]; if (typeof d.y === 'number') d.y += Y; for (const k of ['a', 'b', 'c', 'at']) if (Array.isArray(d[k])) d[k] = pt(d[k]); for (const k of ['p', 'path', 'pts']) if (Array.isArray(d[k])) d[k] = d[k].map(pt); if (d.zone) d.zone = [d.zone[0], d.zone[1] + Y, d.zone[2], d.zone[3] + Y]; toys.push(d); return d; };
/** a string of n lamps let into the table along the points p. id: what lights it (js/game/lights.js, js/game/bling.js); several ids: 'a b' */
const lampsOn = (id, p, n, o = {}) => { const d = { id, table: N, p: dn(p), n, ...o }; lamps.push(d); return d; };
write({ on, wall, soft, spring, both, pin, pins2, bump, slider, flipper, cup, stack, web, cap, drain, chute, floor, belt, target, gate, field, slots, toy, lamps: lampsOn, part: (o) => parts.push({ table: N, ...o, y: o.y + Y, ...(o.zone ? { zone: [o.zone[0], o.zone[1] + Y, o.zone[2], o.zone[3] + Y] } : {}) }) });
L.snacks = head.snacks.map((l, n) => l.map(([x, y]) => [x, y + topOf(n)])); L.chutes = exits.filter((e) => e.kind === 'chute'); return L;
}
