// Shared maths for the tools: item outlines and bounds (cached), hit tests, affine transforms, stroke clean-up, pen pressure.
import { newField, writeTile, fieldKey, keyTX, keyTY, fieldEmpty, fieldHit, FIELD_THR, TT } from '../core/field.js';

export const D2R = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const normDeg = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return Math.round(a * 1000) / 1000; };
export const fmt = v => { const r = Math.round(v * 10) / 10; return String(r === 0 ? 0 : r); };

// ---- affine matrices [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f ----
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const inverse = m => { const k = 1 / (m[0] * m[3] - m[1] * m[2]); return [m[3] * k, -m[1] * k, -m[2] * k, m[0] * k, (m[2] * m[5] - m[3] * m[4]) * k, (m[1] * m[4] - m[0] * m[5]) * k]; };
export const rotation = deg => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [c, s, -s, c, 0, 0]; };
/** Scale by (sx, sy) along axes turned by deg, keeping the point (x, y) where it is. */
export const scaleAbout = (x, y, sx, sy, deg) => mul([1, 0, 0, 1, x, y], mul(rotation(deg), mul([sx, 0, 0, sy, 0, 0], mul(rotation(-deg), [1, 0, 0, 1, -x, -y]))));
export const rotateAbout = (x, y, deg) => mul([1, 0, 0, 1, x, y], mul(rotation(deg), [1, 0, 0, 1, -x, -y]));

/** Bake the linear part of L into a path's nodes. For tubes the width follows the stretch across the curve. */
export function bakePath(path, L, tube) {
  const v = (x, y) => [L[0] * x + L[2] * y, L[1] * x + L[3] * y], det = Math.abs(L[0] * L[3] - L[1] * L[2]);
  return { ...path, nodes: path.nodes.map((n, i) => {
    const [x, y] = v(n.x, n.y), [ix, iy] = v(n.ix, n.iy), [ox, oy] = v(n.ox, n.oy); let w = n.w;
    if (tube) { const t = tangent(path, i), q = v(t[0], t[1]); w = clamp(w * det / (Math.hypot(q[0], q[1]) || 1), 0.02, 20); }
    return { ...n, x, y, ix, iy, ox, oy, w };
  }) };
}

/** Unit direction of the curve at a node (the average of both sides at a corner). */
export function tangent(path, i) {
  const N = path.nodes, n = N.length, a = N[i], prev = i > 0 ? N[i - 1] : path.closed ? N[n - 1] : null, next = i < n - 1 ? N[i + 1] : path.closed ? N[0] : null;
  const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-6 ? [x / l, y / l] : null; };
  const into = prev && (unit(-a.ix, -a.iy) || unit(a.x - prev.x - prev.ox, a.y - prev.y - prev.oy) || unit(a.x - prev.x, a.y - prev.y));
  const out = next && (unit(a.ox, a.oy) || unit(next.x + next.ix - a.x, next.y + next.iy - a.y) || unit(next.x - a.x, next.y - a.y));
  if (into && out) return unit(into[0] + out[0], into[1] + out[1]) || out;
  return into || out || [1, 0];
}

export function splitSegment(path, seg, t) {   // fallback for geom.splitSegment
  const N = path.nodes, bi = (seg + 1) % N.length, a = N[seg], b = N[bi], L = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const p0 = [a.x, a.y], p1 = [a.x + a.ox, a.y + a.oy], p2 = [b.x + b.ix, b.y + b.iy], p3 = [b.x, b.y], q0 = L(p0, p1), q1 = L(p1, p2), q2 = L(p2, p3), r0 = L(q0, q1), r1 = L(q1, q2), m = L(r0, r1);
  const straight = !a.ox && !a.oy && !b.ix && !b.iy, nodes = N.map(n => ({ ...n }));
  if (!straight) { nodes[seg].ox = q0[0] - a.x; nodes[seg].oy = q0[1] - a.y; nodes[bi].ix = q2[0] - b.x; nodes[bi].iy = q2[1] - b.y; }
  const mid = { x: m[0], y: m[1], ix: 0, iy: 0, ox: 0, oy: 0, c: straight ? 1 : 0, w: a.w + (b.w - a.w) * t };
  if (!straight) { mid.ix = r0[0] - m[0]; mid.iy = r0[1] - m[1]; mid.ox = r1[0] - m[0]; mid.oy = r1[1] - m[1]; }
  nodes.splice(seg + 1, 0, mid); return { path: { ...path, nodes }, index: seg + 1 };
}
export function nearestOnPath(path, x, y) {   // fallback for geom.nearestOnPath
  const N = path.nodes, segs = N.length < 2 ? 0 : path.closed ? N.length : N.length - 1; let best = null;
  for (let s = 0; s < segs; s++) {
    const a = N[s], b = N[(s + 1) % N.length], at = t => { const u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t; return [k0 * a.x + k1 * (a.x + a.ox) + k2 * (b.x + b.ix) + k3 * b.x, k0 * a.y + k1 * (a.y + a.oy) + k2 * (b.y + b.iy) + k3 * b.y]; };
    const d = t => { const p = at(t); return dist(p[0], p[1], x, y); };
    let bt = 0, bd = Infinity; for (let i = 0; i <= 32; i++) { const e = d(i / 32); if (e < bd) { bd = e; bt = i / 32; } }
    for (let h = 1 / 32; h > 1e-5; h /= 2) for (const t of [bt - h, bt + h]) if (t >= 0 && t <= 1) { const e = d(t); if (e < bd) { bd = e; bt = t; } }
    if (!best || bd < best.dist) { const p = at(bt); best = { seg: s, t: bt, x: p[0], y: p[1], dist: bd }; }
  }
  return best;
}

/** Smooth handles through a node, from its neighbours. */
export function smoothNode(path, i) {
  const N = path.nodes, n = N.length, a = N[i], p = i > 0 ? N[i - 1] : path.closed ? N[n - 1] : a, q = i < n - 1 ? N[i + 1] : path.closed ? N[0] : a;
  const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, li = dist(a.x, a.y, p.x, p.y) / 3, lo = dist(a.x, a.y, q.x, q.y) / 3;
  return { ...a, ix: -dx / l * li, iy: -dy / l * li, ox: dx / l * lo, oy: dy / l * lo, c: 0 };
}

// ---- picked points: [{ item, path, node }] ----
/** A quick "is it picked?" for a list of picked points. */
export function pickIndex(nodes) { const m = new Map(); for (const n of nodes) { let s = m.get(n.item); if (!s) m.set(n.item, s = new Set()); s.add(n.path * 1e6 + n.node); } return { any: id => m.has(id), has: (id, path, node) => { const s = m.get(id); return !!s && s.has(path * 1e6 + node); } }; }
/** Points sorted by the item they belong to: Map of id -> points. */
export function byItem(nodes) { const m = new Map(); for (const n of nodes) { const l = m.get(n.item); l ? l.push(n) : m.set(n.item, [n]); } return m; }
const hulls = new WeakMap();
/** A canvas box that holds all of an item's points, handles, curves and line width (items are immutable, so it is worked out once). */
export function pathHull(item, toCanvas) {
  let b = hulls.get(item); if (b !== undefined) return b; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, w = 0;
  for (const p of item.paths) for (const n of p.nodes) { w = Math.max(w, n.w || 0); x0 = Math.min(x0, n.x, n.x + n.ix, n.x + n.ox); x1 = Math.max(x1, n.x, n.x + n.ix, n.x + n.ox); y0 = Math.min(y0, n.y, n.y + n.iy, n.y + n.oy); y1 = Math.max(y1, n.y, n.y + n.iy, n.y + n.oy); }
  if (x0 > x1) b = null; else { const r = item.type === 'tube' ? item.width * w / 2 * item.scale : 0, q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(c => toCanvas(item, c[0], c[1])), X = q.map(c => c[0]), Y = q.map(c => c[1]); b = { x0: Math.min(...X) - r, y0: Math.min(...Y) - r, x1: Math.max(...X) + r, y1: Math.max(...Y) + r }; }
  hulls.set(item, b); return b;
}
/** The points of an item inside a canvas rectangle. */
export function nodesInRect(item, r, toCanvas) {
  const out = []; item.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { const q = toCanvas(item, n.x, n.y); if (q[0] >= r.x0 && q[0] <= r.x1 && q[1] >= r.y0 && q[1] <= r.y1) out.push({ item: item.id, path: pi, node: ni }); })); return out;
}

// ---- freehand strokes: points are [x, y, pressure] ----
/** Even spacing, then a few averaging passes, so mouse jitter never reaches the curve fitting. */
export function cleanStroke(pts, step, passes, closed) {
  const out = [pts[0].slice()]; let last = pts[0], left = step;
  const src = closed ? [...pts, pts[0]] : pts;
  for (let i = 1; i < src.length; i++) {
    let a = last; const b = src[i]; let d = dist(a[0], a[1], b[0], b[1]);
    while (d >= left && d > 0) { const t = left / d, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; out.push(q); a = q; d -= left; left = step; }
    left -= d; last = b;
  }
  const end = pts[pts.length - 1];
  if (!closed) { if (dist(out[out.length - 1][0], out[out.length - 1][1], end[0], end[1]) < step * 0.5 && out.length > 1) out.pop(); out.push(end.slice()); }
  else if (out.length > 3 && dist(out[out.length - 1][0], out[out.length - 1][1], pts[0][0], pts[0][1]) < step * 0.5) out.pop();
  let p = out; const n = p.length;
  for (let k = 0; k < passes && n > 4; k++) p = p.map((q, i) => { if (!closed && (i === 0 || i === n - 1)) return q; const a = p[(i - 1 + n) % n], b = p[(i + 1) % n]; return [0, 1, 2].map(j => (a[j] + 2 * q[j] + b[j]) / 4); });
  return p;
}
/** A loop whose end overshoots its start leaves two loose tails: cut them off where they cross. */
export function trimOvershoot(pts) {
  const n = pts.length, m = Math.floor(n * 0.25); if (n < 12) return pts;
  for (let i = 0; i < m; i++) for (let j = n - 2; j > n - 2 - m; j--) {
    const a = pts[i], b = pts[i + 1], c = pts[j], d = pts[j + 1], rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (!k) continue;
    const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && i + 1 < j) return [[a[0] + rx * t, a[1] + ry * t, a[2]], ...pts.slice(i + 1, j + 1)];
  }
  // No crossing, but the end may run alongside the start for a while: join where the two runs, going the same way, come closest.
  const gap = dist(pts[0][0], pts[0][1], pts[n - 1][0], pts[n - 1][1]); let best = null, bd = gap * 0.8;
  const way = (i, j) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(n - 1, i + 2)], c = pts[Math.max(0, j - 2)], d = pts[Math.min(n - 1, j + 2)]; return (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]); };
  for (let i = 0; i < m; i++) for (let j = n - 1; j >= n - m; j--) { const d = dist(pts[i][0], pts[i][1], pts[j][0], pts[j][1]); if (d < bd && way(i, j) > 0) { bd = d; best = [i, j]; } }
  return best ? pts.slice(best[0], best[1] + 1) : pts;
}

// ---- pen pressure and line width ----
/** The pen that is down, and how hard. A pen that lifts sends pressure 0 while it still counts as down: that keeps the last
 *  real value instead of jumping to full. Pointers that are not a pen never come here. */
export function createInk() {
  let id = null, last = 1;
  return {
    get down() { return id !== null; }, is: i => id !== null && id === i,
    press(i, p) { id = i; last = p > 0 ? p : 0.02; },   // a first contact without force is the lightest touch there is
    lift(i) { if (i === undefined || i === id) id = null; },
    read(i, p) { if (id === null || i !== id) return p > 0 ? p : 1; if (p > 0) last = p; return last; },
  };
}
/** Width multiplier of a line at pen pressure p. a = how much pressure matters, 0..1. Never above 1. */
export function penWidth(p, a) { a = Number.isFinite(a) ? clamp(a, 0, 1) : 0.7; return 1 - a * (1 - clamp(p, 0, 1)); }

const TAPER = 1.5;   // as in geom/stroke.js: a tapered end eases to nothing over this many widths
/** The tube along a polyline of [x, y, w] as [x, y, radius], cut finely enough that the radius changes by less than eps from one to the next. */
export function tubeSamples(pts, width, caps, eps, closed) {
  const n = pts.length, D = new Float64Array(n); for (let i = 1; i < n; i++) D[i] = D[i - 1] + dist(pts[i][0], pts[i][1], pts[i - 1][0], pts[i - 1][1]);
  const L = D[n - 1], R = width / 2, zone = caps === 'taper' && !closed ? Math.min(TAPER * width, L / 2) : 0, cuts = [], out = [];
  if (zone > 0) { const m = clamp(Math.ceil(R / eps * 1.6), 8, 256); for (let j = 1; j <= m; j++) cuts.push(j * zone / m); for (let j = m; j > 0; j--) cuts.push(L - j * zone / m); }
  const put = (x, y, w, d) => out.push([x, y, w * R * (zone > 0 ? Math.sin(Math.PI / 2 * clamp(Math.min(d, L - d) / zone, 0, 1)) : 1)]);
  for (let i = 0, c = 0; i < n; i++) {
    const b = pts[i];
    if (i) {
      const a = pts[i - 1], l = D[i] - D[i - 1], k = l > 0 ? Math.min(256, Math.ceil(Math.abs(b[2] - a[2]) * R / eps)) : 1, ts = []; for (let j = 1; j < k; j++) ts.push(j / k);
      while (c < cuts.length && cuts[c] < D[i]) { if (cuts[c] > D[i - 1]) ts.push((cuts[c] - D[i - 1]) / l); c++; }
      for (const t of ts.sort((u, v) => u - v)) put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, D[i - 1] + l * t);
    }
    put(b[0], b[1], b[2], D[i]);
  }
  return out;
}
/** Give the nodes fitted to a pen stroke their widths. w: the width multiplier at each point of `clean`, the evenly spaced stroke they
 *  were fitted to. Where the width between two nodes strays more than `slack` from a straight run, a node goes in (the curve stays). */
export function penNodes(G, nodes, clean, w, slack) {
  const N = nodes.length, n = clean.length, at = new Float64Array(N); let L = 0, last = null, idx = 0; const mark = [0];
  for (const s of G.samplePath({ closed: false, nodes }, 0.5)) { if (last) L += dist(s.x, s.y, last.x, last.y); while (mark.length <= s.seg) mark.push(L); last = s; }
  while (mark.length < N) mark.push(L);
  // Each node belongs to the point about as far along the stroke; the nearest point overall may be on another pass of a loop.
  for (let i = 0; i < N; i++) {
    if (i === N - 1) { at[i] = n - 1; break; } if (!i) continue;
    const c = Math.round(mark[i] / (L || 1) * (n - 1)), span = Math.ceil(n * 0.06) + 6; let bd = Infinity, b = idx;
    for (let j = Math.max(idx, c - span); j <= Math.min(n - 1, c + span); j++) { const d = dist(clean[j][0], clean[j][1], nodes[i].x, nodes[i].y); if (d < bd) { bd = d; b = j; } } at[i] = idx = b;
  }
  const out = [{ ...nodes[0], w: w[0] }];
  const run = (B, ia, ib, depth) => {   // from the last node in out to B
    const A = out[out.length - 1]; let j = -1, worst = slack;
    for (let i = ia + 2; i < ib - 1; i++) { const e = Math.abs(w[i] - (A.w + (B.w - A.w) * (i - ia) / (ib - ia))); if (e > worst) { worst = e; j = i; } }
    if (j < 0 || depth > 6) { out.push(B); return; }
    const pair = { closed: false, nodes: [A, B] }, q = G.nearestOnPath(pair, clean[j][0], clean[j][1]); if (!(q.t > 0.03 && q.t < 0.97)) { out.push(B); return; }
    const [a, m, b] = G.splitSegment(pair, 0, q.t).path.nodes; out[out.length - 1] = a; run({ ...m, w: w[j] }, ia, j, depth + 1); run(b, j, ib, depth + 1);
  };
  for (let i = 1; i < N; i++) run({ ...nodes[i], w: w[at[i]] }, at[i - 1], at[i], 0);
  return out;
}

/** Turn a sun on its circle round the canvas centre by as much as the pointer went round it, from (fx, fy) to (qx, qy).
 *  Its distance from the centre and its z stay, so its elevation does too. Returns { x, y }. */
export function turnSun(light, canvas, fx, fy, qx, qy) {
  const cx = canvas.w / 2, cy = canvas.h / 2, flat = dist(light.x, light.y, cx, cy); if (flat < 1e-6 || dist(fx, fy, cx, cy) < 1e-6 || dist(qx, qy, cx, cy) < 1e-6) return { x: light.x, y: light.y };
  const a = Math.atan2(light.y - cy, light.x - cx) + Math.atan2(qy - cy, qx - cx) - Math.atan2(fy - cy, fx - cx); return { x: cx + Math.cos(a) * flat, y: cy + Math.sin(a) * flat };
}

// ---- baked paint ----
/** Does a baked field show anywhere inside a canvas rectangle? item places the field; toLocal is doc.toLocal. */
export function fieldInRect(f, item, r, toLocal) {
  if (fieldEmpty(f)) return false; const at = (u, v) => toLocal(item, r.x0 + (r.x1 - r.x0) * u, r.y0 + (r.y1 - r.y0) * v);
  for (const [u, v] of [[0.5, 0.5], [0, 0], [1, 0], [1, 1], [0, 1]]) { const p = at(u, v); if (fieldHit(f, p[0], p[1])) return true; }   // a rectangle between two texels
  // The rectangle in texels is o + u e + v g with u, v in 0..1: walk the texels of its box, every other one, in the tiles that exist.
  const k = f.res, o = at(0, 0), a = at(1, 0), b = at(0, 1), ox = o[0] * k, oy = o[1] * k, ex = a[0] * k - ox, ey = a[1] * k - oy, gx = b[0] * k - ox, gy = b[1] * k - oy, det = ex * gy - ey * gx; if (!det) return false;
  const i0 = Math.floor(ox + Math.min(0, ex) + Math.min(0, gx)), i1 = Math.ceil(ox + Math.max(0, ex) + Math.max(0, gx)), j0 = Math.floor(oy + Math.min(0, ey) + Math.min(0, gy)), j1 = Math.ceil(oy + Math.max(0, ey) + Math.max(0, gy));
  for (const [key, t] of f.tiles) {
    const X = keyTX(key) * 64, Y = keyTY(key) * 64; if (X > i1 || X + 63 < i0 || Y > j1 || Y + 63 < j0) continue;
    for (let j = 0; j < 64; j += 2) for (let i = (j >> 1) & 1; i < 64; i += 2) {
      if (t.w[((j << 6) + i) * 2] < FIELD_THR) continue; const x = X + i + 0.5 - ox, y = Y + j + 0.5 - oy, u = (x * gy - y * gx) / det, v = (ex * y - ey * x) / det; if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return true;
    }
  }
  return false;
}
/** The same painting after the linear map L (local space, [a, b, c, d]); a new field. Sums keep their value, mass grows with the size of
 *  things, as a live blob's radius does. quick: nearest texel, and a coarser grid for a big painting, for use during a drag. */
export function stretchField(f, L, quick) {
  const det = Math.abs(L[0] * L[3] - L[1] * L[2]), grow = Math.sqrt(det), most = quick ? 250 : 3000; let res = f.res; while (res > 1 && f.tiles.size * det * (res / f.res) ** 2 > most) res /= 2;   // a huge stretch must not fill the memory
  const out = newField(res), k = res / f.res, I = inverse([L[0] * k, L[1] * k, L[2] * k, L[3] * k, 0, 0]), want = new Map();
  for (const key of f.tiles.keys()) {
    const X = keyTX(key) * 64, Y = keyTY(key) * 64; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [u, v] of [[X - 1, Y - 1], [X + 65, Y - 1], [X + 65, Y + 65], [X - 1, Y + 65]]) { const x = (L[0] * u + L[2] * v) * k, y = (L[1] * u + L[3] * v) * k; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let ty = Math.floor(y0 / 64); ty <= Math.floor(y1 / 64); ty++) for (let tx = Math.floor(x0 / 64); tx <= Math.floor(x1 / 64); tx++) if (Math.abs(tx) < 32768 && Math.abs(ty) < 32768) want.set(fieldKey(tx, ty), [tx, ty]);
  }
  let ct = null, cx = NaN, cy = NaN; const tileAt = (x, y) => { if (x !== cx || y !== cy) { cx = x; cy = y; ct = f.tiles.get(fieldKey(x, y)); } return ct; };
  for (const [tx, ty] of want.values()) {
    const c = new Float32Array(TT * 4), w = new Float32Array(TT * 2); let any = false;
    const add = (i, j, o, q) => {
      const t = tileAt(i >> 6, j >> 6); if (!t || q <= 0) return; const s = ((j & 63) << 6) + (i & 63), tw = t.w, W = tw[s * 2]; if (!(W > 0)) return;
      any = true; const tc = t.c, s4 = s * 4, o4 = o * 4; w[o * 2] += W * q; w[o * 2 + 1] += tw[s * 2 + 1] * grow * q; c[o4] += tc[s4] * q; c[o4 + 1] += tc[s4 + 1] * q; c[o4 + 2] += tc[s4 + 2] * q; c[o4 + 3] += tc[s4 + 3] * q;
    };
    for (let j = 0, o = 0; j < 64; j++) for (let i = 0; i < 64; i++, o++) {
      const X = tx * 64 + i + 0.5, Y = ty * 64 + j + 0.5, u = I[0] * X + I[2] * Y, v = I[1] * X + I[3] * Y;
      if (quick) { add(Math.floor(u), Math.floor(v), o, 1); continue; }
      const a = Math.floor(u - 0.5), b = Math.floor(v - 0.5), fu = u - 0.5 - a, fv = v - 0.5 - b;
      add(a, b, o, (1 - fu) * (1 - fv)); add(a + 1, b, o, fu * (1 - fv)); add(a, b + 1, o, (1 - fu) * fv); add(a + 1, b + 1, o, fu * fv);
    }
    if (any) { const t = writeTile(out, tx, ty); t.c.set(c); t.w.set(w); }
  }
  return out;
}

/** Outlines, bounds and hit tests of items, cached per item object (items are immutable). */
export function createShapes(app) {
  const { store: S, doc: D } = app, cache = new WeakMap();
  const polys = item => { let c = cache.get(item); if (!c) cache.set(item, c = {}); if (!c.shape) c.shape = app.geom.itemPolygons(item); return c.shape; };
  const cached = (item, key, make) => {
    let c = cache.get(item); if (!c) cache.set(item, c = {});
    const s = item.type === 'paint' ? S.paint.get(item.id) : null, v = s ? s.version + ':' + s.n + ':' + (s.baked ? s.baked.rev : 0) : 0;
    if (!c[key] || c[key].v !== v || c[key].s !== s) c[key] = { v, s, b: make() }; return c[key].b;
  };
  // geom counts live blobs and baked paint alike
  const localBounds = item => cached(item, 'local', () => app.geom.itemBounds(item, S.paint.get(item.id)));
  const canvasBounds = item => cached(item, 'canvas', () => app.geom.itemCanvasBounds(item, S.paint.get(item.id)));
  const hit = (item, x, y, tol) => {
    const b = canvasBounds(item); if (!b || x < b.x0 - tol || x > b.x1 + tol || y < b.y0 - tol || y > b.y1 + tol) return false;
    return app.geom.hitItem(item, x, y, tol, S.paint.get(item.id));
  };
  /** Everything visible and unlocked, top first. */
  function* stack() { const L = S.doc.layers; for (let i = L.length - 1; i >= 0; i--) if (L[i].visible && !L[i].locked) for (let j = L[i].items.length - 1; j >= 0; j--) { const item = L[i].items[j]; if (item.visible && !item.locked) yield { item, layer: L[i], index: j }; } }
  const top = (x, y, tol, want) => { for (const f of stack()) if ((!want || want(f.item)) && hit(f.item, x, y, tol)) return f; return null; };
  const inRect = (item, r) => {   // does any part of the item lie in the canvas rectangle?
    const b = canvasBounds(item); if (!b || b.x1 < r.x0 || b.x0 > r.x1 || b.y1 < r.y0 || b.y0 > r.y1) return false;
    if (b.x0 >= r.x0 && b.x1 <= r.x1 && b.y0 >= r.y0 && b.y1 <= r.y1) return true;
    if (item.type === 'paint') {
      const s = S.paint.get(item.id); if (!s) return false;
      for (let i = 0; i < s.n; i++) { const p = D.toCanvas(item, s.x[i], s.y[i]), q = s.r[i] * item.scale; if (p[0] + q >= r.x0 && p[0] - q <= r.x1 && p[1] + q >= r.y0 && p[1] - q <= r.y1) return true; }
      return fieldInRect(s.baked, item, r, D.toLocal);
    }
    for (const p of polys(item).polys) { const n = p.length / 2; let a = D.toCanvas(item, p[n * 2 - 2], p[n * 2 - 1]); for (let i = 0; i < n; i++) { const c = D.toCanvas(item, p[i * 2], p[i * 2 + 1]); if (segInRect(a, c, r)) return true; a = c; } }
    const l = D.toLocal(item, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2); return app.geom.pointInPolys(polys(item), l[0], l[1]);
  };
  return { polys, localBounds, canvasBounds, hit, top, stack, inRect };
}
function segInRect(a, b, r) {   // Liang-Barsky
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
    if (!p) { if (q < 0) return false; continue; }
    const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
