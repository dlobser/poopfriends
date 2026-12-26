import { EN, dreamy, hang, pipe, wheel, drain, peeper, slab, ground, en, C, hash } from './kit.js';

export default function sewer(F) {
  const L = [hang(470, 120, C.gold), hang(1120, 140, C.gold)], O = [], PC = 900;
  O.push({ build: drain, at: [800, F - 350, 0], lump: 0.8 }, { build: peeper, at: [782, F - 378, -40], lump: 0.3 });
  O.push({ build: pipe([[-20, 92], [1620, 92]], 26, C.teal, C.white), at: [0, PC, 26] }, { build: pipe([[250, -20], [250, F]], 30, C.teal, C.white), at: [0, PC, 40] }, { build: pipe([[1370, -20], [1370, F]], 30, C.teal, C.white), at: [0, PC, 40] });
  O.push({ build: pipe([[-20, 560], [140, 560], [140, F]], 18, C.gold, C.plum), at: [0, PC, 22] }, { build: pipe([[1620, 480], [1500, 480], [1500, F]], 18, C.gold, C.plum), at: [0, PC, 22] });
  O.push({ build: wheel(C.pink), at: [1370, 330, 76], lump: 0.6 }, { build: wheel(C.pink), at: [140, 560, 44], s: 0.6, lump: 0.6 });
  O.push({ build: (k) => { for (let i = 0; i < 9; i++) { const x = -60 + i * 15, l = 30 + hash(i + 40) * 70; k.coil([x, 0, 0], [x + 3, -l * 0.5, 6], [x, -l, 4], 11, 6 + hash(i) * 4, C.lime, en({ k: 6 })); } k.ball([0, 4, 4], [74, 14, 14], C.lime, en({ k: 6 })); }, at: [560, 116, 40], lump: 0.6 }, { build: (k) => { for (let i = 0; i < 6; i++) { const x = -40 + i * 15, l = 24 + hash(i + 11) * 60; k.coil([x, 0, 0], [x + 2, -l * 0.5, 6], [x, -l, 4], 10, 6, C.lime, en({ k: 6 })); } k.ball([0, 4, 4], [52, 12, 14], C.lime, en({ k: 6 })); }, at: [1250, 116, 40], lump: 0.6 });
  // a rat who has seen things, a lost boot, mushrooms
  O.push({ build: (k) => { for (const [x, h, r, col] of [[-26, 40, 24, C.pink], [6, 62, 32, C.pink], [36, 30, 18, C.gold]]) k.coil([x, 0, 0], [x + 3, h * 0.5, 0], [x, h, 0], 8, 6, C.bone).ball([x, h + 4, 0], [r, r * 0.62, r * 0.7], col, en({ k: 1 })).ball([x - r * 0.4, h + r * 0.3, r * 0.6], [r * 0.18, r * 0.15, 2.4], C.white, EN).ball([x + r * 0.35, h + r * 0.2, r * 0.6], [r * 0.14, r * 0.12, 2.4], C.white, EN); }, at: [420, F, 50] });
  O.push({ build: (k) => { for (const [x, h, r] of [[-18, 34, 22], [14, 52, 27]]) k.coil([x, 0, 0], [x - 3, h * 0.5, 0], [x, h, 0], 7, 6, C.bone).ball([x, h + 4, 0], [r, r * 0.62, r * 0.7], C.teal, en({ k: 1 })).ball([x - r * 0.3, h + r * 0.3, r * 0.6], [r * 0.17, r * 0.14, 2.4], C.white, EN); }, at: [1210, F, 50] });
  return { objs: O, lights: L, sky: [0.50, 0.47, 0.58],
    far: dreamy(1600, 900, [[52, 24, 56], [30, 14, 40]], [[800, F - 330, 150, 150, [64, 34, 78], 0.8], [800, F - 240, 130, 60, [30, 90, 96], 0.8]]),
    wall: { holes: [{ x: 800, y: F - 350, w: 390, h: 390, r: 195 }], colors: [[186, 146, 178], [172, 130, 166], [206, 164, 184], [122, 84, 122]], zones: [{ y0: -12, y1: 920, tw: 112, th: 48, stagger: 0.5, gap: 6, r: 9, bulge: 9, tilt: 7, col: 0 }] },
    ledge: (p) => slab(p, C.bone, C.teal), ground: (p) => ground(p, [150, 104, 146], C.mint) };
}
