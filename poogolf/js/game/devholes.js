// Small holes made by hand, to play before (and beside) the real course: ?dev=0, 1, 2 ...
import { TOILETS } from '../core/catalog.js';
const cup = (t, x, ground, o = {}) => ({ t, x, y: ground - TOILETS[t].h / 2, face: -1, a: 0, goal: true, lid: false, on: null, hang: null, ...o });
const hole = (n, name, theme, W, H, ground, o) => ({ id: `dev-${n}`, n, seed: 0, name, theme, W, H, ground, lumps: [], holes: [], blocks: [], statics: [], critters: [], food: [], gadgets: [], ponds: [], cup: 0, far: W - 80, par: 3, ...o });
const up = Math.PI / 2;

export const DEVHOLES = [
  // flat: a pan let into the ground
  hole(1, 'The Plain Drive', 'garden', 3800, 1300, [[0, 1040], [3196, 1040], [3200, 1084], [3400, 1084], [3404, 1040], [3800, 1040]], { par: 2, tee: { x: 300, y: 1040 }, toilets: [cup('squat', 3300, 1084)], hint: 'Drag back and let go.' }),
  // a pond to carry
  hole(2, 'The Soggy Middle', 'garden', 4200, 1400, [[0, 1080], [1300, 1080], [1420, 1180], [1700, 1250], [2100, 1240], [2320, 1170], [2440, 1080], [4200, 1080]], { tee: { x: 300, y: 1080 }, toilets: [cup('toilet', 3500, 1080)], ponds: [{ x0: 1330, x1: 2410, y: 1108 }], hint: 'Over the pond, not through it.' }),
  // a cup up on a plateau
  hole(3, 'The High Seat', 'bathroom', 4000, 1600, [[0, 1360], [900, 1360], [1300, 1280], [1700, 1300], [2300, 1300], [2420, 860], [3500, 860], [3560, 1300], [4000, 1300]], { par: 3, tee: { x: 320, y: 1360 }, toilets: [cup('toilet', 2980, 860)], statics: [{ s: 'shelf320', x: 1500, y: 960, a: 0 }], hint: 'Up you go.' }),
  // a wall of blocks, things to eat, a lift, a critter
  hole(4, 'The Breakfast Wall', 'kitchen', 4600, 1400, [[0, 1120], [4600, 1120]], { par: 4, tee: { x: 300, y: 1120 }, toilets: [cup('potty', 3800, 1120)],
    blocks: [0, 1, 2, 3].flatMap((i) => [{ m: i & 1 ? 'card' : 'soap', s: 'big', x: 1700, y: 1072 - 96 * i, a: 0 }]).concat([{ m: 'wood', s: 'short', x: 2300, y: 1080, a: up }, { m: 'wood', s: 'short', x: 2420, y: 1080, a: up }, { m: 'wood', s: 'plank', x: 2360, y: 1028, a: 0 }, { m: 'glass', s: 'square', x: 2360, y: 988, a: 0 }]),
    food: [{ id: 'magnet', x: 1000, y: 860 }, { id: 'coffee', x: 2050, y: 1096 }, { id: 'gum', x: 2900, y: 1096 }], critters: [{ t: 'bubble', x: 1300, y: 620, food: 'chili' }, { t: 'rat', x: 2700, y: 1098, x2: 3000, y2: 1098, food: null }],
    gadgets: [{ t: 'mover', x: 3200, y: 1000, x2: 3200, y2: 700 }, { t: 'bouncer', x: 3420, y: 1104, a: 0 }], hint: 'Through it or over it.' }),
];
export default DEVHOLES;
