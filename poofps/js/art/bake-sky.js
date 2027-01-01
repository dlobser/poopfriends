// The three backdrops: 512 x 128, they wrap round. A gradient in big dithered steps, then clay: clouds, hills, lollipop trees, little houses. Offline bake only.
import { S, K, TAU, D, EN, en, mix, C, rnd, eyes, smile } from './bake-kit.js';
const W = 512, H = 128, Q = 1.5, P = 12, M = 8;
const cloud = (k, x, y, s, c) => { for (const [a, b, r] of [[0, 0, 10], [-12, -2, 7], [12, -2, 8], [-5, 5, 7], [6, 6, 7.4], [21, -4, 4.6], [-20, -4, 4]]) k.ball([x + a * s, y + b * s, -60], [r * s, r * s * 0.82, r * s * 0.7], c, { k: 1.6 * s }); };
const PLAN = {
  day: { sky: [[91, 156, 232], [120, 182, 242], [152, 205, 247], [210, 236, 255]], cloud: [255, 252, 246], hills: [[120, 200, 120], [150, 220, 90], [110, 190, 70]], tree: [[255, 120, 170], [255, 190, 60], [90, 200, 160]], trunk: [176, 110, 60], wall: [255, 240, 220], roof: [240, 80, 70], win: [90, 160, 230], sun: 1, pal: null },
  dusk: { sky: [[110, 76, 160], [170, 110, 190], [240, 120, 160], [255, 170, 120], [255, 220, 140]], cloud: [255, 176, 190], hills: [[170, 116, 190], [140, 84, 170], [100, 60, 130]], tree: [[200, 70, 130], [220, 110, 70], [120, 80, 170]], trunk: [90, 50, 80], wall: [240, 170, 170], roof: [170, 50, 90], win: [255, 220, 90], sun: 2, pal: null },
  night: { sky: [[24, 20, 52], [32, 40, 96], [40, 64, 136], [70, 110, 190]], cloud: [90, 100, 170], hills: [[50, 80, 140], [34, 84, 110], [26, 58, 84]], tree: [[90, 60, 140], [40, 110, 120], [60, 80, 160]], trunk: [50, 36, 60], wall: [110, 110, 170], roof: [90, 50, 110], win: [255, 220, 90], sun: 3, pal: null },
};
const make = (name) => async ({ room, solid, quantise, reduce, joined, LIGHT, b64, N }) => {
  const p = PLAN[name], vw = W + P + 2 * M, objs = [];
  const parts = [
    (k) => { [[40, 92, 1.3], [128, 74, 0.8], [214, 100, 1.1], [300, 68, 0.9], [372, 94, 1.5], [462, 78, 1]].forEach(([x, y, s]) => cloud(k, x, y, s, p.cloud)); },
    (k) => { const x = 258, y = 96; if (p.sun === 1) { k.ball([x, 104, -90], [12, 12, 5], C.yellow, EN); for (let i = 0; i < 10; i++) k.rod([x + K(i * 36 * D) * 15, 104 + S(i * 36 * D) * 15, -90], [x + K(i * 36 * D) * 19, 104 + S(i * 36 * D) * 19, -90], 1.9, 1.3, C.yellow, EN); eyes(k, x, 105, -85, 4, 1.7); smile(k, x, 101, -84.4, 3.2, 0.8); } else if (p.sun === 2) k.ball([x, 30, -90], [24, 24, 5], [255, 226, 120], EN); else { k.ball([x, y, -90], [14, 14, 7], [255, 240, 190], {}); for (const [a, b, r] of [[-5, 5, 3.4], [5, -3, 4], [-3, -6, 2.4], [6, 7, 2]]) k.ball([x + a, y + b, -83.6], [r, r, 1.4], [226, 200, 150], {}); } },
    (k) => { for (const [x, w, h, l] of [[30, 70, 30, 0], [130, 60, 22, 0], [225, 80, 34, 0], [330, 66, 24, 0], [430, 76, 32, 0]]) k.ball([x, 0, -40], [w, h, 14], p.hills[l], {}); for (const [x, w, h] of [[80, 64, 20], [180, 54, 15], [285, 66, 22], [385, 58, 17], [485, 60, 20]]) k.ball([x, 0, -20], [w, h, 12], p.hills[1], {}); for (const [x, w, h] of [[10, 60, 9], [120, 70, 10], [240, 64, 8], [350, 74, 11], [450, 60, 9]]) k.ball([x, -1, 0], [w, h, 10], p.hills[2], {}); },
    (k) => { [[62, 16], [92, 17], [150, 9], [206, 8], [268, 20], [300, 19], [362, 12], [404, 14], [470, 16], [500, 17]].forEach(([x, y], i) => { k.rod([x, y - 2, -8], [x, y + 9, -8], 1.3, 1.2, p.trunk, EN); const c = p.tree[i % 3]; if (i % 2) k.ball([x, y + 14, -8], [6.4, 7, 5], c, {}); else k.coil([x, y + 8, -8], [x, y + 14, -8], [x, y + 22, -8], 6.4, 1.4, c, {}); });
      for (const [x, y] of [[76, 17], [285, 20], [392, 14]]) { k.box([x, y + 5, -8], [6.4, 6, 5], 1, p.wall, EN).wedge([x + 4, y + 14, -8], [4.4, 3.6, 5.6], 0.5, 0.5, p.roof, EN).wedge([x - 4, y + 14, -8], [-4.4, 3.6, 5.6], 0.5, 0.5, p.roof, EN).box([x - 2.6, y + 6, -2.6], [1.5, 1.7, 0.6], 0.3, p.win, EN).box([x + 2.8, y + 4, -2.6], [1.5, 3, 0.6], 0.3, p.roof, EN); } },
  ];
  parts.forEach((fn, n) => { for (const i of [-1, 0, 1]) objs.push(solid(fn, [(M + i * W) * Q, (M + H) * Q, 0], { s: Q, seed: 2 + n * 1.7, cell: 24, dent: 0.9, lump: 0.5 })); });
  const im = await room.picture({ w: vw * Q, h: (H + P + 2 * M) * Q, px: N / Q, ss: 2, objs, ao: 11, ...LIGHT }), top = joined(reduce(im, N), vw, M, W, H, P, 1), bg = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = Math.min(0.9999, y / 112) * (p.sky.length - 1), i = Math.floor(t); bg.set([...mix(p.sky[i], p.sky[i + 1], t - i), 255], (y * W + x) * 4); }
  const a = quantise(bg, W, H, { dither: 0.035, sharp: 0, clean: 0, wrap: 1, sat: 1, pal: name === 'day' ? 'blue' : name === 'night' ? 'blue dark' : null }), b = quantise(top, W, H, { wrap: 1, clean: 2, calm: 0.14 });
  if (p.sun === 3) { const st = quantise(Float32Array.from([255, 250, 240, 255, 152, 205, 247, 255]), 2, 1, { sharp: 0 }); for (let i = 0; i < 90; i++) { const x = Math.floor(rnd(i, 1, 9) * W), y = Math.floor(rnd(i, 2, 9) * 92), put = (u, v, c) => { a[((y + v + H) % H) * W + ((x + u + W) % W)] = c; }; put(0, 0, st[i % 3 ? 1 : 0]); if (i % 9 === 0) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(u, v, st[1]), put(0, 0, st[0]); } }
  for (let i = 0; i < a.length; i++) if (b[i]) a[i] = b[i];
  return { w: W, h: H, a: b64(a) };
};
export const SKY = Object.fromEntries(Object.keys(PLAN).map((n) => [n, make(n)]));
