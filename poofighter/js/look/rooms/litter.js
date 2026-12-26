import { C, EN, en, S, K, D, hash, dreamy, glow } from './kit.js';

const FUR = [186, 172, 166], PALE = [222, 210, 200], TRAY = [150, 160, 190], RIM = [122, 134, 172], SCOOP = [240, 122, 54], GRIT = [216, 208, 198];
const cat = (k) => { // looking over the edge. The origin is between the eyes
  k.ball([0, -20, 0], [232, 172, 96], FUR, { k: 1 }); for (const s of [-1, 1]) {
    k.coil([s * 128, 92, 0], [s * 164, 150, 0], [s * 176, 214, -4], 66, 12, FUR, { k: 16 }).coil([s * 136, 100, 34], [s * 162, 146, 34], [s * 170, 186, 22], 34, 6, C.blush, { k: 4 });
    k.ball([s * 58, -86, 78], [76, 50, 42], PALE, { k: 10 }); for (let i = 0; i < 3; i++) k.coil([s * 86, -78 - i * 13, 106], [s * 190, -66 - i * 24, 120], [s * 290, -84 - i * 38, 90], 3, 1.6, C.paper, {}).ball([s * (56 + i * 16), -84 - (i & 1) * 12, 120], [3.4, 3.4, 3], C.ink); }
  for (const [x, l] of [[-46, 52], [0, 66], [46, 52]]) k.coil([x, 150, 26], [x * 0.9, 124, 52], [x * 0.7, 148 - l * 1.4, 72], 13, 7, [140, 124, 130], { k: 3 });
  k.ball([0, -56, 118], [24, 15, 14], C.pink, EN).coil([0, -70, 118], [0, -82, 120], [0, -92, 116], 3, 3, C.ink).coil([0, -92, 116], [-20, -112, 114], [-42, -96, 104], 3.4, 2.4, C.ink).coil([0, -92, 116], [20, -112, 114], [42, -96, 104], 3.4, 2.4, C.ink);
};
const stare = (k) => { for (const s of [-1, 1]) k.ball([s * 92, 8, 82], [54, 50, 24], [214, 222, 96], EN).ball([s * 86, 2, 104], [17, 41, 7], C.ink, EN).ball([s * 98, 24, 112], [9, 9, 4], C.white, EN).coil([s * 34, 26, 96], [s * 84, 74, 96], [s * 148, 44, 80], 10, 8, FUR, { k: 4 }); };
const paw = (k) => { k.ball([0, 0, 0], [86, 50, 48], FUR, { k: 1 }); for (let i = -1; i <= 1; i++) k.ball([i * 46, -20, 26], [32, 33, 32], PALE, { k: 6 }).coil([i * 46, -40, 54], [i * 46, -52, 58], [i * 46, -66, 52], 5, 1.4, C.paper, EN); };
const mouse = (k) => { k.ball([0, 34, 0], [70, 38, 38], C.lilac, { k: 1 }).ball([62, 28, 0], [22, 17, 20], C.lilac, { k: 14 }).ball([84, 28, 6], [7, 7, 7], C.pink, EN).coil([-64, 26, 0], [-120, 14, 0], [-142, 66, 0], 6, 4, C.pink); for (const z of [-12, 22]) k.ball([34, 68, z], [18, 20, 6], C.blush, { k: 1 }); k.ball([60, 42, 24], [5, 6, 4], C.ink, EN); for (let i = 0; i < 4; i++) k.rod([-40 + i * 17, 58, 32], [-34 + i * 17, 46, 36], 2, 2, C.paper); };
const ball = (k) => { k.ball([0, 54, 0], 54, C.teal, EN); for (const r of [[90, 0, 24], [90, 0, -40], [0, 0, 0]]) k.ring([0, 54, 0], 52, 5, C.gold, en({ rot: r })); };
const scoop = (k) => { k.rod([0, 0, 0], [0, 210, 0], 21, 17, SCOOP, EN).ring([0, 236, 0], 24, 10, SCOOP, en({ k: 4 })).box([0, -90, 4], [100, 104, 16], 26, SCOOP, en({ k: 14 })); for (let i = -2; i <= 2; i++) k.box([i * 34, -96, 4], [8, 74, 40], 7, SCOOP, { cut: 1, k: 2, mat: 3 }); };
const ledge = (p) => ({ at: [p.x + p.w / 2, p.y + p.h / 2, 94], cell: 30, lump: 0.3, build(k) { // the same plastic: a scoop's edge on
  const w = p.w / 2, h = p.h / 2; k.box([0, -4, 0], [w, h, 28], 10, SCOOP, EN).box([0, h - 5, 3], [w + 1, 5, 32], 4.8, [255, 166, 92], EN); const n = Math.max(2, Math.round((p.w - 60) / 44)); for (let i = 0; i < n; i++) k.box([((i + 0.5) / n - 0.5) * (p.w - 60), -7, 30], [12, 4.6, 12], 4, [150, 62, 24], { cut: 1, k: 1, mat: 3 }); } });
const grit = (p) => ({ at: [0, p.y, 40], cell: 20, lump: 1.2, build(k) {
  k.box([800, -70, 0], [860, 69.6, 62], 6, GRIT, {}); for (let i = 0; i < 150; i++) { const r = 8 + hash(i + 90) * 8; k.ball([i * 10.8 + hash(i) * 8, -r * 0.8 - hash(i + 31) * 22, 62 + hash(i + 3) * 6], [r * 1.15, r * 0.8, r], [GRIT, [196, 190, 190], [234, 228, 216], [176, 186, 204]][i % 4], { k: 0.6 }); } } });

export default function litter(F) {
  const O = [], L = [glow(480, 120, [4.8, 4.0, 3.0], 260, 170), glow(1120, 120, [4.8, 4.0, 3.0], 260, 170)], R = 356;
  O.push({ build: cat, at: [800, 200, -66], cell: 36, lump: 2 }, { build: stare, at: [800, 200, -66], lump: 0.3 });
  O.push({ build: (k) => k.rod([-20, 0, 0], [1640, 0, 0], 26, 26, RIM, EN).rod([-20, -34, -4], [1640, -34, -4], 9, 9, TRAY, en({ k: 6 })), at: [0, R, 26], lump: 0.6 });
  O.push({ build: paw, at: [470, R - 14, 60], rot: [0, 0, 3], lump: 1.2 }, { build: paw, at: [1130, R - 14, 60], rot: [0, 0, -3], lump: 1.2 });
  O.push({ build: scoop, at: [1484, F - 170, 50], rot: [0, 0, -8], s: 1.1, lump: 0.4 }, { build: mouse, at: [150, F, 44], lump: 0.6 }, { build: ball, at: [1318, F, 40], s: 0.9, lump: 0.3 });
  O.push({ build: (k) => { for (let i = 0; i < 26; i++) { const x = i * 64, h = 14 + S(i * 1.3) * 12 + hash(i + 8) * 14; k.ball([x, 0, 0], [58, h, 24], i % 3 ? GRIT : [204, 198, 194], { k: 10 }); } }, at: [0, F, 26], cell: 18, lump: 3 });
  // prints up the side, where somebody tried to leave
  O.push({ build: (k) => { for (const [x, y, a] of [[320, 210, 10], [384, 268, -6], [330, 330, 12], [396, 392, -4]]) { const c = [130, 140, 172], q = (dx, dy) => [x + dx * K(a * D) - dy * S(a * D), y + dx * S(a * D) + dy * K(a * D), 0]; k.ball(q(0, 0), [15, 12, 4], c); for (let i = 0; i < 4; i++) k.ball(q(-17 + i * 11.4, 17 + (i === 1 || i === 2 ? 6 : 0)), [5.6, 7, 3.4], c); } }, at: [0, F, 2], lump: 0.2 });
  return { objs: O, lights: L, sky: [0.56, 0.56, 0.60],
    far: dreamy(1600, 900, [[226, 190, 160], [206, 160, 146]], [[190, 170, 150, 130, [250, 226, 180], 0.4], [1390, 180, 130, 190, [170, 116, 128], 0.4], [1390, 60, 60, 40, [255, 236, 190], 0.6], [120, 330, 260, 60, [168, 112, 116], 0.4], [440, 120, 40, 110, [150, 176, 160], 0.6]]),
    wall: { holes: [{ x: 800, y: 90, w: 1800, h: 560, r: 4 }], colors: [[176, 184, 206], [176, 184, 206], [170, 178, 202], [150, 160, 188]], zones: [{ y0: -20, y1: 920, tw: 534, th: 1900, gap: 10, r: 20, bulge: 6, tilt: 0, col: 0 }] },
    ledge, ground: grit, bracket: false };
}
