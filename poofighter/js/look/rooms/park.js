import { EN, S, hang, duck, tree, bench, flower, sign, cloud, slab, ground, en, C, hash, K, D } from './kit.js';

export default function park(F) {
  const L = [hang(620, 108, C.gold), hang(1010, 142, C.gold)], O = [];
  const hill = (x, r, top, z, col) => O.push({ build: (k) => k.disc([0, 0, 0], r, 9, 8, col, {}), at: [x, F - top + r, z], cell: 40, lump: 2.4 });
  O.push({ build: (k) => { k.disc([0, 0, 0], 62, 12, 10, C.gold, EN); for (let i = 0; i < 12; i++) k.rod([K(i * 30 * D) * 76, S(i * 30 * D) * 76, 0], [K(i * 30 * D) * (96 + (i & 1) * 12), S(i * 30 * D) * (96 + (i & 1) * 12), 0], 7.4, 5, C.gold, EN); k.rod([0, 60, -4], [0, 300, -4], 1.6, 1.6, C.ink); }, at: [1310, 178, 22], lump: 0.6 });
  [[240, 158, 1.15, 34], [800, 96, 0.85, 26], [1080, 268, 0.9, 30], [486, 300, 0.7, 24]].forEach(([x, y, s, z]) => O.push({ build: cloud(s), at: [x, y, z] }));
  hill(300, 900, 296, 8, [116, 192, 176]); hill(1240, 760, 268, 14, [98, 180, 166]); hill(760, 1100, 178, 28, [84, 168, 128]); hill(1500, 620, 196, 36, [70, 156, 118]); hill(60, 560, 176, 38, [70, 156, 118]);
  O.push({ build: tree(C.wal, C.pink, [248, 92, 156]), at: [150, F - 40, 36], s: 1.28 }, { build: tree(C.wal, C.teal, C.mint), at: [1476, F - 40, 32], s: 1.42 }, { build: tree(C.wal, C.gold, [252, 210, 96]), at: [1040, F - 150, 36], s: 0.66 }, { build: tree(C.wal, C.mint, C.teal), at: [560, F - 160, 40], s: 0.52 });
  O.push({ build: (k) => k.ball([0, 0, 0], [204, 40, 7], [214, 186, 142], { k: 1 }).ball([0, 1, 5], [186, 31, 5], [112, 204, 212], EN).ball([-40, 8, 9], [70, 5, 2], [176, 232, 234], en({ k: 2 })), at: [690, F - 62, 44], lump: 0.5 }, { build: duck, at: [650, F - 66, 74], s: 0.86, lump: 0.4 });
  O.push({ build: (k) => { for (let i = 0; i < 18; i++) k.ball([i * 100 - 40, S(i * 1.9) * 7 - 34, 0], [84, 52, 13], [112, 186, 92], { k: 14 }); }, at: [0, F - 6, 58], lump: 1.6 });
  O.push({ build: bench, at: [1200, F - 6, 44], lump: 0.9 }, { build: sign, at: [394, F - 6, 44], lump: 0.6 });
  for (let i = 0; i < 17; i++) { const x = 40 + hash(i + 3) * 1520; O.push({ build: flower(24 + hash(i) * 26, [C.pink, C.white, C.plum, C.orange][i % 4]), at: [x, F - 4 - hash(i + 60) * 14, 78], s: 0.9, lump: 0.3 }); }
  return { objs: O, lights: L, sky: [0.50, 0.58, 0.64], wall: { colors: [[158, 214, 210], [158, 214, 210], [158, 214, 210], [158, 214, 210]], zones: [{ y0: -20, y1: 920, tw: 4000, th: 2000, gap: 0, bulge: 0, tilt: 0, col: 0 }] },
    ledge: (p) => slab(p, C.wal, [128, 196, 84], { raw: 1, matte: 1 }), ground: (p) => ground(p, C.caramel, [128, 196, 84], { matte: 1, drip: 11 }),
    letters: [['PLEASE', 396, F - 101], ['SCOOP', 396, F - 78]] };
}
