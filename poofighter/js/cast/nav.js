// Which ledge am I on, which one next: a small graph over the level's platforms, and the lob's ballistics.
import { num } from './util.js';

/** Index of the platform under (x, feetY): the first top at or below the feet. */
export function platUnder(plats, x, y, pad = 12) {
  let best = -1, top = Infinity;
  for (let k = 0; k < plats.length; k++) {
    const q = plats[k];
    if (q.kind === 'wall' || x < q.x - pad || x > q.x + q.w + pad) continue;
    if (q.y >= y - 14 && q.y < top) { top = q.y; best = k; }
  }
  return best;
}

/** next[a][b] = the platform to go to from a when heading for b (-1: no way). */
export function buildNav(plats, rise, reach) {
  const n = plats.length;
  const cost = [], next = [];
  for (let a = 0; a < n; a++) {
    const drops = new Set();
    const A = plats[a];
    if (A.kind !== 'wall') {
      for (let s = 0; s <= 12; s++) {
        const k = platUnder(plats, A.x - 30 + (A.w + 60) * s / 12, A.y + 30, 0);
        if (k >= 0) drops.add(k);
      }
    }
    cost.push([]); next.push([]);
    for (let b = 0; b < n; b++) {
      const B = plats[b];
      const gap = Math.max(0, B.x - (A.x + A.w), A.x - (B.x + B.w));
      let c = Infinity;
      if (a === b) c = 0;
      else if (A.kind === 'wall' || B.kind === 'wall') c = Infinity;
      else if (B.y < A.y - 8 ? A.y - B.y <= rise && gap <= reach * 0.6 : gap > 0 && gap <= reach) c = 1.2 + gap / 400;
      else if (drops.has(b)) c = 1;
      cost[a].push(c); next[a].push(Number.isFinite(c) ? b : -1);
    }
  }
  for (let k = 0; k < n; k++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const c = cost[a][k] + cost[k][b];
    if (c < cost[a][b] - 1e-9) { cost[a][b] = c; next[a][b] = next[a][k]; }
  }
  return { cost, next };
}

/** Is there a platform between two heights at x? */
export function clearDrop(plats, x, y0, y1) {
  for (const q of plats) if (q.kind !== 'wall' && q.y > y0 + 2 && q.y < y1 - 6 && x > q.x - 8 && x < q.x + q.w + 8) return false;
  return true;
}

/** Launch speed to hit a point `x` ahead (> 0) and `dy` below (< 0 above), at `angle`; 0 when it cannot. */
export function speedFor(x, dy, angle, g) {
  const c = Math.cos(angle), den = 2 * c * c * (dy + x * Math.tan(angle));
  return x > 0 && den > 1 ? Math.sqrt(g * x * x / den) : 0;
}

/** Does the arc from (x, y) get to within `near` of (tx, ty) before it hits a platform? */
export function arcClear(plats, x, y, vx, vy, g, tx, ty, near = 45) {
  let px = x, py = y;
  const dt = 1 / 45;
  for (let t = dt; t < 2.6; t += dt) {
    const nx = x + vx * t, ny = y + vy * t + g * t * t / 2;
    if (Math.abs(nx - tx) < near && Math.abs(ny - ty) < near) return true;
    if (nx < 0 || nx > 1600 || ny > 900) return false;
    for (const q of plats) {
      if (nx < q.x || nx > q.x + q.w) continue;
      if ((ny > q.y && ny < q.y + q.h) || (py <= q.y && ny >= q.y) || (py >= q.y + q.h && ny <= q.y + q.h)) return false;
    }
    px = nx; py = ny;
  }
  return px === tx;
}

/** Where a falling arc crosses height y (its x), or NaN. */
export function arcLand(x, y, vx, vy, g, atY) {
  const disc = vy * vy + 2 * g * (atY - y);
  return disc < 0 ? NaN : x + vx * num((-vy + Math.sqrt(disc)) / g);
}
