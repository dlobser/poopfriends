// What the towers are made of, their rubble, and the things that never move. Origin: the middle of the box. y is up in here.
import { C, EN, en } from './clay.js';
import { SHAPES } from '../core/catalog.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2;
const W = { mat: 8 }, CB = { mat: 9 }, IR = { mat: 10 }, GL = { mat: 7 }, WX = { mat: 14 };
const DEPTH = 15;

/** the bare block of a shape */
const slug = (k, s, col, o, bevel = 9, corner = 5) => {
  const { shape, w, h, r } = SHAPES[s];
  if (shape === 'circle') k.ball([0, 0, 0], [r, r, r * 0.8], col, o);
  else if (shape === 'poly') k.wedge([0, 0, 0], [w / 2, h / 2, DEPTH], corner, bevel, col, o);
  else k.plate([0, 0, 0], [w / 2, h / 2, DEPTH], corner, Math.min(bevel, h / 2 - 1), col, o);
};
// a line of the letters P O O P pressed in (or laid on), u: half the height of a letter
const letters = (k, text, u, z, r, col, o) => {
  const step = u * 2.1, x0 = -(text.length - 1) * step / 2;
  [...text].forEach((c, i) => { const x = x0 + i * step;
    if (c === 'O') k.ring([x, 0, z], u * 0.72, r, col, o);
    else k.rod([x - u * 0.5, -u, z], [x - u * 0.5, u, z], r, r, col, o).coil([x - u * 0.5, u, z], [x + u * 1.5, u * 0.55, z], [x - u * 0.5, 0, z], r, r, col, o); });
};
const swirl = (k, s, z, col, o) => { // the site's own emblem: a neat little heap
  k.ball([0, -6 * s, z], [10 * s, 4.4 * s, 3.4], col, o).ball([0.4 * s, 0, z], [7.4 * s, 4 * s, 3.6], col, o).ball([0, 5.6 * s, z], [4.6 * s, 3.4 * s, 3.4], col, o).coil([0, 7 * s, z], [-1 * s, 11 * s, z], [2.6 * s, 12.6 * s, z], 2.6 * s, 1.1 * s, col, o);
};
const wave = (k, x0, x1, y, amp, pitch, z, r, col, o) => { // the wavy paper inside cardboard
  const n = Math.max(2, Math.round((x1 - x0) / pitch * 2)), d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, a = x0 + i * d; k.coil([a, y, z], [a + d / 2, y + s * amp * 2, z], [a + d, y, z], r, r, col, o); }
};
const screw = (k, x, y, z, r, col, a = 30) => { k.ball([x, y, z], [r, r, r * 0.55], col, EN).rod([x - K(a) * r * 0.6, y - S(a) * r * 0.6, z + r * 0.55], [x + K(a) * r * 0.6, y + S(a) * r * 0.6, z + r * 0.55], r * 0.17, r * 0.17, col, { cut: 1, k: 0.6, mat: 3 }); };
/** everything inside a wedge must stay under its slope: how far up it goes at x, less a margin */
const under = (x, m = 0) => 28 - (x + 40) * 0.7 - m * 1.22;

const BLOCK = {
  soap(k, s) {
    const { shape, w, h } = SHAPES[s]; slug(k, s, C.soap, WX, 11, 7);
    if (shape === 'circle') { k.ring([0, 0, 21], 19, 1.6, C.soap, { cut: 1, k: 2, mat: 14 }); swirl(k, 0.95, 24, C.soapL, { mat: 14, k: 1.5 }); }
    else if (shape === 'poly') { k.wedge([-9, -7, 15], [22, 15.4, 3], 4, 1.5, C.soap, { cut: 1, k: 2, mat: 14 }); k.on([-15, -9, 0]); swirl(k, 0.72, 13, C.soapL, { mat: 14, k: 1.5 }); k.on(); }
    else { k.plate([0, 0, 17], [w / 2 - 6, h / 2 - (h > 40 ? 8 : 5.4), 5], Math.min(12, h / 3), 2, C.soap, { cut: 1, k: 2, mat: 14 });
      if (h > 40) { k.on([0, h > 60 ? -3 : -2, 0]); swirl(k, h > 60 ? 2.1 : 1.25, 13, C.soapL, { mat: 14, k: 2 }); k.on(); }
      else letters(k, w > 200 ? 'POOPOOP' : w > 100 ? 'POOP' : 'POO', h > 30 ? 6 : 4.2, 12.4, h > 30 ? 1.9 : 1.4, C.soapL, { mat: 14, k: 1 }); }
    if (shape !== 'circle') { const X = w / 2, Y = h / 2; for (const [x, y, r] of [[-X + 9, Y - 8, 4.6], [-X + 16, Y - 6, 3.4], [-X + 7, Y - 15, 2.6]]) if (shape !== 'poly' || y < under(x, 5)) k.ball([x, y, 13], r, C.foam, en({ k: 0.8 })); }      // it has been used
    else for (const [x, y, r] of [[-14, 15, 5], [-7, 20, 3.6], [-20, 8, 3]]) k.ball([x, y, 14], r, C.foam, en({ k: 0.8 }));
  },
  card(k, s) {
    const { shape, w, h } = SHAPES[s], X = w / 2, Y = h / 2, IN = { mat: 0, k: 0.6 };
    if (shape === 'circle') { // the tube a toilet roll leaves behind, wound up again
      k.disc([0, 0, 0], 30, 14, 5, C.card, CB); k.disc([0, 0, 13], 9.5, 14, 2, C.cocoa, { cut: 1, k: 1 });
      for (const [r, q] of [[25.4, 0.9], [21.6, 1.1], [17.8, 0.9], [14.2, 1]]) k.ring([0, 0, 14.4], r, q, C.cardD, { cut: 1, k: 1 }); k.ring([0, 0, 13.4], 10.4, 1.5, [226, 184, 134], { k: 0.5 }).rod([27.6, 6, 11], [23, 15, 13], 1.1, 0.8, C.cardD, { cut: 1, k: 1 });
    } else if (shape === 'poly') {
      k.wedge([0, 0, -2], [X, Y, 10], 5, 5, C.cardD, {}); for (const [y, a, b] of [[-19, -36, 24], [-7, -36, 7], [5, -36, -10]]) wave(k, a, b, y, 4.6, 12, 9.5, 1.7, C.card, IN);
      for (const y of [-13, -1, 11]) k.rod([-37, y, 9], [-40 + (28 - y) / 0.7 - 6, y, 9], 1.5, 1.5, C.card, IN);
      k.rod([-37.4, 22, 4], [-37.4, -25.4, 4], 2.7, 2.7, C.card, { k: 1.5, mat: 9 }).rod([-37, -25.3, 4], [33.4, -25.3, 4], 2.7, 2.7, C.card, { k: 1.5, mat: 9 }).rod([-36.6, 22, 4], [33.8, -24.6, 4], 2.9, 2.9, C.card, { k: 1.5, mat: 9 });
    } else if (h < 40) {
      k.plate([0, 0, -2], [X, Y, 9], 3, 4, C.cardD, {}); for (const q of [-1, 1]) k.plate([0, q * (Y - 2.6), 0], [X, 2.6, 13], 1.6, 2, C.card, CB);
      wave(k, -X + 3, X - 3, 0, Y - 6.2, h > 30 ? 21 : 16, 9, 2, C.card, IN);
    } else { // a box somebody ordered
      const big = h > 60; k.plate([0, 0, 0], [X, Y, DEPTH], 4, 6, C.card, CB).rod([-X, Y * 0.42, 15.4], [X, Y * 0.42, 15.4], 1, 1, C.cardD, { cut: 1, k: 1.4 });
      k.plate([0, 0, 14.6], [big ? 11 : 7, Y - 0.6, 1.4], 1, 1, [226, 200, 152], en({ k: 0.4 }));
      if (big) { k.plate([-25, -24, 15], [16, 12, 1.4], 1.5, 1, C.paper, {}); for (const y of [-19, -24, -29]) k.rod([-36, y, 16.6], [y < -26 ? -24 : -15, y, 16.6], 1, 1, C.ink, { k: 0.3 }); }
      const u = big ? 1 : 0.62, ax = big ? 29 : 17.5, ay = big ? -24 : -13; for (const q of big ? [-7, 7] : [0]) k.rod([ax + q * u, ay - 11 * u, 15], [ax + q * u, ay + 9 * u, 15], 1.9 * u, 1.9 * u, C.plum, { k: 0.4 }).rod([ax + q * u, ay + 11 * u, 15], [ax + (q - 5) * u, ay + 4 * u, 15], 1.8 * u, 1.6 * u, C.plum, { k: 0.4 }).rod([ax + q * u, ay + 11 * u, 15], [ax + (q + 5) * u, ay + 4 * u, 15], 1.8 * u, 1.6 * u, C.plum, { k: 0.4 });
      for (const q of [-1, 1]) for (let i = 0; i < (big ? 9 : 5); i++) k.ball([-X + 6 + i * 10, q * (Y - 1), 12], [2.4, 1.6, 3], C.cardD, { cut: 1, k: 1 });
    }
  },
  wood(k, s) {
    const { shape, w, h } = SHAPES[s], X = w / 2, Y = h / 2, A = [176, 112, 62], B = [198, 136, 82], D = [120, 72, 42];
    const nail = (x, y, z = 14.6) => k.ball([x, y, z], [2.3, 2.3, 1.4], C.iron, EN);
    if (shape === 'circle') { k.disc([0, 0, 0], 30, 14, 5, D, W).disc([0, 0, 3], 25.6, 13, 3, B, { mat: 8, k: 1 }); k.rod([4, 3, 17], [19, 14, 16.4], 0.6, 1.3, D, { cut: 1, k: 1.6 }); }      // a slice of log
    else if (shape === 'poly') { slug(k, s, A, W, 6, 5); nail(-31, -19); nail(18, -20.6); nail(-31, 6); }
    else if (h < 40) { slug(k, s, w > 200 ? A : B, W, 7, 5); for (const q of [-1, 1]) { nail(q * (X - 9), Y - 7.4); nail(q * (X - 9), 7.4 - Y); } if (w > 100) k.ball([X * 0.3, 1, 14], [6, 3.6, 2], D, { mat: 8, cut: 1, k: 3 }); }
    else { // a crate: a frame of planks, boards behind, one across
      const t = h > 60 ? 8 : 5.6; k.plate([0, 0, -3], [X - 1, Y - 1, 10], 3, 3, D, W); const n = h > 60 ? 4 : 3, d = (h - 4 * t) / n; for (let i = 0; i < n; i++) k.plate([0, (i - (n - 1) / 2) * d, 0], [X - t * 1.4, d / 2 - 0.9, 9], 1.5, 2.4, A, W);
      const l = Math.hypot(w - 3 * t, h - 3 * t) / 2; k.plate([0, 0, 5], [l, t * 0.8, 7], 1.5, 2.4, B, { mat: 8, rot: [0, 0, 45] });
      for (const q of [-1, 1]) k.plate([q * (X - t), 0, 4], [t, Y, 10], 3, 3, B, W); for (const q of [-1, 1]) k.plate([0, q * (Y - t), 6], [X, t, 10], 3, 3, B, W);
      for (const a of [-1, 1]) for (const b of [-1, 1]) nail(a * (X - t), b * (Y - t), 16);
    }
  },
  glass(k, s) {
    const { shape, w, h } = SHAPES[s], X = w / 2, Y = h / 2, H = { mat: 3, k: 0.6 };
    if (shape === 'circle') { k.ball([0, 0, 0], [30, 30, 25], C.glass, GL).coil([-19, 5, 16], [-17, 17, 17], [-5, 20, 18], 1.6, 2.8, C.snow, H).ball([-20.5, -2, 15], [1.8, 2.4, 1.4], C.snow, H).coil([9, -20, 14], [18, -16, 14], [21, -6, 13], 0.8, 1.4, C.snow, H); return; }
    if (shape === 'poly') { slug(k, s, C.glass, GL, 8, 4); k.wedge([-9, -7, 16], [21, 14.7, 3], 3, 1.4, C.glass, { mat: 7, cut: 1, k: 1.6 }); k.coil([-33, 13, 14], [-34.6, 0, 14.6], [-33, -13, 14], 1.1, 1.7, C.snow, H); return; }
    slug(k, s, C.glass, GL, h < 40 ? 7 : 8, 4);
    if (h < 40) { k.rod([-X + 9, Y - 6.4, 14.8], [X * 0.25, Y - 6.4, 14.8], 1.7, 1.2, C.snow, H).rod([X * 0.25 + 9, Y - 6.4, 14.8], [X * 0.25 + 15, Y - 6.4, 14.8], 1.2, 1.2, C.snow, H).rod([X - 26, 5.6 - Y, 14.4], [X - 8, 5.6 - Y, 14.4], 0.8, 1, C.snow, H); return; }
    k.plate([0, 0, 16], [X - 9, Y - 9, 4], h > 60 ? 12 : 8, 2, C.glass, { mat: 7, cut: 1, k: 2 });                       // a glass brick
    if (h > 60) { k.plate([0, 0, 13], [X - 20, Y - 20, 3], 10, 2.5, C.glass, { mat: 7, k: 2 }); }
    const q = h / 56; k.rod([-17 * q, 2 * q, 14.6], [-3 * q, 16 * q, 14.6], 1.9 * q, 1.9 * q, C.snow, H).rod([-16 * q, -7 * q, 14.6], [-9 * q, 0, 14.6], 1.1 * q, 1.1 * q, C.snow, H).coil([-X + 5, 3, 12], [-X + 4.4, Y - 5, 12], [-3, Y - 4.6, 12], 0.9, 1.3, C.snow, H);
  },
  door(k, s) { // a painted cubicle partition, nearly white so that the player's colour can go over it
    const { w, h } = SHAPES[s], X = w / 2, Y = h / 2, A = [236, 228, 214], P = { mat: 3 }; slug(k, s, A, en({ k: 1 }), 7, 6);
    for (const q of [-1, 1]) k.rod([-X + 13, q * (Y - 7.6), 14.8], [X - 13, q * (Y - 7.6), 14.8], 1.1, 1.1, A, { cut: 1, k: 1.8, mat: 3 });
    const n = Math.max(2, Math.round(w / 98) + 1); for (let i = 0; i < n; i++) screw(k, (i / (n - 1) - 0.5) * (w - 26), 0, 14.4, 4, C.gold, i * 40 + 20);
  },
  tile(k, s) {
    const { shape, w, h } = SHAPES[s], X = w / 2, Y = h / 2, T = [38, 108, 136], V = C.white, P = { mat: 3, k: 0.5 };
    const flower = (x, y, q, z = 14.6) => { k.on([x, y, 0]); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; k.ball([K(a) * 7 * q, S(a) * 7 * q, z], [5.6 * q, 3.4 * q, 1.7], T, { mat: 3, k: 0.6, rot: [0, 0, i * 90] }); const b = a + TAU / 8; k.coil([K(b) * 5 * q, S(b) * 5 * q, z], [K(b) * 10 * q, S(b) * 10 * q, z], [K(b + 0.25) * 13 * q, S(b + 0.25) * 13 * q, z], 1.3 * q, 0.7 * q, T, P); } k.ball([0, 0, z + 0.6], [3 * q, 3 * q, 1.8], C.gold, EN); k.on(); };
    if (shape === 'circle') { k.ball([0, 0, 0], [30, 30, 24], V, EN).ring([0, 0, 16.4], 22, 1.1, T, P); flower(0, 0, 0.95, 22.6); return; }
    if (shape === 'poly') { slug(k, s, V, EN, 7, 5); k.rod([-33, 14, 14.6], [-33, -21, 14.6], 1.2, 1.2, T, P).rod([-33, -21, 14.6], [20, -21, 14.6], 1.2, 1.2, T, P).rod([-33, 14, 14.6], [20, -21, 14.6], 1.2, 1.2, T, P); flower(-19, -10, 0.62); return; }
    if (h < 40) { slug(k, s, V, EN, 9, 5); for (const q of [-1, 1]) k.rod([-X + 8, q * (Y - 6.5), 14], [X - 8, q * (Y - 6.5), 14], 1.1, 1.1, T, P); const n = Math.round(w / 40); for (let i = 0; i < n; i++) k.ball([(i - (n - 1) / 2) * 40, 0, 14.6], [5, 2.6, 1.6], T, P).ball([(i - (n - 1) / 2) * 40, 0, 15.4], [1.8, 1.8, 1.6], C.gold, EN); return; }
    if (h < 60) { slug(k, s, V, EN, 7, 5); k.ring([0, 0, 14.4], 20, 1, T, P); flower(0, 0, 1.15); return; }
    k.plate([0, 0, -4], [X - 1, Y - 1, 10], 4, 4, C.oat, {}); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.plate([a * X / 2, b * Y / 2, 0], [X / 2 - 1, Y / 2 - 1, DEPTH], 4.5, 6, V, EN); flower(a * X / 2, b * Y / 2, 0.98); }
  },
  iron(k, s) {
    const { shape, w, h } = SHAPES[s], X = w / 2, Y = h / 2, I = [82, 90, 102], D = [54, 60, 72], riv = (x, y, z = 14) => k.ball([x, y, z], [3.4, 3.4, 2.6], [120, 130, 142], IR);
    if (shape === 'circle') { k.ball([0, 0, 0], [30, 30, 25], I, IR).ring([0, 0, 0], 28, 3.4, D, { mat: 10, rot: [0, 68, 24], k: 1.4 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; riv(K(a) * 17, S(a) * 17, 19); } k.coil([-17, 8, 18], [-14, 17, 18], [-5, 19, 18.4], 1, 1.8, [176, 186, 196], en({ k: 1 })); return; }
    if (shape === 'poly') { slug(k, s, I, IR, 5, 4); k.wedge([-9, -7, 16], [21, 14.7, 5], 3, 2, D, { mat: 10, cut: 1, k: 1.5 }); riv(-34.6, 12); riv(-34.6, -4); riv(-34.4, -22); riv(-14, -23); riv(6, -23); riv(21, -23); return; }
    slug(k, s, I, IR, 5, 4);
    if (h < 40) { k.plate([0, 0, 16], [X - 14, Y - 6.6, 6], 2, 2, D, { mat: 10, cut: 1, k: 2 }); for (const q of [-1, 1]) { riv(q * (X - 7), Y - 7); riv(q * (X - 7), 7 - Y); } const n = Math.floor((w - 40) / 40); for (let i = 1; i <= n; i++) { const x = -X + 14 + (w - 28) * i / (n + 1); k.plate([x, 0, 6], [2.6, Y - 3, 8], 1, 1.4, I, { mat: 10, k: 1.6 }); } return; }
    const t = h > 60 ? 13 : 9; k.plate([0, 0, 16], [X - t, Y - t, 7], 3, 2, D, { mat: 10, cut: 1, k: 1.6 }); const l = (X - t) * 1.38; for (const a of [45, -45]) k.plate([0, 0, 6], [l, h > 60 ? 6 : 4, 6], 1, 2, I, { mat: 10, rot: [0, 0, a], k: 1.4 }); k.disc([0, 0, 8], h > 60 ? 13 : 8.4, 6, 2, I, { mat: 10, k: 1.4 }); riv(0, 0, 14.4);
    const n = h > 60 ? 4 : 3; for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const u = (i / (n - 1) - 0.5) * 2 * (X - t / 2 - 0.6); riv(u, q * (Y - t / 2 - 0.6)); if (i && i < n - 1) riv(q * (X - t / 2 - 0.6), u); }
  },
  rubber(k, s) {
    const { shape, w, h } = SHAPES[s], X = w / 2, Y = h / 2;
    if (shape === 'circle') { k.ball([0, 0, 0], [30, 30, 25], C.red, EN); k.on([0, 0, 0], [24, -18, 28]); k.ring([0, 0, 0], 27.4, 4.2, C.white, en({ rot: [90, 0, 0], k: 0.6, sq: 0.7 })); k.on(); k.coil([-19, 7, 15], [-16, 17, 16], [-6, 20.4, 16], 1.4, 2.4, C.snow, en({ k: 0.8 })); return; }
    slug(k, s, C.pink, EN, 11, 9); for (let x = -X + 20; x < X - 12; x += 13.3) k.rod([x, -Y + 5, 14.6], [x, Y - 5, 14.6], 1.7, 1.7, C.pink, { cut: 1, k: 2.6, mat: 3 }); for (const q of [-1, 1]) k.plate([q * (X - 8), 0, 0], [4, Y, 15.6], 3, 9, C.white, en({ k: 0.8 }));
  },
};

/* rubble: about 22 across, three of each */
const T3 = [[14, 20, 8], [-20, -26, 40], [30, 10, 76]];
const CHUNK = {
  soap: (k, i) => { k.ball([0, 0, 0], [[10.4, 7.4, 7], [8, 8.4, 7], [11, 6, 6]][i], C.soap, { mat: 14, k: 1 }).ball([[5, 3, 2], [-4, -4, 3], [-6, 2, 2]][i], [5.4, 5, 5], C.soap, { mat: 14, k: 4 }).ball([[-5, 4, 6], [3, 5, 6], [5, 2, 6]][i], 2.6, C.foam, en({ k: 0.6 })); },
  card: (k, i) => { k.on([0, 0, 0], [0, 0, T3[i][2]]); k.plate([0, 0, -1], [[10.6, 9, 11][i], [6, 7, 4.6][i], 4], 1.4, 1.5, C.cardD, {}); for (const q of [-1, 1]) k.plate([q * 0.7, q * [5.4, 6.4, 4][i], 0], [[10, 8.6, 11][i], 1.5, 6], 0.8, 1, C.card, CB); wave(k, -9, 8.4, 0, [3.2, 4, 2.2][i], 7, 3.6, 1.2, C.card, { k: 0.4 }); k.ball([12, 4, 0], [4, 5, 9], C.card, { cut: 1, k: 1 }); k.on(); },
  wood: (k, i) => { k.on([0, 0, 0], [0, 0, T3[i][2]]); k.plate([0, 0, 0], [[10.6, 9, 11][i], [4.4, 6, 3.4][i], 5], 1, 2.4, [186, 124, 72], W).coil([6, 1, 1], [11, 2, 1], [13.4, 3.4, 1], 2.6, 0.6, [198, 136, 82], { mat: 8, k: 1 }).coil([-6, -1, 1], [-10, -2, 1], [-13, -1.6, 1], 2.8, 0.7, [120, 72, 42], { mat: 8, k: 1 }); if (i === 1) k.ball([-3, 1, 5], [2.1, 2.1, 1.3], C.iron, EN); k.on(); },
  glass: (k, i) => { k.on([0, 0, 0], [0, 0, T3[i][2] * 1.7]); k.wedge([0, 0, 0], [[10, 8, 11][i], [7.4, 9, 5.4][i], 5], 0.8, 2, C.glass, GL).rod([-7, -3.4, 4.6], [-7 + i, 1.6, 4.6], 0.8, 0.6, C.snow, en({ k: 0.4 })); k.on(); },
  door: (k, i) => { k.on([0, 0, 0], [0, 0, T3[i][2]]); k.plate([0, 0, 0], [[10.6, 9, 11][i], [4.8, 6.4, 3.8][i], 5], 1, 2, [236, 228, 214], EN).ball([-11, [4, -5, 3][i], 0], [4, 4, 9], C.oat, { cut: 1, k: 1.4 }); k.on(); },
  tile: (k, i) => { k.on([0, 0, 0], [0, 0, T3[i][2]]); k.wedge([0, 0, 2], [[10, 9, 11][i], [7.6, 9, 6][i], 5], 1, 2, C.white, EN).wedge([0.4, -0.4, -3], [[10, 9, 11][i], [7.6, 9, 6][i], 4], 1, 1, C.oat, {}).rod([-8, -4.6, 7], [3, -4.6, 7], 0.9, 0.9, [38, 108, 136], en({ k: 0.4 })); k.on(); },
  iron: (k, i) => { k.on([0, 0, 0], [0, 0, T3[i][2]]);
    if (i === 0) { k.disc([0, 0, 0], 10.6, 5, 1, [82, 90, 102], IR); for (let j = 0; j < 6; j++) k.box([K(j * TAU / 6) * 19.4, S(j * TAU / 6) * 19.4, 0], [10, 20, 9], 0.4, [82, 90, 102], { mat: 10, cut: 1, k: 0.6, rot: [0, 0, j * 60] }); k.disc([0, 0, 0], 4.6, 12, 0.6, C.ink, { cut: 1, k: 0.6 }); }
    else if (i === 1) k.disc([-8, 0, 0], 6.6, 2.6, 1, [82, 90, 102], { mat: 10, rot: [0, 90, 0] }).rod([-6, 0, 0], [10, 0, 0], 3.2, 2.8, [120, 130, 142], IR).ring([1, 0, 0], 3, 0.8, [82, 90, 102], { mat: 10, rot: [0, 80, 0] }).ring([5, 0, 0], 3, 0.8, [82, 90, 102], { mat: 10, rot: [0, 80, 0] });
    else k.plate([0, 0, 0], [11, 5, 5], 1, 1.6, [82, 90, 102], IR).ball([6, 0, 5], [2.4, 2.4, 1.8], [120, 130, 142], IR).ball([-11, 5, 0], [6, 5, 9], [54, 60, 72], { cut: 1, k: 1, mat: 10 }); k.on(); },
  rubber: (k, i) => { k.ball([0, 0, 0], [[10, 8, 7], [8, 9.4, 7], [11, 6, 6]][i], i === 1 ? C.red : C.pink, EN).ball([[-5, 5, 3], [5, -4, 3], [-5, -2, 3]][i], [5, 5, 5], i === 1 ? C.red : C.pink, en({ k: 3 })).ball([[4, 6, 5], [-4, 5, 5], [5, 3, 4]][i], [2.4, 1.6, 1.4], C.white, en({ k: 0.6 })); },
};

/* things that never move: plum with a glazed white top, and big screws, so nobody waits for them to fall */
const P1 = C.plum, P2 = [138, 66, 128];
const shelfOf = (w) => (k) => {
  k.plate([0, -3, 0], [w / 2 - 2, 11, 18], 6, 8, P1, {}).plate([0, 8.6, 2], [w / 2, 5.4, 22], 4, 5, C.white, EN);
  const n = Math.round(w / 160) + 1; for (let i = 0; i < n; i++) screw(k, (i / (n - 1) - 0.5) * (w - 36), -4, 18, 4.6, C.gold, i * 1.3 + 0.5);
};
const STATIC = {
  shelf160: shelfOf(160), shelf320: shelfOf(320), shelf480: shelfOf(480),
  post: (k) => { k.plate([0, 0, 0], [12, 98, 16], 5, 9, P1, {}); for (const q of [-1, 1]) { k.plate([0, q * 93, 2], [14, 7, 20], 4, 5, C.white, EN); screw(k, 0, q * 74, 16, 4.6, C.gold, q + 1.6); } k.plate([0, 0, 17], [5, 58, 4], 5, 2, P2, { k: 1 }); },
  crate: (k) => { k.plate([0, 0, 0], [59, 59, 16], 7, 9, P1, {}).plate([0, 0, 18], [40, 40, 6], 9, 3, P1, { cut: 1, k: 3 }).plate([0, 54, 2], [60, 6, 22], 4, 5, C.white, EN); for (const a of [-1, 1]) for (const b of [-1, 1]) screw(k, a * 49, b * 47 - 3, 16, 5, C.gold, a * 1.1 + b); k.on([0, -5, 0]); swirl(k, 2.3, 13, P2, { k: 1.6 }); k.on(); },
  ramp: (k) => { k.wedge([0, -1, 0], [-119, 49, 16], 5, 8, P1, {}); const l = Math.hypot(240, 100) / 2, a = Math.atan2(100, 240), n = [-S(a), K(a)]; k.plate([-n[0] * 5.4 + 1, -n[1] * 5.4, 2], [l - 4, 5.2, 22], 4, 5, C.white, en({ rot: [0, 0, a * 180 / Math.PI] })); screw(k, 100, -34, 16, 5, C.gold, 0.6); screw(k, 100, 14, 16, 5, C.gold, 2); screw(k, -52, -38, 16, 5, C.gold, 1.2); screw(k, 24, -36, 16, 5, C.gold, 2.6); },
};

/** -> the sculpture of a name in the sheet, or null */
export function blockOf(name) {
  const [a, b, c] = name.split('.');
  if (a === 'b') return (k) => BLOCK[b](k, c); if (a === 'chunk') return (k) => CHUNK[b](k, +c); if (a === 'static') return STATIC[b] || null; return null;
}
/** which way the grain runs: a log end goes round and round */
export const grainOf = (name) => (name === 'b.wood.ball' ? 2 : name === 'static.post' ? 1 : 0);
export { swirl, letters, screw };
