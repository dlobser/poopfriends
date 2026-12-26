// Three small levels to play before (and beside) the campaign: ?dev=0, 1, 2.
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
export default DEVLEVELS;
