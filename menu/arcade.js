// The main page: an arcade made of clay (2026-12-28).
// The user's brief: "i want it to feel like a japanese arcade in the 80's ... think - pachinko parlor. gaudy color, arcade cabinet vibe",
// "categorize the games so similar things are in similar areas"; then "they should feel like clay ... not on a grid so much"; then
// "you really nailed the clay ui look in pootoones so please copy that rendering style - and it can be much more dense ... i should be
// able to see everything on one page on a computer", with a picture of a busy painting of big and small blocks on lines of little squares:
// "i do kind of like the vibe and difference between shape sizes and the busyness of it". They chose the night look ('c'), asked for an
// icon that suits each game ("the joystick makes sense for arcade games, but music for pootoones, a brush for poopainter, slingshot, etc"),
// the tagline "I (poo) poop", and for hovering: "the image shouldn't expand ... it can get brighter, or the related icon can move ... or
// the buttons can light up". No screen effects ("no crt effect for the new front page").
// The page is pressed by PooToones' own clay press (pootoones/js/art/kit.js, read only), fitted to the window: one picture for what never moves,
// and two for every section (shut and open; see 'where things go'). Links and the games' screens are laid over them; each game's icon and
// buttons are pressed apart and cut out, so that they can move.
import { press, closePress, CLAY as K } from '/pootoones/js/art/kit.js';
import { switcher, shot, groups } from './games.js';
import { createRadio } from './radio.js';

/* ---------- a seeded dice, matrices ---------- */
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const at = (x, y, deg = 0, cx = 0, cy = 0) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return mul([1, 0, 0, 1, x + cx, y + cy], mul([c, s, -s, c, 0, 0], [1, 0, 0, 1, -cx, -cy])); };
const boxOf = (M, x0, y0, x1, y1, pad = 1) => { const xs = [], ys = []; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { xs.push(M[0] * x + M[2] * y + M[4]); ys.push(M[1] * x + M[3] * y + M[5]); } return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]; };
const f = (n) => Math.round(n * 100) / 100;

/* ---------- letters rolled from coils of clay: strokes on a 4 x 6 box ---------- */
const O = 'M2 0Q0 0 0 3Q0 6 2 6Q4 6 4 3Q4 0 2 0Z', P = 'M0 6L0 0L2.4 0Q4.2 .2 4 1.8Q3.8 3.4 2.2 3.4L0 3.4';
const GLY = {
  '(': 'M2 -.4Q.2 3 2 6.4', ')': 'M.2 -.4Q2 3 .2 6.4', "'": 'M.7 0L.5 1.5',
  A: 'M0 6L2 0L4 6M1 3.7L3 3.7', B: 'M0 0L0 6M0 0L2.3 0Q3.9 .2 3.7 1.6Q3.5 3 2 3L0 3M2 3Q4.2 3.2 4 4.6Q3.8 6 2.2 6L0 6', C: 'M4 1.2Q3 -.2 1.8 0Q0 .4 0 3Q0 5.6 1.8 6Q3 6.2 4 4.8',
  D: 'M0 0L0 6L1.6 6Q4 5.6 4 3Q4 .4 1.6 0L0 0', E: 'M3.8 0L0 0L0 6L3.8 6M0 3L3 3', F: 'M3.8 0L0 0L0 6M0 3L3 3', G: 'M4 1.2Q3 -.2 1.8 0Q0 .4 0 3Q0 5.6 1.8 6Q3.6 6.2 4 4.6L4 3.3L2.4 3.3',
  H: 'M0 0L0 6M4 0L4 6M0 3L4 3', I: 'M.5 0L.5 6', J: 'M3.4 0L3.4 4.4Q3.2 6 1.7 6Q.4 6 0 4.6', K: 'M0 0L0 6M3.8 0L0 3.5M1.4 2.5L4 6', L: 'M0 0L0 6L3.6 6', M: 'M0 6L0 0L2.5 3.6L5 0L5 6',
  N: 'M0 6L0 0L4 6L4 0', O, P, Q: O + 'M2.6 4.4L4.2 6.4', R: P + 'M2 3.4L4 6', S: 'M3.8 1Q3 -.2 1.8 0Q.2 .2 .3 1.6Q.4 2.8 2 3Q3.8 3.3 3.8 4.5Q3.8 6 2 6Q.6 6 0 4.9', T: 'M0 0L4 0M2 0L2 6',
  U: 'M0 0L0 4Q0 6 2 6Q4 6 4 4L4 0', V: 'M0 0L2 6L4 0', W: 'M0 0L1.2 6L2.6 2L4 6L5.2 0', X: 'M0 0L4 6M4 0L0 6', Y: 'M0 0L2 3L4 0M2 3L2 6', Z: 'M0 0L4 0L0 6L4 6',
  1: 'M.3 1.3L1.6 0L1.6 6', 2: 'M.2 1.3Q.6 0 2 0Q3.8 .1 3.7 1.6Q3.6 2.8 .2 6L4 6', 0: 'M2 0Q.2 0 .2 3Q.2 6 2 6Q3.8 6 3.8 3Q3.8 0 2 0Z', 3: 'M.3 1Q.8 0 2 0Q3.7 .1 3.6 1.5Q3.5 2.9 1.6 3Q3.9 3.1 3.9 4.5Q3.8 6 2 6Q.6 6 .1 4.9', 4: 'M3 6L3 0L.2 4.2L4 4.2', 5: 'M3.7 0L.7 0L.4 2.7Q1.2 2.2 2.1 2.2Q3.9 2.3 3.9 4.1Q3.8 6 2 6Q.7 6 .1 5', 6: 'M3.4 .4Q2.6 0 2 0Q.2 .3 .2 3.6Q.2 6 2 6Q3.8 6 3.8 4.2Q3.8 2.6 2 2.6Q.6 2.7 .3 4', 7: 'M.2 0L3.9 0L1.5 6', 8: 'M2 3Q.3 2.8 .4 1.5Q.5 0 2 0Q3.5 0 3.6 1.5Q3.7 2.8 2 3Q0 3.2 0 4.5Q0 6 2 6Q4 6 4 4.5Q4 3.2 2 3Z', 9: 'M3.7 2Q3.4 3.4 2 3.4Q.2 3.4 .2 1.7Q.2 0 2 0Q3.8 0 3.8 2.4Q3.8 5.7 2 6Q1.4 6 .6 5.6', '-': 'M.5 3.2L2.9 3.2', "'": 'M.9 0L.5 1.7', '?': 'M.3 1.2Q.8 0 2 0Q3.7 .1 3.6 1.5Q3.5 2.6 2 3.1L2 4M2 5.9L2 6', '!': 'M.6 0L.6 3.9M.6 5.9L.6 6', '&': 'M3.9 6L1 2Q.3 .9 1.2 .3Q2 -.2 2.7 .4Q3.4 1.2 2.4 2Q.2 3.3 .3 4.6Q.5 6 1.9 6Q3.2 5.9 4 4',
};
const ADV = { I: 1, M: 5, W: 5.2, 1: 2, '-': 3.4, ' ': 2.2, "'": 1.3, '!': 1.2, '(': 2.2, ')': 2.2 }, GAP = 1.7;
const wide = (str) => { let w = 0; for (const ch of str.toUpperCase()) w += (ADV[ch] ?? 4) + GAP; return w - GAP; };
/** a word as one clay piece: x, y its left top, s its size (letters are 6 * s tall) */
function word(str, x, y, s, c, M, o = {}) {
  const parts = []; let cx = 0;
  for (const ch of str.toUpperCase()) { if (GLY[ch]) parts.push({ d: GLY[ch], m: mul(M, [s, 0, 0, s, x + cx * s, y]), w: o.fat ?? 1.3 }); cx += (ADV[ch] ?? 4) + GAP; }
  return { parts, c, t: (o.t ?? 0.8) * s, r: 0.62 * s, lump: 0.25, gloss: o.gloss ?? 0.2, glow: o.glow ?? 0, box: boxOf(M, x, y, x + cx * s, y + 6 * s, 1.5 * s + 1) };
}

/* ---------- shapes ---------- */
/** a slab cut by hand: a rectangle whose edges and corners are a little off */
function slab(x, y, w, h, r, R) {
  r = Math.min(r, w / 2.2, h / 2.2); const j = (k = 1) => (R() - 0.5) * r * 0.55 * k;
  return `M${f(x + r)} ${f(y + j(0.4))}Q${f(x + w / 2)} ${f(y + j())} ${f(x + w - r)} ${f(y + j(0.4))}Q${f(x + w)} ${f(y)} ${f(x + w + j(0.4))} ${f(y + r)}Q${f(x + w + j())} ${f(y + h / 2)} ${f(x + w + j(0.4))} ${f(y + h - r)}`
    + `Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h + j(0.4))}Q${f(x + w / 2)} ${f(y + h + j())} ${f(x + r)} ${f(y + h + j(0.4))}Q${f(x)} ${f(y + h)} ${f(x + j(0.4))} ${f(y + h - r)}Q${f(x + j())} ${f(y + h / 2)} ${f(x + j(0.4))} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y + j(0.4))}Z`;
}
const el = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`;
const round = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;
const LIGHT_INK = new Set([K.gold, K.mint, K.lil, K.paper, K.blush, K.lime, K.oat, K.white]);
const inkOn = (c) => (LIGHT_INK.has(c) ? K.ink : K.white);

/* ---------- the four looks ---------- */
export const LOOKS = {
  a: { name: 'boogie', table: '#22707A', prick: K.tealD, street: K.paper, pips: [K.pink, K.sky, K.ink, K.gold, K.tan, K.mint], group: { adventure: K.pink, versus: K.gold, shots: K.mint, make: K.sky, sport: K.tan }, other: [K.plum, K.lil, K.tan, K.paper], cab: false, tilt: 0 },
  b: { name: 'cabinets', table: '#22707A', prick: K.tealD, street: K.lil, pips: [K.pink, K.gold, K.paper, K.ink, K.mint], group: { adventure: K.pink, versus: K.gold, shots: K.tan, make: K.mint, sport: K.rose }, other: [K.plum, K.sky, K.paper, K.rose], cab: true, tilt: 0, plan: 2 },
  c: { name: 'night', table: K.aub, prick: '#2a1030', street: K.plum, pips: [K.gold, K.pink, K.mint, K.sky, K.white], group: { adventure: K.pink, versus: K.gold, shots: K.mint, make: K.sky, sport: K.tan }, other: [K.teal, K.lil, K.tan, K.rose], cab: true, tilt: 0, glow: 0.55,
       floor: '#22102a', light: { key: [0.62, 0.56, 0.66], sky: [0.26, 0.24, 0.40], ground: [0.16, 0.10, 0.18] } },
  d: { name: 'tossed', table: K.plum, prick: K.aub, street: null, pips: [K.pink, K.gold, K.mint, K.sky, K.paper, K.tan], group: { adventure: K.pink, versus: K.gold, shots: K.mint, make: K.sky, sport: K.tan }, other: [K.teal, K.lil, K.tan, K.paper], cab: true, tilt: 4.5, plan: 2 },
};

/* ---------- an icon for each game: clay pieces in a little box of their own (w x h), stamped where there is room ---------- */
const GREEN = '#3E7F45';
const ICONS = {
  stick: { w: 8, h: 13, max: 3, pieces: [{ d: el(4, 11.6, 3.4, 1.5), c: K.ink, t: 0.7, r: 0.6, gloss: 0.3 }, { d: 'M4 11.2L4 4.6', w: 1.5, c: K.iron, t: 0.7, r: 0.6, gloss: 0.6 }, { d: round(4, 3.2, 3), c: K.red, t: 2.6, r: 2.6, gloss: 0.8, lump: 0.1 }] },
  brush: { w: 8, h: 22, tilt: 10, max: 2, pieces: [{ d: 'M4 21L4 11.4', w: 2.3, c: K.caramel, t: 1, r: 0.9 }, { d: 'M4 11.2L4 8.8', w: 3.3, c: K.iron, t: 1.2, r: 0.8, gloss: 0.7 }, { d: 'M2 8.4Q1.4 4 4 .6Q6.6 4 6 8.4Z', c: K.oat, t: 1.4, r: 1 },
    { d: 'M2.5 4.8Q2.8 2.6 4 .6Q5.2 2.6 5.5 4.8Q4 5.8 2.5 4.8Z', c: K.pink, t: 1, r: 0.8, gloss: 0.7, lit: 1 }] },
  sling: { w: 10, h: 16, max: 2, pieces: [{ parts: [{ d: 'M5 15L5 9.4M5 9.4Q1.4 8 1.5 1.6M5 9.4Q8.6 8 8.5 1.6', w: 1.9 }], c: K.wal, t: 0.9, r: 0.8 }, { d: 'M1.5 2.4Q5 8.6 8.5 2.4', w: 0.8, c: K.red, t: 0.5, r: 0.4 }, { d: round(5, 5.6, 1.7), c: K.choc, t: 1.6, r: 1.5, gloss: 0.4 }] },
  note: { w: 11, h: 13, tilt: -5, max: 2, pieces: [{ parts: [{ d: el(2.8, 10.4, 2.5, 2) }, { d: el(8.2, 9, 2.5, 2) }, { d: 'M4.7 10.2L4.7 2.6L10.1 1.2L10.1 8.8', w: 1.3 }, { d: 'M4.7 3.2L10.1 1.8', w: 2 }], c: K.gold, t: 1.2, r: 0.9, gloss: 0.5, lit: 1 }] },
  clap: { w: 12, h: 11.5, tilt: -6, max: 2, pieces: [{ d: 'M1 5H11V10.8H1Z', grow: 0.8, c: K.ink, t: 1.2, r: 0.8 }, { parts: [{ d: 'M2.6 7.2H9.4M2.6 9H6.6', w: 0.6 }], c: K.paper, t: 0.4, r: 0.3 }, { d: 'M.8 3.5L10.6 1L11.1 2.9L1.3 5.4Z', grow: 0.5, c: K.paper, t: 1, r: 0.6 },
    { parts: [{ d: 'M3 3.3L3.9 5M5.6 2.7L6.5 4.3M8.2 2L9.1 3.7', w: 1 }], c: K.ink, t: 0.5, r: 0.3 }] },
  plunger: { w: 8, h: 18, tilt: -8, max: 2, pieces: [{ d: 'M4 1.2L4 11', w: 1.8, c: K.wal, t: 0.9, r: 0.8 }, { d: 'M1 16.4Q.8 11.4 4 10.8Q7.2 11.4 7 16.4Z', grow: 0.8, c: K.red, t: 1.8, r: 1.4, gloss: 0.6 }] },
  watch: { w: 11, h: 13.5, max: 5, pieces: [{ d: 'M5.5 1L5.5 2.8', w: 2.2, c: K.iron, t: 0.9, r: 0.7, gloss: 0.6 }, { d: round(5.5, 8, 5.2), c: K.pink, t: 1.4, r: 1.2, gloss: 0.6 }, { d: round(5.5, 8, 3.9), c: K.paper, t: 0.6, r: 0.5 }, { parts: [{ d: 'M5.5 8L5.5 5.2M5.5 8L7.6 9.2', w: 0.8 }], c: K.ink, t: 0.4, r: 0.3 }] },
  pie: { w: 13, h: 13.5, max: 2, pieces: [{ parts: [{ d: 'M4.2 5Q2.9 3.8 4.1 2.8Q5.2 1.8 4.2 .6M8.8 5Q7.5 3.8 8.7 2.8Q9.8 1.8 8.8 .6', w: 1.1 }], c: K.paper, t: 0.7, r: 0.55, lit: 1 }, { d: 'M2 9.6L3.2 12.7H9.8L11 9.6Z', grow: 0.8, c: K.iron, t: 1, r: 0.8, gloss: 0.6 },
    { d: 'M1.4 9.6Q1.8 5.6 6.5 5.6Q11.2 5.6 11.6 9.6Z', grow: 0.7, c: K.caramel, t: 1.9, r: 1.6, gloss: 0.4 }, { d: 'M1.3 9.7H11.7', w: 1.8, c: K.oat, t: 1.3, r: 0.8 }, { parts: [{ d: 'M4.6 7.1L4.1 8.2M6.5 6.7V8M8.4 7.1L8.9 8.2', w: 0.7 }], c: K.choc, t: 0.4, r: 0.3 }] },
  golf: { w: 10, h: 16, max: 2, pieces: [{ d: 'M.6 15.4Q5 11 9.4 15.4Z', grow: 0.6, c: GREEN, t: 1.2, r: 1 }, { d: 'M4 13.6L4 1.4', w: 0.9, c: K.paper, t: 0.6, r: 0.45 }, { d: 'M4.5 1.5L9.4 3.3L4.5 5.3Z', grow: 0.5, c: K.red, t: 0.8, r: 0.6, gloss: 0.4 }, { d: round(7.3, 12.4, 1.5), c: K.white, t: 1.4, r: 1.4, gloss: 0.8 }] },
};
// the unfinished ones (2026-12-29): a bend of pipe with a poop coming out, and a few pachinko pins with one on its way down
ICONS.bend = { w: 12, h: 12, max: 2, pieces: [{ d: 'M3 1.2L3 5.6Q3 9 6.4 9L9.2 9', w: 3.6, c: K.iron, t: 1.5, r: 1.2, gloss: 0.6 }, { parts: [{ d: 'M.8 1.5H5.2', w: 1.5 }, { d: 'M9.3 6.6V11.4', w: 1.5 }], c: K.iron, t: 1, r: 0.7, gloss: 0.7 }, { d: round(10.6, 9, 1.4), c: K.choc, t: 1.5, r: 1.4, gloss: 0.4 }] };
ICONS.pins = { w: 11, h: 13, max: 2, pieces: [{ parts: [{ d: round(2.2, 2.4, 1.6) }, { d: round(8.8, 2.4, 1.6) }, { d: round(5.5, 6.6, 1.6) }, { d: round(2.2, 10.8, 1.6) }, { d: round(8.8, 10.8, 1.6) }], c: K.gold, t: 1.3, r: 1.2, gloss: 0.7, lit: 1 }, { d: round(6.4, 2.7, 2.1), c: K.choc, t: 1.9, r: 1.8, gloss: 0.4 }] };
ICONS.puck = { w: 14, h: 12, max: 2, pieces: [{ d: round(4.4, 7.4, 3.6), c: K.sky, t: 1.6, r: 1.4, gloss: 0.7 }, { d: round(4.4, 7.4, 1.3), c: K.white, t: 0.8, r: 0.7, gloss: 0.6 }, { d: round(10.2, 4.2, 3), c: K.red, t: 2, r: 1.6, gloss: 0.6 }, { d: round(10.2, 4.2, 1.1), c: K.wal, t: 1.2, r: 1 }] };
ICONS.whiff = { w: 14, h: 12, max: 2, pieces: [{ parts: [{ d: round(4.2, 7, 3.2) }, { d: round(8, 5, 3.8) }, { d: round(11, 7.6, 2.6) }, { d: round(7, 8.4, 2.8) }], c: K.mint, t: 1.6, r: 1.6, gloss: 0.5, lit: 1 }, { parts: [{ d: 'M6.4 4.6V6.6', w: 1 }, { d: 'M9.4 4.6V6.6', w: 1 }], c: K.ink, t: 0.5, r: 0.4 }] };
// rings coming at you, and somebody on the rim of the nearest
ICONS.rings = { w: 12, h: 12, max: 2, pieces: [{ d: round(6, 6, 4.9), w: 1.5, c: K.red, t: 1.4, r: 0.8, gloss: 0.6 }, { d: round(6, 6, 2.7), w: 1.1, c: K.wal, t: 1, r: 0.6, gloss: 0.5 }, { d: round(6, 6, 1), c: K.ink, t: 0.5, r: 0.5 }, { d: round(3.2, 9.6, 1.7), c: K.choc, t: 1.7, r: 1.5, gloss: 0.4 }] };
// a belt with a knot and two ends hanging
ICONS.belt = { w: 14, h: 11, max: 2, pieces: [{ d: 'M1.4 4.2H12.6', w: 2.8, c: K.choc, t: 1.5, r: 1.1, gloss: 0.4 }, { parts: [{ d: 'M6.4 5L4.6 9.6', w: 2 }, { d: 'M7.6 5L9.6 9.4', w: 2 }], c: K.choc, t: 1.3, r: 0.9, gloss: 0.4 }, { d: round(7, 4.4, 1.9), c: K.wal, t: 1.8, r: 1.5, gloss: 0.5 }] };
// Splat on the wing (teal, a crest, a face), and what has just been let go of
ICONS.bird = { w: 14, h: 12, max: 2, pieces: [{ d: 'M2 4.2L6 5.6', w: 2, c: K.mint, t: 1.1, r: 0.8, gloss: 0.4 }, { d: el(6.6, 5.8, 3.6, 2.4), c: K.teal, t: 1.9, r: 1.7, gloss: 0.5 }, { d: 'M6 4.6L4.6 1.2', w: 1.9, c: K.teal, t: 1.2, r: 0.9, gloss: 0.5 }, { d: round(10.4, 4.2, 2.3), c: K.teal, t: 1.8, r: 1.6, gloss: 0.5 }, { d: round(10.4, 1.5, 0.8), c: K.gold, t: 0.7, r: 0.6, gloss: 0.6 }, { d: round(10.9, 4.4, 1.45), c: K.paper, t: 0.6, r: 0.5, gloss: 0.4 }, { parts: [{ d: round(10.4, 4.2, 0.34) }, { d: round(11.5, 4.2, 0.34) }], c: K.ink, t: 0.3, r: 0.3, gloss: 0.9 }, { d: el(5, 10.2, 1.1, 1.4), c: K.choc, t: 1.1, r: 0.9, gloss: 0.5 }] };
// a trail with a turn in it, a kernel of corn in the trail, and the friend who made it
ICONS.trail = { w: 14, h: 12, max: 2, pieces: [{ d: 'M2 2.6H8.2Q11.4 2.6 11.4 5.4Q11.4 8.2 8.2 8.2H4.6', w: 2.5, c: K.choc, t: 1.4, r: 1.1, gloss: 0.6 }, { d: round(7, 2.4, 0.5), c: K.gold, t: 0.4, r: 0.4, gloss: 0.7 }, { d: round(2.6, 9.2, 1.9), c: K.pink, t: 1.6, r: 1.4, gloss: 0.5 }, { parts: [{ d: round(2, 9, 0.32) }, { d: round(3.2, 9, 0.32) }], c: K.ink, t: 0.3, r: 0.3, gloss: 0.9 }] };
// a brick on its way to a bowl, and a pellet on its way to the brick
ICONS.brick = { w: 13, h: 12, max: 2, pieces: [{ d: 'M2.4 8.4Q2.8 11.6 6.5 11.6Q10.2 11.6 10.6 8.4Z', grow: 0.6, c: K.white, t: 1.6, r: 1.3, gloss: 0.8 }, { d: el(6.5, 8.3, 4.4, 1.2), c: K.sky, t: 0.7, r: 0.6, gloss: 0.7 }, { d: 'M3 1.6L9.6 .6L10.2 3.6L3.6 4.6Z', grow: 0.5, c: K.red, t: 1.4, r: 0.9, gloss: 0.3 },
  { parts: [{ d: round(5.2, 2.8, 0.5) }, { d: round(6.9, 2.6, 0.5) }, { d: round(8.6, 2.3, 0.5) }], c: K.ink, t: 0.3, r: 0.3 }, { d: round(11.7, 5.8, 1.2), c: K.choc, t: 1.3, r: 1.2, gloss: 0.4 }] };
// a kart seen from above, the ball it is chasing, and the bowl the ball is meant for
ICONS.kart = { w: 14, h: 12, max: 2, pieces: [{ parts: [{ d: round(2.3, 3.9, 0.95) }, { d: round(6.1, 3.9, 0.95) }, { d: round(2.3, 9.3, 0.95) }, { d: round(6.1, 9.3, 0.95) }], c: K.ink, t: 0.9, r: 0.7, gloss: 0.3 }, { d: 'M1.4 4.8H6.2Q8 6.6 6.2 8.4H1.4Z', grow: 0.5, c: K.pink, t: 1.5, r: 1.1, gloss: 0.6 }, { d: round(3.5, 6.6, 1.15), c: K.paper, t: 1, r: 0.9, gloss: 0.5 },
  { d: round(10, 6.4, 1.9), c: K.choc, t: 1.8, r: 1.6, gloss: 0.4 }, { d: 'M13.2 2.2Q11.9 6.4 13.2 10.6', w: 1.3, c: K.white, t: 1.2, r: 0.9, gloss: 0.8 }] };
// a cake cut open with a cherry on it, the tunnel eaten into it, and what was left at the end of the tunnel
ICONS.dig = { w: 14, h: 12, max: 2, pieces: [{ d: 'M1.6 3.8H12.4V6.8H1.6Z', grow: 0.4, c: K.gold, t: 1.4, r: 1, gloss: 0.3 }, { d: 'M1.6 6.8H12.4V10.8H1.6Z', grow: 0.4, c: K.pink, t: 1.4, r: 1, gloss: 0.3 }, { d: 'M1.2 2.4H12.8V3.8H1.2Z', grow: 0.5, c: K.white, t: 1.7, r: 1.1, gloss: 0.8 },
  { d: 'M2.6 5.3H7.2Q9.4 5.3 9.4 7.4V8.2', w: 1.9, c: K.ink, t: 0.5, r: 0.5 }, { d: round(9.4, 9.1, 1.25), c: K.choc, t: 1.5, r: 1.3, gloss: 0.4 }, { d: round(10.4, 1.5, 1.15), c: K.red, t: 1.5, r: 1.3, gloss: 0.8 }] };
// a die with three pips, and the stack it has built so far
ICONS.die = { w: 13, h: 12, max: 2, pieces: [{ d: 'M1.6 5.2H7.6V11.2H1.6Z', grow: 0.8, c: K.white, t: 1.6, r: 1.2, gloss: 0.8 }, { parts: [{ d: round(3, 6.6, 0.6) }, { d: round(4.6, 8.2, 0.6) }, { d: round(6.2, 9.8, 0.6) }], c: K.choc, t: 0.4, r: 0.35 },
  { parts: [{ d: el(10.6, 10.5, 2.1, 1.1) }, { d: el(10.3, 8.2, 1.8, 1.05) }, { d: el(10.8, 6, 1.5, 0.95) }, { d: el(10.3, 3.9, 1.25, 0.85) }, { d: el(10.7, 2, 0.95, 0.75) }], c: K.choc, t: 1.4, r: 1.2, gloss: 0.4 }] };
ICONS.card = { w: 13, h: 12, max: 2, pieces: [{ d: 'M8.4 2.6L11.8 3.8V11.6L8.4 10.8Z', grow: 0.4, c: K.pink, t: 1.2, r: 0.8, gloss: 0.4 }, { d: 'M1.8 2.2H8.4V10.8H1.8Z', grow: 0.5, c: K.paper, t: 1.6, r: 1.1, gloss: 0.4 }, { d: 'M5.1 8.5C2.8 6.9 3 4.7 4.2 4.7C4.8 4.7 5.1 5.3 5.1 5.3C5.1 5.3 5.4 4.7 6 4.7C7.2 4.7 7.4 6.9 5.1 8.5Z', grow: 0.2, c: K.red, t: 1, r: 0.8, gloss: 0.6 }] };
// a microphone leaning in, and what the song shook loose
ICONS.mic = { w: 12, h: 15, tilt: 12, max: 2, pieces: [{ d: 'M5 7.6L5 14', w: 2.3, c: K.ink, t: 1.1, r: 0.8, gloss: 0.4 }, { d: 'M3.3 7.7H6.7', w: 1.7, c: K.gold, t: 1.1, r: 0.6, gloss: 0.7 }, { d: round(5, 4, 3.4), c: K.iron, t: 2.4, r: 2.2, gloss: 0.8 },
  { parts: [{ d: 'M3 3.2H7', w: 0.5 }, { d: 'M2.6 4.8H7.4', w: 0.5 }], c: K.ink, t: 0.3, r: 0.25 }, { d: round(10.2, 12.6, 1.5), c: K.choc, t: 1.6, r: 1.4, gloss: 0.4 }] };
// a squeezy bottle, nozzle up, with a drop leaving it: the first-person poop fight
ICONS.squirt = { w: 10, h: 16, tilt: -14, max: 2, pieces: [{ d: 'M2 15Q1.4 9.6 3 8L7 8Q8.6 9.6 8 15Z', c: K.pink, t: 2, r: 1.6, gloss: 0.7 }, { d: 'M3.4 8L4.4 3.2L5.6 3.2L6.6 8Z', c: K.gold, t: 1.2, r: 0.9, gloss: 0.6 }, { d: round(5, 11.6, 1.5), c: K.white, t: 0.5, r: 0.5, gloss: 0.6 }, { d: round(5, 1.3, 1.2), c: K.choc, t: 1.2, r: 1.1, gloss: 0.4 }] };
// a bike seen from the side, and what its rider has just let go of: Pooperboy
ICONS.bike = { w: 15, h: 12, max: 2, pieces: [{ parts: [{ d: round(3.5, 8.4, 2.6), w: 1 }, { d: round(10.9, 8.4, 2.6), w: 1 }], c: K.ink, t: 0.8, r: 0.6, gloss: 0.3 }, { parts: [{ d: 'M3.5 8.4L5.9 4.6H9.7L10.9 8.4M5.9 4.6L7.3 8.4L9.7 4.6', w: 0.95 }], c: K.pink, t: 0.9, r: 0.7, gloss: 0.6 },
  { parts: [{ d: 'M4.9 3.5H7', w: 1.1 }, { d: 'M9.7 4.6L9.3 2.5H10.9', w: 0.8 }], c: K.iron, t: 0.7, r: 0.5, gloss: 0.6 }, { d: round(13.3, 2.3, 1.4), c: K.choc, t: 1.4, r: 1.3, gloss: 0.4 }] };
const KIND = { pooperboy: 'bike', fps: 'squirt', karaoke: 'mic', cards: 'card', dig: 'dig', pooccer: 'kart', poople: 'die', patrol: 'brick', snake: 'trail', pigeon: 'bird', belt: 'belt', tube: 'rings', wars: 'sling', hockey: 'puck', who: 'whiff', drain: 'bend', chinko: 'pins', flushed: 'stick', quest: 'pie', skid: 'stick', fighter: 'stick', puzzle: 'plunger', runs: 'watch', angry: 'sling', golf: 'golf', painter: 'brush', studio: 'clap', toones: 'note' };
// the one in the tagline, where the heart would be
const POO = { w: 10, h: 10, pieces: [{ d: el(5, 8, 4.6, 2), c: K.wal, t: 1.6, r: 1.4, gloss: 0.4 }, { d: el(5, 5.6, 3.5, 1.8), c: K.wal, t: 1.5, r: 1.3, gloss: 0.4 }, { d: el(5, 3.5, 2.3, 1.5), c: K.wal, t: 1.3, r: 1.1, gloss: 0.4 }, { d: 'M4.6 2.8Q4.3 .9 6.2 .7', w: 1.3, c: K.wal, t: 0.8, r: 0.6, gloss: 0.4 },
  { parts: [{ d: round(3.7, 5.4, 0.9) }, { d: round(6.3, 5.4, 0.9) }], c: K.white, t: 0.5, r: 0.5, gloss: 0.8 }, { parts: [{ d: round(3.9, 5.5, 0.4) }, { d: round(6.1, 5.5, 0.4) }], c: K.ink, t: 0.3, r: 0.3, gloss: 0.9 }, { d: 'M3.9 7.6Q5 8.5 6.1 7.6', w: 0.5, c: K.ink, t: 0.3, r: 0.25 }] };
/** lay an icon into a list of pieces: x, y its left top, s its size; -> the box it covers */
function stamp(out, ic, M, x, y, s, deg = 0, glow = 0) {
  const M2 = mul(M, mul(at(x, y, deg, ic.w * s / 2, ic.h * s / 2), [s, 0, 0, s, 0, 0])), box = boxOf(M2, 0, 0, ic.w, ic.h, 1.2 * s + 0.6);
  for (const q of ic.pieces) { const o = { ...q, t: q.t * s, r: q.r * s, lump: q.lump ?? 0.2, glow: q.lit ? glow : 0, box }; if (q.parts) o.parts = q.parts.map((z) => ({ ...z, m: M2 })); else o.m = M2; out.push(o); }
  return box;
}
const join = (a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b);

/* ---------- where things go ----------
   The owner, 2026-12-31: "make the different sections expandable as you move over them or tap on them and move items out of 'under
   construction' and put them in proper categories". The first try stood the sections side by side with their signs standing up; the
   owner, the same day: "i dont think i like the vertical text in desktop mode - how about 2-3 columns with rows that unfold and text is
   horizontal". So: the sections are rows in columns (two on the wide sheet, one on an upright phone). In every column one row is
   unfolded and shows its games big; the others are folded to a row: a sign, and the little screens of what is inside. A column keeps
   its height, so the row that unfolds stays under the pointer. Every section is two pictures of its own (folded, unfolded) laid over
   the table, so unfolding is only moving and fading: nothing is pressed again. Units: the wide sheet is 320 across, the tall one 180. */
const WIDE = { W: 320, logo: [6, 6, 72, 45], tag: [6, 54, 72, 12.4], street: [4, 68.2, 76, 3.6], old: [73, 70, 4.2], radio: [6, 74, 72, 20], info: [6, 96.5, 72], x0: 83, x1: 316, top: 4, shut: 17, gap: 3, cols: 2 };
const TALL = { W: 180, logo: [20, 4, 140, 37], tag: [20, 42.4, 96, 11.8], street: [120, 46.6, 56, 3.6], old: [168, 48.4, 4.2], radio: [4, 57, 172, 17], y0: 77, x0: 4, x1: 176, shut: 23, gap: 0, cols: 1 };
// how an unfolded section shares its room among its games: left, top, width, height as parts of the room ('wide': the screen on the left,
// the name beside it). Uneven on purpose: "not on a grid so much, more irregular".
const PLAN = {
  3: [[0, 0, 1, 0.4, 'wide'], [0, 0.4, 0.52, 0.6], [0.52, 0.4, 0.48, 0.57]],
  4: [[0, 0, 0.54, 0.5], [0.54, 0, 0.46, 0.47], [0, 0.5, 0.47, 0.5], [0.47, 0.47, 0.53, 0.53]],
  5: [[0, 0, 1, 0.26, 'wide'], [0, 0.26, 0.53, 0.37], [0.53, 0.26, 0.47, 0.36], [0, 0.63, 0.47, 0.37], [0.47, 0.62, 0.53, 0.38]],
  6: [[0, 0, 0.54, 0.34], [0.54, 0, 0.46, 0.32], [0, 0.34, 0.47, 0.32], [0.47, 0.32, 0.53, 0.35], [0, 0.66, 0.52, 0.34], [0.52, 0.67, 0.48, 0.33]],
  7: [[0, 0, 1, 0.19, 'wide'], [0, 0.19, 0.53, 0.27], [0.53, 0.19, 0.47, 0.26], [0, 0.46, 0.47, 0.27], [0.47, 0.45, 0.53, 0.28], [0, 0.73, 0.52, 0.27], [0.52, 0.73, 0.48, 0.27]],
};
const ROOM_TALL = { 1: 60, 2: 62, 3: 104, 4: 124, 5: 162, 6: 178, 7: 216 };      // how tall an unfolded section's room is on the tall sheet, by how many games
const plan = (n) => PLAN[n] || Array.from({ length: n }, (_, i) => { const rows = Math.ceil(n / 2); return [(i % 2) / 2, Math.floor(i / 2) / rows, i === n - 1 && n % 2 ? 1 : 0.5, 1 / rows]; });
const openTall = (n) => 12.5 + (ROOM_TALL[n] || Math.ceil(n / 2) * 60) + 1.5;
/** the sections dealt into n columns, in their order, so that every column holds about as many games */
const columns = (cats, n) => {
  if (n < 2) return [cats]; const out = [], total = cats.reduce((a, c) => a + c.games.length, 0); let i = 0, used = 0;
  for (let k = 0; k < n; k++) { const col = [], want = (total - used) / (n - k); let got = 0;
    while (i < cats.length && (k === n - 1 || (cats.length - i > n - k - 1 && (!col.length || got + cats[i].games.length / 2 <= want)))) { got += cats[i].games.length; col.push(cats[i++]); }
    used += got; out.push(col); }
  return out.filter((c) => c.length);
};
const SEED = { adventure: 101, versus: 211, sport: 307, shots: 401, make: 503 };

/* ---------- the parts of a picture ---------- */
// the table, pricked all over with a stick
function ground(pieces, look, w, h) {
  pieces.push({ d: `M-20 -20H${f(w + 20)}V${f(h + 20)}H-20Z`, c: look.table, w: 0, t: 4, r: 1, lump: 0.6 });
  let d = ''; const st = 3.8; for (let y = 1.5, k = 0; y < h; y += st / 2, k++) for (let x = 1.5 + (k % 2) * st / 2; x < w; x += st) d += `M${f(x)} ${f(y)}h.01`;
  pieces.push({ d, c: look.prick, w: 0.85, t: 0.55, r: 0.3, cut: 1, o: 0.7, lump: 0 });
}
// a line, and the little squares that ride on it
function street(pieces, look, R, x, y, w, h) {
  if (!look.street) return; const glow = look.glow || 0, box = [x - 2, y - 2, x + w + 2, y + h + 2];
  pieces.push({ d: slab(x, y, w, h, 1.2, R), c: look.street, t: 1.5, r: 1, lump: 0.5, box });
  const long = Math.max(w, h), n = Math.floor(long / 6.4), parts = {};
  for (let i = 0; i < n; i++) { if (R() < 0.24) continue; const c = look.pips[(R() * look.pips.length) | 0], s = 2.3 + R() * 1.1, p = 3 + i * ((long - 6) / Math.max(1, n - 1)), px = w > h ? x + p : x + w / 2, py = w > h ? y + h / 2 : y + p;
    (parts[c] = parts[c] || []).push({ d: slab(px - s / 2, py - s / 2, s, s, 0.5, R) }); }
  for (const c of Object.keys(parts)) pieces.push({ parts: parts[c], c, t: 1.1, r: 0.7, lump: 0.3, gloss: 0.35, glow: c === K.ink ? 0 : glow, box });
}
// a section's sign, lying across
function signAcross(pieces, R, name, x, y) {
  const s = 0.72, tw = wide(name) * s + 7, th = 8.4, M = at(x, y, (R() - 0.5) * 3, tw / 2, th / 2);
  pieces.push({ d: slab(0, 0, tw, th, 3, R), m: M, c: K.paper, t: 2.2, r: 1.6, lump: 0.5, box: boxOf(M, 0, 0, tw, th, 3) });
  pieces.push(word(name, 3.5, (th - 6 * s) / 2, s, K.ink, M, { fat: 1.35 }));
  return [x, y, tw, th];
}
// a little screen, on the front of a shut section
function screen(out, R, g, x, y, w, h) {
  out.pieces.push({ d: slab(x - 0.9, y - 0.9, w + 1.8, h + 1.8, 1.6, R), c: K.paper, t: 1.2, r: 0.9, lump: 0.4, box: [x - 3, y - 3, x + w + 3, y + h + 3] });
  out.pieces.push({ d: slab(x, y, w, h, 1, R), c: K.ink, t: 0.9, r: 0.7, cut: 1, lump: 0, box: [x - 2, y - 2, x + w + 2, y + h + 2] });
  out.links.push({ kind: 'mini', g, x, y, w, h });
}
// a game: a slab in its section's colour with a screen, its name, how many play, an icon and a few buttons
function tile(out, look, R, g, x, y, w, h, shape) {
  const { pieces, icons, buttons, links } = out, glow = look.glow || 0, tilt = look.tilt ? (R() - 0.5) * 2 * look.tilt : 0, M = at(x, y, tilt, w / 2, h / 2), C = look.group[g.cat] || K.tan, ink = inkOn(C), pad = 3, ic = ICONS[KIND[g.id]] || ICONS.stick, lean = (ic.tilt || 0) + (R() - 0.5) * 6;
  pieces.push({ d: slab(0, 0, w, h, 3.4, R), m: M, c: C, t: 3.4, r: 2.4, lump: 0.65, box: boxOf(M, 0, 0, w, h, 4) });
  const nameW = wide(g.name), plW = wide(g.p) * 0.5, col = [K.pink, K.gold, K.sky, K.mint, K.tan, K.paper].filter((c) => c !== C), sY = pad;
  let sw, sh, sx, nx = pad + 0.8, ny, ns, ibox = null, bbox = null, label = g.name;
  if (shape === 'wide' && w / h < 1.9) shape = '';      // in a squarish window a 'wide' place is not wide: the screen would leave no room for the name
  // a button: round on a cabinet, a square in a square otherwise
  const button = (cx, cy, r, c) => { const b = boxOf(M, cx - r, cy - r, cx + r, cy + r, 1.6); bbox = join(bbox, b);
    if (look.cab) buttons.push({ d: round(cx, cy, r), m: M, c, t: r * 0.75, r: r * 0.82, gloss: 0.65, glow: glow * 0.8, lump: 0.1, box: b });
    else { buttons.push({ d: slab(cx - r, cy - r, r * 2, r * 2, r * 0.4, R), m: M, c, t: r * 0.5, r: r * 0.36, lump: 0.4, box: b }); buttons.push({ d: slab(cx - r * 0.4, cy - r * 0.4, r * 0.8, r * 0.8, r * 0.2, R), m: M, c: inkOn(c) === K.ink ? K.ink : K.paper, t: r * 0.3, r: r * 0.2, lump: 0.2, box: b }); } };
  if (shape === 'wide') {      // the screen on the left, the name beside it, the icon and a row of buttons under the name
    sh = h - pad * 2; sw = sh * 4 / 3; sx = pad; nx = sx + sw + 4; ns = Math.min(1.25, (w - nx - 6 - plW) / nameW, (h - 16) / 6); ny = pad + 1.5;
    pieces.push(word(g.p, w - pad - plW - 0.6, ny + 6 * ns - 3.2, 0.5, ink, M, { fat: 1.5 }));
    const qx = nx, qy = ny + 6 * ns + 2, qw = w - nx - pad, qh = h - qy - pad, s = Math.min((qh - 0.4) / ic.h, 1.6);
    ibox = stamp(icons, ic, M, qx, qy + (qh - ic.h * s) / 2, s, lean, glow);
    const r = Math.min(qh * 0.3, 3.2), bx = qx + ic.w * s + 3, n = Math.max(0, Math.min(ic.max, Math.floor((qx + qw - bx) / (r * 2.6))));
    for (let k = 0; k < n; k++) button(bx + r + k * r * 2.6, qy + qh / 2 + (k % 2 ? -0.8 : 0.8), r, col[k % col.length]);
  } else {
    const fit = (strip, column) => Math.min(h - pad * 2 - strip, (w - pad * 2 - column) * 0.75);
    let mode = 'col'; sh = fit(9, 0);
    if (w - pad * 2 - sh * 4 / 3 < 12.5) { const s1 = fit(12.5, 0); if (w - pad * 2 - s1 * 4 / 3 < 8) { sh = s1; mode = 'strip'; } else sh = fit(9, 13.5); }
    sw = sh * 4 / 3; const spare = w - pad * 2 - sw, under = h - sY - sh - pad;      // under: the room below the screen
    if (mode === 'col') {      // the icon beside the screen, buttons below it
      sx = pad; ns = Math.min(1, (w - pad * 2 - plW - 4) / nameW, (under - 2.5) / 6); ny = sY + sh + (under + pad - 6 * ns) / 2 - 0.4;
      const qx = sx + sw + 2.2, qy = pad, qw = spare - 2.2, qh = sh, s = Math.min((qw - 0.6) / ic.w, qh * (ic.max > 2 ? 0.62 : 0.8) / ic.h, 1.7);
      ibox = stamp(icons, ic, M, qx + (qw - ic.w * s) / 2, qy + 0.8, s, lean, glow);
      const r = Math.min(qw * 0.3, 3.2), by = qy + ic.h * s + 2.6, n = Math.max(0, Math.min(ic.max, Math.floor((qy + qh - by) / (r * 2.4))));
      for (let k = 0; k < n; k++) button(qx + qw / 2 + (k % 2 ? 1 : -1) * Math.min(1.2, qw * 0.12), by + r + k * r * 2.4, r, col[k % col.length]);
      pieces.push(word(g.p, w - pad - plW - 0.6, ny + 6 * ns - 3.2, 0.5, ink, M, { fat: 1.5 }));
    } else {      // the screen fills the width: the icon stands beside the name (and takes no more than 14 of its width, however tall the tile)
      sx = (w - sw) / 2; const room = under - 0.6;
      const a = Math.min(room, 14), s = Math.min(a / ic.h, a / ic.w, 1.7);
      ibox = stamp(icons, ic, M, w - pad - 0.6 - (a + ic.w * s) / 2, sY + sh + 1 + (room - ic.h * s) / 2, s, lean, glow);
      ns = Math.min(1, (w - pad * 2 - a - 4) / nameW); ny = sY + sh + 1 + (room - 6 * ns - 4.4) / 2;
      pieces.push(word(g.p, nx, ny + 6 * ns + 1.5, 0.5, ink, M, { fat: 1.5 }));
    }
  }
  pieces.push({ d: slab(sx - 1.1, sY - 1.1, sw + 2.2, sh + 2.2, 2, R), m: M, c: K.paper, t: 1.4, r: 1, lump: 0.4, box: boxOf(M, sx - 2, sY - 2, sx + sw + 2, sY + sh + 2, 2) });
  pieces.push({ d: slab(sx, sY, sw, sh, 1.2, R), m: M, c: K.ink, t: 1.1, r: 0.8, cut: 1, lump: 0, box: boxOf(M, sx, sY, sx + sw, sY + sh, 2) });
  pieces.push(word(label, nx, ny, ns, ink, M, { glow: glow && ink === K.white ? 0.25 : 0 }));
  links.push({ kind: 'game', g, x, y, w, h, tilt, shot: [sx / w, sY / h, sw / w, sh / h], ibox, bbox });
}

/* ---------- the pictures ---------- */
/** what never moves: the table, the sign, the tagline, and on the wide sheet a slab that says what the pointer is on */
function base(look, isWide, H) {
  const L = isWide ? WIDE : TALL, R = dice(11 + look.name.length * 7), pieces = [], links = [], glow = look.glow || 0;
  ground(pieces, look, L.W, H);
  street(pieces, look, R, ...L.street);
  { const [x, y, w, h] = L.logo, M = at(x, y, 0);      // the sign, with bulbs round it
    pieces.push({ d: slab(0, 0, w, h, 5, R), m: M, c: K.paper, t: 3.4, r: 2.6, lump: 0.7, box: boxOf(M, 0, 0, w, h, 4) });
    const n = Math.round((w + h) / 4.6), parts = [];
    for (let i = 0; i < n; i++) { const t = i / n * 2 * (w + h - 12); let px, py; if (t < w - 6) { px = 3 + t; py = 2.6; } else if (t < w + h - 12) { px = w - 2.6; py = 3 + t - (w - 6); } else if (t < 2 * w + h - 18) { px = w - 3 - (t - (w + h - 12)); py = h - 2.6; } else { px = 2.6; py = h - 3 - (t - (2 * w + h - 18)); }
      parts.push([px, py, i]); }
    for (const [k, c] of [[0, K.gold], [1, K.pink]]) pieces.push({ parts: parts.filter((q) => q[2] % 2 === k).map(([px, py]) => ({ d: round(px, py, 1.25), m: M })), c, t: 1.3, r: 1.1, gloss: 0.7, glow: glow ? 0.8 : 0.15, lump: 0.1, box: boxOf(M, 0, 0, w, h, 3) });
    links.push({ kind: 'logo', x, y, w, h }); }
  { const [x, y, w, h] = L.tag, M = at(x, y, 0);      // the tagline: I (poo) poop
    pieces.push({ d: slab(0, 0, w, h, 3, R), m: M, c: K.white, t: 2.6, r: 2, lump: 0.6, box: boxOf(M, 0, 0, w, h, 4) });
    const s = Math.min((h - 4) / 6.6, (w - 12) / 34.3, 1.6), x0 = (w - 34.3 * s) / 2, y1 = (h - 6 * s) / 2;
    pieces.push(word('I', x0, y1, s, K.ink, M, { fat: 1.5 }));
    stamp(pieces, POO, M, x0 + 3.4 * s, y1 - 0.9 * s, 0.74 * s, -6);
    pieces.push(word('POOP', x0 + 13.2 * s, y1, s, K.ink, M, { fat: 1.5 }));
    const q = Math.min(3.4, h * 0.3), n = Math.floor((x0 - 3.4) / (q + 2)), cols = [K.pink, K.gold, K.sky, K.mint];
    for (let k = 0; k < n; k++) for (const side of [0, 1]) { const c = cols[(k + side * 2) % 4], cx = side ? w - 3 - q / 2 - k * (q + 2) : 3 + q / 2 + k * (q + 2);
      pieces.push({ d: slab(cx - q / 2, h / 2 - q / 2, q, q, 0.7, R), m: M, c, t: 1.1, r: 0.7, lump: 0.3, gloss: 0.35, glow, box: boxOf(M, cx - q, h / 2 - q, cx + q, h / 2 + q, 1) }); }
    links.push({ kind: 'tag', x, y, w, h }); }
  if (L.radio) { const [x, y, w, h] = L.radio, M = at(x, y, 0), box = boxOf(M, 0, 0, w, h, 4);      // the radio (menu/radio.js lays its buttons and its words over this): a speaker, a window, three buttons, a lamp and a knob
    const g = isWide ? { sp: [10.5, h / 2, 6.4], disp: [20, 2.8, w - 23, 7.2], btns: [[26.5, 15, 3.5], [37.5, 15, 4], [48.5, 15, 3.5]], led: [58.4, 15, 1.3], knob: [66.2, 15, 2.6] }
      : { sp: [11, h / 2, 6], disp: [68, 2.7, w - 71, h - 5.4], btns: [[27, h / 2, 5.6], [41.5, h / 2, 6.2], [56, h / 2, 5.6]], led: null, knob: null };
    pieces.push({ d: slab(0, 0, w, h, 4, R), m: M, c: K.wal, t: 3, r: 2.2, lump: 0.55, gloss: 0.25, box });
    const [sx, sy, sr] = g.sp, ring = [[0, 0]]; for (let k = 0; k < 6; k++) ring.push([Math.cos(k * Math.PI / 3) * sr * 0.56, Math.sin(k * Math.PI / 3) * sr * 0.56]);
    pieces.push({ d: round(sx, sy, sr), m: M, c: K.ink, t: 1.1, r: 0.9, cut: 1, lump: 0, box });
    pieces.push({ parts: ring.map(([qx, qy]) => ({ d: round(sx + qx, sy + qy, sr * 0.17), m: M })), c: K.caramel, t: 0.7, r: 0.6, lump: 0.1, box });
    const [dx, dy, dw, dh] = g.disp;
    pieces.push({ d: slab(dx - 0.9, dy - 0.9, dw + 1.8, dh + 1.8, 1.6, R), m: M, c: K.paper, t: 1.2, r: 0.9, lump: 0.4, box });
    pieces.push({ d: slab(dx, dy, dw, dh, 1, R), m: M, c: K.ink, t: 0.9, r: 0.7, cut: 1, lump: 0, box });
    g.btns.forEach(([cx, cy, r], i) => pieces.push({ d: round(cx, cy, r), m: M, c: i === 1 ? K.gold : K.paper, t: r * 0.75, r: r * 0.82, gloss: 0.65, glow: glow * 0.6, lump: 0.1, box }));
    if (g.led) pieces.push({ d: round(g.led[0], g.led[1], g.led[2] + 0.6), m: M, c: K.ink, t: 0.6, r: 0.5, cut: 1, lump: 0, box });
    if (g.knob) { pieces.push({ d: round(g.knob[0], g.knob[1], g.knob[2]), m: M, c: K.iron, t: 1.9, r: 1.6, gloss: 0.7, lump: 0.1, box }); }      // its pointer is not clay: menu/radio.js lays it over the knob and turns it with the volume
    links.push({ kind: 'radio', x, y, w, h, btns: g.btns, disp: g.disp, led: g.led, knob: g.knob }); }
  if (isWide) { const [x, y, w] = L.info, h = H - y - 5;      // the slab the words stand on, and two friends at its foot
    pieces.push({ d: slab(x, y, w, h, 4, R), c: K.paper, t: 2.8, r: 2.2, lump: 0.6, box: [x - 4, y - 4, x + w + 4, y + h + 4] });
    const palH = Math.min(25, h * 0.34);
    links.push({ kind: 'info', x: x + 4, y: y + 3.4, w: w - 8, h: h - palH - 4 });
    links.push({ kind: 'pal', x: x + 3, y: y + h - palH - 1.5, w: palH * 0.74, h: palH, src: '/menu/runs-rabbit.png' });
    links.push({ kind: 'pal', x: x + w - 3 - palH * 0.8, y: y + h - palH * 0.94 - 1.5, w: palH * 0.8, h: palH * 0.94, src: '/menu/skid-cow.png', flip: true }); }
  // the way to the original: one square on the line that is not like the others (not in the phone app)
  if (!window.IN_APP) { const [x, y, s] = L.old; pieces.push({ d: slab(x - s / 2, y - s / 2, s, s, 0.7, R), c: K.choc, t: 1.5, r: 0.9, lump: 0.6, box: [x - 4, y - 4, x + 4, y + 4] }); links.push({ kind: 'old', x: x - s, y: y - s, w: s * 2, h: s * 2 }); }
  return { W: L.W, H, pieces, links };
}
/** one section as a picture w x h of its own: folded (a row: its sign, and the little screens of what is inside) or unfolded (its games) */
function section(look, cat, open, w, h) {
  const R = dice(SEED[cat.id] || 77), out = { w, h, pieces: [], icons: [], buttons: [], links: [] }, C = look.group[cat.id] || K.tan, n = cat.games.length;
  ground(out.pieces, look, w, h);
  // the same line and the same sign in both pictures, so that nothing jumps when one fades into the other
  street(out.pieces, look, R, 0, 0.4, w, 3.6); out.sign = signAcross(out.pieces, R, cat.name, 2, 1.2);
  const R2 = dice((SEED[cat.id] || 77) + (open ? 1 : 2));
  if (open) {
    const ry = 12.5, rh = h - ry - 1.5;
    plan(n).forEach(([u, v, pw, ph, shape], i) => tile(out, look, R2, cat.games[i], u * w + 1, ry + v * rh + 1, pw * w - 2, ph * rh - 2, shape));
  } else {      // the sign, then the screens in a row on a slab of the section's colour (they overlap like a hand of cards where there are many)
    const top = h < 20 ? 3 : 5, bx = out.sign[2] + 5.5, bw = w - bx - 1, mh = h - top - 4.6, mw = mh * 4 / 3, step = Math.min(mw + 3.4, (bw - 4.4 - mw) / Math.max(1, n - 1));
    out.pieces.push({ d: slab(bx, top, bw, h - top - 1, 3, R2), c: C, t: 3, r: 2.2, lump: 0.65, box: [bx - 4, top - 4, w + 3, h + 3] });
    cat.games.forEach((g, i) => screen(out, R2, g, bx + 2.2 + i * step, top + 1.8 + (R2() - 0.5) * 0.7, mw, mh));
  }
  return out;
}

/* ---------- on the page ---------- */
const CSS = `
html,body{margin:0;height:100%}
body{font-family:"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
body{box-sizing:border-box;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
body:not(.wide){height:auto}
body.wide{overflow:hidden;display:flow-root}
#sheet{position:relative;margin:0 auto;overflow:hidden;transition:height .3s cubic-bezier(.3,.85,.3,1)}
#sheet.board{border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.55)}
#sheet canvas.floor{position:absolute;left:0;top:0;display:block}
#sheet canvas.base{position:absolute;inset:0;width:100%;height:100%;display:block}
#sheet a,#sheet .logo,#sheet .pal,#sheet .ico,#sheet .btn,#sheet .say,#sheet .info,#sheet .mini{position:absolute;display:block}
/* a section: a window onto its two pictures. Opening moves its edges and fades one picture into the other */
#sheet .sec{position:absolute;overflow:hidden;border-radius:6px;transition:left .3s cubic-bezier(.3,.85,.3,1),top .3s cubic-bezier(.3,.85,.3,1),width .3s cubic-bezier(.3,.85,.3,1),height .3s cubic-bezier(.3,.85,.3,1)}
#sheet .sec .shut,#sheet .sec .in{position:absolute;left:0;top:0}
#sheet .sec .shut{transition:opacity .22s,filter .15s}
#sheet .sec .shut canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#sheet .sec .in{opacity:0;visibility:hidden;transition:opacity .22s,visibility 0s .22s}
#sheet .sec.open .in{opacity:1;visibility:visible;transition:opacity .22s}
#sheet .sec.open .shut{opacity:0}
#sheet .sec:not(.open):hover .shut{filter:brightness(1.14) saturate(1.1)}
#sheet .mini{overflow:hidden;border-radius:6% / 8%}
#sheet .mini img{display:block;width:100%;height:100%;object-fit:cover}
#sheet .sec .tab{position:absolute;inset:0;z-index:3;margin:0;padding:0;border:0;border-radius:6px;background:none;color:transparent;font-size:1px;cursor:pointer;-webkit-appearance:none;appearance:none;touch-action:manipulation}
#sheet .sec.open .tab{cursor:default}
#sheet .sec .tab:is(:focus-visible,.pf-padmark){outline:3px dashed #F8BC34!important;outline-offset:-4px!important}
#sheet.still,#sheet.still .sec,#sheet.still .sec *{transition:none!important}
#sheet a{border-radius:9px;outline:none}
#sheet a .shot{position:absolute;display:block;overflow:hidden;border-radius:5% / 7%}
#sheet a .shot img{display:block;width:100%;height:100%;object-fit:cover;transition:filter .15s,transform .3s}
#sheet .need{position:absolute;left:6%;right:6%;bottom:6%;padding:3px 4px;border-radius:7px;background:#F6EBD6;color:#3A1C2C;font-size:11px;font-style:normal;font-weight:700;line-height:1.15;text-align:center;box-shadow:0 2px 0 rgba(58,28,44,.55)}
#sheet a .shot::after,#sheet .mini::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 2px 3px 5px rgba(62,18,50,.55),inset -1px -1.4px 2px rgba(255,250,232,.35)}
/* under the pointer (or the keyboard's focus, or a controller's mark: /menu/pad.js): the screen gets brighter (and a touch bigger, inside its frame), the icon rocks, the buttons flash */
#sheet a:hover .shot img,#sheet a:is(:focus-visible,.pf-padmark) .shot img{filter:brightness(1.22) saturate(1.18);transform:scale(1.06)}
#sheet a:is(:focus-visible,.pf-padmark){outline:3px dashed #F8BC34;outline-offset:-2px}
#sheet .ico,#sheet .btn{pointer-events:none}
#sheet .ico{transform-origin:50% 82%}
#sheet a:hover + .ico,#sheet a:is(:focus-visible,.pf-padmark) + .ico{animation:rock .56s ease-in-out infinite;filter:brightness(1.18)}
#sheet a:hover + .ico + .btn,#sheet a:is(:focus-visible,.pf-padmark) + .ico + .btn{animation:flash .44s steps(1,end) infinite}
@keyframes rock{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}
@keyframes flash{0%{filter:brightness(1.9) saturate(1.4) drop-shadow(0 0 6px rgba(255,224,130,.95))}50%{filter:brightness(1.15)}}
@media (prefers-reduced-motion:reduce){#sheet,#sheet .sec,#sheet .sec *{transition:none!important}#sheet a:hover + .ico,#sheet a:is(:focus-visible,.pf-padmark) + .ico{animation:none}#sheet a:hover + .ico + .btn,#sheet a:is(:focus-visible,.pf-padmark) + .ico + .btn{animation:none;filter:brightness(1.6)}#sheet a:hover .shot img{transform:none}}
#sheet .logo img{position:absolute;left:12%;top:9%;width:76%;height:82%;object-fit:contain;filter:drop-shadow(1px 2px 1.5px rgba(48,14,40,.45))}
#sheet .pal{pointer-events:none;object-fit:contain;object-position:50% 100%;filter:drop-shadow(2px 4px 4px rgba(48,14,40,.45))}
#sheet a.old{border-radius:50%}
#sheet .say{overflow:hidden;color:transparent;font-size:1px}
#sheet .info{display:flex;flex-direction:column;align-items:flex-start;overflow:hidden;color:#432536;line-height:1.14;pointer-events:none}
#sheet .info u{display:block;width:100%;columns:2;column-gap:.8em;margin-top:.55em;font-size:.68em;font-weight:700;line-height:1.26;text-decoration:none;opacity:.72}
#sheet .info .peek{flex:1 1 0;min-height:0;width:100%;margin-top:.6em;border-radius:.5em;object-fit:cover;box-shadow:inset 0 0 0 2px rgba(67,37,54,.25),0 2px 0 rgba(67,37,54,.35)}
#sheet .info b{display:block;font-size:1.22em;font-weight:900;letter-spacing:.01em;margin-bottom:.22em;text-shadow:.04em .05em 0 rgba(255,255,255,.7)}
#sheet .info span{display:block;font-size:.8em;font-weight:700;opacity:.86}
#sheet .info i{display:inline-block;margin-top:.5em;padding:.16em .6em .2em;border-radius:1em;background:#432536;color:#F6EBD6;font-size:.66em;font-style:normal;font-weight:700}
`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** without the press: the same pieces in flat colours, so the page still works */
function flat(pieces, W, H, px) {
  const cv = document.createElement('canvas'); cv.width = Math.round(W * px); cv.height = Math.round(H * px); const c = cv.getContext('2d'); c.scale(px, px);
  for (const q of pieces) { if (q.cut && q.o) continue; for (const z of q.parts ?? [q]) { c.save(); if (z.m) c.transform(...z.m); c.fillStyle = c.strokeStyle = q.c; c.lineCap = c.lineJoin = 'round'; const P = new Path2D(z.d); if (z.w) { c.lineWidth = z.w; c.stroke(P); } else { c.fill(P); if (z.grow) { c.lineWidth = z.grow; c.stroke(P); } } c.restore(); } }
  return cv;
}
/** a piece of a pressed picture as a canvas of its own, lying where it was */
function cut(src, box, px, cls) {
  const x0 = Math.max(0, Math.floor((box[0] - 2) * px)), y0 = Math.max(0, Math.floor((box[1] - 2) * px)), x1 = Math.min(src.width, Math.ceil((box[2] + 2.6) * px)), y1 = Math.min(src.height, Math.ceil((box[3] + 2.6) * px)), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, x0, y0, w, h, 0, 0, w, h); c.className = cls;
  c.style.cssText = `left:${(x0 / src.width * 100).toFixed(3)}%;top:${(y0 / src.height * 100).toFixed(3)}%;width:${(w / src.width * 100).toFixed(3)}%;height:${(h / src.height * 100).toFixed(3)}%`;
  return c;
}
const KEEP = 'pfOpen';      // which sections were open (the last one first), for coming back from a game
const remembered = () => { try { return sessionStorage.getItem(KEEP) || ''; } catch { return ''; } };

/** Draw the main page. id: one of LOOKS ('c' is the one the user chose). o.switcher: the pill that flips between the looks (mockups only). */
export function arcade(id = 'c', o = {}) {
  const look = LOOKS[id] || LOOKS.c, st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const sheet = document.createElement('div'); sheet.id = 'sheet'; document.body.appendChild(sheet);
  // in the phone and desktop apps the songs are not in the box: no radio there, and what stood under it moves up
  if (window.IN_APP && WIDE.radio) { WIDE.info[1] = WIDE.radio[1]; TALL.y0 = TALL.radio[1] + 1; WIDE.radio = TALL.radio = null; }
  const radio = WIDE.radio ? createRadio() : null;
  const cats = groups().filter((c) => c.games.length);
  let opens = remembered().split(',').filter((q) => cats.some((c) => c.id === q)); if (!opens.length) opens = [cats[0].id];      // the sections opened, the last one first
  let last = '', gen = 0, cur = opens[0], S = null, info = null, shown = null, hot = null, hoverT = 0;
  const links = {}, link = (href) => links[href] || (links[href] = document.createElement('a'));      // a new drawing keeps its links, so a controller's mark stays on its game when the window changes size (full screen)
  const pcOf = (v, of) => (v / of * 100).toFixed(3) + '%';
  const shoot = (W, H, px, pieces, clear) => { let cv = null; try { cv = press({ x: 0, y: 0, w: W, h: H, px, pieces, clear, print: clear ? 0.6 : 1, deep: 1.05, light: look.light }); } catch (err) { console.error('[menu] the clay press failed', err); } return cv || flat(pieces, W, H, px); };

  /** what the slab on the left says: the game under the pointer, or else what the open section is */
  function say(g) {
    hot = g || null; if (!info) return; const c = cats.find((q) => q.id === cur), key = g ? g.id : 'cat:' + cur; if (key === shown) return; shown = key;
    info.innerHTML = g ? `<b>${esc(g.name)}</b><span>${esc(g.say)}</span><i>${esc(g.p)}${g.need ? ' · ' + esc(g.need) : ''}</i><img class="peek" src="${shot(g)}" alt="">` : `<b>${esc(c.name)}</b><span>${esc(c.sub)}</span><i>${c.games.length} games</i><u>${c.games.map((q) => esc(q.name)).join('<br>')}</u>`;
    if (g && window.pfLikes) window.pfLikes.slab(info, g);      // the line that says how to heart it, and how many have (menu/likes.js)
  }
  /** press an open section's picture and lay its games into it (once, the first time it is wanted) */
  function fill(sec) {
    if (sec.filled) return; sec.filled = true;
    const { W: sw, H: sh } = sec.openSize, pic = section(look, sec.c, true, sw, sh), px = S.px;
    const cv = shoot(sw, sh, px, pic.pieces, false), ci = shoot(sw, sh, px, pic.icons, true), cb = pic.buttons.length ? shoot(sw, sh, px, pic.buttons, true) : null;
    cv.className = 'base'; sec.inn.appendChild(cv);
    for (const l of pic.links) {
      const a = link(l.g.href); a.href = l.g.href; a.title = `${l.g.name}: ${l.g.say}`; a.setAttribute('aria-label', `${l.g.name}. ${l.g.say}${l.g.need ? ` ${l.g.need}.` : ''}`);
      a.style.cssText = `left:${pcOf(l.x, sw)};top:${pcOf(l.y, sh)};width:${pcOf(l.w, sw)};height:${pcOf(l.h, sh)}` + (l.tilt ? `;transform:rotate(${l.tilt.toFixed(2)}deg)` : '');
      a.innerHTML = `<span class="shot" style="left:${(l.shot[0] * 100).toFixed(2)}%;top:${(l.shot[1] * 100).toFixed(2)}%;width:${(l.shot[2] * 100).toFixed(2)}%;height:${(l.shot[3] * 100).toFixed(2)}%"><img src="${shot(l.g)}" alt="">${l.g.need ? `<i class="need">${l.g.need}</i>` : ''}</span>`;
      a.pfGame = l.g; a.onpointerenter = a.onfocus = () => say(l.g); a.onpointerleave = a.onblur = () => say(null);
      sec.inn.appendChild(a); sec.inn.appendChild(cut(ci, l.ibox, px, 'ico')); if (cb && l.bbox) sec.inn.appendChild(cut(cb, l.bbox, px, 'btn'));
    }
  }
  /** which sections are open now: in every column the one opened last, or else its first */
  function openIds() {
    const on = new Set(); if (!S) return on;
    for (let k = 0; k < S.nCols; k++) { const mine = S.secs.filter((s) => s.col === k), hit = opens.map((q) => mine.find((s) => s.c.id === q)).find(Boolean) || mine[0]; if (hit) on.add(hit.c.id); }
    return on;
  }
  /** put every section where it belongs now: in each column the open one unfolded, the others folded to a row */
  function place(still) {
    if (!S) return; const { isWide, scale } = S, L = isWide ? WIDE : TALL, on = openIds(), p = Array.from({ length: S.nCols }, () => (isWide ? L.top : L.y0));
    if (still) sheet.classList.add('still');
    for (const sec of S.secs) {
      const isOn = on.has(sec.c.id), size = isOn ? sec.openSize : sec.shutSize, e = sec.el.style;
      if (isOn) fill(sec);
      e.left = sec.x * scale + 'px'; e.top = p[sec.col] * scale + 'px'; e.width = size.W * scale + 'px'; e.height = size.H * scale + 'px'; p[sec.col] += size.H + L.gap;
      sec.el.classList.toggle('open', isOn); sec.tab.setAttribute('aria-expanded', isOn ? 'true' : 'false');
      // folded, the whole row is the button; unfolded, only the sign is (so a controller's mark has somewhere to be, and the games are free)
      const t = sec.tab.style, sg = sec.sign; if (isOn) { t.inset = 'auto'; t.left = sg[0] * scale + 'px'; t.top = sg[1] * scale + 'px'; t.width = sg[2] * scale + 'px'; t.height = sg[3] * scale + 'px'; } else { t.left = t.top = t.width = t.height = ''; t.inset = '0'; }
    }
    if (!isWide) sheet.style.height = (p[0] + 4) * scale + 'px';
    shown = null; say(null);
    if (still) { void sheet.offsetWidth; sheet.classList.remove('still'); }
  }
  /** unfold a section (and fold the one that was open in its column) */
  function open(catId, from) {
    if (!S || !S.secs.some((s) => s.c.id === catId)) return;
    const was = openIds().has(catId); if (was && catId === cur) return;
    const sec = S.secs.find((s) => s.c.id === catId), y0 = sec.el.getBoundingClientRect().top, g = hot;
    opens = [catId, ...opens.filter((q) => q !== catId)]; cur = catId; try { sessionStorage.setItem(KEEP, opens.join()); } catch { /* no storage */ }
    if (was) { shown = null; say(g); return; }      // it was open already (the other column's): only the slab on the left turns to it
    place(false);
    if (!S.isWide && from !== 'draw') {      // an upright phone: what was tapped stays under the finger while the one above it folds
      const t0 = performance.now(), hold = () => { const d = sec.el.getBoundingClientRect().top - y0; if (Math.abs(d) > 0.5) scrollBy(0, d); if (performance.now() - t0 < 380) requestAnimationFrame(hold); };
      requestAnimationFrame(hold); setTimeout(hold, 400);
    }
  }

  function draw() {
    const edge = getComputedStyle(document.body), inset = (a, b) => (parseFloat(edge['padding' + a]) || 0) + (parseFloat(edge['padding' + b]) || 0);      // what a camera cutout takes
    const vw = document.documentElement.clientWidth - inset('Left', 'Right'), vh = innerHeight - inset('Top', 'Bottom'), isWide = vw / vh >= 1.05 || vw >= 700, dpr = Math.min(devicePixelRatio || 1, 2), L = isWide ? WIDE : TALL, W = L.W;
    const tallMost = TALL.y0 + TALL.shut * (cats.length - 1) + Math.max(...cats.map((c) => openTall(c.games.length))) + 4;      // the tall sheet at its tallest
    const H = isWide ? 320 / clamp(vw / vh, 1.3, 2.3) : tallMost, scale = isWide ? Math.min(vw / W, vh / H) : vw / W, key = [id, vw, isWide ? vh : 0, dpr].join();      // an upright phone's height changes as its address bar comes and goes: no redraw for that
    if (key === last) return; last = key; const my = ++gen;
    const board = isWide && (vw - W * scale > 3 || vh - H * scale > 3);      // the sheet does not fill the window: it lies on the floor as a board
    document.body.classList.toggle('wide', isWide); sheet.classList.toggle('board', board); document.body.style.background = board ? (look.floor ?? look.prick) : look.table;
    const px = Math.min(scale * dpr, 2600 / W, 8), pc = pcOf;
    sheet.style.width = W * scale + 'px'; sheet.style.height = H * scale + 'px'; sheet.style.marginTop = isWide ? Math.max(0, (vh - H * scale) / 2) + 'px' : '0';
    sheet.textContent = ''; info = null; shown = null;
    // what never moves
    const b = base(look, isWide, H), floor = shoot(W, H, px, b.pieces, false); floor.className = 'floor'; floor.style.width = W * scale + 'px'; floor.style.height = H * scale + 'px'; sheet.appendChild(floor);
    for (const l of b.links) {
      const box = `left:${pc(l.x, W)};top:${l.y * scale}px;width:${pc(l.w, W)};height:${l.h * scale}px`;
      if (l.kind === 'logo') { const d = document.createElement('div'); d.className = 'logo'; d.style.cssText = box; d.innerHTML = '<img src="/menu/logo.png" alt="Poop Friends">'; sheet.appendChild(d); }
      else if (l.kind === 'tag') { const d = document.createElement('div'); d.className = 'say'; d.style.cssText = box; d.textContent = 'I \u{1F4A9} poop'; sheet.appendChild(d); }
      else if (l.kind === 'info') { info = document.createElement('div'); info.className = 'info'; info.setAttribute('aria-hidden', 'true'); info.style.cssText = box + `;font-size:${(scale * 5.2).toFixed(2)}px`; sheet.appendChild(info); }
      else if (l.kind === 'radio' && radio) { radio.el.style.cssText = box + `;--u:${scale}px`; sheet.appendChild(radio.el); radio.lay(l); }
      else if (l.kind === 'pal') { const im = document.createElement('img'); im.className = 'pal'; im.src = l.src; im.alt = ''; im.style.cssText = box + (l.flip ? ';transform:scaleX(-1)' : ''); sheet.appendChild(im); }
      else if (l.kind === 'old') { const a = link('/legacy/'); a.classList.add('old'); a.href = '/legacy/'; a.title = 'The original Poop Friends'; a.setAttribute('aria-label', 'The original Poop Friends'); a.style.cssText = box; sheet.appendChild(a); }
    }
    // the sections, in columns: every one's shut picture now, the open ones' games now, the others' games in the quiet moments after
    const nCols = L.cols, colW = (L.x1 - L.x0 - L.gap * (nCols - 1)) / nCols, colH = H - WIDE.top * 2;
    S = { isWide, W, H, scale, px, nCols, secs: [] };
    columns(cats, nCols).forEach((list, k) => { for (const c of list) {
      const shutSize = { W: colW, H: L.shut }, openSize = { W: colW, H: isWide ? colH - (list.length - 1) * (L.shut + L.gap) : openTall(c.games.length) };
      const pic = section(look, c, false, shutSize.W, shutSize.H), el = document.createElement('section'), shut = document.createElement('div'), inn = document.createElement('div'), tab = document.createElement('button');
      el.className = 'sec'; el.dataset.cat = c.id; shut.className = 'shut'; inn.className = 'in'; tab.className = 'tab'; tab.type = 'button'; tab.textContent = c.name; tab.title = `${c.name}: ${c.sub}`; tab.setAttribute('aria-label', `${c.name}. ${c.sub.replace(/\.$/, '')}. ${c.games.length} games.`);
      shut.style.cssText = `width:${shutSize.W * scale}px;height:${shutSize.H * scale}px`; inn.style.cssText = `width:${openSize.W * scale}px;height:${openSize.H * scale}px`;
      shut.appendChild(shoot(shutSize.W, shutSize.H, px, pic.pieces, false));
      for (const l of pic.links) { const m = document.createElement('span'); m.className = 'mini'; m.style.cssText = `left:${pc(l.x, shutSize.W)};top:${pc(l.y, shutSize.H)};width:${pc(l.w, shutSize.W)};height:${pc(l.h, shutSize.H)}`; m.innerHTML = `<img src="${shot(l.g)}" alt="">`; shut.appendChild(m); }
      el.append(shut, inn, tab); sheet.appendChild(el);
      // move over it with a mouse, tap it, tab to it, or put a controller's mark on it: it unfolds, and the one that was open in its column
      // folds. Moving over it only counts on the wide sheet: there a column keeps its height, so the row that unfolds stays under the pointer
      el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || !S || !S.isWide) return; clearTimeout(hoverT); hoverT = setTimeout(() => open(c.id), 90); });
      el.addEventListener('pointerleave', () => clearTimeout(hoverT));
      tab.addEventListener('click', () => open(c.id)); tab.addEventListener('focus', () => open(c.id));
      S.secs.push({ c, el, shut, inn, tab, shutSize, openSize, sign: pic.sign, filled: false, col: k, x: L.x0 + k * (colW + L.gap) });
    } });
    place(true);
    const rest = S.secs.filter((s) => !s.filled), next = () => { if (my !== gen) return; const s = rest.shift(); if (!s) { try { closePress(); } catch { /* nothing to close */ } return; } fill(s); setTimeout(next, 40); };
    setTimeout(next, 120);
    const plain = document.getElementById('plain'); if (plain) plain.hidden = true;      // the list of links the page starts with, in case this never runs
  }
  // a controller's mark (menu/pad.js puts a class on what it is on) opens a section as the pointer does
  try { new MutationObserver((list) => { for (const m of list) { const e = m.target; if (!e.classList) continue; const on = e.classList.contains('pf-padmark'); if (e.classList.contains('tab')) { if (on) open(e.parentNode.dataset.cat); } else if (e.pfGame) { if (on) say(e.pfGame); else if (!sheet.querySelector('a.pf-padmark')) say(null); } } }).observe(sheet, { attributes: true, attributeFilter: ['class'], subtree: true }); } catch { /* it opens on a press instead */ }
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 180); });
  draw(); if (o.switcher) switcher(id);
  return { draw, look, open, radio, say, again: () => { shown = null; say(hot); }, get hot() { return hot; }, get current() { return cur; } };      // say, again, hot: for menu/likes.js
}
