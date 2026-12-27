// Shape arithmetic: unite, subtract, intersect, exclude on bezier shapes (CONTRACT.md, "Round 6", GEOM). Pure, nothing mutated.
//   1 Every side of every item becomes a curve. Where a node lies on a curve (within EPS) the curve is cut there, and pieces that
//     then run on top of each other are made ONE edge that remembers whose it is. So shared and identical edges are no special case.
//   2 The edges as fine chords: every place where two cross. The chords decide how things hang together (that cannot contradict
//     itself), the curves say where: each crossing is moved to where the curves themselves cross.
//   3 A stretch between crossings is on the result's edge when one of its sides is in the result and the other is not. Those
//     stretches are chained into loops, each written as the piece of its original curve.
//   4 check() compares the finished paths with the originals along many lines. Not right: again, slightly differently. Never right: null.
// All of it happens in "work" space: canvas px turned by an odd angle, so that nothing the user draws is exactly level.
import { flattenSeg } from './bezier.js';
import { tubeToOutline } from './stroke.js';
import { toCanvas, toLocal, newNode } from '../core/doc.js';

const OPS = { unite: c => c.some(Boolean), intersect: c => c.every(Boolean), subtract: c => c[0] && !c.some((v, i) => i && v), exclude: c => c.reduce((n, v) => n + (v ? 1 : 0), 0) % 2 === 1 };
const FLAT = 0.012, EPS = 0.004;          // px: chords from their curve; how near counts as touching
const SPECK = 0.5, THIN = 0.02;           // loops smaller than this (square px), or thinner on average (px), are dropped
const TRIES = [[0.3713, 1, 1, 0], [1.1377, 0.5, 0.5, 0], [0.7391, 1.3, 2, 0], [2.0131, 0.4, 0.1, 0], [0.5177, 1, 1, 0.004], [1.7193, 0.6, 0.5, 0.008]];     // angle, FLAT x, EPS x, how far the upper items are nudged
const MAX_CHORDS = 400000, MAX_CROSS = 60000;

/** items: document items (outline, or tube = its outline). -> closed paths in the local space of items[0] for an even-odd fill, [] when nothing is left, null when it cannot be worked out.
 *  info (for the test): .tries = how many attempts it took. */
export function booleanItems(items, op, info = {}) {
  const test = OPS[op]; if (!test || !items || !items.length) return null;
  const base = items[0]; if (!(Math.abs(base.scale) > 1e-6)) return null;
  const shapes = items.map(it => ({ it, even: it.type !== 'tube', paths: (it.type === 'tube' ? (it.paths || []).flatMap(p => tubeToOutline(p, it.width, it.caps)) : it.paths || []).filter(p => p.nodes.length > 1) }));
  const box = shapes.map(({ it, paths }) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of paths) for (const n of p.nodes) for (const [x, y] of [[n.x, n.y], [n.x + n.ix, n.y + n.iy], [n.x + n.ox, n.y + n.oy]]) { const q = toCanvas(it, x, y); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); if (!isFinite(q[0] + q[1])) x0 = NaN; } return [x0, y0, x1, y1]; });
  if (box.some(b => b.some(Number.isNaN))) return null;
  const full = box.filter(b => b[0] <= b[2]); if (!full.length) return [];
  const mid = [(Math.min(...full.map(b => b[0])) + Math.max(...full.map(b => b[2]))) / 2, (Math.min(...full.map(b => b[1])) + Math.max(...full.map(b => b[3]))) / 2];
  const fine = Math.min(1, Math.max(1e-3, Math.min(...full.map(b => Math.max(b[2] - b[0], b[3] - b[1]))) / 10));     // tiny shapes: finer
  info.tries = 0;
  for (const [angle, f, e, nudge] of TRIES) { info.tries++; const r = attempt(shapes, test, base, mid, angle, FLAT * f * fine, EPS * e * fine, nudge * fine); if (r === 'large') return null; if (r) return r; }
  return null;
}

// ---- curves: K = { line, L: control points in the result's space, W: the same in work space } ----
const at = (P, line, t) => { if (line) return [P[0] + (P[6] - P[0]) * t, P[1] + (P[7] - P[1]) * t]; const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]]; };
const speed = (P, line, t) => { if (line) return [P[6] - P[0], P[7] - P[1]]; const u = 1 - t, a = 3 * u * u, b = 6 * u * t, c = 3 * t * t; return [a * (P[2] - P[0]) + b * (P[4] - P[2]) + c * (P[6] - P[4]), a * (P[3] - P[1]) + b * (P[5] - P[3]) + c * (P[7] - P[5])]; };
/** Place of the curve nearest to (x, y), looking near t (the chord t0..t1 that is nearest). -> [t, distance] */
function nearest(K, x, y, t0, t1) {
  const d2 = t => { const p = at(K.W, K.line, t); return (p[0] - x) ** 2 + (p[1] - y) ** 2; }, w = t1 - t0; let lo = Math.max(0, t0 - w * 0.5), hi = Math.min(1, t1 + w * 0.5);
  if (K.line) { const W = K.W, dx = W[6] - W[0], dy = W[7] - W[1], t = Math.max(0, Math.min(1, ((x - W[0]) * dx + (y - W[1]) * dy) / (dx * dx + dy * dy))); return [t, Math.sqrt(d2(t))]; }
  for (let i = 0; i < 34; i++) { const u = lo + (hi - lo) * 0.382, v = lo + (hi - lo) * 0.618; if (d2(u) < d2(v)) hi = v; else lo = u; }
  const t = (lo + hi) / 2; let best = t, d = d2(t); for (const q of [0, 1]) if (Math.abs(q - t) < 0.01) { const e = d2(q); if (e <= d) { d = e; best = q; } } return [best, Math.sqrt(d)];
}
/** Chord points of the curve from ta to tb: flat [x, y, t, ...] with both ends. */
function chords(K, ta, tb, tol) {
  const W = K.W, a = at(W, K.line, ta), b = at(W, K.line, tb), out = [a[0], a[1], ta]; if (K.line) { out.push(b[0], b[1], tb); return out; }
  const h = (tb - ta) / 3, u = speed(W, false, ta), v = speed(W, false, tb), ts = flattenSeg({ x: a[0], y: a[1], ox: u[0] * h, oy: u[1] * h }, { x: b[0], y: b[1], ix: -v[0] * h, iy: -v[1] * h }, tol);
  for (const s of ts) { if (s === 1) { out.push(b[0], b[1], tb); break; } const t = ta + (tb - ta) * s, p = at(W, false, t); out.push(p[0], p[1], t); } return out;
}

// ---- finding neighbours ----
/** Chords A = [x0, y0, x1, y1, ...] in square cells, each only in the cells it runs through (within pad). */
function cells(A, n, pad) {
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity; for (let i = 0; i < n * 4; i += 2) { const x = A[i], y = A[i + 1]; if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; }
  const side = Math.max(1, Math.min(500, Math.ceil(Math.sqrt(n * 2)))), cw = (X1 - X0) / side || 1, ch = (Y1 - Y0) / side || 1, head = new Int32Array(side * side).fill(-1); let next = new Int32Array(n * 4 + 16), who = new Int32Array(n * 4 + 16), used = 0;
  const lim = v => v < 0 ? 0 : v >= side ? side - 1 : v, col = x => lim(Math.floor((x - X0) / cw)), row = y => lim(Math.floor((y - Y0) / ch));
  /** Calls fn(cell) for each cell of chord i. */
  const walk = (i, fn) => {
    const ax = A[i * 4], ay = A[i * 4 + 1], bx = A[i * 4 + 2], by = A[i * 4 + 3], r0 = row(Math.min(ay, by) - pad), r1 = row(Math.max(ay, by) + pad);
    for (let r = r0; r <= r1; r++) {
      let lo = Math.min(ax, bx), hi = Math.max(ax, bx);
      if (r1 > r0 && ay !== by) { const x = y => ax + (bx - ax) * Math.max(0, Math.min(1, (y - ay) / (by - ay))), p = x(Y0 + r * ch - pad), q = x(Y0 + (r + 1) * ch + pad); lo = Math.min(p, q); hi = Math.max(p, q); }
      for (let c = col(lo - pad), c1 = col(hi + pad); c <= c1; c++) fn(r * side + c);
    }
  };
  return {
    walk, add(i) { walk(i, k => { if (used === who.length) { const g = a => { const b = new Int32Array(a.length * 2); b.set(a); return b; }; next = g(next); who = g(who); } who[used] = i; next[used] = head[k]; head[k] = used++; }); },
    each(k, fn) { for (let q = head[k]; q >= 0; q = next[q]) fn(who[q]); }, cell: (x, y) => row(y) * side + col(x),
  };
}
/** Chords by horizontal band. each(y, fn) calls fn(i) for all that may reach y. */
function bands(A, n) {
  let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < n * 4; i += 2) { if (A[i] < y0) y0 = A[i]; if (A[i] > y1) y1 = A[i]; }
  const m = Math.max(1, Math.min(600, n >> 2)), h = (y1 - y0) / m || 1, B = Array.from({ length: m }, () => []), of = y => Math.max(0, Math.min(m - 1, Math.floor((y - y0) / h)));
  for (let i = 0; i < n; i++) for (let k = of(Math.min(A[i * 4 + 1], A[i * 4 + 3])), e = of(Math.max(A[i * 4 + 1], A[i * 4 + 3])); k <= e; k++) B[k].push(i);
  return { at: y => B[of(y)], y0, y1 };
}

function attempt(shapes, test, base, mid, angle, tol, eps, nudge) {
  const ca = Math.cos(angle), sa = Math.sin(angle), nI = shapes.length;
  const toWork = (x, y) => { x -= mid[0]; y -= mid[1]; return [x * ca - y * sa, x * sa + y * ca]; }, fromWork = (x, y) => toLocal(base, mid[0] + x * ca + y * sa, mid[1] - x * sa + y * ca);

  // ---- 1 curves, vertices, edges ----
  const curves = []; let nPaths = 0;
  shapes.forEach(({ it, paths }, item) => {
    const g = item * 2.4, nx = item ? Math.cos(g) * nudge : 0, ny = item ? Math.sin(g) * nudge : 0;
    for (const p of paths) {
      const N = p.nodes, n = N.length, path = nPaths++; for (let i = 0; i < n; i++) {
        const a = N[i], b = N[(i + 1) % n], raw = [a.x, a.y, a.x + (a.ox || 0), a.y + (a.oy || 0), b.x + (b.ix || 0), b.y + (b.iy || 0), b.x, b.y], line = !a.ox && !a.oy && !b.ix && !b.iy, L = [], W = [];
        for (let k = 0; k < 8; k += 2) { const c = toCanvas(it, raw[k], raw[k + 1]), x = c[0] + nx, y = c[1] + ny; W.push(...toWork(x, y)); if (item) L.push(...toLocal(base, x, y)); else L.push(raw[k], raw[k + 1]); }
        let size = 0; for (let k = 2; k < 8; k++) size = Math.max(size, Math.abs(W[k] - W[k % 2])); if (size < 1e-9) continue;
        curves.push({ item, path, i, n, line, L, W, c: a.c ? 1 : 0, cEnd: b.c ? 1 : 0, cuts: null, a: 0, b: 0 });
      }
    }
  });
  if (!curves.length) return [];
  const vx = [], vy = [], vL = [], hash = new Map(), hk = v => Math.floor(v / eps);     // vL: the vertex in the result's space
  const vertex = (x, y, L) => {
    const i = hk(x), j = hk(y); let best = -1, d = eps; for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) { const l = hash.get(p * 16777213 + q); if (l) for (const v of l) { const e = Math.hypot(vx[v] - x, vy[v] - y); if (e < d) { d = e; best = v; } } }
    if (best >= 0) return best; const v = vx.length; vx.push(x); vy.push(y); vL.push(L); const k = i * 16777213 + j, l = hash.get(k); if (l) l.push(v); else hash.set(k, [v]); return v;
  };
  for (const K of curves) { K.a = vertex(K.W[0], K.W[1], [K.L[0], K.L[1]]); K.b = vertex(K.W[6], K.W[7], [K.L[6], K.L[7]]); }
  const nodesN = vx.length, own = []; let A = [], T = [], total = 0;     // the uncut chords: also what check() measures against
  curves.forEach((K, k) => { const p = chords(K, 0, 1, tol); for (let i = 0; i + 3 < p.length; i += 3) { A.push(p[i], p[i + 1], p[i + 3], p[i + 4]); T.push(p[i + 2], p[i + 5]); own.push(k); } }); total = own.length; if (total > MAX_CHORDS) return 'large';
  { const reach = eps + tol, G = cells(A, total, reach * 1.1); for (let i = 0; i < total; i++) G.add(i);
    for (let v = 0; v < nodesN; v++) { const x = vx[v], y = vy[v]; G.each(G.cell(x, y), i => {
      const K = curves[own[i]]; if (K.a === v || K.b === v || segD(x, y, A, i) > reach) return; const [t, d] = nearest(K, x, y, T[i * 2], T[i * 2 + 1]); if (d >= eps || t <= 0 || t >= 1) return;
      const same = K.cuts && K.cuts.find(c => c.v === v && Math.abs(c.t - t) < 0.02); if (!same) (K.cuts || (K.cuts = [])).push({ t, v, d }); else if (d < same.d) { same.t = t; same.d = d; }
    }); } }
  const edges = [], byEnds = new Map();     // edge: { a, b, copies: [{ k, t0, t1 }], mult: how often each item runs along it, P: chord points }
  curves.forEach((K, k) => {
    const stops = [{ t: 0, v: K.a }, ...(K.cuts || []).sort((p, q) => p.t - q.t), { t: 1, v: K.b }];
    for (let s = 0; s + 1 < stops.length; s++) {
      const { t: t0, v: a } = stops[s], { t: t1, v: b } = stops[s + 1]; if (!(t1 > t0)) continue; const q = f => at(K.W, K.line, t0 + (t1 - t0) * f), Q = [q(0.25), q(0.5), q(0.75)];
      if (a === b && Q.every(p => Math.hypot(p[0] - vx[a], p[1] - vy[a]) < 3 * eps)) continue;
      const key = Math.min(a, b) * 1e7 + Math.max(a, b), list = byEnds.get(key); let twin = null, back = false;
      if (list) for (const e of list) {
        const c = e.copies[0], C = curves[c.k], on = Q.map(p => { let i = 0, d = Infinity; for (let j = 0; j + 3 < e.P.length; j += 3) { const h = dist(p[0], p[1], e.P[j], e.P[j + 1], e.P[j + 3], e.P[j + 4]); if (h < d) { d = h; i = j; } } if (d > eps * 1.5 + tol) return null; const n = nearest(C, p[0], p[1], e.P[i + 2], e.P[i + 5]); return n[1] < eps * 1.5 ? n[0] : null; });
        if (on.every(t => t != null) || (K.line && C.line && a !== b)) { twin = e; back = a !== b ? a !== e.a : on[0] > on[2]; break; }
      }
      if (twin) { twin.copies.push(back ? { k, t0: t1, t1: t0 } : { k, t0, t1 }); twin.mult[K.item] += back ? -1 : 1; continue; }
      const P = chords(K, t0, t1, tol), m = P.length; P[0] = vx[a]; P[1] = vy[a]; P[m - 3] = vx[b]; P[m - 2] = vy[b];
      const e = { a, b, copies: [{ k, t0, t1 }], mult: new Int32Array(nI), P, cuts: [], first: 0 }; e.mult[K.item] = 1; edges.push(e); if (list) list.push(e); else byEnds.set(key, [e]);
    }
  });

  // ---- 2 crossings ----
  const B = [], eOf = [], jOf = []; edges.forEach((e, k) => { e.first = eOf.length; for (let i = 0; i + 3 < e.P.length; i += 3) { B.push(e.P[i], e.P[i + 1], e.P[i + 3], e.P[i + 4]); eOf.push(k); jOf.push(i / 3); } });
  const n = eOf.length, cross = [], seen = new Int32Array(n).fill(-1), G = cells(B, n, 1e-9); let many = false;
  const side = (i, x, y) => (B[i * 4 + 2] - B[i * 4]) * (y - B[i * 4 + 1]) - (B[i * 4 + 3] - B[i * 4 + 1]) * (x - B[i * 4]) >= 0;     // "on the line" always counts as the same side, so a chord end on a line is crossed once, not twice or never
  const meet = (i, j) => {
    const a = i * 4, b = j * 4, ax = B[a], ay = B[a + 1], bx = B[a + 2], by = B[a + 3], cx = B[b], cy = B[b + 1], dx = B[b + 2], dy = B[b + 3];
    if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) return;
    if ((ax === cx && ay === cy) || (ax === dx && ay === dy) || (bx === cx && by === cy) || (bx === dx && by === dy)) return;     // they share a point
    if (side(j, ax, ay) === side(j, bx, by) || side(i, cx, cy) === side(i, dx, dy)) return;
    const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx; if (!den) return; const cl = v => v < 0 ? 0 : v > 1 ? 1 : v, t = cl(((cx - ax) * sy - (cy - ay) * sx) / den), u = cl(((cx - ax) * ry - (cy - ay) * rx) / den);
    if (cross.length > MAX_CROSS) { many = true; return; }
    const e = edges[eOf[i]], f = edges[eOf[j]], tp = e.P, tq = f.P, ji = jOf[i] * 3, jj = jOf[j] * 3, v = vx.length, x = ax + rx * t, y = ay + ry * t; vx.push(x); vy.push(y); vL.push(null);
    const X = { v, x, y, e: { e, pos: jOf[i] + t, t: tp[ji + 2] + (tp[ji + 5] - tp[ji + 2]) * t }, f: { e: f, pos: jOf[j] + u, t: tq[jj + 2] + (tq[jj + 5] - tq[jj + 2]) * u }, L: null };
    X.e.X = X.f.X = X; X.e.span = [tp[ji + 2], tp[ji + 5]]; X.f.span = [tq[jj + 2], tq[jj + 5]]; e.cuts.push(X.e); f.cuts.push(X.f); cross.push(X);
  };
  for (let i = 0; i < n && !many; i++) { G.walk(i, k => G.each(k, j => { if (seen[j] !== i) { seen[j] = i; meet(i, j); } })); G.add(i); }
  if (many) return 'large';
  // Where the curves do not cross though their chords do (they graze): the places on both nearest to where the chords cross. Not simply that share of the chord: on a tight hook that can be well off.
  const rough = X => { X.L = null; for (const c of [X.e, X.f]) { const [t0, t1] = c.span; c.t = Math.max(Math.min(t0, t1), Math.min(Math.max(t0, t1), nearest(curves[c.e.copies[0].k], X.x, X.y, t0, t1)[0])); } };
  for (const X of cross) { // from where the chords cross to where the curves do
    const K = curves[X.e.e.copies[0].k], M = curves[X.f.e.copies[0].k]; let t = X.e.t, u = X.f.t, good = false;
    for (let k = 0; k < 12; k++) { const p = at(K.W, K.line, t), q = at(M.W, M.line, u), dx = q[0] - p[0], dy = q[1] - p[1]; if (Math.abs(dx) + Math.abs(dy) < 1e-10) { good = true; break; } const r = speed(K.W, K.line, t), s = speed(M.W, M.line, u), den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9 * (Math.hypot(...r) * Math.hypot(...s))) break; t += (dx * s[1] - dy * s[0]) / den; u += (dx * r[1] - dy * r[0]) / den; if (!(t > -0.01 && t < 1.01 && u > -0.01 && u < 1.01)) break; }
    if (good && !(K === M && Math.abs(t - u) < 1e-6)) { const p = at(K.W, K.line, t); if (Math.hypot(p[0] - X.x, p[1] - X.y) < 60 * tol) { X.e.t = t; X.f.t = u; X.L = at(K.L, K.line, t); } }
    if (!X.L) rough(X);
  }
  for (const e of edges) e.cuts.sort((p, q) => p.pos - q.pos);
  for (let k = 0, again = true; again && k < 50; k++) { // the order along each edge has to stay: take back what moved past its neighbour (curves that hardly cross)
    again = false; const undo = c => { const X = c.X; if (!X.L) return; rough(X); again = true; };
    for (const e of edges) { const C = e.cuts, { t0, t1 } = e.copies[0]; for (let i = 0; i < C.length; i++) { if (!(C[i].t > (i ? C[i - 1].t : t0))) { undo(C[i]); if (i) undo(C[i - 1]); } if (!(C[i].t < (i + 1 < C.length ? C[i + 1].t : t1))) undo(C[i]); } }
  }
  for (const X of cross) vL[X.v] = X.L || fromWork(X.x, X.y);

  // ---- 3 which stretches are on the edge of the result ----
  const root = vx.map((_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, bits = [], ys = [];
  for (const e of edges) {
    const P = e.P, last = P.length / 3 - 1, c = e.copies[0], stops = [{ pos: 0, t: c.t0, v: e.a }, ...e.cuts.map(q => ({ pos: q.pos, t: q.t, v: q.X.v })), { pos: last, t: c.t1, v: e.b }], pt = p => { const i = Math.min(last - 1, Math.floor(p)), f = p - i; return [P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * f, P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * f]; };
    for (let s = 0; s + 1 < stops.length; s++) {
      const p = stops[s], q = stops[s + 1], way = [pt(p.pos)]; for (let i = Math.floor(p.pos) + 1; i < q.pos; i++) way.push([P[i * 3], P[i * 3 + 1]]); way.push(pt(q.pos));
      let len = 0, best = -1, bi = 0; for (let i = 0; i + 1 < way.length; i++) { const dy = Math.abs(way[i + 1][1] - way[i][1]); len += Math.hypot(way[i + 1][0] - way[i][0], dy); if (dy > best) { best = dy; bi = i; } }
      if (len < 1e-7) { root[find(p.v)] = find(q.v); continue; }     // three edges through one point: no stretch between
      const u = way[bi], v = way[bi + 1]; bits.push({ e, a: p.v, b: q.v, t0: p.t, t1: q.t, way, x: (u[0] + v[0]) / 2, y: (u[1] + v[1]) / 2, up: v[1] > u[1], chord: e.first + Math.min(last - 1, Math.floor(p.pos) + bi), len }); ys.push((u[1] + v[1]) / 2);
    }
  }
  const H = bands(B, n), w = new Int32Array(nI), inside = () => test(shapes.map((s, i) => s.even ? (w[i] & 1) === 1 : w[i] !== 0)), outOf = new Map(), bal = new Map(), half = [];
  for (const s of bits) {
    w.fill(0); const { x, y } = s;
    for (const i of H.at(y)) { const ay = B[i * 4 + 1], by = B[i * 4 + 3]; if (i === s.chord || (ay > y) === (by > y)) continue; if (B[i * 4] + (B[i * 4 + 2] - B[i * 4]) * (y - ay) / (by - ay) > x) { const m = edges[eOf[i]].mult, k = by > ay ? 1 : -1; for (let q = 0; q < nI; q++) w[q] += k * m[q]; } }
    const R = inside(); for (let q = 0; q < nI; q++) w[q] += (s.up ? 1 : -1) * s.e.mult[q]; const L = inside(); if (L === R) continue;
    // Travel so that the inside is on the left (as if y pointed up): loops around something wind positive, holes negative.
    const rev = L !== s.up, a = find(rev ? s.b : s.a), b = find(rev ? s.a : s.b), Y = s.way, m = Y.length, from = rev ? [Y[m - 1], Y[m - 2]] : [Y[0], Y[1]], to = rev ? [Y[0], Y[1]] : [Y[m - 1], Y[m - 2]];
    const h = { s, rev, a, b, out: Math.atan2(from[1][1] - from[0][1], from[1][0] - from[0][0]), back: Math.atan2(to[1][1] - to[0][1], to[1][0] - to[0][0]), used: false }; half.push(h);
    if (outOf.has(a)) outOf.get(a).push(h); else outOf.set(a, [h]); bal.set(a, (bal.get(a) || 0) + 1); bal.set(b, (bal.get(b) || 0) - 1);
  }
  for (const v of bal.values()) if (v) return null;     // does not close: something was too close to call
  const loops = [];
  for (const start of half) {
    if (start.used) continue; let h = start; const stack = [], where = new Map();
    for (;;) {
      h.used = true; where.set(h.a, stack.length); stack.push(h);
      if (where.has(h.b)) { const cut = stack.splice(where.get(h.b)); for (const q of cut) where.delete(q.a); loops.push(cut); if (!stack.length) break; }     // back at a point already visited: that is a loop of its own
      let next = null, turn = Infinity; for (const q of outOf.get(h.b)) if (!q.used) { let d = (h.back - q.out) % (2 * Math.PI); if (d <= 1e-12) d += 2 * Math.PI; if (d < turn) { turn = d; next = q; } } if (!next) return null; h = next;     // the first way out clockwise keeps to the same piece
    }
  }
  const paths = []; for (const l of loops) { const p = write(l, curves, vL, Math.abs(base.scale)); if (p) paths.push(p); }

  // ---- 4 is it right? ----
  const O = [], areas = []; for (const p of paths) {
    let area = 0, rim = 0; const N = p.nodes; for (let i = 0; i < N.length; i++) { const a = N[i], b = N[(i + 1) % N.length], W = [[a.x, a.y], [a.x + a.ox, a.y + a.oy], [b.x + b.ix, b.y + b.iy], [b.x, b.y]].flatMap(q => toWork(...toCanvas(base, q[0], q[1]))), line = !a.ox && !a.oy && !b.ix && !b.iy, c = chords({ W, line }, 0, 1, tol); for (let k = 0; k + 3 < c.length; k += 3) { O.push(c[k], c[k + 1], c[k + 3], c[k + 4]); area += c[k] * c[k + 4] - c[k + 3] * c[k + 1]; rim += Math.hypot(c[k + 3] - c[k], c[k + 4] - c[k + 1]); } }
    areas.push([Math.abs(area) / 2, rim]);
  }
  if (!check(A, own.map(k => curves[k].item), O, ys, shapes, test)) return null;
  return paths.map((p, i) => [areas[i][0], areas[i][1], p]).filter(q => q[0] >= SPECK && q[0] > THIN * q[1] / 2).sort((p, q) => q[0] - p[0]).map(q => q[2]);
}
const dist = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
const segD = (x, y, A, i) => dist(x, y, A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3]);

/** One loop of stretches -> a path. Stretches that continue each other on one curve become one again; nodes that were nodes stay what they were. */
function write(loop, curves, vL, scale) {
  const spot = (s, c, t) => { // the parameter on copy c of the edge that belongs to t on its first copy
    const f = s.e.copies[0]; if (c === f) return t; if (t === f.t0) return c.t0; if (t === f.t1) return c.t1; const K = curves[f.k], C = curves[c.k], p = at(K.W, K.line, t), lo = Math.min(c.t0, c.t1), hi = Math.max(c.t0, c.t1); let b = lo, d = Infinity;
    for (let i = 0; i <= 16; i++) { const v = lo + (hi - lo) * i / 16, q = at(C.W, C.line, v), e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; b = v; } } return nearest(C, p[0], p[1], b - (hi - lo) / 16, b + (hi - lo) / 16)[0];
  };
  // Every way to read each stretch: [curve, from, to].
  const reads = loop.map(({ s, rev }) => s.e.copies.map(c => { const t0 = spot(s, c, s.t0), t1 = spot(s, c, s.t1); return rev ? { k: c.k, a: t1, b: t0 } : { k: c.k, a: t0, b: t1 }; }));
  const runsOn = (p, q) => p.k === q.k && Math.abs(p.b - q.a) < 1e-6 && (p.b > p.a) === (q.b > q.a);
  const nextNode = (p, q) => { const K = curves[p.k], M = curves[q.k]; return K.path === M.path && (p.b === 1 && q.a === 0 && M.i === (K.i + 1) % K.n || p.b === 0 && q.a === 1 && K.i === (M.i + 1) % M.n); };
  const m = loop.length, pick = reads.map(r => r[0]);
  for (let round = 0; round < 2; round++) for (let i = 0; i < m; i++) if (reads[i].length > 1) { const p = pick[(i + m - 1) % m], q = reads[(i + 1) % m]; pick[i] = m > 1 && (reads[i].find(r => runsOn(p, r)) || reads[i].find(r => nextNode(p, r)) || reads[i].find(r => q.some(z => runsOn(r, z))) || reads[i].find(r => q.some(z => nextNode(r, z)))) || pick[i]; }
  let run = []; const own = v => vL[v];     // { k, a, b, p: where it starts, q: where it ends }
  loop.forEach(({ s, rev }, i) => { const r = pick[i], p = own(rev ? s.b : s.a), q = own(rev ? s.a : s.b), l = run[run.length - 1]; if (l && runsOn(l, r)) { l.b = r.b; l.q = q; } else run.push({ ...r, p, q }); });
  while (run.length > 1 && runsOn(run[run.length - 1], run[0])) { const l = run.pop(); run[0].a = l.a; run[0].p = l.p; }
  // A stretch too short to see (a crossing right beside a node) only makes a node that cannot be handled.
  for (let i = 0; i < run.length && run.length > 2; i++) { const r = run[i], K = curves[r.k], c = at(K.L, K.line, (r.a + r.b) / 2); if ((Math.hypot(c[0] - r.p[0], c[1] - r.p[1]) + Math.hypot(c[0] - r.q[0], c[1] - r.q[1])) * scale < 0.01) { run[(i + 1) % run.length].p = r.p; run.splice(i, 1); i--; } }
  if (run.length === 1) { const r = run[0], K = curves[r.k], t = (r.a + r.b) / 2, c = at(K.L, K.line, t); run = [{ ...r, b: t, q: c }, { ...r, a: t, p: c }]; }     // one node is no path
  const straight = r => curves[r.k].line;
  const N = [], keep = []; run.forEach((r, i) => {
    const o = run[(i + run.length - 1) % run.length], K = curves[r.k], M = curves[o.k], h = (r.b - r.a) / 3, g = (o.b - o.a) / 3, d = straight(r) ? [0, 0] : speed(K.L, false, r.a), e = straight(o) ? [0, 0] : speed(M.L, false, o.b), nd = newNode(r.p[0], r.p[1], { ox: d[0] * h, oy: d[1] * h, ix: -e[0] * g, iy: -e[1] * g, c: 1 });
    let drop = false;
    if (nextNode(o, r)) nd.c = o.b === 1 ? K.c : M.c; else if (o.k === r.k) nd.c = runsOn(o, r) ? 0 : 1;
    else if (straight(o) && straight(r)) { const x = r.p[0] - o.p[0], y = r.p[1] - o.p[1], u = r.q[0] - o.p[0], v = r.q[1] - o.p[1]; drop = x * (r.q[0] - r.p[0]) + y * (r.q[1] - r.p[1]) > 0 && Math.abs(x * v - y * u) * scale < 1e-3 * Math.hypot(u, v); }     // two sides that lie in one line: one side
    else { const a = Math.hypot(nd.ix, nd.iy), b = Math.hypot(nd.ox, nd.oy); if (a && b && nd.ix * nd.ox + nd.iy * nd.oy < 0 && Math.abs(nd.ix * nd.oy - nd.iy * nd.ox) < 1e-4 * a * b) nd.c = 0; }
    N.push(nd); keep.push(!drop);
  });
  const nodes = N.filter((_, i) => keep[i]); return nodes.length > 1 ? { closed: true, nodes } : null;
}

/** Walk along lines through the middle of every stretch and compare: originals on one side, the finished paths (chords O, even-odd) on the
 *  other. They may differ only within a hair of an original edge: the middle of a gap at most 0.025 px from it, so the edge itself at most 0.05. */
function check(A, item, O, ys, shapes, test) {
  const nA = A.length / 4, nO = O.length / 4, C = A.concat(O), n = nA + nO, H = bands(C, n), w = new Int32Array(shapes.length), limit = 0.025, y0 = H.y0, y1 = H.y1, lines = [], step = Math.max(1, Math.ceil(ys.length / 1500));
  for (let i = 0; i < ys.length; i += step) lines.push(ys[i] + 1e-5 * (i % 7 - 3.3)); for (let i = 0; i < 60; i++) lines.push(y0 + (y1 - y0) * (i + 0.4871) / 60);
  for (const y of lines) {
    const X = []; for (const i of H.at(y)) { const ay = C[i * 4 + 1], by = C[i * 4 + 3]; if ((ay > y) !== (by > y)) X.push([C[i * 4] + (C[i * 4 + 2] - C[i * 4]) * (y - ay) / (by - ay), i, by > ay ? 1 : -1]); }
    X.sort((p, q) => p[0] - q[0]); w.fill(0); let out = 0;
    for (let k = 0; k + 1 < X.length; k++) {
      const [x, i, d] = X[k]; if (i < nA) w[item[i]] += d; else out ^= 1; const gap = X[k + 1][0] - x; if (gap < 2 * limit) continue;
      if (test(shapes.map((s, q) => s.even ? (w[q] & 1) === 1 : w[q] !== 0)) === (out === 1)) continue;
      const mx = x + gap / 2; let near = false; for (const yy of [y, y - limit, y + limit]) for (const j of H.at(yy)) if (j < nA && segD(mx, y, C, j) < limit) { near = true; break; } if (!near) return false;
    }
  }
  return true;
}
