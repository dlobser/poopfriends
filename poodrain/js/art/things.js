// Round the Bend: every picture of the game, as lumps of clay (CONTRACT.md section 5, names and sizes in catalog.SPRITES). The splashes, puffs and the toilet
// roll are The Runs' (from Poo Golf); the rest is new. Units of the world. Everything is seen from straight above: x right, y UP (a sprite's own "down" is -y here), z toward us.
//
// Which way is up: a sprite points along +x and the pipe runs DOWN the screen, so a poop swimming down the screen has its +x at the bottom.
// Its face is therefore built with its "up" towards -x: eyes behind, mouth in front, and it reads the right way up on the screen.
// Steering LEFT is towards the left of the screen, which is a sprite's own +y down, here -y.
// What hurts is solid, matt or metal, with no rim; what is good sits on a bright disc with a pale rim.
import { C, EN, en } from './clay.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2, D = Math.PI / 180;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rnd = (n) => { const s = S(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const EYE = [22, 14, 22], MOUTH = [70, 16, 34], TONGUE = [240, 96, 128], N = C.snow, wet = { mat: 3, k: 5 };

/* ------------------------------------------------------------------ the poop: pale, its owner's colour is multiplied in */
const PALE = [246, 236, 222], PALE2 = [226, 212, 196];
function poop(k) { const o = en({ k: 4 });
  k.ball([12, 0, 0], [19, 21, 15], PALE, o);
  for (const [x, h, r] of [[-3, 13, 8.6], [-14, 10, 7.4], [-23, 6, 5.6]]) k.coil([x + 3, -h, -2], [x - 6, 0, 9], [x + 3, h, -2], r, r, x === -14 ? PALE2 : PALE, en({ k: 2.2 }));
  k.coil([-24, 0, 0], [-31, 1, 1], [-31, 7, 2], 4.4, 1.6, PALE, o); }
function poopHit(k) { const o = en({ k: 5 }); k.ball([12, 0, 0], [15, 28, 11], PALE, o);
  for (const [x, h, r] of [[0, 17, 8], [-10, 11, 6.6]]) k.coil([x + 5, -h, -2], [x - 5, 0, 6], [x + 5, h, -2], r, r, x ? PALE2 : PALE, en({ k: 2.4 })); for (const s of [-1, 1]) k.ball([20, s * 25, 0], [7, 6, 5], PALE, o).ball([25, s * 13, 0], [5, 6, 5], PALE, o); k.coil([-15, 0, 0], [-22, 3, 1], [-20, 9, 2], 4, 1.8, PALE, o); }
function poopOut(k) { const o = en({ k: 5 }); k.ball([8, 0, 0], [17, 18, 9], PALE, o).coil([-6, -10, -2], [-14, 0, 5], [-6, 10, -2], 7, 7, PALE2, en({ k: 2.4 }));
  k.ring([1, 0, -5], 26, 2.2, PALE, en({ k: 1 })); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = 25 + 4 * S(i * 2.7); k.ball([1 + K(a) * r, S(a) * r * 0.86, -5], [6, 5, 3], PALE2, o); } }

/** eyes and mouth. at: how far the whole face has gone round to the side (y, up here). open: the mouth's half width and half height */
const Z = 15;
const eye = (k, x, y, r) => k.ball([x, y, Z], [r * 1.12, r, r * 0.6], EYE, EN).ball([x - r * 0.42, y + r * 0.34, Z + r * 0.45], [r * 0.36, r * 0.36, r * 0.25], N, EN);
const grin = (k, x, y, w, h) => k.ball([x, y, Z], [h, w, 3], MOUTH, EN).ball([x + h * 0.4, y, Z + 1.6], [h * 0.5, w * 0.6, 2], TONGUE, EN);
const line = (k, a, b, r = 1.9, c = EYE) => k.rod([a[0], a[1], Z], [b[0], b[1], Z], r, r, c, EN);
const FACE = {
  swim: (k) => { eye(k, 5, 9, 6.6); eye(k, 5, -9, 6.6); grin(k, 19, 0, 6, 3.4); },
  left: (k) => { eye(k, 5, 1, 6.4); eye(k, 6, -15, 5.6); grin(k, 19, -9, 5, 3.4); },
  right: (k) => { eye(k, 5, -1, 6.4); eye(k, 6, 15, 5.6); grin(k, 19, 9, 5, 3.4); },
  ouch: (k) => { for (const s of [-1, 1]) { line(k, [-1, s * 15], [5, s * 5], 2.4); line(k, [11, s * 15], [5, s * 5], 2.4); } grin(k, 21, 0, 8, 5); },
  zoom: (k) => { for (const s of [-1, 1]) { eye(k, 5, s * 9.4, 7); k.rod([-4, s * 5, Z + 4], [-2.4, s * 15, Z + 4], 2.4, 2, EYE, EN); } k.ball([19.5, 0, Z], [5, 11, 3], MOUTH, EN).box([17, 0, Z + 2], [1.8, 8.4, 1.4], 1, N, EN); },
  out: (k) => { for (const s of [-1, 1]) { line(k, [0, s * 9 - 5], [10, s * 9 + 5], 2); line(k, [0, s * 9 + 5], [10, s * 9 - 5], 2); } line(k, [18, -7], [18, 7], 1.9); k.ball([22, 4, Z + 1], [5, 3.6, 2.4], TONGUE, EN); },
  win: (k) => { for (const s of [-1, 1]) k.coil([7, s * 9 - 6, Z], [-5, s * 9, Z], [7, s * 9 + 6, Z], 2.4, 2.4, EYE, EN); grin(k, 18, 0, 10, 6); },
};

/* ------------------------------------------------------------------ what hurts */
const scowl = (k, x, z, u, e) => { for (const s of [-1, 1]) { k.ball([x, s * e, z], [u * 1.1, u, u * 0.6], N, EN).ball([x + u * 0.25, s * (e - u * 0.25), z + u * 0.45], [u * 0.62, u * 0.58, u * 0.4], EYE, EN); k.rod([x - u * 1.25, s * (e + u * 0.9), z + u * 0.7], [x - u * 0.35, s * (e - u * 0.8), z + u * 0.8], u * 0.36, u * 0.42, EYE, EN); } };
const hairball = (base, hi, lo) => (k) => { k.ball([0, 0, 0], [18, 18, 12], base, { k: 2 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 8 + 9 * rnd(i), b = a + 1.2 + rnd(i + 50), q = 13 + 9 * rnd(i + 9), c = [base, hi, lo][i % 3];
  k.coil([K(a) * r, S(a) * r, 9 - r * 0.3], [K((a + b) / 2) * (q + 8), S((a + b) / 2) * (q + 8), 8], [K(b) * q, S(b) * q, 2], 2.1, 1.3, c, { k: 0.5 }); } scowl(k, 2, 15, 4.6, 6); };
const TOY = {
  car: (k) => { for (const x of [-11, 12]) for (const s of [-1, 1]) k.box([x, s * 11.4, -2], [5, 3.6, 5], 2, [44, 34, 48], EN); k.box([0, 0, 0], [20.5, 10.6, 7], 6, [226, 44, 44], EN).box([-3, 0, 7], [10, 8.4, 5], 4, [226, 44, 44], en({ k: 1 })).box([6, 0, 9], [2.6, 7, 3.4], 1.4, [40, 62, 84], EN).box([-12, 0, 9], [2.2, 7, 3.2], 1.4, [40, 62, 84], EN).rod([-9, 0, 12.6], [2, 0, 12.6], 1.8, 1.8, N, EN); for (const s of [-1, 1]) k.ball([19, s * 6.4, 3], [2.6, 2.6, 2.6], [255, 226, 120], EN); },
  brick: (k) => { k.box([0, 0, 0], [20.5, 13, 8], 2.4, [44, 112, 206], EN); for (const x of [-13, 0, 13]) for (const s of [-1, 1]) k.disc([x, s * 6.2, 10], 4.4, 3, 1.4, [70, 140, 228], EN); },
  dino: (k) => { const G = [90, 172, 74], L = [244, 206, 70]; k.ball([-1, 0, 0], [13, 9.6, 9], G, EN).ball([13, 0, 3], [8.4, 6.8, 7], G, en({ k: 4 })).coil([-10, 0, 0], [-18, 1, 0], [-20.5, 9, 0], 6, 1.6, G, en({ k: 3 })); for (const [x, y, a] of [[7, 9, 1], [-6, 10, -1]]) for (const s of [-1, 1]) k.rod([x, s * 5, -1], [x + a * 4, s * (y + 3.4), -1], 3.6, 3, G, en({ k: 2 })); for (let i = 0; i < 5; i++) k.ball([8 - i * 5.4, 0, 9 - Math.abs(i - 1.6) * 1.4], [3, 2.2, 3.6], L, EN); for (const s of [-1, 1]) k.ball([15, s * 4.2, 8], [2, 2, 1.6], EYE, EN); },
  marble: (k) => { k.ball([0, 0, 0], [20, 20, 20], [66, 190, 176], { mat: 1 }).coil([-12, -9, 15], [3, 3, 23], [12, 10, 14], 3.6, 3, [250, 236, 214], { mat: 1, k: 1 }).coil([-9, 9, 16], [0, 1, 21], [10, -8, 16], 2.8, 2.4, [236, 70, 120], { mat: 1, k: 1 }); },
};
const DUCK = [250, 206, 46], BEAK = [240, 112, 36];
const duck = (pirate) => (k) => { k.ball([-5, 0, 0], [17, 14, 11], DUCK, EN).coil([-16, 0, 2], [-22, 0, 4], [-24, 0, 8], 6, 2.6, DUCK, en({ k: 4 })); for (const s of [-1, 1]) k.ball([-7, s * 11, 4], [9.6, 4.6, 5], mix(DUCK, BEAK, 0.25), en({ k: 1, rot: [0, 0, s * -10] }));
  k.ball([8, 0, 10], [10.4, 10.4, 10], DUCK, en({ k: 1.5 })).ball([19, 0, 9], [5.4, 6.2, 3], BEAK, EN); for (const s of [-1, 1]) k.ball([12, s * 6, 17], [3.4, 3, 2.4], EYE, EN).ball([11, s * 6 + 0.8, 19], [1, 1, 0.8], N, EN);
  if (pirate) { k.ball([1, 0, 18], [5.6, 14, 6], [42, 32, 46], EN).ball([4, 0, 21], [5.4, 7.4, 5], [42, 32, 46], EN).ball([8, 0, 23], [1.8, 2.4, 1.6], N, EN).ball([12, -6, 18], [4.6, 4.2, 2.8], [42, 32, 46], EN); } };
function brush(k) { const T = [30, 160, 166], T2 = [240, 60, 130]; k.ball([2, 0, -2], [8, 12, 8], T, en({ k: 3 })).rod([0, 0, 0], [72, 0, 0], 7.6, 5, T, en({ k: 2 })).box([98, 0, 0], [20, 9.6, 5], 5, T, en({ k: 3 })).rod([14, 0, 6], [46, 0, 5], 3, 2.4, T2, EN);
  for (let i = 0; i < 6; i++) for (let j = -1; j < 2; j++) k.rod([82 + i * 6.4, j * 5.6, 4], [82 + i * 6.4, j * 6, 13], 2.9, 2.7, i % 3 === 1 ? [132, 206, 232] : N, { k: 0.3 }); }
function root(k) { const R = [176, 122, 82], R2 = [146, 96, 66]; k.ball([2, 0, -2], [9, 15, 8], R2, { mat: 8, k: 4 }).coil([0, 0, 0], [30, 11, 2], [58, -2, 2], 12, 9, R, { mat: 8, k: 4 }).coil([58, -2, 2], [86, -14, 2], [118, 4, 0], 9, 2.6, R, { mat: 8, k: 4 });
  for (const [x, y, u, v, p, q] of [[28, 5, 40, 22, 60, 21], [52, 0, 60, -20, 82, -25], [78, -6, 88, 10, 104, 17]]) k.coil([x, y, 1], [u, v, 1], [p, q, 0], 4.6, 1.5, R2, { mat: 8, k: 3 }); for (let i = 0; i < 5; i++) k.coil([14 + i * 18, 4 - i * 2, 8], [20 + i * 18, 6 - i * 2, 10], [27 + i * 18, 4 - i * 2.4, 7], 1.6, 1, R2, { k: 0.6 }); }
function valve(k) { const R = [212, 46, 48], B = [150, 162, 174]; k.rod([-64, 0, 0], [64, 0, 0], 7.4, 7.4, R, EN); for (const s of [-1, 1]) { k.ball([s * 66, 0, 0], [10, 10.4, 9], [250, 196, 50], EN); for (const x of [26, 42]) k.disc([s * x, 0, 0], 8.4, 3.6, 1.6, [250, 240, 222], en({ rot: [0, 90, 0] })); } k.disc([0, 0, 2], 17, 8, 4, B, { mat: 3 }).disc([0, 0, 10], 8, 4, 2, [90, 98, 112], EN); for (let i = 0; i < 6; i++) k.ball([K(i / 6 * TAU) * 12.4, S(i / 6 * TAU) * 12.4, 10], [2.2, 2.2, 2], [90, 98, 112], EN); }
const fish = (spotty) => (k) => { const F = spotty ? [244, 236, 224] : [248, 136, 34], F2 = spotty ? [240, 96, 40] : [255, 184, 84]; k.ball([4, 0, 0], [15, 9.6, 9], F, EN).coil([-8, 0, 0], [-13, 0, 0], [-19, 8, 0], 4.6, 2.4, F2, en({ k: 2 })).coil([-8, 0, 0], [-13, 0, 0], [-19, -8, 0], 4.6, 2.4, F2, en({ k: 2 })); for (const s of [-1, 1]) k.ball([2, s * 10, -2], [5.6, 3.4, 2.4], F2, en({ k: 1, rot: [0, 0, s * 28] })).ball([12, s * 5.6, 6], [3.6, 3.2, 2.6], EYE, EN).ball([11, s * 5.6 + 0.8, 8], [1.1, 1.1, 0.8], N, EN);
  k.coil([-6, 0, 8], [2, 0, 11], [9, 0, 8.6], 1.8, 1.4, F2, en({ k: 0.6 })); if (spotty) k.ball([-3, 4, 7], [4, 3.4, 2.6], F2, EN).ball([5, -3, 8.4], [3.4, 3, 2], [40, 30, 44], EN); };
function berg(k) { const F = [236, 220, 170], G = [214, 190, 132]; for (const [x, y, r, c] of [[0, 0, 33, 0], [-26, 13, 21, 1], [22, 21, 23, 0], [27, -15, 21, 1], [-15, -26, 22, 0], [-34, -9, 14, 0], [6, 36, 12, 1], [40, 6, 10, 0], [10, -38, 11, 1]]) k.ball([x, y, 0], [r, r, r * 0.6], c ? G : F, { mat: 14, k: 5 });
  k.rod([-30, 26, 12], [-12, 34, 14], 3.4, 3.4, [130, 206, 214], EN).ball([30, 22, 14], [7, 5, 4], [206, 92, 88], EN).ball([-28, -20, 12], [6, 6, 4], [150, 112, 78], EN).coil([24, -28, 10], [34, -22, 14], [38, -30, 8], 2.4, 2.4, [96, 62, 58], EN); scowl(k, -2, 20, 8.4, 12); k.coil([19, -11, 17], [12, 0, 21], [19, 11, 17], 2.8, 2.8, MOUTH, EN); }
function slime(k) { const G = [112, 196, 44]; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = 25 + 7 * S(i * 2.3), q = 14 + 4 * S(i * 4.1); k.ball([K(a) * r, S(a) * r, 0], [q, q, 6], G, { mat: 7, k: 9 }); } k.ball([0, 0, 0], [31, 31, 9], G, { mat: 7, k: 9 }); for (const [x, y, r] of [[-14, 12, 6], [10, 18, 4], [16, -10, 7], [-8, -16, 4.6], [-26, -4, 3.6], [2, 2, 3.4]]) k.ball([x, y, 8], [r, r, r * 0.7], [170, 232, 84], { mat: 1 }); }
function jet(k) { const P = [146, 156, 170], P2 = [104, 112, 130]; k.rod([-44, 0, -4], [-6, 0, -4], 21, 21, P, EN).disc([-46, 0, -4], 25, 5, 3, P2, en({ rot: [0, 90, 0] })).disc([-9, 0, -4], 28, 7, 4, P, en({ rot: [0, 90, 0], k: 1 })); for (const y of [-18, 0, 18]) k.ball([-9, y, 22 - Math.abs(y) * 0.5], [3, 3, 3], P2, EN);
  k.box([2, 0, 2], [4, 18, 18], 4, [34, 40, 58], EN).ball([0, 0, 6], [6, 15, 14], [128, 214, 232], en({ k: 2 })).ball([3, 7, 12], [3, 5, 4], N, en({ k: 2 })); }

/* ------------------------------------------------------------------ what is good: on a bright disc with a pale rim. Upright when `a` is minus the camera's turn */
const badge = (k, c) => k.disc([0, 0, -10], 21, 4, 3, c, EN).ring([0, 0, -6], 20.2, 3, [255, 250, 236], en({ k: 0.6 }));
const PICK = {
  roll: (k) => { badge(k, C.pink); star(k, 0.56); },
  bubble: (k) => { badge(k, [38, 120, 196]); k.ball([0, 0, 4], [14, 14, 10], [196, 236, 250], EN).ball([2, -2, 9], [9.6, 9.6, 6], [120, 196, 236], en({ k: 1 })).ball([-5.4, 6, 13], [4, 3, 2.4], N, EN).ball([6, -7, 13], [2, 2, 1.4], N, EN); },
  chili: (k) => { badge(k, [255, 206, 48]); k.coil([-8, 8, 4], [8, 8, 5], [11, -11, 4], 7, 1.8, [226, 34, 32], EN).ball([-8, 9, 4], [6.6, 6.6, 6.4], [226, 34, 32], en({ k: 3 })).ball([-11, 12, 6], [4.4, 4.4, 4], [58, 142, 62], en({ k: 1 })).coil([-11, 12, 6], [-15, 14, 7], [-13, 17, 7], 2, 1.6, [58, 142, 62], en({ k: 1 })); },
  prune: (k) => { badge(k, [150, 226, 170]); k.ball([0, -1, 3], [12.6, 11, 9], [116, 46, 128], EN); for (const [a, b] of [[-7, -5], [-2, -1], [3, 3], [8, 7]]) k.coil([a, 9, 10], [b - 1, 0, 14], [a, -10, 9], 1.5, 1.5, [70, 22, 82], { cut: 1, k: 1.4, mat: 3 }); k.coil([1, 9, 6], [2, 14, 8], [6, 15, 8], 2, 1.6, [96, 66, 40], EN); },
  flush: (k) => { badge(k, [30, 166, 172]); k.box([0, 11, 4], [12, 3.4, 4], 2, [240, 244, 246], EN).rod([-6, 9, 5], [-6, -5, 6], 1.4, 1.4, [226, 232, 238], EN).coil([-6, -4, 7], [-6, -10, 9], [-6, -12, 8], 4.6, 4.6, [240, 34, 122], EN).coil([5, 5, 6], [5, -4, 7], [5, -6, 7], 2.2, 2.2, N, EN).rod([5, -12, 7], [0.6, -5.4, 7], 2, 2, N, EN).rod([5, -12, 7], [9.4, -5.4, 7], 2, 2, N, EN); },
  clog: (k) => { badge(k, [255, 138, 40]); k.on([1, -1, 4], [0, 0, 90], 0.58); hairball([74, 44, 60], [128, 84, 96], [50, 28, 46])(k); k.on(); for (const y of [-9, 0, 9]) k.rod([-17, y * 0.8 + 1, 0], [-11, y + 1, 0], 1.6, 1.4, N, EN); },
};
/** a toilet roll with a little pride: a life */
export function star(k, s = 1) { const P = C.paper, CORE = C.caramel; k.on([0, s, 0], [30, 0, -8], s); k.disc([0, 0, 0], 25, 17, 5, P, { rot: [90, 0, 0] }).disc([0, 19, 0], 8.6, 12, 1.4, CORE, { cut: 1, k: 1.4, rot: [90, 0, 0] }).ring([0, 16.4, 0], 9, 1.9, CORE, { rot: [90, 0, 0] }).ring([0, 17.4, 0], 16.4, 0.8, P, { cut: 1, k: 2, rot: [90, 0, 0] }); k.on([0, 0, 0], [0, 0, -8], s); k.box([15, -16, 20], [9.6, 14, 1.8], 1.4, P, { rot: [6, 16, 0], k: 2 }); for (let j = -4; j < 5; j++) k.ball([15 + j * 2.1, -14, 22.4 - j * 0.6], [0.7, 0.8, 1.4], C.oat, { cut: 1, k: 0.4 }); k.on(); }

/* ------------------------------------------------------------------ round a poop, and white things to be tinted */
const arrow = (k) => k.rod([-12, 0, 0], [2, 0, 0], 4.2, 4.2, N, EN).rod([13, 0, 0], [1, 10, 0], 4, 3.6, N, en({ k: 1 })).rod([13, 0, 0], [1, -10, 0], 4, 3.6, N, en({ k: 1 })).rod([1, 10, 0], [1, -10, 0], 3.6, 3.6, N, en({ k: 2 })).ball([5, 0, 0], [6, 6, 4], N, en({ k: 2 }));
const SPLAT = [
  [[0, 0, 18], [-13, 5, 12], [12, -6, 12], [4, 13, 11], [-8, -13, 10]], [[0, 0, 15], [15, 4, 11], [-14, -4, 12], [26, 8, 5], [-25, -8, 6], [0, 10, 10]], [[0, 7, 16], [-11, 0, 11], [11, 2, 12], [2, -8, 10]], [[0, 0, 14], [10, 10, 9], [-10, 9, 9], [10, -11, 9], [-10, -10, 10]]];
const splat = (n) => (k) => { for (const [x, y, r] of SPLAT[n]) k.ball([x, y, 0], [r, r * 0.92, 6], N, wet); const m = 9 + n; for (let i = 0; i < m; i++) { const a = i / m * TAU + n, l = 22 + 10 * Math.abs(S(i * 2.7 + n * 1.9)), q = 2.2 + 1.8 * Math.abs(S(i * 4.1 + n)); k.coil([K(a) * 10, S(a) * 10, 0], [K(a) * l * 0.6, S(a) * l * 0.6, 0], [K(a) * l, S(a) * l, 0], 4, q * 0.7, N, wet).ball([K(a) * l, S(a) * l, 0], [q * 1.2, q * 1.2, 3], N, wet); } };
const skid = (n) => (k) => { for (const [y, a, b, r] of n ? [[-7, -44, 40, 4], [1, -56, 56, 5.4], [8, -30, 50, 3.6]] : [[-5, -56, 34, 5], [4, -46, 57, 6], [10, -20, 30, 2.6]]) { k.coil([a, y, 0], [(a + b) / 2, y + 2.4 * S(a), 0], [b, y, 0], r, r * 0.35, N, en({ k: 4 })); } k.ball([-40, 0, 0], [15, 10, 4], N, wet).ball([-14, 1, 0], [22, 9, 4], N, wet); for (const y of [-3, 4]) k.coil([-34, y, 5], [6, y + 1, 6], [48, y, 4], 1.8, 1, N, { cut: 1, k: 2, mat: 3 }); };
const PUFF = [[[0, 0, 0, 17], [-15, -3, 0, 12], [14, -5, 0, 13], [6, 12, 0, 13], [-8, 11, 0, 11], [2, -12, 2, 12]], [[-9, 4, 0, 14], [11, 3, 0, 15], [0, -10, 0, 13], [1, 14, 0, 11], [-19, -6, 0, 9], [21, -9, 0, 8]]];
const puff = (n) => (k) => { for (const [x, y, z, r] of PUFF[n]) k.ball([x, y, z], [r, r, r * 0.8], N, { k: 4 }); };

/* ------------------------------------------------------------------ the two ends */
/** an oval of rolled clay */
const oval = (k, x, y, rx, ry, r, c, z, o) => { const m = 12; for (let i = 0; i < m; i++) { const p = (q) => { const a = q / m * TAU; return [a, x + K(a) * rx, y + S(a) * ry]; }, [, x0, y0] = p(i), [, x1, y1] = p(i + 1), [, xm, ym] = p(i + 0.5); k.coil([x0, y0, z], [2 * xm - (x0 + x1) / 2, 2 * ym - (y0 + y1) / 2, z], [x1, y1, z], r, r, c, o); } };
/** The toilet from above, 760 x 900, the hole at 0, 0: the oval's middle is 190 up the picture */
function bowl(k) { const y = 190, W = [250, 246, 236], W2 = [226, 226, 222];
  k.box([0, y + 384, -60], [250, 66, 40], 26, W, EN).ball([0, y, -70], [372, 446, 62], W2, en({ k: 6 }));       // the tank's edge behind, the china
  // the slope down to the water: flat layers, each a little greyer (hollowing it out with one big cut leaves the ray-marcher holes)
  for (const [u, rx, ry, z, c] of [[4, 296, 368, -20, W], [-14, 268, 334, -17, [240, 238, 230]], [-32, 244, 304, -14, [222, 226, 222]]]) k.ball([0, y + u, z], [rx, ry, 12], c, EN);
  for (const [u, rx, ry, z, c] of [[-46, 224, 280, -11, [92, 190, 200]], [-66, 180, 232, -8, [66, 168, 184]], [-98, 132, 172, -5, [44, 138, 160]]]) k.ball([0, y + u, z], [rx, ry, 12], c, EN);
  k.disc([0, 0, 2], 96, 10, 6, [28, 84, 108], en({ k: 4 })).disc([0, 0, 8], 82, 10, 4, [18, 34, 48], EN);
  oval(k, 0, y, 326, 402, 40, C.pink, 2, en({ k: 6 })); for (const s of [-1, 1]) k.ball([s * 108, y + 396, 24], [30, 24, 16], [255, 206, 60], EN); }
/** The outfall: a sea wall, open where the pipe comes through (its own end shows there), foam where it pours. The mouth at 0, 0, pouring down the picture. The sea itself is the renderer's ground */
function outfall(k) { const B = [150, 132, 146], B2 = [128, 110, 128], B3 = [168, 150, 158], T = [206, 104, 66];
  for (const s of [-1, 1]) { k.box([s * 288, 50, -40], [160, 44, 20], 6, [92, 78, 98], {}); for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = 202 + i * 100 - (r ? 0 : 50); if (x < 170 || x > 410) continue; k.box([s * x, 72 - r * 44, -24], [46, 19.6, 18], 9, [B, B2, B3][(i * 2 + r) % 3], { k: 0.6 }); }
    k.box([s * 134, 50, -14], [32, 48, 24], 10, B3, { k: 1 }).box([s * 106, 8, -4], [15, 18, 20], 9, T, EN); }
  for (let i = 0; i < 17; i++) { const x = -112 + i * 14, y = -26 - 26 * K((x / 112) * 1.4) - 7 * rnd(i); k.ball([x, y, -20], [13 + 5 * rnd(i + 4), 11 + 4 * rnd(i + 8), 8], [236, 248, 248], en({ k: 5 })); } }

const THING = {
  poop, 'poop.hit': poopHit, 'poop.out': poopOut,
  'thing.hair': hairball([112, 72, 66], [176, 124, 98], [84, 50, 54]), 'thing.hair.ginger': hairball([188, 88, 36], [246, 158, 80], [150, 62, 30]),
  'thing.toy': TOY.car, 'thing.toy.brick': TOY.brick, 'thing.toy.dino': TOY.dino, 'thing.toy.marble': TOY.marble, 'thing.duck': duck(0), 'thing.duck.pirate': duck(1),
  'thing.brush': brush, 'thing.root': root, 'thing.valve': valve, 'thing.fish': fish(0), 'thing.fish.spotty': fish(1), 'thing.berg': berg, 'thing.slime': slime, 'thing.jet': jet,
  shield: (k) => k.ball([0, 0, 0], [39, 39, 39], [190, 236, 246], { mat: 5 }), ring: (k) => k.ring([0, 0, 0], 28.4, 3.4, N, EN), arrow: (k) => arrow(k), bowl, outfall,
  'drop.0': (k) => k.ball([2.6, 0, 0], [6.4, 6, 5.6], N, EN).coil([1, 0, 0], [-4, 0, 0], [-9.6, 0.6, 0], 5.2, 0.8, N, en({ k: 2 })), 'drop.1': (k) => k.ball([0, 0, 0], [5.6, 5.2, 5], N, EN).ball([4, 3, 0], [2.6, 2.6, 2.4], N, en({ k: 2 })),
  'bub.0': (k) => k.ball([0, 0, 0], [9, 9, 9], N, { mat: 6 }).ball([-3, 3.4, 8], [2.2, 1.8, 1], N, EN), 'bub.1': (k) => k.ball([-2, 0, 0], [6.4, 6.4, 6.4], N, { mat: 6 }).ball([6, 4, 0], [3.6, 3.6, 3.6], N, { mat: 6 }).ball([-4, 2.4, 6], [1.6, 1.4, 1], N, EN),
  'spark.0': (k) => k.ring([0, 0, 0], 13.6, 3.4, N, EN), star: (k) => star(k),
};
for (const n in FACE) THING['face.' + n] = FACE[n];
for (const n in PICK) THING['pick.' + n] = PICK[n];
export function thingOf(name) { if (Object.hasOwn(THING, name)) return THING[name]; const [a, b] = name.split('.'); return a === 'splat' ? splat(+b % 4) : a === 'skid' ? skid(+b % 2) : a === 'puff' ? puff(+b % 2) : null; }
/** a poop with its face on, the right way up, in a colour: for the menus */
export const portrait = (col, face = 'swim') => (k) => { const tint = (c) => (c === PALE || c === PALE2 ? c.map((v, i) => v / 246 * col[i]) : c), q = Object.create(k); for (const f of ['ball', 'coil', 'ring']) q[f] = (...a) => { const i = f === 'coil' ? 5 : 2 + (f === 'ring' ? 1 : 0); a[i] = tint(a[i]); k[f](...a); return q; }; k.on([0, 1, 0], [0, 0, -90]); poop(q); FACE[face](k); k.on(); };

/** how far a sprite reaches from its anchor: [left, up, right, down], units (up and down of the picture). By the longest name that fits */
const REACH = {
  poop: [37, 26, 37, 26], 'poop.hit': [32, 38, 36, 38], 'poop.out': [36, 34, 36, 34], face: [16, 25, 32, 25], 'thing.hair': [33, 33, 33, 33], 'thing.toy': [25, 24, 26, 24], 'thing.duck': [29, 21, 28, 21], 'thing.brush': [10, 17, 123, 17], 'thing.root': [18, 30, 124, 32], 'thing.valve': [80, 21, 80, 21],
  'thing.fish': [25, 17, 22, 17], 'thing.berg': [54, 54, 54, 54], 'thing.slime': [56, 56, 56, 56], 'thing.jet': [70, 34, 16, 34], pick: [25, 25, 25, 25], shield: [42, 42, 42, 42], ring: [34, 34, 34, 34], arrow: [18, 16, 19, 16], bowl: [382, 652, 382, 268], outfall: [452, 102, 452, 82],
  splat: [46, 46, 46, 46], skid: [66, 19, 66, 19], 'drop.0': [14, 9, 12, 9], 'drop.1': [10, 10, 10, 10], bub: [13, 12, 13, 12], puff: [36, 32, 36, 32], spark: [20, 20, 20, 20], star: [32, 32, 32, 34],
};
export const reach = (name) => { for (let n = name; n; n = n.slice(0, Math.max(0, n.lastIndexOf('.')))) if (REACH[n]) return REACH[n]; return [40, 40, 40, 40]; };
