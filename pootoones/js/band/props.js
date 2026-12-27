// Clay things the stage needs: turds, a pile, a splat, a fly, a mop, a roll of paper, a plunger. Each stands on y = 0 and is about 100 units big.
import { C } from './look.js';
import { MAT, turn } from './lumps.js';
const S = Math.sin, K = Math.cos, WET = { mat: MAT.wet }, P = C.poo, PD = C.pooD, PL = C.pooL;
const wet = (k) => ({ k, mat: MAT.wet });
/** A swirl: rings of rope that get smaller, and a tip. */
function swirl(k, x, y, R, n, h, col, tip = 1) {
  let a = 0.6; for (let i = 0; i < n; i++) { const r = R * (1 - i / (n + 0.35)), t = h * (0.62 - i * 0.045), Y = y + h * (0.42 + i * 0.78); for (let j = 0; j < 3; j++) { const p = (u, q = 1) => [x + K(u) * r * 0.62 * q, Y + (u - a) / 6.3 * h * 0.35, S(u) * r * 0.5 * q], b = a + (j + 1) * 2.0944, m = a + (j + 0.5) * 2.0944; k.coil(p(a + j * 2.0944), p(m, 1.9), p(b), t, t, col, wet(4)); } k.ball([x, Y, 0], [r * 0.62, t, r * 0.5], col, wet(6)); a += 0.5; }
  const Y = y + h * (0.42 + n * 0.72); if (tip) k.coil([x, Y - h * 0.2, 0], [x + 2, Y + h * 0.55, 0], [x - 9 * tip, Y + h * 0.85, 2], h * 0.42, h * 0.07, col, wet(5));
}
export const PROPS = {
  'poo.1'(k) { swirl(k, 0, 0, 46, 3, 25, P); },
  'poo.2'(k) { k.coil([-38, 17, 0], [-6, 30, 6], [30, 15, 4], 16, 14, P, WET).coil([30, 15, 4], [42, 12, 4], [50, 22, 4], 13, 4, P, wet(6)); for (const [x, y] of [[-26, 27], [-8, 30], [10, 28]]) k.coil([x - 2, y + 6, 12], [x + 2, y - 2, 21], [x + 3, y - 14, 19], 1.4, 1.4, PD, { cut: 1, k: 3, mat: MAT.wet }); k.ball([-42, 20, 0], [12, 11, 12], P, wet(7)); },
  'poo.3'(k) { for (const [x, y, z, r] of [[-26, 13, 0, 14], [2, 12, 12, 13], [28, 13, 0, 14], [-12, 32, 2, 13], [15, 33, 0, 14], [1, 52, 0, 12]]) k.ball([x, y, z], [r, r * 0.94, r], (x + y) % 3 ? P : PL, wet(1.5)); },
  'poo.4'(k) { k.ball([0, 9, 0], [47, 9, 28], PL, WET).ball([-8, 20, 2], [30, 14, 22], PL, wet(8)).ball([12, 27, 4], [18, 11, 15], PL, wet(8)).coil([4, 32, 4], [10, 44, 4], [22, 41, 6], 8, 2.5, PL, wet(6)); for (const [x, y, z] of [[-20, 24, 22], [6, 20, 25], [22, 14, 24], [-34, 13, 18]]) k.ball([x, y, z], [4.2, 3.6, 3.2], C.gold, WET); },
  cube(k) { // a wombat's: a dice with soft corners, a little squashed, with a dent and a crumb
    k.box([0, 38, 0], [39, 37, 37], 11, P, { mat: MAT.wet, rot: turn(0.02, 0.52, 0.03) }).ball([-12, 77, 6], [15, 5, 12], P, { cut: 1, k: 7, mat: MAT.wet }).ball([26, 58, 34], [9, 7, 6], PL, wet(5)).ball([-22, 22, 36], [7, 6, 5], PD, wet(4)); },
  pellet(k) { // a rabbit's: one round bean
    k.ball([0, 36, 0], [44, 36, 38], P, WET).ball([14, 58, 18], [13, 8, 11], PL, wet(9)).ball([-20, 26, 30], [6, 5, 4], PD, { cut: 1, k: 4, mat: MAT.wet }); },
  pile(k) { k.ball([0, 9, -4], [58, 11, 34], PD, WET); swirl(k, -30, 4, 26, 2, 19, P, 0.7); swirl(k, 30, 4, 28, 2, 20, PL, -0.7); swirl(k, 0, 22, 34, 3, 21, P, 1); for (const [x, z] of [[-10, 26], [14, 28], [-52, 8]]) k.ball([x, 9, z], 9, PL, wet(1)); },
  splat(k) { k.ball([0, 4, 0], [44, 6, 26], P, WET); for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2, r = 46 + 9 * S(i * 4.1); k.coil([K(a) * 24, 4, S(a) * 14], [K(a) * 36, 5, S(a) * 20], [K(a) * r, 4, S(a) * r * 0.56], 8, 5, P, wet(5)); } for (const [x, z] of [[-60, -6], [60, 10], [30, 34]]) k.ball([x, 3, z], [5, 3.5, 4], P, WET); k.ball([-6, 9, 4], [20, 5, 11], PL, wet(5)); },
  fly(k) { k.ball([0, 46, 0], [30, 25, 24], C.fly, WET).ball([30, 52, 6], [17, 16, 16], C.fly, wet(3)); for (const s of [-1, 1]) k.ball([-10 + s * 3, 78, s * 10], [17, 31, 5], C.foam, { rot: turn(s * 0.4, 0, 0.5 + s * 0.22), mat: MAT.wet }); for (const s of [-1, 1]) k.ball([36, 57, 9 + s * 8], [8, 9, 6], C.pink, WET); for (const x of [-14, 0, 14]) k.coil([x, 28, 8], [x - 3, 18, 12], [x + 4, 8, 12], 2.6, 1.8, C.fly, WET); },
  mop(k) { k.coil([0, 30, 0], [1, 90, 0], [0, 148, 0], 4.4, 4.4, C.wal, {}).ball([0, 150, 0], 6, C.pink, { k: 2 }).box([0, 32, 0], [18, 6, 9], 4, C.teal, { k: 2 }); for (let i = 0; i < 11; i++) { const x = (i - 5) * 3.6, z = 6 * S(i * 2.3) + 3; k.coil([x, 32, z], [x * 1.6, 16, z + 3], [x * 2.5 + 3 * S(i), 4.5, z + 4 * K(i * 3)], 5, 4.4, i % 3 ? C.white : C.bone, { k: 1 }); } },
  roll(k) {     // stood on its end, a sheet hanging loose
    for (const [y, r] of [[12, 38], [66, 38]]) k.ball([0, y, 0], [r, 9, r], C.white, { k: 2 }); k.box([0, 39, 0], [33, 30, 33], 32, C.white, { k: 8 }).ball([0, 78, 0], [14, 20, 14], C.maw, { cut: 1, k: 2 }).ring([0, 75, 0], 15, 2.6, C.caramel, { k: 1, rot: turn(Math.PI / 2, 0, 0) }).ring([0, 75.5, 0], 25, 0.8, C.bone, { k: 0.5, rot: turn(Math.PI / 2, 0, 0) });
    k.coil([24, 70, 24], [44, 40, 34], [50, 5, 42], 4, 4, C.white, { k: 3 }).box([42, 38, 32], [13, 33, 2.4], 2, C.white, { k: 3, rot: turn(-0.1, 0.55, -0.16) }); for (const y of [26, 48]) k.coil([28, y, 40], [42, y + 1, 37], [58, y, 26], 0.9, 0.9, C.bone, { cut: 1, k: 1 });
  },
  plunger(k) { k.coil([0, 34, 0], [0.5, 88, 0], [0, 138, 0], 5.4, 5.4, C.caramel, {}).ball([0, 140, 0], [8, 7, 8], C.caramel, { k: 3 }).ball([0, 20, 0], [36, 26, 30], C.pink, WET).box([0, -16, 0], [60, 18, 60], 1, C.pink, { cut: 1, k: 2 }).ring([0, 5, 0], 34, 4.6, C.pink, { k: 2, mat: MAT.wet, rot: turn(Math.PI / 2, 0, 0) }).ball([0, 42, 0], [13, 8, 12], C.pink, wet(4)); },
};
