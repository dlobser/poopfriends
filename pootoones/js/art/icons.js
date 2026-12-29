// Icons: 48 x 48, little clay pieces, readable at 28px, no words anywhere.
//
// An icon is a list of clay pieces (see press() in kit.js): shapes cut from a slab, coils rolled between the
// fingers, lines scratched in with a stick. iconSVG(name) answers at once with an <svg viewBox="0 0 48 48">
// that holds one <image>. The first time a name is asked for that image is a flat drawing of the same pieces;
// a moment later the clay has been pressed and lit and every <image data-ci="name"> on the page is given
// the picture. The ones on the first screen are made as soon as this module loads, the others when they
// are first wanted, a few at a time. Without WebGL2 the flat drawings simply stay.

import { CLAY as K, press, closePress, starPath, f1 } from './kit.js';

const INK = K.ink, PAPER = K.paper, W = K.white, PINK = K.pink, YEL = K.gold, MINT = K.mint, SKY = K.sky, TAN = K.tan, LIL = K.lil, PUR = K.plum, VIO = K.aub, POO = '#7E4A2C', POOL = '#9A6038', STEEL = '#8C97A0';

// ---------- modelling tools: each returns a list of pieces ----------
const p = (d, c, grow = 3, o = {}) => [{ d, c, w: 0, grow: grow * 0.8, t: 2.6, r: 2.1, ...o }];
const ln = (d, w = 1.5, c = INK, o = {}) => (c === INK && w < 1.75 ? [{ d, c: INK, w: w * 0.95, t: 0.7, r: 0.5, cut: 1, o: 0.55, lump: 0 }] : [{ d, c, w, t: w * 0.42, r: w * 0.42, ...o }]);      // a thin dark line is a scratch, a thick one a coil
const fat = (d, c, w = 4.4) => ln(d, w + 3.2, c, { t: 3, r: (w + 3.2) * 0.4 });
const el = (cx, cy, rx, ry, rot = 0) => { const a = (rot * Math.PI) / 180, x = rx * Math.cos(a), y = rx * Math.sin(a); return `M${f1(cx - x)} ${f1(cy - y)}A${rx} ${ry} ${rot} 1 1 ${f1(cx + x)} ${f1(cy + y)}A${rx} ${ry} ${rot} 1 1 ${f1(cx - x)} ${f1(cy - y)}Z`; };
const e = (cx, cy, rx, ry, c, w = 2, rot = 0, o = {}) => p(el(cx, cy, rx, ry, rot), c, w, { t: Math.min(2.6, Math.min(rx, ry) * 0.62), r: Math.min(2.6, Math.min(rx, ry) * 0.8), ...o });
const dot = (cx, cy, r, c = INK) => e(cx, cy, r, r, c, 0, 0, { t: r * 0.6, r: r * 0.7, gloss: 0.55 });
const ring = (cx, cy, rx, ry, c, w, rot = 0) => ln(el(cx, cy, rx, ry, rot), w, c);
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const at = (x, y, s, list, rot = 0) => { const a = (rot * Math.PI) / 180, m = [s * Math.cos(a), s * Math.sin(a), -s * Math.sin(a), s * Math.cos(a), x, y]; return list.map((q) => ({ ...q, m: q.m ? mul(m, q.m) : m, t: q.t * s, r: q.r * s })); };
const turn = (deg, cx, cy, list) => at(0, 0, 1, at(cx, cy, 1, at(-cx, -cy, 1, list), 0), 0).map((q, i) => ({ ...list[i], m: mul(mul([1, 0, 0, 1, cx, cy], [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180), -Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180), 0, 0]), mul([1, 0, 0, 1, -cx, -cy], list[i].m ?? [1, 0, 0, 1, 0, 0])) }));
const all = (...xs) => xs.flat();

// ---------- the stock of the workshop ----------
const eyes = (x, y, r = 3.4, gap = 11) => all(e(x, y, r, r * 1.08, W, 1, 0, { gloss: 0.7 }), e(x + gap, y - 0.4, r * 0.9, r * 0.98, W, 1, 0, { gloss: 0.7 }), dot(x + r * 0.2, y + 0.5, r * 0.46), dot(x + gap - r * 0.15, y + 0.2, r * 0.42));
// a turd: three coils, one on the other (its foot at y = 0, 20 wide)
const turd = (c = POO, l = POOL) => all(ln('M-7.4 -3.4 Q0 -1.6 7.4 -3.4', 7, c, { t: 3.4, r: 3 }), ln('M-4.8 -8.6 Q0 -7 4.8 -8.6', 6.2, l, { t: 3.4, r: 2.8 }), ln('M-2.2 -13 Q1 -12 2.4 -13.6 Q3.6 -15.4 1.6 -17.4', 4.8, c, { t: 3, r: 2.2 }));
// a note whose head is a little turd
const note = (x, y, c = INK, s = 1) => at(x, y, s, all(ln('M4.4 -1.6 L4.4 -19 Q9.6 -17.6 12 -11.6', 3.4, c), e(0, 0, 6, 4.6, POO, 1, -20), ln('M-3.4 -3.4 Q0.4 -2.8 3 -5', 3, POOL)));
// a puff: a cloud that has just left somebody
const puff = (c = '#CFE3C4', d = '#A9CDA6') => all(e(-7, 2, 6.6, 6, d, 1), e(8, 2.4, 6, 5.4, d, 1), e(0, -4, 8, 7.4, c, 1), e(1, 4, 8.6, 5.6, c, 1));
const splat = (c = POO) => p('M24 7 Q28 6 28 13 Q29 17 33 14 Q39 8 41 12 Q42 16 36 20 Q34 23 39 24 Q46 24 45 28 Q43 32 36 30 Q32 30 34 35 Q37 42 33 43 Q29 43 27 37 Q25 34 22 37 Q18 44 14 42 Q11 39 15 34 Q16 31 12 31 Q4 32 4 28 Q4 24 11 24 Q15 23 12 19 Q7 13 10 11 Q14 9 18 14 Q21 16 21 12 Q21 7 24 7Z', c, 2);
const roll = (tail = true) => all(tail ? p('M25 22 L43 22 Q44 30 41 36 Q44 41 41 45 Q36 42 32 45 Q28 43 25 45Z', PAPER, 1.4, { t: 1.6 }) : [], p('M12 8 L34 8 Q43 9 43 21 Q43 33 34 34 L12 34Z', W, 2), e(13, 21, 9.6, 13, PAPER, 2), e(13, 21, 4.2, 5.8, K.caramel, 1), e(13, 21, 2.2, 3.4, K.choc, 0, 0, { cut: 1, t: 1 }), ln('M25 14 h7 M25 20 h12 M31 27 h7', 1.3, INK));
const plunger = () => all(ln('M31 5 L24 27', 5.4, K.caramel), ln('M31 5 L30.4 7', 6.6, K.wal), p('M10 41 Q9 25 23 24 Q38 25 37 42 Q24 46 10 41Z', K.red, 2.4), ln('M9 41 Q24 47 38 42', 5, '#B32A2A'), ln('M16 33 q1 -4 4 -5', 1.6, INK));
const whoopee = () => all(p('M20 31 L28 31 L31 44 Q24 46.5 17 44Z', '#C92368', 2), p('M24 4 Q42 5 42 19 Q41 33 24 34 Q7 33 6 19 Q6 5 24 4Z', PINK, 2), ln('M18.4 42 Q24 44 29.6 42', 2.2, '#8F1D4C'), ln('M13 17 q1 -6 7 -7', 2.6, '#FF8DBB'));
const flush = () => all(p('M6 6 L20 6 L20 26 L6 26Z', W, 3), ln('M9 11 h5', 2.6, STEEL), p('M15 24 L43 24 Q43 34 33 37 L34 44 L19 44 L20 37 Q15 34 15 24Z', W, 2.4), ln('M16 24 L42 24', 5, K.teal));

const shackle = (d) => ln(d, 5, STEEL, { gloss: 0.6 });
const shut = shackle('M15 24 L15 15 Q15 6 24 6 Q33 6 33 15 L33 24'), ajar = shackle('M15 24 L15 12 Q15 3 24 3 Q32 3 33 10');
const lockBody = (c) => all(p('M9 22 Q24 19 39 22 Q41 32 39 42 Q24 45 9 42 Q7 32 9 22Z', c, 3, { t: 4 }), e(24, 30, 3.6, 3.6, INK, 0, 0, { cut: 1, t: 1.2 }), ln('M24 31 L24 37', 3.4, INK, { cut: 1, t: 1.2 }));
const badge = at(20.4, 20.6, 0.56, all(shut, lockBody(YEL)));      // a small padlock for the group locks
const clapper = all(p('M7 21 L41 21 L40 41 L8 41Z', PAPER, 3), p('M5 12 L40 5 L41.5 12.5 L6.5 19.5Z', PUR, 2.6), ...['M11.6 11.2 L15.6 10.4 L13.4 17.4 L9.4 18.2Z', 'M23.4 8.8 L27.4 8 L25.2 15 L21.2 15.8Z', 'M35 6.4 L39 5.6 L37 12.6 L33 13.4Z'].map((d) => p(d, W, 1, { t: 1 })));
const film = all(clapper, p('M20 26 L20 36 L30.5 31Z', PINK, 2.4, { t: 2 }));
const pole = all(ln('M10 5 L11 44', 4.4, K.wal), e(10, 5, 2.8, 2.8, YEL, 1));
const box = all(p('M9 24 L39 24 L37.5 43 Q24 45.5 10.5 43Z', PINK, 2.8), p('M21.6 24 L26.4 24 L26 44.4 L22 44.4Z', YEL, 1, { t: 1.4 }), p('M5.5 15.5 Q24 13 42.5 15.5 L43 23 Q24 24.5 5 23Z', TAN, 2.6), p('M21.4 14.4 L26.6 14.4 L26.6 23.7 L21.4 23.7Z', YEL, 1, { t: 1.4 }), ring(15.6, 8.6, 6, 4, YEL, 4, 28), ring(32.4, 8.6, 6, 4, YEL, 4, -28), e(24, 13, 3, 2.8, YEL, 1), at(14.6, 40.6, 0.44, turd()));
const link = (cx, cy, c) => ring(cx, cy, 10.5, 7.5, c, 5.6, -24);
const links = (a, b) => all(link(33, 21, b), link(15, 27, a), ln('M21 31 q3 -3 5 -6', 5.6, a));
const phone = all(p('M4 9 Q4 5 8 5 L21 4.6 Q25.4 5 25.4 9 L25 40 Q25 44 21 44 L8 44.4 Q4 44 4 40Z', PUR, 2.8), p('M7.6 9.4 L21.8 9.4 L21.6 36 L7.8 36Z', PAPER, 1, { t: 1.2 }), dot(14.8, 40.6, 2, PAPER), note(12, 28, INK, 0.72));
const jar = all(p('M11 21 Q5 25 5.5 32 Q5.5 43 12 45 L27 45 Q33.5 43 33.5 32 Q34 25 28 21Z', '#CFE6E0', 2.6, { gloss: 0.7 }), ln('M9.4 21 L29.6 21', 5, K.teal), at(19.4, 43, 0.86, turd()), dot(16.6, 32, 1.5, W), dot(21.6, 32, 1.4, W));
const out = all(fat('M22 25 Q27 14 36 10', MINT, 3.4), p('M45.5 2.5 L32.5 5.5 L40.5 15.5Z', MINT, 2.6)), into = all(fat('M44.5 3 Q40 9.5 32 13.2', SKY, 3.4), p('M21.5 21.5 L36 19.3 L27 7.8Z', SKY, 2.6));
const bin = all(p('M12 17 L36 17 L33 43 Q24 45 15 43Z', LIL, 2.8), ln('M19.5 23 L20.5 38 M24 23 L24 39 M28.5 23 L27.5 38', 2.6, K.plum, { cut: 1, t: 0.9 }), ring(24, 8, 4.6, 3.4, PINK, 3), p('M8 11 Q24 8.5 40 11 L40 16 L8 16Z', PINK, 2.6));
const arrow = p('M4 24 Q13 14 23 7 Q24 12 24 17 Q33 15 43 17 Q44 24 43 31 Q33 33 24 31 Q24 36 23 41 Q13 34 4 24Z', YEL, 2.8, { t: 3.4, r: 2.8 });
const plusBadge = (x, y, d = 5.6) => all(e(x, y, 9.6, 9.6, MINT, 2, 0, { t: 3 }), ln(`M${x} ${y - d} L${x} ${y + d} M${x - d} ${y} L${x + d} ${y}`, 3.8, W));
const send = all(fat('M8 25 L27 25', MINT, 6), p('M25 12.4 L44 25 L25 37.6Z', MINT, 4));
const disc = all(e(22, 22, 18, 18, PUR, 2), ring(22, 22, 13, 13, INK, 1.4), e(22, 22, 8, 8, PINK, 1), dot(22, 22, 2.4, PAPER));

const IC = {
  play: () => p('M15 8 Q13 24 15 40 Q31 33 41 24 Q30 14 15 8Z', PINK, 4, { t: 5, r: 3.8, gloss: 0.3 }),
  stop: () => p('M11 12 Q24 9 37 12 Q39 24 37 37 Q24 39 11 36 Q9 24 11 12Z', PINK, 4, { t: 5, r: 3.8, gloss: 0.3 }),
  mic: () => all(ln('M10 21 Q11 36 24 36 Q37 36 38 21', 4, STEEL), ln('M24 36 L24 43', 4, STEEL), fat('M15 44 L33 44', YEL, 2), p('M17 9 Q24 2 31 9 L31 23 Q24 31 17 23Z', PINK, 3, { t: 4.4, r: 3 }), ln('M19.5 11.5 h9 M19 16.5 h10 M19.5 21.5 h9', 1.7, INK)),
  // my animals: the sponge with a microphone and a camera (make your own)
  myAnimals: () => all(p('M9 6 Q24 2 39 5 Q42 17 39 31 Q24 35 9 32 Q6 18 9 6Z', '#F6CE4B', 3, { t: 4, r: 3 }), ...[[13, 10, 1.8], [35, 9, 2.2], [36, 25, 1.6], [25, 7.4, 1.4], [12, 21, 1.5]].map(([x, y, r]) => e(x, y, r, r * 0.9, K.caramel, 0, 0, { cut: 1, t: 0.8 })), eyes(18, 16, 3.8, 12), ln('M19 24 Q24 27.4 29 23.6', 2, INK),
    at(-3.4, 22.6, 0.54, all(ln('M10 21 Q11 36 24 36 Q37 36 38 21', 5, STEEL), ln('M24 36 L24 44 M15 45 L33 45', 5.4, STEEL), p('M17 9 Q24 2 31 9 L31 23 Q24 31 17 23Z', PINK, 5, { t: 5 }))), at(23.6, 21.6, 0.54, all(p('M5 16 L15 16 L18 9 L30 9 L33 16 L43 16 Q44 28 43 39 L5 39 Q4 27 5 16Z', K.teal, 5, { t: 4 }), e(24, 27, 9, 9, W, 3), e(24, 27, 5.4, 5.4, INK, 1, 0, { gloss: 1 })))),
  camera: () => all(p('M5 16 L15 16 L18 9 L30 9 L33 16 L43 16 Q44 28 43 39 L5 39 Q4 27 5 16Z', K.teal, 3, { t: 3.4 }), e(24, 27, 9.4, 9.4, W, 2), e(24, 27, 6, 6, INK, 1, 0, { gloss: 1 }), dot(21.8, 24.8, 1.9, W), e(38, 21, 2, 2, PINK, 1)),
  movie: () => film,
  movieExit: () => all(at(-1, -1, 0.8, film), e(35, 35, 10.5, 10.5, PINK, 2.4), ln('M30.6 30.6 L39.4 39.4 M39.4 30.6 L30.6 39.4', 4, W)),
  lock: () => all(shut, lockBody(YEL)),
  unlock: () => all(ajar, lockBody(YEL), ln('M37 4 l3 -3 M40 9 l4 -1 M38 14 l4 2', 2.2, PINK)),
  lockSong: () => all(ln('M13.6 26 L13.6 7.6 L29.6 3.6 L29.6 21', 4, INK), ln('M13.6 11.5 L29.6 7.5', 4, INK), e(9, 27, 6, 4.8, POO, 1.6, -18), e(25, 22, 6, 4.8, POO, 1.6, -18), ln('M6 24.4 Q9 24.6 12 22', 2.8, POOL), badge),
  lockSound: () => all(at(15, 14, 1.24, puff()), fat('M3 32 q4 -7 8 0 t8 0', SKY, 2.4), badge),
  lockGrid: () => all(...[[3, 4, PINK], [19, 4, YEL], [3, 19, MINT], [19, 19, SKY]].map(([x, y, c]) => p(`M${x} ${y} Q${x + 6} ${y - 1} ${x + 12} ${y} L${x + 12.4} ${y + 11} Q${x + 6} ${y + 12} ${x + 0.5} ${y + 11}Z`, c, 2)), badge),
  plus: () => fat('M24 9 L24 39 M9 24 L39 24', MINT, 5),
  minus: () => fat('M9 24 L39 24', PINK, 5),
  trash: () => bin,
  undo: () => all(fat('M37 38 Q46 19 30 14 Q22 12 15 17', YEL, 4), p('M19 6 L5 18 L21 26Z', YEL, 3, { t: 3 })),
  check: () => fat('M9 25 L20 37 L40 11', '#4C8F45', 5),
  cross: () => fat('M11 11 L37 37 M37 11 L11 37', PINK, 5),
  ear: () => all(ln('M12 16 q-4 7 0 14 M6 11 q-7 12 0 24', 3.2, K.teal), p('M20 31 Q11 10 27 6 Q43 6 41 22 Q40 30 33 34 Q31 44 23 42 Q19 38 20 31Z', K.rose, 3, { t: 3.6 }), ln('M26 27 Q21 14 30 13 Q36 15 33 23 Q31 27 28 31', 3, '#9A3F5A', { cut: 1, t: 1.4 })),
  turtle: () => all(ln('M15 31 l-2 8 M33 31 l2 8', 6, YEL), ln('M9 30 l-5 2', 4, YEL), p('M38 27 Q46 20 47 27 Q46 32 39 32Z', YEL, 2.4), dot(43.6, 25.6, 1.3), p('M9 31 Q11 14 25 14 Q38 15 40 31Z', K.leaf, 2.8, { t: 4.4, r: 3.4 }), ln('M17 30 L21 18 M26 30 L26 15 M34 30 L31 18 M13 24 q12 -5 24 0', 1.6)),
  rabbit: () => all(ln('M2 20 h8 M0 27 h6 M3 39 h7', 2.6, K.teal), ln('M16 40 l-5 4 M30 40 l6 3', 5, K.caramel), e(9, 29, 4, 4, W, 2), e(22, 32, 13, 9, K.caramel, 2.4, 0, { t: 3.6 }), p('M33 19 Q28 4 34 4 Q38 8 37 18Z', K.caramel, 2.4), p('M38 18 Q40 5 45 7 Q46 12 41 20Z', K.caramel, 2.4), ln('M34.4 9 q1 4 1 7', 1.9, K.rose), e(37, 24, 7.5, 6.5, K.caramel, 2.4), dot(39, 23, 1.6), dot(44, 25, 1.5, PINK)),
  echo: () => all(ln('M37 8 q5 4 2 10 M42 4 q8 8 3 17', 3.2, YEL), p('M3 42 L15 16 L22 28 L30 11 L45 42Z', LIL, 3, { t: 3.4 }), p('M15 16 L11.4 24 L14.6 22.4 L17 25.6 L19.6 23.6Z', W, 1.4, { t: 1.4 }), p('M30 11 L26 20 L29.4 18.4 L32 22 L35 19Z', W, 1.4, { t: 1.4 })),
  // a big room: a sewer pipe with two eyes far down in it
  reverb: () => all(p('M4 43 Q3 7 24 7 Q45 7 44 43Z', K.teal, 3, { t: 3.4 }), p('M13 43 Q13 18 24 18 Q35 18 35 43Z', '#2A1430', 2, { cut: 1, t: 3 }), e(20.5, 32, 3, 3.2, YEL, 0.6), e(28.5, 31, 2.6, 2.8, YEL, 0.6), dot(21, 32.4, 1.3), dot(28.3, 31.4, 1.1), ln('M9.6 22 l5 2.6 M38.4 22 l-5 2.6 M24 8 v6', 1.6)),
  crunch: () => all(ln('M38 6 l4 -3 M41 12 l5 0 M7 38 l-4 2 M5 12 l-3 -3', 2.4, PINK), p('M27 3 L9 27 L21 27 L17 45 L39 19 L26 19Z', YEL, 2.8, { t: 3.6 })),
  underwater: () => all(p('M34 26 L43 18 L42 38 L34 30Z', TAN, 2.6), p('M5 28 C11 16 27 16 35 27 C27 40 11 40 5 28Z', SKY, 2.8, { t: 4 }), e(14, 26, 3.4, 3.4, W, 0.6), dot(14.5, 26, 1.6), ln('M22 23 q3 5 0 10 M8 31 q2 1.6 4 0', 1.5), ...[[9, 10, 3.4], [18, 5, 2.4], [26, 9, 1.8]].map(([x, y, r]) => e(x, y, r, r, '#CDEBEE', 0.6, 0, { gloss: 0.9 }))),
  wobble: () => all(ln('M4 14 q-3 5 0 10 q3 5 0 10 M44 13 q3 5 0 10 q-3 5 0 10', 2.8, K.teal), p('M6 38 Q24 35 42 38 L41 42 Q24 44 7 42Z', PAPER, 2.6), p('M10 37 Q10 13 22 11 Q24 6 27 11 Q39 14 38 37 Q24 35 10 37Z', PINK, 2.8, { gloss: 0.85, t: 5, r: 4 }), ln('M17 19 q-3 6 -2 12', 1.8, '#FF9CC4')),
  pitchUp: () => all(note(11, 37), p('M34 4 L46 19 L39 19 L39 41 L29 41 L29 19 L22 19Z', MINT, 2.8, { t: 3.4 })),
  pitchDown: () => all(note(11, 27), p('M34 44 L46 29 L39 29 L39 7 L29 7 L29 29 L22 29Z', TAN, 2.8, { t: 3.4 })),
  volume: () => all(p('M5 18 L14 18 L25 8 L26 40 L14 30 L5 30Z', K.teal, 3, { t: 3.4 }), ln('M14 19 v10', 1.6), ln('M32 17 q5 7 0 14 M38 11 q10 13 0 26', 3.8, YEL)),
  split: () => all(p('M19 9 Q5 12 5 25 Q5 38 19 41 L21 36 L17 31 L21 25 L17 19 L21 14Z', PAPER, 2.4), p('M29 9 Q43 12 43 25 Q43 38 29 41 L27 36 L31 31 L27 25 L31 19 L27 14Z', PAPER, 2.4), e(11.6, 25, 3.8, 3.8, PINK, 1), e(36.6, 25, 3.8, 3.8, SKY, 1)),
  addBar: () => all(p('M4 12 Q16 9 27 11 L28 39 Q15 41 5 39Z', PINK, 2.8), ...[[11, 19], [21, 19], [11, 31], [21, 31]].map(([x, y]) => e(x, y, 3.4, 3.4, W, 1)), fat('M39 16 L39 34 M30.5 25 L47 25', YEL, 2.4)),
  zoom: () => all(fat('M31 31 L42 42', K.wal, 3.6), e(20, 20, 12.4, 12.4, '#C6E6EA', 0, 0, { gloss: 1, t: 1.4 }), ring(20, 20, 14, 14, K.teal, 4.4), ln('M14 21 h12 M20 15 v12', 3.6, PINK)),
  save: () => all(p('M12 14 Q5 19 6 29 Q6 43 14 45 L34 45 Q42 43 42 29 Q43 19 36 14Z', '#CFE6E0', 2.6, { gloss: 0.7 }), p('M12 5 L36 5 L36 13 L12 13Z', PINK, 3), at(24, 43, 1.1, turd()), dot(20.6, 29, 1.7, W), dot(27, 29, 1.6, W)),
  newSong: () => all(p('M10 5 L29 5 L39 15 L38 43 L10 43Z', PAPER, 2.8), p('M29 5 L29 15 L39 15Z', LIL, 1.6), p('M23 18 L25.6 25 L33 27 L25.6 29.4 L23 37 L20.4 29.4 L13 27 L20.4 25Z', YEL, 2)),
  chain: () => links(YEL, PINK),
  chainStart: () => all(pole, p('M12 7 Q24 4 30 9 Q36 13 44 9 L43 27 Q36 31 30 27 Q24 22 12 26Z', MINT, 2.6), p('M22 12 L22 22 L31 17Z', W, 2, { t: 1.6 })),
  chainEnd: () => all(pole, p('M12 7 Q24 4 30 9 Q36 13 44 9 L43 27 Q36 31 30 27 Q24 22 12 26Z', W, 2.6), ...['M13 8 Q17 7 20.4 7 L20.4 12.4 Q16 12 13 13Z', 'M21.6 13 Q26 13.4 29.4 15.6 L29.4 21 Q26 18.8 21.6 18.4Z', 'M30.6 10.4 Q34 12.4 36.6 12.2 L36.6 17 Q34 17.6 30.6 15.4Z', 'M13 19.4 Q17 18.4 20.4 18.8 L20.4 23.8 Q17 23.6 13 25Z', 'M37.6 17.8 Q41 17.4 42.8 16.2 L42.6 21.6 Q41 22.8 37.6 23.2Z', 'M30.6 22 Q34 24 36.6 23.8 L36.6 28.4 Q33 28.6 30.6 27Z'].map((d) => p(d, INK, 0.4, { t: 1, r: 0.8 }))),
  // the fly that hops along with the beat
  bug: () => all(p('M18 21 C6 6 1 12 4 20 C7 27 14 26 19 24Z', '#D9F0F0', 2, { gloss: 0.9, t: 1.6 }), p('M30 21 C42 5 48 13 44 20 C40 27 34 26 29 24Z', '#D9F0F0', 2, { gloss: 0.9, t: 1.6 }), ln('M13 36 l-6 4 M15 41 l-5 5 M35 36 l6 4 M33 41 l5 5', 2.6, INK), p('M11 30 C11 18 37 17 37 30 C37 40 31 45 24 45 C16 45 11 39 11 30Z', K.plum, 2.6, { t: 4.6, r: 3.6 }), ln('M16.4 40.4 Q24 44 31.6 40.4', 2.6, YEL), e(18, 26, 7, 7.4, PINK, 1, 0, { gloss: 0.8 }), e(30.4, 25.6, 6.4, 6.8, PINK, 1, 0, { gloss: 0.8 }), dot(19.6, 27.4, 3), dot(29.4, 27, 2.7), dot(18.6, 26, 1, W), dot(28.6, 25.8, 0.9, W), ln('M20 35.6 Q24.5 38.6 29 35.2', 2, W)),
  sack: () => all(p('M12 20 C10 14 12 10 14 7 L20 12 L25 6 L30 12 L36 7 C38 12 38 16 36 20Z', K.caramel, 2.8), p('M12 20 C3 30 4 42 14 45 C22 47 32 47 38 44 C46 40 45 28 36 20Z', K.caramel, 2.8, { t: 5, r: 4 }), ln('M10.6 20 C20 24 30 24 37.4 20', 4, PINK), e(20, 8, 4.8, 4.8, W, 1), dot(21, 8.6, 2), e(30, 7, 3.6, 3.6, W, 1), dot(29.6, 7.4, 1.5), turn(8, 21, 33, p('M16 29 h10 v9 h-10Z', K.teal, 1.6, { t: 1.4 })), ln('M13 32 l3 1 M26 35 l3 1 M33 27 l-2 8 M36.5 29 l-2 9', 1.4)),
  recordDot: () => all(e(24, 24, 18, 18, PAPER, 3), e(24, 24, 11.5, 11.5, PINK, 2.4, 0, { t: 4, r: 3.4, gloss: 0.5 })),
  faceGuide: () => all(...Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.2832; return dot(f1(24 + 16.4 * Math.cos(a)), f1(24 + 20 * Math.sin(a)), 2.3, PAPER); }), dot(18, 21.4, 2.6), dot(30, 21.4, 2.6), ln('M17 31 Q24 38 31 31', 3, INK), ln('M2 9 v-6 h6 M40 3 h6 v6 M46 39 v6 h-6 M8 45 h-6 v-6', 3, PINK)),
  arrowLeft: () => arrow,
  arrowRight: () => turn(180, 24, 24, arrow),
  arrowUp: () => turn(90, 24, 24, arrow),
  arrowDown: () => turn(-90, 24, 24, arrow),
  demos: () => box,
  demoSet: () => all(at(-3, -4, 0.74, box), at(15.4, 22.6, 0.6, links(YEL, MINT))),
  // files: the whole band (the jar) goes out to a file or comes in from one; one song goes out
  saveFile: () => all(jar, out),
  loadFile: () => all(jar, into),
  saveSong: () => all(p('M6 21 Q17 18.5 29 21 Q31 32 29 43 Q17 45.5 6 43 Q4 32 6 21Z', PINK, 2.8), note(13.6, 38, INK, 0.7), out),
  newBlank: () => all(p('M9 4 L29 4 L39 14 L39 44 L9 44Z', PAPER, 2.8), p('M29 4 L29 14 L39 14Z', LIL, 1.6), ...[15, 23, 31].flatMap((y) => [16, 24].map((x) => e(x, y, 2.6, 2.6, K.oat, 0, 0, { cut: 1, t: 1 }))), plusBadge(35, 36)),
  copySong: () => all(p('M4 9 Q15 7 26 9 L27 31 Q16 33 5 31Z', SKY, 2.6), p('M17 15 Q29 13 42 15 L42 41 Q29 43 18 41Z', PINK, 2.8), note(26, 36, INK, 0.76), fat('M41 2.5 L41 10.5 M37 6.5 L45 6.5', MINT, 1.6)),
  keepSong: () => all(p('M7 25 Q6 15 10 12 Q25 8 39 11 Q43 15 42 25Z', YEL, 2.6), turn(-10, 22, 12, p('M15 2 Q22 1 29 2 L29.6 17 Q22 18 15.4 17Z', PINK, 2)), p('M5 25 Q24 22 43 25 L41 44 Q24 46 7 44Z', K.wal, 2.8, { t: 3.6 }), ln('M7 32 Q24 30 41 32', 1.6), p('M20 28 Q24 27.4 28 28 L28 37 Q24 37.6 20 37Z', YEL, 1.6), dot(24, 32, 1.8), fat('M39 1.5 L39 11', MINT, 1.8), p('M34 10 L44 10 L39 17Z', MINT, 2)),
  mine: () => all(p('M5 21 Q4 9 24 8 Q44 9 43 21Z', K.caramel, 2.8, { t: 3 }), p('M5 21 Q24 18 43 21 L41 43 Q24 45 7 43Z', K.wal, 2.8, { t: 3.4 }), ln('M6.5 24 Q24 21.4 41.5 24', 2.8, YEL), p('M24 41 C15 35 13 30 16.4 27.4 C19 25.6 22 26.6 24 29.4 C26 26.6 29 25.6 31.6 27.4 C35 30 33 35 24 41Z', PINK, 1.8, { t: 3, gloss: 0.4 })),
  binYes: () => all(at(-4, 2, 0.86, bin), e(36, 35, 10, 10, MINT, 2, 0, { t: 3 }), ln('M31 35 L35 39.5 L41.5 30.5', 4, W)),
  saveDisk: () => all(p('M6 8 Q6 5 9 5 L35 4.6 L43.4 13 L43 41 Q43 44 40 44 L9 44.4 Q6 44 6 41Z', K.teal, 2.8), p('M14 5 L33.6 5 L33 17.4 L14.6 17Z', '#BFC8CC', 1.6, { t: 1.6, gloss: 0.5 }), p('M26 7.4 L29.6 7.4 L29.4 14.4 L26 14.4Z', INK, 0.6, { cut: 1, t: 0.8 }), p('M11.6 26.4 Q24 24.8 37 26.4 L36.8 44 L12 44Z', PAPER, 1.8, { t: 1.6 }), note(21.6, 39.6, INK, 0.68)),
  bandOut: () => all(phone, fat('M19 25 L33 25', MINT, 4), p('M31.4 14.4 L46 25 L31.4 35.6Z', MINT, 2.8)),
  bandIn: () => all(phone, fat('M44 25 L36 25', SKY, 4), p('M37 14.4 L22 25 L37 35.6Z', SKY, 2.8)),
  soundOut: () => all(ln('M14.6 35.4 L14.6 12 L32.2 7 L32.2 30', 4.2, INK), ln('M14.6 17 L32.2 12', 4.2, INK), e(9.4, 36.6, 6.6, 5.2, POO, 1.6, -18), e(27, 31.6, 6.6, 5.2, POO, 1.6, -18), ln('M6 33.6 Q9.6 34 12.6 31.4', 3, POOL), at(17.5, 16, 0.66, send)),
  soundLoop: () => all(fat('M6.6 27 Q4.6 6.6 24 6.6 L33 6.6', MINT, 2.8), p('M32 0.8 L43.4 7 L32 13.4Z', MINT, 2.4), fat('M41.4 21 Q43.4 41.4 24 41.4 L15 41.4', MINT, 2.8), p('M16 34.6 L4.6 41 L16 47.2Z', MINT, 2.4), note(20.4, 33)),
  soundBar: () => all(p('M5 6 Q24 3.6 43 6 L43.4 42 Q24 44.4 4.6 42Z', YEL, 3), note(19.6, 34, INK, 1.1)),
  filmOut: () => all(at(-1.5, -1, 0.86, clapper), at(15.5, 15, 0.7, send)),
  sendOut: () => all(fat('M7 24 L27 24', W, 7), p('M25 9 L44 24 L25 39Z', W, 4, { t: 3.4 })),
  loopRing: () => all(fat('M37 14.6 Q31 7 22 8.2 Q8.6 11 8.6 24.6 Q10 39.6 24.4 40 Q38 39.4 39.6 27', PINK, 4.2), p('M44.4 6 L42.6 22 L29.4 14.6Z', PINK, 2.8)),
  clearLinks: () => all(at(-1, 6, 0.96, links(LIL, LIL)), fat('M12 9 L36 40 M36 8 L12 40', PINK, 4)),
  newTune: () => all(disc, plusBadge(35.6, 35.6)),
  // the pictures songs wear: a toilet, a crown, the ice cream, a drop into water, a fish, a puff, pellets in a tin, a splat
  tune0: flush,
  tune1: () => all(p('M7 38 L4 14 L15 24 L23 7 L32 24 L44 13 L41 38 Q24 42 7 38Z', YEL, 2.8, { t: 3.4, gloss: 0.4 }), e(4.6, 13, 2.8, 2.8, PINK, 1), e(23, 6.6, 3, 3, SKY, 1), e(43.4, 12.6, 2.8, 2.8, MINT, 1), e(24, 31, 3, 3.6, PINK, 1, 0, { gloss: 0.8 })),
  tune2: () => all(p('M14 24 L25 45 L35 24Z', K.caramel, 2.6), ln('M18 26 L28 38 M31 26 L22 38', 1.6), at(24.6, 27, 1.32, turd('#8A5030', '#A86C40'))),
  tune3: () => all(p('M4 34 Q14 30 24 34 Q34 38 44 33 L43 44 Q24 47 5 44Z', K.teal, 2, { gloss: 0.6 }), ln('M12 31 Q24 25 36 31', 3, '#BFE6EA'), p('M24 3 Q33 14 32 20 Q31 26 24 26 Q17 26 16 20 Q15 14 24 3Z', SKY, 2, { t: 4, r: 3.4, gloss: 0.9 }), ln('M9 24 l-3 -4 M39 24 l3 -4', 2.8, SKY)),
  tune4: () => all(p('M32 25 L45 13 L43 36Z', TAN, 2.6), p('M4 25 Q13 9 29 15 Q37 20 37 25 Q36 31 28 35 Q13 40 4 25Z', MINT, 2.8, { t: 4, r: 3.2 }), ln('M20 14 Q25 24 19 36', 1.7), e(12.4, 22, 3.6, 3.8, W, 0.6), dot(13, 22.4, 1.8)),
  tune5: () => all(at(26, 22, 1.6, puff()), ln('M4 40 q5 -1 8 -6 M12 44 q5 -1 8 -6', 3, '#A9CDA6')),
  tune6: () => all(...[[17, 14], [27, 11], [34, 16], [22, 18]].map(([x, y]) => e(x, y, 4.4, 3.8, POO, 1, 20)), p('M10 21 L38 21 L36 44 Q24 46 12 44Z', '#B8C3C8', 2.4, { gloss: 0.7, t: 3.4 }), ring(24, 21, 14, 2.6, STEEL, 3), p('M10.6 28 Q24 31 37.6 28 L36.8 37 Q24 40 11.4 37Z', PINK, 0.6, { t: 1.4 })),
  tune7: () => all(splat(), dot(19, 24, 2.4, W), dot(29, 23.6, 2.2, W), dot(19.6, 24.4, 1.2), dot(28.6, 24, 1.1)),
  // song emblems: mushroom, a roll of paper, moon, leaf, star, a whoopee cushion, a plunger, a turd
  emblem0: () => all(p('M19 26 Q17 36 18 43 Q24 45 30 43 Q31 36 29 26Z', PAPER, 2.8), p('M5 27 Q7 6 24 6 Q41 6 43 27 Q24 31 5 27Z', PINK, 2.8, { t: 4.4, r: 3.4 }), e(16, 17, 3.6, 3.2, W, 0.6), e(30, 14, 4.2, 3.6, W, 0.6), e(35, 23, 2.2, 1.8, W, 0.6)),
  emblem1: () => roll(),
  emblem2: () => all(p('M31 4 Q11 7 11 25 Q11 43 33 44 Q21 37 21 24 Q21 11 31 4Z', YEL, 2.8, { t: 3.6 }), p(starPath(36, 15, 5, 2.4), W, 1.6, { t: 2 }), p(starPath(40, 30, 3.8, 1.9), W, 1.4, { t: 2 })),
  emblem3: () => all(p('M7 41 Q5 12 41 7 Q43 38 7 41Z', K.leaf, 2.8, { t: 3.4 }), ln('M7 41 L35 13 M17 31 L17 21 M17 31 L27 32 M25 23 L25 15 M25 23 L33 24', 1.7)),
  emblem4: () => p(starPath(24, 25, 20, 9.6, -86), YEL, 3.6, { t: 4.4, r: 3.4 }),
  emblem5: whoopee,
  emblem6: plunger,
  emblem7: () => all(at(24, 43, 2, turd()), dot(19.6, 27.4, 2.6, W), dot(28.4, 27.2, 2.4, W), dot(20.2, 27.8, 1.3), dot(28, 27.6, 1.2)),
};
export const ICONS = Object.keys(IC);

// ---------- drawings other modules make by themselves (js/tools/glyphs.js, the bursts) ----------
// They are plain SVG strings outside this module. Clay versions of them are handed to the style sheets as
// custom properties on :root (--ci-tweak, --ci-shape3 ...), and the style sheets show those instead.
const heart = 'M24 44 Q3 28 4 15 Q5 5 14 5 Q21 5 24 12 Q27 5 34 5 Q43 5 44 15 Q45 28 24 44Z';
const spiky = (n, r1, r2) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI, r = i % 2 ? r1 : r2; d += `${i ? 'L' : 'M'}${f1(24 + Math.cos(a) * r)} ${f1(24 + Math.sin(a) * r)}`; } return d + 'Z'; };
const SHAPES = [['M24 4 Q41 3 44 23 Q45 43 24 44 Q4 44 4 24 Q4 5 24 4Z', YEL], ['M9 7 Q24 4 40 8 Q44 24 40 41 Q24 44 7 40 Q4 24 9 7Z', PINK], ['M24 4 Q28 4 45 38 Q45 43 24 43 Q3 43 3 38 Q20 4 24 4Z', MINT], [starPath(24, 25.5, 22, 12.4), SKY],
  ['M24 2 Q27 2 45 23 Q46 26 25 46 Q22 46 3 25 Q2 22 24 2Z', TAN], ['M24 3 Q42 24 40 32 Q38 45 24 45 Q10 45 8 32 Q6 24 24 3Z', LIL], [heart, PUR], ['M13 39 Q3 39 4 30 Q4 23 11 22 Q11 10 23 9 Q33 8 36 18 Q45 18 45 28 Q45 39 35 39Z', PAPER]];
const VARS = {
  tweak: () => all(ln('M9 13h30M9 24h30M9 35h30', 4.6, K.wal), e(18, 13, 5.6, 5.6, YEL, 1), e(31, 24, 5.6, 5.6, PINK, 1), e(15, 35, 5.6, 5.6, MINT, 1)),
  lockAll: () => all(at(0.4, 1, 0.52, all(shut, lockBody(PINK))), at(23, 0, 0.52, all(shut, lockBody(MINT))), at(9.4, 14.6, 0.68, all(shut, lockBody(YEL)))),
  loopOne: () => all(fat('M9 27 Q7 10 24 9 L33 9', PINK, 3.4), p('M31 1 L43 9.5 L31 18Z', PINK, 2.6), fat('M39 21 Q41 38 24 39 L15 39', PINK, 3.4), p('M17 30 L5 38.5 L17 47Z', PINK, 2.6)),
  home: () => all(p('M22 44 L22 31 Q22 27 26 27 L40 27 Q44 27 44 31 L44 44Z', PAPER, 2.4), p('M18 30 L33 16 L48 30Z', PINK, 2.4), p('M30 44 L30 36 Q33 33 36 36 L36 44Z', K.wal, 1.4), ln('M24 12 Q8 4 5 18 Q3 30 13 35', 4.4, K.tealD), p('M10 40 L21 35 L11 27Z', K.tealD, 2)),
  cool: () => all(...[0, 60, 120].map((d) => turn(d, 24, 24, all(ln('M24 5 L24 43', 5.4, W), ln('M17.6 8.4 L24 14.4 L30.4 8.4 M17.6 39.6 L24 33.6 L30.4 39.6', 4, W)))), e(24, 24, 4.6, 4.6, SKY, 1)),      // a snowflake: the switch that keeps a phone cool
  burst: () => p(spiky(14, 17.6, 22.4), PINK, 2, { t: 3, r: 2.4 }),
  burstY: () => p(spiky(14, 17.6, 22.4), YEL, 2, { t: 3, r: 2.4 }),
  link: () => ring(24, 24, 17, 8, YEL, 7, -7),
  ...Object.fromEntries(SHAPES.map(([d, c], i) => [`shape${i}`, () => p(d, c, 2.6, { t: 4, r: 3.4 })])),
};

// ---------- the pictures ----------
const PAD = 4, BOX = 48 + PAD * 2;      // the picture is a little bigger than 48: soft shadows, corners that stick out
const url = new Map(), flat = new Map(), queue = [];
// The pictures parts and songs wear, and the plain signs, lie on tiles of every colour there is: they get a
// rim of paper-white clay under them, so that a pink one can still be seen on pink.
const RIM = /^(tune|emblem)\d|^(plus|minus|check|cross)$/;
const piecesOf = (name) => {
  const q = (IC[name] ?? VARS[name] ?? (() => e(24, 24, 15, 15, LIL, 3)))();
  if (!RIM.test(name)) return q;
  const k = (m) => (m ? Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) : 1);
  return [{ parts: q.filter((x) => !x.cut).map((x) => ({ d: x.d, m: x.m, w: x.w ? x.w + 5.4 / k(x.m) : 0, grow: x.w ? 0 : (x.grow || 0) + 5.4 / k(x.m) })), c: W, t: 1.5, r: 1.3, lump: 0.2 }, ...q];
};

/** The same pieces as a flat drawing (what an icon looks like before its clay is pressed). */
function flatURL(name) {
  if (!flat.has(name)) {
    const s = piecesOf(name).flatMap((q) => (q.parts ? q.parts.map((x) => ({ ...q, ...x })) : q)).map((q) => `<path d="${q.d}"${q.m ? ` transform="matrix(${q.m.map((n) => +n.toFixed(3)).join(' ')})"` : ''} fill="${q.w ? 'none' : q.c}" stroke="${q.c}" stroke-width="${f1(q.w || q.grow || 0)}"${q.o ? ` opacity="${q.o}"` : ''}/>`).join('');
    flat.set(name, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-PAD} ${-PAD} ${BOX} ${BOX}" width="${BOX}" height="${BOX}"><g stroke-linecap="round" stroke-linejoin="round">${s}</g></svg>`));
  }
  return flat.get(name);
}
const PX = () => ((globalThis.devicePixelRatio || 1) > 1.6 ? 3.6 : 2.6);
/** One icon, pressed now: a <canvas>, or null without WebGL2 (dev/chrome.html uses it too). */
export const pressIcon = (name, px = PX()) => press({ x: -PAD, y: -PAD, w: BOX, h: BOX, px, pieces: piecesOf(name), clear: true, print: 0.8, deep: 0.62 });

const root = globalThis.document?.documentElement.style;

// ---------- the clay the buttons are made of ----------
// Light and shade without a colour of their own (white and plum, see-through), laid by the style sheets
// over whatever colour a thing has: --m-skin the surface of a slab (a tile that repeats), --m-dome a round
// lump, --m-pad a squarish one, --m-dent a round hollow pressed by a thumb, --m-slot a squarish hollow.
const FULL = 'M-20 -20H68V68H-20Z', BODY = [{ d: FULL, c: '#B4B4B4', w: 0, t: 3, r: 1 }];
const MATTER = {
  dome: [...BODY, { d: el(24, 24, 24, 24), c: '#B4B4B4', w: 0, t: 7, r: 8.4, lump: 0.3 }],
  pad: [...BODY, { d: 'M15 0H33Q48 0 48 15V33Q48 48 33 48H15Q0 48 0 33V15Q0 0 15 0Z', c: '#B4B4B4', w: 0, t: 6.4, r: 7, lump: 0.3 }],
  dent: [...BODY, { d: el(24, 24, 22.6, 22.6), c: '#B4B4B4', w: 0, t: 5, r: 6, cut: 1 }],
  slot: [...BODY, { d: 'M12 1.4H36Q46.6 1.4 46.6 12V36Q46.6 46.6 36 46.6H12Q1.4 46.6 1.4 36V12Q1.4 1.4 12 1.4Z', c: '#B4B4B4', w: 0, t: 4, r: 4.6, cut: 1 }],
  skin: null,
};
export function pressMatter(kind) {
  const skin = kind === 'skin', S = skin ? 76 : 48, cv = skin
    ? press({ x: 0, y: 0, w: S, h: S, px: 5, pieces: [{ d: 'M-20 -20H120V120H-20Z', c: '#B4B4B4', w: 0, t: 5, r: 1, lump: 0.55 }], print: 1.1, deep: 1.15 })
    : press({ x: 0, y: 0, w: S, h: S, px: 4, pieces: MATTER[kind], print: 0.6, deep: 0.9 });
  if (!cv) return null;
  const x = cv.getContext('2d'), N = cv.width, im = x.getImageData(0, 0, N, N), d = im.data;
  let mid = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { const j = i / 4, a = Math.abs((j % N) - N / 2), b = Math.abs(((j / N) | 0) - N / 2); if (skin || (a < N * 0.15 && b < N * 0.15)) { mid += d[i + 1]; n++; } }
  mid /= n;
  const v = new Float32Array(N * N);
  for (let i = 0; i < v.length; i++) v[i] = d[i * 4 + 1] / mid - 1;
  let out = v, M = N;
  if (skin) {      // make it repeat: the last stretch fades into what comes before the first
    const lap = Math.round(N * 0.16); M = N - lap; out = new Float32Array(M * M);
    const g = (a, b) => v[b * N + a], sm = (t) => t * t * (3 - 2 * t), row = (a, b) => { if (a >= lap) return g(a, b); const t = sm(a / lap); return g(a, b) * t + g(a + M, b) * (1 - t); };
    for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { const t = b < lap ? sm(b / lap) : 1; out[b * M + a] = t === 1 ? row(a, b) : row(a, b) * t + row(a, b + M) * (1 - t); }
  }
  const o = new ImageData(M, M);
  for (let i = 0; i < out.length; i++) { const q = out[i], lit = q > 0; o.data[i * 4] = lit ? 255 : 58; o.data[i * 4 + 1] = lit ? 250 : 18; o.data[i * 4 + 2] = lit ? 235 : 48; o.data[i * 4 + 3] = Math.min(235, Math.abs(q) * (lit ? 330 : 300) * (skin ? (lit ? 0.85 : 0.62) : 1)); }
  cv.width = cv.height = M; x.putImageData(o, 0, 0);
  return cv;
}

let going = false, idle = 0;
async function work() {
  if (going) return;
  going = true;
  clearTimeout(idle);
  while (queue.length) {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < 9) {
      const name = queue.shift(), matter = name.startsWith('m-'), cv = matter ? pressMatter(name.slice(2)) : pressIcon(name);
      if (!cv) { queue.length = 0; going = false; return; }                              // no clay on this device
      cv.toBlob((b) => {
        cv.width = cv.height = 0;
        if (!b) return;
        const u = URL.createObjectURL(b);
        if (matter) { root.setProperty(`--${name}`, `url(${u})`); return; }
        const show = () => { url.set(name, u); if (VARS[name]) root.setProperty(`--ci-${name}`, `url(${u})`); for (const im of document.querySelectorAll(`image[data-ci="${name}"]`)) im.setAttribute('href', u); };
        const probe = new Image(); probe.src = u; (probe.decode ? probe.decode() : Promise.resolve()).then(show, show);      // decoded first, so nothing blinks
      }, 'image/png');
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  going = false;
  idle = setTimeout(() => { if (!queue.length) closePress(); }, 5000);
}
const asked = new Set();
function want(name) {
  if (asked.has(name) || typeof document === 'undefined') return;
  asked.add(name); queue.push(name);
  if (!going) setTimeout(work, 0);
}
if (root) for (const k of Object.keys(VARS)) root.setProperty(`--ci-${k}`, `url("${flatURL(k)}")`);
['m-skin', 'm-dome', 'm-pad', 'm-dent', 'm-slot', 'play', 'stop', 'movie', 'movieExit', 'lock', 'unlock', 'myAnimals', 'burst', 'bug'].forEach(want);
if (root) (globalThis.requestIdleCallback ?? ((f) => setTimeout(f, 900)))(() => Object.keys(VARS).forEach(want));

export function iconSVG(name) {
  const known = url.get(name);
  if (!known) want(name);
  return `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><image data-ci="${name}" x="${-PAD}" y="${-PAD}" width="${BOX}" height="${BOX}" href="${known ?? flatURL(name)}"/></svg>`;
}
