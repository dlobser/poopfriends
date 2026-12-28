// A level that shows every V2 part at once, for looking at how they are drawn (nothing here is meant to be played). In the page's console:
//   await app.start({ mode: 'solo', level: (await import('./dev/shell-parts.js')).PARTS })
import { BLOCKS, THINGS, SHAPES } from '../js/core/catalog.js';
const G = 980, NEW = ['domino', 'pillar', 'beam', 'wheel', 'peg'];
const blocks = []; let x = 700;
for (const b of BLOCKS) { const [m, s] = b.split('.'); if (!NEW.includes(s) || s === 'beam') continue; const d = SHAPES[s], w = d.w || d.r * 2, h = d.h || d.r * 2; blocks.push({ m, s, x: x + w / 2, y: G - h / 2, a: 0 }); x += w + 26; }
let y = G - 12; for (const m of ['wood', 'glass', 'iron']) { blocks.push({ m, s: 'beam', x: x + 180, y, a: 0 }); y -= 24; }
let tx = 700; const things = Object.keys(THINGS).map((id) => { const d = THINGS[id], w = d.w || d.r * 2, h = d.h || d.r * 2; tx += w + 24; return { id, x: tx - w / 2, y: 660 - h / 2, a: 0 }; });
things.push({ id: 'marble', x: 1000, y: 250, a: 0 }, { id: 'phone', x: 1500, y: 370, a: 0 }, { id: 'ring', x: 1640, y: 300, a: 0 });
export const PARTS = {
  id: 'shell-parts', name: 'Parts', theme: 'bathroom', W: 3000, H: 1100, ground: [[0, G], [3000, G]], lumps: [], holes: [], sling: { x: 420, y: G - 180 }, queue: ['rabbit', 'wombat', 'penguin'],
  blocks, things, statics: [{ s: 'shelf480', x: 900, y: 674, a: 0 }, { s: 'shelf480', x: 1380, y: 674, a: 0 }, { s: 'hook', x: 2300, y: 150, a: 0 }],
  toilets: [{ t: 'toilet', x: 2700, y: G - 95, face: -1, a: 0, goal: true, lid: false, on: null, hang: null }], critters: [], food: [],
  gadgets: [{ t: 'funnel', x: 1000, y: 330, a: 0 }, { t: 'button', x: 1000, y: 460, a: 0 }, { t: 'spring', x: 1240, y: 400, a: 0 }, { t: 'spring', x: 1640, y: 480, a: 0.3 }, { t: 'belt', x: 2050, y: 440, a: 0, speed: 160 }, { t: 'belt', x: 2050, y: 540, a: -0.12, speed: -160 }, { t: 'trapdoor', x: 1300, y: 250, a: 0 },
    { t: 'trapdoor', x: 1560, y: 170, a: 0, face: -1 }, { t: 'bucket', x: 1500, y: 390, a: 0 }, { t: 'bucket', x: 1800, y: 390, a: 0 }],
  ropes: [{ a: ['gadget', 9], ax: 1800, ay: 296, b: null, bx: 1800, by: 160, cut: true }], pulleys: [], pins: [], wires: [], rolls: [1, 2, 3], hint: '',
};
