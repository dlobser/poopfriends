// Backed Up: splashes, sparks and toilet rolls. The origin is the middle of the picture, y up. From Poo Golf's things.js.
import { C, EN, en } from './clay.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2;

/* white things, to be tinted */
const N = C.snow, wet = { mat: 3, k: 5 };
const SPLAT = [
  [[0, 0, 20], [-15, 6, 13], [14, -7, 14], [4, 15, 12], [-9, -15, 11]], [[0, 0, 17], [18, 5, 12], [-17, -4, 13], [32, 9, 6], [-31, -9, 7], [0, 12, 11]], [[0, 8, 18], [-13, 0, 12], [12, 2, 13], [2, -9, 11]], [[0, 0, 15], [12, 11, 10], [-12, 10, 10], [11, -12, 10], [-11, -12, 11]]];
const splat = (n) => (k) => { for (const [x, y, r] of SPLAT[n]) k.ball([x, y, 0], [r, r * 0.92, 7], N, wet); const m = 9 + n; for (let i = 0; i < m; i++) { const a = i / m * TAU + n, l = 26 + 13 * Math.abs(S(i * 2.7 + n * 1.9)), q = 2.4 + 2 * Math.abs(S(i * 4.1 + n)); k.coil([K(a) * 12, S(a) * 12, 0], [K(a) * l * 0.6, S(a) * l * 0.6, 0], [K(a) * l, S(a) * l, 0], 4.4, q * 0.7, N, wet).ball([K(a) * l, S(a) * l, 0], [q * 1.2, q * 1.2, 3.4], N, wet); if (i % 3 === 0) k.ball([K(a + 0.2) * (l + 9), S(a + 0.2) * (l + 9), 0], [q * 0.8, q * 0.8, 2.4], N, EN); }
  if (n === 2) for (const [x, l, r] of [[-12, 34, 4], [2, 44, 5], [13, 30, 3.6]]) k.coil([x, 0, 2], [x + 1, -l * 0.6, 2], [x, -l, 2], r, r * 0.9, N, wet).ball([x, -l, 2], [r * 1.35, r * 1.5, 5], N, wet); };
const PUFF = [[[0, 0, 0, 17], [-15, -3, 0, 12], [14, -5, 0, 13], [6, 12, 0, 13], [-8, 11, 0, 11], [2, -12, 2, 12]], [[-9, 4, 0, 14], [11, 3, 0, 15], [0, -10, 0, 13], [1, 14, 0, 11], [-19, -6, 0, 9], [21, -9, 0, 8]], [[-14, 8, 0, 9], [12, 11, 0, 10], [16, -9, 0, 8], [-12, -11, 0, 10], [1, 0, 0, 11], [-24, -1, 0, 5]]];
const puff = (n) => (k) => { for (const [x, y, z, r] of PUFF[n]) k.ball([x, y, z], [r, r, r * 0.8], N, { k: n === 2 ? 2 : 4 }); };

/** the game's star: a toilet roll with a little pride. P its paper, CORE its tube */
const roller = (P, CORE, dot) => (k) => { k.on([0, 1, 0], [30, 0, -8]); k.disc([0, 0, 0], 25, 17, 5, P, { rot: [90, 0, 0] }).disc([0, 19, 0], 8.6, 12, 1.4, CORE, { cut: 1, k: 1.4, rot: [90, 0, 0] }).ring([0, 16.4, 0], 9, 1.9, CORE, { rot: [90, 0, 0] }).ring([0, 17.4, 0], 16.4, 0.8, P, { cut: 1, k: 2, rot: [90, 0, 0] }); k.on([0, 0, 0], [0, 0, -8]); k.box([15, -16, 20], [9.6, 14, 1.8], 1.4, P, { rot: [6, 16, 0], k: 2 }); for (let j = -4; j < 5; j++) k.ball([15 + j * 2.1, -14, 22.4 - j * 0.6], [0.7, 0.8, 1.4], dot, { cut: 1, k: 0.4 }); k.on(); };
export const roll = roller(C.paper, C.caramel, C.oat);
/** the same sculpture, s times the size */
const scaled = (f, s) => (k) => { const on = k.on; k.on = (p, r, q) => (p ? on([p[0] * s, p[1] * s, p[2] * s], r, (q || 1) * s) : on()); f(k); k.on = on; on(); };

const spark = (k) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + TAU / 4; k.coil([0, 0, 0], [K(a) * 8, S(a) * 8, 1], [K(a) * 17, S(a) * 17, 0], 7.4, 2, C.snow, en({ k: 3 })); } k.ball([0, 0, 2], [8, 8, 6], C.snow, en({ k: 3 })); };
const THING = { star: roll, pip: scaled(roller([128, 118, 122], [84, 70, 74], [100, 90, 94]), 0.80), 'pip.won': scaled(roller([255, 250, 238], C.pink, C.blush), 0.80),
  'spark.0': spark, 'spark.1': (k) => k.ring([0, 0, 0], 13.6, 3.4, C.snow, EN),
  'drop.0': (k) => k.ball([0, -2.6, 0], [6.4, 6.2, 5.6], N, EN).coil([0, -1, 0], [0, 4, 0], [0.6, 9.6, 0], 5.4, 0.8, N, en({ k: 2 })), 'drop.1': (k) => k.ball([0, 0, 0], [5.6, 5.2, 5], N, EN).ball([4, 3, 0], [2.6, 2.6, 2.4], N, en({ k: 2 })) };
export function thingOf(name) {
  if (THING[name]) return THING[name]; const [a, b] = name.split('.');
  return a === 'splat' ? splat(+b % 4) : a === 'puff' ? puff(+b % 3) : null;
}
