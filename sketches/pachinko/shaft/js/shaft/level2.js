// Level 2, under the house: coal hole, laundry, boiler, pump and main sewer. How a level is written: js/shaft/layout.js. What level 1 has not: belts, plates that open a gate, a bumper that slides.
import { makeLevel, topOf, pinsOf, even, odd, XL, XR, CX, BOTTLE, JARS } from './layout.js';
const HEAD = {
  id: 'under', no: 2, name: 'Under the House', under: 'Cellar to sewer', letter: 'j',
  tables: [
    { name: 'The Coal Hole', tip: 'Two arms on the walls, two in the middle' },
    { name: 'Three in a Row', tip: 'The one in the middle has two sides' },
    { name: 'The Mezzanine', tip: 'A small floor over a big one' },
    { name: 'The Zigzag', tip: 'Four small ones, one below the other' },
    { name: 'The Kicker', tip: 'One arm, and a spring and a belt that feed it' },
  ],
  floors: [
    { y: 0, look: 10, name: 'The Bowl', color: [206, 160, 78] }, { y: pinsOf(0), look: 9, name: 'The Coal Hole', color: [120, 82, 58] }, { y: pinsOf(1), look: 11, name: 'Three in a Row', color: [122, 146, 152] },
    { y: pinsOf(2), look: 6, name: 'The Mezzanine', color: [104, 82, 116] }, { y: pinsOf(3), look: 4, name: 'The Zigzag', color: [82, 124, 124] }, { y: pinsOf(4), look: 12, name: 'The Kicker', color: [104, 104, 130] },
  ],
  snacks: [[[420, 740], [300, 330], [560, 330]], [[420, 330], [240, 760], [600, 760]], [[250, 330], [600, 520], [440, 880]], [[420, 200], [420, 640], [420, 1080]], [[420, 420], [300, 560], [560, 640]]],
  secrets: { catch: 'The catch: hold one up, let it lie, let go, shoot', row: 'Three chutes in a row', gate: 'Both plates down: the gate opens', deck: 'Off the upper deck', top: 'Out at the very top of the zigzag', five: 'Five chutes in one drop' }, finds: { g7: 'gate', h6: 'deck', i6: 'top' },
};
export const level2 = makeLevel(HEAD, ({ on, wall, soft, spring, both, pin, pins2, bump, slider, flipper, cup, stack, drain, chute, floor, part, field, slots, belt, target, gate }) => {
/* ---- the fields of pins */
field(0, [even(100), odd(186), even(272), odd(358)], { gold: [2], tulip: [420, 186] });
field(1, [odd(100), even(186), odd(272), even(358)], { gold: [8] });
field(2, [even(100), odd(186), even(272), odd(358)], { gold: [13] });
field(3, [odd(100), even(186), odd(272), even(358)], { gold: [5] });
field(4, [even(100), odd(186), even(272), odd(358)], { gold: [9] });

/* ---- 1 The Coal Hole: two arms half way up, on the walls, facing in; a pair in the middle below. A belt over them carries everything to the right */
on(0);
both(wall, [[XL, 566], [62, 588]]); flipper('f.uL', 'L', 74, 600, 1, 140); flipper('f.uR', 'R', 766, 600, -1, 140);
both(wall, [[XL, 806], [90, 832]]); both(wall, [[126, 930], [126, 1010], [214, 1070]]); both(wall, [[126, 1160], [126, 1290]]); both(wall, [[134, 1180], [326, 1262]]); wall([[411, 1240], [411, 1290]]);
flipper('f.L', 'L', 222, 1082, 1, 164); flipper('f.R', 'R', 618, 1082, -1, 164);
belt([[336, 430], [504, 430]], 200); cup('boot', 'The Lost Boot', 250, 240, [240, -260], { look: 'boot' }); stack('coal', 'Coal sacks', 600, 230, 46, 64, JARS, { peg: 12 });
drain('f1', 'Left lane', 30, 118, 224); drain('f2', 'Left of the post', 337, 411, 352, [0, 60], { y: 1186 }); drain('f3', 'Right of the post', 411, 494, 480, [0, 60], { y: 1186 }); drain('f4', 'Right lane', 722, 810, 608);
chute('f5', 'The Coal Chute', [84, 724, 48], [-0.99, -0.14], [[56, 830], [66, 1000], [70, 1200], [130, 1370]], [150, 60], [0, 40], { push: 640 });
chute('f6', 'The Meter Cupboard', [756, 724, 48], [0.99, -0.14], [[784, 830], [774, 1000], [770, 1200], [710, 1370]], [690, 60], [0, 40], { push: 640 });
chute('f7', 'The Skylight', [420, 130, 36], [0, -1], [[500, 66], [560, 250], [556, 700], [540, 1100], [440, 1370]], [420, 60], [0, 40], { pay: 1500, push: 520 });
floor(118, 337, 494, 722);

/* ---- 2 Three in a Row: three along the bottom, the middle one with two sides. A bumper goes to and fro over them; two plates open the gate of the best way out */
on(1);
both(wall, [[XL, 880], [40, 892]]); wall([[396, 910], [414, 886], [444, 910]]); wall([[420, 920], [420, 1290]]); both(wall, [[235, 1130], [235, 1290]]);
flipper('g.L', 'L', 50, 905, 1, 150); flipper('g.mL', 'R', 400, 926, -1, 126); flipper('g.mR', 'L', 440, 926, 1, 126); flipper('g.R', 'R', 790, 905, -1, 150);
slider(270, 570, 5, 520, 32); cup('dryer', 'The Dryer', 210, 260, [260, -220], { look: 'dryer' }); stack('bottle', 'Bleach', 640, 640, 30, 68, BOTTLE(68, 0x5fa9d6), { peg: 12, glass: 1 });
for (const [x, y] of [[44, 640], [796, 640]]) target(x, y, 'hatch'); gate('hatch', 'The hatch', [368, 292], [512, 262]);
drain('g1', 'Far left', 30, 227, 288); drain('g2', 'Left of the middle', 243, 412, 416); drain('g3', 'Right of the middle', 428, 597, 544); drain('g4', 'Far right', 613, 810, 640);
chute('g5', 'The Sock Drawer', [92, 420, 34], [-0.5, -1], [[56, 520], [66, 800], [70, 1200], [130, 1370]], [150, 60], [0, 40], { push: 460 });
chute('g6', 'The Spin Cycle', [748, 420, 34], [0.5, -1], [[784, 520], [774, 800], [770, 1200], [710, 1370]], [690, 60], [0, 40], { push: 460 });
chute('g7', 'The Hatch', [440, 184, 58], [0, -1], [[350, 120], [330, 260], [330, 700], [330, 1200], [400, 1370]], [420, 60], [0, 40], { pay: 2000 });
floor(227, 243, 597, 613);

/* ---- 3 The Mezzanine: a small floor on the left with a pair of its own; what it lets through falls to the big pair below. On the right a belt brings the rest over */
on(2);
wall([[XL, 470], [92, 496]]); wall([[414, 330], [414, 496]]); flipper('h.uL', 'L', 104, 510, 1, 112); flipper('h.uR', 'R', 402, 510, -1, 112);
wall([[126, 900], [126, 1290]]); wall([[240, 980], [240, 1290]]); wall([[666, 940], [666, 1290]]); flipper('h.L', 'L', 250, 1050, 1, 146); flipper('h.R', 'R', 656, 1050, -1, 146);
wall([[248, 1190], [372, 1262]]); wall([[658, 1190], [534, 1262]]); belt([[600, 700], [786, 684]], -200); bump(600, 300, 32); bump(300, 780, 28); cup('kettle', 'The Boiler', 540, 520, [-240, -260], { look: 'kettle' }); stack('jars', 'Pickle jars', 250, 250, 46, 64, JARS, { peg: 12, glass: 1 });
drain('h1', 'Far left', 30, 118, 64); drain('h2', 'Beside the left one', 134, 232, 160); drain('h3', 'Left of the post', 372, 446, 448, [0, 60], { y: 1186 }); drain('h4', 'Right of the post', 460, 534, 608, [0, 60], { y: 1186 }); drain('h5', 'Behind the right one', 674, 810, 704); wall([[453, 1240], [453, 1290]]);
chute('h6', 'The Overhead', [92, 180, 40], [-0.5, -1], [[56, 280], [62, 700], [70, 1200], [130, 1370]], [150, 60], [0, 40], { pay: 1500, push: 480 });
chute('h7', 'The Safety Valve', [752, 800, 46], [0.8, -0.8], [[786, 890], [780, 1000], [770, 1200], [710, 1370]], [690, 60], [0, 40]);
chute('h8', 'The Pressure Pipe', [84, 660, 46], [-0.6, -1], [[54, 760], [60, 900], [100, 1100], [380, 1370]], [420, 60], [0, 40]);
floor(118, 134, 232, 372, 446, 460, 534, 674);

/* ---- 4 The Zigzag: four small ones down the middle, each drops it onto the next. The higher you still are, the better the way out */
on(3);
wall([[XL, 250], [186, 318]]); flipper('i.1', 'L', 198, 330, 1, 130); wall([[XR, 460], [654, 528]]); flipper('i.2', 'R', 642, 540, -1, 130); wall([[XL, 680], [186, 748]]); flipper('i.3', 'L', 198, 760, 1, 130); wall([[XR, 890], [654, 958]]); flipper('i.4', 'R', 642, 970, -1, 130);
wall([[210, 1120], [210, 1290]]); wall([[356, 1120], [356, 1290]]); wall([[502, 1120], [502, 1290]]); wall([[650, 1120], [650, 1290]]); bump(406, 1016, 20);
cup('ubend', 'The U-bend', 112, 416, [260, -240], { look: 'ubend' }); 
drain('i1', 'Far left', 30, 202, 64); drain('i2', 'Left', 218, 348, 320); drain('i3', 'Middle', 364, 494, 480); drain('i4', 'Right', 510, 642, 544); drain('i5', 'Far right', 658, 810, 640);
chute('i6', 'The Overflow Pipe', [736, 110, 52], [0.5, -1], [[784, 220], [778, 700], [770, 1200], [710, 1370]], [690, 60], [0, 40], { pay: 1500 });
chute('i7', 'The Pump', [92, 560, 46], [-0.5, -1], [[56, 640], [62, 900], [70, 1200], [130, 1370]], [150, 60], [0, 40]);
chute('i8', 'The Crawlspace', [100, 120, 46], [-0.5, -1], [[200, 90], [330, 260], [300, 800], [420, 1370]], [420, 60], [0, 40], { pay: 1500 });
floor(202, 218, 348, 364, 494, 510, 642, 658);

/* ---- 5 The Kicker: one arm on the right, a spring on the left that throws back what the arm sends over */
on(4);
wall([[676, 760], [676, 866]]); flipper('j.arm', 'B', 668, 880, -1, 374, { a: [0.27, -0.30], v: 1300, phi: [-0.5, 0.8] }); spring([[796, 480], [716, 590]], 26); belt([[40, 610], [206, 660]], 200);
bump(290, 440, 30); pin([190, 230], [540, 330], [420, 1062, 16]); cup('bucket', 'The Mop Bucket', 470, 250, [-260, -240], { look: 'bucket' }); stack('jam', 'Jam', 620, 230, 46, 64, JARS, { peg: 12, glass: 1 });
slots(1130, [
  { id: 'outerL', x0: 30, x1: 178, points: 500, name: 'Bucket', bowl: 'potty', k: 0.92 },
  { id: 'sideL', x0: 178, x1: 342, points: 1500, name: 'Urinal', bowl: 'urinal', k: 0.9 },
  { id: 'centre', x0: 342, x1: 494, points: 5000, name: 'The Portaloo', bowl: 'portaloo', k: 0.72 },
  { id: 'sideR', x0: 494, x1: 720, points: 1500, name: 'Urinal', bowl: 'urinal', k: 0.9 },
  { id: 'outerR', x0: 720, x1: 810, points: 500, name: 'Bucket', bowl: 'potty', k: 0.72 },
]);
chute('j6', 'The Main', [62, 430, 26], [-0.7, -0.7], [[54, 530], [60, 900], [300, 1010]], [420, 1090], [0, 120], { to: 4, speed: 900, push: 420 });
chute('j7', 'The Vent', [326, 250, 38], [-0.2, -1], [[230, 150], [180, 300], [240, 700], [290, 960]], [420, 1090], [0, 120], { to: 4, pay: 1500, speed: 900 });
});
