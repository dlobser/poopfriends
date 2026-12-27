// Gadgets, the slingshot, flags, splashes and the toilet roll. The origin is the middle of the physical shape (the slingshot's is where the
// pouch rests), y up.
import { C, EN, en } from './clay.js';
import { PLAYER_COLORS } from '../core/catalog.js';
import { screw } from './blocks.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2, W = { mat: 8 };
const arrow = (k, x, y, z, q, col, a = 0, o = {}) => { const c = K(a), s = S(a), P = (u, v) => [x + (u * c - v * s) * q, y + (u * s + v * c) * q, z]; k.rod(P(-3, 4.4), P(1.6, 0), 1.7 * q, 1.7 * q, col, en({ k: 0.4, ...o })).rod(P(1.6, 0), P(-3, -4.4), 1.7 * q, 1.7 * q, col, en({ k: 0.4, ...o })); };

const GADGET = {
  bouncer(k) { // a pink pad on a plum tray, springs between: things leave from the top
    k.plate([0, -10.6, 0], [65, 4.4, 20], 3.4, 4, C.plum, EN); for (let i = 0; i < 7; i++) { const x = -48 + i * 16; k.rod([x - 5, -7, 10], [x + 5, -2, 12], 1.7, 1.7, C.gold, EN).rod([x + 5, -2, 12], [x - 5, 1, 12], 1.7, 1.7, C.gold, EN); }
    k.plate([0, 7.6, 0], [65, 7.4, 23], 6, 7, C.pink, EN); for (const x of [-34, 0, 34]) arrow(k, x, 7.4, 22, 0.95, C.white, 90 * D); },
  fan(k) { // blows to the right: the arrows and the grille say so
    k.plate([-2, 0, -6], [36, 38, 12], 11, 8, C.teal, EN).disc([-4, 0, 4], 31, 14, 3, C.tealD, { cut: 1, k: 2, mat: 3 }).ring([-4, 0, 7], 31.6, 2.8, C.white, EN);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; k.rod([-4, 0, -4], [-4 + K(a) * 31, S(a) * 31, -4], 2, 2, C.teal, EN); }
    k.plate([33, 0, 2], [5, 38, 17], 4, 5, C.pink, EN); for (const y of [-25, 0, 25]) arrow(k, 33.4, y, 19, 0.95, C.white); for (const y of [-32, 32]) screw(k, -31, y, 7, 3.4, C.gold, y); },
  'fan.blade'(k) { for (let i = 0; i < 4; i++) { k.on([0, 0, 0], [0, 0, i * 90]); k.ball([15.4, 3.4, 0], [13.4, 7.4, 3], C.gold, en({ rot: [26, 0, 12], k: 2 })); } k.on(); k.ball([0, 0, 2], [8, 8, 6], C.pink, en({ k: 1 })).ball([-2, 2.4, 7.4], [2, 1.6, 0.8], C.snow, EN); },
  pipe(k) { // a length of it, along x: the mouth goes on its right end
    k.rod([-46, 0, 0], [46, 0, 0], 37, 37, C.teal, EN).box([-90, 0, 0], [44, 60, 60], 1, C.teal, { cut: 1, mat: 3 }).box([90, 0, 0], [44, 60, 60], 1, C.teal, { cut: 1, mat: 3 });
    for (const x of [-37, 37]) { k.disc([x, 0, 0], 43, 8, 4, C.plum, en({ rot: [0, 90, 0], k: 1 })); for (const a of [-52, -18, 18, 52]) k.ball([x, S(a * D) * 42.6, K(a * D) * 42.6], [3.4, 3.4, 3.4], C.gold, EN); }
    k.coil([-24, 20, 31], [0, 21, 31.6], [24, 20, 31], 1.4, 1.4, C.mint, en({ k: 1 })); },
  'pipe.mouth'(k) { // opens to the right, turned a little to us so the dark inside shows
    k.on([0, 0, 0], [0, -20, 0]); k.disc([-14, 0, 0], 37.6, 20, 2, C.teal, en({ rot: [0, 90, 0] })).disc([10, 0, 0], 45, 11, 5, C.plum, en({ rot: [0, 90, 0], k: 1 })).disc([40, 0, 0], 33, 40, 2, C.void, { cut: 1, k: 3, rot: [0, 90, 0] }).ring([21, 0, 0], 38.6, 5, C.mint, en({ rot: [0, 90, 0], k: 1 }));
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.4; k.ball([6, S(a) * 45, K(a) * 45], [3.6, 3.6, 3.6], C.gold, EN); } k.on(); },
  spinner(k) { k.plate([0, 0, 0], [140, 12, 13], 10, 9, C.pink, EN); for (let i = 0; i < 6; i++) { const x = 34 + i * 19; for (const s of [-1, 1]) k.rod([s * (x - 4), -10, 12.6], [s * (x + 4), 10, 12.6], 3, 3, C.white, en({ k: 0.6 })); } for (const s of [-1, 1]) k.ball([s * 131, 0, 4], [9, 11.6, 13], C.gold, en({ k: 1 })); },
  'spinner.hub'(k) { k.disc([0, 0, 0], 23, 15, 6, C.plum, EN).ring([0, 0, 13], 16, 2.6, C.gold, EN).disc([0, 0, 14], 9, 7, 3, C.white, EN).rod([-4.4, 2.4, 21], [4.4, -2.4, 21], 1.3, 1.3, C.ink, { cut: 1, k: 0.8 }); },
  mover(k) { k.plate([0, -3, 0], [98, 11, 18], 8, 8, C.gold, EN).plate([0, 9.6, 2], [100, 4.4, 22], 3.4, 4, C.white, EN); for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) k.rod([i * 16 - 4, -11, 17.4], [i * 16 + 4, 3, 17.4], 3, 3, C.ink, en({ k: 0.5 })); k.disc([0, -3, 16], 9, 4, 2, C.plum, EN); arrow(k, 3.6, -3, 21, 0.6, C.white); arrow(k, -3.6, -3, 21, 0.6, C.white, Math.PI); },
  seesaw(k) { k.plate([0, 0, 0], [160, 10, 17], 6, 7, C.orange, W); for (const s of [-1, 1]) { k.plate([s * 134, 0, 2], [20, 10, 17], 6, 7, C.white, en({ k: 0.4 })); for (const x of [126, 142]) k.rod([s * x - 2.4, -7, 18.6], [s * x + 2.4, 7, 18.6], 2.6, 2.6, C.teal, en({ k: 0.4 })); } k.disc([0, 0, 12], 7, 8, 3, C.gold, EN); },
  'seesaw.base'(k) { k.coil([0, 18, 0], [0, 0, 0], [0, -14, 0], 13, 25, C.teal, EN).box([0, -60, 0], [60, 32, 60], 1, C.teal, { cut: 1, mat: 3, k: 1 }).plate([0, -26, 0], [36, 5, 24], 4, 5, C.plum, EN).disc([0, 20, 12], 8, 8, 3, C.gold, EN).ball([0, -5, 26], [8, 8, 2.4], C.white, en({ k: 0.8 })); },
  beans(k) { k.disc([0, 0, 0], 21.6, 29.5, 2.4, C.chrome, en({ rot: [90, 0, 0] })).disc([0, 0, 0], 22.2, 21.4, 1.4, C.teal, { rot: [90, 0, 0] }); for (const y of [28, -28]) k.ring([0, y, 0], 20.8, 2.4, C.chrome, en({ rot: [90, 0, 0] })); for (const y of [17.6, -17.6]) k.ring([0, y, 0], 21.2, 1.5, C.gold, en({ rot: [90, 0, 0] }));
    k.ball([0, 0, 20], [13.4, 12.6, 4.6], C.white, en({ k: 0.4 })); for (const [x, y, a] of [[-4.4, 2.4, 20], [4.6, 3, -30], [0, -4.6, 5]]) k.ball([x, y, 24], [5, 3.2, 2.4], [186, 84, 40], en({ rot: [0, 0, a] })); k.coil([9, 24, 15], [15, 20, 18], [13, 9, 19], 1.6, 1, C.red, en({ k: 0.4 })); },
  lever(k) { k.plate([0, -31, 0], [11, 7, 15], 3, 4, C.plum, EN).rod([0, -28, 4], [0, 22, 4], 3.6, 3.2, C.chrome, EN).ring([0, -22, 4], 4, 1.8, C.gold, en({ rot: [80, 0, 0] })).ball([0, 27, 4], [10.4, 10.6, 10], C.red, EN).ball([-3.4, 31, 12.4], [2.4, 1.8, 1], C.snow, EN); },
  gate(k) { for (const s of [-1, 1]) k.plate([s * 9.4, 0, 0], [4.6, 86, 12], 2, 4, C.iron, { mat: 10 }); for (let i = 0; i < 7; i++) k.rod([-9, -66 + i * 22, 9], [9, -66 + i * 22, 9], 3.6, 3.6, C.gold, EN); for (const s of [-1, 1]) k.plate([0, s * 82, 2], [14, 8, 17], 3, 5, C.red, EN).ball([0, s * 82, 18], [3.4, 3.4, 2], C.white, EN); },
  balloon(k) { k.ball([0, 0, 0], [35.4, 36, 28], C.red, EN).coil([0, -28, 0], [0, -34, 0], [0, -37, 0], 9, 2.6, C.red, en({ k: 6 })).ball([0, -39.6, 0], [5.4, 3, 4.6], C.red, en({ k: 1 })).coil([-23, 6, 18], [-21, 20, 19], [-9, 26, 19], 2, 3.6, C.snow, en({ k: 0.8 })).ball([-23, -3, 17.6], [2, 2.6, 1.4], C.snow, en({ k: 0.6 })); },
};

/* golf. The flag's origin is the pole's foot, the mat's the middle of its top, the pipe's the middle of its mouth */
const flag = (n) => (k) => { // a toilet roll threaded on a pole; its loose end is the pennant, and flutters
  k.rod([0, 0, 0], [0, 206, 0], 3.6, 3.2, C.white, EN).ball([0, 209, 0], [6.6, 6.6, 6.6], C.pink, EN); for (let i = 0; i < 5; i++) k.disc([0, 14 + i * 28, 0], 4.3, 6, 1.4, C.pink, en({ rot: [90, 0, 0], k: 0.4 }));
  k.disc([0, 176, 0], 16, 23, 4, C.paper, { rot: [90, 0, 0] }); for (const s of [-1, 1]) k.disc([0, 176 + s * 22.4, 0], 6.4, 2.6, 1.2, C.caramel, { rot: [90, 0, 0] });
  const ph = n ? 2.7 : 0, Y = (x) => 176 + (x / 58) * 4.6 * S(x * 0.125 + ph) - x * 0.1, Z = (x) => 9 + 4.6 * S(x * 0.125 + ph + 1.4), P = (x, y, z = 0) => [12 + x, Y(x) + y, Z(x) + z], q = { k: 3 };
  for (let i = 0; i < 18; i++) { const x = i * 3.2, l = 19.6 - 0.12 * i; if (i < 16) k.rod(P(x, -l), P(x, l), 2.6, 2.6, C.paper, q); else for (const s of [-1, 1]) k.rod(P(x, s * (4 + (i - 15) * 3)), P(x, s * l), 2.5, 2.5, C.paper, q); }      // two tails at the end
  for (const s of [-1, 1]) k.rope([0, 8, 16, 24, 32, 40, 48, 53].map((x) => P(x, s * 14, 1.7)), 2.5, C.pink, en({ k: 0.8 }));
  for (let j = -4; j <= 4; j++) if (Math.abs(j) !== 3) k.ball(P(27, j * 4.4, 2.7), [0.9, 1.3, 1.5], C.oat, { cut: 1, k: 0.4 }); };
const tee = (k) => { // a thick mat, combed like turf, with a marker ball at either end
  k.plate([0, -11, 0], [75, 11, 27], 6, 7, C.teal, EN).plate([0, -4.6, 2], [72.4, 5, 28], 4, 4.4, [126, 186, 78], {}); for (let i = -11; i <= 11; i++) k.rod([i * 6 - 1, -8.6, 29.4], [i * 6 + 1, -1.8, 28], 1.1, 0.9, i & 1 ? [150, 204, 92] : [100, 160, 66], { k: 0.7 });
  for (const s of [-1, 1]) k.rod([s * 60, -4, 6], [s * 60, 4, 6], 3.6, 3, C.gold, EN).ball([s * 60, 10.6, 6], [10.4, 10.4, 10.4], C.pink, EN).ball([s * 60 - 3.6, 14.6, 14.6], [2.4, 1.8, 1], C.snow, EN);
  for (const s of [-1, 0, 1]) k.ball([s * 34, -16.4, 26.4], [3, 3, 2], C.gold, EN); };
const drain = (k) => { // comes in from the right, turns down; the mouth is tipped to us so that one sees the dark in it
  const T = C.teal; k.coil([72, 122, 0], [0, 126, 0], [0, 44, 0], 37, 37, T, EN).rod([0, 60, 0], [0, 22, 0], 37, 37, T, EN).box([120, 122, 0], [48, 60, 60], 1, T, { cut: 1, mat: 3 }).box([0, -34, 0], [70, 44, 70], 1, T, { cut: 1, mat: 3 });
  k.disc([72, 122, 0], 45, 9, 4, C.plum, en({ rot: [0, 90, 0], k: 1 })); for (const a of [-60, -30, 0, 30, 60]) k.ball([72, 122 + S(a * D) * 44.4, K(a * D) * 44.4], [3.6, 3.6, 3.6], C.gold, EN);
  k.disc([0, 60, 0], 40.4, 5, 3, C.gold, en({ rot: [90, 0, 0], k: 1 })).coil([-20, 70, 30.6], [-20, 112, 30], [14, 134, 28], 1.8, 1.8, C.mint, en({ k: 1 }));
  k.on([0, 3, 0], [-24, 0, 0]); k.disc([0, 7, 0], 50, 12, 5, C.plum, en({ rot: [90, 0, 0], k: 1 })).disc([0, -30, 0], 38, 34, 2, C.void, { cut: 1, k: 3, rot: [90, 0, 0] }).ring([0, -5, 0], 43, 5, C.mint, en({ rot: [90, 0, 0], k: 1 }));
  for (let i = -3; i <= 3; i++) { const a = i * 26 * D; k.ball([S(a) * 50, 8, K(a) * 50], [3.8, 3.8, 3.8], C.gold, EN); } k.on();
  k.coil([-30, 1, 22], [-30, -8, 25], [-29, -14, 25], 4.6, 3, C.lime, en({ k: 3 })).ball([-29, -15, 25], [4.2, 5, 4], C.lime, en({ k: 2 })); };

/* white things, to be tinted */
const N = C.snow, wet = { mat: 3, k: 5 };
const SPLAT = [
  [[0, 0, 20], [-15, 6, 13], [14, -7, 14], [4, 15, 12], [-9, -15, 11]], [[0, 0, 17], [18, 5, 12], [-17, -4, 13], [32, 9, 6], [-31, -9, 7], [0, 12, 11]], [[0, 8, 18], [-13, 0, 12], [12, 2, 13], [2, -9, 11]], [[0, 0, 15], [12, 11, 10], [-12, 10, 10], [11, -12, 10], [-11, -12, 11]]];
const splat = (n) => (k) => { for (const [x, y, r] of SPLAT[n]) k.ball([x, y, 0], [r, r * 0.92, 7], N, wet); const m = 9 + n; for (let i = 0; i < m; i++) { const a = i / m * TAU + n, l = 26 + 13 * Math.abs(S(i * 2.7 + n * 1.9)), q = 2.4 + 2 * Math.abs(S(i * 4.1 + n)); k.coil([K(a) * 12, S(a) * 12, 0], [K(a) * l * 0.6, S(a) * l * 0.6, 0], [K(a) * l, S(a) * l, 0], 4.4, q * 0.7, N, wet).ball([K(a) * l, S(a) * l, 0], [q * 1.2, q * 1.2, 3.4], N, wet); if (i % 3 === 0) k.ball([K(a + 0.2) * (l + 9), S(a + 0.2) * (l + 9), 0], [q * 0.8, q * 0.8, 2.4], N, EN); }
  if (n === 2) for (const [x, l, r] of [[-12, 34, 4], [2, 44, 5], [13, 30, 3.6]]) k.coil([x, 0, 2], [x + 1, -l * 0.6, 2], [x, -l, 2], r, r * 0.9, N, wet).ball([x, -l, 2], [r * 1.35, r * 1.5, 5], N, wet); };
const PUFF = [[[0, 0, 0, 17], [-15, -3, 0, 12], [14, -5, 0, 13], [6, 12, 0, 13], [-8, 11, 0, 11], [2, -12, 2, 12]], [[-9, 4, 0, 14], [11, 3, 0, 15], [0, -10, 0, 13], [1, 14, 0, 11], [-19, -6, 0, 9], [21, -9, 0, 8]], [[-14, 8, 0, 9], [12, 11, 0, 10], [16, -9, 0, 8], [-12, -11, 0, 10], [1, 0, 0, 11], [-24, -1, 0, 5]]];
const puff = (n) => (k) => { for (const [x, y, z, r] of PUFF[n]) k.ball([x, y, z], [r, r, r * 0.8], N, { k: n === 2 ? 2 : 4 }); };
const water = (n) => (k) => { if (n === 0) { k.ball([0, -26, 0], [38, 10, 14], N, wet); for (let i = -3; i <= 3; i++) { const h = 46 - Math.abs(i) * 7 + (i & 1) * 7; k.coil([i * 10, -26, 4], [i * 12, -26 + h * 0.6, 4], [i * 16.4, -26 + h, 3], 7, 2.6, N, { mat: 3, k: 4 }).ball([i * 16.8, -24 + h, 3], [4.4, 5, 4], N, { mat: 3, k: 2 }); } }
  else { for (let i = -3; i <= 3; i++) { const h = 38 - Math.abs(i) * 6 + (i & 1) * 12; k.coil([i * 13, h - 20, 0], [i * 14, h - 14, 0], [i * 14.4, h - 4, 0], 4.6, 1, N, EN); k.ball([i * 15 + 5, h - 34, 0], 2.6 + (i & 1), N, EN); } k.ball([0, -30, 0], [44, 6, 12], N, wet).ball([-26, -26, 0], [9, 7, 8], N, wet).ball([22, -26, 0], [11, 8, 8], N, wet); } };

/** the game's star: a toilet roll with a little pride */
export const roll = (k) => { k.on([0, 1, 0], [30, 0, -8]); k.disc([0, 0, 0], 25, 17, 5, C.paper, { rot: [90, 0, 0] }).disc([0, 19, 0], 8.6, 12, 1.4, C.caramel, { cut: 1, k: 1.4, rot: [90, 0, 0] }).ring([0, 16.4, 0], 9, 1.9, C.caramel, { rot: [90, 0, 0] }).ring([0, 17.4, 0], 16.4, 0.8, C.paper, { cut: 1, k: 2, rot: [90, 0, 0] }); k.on([0, 0, 0], [0, 0, -8]); k.box([15, -16, 20], [9.6, 14, 1.8], 1.4, C.paper, { rot: [6, 16, 0], k: 2 }); for (let j = -4; j < 5; j++) k.ball([15 + j * 2.1, -14, 22.4 - j * 0.6], [0.7, 0.8, 1.4], C.oat, { cut: 1, k: 0.4 }); k.on(); };

const THING = { 'golf.flag.0': flag(0), 'golf.flag.1': flag(1), 'golf.tee': tee, 'golf.pipe': drain, star: roll,
  'drop.0': (k) => k.ball([0, -2.6, 0], [6.4, 6.2, 5.6], N, EN).coil([0, -1, 0], [0, 4, 0], [0.6, 9.6, 0], 5.4, 0.8, N, en({ k: 2 })), 'drop.1': (k) => k.ball([0, 0, 0], [5.6, 5.2, 5], N, EN).ball([4, 3, 0], [2.6, 2.6, 2.4], N, en({ k: 2 })) };
export function thingOf(name) {
  if (THING[name]) return THING[name]; const [a, ...r] = name.split('.'), b = r.join('.');
  if (a === 'gadget') return GADGET[b] || null; if (a === 'splat') return splat(+b % 4); if (a === 'puff') return puff(+b % 3); if (a === 'water') return water(+b % 2); return null;
}
