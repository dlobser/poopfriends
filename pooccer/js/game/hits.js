// Everything that runs into something: kart and ball, kart and kart, kart and wall. Impulses between moving bodies; e is never above 1, so nothing gains by it.
import { KART as K, BALL as B } from '../core/catalog.js';
import { wallAt, OUT } from './pitch.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), CL = K.hl - K.round, CW = K.hw - K.round, SEG = K.hl - K.hw;
const T = { pen: 0, nx: 0, ny: 0, bx: 0, by: 0, cx: 0, cy: 0, front: 0 };
/** kart (a rounded box) against ball: how deep, the way out (n), and the way the ball is sent (b), which is rounder than the box: off centre goes off to that side */
export function touching(k, b) {
  const c = Math.cos(k.a), s = Math.sin(k.a), rx = b.x - k.x, ry = b.y - k.y, lx = rx * c + ry * s, ly = -rx * s + ry * c, qx = clamp(lx, -CL, CL), qy = clamp(ly, -CW, CW); let ex = lx - qx, ey = ly - qy, d = Math.hypot(ex, ey);
  if (d >= b.r + K.round) return null; if (d < 1e-6) { if (CL - Math.abs(lx) < CW - Math.abs(ly)) { ex = Math.sign(lx) || 1; ey = 0; d = -(CL - Math.abs(lx)); } else { ex = 0; ey = Math.sign(ly) || 1; d = -(CW - Math.abs(ly)); } } else { ex /= d; ey /= d; }
  let hx = ex, hy = ey; if (Math.abs(qx) >= CL - 0.01) { const fx = lx - Math.sign(qx) * B.nose, fl = Math.hypot(fx, ly) || 1; hx = ex * 0.25 + fx / fl * 0.75; hy = ey * 0.25 + ly / fl * 0.75; const l = Math.hypot(hx, hy) || 1; hx /= l; hy /= l; }
  T.pen = b.r + K.round - d; T.nx = ex * c - ey * s; T.ny = ex * s + ey * c; T.bx = hx * c - hy * s; T.by = hx * s + hy * c; T.front = hx; T.cx = b.x - T.nx * b.r; T.cy = b.y - T.ny * b.r; return T;
}
const O = { dv: 0, x: 0, y: 0, nx: 0, ny: 0, front: 0 };
/** the knock itself -> how much the ball's speed changed (in O), or null */
export function knock(k, b, t) {
  const w = clamp(k.w, -B.swing, B.swing), px = t.cx - k.x, py = t.cy - k.y, kx = k.vx - w * py, ky = k.vy + w * px, ux = b.vx - kx, uy = b.vy - ky, un = ux * t.bx + uy * t.by; if (un >= 0) return null;
  const e = k.ram > 0 && t.front > 0.5 ? B.ram : B.e[0] + (B.e[1] - B.e[0]) * clamp((-un - B.e[2]) / (B.e[3] - B.e[2]), 0, 1), im = 1 / b.m + 1 / K.m, j = -(1 + e) * un / im, tx = -t.by, ty = t.bx, ut = ux * tx + uy * ty, jt = -clamp(ut / im, -B.rub * j, B.rub * j), jx = j * t.bx + jt * tx, jy = j * t.by + jt * ty, ox = b.vx, oy = b.vy;
  b.vx += jx / b.m; b.vy += jy / b.m; k.vx -= jx / K.m; k.vy -= jy / K.m; const v = Math.hypot(b.vx, b.vy), v0 = Math.max(B.soft, Math.hypot(ox, oy)); if (v > v0) { const n = Math.min(B.most, v0 + (v - v0) * B.give) / v; b.vx *= n; b.vy *= n; }
  O.dv = Math.hypot(b.vx - ox, b.vy - oy); O.x = t.cx; O.y = t.cy; O.nx = t.bx; O.ny = t.by; O.front = t.front; return O;
}
/** a kart and the wall: its two round ends -> how fast it hit */
export function kartWall(k) {
  let hit = 0; const c = Math.cos(k.a), s = Math.sin(k.a); for (const e of [SEG, -SEG]) {
    const x = k.x + c * e, y = k.y + s * e, d = wallAt(x, y, K.hw, false); if (d <= 0) continue; k.x += OUT.x * d; k.y += OUT.y * d; const vn = k.vx * OUT.x + k.vy * OUT.y; if (vn < 0) { const r = OUT.bouncy ? 1.75 : vn < -120 ? 1.28 : 1; k.vx -= r * vn * OUT.x; k.vy -= r * vn * OUT.y; if (-vn > hit) { hit = -vn; kartWall.x = x - OUT.x * K.hw; kartWall.y = y - OUT.y * K.hw; kartWall.nx = OUT.x; kartWall.ny = OUT.y; kartWall.bouncy = OUT.bouncy; } }
  } return hit;
}
const Q = { nx: 0, ny: 0, x: 0, y: 0, v: 0, va: 0, vb: 0 };
/** two karts (two pills): pushed apart, and the faster one's speed goes into the other -> Q, or null */
export function kartKart(a, b) {
  const ax = Math.cos(a.a) * SEG, ay = Math.sin(a.a) * SEG, bx = Math.cos(b.a) * SEG, by = Math.sin(b.a) * SEG; if (Math.abs(a.x - b.x) > 2 * K.hl || Math.abs(a.y - b.y) > 2 * K.hl) return null;
  let best = 1e9, p = 0, q = 0; const near = (px, py, cx, cy, dx, dy) => clamp(((px - cx) * dx + (py - cy) * dy) / (dx * dx + dy * dy), -1, 1), test = (s, t) => { const d = Math.hypot(b.x + bx * t - a.x - ax * s, b.y + by * t - a.y - ay * s); if (d < best) { best = d; p = s; q = t; } };
  for (const t of [-1, 1]) test(near(b.x + bx * t, b.y + by * t, a.x, a.y, ax, ay), t); for (const s of [-1, 1]) test(s, near(a.x + ax * s, a.y + ay * s, b.x, b.y, bx, by));
  const cr = ax * by - ay * bx; if (Math.abs(cr) > 1e-3) { const s = ((b.x - a.x) * by - (b.y - a.y) * bx) / cr, t = ((b.x - a.x) * ay - (b.y - a.y) * ax) / cr; if (Math.abs(s) <= 1 && Math.abs(t) <= 1) test(s, t); }
  const pen = 2 * K.hw - best; if (pen <= 0) return null; let nx = b.x + bx * q - a.x - ax * p, ny = b.y + by * q - a.y - ay * p, l = Math.hypot(nx, ny); if (l < 1e-3) { nx = b.x - a.x; ny = b.y - a.y; l = Math.hypot(nx, ny); if (l < 1e-3) { nx = 0; ny = 1; l = 1; } } nx /= l; ny /= l;
  a.x -= nx * pen / 2; a.y -= ny * pen / 2; b.x += nx * pen / 2; b.y += ny * pen / 2; const x = a.x + ax * p + nx * K.hw, y = a.y + ay * p + ny * K.hw, rax = x - a.x, ray = y - a.y, rbx = x - b.x, rby = y - b.y;
  Q.va = a.vx * nx + a.vy * ny; Q.vb = -(b.vx * nx + b.vy * ny); const un = -(Q.va + Q.vb); Q.nx = nx; Q.ny = ny; Q.x = x; Q.y = y; Q.v = 0; if (un >= 0) return null; Q.v = -un;
  const j = -(1 + (a.ram > 0 || b.ram > 0 ? 0.85 : 0.5)) * un / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; a.w -= (rax * ny - ray * nx) * j * 0.00035; b.w += (rbx * ny - rby * nx) * j * 0.00035; return Q;
}
