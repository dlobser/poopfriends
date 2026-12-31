// Pooccer: what is sculpted (the tools are clay.js's). x right (the way a kart faces), y UP in here, z toward us: everything is seen from straight above. Pitch units.
// Pale things (N) are tinted when they are drawn.
import { TEAMS, ANIMAL_IDS, PITCH as P } from '../core/catalog.js';
import { head, arms, HEAD_HALF } from './heads.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2, EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o }), N = [250, 248, 240], CREAM = [250, 236, 206], GOLD = [255, 192, 56], INK = [44, 32, 46], DARK = [74, 60, 82], STEEL = [176, 182, 196];
export const POO = [[128, 76, 38], [146, 90, 46], [104, 60, 32]], CORN = [255, 206, 70];
const rnd = (i) => { const s = S(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

/** a kart without its wheels, its bumper and its driver, in team t's colours */
const body = (t) => (k) => {
  const A = TEAMS[t].color, B = TEAMS[t].dark, L = A.map((v) => Math.min(255, v * 0.72 + 82));
  k.plate([-2, 0, -13], [33, 15, 3], 6, 2, INK, EN).rod([22, -19, -12], [22, 19, -12], 2.2, 2.2, STEEL, EN).rod([-24, -18, -12], [-24, 18, -12], 2.8, 2.8, STEEL, EN);
  k.coil([-10, 0, -8], [16, 0, -3], [33, 0, -9], 13.500, 9, A, en({ k: 3 })).ball([29, 0, -8], [9.500, 12.500, 7], A, en({ k: 5 }));      // the nose
  for (const s of [-1, 1]) k.coil([-21, s * 17.5, -8], [-6, s * 20.5, -5], [12, s * 16.5, -9], 7.6, 6, A, en({ k: 2 })).coil([-17, s * 19, -1.6], [-6, s * 21.5, 1], [8, s * 18, -2.4], 1.7, 1.4, L, en({ k: 1 })).rod([24, s * 9.500, -3], [31, s * 9, -4], 3.4, 3.4, CREAM, EN);      // side pods, and two lamps
  k.coil([12, 0, 9.4], [22, 0, 6.8], [33, 0, -0.5], 3.3, 2.6, CREAM, en({ k: 0.8 }));      // a stripe that points ahead
  k.ball([-8, 0, 2], [16, 14, 12], INK, en({ cut: 1, k: 2.5 })).ball([-8, 0, -8], [13, 12, 4], DARK, en({ k: 1 })).ring([-8, 0, -1.500], 14, 2.6, B, en({ k: 1.5, sq: 0.8 }));      // where he sits
  k.box([-29, 0, -4], [7.500, 11, 7], 3.5, B, en({ k: 1.5 })).disc([-29, 0, 4], 6.6, 2.4, 1.2, STEEL, en({ k: 0.5 })).disc([-29, 0, 6], 3, 1.6, 1, GOLD, en({ k: 0.4 }));      // the engine
  for (const s of [-1, 1]) k.rod([-29, s * 8.500, -6], [-39, s * 8.500, -7], 3.2, 4.2, GOLD, en({ k: 0.8 })).ball([-43, s * 8.500, -7], [4.2, 2.7, 2.7], INK, en({ cut: 1, k: 0.6 }));      // two pipes
};
/** a wheel from above, its treads a third of a step on each time, so that it can be seen to roll */
const wheel = (q) => (k) => { k.box([0, 0, 0], [11.500, 6.6, 9], 4.4, INK, en({ k: 1 })); for (let i = -2; i <= 2; i++) { const x = (i + q / 3) * 6; if (Math.abs(x) < 10) k.box([x, 0, 8.6 - x * x * 0.03], [1.25, 5.600, 1.4], 0.8, [104, 92, 108], en({ k: 0.8 })); } };
/** out of a coil from the rim to the peak */
const swirl = (k, R, turns, thick, c, z0 = -8, top = 16) => { const n = Math.round(turns * 6), at = (i) => { const u = i / n, a = u * turns * TAU, r = R * (1 - u) ** 0.8; return [K(a) * r, S(a) * r, z0 + top * u]; }; for (let i = 0; i < n; i++) { const a = at(i), e = at(i + 1), m = at(i + 0.5), w = (u) => thick * (1 - 0.55 * u); k.coil(a, m.map((v, q) => 2 * v - (a[q] + e[q]) / 2), e, w(i / n), w((i + 1) / n), c, en({ k: 1.4 })); } k.ball([1, 1, z0 + top + 2], [thick * 0.5, thick * 0.5, thick * 0.6], c, en({ k: 2 })); };
const kernel = (k, x, y, z, a) => k.ball([x, y, z], [3.5, 2.6, 2.6], CORN, en({ k: 0.5, rot: [0, 0, a * 57] }));

/** name: [how far it reaches from its middle, how it is made, more for solid()] */
export const THINGS = {
  body0: [46, body(0)], body1: [46, body(1)], wheel0: [14, wheel(0)], wheel1: [14, wheel(1)], wheel2: [14, wheel(2)],
  bumper: [30, (k) => k.coil([-5, -21, 0], [7, -13, 0], [5, 0, 0], 4.4, 5, N, EN).coil([5, 0, 0], [7, 13, 0], [-5, 21, 0], 5, 4.4, N, en({ k: 2 }))],
  ...Object.fromEntries(ANIMAL_IDS.flatMap((id) => [['arms-' + id, [32, arms(id), { cell: 16 }]], ['head-' + id, [HEAD_HALF, head(id), { cell: 16, lump: 0.25 }]]])),
  // ---- on the floor
  pile0: [32, (k) => { k.disc([0, 0, -14], 23, 6, 5, POO[0], en({ k: 3 })); swirl(k, 16.500, 2.3, 7.6, POO[0]); kernel(k, 12, -12, -2, 0.5); kernel(k, -16, 5, -3, 2); }, { lump: 0.5 }],
  pile1: [32, (k) => { k.coil([-17, -9, -8], [-2, -16, -5], [17, -8, -8], 8.6, 7, POO[1], en({ k: 1 })).coil([-14, 9, -7], [2, 3, -2], [18, 10, -8], 8.2, 6.6, POO[0], en({ k: 1.2 })).coil([-8, -5, 2], [2, 3, 7], [11, 0, 2], 6.600, 5.2, POO[1], en({ k: 1.2 })); kernel(k, 1, -11, 3, 1); kernel(k, -9, 11, 1.500, 0.2); kernel(k, 13, 9, 0, 2.4); }, { lump: 0.6 }],
  pile2: [32, (k) => { for (const [x, y, r, z, c] of [[0, 0, 15, -8, 0], [-14, 7, 9.500, -9, 2], [13, 9, 9, -9, 0], [12, -11, 10, -9, 2], [-10, -13, 9, -9, 0], [-3, 4, 9, 2, 1], [5, -4, 6.500, 5, 1]]) k.ball([x, y, z], [r, r * 0.94, r * 0.8], POO[c], en({ k: 1.4 })); kernel(k, -14, 9, -1.500, 1); kernel(k, 5, 8, 3, 2.2); }, { lump: 0.7 }],
  pile3: [32, (k) => { swirl(k, 11, 1.6, 7.6, POO[2], -9, 18); for (const [x, y] of [[-20, -8], [18, 13], [6, -21], [-14, 15]]) k.ball([x, y, -12], [6, 5.4, 4.4], POO[0], en({ k: 1 })); kernel(k, 10, -7, 1, 0.8); }, { lump: 0.5 }],
  can: [28, (k) => {      // beans, the lid bent back
    k.disc([0, 0, -8], 20, 10, 2, STEEL, EN).ring([0, 0, 2], 19, 2, [226, 230, 238], EN).disc([0, 0, 2], 17, 5, 1, [212, 96, 44], en({ cut: 1, k: 1 })); k.disc([0, 0, -4], 17, 3, 1, [222, 104, 46], EN);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 3.6 * Math.sqrt(i); k.ball([K(a) * r, S(a) * r, -0.5 + rnd(i)], [4.6, 3, 2.8], i % 3 ? [232, 128, 62] : [250, 164, 84], en({ k: 0.5, rot: [0, 0, rnd(i + 9) * 180] })); }
    k.disc([-17, 15, 6], 11, 1.4, 1, [214, 220, 230], en({ rot: [24, 24, 0] })).ring([-18, 16, 8], 4, 1.1, [150, 158, 172], en({ rot: [24, 24, 0] }));
    for (let i = 0; i < 22; i++) { const a = i * TAU / 22; k.ball([K(a) * 20.4, S(a) * 20.4, -5], [1.5, 1.5, 7], i % 2 ? [96, 190, 120] : [246, 238, 214], en({ k: 0.4 })); }
  }],
  // ---- what flies
  bit: [10, (k) => k.ball([0, 0, 0], [8, 6.8, 7], N, EN).ball([3, 3, 3], [4, 4, 4], N, en({ k: 2 }))],
  corn: [9, (k) => k.ball([0, 0, 0], [6.600, 5, 5], CORN, EN).ball([-3, 0, 2], [3, 3, 3], [255, 236, 170], en({ k: 1 }))],
  puff: [36, (k) => { for (const [x, y, r] of [[0, 0, 18], [-15, 6, 13], [15, 3, 14], [-6, -13, 13], [9, -12, 11], [4, 14, 12]]) k.ball([x, y, -r * 0.3], [r, r, r * 0.75], N, { k: 6, mat: 0 }); }],
  flame: [30, (k) => k.coil([15, 0, 0], [-2, 0, 0], [-25, 0, 0], 11, 2.4, [255, 120, 40], EN).coil([16, 0, 4], [4, 0, 5], [-10, 0, 4], 7.500, 2, [255, 222, 90], en({ k: 1 }))],
  star: [22, (k) => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.314; k.coil([0, 0, 0], [K(a) * 8, S(a) * 8, 0], [K(a) * 17, S(a) * 17, 0], 6.4, 2.4, [255, 210, 70], en({ k: 3 })); } }],
  fly: [16, (k) => { k.ball([0, 0, 0], [6.500, 4.4, 4.4], [40, 34, 58], EN).ball([6.500, 0, 1], [3.4, 3.8, 3], [196, 48, 60], EN); for (const s of [-1, 1]) k.ball([-4, s * 7, 3], [7, 3.4, 1], [226, 240, 248], en({ rot: [0, 0, s * 24] })); }],
  paper: [28, (k) => { const W = [252, 249, 240]; k.box([0, 0, 0], [21, 12, 2], 2, W, { rot: [14, 10, 12], k: 1 }).box([10, 7, 3], [10, 9, 1.8], 2, W, { rot: [-12, 14, 38], k: 2 }); for (let i = -2; i < 3; i++) k.ball([-6, i * 4.4, 3], [1.1, 1.3, 1.4], [206, 196, 184], { cut: 1, k: 0.4 }); }],
  bub: [16, (k) => k.ball([0, 0, 0], [13, 13, 13], [214, 240, 250], EN).ball([-4, 5, 11], [3.4, 3, 2], [255, 255, 255], EN)],
  bean: [12, (k) => k.coil([-6, -2, 0], [0, 5, 0], [6, -2, 0], 4.600, 4.600, [232, 124, 60], EN)],
};

/* ------------------------------------------------------------------ the bathroom: the pitch's middle at 0, 0 in here. s: -1 the left end, 1 the right */
export const ROOM = { x: 120, y: 36 };      // how far the picture reaches beyond the floor
const HX = P.L / 2, HY = P.W / 2, SIDE = [[206, 92, 146], [62, 146, 164]], CH = [250, 246, 238], M = P.mouth;
export function lines(k) {
  const c = [246, 240, 226], z = 1.5, r = 4.5; k.box([0, 0, z], [3.6, HY, 3], 2.4, c, EN).ring([0, 0, z - 0.5], 110, 4, c, EN).disc([0, 0, z], 12, 3.4, 2.4, c, EN);
  for (const s of [-1, 1]) { const n = 12, at = (u) => { const a = Math.PI * (0.5 + u / n); return [s * (HX + K(a) * 196), S(a) * 196, z - 0.5]; }; for (let i = 0; i < n; i++) { const a = at(i), e = at(i + 1), m = at(i + 0.5); k.coil(a, m.map((v, j) => 2 * v - (a[j] + e[j]) / 2), e, r - 0.5, r - 0.5, SIDE[s < 0 ? 0 : 1].map((v) => v * 0.7 + 74), EN); } }
}
export const wall = (s) => (k) => {
  const c = SIDE[s < 0 ? 0 : 1], w = P.wall; k.plate([0, 0, 4], [HX + w, HY + w, 14], P.corner + w, 7, c, en({ k: 1 })).plate([0, 0, 10], [HX, HY, 60], P.corner, 0.5, c.map((v) => v * 0.8), en({ cut: 1, k: 6 }))
    .box([-s * HX, 0, 0], [HX, HY + 60, 60], 1, c, en({ cut: 1, k: 2 })).box([s * (HX + 10), 0, 0], [40, M + 4, 60], 1, c, en({ cut: 1, k: 3 }));
};
/** the bowl, open to the floor: the goal */
export const toilet = (s) => (k) => {
  const T = TEAMS[s < 0 ? 0 : 1], x = (u) => s * (HX + u), IN = [214, 232, 234];
  k.ball([x(2), 0, 0], [84, M + 27, 24], CH, EN).box([x(-60), 0, 0], [60, 160, 60], 1, CH, en({ cut: 1, k: 3 })).ball([x(0), 0, 37], [65, M + 3, 30], IN, en({ cut: 1, k: 4 })).rod([x(0), -M, 1], [x(0), M, 1], 6.5, 6.5, CH, en({ k: 3 })).ball([x(29), 0, 7], [26, 62, 5], [120, 186, 204], en({ k: 1 }));
  k.box([x(100), 0, 6], [21, 84, 26], 9, CH, en({ k: 2 })).box([x(101), 0, 33], [23, 89, 5], 4, CH, en({ k: 0.6 })).disc([x(98), 0, 38], 11, 4, 2.500, GOLD, EN);
};
/** its seat, in the team's colour: from one end of the opening round to the other */
export const seat = (s) => (k) => {
  const T = TEAMS[s < 0 ? 0 : 1], c = T.color.map((v) => Math.min(255, v * 0.94 + 14)), n = 14, at = (u) => { const a = Math.PI * (u / n - 0.5); return [s * (HX + 1 + K(a) * 67), S(a) * (M + 10), 23]; };
  for (let i = 0; i < n; i++) { const a = at(i), e = at(i + 1), m = at(i + 0.5); k.coil(a, m.map((v, j) => 2 * v - (a[j] + e[j]) / 2), e, 8.6, 8.6, c, en({ k: 1 })); }
  for (const q of [-1, 1]) k.ball([s * (HX + 1), q * (M + 10), 22], [10.5, 10.5, 12], CREAM, en({ k: 0.6 }));      // its two ends: the posts
};
