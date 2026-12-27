// Skid Marks: the villains. Ten cleaners and four bosses: things, not people, each with a small cross face. name -> a function of the clay.
// Each comes twice (`e.soap`, `e.soap.b`: in the act), a boss three times (.b attacking, .c hurt and raging). Modelled looking straight at us, y up from the floor,
// z toward us; index.js turns them round to their right (YAW) and tips them so that they are seen from above, as the floor is.
import { C, EN, en } from './clay.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2, UP = [90, 0, 0];
const INK = [38, 24, 34], MAW = [58, 14, 30], TONGUE = [240, 96, 132], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dark = (c, t = 0.45) => mix(c, [30, 12, 34], t);
/** how far each is turned to the right, degrees */
export const YAW = { soap: 24, roll: 9, sponge: 22, spray: 9, brush: 8, mop: 7, duck: 48, robovac: 14, freshener: 9, bleach: 18 };      // the round ones less: their faces slip out of sight
export const BOSS_YAW = { plunger: 16, sponge: 16, washer: 20, vacuum: 14 };

/** A cross face. x, y: between the eyes; z(x, y): how far forward the skin is there (or a number); u: an eye's radius; e: how far each is from the middle.
    brow: its colour; tilt: how cross (1); mouth: frown, teeth, yell, o, puff, wavy, 0; low: how far down the mouth is, w: how wide; red: eyes of somebody who has had enough; hurt: one eye is shut */
export function cross(k, x, y, z, u, e, o = {}) {
  const zf = typeof z === 'function' ? z : () => z, at = (a, b, m = 0) => [x + a, y + b, zf(x + a, y + b) + m], bc = o.brow || INK, tl = o.tilt ?? 1, wide = o.wide || 1;
  for (const s of [-1, 1]) {
    if (o.hurt && s < 0) { k.rod(at(s * e - u * 0.8, u * 0.5, u * 0.3), at(s * e + u * 0.6, 0, u * 0.4), u * 0.26, u * 0.26, INK, EN).rod(at(s * e - u * 0.8, -u * 0.6, u * 0.3), at(s * e + u * 0.6, 0, u * 0.4), u * 0.26, u * 0.26, INK, EN); }
    else k.ball(at(s * e, 0, -u * 0.1), [u * wide, u * 1.12 * wide, u * 0.62], o.red ? [255, 214, 190] : C.snow, EN).ball(at(s * e + u * 0.26, -u * 0.08, u * 0.40), [u * 0.54, u * 0.62, u * 0.30], o.red ? [200, 24, 40] : INK, { mat: 1 }).ball(at(s * e + u * 0.10, u * 0.2, u * 0.66), u * 0.17, C.snow, EN);
    k.coil(at(s * (e - u * 0.95), u * (0.42 - 0.30 * tl), u * 0.55), at(s * e, u * (0.92 + 0.06 * tl), u * 0.85), at(s * (e + u * 1.15), u * (1.05 + 0.55 * tl), u * 0.35), u * 0.36, u * 0.30, bc, en({ k: u * 0.1 }));
  }
  const m = o.mouth ?? 'frown'; if (!m) return; const my = -u * (o.low || 1.9), w = u * (o.w || 1), r = u * 0.24, mx = u * 0.12;
  if (m === 'frown') k.coil(at(mx - w, my - u * 0.34, 0.2), at(mx, my + u * 0.62, 0.8), at(mx + w, my - u * 0.34, 0.2), r, r, INK, EN);
  else if (m === 'wavy') { for (let i = 0; i < 4; i++) { const a = mx - w + i * w * 0.5; k.coil(at(a, my, 0.3), at(a + w * 0.25, my + (i % 2 ? -1 : 1) * u * 0.6, 0.6), at(a + w * 0.5, my, 0.3), r, r, INK, EN); } }
  else if (m === 'o') k.ball(at(mx, my, -u * 0.05), [w * 0.62, w * 0.72, u * 0.4], MAW, EN);
  else if (m === 'puff') { k.ring(at(mx, my, u * 0.2), w * 0.36, u * 0.26, o.lip || bc, EN).ball(at(mx, my, u * 0.2), [w * 0.3, w * 0.3, u * 0.2], MAW, EN); for (const s of [-1, 1]) k.ball(at(mx + s * w * 1.25, my + u * 0.15, -u * 0.4), [u * 0.85, u * 0.8, u * 0.9], o.cheek || TONGUE, en({ k: u * 0.3 })); }
  else if (m === 'teeth') { k.box(at(mx, my, 0), [w * 1.05, u * 0.62, u * 0.42], u * 0.4, INK, EN); const n = Math.max(3, Math.round(w / u * 2.4)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(at(mx + (i - (n - 1) / 2) * w * 1.8 / n, my + s * u * 0.25, u * 0.34), [w * 0.8 / n, u * 0.20, u * 0.16], u * 0.09, C.snow, EN); }
  else if (m === 'yell') { const h = u * (o.h || 1); k.ball(at(mx, my, -u * 0.15), [w, h, u * 0.5], MAW, EN).ball(at(mx, my - h * 0.5, u * 0.18), [w * 0.6, h * 0.36, u * 0.3], TONGUE, en({ k: 0.4 })); const n = Math.max(3, Math.round(w / u * 2)); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * w * 1.3 / n; k.box(at(mx + a, my + h * 0.72 * Math.sqrt(Math.max(0.1, 1 - (a / w) ** 2)), u * 0.28), [w * 0.52 / n, u * 0.26, u * 0.16], u * 0.09, C.snow, EN); } }
}
const cyl = (R, cz = 0) => (x) => cz + Math.sqrt(Math.max(R * R * 0.1, R * R - x * x));
const egg = (rx, ry, rz, cy, cz = 0) => (x, y) => cz + rz * Math.sqrt(Math.max(0.08, 1 - (x / rx) ** 2 - ((y - cy) / ry) ** 2));
const suds = (k, list, o = { k: 1.2 }) => { for (const [x, y, z, r] of list) k.ball([x, y, z], [r, r * 0.92, r], C.foam, en(o)); };
const plaster = (k, x, y, z, a, s, col = [246, 206, 160]) => { for (const q of [a, a + 80]) k.box([x, y, z], [13 * s, 4.4 * s, 1.6 * s], 1.6 * s, col, { rot: [0, 0, q] }); };

/** a fat oval bath sponge, coral (pink was lost on the pink mess), lumpy, full of big holes no two alike, with a plum scouring pad on its head like a flat cap. s: 1 the small one; flat: soaked and squashed; torn: it has had a bad day */
function bathSponge(k, s, flat, torn) {
  const P = torn ? [222, 92, 52] : [248, 132, 74], Q = [112, 50, 118], w = (flat ? 38 : 35.5) * s, h = (flat ? 19 : 21) * s, d = 21.5 * s, f = egg(w, h, d, h);
  k.ball([0, h, 0], [w, h, d], P, { k: 2 * s }); for (const [x, y, z, r] of [[-0.66, 1.0, 0, 12.6], [0.68, 1.04, 0, 12.4], [-0.3, 1.36, 0, 12], [0.34, 1.34, 0, 12]]) k.ball([x * w, y * h, z * d], [r * s, r * s, r * s], P, { k: 8 * s });
  k.box([0, -20 * s, 0], [60 * s, 20.6 * s, 60 * s], 1, P, { cut: 1, k: 3 * s });
  for (const [x, y, a, b] of [[-0.70, 1.06, 5.4, 4.2], [-0.58, 0.50, 3.6, 4.4], [-0.36, 1.42, 4.2, 2.8], [0.68, 1.22, 4, 5.2], [0.70, 0.62, 5, 3.4], [0.40, 0.22, 3.4, 2.2], [-0.26, 0.24, 2.6, 1.8], [0.26, 1.50, 3, 2.2], [-0.86, 0.72, 2.2, 3], [0.88, 0.92, 1.8, 2.6], [-0.44, 0.92, 2, 1.6], [0.06, 1.42, 1.7, 1.4]]) k.ball([x * w, y * h, f(x * w, y * h) + 1.2 * s], [a * s, b * s, 6 * s], dark(P, 0.5), { cut: 1, k: 1 * s, rot: [0, 0, x * 60] });
  for (const [x, y, r] of [[-1.0, 1.12, 4], [1.0, 1.0, 4.4], [-0.90, 0.40, 3.4], [0.86, 0.38, 3]]) k.ball([x * w, y * h, 5 * s], [r * s, r * 1.1 * s, 9 * s], dark(P, 0.35), { cut: 1, k: 1.4 * s });      // and some at the rim, so that the outline is a sponge's too
  if (torn) k.ball([w * 0.98, h * 1.5, 4 * s], [9 * s, 10 * s, 20 * s], P, { cut: 1, k: 3 * s });
  k.on([-9 * s, h * 1.86, -1 * s], [2, 0, 15]); k.ball([0, 0, 0], [21 * s, 4.6 * s, 17 * s], Q, { k: 1 * s }).ball([-8 * s, 1.6 * s, 0], [13 * s, 5 * s, 12 * s], Q, { k: 3 * s }).ring([0, -1 * s, 0], 18.6 * s, 1.5 * s, [150, 84, 154], { rot: UP, k: 0.6 * s }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 5 * Math.sqrt(i + 0.6) * s; k.ball([K(a) * r, (5.2 - 0.006 * (r / s) ** 2 - 0.09 * K(a) * r / s) * s, S(a) * r * 0.9], [2.4 * s, 1 * s, 2.4 * s], [146, 78, 150], { k: 0.8 * s }); } k.on();
}

const E = {
  soap(k, b) { const M = [70, 196, 188];
    if (b) k.on([0, 0, 0], [0, 0, 9]);
    k.box([0, 16, 0], b ? [26, 13.5, 13] : [23.5, 15, 13.5], b ? 11 : 11.5, M, EN).ring([0, b ? 29 : 30.6, 0], 9.5, 1.3, dark(M, 0.12), { rot: UP, mat: 3, sq: 1, k: 0.8 });
    suds(k, b ? [[-22, 28, -2, 7], [-27, 20, 3, 6], [-13, 32, -3, 7.5], [-31, 9, 4, 6], [-3, 32, -4, 5]] : [[-14, 32, -3, 7], [-5, 35, -4, 8], [5, 33, -4, 6], [-21, 26, 1, 5]]);
    cross(k, 5, 19, 13.2, b ? 6 : 5.6, 8.6, b ? { mouth: 'teeth', w: 1.35, low: 1.95, tilt: 1.35 } : { low: 1.9 }); k.on(); },
  roll(k, b) { const P = [250, 247, 240], Q = [214, 206, 208];
    k.disc([0, 20, 0], 17.5, 19.5, 3, P, { rot: UP, mat: 14 }).disc([0, 40, 0], 6.4, 8, 1, C.choc, { rot: UP, cut: 1, k: 0.8 }).ring([0, 38.6, 0], 6.8, 1.5, C.caramel, { rot: UP }).ring([0, 39.4, 0], 12, 0.6, Q, { rot: UP, cut: 1, k: 1.2 });
    if (b) k.coil([-12, 30, 9], [-30, 40, 8], [-26, 14, 4], 2, 2, P, { k: 1 }).box([-22, 26, 6], [9, 10, 1.4], 1.2, P, { rot: [0, 20, 28], k: 2, mat: 14 }).box([-29, 41, 4], [6, 7, 1.3], 1, P, { rot: [0, 24, -24], k: 3, mat: 14 });
    else k.box([-17, 7.5, 9], [7, 8, 1.4], 1.2, P, { rot: [14, -20, 12], k: 2, mat: 14 }).box([-22, 1.8, 13], [8, 1.3, 7], 1.2, P, { rot: [0, -14, 6], k: 2, mat: 14 });
    for (let i = -2; i < 3; i++) k.ball([i * 5.4, 6.4, cyl(17.8)(i * 5.4)], [0.8, 0.8, 1], Q, { cut: 1, k: 0.4 });
    cross(k, -0.6, 25, cyl(17.5), b ? 7 : 6.7, 7.4, b ? { mouth: 'yell', w: 0.95, h: 0.8, low: 1.75, tilt: 1.4 } : { low: 1.75, w: 0.9 }); },
  sponge(k, b) { bathSponge(k, 1, b); const h = b ? 19 : 21;      // an oval one, for the bath
    if (b) k.ball([0, 4, 1], [40, 6, 24], [128, 78, 40], en({ k: 5 })).ball([-37, 3, 8], [8, 3, 7], [120, 74, 36], en({ k: 3 })).ball([38, 3, 6], [7, 3, 6], [120, 74, 36], en({ k: 3 }));
    cross(k, 2, h - 1, egg(b ? 39 : 36, b ? 19 : 21, 22, h), 5.4, 8.2, b ? { mouth: 'puff', w: 1.1, low: 1.75, cheek: [255, 184, 120], brow: [84, 26, 74] } : { low: 1.8, w: 1.1, brow: [84, 26, 74] }); },
  spray(k, b) { const B = [62, 142, 214], R = [236, 74, 52]; k.on([b ? -3 : 0, 0, 0], [0, 0, b ? 13 : 0]);
    k.coil([0, 17, 0], [0, 36, 0], [0, 56, 0], 17, 7, B, en({ k: 2 })).box([0, -20, 0], [40, 21, 40], 1, B, { cut: 1, k: 3, mat: 3 }).disc([0, 59, 0], 8, 4.4, 1.6, C.white, en({ rot: UP }));
    k.box([3, 71, 0], [13, 6.8, 7], 4, R, EN).box([-9, 67, 0], [5, 7, 6], 3, R, en({ k: 2 })).rod([15, 73, 0], [22, 73, 0], 4.2, 3.4, C.white, EN).coil([9, 66, 0], b ? [10, 58, 0] : [15, 60, 0], b ? [8, 52, 0] : [17, 51, 0], 3, 2.4, R, en({ k: 1.5 }));
    if (b) k.ball([27, 75, 2], [3.4, 3, 3], C.shell, EN).ball([32, 70, 2], [2.4, 2.4, 2.4], C.shell, EN).ball([32, 79, 2], [2.8, 2.6, 2.4], C.shell, EN);
    k.ball([-9, 12, 13], [3, 7, 2], mix(B, C.snow, 0.55), en({ k: 1.5 }));
    cross(k, 2, 29, (x, y) => cyl(17 - Math.max(0, y - 17) * 0.24)(x), 5.6, 7, b ? { mouth: 'puff', w: 1, low: 2, cheek: [120, 180, 236], tilt: 1.3 } : { low: 1.9, w: 0.95 }); k.on(); },
  brush(k, b) { const L = [164, 116, 188], Q = [206, 168, 222]; k.on([b ? -7 : 0, 0, 0], [0, 0, b ? -17 : 5]);
    k.ball([0, 22, 0], [15.5, 18, 15.5], L, {}); const n = 13; for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5) / n * TAU, p = [-48, -14, 18, 48][j] * D, l = b ? 1.38 : 1.2, x = S(a) * K(p), y = S(p), z = K(a) * K(p); if (z < -0.5) continue; if (z > 0.42 && j > 0) continue; k.rod([x * 12, 22 + y * 14, z * 12], [x * 19 * l * (b ? 1 + 0.12 * (i % 2) : 1), Math.max(2, 22 + y * 22 * l), z * 18 * l], 3, 1.7, i % 2 ? Q : L, { k: 1 }); }
    k.rod([0, 36, 0], [0, 48, 0], 6.4, 4.6, C.white, en({ k: 2 })).rod([0, 46, 0], [0, 86, 0], 4, 4, C.white, EN).ring([0, 92, 0], 5.6, 2.8, C.white, EN).ring([0, 48, 0], 4.8, 2, C.pink, en({ rot: UP }));
    cross(k, 0, 25, egg(19, 21, 19.4, 22), 7.8, 8.6, b ? { mouth: 'teeth', w: 1.5, low: 2, tilt: 1.5, red: 1, brow: [70, 24, 76] } : { low: 1.9, brow: [70, 24, 76] }); k.on(); },
  mop(k, b) { const A = [246, 224, 172], B = [230, 196, 134]; const n = 15, sw = b ? 13 : 0;
    k.rod([b ? 4 : -2, 50, -2], [b ? 26 : -17, 112, -10], 4.4, 4, C.wal, { mat: 8 }).ball([b ? 26 : -17, 113, -10], [5.6, 5.6, 5.6], C.red, EN).ball([0, 30, 0], [21, 22, 15], B, {});
    for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 232 - 116) * D, x = S(a), z = K(a), far = 1 + 0.14 * S(i * 2.7); k.coil([x * 8, 50, z * 6], [x * 33 * far - sw * 0.4, 44, z * 25 * far], [x * 38 * far - sw, 4 + 2 * (i % 2), z * 27 * far + 1], 4.6, 5.6, i % 2 ? A : B, { k: 1.4 }); }
    k.box([0, 53, 0], [14, 6.4, 8.4], 4, C.red, EN).ball([-8, 54, 8], [2.2, 2.2, 1.6], C.gold, EN).ball([8, 54, 8], [2.2, 2.2, 1.6], C.gold, EN);
    cross(k, 1, 31, 27, 7, 9.4, b ? { mouth: 'yell', w: 1.35, h: 0.95, low: 2.0, tilt: 1.4, brow: [120, 70, 40] } : { low: 1.9, w: 1.1, brow: [120, 70, 40] }); },
  duck(k, b) { const Y = [253, 196, 30], O = [240, 104, 32]; k.on([0, 0, 0], [b ? -10 : 0, 0, 0]);
    k.ball([0, 15, -2], [17, 13.4, 22], Y, EN).coil([0, 17, -18], [0, 22, -27], [0, 32, -28], 9, 2.6, Y, en({ k: 5 })).ball([0, 36, 7], [14, 13.4, 13.6], Y, en({ k: 3.4 })).box([0, -20, 0], [40, 21, 60], 1, Y, { cut: 1, k: 3, mat: 3 });
    for (const s of [-1, 1]) k.ball([s * 15.4, b ? 22 : 18, -4], [4, 7, 12], [240, 166, 24], en({ rot: [b ? -34 : -12, 0, s * (b ? -30 : 0)], k: 1.4 }));
    k.ball([0, b ? 33.6 : 32.4, 21], [8, 2.8, 8.4], O, en({ k: 0.8, rot: [b ? -16 : 0, 0, 0] })).ball([0, b ? 26.6 : 29.4, 19.6], [6.4, 2.2, 6.8], dark(O, 0.2), en({ k: 0.6, rot: [b ? 20 : 4, 0, 0] })); if (b) k.ball([0, 29.6, 18], [5.6, 3, 6], MAW, EN);
    k.coil([0, 48, 6], [-1, 55, 6], [3, 56, 9], 3, 1.2, Y, en({ k: 2 })).coil([2, 48, 4], [4, 54, 3], [8, 53, 4], 2.4, 1, Y, en({ k: 2 }));
    cross(k, 0, 39.4, egg(14, 13.4, 13.6, 36, 7), 4.8, 6.8, { mouth: 0, tilt: b ? 1.6 : 1.1, wide: b ? 1.1 : 1, brow: [120, 56, 20] }); k.on(); },
  robovac(k, b) { const B = [70, 66, 88], L = [112, 106, 134]; k.disc([0, 10.6, 0], 37, 8.6, 5, B, en({ rot: UP })).disc([0, 19.4, -3], 25, 2, 1.8, L, en({ rot: UP })).ring([0, 20.6, -3], 25, 1.5, C.mint, en({ rot: UP })).ring([0, 5, 0], 37, 2.4, INK, { rot: UP });
    k.disc([0, 22, -10], 7, 2.2, 1.6, b ? C.red : C.teal, en({ rot: UP })).ball([0, 24.4, -10], [3.4, 1.8, 3.4], b ? [255, 120, 90] : C.mint, EN); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.rod([s * 26, 4, 22], [s * (36 + i * 3), 1.6, 31 - i * 7], 1.5, 0.9, C.gold, { k: 0.5 });
    for (const s of [-1, 1]) k.ball([s * 12, 19, 19], [9.6, 8.4, 8.6], B, en({ k: 2 }));
    cross(k, 0, 21.4, (x, y) => 24 + (19 - y) * 0.3, 6.8, 11.6, { mouth: 0, red: b, tilt: b ? 1.4 : 1, brow: b ? C.red : [30, 22, 40] });
    if (b) { k.box([0, 8, 34], [20, 5, 5], 4, MAW, EN); for (let i = -3; i < 4; i++) k.box([i * 5.2, 10.6, 38.6], [1.9, 2.4, 1.6], 0.8, C.snow, EN); } else k.coil([-13, 6.6, 35.6], [0, 13, 40], [13, 6.6, 35.6], 1.8, 1.8, C.snow, EN); },
  freshener(k, b) { const G = [142, 194, 68], P = C.pink; k.disc([0, 30, 0], 17, 29, 5, G, en({ rot: UP })).ring([0, 4, 0], 16, 2.2, C.chrome, en({ rot: UP })).ring([0, 57, 0], 15.4, 2.4, C.chrome, en({ rot: UP })).ball([0, 58, 0], [14, 9, 14], C.chrome, EN);
    k.disc([0, b ? 69 : 73, 0], 9, b ? 6 : 9, 3, P, en({ rot: UP })).rod([5, b ? 71 : 77, 3], [11, b ? 71 : 77, 5], 3, 2.6, C.white, EN).ball([0, b ? 76 : 83, 0], [6, 2.6, 6], mix(P, C.snow, 0.3), en({ k: 1 }));
    if (b) for (const [x, y, z, r] of [[21, 74, 6, 7], [29, 81, 4, 8.4], [20, 86, 2, 7], [31, 70, 4, 5]]) k.ball([x, y, z], [r, r, r * 0.8], [252, 214, 232], { k: 3 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; k.ball([K(a) * 6.4 - 2, 13.6 + S(a) * 6.4, cyl(17)(K(a) * 6.4)], [4, 4, 1.8], C.white, en({ k: 0.4 })); } k.ball([-2, 13.6, 18], [3.4, 3.4, 2], C.gold, EN);
    cross(k, 2, 42, cyl(17), 5.6, 7, b ? { mouth: 'puff', w: 1, low: 2, cheek: [206, 226, 96] } : { low: 1.95, mouth: 'wavy', w: 0.95 }); },
  bleach(k, b) { const B = [48, 84, 190], W = C.white; k.on([b ? -4 : 0, 0, 0], [0, 0, b ? 14 : 0]);
    k.box([2, 33, 0], [26, 32, 18], 11, B, EN).coil([2, 58, 0], [3, 70, 0], [8, 80, 0], 21, 8, B, en({ k: 6 })).coil([-10, 74, 0], [-34, 78, 0], [-25, 42, 0], 6, 6.6, B, en({ k: 3 })).box([0, -20, 0], [60, 21, 40], 1, B, { cut: 1, k: 2, mat: 3 });
    if (b) k.ball([10, 90, 0], [9, 7, 8], [214, 236, 252], en({ k: 3 })).ball([22, 95, 2], [5, 5, 5], [214, 236, 252], EN).ball([4, 100, 0], [4, 4.6, 4], [214, 236, 252], EN).coil([10, 86, 0], [24, 86, 4], [22, 70, 6], 5, 3, [214, 236, 252], en({ k: 2 }));
    else k.disc([9, 88, 0], 10, 6.6, 2.6, C.red, en({ rot: [90, 0, 0] })).ring([9, 83, 0], 9.4, 1.8, dark(C.red, 0.25), en({ rot: UP }));
    k.plate([2, 16, 17], [19, 11.5, 2], 4, 1.5, W, EN).ball([2, 13.6, 19.4], [5, 5, 1.6], C.teal, EN).coil([2, 15, 19.4], [2, 19, 19.4], [2.4, 23, 19.4], 3.4, 0.7, C.teal, en({ k: 1 }));
    cross(k, 4, 46, 18, 7.4, 10, b ? { mouth: 'yell', w: 1.1, h: 0.62, low: 1.75, tilt: 1.5 } : { low: 1.8, mouth: 'teeth', w: 0.95 }); k.on(); },
};
const holes = (k, list, z, col) => { for (const [x, y, r] of list) k.ball([x, y, z], [r, r * 1.1, 7], col, { cut: 1, k: 1.6 }); };
const B = {
  plunger(k, m) { const hurt = m === 'c', act = m === 'b', R = hurt ? [196, 30, 44] : [226, 44, 42], up = act ? 14 : 0;
    k.coil([0, 112 + up, 0], [0, 78 + up, 0], [0, 30, 0], 30, act ? 60 : 64, R, en({ k: 6 })).box([0, -40, 0], [120, 42 + up * 0.7, 120], 1, R, { cut: 1, k: 3, mat: 3 }).ring([0, 12 + up * 0.7, 0], act ? 68 : 66, 11.5, R, en({ rot: UP, k: 4 })).ring([0, 98 + up, 0], 38, 5, dark(R, 0.18), en({ rot: UP, k: 3 })).ring([0, 112 + up, 0], 30, 5, dark(R, 0.18), en({ rot: UP, k: 3 }));
    if (act) k.disc([0, 8, 0], 58, 10, 4, MAW, en({ rot: UP }));
    if (hurt) k.rod([0, 134, 0], [3, 178, 0], 12, 11.4, C.caramel, { mat: 8 }).rod([5, 182, 0], [30, 244, -4], 11, 11, C.caramel, { mat: 8 }).ring([3, 170, 0], 12, 4.6, [236, 232, 220], { rot: UP }).ring([5, 180, 0], 12, 4.8, [236, 232, 220], { rot: [90, 0, 0] }).ring([8, 190, 0], 12, 4.6, [236, 232, 220], { rot: [90, 24, 0] }).ball([31, 248, -4], [15, 14, 15], C.gold, EN);
    else k.rod([0, 134 + up, 0], [act ? -10 : 0, 246, 0], 12, 11, C.caramel, { mat: 8 }).ball([act ? -10 : 0, 250, 0], [15.6, 15, 15.6], C.gold, EN);
    k.ring([0, 136 + up, 0], 17, 6, C.gold, en({ rot: UP })); for (let i = 0; i < 5; i++) { const a = (i - 2) * 38 * D; k.coil([S(a) * 18, 138 + up, K(a) * 18], [S(a) * 20, 148 + up, K(a) * 20], [S(a) * 22, 158 + up, K(a) * 22], 5.4, 1.6, C.gold, en({ k: 2 })); }      // he thinks he is the king of the bathroom
    k.coil([-44, 56 + up, 40], [-40, 82 + up, 38], [-26, 100 + up, 32], 3, 5, mix(R, C.snow, 0.5), en({ k: 2 })); if (hurt) { plaster(k, 36, 88, 38, 20, 1.1); plaster(k, -44, 40, 54, -30, 1); }
    cross(k, 4, 80 + up, (x, y) => cyl(68 - Math.max(0, y - up - 24) * 0.36)(x), 14.5, 20, act ? { mouth: 'yell', w: 1.8, h: 1.25, low: 2.35, tilt: 1.5 } : hurt ? { mouth: 'teeth', w: 1.7, low: 2.15, hurt: 1, tilt: 1.4, red: 1 } : { mouth: 'frown', w: 1.4, low: 2.2 }); },
  sponge(k, m) { const hurt = m === 'c', act = m === 'b', BR = [116, 70, 34], h = act ? 60 : 66, f = egg(act ? 118 : 111, h, 68, h);
    bathSponge(k, 3.1, act, hurt);
    if (act || hurt) { k.ball([0, 12, 3], [act ? 122 : 112, act ? 22 : 14, 74], BR, en({ k: 14 })); for (const [x, l] of [[-74, 22], [-40, 34], [36, 26], [80, 30]]) k.rod([x, 16, f(x, 30) - 2], [x, 26 + l, f(x, 26 + l) - 3], 9, 5, BR, en({ k: 7 })); k.ball([-112, 5, 24], [24, 6, 18], BR, en({ k: 6 })).ball([114, 5, 20], [24, 6, 18], BR, en({ k: 6 })); }
    if (hurt) { plaster(k, -62, 88, f(-62, 88) + 1, 12, 1.4); for (const y of [54, 67, 80]) k.rod([70, y, f(70, y) + 1], [88, y + 4, f(88, y + 4) + 1], 2.4, 2.4, INK, EN); }
    cross(k, 6, h - 2, f, 16.5, 25, { brow: [84, 26, 74], ...(act ? { mouth: 'puff', w: 1.3, low: 1.9, cheek: [255, 184, 120], tilt: 1.3 } : hurt ? { mouth: 'yell', w: 1.9, h: 1, low: 2.05, tilt: 1.6, red: 1 } : { mouth: 'teeth', w: 1.7, low: 1.95 }) }); },
  washer(k, m) { const hurt = m === 'c', act = m === 'b', O = hurt ? [214, 72, 40] : [238, 120, 48], W = C.white; if (act) k.on([0, 0, 0], [0, 0, -4]);
    k.box([0, 118, 0], [90, 106, 62], 20, O, EN).box([0, 226, 0], [94, 10, 66], 8, W, EN).box([0, 186, 58], [82, 26, 8], 9, W, EN); for (const s of [-1, 1]) k.box([s * 62, 8, 20], [16, 9, 30], 5, dark(O, 0.5), EN);
    k.ring([0, 88, 62], 56, 11, W, EN).disc([0, 88, 66], 47, 26, 4, MAW, { cut: 1, k: 3, mat: 3 }).disc([0, 88, 44], 48, 6, 2, MAW, EN);
    suds(k, [[-28, 62, 58, 17], [-8, 54, 64, 19], [15, 57, 62, 18], [33, 67, 56, 14], [-37, 80, 54, 12], ...(act ? [[-34, 44, 72, 19], [0, 38, 82, 23], [30, 40, 76, 20], [-16, 22, 86, 22], [20, 18, 88, 21], [46, 20, 72, 16], [-46, 18, 74, 17]] : [])], { k: 5 });
    k.coil([6, 74, 66], [14, 62, 90], [act ? 40 : 18, act ? 46 : 36, 84], 13, 12, C.pink, { k: 2 }).ball([act ? 48 : 24, act ? 42 : 28, 84], [17, 11, 10], C.pink, { k: 5, rot: [0, 0, -14] }).ring([9, 69, 78], 12.6, 3.6, W, { rot: [40, 20, 0] });      // his tongue is somebody's sock
    for (let i = 0; i < 7; i++) { const a = (i / 6 * 150 + 15) * D; k.box([K(a) * 43, 88 + S(a) * 43, 66], [6, 7, 4], 2.6, C.snow, en({ rot: [0, 0, a / D - 90] })); }
    k.disc([64, 190, 66], 8, 5, 2, C.teal, EN).box([-62, 190, 66], [12, 7, 4], 3, C.gold, EN);
    if (hurt) { k.ball([-92, 130, 40], [16, 32, 36], O, { cut: 1, k: 8, mat: 3 }); plaster(k, 66, 146, 62, 16, 1.4); plaster(k, -64, 34, 62, -20, 1.2); for (const [x, y, r] of [[-40, 252, 15], [-20, 264, 18], [4, 254, 13]]) k.ball([x, y, -10], [r, r, r * 0.8], [110, 96, 112], { k: 5 }); }
    cross(k, 4, 186, 68, 17.5, 25, { mouth: 0, tilt: hurt || act ? 1.6 : 1.1, red: hurt, hurt: hurt, brow: dark(O, 0.62) }); k.on(); },
  vacuum(k, m) { const hurt = m === 'c', act = m === 'b', T = [24, 104, 116], P = hurt ? [196, 34, 96] : [226, 48, 120], lift = act ? 16 : 0;
    k.rod([-10, 230, -30], [-26, 322, -44], 9, 8, C.chrome, EN).rod([-26, 318, -44], [6, 334, -40], 10, 10, INK, en({ k: 3 })).coil([60, 110, -10], [118, 170, -10], [34, 250, -26], 9, 9, dark(P, 0.5), EN);
    k.ball([-4, 190, -14], act ? [82, 92, 56] : [72, 88, 48], P, { k: 3 }).coil([-8, 262, -22], [-10, 280, -26], [-14, 292, -28], 26, 12, P, { k: 10 }).ring([-10, 276, -26], 18, 5, C.gold, en({ rot: [70, 0, 0] })); for (const x of [-40, -4, 32]) k.coil([x * 0.8 - 4, 122, 24], [x * 1.3 - 4, 190, act ? 48 : 40], [x * 0.6 - 6, 256, 14], 3.4, 3.4, dark(P, 0.35), { k: 3 });
    k.box([0, 50 + lift, 14], [118, 36, 58], 24, T, EN).ball([0, 84 + lift, 10], [72, 38, 46], T, en({ k: 12 })).box([0, 22 + lift, 24], [128, 13, 60], 9, C.chrome, EN);
    for (const s of [-1, 1]) k.disc([s * 112, 24, -10], 24, 12, 6, INK, en({ rot: [0, 90, 0] })).disc([s * 122, 24, -10], 12, 6, 3, C.gold, en({ rot: [0, 90, 0] }));
    // the mouth is the nozzle
    const mh = act ? 26 : 13; k.box([0, act ? 24 : 26, 80], [102, mh, 18], 12, MAW, EN); for (let i = -6; i < 7; i++) k.wedge([i * 15, (act ? 24 : 26) + mh * 0.62, 96], [6.4, act ? 10 : 6, 4], 1.4, 1.4, C.snow, en({ rot: [0, 0, 180] })); for (let i = -5; i < 6; i++) k.wedge([i * 16 + 6, (act ? 24 : 26) - mh * 0.7, 96], [5.4, act ? 8 : 5, 4], 1.4, 1.4, C.snow, EN);
    if (act) k.ball([0, 14, 90], [60, 10, 12], TONGUE, en({ k: 2 }));
    k.disc([84, 74 + lift, 40], 12, 6, 3, C.gold, en({ rot: [60, 0, 0] }));
    if (hurt) { plaster(k, -44, 206, 26, 20, 2, [250, 210, 160]); plaster(k, 86, 66, 72, -14, 1.5, [250, 210, 160]); k.ball([44, 232, 12], [18, 24, 30], MAW, { cut: 1, k: 6 }); for (const [x, y, r] of [[52, 246, 20], [74, 262, 24], [58, 286, 18], [88, 284, 14]]) k.ball([x, y, 0], [r, r, r * 0.8], [150, 134, 148], { k: 7 }); for (const y of [150, 164, 178]) k.rod([26, y, 34], [48, y + 5, 32], 2.6, 2.6, INK, EN); }
    cross(k, 6, 92 + lift, egg(76, 44, 50, 84 + lift, 10), 23, 32, { mouth: 0, tilt: hurt ? 1.7 : act ? 1.5 : 1.1, red: hurt || act, brow: [10, 40, 48] }); },
};
/** 'e.soap', 'e.soap.b', 'b.washer.c' -> a function of the clay, or null */
export function cleanerOf(name) { const [a, b, c] = name.split('.'); if (a === 'e' && E[b]) return (k) => E[b](k, c === 'b'); if (a === 'b' && B[b]) return (k) => B[b](k, c || ''); return null; }
