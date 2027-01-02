// The walls and everything that stands on the floor, for anything round. wallAt(x, y, r, ball) -> how deep it is in something (0: not at all), with the way out in OUT.x, OUT.y.
// A ball may go through the goals; for a kart the wall goes straight across them.
// Which place it is (core/arenas.js): useArena(id) before anything else here. A match does it at every step, so several matches in different places may run side by side.
import { PITCH as P } from '../core/catalog.js';
import { ARENAS, FLOORS, FILL } from '../core/arenas.js';
export const OUT = { x: 0, y: 0, gap: 0, bouncy: false };
const HX = P.L / 2, HY = P.W / 2, C = P.corner, made = new Map();
let A = null;
function make(id) {
  const D = ARENAS[id] || ARENAS.washroom; return { id: D.id, D, n: D.solids.length, S: D.solids.map((s) => { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1]; return { x: s.a[0], y: s.a[1], dx, dy, l2: dx * dx + dy * dy, r: s.r, wall: !!s.wall, bouncy: !!s.bouncy }; }), floor: FLOORS[D.floor], patches: D.patches.map((p) => ({ ...p, r2: p.r * p.r, floor: FLOORS[p.floor] })), launch: D.launch || null, nav: null };
}
export function useArena(id) { if (A && A.id === id) return A; A = made.get(id); if (!A) made.set(id, A = make(id)); return A; }
useArena('washroom');

export function wallAt(x, y, r, ball) {
  const px = x - HX, py = y - HY, ax = Math.abs(px), ay = Math.abs(py), sx = px < 0 ? 1 : -1, sy = py < 0 ? 1 : -1; OUT.bouncy = false; let d, mouth = false;
  if (ball && ay < P.mouth && HX - ax < HY - ay) {      // in front of a goal: only the two ends of its rim
    mouth = true; const qx = ax - HX, qy = ay - P.mouth, l = Math.hypot(qx, qy) || 1e-6; d = l; OUT.x = -sx * qx / l; OUT.y = -sy * qy / l; if (qx >= 0) { OUT.x = 0; OUT.y = sy; d = P.mouth - ay; }
  } else {
    const qx = ax - (HX - C), qy = ay - (HY - C);
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1e-6; d = C - l; OUT.x = sx * qx / l; OUT.y = sy * qy / l; }
    else if (HX - ax < HY - ay) { d = HX - ax; OUT.x = sx; OUT.y = 0; } else { d = HY - ay; OUT.x = 0; OUT.y = sy; }
  }
  if (A.n) {      // the nearest of those that stand free, and softly into those that grow out of the wall
    let wd = 1e9, wx = 0, wy = 0, fd = 1e9, fx = 0, fy = 0, fb = false;
    for (const s of A.S) {
      const u = x - s.x, v = y - s.y; let t = s.l2 ? (u * s.dx + v * s.dy) / s.l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = u - s.dx * t, ey = v - s.dy * t, l = Math.sqrt(ex * ex + ey * ey) || 1e-6, q = l - s.r;
      if (s.wall) { if (q < wd) { wd = q; wx = ex / l; wy = ey / l; } } else if (q < fd) { fd = q; fx = ex / l; fy = ey / l; fb = s.bouncy; }
    }
    if (wd < 1e8) { const k = mouth ? 1e-6 : FILL; let h = 0.5 + 0.5 * (wd - d) / k; h = h < 0 ? 0 : h > 1 ? 1 : h; if (h < 1) { const nx = wx * (1 - h) + OUT.x * h, ny = wy * (1 - h) + OUT.y * h, l = Math.hypot(nx, ny) || 1e-6; d = wd * (1 - h) + d * h - k * h * (1 - h); OUT.x = nx / l; OUT.y = ny / l; } }
    if (fd < d) { d = fd; OUT.x = fx; OUT.y = fy; OUT.bouncy = fb; }
  }
  OUT.gap = d - r; return d < r ? r - d : 0;
}
/** what the floor is like there */
export function floorAt(x, y) { for (const p of A.patches) { const dx = x - p.x, dy = y - p.y; if (dx * dx + dy * dy < p.r2) return p.floor; } return A.floor; }

/** The launcher: a strip across the neck. A ball rolling through it is sped up and turned towards a spot just beside the goal it is rolling at: the upper half of the strip sends it
    above the mouth, the lower half below it, so it still wants a touch. -> true while it works on the ball */
export function launch(b, dt) {
  const Z = A.launch; if (!Z || Math.abs(b.x - Z.x) > Z.w || Math.abs(b.vx) < 40) return false; const d = b.vx > 0 ? 1 : -1, gx = d > 0 ? P.L : 0, gy = HY + (b.y < HY ? -Z.aim : Z.aim), dx = gx - b.x, dy = gy - b.y, l = Math.hypot(dx, dy), v = Math.max(Z.v, Math.hypot(b.vx, b.vy)), k = Math.min(1, dt * 11);
  b.vx += (dx / l * v - b.vx) * k; b.vy += (dy / l * v - b.vy) * k; return true;
}

/* ------------------------------------------------------------------ finding the way, for the computer drivers: a coarse net of points and the shortest way between any two of them */
const CELL = 60, NX = P.L / CELL, NY = P.W / CELL, NN = NX * NY, ROOMY = 38, nx = (i) => (i % NX + 0.5) * CELL, ny = (i) => (((i / NX) | 0) + 0.5) * CELL;
const free = (x, y) => { let d = 1e9; for (const s of A.S) { const u = x - s.x, v = y - s.y; let t = s.l2 ? (u * s.dx + v * s.dy) / s.l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = u - s.dx * t, ey = v - s.dy * t, q = Math.sqrt(ex * ex + ey * ey) - s.r; if (q < d) d = q; } return d; };
/** can something r wide go straight from a to b? Close to either end less room will do: the ball may lie against a wall */
export function clear(ax, ay, bx, by, r = 33) {
  if (!A.n) return true; const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); let t = 0; while (t < l) { const d = free(ax + dx * t / l, ay + dy * t / l), e = 2 + 0.7 * Math.min(t, l - t); if (d < (e < r ? e : r)) return false; t += Math.max(7, d - r); } return true;
}
function net() {
  const open = new Uint8Array(NN), D = new Float32Array(NN * NN).fill(1e9), next = new Int16Array(NN * NN).fill(-1), near = []; for (let i = 0; i < NN; i++) open[i] = wallAt(nx(i), ny(i), ROOMY, false) > 0 ? 0 : 1;
  for (let i = 0; i < NN; i++) { const l = []; if (open[i]) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i % NX + a, y = ((i / NX) | 0) + b, j = y * NX + x; if ((a || b) && x >= 0 && y >= 0 && x < NX && y < NY && open[j] && clear(nx(i), ny(i), nx(j), ny(j), ROOMY)) l.push([j, Math.hypot(a, b) * CELL]); } near.push(l); }
  for (let g = 0; g < NN; g++) { if (!open[g]) continue; const d = D.subarray(g * NN, g * NN + NN), q = [[0, g]]; d[g] = 0; while (q.length) { let m = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i; const [c, i] = q[m]; q[m] = q[q.length - 1]; q.pop(); if (c > d[i] + 0.01) continue;      /* (d is single precision) */ for (const [j, w] of near[i]) if (c + w < d[j] - 1e-4) { d[j] = c + w; next[g * NN + j] = i; q.push([c + w, j]); } } }      // next[g, j]: from j towards g
  return { open, D, next };
}
const nav = () => (A.nav ||= net());
/** the open point of the net nearest to x, y that can be seen from there */
function post(x, y, N) { const cx = Math.min(NX - 1, Math.max(0, (x / CELL) | 0)), cy = Math.min(NY - 1, Math.max(0, (y / CELL) | 0)); let best = -1, bd = 1e9; for (let w = 1; w < 4 && best < 0; w++) for (let b = -w; b <= w; b++) for (let a = -w; a <= w; a++) { const X = cx + a, Y = cy + b; if (X < 0 || Y < 0 || X >= NX || Y >= NY) continue; const i = Y * NX + X; if (!N.open[i]) continue; const d = Math.hypot(nx(i) - x, ny(i) - y); if (d < bd && clear(x, y, nx(i), ny(i), 24)) { bd = d; best = i; } } return best; }
export const WAY = { x: 0, y: 0, direct: true };
/** where to head now to get from a to b: b itself (direct), or the farthest point of the way round that can be seen */
export function way(ax, ay, bx, by) {
  WAY.x = bx; WAY.y = by; WAY.direct = true; if (!A.n || clear(ax, ay, bx, by)) return WAY; const N = nav(), g = post(bx, by, N); let i = post(ax, ay, N); if (g < 0 || i < 0 || N.D[g * NN + i] > 1e8) return WAY;
  WAY.direct = false; WAY.x = nx(i); WAY.y = ny(i); for (let n = 0; n < 40 && i !== g; n++) { i = N.next[g * NN + i]; if (i < 0 || !clear(ax, ay, nx(i), ny(i))) break; WAY.x = nx(i); WAY.y = ny(i); } return WAY;
}
/** how long the way is */
export function far(ax, ay, bx, by) { const l = Math.hypot(bx - ax, by - ay); if (!A.n || clear(ax, ay, bx, by)) return l; const N = nav(), g = post(bx, by, N), i = post(ax, ay, N); if (g < 0 || i < 0 || N.D[g * NN + i] > 1e8) return l + 400; return Math.max(l, Math.hypot(nx(i) - ax, ny(i) - ay) + N.D[g * NN + i] * 0.96 + Math.hypot(nx(g) - bx, ny(g) - by)); }
export const solids = () => A.n > 0, arena = () => A;
