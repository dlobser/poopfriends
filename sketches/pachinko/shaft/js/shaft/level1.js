// Level 1, the house: from the bowl down through the bathroom's walls to the toilets. How a level is written: js/shaft/layout.js
import { makeLevel, topOf, pinsOf, even, odd, XL, XR, CX, ROLLS, SOAP, BOTTLE, JARS } from './layout.js';
const HEAD = {
  id: 'house', no: 1, name: 'The House', under: 'Bathroom to basement', letter: 'e',
  tables: [
    { name: 'The Splash', tip: 'Two flippers, two kickers' },
    { name: 'The Staircase', tip: 'Three steps down the left, one arm on the right' },
    { name: 'Upstairs, Downstairs', tip: 'A small pair above, a small pair below, five holes' },
    { name: 'Back to Back', tip: 'An island with two backs' },
    { name: 'The Long Arm', tip: 'Either hand lifts the arm' },
  ],
  /* what the walls are made of (js/render/rooms.js; a room as tall as nothing is left out). look: which of its walls */
  floors: [
    { y: 0, look: 0, name: 'The Bowl', color: [150, 176, 172] }, { y: pinsOf(0), look: 1, name: 'The Splash', color: [44, 118, 118] }, { y: pinsOf(1), look: 2, name: 'The Staircase', color: [110, 150, 182] },
    { y: pinsOf(2), look: 3, name: 'Upstairs, Downstairs', color: [150, 108, 78] }, { y: pinsOf(3), look: 5, name: 'Back to Back', color: [156, 84, 66] }, { y: pinsOf(4), look: 7, name: 'The Long Arm', color: [108, 136, 72] },
    { y: topOf(4) + 1100, look: 8, name: 'The Bowls', color: [78, 88, 110] },
  ],
  /* snacks: where they may appear, a few on every table; one of them is out on each table for each poo */
  snacks: [[[420, 760], [330, 300], [560, 660]], [[620, 760], [420, 420], [300, 560]], [[420, 440], [640, 760], [180, 700]], [[230, 330], [610, 330], [240, 820]], [[420, 640], [250, 330], [620, 860]]],
  /* things worth finding out, and the ways out that find them */
  secrets: { catch: 'The catch: hold one up, let it lie, let go, shoot', row: 'Three chutes in a row', skip: 'The Long Drop: straight past a table', island: 'Up through the island', royal: 'The Royal Flush, over the throne', five: 'Five chutes in one drop' }, finds: { d7: 'island', e6: 'royal' },
};
export const level1 = makeLevel(HEAD, ({ on, wall, soft, spring, both, pin, pins2, bump, flipper, cup, stack, drain, chute, floor, part, field, slots }) => {
/* ---- the fields of pins: above the first table and between every two */
field(0, [odd(100, 2, 3), even(186, 1), odd(272), even(358)], { gold: [12], tulip: [420, 100] });
field(1, [odd(100), even(186), odd(272, 2), even(358)], { gold: [7], tulip: [309, 272] });
field(2, [even(100), odd(186), even(272, 4), odd(358)], { gold: [10] });
field(3, [odd(100, 2, 3), even(186, 1), odd(272), even(358, 3)], { gold: [3], tulip: [364, 100] });
field(4, [odd(100, 2), even(186), odd(272, 5), even(358)], { gold: [6], tulip: [643, 272] });

/* ---- 1 The Splash: a pair at the bottom, two kickers above it. Chutes in both walls: each flipper reaches the one across */
on(0);
both(wall, [[126, 850], [126, 1002], [206, 1074]]); both(wall, [[134, 1186], [346, 1262]]); both(wall, [[126, 1186], [126, 1290]]);
flipper('a.L', 'L', 214, 1085, 1, 172); flipper('a.R', 'R', 626, 1085, -1, 172);
both(spring, [[206, 742], [250, 846]], 26);
bump(420, 300, 42); pin([420, 500, 18]); bump(290, 440, 26); bump(550, 440, 26); both(wall, [[XL, 716], [74, 744]]);
stack('rolls', 'Loo rolls', 420, 640, 46, 84, ROLLS(84), { peg: 12 }); cup('plug', 'The Plughole', 700, 330, [-300, -160], { look: 'plug' }); 
drain('a1', 'Left lane', 30, 118, 96); drain('a2', 'Left of the post', 346, 420, 224, [-30, 60], { y: 1186 }); drain('a3', 'Right of the post', 420, 494, 480, [0, 60], { y: 1186 }); drain('a4', 'Right lane', 722, 810, 576, [-60, 60]); wall([[420, 1240], [420, 1290]]);
chute('a5', 'The Overflow', [106, 530, 58], [-0.55, -1], [[62, 640], [76, 900], [80, 1200], [150, 1370]], [196, 50], [0, 60], { push: 430 });
chute('a6', 'The Soap Dish', [734, 530, 58], [0.55, -1], [[778, 640], [764, 900], [764, 1200], [720, 1370]], [744, 90], [-60, 60], { push: 430 });
floor(118, 346, 494, 722);

/* ---- 2 The Staircase: three flippers one below the other, the poo steps from each to the next. One arm on the right. The gap at the bottom has a post in it: two ways down the middle */
on(1);
wall([[126, 330], [126, 402]]); wall([[126, 598], [126, 640], [204, 682]]); wall([[126, 862], [284, 944]]); wall([[126, 820], [126, 1290]]);
flipper('b.1', 'L', 132, 424, 1, 160); flipper('b.2', 'L', 212, 692, 1, 160); flipper('b.3', 'L', 294, 954, 1, 168); flipper('b.R', 'R', 712, 954, -1, 168);
wall([[718, 768], [718, 940]]); wall([[XR, 640], [752, 676]]); wall([[718, 1130], [718, 1290]]); wall([[504, 1150], [504, 1290]]); wall([[134, 1180], [330, 1262]]);
pin([200, 180]); stack('soap', 'Soap', 580, 154, 52, 68, SOAP, { peg: 12 }); wall([[XL, 218], [76, 248]]); wall([[XR, 235], [758, 268]]); bump(640, 350, 30); bump(570, 470, 26); cup('sock', 'The Lost Sock', 716, 384, [-280, -240], { look: 'sock' });
part({ id: 'seesaw', kind: 'tip', auto: true, x: 560, y: 640, len: 120, a: [-0.34, 0.34] });
drain('b1', 'Behind the stairs', 30, 118, 160); drain('b2', 'Left of the post', 334, 496, 256); drain('b3', 'Right of the post', 512, 710, 480); drain('b4', 'Right lane', 726, 810, 576);
chute('b5', 'The Laundry Chute', [748, 560], [0.6, -1], [[782, 650], [770, 900], [764, 1200], [650, 1360]], [560, 50], [-40, 40]);
chute('b6', 'The Airing Cupboard', [404, 146, 48], [0.3, -1], [[560, 90], [640, 260], [640, 700], [620, 1100], [330, 1370]], [290, 60], [0, 40], { pay: 1500 });
floor(118, 334, 496, 512, 710, 726);

/* ---- 3 Upstairs, Downstairs: a small pair guards the upper half, a small pair the lower. Five holes. Behind the wheel is the way past a whole table */
on(2);
wall([[166, 474], [252, 550]]); wall([[674, 474], [588, 550]]); flipper('c.uL', 'L', 260, 560, 1, 118, { v: 1150 }); flipper('c.uR', 'R', 580, 560, -1, 118, { v: 1150 });
both(wall, [[126, 960], [126, 1290]]); both(wall, [[240, 1000], [240, 1290]]); flipper('c.L', 'L', 250, 1060, 1, 124, { v: 1420 }); flipper('c.R', 'R', 590, 1060, -1, 124, { v: 1420 });
both(wall, [[248, 1190], [352, 1262]]);
part({ id: 'wheel', kind: 'cross', x: 488, y: 300, len: 80, rate: 1.4 });
pin([250, 260]); stack('bottle', 'Mystery bottle', 650, 134, 30, 68, BOTTLE(68, 0x9a6fc4), { peg: 12, glass: 1 }); bump(696, 320, 28); both(wall, [[XL, 820], [76, 850]]); bump(420, 745, 30); bump(150, 700, 28); cup('mouse', 'The Mouse Parlour', 270, 720, [220, -280], { look: 'mouse' });
drain('c1', 'Far left', 30, 118, 96); drain('c2', 'Beside the left one', 134, 232, 288); drain('c3', 'Down the middle', 352, 488, 384); drain('c4', 'Beside the right one', 608, 706, 608); drain('c5', 'Far right', 722, 810, 768);
chute('c6', 'The Mouse Hole', [98, 190], [-0.7, -1], [[56, 280], [70, 600], [76, 1200], [150, 1370]], [200, 60], [0, 40], { pay: 1500 });
chute('c7', 'The Bucket Lift', [748, 700], [0.6, -1], [[782, 790], [768, 1000], [764, 1240], [680, 1370]], [640, 60], [0, 40]);
chute('c8', 'The Long Drop', [396, 100, 48], [0, -1], [[510, 66], [600, 190], [610, 800], [610, 1300], [610, 1700], [610, 2300], [610, 3000], [560, 3260]], [490, 60], [0, 40], { to: 4, pay: 3000, speed: 1500 });
floor(118, 134, 232, 352, 488, 608, 706, 722);

/* ---- 4 Back to Back: an island with a flipper on each side of it, facing the walls. Under them two half tables with one flipper each. On the island the blowhole */
on(3);
wall([[332, 566], [332, 420], [412, 356], [508, 420], [508, 566]]);  wall([[332, 566], [420, 600], [508, 566]]); wall([[420, 880], [420, 1290]]);
flipper('d.iL', 'L', 326, 578, -1, 134); flipper('d.iR', 'R', 514, 578, 1, 134);
both(wall, [[XL, 340], [56, 362]]); both(wall, [[126, 850], [126, 990]]); both(wall, [[XL, 716], [88, 750]]); both(wall, [[126, 1160], [126, 1290]]); flipper('d.L', 'L', 132, 1004, 1, 184); flipper('d.R', 'R', 708, 1004, -1, 184);
part({ id: 'blow', kind: 'jet', auto: true, x: CX, y: 350, zone: [350, 40, 490, 340], v: [0, -640], every: 2.4, blow: 0.45 });
pins2([130, 180]); pin([570, 830]); stack('jars', 'Pickle jars', 270, 786, 46, 64, JARS, { peg: 12, glass: 1 }); bump(290, 260, 28); bump(550, 260, 28); cup('teapot', 'The Teapot', 420, 160, [-240, -120], { look: 'teapot' });
drain('d1', 'Left lane', 30, 118, 224); drain('d2', 'Left half', 134, 412, 288); drain('d3', 'Right half', 428, 706, 448); drain('d4', 'Right lane', 722, 810, 608);
chute('d5', 'The Cat Flap', [96, 300, 34], [-0.5, -1], [[54, 390], [70, 700], [76, 1200], [130, 1370]], [170, 60], [0, 40], { push: 470 });
chute('d6', 'The Steam Pipe', [744, 300, 34], [0.5, -1], [[786, 390], [770, 700], [764, 1200], [710, 1370]], [670, 60], [0, 40], { push: 470 });
chute('d7', 'Up the Island', [420, 690, 28], [0, -1], [[420, 600], [440, 520], [520, 700], [520, 1100], [440, 1370]], [420, 60], [0, 40], { pay: 1500, push: 620 });
floor(118, 134, 706, 722);

/* ---- 5 The Long Arm: one arm over the toilets, two tiny flippers up at the sides. Both chutes end over the throne */
on(4);
flipper('e.L', 'L', 126, 470, 1, 100, { v: 1100 }); flipper('e.R', 'R', 714, 470, -1, 100, { v: 1100 }); both(wall, [[118, 380], [118, 456]]);
wall([[XR, 690], [792, 702]]); wall([[164, 740], [164, 866]]); flipper('e.arm', 'B', 172, 880, 1, 366, { a: [0.27, -0.30], v: 1300, phi: [-0.5, 0.8] });
pin([580, 210]); wall([[XL, 254], [58, 276]]); stack('jam', 'Jam', 260, 166, 46, 64, JARS, { peg: 12, glass: 1 }); bump(588, 600, 34); bump(480, 720, 24); cup('cave', 'The Grotto', 640, 330, [-260, -200], { look: 'cave' });
slots(1130, [     // x0, x1: between the posts
  { id: 'outerL', x0: 30, x1: 172, points: 500, name: 'Potty', bowl: 'potty', k: 0.92 },
  { id: 'sideL', x0: 172, x1: 330, points: 1500, name: 'Side bowl', bowl: 'toilet', k: 0.78 },
  { id: 'centre', x0: 330, x1: 510, points: 5000, name: 'The Throne', bowl: 'throne', k: 1.12 },
  { id: 'sideR', x0: 510, x1: 662, points: 1500, name: 'Side bowl', bowl: 'toilet', k: 0.78 },
  { id: 'outerR', x0: 662, x1: 810, points: 500, name: 'Potty', bowl: 'potty', k: 0.92 },
]);
chute('e6', 'The Royal Flush', [420, 130, 50], [0, -1], [[330, 80], [250, 200], [262, 700], [300, 960]], [420, 1080], [0, 120], { to: 4, pay: 1500, speed: 900 });
chute('e7', 'The Tradesman', [748, 640], [0.6, -1], [[784, 730], [700, 900], [560, 1010]], [420, 1080], [0, 120], { to: 4, speed: 900 });
});
