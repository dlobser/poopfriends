// The Runs: everything that lies, stands or flies on the track, and the finish. Units of the sheet, y up, z toward us.
// Things on the track stand on 0, the middle of their bottom edge (see catalog.SPRITES); the rest have their middle there. The splashes, puffs, sparks and
// the toilet roll are Backed Up's (from Poo Golf); the chili and the donut are Backed Up's bites; the others are new.
// What hurts and what is good must tell apart in a quarter of a second: a block is tall and striped, a low thing is red and flat, a wall has warning
// stripes right across, a snack has a gold rim and a happy face, a poo scowls.
import { C, EN, en } from './clay.js';
import { THING2, REACH2 } from './things2.js';      // round 2's
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2;
export const TILT = 35;                                    // how far we look down on the floor, degrees: a lane 110 deep is 63 high on the sheet
const EYE = [26, 17, 25], MOUTH = [58, 16, 30], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---- faces */
/** x, y between the eyes; z(x, y): the skin there; u: an eye's radius; e: how far each is from the middle */
function face(k, x, y, z, u, e, o = {}) {
  const at = (a, b, m = 0) => [x + a, y + b, z(x + a, y + b) + m];
  for (const s of [-1, 1]) {
    k.ball(at(s * e, 0, -u * 0.10), [u, u * 1.16, u * 0.62], EYE, EN).ball(at(s * e - u * 0.30, u * 0.42, u * 0.42), [u * 0.34, u * 0.36, u * 0.24], C.snow, EN);
    if (o.blush) k.ball(at(s * (e + u * 1.4), -u * 1.45, -1.2), [u * 0.72, u * 0.48, 2], o.blush, { k: 1 });
    if (o.brow) k.rod(at(s * (e + u * 1.2), u * 1.75, 1), at(s * (e - u * 0.75), u * 0.75, 2), u * 0.32, u * 0.36, o.brow, EN);
  }
  if (o.mouth === 0) return; const my = -u * (o.low || 1.5), w = u * (o.w || 0.8);
  if (o.mouth === 'grr') k.coil(at(-w, my - u * 0.3, 0.3), at(0, my + u * 0.55, 1), at(w, my - u * 0.3, 0.3), u * 0.26, u * 0.26, MOUTH, EN);
  else k.ball(at(0, my, -u * 0.1), [w * 0.95, u * 0.66, u * 0.34], MOUTH, EN).ball(at(0, my - u * 0.26, u * 0.12), [w * 0.55, u * 0.30, u * 0.2], [238, 96, 128], EN);
}
const dome = (rx, ry, rz, cx = 0, cy = 0) => (x, y) => rz * Math.sqrt(Math.max(0.05, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));

/* ---- what hurts */
const PINKR = [250, 116, 160];
const roll = (k, p, rot, R, h, paper) => { k.on(p, rot); k.disc([0, h, 0], R, h, 7, paper, { rot: [90, 0, 0] }).ring([0, h * 2 - 0.4, 0], R * 0.66, 0.9, paper, { cut: 1, k: 2, rot: [90, 0, 0] }).disc([0, h * 2, 0], R * 0.36, h, 1.4, C.cocoa, { cut: 1, k: 1.2, rot: [90, 0, 0] }).ring([0, h * 2 - 1.6, 0], R * 0.37, 2.2, C.caramel, { rot: [90, 0, 0] }); k.on(); };
const flap = (k, p, rot, c) => { k.on(p, rot); k.box([0, -20, 0], [15, 21, 2.4], 1.6, c, { k: 3 }); for (let j = -4; j < 5; j++) k.ball([j * 3.4, -30, 2.6], [1.1, 1.1, 1.6], C.oat, { cut: 1, k: 0.5 }); k.on(); };
function block(k) { roll(k, [0, 9, 0], [17, 0, 1], 42, 28.5, C.paper); roll(k, [-3, 67, 1], [17, 0, -2], 41, 28, PINKR); roll(k, [3, 124, 2], [17, 0, 3], 40, 27, C.paper); flap(k, [18, 156, 46], [3, 10, -3], C.paper); flap(k, [-14, 50, 47], [2, -8, 4], C.paper); }
function blockHit(k) { roll(k, [-22, 8, 0], [20, 0, 10], 42, 28.5, C.paper); roll(k, [26, 60, 6], [16, 0, -28], 41, 28, PINKR); roll(k, [66, 122, 10], [30, 0, -64], 40, 27, C.paper);
  k.coil([60, 128, 34], [6, 210, 20], [-34, 140, 10], 5, 4, C.paper, { k: 2 }).coil([-34, 140, 10], [-60, 104, 6], [-74, 150, 0], 4, 3, C.paper, { k: 2 }); }

const RUB = [226, 52, 40], WOOD = [226, 176, 108];
function plunger(k) { k.rod([-55, 9, 6], [14, 27, 0], 7.6, 7, WOOD, { mat: 8, k: 1 }).ball([-55, 9, 6], [9, 9, 9], WOOD, { mat: 8, k: 2 });
  k.on([14, 28, 0], [0, 28, 6]); k.ball([4, 0, 0], [19, 21, 21], RUB, EN).disc([20, 0, 0], 25, 9, 6, RUB, en({ rot: [0, 90, 0], k: 7 })).ring([30, 0, 0], 24.6, 5, [196, 34, 34], en({ rot: [0, 90, 0], k: 2 })).ball([35, 0, 0], [12, 19, 19], [96, 14, 26], { cut: 1, k: 2, mat: 3 }).ring([-10, 0, 0], 9.6, 4, [196, 34, 34], en({ rot: [0, 90, 0], k: 1.5 })); k.on(); }
function plungerHit(k) { k.rod([-46, 84, 0], [-3, 34, 2], 7.6, 7, WOOD, { mat: 8, k: 1 }).ball([-46, 84, 0], [9, 9, 9], WOOD, { mat: 8, k: 2 });
  k.on([0, 26, 0], [-14, 0, 26]); k.ball([0, 0, 0], [24, 15, 22], RUB, EN).disc([0, -14, 0], 33, 6, 5, RUB, en({ rot: [90, 0, 0], k: 7 })).ring([0, -18, 0], 33, 5, [196, 34, 34], en({ rot: [90, 0, 0], k: 2 })).ring([0, 14, 0], 10, 4, [196, 34, 34], en({ rot: [90, 0, 0], k: 1.5 })); k.on(); for (const s of [-1, 1]) k.coil([s * 44, 10, 10], [s * 56, 18, 10], [s * 58, 34, 10], 3, 1.4, C.snow, EN); }

/* a pipe that runs away from us, one lane's length of it (and a bit, so that the pieces of three lanes join up) */
const WARN = [252, 192, 44], DARK = [84, 34, 84];
const pipeWall = (hit) => (k) => { k.on([0, hit ? 5 : 0, 0], [TILT, -12, hit ? -9 : 0]); const R = 30, Z = 98; k.rod([0, R, -Z], [0, R, Z - R], R, R, WARN, EN);
  for (let i = 0; i < 5; i++) k.disc([0, R, -Z + 14 + i * 38], R + 1.2, 9.5, 2.5, DARK, EN);
  k.disc([0, R, Z - 8], R + 6, 8, 4, WARN, EN).disc([0, R, Z + 2], R - 7, 7, 2, C.void, { cut: 1, k: 1.5 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; k.ball([K(a) * (R - 0.4), R + S(a) * (R - 0.4), Z + 0.6], [3.4, 3.4, 2.4], DARK, EN); }
  if (hit) { k.ball([-24, R + 24, 34], [22, 17, 24], WARN, { cut: 1, k: 5, mat: 3 }); for (const [x, y, r] of [[-30, 66, 6], [-44, 78, 4.4], [-22, 86, 5], [-10, 74, 3.4]]) k.ball([x, y, 40], r, [150, 220, 230], EN); } k.on(); };

const PALE = [240, 226, 204];
const poo = (col, dk) => (k) => { const o = en({ k: 4 }); k.on([0, 1, 0], [14, 0, 0]); k.rope([[-34, 9, -2], [-30, 9, 14], [0, 9, 22], [33, 10, 12], [34, 12, -8], [0, 12, -14]], 10.4, col, o).ball([0, 9, 0], [33, 10, 18], col, o).rope([[-22, 25, 0], [-18, 25, 12], [2, 25, 15], [22, 26, 6], [18, 28, -8], [-2, 28, -8]], 8.6, col, o).ball([0, 24, 2], [21, 10, 13], col, o).coil([-10, 38, 3], [10, 38, 11], [7, 45, 2], 8.4, 6.4, col, o).coil([7, 45, 2], [2, 52, 0], [-6, 53, 2], 6, 1.6, col, o); k.on();
  face(k, 1, 25, () => 24, 5.2, 9.4, { brow: dk, mouth: 'grr', low: 1.75, w: 1.2 }); };
function pooHit(k) { const o = en({ k: 5 }); k.on([0, 0, 0], [TILT, 0, 0]); k.ball([0, 2, 0], [40, 4.6, 34], PALE, o); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, l = 36 + 11 * Math.abs(S(i * 2.7)); k.ball([K(a) * l, 2, S(a) * l * 0.8], [11, 4, 9], PALE, o); }
  for (const [z, l, r] of [[-14, 84, 4.4], [2, 104, 6], [17, 78, 4.6]]) k.coil([10, 2.5, z], [50, 2.5, z + 3], [l, 2, z + 1], r + 1.4, r * 0.5, PALE, o); for (const z of [-8, 9]) k.coil([-24, 7, z], [10, 6, z + 1], [56, 5, z], 3.4, 2, PALE, { cut: 1, k: 3, mat: 3 }); k.on(); }

/* ---- what is good: each on a disc of cream with a gold rim, like a token */
const token = (k) => k.disc([0, 0, -15], 29, 3.4, 3, [255, 246, 222], EN).ring([0, 0, -13.4], 28.4, 3.4, C.gold, en({ k: 0.8 }));
const SNACK = {
  beans(k) { const T = [30, 146, 150]; k.on([0, -3, 0], [15, 0, 0]); k.disc([0, -4, 0], 18.6, 16, 3, T, en({ rot: [90, 0, 0] })); for (const y of [-19, 11.4]) k.ring([0, y, 0], 18.4, 2.2, C.white, en({ rot: [90, 0, 0], k: 0.8 }));
    for (const [x, y, z, a] of [[-10, 15, 6, 30], [1, 16, 11, -20], [11, 15, 5, 50], [-5, 21, -1, 10], [7, 21, -2, -40], [0, 17, -10, 0], [15, 12, 12, 70]]) k.ball([x, y, z], [7.4, 5, 5.4], [226, 96, 40], en({ rot: [0, 0, a], k: 0.8 })); k.on(); face(k, 0, -4, dome(19.6, 60, 19.4), 4.6, 7.4, { blush: [240, 130, 130], low: 1.6 }); },
  chili(k) { const c = [232, 44, 38]; k.on([-1, -2, 0], null, 0.82); k.coil([7, 9, 0], [16, -25, 0], [-13, -17, 0], 17, 9.4, c, EN).coil([-13, -17, 0], [-26, -13, 0], [-25, 3, 0], 9.4, 2.6, c, en({ k: 3 })).ball([7, 9, 0], [18.4, 15, 16.4], c, en({ k: 5 })).ball([6, 22, 0], [14.4, 4.6, 13], C.leaf, en({ k: 1.4 })).coil([6, 23, 0], [5, 31, 0], [-5, 32, 0], 3.8, 3, [92, 164, 74], en({ k: 2 })); for (const [x, y, z] of [[-6, 19, 7], [4, 18, 12], [15, 19, 9]]) k.ball([x, y, z], [4, 4.6, 3.4], C.leaf, en({ k: 2 }));
    face(k, 5, 7, dome(20, 19, 17, 7, 6), 5.2, 7.8, { low: 1.7 }); k.on(); },
  donut(k) { const c = C.gum, R = 13.6, r = 9.4; k.ring([0, 0, -3], R, r, [232, 172, 104], EN).ring([0, 0, 1.6], R, r - 0.8, c, en({ k: 0.8 })); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.3, q = R + 6 + 1.4 * S(i * 2.7); k.ball([K(a) * q, S(a) * q, 1.6], [4, 4, 4.6], c, en({ k: 3 })); }
    const cs = [C.snow, C.gold, C.mint, C.plum]; [[-18, -5, 20], [-10, -15, -40], [1, -18, 10], [10, -14, 60], [17, -7, -20], [0, 18, -10]].forEach(([x, y, a], i) => { const q = Math.hypot(x, y) - R, z = 1.6 + Math.sqrt(Math.max(4, (r - 0.8) ** 2 - q * q)) - 0.8; k.rod([x - 2.4 * K(a * D), y - 2.4 * S(a * D), z], [x + 2.4 * K(a * D), y + 2.4 * S(a * D), z], 1.3, 1.3, cs[i % 4], EN); });
    face(k, 0, 8, (x, y) => 1.6 + Math.sqrt(Math.max(9, (r - 0.8) ** 2 - (Math.hypot(x, y) - R) ** 2)), 4.6, 9.6, { mouth: 0 }); },
};

/* ---- the finish */
function arch(k) {
  const P = 108, H = 372; for (const s of [-1, 1]) { k.disc([s * P, 12, 0], 26, 12, 6, C.teal, en({ rot: [90, 0, 0] })).rod([s * P, 18, 0], [s * P, H, 0], 15, 15, C.white, EN); for (let i = 0; i < 7; i++) k.disc([s * P, 52 + i * 50, 0], 16.4, 12, 3, C.pink, en({ rot: [90, 0, 0] })); k.ball([s * P, H + 8, 0], 22, C.gold, EN); }
  k.box([0, H + 26, 0], [106, 42, 7], 6, C.white, EN); for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) & 1) k.box([(c - 3.5) * 25.4, H + (r + 0.0) * 26 + 1, 5], [12.6, 12.8, 3.4], 1.4, C.ink, EN);
  k.coil([-104, H + 70, 0], [0, H + 118, 0], [104, H + 70, 0], 11, 11, C.teal, EN); k.on([0, H + 114, 12], [8, 0, 0]); k.ring([0, 0, 0], 23, 8.4, C.gold, en({ sq: 1 })).ball([0, 24, -2], [13, 8, 6], C.gold, en({ k: 4 })); k.on(); }
/* the only free one. Its doorway: x -70..70, 0..300 up; the seat is 54 up */
function stall(k) {
  const T = [38, 132, 138], In = [226, 206, 176]; k.box([0, 200, -46], [132, 200, 6], 3, In, EN); for (let i = 0; i < 4; i++) k.rod([-140, 60 + i * 62, -39], [140, 60 + i * 62, -39], 1.6, 1.6, [186, 162, 132], { cut: 1, k: 1 }); for (let i = -2; i < 3; i++) k.rod([i * 46, 0, -39], [i * 46, 400, -39], 1.6, 1.6, [186, 162, 132], { cut: 1, k: 1 });
  k.on([0, 0, -20], [16, 0, 0]); k.box([0, 0, 0], [140, 7, 34], 3, [150, 98, 112], EN); k.on();
  // the toilet
  k.coil([0, 2, 0], [0, 18, 2], [0, 38, 4], 21, 33, C.white, EN).disc([0, 4, 0], 25, 5, 3, C.white, en({ rot: [90, 0, 0], k: 4 })); k.on([0, 53, 6], [30, 0, 0]);
  k.disc([0, 30, 0], 60, 30, 2, C.white, { cut: 1, k: 2, rot: [90, 0, 0] }).ball([0, -3, 0], [22, 15, 22], [66, 120, 142], { cut: 1, k: 2, mat: 3 }).ring([0, 0, 0], 28, 7, C.pink, en({ rot: [90, 0, 0] })); k.on(); k.box([0, 104, -28], [37, 25, 14], 9, C.white, EN).box([0, 131, -27], [40, 5, 17], 4, C.white, EN).ball([24, 116, -13], [6, 4, 4], C.gold, EN);
  // the front of the cubicle
  for (const s of [-1, 1]) k.box([s * 108, 200, 0], [38, 200, 13], 7, T, EN).box([s * 108, 166, 12], [24, 136, 3], 6, mix(T, C.snow, 0.16), en({ k: 1 })).ball([s * 108, 8, 4], [30, 9, 14], C.gold, EN); k.box([0, 350, 0], [146, 50, 13], 7, T, EN).box([0, 352, 12], [120, 32, 3], 8, [255, 244, 220], en({ k: 1 })); k.box([0, 406, 2], [150, 11, 20], 7, C.gold, EN);
  // the picture over the door: a throne
  k.on([0, 350, 17], null, 0.62); k.box([-17, 16, 0], [8, 17, 3], 4, C.pink, EN).coil([-20, -4, 0], [4, 2, 0], [24, -3, 0], 6, 6, C.pink, EN).coil([-14, -8, 0], [2, -30, 0], [18, -8, 0], 7, 7, C.pink, en({ k: 3 })).box([2, -30, 0], [15, 5, 3], 3, C.pink, en({ k: 3 })); k.on(); for (const s of [-1, 1]) k.ball([s * 82, 350, 15], [11, 11, 4], C.gold, EN); }
/* hinge at 0; it reaches to x 140, 150 up and down */
function door(k) { const c = [240, 34, 122], l = mix(c, C.snow, 0.22); k.box([70, 0, 0], [69, 149, 8], 7, c, EN); for (const y of [-74, 62]) k.box([70, y, 8], [47, y < 0 ? 54 : 58, 3.4], 9, l, en({ k: 1 })); k.disc([70, 88, 12], 21, 8, 2, C.void, { cut: 1, k: 1.5, mat: 3 }).ball([79, 92, 9], [17, 17, 6], l, EN); for (const y of [-104, 104]) k.rod([3, y - 13, 7], [3, y + 13, 7], 4.4, 4.4, C.gold, EN); k.ball([122, -6, 16], [9, 9, 9], C.gold, EN).ring([122, -6, 9], 9, 3, C.gold, EN); }
/* clay letters, strokes in a box 1 wide and 1.6 high */
const LET = { O: ['r'], C: ['c'], U: ['u'], P: [[0, 0, 0, 1.6], [0, 1.6, 0.8, 1.6], [0.8, 1.6, 0.8, 0.8], [0.8, 0.8, 0, 0.8]], I: [[0.4, 0, 0.4, 1.6]], E: [[0, 0, 0, 1.6], [0, 1.6, 0.8, 1.6], [0, 0.8, 0.6, 0.8], [0, 0, 0.8, 0]], D: [[0, 0, 0, 1.6], [0, 1.6, 0.5, 1.6], [0.5, 1.6, 0.85, 1.1], [0.85, 1.1, 0.85, 0.5], [0.85, 0.5, 0.5, 0], [0.5, 0, 0, 0]] };
LET.O = [[0, 0.3, 0, 1.3], [0, 1.3, 0.4, 1.6], [0.4, 1.6, 0.8, 1.3], [0.8, 1.3, 0.8, 0.3], [0.8, 0.3, 0.4, 0], [0.4, 0, 0, 0.3]]; LET.C = [[0.8, 1.35, 0.4, 1.6], [0.4, 1.6, 0, 1.25], [0, 1.25, 0, 0.35], [0, 0.35, 0.4, 0], [0.4, 0, 0.8, 0.25]]; LET.U = [[0, 1.6, 0, 0.35], [0, 0.35, 0.4, 0], [0.4, 0, 0.8, 0.35], [0.8, 0.35, 0.8, 1.6]];
function sign(k) { k.plate([0, 0, -2], [44, 19, 5], 9, 4, [214, 30, 36], EN); const t = 'OCCUPIED', s = 7.4, w = 9.6; [...t].forEach((c, i) => { const x = (i - 3.5) * w - (c === 'I' ? 3 : 3), y = -s * 0.8; for (const [a, b, e, f] of LET[c]) k.rod([x + a * s, y + b * s, 4], [x + e * s, y + f * s, 4], 1.25, 1.25, C.snow, EN); }); }

/* ---- the slab between the floors, and the small things */
function divider(k) {
  const W = 850; k.box([0, 20, 0], [W + 20, 8.4, 20], 5, [244, 232, 206], EN).box([0, -21, 0], [W + 20, 7, 19], 5, [106, 66, 100], EN); k.box([0, 0, -6], [W + 20, 18, 14], 3, [122, 74, 60], {});
  for (let i = 0; i < 22; i++) { const x = -W + (i + 0.5) * 2 * W / 22; k.coil([x - 44, -4 + 5 * S(i * 1.7), 7], [x, 5 + 5 * S(i * 2.3), 8], [x + 44, -4 + 5 * S((i + 1) * 1.7), 7], 5, 5, i % 2 ? [150, 96, 76] : [142, 88, 72], { k: 3 }); }
  for (let i = 0; i < 26; i++) { const x = -W + (i + 0.5) * 2 * W / 26 + 18 * S(i * 5.1), y = 8 * S(i * 3.3); k.ball([x, y, 8], [6 + 3 * Math.abs(S(i)), 5, 5], [[206, 178, 142], [92, 56, 52], [178, 128, 104]][i % 3], { k: 0.6 }); }
  [[-690, C.teal, 21], [-430, C.gold, 15], [-250, C.teal, 18], [250, C.pink, 17], [470, C.teal, 21], [720, C.gold, 16]].forEach(([x, c, r]) => { k.disc([x, 0, 10], r, 12, 4, c, EN).disc([x, 0, 24], r - 6.5, 9, 1.5, C.void, { cut: 1, k: 1, mat: 3 }).ring([x, 0, 21], r - 1.6, 2.8, mix(c, C.snow, 0.3), en({ k: 0.6 })); }); }
const tag = (k) => { k.plate([0, 0, 0], [73, 28, 8], 20, 6, C.gold, EN).plate([0, 0, 6], [66, 22, 4], 16, 2.4, [255, 246, 224], EN); for (const s of [-1, 1]) k.ball([s * 59, 0, 10], [3.6, 3.6, 2.6], C.plum, EN); };

/* white things, to be tinted */
const N = C.snow, wet = { mat: 3, k: 5 };
const SPLAT = [
  [[0, 0, 20], [-15, 6, 13], [14, -7, 14], [4, 15, 12], [-9, -15, 11]], [[0, 0, 17], [18, 5, 12], [-17, -4, 13], [32, 9, 6], [-31, -9, 7], [0, 12, 11]], [[0, 8, 18], [-13, 0, 12], [12, 2, 13], [2, -9, 11]], [[0, 0, 15], [12, 11, 10], [-12, 10, 10], [11, -12, 10], [-11, -12, 11]]];
const splat = (n) => (k) => { for (const [x, y, r] of SPLAT[n]) k.ball([x, y, 0], [r, r * 0.92, 7], N, wet); const m = 9 + n; for (let i = 0; i < m; i++) { const a = i / m * TAU + n, l = 26 + 13 * Math.abs(S(i * 2.7 + n * 1.9)), q = 2.4 + 2 * Math.abs(S(i * 4.1 + n)); k.coil([K(a) * 12, S(a) * 12, 0], [K(a) * l * 0.6, S(a) * l * 0.6, 0], [K(a) * l, S(a) * l, 0], 4.4, q * 0.7, N, wet).ball([K(a) * l, S(a) * l, 0], [q * 1.2, q * 1.2, 3.4], N, wet); if (i % 3 === 0) k.ball([K(a + 0.2) * (l + 9), S(a + 0.2) * (l + 9), 0], [q * 0.8, q * 0.8, 2.4], N, EN); }
  if (n === 2) for (const [x, l, r] of [[-12, 34, 4], [2, 44, 5], [13, 30, 3.6]]) k.coil([x, 0, 2], [x + 1, -l * 0.6, 2], [x, -l, 2], r, r * 0.9, N, wet).ball([x, -l, 2], [r * 1.35, r * 1.5, 5], N, wet); };
const PUFF = [[[0, 0, 0, 17], [-15, -3, 0, 12], [14, -5, 0, 13], [6, 12, 0, 13], [-8, 11, 0, 11], [2, -12, 2, 12]], [[-9, 4, 0, 14], [11, 3, 0, 15], [0, -10, 0, 13], [1, 14, 0, 11], [-19, -6, 0, 9], [21, -9, 0, 8]], [[-14, 8, 0, 9], [12, 11, 0, 10], [16, -9, 0, 8], [-12, -11, 0, 10], [1, 0, 0, 11], [-24, -1, 0, 5]]];
const puff = (n) => (k) => { for (const [x, y, z, r] of PUFF[n]) k.ball([x, y, z], [r, r, r * 0.8], N, { k: n === 2 ? 2 : 4 }); };
/** the game's star: a toilet roll with a little pride */
export const star = (k) => { const P = C.paper, CORE = C.caramel; k.on([0, 1, 0], [30, 0, -8]); k.disc([0, 0, 0], 25, 17, 5, P, { rot: [90, 0, 0] }).disc([0, 19, 0], 8.6, 12, 1.4, CORE, { cut: 1, k: 1.4, rot: [90, 0, 0] }).ring([0, 16.4, 0], 9, 1.9, CORE, { rot: [90, 0, 0] }).ring([0, 17.4, 0], 16.4, 0.8, P, { cut: 1, k: 2, rot: [90, 0, 0] }); k.on([0, 0, 0], [0, 0, -8]); k.box([15, -16, 20], [9.6, 14, 1.8], 1.4, P, { rot: [6, 16, 0], k: 2 }); for (let j = -4; j < 5; j++) k.ball([15 + j * 2.1, -14, 22.4 - j * 0.6], [0.7, 0.8, 1.4], C.oat, { cut: 1, k: 0.4 }); k.on(); };
const spark = (k) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + TAU / 4; k.coil([0, 0, 0], [K(a) * 8, S(a) * 8, 1], [K(a) * 17, S(a) * 17, 0], 7.4, 2, C.snow, en({ k: 3 })); } k.ball([0, 0, 2], [8, 8, 6], C.snow, en({ k: 3 })); };

/* the doormat: clay rolls side by side, each a little further left than the one behind it, as the floor slants */
const mat = (k) => { for (let i = -3; i <= 3; i++) k.rod([-94 - i * 4.2, -i * 8, 0], [94 - i * 4.2, -i * 8, 0], 5.4, 5.4, i % 3 === 0 ? C.white : C.pink, { k: 1 }); };
const THING = {
  ...THING2,
  'thing.block': block, 'thing.block.hit': blockHit, 'thing.low': plunger, 'thing.low.hit': plungerHit, 'thing.wall': pipeWall(false), 'thing.wall.hit': pipeWall(true), 'thing.poo': poo(PALE, [120, 84, 66]), 'thing.poo.hit': pooHit, 'icon.poo': poo([134, 82, 46], [60, 32, 20]),
  'snack.beans': (k) => { token(k); SNACK.beans(k); }, 'snack.chili': (k) => { token(k); SNACK.chili(k); }, 'snack.donut': (k) => { token(k); SNACK.donut(k); },
  'finish.arch': arch, 'finish.stall': stall, 'finish.door': door, 'finish.sign': sign, 'finish.mat': mat, divider, 'gap.tag': tag, star,
  beat: (k) => k.ball([0, 0, 0], [13, 13, 6], N, EN), 'beat.bar': (k) => k.box([0, 0, 0], [55, 7, 4], 3.6, N, EN),
  'spark.0': spark, 'spark.1': (k) => k.ring([0, 0, 0], 13.6, 3.4, C.snow, EN),
  'drop.0': (k) => k.ball([0, -2.6, 0], [6.4, 6.2, 5.6], N, EN).coil([0, -1, 0], [0, 4, 0], [0.6, 9.6, 0], 5.4, 0.8, N, en({ k: 2 })), 'drop.1': (k) => k.ball([0, 0, 0], [5.6, 5.2, 5], N, EN).ball([4, 3, 0], [2.6, 2.6, 2.4], N, en({ k: 2 })),
  note: (k) => { k.ball([-8, -14, 0], [9.4, 7.4, 6], N, en({ rot: [0, 0, 22] })).rod([0, -12, 0], [2, 18, 0], 2.6, 2.6, N, en({ k: 1 })).coil([2, 18, 0], [10, 14, 0], [15, 2, 0], 4, 1.6, N, en({ k: 2 })); },
  sweat: (k) => { for (const [a, l, r] of [[-38, 15, 4.6], [0, 18, 5.4], [38, 15, 4.6]]) { const x = S(a * D), y = K(a * D); k.ball([x * l * 0.75, y * l * 0.75 - 6, 0], [r, r, r], [186, 232, 246], EN).coil([x * l * 0.75, y * l * 0.75 - 6, 0], [x * l * 0.4, y * l * 0.4 - 6, 0], [x * 2, y * 2 - 8, 0], r * 0.8, 0.6, [186, 232, 246], en({ k: 1 })); } },
  stink: (k) => { for (const [x, h] of [[-14, 15], [0, 21], [14, 15]]) k.coil([x, -h, 0], [x + 9, -h * 0.4, 0], [x, 0, 0], 2.6, 3.2, N, en({ k: 1 })).coil([x, 0, 0], [x - 9, h * 0.4, 0], [x + 1, h, 0], 3.2, 1.4, N, en({ k: 1 })); },
};
export function thingOf(name) {
  if (Object.hasOwn(THING, name)) return THING[name]; const [a, b] = name.split('.');
  return a === 'splat' ? splat(+b % 4) : a === 'puff' ? puff(+b % 3) : null;
}
/** how far a sprite reaches from its anchor: [left, up, right, down], units. By the longest name that fits */
const REACH = {
  ...REACH2,
  'thing.block': [48, 196, 48, 6], 'thing.block.hit': [84, 214, 156, 10], 'thing.low': [66, 62, 62, 4], 'thing.low.hit': [66, 98, 66, 20], 'thing.wall': [58, 124, 66, 66], 'thing.wall.hit': [76, 140, 84, 72], 'thing.poo': [48, 58, 48, 10], 'thing.poo.hit': [56, 30, 112, 32],
  snack: [34, 34, 34, 34], 'finish.arch': [136, 530, 136, 4], 'finish.stall': [156, 422, 156, 16], 'finish.door': [6, 153, 144, 153], 'finish.sign': [47, 22, 47, 22], 'finish.mat': [114, 32, 114, 32], divider: [851, 30, 851, 30], 'gap.tag': [76, 31, 76, 31], shadow: [82, 22, 82, 22],
  beat: [15, 15, 15, 15], 'beat.bar': [58, 10, 58, 10], splat: [54, 54, 54, 54], drop: [10, 14, 10, 12], puff: [36, 32, 36, 32], spark: [21, 21, 21, 21], star: [32, 32, 32, 34], note: [20, 23, 20, 24], sweat: [20, 16, 20, 12], stink: [24, 25, 24, 25],
};
export const reach = (name) => { for (let n = name; n; n = n.slice(0, Math.max(0, n.lastIndexOf('.')))) if (REACH[n]) return REACH[n]; return [40, 40, 40, 40]; };
