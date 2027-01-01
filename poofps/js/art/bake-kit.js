// Shared by the three bake files: small modelling words on top of clay.js. Everything here counts in TEXELS (world units), y up. Not loaded by the game.
export const S = Math.sin, K = Math.cos, TAU = Math.PI * 2, D = Math.PI / 180, UP = [90, 0, 0];
export const EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o });
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dim = (c, t = 0.45) => mix(c, [40, 20, 50], t), pale = (c, t = 0.45) => mix(c, [255, 252, 244], t);
export const C = {
  white: [250, 244, 234], cream: [250, 232, 200], ink: [42, 28, 46], dark: [70, 50, 84], steel: [176, 188, 206], iron: [112, 124, 150], pink: [250, 130, 170], hot: [238, 60, 130], red: [228, 42, 44], orange: [250, 146, 50],
  yellow: [255, 210, 50], gold: [248, 184, 40], lime: [166, 218, 74], leaf: [84, 168, 66], forest: [48, 112, 62], mint: [150, 228, 202], aqua: [84, 212, 200], teal: [40, 160, 166], tealD: [24, 100, 120], sky: [150, 206, 248], blue: [76, 142, 226], navy: [44, 76, 160],
  lilac: [180, 146, 222], plum: [112, 74, 160], poo: [132, 80, 42], pooD: [92, 52, 28], pooL: [184, 126, 66], gas: [150, 200, 70], card: [214, 164, 104], cardD: [160, 108, 62], wood: [212, 144, 80], woodD: [156, 96, 52], skin: [248, 190, 182], peach: [255, 206, 170], brass: [250, 196, 70],
};
export const rnd = (i, j = 0, s = 0) => { const v = S(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const vary = (c, i, j, q = 0.1) => c.map((v) => v * (1 - q / 2 + q * rnd(i, j, 3)));
/** rows of tiles or bricks from (x0, y0), n by m. col(i, j): colour or null */
export function tiles(k, { x0 = 0, y0 = 0, n, m, tw, th, gap = 1.2, r = 1.6, z = 0, d = 2.4, stagger = 0, tilt = 1.6, q = 0.07, o = EN, col }) {
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let c = typeof col === 'function' ? col(i, j) : col; if (!c) continue; const a = (rnd(i, j, 1) - 0.5) * 2 * tilt, b = (rnd(i, j, 2) - 0.5) * 2 * tilt;
    k.box([x0 + (i + 0.5 + (j & 1) * stagger) * tw, y0 + (j + 0.5) * th, z], [tw / 2 - gap / 2, th / 2 - gap / 2, d], r, vary(c, i, j, q), { ...o, rot: [a, b, 0] }); }
  return k;
}
const P = { A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.36, 0.8, 0.36]], C: [[1, 0.9, 0.3, 1], [0.3, 1, 0, 0.6], [0, 0.6, 0, 0.4], [0, 0.4, 0.3, 0], [0.3, 0, 1, 0.1]], D: [[0, 0, 0, 1], [0, 1, 0.6, 1], [0.6, 1, 1, 0.5], [1, 0.5, 0.6, 0], [0.6, 0, 0, 0]], E: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0.5, 0.8, 0.5]], F: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0.5, 0.8, 0.5]], H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]], I: [[0.5, 0, 0.5, 1]], L: [[0, 1, 0, 0], [0, 0, 1, 0]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], O: [[0.3, 1, 0.7, 1], [0.7, 1, 1, 0.6], [1, 0.6, 1, 0.4], [1, 0.4, 0.7, 0], [0.7, 0, 0.3, 0], [0.3, 0, 0, 0.4], [0, 0.4, 0, 0.6], [0, 0.6, 0.3, 1]], P: [[0, 0, 0, 1], [0, 1, 0.8, 1], [0.8, 1, 1, 0.75], [1, 0.75, 0.8, 0.45], [0.8, 0.45, 0, 0.45]], S: [[1, 0.9, 0.5, 1], [0.5, 1, 0, 0.78], [0, 0.78, 1, 0.26], [1, 0.26, 0.5, 0], [0.5, 0, 0, 0.1]], T: [[0, 1, 1, 1], [0.5, 1, 0.5, 0]], U: [[0, 1, 0, 0.3], [0, 0.3, 0.5, 0], [0.5, 0, 1, 0.3], [1, 0.3, 1, 1]], W: [[0, 1, 0.25, 0], [0.25, 0, 0.5, 0.7], [0.5, 0.7, 0.75, 0], [0.75, 0, 1, 1]], X: [[0, 0, 1, 1], [0, 1, 1, 0]] };
/** letters of rolled clay, the middle at x, their feet at y */
export function word(k, s, x, y, z, w, h, gap, r, col, o = EN) { const W = (c) => (c === 'I' ? w * 0.3 : w), all = [...s].reduce((a, c) => a + W(c) + gap, -gap); let u = x - all / 2; for (const c of s) { const q = W(c); for (const [a, b, e, f] of P[c] || []) k.rod([u + (c === 'I' ? 0.5 : a) * q, y + b * h, z], [u + (c === 'I' ? 0.5 : e) * q, y + f * h, z], r, r, col, o); u += q + gap; } return k; }
/** lines through points, rods */
export const stroke = (k, pts, r, col, o = EN, z = 0) => { for (let i = 1; i < pts.length; i++) k.rod([pts[i - 1][0], pts[i - 1][1], pts[i - 1][2] ?? z], [pts[i][0], pts[i][1], pts[i][2] ?? z], r, r, col, o); return k; };
/** our own poop: three rolls and a tip. s: half its width */
export function heap(k, x, y, z, s, col = C.poo, o = {}) { const q = s / 17; k.rod([x - 13 * q, y + 5 * q, z], [x + 13 * q, y + 5 * q, z], 6.4 * q, 6.4 * q, col, en({ k: 1.2 * q, ...o })).rod([x - 8 * q, y + 14 * q, z], [x + 8 * q, y + 14 * q, z], 5.8 * q, 5.8 * q, col, en({ k: 1.2 * q, ...o })).rod([x - 3 * q, y + 22 * q, z], [x + 3.4 * q, y + 22 * q, z], 5 * q, 4.4 * q, col, en({ k: 1.2 * q, ...o })).coil([x, y + 25 * q, z], [x + 4 * q, y + 30 * q, z], [x + 1 * q, y + 33 * q, z], 3.6 * q, 1 * q, col, en({ k: 1.2 * q, ...o })); return k; }
export const eyes = (k, x, y, z, e, u) => { for (const s of [-1, 1]) k.ball([x + s * e, y, z], [u, u * 1.15, u * 0.6], C.ink, EN).ball([x + s * e - u * 0.3, y + u * 0.4, z + u * 0.5], [u * 0.36, u * 0.36, u * 0.25], [255, 255, 255], EN); return k; };
export const smile = (k, x, y, z, w, r, col = C.ink) => k.coil([x - w, y, z], [x, y - w * 1.1, z], [x + w, y, z], r, r, col, EN);
/** a box whose four walls stand round a hole */
export const frame = (k, x, y, w, h, r, z, col, o = EN) => { const a = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]; return stroke(k, a, r, col, o, z); };
/** key shapes: red square, yellow triangle, blue circle (so nobody needs the colours) */
export function badge(k, key, x, y, z, s, col, d = 2, o = EN) {
  if (key === 'red') k.box([x, y, z], [s, s, d], 1.2, col, o); else if (key === 'blue') k.disc([x, y, z], s * 1.12, d, 1.2, col, o);
  else { const a = [x, y + s * 1.25], b = [x - s * 1.25, y - s * 0.9], c = [x + s * 1.25, y - s * 0.9], r = s * 0.28; for (let i = 0; i < 9; i++) { const t = i / 9, m = (p, q) => p.map((v, j) => v + (q[j] - v) * t), l = m(b, a), e = m(c, a); k.rod([l[0] + r * 0.7, l[1] + r, z], [e[0] - r * 0.7, e[1] + r, z], r, r, col, { ...o, k: 0.6 }); } stroke(k, [a, b, c, a].map((p) => [p[0] * 0.9 + x * 0.1, p[1] * 0.9 + y * 0.1]), r, col, { ...o, k: 0.6 }, z); }
  return k;
}
export const KEYC = { red: [236, 44, 44], yellow: [255, 212, 36], blue: [60, 120, 226] };
