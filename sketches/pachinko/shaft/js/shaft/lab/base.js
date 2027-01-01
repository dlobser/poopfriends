// A table for trying things on. A lab file (js/shaft/lab/<name>.js) does `export default lab('<name>', (kit) => { ... })` and writes table 1 in the table's own
// numbers (x 30 .. 810, y 0 .. 1290), with the same words a level is written in (js/shaft/layout.js), `toy` and `lamps` among them.
//   the page:   ?lab=<name>&start&table=1&manual&mute      node:   import level from '../js/shaft/lab/<name>.js'; new Sim({ seed, level })
// Under table 1 there are four empty tables that let everything fall through, and five places to land.
import { makeLevel, topOf, pinsOf, even, odd } from '../layout.js';

/** write(kit): table 1. plain (true): the table gets a pair of flippers at the bottom and four bottom paths (ids z.L, z.R, z1 .. z4); false: write your own bottom, with at least one drain */
export function lab(name, write, { plain = true } = {}) {
  const HEAD = {
    id: 'lab-' + name, no: 90, lab: true, name: 'Lab: ' + name, under: 'A table for trying things', letter: 'z',
    tables: [{ name, tip: 'A table for trying things' }, ...[2, 3, 4, 5].map((n) => ({ name: 'Nothing ' + n, tip: '' }))],
    floors: [{ y: 0, look: 0, name: 'The Bowl', color: [150, 176, 172] }, ...[1, 2, 3, 5, 7].map((look, n) => ({ y: pinsOf(n), look, name: n ? 'Nothing ' + (n + 1) : name, color: [[44, 118, 118], [110, 150, 182], [150, 108, 78], [156, 84, 66], [108, 136, 72]][n] })), { y: topOf(4) + 1100, look: 8, name: 'The Bowls', color: [78, 88, 110] }],
    snacks: [[[420, 60]], [[420, 640]], [[420, 640]], [[420, 640]], [[420, 640]]], secrets: {}, finds: {},
  };
  return makeLevel(HEAD, (kit) => {
    const { on, wall, both, flipper, drain, floor, field, slots } = kit;
    for (let n = 0; n < 5; n++) field(n, n & 1 ? [odd(100), even(186), odd(272), even(358)] : [even(100), odd(186), even(272), odd(358)]);
    on(0);
    if (plain) {
      both(wall, [[126, 930], [126, 1010], [214, 1070]]); both(wall, [[126, 1160], [126, 1290]]); both(wall, [[134, 1180], [326, 1262]]); wall([[411, 1240], [411, 1290]]);
      flipper('z.L', 'L', 222, 1082, 1, 164); flipper('z.R', 'R', 618, 1082, -1, 164);
      drain('z1', 'Left lane', 30, 118, 224); drain('z2', 'Left of the post', 337, 411, 352, [0, 60], { y: 1186 }); drain('z3', 'Right of the post', 411, 494, 480, [0, 60], { y: 1186 }); drain('z4', 'Right lane', 722, 810, 608);
      floor(118, 337, 494, 722);
    }
    write(kit);
    for (let n = 1; n < 4; n++) { on(n); drain('y' + n, 'Straight through', 30, 810, 420); }
    on(4);
    slots(1130, [
      { id: 'outerL', x0: 30, x1: 172, points: 500, name: 'Potty', bowl: 'potty', k: 0.92 }, { id: 'sideL', x0: 172, x1: 330, points: 1500, name: 'Side bowl', bowl: 'toilet', k: 0.78 },
      { id: 'centre', x0: 330, x1: 510, points: 5000, name: 'The Throne', bowl: 'throne', k: 1.12 },
      { id: 'sideR', x0: 510, x1: 662, points: 1500, name: 'Side bowl', bowl: 'toilet', k: 0.78 }, { id: 'outerR', x0: 662, x1: 810, points: 500, name: 'Potty', bowl: 'potty', k: 0.92 },
    ]);
  });
}
