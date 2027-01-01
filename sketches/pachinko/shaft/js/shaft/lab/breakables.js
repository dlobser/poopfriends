// Everything that breaks, on one table (js/shaft/toys/breakables.js; dev/toy-breakables.mjs plays it).
import { lab } from './base.js';
export default lab('breakables', ({ wall, chute, cup, target, gate, toy, lamps }) => {
  // a funnel under the pins with its throat stopped up: a poo that only falls lands on it
  wall([[30, 250], [140, 320], [140, 390]]); wall([[330, 250], [240, 320], [240, 390]]); toy('gunk', { id: 'throat', a: [148, 350], b: [232, 350], thick: 84 });
  // a lane up to a chute, stopped up from below: a shot's work
  wall([[676, 170], [676, 430]]); wall([[676, 170], [810, 130]]); chute('z.C', 'Up the lane', [744, 262, 52], [0, -1], [[744, 130]], [420, 60], [0, 60]); toy('gunk', { id: 'lane', a: [684, 400], b: [810, 400], thick: 78 });
  // a plate in a shell opens the gate in front of a cup
  target(430, 250, 'z.g'); gate('z.g', 'The flap', [30, 600], [122, 660]); cup('z.cup', 'The hole', 84, 730, [330, -620]); toy('shell', { id: 'shell', at: [430, 250], r: 66, gone: 1 });
  // a clump round a cup
  cup('z.cup2', 'The nest', 212, 552, [300, -640]); toy('gunk', { id: 'nest', at: [212, 552], r: 104, hole: 44 });
  // a line of pegs along the way a shot goes (dev/toy-breakables.mjs line=z.L,0.55 prints it), a knob or two, and a handful of pegs anywhere. What is placed by luck comes last: it keeps clear of what is there
  toy('pegs', { id: 'rake', pts: [[327, 815], [330, 747], [332, 683], [335, 624], [338, 564], [341, 505], [344, 446]], mix: { pearl: 1 }, name: 'Clean sweep!' });
  toy('knobs', { zone: [560, 640, 800, 960], n: 2 });
  toy('pegs', { id: 'bits', zone: [430, 400, 800, 900], n: 6, stay: true, mix: { kick: 1, slow: 1, split: 1, pearl: 1 } });
  lamps('throat', [[60, 440], [330, 440]], 7); lamps('lane', [[650, 180], [650, 430]], 7); lamps('rake', [[300, 820], [360, 500]], 8); lamps('shell', [[350, 160], [430, 140], [510, 160]], 7);
});
