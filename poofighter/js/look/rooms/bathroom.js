import { dreamy, hang, pipe, duck, bottle, shelf, frame, toilet, tub, towel, paper, slab, ground, en, C } from './kit.js';

export default function bathroom(F) {
  const split = F - 380, L = [hang(505, 118), hang(1120, 150)], O = [];
  O.push({ build: (k) => k.rod([-20, 0, 0], [1640, 0, 0], 13, 13, C.white, { k: 1 }), at: [0, split, 6] });
  O.push({ build: frame(330, 250, 120, 12, C.choc), at: [262, 214, 0], cell: 24 });
  O.push({ build: toilet(C.pink), at: [800, F, 26], s: 1.06, lump: 0.8 }, { build: tub, at: [326, F, 40], lump: 0.8 }, { build: duck, at: [352, F - 150, 58], s: 1.15, lump: 0.5 });
  O.push({ build: towel(C.pink, C.white), at: [1440, 420, 0] }, { build: paper, at: [1124, F - 236, 0] });
  O.push({ build: shelf(300, C.wal), at: [1400, 262, 26] }); [[-112, 30, 84, C.plum], [-54, 26, 104, C.mint], [6, 36, 66, C.paper], [66, 25, 82, C.pink], [118, 31, 98, C.teal]].forEach(([x, w, h, col]) => O.push({ build: bottle(w, h, col), at: [1400 + x, 254, 34], lump: 0.6 }));
  O.push({ build: pipe([[1236, F], [1236, 330], [1236, -20]], 15, C.teal, C.white), at: [0, 900, 12] }, { build: pipe([[590, -20], [590, F]], 13, C.teal, C.white), at: [0, 900, 10] });
  O.push({ build: (k) => { k.coil([0, 0, 0], [6, 90, 0], [2, 150, 0], 7, 6, C.wal).ball([2, 156, 0], [9, 10, 9], C.wal, { k: 2 }).ball([0, 10, 0], [40, 24, 30], C.red, en({ k: 2 })).box([0, -30, 0], [60, 30, 60], 1, C.red, { cut: 1, mat: 3 }); }, at: [1012, F, 40] });
  return { objs: O, lights: L, sky: [0.52, 0.55, 0.60],
    far: dreamy(1600, 900, [[74, 44, 84], [52, 58, 92]], [[190, 200, 70, 190, [32, 124, 128]], [300, 260, 60, 160, [36, 104, 116], 0.6], [330, 140, 90, 70, [214, 96, 96], 0.7], [170, 130, 15, 15, [255, 226, 190], 0.3], [250, 160, 19, 19, [255, 236, 206], 0.3], [352, 186, 23, 23, [150, 236, 226], 0.25], [210, 330, 260, 40, [240, 178, 186], 0.5], [140, 260, 17, 17, [240, 200, 210], 0.3]]),
    wall: { holes: [{ x: 262, y: 214, w: 330, h: 250, r: 120 }], colors: [[232, 224, 206], [222, 212, 192], [240, 194, 196], [196, 184, 166], [94, 178, 176], [74, 160, 160], [134, 200, 194], [44, 112, 116]],
      zones: [{ y0: -10, y1: split, tw: 80, th: 80, gap: 5, r: 10, col: 0 }, { y0: split, y1: 910, tw: 80, th: 76, gap: 5, r: 10, z: 2, col: 4 }] },
    ledge: (p) => slab(p, C.white, C.pink), ground: (p) => ground(p, C.oat, C.teal), };
}
