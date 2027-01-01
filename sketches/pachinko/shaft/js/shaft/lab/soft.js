// The try-out table of the soft things (../toys/soft.js): hair before a chute and across a lane, a trampoline over the middle way out (two saves a poo) with a cup above it, a plug on a chain between two bells, a jelly.
import { lab } from './base.js';
export default lab('soft', ({ both, wall, flipper, drain, floor, chute, cup, bump, lamps, toy }) => {
  both(wall, [[118, 900], [118, 1290]]); both(wall, [[118, 985], [196, 1040]]); both(wall, [[118, 1112], [196, 1152], [330, 1218], [330, 1290]]);
  flipper('z.L', 'L', 200, 1060, 1, 150); flipper('z.R', 'R', 640, 1060, -1, 150);
  drain('z1', 'Left lane', 30, 118, 224); drain('z2', 'The middle', 338, 502, 420, [0, 60], { y: 1280 }); drain('z3', 'Right lane', 722, 810, 608); floor(118, 330, 510, 722);
  toy('tramp', { a: [348, 1226], b: [492, 1226], saves: 2, push: -160 }); cup('over', 'The Top Shelf', 420, 640, [-160, 120], { look: 'bucket' });
  wall([[205, 650], [205, 540], [275, 490], [345, 540], [345, 650]]); chute('up', 'Hairy Pipe', [275, 585, 62], [0, -1], [[275, 520], [60, 480], [44, 1000]], [420, 46], [0, 60]); toy('hair', { id: 'hairy', a: [213, 640], b: [337, 640], len: 95, n: 10 }); lamps('hairy', [[180, 660], [180, 540], [275, 462], [370, 540], [370, 660]], 11);
  wall([[130, 330], [130, 440]]); toy('hair', { a: [38, 340], b: [122, 340], len: 100, n: 11, cross: true });
  toy('rope', { x: 590, y: 400, len: 130, bell: 'both' }); lamps('bells', [[470, 330], [590, 300], [710, 330]], 9);
  toy('jelly', { x: 688, y: 790, r: 44 }); bump(300, 200, 28); bump(560, 170, 28);
}, { plain: false });
