// The poop that sticks. Two things together make a covered fighter: the skin is painted (shaders.js, from how full each part is), and on top of that sit lumps, drips and at last a heap.
// Every lump has a place of its own on a part of the body and shows up when that part is full enough, small first: so the picture follows the number, and what has landed stays where it is
// through every pose. The eyes are always left free.
import { MAT, qrot, unit, basis } from './lumps.js';
import { hash } from '../art/util.js';
import { POO } from './figure.js';
const S = Math.sin, K = Math.cos, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* on the head: x to his left as we look at him, y up, z out of the face; full: how full the head must be; size in head radii */
const HEAD = [[0.42, 0.80, 0.50, 0.05, 0.27], [-0.86, 0.48, 0.30, 0.14, 0.26], [0.80, -0.62, 0.50, 0.20, 0.22], [-0.30, 0.90, 0.42, 0.28, 0.32], [-0.84, -0.52, 0.48, 0.34, 0.23], [0.92, 0.40, 0.20, 0.40, 0.29],
  [0.05, -0.96, 0.52, 0.46, 0.25], [0.05, 0.84, 0.66, 0.52, 0.25], [0.97, -0.10, 0.0, 0.56, 0.30], [-0.99, -0.02, 0.05, 0.60, 0.30], [0.45, -0.88, 0.45, 0.66, 0.24], [-0.45, -0.88, 0.45, 0.72, 0.24], [0.62, 0.72, 0.42, 0.78, 0.30], [-0.62, 0.74, 0.40, 0.82, 0.32]];
/* on the body: a: degrees round from the middle of his front, up: -1 seat .. 1 shoulders */
const FRONT = [[12, 0.30, 0.05], [-38, -0.10, 0.14], [46, 0.55, 0.20], [-20, 0.72, 0.28], [30, -0.35, 0.34], [70, 0.10, 0.40], [-66, 0.40, 0.46], [-4, 0.0, 0.54], [58, -0.40, 0.62], [-50, -0.50, 0.68], [80, 0.80, 0.74], [-84, 0.80, 0.80], [10, 0.92, 0.86]];
const BACK = [[180, 0.45, 0.06], [140, 0.05, 0.18], [215, 0.10, 0.28], [160, 0.80, 0.38], [205, 0.75, 0.48], [115, 0.55, 0.58], [240, 0.45, 0.66], [180, 0.0, 0.74], [130, 0.92, 0.84], [225, 0.95, 0.90]];
const LIMB = [[0.62, 0.6, 0.08], [0.38, -0.8, 0.24], [0.80, 2.4, 0.40], [0.50, 1.7, 0.56], [0.24, 0.3, 0.70], [0.92, -0.4, 0.84]];
const DRIPS = [[-14, -0.05, 0.22], [40, 0.10, 0.38], [-52, 0.05, 0.52], [16, -0.30, 0.66], [66, 0.30, 0.80]];

export function stick(k, r, L, P, T) {
  const H = r.H, M = { mat: MAT.muck, k: 1 }, flip = r.f, spots = k.stuck = []; const grow = (full, at) => { const u = clamp((full - at) / 0.30, 0, 1); return u <= 0 ? 0 : (0.42 + 0.58 * Math.sqrt(u)) * (1 + 0.55 * clamp((full - 0.7) / 0.3, 0, 1)); };
  /** a lump lying on a surface: at p, which looks along n */
  const lump = (p, n, q, i, flat = 0.62) => { M.k = q * 0.45; M.seed = hash(i * 3 + 1) * 3; M.rot = basis([n[1] * 0.6 + 0.1, 1 - Math.abs(n[1]) * 0.7, 0.2], n); k.ball([p[0] - n[0] * q * 0.10, p[1] - n[1] * q * 0.10, p[2] - n[2] * q * 0.10], [q * (1.05 + 0.3 * hash(i)), q * (0.80 + 0.3 * hash(i + 9)), q * flat], POO, M); M.rot = undefined; spots.push([p[0], p[1]]); };
  const lagX = r.lagX + r.lagE * 0.6;
  { // head
    const [c, hq, rx, ry, rz] = k.headAt, f = P.head; HEAD.forEach(([x, y, z, at, q], i) => { const g = grow(f, at); if (!g) return; const u = unit([x * flip, y, z]), p = qrot(hq, u[0] * rx, u[1] * ry, u[2] * rz), n = unit(qrot(hq, u[0] / rx, u[1] / ry, u[2] / rz)); lump([c[0] + p[0], c[1] + p[1], c[2] + p[2]], n, q * ry * g, i); });
    const h = clamp((f - 0.62) / 0.36, 0, 1); if (h > 0) { // the heap on top: a proper one, leaning after him
      const s = ry * (0.45 + 0.85 * h), lean = clamp(-lagX * 0.012, -0.35, 0.35); let y = ry * 0.86, w = 0.62; for (let i = 0; i < 4; i++) { const p = qrot(hq, lean * i * s * 0.8, y, -0.05 * rz); M.k = s * 0.06; M.seed = i; M.rot = hq; k.ball([c[0] + p[0], c[1] + p[1], c[2] + p[2]], i === 3 ? [s * 0.15, s * 0.24, s * 0.15] : [s * w, s * 0.25, s * w * 0.9], POO, M); y += s * (i === 2 ? 0.26 : 0.29); w -= 0.165; } M.rot = undefined; }
  }
  const [R, X, bq, bx, by, bz, cr] = k.body, al = Math.hypot(X[0] - R[0], X[1] - R[1]);
  /** a place on the body, `a` degrees round, `up` -1..1 -> [point, which way it looks] */
  const skin = (a, up) => { a *= Math.PI / 180; const sx = S(a) * flip, sz = K(a), top = clamp((up - 0.25) / 0.6, 0, 1), rx = bx + (cr - bx) * top, rz = bz + (cr - bz) * top, y = up * by * 0.9 * (1 - top) + (al + cr * 0.35 * (up - 0.4)) * top, e = Math.sqrt(Math.max(0.08, 1 - (up * (1 - top) * 0.9) ** 2)), v = qrot(bq, sx * rx * e, y, sz * rz * e), n = unit(qrot(bq, sx, up * 0.35, sz)); return [[R[0] + v[0], R[1] + v[1], R[2] + v[2]], n]; };
  for (const [list, f, o] of [[FRONT, P.front, 20], [BACK, P.back, 40]]) list.forEach(([a, up, at], i) => { const g = grow(f, at); if (!g) return; const [p, n] = skin(a, up); lump(p, n, H * (0.046 + 0.022 * hash(i + o)) * g, i + o); });
  // what runs down: it hangs, sways after him and lets go
  DRIPS.forEach(([a, up, at], i) => { const f = P.front, g = grow(f, at); if (!g) return; const [p, n] = skin(a, up), u = (T * (0.35 + 0.2 * hash(i)) + hash(i + 5)) % 1, l = H * (0.035 + 0.085 * u) * g, w = H * 0.015 * g, x = p[0] + n[0] * w, z = p[2] + n[2] * w; M.k = 1.5; k.coil([x, p[1], z], [x - lagX * 0.10, p[1] - l * 0.5, z], [x - lagX * 0.28, p[1] - l, z], w, w * (0.7 + 0.6 * u), POO, M); });
  const limbs = (list, f, o) => { for (const [a, c, b, , th, ph] of list) LIMB.forEach(([t, turn, at], i) => { const g = grow(f, at); if (!g) return; const u = 1 - t, p = [0, 1, 2].map((j) => u * u * a[j] + 2 * u * t * c[j] + t * t * b[j]), d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), n = unit([-d[1] * S(turn + ph), d[0] * S(turn + ph), 0.55 + 0.45 * K(turn + ph)]), q = (th * 0.72 + H * 0.010) * g; lump([p[0] + n[0] * th * 0.7, p[1] + n[1] * th * 0.7, p[2] + n[2] * th * 0.7], n, q, o + i + ph * 7, 0.72); }); };
  limbs(k.arms.map((a) => a[3]), P.arms, 60); limbs(k.legs, P.legs, 80);
}
