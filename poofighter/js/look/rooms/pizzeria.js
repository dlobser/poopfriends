import { C, EN, en, S, K, D, hash, dreamy, hang, glow, candle, ground } from './kit.js';

const CLAYT = [206, 132, 104], STONE = [214, 200, 178], CHEESE = [248, 206, 96];
const oven = (k) => { // the origin is the middle of the mouth
  k.ball([0, 10, -30], [286, 226, 66], STONE, { k: 1 }).box([0, -190, -10], [262, 100, 40], 14, STONE, { k: 14 }).box([0, -20, 30], [146, 96, 190], 90, STONE, { cut: 1, k: 2 });
  for (let i = 0; i <= 12; i++) { const a = (i * 15) * D; k.box([K(a) * 172, S(a) * 126 - 14, 34], [21, 25, 20], 6, i & 1 ? CLAYT : [222, 152, 120], { rot: [0, 0, i * 15 - 90], k: 0.6 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box([s * 174, -44 - i * 36, 34], [25, 16, 20], 6, i & 1 ? CLAYT : [222, 152, 120], { k: 0.6 });
  k.box([0, -136, 46], [214, 13, 34], 7, [196, 184, 166], {});
};
const fire = (k) => { for (let i = 0; i < 7; i++) { const x = -78 + i * 26, h = 34 + hash(i + 5) * 46; k.coil([x, 0, 0], [x + S(i * 2) * 12, h * 0.6, 0], [x - S(i * 3) * 8, h, 0], 15, 2, i & 1 ? [255, 150, 40] : [250, 100, 40], { mat: 5, k: 3 }); } for (const s of [-1, 1]) k.rod([s * 70, -8, 14], [s * -50, 2, 6], 11, 10, C.cocoa); };
const salami = (h, col) => (k) => { k.rod([0, h * 0.5 + 40, 0], [0, h + 60, 0], 2, 2, C.paper).coil([0, h * 0.5 + 30, 0], [4, 0, 0], [0, -h * 0.5, 0], 19, 20, col, { k: 1 }); for (let i = 0; i < 5; i++) k.ring([0, h * 0.42 - i * h * 0.2, 0], 20, 2, C.paper, { rot: [84, 0, 10], k: 0.5 }); };
const garlic = (k) => { k.rod([0, 0, 0], [0, 90, 0], 3, 3, C.caramel); for (let i = 0; i < 7; i++) { const s = i & 1 ? 1 : -1, y = 6 - i * 21; k.ball([s * 13, y, 6 + (i % 3) * 4], [17, 15, 15], C.paper, { k: 1 }).coil([s * 11, y + 10, 8], [s * 7, y + 20, 8], [0, y + 24, 6], 5, 3, C.paper, { k: 3 }); } };
const board = (k) => { k.box([0, 0, 0], [138, 108, 9], 8, C.wal).box([0, 0, 8], [124, 94, 6], 4, [58, 66, 66], {}).rod([-40, 104, 0], [0, 150, 0], 2, 2, C.ink).rod([40, 104, 0], [0, 150, 0], 2, 2, C.ink); };
const gingham = (k) => { // a table with its cloth
  for (let x = 0; x < 9; x++) for (let y = 0; y < 6; y++) { const c = (x & 1) + (y & 1); k.box([-92 + x * 23, 128 - y * 19, 30 + S(x * 1.6) * 5], [11.7, 9.8, 6], 2.4, c === 2 ? C.red : c ? [238, 128, 120] : C.paper, { k: 1 }); }
  k.box([0, 146, 2], [108, 8, 44], 6, C.paper, { k: 2 }); for (const s of [-1, 1]) k.rod([s * 80, 0, 0], [s * 80, 40, 0], 8, 8, C.wal);
};
const chianti = (k) => { k.ball([0, 26, 0], [27, 28, 24], C.caramel, {}).coil([0, 48, 0], [0, 66, 0], [0, 86, 0], 14, 7, C.leaf, en({ k: 5 })); for (let i = 0; i < 4; i++) k.ring([0, 10 + i * 11, 0], 24 - Math.abs(i - 1.4) * 2, 2.6, [214, 172, 110], { rot: [90, 0, 0], k: 1 }); };
const logs = (k) => { for (const [x, y] of [[-40, 18], [0, 18], [40, 18], [-20, 50], [20, 50], [0, 82]]) k.disc([x, y, 0], 19, 40, 5, C.wal).disc([x, y, 40], 14, 2.6, 1, [222, 184, 134]).ring([x, y, 43], 7, 1, C.caramel); };
const slicePizza = (p) => ({ at: [p.x + p.w / 2, p.y + p.h / 2, 94], cell: 30, lump: 0.7, build(k) { // the ledges are pizza
  const w = p.w / 2, h = p.h / 2; k.box([0, -5, 0], [w - 2, h - 2, 27], 8, [224, 170, 108]).ice([0, h - 5, 3], [w, 5.4, 31], 5, CHEESE, 15, 92 + (p.x % 7) * 4, en({ k: 1 }));
  for (const s of [-1, 1]) k.ball([s * (w - 11), -1, 2], [11, h, 29], [206, 142, 84], { k: 2 });
  const n = Math.round(p.w / 72); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (p.w - 40); if (i % 3 < 2) k.disc([x, h - 10, 32], 9, 3.4, 2, [206, 62, 48], EN); else k.ball([x, h - 9, 33], [11, 5, 3], C.leaf, { rot: [0, 0, 20] }); }
} });

export default function pizzeria(F) {
  const M = F - 330, L = [hang(480, 86, C.leaf), hang(1120, 86, C.leaf), glow(800, M + 40, [5.4, 2.6, 1.0], 120, 50)], O = [];
  O.push({ build: oven, at: [800, M, 14], cell: 40, lump: 1.2 }, { build: fire, at: [800, M + 92, -56], lump: 0 }, { build: logs, at: [800, F, 40], s: 1.05 });
  O.push({ build: board, at: [212, 214, 10], lump: 0.5 }, { build: (k) => { k.rod([-190, 0, 0], [190, 0, 0], 8, 8, C.iron, EN); for (const s of [-1, 1]) k.ball([s * 194, 0, 0], 13, C.iron, EN); }, at: [1400, 44, 40] });
  [[1240, 120, 100, [170, 62, 62]], [1296, 130, 130, [196, 84, 72]], [1410, 122, 112, [150, 52, 60]], [1524, 128, 124, [190, 76, 68]]].forEach(([x, y, h, c], i) => O.push({ build: salami(h, c), at: [x, y + 26, 44], rot: [0, 0, i & 1 ? 2 : -2], lump: 0.6 })); O.push({ build: garlic, at: [1354, 116, 48], lump: 0.4 }, { build: garlic, at: [1468, 110, 48], lump: 0.4 });
  O.push({ build: gingham, at: [1462, F, 34], lump: 0.3 }, { build: chianti, at: [1430, F - 152, 34], lump: 0.4 }, { build: candle(26), at: [1430, F - 238, 34], lump: 0 }, { build: gingham, at: [142, F, 34], lump: 0.3 }, { build: chianti, at: [176, F - 152, 34], lump: 0.4 }, { build: candle(26), at: [176, F - 238, 34], lump: 0 });
  O.push({ build: (k) => { k.disc([0, 5, 0], 48, 5, 3, C.white, en({ rot: [90, 0, 0] })).disc([0, 12, 0], 42, 5, 4, CHEESE, en({ rot: [80, 0, 0] })); }, at: [94, F - 152, 40], lump: 0.3 });
  for (const [x, a] of [[424, -5], [1176, 5]]) O.push({ build: (k) => k.rod([0, 0, 0], [0, 300, 0], 7, 6, C.caramel).box([0, 346, 0], [56, 60, 5], 26, [222, 184, 134], {}), at: [x, F - 4, 16], rot: [0, 0, a], lump: 0.5 });
  return { objs: O, lights: L, sky: [0.54, 0.51, 0.48],
    far: dreamy(1600, 900, [[60, 28, 28], [120, 44, 26]], [[800, M + 90, 200, 110, [255, 140, 40], 0.9], [800, M + 110, 110, 60, [255, 214, 110], 0.8]]),
    wall: { holes: [{ x: 800, y: M + 14, w: 300, h: 220, r: 90 }], colors: [[218, 208, 176], [218, 208, 176], [212, 202, 168], [218, 208, 176], [216, 198, 180], [206, 184, 166], [222, 206, 188], [178, 160, 144]],
      zones: [{ y0: -10, y1: F - 330, tw: 900, th: 1300, gap: 0, r: 6, bulge: 0, tilt: 0, col: 0 }, { y0: F - 330, y1: 910, tw: 84, th: 40, stagger: 0.5, gap: 5, r: 8, z: 2, bulge: 6, tilt: 6, col: 4 }] },
    ledge: slicePizza, ground: (p) => ground(p, CLAYT, C.paper, { matte: 1, drip: 9 }), bracket: false,
    letters: [['MENU', 212, 146, 30, '#f6d27a'], ['pizza', 212, 184, 25, '#f3ece0', -2], ['pizza (brown)', 212, 214, 23, '#f3ece0', -2], ['soup of regret', 212, 243, 21, '#f3ece0', -2], ['toilet: other side', 212, 276, 17, '#ff9ac4', -2]] };
}
