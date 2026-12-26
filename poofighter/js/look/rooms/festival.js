import { C, EN, en, S, K, hash, dreamy, glow, sag } from './kit.js';

const BLUE = [92, 118, 176], BLUE2 = [74, 98, 156], WOOD = [214, 176, 124], MUD = [178, 150, 128];
const cabin = (state) => (k) => { // state: 0 shut, 1 ajar
  k.box([0, 196, 0], [84, 190, 40], 12, BLUE, EN).box([0, 392, 2], [92, 14, 48], 12, C.white, EN).ball([0, 404, 0], [70, 18, 36], C.white, en({ k: 6 }));
  k.box([0, 8, 6], [90, 10, 46], 6, C.iron, {}).rod([-66, 396, -10], [-66, 446, -10], 8, 8, C.iron, EN).disc([-66, 448, -10], 13, 5, 3, C.iron, en({ rot: [90, 0, 0] }));
  if (state) { k.box([4, 190, 38], [62, 162, 10], 6, [34, 34, 60], { cut: 1, k: 1 }).box([-46, 190, 60], [15, 160, 32], 5, BLUE2, en({ rot: [0, 12, 0] })); return; }
  k.box([0, 190, 42], [64, 164, 5], 8, BLUE2, EN); for (let i = 0; i < 3; i++) k.rod([-44, 92 + i * 15, 48], [44, 92 + i * 15, 48], 3.4, 3.4, BLUE, en({ k: 1 }));
  k.ball([0, 298, 50], [20, 20, 4], C.white, EN).ball([10, 304, 54], [17, 17, 6], C.white, { cut: 1, k: 0.6, mat: 3 }).disc([48, 196, 48], 9, 4, 2, C.red, EN);
};
const crate = (w, h) => (k) => { k.box([0, h / 2, 0], [w / 2 - 3, h / 2 - 2, 26], 3, [150, 112, 76]); for (let i = 0; i < 3; i++) k.box([0, h * (i + 0.5) / 3, 28], [w / 2, h / 6 - 3, 5], 3, WOOD); for (const s of [-1, 1]) k.box([s * (w / 2 - 9), h / 2, 34], [8, h / 2, 4], 3, WOOD); };
const bale = (k) => { k.box([0, 44, 0], [92, 44, 44], 14, [226, 184, 92]); for (const s of [-1, 1]) k.box([s * 42, 44, 2], [4, 45.5, 44.5], 3, C.orange, {}); for (let i = 0; i < 26; i++) { const x = hash(i + 7) * 170 - 85, y = 12 + hash(i + 40) * 66; k.rod([x, y, 45], [x + 16, y + hash(i) * 12 - 6, 47], 1.8, 1.4, i & 1 ? [250, 214, 130] : [196, 150, 66]); } };
const welly = (col) => (k) => { k.coil([0, 70, 0], [2, 40, 0], [0, 12, 0], 19, 17, col, EN).ball([16, 8, 4], [28, 14, 17], col, en({ k: 5 })).box([0, 82, 0], [30, 12, 30], 1, col, { cut: 1, k: 2, mat: 3 }).ring([0, 69, 0], 18, 4, C.white, en({ rot: [90, 0, 0] })); };
const plank = (p) => ({ at: [p.x + p.w / 2, p.y + p.h / 2, 94], cell: 26, lump: 0.6, build(k) {
  const h = p.h / 2, n = Math.max(3, Math.round(p.w / 74)), w = p.w / n; k.box([0, -h + 1, -4], [p.w / 2 - 14, 6, 24], 4, [150, 112, 76]);
  for (let i = 0; i < n; i++) k.box([(i + 0.5) * w - p.w / 2, h - 8, 3], [w / 2 - 1.2, 8, 30], 3.4, i % 3 ? [236, 204, 152] : [222, 186, 132]).ball([(i + 0.5) * w - p.w / 2, h - 8, 33], [2.6, 2.6, 2], C.iron, EN);
} });
const mud = (p) => ({ at: [0, p.y, 40], cell: 44, lump: 0.8, build(k) {
  k.box([800, -70, 0], [860, 69.4, 62], 8, [150, 124, 106], {}).box([800, -8, 4], [860, 8, 68], 6, MUD, en({}));
  for (let i = 0; i < 22; i++) k.ball([i * 76 + hash(i) * 40, -14 - hash(i + 9) * 14, 66], [52 + hash(i + 3) * 30, 9, 7], i % 4 ? MUD : [190, 164, 142], en({ k: 11 })); } });

export default function festival(F) {
  const O = [], L = [];
  const far = dreamy(1600, 900, [[92, 84, 150], [168, 124, 172], [240, 178, 158], [250, 212, 168]], [[1180, 470, 420, 190, [255, 214, 150], 0.9, 0.7], [300, 150, 240, 34, [214, 158, 186], 0.8, 0.7], [1050, 220, 300, 30, [236, 176, 180], 0.8, 0.6]], (g) => {
    g.fillStyle = 'rgba(134,104,150,.85)'; g.beginPath(); g.moveTo(0, 640); for (let x = 0; x <= 1600; x += 80) g.lineTo(x, 590 + S(x * 0.006) * 40 + S(x * 0.017) * 14); g.lineTo(1600, 900); g.lineTo(0, 900); g.fill();
    g.fillStyle = 'rgba(112,88,134,.9)'; g.beginPath(); g.moveTo(1240, 640); g.lineTo(1290, 470); g.lineTo(1400, 420); g.lineTo(1510, 470); g.lineTo(1560, 640); g.fill();
    for (const [x, a] of [[1320, -0.5], [1400, 0], [1480, 0.5]]) { g.save(); g.translate(x, 470); g.rotate(a); const v = g.createLinearGradient(0, 0, 0, -460); v.addColorStop(0, 'rgba(255,240,200,.5)'); v.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = v; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-46, -460); g.lineTo(46, -460); g.lineTo(6, 0); g.fill(); g.restore(); }
    g.fillStyle = 'rgba(255,246,214,.9)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(hash(i + 70) * 1600, hash(i + 20) * 230, 3 + hash(i) * 2, 0, 7); g.fill(); }
  }, 0.4);
  [310, 520, 730, 940, 1150].forEach((x, i) => O.push({ build: cabin(i === 3), at: [x, F - 6, 20], rot: [0, 0, [0.6, -1, 0.4, 1.2, -0.8][i]], cell: 40, lump: 0.7 }));
  O.push({ build: cabin(0), at: [1404, F + 4, 30], rot: [0, 0, -11], lump: 0.7 });
  O.push({ build: bale, at: [110, F, 40] }, { build: bale, at: [96, F - 86, 30], s: 0.86, rot: [0, 0, 3] }, { build: crate(150, 110), at: [1530, F, 56], lump: 0.6 });
  O.push({ build: welly(C.orange), at: [236, F + 2, 70], rot: [0, 0, 6] }, { build: welly(C.orange), at: [1298, F - 14, 76], rot: [0, 0, 84] });
  const cols = [C.pink, C.gold, C.teal, C.paper, C.orange];
  [[[-20, 30], [560, 44], 40], [[560, 44], [1080, 40], 36], [[1080, 40], [1620, 24], 40]].forEach(([a, b, d], q) => { const f = sag(a, b, d); O.push({ build: (k) => { for (let i = 0; i < 8; i++) { const [x, y] = f(i / 8), [x2, y2] = f((i + 1) / 8); k.rod([x, 900 - y, 0], [x2, 900 - y2, 0], 2.4, 2.4, C.paper); const mx = (x + x2) / 2, my = 900 - (y + y2) / 2; k.coil([mx, my - 8, 0], [mx, my - 26, 1], [mx + 1, my - 48, 2], 18, 1.6, cols[(i + q * 3) % 5], { k: 0.5 }); } }, at: [0, 900, 84], lump: 0.3 }); });
  [[[-20, 170], [800, 150], 70], [[800, 150], [1620, 176], 70]].forEach(([a, b, d]) => { const f = sag(a, b, d); O.push({ build: (k) => { for (let i = 0; i < 10; i++) { const [x, y] = f(i / 10), [x2, y2] = f((i + 1) / 10), mx = (x + x2) / 2, my = 900 - (y + y2) / 2; k.rod([x, 900 - y, 0], [x2, 900 - y2, 0], 2, 2, C.ink).rod([mx, my, 0], [mx, my - 10, 0], 5, 5, C.ink); } }, at: [0, 900, 70], lump: 0 }, { build: (k) => { for (let i = 0; i < 10; i++) { const [x, y] = f((i + 0.5) / 10); k.ball([x, 900 - y - 20, 0], [10, 12, 10], C.gold, { mat: 4 }); } }, at: [0, 900, 70], lump: 0 }); });
  for (const x of [220, 600, 1000, 1380]) L.push(glow(x, 216, [5.4, 3.7, 2.2], 170, 110));
  return { objs: O, lights: L, sky: [0.52, 0.46, 0.58], far,
    wall: { holes: [{ x: 800, y: 450, w: 1800, h: 1100, r: 10 }], colors: [[200, 150, 170], [200, 150, 170], [200, 150, 170], [200, 150, 170]], zones: [{ y0: -20, y1: 920, tw: 4000, th: 2000, gap: 0, bulge: 0, tilt: 0, col: 0 }] },
    ledge: plank, ground: mud, bracket: (k) => { k.box([0, -11, -6], [16, 11, 24], 3, [150, 112, 76]); } };
}
