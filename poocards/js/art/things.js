// Poop Friends Studio: everything on the stage that is not a friend. What stands on the floor has its origin in the middle of its foot; the
// little effects have it in the middle. y up, z toward us. Some of it began in Poo Golf (toilet, can, fly, splashes) and Backed Up (chili, donut).
import { C, EN, en } from './clay.js';
import { PROPS } from '../studio/catalog.js';
import { pull, poopOf, spotOf } from './poops.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2;
const MOUTH = [58, 16, 30], EYE = [26, 17, 25], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** two eyes and a mouth. x, y: between the eyes; z(x, y): how far forward the skin is there; u: an eye's radius; e: how far each is from the middle */
function face(k, x, y, z, u, e, o = {}) {
  const at = (a, b, m = 0) => [x + a, y + b, z(x + a, y + b) + m];
  for (const s of [-1, 1]) {
    if (o.smug) { const p = [at(s * e - u, 0, 0.4), at(s * e, u * 1.3, u * 0.3), at(s * e + u, 0, 0.4)]; k.coil(...p, u * 0.3, u * 0.3, EYE, EN); }
    else k.ball(at(s * e, 0, -u * 0.10), [u, u * 1.16, u * 0.62], EYE, EN).ball(at(s * e - u * 0.30, u * 0.42, u * 0.42), [u * 0.34, u * 0.36, u * 0.24], C.snow, EN).ball(at(s * e + u * 0.34, -u * 0.44, u * 0.40), u * 0.15, C.snow, EN);
    if (o.blush) k.ball(at(s * (e + u * 1.5), -u * 1.45, -1.2), [u * 0.72, u * 0.48, 2], o.blush, { k: 1 });
  }
  if (o.mouth === 0) return; const my = -u * (o.low || 1.55), w = u * (o.w || 0.72);
  if (o.mouth === 'open') k.ball(at(0, my, -u * 0.1), [w * 0.95, u * 0.66, u * 0.34], MOUTH, EN).ball(at(0, my - u * 0.26, u * 0.12), [w * 0.55, u * 0.30, u * 0.2], [238, 96, 128], EN);
  else k.coil(at(-w, my + u * 0.28, 0.3), at(0, my - u * 0.62, 1.0), at(w, my + u * 0.28, 0.3), u * 0.24, u * 0.24, MOUTH, EN);
}
const dome = (rx, ry, rz, cx = 0, cy = 0) => (x, y) => rz * Math.sqrt(Math.max(0.05, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));
const UP = [90, 0, 0];

/** a round bowl: x its middle, R how wide, top..bottom, tilt how much we see into it. Lumps marked `near` are printed again as the .front picture */
function cup(k, { x, R, top, bottom, tilt, col, rim, inside, water, round = 26, r = 7, deep = 15, seat }) {
  const cy = top - r * 0.9, near = { mat: 3, near: 1 }, h = (cy - bottom) / 2 + 10;
  k.disc([x, bottom + h, 0], R, h, round, col, { ...near, rot: UP });
  k.on([x, cy, 0], [tilt - 90, 0, 0]);
  k.box([0, 0, 160], [R + 40, R + 40, 160], 1, col, { cut: 1, mat: 3, near: 1 }).disc([0, 0, 0], R - r * 1.5, deep + 6, 3, inside, { cut: 1, k: 1, mat: 3 });
  k.disc([0, 0, -deep], R - r * 1.4, 2, 1, water, EN).ball([R * 0.16, -R * 0.30, -deep + 2], [R * 0.34, R * 0.10, 0.8], C.shell, en({ k: 0.6 })).ring([0, 0, -deep + 2.4], R * 0.52, 0.8, C.mint, en({ k: 0.6 }));
  k.ring([0, 0, -r * 1.3], R - r * 1.05, r, rim, { ...near, k: 5 }).ring([0, 0, -2], R - r * 0.9, r * 0.9, rim, { ...near, k: 3 }).ring([0, 0, r * 0.72], R - r * 1.15, r * 0.78, seat, { ...near, k: 0.6, sq: 1.25 });
  k.on();
}

const PROP = {
  toilet(k) { // seen from the side, facing right: whoever sits on it has the bowl's near wall in front of them
    const W = C.white; cup(k, { x: 20, R: 54, top: 116, bottom: 46, tilt: 17, col: W, rim: W, inside: [170, 176, 170], water: [44, 158, 170], seat: C.pink, round: 28 });
    k.disc([17, 14, 0], 38, 15, 9, W, en({ rot: UP })).rod([17, 32, 0], [17, 58, 0], 27, 36, W, en({ k: 8 })).coil([-50, 86, 0], [-48, 58, 0], [-22, 54, 0], 12, 16, W, en({ k: 8 }));
    k.plate([-53, 128, 0], [21, 52, 29], 8, 13, W, EN).plate([-53, 179, 0], [22.4, 8, 33], 6, 7, W, EN).rod([-58, 159, 29], [-42, 156, 35], 4, 3.4, C.gold, EN).ball([-59, 159, 29], [6, 6, 5], C.gold, en({ k: 1.5 }));
    for (const x of [-6, 40]) k.ball([x, 7, 30], [4, 4, 3], C.gold, EN);
  },
  plunger(k) {
    k.coil([0, 48, 0], [0, 30, 0], [0, 8, 0], 13, 25, C.red, en({ k: 3 })).box([0, -18, 0], [60, 20, 60], 1, C.red, { cut: 1, mat: 3 }).ring([0, 7, 0], 24.5, 4.8, C.red, en({ rot: UP, k: 1.4 })).ring([0, 27, 0], 20, 2, [160, 24, 30], en({ rot: UP, k: 1 }));
    k.rod([0, 44, 0], [0, 142, 0], 5.6, 5, C.caramel, { mat: 8 }).ball([0, 143, 0], [7.2, 7, 7.2], C.gold, EN).ring([0, 52, 0], 7.4, 2.6, C.gold, en({ rot: UP }));
  },
  roll(k) { k.on([0, 33, 0], [30, 0, -8], 1.24); const P = C.paper;
    k.disc([0, 0, 0], 25, 18, 5, P, { rot: UP }).disc([0, 20, 0], 8.6, 12, 1.4, C.caramel, { cut: 1, k: 1.4, rot: UP }).ring([0, 17.4, 0], 9, 1.9, C.caramel, { rot: UP }).ring([0, 18.4, 0], 16.4, 0.8, P, { cut: 1, k: 2, rot: UP });
    k.on([0, 33, 0], [0, 0, -8], 1.24); k.box([15, -14, 20], [9.6, 12, 1.8], 1.4, P, { rot: [6, 16, 0], k: 2 }); for (let j = -4; j < 5; j++) k.ball([15 + j * 2.1, -12, 22.4 - j * 0.6], [0.7, 0.8, 1.4], C.oat, { cut: 1, k: 0.4 }); k.on(); },
  chili(k) { const c = C.red; k.on([1, 33, 0], [0, 0, 0], 1.14);
    k.coil([7, 9, 0], [16, -25, 0], [-13, -17, 0], 17, 9.4, c, EN).coil([-13, -17, 0], [-26, -13, 0], [-25, 3, 0], 9.4, 2.6, c, en({ k: 3 })).ball([7, 9, 0], [18.4, 15, 16.4], c, en({ k: 5 }));
    k.ball([6, 22, 0], [14.4, 4.6, 13], C.leaf, en({ k: 1.4 })); for (const [x, y, z] of [[-6, 19, 7], [4, 18, 12], [15, 19, 9]]) k.ball([x, y, z], [4, 4.6, 3.4], C.leaf, en({ k: 2 }));
    k.coil([6, 23, 0], [5, 31, 0], [-5, 31, 0], 3.8, 3, [92, 164, 74], en({ k: 2 })).coil([22.4, 8, 8], [23, -4, 9], [15, -14, 9], 1.4, 1.2, mix(c, C.snow, 0.55), en({ k: 0.6 }));
    face(k, 5, 7, dome(20, 19, 16.6, 7, 6), 5, 7.4, { low: 1.75, mouth: 'open' }); k.on(); },
  donut(k) { const R = 17, r = 11.2, c = C.pink; k.on([0, 34, 0], [0, 0, 0], 1.2); k.ring([0, 0, -3], R, r, [232, 172, 104], EN).ring([0, 0, 2.6], R, r - 0.9, c, en({ k: 0.8 }));
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.3, q = R + 7.2 + 1.7 * S(i * 2.7); k.ball([K(a) * q, S(a) * q, 2.6], [4.6, 4.6, 5.4], c, en({ k: 3 })); }
    const cs = [C.snow, C.gold, C.mint, C.plum, C.lemon]; [[-24, 2, 70], [-20, -11, 20], [-11, -20, -40], [1, -23, 10], [12, -18, 60], [20, -10, -20], [24, 2, 30], [0, 22, -10], [-7, -14, 80], [15, -3, 90]].forEach(([x, y, a], i) => { const q = Math.hypot(x, y) - R, z = 2.6 + Math.sqrt(Math.max(4, r * r - q * q)) - 1.2; k.rod([x - 2.6 * K(a * D), y - 2.6 * S(a * D), z], [x + 2.6 * K(a * D), y + 2.6 * S(a * D), z], 1.35, 1.35, cs[i % 5], EN); });
    face(k, 0, 10.4, (x, y) => 2.6 + Math.sqrt(Math.max(9, (r - 0.9) ** 2 - (Math.hypot(x, y) - R) ** 2)), 5.2, 11.6, { mouth: 0 }); k.on(); },
  beans(k) { k.on([0, 45, 0], [0, 0, 0], 1.46); k.disc([0, 0, 0], 21.6, 28.5, 2.4, C.chrome, en({ rot: UP })).disc([0, 0, 0], 22.2, 21.4, 1.4, C.teal, { rot: UP }); for (const y of [27, -27]) k.ring([0, y, 0], 20.8, 2.4, C.chrome, en({ rot: UP })); for (const y of [17.6, -17.6]) k.ring([0, y, 0], 21.2, 1.5, C.gold, en({ rot: UP }));
    k.ball([0, 0, 20], [14, 13, 4.6], C.white, en({ k: 0.4 })); for (const [x, y, a] of [[-4.6, 3.4, 20], [5, 4, -30], [0, -4.6, 5]]) k.ball([x, y, 24], [5.4, 3.5, 2.4], [186, 84, 40], en({ rot: [0, 0, a] })); k.on(); },
  cake(k) { const A = [128, 72, 44], I = C.pink; k.disc([0, 5, 0], 74, 5, 3, C.white, en({ rot: UP })).disc([0, 32, 0], 63, 25, 6, A, { rot: UP }).disc([0, 56, 0], 65, 7, 6, I, en({ rot: UP, k: 1 }));
    for (let i = 0; i < 13; i++) { const a = (i / 13 * 210 - 105) * D, x = S(a) * 63.6, z = K(a) * 63.6, l = 12 + 11 * Math.abs(S(i * 2.3)); k.rod([x, 54, z], [x, 54 - l, z], 6, 5, I, en({ k: 4 })); }
    k.disc([0, 78, 0], 40, 19, 5, A, { rot: UP }).disc([0, 96, 0], 42, 6, 5.4, C.white, en({ rot: UP, k: 1 })); for (let i = 0; i < 9; i++) { const a = (i / 9 * 210 - 100) * D, x = S(a) * 40.6, z = K(a) * 40.6; k.rod([x, 94, z], [x, 84 - 6 * Math.abs(S(i * 3.1)), z], 5, 4, C.white, en({ k: 4 })); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3; k.ball([S(a) * 53, 64, K(a) * 53], [6, 5.4, 6], C.white, en({ k: 1 })).ball([S(a) * 53, 71, K(a) * 53], [4, 4, 4], C.red, EN); }
    [[-17, 4, C.mint], [2, -8, C.gold], [19, 5, C.teal]].forEach(([x, z, c]) => k.rod([x, 100, z], [x, 119, z], 3.2, 3.2, c, EN).ball([x, 126, z], [3, 5, 3], [255, 190, 70], { mat: 4 })); },
  duck(k) { const Y = [252, 204, 44]; k.ball([-3, 26, 0], [35, 25, 26], Y, EN).coil([-26, 28, 0], [-38, 34, 0], [-39, 46, 0], 14, 3, Y, en({ k: 6 })).ball([12, 56, 0], [22, 21, 20], Y, en({ k: 4 })).box([0, -10, 0], [60, 11, 60], 1, Y, { cut: 1, k: 4, mat: 3 });
    k.ball([-7, 29, 22], [17, 11, 6], [240, 180, 30], en({ rot: [0, 0, 14], k: 2 })).ball([33, 53, 3], [10, 3.6, 9], C.orange, en({ k: 1 })).ball([32, 48.6, 3], [7.4, 2.6, 7], [214, 84, 30], en({ k: 0.6 })).coil([4, 75, 0], [6, 80, 0], [12, 79, 0], 4, 1.6, Y, en({ k: 3 }));
    k.ball([17, 60, 17.4], [4.8, 5.8, 3], EYE, EN).ball([15.4, 62.4, 20], [1.7, 1.8, 1], C.snow, EN); },
  bucket(k) { const T = C.teal; k.coil([0, 8, 0], [0, 40, 0], [0, 90, 0], 31, 41, T, EN).box([0, -30, 0], [70, 31, 70], 1, T, { cut: 1, k: 3, mat: 3 }).box([0, 130, 0], [70, 45, 70], 1, T, { cut: 1, k: 1, mat: 3 }).coil([0, 20, 0], [0, 50, 0], [0, 92, 0], 25, 35.6, C.tealD, { cut: 1, k: 1, mat: 3 }).ring([0, 84.6, 0], 40, 4, T, en({ rot: UP, k: 1 })).ring([0, 5, 0], 28, 4, T, en({ rot: UP, k: 1 }));
    for (const s of [-1, 1]) k.ball([s * 39, 72, 4], [6, 7, 7], C.gold, EN); k.coil([-39, 72, 8], [-40, 30, 40], [0, 30, 42], 2, 2, C.gold, EN).coil([39, 72, 8], [40, 30, 40], [0, 30, 42], 2, 2, C.gold, EN).rod([-11, 30, 42], [11, 30, 42], 5, 5, C.pink, EN); },
  box(k) { const A = C.card; k.box([0, 57, 0], [68, 57, 48], 3, A, { mat: 9 }).box([0, 115, 0], [1.6, 2.6, 60], 0.6, C.cardD, { cut: 1, k: 0.6, mat: 9 }).box([0, 104, 47], [12, 13, 2], 1, [236, 214, 160], {}).box([0, 114, 10], [12, 2, 40], 1, [236, 214, 160], {});
    for (const s of [-1, 1]) k.rod([s * 60, 10, 48.6], [s * 60, 104, 48.6], 1, 1, C.cardD, { k: 1 }); k.on([-30, 26, 48]); heap(k, 0.62, 2, C.cardD, { k: 1 }); k.on(); for (const x of [30, 46]) k.rod([x, 26, 48.6], [x, 52, 48.6], 2.4, 2.4, C.cardD, { k: 0.8 }).rod([x - 7, 44, 48.6], [x, 53, 48.6], 2.4, 2.4, C.cardD, { k: 0.8 }).rod([x + 7, 44, 48.6], [x, 53, 48.6], 2.4, 2.4, C.cardD, { k: 0.8 }); },
  sign(k) { const W_ = { mat: 8 }; k.box([0, 98, -8], [8.6, 98, 7], 3, C.wal, W_).plate([0, 4, 0], [34, 6, 24], 4, 4, C.wal, W_); k.plate([0, 160, 4], [63, 51, 7], 8, 5, C.caramel, W_).plate([0, 160, 10], [56.5, 44.5, 4], 6, 2.6, [246, 236, 212], {}); for (const x of [-49, 49]) for (const y of [123, 197]) k.ball([x, y, 14.6], [3.2, 3.2, 2], C.gold, EN); },
  flower(k) { k.coil([0, 32, 0], [0, 18, 0], [0, 6, 0], 19, 13, C.orange, en({ k: 1 })).box([0, -20, 0], [40, 20.6, 40], 1, C.orange, { cut: 1, k: 1, mat: 3 }).disc([0, 35, 0], 22, 5, 3, C.orange, en({ rot: UP, k: 0.6 })).disc([0, 40, 0], 18, 2, 1, C.choc, { rot: UP });
    k.coil([0, 38, 0], [-7, 56, 0], [0, 78, 0], 2.6, 2.4, C.leaf, EN).ball([12, 52, 3], [12, 5, 3], C.leaf, en({ rot: [0, 0, 32], k: 1.5 })).ball([-14, 58, 3], [11, 4.6, 3], C.leaf, en({ rot: [0, 0, -30], k: 1.5 }));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; k.ball([K(a) * 17, 84 + S(a) * 17, 3], [10, 7.4, 4.4], C.white, en({ rot: [0, 0, a / D], k: 0.6 })); } k.ball([0, 84, 7], [12, 12, 7], C.gold, EN); face(k, 0, 86.4, dome(13, 13, 14, 0, 84), 2.6, 4.4, { low: 2 }); },
  fly(k) { k.on([0, 15, 0], [0, 0, 0], 1.12); const B = [64, 60, 92], w = [-6, 8, 48];
    for (const s of [0, 1]) k.on([-6 - s * 3, 24, -3 - s * 3], [0, 0, w[2] + s * 18], 1.12).ball([0, 0, 0], [5.4, 10.6, 2.4], [214, 240, 246], EN).coil([0, -8, 2.4], [1, 0, 3], [0, 7, 2.2], 0.5, 0.4, C.lilac, { cut: 1, k: 0.6, mat: 3 }); k.on([0, 13, 0], [0, 0, 0], 1.12);
    k.ball([-5, -3, 0], [9.6, 8, 8], B, EN).coil([-10, 3, 5], [-7, -2, 8], [-9, -8, 5], 1, 1, C.mint, en({ k: 0.6 })).ball([4.6, 0, 1], [9.4, 9, 8.4], [92, 84, 128], en({ k: 1 })); for (const x of [-7, -2, 3]) k.coil([x, -7, 3], [x + 2, -9, 4], [x - 1, -11.4, 4], 0.9, 0.7, C.ink, EN);
    for (const [x, u] of [[1.4, 4.8], [10, 4.3]]) k.ball([x, 2.7, 7], [u, u, u * 0.6], C.snow, EN).ball([x + 0.8, 2.7, 7 + u * 0.5], [u * 0.55, u * 0.6, u * 0.3], C.ink, EN); k.coil([3.8, -3.8, 8], [6.4, -6, 8.8], [9, -3.8, 7.6], 0.8, 0.8, C.ink, EN); k.on(); },
};

/** the site's own emblem: a small flat heap */
const heap = (k, s, z, col, o) => { for (const [y, w, r] of [[-10, 17, 7], [0, 11, 6.4], [9, 5.4, 5.4]]) k.rod([-w * s, y * s, z], [w * s, y * s, z], r * s, r * s, col, { k: 1.5, ...o }); k.coil([-2 * s, 14 * s, z], [4 * s, 19 * s, z], [7 * s, 23 * s, z], 4.4 * s, 1.2 * s, col, { k: 1.5, ...o }); };
export { heap };

/* poop. Pale: the pooper's colour is multiplied in (icons are made in brown) */
const PALE = [250, 243, 232];
/** soft-serve, h tall: one long roll wound up into a peak. turns: how often it goes round */
/** where a pile's face goes when another than its own is asked for (js/art/poops.js puts it on) */
const pileSpot = (h) => { const q = h / 90, b = h > 200; return { x: 0, y: (b ? 40 : 38) * q, u: (b ? 5.4 : 7.6) * q, e: (b ? 10 : 13.5) * q }; };
const pile = (h, turns, seed, mood) => (k, col = PALE, f = null) => {
  const o = { mat: 14, k: h * 0.022 }, q = h / 90, N = Math.round(turns * 7), pts = [], w0 = Math.min(20, 50 / turns), rad = (t) => (52 - w0) * q * Math.pow(1 - t, 0.86), wide = (t) => w0 * (1 - 0.55 * t) * q, dots = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = seed + t * turns * TAU; pts.push([K(a) * rad(t), 15 * q + 57 * q * Math.pow(t, 0.92), S(a) * rad(t), wide(t)]); }
  for (let i = 0; i < N; i++) { const a = pts[i], b = pts[i + 1], am = seed + (i + 0.5) / N * turns * TAU, r = rad((i + 0.5) / N) * 1.10; k.coil(a.slice(0, 3), [K(am) * r, (a[1] + b[1]) / 2, S(am) * r], b.slice(0, 3), a[3], b[3], col, o);
    for (let j = 0; j < 6; j++) { const u = j / 6, v = 1 - u; dots.push([v * v * a[0] + 2 * v * u * K(am) * r + u * u * b[0], a[1] + (b[1] - a[1]) * u, v * v * a[2] + 2 * v * u * S(am) * r + u * u * b[2], a[3] + (b[3] - a[3]) * u]); } }
  k.coil([0, 12 * q, 0], [0, 36 * q, 0], [0, 66 * q, 0], 31 * q, 9 * q, col, o); const e = pts[N]; k.coil([e[0], e[1], e[2]], [2 * q, 82 * q, 2 * q], [10 * q, 87.6 * q, 4 * q], 7.6 * q, 1.8 * q, col, o);
  k.box([0, -30 * q, 0], [90 * q, 30.6 * q, 90 * q], 1, col, { cut: 1, k: 3 * q, mat: 14 });
  const zf = (x, y) => { let z = 0; for (const p of dots) { const d = p[3] ** 2 - (x - p[0]) ** 2 - (y - p[1]) ** 2; if (d > 0) z = Math.max(z, p[2] + Math.sqrt(d)); } return z; };      // how far forward the roll comes there
  if (f) pull(k, { ...pileSpot(h), z: zf }, f, col); else if (mood) face(k, 0, (h > 200 ? 38 : 37) * q, zf, (h > 200 ? 4.6 : 6.4) * q, (h > 200 ? 10 : 12) * q, mood);
};
const huge = (k, col = PALE, f = null) => { pile(412, 4.6, 0.7, { smug: 1, low: 1.9, w: 1.3 })(k, col, f); const o = { mat: 14, k: 7 };
  for (const [x, z, r, h] of [[-168, 40, 34, 30], [172, 30, 30, 26], [-120, 120, 30, 24], [110, 128, 34, 27], [10, 160, 30, 20]]) k.ball([x, h * 0.45, z], [r, h, r * 0.8], col, o); k.box([0, -60, 0], [300, 60.6, 300], 1, col, { cut: 1, k: 6, mat: 14 }); };
const cube = (k, col = PALE, f = null) => { const L = mix(col, C.snow, 0.5), Dk = col.map((v) => v * 0.62); k.box([0, 0, 0], [28.6, 28.6, 24], 5, col, { mat: 14, rot: [12, -20, 0] }); k.on([0, 0, 0], [12, -20, 0]); for (const [x, y, a] of [[-18, 17, 20], [17, 19, -40], [-19, -17, 70], [19, -18, 10]]) k.rod([x - 4 * K(a * D), y - 4 * S(a * D), 24], [x + 4 * K(a * D), y + 4 * S(a * D), 24], 1.2, 0.9, L, { k: 0.5 });
  if (f) { pull(k, { x: 0, y: 5, u: 5.6, e: 10.4, z: () => 24.2 }, f, col); k.on(); return; }
  face(k, 0, 3, () => 24.2, 4.8, 9.4, { mouth: 0 }); k.rod([-4, -7.6, 24.8], [4, -7.6, 24.8], 1.3, 1.3, EYE, EN); for (const s of [-1, 1]) k.rod([s * 14, 11.4, 25], [s * 5, 9.2, 25], 1.5, 1.5, Dk, EN); k.on(); };
const pellet = (k, col = PALE, f = null) => { k.ball([0, 0, 0], [12.6, 11.4, 11.6], col, { mat: 14 }).ball([4, 3, 3], [8, 8, 8], col, { mat: 14, k: 3 }); if (f) pull(k, { x: 0, y: 2, u: 2.8, e: 5, z: (x, y) => Math.max(dome(12.6, 11.4, 11.6)(x, y), 3 + dome(8, 8, 8, 4, 3)(x, y)) }, f, col); };

/* white things, to be tinted */
const N = C.snow, wet = { mat: 3, k: 5 };
const SPLAT = [
  [[0, 0, 20], [-15, 6, 13], [14, -7, 14], [4, 15, 12], [-9, -15, 11]], [[0, 0, 17], [18, 5, 12], [-17, -4, 13], [32, 9, 6], [-31, -9, 7], [0, 12, 11]], [[0, 8, 18], [-13, 0, 12], [12, 2, 13], [2, -9, 11]], [[0, 0, 15], [12, 11, 10], [-12, 10, 10], [11, -12, 10], [-11, -12, 11]]];
const splat = (n) => (k) => { for (const [x, y, r] of SPLAT[n]) k.ball([x, y, 0], [r, r * 0.92, 7], N, wet); const m = 9 + n; for (let i = 0; i < m; i++) { const a = i / m * TAU + n, l = 26 + 13 * Math.abs(S(i * 2.7 + n * 1.9)), q = 2.4 + 2 * Math.abs(S(i * 4.1 + n)); k.coil([K(a) * 12, S(a) * 12, 0], [K(a) * l * 0.6, S(a) * l * 0.6, 0], [K(a) * l, S(a) * l, 0], 4.4, q * 0.7, N, wet).ball([K(a) * l, S(a) * l, 0], [q * 1.2, q * 1.2, 3.4], N, wet); if (i % 3 === 0) k.ball([K(a + 0.2) * (l + 9), S(a + 0.2) * (l + 9), 0], [q * 0.8, q * 0.8, 2.4], N, EN); }
  if (n === 2) for (const [x, l, r] of [[-12, 34, 4], [2, 44, 5], [13, 30, 3.6]]) k.coil([x, 0, 2], [x + 1, -l * 0.6, 2], [x, -l, 2], r, r * 0.9, N, wet).ball([x, -l, 2], [r * 1.35, r * 1.5, 5], N, wet); };
const PUFF = [[[0, 0, 0, 17], [-15, -3, 0, 12], [14, -5, 0, 13], [6, 12, 0, 13], [-8, 11, 0, 11], [2, -12, 2, 12]], [[-9, 4, 0, 14], [11, 3, 0, 15], [0, -10, 0, 13], [1, 14, 0, 11], [-19, -6, 0, 9], [21, -9, 0, 8]], [[-14, 8, 0, 9], [12, 11, 0, 10], [16, -9, 0, 8], [-12, -11, 0, 10], [1, 0, 0, 11], [-24, -1, 0, 5]]];
const puff = (n) => (k) => { for (const [x, y, z, r] of PUFF[n]) k.ball([x, y, z], [r, r, r * 0.8], N, { k: n === 2 ? 2 : 4 }); };

/* the little effects round a friend, about 50 across, in their own colours */
const stroke = (k, P, r, col, o = {}) => { for (let i = 1; i < P.length; i++) k.rod([P[i - 1][0], P[i - 1][1], 0], [P[i][0], P[i][1], 0], r, r, col, en({ k: 0.6, ...o })); };
const zed = (k, x, y, s, r, col) => stroke(k, [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => [x + a * s, y + b * s * 1.1]), r, col);
const dropOf = (k, x, y, s, col) => k.ball([x, y - 5 * s, 0], [10.5 * s, 10.5 * s, 8.6 * s], col, EN).coil([x, y, 0], [x, y + 6 * s, 0], [x + 0.6, y + 15 * s, 0], 8.4 * s, 1.2 * s, col, en({ k: 3 * s })).ball([x - 3.6 * s, y - 2 * s, 7 * s], [2.2 * s, 3 * s, 1.4 * s], C.snow, EN);
const THING = {
  'spark.0': (k) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + TAU / 4; k.coil([0, 0, 0], [K(a) * 8, S(a) * 8, 1], [K(a) * 17, S(a) * 17, 0], 7.4, 2, N, en({ k: 3 })); } k.ball([0, 0, 2], [8, 8, 6], N, en({ k: 3 })); }, 'spark.1': (k) => k.ring([0, 0, 0], 13.6, 3.4, N, EN),
  star: (k) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + TAU / 4; k.coil([0, 0, 0], [K(a) * 11, S(a) * 11, 2], [K(a) * 22.6, S(a) * 22.6, 0], 11, 3, C.gold, en({ k: 4 })); } k.ball([0, 0, 4], [11, 11, 7], C.gold, en({ k: 4 })); face(k, 0, 2, () => 10.6, 2.7, 4.6, { low: 2 }); },
  'drop.0': (k) => k.ball([0, -2.6, 0], [6.4, 6.2, 5.6], N, EN).coil([0, -1, 0], [0, 4, 0], [0.6, 9.6, 0], 5.4, 0.8, N, en({ k: 2 })), 'drop.1': (k) => k.ball([0, 0, 0], [5.6, 5.2, 5], N, EN).ball([4, 3, 0], [2.6, 2.6, 2.4], N, en({ k: 2 })),
  heart: (k) => { for (const s of [-1, 1]) k.coil([s * 10.5, 8, 0], [s * 12, -6, 0], [0, -19, 0], 12.4, 4.6, C.pink, en({ k: 4 })); k.ball([0, 1, 2], [9, 10, 9], C.pink, en({ k: 5 })).coil([-15.6, 5, 10], [-16, 11, 10.4], [-11, 14.6, 10.4], 1.8, 2.6, C.snow, en({ k: 0.6 })); },
  tear: (k) => dropOf(k, 0, 0, 1.4, [88, 186, 226]), sweat: (k) => { dropOf(k, -8, 3, 1.05, [150, 216, 236]); dropOf(k, 13, -8, 0.7, [150, 216, 236]); },
  zzz: (k) => { zed(k, -15, -13, 6, 2.8, C.lilac); zed(k, 0, 0, 7.6, 3.4, C.lilac); zed(k, 17, 15, 9, 4.2, C.lilac); },
  note: (k) => { k.ball([-12, -15, 0], [8.4, 6.4, 6], C.plum, en({ rot: [0, 0, 20] })).ball([12, -11, 0], [8.4, 6.4, 6], C.plum, en({ rot: [0, 0, 20] })).rod([-5, -13, 0], [-5, 15, 0], 2.4, 2.4, C.plum, en({ k: 1 })).rod([19, -9, 0], [19, 19, 0], 2.4, 2.4, C.plum, en({ k: 1 })).rod([-5, 15, 0], [19, 19, 0], 4.2, 4.2, C.plum, en({ k: 1 })); },
  steam: (k) => { for (const [x, y, r] of [[-12, -10, 11], [6, -8, 13], [-3, 6, 12], [13, 8, 9], [4, 17, 8]]) k.ball([x, y, 0], [r, r, r * 0.7], C.foam, { k: 4 }); },
  shock: (k) => { for (let i = 0; i < 7; i++) { const a = (i / 6 * 150 + 15) * D; k.coil([K(a) * 11, S(a) * 11 - 10, 0], [K(a) * 18, S(a) * 18 - 10, 0], [K(a) * 28, S(a) * 28 - 10, 0], 2.4, 4.2, i & 1 ? C.gold : C.orange, EN); } },
  dot: (k) => k.ball([0, 0, 0], [12, 12, 10], C.bone, EN),
  ha: (k) => { const P = C.pink, r = 4.4; k.on([-13, 0, 0], [0, 0, 8]); stroke(k, [[-7.5, 14], [-7.5, -14]], r, P); stroke(k, [[7.5, 14], [7.5, -14]], r, P); stroke(k, [[-7.5, 0], [7.5, 0]], r, P); k.on([13.5, 1, 0], [0, 0, -7]); stroke(k, [[-8.5, -14], [0, 14], [8.5, -14]], r, P); stroke(k, [[-5, -5], [5, -5]], r * 0.8, P); k.on(); },
  whiff: (k) => { const G = [158, 196, 74]; for (const [x, h] of [[-14, 0.86], [0, 1.08], [14, 0.8]]) k.rope([[-4, -21], [5, -11], [-5, 0], [5, 11], [-1, 21]].map(([a, b]) => [x + a * 0.8, b * h, 0]), 3.3, G, en({ k: 1 })); },
};

/** name -> a function of the clay (and, for poop, its colour), or null. wear: a face from js/art/poops.js, for the poops that can pull one */
export function thingOf(name, wear = null) {
  const b = plainOf(name, wear); return b && wear && /^(pile|pellet|cube)/.test(name) ? (k, col) => b(k, col, wear) : b;
}
/** where the face of a poop is, in its own units: { x, y, u }, u an eye's radius. null: it has none */
export function faceSpot(name) { const [a, b] = name.split('.'); return a === 'poo' ? spotOf(b) : a === 'pile' ? pileSpot(b === 'huge' ? 412 : [59, 89, 128][+b]) : a === 'cube' ? { x: 0, y: 5, u: 5.6 } : a === 'pellet' ? { x: 0, y: 2, u: 2.8 } : null; }
function plainOf(name, wear) {
  if (THING[name]) return THING[name]; const [a, b] = name.split('.');
  if (a === 'poo') return poopOf(b, wear); if (a === 'prop') return PROP[b] || null; if (a === 'splat') return splat(+b % 4); if (a === 'puff') return puff(+b % 3);
  if (a === 'pile') return b === 'huge' ? huge : [pile(59, 2.3, 2.1, { low: 1.7 }), pile(89, 2.9, 0.5, { low: 1.6 }), pile(128, 3.2, 0.9, { mouth: 'open', low: 1.7 })][+b] || null;
  return a === 'pellet' ? pellet : a === 'cube' ? cube : null;
}
/** [z, y] of the toilet's near wall: nearer to us than z, lower than y. For prop.toilet.front */
export const NEAR = [2, 116];
export const SEAT = { x: 20, y: PROPS.toilet.sit };
/** where the words go on the sign: its middle, over the foot, and its half size */
export const BOARD = { y: 160, w: 47, h: 36 };
