// Pooraoke, from the Studio: five more sets, which have nothing to do with bathrooms (asked for by the owner, 2026-12-27): a side street in Tokyo at night, an old forest,
// a cave of giant crystals, a little moon, a theatre. They are built like the four in rooms.js and with its tools (`kit`), with three things those did without:
// a whole picture may have a painted one behind it (`paint`), light may be laid over a finished picture (`over`: beams; `bloom`: bright things bleed),
// and the floor may mirror what stands on it as well as what is behind it (`floor.near`).
// Two kinds of clay only used here: ICE, milky and lit from within (the crystals), and LIT, clay that is its own lamp (signs, lanterns, windows).
import { C, EN, en } from './clay.js';
import { S, K, TAU, D, hash, dreamy, bottle } from './props.js';

const ICE = { mat: 15 }, ice = (o) => ({ mat: 15, ...o });
export const LIT = { mat: 16 }, lit = (o) => ({ mat: 16, ...o }), mul = (c, f) => c.map((v) => Math.max(0, Math.min(255, v * f)));
export const pick = (F, upright, square, wide) => (F === 'wide' ? wide : F === 'square' ? square : upright);
/** a painted picture that remembers what it was painted from, so that a change bakes afresh */
export const paint = (...a) => { const c = dreamy(...a); c.note = JSON.stringify(a.slice(0, 3)) + String(a[3] || ''); return c; };
/** things placed as they are seen: x from the middle and u over the floor line, in the frame's own units, on a picture that hangs z behind the stage */
export function seen(L, z) {
  const q = L.grow(z), T = (x, u) => [x * q, u * q + (L.floor - L.eye) * (1 - q)];
  return { q, T, base: L.floor - L.line(z), put: (o) => ({ ...o, at: [...T(o.at[0], o.at[1]), (o.at[2] || 0) * q], s: (o.s || 1) * q, cell: (o.cell || 34) * q, lump: (o.lump ?? 0.8) * q }), lamp: (l) => ({ ...l, at: [...T(l.at[0], l.at[1]), (l.at[2] || 0) * q], reach: l.reach * q }) };
}
/** a picture with a painting behind all of it */
export const canvas = (L, z, far) => { const { T } = seen(L, z), x = L.half(z) + 120, a = T(0, -90)[1], b = T(0, L.floor * 1.02 + 60)[1]; return { far, zones: [{ u0: a - 900, u1: a - 800, tw: 100, th: 100 }], colors: [C.ink, C.ink, C.ink, C.ink], holes: [{ x: 0, up: (a + b) / 2, w: 2 * x, h: b - a, r: 1 }], up: [T(0, -30)[1], T(0, L.floor * 1.02)[1] + 20] }; };
/** a beam of light with soft sides, from one place to another, r0 and r1 half as wide as it is there. In a picture's own units, y down */
export function beam(g, x0, y0, r0, x1, y1, r1, col, a) {
  const l = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / l, ny = -(x1 - x0) / l, v = g.createLinearGradient(x0, y0, x1, y1); v.addColorStop(0, `rgba(${col},${a / 10})`); v.addColorStop(0.6, `rgba(${col},${a / 16})`); v.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = v; for (let i = 1; i <= 10; i++) { const f = i / 10, p = r0 * f, q = r1 * f; g.beginPath(); g.moveTo(x0 - nx * p, y0 - ny * p); g.lineTo(x0 + nx * p, y0 + ny * p); g.lineTo(x1 + nx * q, y1 + ny * q); g.lineTo(x1 - nx * q, y1 - ny * q); g.fill(); }
}

/* ------------------------------------------------------------------ Tokyo */
/** marks that belong to nobody: a few plain shapes, w wide */
const MARKS = [
  (k, w, c, o) => k.ring([0, 0, 0], w * 0.36, w * 0.09, c, o).ball([0, 0, 0], w * 0.13, c, o),
  (k, w, c, o) => { for (const [y, l] of [[0.32, 0.22], [0, 0.34], [-0.32, 0.44]]) k.rod([-l * w, y * w, 0], [l * w, y * w, 0], w * 0.085, w * 0.085, c, o); },
  (k, w, c, o) => k.rod([-0.4 * w, -0.2 * w, 0], [-0.13 * w, 0.22 * w, 0], w * 0.085, w * 0.085, c, o).rod([-0.13 * w, 0.22 * w, 0], [0.13 * w, -0.2 * w, 0], w * 0.085, w * 0.085, c, o).rod([0.13 * w, -0.2 * w, 0], [0.4 * w, 0.22 * w, 0], w * 0.085, w * 0.085, c, o),
  (k, w, c, o) => k.ball([0, -0.1 * w, 0], [w * 0.36, w * 0.24, w * 0.08], c, o).rod([0, 0, 0], [0, 0.4 * w, 0], w * 0.08, w * 0.05, c, o),
  (k, w, c, o) => { for (const [x, y] of [[-0.24, -0.2], [0.24, -0.2], [0, 0.22]]) k.ball([x * w, y * w, 0], [w * 0.17, w * 0.17, w * 0.08], c, o); },
  (k, w, c, o) => k.coil([-0.36 * w, 0, 0], [0, 0.6 * w, 0], [0.36 * w, 0, 0], w * 0.085, w * 0.085, c, o).coil([-0.36 * w, -0.28 * w, 0], [0, 0.32 * w, 0], [0.36 * w, -0.28 * w, 0], w * 0.085, w * 0.085, c, o),
];
/** a lit box with n marks down its face (or along it, if it is wider than high) */
const sign = (w, h, col, ink, n, seed, edge = [44, 34, 58]) => (k) => {
  k.box([0, 0, 0], [w / 2, h / 2, 17], 9, edge, EN).box([0, 0, 9], [w / 2 - 7, h / 2 - 7, 14], 8, col, LIT); const up = h > w, s = Math.min(up ? w : h, (up ? h : w) / n) * 0.72;
  for (let i = 0; i < n; i++) { const t = (n === 1 ? 0 : (i + 0.5) / n - 0.5) * ((up ? h : w) - 14); k.on(up ? [0, -t, 25] : [t, 0, 25]); MARKS[Math.floor(hash(seed + i * 3.7) * MARKS.length)](k, s, ink, lit({ k: 1 })); } k.on();
};
const lantern = (r, col, mark) => (k) => { k.ball([0, 0, 0], [r, r * 1.12, r], col, LIT); for (let i = -2; i <= 2; i++) k.ring([0, i * r * 0.36, 0], r * Math.sqrt(1 - (i * 0.32) ** 2) * 1.0, 1.7, mul(col, 0.72), lit({ rot: [90, 0, 0], k: 1 })); for (const s of [-1, 1]) k.disc([0, s * r * 1.12, 0], r * 0.44, 6, 3, C.ink, en({ rot: [90, 0, 0] })); k.rod([0, r * 1.1, 0], [0, r * 1.1 + 40, 0], 2.4, 2.4, C.ink); if (mark != null) { k.on([0, 0, r * 0.98]); MARKS[mark](k, r * 0.9, C.ink, { k: 1 }); k.on(); } };
const vending = (k) => {
  k.box([0, 172, 0], [92, 166, 46], 14, [226, 232, 236], EN).box([-16, 218, 40], [66, 96, 12], 8, [212, 244, 250], LIT).box([-16, 66, 42], [58, 26, 10], 8, C.ink, EN).box([68, 178, 44], [14, 60, 8], 6, C.teal, EN).box([0, 326, 42], [84, 14, 10], 6, C.teal, LIT); for (const s of [-1, 1]) k.box([s * 70, 4, 0], [14, 8, 40], 3, C.ink);
  const c = [C.pink, C.gold, C.mint, C.orange, C.white, C.red, C.lime, C.lilac]; for (let j = 0; j < 3; j++) { for (let i = 0; i < 5; i++) k.rod([-68 + i * 26, 146 + j * 58, 58], [-68 + i * 26, 176 + j * 58, 58], 9, 9, c[Math.floor(hash(i * 3 + j * 11) * 8)], en({})); k.rod([-76, 134 + j * 58, 58], [44, 134 + j * 58, 58], 3.5, 3.5, C.iron, EN); } for (let i = 0; i < 4; i++) k.ball([68, 214 - i * 20, 54], 5, i ? C.white : C.gold, LIT);
};
const aircon = (k) => { k.box([0, 0, 0], [54, 38, 26], 9, [196, 192, 196], EN).ring([-12, 0, 26], 25, 3, C.iron, EN).ball([-12, 0, 24], [7, 7, 6], C.iron, EN); for (let i = 0; i < 3; i++) k.rod([-12, 0, 26], [-12 + S(i * 2.1) * 22, K(i * 2.1) * 22, 26], 3, 5, C.iron, EN); k.coil([40, -34, 0], [46, -80, 0], [40, -130, -10], 5, 5, [150, 140, 140]); };
/** one side of the street, built outward from its corner at x = 0: a shop below, windows and what hangs on them above. s: which way is outward */
function side(s, x0, w, top, wall, seed, shop) {
  const o = [], at = (x, u, z = 0) => [x0 + s * x, u, z], put = (build, x, u, z, more) => o.push({ build, at: at(x, u, z), ...more }), mid = w / 2, dark = mul(wall, 0.62);
  put((k) => k.box([0, 0, 0], [w / 2, top / 2 + 60, 40], 10, wall, {}), mid, top / 2 - 40, -60, { cell: 60, lump: 2 });
  put((k) => { k.box([0, 0, 0], [w / 2, 11, 14], 7, dark, {}); for (let i = 1; i * 236 < top - 300; i++) k.box([0, i * 236, 0], [w / 2, 11, 14], 7, dark, {}); }, mid, 330, -14);
  put((k) => k.box([0, 0, 0], [w / 2, 9, 34], 6, [132, 122, 150], {}), mid, 4, 50, { cell: 50 });
  // the shop: warm inside, half curtains before it, a roof over the pavement
  const a = 34, b = Math.min(w - 20, 300), m = (a + b) / 2, h = (b - a) / 2;
  put((k) => { k.box([0, 132, 0], [h, 132, 16], 8, mul(wall, 0.45), EN).box([0, 128, 10], [h - 14, 114, 12], 6, [232, 150, 78], LIT); for (const x of [-0.34, 0.34]) k.rod([x * h * 2 * 0.5, 14, 24], [x * h * 2 * 0.5, 246, 24], 5, 5, mul(wall, 0.5), EN); k.rod([-h, 96, 24], [h, 96, 24], 4, 4, mul(wall, 0.5), EN); }, m, 0, -8);
  put((k) => { const n = Math.max(3, Math.round(h / 32)), q = (2 * h - 20) / n; k.rod([-h, 0, 6], [h, 0, 6], 6, 6, C.wal, EN); for (let i = 0; i < n; i++) k.box([-h + 10 + (i + 0.5) * q, -52, 4 + 3 * S(i * 2)], [q / 2 - 2, 50 + 3 * S(i), 5], 5, shop, { rot: [0, 0, 1.5 * S(i * 3)] }); k.on([0, -52, 14]); MARKS[seed % MARKS.length](k, 74, C.white, {}); k.on(); }, m, 246, 14);
  put((k) => { k.box([0, 0, 0], [h + 30, 9, 44], 6, shop, { rot: [20, 0, 0] }); for (let i = -4; i <= 4; i++) k.rod([i * (h + 20) / 4.4, 14, -30], [i * (h + 20) / 4.4, -10, 44], 6, 6, mul(shop, 1.25), { k: 3 }); }, m, 292, 26);
  // upstairs
  for (let f = 0; 372 + f * 236 < top; f++) for (let i = 0; i * 190 + 60 < w - 60; i++) {
    const r = hash(seed * 7 + f * 5 + i * 3), on = r > 0.48, x = 104 + i * 190, u = 452 + f * 236, c = on ? (r > 0.8 ? [150, 214, 220] : [240, 176, 96]) : [52, 54, 84];
    if (o.length < 36) put((k) => { k.box([0, 0, 0], [58, 66, 12], 7, dark, EN).box([0, 0, 8], [48, 56, 10], 4, c, on ? LIT : EN).rod([0, -56, 20], [0, 56, 20], 4, 4, dark, EN).rod([-48, 10, 20], [48, 10, 20], 3.4, 3.4, dark, EN); if (r > 0.3 && r < 0.7) for (let j = -4; j <= 4; j++) k.rod([j * 15, -72, 34], [j * 15, -20, 34], 2.6, 2.6, C.iron, EN); if (r > 0.3 && r < 0.7) k.rod([-64, -20, 34], [64, -20, 34], 4, 4, C.iron, EN).rod([-64, -72, 34], [64, -72, 34], 4, 4, C.iron, EN); }, x, u, -16);
  }
  return o;
}
/** a wire that hangs between two places */
const wire = (a, b, sag, z, r = 2.6) => ({ build: (k) => k.coil([a[0], a[1], z], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, z], [b[0], b[1], z], r, r, [26, 20, 36], {}), at: [0, 0, 0], lump: 0 });

function tokyo(L, F, { shot, corner }) {
  const light = { key: [0.30, 0.30, 0.46], sky: [0.30, 0.28, 0.50], ground: [0.42, 0.24, 0.38] }, zf = 4200, A = seen(L, zf), zm = L.zw, zn = 620, gap = pick(F, 222, 290, 400), hi = L.floor * 1.02;
  // the far end of the street: sky with the town's glow in it, towers with a few windows lit
  const far = [], sky = paint(420, 420, [[22, 20, 62], [46, 32, 104], [150, 48, 132], [250, 126, 130]], [[210, 330, 190, 110, [255, 150, 130], 1, 0.7], [120, 250, 150, 60, [120, 60, 150], 1, 0.5], [320, 190, 170, 50, [74, 56, 140], 1, 0.6]], null, 0.5);
  [[-250, 70, 330], [-128, 54, 240], [-40, 34, 170], [44, 36, 220], [134, 52, 300], [246, 62, 380], [-400, 70, 300], [-540, 70, 380], [400, 70, 280], [540, 74, 360]].forEach(([x, w, h], j) => far.push(A.put({ build: (k) => { const c = [[62, 50, 112], [78, 54, 122], [54, 48, 104]][j % 3]; k.on([0, 0, 0], [0, 0, 0], 1.25).box([0, h / 2, 0], [w, h / 2 + 20, 20], 5, c, {}).box([w * 0.3, h + 16, 0], [w * 0.3, 14, 14], 4, c, {}).rod([-w * 0.5, h, 0], [-w * 0.5, h + 50, 0], 2, 1.4, c); for (let y = 0; y < h / 26 - 1; y++) for (let i = 0; i < 4; i++) { const r = hash(j * 31 + y * 7 + i); if (r > 0.52) k.box([(-0.66 + i * 0.44) * w, 22 + y * 26, 20], [w * 0.12, 7, 3], 2, r > 0.86 ? [140, 220, 224] : r > 0.8 ? [250, 110, 170] : [250, 196, 120], LIT); } }, at: [x * 1.25, A.base - 6, -40] })));
  far.push(A.put({ build: (k) => { k.box([0, -60, 0], [900, 62, 20], 4, [58, 44, 96], EN); for (const [x, y, w] of [[-30, -14, 60], [44, -30, 80], [-60, -46, 90], [10, -62, 120], [60, -84, 110], [-70, -100, 130]]) k.ball([x, y, 20], [w, 4, 3], [186, 84, 130], { k: 4 }); }, at: [0, A.base - 4, -10] }));
  // half way: two more houses, their signs stacked over the street
  const M = [], mt = Math.min(1700, L.top(zm) + 30), mg = gap * 0.98, hm = L.half(zm) + 40;
  for (const s of [-1, 1]) {
    const c = s < 0 ? [86, 58, 108] : [66, 62, 118]; M.push({ build: (k) => { k.box([0, 0, 0], [hm / 2, mt / 2 + 40, 60], 8, c, {}); for (let i = 0; i < 6; i++) k.box([-s * hm / 2, -mt / 2 + 90 + i * 190, 40], [40, 9, 50], 5, mul(c, 0.7), {}); }, at: [s * (mg + hm / 2), mt / 2 - 20, -90], cell: 60, lump: 2 });
    for (let f = 0; f < 8; f++) for (let i = 0; i < pick(F, 2, 3, 4); i++) { const r = hash(s * 9 + f * 13 + i * 5 + 40); M.push({ build: (k) => k.box([0, 0, 0], [44, 52, 8], 5, r > 0.45 ? r > 0.8 ? [140, 214, 220] : [244, 180, 100] : [44, 44, 80], r > 0.45 ? LIT : EN), at: [s * (mg + 90 + i * 150), 230 + f * 190, -28] }); }
    [[60, 250, 96, 200, s < 0 ? [240, 60, 130] : [40, 170, 180], 2], [34, 470, 74, 200, s < 0 ? [250, 188, 70] : [240, 80, 70], 3], [64, 690, 100, 190, s < 0 ? [70, 190, 190] : [240, 110, 170], 2], [40, 890, 80, 170, s < 0 ? [236, 112, 60] : [250, 200, 90], 2], [58, 1130, 96, 230, s < 0 ? [240, 90, 150] : [70, 180, 200], 3], [40, 1400, 84, 210, s < 0 ? [90, 180, 220] : [240, 100, 80], 2]].forEach(([dx, u, w, h, c2, n], i) => { if (u < mt - 60) M.push({ build: sign(w, h, c2, C.white, n, i * 5 + s + 3), at: [s * (mg - dx * 0.6), u, 30 + i * 6] }); });
    M.push({ build: (k) => k.box([0, 66, 0], [60, 66, 8], 6, [244, 176, 96], LIT), at: [s * (mg + 100), 0, -26] }, { build: (k) => k.box([0, 0, 0], [84, 10, 30], 6, s < 0 ? C.teal : C.red, {}), at: [s * (mg + 100), 150, -10] });
  }
  M.push(wire([-mg - 40, 1000], [mg + 60, 940], 30, 60, 4), wire([-mg - 40, 860], [mg + 60, 900], 34, 60, 4));
  // close by: the two shops
  const N = [], top = L.top(zn) + 30, w = L.half(zn) + 60 - gap, lamps = [];
  N.push(...side(-1, -gap, w, top, [112, 74, 104], 3, [34, 120, 132]), ...side(1, gap, w, top, [84, 78, 124], 8, [190, 44, 60]));
  const hang = (x, u, wd, h, c, n, seed, ink = C.white) => N.push({ build: sign(wd, h, c, ink, n, seed), at: [x, u, 70] }, { build: (k) => { for (const q of [-0.3, 0.3]) k.rod([0, q * h, 0], [-Math.sign(x) * -70, q * h, -40], 4, 4, C.ink, EN); }, at: [x, u, 60] });
  hang(-gap + 8, 500, 88, 250, [236, 50, 120], 3, 2); hang(gap - 4, 560, 92, 220, [44, 172, 176], 2, 9); hang(-gap + 26, 800, 104, 260, [250, 186, 70], 3, 15, [120, 40, 60]); hang(gap - 20, 830, 84, 260, [226, 66, 56], 3, 21); hang(-gap + 4, 1090, 84, 240, [70, 190, 190], 3, 30); hang(gap - 8, 1110, 110, 220, [240, 110, 170], 2, 37); hang(-gap + 20, 1370, 100, 230, [240, 90, 70], 2, 44); hang(gap - 14, 1390, 84, 250, [250, 196, 90], 3, 52, [120, 40, 60]);
  N.push({ build: vending, at: [gap + pick(F, 196, 250, 420), 0, 40], s: 0.98 }, { build: aircon, at: [-gap - pick(F, 220, 260, 420), 660, 20] }, { build: aircon, at: [gap + pick(F, 220, 250, 380), 890, 20], s: 0.95 });
  // lanterns along a string over the street, and by the doors
  const str = pick(F, 392, 400, 420), n = pick(F, 5, 5, 7), x1 = gap + 60, y = (t) => str + 70 - 4 * 40 * t * (1 - t) - 20; N.push({ build: (k) => k.coil([-x1, str + 50, 80], [0, str - 30, 80], [x1, str + 50, 80], 2.6, 2.6, C.ink), at: [0, 60, 0], lump: 0 });
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; N.push({ build: lantern(25, i % 2 ? [250, 214, 150] : [240, 70, 60]), at: [-x1 + 2 * x1 * t, y(t) + 10, 84] }); }
  for (const [x, c, m] of [[-gap - 26, [240, 74, 60], 0], [gap + 26, [250, 206, 140], 4]]) N.push({ build: lantern(38, c, m), at: [x, 232, 60] });
  if (F === 'wide') N.push({ build: lantern(34, [240, 74, 60], 1), at: [-gap - 400, 226, 60] }, { build: sign(250, 84, [250, 200, 120], [150, 40, 60], 3, 50), at: [-gap - 500, 372, 40] }, { build: sign(220, 80, [80, 190, 190], C.white, 3, 61), at: [gap + 560, 372, 40] }, { build: (k) => { k.box([0, 60, 0], [70, 60, 40], 9, [70, 100, 130], EN); for (let i = 0; i < 3; i++) k.box([0, 28 + i * 34, 40], [58, 9, 4], 3, [50, 76, 104], EN); }, at: [-gap - 560, 0, 40] });
  N.push(wire([-L.half(zn), 960], [L.half(zn), 1040], 26, 120), wire([-L.half(zn), 930], [L.half(zn), 1000], 34, 120), wire([-L.half(zn), 640], [L.half(zn), 700], 28, 120), wire([-gap - 60, 740], [gap + 90, 760], 40, 130));
  lamps.push({ at: [0, str + 20, 190], color: [3.4, 1.9, 1.1], reach: 190 }, { at: [-gap - 90, 200, 150], color: [3.2, 1.7, 0.9], reach: 150 }, { at: [gap + 80, 200, 150], color: [2.8, 1.6, 1.0], reach: 140 }, { at: [gap + pick(F, 190, 240, 400), 210, 190], color: [1.2, 2.2, 2.4], reach: 130 }, { at: [-gap - 30, 560, 170], color: [3.2, 0.7, 1.7], reach: 170 }, { at: [gap + 40, 600, 170], color: [0.6, 2.2, 2.3], reach: 170 }, { at: [-gap - 10, 840, 180], color: [2.8, 1.7, 0.7], reach: 170 }, { at: [gap + 20, 860, 180], color: [2.8, 0.9, 0.8], reach: 170 });
  const cone = (k) => { k.rod([0, 10, 0], [0, 150, 0], 46, 13, C.orange, EN).box([0, 6, 0], [62, 9, 62], 6, C.orange, EN).rod([0, 74, 0], [0, 100, 0], 33, 28, C.white, en({ k: 2 })); }, crate = (k) => { k.box([0, 60, 0], [110, 60, 60], 10, [214, 150, 50], EN); for (let i = 0; i < 2; i++) k.box([0, 38 + i * 44, 60], [84, 11, 10], 5, [120, 76, 30], { cut: 1, k: 2 }); for (let i = 0; i < 4; i++) { k.on([-72 + i * 48, 70, 0]); bottle(20, 116, i % 2 ? [90, 130, 70] : [130, 80, 50])(k); } k.on(); };
  const near = [[-gap - 60, 60], [gap + pick(F, 196, 250, 420), 96]];
  return { glow: 0.55, sky: [[22, 20, 62], [150, 48, 132]], open: true, layers: [
    shot(L, { ...canvas(L, zf, sky), z: zf, px: 0.62 / A.q, blur: 7 * A.q, haze: [150, 70, 150, 0.16], objs: far, key: [0.3, 0.26, 0.5], sky: [0.7, 0.5, 0.9], ground: [0.9, 0.5, 0.7], bloom: [0.5, 40 * A.q] }),
    shot(L, { z: zm, px: 0.36, blur: 17, haze: [126, 58, 140, 0.24], up: [-20, mt], objs: M, ...light, lamps: [{ at: [-mg, 420, 200], color: [3.0, 0.9, 1.6], reach: 260 }, { at: [mg, 480, 200], color: [0.8, 2.0, 2.2], reach: 260 }, { at: [0, 180, 160], color: [2.6, 1.5, 0.9], reach: 260 }, { at: [0, 860, 200], color: [2.4, 1.3, 1.2], reach: 260 }], bloom: [0.6, 90] }),
    shot(L, { z: zn, px: 0.62, blur: 7, haze: [80, 44, 110, 0.12], up: [-14, top], objs: N, ...light, lamps, feet: near.map(([x, r]) => [x, r]), bloom: [0.5, 60] }),
    corner(L, F, { build: crate, s: 1.2, dy: -60, dx: -10 }, { build: cone, s: 1.4, dy: -70, dx: 10 }, { key: [0.5, 0.42, 0.6], sky: [0.34, 0.3, 0.5], ground: [0.5, 0.26, 0.4] })],
    floor: { kind: 4, tile: [gap * 0.94, 7, 0, 0], seed: 3, near: true, colors: [[74, 68, 92], [98, 88, 116], [226, 214, 200], [40, 34, 62]], gloss: 1.3, mirror: 1.5, dusk: 0.72, lamps: [{ at: [0, 400, 520], color: [2.6, 1.5, 1.0], reach: 300 }, { at: [-gap - 60, 200, 500], color: [2.8, 1.5, 0.8], reach: 190 }, { at: [gap + 80, 200, 500], color: [2.0, 1.6, 1.4], reach: 190 }, { at: [-gap, 520, 460], color: [2.6, 0.7, 1.5], reach: 260 }, { at: [gap, 560, 460], color: [0.6, 1.9, 2.1], reach: 260 }], ...light, key: [0.42, 0.40, 0.6], haze: [150, 70, 150, 0.2] },
    feet: [[-gap - w / 2, w / 2, 40, zm - zn - 50], [gap + w / 2, w / 2, 40, zm - zn - 50], [gap + pick(F, 196, 250, 420), 96, 50, zm - zn + 40]] };
}

/* ------------------------------------------------------------------ the forest */
const BARK = [118, 84, 62], BARK2 = [98, 74, 60], MOSS = [96, 146, 66];
/** a very big old tree, r thick, taller than any frame */
const trunk = (r, h, col, seed, lean = 0) => (k) => {
  k.coil([0, -10, 0], [lean * 0.3, h * 0.5, 0], [lean, h, 0], r * 1.06, r * 0.82, col, { mat: 8, k: 8 });
  for (let i = 0; i < 9; i++) { const a = (-72 + i * 18 + 8 * hash(seed + i)) * D, x = S(a) * r * 1.0, z = K(a) * r * 0.98, j = (hash(seed + i * 3) - 0.5) * r * 0.3; k.coil([x * 1.12, 0, z], [x + j, h * 0.45, z], [x * 0.84 + lean, h, z * 0.82], r * 0.13, r * 0.09, mul(col, i & 1 ? 1.14 : 0.86), { mat: 8, k: 6 }); }
  for (const [a, l] of [[-1, 1.0], [-0.55, 0.72], [0.1, 0.5], [0.62, 0.8], [1, 1.05]]) k.coil([a * r * 0.55, r * 1.35, r * 0.4], [a * r * 1.0, r * 0.35, r * 0.7], [a * r * (1.1 + l * 0.75), -4, r * (0.9 - Math.abs(a) * 0.4)], r * 0.36, r * 0.13, mul(col, 0.94), { mat: 8, k: 16 });
  for (let i = 0; i < 9; i++) { const x = (hash(seed + i * 5) - 0.5) * 2.1 * r; k.ball([x, 12 + hash(seed + i) * r * 1.2 * (1 - Math.abs(x) / r / 1.4), r * 0.86], [r * 0.3, r * 0.16, r * 0.2], i % 3 ? MOSS : mul(MOSS, 0.8), { k: 8 }); }
  if (seed & 1) k.ball([r * 0.2, h * 0.34 + 60, r * 0.98], [r * 0.22, r * 0.3, r * 0.2], mul(col, 0.4), { cut: 1, k: 8, mat: 8 });
};
const fern = (n, l, col, seed) => (k) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * 2.3, q = l * (0.8 + 0.3 * hash(seed + i)), P = (t) => [S(a) * q * t * (0.75 + 0.35 * t), q * K(a * 0.7) * (1.5 * t - 0.75 * t * t), 14 + 14 * S(i * 2)], c = i & 1 ? col : mul(col, 0.8); k.coil(P(0), [2 * P(0.5)[0] - (P(0)[0] + P(1)[0]) / 2, 2 * P(0.5)[1] - (P(0)[1] + P(1)[1]) / 2, P(0)[2]], P(1), l * 0.028, l * 0.012, c, { k: 2 });
  for (let j = 2; j < 9; j++) { const t = j / 9, p = P(t), b = P(t + 0.05), e = Math.atan2(b[1] - p[1], b[0] - p[0]), w = l * 0.17 * (1.15 - t); for (const s of [-1, 1]) k.ball([p[0] + K(e + s * 1.15) * w, p[1] + S(e + s * 1.15) * w, p[2] + 3], [w * 1.05, l * 0.036, 4], c, { rot: [0, 0, (e + s * 1.15) / D], k: 2 }); } } };
/** caps first: what hollows them would take the stems too. list: [x, height, r, colour] */
const toadstools = (list) => (k) => { for (const [x, h, r, c] of list) k.ball([x, h + 2, 0], [r, r * 0.72, r * 0.8], c, en({ k: 1 })).box([x, h - r + 2, 0], [r * 1.2, r, r], 1, [236, 214, 180], { cut: 1, k: 2 }); for (const [x, h, r] of list) { k.rod([x + r * 0.1, 0, 0], [x, h + 6, 0], r * 0.3, r * 0.22, [240, 226, 200]); for (const [a, b, q] of [[-0.45, 0.3, 0.16], [0.36, 0.24, 0.13], [0, 0.5, 0.14]]) k.ball([x + a * r, h + 2 + b * r, r * 0.62], [r * q, r * q * 0.8, 6], C.white, EN); } };
const leaves = (n, w, h, cols, seed, size = 40) => (k) => { for (let i = 0; i < n; i++) { const x = (hash(seed + i) - 0.5) * 2 * w, y = (hash(seed + i * 7.3) - 0.5) * 2 * h * (1 - 0.3 * Math.abs(x) / w); k.ball([x, y, hash(seed + i * 3.1) * 40 - 20], [size, size * 0.5, 12], cols[i % cols.length], { k: 3, rot: [0, 0, -60 + 120 * hash(seed + i * 5.7)] }); } };

function forest(L, F, { shot, corner }) {
  const light = { key: [1.30, 1.20, 0.86], sky: [0.50, 0.58, 0.42], ground: [0.34, 0.36, 0.22] }, zf = 3200, A = seen(L, zf), zw = L.zw, top = L.top(zw) + 30, far = [], m = [], hi = L.floor * 1.02;
  const glade = paint(420, 420, [[92, 132, 74], [150, 184, 98], [138, 176, 92], [84, 124, 68]], [[230, 150, 170, 170, [246, 244, 176], 1, 0.9], [90, 90, 120, 90, [120, 170, 90], 0.9, 0.7], [360, 60, 110, 80, [110, 164, 90], 0.9, 0.7], [210, 380, 260, 60, [150, 190, 104], 0.8, 0.8]], null, 0.5);
  const tone = (i) => [[112, 142, 78], [92, 120, 70], [74, 98, 60]][i % 3];      // trees far off are the colour of the air between
  for (const [x_, r_, i] of [[-300, 15, 0], [-205, 22, 1], [-128, 12, 0], [-62, 17, 0], [74, 13, 0], [150, 24, 1], [232, 14, 0], [318, 26, 2], [-400, 26, 2], [-500, 16, 0], [-590, 28, 1], [420, 15, 0], [510, 24, 1], [610, 18, 0], [16, 9, 0]]) { const x = x_ * 1.3, r = r_ * 1.3; far.push(A.put({ build: (k) => { k.coil([0, 0, 0], [6 * S(x), hi / 2, 0], [10 * S(x * 2), hi + 60, 0], r, r * 0.74, tone(i), { k: 3 }); for (const s of [-1, 1]) k.coil([s * r * 0.4, r * 1.4, 0], [s * r, r * 0.3, 0], [s * r * 2.1, -2, 0], r * 0.4, r * 0.2, tone(i), { k: 6 }); if (r > 15) k.coil([0, hi * 0.62, 0], [40, hi * 0.68, 0], [80, hi * 0.8, 0], r * 0.3, r * 0.14, tone(i), { k: 4 }); }, at: [x, A.base - 8 - i * 14, i * 14 - 20], lump: 2 })); }
  far.push(A.put({ build: (k) => { for (let i = -21; i <= 21; i++) k.ball([i * 42, 10 + 22 * hash(i + 50), 40 * hash(i)], [40, 26 + 14 * hash(i + 9), 26], i % 3 ? [88, 138, 62] : [106, 156, 70], { k: 8 }); }, at: [0, A.base - 10, 14] }), A.put({ build: leaves(60, 860, 70, [[96, 146, 62], [124, 172, 76], [80, 126, 60]], 4, 46), at: [0, hi - 24, 10] }));
  // the great ones
  const xs = pick(F, [[-486, 140, 0, 3], [470, 160, 14, 8]], [[-650, 146, 0, 3], [620, 168, 14, 8]], [[-640, 146, 0, 3], [620, 164, 14, 8], [-1180, 170, 0, 5], [1210, 150, -20, 12], [-900, 70, 10, 14], [930, 76, -10, 17]]);
  xs.forEach(([x, r, lean, s], i) => m.push({ build: trunk(r, top + 60, i % 2 ? BARK2 : BARK, s, lean), at: [x, 0, r < 90 ? -160 : -60], axis: 1, cell: 40, lump: 3 }));
  const half = L.half(zw) + 40, n = Math.ceil(half / 150); for (let i = -n; i <= n; i++) { const x = i * 150 + 40 * S(i * 5), mid = Math.abs(x) < 150; m.push({ build: fern(5, (mid ? 70 : 110) + 40 * hash(i + 3), i & 1 ? [98, 158, 70] : [126, 180, 78], i * 3), at: [x, 6, 70] }, { build: (k) => { for (let j = 0; j < 5; j++) k.ball([-62 + j * 31, 4 + 9 * hash(i * 5 + j), 0], [34, 20, 24], j & 1 ? [92, 142, 64] : [108, 156, 70], { k: 10 }); }, at: [x, 0, 100] }); if (!mid) m.push({ build: (k) => { for (let j = 0; j < 4; j++) k.ball([-60 + j * 40, 20 + 16 * hash(i + j), 0], [40, 34, 26], j & 1 ? [84, 134, 62] : [104, 152, 70], { k: 9 }); }, at: [x + 70, 0, 10] }); }
  m.push({ build: toadstools([[-34, 40, 26, C.red], [10, 64, 34, C.red], [48, 30, 20, C.orange]]), at: [xs[0][0] + 150, 0, 110] }, { build: toadstools([[-30, 34, 24, [226, 170, 90]], [12, 52, 28, [226, 170, 90]]]), at: [xs[1][0] - 176, 0, 110] });
  for (const [x, u, s] of pick(F, [[-400, 1390, 1.2], [420, 1440, 1.2], [0, 1590, 1.4]], [[-620, 1150, 1.2], [600, 1170, 1.2], [0, 1250, 1.4]], [[-960, 930, 1.3], [-330, 990, 1.2], [330, 990, 1.2], [1000, 930, 1.3]])) m.push({ build: leaves(26, 260, 78, [[92, 148, 62], [126, 178, 74], [70, 122, 58], [158, 196, 90]], x + 7, 46), at: [x, u, 90], s });
  const e = L.half(260) - 60, rays = (g) => { g.globalCompositeOperation = 'lighter'; const t = -top; for (const [x, r, a, d] of [[60, 34, 0.42, 420], [210, 60, 0.5, 440], [330, 26, 0.36, 380], [-90, 24, 0.30, 400], [470, 48, 0.36, 400], [-250, 40, 0.26, 420], [680, 60, 0.3, 420], [-520, 50, 0.26, 420]]) beam(g, x + 120, t - 20, r, x - d, -20, r * 2.6, '255,244,186', a); };
  return { sky: [[176, 206, 120], [196, 220, 140]], open: true, layers: [
    shot(L, { ...canvas(L, zf, glade), z: zf, px: 0.62 / A.q, blur: 8 * A.q, haze: [172, 204, 112, 0.26], objs: far, ...light, key: [0.95, 0.9, 0.6], bloom: [0.22, 60 * A.q] }),
    shot(L, { z: zw, px: 0.62, blur: 7, haze: [150, 184, 100, 0.10], up: [-20, top], objs: m, ...light, over: rays }),
    shot(L, { z: 260, px: 0.8, blur: 3.6, up: [-14, 300], half: L.half(260) + 90, objs: [{ build: fern(6, 150, [118, 176, 74], 5), at: [-e, 0, -10] }, { build: toadstools([[-20, 50, 32, C.red], [34, 84, 42, C.red], [84, 40, 24, C.orange]]), at: [-e + 30, 0, 30] }, { build: fern(6, 140, [100, 160, 72], 11), at: [e, 0, 0] }, { build: (k) => { k.ball([0, 31, 0], [58, 42, 36], [138, 134, 120], {}).ball([-4, 48, 4], [44, 20, 28], MOSS, { k: 6 }); }, at: [e - 40, 0, 20] }], ...light, feet: [[-e + 10, 70], [e - 20, 70]] }),
    corner(L, F, { build: fern(7, 230, [86, 142, 62], 21), s: 1.2, dy: -110 }, { build: fern(7, 210, [96, 150, 60], 33), s: 1.2, dy: -110 }, light)],
    floor: { kind: 5, tile: [30, 26, 0, 0], seed: 4, colors: [[98, 148, 66], [126, 92, 58], [196, 130, 58], [150, 176, 80]], gloss: 0.2, mirror: 0, dusk: 0.62, lamps: [{ at: [40, 420, zw - 300], color: [2.2, 2.0, 1.1], reach: 260 }], ...light, haze: [190, 214, 140, 0.26], over: (g, q) => { g.globalCompositeOperation = 'lighter'; for (const [x, z, r, a] of [[-150, 330, 120, 0.22], [90, 120, 150, 0.20], [250, 480, 110, 0.2], [-330, 60, 120, 0.14], [420, 160, 130, 0.14]]) q(x, z, r, r * 0.8, '255,240,170', a); } },
    feet: xs.map(([x, r]) => [x, r * 1.35, r * 0.7, r < 90 ? 0 : 40]) };
}

/* ------------------------------------------------------------------ the crystal cave */
/** a beam of crystal, w half as thick, l long from its foot; its end is cut like a chisel */
const crystal = (w, l, col, seed = 0) => (k) => {
  const t = 24 + 26 * hash(seed); k.box([0, l / 2, 0], [w, l / 2, w * 0.66], 4, col, ice({ rot: [0, t, 0], k: 1 })).box([0, l / 2, 0], [w * 0.8, l / 2, w * 0.8], 4, mul(col, 0.95), ice({ rot: [0, t - 48, 0], k: 1 })).box([w * 0.3, l * 0.47, w * 0.5], [w * 0.22, l * 0.47, w * 0.4], 3, mul(col, 1.04), ice({ rot: [0, t - 20, 0], k: 1 }));
  k.box([w * 1.5, l + w * 0.1, 0], [w * 1.7, w * 1.9, w * 3], 1, col, ice({ cut: 1, rot: [0, 0, 34 + 14 * hash(seed + 2)] })).box([-w * 1.9, l + w * 0.5, 0], [w * 1.5, w * 1.5, w * 3], 1, col, ice({ cut: 1, rot: [16, 0, -30] }));
};
const PALE = [[232, 236, 232], [214, 226, 230], [238, 238, 228], [202, 218, 226]];
/** a burst of small ones round a foot. list: [lean in degrees, w, l] */
const burst = (list) => (k) => { list.forEach(([a, w, l], i) => { k.on([i * 4 - list.length * 2, -8, i % 2 ? 14 : -8], [i % 2 ? 10 : -6, 0, -a]); crystal(w, l, PALE[i % 4], i * 1.7 + a)(k); }); k.on(); };
const rocks = (n, w, h, cols, seed, r0, r1) => (k) => { for (let i = 0; i < n; i++) { const r = r0 + (r1 - r0) * hash(seed + i * 2.3); k.ball([(hash(seed + i) - 0.5) * 2 * w, (hash(seed + i * 5.1) - 0.5) * 2 * h, 0], [r, r * (0.6 + 0.4 * hash(i + seed * 3)), r * 0.6], cols[i % cols.length], { k: r0 * 0.4, rot: [0, 0, 50 * hash(i) - 25] }); } };

function cave(L, F, { shot, corner }) {
  const light = { key: [0.46, 0.52, 0.66], sky: [0.34, 0.42, 0.58], ground: [0.30, 0.26, 0.34] }, zf = 3000, A = seen(L, zf), zw = L.zw, top = L.top(zw) + 40, far = [], hi = L.floor * 1.02, R1 = [104, 70, 66], R2 = [84, 58, 66], R3 = [122, 82, 70], W2 = L.W / 2;
  const dark = paint(420, 420, [[30, 22, 42], [44, 34, 62], [58, 58, 92]], [[210, 230, 170, 150, [92, 130, 170], 1, 0.75], [60, 60, 120, 90, [60, 36, 44], 1, 0.7], [370, 90, 120, 100, [66, 40, 46], 1, 0.7]], null, 0.5);
  for (const s of [-1, 1]) far.push(A.put({ build: rocks(46, W2 * 0.42, hi * 0.6, [R1, R2, R3], s + 9, 100, 190), at: [s * W2 * 1.02, hi * 0.52, -30], cell: 60, lump: 4 }));
  far.push(A.put({ build: rocks(26, W2 * 1.1, 60, [R2, R1], 31, 90, 170), at: [0, hi + 20, -10], cell: 60, lump: 4 }), A.put({ build: rocks(24, W2 * 1.1, 14, [R1, R2], 47, 40, 70), at: [0, A.base - 10, 0], cell: 60, lump: 4 }));
  [[-0.52, 20, 760, 26], [-0.2, 13, 620, -22], [0.1, 18, 900, 16], [0.42, 15, 700, -30], [0.72, 22, 820, -14], [-0.86, 18, 700, 12], [0.26, 10, 420, 44], [-0.36, 9, 380, -48], [-0.02, 8, 300, -14]].forEach(([x, w, l, a], i) => far.push(A.put({ build: crystal(w, l * Math.max(hi / 1040, 0.62), PALE[(i + 1) % 4], i * 3), at: [x * W2, A.base - 20, 20 + i * 6], rot: [0, 0, -a], dent: 0.5, lump: 0 })));
  const m = [], B = (x, u, w, l, a, z, i) => m.push({ build: crystal(w, l, PALE[i % 4], i * 2.1 + 1), at: [x, u, z], rot: [0, 0, -a], cell: 46, dent: 0.55, lump: 0.6 });      // from its foot, leaning a degrees to the right
  const big = pick(F, 1.12, 1.35, 1.45); B(-560 * big, -80, 86, 1900, 24, 40, 0); B(620 * big, -60, 70, 1900, -33, 130, 1); B(-250 * big, -40, 46, 1500, -13, -60, 2); B(300 * big, -60, 58, 1240, 8, -40, 3); B(-420, -30, 34, 620, 48, 150, 5); B(480, -30, 30, 520, -56, 190, 6); B(60, -40, 26, 700, 27, -80, 7);
  if (F === 'wide') { B(-1130, -60, 96, 1700, 14, 0, 8); B(1150, -60, 90, 1700, -10, 0, 9); B(-820, -30, 44, 1300, -20, 90, 10); B(860, -30, 48, 1300, 24, 60, 11); B(-1000, -30, 36, 560, 52, 170, 12); }
  const half = L.half(zw) + 40; m.push({ build: rocks(Math.ceil(half / 14), half, 16, [R1, R2, R3], 12, 44, 88), at: [0, -6, 130], cell: 60, lump: 3 }); for (const [x, s, q] of [[-330, 1, 0], [350, 1, 1], [-20, 0.55, 2], ...(F === 'wide' ? [[-880, 1.1, 1], [900, 1.1, 0]] : [])]) m.push({ build: burst(q === 0 ? [[-44, 13, 120], [-14, 20, 190], [16, 15, 150], [42, 11, 110]] : q === 1 ? [[-36, 14, 140], [-6, 18, 170], [28, 19, 200], [54, 10, 100]] : [[-30, 14, 110], [4, 18, 150], [34, 13, 120]]), at: [x, 10, 150], s, dent: 0.5, lump: 0 });
  if (F !== 'wide') for (const s of [-1, 1]) m.push({ build: rocks(16, 150, 120, [R1, R3, R2], s + 60, 80, 140), at: [s * (half - 20), top - 60, 60], cell: 60, lump: 4 });
  const e = L.half(240) - 40, cold = { at: [-60, 330, 260], color: [0.9, 1.7, 2.3], reach: 380 };
  return { glow: 0.5, sky: [[30, 22, 42], [58, 58, 92]], open: true, layers: [
    shot(L, { ...canvas(L, zf, dark), z: zf, px: 0.62 / A.q, blur: 8 * A.q, haze: [70, 96, 140, 0.26], objs: far, ...light, lamps: [A.lamp({ at: [0, A.base + 170, 90], color: [1.0, 1.9, 2.5], reach: 260 }), A.lamp({ at: [-160, A.base + 480, 120], color: [0.7, 1.1, 1.5], reach: 220 })], bloom: [0.35, 50 * A.q] }),
    shot(L, { z: zw, px: 0.62, blur: 8, haze: [64, 84, 128, 0.14], up: [-24, top], objs: m, ...light, lamps: [cold, { at: [240, 760, 300], color: [0.8, 1.3, 1.8], reach: 340 }, { at: [-420, 90, 240], color: [1.8, 0.9, 0.6], reach: 170 }, { at: [440, 80, 240], color: [1.6, 0.8, 0.6], reach: 170 }], bloom: [0.45, 80] }),
    shot(L, { z: 240, px: 0.8, blur: 4, up: [-14, 330], half: L.half(240) + 90, objs: [{ build: burst([[-30, 17, 150], [2, 25, 250], [26, 19, 180], [52, 12, 110]]), at: [-e, 0, 0], dent: 0.5, lump: 0 }, { build: rocks(7, 80, 10, [R1, R3], 5, 26, 50), at: [-e, 6, 20] }, { build: burst([[-50, 12, 110], [-22, 19, 170], [6, 22, 210], [34, 14, 130]]), at: [e, 0, 0], dent: 0.5, lump: 0 }, { build: rocks(7, 80, 10, [R2, R3], 8, 26, 50), at: [e, 6, 20] }], ...light, lamps: [{ at: [-e + 150, 150, 160], color: [0.8, 1.4, 1.9], reach: 200 }, { at: [e - 150, 150, 160], color: [0.8, 1.4, 1.9], reach: 200 }], feet: [[-e, 90], [e, 90]], bloom: [0.25, 40] }),
    corner(L, F, { build: burst([[-20, 30, 190], [14, 40, 260], [44, 24, 170]]), s: 1.2, dy: -120, dx: -30 }, { build: rocks(8, 110, 40, [R1, R3, R2], 77, 60, 100), s: 1.2, dy: -20, dx: 20 }, light)],
    floor: { kind: 6, tile: [190, 150, 0, 0], seed: 6, colors: [[112, 82, 88], [92, 68, 82], [134, 98, 92], [46, 74, 108]], gloss: 1, mirror: 1.0, dusk: 0.66, lamps: [{ at: [-60, 330, zw - 260], color: [1.0, 1.8, 2.3], reach: 360 }, { at: [0, 420, 60], color: [0.5, 0.8, 1.0], reach: 380 }], ...light, haze: [64, 84, 128, 0.2] },
    feet: [[-480, 130, 40, 40], [510, 120, 40, 90], [-20, 60, 30, 150]] };
}

/* ------------------------------------------------------------------ a little moon */
function space(L, F, { shot, corner }) {
  const light = { key: [2.1, 2.0, 1.9], sky: [0.16, 0.16, 0.26], ground: [0.20, 0.19, 0.24] }, zf = 4600, A = seen(L, zf), zp = 2600, B = seen(L, zp), hi = L.floor * 1.02, W2 = L.W / 2, N = [], P = [];
  const deep = paint(420, 420, [[6, 6, 18], [10, 9, 28], [22, 16, 46]], [[120, 150, 200, 70, [44, 30, 84], 1, 0.6], [250, 230, 210, 80, [30, 40, 92], 1, 0.55], [330, 120, 110, 60, [78, 34, 86], 1, 0.4], [90, 300, 130, 60, [26, 60, 92], 1, 0.4]], null, 0.5);
  for (let j = 0; j < 9; j++) N.push(A.put({ build: (k) => { for (let i = 0; i < 26; i++) { const a = hash(j * 40 + i), r = 0.8 + 2.0 * hash(j * 17 + i * 3.3) ** 4, x = ((j % 3) - 1 + (hash(j * 9 + i * 1.7) - 0.5)) * W2 * 0.69, y = ((Math.floor(j / 3) + a) / 3) * hi; k.ball([x, y, 0], r, a > 0.8 ? [255, 206, 170] : a > 0.6 ? [170, 214, 255] : [255, 252, 240], LIT); } }, at: [0, 0, 0], lump: 0, dent: 0 }));
  N.push(A.put({ build: (k) => { for (const [x, y, r] of [[-0.72, 0.86, 5], [0.16, 0.93, 4], [0.8, 0.5, 4.4], [-0.3, 0.58, 3.6]]) { k.ball([x * W2, y * hi, 0], r, [255, 250, 236], LIT); for (let i = 0; i < 4; i++) k.rod([x * W2, y * hi, 0], [x * W2 + S(i * TAU / 4) * r * 3.4, y * hi + K(i * TAU / 4) * r * 3.4, 0], r * 0.5, r * 0.1, [255, 250, 236], LIT); } }, at: [0, 0, 0], lump: 0, dent: 0 }));
  // a planet with a ring, and home
  const [px, py, ps] = pick(F, [150, 960, 1.25], [270, 730, 1.15], [420, 500, 1]), [ex, ey, es] = pick(F, [-270, 760, 1.2], [-390, 610, 1.1], [-540, 440, 1]);
  P.push(B.put({ build: (k) => { k.ball([0, 0, 0], 92, [232, 158, 104], {}); for (const [y, h, c] of [[52, 10, [244, 194, 138]], [22, 13, [206, 116, 88]], [-12, 9, [248, 206, 150]], [-40, 14, [198, 108, 92]], [-66, 8, [236, 170, 120]]]) k.ring([0, y, 0], Math.sqrt(92 ** 2 - y * y) - h * 0.62, h, c, { rot: [90, 0, 0], k: 5 }); }, at: [px, py, 0], s: ps, rot: [16, 0, -18], cell: 40 }), B.put({ build: (k) => { for (const [R, r, c] of [[128, 7, [226, 196, 150]], [146, 9, [246, 222, 178]], [166, 6, [190, 150, 140]]]) k.ring([0, 0, 0], R, r, c, { rot: [90, 0, 0], sq: 2.2 }); }, at: [px, py, 0], s: ps, rot: [16, 0, -18], cell: 30 }));
  P.push(B.put({ build: (k) => { k.ball([0, 0, 0], 40, [52, 118, 190], EN); for (const [x, y, w, h, a, c] of [[-14, 12, 15, 11, 20, 0], [-6, -14, 9, 15, -14, 0], [20, 6, 11, 15, 10, 0], [16, -20, 8, 5, 0, 0], [0, 35, 14, 5, 0, 1], [0, -36, 12, 4, 0, 1], [-22, -2, 13, 3.4, 12, 1], [8, 20, 17, 3.4, -10, 1], [6, -6, 14, 3, 14, 1]]) k.ball([x, y, Math.sqrt(Math.max(0, 1600 - x * x - y * y)) - 1], [w, h, 5], c ? C.white : [104, 168, 88], { rot: [-y, x, a], k: 3 }); }, at: [ex, ey, 0], s: es, cell: 24, lump: 0.4 }));
  if (F !== 'upright') P.push(B.put({ build: (k) => { k.ball([0, 0, 0], 26, [170, 160, 190], {}).ball([-8, 6, 24], [7, 7, 5], [120, 112, 140], { cut: 1, k: 2 }).ball([9, -8, 23], [5, 5, 5], [120, 112, 140], { cut: 1, k: 2 }); }, at: [F === 'wide' ? 40 : 40, F === 'wide' ? 610 : 860, -10], cell: 20 }));
  const e = L.half(250) - 70, G = [168, 164, 172], stone = (n, seed) => (k) => { for (let i = 0; i < n; i++) k.ball([(i - n / 2) * 34 + 20 * hash(seed + i), 12 + 12 * hash(seed + i * 3), 16 * S(i * 3)], [24 + 18 * hash(seed + i), 20 + 16 * hash(seed + i * 2), 24], i & 1 ? G : mul(G, 0.84), { rot: [0, 0, 40 * hash(i)], k: 2 }); };
  const flag = (k) => { k.rod([0, -4, 0], [0, 232, 0], 5, 4, C.chrome, EN).ball([0, 236, 0], 8, C.gold, EN).rod([0, 222, 0], [116, 222, 0], 3, 3, C.chrome, EN); for (let i = 0; i < 6; i++) k.rod([10 + i * 19, 214 - 2 * S(i), 4 + 5 * S(i * 1.5)], [10 + i * 19, 148 + 5 * S(i * 1.2), 4 + 5 * S(i * 1.5 + 1)], 11, 11, i % 2 ? C.orange : C.white, { k: 4 }); };
  return { glow: 0.9, sky: [[6, 6, 18], [22, 16, 46]], open: true, layers: [
    shot(L, { ...canvas(L, zf, deep), z: zf, px: 0.75 / A.q, blur: 1.5 * A.q, objs: N, ...light, bloom: [0.5, 9 * A.q] }),
    shot(L, { z: zp, px: 0.8 / B.q, blur: 3.2 * B.q, up: [B.T(0, A.base)[1], B.T(0, hi)[1]], objs: P, ...light, ground: [0.06, 0.06, 0.12], sky: [0.10, 0.10, 0.18] }),
    shot(L, { z: 250, px: 0.8, blur: 3.4, up: [-14, 320], half: L.half(250) + 100, objs: [{ build: stone(4, 3), at: [-e, 0, 0] }, { build: flag, at: [-e + pick(F, 40, 30, 30), 0, -30], rot: [0, 0, 4] }, { build: stone(5, 9), at: [e, 0, 0], s: 1.1 }], ...light, feet: [[-e, 74], [e, 90]] }),
    corner(L, F, { build: stone(4, 21), s: 1.8, dy: -60 }, { build: stone(3, 31), s: 2, dy: -70 }, { ...light, key: [1.5, 1.45, 1.4] })],
    floor: { kind: 7, tile: [230, 190, 0, 0.055 * L.H / (W2 * W2)], seed: 5, colors: [[170, 166, 174], [146, 142, 154], [194, 190, 194], [96, 92, 108]], gloss: 0.15, mirror: 0, dusk: 0.62, ...light, key: [1.7, 1.62, 1.55] },
    feet: [] };
}

/* ------------------------------------------------------------------ a theatre */
const RED = [186, 30, 40], REDD = [140, 20, 36];
/** one side of the big curtain, from its outer edge at x = 0 inward (s: which way that is), h high, w wide at the top, tied back at t */
const drape = (s, h, w, t) => (k) => {
  const n = 10; for (let i = 0; i < n; i++) { const f = i / (n - 1), z = (i & 1 ? 20 : 0), x0 = f * w, x1 = 12 + f * w * 0.42, x2 = f * w * 0.66, r = w / n * 0.62, c = i & 1 ? RED : REDD; k.coil([s * x0, h, z], [s * (x0 * 0.96), t + (h - t) * 0.36, z], [s * x1, t, z + 14], r * 1.05, r * 0.62, c, { k: 5 }).coil([s * x1, t, z + 14], [s * (x1 + (x2 - x1) * 0.8), t * 0.6, z + 6], [s * x2, 4, z], r * 0.62, r * 0.98, c, { k: 5 }); }
  k.coil([s * -10, t + 20, 40], [s * w * 0.24, t - 26, 62], [s * (w * 0.46 + 14), t + 4, 40], 10, 10, C.gold, en({ k: 2 })).coil([s * w * 0.3, t - 8, 56], [s * w * 0.33, t - 60, 58], [s * w * 0.3, t - 86, 54], 7, 6, C.gold, en({ k: 2 })).ball([s * w * 0.3, t - 100, 54], [15, 22, 13], C.gold, EN);
};
/** the pelmet: n swags between -w and w, d deep, hanging from 0 */
const swags = (w, n, d) => (k) => {
  const q = 2 * w / n; k.box([0, 40, -6], [w + 20, 60, 14], 8, REDD, { k: 3 });
  for (let i = 0; i < n; i++) { const a = -w + i * q, b = a + q; for (let j = 0; j < 5; j++) { const y = -d * (0.18 + 0.82 * j / 4) * 2 + 8; k.coil([a + 6, 12 - j * 3, 10 + j * 3], [(a + b) / 2, y, 20 + j * 5], [b - 6, 12 - j * 3, 10 + j * 3], 13, 13, j & 1 ? REDD : RED, { k: 5 }); } k.coil([a + 4, -4, 28], [(a + b) / 2, -d * 2 - 12, 46], [b - 4, -4, 28], 6, 6, C.gold, en({ k: 2 })); }
  for (let i = 0; i <= n; i++) { const x = -w + i * q; k.rod([x, 20, 34], [x - 4, -d * 0.86, 40], 17, 24, i & 1 ? REDD : RED, { k: 5 }).rod([x - 22, -d * 0.9, 42], [x + 16, -d * 0.9, 42], 6, 6, C.gold, en({ k: 2 })).ball([x, 14, 46], [17, 17, 10], C.gold, EN); }
  k.rod([-w - 20, 92, 14], [w + 20, 92, 14], 11, 11, C.gold, EN);
};
/** a footlight as the house sees it: the back of its tin shade, and the light it throws over the edge */
const footlight = (k) => { k.ball([0, 0, 0], [34, 40, 26], [74, 60, 66], EN).box([0, -44, 0], [60, 45, 60], 1, [74, 60, 66], en({ cut: 1, k: 2 })).ball([0, 2, -14], [29, 35, 22], [255, 214, 140], lit({ cut: 1, k: 1 })).box([0, 3, 0], [38, 5, 28], 3, C.gold, EN).coil([-33, 8, 6], [0, 78, 6], [33, 8, 6], 2.4, 2.4, [250, 186, 100], LIT); };

function stage(L, F, { shot, corner }) {
  const light = { key: [0.86, 0.72, 0.56], sky: [0.36, 0.28, 0.34], ground: [0.52, 0.32, 0.24] }, zw = L.zw, top = L.top(zw) + 30, z = [], half = L.half(zw) + 30, zc = 210, hc = L.half(zc), tc = L.top(zc), FW = pick(F, 390, 500, 600), FH = pick(F, 880, 720, 600);
  // black cloths all round, and one painted flat standing in front of them: a hill, a moon, a cloud on two strings
  z.push({ build: (k) => { const n = Math.ceil(half / 34); for (let i = -n; i <= n; i++) k.coil([i * 36, 0, 0], [i * 36 + 4 * S(i), top / 2, 6 * S(i * 2)], [i * 36, top + 40, 0], 24, 22, i & 1 ? [62, 38, 62] : [52, 32, 54], { k: 5 }); }, at: [0, -10, -50], cell: 50, lump: 2 });
  z.push({ build: (k) => { k.box([0, FH / 2, 0], [FW, FH / 2, 9], 5, [96, 142, 162], {}); for (let i = 0; i < 4; i++) k.box([0, FH * (0.36 + 0.17 * i), 6], [FW - 8, FH * 0.1, 5], 4, [[176, 178, 160], [146, 170, 166], [118, 156, 166], [94, 138, 160]][i], { k: 6 }); k.box([0, FH / 2, 0], [FW + 13, FH / 2 + 13, 6], 5, C.wal, { mat: 8 }); }, at: [0, 0, -6], cell: 70, dent: 0.35 });
  z.push({ build: (k) => { k.ball([-FW * 0.45, 0, 0], [FW * 0.5, FH * 0.30, 12], [92, 132, 100], {}).ball([FW * 0.5, 0, 6], [FW * 0.48, FH * 0.38, 12], [74, 116, 96], {}).ball([0.05 * FW, -10, 14], [FW * 0.62, FH * 0.20, 14], [124, 152, 92], {}).box([0, -60, 0], [FW * 1.2, 61, 60], 1, C.wal, { cut: 1 }).box([FW * 1.4, 100, 0], [FW * 0.42, FH, 60], 1, C.wal, { cut: 1 }).box([-FW * 1.4, 100, 0], [FW * 0.42, FH, 60], 1, C.wal, { cut: 1 }); }, at: [0, 4, 14], cell: 60, dent: 0.4 });
  z.push({ build: (k) => k.disc([0, 0, 0], 46, 6, 4, [246, 226, 160], {}).ball([14, 10, 7], [9, 9, 3], [226, 200, 132], {}).ball([-14, -12, 7], [12, 12, 3], [226, 200, 132], {}), at: [-FW * 0.5, FH * 0.76, 16] }, { build: (k) => { for (const q of [-40, 44]) k.rod([q, 10, 0], [q, 900, 0], 1.6, 1.6, C.ink); for (const [a, b, p] of [[-62, 0, 32], [-20, 20, 44], [30, 14, 38], [70, -2, 26], [0, -8, 34]]) k.ball([a, b, 0], [p, p * 0.9, 10], [232, 226, 212], { k: 7 }); }, at: [FW * 0.42, FH * 0.70, 34], s: 0.95 });
  for (const s of [-1, 1]) z.push({ build: (k) => { for (let i = 0; i < 6; i++) k.coil([-s * i * 30, 0, (i & 1) * 16], [-s * i * 30 + 5, top / 2, (i & 1) * 16], [-s * i * 30, top + 40, (i & 1) * 16], 22, 20, i & 1 ? [128, 22, 36] : [100, 18, 34], { k: 5 }); }, at: [s * (half - 10), -4, 60], cell: 44, lump: 2 });
  if (F === 'wide') for (const s of [-1, 1]) z.push({ build: (k) => { for (let i = 0; i < 5; i++) k.coil([-s * i * 30, 0, (i & 1) * 16], [-s * i * 30 + 5, top / 2, (i & 1) * 16], [-s * i * 30, top + 40, (i & 1) * 16], 22, 20, i & 1 ? [128, 22, 36] : [100, 18, 34], { k: 5 }); }, at: [s * (half - 210), -4, 20], cell: 44, lump: 2 });
  const w = pick(F, 240, 310, 430), nn = pick(F, 4, 5, 7), d = pick(F, 104, 92, 70), zl = -0.2 * L.D, g = L.grow(zl), hl = L.half(zl), low = L.floor - L.eye - L.eye * g, nf = pick(F, 6, 8, 10), step = 2 * hl / nf;
  const spots = [-0.6, 0, 0.6].map((x) => ({ at: [x * hc, 120, zc * 0.2], color: [1.5, 1.0, 0.55], reach: 260 }));
  return { glow: 0.35, sky: [[40, 22, 40], [60, 14, 28]], layers: [
    shot(L, { z: zw, px: 0.62, blur: 8, haze: [90, 50, 60, 0.10], up: [-24, top], objs: z, ...light, lamps: [{ at: [0, FH * 0.72, 260], color: [1.9, 1.6, 1.2], reach: 330 }, { at: [0, 60, 240], color: [1.5, 1.0, 0.6], reach: 300 }], over: (c) => { c.globalCompositeOperation = 'lighter'; beam(c, -half * 0.7, -top - 40, 20, 60, -40, 190, '255,226,170', 0.16); beam(c, half * 0.7, -top - 40, 20, -60, -40, 190, '255,226,170', 0.16); } }),
    shot(L, { z: zc, px: 0.8, blur: 4, up: [-14, tc + 20], half: hc + 30, objs: [{ build: drape(1, tc + 40, w, pick(F, 500, 430, 340)), at: [-hc - 24, 0, 0], cell: 40, lump: 1.6 }, { build: drape(-1, tc + 40, w, pick(F, 500, 430, 340)), at: [hc + 24, 0, 0], cell: 40, lump: 1.6 }, { build: swags(hc + 10, nn, d), at: [0, tc - 78, 50], cell: 40, lump: 1.2 }], ...light, key: [1.05, 0.86, 0.68], lamps: [{ at: [-hc * 0.7, 40, 200], color: [2.2, 1.3, 0.7], reach: 260 }, { at: [hc * 0.7, 40, 200], color: [2.2, 1.3, 0.7], reach: 260 }], feet: [[-hc + w * 0.3, w * 0.5], [hc - w * 0.3, w * 0.5]] }),
    shot(L, { z: zl, front: true, px: 0.7 / g, blur: 4.5 * g, up: [low - 20, low + 170 * g], half: hl + 30, objs: [{ build: (k) => { const q = hl / g + 40; k.box([0, 0, 0], [q, 40, 30], 10, [112, 62, 40], { mat: 8 }).rod([-q, 36, 24], [q, 36, 24], 9, 9, C.gold, EN); }, at: [0, low + 4 * g, 0], s: g }, ...Array.from({ length: nf }, (_, i) => ({ build: footlight, at: [(i + 0.5) * step - hl, low + 44 * g, 10], s: g * 0.96 }))], key: [0.5, 0.42, 0.36], sky: [0.34, 0.28, 0.30], ground: [0.3, 0.2, 0.16], over: (c) => { c.globalCompositeOperation = 'destination-over'; for (let i = 0; i < nf; i++) { const x = (i + 0.5) * step - hl, y = -(low + 80 * g), v = c.createRadialGradient(x, y, 0, x, y, 66 * g); v.addColorStop(0, 'rgba(255,214,130,.85)'); v.addColorStop(0.5, 'rgba(255,196,106,.32)'); v.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = v; c.fillRect(x - 70 * g, y - 70 * g, 140 * g, 140 * g); } } })],
    floor: { kind: 1, tile: [760, 78, 4, 4], stagger: 1, bulge: 4, tilt: 3, colors: [[176, 120, 76], [158, 104, 66], [190, 134, 86], [66, 38, 32]], gloss: 0.7, mirror: 0.5, dusk: 0.8, lamps: [...spots, { at: [0, 260, zw - 200], color: [1.2, 1.0, 0.7], reach: 300 }], ...light, haze: [90, 50, 60, 0.1], over: (c, q) => { c.globalCompositeOperation = 'lighter'; q(0, -10, 380, 190, '255,220,150', 0.26); } },
    feet: [[0, FW, 26, 6], [-hc + w * 0.3, w * 0.44, 36, zw - zc], [hc - w * 0.3, w * 0.44, 36, zw - zc]] };
}

export const PLACES = { tokyo, forest, cave, space, stage };
/** how far the far end of the floor is */
export const ENDS = { tokyo: 1700, forest: 820, cave: 860, space: 900, stage: 520 };
