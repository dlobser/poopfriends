import { C, EN, en, dreamy, glow, frame, slab, ground, pipe, S } from './kit.js';

const DOOR = [204, 196, 168], POST = [150, 150, 128], TOP = [52, 112, 88];
/** one stall: door shut, a gap under it, the bolt showing red or green */
const stall = (busy) => (k) => {
  k.box([0, 190, -14], [84, 208, 6], 4, [58, 62, 56], {});
  k.box([0, 222, 6], [76, 164, 8], 9, DOOR, { k: 1 }).box([0, 222, 15], [58, 146, 4], 8, DOOR, { cut: 1, k: 3 }).box([0, 222, 7], [60, 148, 6], 6, DOOR, { k: 1 });
  k.disc([54, 236, 18], 13, 5, 3, C.chrome, EN).ball([54, 236, 23], [7, 7, 3], busy ? C.red : C.leaf, EN);
};
const post = (k) => { k.box([0, 206, 12], [12, 206, 14], 5, POST, {}).disc([0, 6, 12], 15, 8, 4, C.chrome, en({ rot: [90, 0, 0] })); };
const shoes = (col) => (k) => { for (const s of [-1, 1]) k.ball([s * 21, 9, 8], [13, 9, 19], col, EN).rod([s * 21, 12, 0], [s * 21, 60, -4], 10, 11, C.blush, { k: 2 }).ball([s * 21, 54, -2], [18, 11, 13], [92, 100, 140], { k: 2 }); };
const dryer = (k) => {
  k.box([0, 0, 24], [58, 50, 30], 22, C.white, EN).ball([0, 14, 54], [24, 24, 6], C.chrome, EN).coil([0, -40, 40], [0, -62, 46], [16, -74, 60], 17, 14, C.chrome, en({ k: 3 })).ball([18, -78, 70], [12, 9, 8], C.ink, { cut: 1, k: 1 });
  for (let i = 0; i < 3; i++) k.coil([26 + i * 5, -98 - i * 26, 30], [44 + i * 5, -106 - i * 26, 30], [58 + i * 7, -98 - i * 26, 30], 3.4, 2, C.paper, { k: 1 });
};
const wet = (k) => { k.box([0, 74, -4], [56, 78, 6], 10, [214, 160, 36], en({ rot: [-9, 0, 0] })).box([0, 74, 14], [60, 78, 6], 11, C.gold, en({ rot: [9, 0, 0] })).box([0, 158, 6], [20, 8, 12], 6, C.gold, EN); };
const strip = (dead) => (k) => {
  for (const s of [-1, 1]) if (!dead || s < 0) k.rod([s * 130, 20, 0], [s * 130, 220, 0], 1.8, 1.8, C.ink);
  k.box([0, 12, 0], [170, 10, 26], 6, C.white, EN); if (dead) k.rod([-150, -8, 8], [150, -8, 8], 9, 9, [120, 116, 104], EN); else k.rod([-150, -8, 8], [150, -8, 8], 10, 10, C.white, { mat: 4 });
  for (const s of [-1, 1]) k.box([s * 156, -6, 4], [9, 15, 16], 5, C.chrome, EN);
};
const sink = (k) => {
  k.ball([0, 0, 40], [78, 34, 46], C.white, EN).box([0, 26, 40], [90, 20, 70], 2, C.white, { cut: 1, k: 3, mat: 3 }).coil([0, -20, 24], [0, -60, 30], [0, -90, 0], 13, 12, C.chrome, EN);
  k.coil([0, 10, 8], [0, 44, 14], [0, 26, 44], 7, 6, C.chrome, EN); for (const s of [-1, 1]) k.ball([s * 32, 14, 16], [10, 8, 10], C.chrome, EN);
};
const roll = (k) => { k.disc([0, 26, 0], 26, 24, 7, C.paper, { rot: [0, 58, 0] }).ball([13, 26, 20], [8, 9, 8], C.wal, { cut: 1, k: 1 }); for (let i = 0; i < 9; i++) k.box([-26 - i * 17, 3 + S(i * 1.7) * 1.6, 10], [10, 2.4, 20], 1.6, C.paper, { k: 3 }); };

export default function restroom(F) {
  const O = [], L = [glow(560, 96, [4.6, 5.2, 4.4], 210), glow(760, 96, [4.6, 5.2, 4.4], 210)], base = F - 12;
  O.push({ build: strip(false), at: [660, 74, 90], lump: 0.3 }, { build: strip(true), at: [1080, 96, 90], rot: [0, 0, -13], lump: 0.3 });
  for (let i = 0; i < 4; i++) O.push({ build: stall(i !== 1), at: [530 + i * 180, base, 14], lump: 0.6 });
  for (let i = 0; i < 5; i++) O.push({ build: post, at: [440 + i * 180, base, 18], lump: 0.6 });
  O.push({ build: (k) => k.box([0, 0, 0], [376, 12, 16], 7, POST, {}), at: [800, base - 414, 30], lump: 0.6 });
  O.push({ build: shoes(C.pink), at: [530, F - 2, 10], lump: 0.3 }, { build: shoes(C.ink), at: [890, F - 2, 10], lump: 0.3 });
  O.push({ build: (k) => k.box([0, 0, 0], [40, 28, 2.4], 2, C.paper, { rot: [0, 0, 5] }).box([-2, 27, 3], [15, 6, 2], 1, [226, 214, 150], { rot: [0, 0, -4] }), at: [1070, base - 286, 28], lump: 0.3 });
  O.push({ build: frame(192, 132, 14, 8, C.chrome), at: [180, 420, 0], lump: 0.3 });
  O.push({ build: sink, at: [180, F - 250, 4], lump: 0.4 }, { build: dryer, at: [1440, 430, 4], lump: 0.5 }, { build: wet, at: [1452, F, 60], lump: 0.5 }, { build: roll, at: [330, F, 56], lump: 0.4 });
  O.push({ build: pipe([[-20, 176], [1620, 176]], 11, [168, 176, 150], C.chrome), at: [0, 900, 10] });
  return { objs: O, lights: L, sky: [0.56, 0.60, 0.56],
    far: dreamy(1600, 900, [[150, 176, 158], [118, 146, 132]], [[232, 404, 22, 40, [98, 122, 112], 0.6], [140, 380, 50, 90, [196, 214, 196], 0.7]]),
    wall: { holes: [{ x: 180, y: 420, w: 186, h: 126, r: 8 }], colors: [[196, 204, 172], [184, 194, 162], [206, 206, 180], [138, 144, 122], [142, 172, 148], [130, 162, 138], [160, 184, 156], [92, 114, 98]],
      zones: [{ y0: -10, y1: F - 300, tw: 60, th: 60, gap: 4, r: 6, tilt: 7, col: 0 }, { y0: F - 300, y1: F - 280, tw: 120, th: 20, gap: 4, r: 5, z: 4, col: 4 }, { y0: F - 280, y1: 910, tw: 60, th: 60, gap: 4, r: 6, tilt: 7, z: 1, col: 0 }] },
    ledge: (p) => slab(p, C.white, TOP), ground: (p) => ground(p, [168, 168, 146], TOP, { drip: 8 }),
    letters: [['WET', 1452, F - 92, 30, '#2f212b'], ['FLOOR', 1452, F - 64, 25, '#2f212b'], ['OUT OF', 1070, base - 292, 17, '#7a2a50', -5], ['ORDER', 1070, base - 274, 17, '#7a2a50', -5], ['FOR A GOOD TIME', 710, base - 292, 13, 'rgba(60,70,130,.75)', -8], ['EAT CORN', 712, base - 272, 17, 'rgba(60,70,130,.75)', -8]] };
}
