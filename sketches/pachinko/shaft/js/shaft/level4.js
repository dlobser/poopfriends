// Level 4, under the floor of a fair: wheels of cups, tin ducks, a carousel, a high striker, a coconut shy. How a level is written: js/shaft/layout.js; the parts: dev/r8-*.md. What it leans on: timing. Most of what pays
// goes to and fro or round, so the shot is not where but WHEN. Nothing that moves comes nearer than 72 to anything fixed (node dev/fair.mjs room).
import { makeLevel, topOf, pinsOf, even, odd } from './layout.js';
const HEAD = {
  id: 'fair', no: 4, name: 'The Fairground', under: 'Wait for it, then shoot', letter: 't', runs: true, tune: 'kitchen',
  tables: [
    { name: 'The Big Wheels', tip: 'Lob it in the top wheel: it falls into the next' },
    { name: 'The Duck Shoot', tip: 'Four whips, and ducks in the way of the top' },
    { name: 'The Carousel', tip: 'Six little ones, and cups that come round' },
    { name: 'The High Striker', tip: 'The trampoline throws it at the wheel' },
    { name: 'The Coconut Shy', tip: 'Knock the shell away, then ring the top' },
  ],
  floors: [
    { y: 0, look: 10, name: 'The Bowl', color: [206, 160, 78] }, { y: pinsOf(0), look: 5, name: 'The Big Wheels', color: [156, 84, 66] }, { y: pinsOf(1), look: 1, name: 'The Duck Shoot', color: [44, 118, 118] },
    { y: pinsOf(2), look: 2, name: 'The Carousel', color: [110, 150, 182] }, { y: pinsOf(3), look: 11, name: 'The High Striker', color: [122, 146, 152] }, { y: pinsOf(4), look: 6, name: 'The Coconut Shy', color: [104, 82, 116] },
  ],
  snacks: [[[420, 760], [240, 760]], [[420, 760], [600, 800]], [[420, 820], [330, 760]], [[560, 300], [420, 760]], [[300, 640], [540, 640]]],
  secrets: { catch: 'The catch: hold one up, let it lie, let go, shoot', row: 'Three chutes in a row', duck: 'Over the ducks and out at the top', bell: 'The High Striker: right to the top', nut: 'Inside the coconut', five: 'Five chutes in one drop' }, finds: { q4: 'duck', s5: 'bell', t7: 'nut' },
};
/** a string of lamps hung from hook to hook */
const swag = (y, ...xs) => xs.flatMap((x, i) => (i ? [[(x + xs[i - 1]) / 2, y + 30], [x, y]] : [[x, y]]));
const SKY = 0x8fe6ff, AMBER = 0xffb46a, LIME = 0xb8f07a, V = { vary: { len: [0.95, 1.2], tilt: 0.07 } };
/** points round a middle, from one part of a turn to another (0 right, 0.25 down, 0.5 left, 0.75 up) */
const arc = (x, y, r, a = 0, b = 1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI * 2; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
export const level4 = makeLevel(HEAD, ({ on, wall, both, bump, pin, flipper, drain, chute, floor, field, slots, toy, lamps }) => {
/* ---- the fields of pins */
field(0, [even(100, 2), odd(186, 3), even(272), odd(358, 2)], { gold: [3], tulip: [420, 186] });
field(1, [odd(100, 2, 4), even(186, 1, 5), odd(272), even(358, 3)], { gold: [6] });
field(2, [even(100, 5), odd(186, 2), even(272), odd(358, 4)], { gold: [11] });
field(3, [odd(100, 3), even(186, 2, 5), odd(272), even(358)], { gold: [4] });
field(4, [even(100, 3), odd(186, 3), even(272, 2, 5), odd(358)], { gold: [8] });

/* ---- 1 The Big Wheels: two wheels of cups, one above the other on the right: a lob from the left flipper goes into the top one, which lets it go over the lower one. Out of that it falls on the right flipper, which shoots at the chute across */
on(0);
both(wall, [[126, 940], [126, 1010], [214, 1070]]); both(wall, [[126, 1160], [126, 1290]]); wall([[136, 1188], [287, 1259]], { t: 32 }); wall([[704, 1188], [520, 1266]], { t: 32 }); wall([[400, 1240], [400, 1290]]);
flipper('p.L', 'L', 222, 1082, 1, 164, { ...V, phi: [-0.47, 0.46] }); flipper('p.R', 'R', 618, 1082, -1, 164, { ...V, phi: [-0.47, 0.46] });
drain('p1', 'Left lane', 30, 118, 224); drain('p2', 'Left of the post', 304, 400, 352, [0, 60], { y: 1186 }); drain('p3', 'Right of the post', 400, 494, 480, [0, 60], { y: 1186 }); drain('p4', 'Right lane', 722, 810, 704); floor(118, 304, 494, 722);
toy('wheel', { id: 'big', name: 'The Big Wheel', x: 606, y: 436, n: 3, sec: 9, hold: 0.22 }); toy('wheel', { id: 'small', name: 'The Under Wheel', x: 606, y: 763, n: 3, hold: 0.22, after: 'big' });
chute('p5', 'The Ticket Window', [94, 540, 56], [-0.5, -1], [[56, 640], [60, 860], [70, 1200], [130, 1370]], [150, 60], [0, 40], { hood: true, pay: 1500 });
chute('p6', 'The Helter Skelter', [318, 372, 58], [0, -1], [[240, 300], [214, 420], [220, 800], [330, 1200], [560, 1370]], [600, 60], [0, 40], { hood: true, push: 260, pay: 2000 });
toy('pegs', { id: 'pair', pts: [[200, 190, 'split'], [460, 230, 'split'], [620, 190, 'split']], pick: 2, name: 'Two for one' }); toy('pegs', { id: 'skittles', zone: [90, 70, 750, 250], n: 5, mix: { kick: 1 }, name: 'All the skittles!' });
lamps('big', arc(606, 440, 158, 0.44, 0.94), 13, { color: AMBER }); lamps('small', arc(606, 768, 158, 0.34, 0.62), 8, { color: AMBER }); lamps('p6', [[274, 258], [318, 242], [362, 258]], 4, { color: SKY }); lamps('left', [[150, 890], [150, 720]], 5); lamps('flags1', swag(36, 50, 235, 420), 11, { color: LIME }); lamps('right', [[788, 900], [788, 200]], 15);

/* ---- 2 The Duck Shoot: two open slots, four whips. Two rows of tin ducks go to and fro under the way out at the very top, which only the end of a whip gets to: shoot the ducks away, or shoot between them */
on(1);
both(wall, [[30, 1030], [56, 1054]]); wall([[400, 1052], [421, 1016], [440, 1052]]); wall([[420, 1024], [420, 1050], [420, 1290]]);
for (const [id, x, d, phi] of [['L1', 60, 1, [-0.18, 0.34]], ['R1', 392, -1, [-0.3, 0.62]], ['L2', 448, 1, [-0.3, 0.62]], ['R2', 780, -1, [-0.18, 0.34]]]) flipper('q.' + id, id[0], x, 1068, d, 72, { more: [34, 22], phi });      // phi: a shot of the two outer ones turns more slowly along the bar: the way out at the top is theirs
drain('q1', 'Left slot', 30, 412, 300); drain('q2', 'Right slot', 428, 810, 540);
chute('q3', 'The Shooting Range', [748, 600, 42], [0.5, -1], [[784, 690], [784, 860], [770, 1200], [710, 1370]], [690, 60], [0, 40], { hood: true, pay: 2000 });
chute('q4', 'Top Prize', [420, 112, 70], [0, -1], [[330, 60], [290, 200], [284, 700], [290, 1000], [400, 1370]], [420, 60], [0, 40], { hood: true, push: 200, pay: 3000 });
toy('rail', { id: 'ducks', name: 'All the ducks', path: [[150, 250], [690, 250]], sec: 9, carry: 'plate', n: 2, gap: 330 }); toy('rail', { id: 'ducklings', name: 'Both ducklings', path: [[345, 390], [495, 390]], sec: 7, carry: 'plate', n: 2, gap: 90 });
toy('pocket', { id: 'booth', x: 178, y: 560 });
toy('rope', { id: 'bag', x: 424, y: 480, len: 84, swing: 0.7, bell: 'both' }); toy('pegs', { id: 'hoops', zone: [270, 640, 620, 860], n: 5, mix: { pearl: 1 }, name: 'All the hoops!' });
lamps('q4', arc(420, 104, 102, 0.11, 0.39), 6, { color: SKY }); lamps('ducks', [[90, 212], [250, 212]], 5, { color: LIME }); lamps('ducks', [[510, 212], [700, 212]], 5, { color: LIME }); lamps('ducklings', [[322, 352], [618, 352]], 9, { color: LIME }); lamps('booth', [[250, 490], [256, 560], [250, 630]], 5, { color: AMBER }); lamps('left', [[52, 1000], [52, 830]], 5); lamps('right', [[750, 1000], [750, 720]], 7);

/* ---- 3 The Carousel: three open slots, six small ones. Four cups go round in the middle: the outer flippers lob into them, past the ring and down on it from above, and the chute at the side is the nearer shot; the two in the middle shoot across. Pegs split the poo */
on(2);
both(wall, [[30, 1046], [48, 1062]]); for (const x of [290, 550]) { wall([[x - 20, 1060], [x - 6, 1030], [x + 20, 1060]]); wall([[x, 1046], [x, 1290]]); }
for (const [n, a, b] of [['1', 52, 268], ['2', 312, 528], ['3', 572, 788]]) { flipper('r.L' + n, 'L', a, 1076, 1, 70, { vary: { len: [0.95, 1.08], tilt: 0.05 }, a: [0.38, -0.5], phi: n === '2' ? [0, 0.1] : [-0.04, 0.22] }); flipper('r.R' + n, 'R', b, 1076, -1, 70, { vary: { len: [0.95, 1.08], tilt: 0.05 }, a: [0.38, -0.5], phi: n === '2' ? [0, 0.1] : [-0.04, 0.22] }); }
drain('r1', 'Left slot', 30, 282, 224); drain('r2', 'Middle slot', 298, 542, 420); drain('r3', 'Right slot', 558, 810, 608);
const RING = arc(0, 0, 1, 0, 1, 24).slice(0, 24).map(([x, y]) => [420 + x * 109, 480 + y * 109]);      // two flocks on one ring, turn about: one lets go to the left, the other to the right, so what is had in the middle comes down in the slot at the side
for (const [id, name, phase, vx] of [['swans', 'Both white swans', 0, -220], ['geese', 'Both grey geese', 0.25, 220]]) toy('rail', { id, name, path: RING, closed: true, sec: 18, phase, carry: 'cup', n: 2, hold: 0.22, pay: 100, bonus: 300, out: [vx, 40] });
chute('r4', 'The Lost Children', [94, 540, 50], [-0.5, -1], [[56, 640], [56, 860], [70, 1200], [130, 1370]], [150, 60], [0, 40], { hood: true, push: 250, pay: 4000 });
chute('r5', 'The Cash Box', [746, 540, 50], [0.5, -1], [[784, 620], [784, 860], [770, 1200], [660, 1370]], [600, 60], [0, 40], { hood: true, push: 250, pay: 4000 });
toy('pegs', { id: 'twins', pts: [[130, 240, 'split'], [710, 240, 'split'], [290, 150, 'split'], [550, 150, 'split']], pick: 1 }); toy('pegs', { id: 'darts', zone: [90, 60, 750, 150], n: 4, mix: { kick: 1 }, name: 'All the darts!' });
lamps('swans geese', arc(420, 480, 186, 0.06, 0.44), 11, { color: AMBER }); /* in the mouth of every slot, and up to the ring */ for (const x of [161, 420, 679]) lamps('lane' + x, [[x - 58, 930], [x, 980], [x + 58, 930]], 5, { color: SKY }); for (const [id, x] of [['r4', 236], ['r5', 604]]) lamps(id, [[x, 870], [x + (420 - x) * 0.1, 740]], 4, { color: AMBER }); lamps('flags3', swag(36, 50, 200, 350), 9, { color: LIME }); lamps('flags3', swag(36, 490, 620), 5, { color: LIME });

/* ---- 4 The High Striker: a trampoline on the left throws up into a wheel that rides to and fro on a rail. A whip each side, one higher than the other, and the bell at the very top for them. On the right a pocket goes up and down */
on(3);
wall([[126, 850], [126, 928], [214, 984]]); flipper('s.L', 'L', 222, 996, 1, 94, { more: [48, 30], phi: [-0.14, 0.66] }); wall([[714, 930], [714, 994], [626, 1048]]); flipper('s.R', 'R', 618, 1060, -1, 94, { more: [48, 30], phi: [-0.58, 0.5] });
both(wall, [[126, 1160], [126, 1290]]); wall([[136, 1188], [267, 1253]], { t: 32 }); wall([[704, 1188], [520, 1266]], { t: 32 }); wall([[368, 1240], [368, 1290]]);
drain('s1', 'Left lane', 30, 118, 224); drain('s2', 'Left of the post', 284, 368, 336, [0, 60], { y: 1186 }); drain('s3', 'Right of the post', 368, 494, 480, [0, 60], { y: 1186 }); drain('s4', 'Right lane', 722, 810, 608); floor(118, 284, 494, 722);
wall([[30, 590], [92, 628]]); toy('tramp', { id: 'tramp', a: [113, 740], b: [262, 740], lean: 120, push: 150, saves: 2, v: 1080 }); toy('wheel', { id: 'chairs', name: 'The Flying Chairs', x: 342, y: 440, n: 3, sec: 8, hold: 0.22, rail: { path: [[305, 440], [380, 440]], sec: 13 } });
chute('s5', 'The Bell', [738, 168, 54], [0.5, -1], [[784, 250], [690, 330], [610, 520], [570, 760], [550, 1040], [440, 1370]], [420, 60], [0, 40], { hood: true, push: 200, pay: 3000 });
chute('s6', 'The Dodgem Gate', [748, 600, 48], [0.5, -1], [[784, 700], [784, 880], [770, 1200], [710, 1370]], [690, 60], [0, 40], { hood: true, pay: 2000 });
toy('pegs', { id: 'flags', zone: [60, 80, 480, 250], n: 4, mix: { kick: 1 }, name: 'All the flags!' });
lamps('s5', [[650, 262], [594, 176], [640, 92]], 7, { color: SKY }); lamps('chairs', [[150, 250], [360, 272], [570, 250]], 11, { color: AMBER }); lamps('flags4', swag(36, 230, 380, 530), 9, { color: SKY }); lamps('tramp', [[150, 800], [225, 800]], 4, { color: LIME }); lamps('chairs', [[330, 960], [392, 640]], 8, { color: AMBER }); lamps('s6', [[618, 960], [668, 794]], 5, { color: SKY }); lamps('post', [[392, 1120], [428, 1060]], 4, { color: LIME }); lamps('tramp', [[60, 540], [60, 260]], 7, { color: LIME }); lamps('right', [[738, 890], [738, 710]], 7);

/* ---- 5 The Coconut Shy: a pair over the toilets. The best way out is at the top in a shell of tiles; a cup goes up and down, a bag on a rope swings between two bells */
on(4);
both(wall, [[30, 766], [196, 841]]); flipper('t.L', 'L', 208, 853, 1, 170, { ...V, phi: [-0.58, 0.48] }); flipper('t.R', 'R', 632, 853, -1, 170, { ...V, phi: [-0.58, 0.48] }); pin([432, 1046, 28]);
slots(1130, [[30, 172, 500, 'Potty', 'potty', 0.92], [172, 330, 1500, 'Side bowl', 'toilet', 0.78], [330, 510, 5000, 'The Throne', 'throne', 1.12], [510, 662, 1500, 'Side bowl', 'toilet', 0.78], [662, 810, 500, 'Potty', 'potty', 0.92]].map(([x0, x1, points, n, bowl, k], i) => ({ id: ['outerL', 'sideL', 'centre', 'sideR', 'outerR'][i], x0, x1, points, name: n, bowl, k })));
chute('t6', 'The Log Flume', [95, 420, 49], [-0.5, -1], [[56, 520], [60, 900], [300, 1010]], [420, 1090], [0, 120], { to: 4, speed: 900, hood: true, pay: 2000 });
chute('t7', 'The Coconut', [420, 190, 50], [0, -1], [[330, 130], [250, 250], [262, 700], [300, 960]], [420, 1090], [0, 120], { to: 4, speed: 900, hood: true, push: 370, pay: 3000, plate: [556, topOf(4) + 186] });
toy('shell', { id: 'shell', at: [420, 190], r: 78, n: 3, arc: [-0.02, 0.52], pay: 50, bonus: 300 });
toy('rail', { id: 'lift', path: [[270, 340], [270, 560]], sec: 8, carry: 'cup', hold: 0.22, pay: 200 }); wall([[810, 184], [626, 284]]); toy('rail', { id: 'ghost', path: [[676, 420], [676, 560]], sec: 7, carry: 'pocket', side: 1, pad: {}, pay: 300 });
toy('pegs', { id: 'nuts', zone: [60, 70, 780, 142], n: 4, mix: { kick: 1 }, name: 'All the nuts!' });
lamps('t7 shell', arc(420, 190, 122, 0.07, 0.47), 9, { color: SKY }); lamps('left', [[106, 740], [106, 520]], 6); lamps('flags5', swag(36, 50, 200, 350), 9, { color: LIME }); lamps('flags5', swag(36, 490, 620), 5, { color: LIME }); lamps('right', [[788, 740], [788, 620]], 4); lamps('ghost', [[604, 390], [604, 610]], 7, { color: AMBER }); lamps('lift', [[204, 360], [204, 560]], 5, { color: LIME });
});
