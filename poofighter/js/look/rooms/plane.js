import { C, EN, en, S, dreamy, glow, slab, ground, frame } from './kit.js';

const SHELL = [196, 200, 204], NAVY = [62, 82, 128], SEAT = [84, 104, 150];
const loo = (k) => { // small, steel, and louder than it looks
  k.box([0, 90, -6], [96, 92, 26], 22, [214, 214, 210], EN).coil([0, 84, 26], [0, 50, 26], [0, 14, 14], 60, 46, C.chrome, en({ k: 8 })).ball([0, 72, 30], [80, 34, 32], C.chrome, en({ k: 12 }));
  k.on([0, 112, 34], [-64, 0, 0]); k.ring([0, 0, 0], 68, 11, SEAT, en({ k: 2 })).ball([0, 0, 0], [58, 58, 5], C.iron, EN).ball([0, 4, 4], [16, 16, 3], C.ink, EN); k.on();
  k.ball([0, 178, 14], [66, 50, 9], SEAT, en({ k: 2 })).box([78, 158, 22], [14, 14, 6], 5, C.red, EN);
};
const basin = (k) => {
  k.box([0, 60, 10], [92, 60, 44], 16, [214, 214, 210], EN).box([0, 126, 14], [100, 9, 54], 7, C.chrome, EN).ball([0, 134, 26], [46, 10, 26], C.iron, { cut: 1, k: 3, mat: 3 }).coil([0, 130, -10], [0, 172, -8], [0, 150, 24], 6, 5, C.chrome, EN);
  k.box([0, 60, 56], [38, 34, 4], 6, [184, 188, 190], EN).ball([-72, 144, 20], [11, 15, 11], C.pink, EN).rod([-72, 156, 20], [-72, 168, 20], 4, 4, C.white, EN);
};
const trolley = (k) => {
  k.box([0, 130, 0], [84, 108, 40], 10, C.chrome, EN); for (let i = 0; i < 3; i++) k.box([0, 64 + i * 66, 40], [70, 27, 5], 6, i === 1 ? NAVY : [186, 194, 200], EN).rod([-26, 64 + i * 66, 48], [26, 64 + i * 66, 48], 4, 4, C.white, EN);
  for (const s of [-1, 1]) k.disc([s * 58, 12, 20], 13, 9, 4, C.ink, EN); k.rod([-80, 262, 20], [80, 262, 20], 7, 7, NAVY, EN);
  for (const [x, h, col] of [[-52, 46, C.leaf], [-22, 36, C.red], [6, 50, C.gold], [36, 34, C.pink], [60, 42, C.teal]]) k.rod([x, 240, 4], [x, 240 + h, 4], 11, 11, col, EN).rod([x, 240 + h, 4], [x, 258 + h, 4], 5, 4.4, C.white, en({ k: 2 }));
};
const seat = (k) => { k.box([0, 160, 0], [92, 150, 34], 34, SEAT, {}).box([0, 288, 14], [66, 40, 32], 22, C.paper, {}).box([0, 120, 34], [66, 60, 8], 10, NAVY, {}).box([0, 80, 44], [70, 30, 6], 8, SEAT, { k: 1 }).box([-14, 118, 42], [24, 34, 3], 2, C.white, {}).box([20, 114, 42], [22, 32, 3], 2, C.orange, { rot: [0, 0, -6] }); for (const s of [-1, 1]) k.box([s * 100, 128, 14], [13, 22, 40], 10, C.iron, EN); };
const mask = (h) => (k) => { k.coil([0, 40, 0], [8, 40 + h / 2, 0], [0, 40 + h, 0], 2, 2, C.paper).coil([0, 32, 0], [0, 14, 0], [0, -8, 0], 11, 22, C.gold, EN).ring([0, -14, 0], 21, 3, C.paper, en({ rot: [90, 0, 0] })).ball([14, -44, 2], [16, 22, 8], C.paper, en({ k: 1 })); };
const lit = (w, col) => (k) => k.box([0, 0, 0], [w, 20, 10], 9, C.iron, EN).box([0, 0, 8], [w - 7, 14, 6], 6, col, EN);
const pane = (k) => { frame(156, 190, 70, 13, C.white)(k); k.on([0, 0, -8]); frame(132, 166, 60, 7, [214, 214, 210])(k); k.on(); };

export default function plane(F) {
  const O = [], L = [glow(420, 40, [4.4, 4.6, 5.0], 220), glow(800, 40, [4.4, 4.6, 5.0], 220), glow(1180, 40, [4.4, 4.6, 5.0], 220)], X = [440, 800, 1160];
  // the hull: ribs that lean in towards the ceiling, and a lit cove along the top
  for (const x of [250, 620, 980, 1350]) O.push({ build: (k) => { const s = (x - 800) / 800; k.coil([-s * 90, 900, 30], [s * 30, 640, 4], [0, 380, 0], 15, 13, [176, 180, 188], {}).coil([0, 380, 0], [s * -4, 180, 0], [s * -10, -20, 6], 13, 14, [176, 180, 188], {}); }, at: [x, 900, 2], cell: 40, lump: 0.8 });
  O.push({ build: (k) => k.box([0, 0, 0], [860, 26, 40], 20, C.white, {}), at: [800, 12, 40] }, { build: (k) => k.rod([-840, 0, 0], [840, 0, 0], 8, 8, C.white, { mat: 4 }), at: [800, 44, 56], lump: 0 });
  for (const x of X) O.push({ build: pane, at: [x, 190, 4], lump: 0.5 });
  O.push({ build: (k) => { k.box([0, 0, 0], [62, 46, 5], 14, [226, 222, 212], {}).rod([-24, -40, 6], [24, -40, 6], 4, 4, C.chrome, EN); for (let i = 0; i < 3; i++) k.rod([-52, 22 - i * 22, 6], [52, 22 - i * 22, 6], 1.6, 1.6, [176, 180, 188], { cut: 1, k: 1 }); }, at: [1160, 148, 2], lump: 0.4 });
  O.push({ build: lit(98, [214, 30, 44]), at: [620, 92, 26], lump: 0 }, { build: lit(84, [30, 120, 88]), at: [980, 92, 26], lump: 0 });
  O.push({ build: loo, at: [800, F, 26], s: 1.1, lump: 0.4 }, { build: seat, at: [108, F, 36], lump: 0.8 }, { build: basin, at: [1290, F, 20], lump: 0.4 }, { build: trolley, at: [1490, F, 40], lump: 0.5 });
  O.push({ build: mask(120), at: [96, 190, 60], rot: [0, 0, 4], lump: 0.3 }, { build: mask(170), at: [176, 236, 60], rot: [0, 0, -3], lump: 0.3 }, { build: mask(140), at: [1500, 208, 60], rot: [0, 0, 5], lump: 0.3 });
  O.push({ build: (k) => { k.box([0, 0, 0], [70, 62, 5], 8, C.chrome, EN).box([0, 0, 6], [60, 52, 4], 5, [206, 220, 226], EN); }, at: [1290, F - 266, 6], lump: 0.2 });
  return { objs: O, lights: L, sky: [0.58, 0.60, 0.64],
    far: dreamy(1600, 900, [[70, 140, 206], [132, 192, 228], [214, 232, 236]], [[410, 250, 80, 34, [250, 248, 240], 0.5], [480, 270, 70, 30, [250, 248, 240], 0.5], [450, 150, 40, 14, [240, 244, 244], 0.6], [770, 262, 90, 34, [250, 248, 240], 0.5], [850, 250, 60, 40, [250, 248, 240], 0.5], [1150, 252, 90, 34, [250, 248, 240], 0.5]], (g) => { g.fillStyle = '#e9e6dc'; g.beginPath(); g.moveTo(700, 236); g.lineTo(900, 196); g.lineTo(900, 226); g.lineTo(700, 252); g.fill(); g.fillStyle = '#ee4290'; g.beginPath(); g.moveTo(846, 206); g.lineTo(862, 160); g.lineTo(884, 158); g.lineTo(880, 200); g.fill(); }, 0.5),
    wall: { holes: X.map((x) => ({ x, y: 190, w: 156, h: 190, r: 70 })), colors: [SHELL, [190, 194, 200], [204, 206, 208], [150, 154, 164], [156, 166, 188], [150, 160, 184], [162, 172, 192], [112, 122, 148]],
      zones: [{ y0: -10, y1: F - 200, tw: 366, th: 1200, stagger: 0, gap: 3, r: 14, bulge: 6, tilt: 3, col: 0 }, { y0: F - 200, y1: 910, tw: 366, th: 220, gap: 3, r: 14, bulge: 6, tilt: 3, z: 3, col: 4 }] },
    ledge(p) { const o = slab(p, C.white, NAVY), b = o.build; if (p.w < 300) return { ...o, build(k) { k.box([0, 1, 0], [p.w / 2, p.h / 2 - 1, 30], 7, [150, 164, 190], EN).ice([0, p.h / 2 - 4, 3], [p.w / 2, 4.4, 32], 4, NAVY, 2, 80, EN).disc([p.w / 2 - 44, 0, 30], 9, 5, 2, C.chrome, EN); } };   // small ones are tray tables
      return { ...o, build(k) { b(k); const n = Math.max(1, Math.round(p.w / 200)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * p.w; k.box([x, -9, 29], [22, 5, 4], 3, C.chrome, EN); if (i) k.box([x - p.w / n / 2, -6, 30], [1.6, 14, 4], 1, C.iron, { cut: 1, k: 0.6 }); } } }; },
    ground: (p) => ground(p, [104, 116, 150], NAVY, { matte: 1, drip: 6 }),
    letters: [['OCCUPIED', 620, 92, 25, '#fff4ee'], ['NO SMELLS', 980, 92, 21, '#f4fff4'], ['SICK BAG', 95, F - 124, 10, '#7a5a40'], ['PLEASE', 1290, F - 72, 15, '#5a6478'], ['DO NOT DRINK', 1290, F - 54, 10, '#5a6478']] };
}
