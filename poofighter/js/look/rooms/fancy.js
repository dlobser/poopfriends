import { C, EN, en, S, K, D, hash, dreamy, glow, candle, frame, slab, ground } from './kit.js';

const WINE = [150, 32, 56], CHAMP = [212, 196, 168];
const drape = (s) => (k) => { // floor to ceiling, tied back; s: the side it hangs on
  for (let i = 0; i < 6; i++) k.coil([s * i * 34, 900, (i & 1) * 12], [s * i * 32, 560, 6 + (i & 1) * 12], [s * i * 17, 330, 12 + (i & 1) * 8], 21, 14, i & 1 ? WINE : [170, 42, 66], { k: 5 }).coil([s * i * 17, 330, 12 + (i & 1) * 8], [s * i * 24, 180, 8 + (i & 1) * 10], [s * i * 27, 0, (i & 1) * 12], 14, 20, i & 1 ? WINE : [170, 42, 66], { k: 5 });
  k.coil([s * -16, 338, 26], [s * 44, 312, 46], [s * 104, 336, 26], 11, 11, C.gold, EN).rod([s * 60, 322, 40], [s * 62, 262, 40], 8, 13, C.gold, en({ k: 3 }));
};
const pelmet = (k) => { for (let i = 0; i < 9; i++) k.coil([i * 184, 20, 0], [i * 184 + 92, -66, 26], [i * 184 + 184, 20, 0], 21, 21, i & 1 ? WINE : [170, 42, 66], { k: 4 }).ball([i * 184, 8, 22], [14, 22, 12], C.gold, EN); k.box([800, 40, 0], [860, 40, 26], 8, WINE, {}); };
const grand = (k) => { // three tiers of brass
  k.rod([0, 130, 0], [0, 330, 0], 4, 4, C.gold, EN).ball([0, 112, 0], [22, 26, 20], C.gold, EN).ball([0, 60, 0], [15, 30, 15], C.gold, en({ k: 5 })).ball([0, 2, 0], [30, 20, 26], C.gold, en({ k: 6 })).ball([0, -30, 0], [11, 16, 11], C.paper, EN);
  for (const [R, y, n] of [[212, 14, 9], [124, 84, 5]]) { k.ring([0, y, 0], R, 6, C.gold, en({ rot: [80, 0, 0], sq: 1 }));
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 180 * D, x = K(a) * R, z = S(a) * R * 0.32; k.coil([0, y + 34, 0], [x * 0.55, y - 24, z], [x, y, z], 5, 5, C.gold, en({ k: 1 })).disc([x, y + 9, z], 13, 4, 2, C.gold, en({ rot: [90, 0, 0] })).ball([x, y - 22, z], [5, 9, 5], C.paper, EN).ball([x * 0.86, y - 34, z], [4, 7, 4], C.paper, EN); } }
};
const lights = (k) => { for (const [R, y, n] of [[212, 14, 9], [124, 84, 5]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 180 * D, x = K(a) * R, z = S(a) * R * 0.32; k.rod([x, y + 12, z], [x, y + 32, z], 6, 6, C.paper, EN).coil([x, y + 38, z], [x - 2, y + 48, z], [x + 1, y + 62, z], 7.4, 1.4, C.white, { mat: 4 }); } };
const cloth = (w) => (k) => { const L = [226, 214, 196]; k.ball([0, 7, 0], [w * 0.98, 9, 40], L, {}); for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * 2 * w * 0.86; k.coil([x * 0.96, 140, 8], [x, 70, 18 + (i & 1) * 9], [x * 1.08, 14, 20 + (i & 1) * 10], w * 0.13, w * 0.15, L, { k: 8 }); } k.box([0, 146, 4], [w, 7, 48], 6, C.paper, { k: 4 }); };
const cloche = (k) => { k.disc([0, 5, 0], 58, 5, 3, C.chrome, en({ rot: [90, 0, 0] })).ball([0, 8, 0], [48, 48, 40], [186, 194, 200], EN).box([0, -26, 0], [90, 30, 70], 1, C.chrome, { cut: 1, k: 1, mat: 3 }).rod([0, 54, 0], [0, 62, 0], 4, 4, C.gold, EN).ball([0, 68, 0], [9, 9, 9], C.gold, EN); };
const chair = (k) => { for (const s of [-1, 1]) k.coil([s * 40, 0, 0], [s * 34, 60, 6], [s * 38, 210, -8], 7, 7, C.gold, EN); k.coil([-38, 206, -8], [0, 250, -8], [38, 206, -8], 8, 8, C.gold, EN).ball([0, 160, -6], [31, 48, 9], [176, 74, 92], {}).ball([0, 84, 10], [46, 15, 34], [176, 74, 92], {}); };
const dessert = (k) => {
  for (const y of [70, 166]) k.box([0, y, 0], [104, 6, 40], 5, C.white, EN).rod([-104, y + 14, 36], [104, y + 14, 36], 3.4, 3.4, C.gold, EN); for (const s of [-1, 1]) k.rod([s * 104, 26, 20], [s * 104, 236, 20], 5, 5, C.gold, EN).disc([s * 84, 24, 24], 23, 5, 3, C.gold, EN).disc([s * 84, 24, 28], 9, 5, 2, C.plum, EN);
  k.rod([-104, 236, 20], [104, 236, 20], 6, 6, C.gold, EN);
  k.disc([-52, 196, 0], 36, 22, 7, C.blush, en({ rot: [90, 0, 0] })).ball([-52, 226, 0], [28, 13, 24], C.paper, { k: 3 }).ball([-52, 244, 0], 8, C.red, EN); k.disc([34, 192, 0], 28, 18, 6, C.mint, en({ rot: [90, 0, 0] })).disc([34, 220, 0], 18, 9, 5, C.paper, en({ rot: [90, 0, 0] })).ball([34, 232, 0], [17, 10, 15], C.pink, en({ k: 2 }));
  for (let i = 0; i < 5; i++) k.ball([-72 + i * 36, 88, 4], [15, 12, 14], [C.gold, C.pink, C.paper, C.lilac, C.orange][i], EN).ball([-72 + i * 36, 101, 6], [6, 5, 6], C.paper, { k: 2 });
};
const panel = (w, h) => (k) => { frame(w, h, 24, 4.4, [232, 200, 130])(k); };

export default function fancy(F) {
  const O = [], L = [glow(700, 170, [5.6, 4.2, 2.6], 200, 130), glow(900, 170, [5.6, 4.2, 2.6], 200, 130), glow(480, F - 250, [2.6, 1.7, 0.8], 90, 80), glow(1120, F - 250, [2.6, 1.7, 0.8], 90, 80)], W = 430;
  O.push({ build: frame(W, 400, 150, 17, C.gold), at: [800, 300, 2], lump: 0.4 }, { build: (k) => { k.rod([0, 196, 0], [0, -196, 0], 5, 5, C.gold, EN).rod([-210, -40, 0], [210, -40, 0], 5, 5, C.gold, EN); }, at: [800, 300, 0], lump: 0.3 });
  O.push({ build: grand, at: [800, 140, 70], lump: 0.2 }, { build: lights, at: [800, 140, 70], lump: 0 });
  O.push({ build: drape(1), at: [24, 900, 60], lump: 1 }, { build: drape(-1), at: [1576, 900, 60], lump: 1 }, { build: pelmet, at: [-28, 26, 78], lump: 0.8 });
  for (const x of [414, 1186]) O.push({ build: panel(230, 330), at: [x, 320, 0], lump: 0.2 }, { build: panel(230, 170), at: [x, F - 140, 2], lump: 0.2 });
  for (const s of [-1, 1]) { const x = 800 + s * 320; O.push({ build: chair, at: [x - 128, F, 20], lump: 0.4 }, { build: chair, at: [x + 128, F, 20], lump: 0.4 }, { build: cloth(88), at: [x, F, 40], lump: 0.8 }, { build: candle(56), at: [x - 44, F - 152, 40], lump: 0.2 }, { build: candle(40), at: [x + 50, F - 152, 40], lump: 0.2 }); }
  O.push({ build: cloche, at: [486, F - 152, 44], lump: 0 }, { build: (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 26, 0], 22, 6, C.paper, EN).rod([0, 4, 0], [0, 28, 0], 3, 3, C.paper, EN).disc([0, 3, 0], 17, 3, 2, C.paper, en({ rot: [90, 0, 0] })).coil([0, 62, 0], [16, 92, 0], [4, 116, 0], 4, 4, C.leaf).ball([4, 120, 4], [15, 15, 13], C.red, EN); }, at: [1120, F - 152, 44], lump: 0.2 });
  O.push({ build: dessert, at: [1354, F, 50], lump: 0.3 });
  O.push({ build: (k) => k.rod([-20, 0, 0], [1640, 0, 0], 9, 9, [232, 200, 130], EN), at: [0, F - 250, 6], lump: 0.2 });
  return { objs: O, lights: L, sky: [0.54, 0.50, 0.48],
    far: dreamy(1600, 900, [[54, 52, 112], [130, 86, 140], [236, 158, 140]], [[900, 190, 34, 34, [255, 240, 206], 0.15], [900, 190, 80, 80, [255, 226, 190], 0.9, 0.5]], (g) => { // the Plunger Tower
      g.fillStyle = '#4a3464'; g.fillRect(560, 430, 480, 100); for (let i = 0; i < 14; i++) g.fillRect(580 + i * 34, 400 - hash(i + 4) * 44, 30, 120);
      g.fillStyle = '#5d3f70'; g.fillRect(696, 210, 14, 130); g.beginPath(); g.moveTo(644, 408); g.lineTo(650, 392); g.quadraticCurveTo(652, 334, 703, 330); g.quadraticCurveTo(754, 334, 756, 392); g.lineTo(762, 408); g.fill(); g.fillStyle = '#ffd27a'; for (let i = 0; i < 22; i++) g.fillRect(590 + hash(i) * 420, 412 + hash(i + 50) * 60, 5, 6); g.beginPath(); g.arc(703, 208, 9, 0, 7); g.fill();
    }, 0.6),
    wall: { holes: [{ x: 800, y: 300, w: W, h: 400, r: 150 }], colors: [CHAMP, CHAMP, [208, 190, 162], [190, 172, 144], [196, 178, 156], [190, 172, 150], [200, 182, 160], [164, 146, 126]],
      zones: [{ y0: -10, y1: F - 250, tw: 386, th: 1300, gap: 3, r: 8, bulge: 3, tilt: 0, col: 0 }, { y0: F - 250, y1: 910, tw: 386, th: 260, gap: 3, r: 8, z: 2, bulge: 3, tilt: 0, col: 4 }] },
    ledge: (p) => slab(p, WINE, C.paper, { matte: 1 }), ground: (p) => ground(p, [196, 150, 96], [172, 48, 70], { matte: 1, drip: 8 }) };
}
