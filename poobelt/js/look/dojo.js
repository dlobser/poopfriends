// The room: a public toilet that has been turned into a training hall. Tiles, a row of stalls for a back wall, lanterns made of toilet rolls, straw mats on the floor.
// Baked once by the clay oven (clay.js) into one picture of the whole room; the camera (js/render) moves over it. The picture's y runs down; the line they stand on is at BASE.
import { getOven, C } from './clay.js';
import { EN, en, dreamy, toilet, pipe, frame } from './kit.js';
import { ROOM } from '../core/catalog.js';

export const PIC = { w: ROOM.w, h: 860, below: 190 };            // below: how much of it lies under the line they stand on
const BASE = PIC.h - PIC.below, BACK = BASE - 52;                 // BACK: where the floor meets the wall
const STRAW = [214, 190, 122], STRAW2 = [198, 172, 104], EDGE = [62, 88, 84], WOOD = [122, 72, 48], WOODD = [84, 46, 36], DOOR = [58, 152, 150], DOOR2 = [226, 98, 128];

const roll = (cord) => (k) => {      // a lantern: a toilet roll on a string, lit from inside
  k.rod([0, 34, 0], [0, 34 + cord, 0], 2.2, 2.2, C.ink).disc([0, 0, 0], 33, 35, 9, C.paper, { rot: [90, 0, 0] }).disc([0, -37, 0], 13, 8, 3, C.gold, { rot: [90, 0, 0], mat: 4 }).disc([0, 36, 0], 14, 4, 3, C.caramel, { rot: [90, 0, 0] });
  k.box([20, -48, 26], [13, 20, 2.4], 2, C.paper, { rot: [8, 20, 4], k: 4 }); for (let i = -4; i <= 4; i++) k.ball([i * 6.5, -14, 32], [1.6, 1.6, 3], C.oat, { cut: 1, k: 0.8 });
};
const door = (col, w, h) => (k) => {
  k.box([0, h / 2, 0], [w / 2, h / 2, 9], 9, col, { k: 1 }).box([0, h * 0.72, 12], [w / 2 - 17, h * 0.17, 8], 7, col, { cut: 1, k: 3 }).box([0, h * 0.28, 12], [w / 2 - 17, h * 0.17, 8], 7, col, { cut: 1, k: 3 });
  k.ball([w / 2 - 14, h * 0.5, 14], [7, 7, 7], C.gold, EN).ring([-w / 2 + 30, h * 0.51, 10], 7, 2.6, C.gold, EN);
};
const post = (h) => (k) => { k.box([0, h / 2, 0], [12, h / 2, 20], 7, WOOD, { k: 1 }).box([0, 9, 0], [16, 10, 24], 5, WOODD, { k: 1 }).ball([0, h + 7, 4], [13, 11, 13], C.gold, EN); };
const beltRow = (cols) => (k) => {      // the belts, hung on pegs: from clean to brown
  k.box([0, 0, 0], [cols.length * 23 + 12, 9, 8], 5, WOOD, { k: 1 });
  cols.forEach((c, i) => { const x = (i - (cols.length - 1) / 2) * 44; k.rod([x, 0, 6], [x, 2, 22], 4, 4, C.gold, EN); for (const s of [-1, 1]) k.coil([x, 4, 20], [x + s * 15, -8, 20], [x + s * 12, -66 - (i * 7 % 13) + s * 7, 17], 6, 6.5, c, { k: 1.5 }); k.ball([x, 1, 24], [9, 7, 6], c, { k: 2 }); });
};
const gong = (k) => {      // a toilet seat for a gong
  for (const s of [-1, 1]) k.coil([s * 62, 0, 0], [s * 66, 80, 0], [s * 58, 164, 0], 8, 7, WOOD, { k: 2 }).box([s * 62, 5, 0], [20, 7, 22], 5, WOODD, { k: 1 }); k.rod([-74, 160, 0], [74, 160, 0], 8, 8, WOOD, { k: 2 });
  for (const s of [-1, 1]) k.rod([s * 22, 158, 4], [s * 20, 128, 4], 2, 2, C.ink); k.ring([0, 84, 6], 40, 13, C.gold, en({ k: 2 })).ball([0, 84, 2], [34, 34, 4], [214, 150, 40], EN).ball([0, 84, 6], [11, 11, 5], C.gold, en({ k: 3 }));
};
const scroll = (h) => (k) => {      // a scroll with one brush stroke that means what it looks like
  k.rod([-46, 0, 6], [46, 0, 6], 6, 6, WOODD).rod([-46, -h, 8], [46, -h, 8], 7, 7, WOODD).box([0, -h / 2, 2], [36, h / 2, 3], 2, C.paper, { k: 1 }); const y = -h * 0.60, B = C.cocoa;
  k.coil([-23, y - 16, 7], [0, y - 27, 7], [23, y - 15, 7], 8, 8, B, { k: 3 }).coil([-17, y, 7], [0, y - 9, 7], [18, y + 2, 7], 7.5, 7, B, { k: 3 }).coil([-10, y + 15, 7], [2, y + 9, 7], [11, y + 17, 7], 7, 5, B, { k: 3 }).coil([1, y + 24, 7], [4, y + 32, 7], [-5, y + 41, 7], 5, 1.5, B, { k: 3 });
};
/** Straw mats, seen from standing height: rows that get deeper towards us, cloth edges that run to one far point. y down in the picture. */
function mats(rows, out) {
  const far = [PIC.w / 2, BACK - 360], slope = (x, y) => far[0] + (x - far[0]) * (y - far[1]) / (BASE - far[1]);
  rows.forEach(([y0, y1, off], n) => {
    for (let x = -900 + off; x < PIC.w + 900; x += 236) { const X = [slope(x, y0), slope(x + 236, y0), slope(x, y1), slope(x + 236, y1)]; if (Math.max(X[1], X[3]) < -10 || Math.min(X[0], X[2]) > PIC.w + 10) continue;
      const cx = (X[0] + X[1] + X[2] + X[3]) / 4, cy = (y0 + y1) / 2, h = y1 - y0; out.push({ at: [cx, cy, 6], cell: 44, lump: 0.6, seed: x * 0.013 + n, build(k) {
        const col = (Math.round((x + 900) / 236) + n) & 1 ? STRAW : STRAW2; k.box([0, 0, 0], [Math.max(X[1] - X[0], X[3] - X[2]) / 2 + 9, h / 2, 6], 3, col, { k: 1 });
        for (let q = 1, m = Math.max(3, Math.round(h / 11)); q < m; q++) { const u = q / m, y = h / 2 - u * h; k.rod([X[0] + (X[2] - X[0]) * u - cx + 12, y, 6.8], [X[1] + (X[3] - X[1]) * u - cx - 12, y, 6.8], 0.9, 0.9, col, { cut: 1, k: 1.8 }); }
        for (const [a, b] of [[0, 2], [1, 3]]) k.rod([X[a] - cx, h / 2 + 2, 6], [X[b] - cx, -h / 2 - 2, 6], 4.6, 6.4, EDGE, { k: 0.6 }); } }); }
    out.push({ at: [PIC.w / 2, y1, 8], cell: 44, lump: 0.5, build: (k) => k.box([0, 0, 0], [PIC.w / 2 + 20, 2.6 + n, 5], 2, EDGE, { k: 0.6 }) });
  });
}

/** -> a canvas of the whole room, or null if this device cannot bake (then the caller paints a plain one). */
export async function bakeRoom(px, ss) {
  const oven = getOven(); await oven.ready; if (!oven.warm) return null;
  const O = [], lamps = [], stall = BACK, H = 262, Wd = 124;
  const lamp = (x, y) => { O.push({ build: roll(y + 10), at: [x, y, 74], rot: [-14, 0, 3 - (x % 7)], lump: 0.6, cell: 30 }); lamps.push({ at: [x, y + 16, 104], color: [5.6, 3.9, 2.1], reach: 190 }); };
  // the row of stalls: posts, doors, one of them open with its throne
  O.push({ build: (k) => k.box([0, 0, 0], [520, 13, 24], 8, WOOD, { k: 1 }).box([0, 17, 0], [532, 6, 30], 5, C.gold, EN), at: [620, stall - H - 4, 26], cell: 40 });
  for (let i = 0; i < 8; i++) { const x = 620 + (i - 3.5) * (Wd + 20); O.push({ build: post(H - 14), at: [x, stall, 24], cell: 34 }); if (i === 7) break; const m = x + (Wd + 20) / 2; if (i === 3) { O.push({ build: toilet(C.pink), at: [m, stall - 6, 4], s: 0.50, lump: 0.8 }); continue; } O.push({ build: door(i & 1 ? DOOR2 : DOOR, Wd - 8, H - 62), at: [m, stall - 26, 14], cell: 36, lump: 0.8 }); }
  O.push({ build: scroll(150), at: [46, 330, 4], rot: [0, 0, 1.5] }, { build: scroll(150), at: [1194, 330, 4], rot: [0, 0, -2] });
  O.push({ build: beltRow([C.white, C.gold, C.orange, C.leaf, C.teal, C.plum, C.choc]), at: [620, 232, 6], cell: 30 });
  O.push({ build: gong, at: [1178, BACK + 6, 42], s: 0.96, cell: 30 });
  O.push({ build: (k) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { const x = (j - (2 - i) / 2) * 58, y = 26 + i * 48; k.disc([x, y, 0], 27, 23, 7, C.paper).disc([x, y, 20], 10, 8, 3, C.caramel).disc([x, y, 26], 7, 8, 2, C.cocoa, { cut: 1, k: 1 }); } }, at: [72, BACK + 6, 36], cell: 30, lump: 0.7 });
  O.push({ build: pipe([[-20, 118], [1260, 118]], 11, C.teal, C.white, PIC.h), at: [0, PIC.h, 8] });
  O.push({ build: (k) => k.box([0, 0, 0], [660, 10, 16], 6, WOODD, { k: 1 }), at: [620, BACK - 4, 14], cell: 40 });
  for (const x of [190, 476, 764, 1050]) lamp(x, 172);
  mats([[BACK + 4, BACK + 36, 0], [BACK + 36, BACK + 92, 118], [BACK + 92, BACK + 178, 0], [BACK + 178, PIC.h + 8, 118]], O);
  const scene = { w: PIC.w, h: PIC.h, px, ss, objs: O, lamps, ao: 16, key: [0.98, 0.86, 0.74], sky: [0.44, 0.47, 0.54], ground: [0.40, 0.33, 0.30],
    wall: { holes: [], colors: [[222, 216, 196], [208, 204, 186], [230, 206, 190], [186, 184, 168], [60, 120, 120], [52, 104, 108], [78, 138, 134], [40, 86, 92]], zones: [{ y0: -10, y1: BACK - 250, tw: 62, th: 60, gap: 4, r: 8, col: 0 }, { y0: BACK - 250, y1: PIC.h + 10, tw: 48, th: 50, gap: 4, r: 7, z: 1, col: 4 }] } };
  return oven.take(() => oven.bake(scene));
}
/** without the oven: flat colours, so that the game can still be played */
export function plainRoom() { return dreamy(PIC.w, PIC.h, [[150, 176, 170], [96, 130, 128], [150, 130, 90]], [[620, BASE + 80, 900, 120, STRAW, 0.2]], null, 1); }
