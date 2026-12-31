// Poop Dig: everything else that is sculpted: the hard sweets, the treats, what flies about. Field units, y UP in here, z toward us. Pale things (N) are tinted when they are drawn.
import { FLAVOURS, SWEET } from '../core/catalog.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2, EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o }), N = [250, 248, 240], GOLD = [255, 200, 70], CREAM = [255, 246, 230];
/** a boiled sweet: a fat glossy pebble with a cream spiral let into it */
const sweet = (c) => (k) => {
  const R = SWEET.r, dk = c.map((v) => v * 0.72); k.ball([0, 0, 0], [R, R, 17], c, en({ k: 1 })).ring([0, 0, -1], R - 3.500, 4.5, dk, en({ k: 2 }));
  for (let j = 0; j < 5; j++) { const a0 = j * TAU / 5, at = (u) => { const a = a0 + u * 1.75, r = 3 + u * 22; return [K(a) * r, S(a) * r, 16.2 * Math.sqrt(Math.max(0.05, 1 - (r / R) ** 2)) - 0.4]; }; for (let i = 0; i < 3; i++) { const p = at(i / 3), q = at((i + 1) / 3), m = at((i + 0.5) / 3); k.coil(p, m.map((v, n) => 2 * v - (p[n] + q[n]) / 2), q, 1.6 + i * 1.1, 2.7 + i * 1.1, CREAM, en({ k: 0.7 })); } }
  k.ball([0, 0, 15], [4.500, 4.500, 3], CREAM, en({ k: 1 }));
};
const leaf = (k, x, y, a) => k.ball([x, y, 1], [5.500, 2.500, 1.8], [84, 164, 72], { rot: [0, 0, a], k: 0.5 });
export const THINGS = {
  ...Object.fromEntries(FLAVOURS.map((f, i) => ['sweet' + i, [36, sweet(f.sweet), { cell: 30, lump: 0.35 }]])),
  treat0: [20, (k) => { k.ball([-5.500, -5, 0], [8, 7.6, 7.600], [226, 26, 58], EN).ball([7, -7, 2], [7.4, 7, 7], [240, 40, 72], EN).coil([-5, 1, 1], [-3, 9, 1], [3, 14, 1], 1.200, 1.200, [96, 120, 50], {}).coil([7, -1, 2], [7, 7, 1], [3, 14, 1], 1.200, 1.200, [96, 120, 50], {}); leaf(k, 8, 13, -14); }],      // cherries
  treat1: [20, (k) => { k.coil([0, 5, 0], [0, 0, 0], [0, -11, 0], 10.500, 3, [240, 46, 66], en({ k: 3 })); for (let i = 0; i < 10; i++) { const y = 5 - (i % 5) * 4, x = (i % 2 ? 4.4 : -4) * (1 - (5 - y) * 0.035) + (i > 5 ? 1 : 0); k.ball([x, y, 9.6 - (5 - y) * 0.36], [0.9, 1.4, 0.8], GOLD, {}); } for (const a of [-150, -90, -30, 20]) leaf(k, K(a / 57.3) * -5, 12 + S(a / 57.3) * -1.500, a); }],      // a strawberry
  treat2: [20, (k) => { for (const s of [-1, 1]) k.coil([0, -11, 0], [s * 15, 0, 0], [s * 5, 8.500, 0], 4.4, 6.500, [214, 150, 84], { k: 3 }); k.ball([0, 0, 0], [7, 7, 5], [214, 150, 84], { k: 4 }); for (const s of [-1, 1]) k.coil([0, -8, 4], [s * 11, 0, 5], [s * 5, 7, 5], 2.800, 4.4, [240, 72, 142], en({ k: 2 })); k.ball([0, 0, 5], [5, 5, 3], [240, 72, 142], en({ k: 2 })); }],      // a heart biscuit
  lump: [13, (k) => k.ball([0, 0, 0], [9, 8, 8], N, EN).ball([4, 2, 3], [5, 4.6, 4.6], N, en({ k: 2 })).ball([-5, -2, 2], [4.500, 4.500, 4.500], N, en({ k: 2 }))],
  crumb: [10, (k) => k.box([0, 0, 0], [6, 5, 5], 3, N, { rot: [20, 30, 14] }).ball([4, 3, 1], [3.500, 3, 3], N, { k: 1.5 }), { lump: 1.200, cell: 8 }], crumb2: [10, (k) => k.ball([0, 0, 0], [7, 5, 5], N, { k: 1 }).ball([-4, -2, 2], [3.600, 3, 3], N, { k: 1.500 }), { lump: 1.400, cell: 7 }],
  shard: [12, (k) => k.wedge([0, 0, 0], [8, 6, 3], 1.2, 1.500, N, EN)],
  puff: [36, (k) => { for (const [x, y, r] of [[0, 0, 18], [-15, 6, 13], [15, 3, 14], [-6, -13, 13], [9, -12, 11], [4, 14, 12]]) k.ball([x, y, -r * 0.3], [r, r, r * 0.75], N, { k: 6, mat: 0 }); }],
  star: [22, (k) => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.314; k.coil([0, 0, 0], [K(a) * 8, S(a) * 8, 0], [K(a) * 17, S(a) * 17, 0], 6.4, 2.4, [255, 210, 70], en({ k: 3 })); } }],
  bub: [16, (k) => k.ball([0, 0, 0], [13, 13, 9], [196, 236, 252], EN).ball([-4, 5, 8], [3.4, 3, 2], [255, 255, 255], EN)],
  drop: [12, (k) => k.coil([-6, 0, 0], [0, 0, 0], [4, 0, 0], 1.5, 5, [150, 220, 250], EN)],
  conf: [10, (k) => k.box([0, 0, 0], [7, 4, 1.6], 1.500, N, en({ rot: [10, 14, 0] }))],
  splat: [32, (k) => { k.ball([0, 0, -2], [15, 14, 6], N, EN); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + S(i * 5) * 0.25, r = 19 + S(i * 9.1) * 6; k.coil([0, 0, -3], [K(a) * r * 0.5, S(a) * r * 0.5, -3], [K(a) * r, S(a) * r, -3], 5, 2.5 + S(i * 3) * 0.9, N, en({ k: 3 })); } }],
};
