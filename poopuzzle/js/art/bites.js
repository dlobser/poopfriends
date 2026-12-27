// Backed Up: what lies in a well: the five bites of food, the hard poos, the ghost, the eyes. A cell is 64 units, a bite about 56 across;
// the origin is the middle, y up. Each food has its own outline; at 40 px only that, the colour and two black eyes are left.
import { C, EN, en } from './clay.js';
import { FOOD, ANIMALS } from '../core/catalog.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2;
const MOUTH = [58, 16, 30], EYE = [26, 17, 25], tone = (c, q) => c.map((v) => Math.max(0, Math.min(255, v * q))), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Two eyes and a mouth. x, y: between the eyes; z(x, y): how far forward the skin is there; u: an eye's radius; e: how far each is from the middle.
    pop: eyes shut tight, mouth pressed together. */
function face(k, x, y, z, u, e, o = {}) {
  const at = (a, b, m = 0) => [x + a, y + b, z(x + a, y + b) + m];
  for (const s of [-1, 1]) {
    if (o.pop) { const p = [at(s * (e + u * 0.95), u * 0.95, 0.6), at(s * (e - u * 0.75), 0, 1.0), at(s * (e + u * 0.95), -u * 0.95, 0.6)]; k.rod(p[0], p[1], u * 0.33, u * 0.36, EYE, EN).rod(p[1], p[2], u * 0.36, u * 0.33, EYE, EN); }
    else k.ball(at(s * e, 0, -u * 0.10), [u, u * 1.16, u * 0.62], EYE, EN).ball(at(s * e - u * 0.30, u * 0.42, u * 0.42), [u * 0.34, u * 0.36, u * 0.24], C.snow, EN).ball(at(s * e + u * 0.34, -u * 0.44, u * 0.40), u * 0.15, C.snow, EN);
    if (o.blush) k.ball(at(s * (e + u * 1.5), -u * 1.45, -1.2), [u * 0.72, u * 0.48, 2], o.blush, { k: 1 });
  }
  if (o.mouth === 0) return; const my = -u * (o.low || 1.55), w = u * (o.w || 0.72);
  if (o.pop) k.coil(at(-w, my, 0.4), at(-w * 0.3, my + u * 0.55, 0.9), at(0, my, 0.7), u * 0.26, u * 0.26, MOUTH, EN).coil(at(0, my, 0.7), at(w * 0.3, my - u * 0.55, 0.9), at(w, my, 0.4), u * 0.26, u * 0.26, MOUTH, EN);
  else if (o.mouth === 'open') k.ball(at(0, my, -u * 0.1), [w * 0.95, u * 0.66, u * 0.34], MOUTH, EN).ball(at(0, my - u * 0.26, u * 0.12), [w * 0.55, u * 0.30, u * 0.2], [238, 96, 128], EN);
  else k.coil(at(-w, my + u * 0.28, 0.3), at(0, my - u * 0.62, 1.0), at(w, my + u * 0.28, 0.3), u * 0.24, u * 0.24, MOUTH, EN);
}
const dome = (rx, ry, rz, cx = 0, cy = 0) => (x, y) => rz * Math.sqrt(Math.max(0.05, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));

const BITE = {
  /* a fat hook of a chili: thick at the shoulder, its tip curling up again on the left */
  chili(k, c, p) {
    const f = p ? 1.10 : 1;
    k.coil([7, 9, 0], [16, -25, 0], [-13, -17, 0], 17 * f, 9.4 * f, c, EN).coil([-13, -17, 0], [-26, -13, 0], [-25, 3, 0], 9.4 * f, 2.6, c, en({ k: 3 })).ball([7, 9, 0], [18.4 * f, 15 * f, 16.4 * f], c, en({ k: 5 }));
    const h = p ? 1.6 : 0; k.ball([6, 22 + h, 0], [14.4 * f, 4.6, 13 * f], C.leaf, en({ k: 1.4 })); for (const [x, y, z] of [[-6, 19, 7], [4, 18, 12], [15, 19, 9]]) k.ball([x * f, y + h, z * f + h], [4, 4.6, 3.4], C.leaf, en({ k: 2 }));
    k.coil([6, 23, 0], [5, 31, 0], [-5, 31, 0], 3.8, 3, [92, 164, 74], en({ k: 2 }));
    k.coil([22.4, 8, 8], [23, -4, 9], [15, -14, 9], 1.4, 1.2, mix(c, C.snow, 0.55), en({ k: 0.6 }));
    face(k, 5, 7, dome(20 * f, 19 * f, 16.6 * f, 7, 6), 5.0, 7.4, { pop: p, low: 1.75, mouth: 'open' });
  },
  /* a kernel: square shoulders, a dent on top, a pale foot */
  corn(k, c, p) {
    const f = p ? 1.07 : 1;
    k.box([0, 4, 0], [26 * f, 22.4 * f, 17], 10, c, EN).box([0, -13, 0], [20 * f, 10, 14], 7, c, en({ k: 8 })).box([0, -23.4, 0], [13, 5, 10], 4.4, [255, 240, 200], en({ k: 3 }));
    k.ball([0, 29.6 * f, 2], [12, 5.4, 12], c, { cut: 1, k: 5, mat: 3 }); k.coil([-20, 15, 12.6], [-20.4, 5, 14], [-18.4, -4, 13], 1.6, 1.3, mix(c, C.snow, 0.7), en({ k: 0.8 }));
    face(k, 0, 4.6, () => 16.8, 5.4, 9.6, { pop: p, blush: [250, 150, 50], low: 1.4 });
  },
  /* nothing but round */
  pea(k, c, p) {
    const r = p ? 28.6 : 27; k.ball([0, 0, 0], [r, r * 0.98, 22], c, EN); k.ball([3, 23.6, 13], [5.4, 3.4, 4], tone(c, 0.62), { cut: 1, k: 3.4, mat: 3 }); k.coil([4, 17, 17.8], [2, 13, 20], [3, 10, 20.6], 0.8, 0.5, tone(c, 0.7), { cut: 1, k: 1.6, mat: 3 });
    k.coil([-21, 5, 12], [-19, 14, 13], [-12, 19, 13], 1.4, 2.0, mix(c, C.snow, 0.6), en({ k: 0.8 }));
    face(k, 0, -0.4, dome(r, r, 22), 5.6, 9.4, { pop: p, blush: [150, 206, 84], mouth: 'open', low: 1.6 });
  },
  /* its crown stands up out of the outline */
  berry(k, c, p) {
    const r = p ? 27 : 25.4, d = tone(c, 0.62); k.ball([0, -3.4, 0], [r, r * 0.96, 21], c, EN).coil([-19.6, 1, 11.6], [-17.6, 9, 12.6], [-11.6, 14, 12.4], 1.4, 2, mix(c, C.snow, 0.6), en({ k: 0.8 }));
    k.on([0, 15.6, 4], [-38, 0, 0]); k.ring([0, 0, 0], 9.6, 3.6, d, en({ rot: [90, 0, 0], k: 2 })); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + TAU / 12, x = K(a), z = S(a); k.coil([x * 9, 0, z * 9], [x * 11, 7, z * 11], [x * 15.6, 12.6, z * 15.6], 4.8, 1.3, d, en({ k: 1.6 })); } k.ball([0, 1, 0], [8, 2.6, 8], tone(c, 0.36), { k: 0.6 }); k.on();
    face(k, 0, -4, dome(r, r, 21, 0, -3.4), 5.4, 9.0, { pop: p, blush: [168, 118, 214], low: 1.5 });
  },
  /* the hole is the mouth */
  donut(k, c, p) {
    const f = p ? 1.05 : 1, R = 17 * f, r = p ? 12.4 : 11.2; k.ring([0, 0, -3], R, r, [232, 172, 104], EN).ring([0, 0, 2.6], R, r - 0.9, c, en({ k: 0.8 }));
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.3, q = R + 7.2 + 1.7 * S(i * 2.7); k.ball([K(a) * q, S(a) * q, 2.6], [4.6, 4.6, 5.4], c, en({ k: 3 })); }
    const cs = [C.snow, C.gold, C.mint, C.plum, C.lemon]; [[-24, 2, 70], [-20, -11, 20], [-11, -20, -40], [1, -23, 10], [12, -18, 60], [20, -10, -20], [24, 2, 30], [0, 22, -10], [-7, -14, 80], [15, -3, 90]].forEach(([x, y, a], i) => { const q = Math.hypot(x, y) - R, z = 2.6 + Math.sqrt(Math.max(4, r * r - q * q)) - 1.2; k.rod([x - 2.6 * K(a * D), y - 2.6 * S(a * D), z], [x + 2.6 * K(a * D), y + 2.6 * S(a * D), z], 1.35, 1.35, cs[i % 5], EN); });
    face(k, 0, 10.4 * f, (x, y) => 2.6 + Math.sqrt(Math.max(9, (r - 0.9) ** 2 - (Math.hypot(x, y) - R) ** 2)), 5.2, 11.6, { pop: p, mouth: 0 });
  },
};
/** the neck between two bites of one food, along x: thick where it goes into them, thinner in the middle */
const link = (c) => (k) => { k.rod([-15, 0, -2], [15, 0, -2], 12.4, 12.4, c, EN); for (const s of [-1, 1]) k.ball([s * 13, 0, -2], [8, 16.6, 13], c, en({ k: 9 })); k.box([-34, 0, 0], [17, 30, 30], 1, c, { cut: 1, k: 2, mat: 3 }).box([34, 0, 0], [17, 30, 30], 1, c, { cut: 1, k: 2, mat: 3 }); };

/* hard poo. Pale: the sender's colour is multiplied in */
const crust = (k) => {
  const A = [240, 226, 204]; k.box([0, 0, 0], [29.4, 29.2, 16], 8, A, {}); for (const [x, y, r, q] of [[-17, 14, 12, 0], [13, 17, 12.6, 1], [16, -13, 13, 0], [-13, -15, 13.6, 1], [0, 2, 11, 0]]) k.ball([x, y, 9], [r, r * 0.92, 10], q ? [226, 208, 182] : A, { k: 3 });
  for (const p of [[[-30, 4], [-16, 2], [-7, 8]], [[-7, 8], [-2, 18], [-6, 31]], [[-7, 8], [2, -2], [5, -11]], [[5, -11], [18, -8], [31, -3]], [[5, -11], [-2, -20], [-1, -31]], [[12, -9], [16, 4], [12, 12]]]) k.coil([p[0][0], p[0][1], 17.6], [p[1][0], p[1][1], 20.4], [p[2][0], p[2][1], 17.6], 2.7, 2.1, [112, 88, 70], { cut: 1, k: 1.8 });
  for (const [x, y] of [[-21, -4], [20, 6], [-8, 23], [10, -23]]) k.ball([x, y, 18], [2.6, 1.8, 2], [150, 124, 100], { cut: 1, k: 1 }); };
/* a wombat's. In its own brown: not to be tinted */
const cube = (broken) => (k) => {
  const c = tone(ANIMALS.wombat.poo.color, 1.42), l = tone(c, 1.5), d = tone(c, 0.40); k.box([0, 0, 0], [29.6, 29.6, 16], 3.4, c, {}).box([0, 0, 13], [24, 24, 5], 2.4, tone(c, 1.16), { k: 0.8 });
  for (const [x, y, a] of [[-19, 18, 20], [18, 20, -40], [-20, -17, 70], [20, -19, 10], [2, 21, 0], [-3, -21, -12]]) k.rod([x - 4 * K(a * D), y - 4 * S(a * D), 17.6], [x + 4 * K(a * D), y + 4 * S(a * D), 17.6], 1.1, 0.8, l, { k: 0.5 });
  if (broken) { for (const p of [[[-31, 13], [-14, 17], [-4, 11]], [[-4, 11], [2, 20], [0, 32]], [[-4, 11], [8, 2], [7, -9]], [[7, -9], [20, -11], [32, -6]], [[7, -9], [-3, -18], [-6, -32]]]) k.coil([p[0][0], p[0][1], 18], [p[1][0], p[1][1], 19], [p[2][0], p[2][1], 18], 2.9, 2.3, d, { cut: 1, k: 0.8 });
    k.box([30, 30, 10], [9, 9, 16], 1, d, { cut: 1, k: 1, rot: [0, 0, 24] }).box([-30, -29, 10], [7, 8, 16], 1, d, { cut: 1, k: 1, rot: [0, 0, 40] }); }
  for (const s of [-1, 1]) { k.ball([s * 9.4, 2, 17.6], [4.8, 5, 2.6], EYE, EN).ball([s * 9.4 - 1.4, 3, 20], [1.4, 1.2, 0.8], C.snow, EN); if (!broken) k.box([s * 9.4, 6, 19], [6.2, 2.6, 2.6], 1.4, c, { k: 0.4 }); else k.rod([s * 14.6, 11, 19], [s * 5, 12.4, 19], 1.4, 1.4, d, EN); }
  if (broken) k.coil([-4, -9, 18.6], [0, -5, 19.6], [4, -9, 18.6], 1.3, 1.3, d, EN); else k.rod([-3.6, -7, 18.6], [3.6, -7, 18.6], 1.3, 1.3, d, EN); };

const eyes = (shut) => (k) => { for (const s of [-1, 1]) if (shut) k.coil([s * 17 - 12, 1, 0], [s * 17, -9, 3], [s * 17 + 12, 1, 0], 2.7, 2.7, EYE, EN); else k.ball([s * 17, 0, 0], [13.6, 15.4, 9], EYE, EN).ball([s * 17 - 4.4, 5.4, 7], [4.6, 5, 3], C.snow, EN).ball([s * 17 + 4.8, -6, 7], [2, 2, 1.4], C.snow, EN); };

export function biteOf(name) {
  const [a, b, c] = name.split('.');
  if (a === 'food' && FOOD[b]) { const f = BITE[b] || BITE.pea; return (k) => f(k, FOOD[b].color, c === 'pop'); }
  if (a === 'link' && FOOD[b]) return link(FOOD[b].color);
  if (a === 'crust') return crust; if (a === 'cube') return cube(b === 'cracked'); if (a === 'eyes') return eyes(b === 'shut');
  return a === 'ghost' ? (k) => k.ring([0, 0, 0], 22, 3, C.snow, EN) : null;
}
