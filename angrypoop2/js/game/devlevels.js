// Small levels to play before (and beside) the campaign: ?dev=0 .. 4. 3 is a building with a weak point, 4 a machine (V2).
import { SHAPES, THINGS } from '../core/catalog.js';
const G = 980;
export const DEVLEVELS = [
  { id: 'dev-1', name: 'First Movement', theme: 'bathroom', W: 2600, H: 1100, ground: [[0, G], [2600, G]], lumps: [], holes: [], sling: { x: 420, y: G - 180 }, queue: ['rabbit', 'wombat', 'penguin', 'cow'],
    blocks: [
      { m: 'wood', s: 'short', x: 1120, y: G - 40, a: Math.PI / 2 }, { m: 'wood', s: 'short', x: 1240, y: G - 40, a: Math.PI / 2 }, { m: 'wood', s: 'plank', x: 1180, y: G - 92, a: 0 },
      { m: 'card', s: 'square', x: 1150, y: G - 132, a: 0 }, { m: 'card', s: 'square', x: 1210, y: G - 132, a: 0 }, { m: 'glass', s: 'plank', x: 1180, y: G - 172, a: 0 }, { m: 'soap', s: 'square', x: 1180, y: G - 212, a: 0 },
    ],
    statics: [], toilets: [{ t: 'toilet', x: 1650, y: G - 95, face: -1, a: 0, goal: true, lid: false, on: null, hang: null }],
    critters: [{ t: 'duck', x: 1180, y: G - 266, food: null }, { t: 'fly', x: 1400, y: 560, food: null }, { t: 'bubble', x: 900, y: 520, food: 'chili' }], food: [{ id: 'gum', x: 2050, y: G - 24 }], gadgets: [], rolls: [2000, 6000, 10000], hint: 'Pull back, let go, land it in the toilet.' },
  { id: 'dev-2', name: 'Off the Wall', theme: 'kitchen', W: 2800, H: 1200, ground: [[0, 1080], [2800, 1080]], lumps: [], holes: [], sling: { x: 420, y: 900 }, queue: ['rabbit', 'goose', 'bird', 'goose'], blocks: [{ m: 'soap', s: 'big', x: 1250, y: 1032, a: 0 }, { m: 'soap', s: 'square', x: 1250, y: 956, a: 0 }],
    statics: [{ s: 'shelf480', x: 1700, y: 704, a: 0 }, { s: 'post', x: 2240, y: 980, a: 0 }, { s: 'post', x: 2240, y: 780, a: 0 }, { s: 'post', x: 2240, y: 580, a: 0 }],
    toilets: [{ t: 'toilet', x: 1900, y: 985, face: 1, a: 0, goal: true, lid: false, on: null, hang: null }], critters: [{ t: 'rat', x: 1500, y: 1058, x2: 1700, y2: 1058, food: null }, { t: 'bubble', x: 1250, y: 520, food: 'magnet' }], food: [],
    gadgets: [{ t: 'bouncer', x: 2211, y: 800, a: Math.PI / 2 }], rolls: [4000, 7000, 10000], hint: 'Bounce it off the pink pad.' },
  { id: 'dev-wars', name: 'Back Garden', theme: 'garden', W: 2800, H: 1500, ground: [[0, 1180], [560, 1180], [900, 1080], [1270, 885], [1530, 885], [1800, 1010], [2150, 1150], [2800, 1150]], lumps: [], holes: [], sling: null, queue: [],
    blocks: [], statics: [], toilets: [{ t: 'squat', x: 1400, y: 863, face: 1, a: 0, goal: false, lid: false, on: null, hang: null }],
    critters: [{ t: 'bat', x: 1100, y: 480, x2: 1700, y2: 480, food: null }, { t: 'bubble', x: 1000, y: 560, food: 'chili' }, { t: 'bubble', x: 1800, y: 560, food: 'gum' }], food: [], gadgets: [], rolls: [0, 0, 0], hint: 'Fling it at the other one.', spawns: [{ x: 400, y: 1180 }, { x: 2400, y: 1150 }] },
];

/* ---- V2: a building that stands on one glass leg, and a machine */
const put = (list, m, s, x, bottom, g) => { const h = SHAPES[s].h || SHAPES[s].r * 2; list.push({ m, s, x, y: bottom - h / 2, a: 0, g }); return bottom - h; };
/** Forty pieces. The left end of the first floor lies on a bracket on the wall, the right end on a glass pillar: a flat shot in under it brings it all down to the right, onto the toilet. */
function condemned(X) {
  const b = []; let y = put(b, 'glass', 'pillar', X + 140, G, 0); y = put(b, 'wood', 'beam', X, y, 0);
  for (const [low, high] of [['card', 'soap'], ['soap', 'card']]) { for (const x of [-146, 0, 146]) put(b, 'wood', 'pillar', X + x, y, 0); for (const x of [-102, -44, 44, 102]) put(b, high, 'square', X + x, put(b, low, 'square', X + x, y, 0), 0); y = put(b, 'wood', 'beam', X, y - 150, 0); }
  for (const x of [-146, 0, 146]) put(b, 'wood', 'domino', X + x, y, 0); for (const x of [-102, -44, 44, 102]) put(b, 'card', 'square', X + x, y, 0); y = put(b, 'glass', 'beam', X, y - 110, 0);
  for (const x of [-110, -30]) put(b, 'soap', 'square', X + x, y, 0); put(b, 'card', 'plank', X - 70, y - 56, 0); for (const x of [-110, -30]) put(b, 'soap', 'square', X + x, y - 80, 0); put(b, 'soap', 'wedge', X - 70, y - 136, 0);
  return { blocks: b, roof: y };
}
{
  const X = 1500, { blocks, roof } = condemned(X), on = (id, x) => ({ id, x: X + x, y: roof - (THINGS[id].h || THINGS[id].r * 2) / 2, a: 0 });
  DEVLEVELS.push({ id: 'dev-4', name: 'Condemned', theme: 'bathroom', W: 2900, H: 1100, ground: [[0, G], [2900, G]], lumps: [], holes: [], sling: { x: 420, y: G - 180 }, queue: ['rabbit', 'wombat', 'penguin', 'elephant'], blocks, statics: [{ s: 'hook', x: X - 146, y: G - 137, a: 0 }],
    toilets: [{ t: 'toilet', x: X + 330, y: G - 95, face: -1, a: 0, goal: true, lid: false, on: null, hang: null }], critters: [], food: [], gadgets: [], things: [on('phone', 30), on('teeth', 90), on('roll', 140)], rolls: [2000, 6000, 12000], hint: 'It stands on one glass leg.' });
  // cut the rope: the bowling ball drops on the rail, rolls into the dominoes, the last one presses the button, the trapdoor drops the phone into the bucket, the bucket sinks and lifts the gate, the marble rolls out into the toilet
  DEVLEVELS.push({ id: 'dev-5', name: 'The Long Way Round', theme: 'kitchen', W: 3200, H: 1100, ground: [[0, G], [3200, G]], lumps: [], holes: [], sling: { x: 420, y: G - 180 }, queue: ['rabbit', 'penguin', 'wombat', 'goose'],
    blocks: [1480, 1540, 1600, 1660, 1720, 1780].map((x) => ({ m: 'wood', s: 'domino', x, y: 750 - 55, a: 0 })),
    statics: [{ s: 'hook', x: 1000, y: 240, a: 0 }, { s: 'rail480', x: 1180, y: 640, a: 0.175 }, { s: 'shelf480', x: 1660, y: 764, a: 0 }, { s: 'hook', x: 1918, y: 737, a: 0 }, { s: 'rail240', x: 2440, y: 740, a: 0.2 }],
    toilets: [{ t: 'toilet', x: 2695, y: G - 95, face: -1, a: 0, goal: true, lid: false, on: null, hang: null }], critters: [], food: [],
    things: [{ id: 'bowling', x: 1000, y: 446, a: 0 }, { id: 'phone', x: 2090, y: 557, a: 0 }, { id: 'marble', x: 2365, y: 697, a: 0 }],
    gadgets: [{ t: 'button', x: 1860, y: 741, a: 0 }, { t: 'trapdoor', x: 2040, y: 600, a: 0 }, { t: 'bucket', x: 2125, y: 800, a: 0 }, { t: 'gate', x: 2400, y: 631, a: 0 }],
    ropes: [{ a: ['thing', 0], ax: 1000, ay: 412, b: null, bx: 1000, by: 253, cut: true }],
    pulleys: [{ a: ['gadget', 2], ax: 2125, ay: 706, wx: 2125, wy: 680, b: ['gadget', 3], bx: 2400, by: 541, wx2: 2400, wy2: 380 }],
    wires: [{ from: 0, to: ['gadget', 1], does: 'open' }], rolls: [2000, 6000, 12000], hint: 'Cut the rope. Then stand back.' });
}
export default DEVLEVELS;
