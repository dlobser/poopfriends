// Pooccer: the rooms, one for every place of core/arenas.js: its wall, what is painted on its floor, and what stands on it, sculpted from the very pills the match runs into.
// In here the pitch's middle is 0, 0 and y is UP (at()). The fine pattern of a floor (planks' grain, ripples, blades) is added when the room is put together: PATTERN in render/index.js.
import { PITCH as P } from '../core/catalog.js';
import { ARENAS, FILL } from '../core/arenas.js';
import { useArena, wallAt, OUT } from '../game/pitch.js';
import { solid } from './clay.js';
import { toilet, seat, ROOM, POO } from './things.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2, HX = P.L / 2, HY = P.W / 2, M = P.mouth, CREAM = [250, 236, 206], GOLD = [255, 192, 56], INK = [44, 32, 46], HALF = [[206, 92, 146], [62, 146, 164]];
const en = (o = {}) => ({ mat: 3, ...o }), at = (x, y, z = 0) => [x - HX, HY - y, z], rnd = (i) => { const s = S(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); }, mul = (c, k) => c.map((v) => Math.min(255, v * k));
const arc = (k, cx, cy, R, a0, a1, r, c, z, n = 12) => { for (let i = 0; i < n; i++) { const A = (u) => { const a = a0 + (a1 - a0) * u / n; return [cx + K(a) * R, cy + S(a) * R, z]; }, a = A(i), e = A(i + 1), m = A(i + 0.5); k.coil(a, m.map((v, j) => 2 * v - (a[j] + e[j]) / 2), e, r, r, c, en()); } };

/** what is painted on the floor: the middle, where the ball lies at a kick-off, the two goals' arcs in their colours; in the neck of the Squeeze which way it shoots */
const lines = (A) => (k) => {
  const c = A.look.line, z = 1.5; k.box([0, 0, z], [3.6, HY, 3], 2.4, c, en()); if (A.balls.length === 1) { if (!A.launch) k.ring([0, 0, z - 0.5], 110, 4, c, en()); k.disc([0, 0, z], 12, 3.4, 2.4, c, en()); } else for (const [x, y] of A.balls) k.ring(at(x, y, z - 0.5), 58, 3.6, c, en()).disc(at(x, y, z), 10, 3.4, 2.4, c, en());
  for (const s of [-1, 1]) arc(k, s * HX, 0, 196, Math.PI * 0.5, Math.PI * (s < 0 ? -0.5 : 1.5), 4, mul(HALF[s < 0 ? 0 : 1], 0.7).map((v) => v + 74), z - 0.5);
};
const arrows = (k) => { for (const s of [-1, 1]) for (const y of [-112, 0, 112]) for (const x of [34, 66]) { const c = x > 50 ? GOLD : [255, 226, 130]; k.rod([s * (x - 11), y + 30, 1.5], [s * (x + 11), y, 1.5], 5.5, 5.5, c, en()).rod([s * (x + 11), y, 1.5], [s * (x - 11), y - 30, 1.5], 5.5, 5.5, c, en()); } };
const wall = (s, c) => (k) => {
  const w = P.wall; k.plate([0, 0, 4], [HX + w, HY + w, 14], P.corner + w, 7, c, en({ k: 1 })).plate([0, 0, 10], [HX, HY, 60], P.corner, 0.5, mul(c, 0.8), en({ cut: 1, k: 6 }))
    .box([-s * HX, 0, 0], [HX, HY + 60, 60], 1, c, en({ cut: 1, k: 2 })).box([s * (HX + 10), 0, 0], [40, M + 4, 60], 1, c, en({ cut: 1, k: 3 }));
};
/** points all round the wall, every `gap` units, `out` from the floor's edge, none at the goals */
function round(gap, out) { const a = HX - P.corner, b = HY - P.corner, R = P.corner + out, q = Math.PI / 2 * R, len = 4 * (a + b + q), n = Math.round(len / gap), l = []; for (let i = 0; i < n; i++) { let u = i * len / n, x, y; const legs = [[2 * a, (v) => [-a + v, b + R]], [q, (v) => [a + S(v / R) * R, b + K(v / R) * R]], [2 * b, (v) => [a + R, b - v]], [q, (v) => [a + K(v / R) * R, -b - S(v / R) * R]], [2 * a, (v) => [a - v, -b - R]], [q, (v) => [-a - S(v / R) * R, -b - K(v / R) * R]], [2 * b, (v) => [-a - R, -b + v]], [q, (v) => [-a - K(v / R) * R, b + S(v / R) * R]]]; for (const [L, f] of legs) { if (u < L) { [x, y] = f(u); break; } u -= L; } if (x !== undefined && Math.abs(y) > M + 34) l.push([x, y, i]); } return l; }
/** the soft corner between what grows out of the wall and the wall: small discs where the match has wall and nothing has been sculpted */
function corners(id, c, top) {
  const A = useArena(id), l = []; for (let y = 6; y < P.W; y += 9) for (let x = 6; x < P.L; x += 9) { const g = -(wallAt(x, y, 1e3, false) - 1e3), D = -g; void OUT; if (D < 7 || D > 16) continue; let raw = 1e9; for (const s of A.S) { const t = s.l2 ? Math.min(1, Math.max(0, ((x - s.x) * s.dx + (y - s.y) * s.dy) / s.l2)) : 0; raw = Math.min(raw, Math.hypot(x - s.x - s.dx * t, y - s.y - s.dy * t) - s.r); } if (raw > -9 && x > 2 && y > 2) l.push([x, y, D]); } useArena('washroom');
  const objs = []; for (let i = 0; i < l.length; i += 60) objs.push((k) => { for (const [x, y, D] of l.slice(i, i + 60)) k.disc(at(x, y, top - 14), D, 14, 5, c, en({ k: 3 })); }); return objs;
}
const beads = (gap, out, f) => { const l = round(gap, out), objs = []; for (let i = 0; i < l.length; i += 60) objs.push((k) => l.slice(i, i + 60).forEach(([x, y, n]) => f(k, x, y, n))); return objs; };
const ball = (r, c, z = 18, sq = 1) => (k, x, y, n) => k.ball([x, y, z], [r, r, r * sq], Array.isArray(c[0]) ? c[n % c.length] : c, en());

/* ------------------------------------------------------------------ what each has: a list of builders */
const DECOR = {
  washroom: () => [],
  squeeze(A) {
    const RED = A.look.side[0], out = []; for (const s of A.solids) out.push((k) => { const [x, y] = at(...s.a), d = y > 0 ? -1 : 1; k.disc([x, y, 4], s.r, 14, 7, RED, en()); k.ring([x, y, 17], s.r - 20, 3.6, CREAM, en({ k: 0.6 })).ring([x, y, 17], s.r - 46, 3.6, GOLD, en({ k: 0.6 })); const cy = y + d * (s.r - 110); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - d * Math.PI / 2; k.coil([0, cy, 18], [K(a) * 12, cy + S(a) * 12, 18], [K(a) * 30, cy + S(a) * 30, 17], 11, 4, CREAM, en({ k: 3 })); } });
    return [...out, ...corners('squeeze', RED, 18), arrows, ...beads(66, 11, ball(6.5, [[255, 236, 170], [255, 206, 84]], 17))];
  },
  plunger(A) {
    const s = A.solids[0], [x, y] = at(...s.a), R = s.r; return [(k) => {
      k.disc([x, y, 2], R, 12, 8, [196, 40, 40], en()).disc([x, y, 16], R - 15, 9, 7, [222, 56, 50], en({ k: 3 })).ring([x, y, 15], R - 9, 4, [240, 92, 80], en({ k: 2 })).ball([x, y, 22], [R - 30, R - 30, 24], [228, 62, 54], en({ k: 5 })).ring([x, y, 41], 25, 5, [196, 40, 40], en({ k: 2 }))
        .rod([x, y, 40], [x + 9, y - 12, 104], 15, 14, [232, 184, 112], en({ k: 1 })).ball([x + 9, y - 12, 106], [15, 15, 11], [246, 206, 140], en({ k: 2 })).disc([x + 9, y - 12, 116], 5, 2, 1, [150, 98, 56], en({ k: 0.6 })); },
    ...beads(47, 12, (k, X, Y, n) => k.ball([X, Y, 15], [17 + 9 * rnd(n), 14 + 6 * rnd(n + 50), 11], [250, 253, 255], { k: 7 }))];
  },
  sbend(A) {
    const C = [224, 138, 62], D = [176, 98, 42], f = (i, k) => { const [p, q] = [A.solids[i], A.solids[i + 1]], a = at(...p.a), b = at(...p.b), c = at(...q.b), r = p.r; k.rod([...a.slice(0, 2), 2], [...b.slice(0, 2), 2], r - 2, r - 2, C, en()).rod([...b.slice(0, 2), 2], [...c.slice(0, 2), 2], r - 2, r - 2, C, en({ k: 6 }));
      const ringAt = (u, v, t) => { const X = u[0] + (v[0] - u[0]) * t, Y = u[1] + (v[1] - u[1]) * t, l = Math.hypot(v[0] - u[0], v[1] - u[1]), dx = (v[0] - u[0]) / l * 8, dy = (v[1] - u[1]) / l * 8; k.rod([X - dx, Y - dy, 2], [X + dx, Y + dy, 2], r, r, D, en({ k: 1 })); for (const o of [-1, 1]) k.ball([X - dy / 8 * 17 * o, Y + dx / 8 * 17 * o, 33], [4, 4, 4], [255, 200, 130], en({ k: 0.6 })); };
      ringAt(a, b, 0.42); ringAt(b, c, 0.1); ringAt(b, c, 0.84); k.coil([...b.slice(0, 2), 36], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, 37], [...c.slice(0, 2), 34], 3, 2, [255, 198, 134], en({ k: 3 }));
      k.disc([c[0], c[1], 33], 15, 6, 2, [206, 56, 52], en({ k: 1 })); for (let n = 0; n < 5; n++) k.ball([c[0] + K(n * TAU / 5) * 14, c[1] + S(n * TAU / 5) * 14, 36], [6, 6, 5], [226, 74, 66], en({ k: 2 })); k.ball([c[0], c[1], 39], [5, 5, 4], GOLD, en({ k: 0.6 })); };      // a stopcock on its end
    return [(k) => f(0, k), (k) => f(2, k), ...corners('sbend', A.look.side[0], 18), ...beads(74, 10, ball(4.6, [150, 164, 186], 17))];
  },
  island(A) {
    const s = A.solids[0], a = at(...s.a), b = at(...s.b), r = s.r, LEAF = [[92, 176, 84], [70, 150, 74], [112, 192, 92]], palm = (k, x, y, n0, q) => { k.coil([x - 10, y - 12, 20], [x - 6, y - 4, 44], [x, y, 66], 7, 6, [176, 124, 76], en()); for (let i = 0; i < 7; i++) { const g = n0 + i * TAU / 7, L = (46 + 10 * rnd(i + n0)) * q; k.coil([x, y, 68], [x + K(g) * L * 0.55, y + S(g) * L * 0.55, 80], [x + K(g + 0.14) * L, y + S(g + 0.14) * L, 54], 8, 3, LEAF[i % 3], en({ k: 1.2 })); } for (let i = 0; i < 3; i++) k.ball([x + K(i * 2.1 + 1) * 8, y + S(i * 2.1 + 1) * 8, 76], [6, 6, 6], [134, 84, 50], en({ k: 0.6 })); };
    return [(k) => { k.plate([0, 0, 0], [(b[0] - a[0]) / 2 + r, r, 12], r - 1, 8, [206, 168, 112], en({ k: 2 })).plate([0, 0, 12], [(b[0] - a[0]) / 2 + r - 22, r - 22, 10], r - 23, 9, [110, 184, 88], en({ k: 2 })).plate([-20, 6, 22], [(b[0] - a[0]) / 2 + r - 74, r - 56, 9], r - 57, 9, [132, 202, 100], en({ k: 5 })); },
      (k) => { for (let i = 0; i < 26; i++) { const t = (i + 0.3 * rnd(i)) / 26 * TAU, ex = (b[0] - a[0]) / 2, c = K(t), q = S(t), rr = 9 + 5 * rnd(i + 7), R = r - rr - 1; k.ball([(c > 0 ? ex : -ex) * Math.min(1, Math.abs(c) * 3) + c * R, q * R, 8], [rr, rr * 0.9, 9], i % 3 ? [196, 182, 164] : [170, 156, 146], en({ k: 2 })); } },
      (k) => palm(k, -128, 20, 0.3, 1), (k) => palm(k, 138, -18, 1.1, 0.92), (k) => { const R = 30; for (let i = 0; i < 15; i++) { const u = i / 14, t = u * 2.4 * TAU, q = R * (1 - u) ** 0.8; k.ball([8 + K(t) * q, 2 + S(t) * q, 30 + 34 * u], [15 * (1 - 0.5 * u), 15 * (1 - 0.5 * u), 12], POO[0], en({ k: 5 })); } for (const s2 of [-1, 1]) k.ball([8 + s2 * 9, -16, 48], [6, 5, 6], [255, 255, 250], en({ k: 0.5 })).ball([8 + s2 * 9, -19, 52], [2.8, 2.8, 3], INK, en({ k: 0.3, mat: 1 })); },
      ...beads(58, 10, (k, X, Y, n) => (n % 3 ? k.ball([X, Y, 16], [11, 9, 6], [214, 244, 250], en({ k: 2 })) : k.ball([X, Y, 17], [8, 7, 6], n % 2 ? [255, 190, 170] : [255, 232, 196], en({ k: 1 }))))];
  },
  lounge(A) {
    const C = [[238, 176, 46], [226, 96, 62], [226, 96, 62], [238, 176, 46]]; return [...A.solids.map((s, i) => (k) => { const [x, y] = at(...s.a), c = C[i]; k.disc([x, y, 2], s.r, 16, 9, mul(c, 0.84), en()).ball([x, y, 14], [s.r - 3, s.r - 3, 19], c, en({ k: 4 })); for (let n = 0; n < 8; n++) { const a = n * TAU / 8 + 0.2; k.coil([x, y, 35], [x + K(a) * 26, y + S(a) * 26, 33], [x + K(a) * 46, y + S(a) * 46, 19], 2.4, 2.4, mul(c, 0.72), en({ cut: 1, k: 3 })); } k.ball([x, y, 31], [8, 8, 5], CREAM, en({ k: 1 })); }),
      ...beads(92, 10, (k, X, Y) => k.disc([X, Y, 17], 7, 2.6, 1.6, [214, 156, 92], en({ k: 0.6 })))];
  },
  garden(A) {
    const G = [[78, 148, 66], [96, 168, 74], [64, 128, 60]], F = [[255, 244, 250], [255, 150, 190], [255, 214, 90]]; return [...A.solids.map((s, j) => (k) => { const a = at(...s.a), b = at(...s.b), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; k.rod([a[0], a[1], 0], [b[0], b[1], 0], s.r - 2, s.r - 2, G[2], {}); const n = 11; for (let i = 0; i < n; i++) for (const o of [-1, 1]) { const t = -12 + (l + 24) * i / (n - 1), w = o * (11 + 4 * rnd(i + j * 20)), r = 14 + 2 * rnd(i * 3 + o + j); k.ball([a[0] + ux * t - uy * w, a[1] + uy * t + ux * w, 16 + 7 * rnd(i + o * 9 + j)], [r, r, r * 0.9], G[(i + (o > 0)) % 3], { k: 3 }); } for (let i = 0; i < 8; i++) { const t = l * (i + 0.5) / 8, w = (rnd(i * 7 + j) - 0.5) * 30; k.ball([a[0] + ux * t - uy * w, a[1] + uy * t + ux * w, 36], [4.6, 4.6, 4], F[(i + j) % 3], en({ k: 0.5 })); } }),
      ...beads(34, 10, (k, X, Y, n) => k.disc([X, Y, 14], 12.5, 6, 4, n % 2 ? [204, 138, 84] : [172, 108, 62], { k: 0.6 }))];
  },
  moon(A) {
    const V = A.look.side[0], R = [152, 148, 178]; return [...A.solids.filter((s) => s.wall).map((s, j) => (k) => { const a = at(...s.a), b = at(...s.b), l = Math.hypot(b[0] - a[0], b[1] - a[1]); k.plate([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4], [l / 2 + s.r, s.r, 14], s.r - 1, 7, V, en({ rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI] })); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, w = (rnd(i + j * 9) - 0.5) * 50; k.ball([a[0] + (b[0] - a[0]) * t + w * 0.5, a[1] + (b[1] - a[1]) * t + w * 0.7, 20], [7 + 9 * rnd(i * 5 + j), 7 + 9 * rnd(i * 5 + j), 8], mul(V, 0.8), en({ cut: 1, k: 3 })); } }),
      ...A.solids.filter((s) => !s.wall).map((s, j) => (k) => { const [x, y] = at(...s.a); k.disc([x, y, 0], s.r - 1, 12, 8, R, {}).ball([x, y, 4], [s.r - 3, s.r - 4, 36], R, { k: 4 }); for (let i = 0; i < 7; i++) { const a = i * 2.4 + j, q = 8 + 30 * Math.sqrt(i / 7), r = 6 + 7 * rnd(i + j * 11); k.ball([x + K(a) * q, y + S(a) * q, 40 - q * q * 0.011], [r, r, r * 0.6], mul(R, 0.78), { cut: 1, k: 3 }); } if (!j) k.rod([x + 4, y + 4, 34], [x + 4, y + 4, 84], 2.6, 2.6, [236, 236, 244], en()).box([x + 24, y + 4, 78], [20, 12, 2], 1.5, [255, 206, 74], en({ rot: [0, 8, 6] })).ball([x + 24, y + 1, 82], [8, 6, 3], POO[0], en({ k: 0.6 })).ball([x + 24, y + 7, 82], [4.5, 4, 3], POO[0], en({ k: 1.5 })); }),
      ...corners('moon', V, 18), ...beads(86, 10, ball(5, [[250, 214, 96], [190, 176, 240]], 17))];
  },
};

/* the floors that are laid of pieces; the others are one sheet of their first colour */
const LAID = { 0: { tw: 60, th: 60, gap: 1.5, r: 5, bulge: 1.7, tilt: 1.1 }, 1: { tw: 240, th: 39, stagger: 0.37, gap: 1.1, r: 1.5, bulge: 1, tilt: 0.5 }, 3: { tw: 100, th: 78, stagger: 0.5, gap: 5, r: 17, bulge: 3, tilt: 2.2 } }, SHEET = { tw: 6000, th: 6000, gap: 0, r: 0, bulge: 0.01, tilt: 0 };
/** everything the darkroom needs for a room */
export function roomScene(id, upright, LIGHT) {
  const A = ARENAS[id] || ARENAS.washroom, T = A.look, W = P.L + 2 * ROOM.x, H = P.W + 2 * ROOM.y, mid = [W / 2, H / 2, 0], o = (seed, lump = 0.5, cell = 30) => ({ seed, lump, cell }), laid = LAID[T.pattern];
  const zones = [{ y0: -30, y1: H + 24, col: 0, z: -3, ...(laid || SHEET) }], colors = laid ? T.colors : [T.colors[0], T.colors[0], T.colors[0], T.colors[0]];
  // the light always comes from the top left of the SCREEN: standing up, the pitch's own +x is the top of it
  return { w: W, h: H, px: 1, ss: 2, ao: 14, dir: upright ? [0.62, 0.52, 0.68] : [-0.52, 0.62, 0.68], ...LIGHT, wall: { turn: laid ? W : 6000, colors, zones },
    objs: [solid(lines(A), mid, o(2.1, 0.4)), solid(wall(-1, T.side[0]), mid, o(2.9, 1)), solid(wall(1, T.side[1]), mid, o(3.7, 1)), ...DECOR[A.id](A).map((f, i) => solid(f, mid, o(11 + i * 1.3, 0.6, 26))), solid(toilet(-1), mid, o(4.4, 0.5)), solid(toilet(1), mid, o(5.1, 0.5)), solid(seat(-1), mid, o(6.3, 0.3, 24)), solid(seat(1), mid, o(7.9, 0.3, 24))] };
}
void FILL;
