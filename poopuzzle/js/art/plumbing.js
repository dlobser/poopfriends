// Backed Up: the wells and everything that hangs round them. Units of the sheet for a 64-unit cell, y up, z toward us.
import { C, EN, en } from './clay.js';
import { BOARD } from '../core/catalog.js';
const PIPE = [226, 216, 196], DARK = [58, 50, 72], DARK2 = [50, 43, 64], PLUM = C.plum, GLINT = [250, 244, 230];
const nut = (k, x, y, z, r, col = C.gold) => k.ball([x, y, z], [r, r, r * 0.6], col, en({ k: 0.6 })), away = (k, c, s) => k.box(c, s, 1, PIPE, { cut: 1, mat: 3 });

const PART = {
  /* the inside of the pipe: dark, a dimple for every cell */
  'well.back'(k) { const { cols, rows, cell } = BOARD, w = cols * cell, h = rows * cell; k.box([0, 0, -30], [w / 2 + 6, h / 2 + 6, 14], 2, DARK, EN);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) k.ball([(c + 0.5) * cell - w / 2, (r + 0.5) * cell - h / 2, -12], [27, 27, 5.6], (r + c) & 1 ? DARK : DARK2, { cut: 1, k: 5, mat: 3 }); },
  /* one side of it: a glazed tube standing up, with collars */
  'well.wall'(k) { k.rod([0, -420, 0], [0, 420, 0], 15.6, 15.6, PIPE, EN).rod([-5.4, -420, 12.6], [-5.4, 420, 12.6], 1.8, 1.8, GLINT, en({ k: 1 }));
    for (const y of [-270, 0, 270]) { k.disc([0, y, 0], 19.2, 14, 4, C.teal, en({ rot: [90, 0, 0], k: 1 })); for (const s of [-1, 1]) k.ring([0, y + s * 12, 0], 18, 1.6, C.tealD, en({ rot: [90, 0, 0], k: 0.6 })); nut(k, 0, y, 19, 4.4); } away(k, [0, 440, 0], [40, 40, 40]); away(k, [0, -440, 0], [40, 40, 40]); },
  /* the bend at the bottom: a fat roll of the same clay that both walls run down into; the origin is the middle of its top edge */
  'well.floor'(k) { k.rope([[-212, -4, 0], [-211, -34, 0], [-168, -36, 0], [0, -36, 0], [168, -36, 0], [211, -34, 0], [212, -4, 0]], 18, PIPE, en({ k: 5 })).box([0, -19, -4], [198, 18.4, 12], 6, DARK, en({ k: 3 })).rod([-160, -33, 16.4], [160, -33, 16.4], 1.8, 1.8, GLINT, en({ k: 1 }));
    k.rod([-40, -38, 0], [40, -38, 0], 22, 22, C.teal, en({ k: 1 })); for (const s of [-1, 1]) { k.disc([s * 42, -38, 0], 25, 5, 3, PLUM, en({ rot: [0, 90, 0], k: 1 })); nut(k, s * 42, -38, 25, 4); } away(k, [0, 30, 0], [260, 30, 60]); },
  'well.rim'(k) { k.rod([-206, 0, 0], [206, 0, 0], 16, 16, C.teal, EN).rod([-214, 6, 13.4], [214, 6, 13.4], 1.8, 1.8, C.mint, en({ k: 1 })); for (const s of [-1, 1]) { k.disc([s * 205, 0, 0], 20.4, 20, 6, PLUM, en({ rot: [0, 90, 0], k: 1 })); nut(k, s * 205, 0, 20, 5); } for (const x of [-120, -40, 40, 120]) nut(k, x, -1, 15.6, 4); },
  /* a glass middle in a clay body; what waits in it is drawn behind it */
  tank(k) { k.plate([0, 0, 0], [147, 42, 22], 30, 12, C.teal, EN).plate([0, 0, 0], [120, 25, 60], 22, 2, C.tealD, { cut: 1, k: 3, mat: 3 });
    for (const y of [-26.4, 26.4]) k.rod([-100, y, 21], [100, y, 21], 3, 3, C.gold, en({ k: 0.6 })); for (const s of [-1, 1]) { k.coil([s * 100, 26.4, 21], [s * 124, 26, 21], [s * 124, 0, 21], 3, 3, C.gold, en({ k: 0.6 })).coil([s * 124, 0, 21], [s * 124, -26, 21], [s * 100, -26.4, 21], 3, 3, C.gold, en({ k: 0.6 })); for (const t of [-1, 1]) nut(k, s * 133, t * 25, 21, 4); }
    k.plate([0, 0, 4], [121, 26, 6], 23, 5.6, [150, 214, 210], { mat: 6 }).rod([-92, 13, 12], [-20, 13, 12], 2.2, 2.2, C.snow, EN).rod([-8, 13, 12], [4, 13, 12], 2, 2, C.snow, EN); },
  /* the origin is the middle of its mouth */
  nozzle(k) { k.disc([0, 40, 0], 27, 9, 4, PLUM, en({ rot: [90, 0, 0] })).coil([0, 36, 0], [0, 22, 0], [0, 6, 0], 23, 17, C.teal, en({ k: 2 })); away(k, [0, -20, 0], [40, 21, 40]); away(k, [0, 70, 0], [40, 21, 40]);
    k.on([0, 4, 0], [-20, 0, 0]); k.ring([0, 0, 0], 17.6, 4.4, C.gold, en({ rot: [90, 0, 0], k: 1 })).disc([0, -8, 0], 13.6, 9, 1, C.void, { cut: 1, k: 1, rot: [90, 0, 0] }); k.on(); for (const x of [-16, 0, 16]) nut(k, x, 40, Math.sqrt(28 * 28 - x * x) - 1, 3.4); },
  /* porcelain. Pale enough to take a player's colour */
  frame(k) { const F = [246, 234, 212], r = 26; for (const [x, y, t, z, c] of [[137.5, 157.5, 13.6, 0, F], [125.9, 145.9, 4.2, 9, C.gold]]) { const q = en({ k: 1 });
      k.rod([r - x, y, z], [x - r, y, z], t, t, c, q).rod([r - x, -y, z], [x - r, -y, z], t, t, c, q).rod([-x, r - y, z], [-x, y - r, z], t, t, c, q).rod([x, r - y, z], [x, y - r, z], t, t, c, q); for (const a of [-1, 1]) for (const b of [-1, 1]) k.coil([a * (x - r), b * y, z], [a * x, b * y, z], [a * x, b * (y - r), z], t, t, c, q); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.ball([a * 132, b * 152, 6], [15, 15, 13], F, en({ k: 3 })).ball([a * 132, b * 152, 18], [6, 6, 4], C.gold, en({ k: 0.8 })); },
  'frame.back'(k) { const A = [214, 184, 142], B = [205, 172, 130]; k.box([0, 0, -30], [129, 149, 12], 2, A, {}); for (let i = -4; i <= 4; i++) k.rod([i * 30, -170, -31], [i * 30, 170, -31], 14, 14, i & 1 ? A : B, { k: 4 }); k.box([0, -136, -16], [129, 11, 8], 5, [150, 104, 84], EN); },
  nextbox(k) { k.plate([0, 0, -4], [54, 124, 14], 24, 8, C.teal, EN).plate([0, 0, 12], [45, 115, 12], 18, 4, DARK, { cut: 1, k: 3, mat: 3 }).rod([-40, 0, -2], [40, 0, -2], 4.4, 4.4, C.teal, en({ k: 3 })); for (const s of [-1, 1]) nut(k, s * 43, 0, 9, 4.4); for (const y of [118.6, -118.6]) k.rod([-26, y, 9.6], [26, y, 9.6], 1.6, 1.6, C.mint, en({ k: 0.8 })); },
};
export const partOf = (name) => (Object.hasOwn(PART, name) ? PART[name] : null);
