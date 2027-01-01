// The bugs on one table (js/shaft/toys/bugs.js): ?lab=bugs&start&table=1&manual&mute. What each line means: dev/r8-bugs.md
import { lab } from './base.js';
export default lab('bugs', ({ wall, cup, bump, toy, lamps }) => {
  wall([[110, 640], [330, 610]]); cup('bugs.top', 'The top cup', 560, 190, [-160, -330]); toy('beetle', { path: [[118, 639], [324, 611]], to: [560, 190] });      // lob it to the beetle and it puts it in the top cup
  wall([[510, 760], [690, 790]]); toy('pill', { path: [[518, 761], [684, 789]] });
  toy('beetle', { path: [[810, 620], [810, 380]], to: [560, 190], high: 50 });      // up the right-hand wall with it, and off into the same cup
  wall([[575, 320], [705, 342]]); toy('spider', { x: 640, y: 340, drop: 250, to: [200, 560] });      // over to the beetle's ledge: one passes it to the other
  toy('fly', { at: [180, 260], rx: 100, ry: 46, n: 3, sec: 7, eight: true });
  bump(420, 860, 28); lamps('a', [[60, 480], [60, 900]], 9); lamps('b', [[780, 660], [780, 900]], 7); lamps('c', [[440, 110], [560, 90], [680, 110]], 8);
});
