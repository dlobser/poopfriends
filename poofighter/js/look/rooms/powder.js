import { C, EN, en, S, K, D, dreamy, candle, frame, toilet, slab, ground } from './kit.js';

const MARB = [226, 218, 214], ROSE = [196, 158, 166];
/** the origin is the bottom of the drop; `n` arms */
const chandelier = (n) => (k) => {
  k.rod([0, 40, 0], [0, 300, 0], 2.4, 2.4, C.gold, EN).ball([0, 48, 0], [15, 22, 15], C.gold, EN).ball([0, 14, 0], [22, 14, 22], C.gold, en({ k: 6 })).ball([0, -12, 0], [8, 12, 8], C.paper, EN);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 180 * D, x = K(a) * 92, z = S(a) * 40; k.coil([0, 14, 0], [x * 0.6, -30, z * 0.6], [x, 20, z], 5, 4, C.gold, en({ k: 2 })).disc([x, 24, z], 12, 4, 2, C.gold, en({ rot: [90, 0, 0] })).coil([x * 0.5, -14, z], [x * 0.5, -26, z], [x * 0.5, -34, z], 2.4, 5, C.paper, EN); }
};
const flames = (n) => (k) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 180 * D, x = K(a) * 92, z = S(a) * 40; k.rod([x, 28, z], [x, 46, z], 5, 5, C.paper, EN).coil([x, 52, z], [x - 2, 62, z], [x + 1, 74, z], 7, 1.4, C.white, { mat: 4 }); } };
const fern = (k) => {
  k.coil([0, 84, 0], [0, 50, 0], [0, 12, 0], 48, 34, C.gold, EN).box([0, 128, 0], [80, 30, 80], 1, C.gold, { cut: 1, k: 3, mat: 3 }).ball([0, 96, 0], [42, 10, 34], C.choc);
  for (let i = 0; i < 11; i++) { const a = (18 + i * 14.4) * D, l = 118 + (i % 3) * 26, x = K(a), y = S(a); k.coil([x * 8, 98, (i % 3) * 10 - 6], [x * l * 0.7, 98 + y * l * 1.25, (i % 3) * 18], [x * l * 1.18, 90 + y * l * 0.82, (i % 3) * 20], 8, 3, i & 1 ? C.leaf : [104, 168, 104], { k: 1 });
    for (let j = 2; j < 6; j++) { const t = j / 6, px = 2 * (1 - t) * t * x * l * 0.7 + t * t * x * l * 1.18, py = 98 + 2 * (1 - t) * t * y * l * 1.25 + t * t * (y * l * 0.82 - 8); k.ball([px, py - 7, (i % 3) * 18 + 4], [11 - j, 13 - j, 4], i & 1 ? C.leaf : [104, 168, 104], { rot: [0, 0, 30 * x], k: 2 }); } }
};
const vanity = (k) => {
  k.box([0, 172, 10], [270, 14, 58], 8, MARB, EN).box([0, 150, 16], [254, 12, 46], 6, C.gold, EN);
  for (const s of [-1, 1]) { k.coil([s * 236, 140, 40], [s * 262, 70, 48], [s * 222, 6, 40], 12, 8, C.gold, en({ k: 2 })); k.ball([s * 222, 7, 42], [15, 8, 14], C.gold, EN);
    k.ball([s * 128, 206, 14], [70, 32, 40], C.white, EN).box([s * 128, 238, 14], [84, 18, 70], 2, C.white, { cut: 1, k: 3, mat: 3 });
    k.coil([s * 128, 206, -24], [s * 128, 284, -20], [s * 128, 246, 20], 7, 6, C.gold, EN).ball([s * 128, 262, -4], [12, 9, 10], C.gold, en({ k: 3 })).ball([s * 128 + 3, 238, 24], [6, 4, 8], C.orange, EN); }   // the taps are swans
  k.ball([0, 206, 10], [18, 22, 16], C.blush, EN).rod([0, 226, 10], [0, 240, 10], 5, 5, C.gold, EN).ball([0, 250, 10], [10, 10, 10], C.gold, EN);
};
const pouffe = (k) => { k.ball([0, 50, 0], [74, 30, 46], C.plum, { k: 1 }).ball([0, 76, 32], [6, 6, 4], C.gold, EN); k.ball([0, 26, 0], [70, 18, 42], [84, 32, 80], { k: 6 }).rod([-60, 32, 26], [60, 32, 26], 5, 5, C.gold, EN); for (const s of [-1, 1]) k.ball([s * 46, 6, 20], [10, 8, 10], C.gold, EN); };
const towels = (k) => { for (const [x, y] of [[-34, 22], [6, 22], [46, 22], [-14, 56], [26, 56], [6, 90]]) k.disc([x, y, 10], 19, 40, 8, C.paper, {}).coil([x - 9, y + 2, 51], [x + 2, y + 13, 52], [x + 8, y - 3, 51], 2, 2, ROSE, { k: 1 }); k.box([6, 8, 10], [78, 10, 46], 8, C.gold, EN); };

export default function powder(F) {
  const O = [], split = F - 300, L = [];
  for (const x of [330, 1270]) { L.push({ objs: [], lamp: { at: [x, 150, 130], color: [6.2, 4.7, 3.0], reach: 190 } }); O.push({ build: chandelier(5), at: [x, 150, 76], lump: 0.3 }, { build: flames(5), at: [x, 150, 76], lump: 0 }); }
  O.push({ build: (k) => k.rod([-20, 0, 0], [1640, 0, 0], 13, 13, C.gold, EN).rod([-20, -26, 0], [1640, -26, 0], 6, 6, C.gold, EN), at: [0, split, 6], lump: 0.4 });
  O.push({ build: frame(470, 270, 134, 16, C.gold), at: [800, 200, 2], lump: 0.6 }, { build: (k) => { k.ball([0, 0, 0], [34, 26, 14], C.gold, EN); for (const s of [-1, 1]) k.coil([s * 20, 0, 0], [s * 66, 26, 0], [s * 84, -8, 0], 12, 5, C.gold, en({ k: 4 })).ball([s * 82, -8, 2], [10, 10, 7], C.gold, en({ k: 2 })); }, at: [800, 60, 14], lump: 0.4 });
  O.push({ build: vanity, at: [800, F, 24], lump: 0.5 }, { build: fern, at: [112, F, 40], s: 1.15, lump: 0.5 }, { build: toilet([252, 204, 92], [236, 172, 48], [255, 226, 140]), at: [1444, F, 20], s: 0.92, lump: 0.4 });
  O.push({ build: pouffe, at: [1196, F, 40], lump: 0.6 }, { build: towels, at: [372, F, 40], lump: 0.6 });
  // veins in the marble
  O.push({ build: (k) => { for (let i = 0; i < 8; i++) { const x = i * 214 + S(i * 7) * 30, y = 40 + (i * 97 % 190); k.coil([x, y + 60, 0], [x + 40, y + 10, 0], [x + 18, y - 40, 0], 0.8, 1.5, i % 3 ? [192, 184, 190] : [210, 190, 156]).coil([x + 24, y + 6, 0], [x + 60, y - 6, 0], [x + 76, y - 44, 0], 1.2, 0.7, [192, 184, 190]); } }, at: [0, F, 1.4], lump: 0.2 });
  return { objs: O, lights: L, sky: [0.54, 0.50, 0.54],
    far: dreamy(1600, 900, [[214, 186, 186], [170, 134, 148]], [[660, 150, 60, 54, [255, 232, 186], 0.8], [930, 140, 74, 60, [255, 236, 196], 0.8], [800, 320, 260, 70, [130, 94, 116], 0.6], [740, 210, 26, 90, [232, 208, 204], 0.6], [890, 220, 34, 100, [146, 110, 128], 0.6]], (g) => { g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 26; g.beginPath(); g.moveTo(640, 330); g.lineTo(800, 60); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(690, 330); g.lineTo(850, 60); g.stroke(); }),
    wall: { holes: [{ x: 800, y: 200, w: 470, h: 270, r: 134 }], colors: [[204, 172, 178], [204, 172, 178], [196, 160, 168], [180, 142, 152], [208, 200, 204], [198, 190, 196], [214, 204, 204], [168, 156, 166]],
      zones: [{ y0: -10, y1: split, tw: 72, th: 1400, gap: 7, r: 5, bulge: 4, tilt: 0, col: 0 }, { y0: split, y1: 910, tw: 228, th: 150, gap: 3, r: 5, bulge: 3, tilt: 2, z: 2, col: 4 }] },
    ledge: (p) => slab(p, C.paper, C.gold), ground: (p) => ground(p, MARB, C.plum, { drip: 7 }) };
}
