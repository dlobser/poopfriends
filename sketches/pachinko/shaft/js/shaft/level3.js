// Level 3, The Blocked Pipes: everything is stopped up, and each shot takes something away. How a level is written: js/shaft/layout.js; what the toys are: dev/r8-*.md; what was measured: dev/r8-level3.md.
// Gunk, hair and tiles stay off for the whole game of six poos, so a table is more open for the last poo than it was for the first. Pegs are back for each one.
import { makeLevel, topOf, pinsOf, even, odd } from './layout.js';
const HEAD = {
  id: 'pipes', no: 3, name: 'The Blocked Pipes', under: 'Clear the way', letter: 'o', runs: true, tune: 'sewer',
  tables: [
    { name: 'The Plughole', tip: 'Knock the muck out of the middle' },
    { name: 'The Hair Trap', tip: 'Two gaps, and the long ones crack like whips' },
    { name: 'The Manifold', tip: 'Three gaps. Break the tiles' },
    { name: 'The Standpipe', tip: 'The whip gets you to the very top' },
    { name: 'The Main Drain', tip: 'Dig out the one in the middle' },
  ],
  floors: [
    { y: 0, look: 0, name: 'The Bowl', color: [150, 176, 172] }, { y: pinsOf(0), look: 1, name: 'The Plughole', color: [44, 118, 118] }, { y: pinsOf(1), look: 11, name: 'The Hair Trap', color: [122, 146, 152] },
    { y: pinsOf(2), look: 6, name: 'The Manifold', color: [104, 82, 116] }, { y: pinsOf(3), look: 4, name: 'The Standpipe', color: [82, 124, 124] }, { y: pinsOf(4), look: 12, name: 'The Main Drain', color: [104, 104, 130] },
  ],
  snacks: [[[250, 660], [590, 300], [420, 700]], [[250, 400], [590, 420]], [[250, 420], [590, 420]], [[420, 480], [230, 560]], [[260, 480], [560, 520]]],
  secrets: { catch: 'The catch: hold one up, let it lie, let go, shoot', row: 'Three chutes in a row', five: 'Five chutes in one drop' }, finds: {},
};
const BLUE = { color: 0x8fe6ff }, ORANGE = { color: 0xffb46a }, GREEN = { color: 0xb8f07a };
/** round a wheel, but not where the pipe goes by on its left */
const ring = (x, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n * 2 - 1) * 2.5; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
/** a slope a cube may come down on at full speed: thicker than the cube sinks in, or its corner finds the far side and it is drawn through (1 drop in 1200 did) */
const THICK = { t: 32 };
/** another length and another slope every game */
const V = { vary: { len: [0.9, 1.2], tilt: 0.1 } };

export const level3 = makeLevel(HEAD, ({ on, wall, both, pin, bump, slider, flipper, cup, drain, chute, floor, gate, field, slots, toy, lamps }) => {
/** a hooded chute on a side wall, its pipe down along the wall */
const left = (id, name, y, r, to = [150, 60], o = {}) => chute(id, name, [92, y, r], [-0.5, -1], [[56, y + 100], [56, 860], [70, 1200], [130, 1370]], to, [0, 40], { hood: true, ...o }), right = (id, name, y, r, to = [690, 60], o = {}) => chute(id, name, [748, y, r], [0.5, -1], [[784, y + 100], [784, 860], [770, 1200], [710, 1370]], to, [0, 40], { hood: true, ...o });

field(0, [even(110), odd(225), even(340)], { gold: [2], tulip: [420, 225] });
field(1, [odd(110), even(225), odd(340)], { gold: [8] });
field(2, [even(110), odd(225), even(340)], { gold: [13] });
field(3, [odd(110), even(225), odd(340)], { gold: [5] });
field(4, [even(110), odd(225), even(340)], { gold: [9] });

/* ---- 1 The Plughole: a bell with its mouth stopped up, and the best chute inside. Three pegs on the way to the left wall; all down, and the cabinet up there is open for the rest of the game */
on(0);
both(wall, [[126, 930], [126, 1010], [214, 1070]]); both(wall, [[126, 1160], [126, 1290]]); both(wall, [[134, 1188], [326, 1270]], THICK); wall([[415, 1240], [415, 1290]]); flipper('k.L', 'L', 222, 1082, 1, 164, { a: [0.4, -0.5], phi: [-0.54, 0.68], ...V }); flipper('k.R', 'R', 618, 1082, -1, 164, { a: [0.4, -0.5], phi: [-0.54, 0.68], ...V });
drain('k1', 'Left lane', 30, 118, 224); drain('k2', 'Left of the post', 337, 415, 352, [0, 60], { y: 1186 }); drain('k3', 'Right of the post', 415, 494, 480, [0, 60], { y: 1186 }); drain('k4', 'Right lane', 722, 810, 608); floor(118, 337, 494, 722);
wall([[327, 510], [327, 390], [420, 312], [513, 390], [513, 510]]); toy('gunk', { id: 'k5', name: 'Plug out!', a: [335, 480], b: [505, 480], thick: 44 });
chute('k5', 'The Plughole', [420, 404, 76], [0, -1], [[420, 340], [300, 330], [286, 600], [290, 1100], [270, 1370]], [260, 60], [0, 40], { hood: true, pay: 3500, plate: [562, topOf(0) + 430] });
left('k6', 'The Overflow', 756, 56, [150, 60], { pay: 2500 });
wall([[30, 168], [150, 218]], { t: 24 }); wall([[38, 190], [38, 516], [130, 546]], { kind: 'soft', t: 24 }); gate('k.g', 'The Cabinet', [152, 228], [138, 530]); cup('k.cup', 'The Cabinet', 88, 476, [330, -60], { pay: 800 });
toy('pegs', { id: 'k.g', pts: [[300, 612], [268, 556], [234, 500]], stay: true, opens: 'k.g', name: 'Cabinet open!' });
toy('pocket', { id: 'k.nook', x: 662, y: 620, pay: 200 });
toy('pegs', { id: 'k.top', zone: [190, 50, 790, 260], n: 6, mix: { kick: 2 } });
lamps('k5', [[548, 510], [548, 470]], 3, GREEN); lamps('k5', [[544, 384], [450, 290]], 6, GREEN); lamps('k6', [[206, 690], [216, 770], [200, 850]], 5); lamps('k.nook', [[590, 560], [586, 640], [610, 710]], 5, ORANGE); lamps('k.g', [[190, 222], [194, 530]], 6, BLUE);
lamps('k.low', [[340, 926], [420, 880], [590, 950]], 9); lamps('k.side', [[784, 760], [784, 1130]], 10);

/** the outer two of table 2: they lie flatter than the others and throw less far to the side, or the moment for the vent is over before anybody sees it */
const W2 = { a: [0.34, -0.5], phi: [-0.42, 0.52], v: 1400 };
/* ---- 2 The Hair Trap: two gaps, the right one with a post in it, four flippers; the outer two are whips, and only they get a poo up to the vent at the very top. The pipe in the middle is full of hair. A beetle on the left wall carries what it is given to the soap dish */
on(1);
both(wall, [[30, 1030], [56, 1054]]); wall([[396, 1052], [412, 1016], [444, 1052]]); wall([[420, 1030], [420, 1290]]);
flipper('l.L1', 'L', 60, 1068, 1, 72, { more: [56], ...W2 }); flipper('l.R1', 'R', 392, 1068, -1, 124, { a: [0.38, -0.5], phi: [-0.56, 0.72], ...V }); flipper('l.L2', 'L', 448, 1068, 1, 124, { a: [0.38, -0.5], phi: [-0.56, 0.72], ...V }); flipper('l.R2', 'R', 780, 1068, -1, 72, { more: [56], ...W2 });
drain('l1', 'Left gap', 30, 412, 300); drain('l2', 'Right gap, left', 428, 612, 420, [0, 60], { y: 1190 }); drain('l6', 'Right gap, right', 612, 810, 600, [0, 60], { y: 1190 }); wall([[612, 1240], [612, 1290]]);
wall([[342, 690], [342, 570], [402, 510], [498, 570], [498, 690]]); chute('l3', 'The Hairy Pipe', [420, 612, 64], [0, -1], [[420, 540], [300, 510], [290, 740], [290, 1100], [250, 1370]], [230, 60], [0, 40], { pay: 3500, plate: [538, topOf(1) + 636] }); toy('hair', { id: 'l3', a: [350, 656], b: [490, 656], len: 84, n: 9, need: 5, bonus: 300 });
chute('l4', 'The Vent', [420, 110, 70], [0, -1], [[500, 66], [552, 200], [576, 420], [604, 620], [590, 1000], [470, 1370]], [456, 60], [30, 40], { hood: true, push: 300, pay: 4000 });
right('l5', 'The Washer Hose', 560, 56, [690, 60], { pay: 1500, push: 560 }); wall([[747, 708], [810, 672]]);
toy('beetle', { path: [[30, 740], [30, 490]], to: [640, 300] }); cup('l.dish', 'The Soap Dish', 640, 300, [-330, 0], { look: 'bucket', hold: 0.4 });
toy('knobs', { zone: [570, 50, 790, 200], n: 1, r: 18 }); toy('knobs', { zone: [40, 50, 246, 200], n: 2, r: 18 }); toy('pegs', { id: 'l.bits', zone: [240, 730, 336, 890], n: 3, keep: 24, mix: { kick: 1, pearl: 1 } }); toy('pegs', { id: 'l.bobs', zone: [518, 590, 556, 760], n: 3, keep: 24, mix: { pearl: 1 } });
lamps('l3', [[430, 480], [530, 546]], 5, GREEN); lamps('l4', [[330, 190], [340, 60]], 4, BLUE); lamps('l4', [[508, 190], [500, 130]], 2, BLUE); lamps('l5', [[690, 700], [664, 750], [644, 800]], 4); lamps('l.dish', [[612, 222], [650, 214], [720, 250]], 5, ORANGE); lamps('l.up', [[64, 740], [64, 490]], 8);
lamps('l.lowL', [[110, 990], [250, 930]], 6); lamps('l.mid', [[470, 960], [540, 890]], 5); lamps('l.lowR', [[646, 940], [730, 990]], 5);

/** small ones: they lie flatter and throw less far to the side, which makes the moments longer */
const M = { a: [0.34, -0.5], phi: [-0.46, 0.62], vary: { len: [0.92, 1.05], tilt: 0.08 } };
/* ---- 3 The Manifold: three gaps, six small ones. The pipe in the middle has tiles under its mouth and can be reached from every pair; A trampoline over the middle gap saves one; ledges keep a loose poo off the side pipes. Plates go to and fro above */
on(2);
both(wall, [[30, 1046], [48, 1062]]); for (const x of [290, 550]) { wall([[x - 20, 1060], [x - 6, 1030], [x + 20, 1060]]); wall([[x, 1046], [x, 1290]]); } for (const [n, x, y] of [['1', 52, 268], ['2', 312, 528], ['3', 572, 788]]) { flipper('m.L' + n, 'L', x, 1076, 1, 70, M); flipper('m.R' + n, 'R', y, 1076, -1, 70, M); }
drain('m1', 'Left gap', 30, 282, 224); drain('m2', 'Middle gap', 298, 542, 420, [0, 60], { y: 1242 }); drain('m3', 'Right gap', 558, 810, 608);
chute('m4', 'The Header Pipe', [420, 620, 68], [0, -1], [[420, 540], [540, 480], [560, 800], [540, 1150], [590, 1370]], [606, 60], [0, 40], { hood: true, push: 600, pay: 3500, plate: [536, topOf(2) + 560] }); toy('shell', { id: 'm4', at: [420, 620], r: 100, arc: [0.19, 0.31], n: 2 });
left('m5', 'The Left Branch', 610, 66, [150, 60], { pay: 2000, push: 740 }); right('m6', 'The Right Branch', 610, 66, [690, 60], { pay: 2000, push: 740 });
both(wall, [[30, 774], [80, 802]]); toy('tramp', { id: 'm.t', a: [309, 1182], b: [531, 1182], saves: 1 });
toy('rail', { id: 'm.r', path: [[140, 280], [700, 280]], sec: 9, carry: 'plate', n: 3, gap: 150 });
toy('pegs', { id: 'm.row', pts: [[150, 430], [240, 450], [330, 430], [510, 430], [600, 450], [690, 430]], mix: { kick: 1, pearl: 2 }, bonus: 300, name: 'Row gone!' }); toy('pegs', { id: 'm.bits', zone: [190, 490, 310, 600], n: 2, keep: 24, mix: { kick: 1 } }); toy('pegs', { id: 'm.bobs', zone: [530, 490, 650, 600], n: 2, keep: 24, mix: {} });
lamps('m4', [[300, 640], [310, 540], [404, 496]], 7, GREEN); lamps('m5', [[206, 540], [214, 620], [200, 700]], 5); lamps('m6', [[634, 540], [626, 620], [640, 700]], 5); lamps('m.r', [[140, 330], [700, 330]], 13, ORANGE);
for (const [i, x] of [160, 420, 680].entries()) lamps('m.low' + i, [[x - 70, 1000], [x, 960], [x + 70, 1000]], 5);

/* ---- 4 The Standpipe: two whips. Tiles under the very top; two wheels one over the other */
on(3);
both(wall, [[126, 930], [126, 1010], [214, 1070]]); both(wall, [[126, 1160], [126, 1290]]); both(wall, [[134, 1188], [326, 1270]], THICK); wall([[388, 1240], [388, 1290]]); flipper('n.L', 'L', 222, 1082, 1, 84, { more: [46, 30], a: [0.4, -0.5], phi: [-0.62, 0.5], v: 1390 }); flipper('n.R', 'R', 618, 1082, -1, 84, { more: [46, 30], a: [0.4, -0.5], phi: [-0.62, 0.5], v: 1390 });
drain('n1', 'Left lane', 30, 118, 224); drain('n2', 'Left of the post', 337, 388, 352, [0, 60], { y: 1186 }); drain('n3', 'Right of the post', 388, 494, 480, [0, 60], { y: 1186 }); drain('n6', 'Right lane', 722, 810, 608); floor(118, 337, 494, 722);
chute('n4', 'The Standpipe', [312, 112, 66], [0, -1], [[430, 66], [448, 250], [446, 700], [440, 1000], [452, 1370]], [456, 60], [30, 40], { hood: true, push: 200, pay: 4000 }); toy('shell', { id: 'n4', at: [312, 112], r: 96, arc: [0.03, 0.47], n: 5, gone: 2 });
left('n5', 'The Stopcock', 600, 60, [150, 60], { pay: 2500 });
toy('wheel', { id: 'n.w1', name: 'The Big Valve', x: 606, y: 400, n: 3, r: 88, sec: 9, hold: 0.2 }); toy('wheel', { id: 'n.w2', name: 'The Small Valve', x: 606, y: 735, n: 3, after: 'n.w1', hold: 0.2, bonus: 300 });
toy('pegs', { id: 'n.split', pts: [[200, 400, 'split']] }); toy('pegs', { id: 'n.bits', zone: [338, 540, 420, 890], n: 4, keep: 26, mix: { kick: 1, slow: 1, pearl: 1 } });
lamps('n.w1', ring(606, 400, 150), 14, ORANGE); lamps('n.w2', ring(606, 735, 150), 14, ORANGE); lamps('n4', [[196, 170], [214, 232], [250, 276]], 4, BLUE); lamps('n4', [[374, 276], [404, 232]], 2, BLUE); lamps('n5', [[206, 530], [214, 610], [200, 690]], 5);
lamps('n.low', [[260, 960], [386, 915]], 5); lamps('n.low', [[500, 930], [580, 960]], 4);

const V5 = { vary: { len: [0.85, 1.2], tilt: 0.12 } };
/* ---- 5 The Main Drain: a pair over the five bowls. The pipe to the throne sits in a clump of muck, the one on the wall has hair in it */
on(4);
both(wall, [[30, 786], [188, 842]], THICK); flipper('o.L', 'L', 200, 850, 1, 160, V5); flipper('o.R', 'R', 640, 850, -1, 160, V5); pin([420, 1062, 16]);
slots(1130, [[30, 172, 500, 'Potty', 'potty', 0.92], [172, 330, 1500, 'Side bowl', 'toilet', 0.78], [330, 510, 5000, 'The Throne', 'throne', 1.12], [510, 662, 1500, 'Side bowl', 'toilet', 0.78], [662, 810, 500, 'Potty', 'potty', 0.92]].map(([x0, x1, points, n, bowl, k], i) => ({ id: ['outerL', 'sideL', 'centre', 'sideR', 'outerR'][i], x0, x1, points, name: n, bowl, k })));
chute('o6', 'The Main', [420, 330, 50], [0, -1], [[420, 230], [290, 230], [280, 500], [290, 900], [400, 1030]], [420, 1090], [0, 120], { to: 4, speed: 900, hood: true, pay: 3500, plate: [566, topOf(4) + 300] }); toy('gunk', { id: 'o6', name: 'Drain open!', at: [420, 340], r: 98, hole: 44 });
chute('o7', 'The Side Pipe', [92, 420, 44], [-0.5, -1], [[56, 520], [60, 900], [300, 1010]], [420, 1090], [0, 120], { to: 4, speed: 900, hood: true, pay: 2500 }); toy('hair', { id: 'o7', a: [42, 470], b: [148, 470], len: 64, n: 6, need: 3, bonus: 150 });
toy('pocket', { id: 'o.nook', x: 662, y: 420, pay: 200 }); slider(200, 640, 6, 130, 28);
toy('pegs', { id: 'o.bits', zone: [516, 470, 650, 680], n: 4, keep: 26, mix: { kick: 1, slow: 1 } });
lamps('o6', [[490, 222], [536, 250]], 3, GREEN); lamps('o6', [[336, 474], [390, 508]], 3, GREEN); lamps('o7', [[206, 350], [214, 430], [200, 500]], 5); lamps('o.nook', [[590, 370], [586, 440], [606, 520]], 5, ORANGE); lamps('o.low', [[324, 732], [420, 700], [600, 760]], 10); lamps('o.side', [[784, 560], [784, 740]], 7); lamps('o.top', [[436, 184], [650, 184]], 9, BLUE);
});
