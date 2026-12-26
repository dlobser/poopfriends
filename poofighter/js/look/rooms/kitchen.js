import { EN, dreamy, hang, bottle, frame, cupboard, stove, pot, fridge, curtain, pan, slab, ground, C } from './kit.js';

export default function kitchen(F) {
  const L = [hang(470, 150, C.teal), hang(1130, 110, C.teal)], O = [];
  O.push({ build: frame(390, 280, 46, 15, C.white), at: [800, 232, 0] }, { build: (k) => { k.rod([0, 132, 2], [0, -132, 2], 8, 8, C.white, EN).rod([-188, 8, 2], [188, 8, 2], 8, 8, C.white, EN); }, at: [800, 232, 0] });
  O.push({ build: (k) => { k.rod([-262, 0, 20], [262, 0, 20], 9, 9, C.wal); for (const s of [-1, 1]) k.ball([s * 268, 0, 20], 17, C.wal); }, at: [800, 68, 0] }, { build: curtain(1, C.pink), at: [566, 78, 0] }, { build: curtain(-1, C.pink), at: [1034, 78, 0] });
  for (let i = 0; i < 6; i++) O.push({ build: cupboard(156, 172, C.mint, C.pink), at: [520 + i * 160 - 24, F, 10], lump: 1 });
  O.push({ build: (k) => k.box([0, 0, 0], [500, 13, 58], 10, C.white, {}), at: [880, F - 186, 16] });
  O.push({ build: cupboard(146, 172, C.mint, C.pink), at: [66, F, 10] }, { build: (k) => k.box([0, 0, 0], [84, 13, 58], 10, C.white, {}), at: [64, F - 186, 16] });
  O.push({ build: stove, at: [280, F, 18], lump: 0.8 }, { build: pot, at: [246, F - 258, 40], s: 0.92, lump: 0.8 }, { build: fridge, at: [1440, F, 20], lump: 0.8 });
  for (let i = 0; i < 3; i++) O.push({ build: (k) => k.coil([0, 0, 0], [-18, 26, 0], [2, 50, 0], 8, 9, C.paper, { k: 4 }).coil([2, 50, 0], [18, 70, 0], [2, 92, 0], 9, 3, C.paper, { k: 4 }), at: [216 + i * 32, F - 366 - (i & 1) * 8, 30], lump: 1.5 });
  O.push({ build: (k) => { k.rod([-150, 0, 14], [150, 0, 14], 7, 7, C.gold, EN); for (const s of [-1, 1]) k.ball([s * 152, 0, 8], [12, 12, 14], C.gold, EN); }, at: [280, F - 520, 0] });
  [[-100, 34, C.teal], [-14, 42, C.gold], [78, 30, C.pink]].forEach(([x, r, col]) => O.push({ build: pan(r, col), at: [280 + x, F - 516, 14], lump: 0.6 }));
  [[900, 30, 74, C.gold], [968, 27, 62, C.paper], [1026, 24, 52, C.plum], [650, 34, 88, C.teal]].forEach(([x, w, h, col]) => O.push({ build: bottle(w, h, col, 0.5), at: [x, F - 194, 26], lump: 0.6 }));
  O.push({ build: (k) => { k.ball([0, 26, 0], [44, 30, 30], C.white, EN).box([0, -20, 0], [60, 24, 60], 1, C.white, { cut: 1, k: 2, mat: 3 }).box([0, 62, 0], [60, 24, 60], 1, C.white, { cut: 1, k: 2, mat: 3 }); for (const [x, col] of [[-22, C.orange], [2, C.red], [24, C.orange]]) k.ball([x, 44, 2], [17, 16, 16], col, { k: 0.5 }); }, at: [780, F - 198, 26] });
  return { objs: O, lights: L, sky: [0.54, 0.52, 0.52],
    far: dreamy(1600, 900, [[126, 206, 214], [186, 228, 214], [236, 226, 186]], [[900, 160, 42, 42, [255, 226, 130], 0.3], [900, 160, 90, 90, [255, 236, 170], 0.9, 0.7], [720, 190, 70, 24, [250, 246, 236], 0.6], [760, 172, 50, 26, [250, 246, 236], 0.6], [700, 400, 220, 90, [86, 170, 110], 0.25], [930, 410, 180, 84, [52, 138, 116], 0.25], [660, 296, 26, 40, [40, 120, 96], 0.4]]),
    wall: { holes: [{ x: 800, y: 232, w: 390, h: 280, r: 46 }], colors: [[240, 214, 168], [240, 214, 168], [234, 206, 158], [226, 194, 144], [244, 236, 220], [240, 184, 184], [222, 132, 142], [206, 178, 152]],
      zones: [{ y0: -10, y1: F - 380, tw: 100, th: 1200, gap: 8, r: 6, bulge: 5, tilt: 0, col: 0 }, { y0: F - 380, y1: 910, tw: 76, th: 40, stagger: 0.5, gap: 4, r: 7, z: 1, bulge: 5, col: 4 }] },
    ledge: (p) => slab(p, C.caramel, C.white, { raw: 1 }), ground: (p) => ground(p, [226, 150, 140], C.white) };
}
