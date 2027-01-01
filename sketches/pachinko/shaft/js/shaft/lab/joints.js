// The planner's own check of the joints (CONTRACT.md 7.2): a table with lamps and, in dev/toy-joints.mjs, one made-up toy. Nothing for a level to use.
import { lab } from './base.js';
export default lab('joints', ({ lamps, bump, toy }) => {
  lamps('arc', [[200, 420], [300, 360], [420, 340], [540, 360], [640, 420]], 11); lamps('left', [[60, 500], [60, 900]], 9); lamps('right', [[780, 500], [780, 900]], 9);
  bump(420, 520, 30);
  if (globalThis.JOINTS_TOY) toy('joints', { x: 300, y: 700, r: 28 });
});
