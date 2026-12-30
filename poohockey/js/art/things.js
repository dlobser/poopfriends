// Poop Hockey: what is sculpted (the tools are clay.js's). Units of the table; x right, y UP in here, z toward us. Seen from straight above.
// Things that are tinted are pale: the renderer multiplies a colour in.
import { TABLE as T, PLAYER_COLORS } from '../core/catalog.js';
const N = [250, 248, 240], EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o }), K = Math.cos, S = Math.sin, TAU = Math.PI * 2, D = Math.PI / 180;
const PALE = [238, 232, 224], STEEL = [170, 182, 196], DARK = [24, 18, 32], WOOD = [214, 156, 92], WOOD2 = [168, 108, 58], WATER = [120, 200, 236];

/** name: [how far it reaches from its middle, how it is made] */
export const THINGS = {
  /** the puck, a poop seen from above: a fat round pat. 35 across its half */
  poop: [40, (k) => k.disc([0, 0, 0], 34, 11, 10, N, en({ k: 3 })).ball([0, 0, 4], [27, 27, 13], N, en({ k: 8 }))],
  /** its coil, laid over it and turned with it: twice round and up to a point */
  swirl: [34, (k) => { const n = 13, at = (i) => { const u = i / n, a = u * 2.2 * TAU, r = 3 + 21 * (1 - u) ** 0.85; return [K(a) * r, S(a) * r, 2 + 17 * u]; };
    for (let i = 0; i < n; i++) { const a = at(i), c = at(i + 1), m = at(i + 0.5), b = m.map((v, q) => 2 * v - (a[q] + c[q]) / 2); k.coil(a, b, c, 9 - 4.6 * i / n, 9 - 4.6 * (i + 1) / n, N, en({ k: 2 })); } k.ball([0, 0, 21], [4.5, 4.5, 5], N, en({ k: 2 })); }],
  /** the rubber cup of a plunger from above, 56 across its half */
  cup: [60, (k) => { k.disc([0, 0, -8], 55, 8, 7, PALE, en({ k: 3 })).ball([0, 0, -8], [48, 48, 26], PALE, en({ k: 6 })).disc([0, 0, 14], 25, 8, 5, PALE, en({ k: 5 })); k.ring([0, 0, 2], 42, 2, PALE, en({ cut: 1, k: 3 })); }],
  /** the ring round it in the player's colour, 60 across its half */
  ring: [66, (k) => k.ring([0, 0, 0], 56, 5.6, N, EN)],
  /** the end of the handle */
  knob: [20, (k) => k.disc([0, 0, 0], 15.5, 10, 5, WOOD, en({ k: 1 })).ring([0, 0, 9.5], 9, 0.9, WOOD2, EN).ring([0, 0, 10], 4.4, 0.8, WOOD2, EN)],
  puddle: [138, (k) => { for (const [a, r, q] of [[0.1, 78, 50], [0.95, 92, 34], [1.7, 74, 52], [2.6, 88, 40], [3.35, 72, 55], [4.2, 90, 37], [4.9, 78, 48], [5.65, 94, 31]]) k.disc([K(a) * r, S(a) * r, -3], q, 6, 5, WATER, en({ k: 18 })); k.disc([0, 0, -3], 90, 6, 5, WATER, en({ k: 18 }));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const at = (u) => { const a = j * TAU / 3 + u * 0.46, r = 22 + u * 12.5; return [K(a) * r, S(a) * r, 5]; }, a = at(i), c = at(i + 1), m = at(i + 0.5), b = m.map((v, q) => 2 * v - (a[q] + c[q]) / 2); k.coil(a, b, c, 3 + i * 0.9, 3.9 + i * 0.9, [226, 248, 255], en({ k: 2 })); } }],
  drop: [30, (k) => k.ball([0, 0, 0], [26, 26, 20], WATER, en({ k: 3 })).ball([-8, 9, 15], [6, 5, 4], N, EN)],
  bit: [10, (k) => k.ball([0, 0, 0], [8, 7.4, 7], N, EN)],
  bub: [16, (k) => k.ball([0, 0, 0], [13, 13, 13], [226, 246, 252], EN).ball([-4, 5, 11], [3.4, 3, 2], [255, 255, 255], EN)],
  arrow: [34, (k) => k.rod([-22, 0, 0], [8, 0, 0], 7, 7, N, EN).rod([24, 0, 0], [4, 19, 0], 6.6, 6, N, en({ k: 1 })).rod([24, 0, 0], [4, -19, 0], 6.6, 6, N, en({ k: 1 }))],
  splat: [60, (k) => { const G = [150, 168, 82]; for (const [x, y, r] of [[0, 0, 25], [-20, 8, 16], [19, -9, 17], [6, 19, 14], [-12, -20, 13]]) k.ball([x, y, -3], [r, r, 6], G, en({ k: 6 })); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, l = 38 + 9 * S(i * 2.7); k.ball([K(a) * l, S(a) * l, -3], [5 + 2 * S(i * 4), 5, 4], G, en({ k: 5 })); } }],
  paper: [46, (k) => { const P = [250, 246, 236]; k.box([0, 0, 0], [32, 17, 2.4], 2, P, { rot: [0, 0, 14], k: 1 }).box([14, 12, 3], [14, 13, 2.2], 2, P, { rot: [6, 8, 40], k: 2 }); for (let i = -2; i < 3; i++) k.ball([-9 + S(i) * 2, i * 6.2, 3.4], [1.3, 1.6, 1.6], [214, 204, 190], { cut: 1, k: 0.5 }); }],
};

/* ---- the table: 2 (L + end) by 2 (W + wall) units, its middle at 0, 0. Player 1's end (left) hot pink, player 2's teal */
export const TABLE_W = 2 * (T.L + T.end), TABLE_H = 2 * (T.W + T.wall);
const FLOOR = [[86, 82, 138], [76, 72, 126]], GROUT = [46, 40, 74], LINE = [196, 196, 226], SIDE = [PLAYER_COLORS[0], [30, 158, 164]], POST = [252, 196, 52];
const rnd = (i, j) => { const s = S(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function floor(k) {
  k.box([0, 0, -20], [T.L + 20, T.W + 20, 9], 2, GROUT, EN); const q = 90;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { const c = FLOOR[(i + j) & 1], v = 0.94 + 0.12 * rnd(i, j); k.box([(i - 7.5) * q, (j - 3.5) * q, -12], [q / 2 - 2.4, q / 2 - 2.4, 7], 5, c.map((n) => n * v), en({ rot: [(rnd(i, j + 20) - 0.5) * 1.6, (rnd(i + 30, j) - 0.5) * 1.6, 0] })); }
}
export function lines(k) {
  k.box([0, 0, -5], [4, T.W, 2.4], 2, LINE, EN).ring([0, 0, -5.4], 118, 4, LINE, EN).disc([0, 0, -5], 13, 2.6, 2, LINE, EN);
  for (const s of [-1, 1]) { const n = 14, at = (u) => { const a = (90 + 180 * u / n) * D; return [s * (T.L + K(a) * 214), S(a) * 214, -5.4]; }; for (let i = 0; i < n; i++) { const a = at(i), c = at(i + 1), m = at(i + 0.5); k.coil(a, m.map((v, j) => 2 * v - (a[j] + c[j]) / 2), c, 4, 4, SIDE[s < 0 ? 0 : 1].map((v) => v * 0.6 + 90), EN); } }
}
/** one half of the wall. s: -1 player 1's */
export const wall = (s) => (k) => {
  const c = SIDE[s < 0 ? 0 : 1], w = T.L + T.end; k.box([s * w / 2, 0, 2], [w / 2, T.W + T.wall, 20], 12, c, en({ k: 1 })); k.plate([0, 0, 10], [T.L, T.W, 44], T.corner, 1, c, { cut: 1, k: 5, mat: 3 }).box([s * (T.L + 26), 0, 10], [38, T.mouth, 44], 6, c, { cut: 1, k: 5, mat: 3 });
  for (const y of [-1, 1]) { k.rod([s * 20, y * (T.W + 25), 21], [s * (T.L - 30), y * (T.W + 25), 21], 5, 5, [255, 240, 214], EN); for (let i = 0; i < 7; i++) k.ball([s * (80 + i * 96), y * (T.W + 25), 24], [9, 9, 6], POST, EN); }
};
export const drain = (s) => (k) => {
  const x = s * (T.L + 31), h = T.mouth - 3; k.box([x, 0, -21], [36, h + 2, 5], 3, DARK, EN);
  for (const y of [-1, 1]) k.rod([x - 31, y * h, -7], [x + 31, y * h, -7], 5, 5, STEEL, EN); for (const u of [-1, 1]) k.rod([x + u * 31, -h, -7], [x + u * 31, h, -7], 5, 5, STEEL, EN);
  for (let i = -5; i < 6; i++) k.rod([x - 31, i * 25, -9], [x + 31, i * 25, -9], 4.6, 4.6, STEEL, EN);
  for (const y of [-1, 1]) k.disc([s * (T.L + T.post + 2), y * (T.mouth + T.post), 10], T.post + 4, 19, 7, POST, EN).ball([s * (T.L + T.post + 2), y * (T.mouth + T.post), 28], [7, 7, 5], [255, 240, 200], EN);
};
