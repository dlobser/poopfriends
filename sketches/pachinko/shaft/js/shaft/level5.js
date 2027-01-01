// Level 5, The Crawl Space: under the boards, and not alone down there. What lives here does some of the work, if it is fed: a beetle rolls the poo up to where no flipper throws, a spider takes it up and passes it on,
// flies pay when all of them are away at once, pill bugs bounce. Cobwebs and muck are in the way and stay gone once they are. How a level is written: layout.js; what each toy wants: dev/r8-*.md; the numbers: dev/r8-level5.md
import { makeLevel, topOf, pinsOf, even, odd } from './layout.js';
const HEAD = {
  id: 'crawl', no: 5, name: 'The Crawl Space', under: 'You are not alone', letter: 'y', runs: true, tune: 'garden',
  tables: [
    { name: 'The Loose Board', tip: 'Bring it to the beetle on the wall and he takes it up' },
    { name: 'The Spider', tip: 'Two open holes, four whips. Only a whip reaches the cobweb at the top' },
    { name: 'The Ant Farm', tip: 'Three open holes, six small flippers. Dig out the blocked lane' },
    { name: 'The Roots', tip: 'Ring the bell. Break the shell and the beetle fills the nest' },
    { name: 'The Nest', tip: 'The beetle feeds the queen. Both pipes lead to the throne' },
  ],
  floors: [{ y: 0, look: 0, name: 'The Bowl', color: [150, 120, 70] }, { y: pinsOf(0), look: 12, name: 'The Loose Board', color: [92, 112, 134] }, { y: pinsOf(1), look: 8, name: 'The Spider', color: [84, 104, 92] }, { y: pinsOf(2), look: 4, name: 'The Ant Farm', color: [82, 124, 124] },
    { y: pinsOf(3), look: 6, name: 'The Roots', color: [104, 82, 116] }, { y: pinsOf(4), look: 7, name: 'The Nest', color: [108, 136, 72] }],
  snacks: [[[200, 780], [430, 780]], [[170, 760], [690, 720]], [[300, 900], [430, 480]], [[500, 800], [420, 380]], [[250, 600], [600, 620]]],
  secrets: { catch: 'The catch: hold one up, let it lie, let go, shoot', row: 'Three chutes in a row', beetle: 'Up the knothole, by beetle', web: 'Through the cobweb at the very top', five: 'Five chutes in one drop' }, finds: { u7: 'beetle', v5: 'web' },
};
const V = { vary: { len: [0.85, 1.2], tilt: 0.12 } }, SKY = 0x8fe6ff, AMBER = 0xffb46a, LEAF = 0xb8f07a;
/** lamps in a ring, and lamps over a hooded mouth */
const ring = (x, y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const over = (x, y) => [[x - 92, y + 40], [x - 88, y - 40], [x, y - 138], [x + 88, y - 40], [x + 92, y + 40]];
export const level5 = makeLevel(HEAD, ({ on, wall, both, bump, pin, flipper, drain, chute, cup, floor, field, slots, lamps, toy }) => {
/** the two ways a chute's pipe goes down beside a table, and where it lets the poo out */
const left = (id, name, [x, y, r], o = {}, to = [150, 60]) => { chute(id, name, [x, y, r], [-0.42, -1], [[54, y + 110], [54, 900], [70, 1200], [130, 1370]], to, [0, 40], { hood: true, ...o }); lamps(id, [[x + 128, y + 60], [x + 126, y - 40], [x + 70, y - 116]], 5, { color: SKY }); };
const right = (id, name, [x, y, r], o = {}, to = [690, 60]) => { chute(id, name, [x, y, r], [0.42, -1], [[786, y + 110], [786, 900], [770, 1200], [710, 1370]], to, [0, 40], { hood: true, ...o }); lamps(id, [[x - 128, y + 60], [x - 126, y - 40], [x - 70, y - 116]], 5, { color: SKY }); };
/** lamps up both walls: a run climbs with the lick */
const sides = (y0, y1, n = 9) => { lamps('left', [[50, y0], [50, y1]], n); lamps('right', [[790, y0], [790, y1]], n); };
/** the bottom with one pair in the middle and a lane down each side */
const pair = (p, a, more, in_ = 90) => { both(wall, [[30, 806], [in_, 806 + (in_ - 30) * 0.43]]); both(wall, [[126, 930], [126, 1010], [214, 1070]]); both(wall, [[126, 1160], [126, 1290]]); both(wall, [[134, 1180], [326, 1262]]); flipper(p + '.L', 'L', 222, 1082, 1, a, more); flipper(p + '.R', 'R', 618, 1082, -1, a, more); };

/* ---- the fields of pins */
field(0, [even(100, 3), odd(186, 1, 5), even(272, 4)], { gold: [3], tulip: [420, 186] });
field(1, [odd(100, 3), even(186, 2, 5), odd(272, 1, 3)], { gold: [7] });
field(2, [even(100, 2, 5), odd(186, 3), even(272, 1, 3, 6), odd(358, 2, 4)], { gold: [9] });
field(3, [odd(100, 2, 4), even(186, 3)], { gold: [2] });
field(4, [even(100, 3, 4), odd(186, 2), even(272, 2, 5)], { gold: [5] });

/* ---- 1 The Loose Board: one pair. On the right wall the beetle: what comes near he rolls up it and heaves into the knothole, where no flipper throws */
on(0); pair('u', 164, V); wall([[413, 1240], [413, 1290]]);
toy('beetle', { id: 'u7', pay: 25, roll: 430, path: [[810, 550], [810, 460]], toss: [-405, -800] }); wall([[810, 300], [754, 324]]);
chute('u7', 'The Knothole', [470, 158, 56], [-0.9, -0.4], [[540, 70], [590, 250], [586, 700], [560, 1000], [440, 1370]], [420, 60], [0, 40], { hood: true, pay: 1000, push: 260, plate: [386, topOf(0) + 176] }); lamps('u7', [[566, 220], [590, 130], [540, 56], [450, 34], [370, 80]], 9, { color: AMBER });
left('u5', 'The Mouse Hole', [96, 600, 56], { push: 380, pay: 2500 }); chute('u6', 'The Gas Pipe', [560, 610, 46], [0, -1], [[640, 520], [660, 800], [770, 1000], [778, 1200], [762, 1370]], [762, 60], [0, 40], { hood: true, pay: 2500, push: 660 }); lamps('u6', [[470, 660], [472, 570], [560, 472], [648, 570]], 6, { color: SKY });
wall([[220, 372], [352, 336]]); toy('pill', { id: 'pill', path: [[228, 370], [344, 338]], times: 2 }); lamps('pill', ring(286, 350, 110, 12), 12, { color: LEAF });
bump(280, 760, 30); 
drain('u1', 'Left lane', 30, 118, 224); drain('u2', 'Left of the post', 337, 410, 330, [0, 60], { y: 1186 }); drain('u3', 'Right of the post', 410, 494, 580, [0, 60], { y: 1186 }); drain('u4', 'Right lane', 722, 810, 680); floor(118, 337, 494, 722); sides(1100, 760, 6);
toy('pegs', { id: 'bits', zone: [225, 440, 400, 570], n: 2, mix: { pearl: 1 } }); toy('pegs', { id: 'bits', zone: [640, 480, 730, 660], n: 3, mix: { kick: 1 } });

/* ---- 2 The Spider: two open holes, four whips. On the right she hangs and passes the poo to the cup on the left; over everything a cobweb before the best way out */
on(1); both(wall, [[30, 1030], [56, 1054]]); wall([[396, 1052], [412, 1016], [444, 1052]]); wall([[420, 1030], [420, 1290]]);
for (const [n, a, b] of [['1', 60, 392], ['2', 448, 780]]) { flipper('v.L' + n, 'L', a, 1068, 1, 72, { more: [34, 22] }); flipper('v.R' + n, 'R', b, 1068, -1, 72, { more: [34, 22] }); }
drain('v1', 'Left hole', 30, 412, 250); drain('v2', 'Right hole', 428, 810, 440);
left('v3', 'The Gnawed Hole', [96, 560, 46], { push: 600, pay: 2000 }); 
// The Vent looks at the wall: a roof from the wall over it, a shelf under it, so that only what comes off the spring on the wall goes in
chute('v4', 'The Vent', [664, 610, 58], [-1, -0.05], [[606, 550], [700, 520], [786, 690], [786, 900], [770, 1200], [710, 1370]], [690, 60], [0, 40], { pay: 2000, push: 90, plate: [724, topOf(1) + 450] }); wall([[810, 460], [606, 548]], { t: 18, kind: 'roof' }); wall([[606, 548], [606, 664], [690, 672]], { kind: 'roof' }); wall([[806, 510], [806, 760]], { kind: 'spring', t: 20, push: 400 }); lamps('v4', [[744, 720], [762, 640], [744, 560]], 5, { color: SKY });
chute('v5', 'Behind the Cobweb', [470, 262, 64], [0, -1], [[556, 190], [570, 400], [556, 700], [540, 1000], [560, 1370]], [560, 60], [0, 40], { hood: true, push: 300, pay: 4000 }); toy('hair', { id: 'v5', name: 'Cobweb gone!', a: [410, 300], b: [530, 300], len: 58, n: 9, pay: 15, bonus: 300 }); lamps('v5', over(470, 262), 9, { color: AMBER });
wall([[614, 264], [706, 284]]); toy('spider', { id: 'silk', pay: 25, times: 1, x: 646, y: 282, drop: 212, hold: 180, sense: 30, to: [210, 430], high: 12 }); cup('silk', 'The Thimble', 210, 430, [205, 20], { pay: 100, hold: 0.15, look: 'bucket' }); lamps('silk', ring(210, 430, 86, 9), 9, { color: LEAF });
toy('fly', { id: 'flies', path: [[300, 412], [400, 424], [400, 446], [300, 438]], n: 3, sec: 9, gap: 0.16, push: -4000, away: 60, pay: 30, all: 300 }); sides(1000, 740, 5); lamps('flies', [[300, 490], [350, 500], [400, 496]], 5, { color: LEAF });
toy('pegs', { id: 'bits', zone: [215, 540, 330, 680], n: 4, mix: { slow: 1, pearl: 1 } });
toy('pegs', { id: 'two', bonus: 0, pts: [[762, 150, 'split']] });

/* ---- 3 The Ant Farm: three open holes, six small ones. Two wheels, the lower one catches what the upper one lets go. On the left a lane stopped up with muck: dig it out and the way up it is open for the whole game */
on(2); both(wall, [[30, 1046], [48, 1062]]); for (const x of [290, 550]) { wall([[x - 20, 1060], [x - 6, 1030], [x + 20, 1060]]); wall([[x, 1046], [x, 1290]]); }
for (const [n, a, b] of [['1', 52, 268], ['2', 312, 528], ['3', 572, 788]]) { flipper('w.L' + n, 'L', a, 1076, 1, 62, V); flipper('w.R' + n, 'R', b, 1076, -1, 62, V); }
drain('w1', 'Left hole', 30, 282, 224); drain('w2', 'Middle hole', 298, 542, 420); drain('w3', 'Right hole', 558, 810, 608);
toy('wheel', { id: 'upper', name: 'The Big Wheel', x: 600, y: 400, n: 3, sec: 9, pay: 75, hold: 0.25 }); toy('wheel', { id: 'lower', name: 'The Under Wheel', x: 608, y: 735, n: 3, after: 'upper', pay: 75, hold: 0.25 }); lamps('upper', [[470, 320], [500, 262], [560, 232], [640, 232], [700, 262]], 7, { color: AMBER }); lamps('lower', [[730, 660], [744, 735], [730, 810]], 5, { color: AMBER });
wall([[210, 548], [210, 780]]); wall([[30, 478], [210, 548]]); chute('w4', 'The Blocked Lane', [118, 668, 84], [0, -1], [[56, 520], [54, 800], [70, 1200], [130, 1370]], [150, 60], [0, 40], { pay: 3000, push: 200, plate: [112, topOf(2) + 566] }); toy('gunk', { id: 'w4', name: 'Dug out!', a: [30, 785], b: [202, 785], thick: 62 }); lamps('w4', [[250, 750], [250, 540], [120, 462]], 9, { color: SKY });
chute('w5', 'The Root Cellar', [356, 720, 64], [0, -1], [[440, 600], [460, 800], [560, 1000], [690, 1370]], [690, 60], [0, 40], { hood: true, pay: 2000, push: 450 }); lamps('w5', [[276, 800], [276, 700], [362, 582], [454, 680], [456, 770]], 7, { color: SKY });
toy('fly', { id: 'flies', at: [340, 430], rx: 84, ry: 42, n: 3, sec: 7, eight: true, gap: 0.07, push: -4000, away: 60, pay: 30, all: 300 }); lamps('flies', ring(340, 430, 132, 12), 12, { color: LEAF });
toy('pegs', { id: 'bits', zone: [235, 350, 530, 590], n: 5, mix: { kick: 1, pearl: 1 } });
toy('pegs', { id: 'two', bonus: 0, pts: [[560, 190, 'split']] });

/* ---- 4 The Roots: a pair of whips. A plug on a chain between two bells, a nest walled in by a shell; once that is broken the beetle on the right wall puts the poo into it */
on(3); pair('x', 84, { more: [46, 30] }, 62);
drain('x1', 'Left lane', 30, 118, 224); drain('x2', 'Left of the post', 337, 404, 352, [0, 60], { y: 1186 }); drain('x3', 'Right of the post', 404, 494, 480, [0, 60], { y: 1186 }); drain('x4', 'Right lane', 722, 810, 608); wall([[407, 1240], [407, 1290]]); floor(118, 337, 494, 722);
chute('x5', 'The Root Hole', [430, 238, 72], [0, -1], [[500, 100], [520, 300], [556, 700], [540, 1000], [440, 1370]], [420, 60], [0, 40], { hood: true, push: 300, pay: 5000 }); lamps('x5', over(430, 238), 9, { color: AMBER });
chute('x6', 'The Burrow', [596, 660, 48], [0, -1], [[680, 560], [690, 800], [770, 1000], [770, 1200], [710, 1370]], [690, 60], [0, 40], { hood: true, pay: 4000, push: 620 }); lamps('x6', [[506, 700], [508, 620], [596, 522], [684, 620]], 6, { color: SKY });
toy('beetle', { id: 'nest', pay: 25, times: 1, roll: 430, path: [[810, 670], [810, 520]], to: [600, 300] }); cup('nest', 'The Nest', 600, 300, [-60, 260], { pay: 100, hold: 0.4, look: 'cave' }); lamps('nest', ring(600, 300, 128, 12), 12, { color: LEAF });
toy('pocket', { id: 'nook', x: 178, y: 620, hold: 0.5 }); lamps('nook', [[250, 690], [256, 620], [250, 550]], 5, { color: AMBER });
toy('rope', { id: 'bells', x: 230, y: 180, len: 150, r: 34, swing: 0.3, pay: 80, bell: 'both' }); lamps('bells', [[110, 160], [180, 126], [260, 130]], 7); sides(1000, 860, 4);
toy('shell', { id: 'nest', at: [600, 300], r: 78, n: 9, arc: [0.25, 1.25], gone: 1 }); toy('pegs', { id: 'bits', zone: [630, 420, 730, 560], n: 3, mix: { pearl: 1 } });

/* ---- 5 The Nest: the last pair, high over the five places to land. The beetle's ledge in the middle feeds the queen; a pipe at either side leads to the throne, the right one behind a cobweb */
on(4); both(wall, [[30, 780], [188, 838]]); flipper('y.L', 'L', 200, 850, 1, 160, V); flipper('y.R', 'R', 640, 850, -1, 160, V); pin([420, 1062, 16]);
slots(1130, [[30, 172, 500, 'Potty', 'potty', 0.92], [172, 330, 1500, 'Side bowl', 'toilet', 0.78], [330, 510, 5000, 'The Throne', 'throne', 1.12], [510, 662, 1500, 'Side bowl', 'toilet', 0.78], [662, 810, 500, 'Potty', 'potty', 0.92]].map(([x0, x1, points, n, bowl, k], i) => ({ id: ['outerL', 'sideL', 'centre', 'sideR', 'outerR'][i], x0, x1, points, name: n, bowl, k })));
chute('y6', 'The Left Tunnel', [96, 420, 53], [-0.42, -1], [[54, 520], [60, 900], [300, 1010]], [420, 1090], [0, 120], { to: 4, speed: 900, hood: true, pay: 2000, push: 420 }); lamps('y6', [[224, 480], [222, 380], [166, 304]], 5, { color: SKY });
chute('y7', 'The Right Tunnel', [744, 440, 53], [0.42, -1], [[786, 540], [780, 900], [540, 1010]], [420, 1090], [0, 120], { to: 4, speed: 900, hood: true, pay: 3000, push: 420 }); toy('hair', { id: 'y7', name: 'Cobweb gone!', a: [690, 482], b: [802, 482], len: 62, n: 8, pay: 15, bonus: 300 }); lamps('y7', [[616, 500], [618, 400], [674, 324]], 5, { color: SKY });
wall([[372, 368], [520, 346]]); toy('beetle', { id: 'queen', pay: 25, times: 1, roll: 430, path: [[380, 367], [512, 347]], to: [250, 160] }); cup('queen', 'The Queen', 250, 160, [160, 80], { pay: 100, hold: 0.2, look: 'cave' }); lamps('queen', ring(250, 160, 88, 10), 10, { color: AMBER });
toy('jelly', { id: 'eggs', x: 420, y: 560, r: 44 }); lamps('eggs', [[320, 600], [350, 640], [420, 660], [490, 640], [520, 600]], 7, { color: LEAF }); sides(760, 560, 7);
toy('pegs', { id: 'bits', zone: [270, 420, 570, 720], n: 4, mix: { kick: 1, pearl: 1 } });
});
