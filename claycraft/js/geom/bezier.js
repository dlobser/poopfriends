// Bezier basics: evaluating, measuring and flattening paths, plus the per-path cache everything else uses.
// Path = { closed, nodes: [{ x, y, ix, iy, ox, oy, c, w }] }, see CONTRACT.md.

/** Evaluate segment a->b at t. Returns [x, y]. */
export function segPoint(a, b, t) {
  const x0 = a.x, y0 = a.y, x1 = a.x + a.ox, y1 = a.y + a.oy, x2 = b.x + b.ix, y2 = b.y + b.iy, x3 = b.x, y3 = b.y, u = 1 - t;
  return [u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3];
}
/** Number of bezier segments in a path. */
export const segCount = p => p.nodes.length < 2 ? 0 : p.closed ? p.nodes.length : p.nodes.length - 1;
export const isStraight = (a, b) => !a.ox && !a.oy && !b.ix && !b.iy;
export const nodeW = n => n.w == null ? 1 : n.w;

/** Unit tangent of segment a->b at t; where the derivative vanishes, the direction the curve really leaves in. null if the segment is a point. */
export function segTangent(a, b, t) {
  const p = [a.x, a.y, a.x + a.ox, a.y + a.oy, b.x + b.ix, b.y + b.iy, b.x, b.y], u = 1 - t, size = Math.abs(p[2] - p[0]) + Math.abs(p[3] - p[1]) + Math.abs(p[4] - p[2]) + Math.abs(p[5] - p[3]) + Math.abs(p[6] - p[4]) + Math.abs(p[7] - p[5]);
  if (!(size > 1e-9)) return null;
  const unit = (x, y) => { const l = Math.hypot(x, y); return l > size * 1e-6 ? [x / l, y / l] : null; };
  const d = unit(u * u * (p[2] - p[0]) + 2 * u * t * (p[4] - p[2]) + t * t * (p[6] - p[4]), u * u * (p[3] - p[1]) + 2 * u * t * (p[5] - p[3]) + t * t * (p[7] - p[5]));
  if (d) return d;
  if (t < 0.5) return unit(p[4] - p[0], p[5] - p[1]) || unit(p[6] - p[0], p[7] - p[1]);
  return unit(p[6] - p[2], p[7] - p[3]) || unit(p[6] - p[0], p[7] - p[1]);
}

const GX = [0, 0.5384693101056831, -0.5384693101056831, 0.906179845938664, -0.906179845938664], GW = [0.5688888888888889, 0.47862867049936647, 0.47862867049936647, 0.23692688505618908, 0.23692688505618908];
/** Arc length of segment a->b from 0 to t1 (Gauss-Legendre, 8 pieces). */
export function segLength(a, b, t1 = 1) {
  if (isStraight(a, b)) { const s = t1 * t1 * (3 - 2 * t1); return Math.hypot(b.x - a.x, b.y - a.y) * s; }
  const ax = a.ox, ay = a.oy, bx = b.x + b.ix - a.x - a.ox, by = b.y + b.iy - a.y - a.oy, cx = -b.ix, cy = -b.iy, h = t1 / 16; let s = 0;
  for (let k = 0; k < 8; k++) for (let j = 0; j < 5; j++) { const t = h * (2 * k + 1 + GX[j]), u = 1 - t; s += GW[j] * Math.hypot(u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy); }
  return 3 * h * s;
}

// ---- cache ----
// Results are kept per path object. Paths in the store never change, but drafts inside store.update() and strokes in
// progress do, so every lookup first compares the path with a copy of its numbers (far cheaper than flattening again).
const memo = new WeakMap();
const F = ['x', 'y', 'ix', 'iy', 'ox', 'oy', 'w'];
function same(snap, path) {
  const N = path.nodes; if (snap.length !== N.length * 7 + 1 || snap[0] !== (path.closed ? 1 : 0)) return false;
  for (let i = 0, k = 1; i < N.length; i++) { const n = N[i]; if (snap[k++] !== n.x || snap[k++] !== n.y || snap[k++] !== n.ix || snap[k++] !== n.iy || snap[k++] !== n.ox || snap[k++] !== n.oy || snap[k++] !== nodeW(n)) return false; }
  return true;
}
/** fn()'s result for this path and key, remembered until the path's numbers change. The result is shared: treat it as read-only. */
export function cached(path, key, fn) {
  let e = memo.get(path);
  if (!e || !same(e.snap, path)) {
    const s = new Float64Array(path.nodes.length * 7 + 1); s[0] = path.closed ? 1 : 0; let k = 1;
    for (const n of path.nodes) for (const f of F) s[k++] = f === 'w' ? nodeW(n) : n[f];
    memo.set(path, e = { snap: s, m: new Map() });
  }
  if (e.m.has(key)) return e.m.get(key);
  if (e.m.size > 12) e.m.clear();
  const v = fn(); e.m.set(key, v); return v;
}

// ---- flattening ----
/** Parameters t (0 excluded, 1 included) at which segment a->b is cut into chords that stay within tol of it.
 *  maxTurn (radians) also limits how far the direction may swing along one chord: a wide tube needs that on its outside. */
export function flattenSeg(a, b, tol, maxTurn = Infinity) {
  if (isStraight(a, b)) return [1];
  const out = [], tiny = tol * 0.05;
  const go = (x0, y0, x1, y1, x2, y2, x3, y3, t0, t1, depth) => {
    const dx = x3 - x0, dy = y3 - y0, l = Math.hypot(dx, dy); let dev, turn = 0;
    if (l < 1e-9) dev = Math.max(Math.hypot(x1 - x0, y1 - y0), Math.hypot(x2 - x0, y2 - y0));
    else {
      // The curve lies within 3/4 of its control points' distance from the chord (4/9 when they are on opposite sides).
      const s1 = ((x1 - x0) * dy - (y1 - y0) * dx) / l, s2 = ((x2 - x0) * dy - (y2 - y0) * dx) / l, q1 = ((x1 - x0) * dx + (y1 - y0) * dy) / l, q2 = ((x2 - x0) * dx + (y2 - y0) * dy) / l;
      dev = Math.hypot(Math.max(Math.abs(s1), Math.abs(s2)) * (s1 * s2 > 0 ? 0.75 : 4 / 9), Math.max(0, -q1, -q2, q1 - l, q2 - l));
      if (maxTurn < 7 && l > tiny) {
        const ang = (x, y) => Math.abs(Math.atan2(x * dy - y * dx, x * dx + y * dy));
        const u = Math.hypot(x1 - x0, y1 - y0) > 1e-9 ? ang(x1 - x0, y1 - y0) : ang(x2 - x0, y2 - y0), v = Math.hypot(x3 - x2, y3 - y2) > 1e-9 ? ang(x3 - x2, y3 - y2) : ang(x3 - x1, y3 - y1);
        turn = 2 * Math.max(u, v);
      }
    }
    if (depth >= 12 || (dev <= tol && turn <= maxTurn) || !(dev >= 0)) { out.push(t1); return; }
    const ax = (x0 + x1) / 2, ay = (y0 + y1) / 2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, cx = (x2 + x3) / 2, cy = (y2 + y3) / 2, px = (ax + mx) / 2, py = (ay + my) / 2, qx = (mx + cx) / 2, qy = (my + cy) / 2, x = (px + qx) / 2, y = (py + qy) / 2, t = (t0 + t1) / 2;
    go(x0, y0, ax, ay, px, py, x, y, t0, t, depth + 1); go(x, y, qx, qy, cx, cy, x3, y3, t, t1, depth + 1);
  };
  go(a.x, a.y, a.x + a.ox, a.y + a.oy, b.x + b.ix, b.y + b.iy, b.x, b.y, 0, 1, 0);
  return out;
}

/** The samples behind samplePath. The width runs linearly with distance along each segment (not with t), so inserting a node never changes a tube. */
export function rawSamples(path, tol, maxTurn) {
  const N = path.nodes, n = N.length, segs = segCount(path), out = [];
  if (!n) return out;
  if (!segs) return [{ x: N[0].x, y: N[0].y, w: nodeW(N[0]), seg: 0, t: 0 }];
  for (let s = 0; s < segs; s++) {
    const a = N[s], b = N[(s + 1) % n], wa = nodeW(a), wb = nodeW(b), ts = flattenSeg(a, b, tol, maxTurn);
    out.push({ x: a.x, y: a.y, w: wa, seg: s, t: 0 });
    if (ts.length > 1) {
      const from = out.length; let len = 0, px = a.x, py = a.y; const at = [];
      for (const t of ts) { const p = t === 1 ? [b.x, b.y] : segPoint(a, b, t); len += Math.hypot(p[0] - px, p[1] - py); px = p[0]; py = p[1]; at.push(len); if (t < 1) out.push({ x: px, y: py, w: 0, seg: s, t }); }
      for (let i = from; i < out.length; i++) out[i].w = wa + (wb - wa) * (len > 0 ? at[i - from] / len : 0);
    }
  }
  if (!path.closed) { const l = N[n - 1]; out.push({ x: l.x, y: l.y, w: nodeW(l), seg: segs - 1, t: 1 }); }
  return out;
}
const goodTol = t => t > 0 ? Math.max(1e-3, t) : 0.75;
/** Polyline through the path: [{ x, y, w, seg, t }]; no chord is further than tol from the curve. A closed path does not repeat its first point. */
export function samplePath(path, tol = 0.75) { tol = goodTol(tol); return cached(path, 's' + tol, () => rawSamples(path, tol)).slice(); }
/** Flat [x0, y0, x1, y1, ...] polyline. */
export function flattenPath(path, tol = 0.75) {
  tol = goodTol(tol);
  return cached(path, 'f' + tol, () => { const s = cached(path, 's' + tol, () => rawSamples(path, tol)), a = new Float32Array(s.length * 2); for (let i = 0; i < s.length; i++) { a[i * 2] = s[i].x; a[i * 2 + 1] = s[i].y; } return a; });
}
