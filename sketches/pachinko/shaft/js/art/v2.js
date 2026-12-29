// Angry Poop 2: the new pieces (CONTRACT.md 14.6): tall blocks and wheels, rails and hooks, machine parts, and the things people drop down the loo.
// Origin: the middle of the physical shape in the catalog; y is up in here. Every picture stays inside its shape, but for what is named in SLACK.
import { C, EN, en } from './clay.js';
import { SHAPES, GADGETS } from '../core/catalog.js';
import { BLOCK, swirl, screw } from './blocks.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2;
const WD = { mat: 8 }, CB = { mat: 9 }, IR = { mat: 10 }, GL = { mat: 7 }, WX = { mat: 14 };
const BLUE = [38, 108, 136], I1 = [82, 90, 102], I2 = [54, 60, 72], I3 = [120, 130, 142], WA = [176, 112, 62], WB = [198, 136, 82], WX2 = [120, 72, 42];
const H = { mat: 3, k: 0.5 };                                // a painted highlight, as on the other glass

/* ------------------------------------------------------------------ blocks, standing up */
const PIPS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1.3], [1, 1.3], [-1, 0], [1, 0], [-1, -1.3], [1, -1.3]] };
const pips = (k, n, y, col, o) => { for (const [a, b] of PIPS[n]) k.ball([a * 4.7, y + b * 12, 15], [3.3, 3.3, 2.2], col, o); };
const nail = (k, x, y, z = 14.6) => k.ball([x, y, z], [2.3, 2.3, 1.4], C.iron, EN);
const riv = (k, x, y, z = 14) => k.ball([x, y, z], [3.2, 3.2, 2.6], I3, IR);

const NEWB = {
  'soap.domino'(k) { k.plate([0, 0, 0], [11, 55, 15], 6, 8, C.soap, WX); k.rod([-6, 0, 15.6], [6, 0, 15.6], 1.2, 1.2, C.rose, { cut: 1, k: 1, mat: 14 }); const o = { mat: 14, k: 0.4 }; pips(k, 3, 24, C.plum, o); pips(k, 2, -26, C.plum, o);
    for (const [x, y, r] of [[-6, 48, 3.4], [-1, 50.4, 2.6], [-8, 42, 2]]) k.ball([x, y, 12.6], r, C.foam, en({ k: 0.8 })); },
  'card.domino'(k) { k.plate([0, 0, 0], [11, 55, 15], 3, 4, C.card, CB); for (const q of [-1, 1]) k.rod([q * 9.9, -52, 13], [q * 9.9, 52, 13], 0.8, 0.8, C.cardD, { cut: 1, k: 1 }); k.plate([0, 0, 14.6], [10.8, 3.6, 1.6], 0.8, 0.8, [226, 200, 152], en({ k: 0.4 })); pips(k, 5, 28, C.plum, { k: 0.4 }); pips(k, 4, -28, C.plum, { k: 0.4 }); },
  'wood.domino'(k) { k.plate([0, 0, 0], [11, 55, 15], 4, 6, WB, WD); k.rod([-8, 0, 15.4], [8, 0, 15.4], 1.3, 1.3, WX2, { cut: 1, k: 0.8 }); const o = { cut: 1, k: 0.5, mat: 3 }; pips(k, 4, 28, C.cocoa, o); pips(k, 3, -28, C.cocoa, o); },
  'tile.domino'(k) { k.plate([0, 0, 0], [11, 55, 15], 5, 7, C.white, EN); k.rod([-7, 0, 14.4], [7, 0, 14.4], 1.2, 1.2, C.gold, H); pips(k, 6, 27, BLUE, H); pips(k, 5, -27, BLUE, H); },

  'wood.pillar'(k) { k.plate([0, 0, -1], [11.8, 72, 13], 3, 6, WA, WD); for (const x of [-4.6, 4.6]) k.rod([x, -50, 12.8], [x, 50, 12.8], 1.4, 1.4, WX2, { cut: 1, k: 1.4, mat: 8 });
    for (const q of [-1, 1]) { k.plate([0, q * 66, 1], [14, 9, 15], 3, 4, WB, WD); nail(k, -8, q * 66, 16); nail(k, 8, q * 66, 16); } },
  'glass.pillar'(k) { k.plate([0, 0, 0], [12.4, 74, 14], 5, 8, C.glass, GL); for (const q of [-1, 1]) k.plate([0, q * 69, 0], [14, 6, 15], 4, 5, C.glass, { mat: 7, k: 1 });
    k.rod([-7, -8, 14], [-7, 52, 14], 1.5, 1.8, C.snow, H).rod([-7, -20, 14], [-7, -15, 14], 1.4, 1.4, C.snow, H).rod([7, -56, 13.6], [7, -36, 13.6], 1, 0.8, C.snow, H); },
  'tile.pillar'(k) { k.plate([0, 0, 0], [12, 72, 14], 4, 8, C.white, EN); for (const x of [-6.4, 0, 6.4]) k.rod([x, -48, 15], [x, 48, 15], 1.7, 1.7, C.oat, { cut: 1, k: 1.6, mat: 3 });
    for (const q of [-1, 1]) { k.plate([0, q * 68.6, 1], [14, 6.4, 16], 3.4, 4, C.white, EN).plate([0, q * 58, 1], [13, 3, 15], 2.6, 3, BLUE, EN); k.ball([0, q * 68.6, 17], [2.4, 2.4, 1.6], C.gold, EN); for (const x of [-7, 7]) k.ball([x, q * 68.6, 16.6], [3.2, 1.7, 1.4], BLUE, H); } },
  'iron.pillar'(k) { k.plate([0, 0, 0], [14, 75, 15], 3, 4, I1, IR); for (let i = -2; i <= 2; i++) k.plate([0, i * 25.4, 17], [7, 9.6, 7], 2, 2, I2, { mat: 10, cut: 1, k: 1.6 }); for (let i = -2; i <= 2; i++) k.rod([-7, i * 25.4 - 9 * (i & 1 ? -1 : 1), 9.6], [7, i * 25.4 + 9 * (i & 1 ? -1 : 1), 9.6], 2, 2, I1, { mat: 10, k: 1 });
    for (const q of [-1, 1]) for (const x of [-8, 8]) riv(k, x, q * 69); for (const y of [-38, -12.7, 12.7, 38]) riv(k, 0, y, 14.4); },

  'wood.beam'(k) { BLOCK.wood(k, 'beam'); for (const x of [-92, 0, 92]) { k.plate([x, 0, 2], [6.4, 12, 14.6], 1.6, 2.4, C.iron, { mat: 10 }); for (const y of [-6, 6]) k.ball([x, y, 17], [1.9, 1.9, 1.3], C.chrome, EN); } },
  'glass.beam'(k) { BLOCK.glass(k, 'beam'); for (const q of [-1, 1]) k.plate([q * 152, 0, 0], [8, 12, 15.4], 4, 5, C.glass, { mat: 7, k: 1.4 }); },
  'iron.beam'(k) { const X = 160; k.plate([0, 0, 0], [X, 12, 15], 3, 4, I1, IR).plate([0, 0, 17], [X - 13, 5.6, 7], 1.6, 2, I2, { mat: 10, cut: 1, k: 1.6 }); const n = 12, d = (2 * X - 26) / n; for (let i = 0; i < n; i++) { const x = -X + 13 + i * d, q = i & 1 ? 1 : -1; k.rod([x, -5.4 * q, 9], [x + d, 5.4 * q, 9], 1.9, 1.9, I1, { mat: 10, k: 1 }); } for (const q of [-1, 1]) for (const y of [-6, 6]) riv(k, q * (X - 6.4), y); },

  'wood.wheel'(k) { k.disc([0, 0, 0], 44, 12, 4, WB, WD).disc([0, 0, 0], 32.6, 30, 1, WX2, { cut: 1, k: 1, mat: 8 }); for (let i = 0; i < 3; i++) k.plate([0, 0, 0], [35, 4.6, 8], 1.4, 3, WA, { mat: 8, rot: [0, 0, i * 60 + 15], k: 0.6 }); k.disc([0, 0, 2], 12.4, 13, 4, WB, { mat: 8, k: 0.8 }).disc([0, 0, 12], 5.4, 6, 2, C.iron, IR);
    for (let i = 0; i < 6; i++) { const a = (i * 60 + 15) * D; nail(k, K(a) * 38.4, S(a) * 38.4, 12); } },
  'tile.wheel'(k) { k.disc([0, 0, 0], 44, 14, 6, C.white, EN).ring([0, 0, 14], 37.4, 1.3, BLUE, H).disc([0, 0, 16], 33, 5, 2, C.white, { cut: 1, k: 2, mat: 3 }); for (let i = 0; i < 6; i++) { const a = i * 60 * D + 0.2; k.ball([K(a) * 20, S(a) * 20, 11], [11, 4.6, 2.2], BLUE, en({ k: 0.6, rot: [0, 0, i * 60 + 0.2 / D] })); const b = a + 30 * D; k.ball([K(b) * 26, S(b) * 26, 11], [2.6, 2.6, 1.6], BLUE, H); }
    k.disc([0, 0, 11], 8.6, 6, 3, C.gold, EN).ball([0, 0, 17], [3, 3, 1.6], C.white, EN); },
  'iron.wheel'(k) { k.disc([0, 0, 0], 44, 14, 3, I1, IR).disc([0, 0, 16], 33.6, 7, 2, I2, { mat: 10, cut: 1, k: 1.6 }); for (let i = 0; i < 5; i++) { const a = i * 72 * D + 0.3; k.disc([K(a) * 22, S(a) * 22, 0], 7.6, 40, 1, I2, { mat: 10, cut: 1, k: 1 }); } k.disc([0, 0, 6], 12, 9, 3, I1, IR).disc([0, 0, 14], 5, 4, 1.4, I3, IR); for (let i = 0; i < 10; i++) { const a = i * 36 * D; riv(k, K(a) * 38.6, S(a) * 38.6, 13.4); } },
  'rubber.wheel'(k) { k.disc([0, 0, 0], 44, 15, 8, C.pink, EN); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; k.rod([K(a) * 38.6, S(a) * 38.6, 17], [K(a + 0.09) * 46, S(a + 0.09) * 46, 9], 2, 2.4, C.pink, { cut: 1, k: 2, mat: 3 }); } k.ring([0, 0, 13], 30.6, 3.2, C.white, en({ sq: 1.4, k: 0.6 })).disc([0, 0, 16], 26, 8, 2, C.plum, { cut: 1, k: 1.4, mat: 3 }); for (let i = 0; i < 5; i++) { const a = i * 72 * D + 0.3; k.rod([0, 0, 9], [K(a) * 26, S(a) * 26, 9], 4.4, 3.6, C.white, en({ k: 2 })); } k.disc([0, 0, 11], 9.6, 5, 3, C.gold, EN); },

  'soap.peg'(k) { k.plate([0, 0, 0], [10, 22, 14], 6, 7, C.soap, WX).plate([0, 0, 15.4], [4.6, 13.4, 4], 4, 1.6, C.soapL, { cut: 1, k: 1.6, mat: 14 }); for (const [x, y, r] of [[-5, 16, 3.2], [0, 18, 2.4], [-7, 10.6, 2]]) k.ball([x, y, 12], r, C.foam, en({ k: 0.8 })); },
  'wood.peg'(k) { k.plate([0, 0, 0], [8.8, 21, 13], 3, 6, WB, WD); for (const q of [-1, 1]) k.plate([0, q * 17.4, 0], [10, 4.6, 14.4], 2.6, 3, WA, WD); k.plate([0, 0, 1], [9.4, 4.6, 14], 2, 3, C.pink, en({ k: 0.4 })); },
};

/* ------------------------------------------------------------------ things that never move: plum, a glazed top, gold screws */
const rail = (w) => (k) => {
  k.plate([0, -2.4, 0], [w / 2 - 3, 4.6, 12], 3, 3, C.plum, {}).rod([-w / 2 + 4.4, 2.4, 6], [w / 2 - 4.4, 2.4, 6], 4.5, 4.5, C.mint, en({ k: 0.6 })).rod([-w / 2 + 14, 4.2, 10], [w / 2 - 14, 4.2, 10], 0.9, 0.9, C.snow, H);
  const n = Math.round(w / 80); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (w - 22); k.ball([x, -3.6, 11.6], [2.7, 2.7, 1.8], C.gold, EN); } for (const q of [-1, 1]) k.plate([q * (w / 2 - 3), 0, 4], [3, 7, 11], 2.6, 3, C.white, EN);
};
const hook = (k) => { k.plate([0, 0, 0], [13, 13, 8], 5, 4, C.plum, EN); for (const [x, y] of [[-8.6, 8.6], [8.6, 8.6], [-8.6, -8.6], [8.6, -8.6]]) k.ball([x, y, 8], [2, 2, 1.4], C.white, EN); k.ring([0, -1, 12], 6, 2.3, C.gold, EN).ball([0, 6, 10], [3.6, 3, 4], C.gold, en({ k: 1.4 })); };

/* ------------------------------------------------------------------ machine parts */
/** the slope of a funnel's wall, inner face from the gap at the bottom to the rim. Shared with the test page. */
export const funnelWall = () => { const { w, h, gap, wall } = GADGETS.funnel; let top = w / 2 - wall, a = 0; for (let i = 0; i < 6; i++) { a = Math.atan2(top - gap / 2, h); top = w / 2 - wall / K(a); } return { a, top, bottom: gap / 2, wall, h }; };
const PART = {
  funnel(k) { // cut open so that what rolls down inside is seen: a dark far side, two thick walls, a white rim, a pink spout
    const { a, top, bottom, wall, h } = funnelWall(), deg = a / D, mx = (top + bottom) / 2 + wall / 2 / K(a), l = h / 2 / K(a);
    k.plate([0, 0, -14], [w2(top), h / 2 - 2, 4], 2, 2, C.tealD, EN); for (const s of [-1, 1]) k.box([s * (mx + 60 / K(a)), 0, -14], [60, h, 20], 1, C.tealD, { cut: 1, mat: 3, rot: [0, 0, -s * deg] });
    for (const y of [34, 6, -22]) { const x = bottom + (y + h / 2) / h * (top - bottom); k.coil([-x, y, -10], [0, y - 9, -10], [x, y, -10], 1, 1, C.teal, en({ k: 1 })); }
    for (const s of [-1, 1]) { k.plate([s * mx, 0, 0], [wall / 2, l - 2.6, 16], 3, 5, C.teal, en({ rot: [0, 0, -s * deg] })); const P = (t) => [s * (mx + S(a) * t), K(a) * t, 0]; k.plate(P(l - 7), [wall / 2 + 0.6, 5, 19], 3.4, 4, C.white, en({ rot: [0, 0, -s * deg] })).plate(P(7 - l), [wall / 2 + 0.6, 5, 18], 3.4, 4, C.pink, en({ rot: [0, 0, -s * deg] })); for (const t of [-28, 0, 28]) k.ball([P(t)[0], P(t)[1], 16], [2.6, 2.6, 1.8], C.gold, EN); } },
  button(k) { k.plate([0, -5.6, 0], [45, 3.4, 20], 2.4, 3, C.plum, EN); for (const s of [-1, 1]) k.plate([s * 39.4, -3, 2], [5.6, 6, 20], 2.6, 3, C.white, EN).ball([s * 39.4, -3.4, 22], [2.2, 2.2, 1.4], C.gold, EN); k.box([0, 0, 0], [32, 9, 19], 7, C.red, EN).box([0, -29, 0], [60, 20, 40], 1, C.red, { cut: 1, mat: 3 }).plate([0, -5.6, 0], [45, 3.4, 21], 2.4, 3, C.plum, EN).coil([-26, 4, 16], [-18, 5.6, 17.6], [2, 5.6, 17.6], 1.2, 1.5, C.snow, H); },
  spring(k) { k.plate([0, -16.4, 0], [45, 3.6, 20], 2.8, 3, C.plum, EN); for (const s of [-1, 1]) k.ball([s * 38, -16.6, 19.6], [2.3, 2.3, 1.6], C.gold, EN);
    const n = 2, y0 = -11, dy = 19 / n; for (let i = 0; i < n; i++) { const y = y0 + i * dy; k.coil([24, y + dy / 2, -6], [0, y + dy * 0.7, -10], [-24, y + dy, -6], 2.4, 2.4, I3, en({ k: 0.6 })); } for (let i = 0; i <= n; i++) { const y = y0 + i * dy; k.coil([-24, y, 6], [0, y - 0.6, 16], [24, y + (i === n ? 0 : dy * 0.55), 6], 2.9, 2.9, C.gold, en({ k: 0.6 })).ball([-24, y, 0], [2.9, 2.9, 7], C.gold, en({ k: 0.6 })).ball([24, y + (i === n ? 0 : dy * 0.55), 0], [2.9, 2.9, 7], C.gold, en({ k: 0.6 })); } },
  'spring.pad'(k) { k.rod([0, -8, -2], [0, 12, -2], 5, 5, C.chrome, EN).plate([0, 15.4, 0], [45, 4.6, 21], 3.6, 4, C.pink, EN).plate([0, 10.6, 0], [30, 2, 18], 1.4, 1.4, C.plum, EN); for (const s of [-1, 1]) k.plate([s * 40, 15.4, 1], [4, 4.6, 21.4], 3, 3.6, C.white, EN); for (const x of [-16, 0, 16]) k.rod([x - 3.4, 13.4, 20.6], [x, 17, 20.6], 1.2, 1.2, C.white, H).rod([x, 17, 20.6], [x + 3.4, 13.4, 20.6], 1.2, 1.2, C.white, H); },
  belt(k) { // a loop of black rubber with ribs, a teal side with arrows (it runs to the right); its wheels turn at x = -167 and 167
    const X = 180, INK = [58, 44, 56]; k.plate([0, 0, 0], [X, 12.2, 18], 12, 4, INK, { mat: 3 }); for (let i = -10; i <= 10; i++) for (const q of [-1, 1]) k.plate([i * 16, q * 11.4, 0], [3.4, 1.6, 18], 1, 1, INK, en({ k: 0.8 }));
    k.plate([0, 0, 18], [X - 4.4, 7.8, 5], 7.6, 1, C.void, { cut: 1, k: 0.8, mat: 3 }).plate([0, 0, 12], [X - 30, 6.6, 5], 3, 2, C.teal, EN); for (let i = -3; i <= 3; i++) k.rod([i * 40 - 2.6, 3.8, 17], [i * 40 + 1.6, 0, 17], 1.4, 1.4, C.white, H).rod([i * 40 + 1.6, 0, 17], [i * 40 - 2.6, -3.8, 17], 1.4, 1.4, C.white, H); for (const x of [-140, -100, -60, -20, 20, 60, 100, 140]) k.ball([x, 0, 17], [1.8, 1.8, 1.2], C.gold, EN); },
  'belt.wheel'(k) { k.disc([0, 0, 10], 9.4, 9, 2, C.white, EN).disc([0, 0, 19], 6.8, 2, 0.6, C.plum, { cut: 1, k: 0.6, mat: 3 }); for (let i = 0; i < 2; i++) k.plate([0, 0, 15], [7.4, 1.7, 3.6], 0.8, 1, C.gold, en({ rot: [0, 0, i * 90 + 20], k: 0.6 })); k.ball([0, 0, 18], [2.8, 2.8, 2.4], C.pink, EN); },
  trapdoor(k) { // hinged at its left end: a gold barrel there, a latch at the other
    k.plate([4, 0, 0], [96, 8.4, 17], 3.4, 5, C.teal, WD); for (const x of [-46, 4, 54]) k.rod([x, -9, 17.6], [x, 9, 17.6], 1.1, 1.1, C.tealD, { cut: 1, k: 1 }); for (const x of [-72, 72]) k.plate([x, 0, 2], [9, 9.4, 17.4], 2.4, 3, C.plum, EN).ball([x - 4, 0, 19.6], [1.9, 1.9, 1.3], C.gold, EN).ball([x + 4, 0, 19.6], [1.9, 1.9, 1.3], C.gold, EN);
    k.ball([-92, 0, 4], [8.6, 9.8, 18], C.gold, EN).rod([-95, -3, 21.6], [-89, 3, 21.6], 1.3, 1.3, C.ink, { cut: 1, k: 0.6, mat: 3 }).plate([95, 0, 4], [5, 6.4, 18], 2.4, 3, C.white, EN).ring([28, -0.6, 17.6], 5, 1.5, C.gold, EN); },
  bucket(k) { // cut open like the funnel: what is inside lies in front of the dark far side, between two thick walls, on a thick bottom
    const { w, h, wall } = GADGETS.bucket, X = w / 2, Y = h / 2, R = C.red, IN = [122, 22, 42];
    k.coil([-X + 8, Y - 6, -4], [-X + 12, Y + 44, -4], [0, Y + 44, -4], 2.2, 2.2, C.chrome, EN).coil([0, Y + 44, -4], [X - 12, Y + 44, -4], [X - 8, Y - 6, -4], 2.2, 2.2, C.chrome, EN).rod([-9, Y + 43.6, -4], [9, Y + 43.6, -4], 4, 4, C.white, EN);
    k.plate([0, 0, -14], [X - 3, Y - 2, 4], 5, 2, IN, EN); for (const y of [22, -16]) k.rod([-X + 8, y, -9.6], [X - 8, y, -9.6], 1.6, 1.6, [150, 32, 50], en({ k: 1 })); k.on([0, 2, 0]); swirl(k, 1.7, -10, [150, 32, 50], { mat: 3, k: 1.4 }); k.on();
    for (const s of [-1, 1]) k.plate([s * (X - wall / 2), 0, 0], [wall / 2, Y, 18], 4, 5, R, EN); k.plate([0, -Y + wall / 2, 0], [X, wall / 2, 19], 4, 5, R, en({ k: 1 }));
    for (const s of [-1, 1]) { k.plate([s * (X - wall / 2), Y - 5, 1], [wall / 2 + 0.3, 5, 21], 3.4, 4, C.white, EN).ball([s * (X - wall / 2), Y - 17, 18], [4, 4, 3], C.gold, EN); for (const y of [18, -12]) k.plate([s * (X - wall / 2), y - 4, 1], [wall / 2 + 0.2, 2, 18], 1.4, 1.6, C.white, EN); } },
  pulley(k) { k.disc([0, 0, -4], 21.6, 8, 3, C.plum, EN).ring([0, 0, 3], 17.6, 3.6, C.gold, EN).disc([0, 0, 7], 13.4, 5, 1, C.plum, { cut: 1, k: 1, mat: 3 }); for (let i = 0; i < 3; i++) k.rod([K(i * 120 * D + 0.5) * 15, S(i * 120 * D + 0.5) * 15, 3], [0, 0, 5], 2.4, 3.4, C.gold, en({ k: 1.4 })); k.ball([0, 0, 7], [5, 5, 4], C.white, EN).ball([0, 0, 11], [1.8, 1.8, 1], C.ink, EN); },
  pin(k) { k.disc([0, 0, 0], 10, 5, 2, C.plum, EN).disc([0, 0, 6], 8.4, 5, 1.4, C.gold, EN); for (let i = 0; i < 6; i++) k.box([K(i * 60 * D) * 12.8, S(i * 60 * D) * 12.8, 9], [5.6, 14, 6.4], 0.4, C.gold, { cut: 1, k: 0.6, mat: 3, rot: [0, 0, i * 60] }); k.rod([-3.4, 1.4, 11.6], [3.4, -1.4, 11.6], 1.1, 1.1, C.ink, { cut: 1, k: 0.4, mat: 3 }); },
};
function w2(t) { return t + 6; }

/* ------------------------------------------------------------------ the things people drop down the loo */
const key = (k, x, y, a, l, col, bits) => { // from the middle of its bow, pointing along a
  k.on([x, y, 0], [0, 0, a]); k.disc([0, 0, 2], 5.6, 2.2, 1.4, col, EN).disc([0.4, 0, 2], 2.3, 9, 0.4, col, { cut: 1, k: 0.5, mat: 3 }).rod([5, 0, 2], [l, 0, 2], 1.8, 1.7, col, en({ k: 0.8 })); for (const [t, d] of bits) k.box([l - t, -d / 2 - 0.6, 2], [1.35, d / 2 + 0.6, 1.5], 0.4, col, en({ k: 0.4 })); k.on(); };
const THINGS = {
  phone(k) { const ap = [C.gold, C.pink, C.mint, C.white, C.orange, C.lilac]; k.plate([0, 0, 0], [18, 33, 6], 6.4, 3.4, C.ink, EN).plate([0, 1.6, 7], [14.6, 23.4, 2.6], 2.6, 0.8, [30, 112, 150], { cut: 1, k: 0.6, mat: 3 });
    for (let i = 0; i < 6; i++) k.plate([(i % 2) * 11.6 - 5.8, 14 - Math.floor(i / 2) * 11.4, 5], [4.1, 4.1, 1.6], 1.6, 0.8, ap[i], EN); k.rod([-4, 28.6, 6.4], [4, 28.6, 6.4], 1, 1, C.chrome, H).disc([0, -27.4, 5.8], 3.4, 1.2, 0.6, C.chrome, EN).rod([-11.4, -19.4, 5.2], [-3.4, -14.6, 5.2], 0.9, 1.3, C.snow, H).rod([-5, -19.6, 5.2], [0.4, -16.4, 5.2], 0.7, 0.9, C.snow, H); },
  keys(k) { key(k, -3.4, 7.4, 8, 23.6, C.gold, [[1.6, 4.8], [5.4, 3.2], [9, 4.2]]); key(k, -5.4, -6, -8, 25, C.chrome, [[1.6, 3], [5.6, 4.4], [9.4, 2.6]]); k.ring([-12.6, 2.4, 4], 8, 1.45, [206, 214, 220], EN); k.ball([-15.4, -8.6, 5.4], [4.8, 4.6, 3], C.pink, en({ k: 0.6 })); },
  ring(k) { const G = [255, 190, 44]; k.ring([0, 0, 0], 11.6, 3.3, G, en({ sq: 0.8 })).coil([-10.6, 5.6, 3.6], [-10.6, -1.4, 4], [-7.4, -8, 3.8], 0.7, 1.1, C.snow, H).coil([7, -9.4, 3.6], [10, -6, 3.8], [11, -2, 3.6], 0.5, 0.7, C.snow, H);
    k.ball([0, 11, 2], [5.6, 3.2, 4.6], G, en({ k: 0.8 })).box([0, 11, 5.4], [3.9, 3.9, 3.4], 0.9, [150, 232, 240], en({ rot: [0, 0, 45], k: 0.3 })).ball([-1.3, 12.6, 8.4], [1.5, 1.2, 0.8], C.snow, H); },
  specs(k) { const F = C.pink; for (const s of [-1, 1]) { k.plate([s * 16.8, -0.6, 0], [14.2, 11.2, 3.4], 9, 2, F, EN).coil([s * 22, 7, 0], [s * 28, 9.6, 0], [s * 30.8, 8.6, 0], 3.4, 1.9, F, en({ k: 2 })); k.plate([s * 16.8, -0.8, 0], [10.8, 7.9, 9], 6.4, 0.6, F, { cut: 1, k: 0.5, mat: 3 }); }
    k.coil([-3.6, 2.4, 1], [0, 5.4, 2], [3.6, 2.4, 1], 2, 2, F, en({ k: 1 })); for (const s of [-1, 1]) { k.plate([s * 16.8, -0.8, -0.6], [11, 8.1, 1.4], 6.4, 1, [150, 214, 226], { mat: 7 }); k.rod([s * 16.8 - 5.6, -2, 1.2], [s * 16.8 - 0.8, 4, 1.2], 1, 1.2, C.snow, H).rod([s * 16.8 - 1.6, -3.4, 1.2], [s * 16.8 + 1.4, 0.2, 1.2], 0.7, 0.8, C.snow, H); k.ball([s * 28.4, 7.6, 3], [1.5, 1.3, 1], C.gold, EN); } },
  brush(k) { // it lies on its back: bristles up at the left end
    k.rod([-45, -3.6, 0], [-22, -3.6, 0], 3.1, 3, C.teal, EN).coil([-23, -3.6, 0], [-14, -4.4, 0], [-6, -3.2, 0], 2.8, 2.6, C.teal, en({ k: 1 })).coil([-6, -3.2, 0], [16, -0.6, 0], [44, -3, 0], 2.8, 3.8, C.teal, en({ k: 1 })); for (let i = 0; i < 5; i++) k.ball([10 + i * 6, -1.8 - i * 0.1, 3.6], [1.7, 2.2, 1.1], C.white, en({ k: 0.4 }));
    for (let i = 0; i < 7; i++) k.rod([-44 + i * 3.4, -2, 1], [-44.3 + i * 3.5, 5.6, 1], 1.5, 1.6, i % 6 === 3 || i === 2 || i === 4 ? C.pink : C.snow, { k: 0.2, mat: 0 }); },
  teeth(k) { // a set, a little open, grinning
    const G = [238, 104, 128], T = [250, 246, 226], X = [-17.4, -11.2, -3.9, 3.9, 11.2, 17.4], W = [3, 3.4, 3.9, 3.9, 3.4, 3];
    k.ball([0, -1, -4], [18.6, 11, 7], C.void, EN).coil([-18.4, 3, -1], [0, 23, 7], [18.4, 3, -1], 5, 5, G, EN).coil([-17.4, -4.4, -1], [0, -20.4, 7], [17.4, -4.4, -1], 5, 5, G, en({ k: 0.4 }));
    X.forEach((x, i) => { const u = 1 - (x / 22) ** 2, z = 3 + u * 6; k.plate([x, 0.8 + u * 5, z], [W[i], 3.6 + u * 1.3, 2.6], 1.7, 1.7, T, en({ rot: [0, x * 1.5, 0], k: 0.2 })).plate([x * 0.93, -5.4 - u * 3.6, z - 0.6], [W[i] * 0.93, 2.9 + u * 0.9, 2.6], 1.6, 1.6, T, en({ rot: [0, x * 1.5, 0], k: 0.2 })); });
    k.coil([-12, 10.4, 5], [-7, 13.6, 7.6], [-1, 14.4, 8], 0.8, 1, C.blush, H); },
  wallet(k) { const L = [150, 84, 46], L2 = [116, 60, 34]; k.plate([-3, 11.6, -2], [19, 8.2, 2], 1.4, 0.8, [112, 172, 104], {}).plate([1, 10.2, 0], [19.6, 8, 1.6], 1.4, 0.8, [150, 204, 130], {}).ball([1, 13.6, 1.4], [3, 2.6, 0.8], [96, 152, 90], {}).plate([13, 8.6, 1.8], [9.6, 8.6, 1.2], 1.6, 0.6, C.pink, EN);
    k.plate([0, -3.4, 0], [26, 16.6, 7], 4.6, 4, L, {}); const st = { k: 0.3, mat: 3 }; for (let i = -4; i <= 4; i++) for (const y of [10, -16.8]) if (y < 0 || i < 9) k.rod([i * 5.2 - 1.4, y, 6.6], [i * 5.2 + 1.4, y, 6.6], 0.7, 0.7, C.gold, st); for (let i = -2; i <= 2; i++) k.rod([-22.8, -3.4 + i * 5 - 1.3, 6.4], [-22.8, -3.4 + i * 5 + 1.3, 6.4], 0.7, 0.7, C.gold, st);
    k.plate([17.4, -3.4, 5.6], [8.6, 5.6, 3.6], 4, 2.4, L2, {}).ball([14, -3.4, 9], [2.8, 2.8, 1.8], C.gold, EN); },
  remote(k) { k.plate([0, 0, 0], [37, 12, 6.4], 5.4, 3.6, [66, 58, 78], EN); k.ball([-30, 0, 6.4], [3.6, 3.6, 2.2], C.red, EN).ring([-15.6, 0, 6.2], 6.4, 2.2, C.chrome, EN).ball([-15.6, 0, 6.4], [2.6, 2.6, 1.6], C.white, EN); const c = [C.gold, C.mint, C.pink]; for (let i = 0; i < 4; i++) for (const y of [-5, 0, 5]) k.plate([-1 + i * 6.8, y, 6.2], [2.3, 1.7, 1.6], 1.1, 0.8, i === 3 ? c[(y + 5) / 5] : C.white, EN); k.plate([29.8, 0, 6.2], [2.6, 6.6, 1.6], 1.8, 0.8, C.chrome, EN); },
  marble(k) { const B = [176, 226, 236]; k.ball([0, 0, 0], [20, 20, 17], B, EN); const o = en({ k: 1.6 }), zz = (x, y, m = -1.6) => 17 * Math.sqrt(Math.max(0.03, 1 - (x * x + y * y) / 400)) + m, rib = (pts, r, c) => { const p = pts.map(([x, y]) => [x, y, zz(x, y)]); k.rope(p, r, c, o); };
    rib([[-15, -9], [-7, -8], [1, 1], [8, 9], [15, 9]], 3, C.pink); rib([[-9, -15], [-2, -11], [5, -2], [11, 3], [17, 3]], 2.5, C.gold); k.coil([-12.6, 6, 13.6], [-11, 11.6, 13], [-5, 14, 13], 1.2, 2, C.snow, H).ball([-13.6, 1.4, 13], [1.3, 1.6, 0.9], C.snow, H); },
  bowling(k) { // no pattern: the three holes say it all, and show it rolling
    const B = [54, 48, 124], zz = (x, y, m = 0) => 30 * Math.sqrt(Math.max(0.03, 1 - (x * x + y * y) / 1296)) + m, L = [112, 98, 190]; k.ball([0, 0, 0], [36, 36, 30], B, EN);
    for (const [x, y, r] of [[4, 15, 4.6], [15.4, 9.6, 4.6], [5.4, -1.6, 5.4]]) k.ring([x, y, zz(x, y, -0.8)], r, 1.3, L, en({ k: 0.6 })).ball([x, y, zz(x, y, 1)], [r, r, 9], C.void, { cut: 1, k: 0.8, mat: 3 }); k.coil([-24, 8, 22], [-22, 19, 21], [-10, 25, 21], 1.8, 3.2, C.snow, H).ball([-25.6, -1, 21], [1.9, 2.4, 1.2], C.snow, H); },
  roll(k) { const P = C.paper, Q = [206, 200, 188]; k.disc([0, 0, 0], 28, 13, 3.6, P, {}); for (const [r, q] of [[21.4, 0.7], [17.8, 0.6], [14.4, 0.7]]) k.ring([0, 0, 13.3], r, q, Q, { cut: 1, k: 1 }); k.disc([0, 0, 8], 10.4, 7, 1.4, C.caramel, CB).disc([0, 0, 0], 7.6, 40, 1, C.cocoa, { cut: 1, k: 0.6 });
    k.coil([24.6, -3, 13], [23.6, 17, 13], [4, 24.6, 13], 0.7, 1.1, Q, { cut: 1, k: 0.6 }).rod([4, 24.6, 13], [3, 20.6, 13.4], 1.3, 1.1, Q, { cut: 1, k: 0.6 }).coil([22, 16, 11], [15, 23.4, 12], [5.6, 25.4, 11.6], 1, 2, P, { k: 1.4 }); },      // the loose end
};

const FIXED = { rail240: rail(240), rail480: rail(480), hook };
/** how far a picture may reach past its shape (left, up, right, down, units): the bucket's handle, and nothing else that matters */
export const SLACK = { 'gadget.bucket': [0, 50, 0, 0], 'gadget.belt.wheel': [13, 13, 13, 13], 'gadget.pulley': [24, 24, 24, 24], 'gadget.pin': [12, 12, 12, 12] };
/** -> { build, look } of a name that is new in V2, or null. Old names never come from here, so they stay as they were. */
export function newOf(name) {
  const [a, b, c] = name.split('.');
  if (a === 'b') { const f = NEWB[b + '.' + c]; return f ? { build: f, look: { cell: 26, lump: 0.5, dent: 0.8, axis: c === 'wheel' ? 2 : c === 'beam' ? 0 : 1 } } : null; }
  if (a === 'static') return FIXED[b] ? { build: FIXED[b], look: { cell: 26, lump: 0.35, dent: 0.8 } } : null;
  if (a === 'gadget') { const f = PART[c ? b + '.' + c : b]; return f ? { build: f, look: { cell: 24, lump: 0.5 } } : null; }
  if (a === 'thing') return THINGS[b] ? { build: THINGS[b], look: { cell: 15, lump: 0.35, dent: 0.7 } } : null;
  return null;
}
