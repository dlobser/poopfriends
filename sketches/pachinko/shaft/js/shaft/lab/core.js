// The core builder's own try-out tables (CONTRACT.md 7.3). Table 1: three open slots at the bottom, six small flippers, each another length and slope every game; hooded chutes; a peg that splits the poo.
// Table 2 (?lab=core&table=2): two open slots, four whips, and a chute at the very top that only the end of a whip gets to. dev/toy-core.mjs plays them.
import { lab } from './base.js';
import { TOYS } from '../toys/index.js';
const core = lab('core', ({ on, wall, both, bump, flipper, drain, chute, lamps, toy }) => {
  const V = { vary: { len: [0.85, 1.2], tilt: 0.12 } };
  both(wall, [[30, 1046], [48, 1062]]); for (const x of [290, 550]) { wall([[x - 20, 1060], [x - 6, 1030], [x + 20, 1060]]); wall([[x, 1046], [x, 1290]]); }
  for (const [n, a, b] of [['1', 52, 268], ['2', 312, 528], ['3', 572, 788]]) { flipper('z.L' + n, 'L', a, 1076, 1, 62, V); flipper('z.R' + n, 'R', b, 1076, -1, 62, V); }
  drain('q1', 'Left slot', 30, 282, 224); drain('q2', 'Middle slot', 298, 542, 420); drain('q3', 'Right slot', 558, 810, 608);
  chute('q4', 'Left hood', [92, 420, 44], [-0.5, -1], [[56, 520], [56, 800], [70, 1200], [130, 1370]], [150, 60], [0, 40], { hood: true });
  chute('q5', 'Top hood', [420, 400, 46], [0, -1], [[500, 300], [548, 480], [420, 800], [420, 1100], [420, 1370]], [420, 60], [0, 40], { hood: true, pay: 1500 });
  chute('q6', 'Right hood', [748, 560, 44], [0.5, -1], [[784, 640], [784, 900], [770, 1200], [710, 1370]], [690, 60], [0, 40], { hood: true });
  bump(250, 620, 28); bump(590, 420, 28); lamps('q5', [[330, 470], [420, 300], [510, 470]], 11); if (TOYS.pegs) toy('pegs', { pts: [[420, 170, 'split'], [250, 300, 'split'], [640, 700, 'split']] });
  on(1);
  both(wall, [[30, 1030], [56, 1054]]); wall([[396, 1052], [412, 1016], [444, 1052]]); wall([[420, 1030], [420, 1290]]);
  for (const [n, a, b] of [['1', 60, 392], ['2', 448, 780]]) { flipper('y.L' + n, 'L', a, 1068, 1, 72, { more: [34, 22] }); flipper('y.R' + n, 'R', b, 1068, -1, 72, { more: [56] }); }
  drain('yA', 'Left slot', 30, 412, 300); drain('yB', 'Right slot', 428, 810, 540);
  chute('yC', 'The very top', [420, 90, 50], [0, -1], [[500, 60], [560, 250], [556, 700], [540, 1000], [440, 1370]], [420, 60], [0, 40], { hood: true, push: 200, pay: 2000 }); chute('yD', 'Left hood', [92, 480, 44], [-0.5, -1], [[56, 580], [56, 800], [70, 1200], [130, 1370]], [150, 60], [0, 40], { hood: true });
}, { plain: false });
core.runs = true;
export default core;
