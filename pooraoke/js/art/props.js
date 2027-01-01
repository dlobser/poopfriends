// What stands, hangs and lies about in the backdrops. Copied from poofighter/js/look/rooms/kit.js (the clay sets of Poofighter), only the
// materials renumbered. A prop is a function of the clay `k`; its feet are at 0, y up.
import { C, EN, en } from './clay.js';
export const S = Math.sin, K = Math.cos, TAU = Math.PI * 2, D = Math.PI / 180;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** `more(g)` paints on top, in the picture's own units; `q`: pixels kept, 0.25 is soft */
export function dreamy(w, h, base, blobs, more, q = 0.25) {
  const c = document.createElement('canvas'); c.width = w * q; c.height = h * q; const g = c.getContext('2d'); g.scale(q, q);
  const v = g.createLinearGradient(0, 0, 0, h); base.forEach((b, i) => v.addColorStop(i / (base.length - 1), `rgb(${b})`)); g.fillStyle = v; g.fillRect(0, 0, w, h);
  for (const [x, y, rx, ry, col, soft = 0.4, a = 1] of blobs) {
    g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1 - soft, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
  }
  if (more) more(g);
  return c;
}
/** pipework: points in the picture (y down, H high), with collars at every joint */
export const pipe = (pts, r, col, joint, H = 900) => (k) => {
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], P = (p) => [p[0], H - p[1], 0]; k.rod(P(a), P(b), r, r, col, en({ k: 2 }));
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / 260)); for (let j = 0; j <= n; j++) { const t = (j + 0.5) / (n + 1), up = Math.abs(dy) > Math.abs(dx); k.disc([a[0] + dx * t, H - a[1] - dy * t, 0], r + 5, 8, 4, joint, { rot: up ? [90, 0, 0] : [0, 90, 0] }); } }
};
export const lamp = (cord, col) => (k) => {
  k.rod([0, 44, 0], [0, 44 + cord, 0], 2.6, 2.6, C.ink).ball([0, 0, 0], [35, 35, 35], col, EN).coil([0, 28, 0], [0, 34, 0], [0, 41, 0], 13, 7, col, en({ k: 9 }));
  k.box([0, -40, 0], [60, 42, 60], 1, C.white, { cut: 1, k: 2, mat: 3 }).ball([0, 1, 0], [31, 30, 31], C.white, { cut: 1, k: 1.5, mat: 3 });
  k.ring([0, 2.5, 0], 33.6, 2.6, col, en({ rot: [90, 0, 0], k: 1.5 })).ring([0, 41, 0], 8, 2, C.caramel, { rot: [90, 0, 0] });
};
export const bulb = (k) => k.ball([0, 0, 0], 16, C.white, { mat: 4 });
export const bottle = (w, h, col, neck = 0.34) => (k) => { k.ball([0, h * 0.42, 0], [w, h * 0.44, w * 0.8], col, EN).box([0, -20, 0], [60, 22, 60], 1, col, { cut: 1, k: 2, mat: 3 }).rod([0, h * 0.7, 0], [0, h * 0.94, 0], w * neck, w * neck, col, en({ k: 4 })).disc([0, h, 0], w * neck + 3, 6, 2.5, C.choc, { rot: [90, 0, 0] }); };
export const shelf = (w, col) => (k) => { k.rod([-w / 2, 0, 0], [w / 2, 0, 0], 9, 9, col, { k: 1 }); for (const s of [-1, 1]) k.coil([s * w * 0.36, -4, 0], [s * w * 0.36, -22, 0], [s * w * 0.36, -24, -24], 6, 5, col, { k: 3 }); };
export const frame = (w, h, r, t, col) => (k) => { // a rounded frame round a hole
  const a = w / 2, b = h / 2, P = [[0, b], [a - r, b], [a, b], [a, b - r], [a, 0], [a, r - b], [a, -b], [a - r, -b], [0, -b], [r - a, -b], [-a, -b], [-a, r - b], [-a, 0], [-a, b - r], [-a, b], [r - a, b], [0, b]];
  for (let i = 0; i < 16; i += 4) { const q = (j) => [P[(i + j) % 16][0], P[(i + j) % 16][1], 6]; k.rod(q(0), q(1), t, t * 1.06, col, { k: 1 }).coil(q(1), q(2), q(3), t * 1.06, t * 0.95, col, { k: 1 }).rod(q(3), q(4), t * 0.95, t, col, { k: 1 }); }
};
export const towel = (col, stripe) => (k) => {
  k.rod([-104, 0, 14], [104, 0, 14], 7, 7, C.gold, EN); for (const s of [-1, 1]) k.ball([s * 106, 0, 10], [12, 12, 14], C.gold, EN);
  for (let i = -3; i <= 3; i++) k.rod([i * 20 - 6, 0, 20], [i * 20 - 6 + S(i) * 4, -150 - (i & 1) * 6, 17], 13, 14, col, { k: 9 });
  k.rod([-66, -108, 32], [54, -108, 32], 5, 5, stripe, { k: 2 }).rod([-66, -126, 32], [54, -126, 32], 4, 4, stripe, { k: 2 });
};
export const paper = (k) => {
  k.rod([-54, 0, 22], [54, 0, 22], 6, 6, C.gold, EN).ball([-56, 0, 14], [12, 12, 18], C.gold, EN).ball([56, 0, 14], [12, 12, 18], C.gold, EN);
  k.disc([0, 0, 22], 38, 40, 7, C.paper, { rot: [0, 90, 0] }).box([0, -56, 52], [36, 50, 3], 2, C.paper, { k: 6, rot: [4, 0, 1] }); for (let i = -6; i <= 6; i++) k.ball([i * 5.4, -64, 56], [1.2, 1.2, 3], C.oat, { cut: 1, k: 0.6 });
};
export const cupboard = (w, h, body, knob) => (k) => { k.box([0, h / 2, 0], [w / 2 - 3, h / 2, 40], 10, body, { k: 1 }).box([0, h / 2, 38], [w / 2 - 20, h / 2 - 20, 9], 8, body, { k: 1 }).box([0, h / 2, 50], [w / 2 - 36, h / 2 - 36, 6], 6, body, { cut: 1, k: 3 }).ball([w / 2 - 28, h * 0.62, 50], [8, 8, 8], knob, EN); };
export const stove = (k) => {
  k.box([0, 116, 6], [128, 116, 46], 18, C.teal, EN).box([0, 86, 50], [98, 58, 9], 12, C.tealD, EN).box([0, 82, 58], [74, 36, 5], 12, C.gold, EN).rod([-84, 158, 60], [84, 158, 60], 7, 7, C.white, EN);
  for (let i = 0; i < 4; i++) k.disc([-78 + i * 52, 198, 52], 13, 8, 4, C.white, EN).rod([-78 + i * 52, 198, 60], [-78 + i * 52 + S(i * 2) * 8, 198 + K(i * 2) * 8, 60], 2.4, 2.4, C.ink, EN);
  k.box([0, 236, 6], [134, 9, 50], 8, C.white, EN).disc([-34, 254, 10], 50, 6, 4, C.ink, { rot: [90, 0, 0] });
};
export const pot = (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 14, 0], 58, 52, C.pink, EN).box([0, -30, 0], [90, 32, 90], 1, C.pink, { cut: 1, k: 3, mat: 3 }).box([0, 132, 0], [90, 50, 90], 1, C.pink, { cut: 1, k: 3, mat: 3 }).disc([0, 86, 0], 64, 9, 7, C.pink, en({ rot: [90, 0, 0] })).ball([0, 102, 0], [13, 11, 12], C.gold, EN); for (const s of [-1, 1]) k.coil([s * 54, 66, 6], [s * 84, 74, 6], [s * 58, 50, 6], 6, 6, C.gold, EN); };
export const fridge = (k) => {
  k.box([0, 270, 4], [116, 270, 50], 40, C.mint, EN).coil([-110, 372, 52], [0, 372, 58], [110, 372, 52], 3.4, 3.4, C.mint, { cut: 1, k: 6, mat: 3 }).rod([-84, 410, 62], [-84, 470, 62], 8, 8, C.white, EN).rod([-84, 236, 62], [-84, 336, 62], 8, 8, C.white, EN);
  k.box([26, 276, 54], [44, 36, 3], 2, C.paper, { rot: [0, 0, -5] }).ball([24, 310, 60], [8, 8, 5], C.teal, EN); for (const y of [286, 272, 258]) k.rod([2, y, 58], [48, y + 2, 58], 1.8, 1.8, C.plum);
  for (const s of [-1, 1]) k.ball([s * 80, 2, 20], [16, 10, 18], C.ink); k.ball([62, 446, 54], [15, 15, 6], C.gold, EN).ball([36, 430, 54], [11, 11, 6], C.plum, EN);
};
export const curtain = (s, col) => (k) => { for (let i = 0; i < 5; i++) k.coil([s * (i * 21), 0, 24 + (i & 1) * 9], [s * (i * 18), -110, 26 + (i & 1) * 9], [s * (i * 7), -226 + i * 7, 20 + (i & 1) * 7], 14, 11, col, { k: 5 }); k.rod([s * -6, -176, 36], [s * 52, -168, 40], 7, 7, C.gold, EN); };
export const pan = (r, col) => (k) => { k.disc([0, -70 - r, 6], r, 8, 6, col, EN).disc([0, -70 - r, 16], r - 8, 6, 3, col, { cut: 1, k: 3, mat: 3 }).rod([0, -74, 6], [0, -8, 6], 6, 5, C.ink); };
export const tree = (trunk, leaf, leaf2) => (k) => {
  k.coil([0, 0, 0], [-10, 80, 0], [0, 190, 0], 20, 13, trunk, { k: 6 }).coil([-4, 110, 0], [30, 140, 4], [52, 170, 0], 9, 7, trunk, { k: 6 });
  for (const [x, y, z, r, q] of [[-66, 196, 4, 58, 0], [64, 190, 2, 56, 1], [0, 262, 0, 80, 0], [-8, 186, 16, 58, 1], [44, 250, 14, 50, 0], [-54, 254, 14, 48, 1]]) k.ball([x, y, z], [r, r * 0.92, r * 0.42], q ? leaf2 : leaf, { k: 7 });
};
export const flower = (h, col) => (k) => { k.coil([0, 0, 0], [h * 0.16, h * 0.5, 0], [0, h, 0], 3, 2.6, C.leaf).ball([h * 0.2, h * 0.4, 2], [9, 4, 3], C.leaf, { rot: [0, 0, 34], k: 2 }); for (let i = 0; i < 6; i++) k.ball([K(i * 60 * D) * 8.6, h + S(i * 60 * D) * 8.6, 3], [6.4, 6.4, 4], col, EN); k.ball([0, h, 7], [5.6, 5.6, 4], C.gold, EN); };
export const cloud = (s) => (k) => { for (const q of [-46, 40]) k.rod([q * s, 10, 0], [q * s, 420, 0], 1.6, 1.6, C.ink); for (const [x, y, r] of [[-62, 0, 32], [-20, 20, 44], [30, 14, 38], [70, -2, 26], [0, -8, 34]]) k.ball([x * s, y * s, 0], [r * s, r * s * 0.9, 17], C.paper, { k: 7 }); };
export const wheel = (col) => (k) => { k.rod([0, 0, -20], [0, 0, 20], 12, 10, C.gold, EN).ring([0, 0, 24], 48, 10, col, EN); for (let i = 0; i < 5; i++) k.rod([0, 0, 24], [K(i * 72 * D + 0.3) * 46, S(i * 72 * D + 0.3) * 46, 24], 6.4, 6.4, col, en({ k: 3 })); k.ball([0, 0, 28], [15, 15, 9], C.gold, EN); };
