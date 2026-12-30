// Poople: what is sculpted (the tools are clay.js's). x right, y up the screen, z toward us; the middle of a thing is where the stage thinks it is.
// Pale things (N) are tinted by the renderer.
import { EN, en } from './clay.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2, N = [250, 248, 240], INK = [30, 20, 34], WHITE = [250, 246, 236], PINK = [240, 70, 134], GOLD = [255, 192, 56], POO = [132, 78, 38], POOL = [166, 106, 56], POOD = [96, 54, 30], CORN = [255, 206, 70], LEAF = [92, 170, 78], BEAN = [116, 186, 92], CHILI = [226, 40, 40], PRUNE = [128, 66, 144], BODY = [250, 240, 218];

/* the six pictures, about 30 to either side of the middle, standing on z = 0 */
export const PICS = {
  poo: (k) => { k.disc([0, -17, 3], 26, 10, 9, POO, en({ rot: [90, 0, 0], k: 2 })).disc([1, -2, 3], 19, 9, 8, POOL, en({ rot: [90, 0, 0], k: 2 })).disc([-1, 11, 3], 12, 7, 6, POO, en({ rot: [90, 0, 0], k: 2 })).coil([-2, 16, 4], [3, 27, 4], [9, 28, 5], 6, 2, POOL, en({ k: 3 })); for (const s of [-1, 1]) k.ball([s * 7, -3, 21], [3.4, 4.2, 2.4], INK, { mat: 1 }); k.coil([-5, -14, 27], [0, -18, 28], [5, -14, 27], 1.6, 1.6, INK, EN); },
  corn: (k) => { k.ball([0, 3, 3], [13, 27, 10], CORN, en({ k: 1 })); for (let i = 0; i < 5; i++) for (let j = -1; j < 2; j++) k.ball([j * 8 * (1 - Math.abs(i - 2) * 0.1), -13 + i * 9, 11 - Math.abs(j) * 3], [4.4, 4.6, 3.4], [255, 220, 104], en({ k: 0.6 })); k.coil([0, -27, 4], [-20, -14, 9], [-19, 10, 5], 6, 3, LEAF, en({ k: 1 })).coil([0, -27, 4], [20, -16, 9], [19, 4, 5], 6, 3, LEAF, en({ k: 1 })); },
  bean: (k) => { k.coil([-13, 18, 4], [20, 4, 6], [-8, -19, 4], 12.500, 13.500, BEAN, en({ k: 2 })).coil([-15, 21, 13], [-6, 16, 17], [2, 9, 17], 2.6, 1.6, [206, 238, 180], en({ k: 1 })); },
  chili: (k) => { k.coil([15, 17, 5], [10, -14, 8], [-22, -21, 4], 11, 2.500, CHILI, en({ k: 1 })).ball([16, 20, 5], [10, 6, 8], LEAF, en({ k: 1 })).coil([17, 22, 5], [18, 30, 5], [10, 32, 6], 3, 2.6, LEAF, en({ k: 1 })).coil([12, 11, 14], [9, -1, 16], [0, -9, 14], 1.8, 1.2, [255, 170, 150], en({ k: 0.8 })); },
  prune: (k) => { k.ball([0, 0, 3], [24, 19, 13], PRUNE, en({ k: 1 })); for (const [a, b, c] of [[-14, 0, 14], [-2, 3, 17], [10, -1, 15]]) k.coil([a - 3, 11, 9], [a + 4, b, c], [a - 3, -12, 9], 2.2, 2.2, [84, 40, 104], { cut: 1, mat: 3, k: 2 }); k.ball([0, 20, 4], [4, 3, 4], [150, 104, 60], en({ k: 1 })); },
  fly: (k) => { for (const s of [-1, 1]) k.ball([s * 15, 9, 4], [14, 8.500, 2.500], [176, 214, 236], en({ rot: [0, 0, s * 26], k: 0.6 })); k.ball([0, -8, 5], [10, 16, 9], [58, 54, 82], EN).ball([0, 12, 7], [10, 8, 8], [58, 54, 82], en({ k: 1 })); for (const y of [-3, -12]) k.disc([0, y, 5], 10, 2, 1.500, [226, 190, 70], en({ rot: [90, 0, 0], k: 0.6 })); for (const s of [-1, 1]) { k.ball([s * 6, 15, 13], [5, 5.500, 4], [232, 46, 70], EN); for (const y of [3, -6, -14]) k.coil([s * 8, y, 5], [s * 17, y - 1, 6], [s * 20, y - 8, 1], 1.500, 1.200, INK, EN); } },
};
export const PIC_IDS = Object.keys(PICS);
/** a die with three of its pictures: the front, the top, the right side */
const cube = (front, top, side) => (k) => { k.box([0, 0, 0], [36, 36, 36], 11, BODY, { mat: 14 }); for (const [pic, p, r] of [[front, [0, 0, 35], [0, 0, 0]], [top, [0, 35, 0], [-90, 0, 0]], [side, [35, 0, 0], [0, 90, 0]]]) if (pic) { k.on(p, r, 0.86); PICS[pic](k); } k.on(); };

const lump = (bits, c = POO, l = POOL) => (k) => { k.ball([0, -1, 0], [17, 13, 14], c, en({ k: 2 })).ball([-5, 5, 4], [10, 7, 9], l, en({ k: 5 })).ball([8, -3, 5], [7, 7, 7], c, en({ k: 4 })); if (bits) for (const [x, y, z] of [[-9, -3, 12], [4, 5, 11], [11, -6, 10], [-2, -9, 12]]) k.ball([x, y, z], [3.6, 3.2, 3], bits, en({ k: 0.6 })); };

/** name: [how far it reaches from its middle, how it is made, how far it leans, how it is turned] */
export const THINGS = {
  ...Object.fromEntries(PIC_IDS.map((f, i) => ['die' + i, [50, cube(f, PIC_IDS[(i + 2) % 6], PIC_IDS[(i + 3) % 6]), 13, -11]])),
  ...Object.fromEntries([[40, 30, 'poo', 'fly', 'corn'], [-35, 40, 'chili', 'corn', 'bean'], [70, -30, 'prune', 'poo', 'chili'], [25, -50, 'corn', 'bean', 'fly'], [-60, 20, 'bean', 'prune', 'poo']].map(([a, b, f, t, s], i) => ['tum' + i, [58, cube(f, t, s), a, b]])),
  ...Object.fromEntries(PIC_IDS.map((f) => [f, [36, PICS[f], 0]])),
  lump0: [21, lump(null), 0], lump1: [21, lump(CORN), 0], lump2: [21, lump(BEAN), 0], lump3: [21, lump(CHILI), 0], lump4: [21, lump(PRUNE, [118, 64, 50], [148, 88, 72]), 0], lump5: [21, lump([210, 206, 196], [110, 82, 58], [140, 110, 84]), 0],
  bug: [20, (k) => { for (const s of [-1, 1]) k.ball([s * 8, 6, 2], [8, 5, 1.500], [190, 224, 244], en({ rot: [0, 0, s * 26], k: 0.6 })); k.ball([0, -3, 3], [6, 9, 5], [50, 46, 72], EN).ball([0, 7, 5], [6, 5, 5], [50, 46, 72], en({ k: 1 })); for (const s of [-1, 1]) k.ball([s * 3.4, 9, 9], [3, 3.2, 2.500], [232, 46, 70], EN); }, 0],
  flag: [24, (k) => k.coil([-16, 8, 0], [0, 14, 4], [16, 6, 0], 5, 4, N, en({ k: 1 })).coil([-16, 0, 0], [0, 5, 4], [15, -2, 0], 5, 4, N, en({ k: 3 })).coil([-16, -8, 0], [0, -4, 4], [16, -9, 0], 5, 4, N, en({ k: 3 })), 0],
  splat: [40, (k) => { k.ball([0, 0, -2], [20, 18, 5], N, en({ k: 3 })); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, r = 20 + (i * 7) % 11; k.coil([0, 0, -2], [K(a) * r * 0.6, S(a) * r * 0.6, 0], [K(a) * r, S(a) * r, -2], 6, 4 + i % 3, N, en({ k: 4 })); } }, 0],
  bit: [10, (k) => k.ball([0, 0, 0], [8, 7.2, 7], N, EN).ball([3, 3, 3], [4, 4, 4], N, en({ k: 2 })), 0],
  puff: [48, (k) => { for (const [x, y, r] of [[0, 0, 23], [-20, 8, 17], [20, 4, 18], [-8, -17, 16], [12, -16, 14], [6, 19, 15]]) k.ball([x, y, 0], [r, r, r * 0.8], [240, 238, 226], { k: 7 }); }, 0],
  star: [30, (k) => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.314; k.coil([0, 0, 0], [K(a) * 10, S(a) * 10, 0], [K(a) * 22, S(a) * 22, 0], 8, 3, N, en({ k: 3 })); } }, 0],
  swatter: [60, (k) => { k.plate([0, 26, 0], [25, 27, 4], 9, 3, [250, 122, 40], EN); for (const x of [-12, 0, 12]) for (const y of [14, 26, 38]) k.box([x, y, 6], [3.6, 3.6, 8], 1, INK, { cut: 1, mat: 3, k: 0.5 }); k.rod([0, 0, 0], [0, -52, 0], 4, 5, GOLD, EN); }, 0],
};
/** the closed toilet the stack stands on: 0, 0, 0 is the floor under it; the lid's top is 138 up */
export function toilet(k) {
  k.ball([0, 62, 0], [66, 44, 52], WHITE, EN).disc([0, 34, 0], 38, 34, 12, WHITE, en({ rot: [90, 0, 0], k: 14 })).disc([0, 6, 0], 52, 8, 5, WHITE, en({ rot: [90, 0, 0], k: 5 })).disc([0, 92, 0], 72, 12, 8, WHITE, en({ rot: [84, 0, 0], k: 4 }));
  k.disc([0, 112, 2], 78, 9, 7, PINK, en({ rot: [80, 0, 0], k: 1 })).disc([0, 127, 2], 82, 9, 8, [246, 96, 154], en({ rot: [78, 0, 0], k: 1 })).disc([0, 134, 4], 58, 4, 4, [250, 138, 180], en({ rot: [78, 0, 0], k: 2 }));
  k.plate([0, 166, -80], [84, 46, 20], 14, 9, WHITE, EN).plate([0, 216, -78], [90, 9, 25], 7, 7, WHITE, EN).rod([-64, 190, -58], [-44, 188, -52], 4.5, 4, GOLD, EN).ball([-66, 190, -56], [7, 7, 6], GOLD, en({ k: 1.5 }));
}
