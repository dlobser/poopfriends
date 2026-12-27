// Path geometry: the public face of js/geom (CONTRACT.md, "geom"; also app.geom). Pure functions, no DOM, nothing mutates
// its arguments. A path is { closed, nodes: [{ x, y, ix, iy, ox, oy, c, w }] }: cubic bezier through the nodes; (ix, iy) and
// (ox, oy) are the in and out handles as offsets from the node; c = 1 is a corner (handles move independently); w = width
// multiplier at that node (tubes only). Boxes are { x0, y0, x1, y1 }, or null when there is nothing.
// Polygons from flattenPath, tubePolygon and itemPolygons are cached and shared: read them, do not write into them.
import { fieldBounds, fieldHit } from '../core/field.js';
import { segPoint, segCount, segLength, segTangent, isStraight, nodeW, samplePath, flattenPath, cached, rawSamples } from './bezier.js';
import { fitPoints, fitCurve, simplify } from './fit.js';
import { tubePolygon, tubeToOutline, tubeLoops } from './stroke.js';
import { wavy, edgeKey, hasEdge } from './edge.js';
import { booleanItems } from './boolean.js';
import { strokeItem } from '../core/doc.js';

export { segPoint, segCount, samplePath, flattenPath, simplify, fitCurve, tubePolygon, tubeToOutline, edgeKey, hasEdge, booleanItems };

const clone = n => ({ x: n.x, y: n.y, ix: n.ix || 0, iy: n.iy || 0, ox: n.ox || 0, oy: n.oy || 0, c: n.c ? 1 : 0, w: nodeW(n) });
const copy = (path, nodes = path.nodes.map(clone)) => ({ ...path, nodes });
const mod = (i, n) => ((i % n) + n) % n;

// ---- what an item covers ----
const itemMemo = new WeakMap();
/** What an item covers, in its LOCAL space: { polys: [Float32Array], rule: 'evenodd' | 'nonzero' }. Used for filling, hit tests and export.
 *  Tubes come out as clean loops that do not cross (holes wound the other way, so either rule fills them right). The same object is
 *  returned as long as the item's shape is unchanged. item.edge (a wavy edge) is applied. A shape's stroke is not part of it:
 *  that is an item of its own, doc.strokeItem(item), and takes this function like any tube. */
export function itemPolygons(item, tol = 0.75) {
  const paths = item.paths || [], tube = item.type === 'tube', parts = [];
  if (tube) for (const p of paths) parts.push(cached(p, `u${tol},${item.width},${item.caps}`, () => tubeLoops([p], item.width, item.caps, tol > 0 ? Math.max(0.01, tol) : 0.75)));
  else for (const p of paths) if (p.nodes.length > 1) parts.push(p.closed ? flattenPath(p, tol) : cached(p, 'c' + tol, () => flattenPath({ closed: true, nodes: p.nodes }, tol)));
  const edge = edgeKey(item);
  let memo = itemMemo.get(item); if (!memo) itemMemo.set(item, memo = new Map()); const old = memo.get(tol); if (old && old.edge === edge && old.parts.length === parts.length && old.rule === (tube ? 'nonzero' : 'evenodd') && parts.every((p, i) => p === old.parts[i])) return old.out;
  let polys = tube ? (parts.length > 1 ? tubeLoops(paths, item.width, item.caps, tol > 0 ? Math.max(0.01, tol) : 0.75) : parts[0] || []).map(l => Float32Array.from(l)) : parts;
  polys = polys.filter(p => p.length >= 6);
  if (edge) polys = wavy(polys, item, tol > 0 ? tol : 0.75);   // item.edge: the same paths, a wavy edge
  const out = { polys, rule: tube ? 'nonzero' : 'evenodd' }; if (memo.size > 6) memo.clear(); memo.set(tol, { parts, rule: out.rule, edge, out }); return out;
}
export function pointInPolys({ polys, rule }, x, y) {
  let wind = 0, cross = 0;
  for (const p of polys) for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2], yi = p[i * 2 + 1], xj = p[j * 2], yj = p[j * 2 + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) { cross++; wind += yj > yi ? 1 : -1; }
  }
  return rule === 'nonzero' ? wind !== 0 : (cross & 1) === 1;
}
const grow = (b, x, y, r = 0) => { if (x - r < b.x0) b.x0 = x - r; if (x + r > b.x1) b.x1 = x + r; if (y - r < b.y0) b.y0 = y - r; if (y + r > b.y1) b.y1 = y + r; };
const box = () => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }), done = b => b.x0 <= b.x1 && b.y0 <= b.y1 ? b : null;
export function polysBounds(polys) { const b = box(); for (const p of polys) for (let i = 0; i < p.length; i += 2) grow(b, p[i], p[i + 1]); return done(b); }

function growPath(b, path) {
  const N = path.nodes, n = N.length; for (const p of N) grow(b, p.x, p.y);
  for (let s = 0, k = segCount(path); s < k; s++) {
    const p = N[s], q = N[(s + 1) % n]; if (isStraight(p, q)) continue;
    // Extrema of one coordinate: roots of the derivative A t^2 + B t + C.
    const roots = (a, b1, c, d) => { const A = d - a + 3 * (b1 - c), B = 2 * (a - 2 * b1 + c), C = b1 - a; if (Math.abs(A) < 1e-9 * (Math.abs(B) + Math.abs(C))) return B ? [-C / B] : []; const D = B * B - 4 * A * C; if (D < 0) return []; const h = -(B + (B < 0 ? -1 : 1) * Math.sqrt(D)) / 2; return h ? [h / A, C / h] : [0]; };
    for (const t of [...roots(p.x, p.x + p.ox, q.x + q.ix, q.x), ...roots(p.y, p.y + p.oy, q.y + q.iy, q.y)]) if (t > 0 && t < 1) grow(b, ...segPoint(p, q, t));
  }
}
/** Exact box of the curve (its line, not a tube's width), or null for an empty path. */
export function pathBounds(path) { const b = box(); growPath(b, path); return done(b); }
function boundsBy(item, set, m) { // m: canvas-style matrix from local space
  const b = box(), at = (x, y, r) => grow(b, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], r), k = Math.hypot(m[0], m[1]);
  if (item.type === 'paint') { if (set) { for (let i = 0; i < set.n; i++) at(set.x[i], set.y[i], set.r[i] * k); const f = fieldBounds(set.baked); if (f) { at(f.x0, f.y0, 0); at(f.x1, f.y0, 0); at(f.x1, f.y1, 0); at(f.x0, f.y1, 0); } } }
  else if (item.type === 'tube') { for (const p of itemPolygons(item, 0.25).polys) for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1], 0); }
  else if (hasEdge(item)) { for (const p of itemPolygons(item, 0.5).polys) for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1], 0); }
  else for (const p of item.paths || []) if (p.nodes.length > 1) growPath(b, transformPath({ closed: true, nodes: p.nodes }, m));
  const st = strokeItem(item); if (st) for (const p of itemPolygons(st, 0.25).polys) for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1], 0);   // a shape's stroke is part of what it covers
  return done(b);
}
const matrix = it => { const a = (it.rot || 0) * Math.PI / 180, k = it.scale == null ? 1 : it.scale, c = Math.cos(a) * k, s = Math.sin(a) * k; return [c, s, -s, c, it.x || 0, it.y || 0]; };
/** Box of what the item covers, in its local space. A paint item needs its particle set. null when it covers nothing. */
export const itemBounds = (item, paintSet) => boundsBy(item, paintSet, [1, 0, 0, 1, 0, 0]);
/** The same on the canvas: the tight box of the moved, turned and scaled shape. */
export const itemCanvasBounds = (item, paintSet) => boundsBy(item, paintSet, matrix(item));

/** Is the canvas point (x, y) on the item, or within tol canvas px of its edge? A paint item needs its particle set. */
export function hitItem(item, x, y, tol = 0, paintSet) {
  const m = matrix(item), k2 = m[0] * m[0] + m[1] * m[1], k = Math.sqrt(k2); if (!(k > 0)) return false;
  const dx = x - m[4], dy = y - m[5], lx = (dx * m[0] + dy * m[1]) / k2, ly = (dy * m[0] - dx * m[1]) / k2, r = Math.max(0, tol || 0) / k;
  if (item.type === 'paint') {
    if (!paintSet) return false; const X = paintSet.x, Y = paintSet.y, R = paintSet.r;
    for (let i = paintSet.n - 1; i >= 0; i--) { const ex = X[i] - lx, ey = Y[i] - ly, d = R[i] + r; if (ex * ex + ey * ey <= d * d) return true; }
    return fieldHit(paintSet.baked, lx, ly, r);
  }
  const g = itemPolygons(item, Math.min(0.5, Math.max(0.05, 0.5 / k))), near = r * r; if (pointInPolys(g, lx, ly)) return true;
  if (r > 0) for (const p of g.polys) for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (segDist2(lx, ly, p[j], p[j + 1], p[i], p[i + 1]) <= near) return true;
  const st = strokeItem(item); if (st) return hitItem(st, x, y, tol);   // its stroke counts as the shape
  return false;
}
function segDist2(x, y, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2; }

// ---- measuring ----
/** Nearest point of the curve: { seg, t, x, y, dist }. An empty path gives seg -1 and dist Infinity. */
export function nearestOnPath(path, x, y) {
  const N = path.nodes, n = N.length; if (!n) return { seg: -1, t: 0, x: 0, y: 0, dist: Infinity };
  const segs = segCount(path); if (!segs) return { seg: 0, t: 0, x: N[0].x, y: N[0].y, dist: Math.hypot(N[0].x - x, N[0].y - y) };
  const tol = 0.5, S = cached(path, 's' + tol, () => rawSamples(path, tol)), m = path.closed ? S.length : S.length - 1, D = new Float64Array(m); let least = Infinity;
  for (let i = 0; i < m; i++) { const p = S[i], q = S[(i + 1) % S.length]; D[i] = Math.sqrt(segDist2(x, y, p.x, p.y, q.x, q.y)); if (D[i] < least) least = D[i]; }
  let best = null;
  const keep = (seg, t, p) => { const d = Math.hypot(p[0] - x, p[1] - y); if (!best || d < best.dist) best = { seg, t, x: p[0], y: p[1], dist: d }; return d; };
  for (let i = 0; i < m; i++) if (D[i] <= least + 2 * tol) { // every chord that could hold the nearest point
    const seg = S[i].seg, a = N[seg], b = N[(seg + 1) % n], q = S[i + 1]; let lo = S[i].t, hi = q && q.seg === seg && q.t > lo ? q.t : 1;
    const at = t => { const p = segPoint(a, b, t); return Math.hypot(p[0] - x, p[1] - y); };
    // A chord can be long in t, so look for the best tenth first and then narrow it down.
    let k = 0, dk = Infinity; const w = (hi - lo) / 10; for (let j = 0; j <= 10; j++) { const d = at(lo + w * j); if (d < dk) { dk = d; k = j; } }
    keep(seg, lo + w * k, segPoint(a, b, lo + w * k)); let l = lo + w * Math.max(0, k - 1), h = lo + w * Math.min(10, k + 1);
    for (let j = 0; j < 40; j++) { const t1 = l + (h - l) * 0.382, t2 = l + (h - l) * 0.618; if (at(t1) < at(t2)) h = t2; else l = t1; }
    const t = (l + h) / 2; keep(seg, t, segPoint(a, b, t));
  }
  return best;
}
/** Length of the curve in px. */
export function pathLength(path) { let s = 0; const N = path.nodes; for (let i = 0, k = segCount(path); i < k; i++) s += segLength(N[i], N[(i + 1) % N.length]); return s; }

// ---- editing ----
/** Insert a node at t of segment seg; the curve (and a tube's width along it) stays exactly the same. -> { path, index of the new node }.
 *  On a straight side without handles the new node is a corner without handles. */
export function splitSegment(path, seg, t) {
  const nodes = path.nodes.map(clone), n = nodes.length, k = segCount(path); if (!k) return { path: copy(path, nodes), index: Math.max(0, n - 1) };
  seg = Math.max(0, Math.min(k - 1, Math.round(seg) || 0)); t = Math.max(1e-4, Math.min(1 - 1e-4, +t || 0));
  const a = nodes[seg], b = nodes[(seg + 1) % n], [x, y] = segPoint(a, b, t), m = clone({ x, y, w: a.w });
  const L = segLength(a, b); m.w = a.w + (b.w - a.w) * (L > 0 ? segLength(a, b, t) / L : t);
  if (isStraight(a, b)) m.c = 1;
  else { // de Casteljau, on offsets from the nodes
    const u = 1 - t, x1 = a.x + a.ox, y1 = a.y + a.oy, x2 = b.x + b.ix, y2 = b.y + b.iy, mx = u * x1 + t * x2, my = u * y1 + t * y2;
    m.ix = u * (a.x + t * a.ox) + t * mx - x; m.iy = u * (a.y + t * a.oy) + t * my - y; m.ox = u * mx + t * (b.x + u * b.ix) - x; m.oy = u * my + t * (b.y + u * b.iy) - y;
    a.ox *= t; a.oy *= t; b.ix *= u; b.iy *= u;
  }
  nodes.splice(seg + 1, 0, m); return { path: copy(path, nodes), index: seg + 1 };
}

/** Solve a small linear system in place (Gauss with pivoting); null when singular. */
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; if (Math.abs(A[p][i]) < 1e-12) return null; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } }
  for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
  return b;
}
/** Remove node i and re-fit the two handles that now face each other, so the curve moves as little as possible. A smooth neighbour keeps
 *  its direction; a corner's handle may turn. Between two straight sides the result is straight. */
export function removeNode(path, i) {
  const n = path.nodes.length, nodes = path.nodes.map(clone); if (!(i >= 0 && i < n)) return copy(path, nodes);
  if (n < 3 || (!path.closed && (i === 0 || i === n - 1))) {
    nodes.splice(i, 1); const m = nodes.length;
    if (m && !path.closed) { nodes[0].ix = nodes[0].iy = 0; nodes[m - 1].ox = nodes[m - 1].oy = 0; } else if (m === 1) nodes[0].ix = nodes[0].iy = nodes[0].ox = nodes[0].oy = 0;
    return copy(path, nodes);
  }
  const a = nodes[mod(i - 1, n)], k = nodes[i], b = nodes[mod(i + 1, n)];
  if (isStraight(a, k) && isStraight(k, b)) { nodes.splice(i, 1); return copy(path, nodes); }
  const P = [], U = [0], M = 24; for (let j = 0; j <= M; j++) P.push(segPoint(a, k, j / M)); for (let j = 1; j <= M; j++) P.push(segPoint(k, b, j / M));
  for (let j = 1; j < P.length; j++) U.push(U[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); const L = U[2 * M]; if (!(L > 1e-9)) { nodes.splice(i, 1); return copy(path, nodes); }
  // Unknowns: a length along the kept direction, or both coordinates where the neighbour is a corner.
  const dirs = (nd, t) => !nd.c && t ? [t] : [[1, 0], [0, 1]], ta = segTangent(a, k, 0), tb = segTangent(k, b, 1), D = [...dirs(a, ta).map(d => [0, d]), ...dirs(b, tb && [-tb[0], -tb[1]]).map(d => [1, d])];
  // Two first guesses for where the points lie on the new curve: by distance, and by the ratio of the removed node's handles, which is
  // exactly right when the node came from splitSegment.
  const hi = Math.hypot(k.ix, k.iy), ho = Math.hypot(k.ox, k.oy), guesses = [U.map(v => v / L)]; if (hi && ho) { const T = hi / (hi + ho); guesses.push(P.map((_, j) => j <= M ? T * j / M : T + (1 - T) * (j - M) / M)); }
  let best = null;
  for (const guess of guesses) for (let it = 0, u = guess, last = Infinity; it < 25; it++) {
    const m = D.length, A = D.map(() => new Array(m).fill(0)), r = new Array(m).fill(0);
    for (let j = 1; j < P.length - 1; j++) {
      const t = u[j], s = 1 - t, B = [3 * s * s * t, 3 * s * t * t], f = s * s * s + B[0], g = t * t * t + B[1], ex = P[j][0] - a.x * f - b.x * g, ey = P[j][1] - a.y * f - b.y * g;
      for (let p = 0; p < m; p++) { const [e, d] = D[p]; r[p] += B[e] * (d[0] * ex + d[1] * ey); for (let q = 0; q < m; q++) A[p][q] += B[e] * B[D[q][0]] * (d[0] * D[q][1][0] + d[1] * D[q][1][1]); }
    }
    let h = solve(A, r); if (!h) h = D.map(() => L / 3);
    D.forEach(([, d], p) => { if (D.filter(q => q[0] === D[p][0]).length === 1) h[p] = Math.max(L * 0.02, h[p]); });
    const o = [0, 0, 0, 0]; D.forEach(([e, d], p) => { o[e * 2] += d[0] * h[p]; o[e * 2 + 1] += d[1] * h[p]; });
    const pa = { x: a.x, y: a.y, ox: o[0], oy: o[1] }, pb = { x: b.x, y: b.y, ix: o[2], iy: o[3] }; let err = 0;
    u = u.map((t, j) => { if (!j || j === P.length - 1) return t; const d = v => { const p = segPoint(pa, pb, v); return Math.hypot(p[0] - P[j][0], p[1] - P[j][1]); }; let l = Math.max(0, t - 0.08), g = Math.min(1, t + 0.08); for (let c = 0; c < 14; c++) { const x = l + (g - l) * 0.382, y = l + (g - l) * 0.618; if (d(x) < d(y)) g = y; else l = x; } const v = (l + g) / 2; err += d(v) ** 2; return v; });
    if (!best || err < best.err) best = { err, o }; if (!(err < last * 0.98)) break; last = err;
  }
  [a.ox, a.oy, b.ix, b.iy] = best.o; nodes.splice(i, 1); return copy(path, nodes);
}

/** Smooth direction and handle lengths for node i from where its neighbours are (exact when the three lie on a circle). */
function autoAt(path, i) {
  const N = path.nodes, n = N.length, p = N[i], a = path.closed ? N[mod(i - 1, n)] : N[i - 1], b = path.closed ? N[mod(i + 1, n)] : N[i + 1], z = { ix: 0, iy: 0, ox: 0, oy: 0 };
  if (n < 2) return z;
  if (!a || !b) { const q = a || b, qx = q.x + (a ? q.ox : q.ix), qy = q.y + (a ? q.oy : q.iy), l = Math.hypot(q.x - p.x, q.y - p.y) / 3, m = Math.hypot(qx - p.x, qy - p.y); if (!(m > 1e-9)) return z; const x = (qx - p.x) / m * l, y = (qy - p.y) / m * l; return a ? { ...z, ix: x, iy: y } : { ...z, ox: x, oy: y }; }
  const ax = p.x - a.x, ay = p.y - a.y, bx = b.x - p.x, by = b.y - p.y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (la + lb < 1e-9) return z;
  // Tangent of the circle through the three points: each chord direction weighted by the length of the other chord.
  let tx = la > 0 && lb > 0 ? ax / la * lb + bx / lb * la : ax + bx, ty = la > 0 && lb > 0 ? ay / la * lb + by / lb * la : ay + by, l = Math.hypot(tx, ty);
  if (l < 1e-6 * (la + lb)) { tx = -ay || by; ty = ax || -bx; l = Math.hypot(tx, ty) || 1; } tx /= l; ty /= l;
  // An arc whose chord c makes angle g with its end tangent has handles 2c / (3 (1 + cos g)).
  const h = (x, y, c) => c > 0 ? 2 * c / (3 * (1 + Math.max(0, (x * tx + y * ty) / c))) : 0, hi = h(ax, ay, la), ho = h(bx, by, lb);
  return { ix: -tx * hi, iy: -ty * hi, ox: tx * ho, oy: ty * ho };
}
const withNode = (path, i, fn) => { const nodes = path.nodes.map(clone); if (nodes[i]) Object.assign(nodes[i], fn(nodes[i])); return copy(path, nodes); };
/** Make node i smooth with handles that suit its neighbours. */
export const autoHandles = (path, i) => withNode(path, i, () => ({ ...autoAt(path, i), c: 0 }));
/** corner = true: the handles come loose (they do not move). false: they are lined up, keeping their lengths; missing ones are made. */
export function setNodeKind(path, i, corner) {
  return withNode(path, i, p => {
    if (corner) return { c: 1 };
    const a = Math.hypot(p.ix, p.iy), b = Math.hypot(p.ox, p.oy), N = path.nodes.length, end = !path.closed && (i === 0 || i === N - 1);
    if (end) return a || b ? { c: 0 } : { ...autoAt(path, i), c: 0 };
    if (!a && !b) return { ...autoAt(path, i), c: 0 };
    const auto = autoAt(path, i); let tx, ty;
    if (!a) { tx = p.ox / b; ty = p.oy / b; } else if (!b) { tx = -p.ix / a; ty = -p.iy / a; } else { tx = p.ox / b - p.ix / a; ty = p.oy / b - p.iy / a; const l = Math.hypot(tx, ty); if (l < 1e-6) return { ...auto, c: 0 }; tx /= l; ty /= l; }
    const la = a || Math.hypot(auto.ix, auto.iy), lb = b || Math.hypot(auto.ox, auto.oy); return { ix: -tx * la, iy: -ty * la, ox: tx * lb, oy: ty * lb, c: 0 };
  });
}
/** m = [a, b, c, d, e, f] as in canvas: x' = a x + c y + e, y' = b x + d y + f. Widths are not touched. */
export function transformPath(path, [a, b, c, d, e, f]) {
  return copy(path, path.nodes.map(p => { const n = clone(p); return { ...n, x: a * n.x + c * n.y + e, y: b * n.x + d * n.y + f, ix: a * n.ix + c * n.iy, iy: b * n.ix + d * n.iy, ox: a * n.ox + c * n.oy, oy: b * n.ox + d * n.oy }; }));
}
/** The same curve run the other way. A closed path keeps its first node: node i becomes node (n - i) % n; an open one's becomes n - 1 - i. */
export function reversePath(path) {
  const r = path.nodes.map(p => { const n = clone(p); return { ...n, ix: n.ox, iy: n.oy, ox: n.ix, oy: n.iy }; }).reverse(); if (path.closed && r.length) r.unshift(r.pop()); return copy(path, r);
}

/** The same shape within tol px, with fewer nodes where possible (otherwise a plain copy). Corners stay; widths are kept to about 0.05. */
export function simplifyPath(path, tol = 1) {
  const N = path.nodes, n = N.length, segs = segCount(path); if (n < 3 || !(tol > 0)) return copy(path);
  const S = [], brk = new Map();
  for (let s = 0; s < segs; s++) {
    const a = N[s], b = N[(s + 1) % n], prev = path.closed || s ? segTangent(N[mod(s - 1, n)], a, 1) : null, next = segTangent(a, b, 0), len = segLength(a, b), k = Math.max(4, Math.min(48, Math.ceil(len / Math.max(1, tol * 2))));
    if (prev && next && prev[0] * next[0] + prev[1] * next[1] < 0.94) brk.set(S.length, { corner: true });
    S.push([a.x, a.y, nodeW(a)]); if (len < 1e-6) { brk.delete(S.length - 1); S.pop(); continue; }
    let q = 0; for (let j = 1; j < k; j++) { const p = segPoint(a, b, j / k); q = segLength(a, b, j / k) / len; S.push([p[0], p[1], nodeW(a) + (nodeW(b) - nodeW(a)) * q]); }
  }
  if (!path.closed) S.push([N[n - 1].x, N[n - 1].y, nodeW(N[n - 1])]);
  if (S.length < 3) return copy(path);
  // Places where the width changes its trend need a node too.
  const loop = path.closed ? [...S, S[0]] : S; let at = 0; const wk = loop.map((p, i) => [at += i ? Math.hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]) : 0, p[2]]);
  const need = (a, b) => { let m = -1, d = 0.05; for (let i = a + 1; i < b; i++) { const e = Math.abs(wk[i][1] - wk[a][1] - (wk[b][1] - wk[a][1]) * (wk[i][0] - wk[a][0]) / (wk[b][0] - wk[a][0] || 1)); if (e > d) { d = e; m = i; } } if (m > 0) { const j = m % S.length; if (!brk.has(j)) brk.set(j, { corner: false }); need(a, m); need(m, b); } };
  need(0, loop.length - 1);
  const nodes = fitPoints(S.map(p => p[0]), S.map(p => p[1]), path.closed, brk, tol, 0).map(({ i, ...o }) => ({ ...o, w: S[i][2] }));
  return nodes.length < n && nodes.length >= (path.closed ? 3 : 2) ? copy(path, nodes) : copy(path);
}
/** Relax a wobbly path: amount 0 (nothing) .. 1. Nodes even out without the shape shrinking, handles turn toward their natural direction, corners round off. Open ends stay. */
export function smoothPath(path, amount = 0.5) {
  const k = Math.max(0, Math.min(1, amount || 0)), n = path.nodes.length; if (!k || n < 3) return copy(path);
  let nodes = path.nodes.map(clone); const fixed = i => !path.closed && (i === 0 || i === n - 1);
  // Taubin: a smoothing step, then a slightly larger step back. Wobble goes, size stays.
  for (const f of [0.5 * k, -0.53 * k]) nodes = nodes.map((p, i) => { if (fixed(i)) return p; const a = nodes[mod(i - 1, n)], b = nodes[mod(i + 1, n)]; return { ...p, x: p.x + ((a.x + b.x) / 2 - p.x) * f, y: p.y + ((a.y + b.y) / 2 - p.y) * f, w: f > 0 ? p.w + ((a.w + b.w) / 2 - p.w) * f : p.w }; });
  const moved = { closed: path.closed, nodes };
  return copy(path, nodes.map((p, i) => {
    const t = autoAt(moved, i); if (fixed(i)) return { ...p, ix: p.ix + (t.ix - p.ix) * k, iy: p.iy + (t.iy - p.iy) * k, ox: p.ox + (t.ox - p.ox) * k, oy: p.oy + (t.oy - p.oy) * k };
    const la = Math.hypot(p.ix, p.iy), lb = Math.hypot(p.ox, p.oy), ta = Math.hypot(t.ix, t.iy), tb = Math.hypot(t.ox, t.oy), m = Math.max(ta, tb) || 1, ux = (ta > tb ? -t.ix : t.ox) / m, uy = (ta > tb ? -t.iy : t.oy) / m;
    let dx = (lb ? p.ox / lb : 0) - (la ? p.ix / la : 0), dy = (lb ? p.oy / lb : 0) - (la ? p.iy / la : 0); const d = Math.hypot(dx, dy); if (d > 1e-6 && !p.c) { dx /= d; dy /= d; } else { dx = ux; dy = uy; }
    dx += (ux - dx) * k; dy += (uy - dy) * k; const l = Math.hypot(dx, dy); if (l > 1e-6) { dx /= l; dy /= l; } else { dx = ux; dy = uy; }
    const ha = la + (ta - la) * k, hb = lb + (tb - lb) * k; return { ...p, c: 0, ix: -dx * ha, iy: -dy * ha, ox: dx * hb, oy: dy * hb };
  }));
}

// ---- ready-made shapes, centred on (0, 0) ----
const K = 0.5522847498307936;   // handle length of a quarter circle of radius 1
/** Closed rectangle w x h; radius rounds the corners (0 = four corner nodes). */
export function rectPath(w, h, radius = 0) {
  const x = Math.abs(w) / 2 || 0, y = Math.abs(h) / 2 || 0, r = Math.max(0, Math.min(radius || 0, x, y));
  if (!(r > 0)) return { closed: true, nodes: [[-x, -y], [x, -y], [x, y], [-x, y]].map(p => clone({ x: p[0], y: p[1], c: 1 })) };
  const nodes = [], H = r * K, flatX = x - r > 1e-9, flatY = y - r > 1e-9;
  // Each rounded corner runs from node s to node e; where a side has no straight part left, two nodes become one.
  const add = (px, py, ix, iy, ox, oy, merge) => { const l = nodes[nodes.length - 1]; if (merge && l) { l.ox = ox; l.oy = oy; } else nodes.push(clone({ x: px, y: py, ix, iy, ox, oy })); };
  add(x - r, -y, 0, 0, H, 0); add(x, -y + r, 0, -H, 0, 0);
  add(x, y - r, 0, 0, 0, H, !flatY); add(x - r, y, H, 0, 0, 0);
  add(-x + r, y, 0, 0, -H, 0, !flatX); add(-x, y - r, 0, H, 0, 0);
  add(-x, -y + r, 0, 0, 0, -H, !flatY); add(-x + r, -y, -H, 0, 0, 0);
  if (!flatX) { const l = nodes.pop(); nodes[0].ix = l.ix; nodes[0].iy = l.iy; }
  return { closed: true, nodes };
}
/** Closed ellipse with four smooth nodes. */
export function ellipsePath(rx, ry = rx) {
  rx = Math.abs(rx) || 0; ry = Math.abs(ry) || 0; const a = rx * K, b = ry * K;
  return { closed: true, nodes: [clone({ x: 0, y: -ry, ix: -a, ox: a }), clone({ x: rx, y: 0, iy: -b, oy: b }), clone({ x: 0, y: ry, ix: a, ox: -a }), clone({ x: -rx, y: 0, iy: b, oy: -b })] };
}
