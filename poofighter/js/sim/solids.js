// The level: up to 24 solid rectangles plus the walls and floor of the world. A particle's position is
// always outside every solid; each substep its path is swept against the rectangles grown by its size.
import { CEILING } from './params.js';

const CELL = 40;
const MAX_RECTS = 24;
const REACH = 40;            // most a particle can move in a substep, plus its size

export function createSolids(w, h) {
  const gw = Math.ceil(w / CELL), gh = Math.ceil(h / CELL);
  const near = new Int32Array(gw * gh);      // bit k: rectangle k is within reach of this cell
  const X0 = new Float64Array(MAX_RECTS), Y0 = new Float64Array(MAX_RECTS);
  const X1 = new Float64Array(MAX_RECTS), Y1 = new Float64Array(MAX_RECTS);
  const C = { x: 0, y: 0, nx: 0, ny: 0, count: 0, ceiling: CEILING }; // result of move()
  let n = 0;

  function set(rects) {
    n = 0; near.fill(0);
    if (!rects) return;
    for (const q of rects) {
      if (n >= MAX_RECTS) break;
      if (!q || !(q.w > 0) || !(q.h > 0) || !Number.isFinite(q.x) || !Number.isFinite(q.y)) continue;
      X0[n] = q.x; Y0[n] = q.y; X1[n] = q.x + q.w; Y1[n] = q.y + q.h;
      for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
        if (cx * CELL < X1[n] + REACH && (cx + 1) * CELL > X0[n] - REACH
          && cy * CELL < Y1[n] + REACH && (cy + 1) * CELL > Y0[n] - REACH) near[cy * gw + cx] |= 1 << n;
      }
      n++;
    }
  }

  function maskAt(x, y) {
    let cx = (x / CELL) | 0, cy = (y / CELL) | 0;
    if (cx < 0) cx = 0; else if (cx >= gw) cx = gw - 1;
    if (cy < 0) cy = 0; else if (cy >= gh) cy = gh - 1;
    return near[cy * gw + cx];
  }

  /** nearest face (1 top, 2 bottom, 3 left, 4 right) given the depths behind each, but not one that leads
   *  out of the world: under the floor there is nothing */
  function exit(a, b, c, d, left, right, bottom) {
    if (left <= 0) a = Infinity;
    if (right >= w) b = Infinity;
    if (bottom >= h) d = Infinity;
    const lo = Math.min(a, b, c, d);
    return lo === c ? 1 : lo === d ? 2 : lo === a ? 3 : 4;
  }

  /** Move from (px, py), known to be outside, to (x, y). C.x/C.y = where it ends; C.nx/C.ny = the last
   *  face met (0 when none); a top face wins over a side, because it is what carries. */
  function move(px, py, x, y, e) {
    C.nx = C.ny = 0; C.count = 0;
    for (let mask = maskAt(px, py), pass = 0; pass < 2; pass++) {
      let changed = false;
      for (let m = mask; m; m &= m - 1) {
        const k = 31 - Math.clz32(m & -m);
        const L = X0[k] - e, R = X1[k] + e, T = Y0[k] - e, B = Y1[k] + e;
        if ((px < x ? px : x) >= R || (px > x ? px : x) <= L || (py < y ? py : y) >= B || (py > y ? py : y) <= T) continue;
        // the face it came in through: the one whose crossing lies on the rectangle
        const EPS = 0.02, dx = x - px, dy = y - py;
        let face = 0, tt = -1;
        if (py <= T + EPS && y > T) { const t = dy > 1e-9 ? Math.max(0, (T - py) / dy) : 0, a = px + dx * t; if (a > L && a < R) { face = 1; tt = t; } }
        else if (py >= B - EPS && y < B) { const t = dy < -1e-9 ? Math.max(0, (B - py) / dy) : 0, a = px + dx * t; if (a > L && a < R) { face = 2; tt = t; } }
        if (px <= L + EPS && x > L) { const t = dx > 1e-9 ? Math.max(0, (L - px) / dx) : 0, b = py + dy * t; if (b > T && b < B && t > tt) { face = 3; } }
        else if (px >= R - EPS && x < R) { const t = dx < -1e-9 ? Math.max(0, (R - px) / dx) : 0, b = py + dy * t; if (b > T && b < B && t > tt) { face = 4; } }
        if (!face) {
          if (!(x > L && x < R && y > T && y < B)) continue; // passed the corner
          // it was inside (the level changed, or it grew): out through the nearest face
          face = exit(px - L, R - px, py - T, B - py, L, R, B);
        }
        if (face === 1) { y = T; C.ny = -1; } else if (face === 2) { y = B; if (C.ny === 0) C.ny = 1; }
        else if (face === 3) { x = L; C.nx = -1; } else { x = R; C.nx = 1; }
        C.count++; changed = true;
      }
      if (!changed) break;
    }
    const lo = e, hi = w - e, dn = h - e;
    if (x < lo) { x = lo; C.nx = 1; } else if (x > hi) { x = hi; C.nx = -1; }
    if (y > dn) { y = dn; C.ny = -1; } else if (y < CEILING) { y = CEILING; C.ny = 1; }
    C.x = x; C.y = y;
    return C;
  }

  /** Nothing starts inside a wall: push a point out through the nearest face. */
  function eject(x, y, e) {
    C.nx = C.ny = 0;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let k = 0; k < n; k++) {
        const a = x - X0[k] + e, b = X1[k] + e - x, c = y - Y0[k] + e, d = Y1[k] + e - y;
        if (!(a > 0 && b > 0 && c > 0 && d > 0)) continue;
        const f = exit(a, b, c, d, x - a, x + b, y + d);
        if (f === 1) y -= c; else if (f === 2) y += d; else if (f === 3) x -= a; else x += b;
        moved = true;
      }
      x = Math.min(w - e, Math.max(e, x)); y = Math.min(h - e, Math.max(CEILING, y));
      if (!moved) break;
    }
    C.x = x; C.y = y;
    return C;
  }

  function inside(x, y) {
    if (x < 0 || x > w || y > h) return true;
    for (let k = 0; k < n; k++) if (x > X0[k] && x < X1[k] && y > Y0[k] && y < Y1[k]) return true;
    return false;
  }

  /** share of the rectangle (x, y, s, s) that is solid, for the field (solids are taken not to overlap) */
  function shareOf(x, y, s) {
    let a = 0;
    for (let k = 0; k < n; k++) {
      const u = Math.min(x + s, X1[k]) - Math.max(x, X0[k]), v = Math.min(y + s, Y1[k]) - Math.max(y, Y0[k]);
      if (u > 0 && v > 0) a += u * v;
    }
    return Math.min(1, a / (s * s));
  }

  return { set, move, eject, inside, shareOf, maskAt };
}
