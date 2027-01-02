// Gadgets, the slingshot, flags, splashes and the toilet roll. The origin is the middle of the physical shape (the slingshot's is where the
// pouch rests), y up.
import { C, EN, en } from './clay.js';
import { PLAYER_COLORS } from '../core/catalog.js';
import { swirl, screw } from './blocks.js';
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

/* the slingshot: a forked stick. The far arm leans right, the near arm left, so the poo sits between them. js/game counts on these numbers
   (its FORK): the origin is where the pouch rests, the foot 179 below it, the bands leave the two tips. */
const A = [168, 104, 58], TIP = { back: [21, 13], front: [-21, 6] };
const wrap = (k, x, y, z, r, a = 0) => { for (let i = -1; i <= 1; i++) k.ring([x - S(a * D) * i * 4.4, y + K(a * D) * i * 4.4, z], r, 2.3, i ? C.pink : C.white, en({ rot: [84, 0, a] })); };
const SLING = {
  back(k) { k.coil([0, -172, 0], [3, -120, 0], [0, -72, 0], 15, 12.5, A, { mat: 8, k: 3 }).coil([1, -84, -4], [19, -50, -14], [20, 12, -16], 12, 8.6, A, { mat: 8, k: 7 }).ball([20, 14, -16], [9.6, 8, 9.6], A, { mat: 8, k: 3 }).coil([-2, -80, 0], [-9, -66, 5], [-14, -56, 8], 11.4, 9.6, A, { mat: 8, k: 5 }).ball([10, -130, 7], [6, 7, 6], A, { mat: 8, k: 4 }); wrap(k, 20, 3, -16, 9.6); k.ball([0, -172, 0], [22, 7, 18], C.wal, { k: 7 }); },
  front(k) { k.coil([-3, -80, 5], [-20, -52, 14], [-21, 4, 16], 11.6, 8.6, A, { mat: 8, k: 3 }).ball([-21, 7, 16], [9.8, 8, 9.8], A, { mat: 8, k: 3 }).ball([-20, -38, 23], [2.6, 5, 1.4], C.cocoa, { mat: 8, cut: 1, k: 2 }); wrap(k, -21, -4, 16, 9.8); },
  pouch(k) { k.ball([0, 0, 0], [22, 17, 7], C.choc, { k: 1 }).ball([0, 0, 8], [16, 11, 5], C.choc, { cut: 1, k: 3 }); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; k.rod([K(a) * 17.4 - S(a) * 1.8, S(a) * 13 + K(a) * 1.8, 5.6], [K(a) * 17.4 + S(a) * 1.8, S(a) * 13 - K(a) * 1.8, 5.6], 0.9, 0.9, C.gold, { k: 0.3 }); } for (const s of [-1, 1]) k.ring([s * 19.4, 0, 3], 3.6, 1.6, C.gold, EN); },
};
export const SLING_TIP = TIP;

const flag = (c) => (k) => { // a toothpick of a pole, a gold knob, a sheet of clay in the player's colour
  k.rod([-21, -36, 0], [-21, 31, 0], 2.8, 2.6, C.white, EN).ball([-21, 34, 0], [4.4, 4.4, 4.4], C.gold, EN); const Y = (i) => 16 + 2.6 * S(i * 0.8 + 0.4), Z = (i) => 3 * S(i * 0.8 + 1.5);
  for (let i = 0; i < 11; i++) k.plate([-17 + i * 4.1, Y(i), Z(i)], [3, 13.4 - Math.abs(i - 5) * 0.12, 2], 1.4, 1.4, c, { k: 2.4, rot: [0, -24 * K(i * 0.8 + 1.5), 0] }); k.on([4.4, 14.4, 2]); swirl(k, 0.86, 2.6, C.white, { mat: 3, k: 0.6 }); k.on(); };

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

/* what the wind carries, and a hook for a crane */
const AIR = {
  'air.paper': (k) => { k.plate([0, 0, 0], [12, 11, 2], 1.6, 1.4, N, EN).plate([9, 1, 2.4], [4.6, 11, 1.6], 1.4, 1, N, { k: 2, rot: [0, -36, 0] }); for (let i = -2; i <= 2; i++) k.ball([-12, i * 4.4, 0], [1.5, 1.2, 3], N, { cut: 1, k: 0.5 }); },
  'air.leaf': (k) => { k.ball([0, 0, 0], [14, 6.8, 2.8], N, {}).ball([8, 0, 0], [8, 3.4, 2.4], N, { k: 3 }).rod([-19, -1, 0], [10, 0, 2.6], 1.5, 0.8, N, { k: 0.6 }); for (const s of [-1, 1]) for (const x of [-6, 0, 6]) k.rod([x, 0, 3], [x + 4, s * 4.4, 2], 0.6, 0.5, N, { cut: 1, k: 0.6 }); },
  'air.petal': (k) => k.ball([0, 0, 0], [10, 7.4, 2.8], N, {}).ball([-7, 0, 0.6], [5, 3.6, 2.4], N, { k: 4 }).coil([-8, 0, 3], [0, 1, 3.6], [7, 0, 2.6], 0.7, 0.5, N, { cut: 1, k: 1 }),
  'air.flake': (k) => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.26, P = (r, b = 0) => [K(a + b) * r, S(a + b) * r, 0]; k.rod([0, 0, 0], P(13), 2.1, 1.7, N, en({ k: 1 })).rod(P(7), P(11.4, 0.42), 1.5, 1.2, N, en({ k: 0.8 })).rod(P(7), P(11.4, -0.42), 1.5, 1.2, N, en({ k: 0.8 })); } },
  'air.feather': (k) => { k.coil([-20, -5, 0], [-2, -1, 1], [17, 7, 0], 1.3, 0.8, N, { k: 1 }); for (let i = 0; i < 8; i++) { const u = i / 7, x = -9 + u * 25, y = -3 + u * 9, l = 6.6 * S(0.5 + u * 2.2); for (const s of [-1, 1]) k.coil([x, y, 0], [x + 3, y + s * l * 0.7, 0], [x + 7, y + s * l, 0], 2.1, 1, N, { k: 2.4 }); } },
  'air.peanut': (k) => k.coil([-8, -2, 0], [0, 4, 0], [8, -2, 0], 5.6, 5.6, N, { k: 1 }).ball([-8.6, -2, 0], 6.6, N, { k: 3 }).ball([8.6, -2, 0], 6.6, N, { k: 3 }),
  'air.bit': (k) => k.plate([0, 0, 0], [7.4, 5, 1.7], 1.4, 1.1, N, EN),
  'gadget.hook': (k) => { k.plate([0, 10, 0], [13, 6, 12], 3, 4, C.iron, { mat: 10 }).rod([0, 6, 6], [0, -2, 6], 3, 3, C.gold, EN).coil([0, -2, 6], [11, -7, 6], [1, -14, 6], 3.2, 2.8, C.gold, en({ k: 1 })).coil([1, -14, 6], [-7, -15, 6], [-7, -8, 6], 2.8, 1.8, C.gold, en({ k: 1 })); },
};

const THING = { ...AIR, 'sling.back': SLING.back, 'sling.front': SLING.front, 'sling.pouch': SLING.pouch, 'flag.0': flag(PLAYER_COLORS[0]), 'flag.1': flag(PLAYER_COLORS[1]), star: roll,
  'drop.0': (k) => k.ball([0, -2.6, 0], [6.4, 6.2, 5.6], N, EN).coil([0, -1, 0], [0, 4, 0], [0.6, 9.6, 0], 5.4, 0.8, N, en({ k: 2 })), 'drop.1': (k) => k.ball([0, 0, 0], [5.6, 5.2, 5], N, EN).ball([4, 3, 0], [2.6, 2.6, 2.4], N, en({ k: 2 })) };
export function thingOf(name) {
  if (THING[name]) return THING[name]; const [a, ...r] = name.split('.'), b = r.join('.');
  if (a === 'gadget') return GADGET[b] || null; if (a === 'splat') return splat(+b % 4); if (a === 'puff') return puff(+b % 3); if (a === 'water') return water(+b % 2); return null;
}
