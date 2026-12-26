// Points -> few bezier nodes. Schneider's method (least-squares cubics with the end directions fixed, points re-projected
// between solves, split where the error is largest), with three additions: corners and directions are measured over a
// stretch of the stroke instead of between neighbours, so hand jitter does not count; noise is averaged out first; and
// neighbouring pieces are merged again wherever one cubic is enough.

const EPS = 1e-9;

/** Least-squares cubic through points a..b of X, Y with unit end directions t1 (forward) and t2 (backward). Returns { h1, h2 (handle lengths), err (max distance), at }. */
function fitCubic(X, Y, a, b, t1, t2, tol) {
  const n = b - a, x0 = X[a], y0 = Y[a], x3 = X[b], y3 = Y[b], u = new Float64Array(n + 1); let L = 0;
  for (let i = 1; i <= n; i++) { L += Math.hypot(X[a + i] - X[a + i - 1], Y[a + i] - Y[a + i - 1]); u[i] = L; }
  if (n < 2 || L < EPS) return { h1: L / 3, h2: L / 3, err: 0, at: a };
  for (let i = 1; i <= n; i++) u[i] /= L;
  const dot = t1[0] * t2[0] + t1[1] * t2[1], NX = new Float64Array(n + 1), NY = new Float64Array(n + 1); let best = null;
  // The first solve minimises plain distances; later ones mostly the distance across the curve, which lets points slide along it and converges in a few rounds instead of hundreds.
  for (let it = 0; it < 10; it++) {
    let c00 = 0, c01 = 0, c11 = 0, r0 = 0, r1 = 0; const k = it ? 0.02 : 1;
    for (let i = 1; i < n; i++) {
      const t = u[i], s = 1 - t, b1 = 3 * s * s * t, b2 = 3 * s * t * t, f = s * s * s + b1, g = b2 + t * t * t;
      const dx = X[a + i] - x0 * f - x3 * g, dy = Y[a + i] - y0 * f - y3 * g;
      const nx = NX[i], ny = NY[i], p = t1[0] * nx + t1[1] * ny, q = t2[0] * nx + t2[1] * ny, e = dx * nx + dy * ny;
      c00 += b1 * b1 * (p * p + k); c11 += b2 * b2 * (q * q + k); c01 += b1 * b2 * (p * q + k * dot); r0 += b1 * (e * p + k * (dx * t1[0] + dy * t1[1])); r1 += b2 * (e * q + k * (dx * t2[0] + dy * t2[1]));
    }
    const det = c00 * c11 - c01 * c01; let h1 = L / 3, h2 = L / 3;
    if (det > 1e-9 * c00 * c11) { h1 = (r0 * c11 - r1 * c01) / det; h2 = (c00 * r1 - c01 * r0) / det; }
    else if (c00 + c11 + 2 * c01 > EPS) h1 = h2 = (r0 + r1) / (c00 + c11 + 2 * c01);
    // A handle that points backward or is absurdly long is not usable: fix it and solve for the other one alone.
    const lo = L * 0.02, hi = L * 1.2, solve1 = h => (r0 - c01 * h) / (c00 || 1), solve2 = h => (r1 - c01 * h) / (c11 || 1), clamp = v => v < lo ? lo : v > hi ? hi : v || lo;
    if (!(h1 >= lo && h1 <= hi)) { h1 = clamp(h1); h2 = clamp(solve2(h1)); } else if (!(h2 >= lo && h2 <= hi)) { h2 = clamp(h2); h1 = clamp(solve1(h2)); }
    const x1 = x0 + t1[0] * h1, y1 = y0 + t1[1] * h1, x2 = x3 + t2[0] * h2, y2 = y3 + t2[1] * h2; let m = 0, at = a + (n >> 1);
    for (let i = 1; i < n; i++) {
      // One Newton step toward the nearest point of the curve, then measure there.
      const px = X[a + i], py = Y[a + i]; let t = u[i], s = 1 - t;
      let ex = s * s * s * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3 - px, ey = s * s * s * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3 - py;
      const d1x = 3 * (s * s * (x1 - x0) + 2 * s * t * (x2 - x1) + t * t * (x3 - x2)), d1y = 3 * (s * s * (y1 - y0) + 2 * s * t * (y2 - y1) + t * t * (y3 - y2));
      const d2x = 6 * (s * (x2 - 2 * x1 + x0) + t * (x3 - 2 * x2 + x1)), d2y = 6 * (s * (y2 - 2 * y1 + y0) + t * (y3 - 2 * y2 + y1));
      const dl = Math.hypot(d1x, d1y); if (dl > EPS) { NX[i] = -d1y / dl; NY[i] = d1x / dl; }
      const den = d1x * d1x + d1y * d1y + ex * d2x + ey * d2y, d0 = ex * ex + ey * ey; let d = d0;
      if (den > EPS) {
        const q = Math.min(1, Math.max(0, t - (ex * d1x + ey * d1y) / den)), v = 1 - q;
        ex = v * v * v * x0 + 3 * v * v * q * x1 + 3 * v * q * q * x2 + q * q * q * x3 - px; ey = v * v * v * y0 + 3 * v * v * q * y1 + 3 * v * q * q * y2 + q * q * q * y3 - py;
        const dn = ex * ex + ey * ey; if (dn <= d0) { d = dn; u[i] = q; }
      }
      if (d > m) { m = d; at = a + i; }
    }
    m = Math.sqrt(m);
    if (!best || m < best.err) { const gain = best ? best.err - m : m; best = { h1, h2, err: m, at }; if (m < tol * 0.3 || (it > 2 && gain < tol * 0.01)) break; } else if (it > 3) break;
    if (it > 1 && m > tol * 8) break;
  }
  return best;
}

/** The fitting engine. X, Y: points (a closed loop does not repeat its first). brk: Map index -> { corner, t: known direction or undefined };
 *  a corner breaks the direction, a break that is no corner is only a place where a node must be.
 *  win: over what length directions are averaged (0 = the points are exact). Returns nodes, each with `i` = the index of its point. */
export function fitPoints(X, Y, closed, brk, tol, win = 0) {
  const n = X.length; if (n < 2) return n ? [mk(X[0], Y[0], 0, 0)] : [];
  const cum = new Float64Array(n + 1); for (let i = 1; i <= n; i++) cum[i] = cum[i - 1] + Math.hypot(X[i % n] - X[i - 1], Y[i % n] - Y[i - 1]);
  const L = closed ? cum[n] : cum[n - 1]; if (!(L > EPS)) return [mk(X[0], Y[0], 0, 0)];
  const mod = i => ((i % n) + n) % n, U = i => closed ? cum[mod(i)] + L * Math.floor(i / n) : cum[i];
  brk = new Map(brk); let B = [...brk.keys()].sort((p, q) => p - q), minNodes = 0;
  if (!closed) { if (!brk.has(0)) brk.set(0, { corner: true, end: true }); if (!brk.has(n - 1)) brk.set(n - 1, { corner: true, end: true }); brk.get(0).end = brk.get(n - 1).end = true; }
  else if (!B.length) {
    // A smooth loop: start at its topmost point and quarter it. Four nodes are the fewest worth editing.
    let top = 0; for (let i = 1; i < n; i++) if (Y[i] < Y[top]) top = i;
    minNodes = 4; brk.set(top, { corner: false });
    for (let q = 1; q < 4; q++) { const goal = cum[top] + L * q / 4; let i = top; while (U(i) < goal) i++; if (!brk.has(mod(i))) brk.set(mod(i), { corner: false, soft: true }); }
  }
  B = [...brk.keys()].sort((p, q) => p - q);
  const corners = B.filter(i => brk.get(i).corner);
  // Direction at point j: slope of a least-squares parabola over as long a stretch as a parabola describes well. lo..hi must not cross a corner.
  const cache = new Map();
  const slope = (j, lo, hi) => {
    const key = j + ',' + lo + ',' + hi; if (cache.has(key)) return cache.get(key);
    let W = win || Math.max(1e-6, U(Math.min(hi, j + 2)) - U(Math.max(lo, j - 2))) * 0.5001, res = null, last = -1; const thr = (win ? 0.4 : 0.1) * tol;
    for (let k = 0; k < 12; k++, W *= 1.6) {
      let a = j, b = j; while (a > lo && U(j) - U(a - 1) <= W) a--; while (b < hi && U(b + 1) - U(j) <= W) b++;
      if (a === j && a > lo) a--; if (b === j && b < hi) b++; if (b - a < 2) { if (a > lo) a--; else if (b < hi) b++; }
      if (b - a === last) { if (a === lo && b === hi) break; continue; } last = b - a;
      const q = parabola(j, a, b); if (!q) break; if (res && q.dev > thr) break; res = q; if (W > L / 6) break;
    }
    if (!res) { const a = Math.max(lo, j - 1), b = Math.min(hi, j + 1), d = Math.hypot(X[mod(b)] - X[mod(a)], Y[mod(b)] - Y[mod(a)]) || 1; res = { t: [(X[mod(b)] - X[mod(a)]) / d, (Y[mod(b)] - Y[mod(a)]) / d] }; }
    cache.set(key, res.t); return res.t;
  };
  const parabola = (j, a, b) => { const q = localFit(i => X[mod(i)], i => Y[mod(i)], U, j, a, b); if (!q) return null; const d = Math.hypot(q.dx, q.dy); return d > 0.05 ? { t: [q.dx / d, q.dy / d], dev: q.dev } : null; };
  const range = (i) => { // how far the stroke runs smoothly around index i
    if (!corners.length) return closed ? [i - (n >> 1), i + (n >> 1)] : [0, n - 1];
    let lo = -Infinity, hi = Infinity; for (const c of corners) for (const k of closed ? [c - n, c, c + n, c + 2 * n] : [c]) { if (k <= i && k > lo) lo = k; if (k >= i && k < hi) hi = k; } return [lo, hi];
  };
  const seams = closed ? [...B, B[0] + n] : B, segs = [];
  const PX = new Float64Array(closed ? 2 * n + 1 : n), PY = new Float64Array(PX.length); for (let i = 0; i < PX.length; i++) { PX[i] = X[i % n]; PY[i] = Y[i % n]; }
  const fit1 = (a, b, t1, t2) => ({ a, b, t1, t2, ...fitCubic(PX, PY, a, b, t1, t2, tol) }), neg = t => [-t[0], -t[1]], dir = m => slope(m, ...range(m));
  // Cover a..b with as few cubics as possible: from the left, take each time the longest stretch one cubic can follow.
  const run = (a, b, t1, t2) => {
    for (;;) {
      const all = fit1(a, b, t1, t2); if (all.err <= tol || b - a < 2) { segs.push(all); return; }
      let lo = a + 1, hi = b, got = null, k = Math.max(2, Math.min(b - a - 1, all.at - a));
      while (hi - lo > 1) { const m = got || hi < b ? (lo + hi) >> 1 : Math.min(hi - 1, Math.max(lo + 1, a + k)), f = fit1(a, m, t1, neg(dir(m))); if (f.err <= tol) { got = f; lo = m; k = Math.ceil((m - a) * 1.5); } else hi = m; }
      got = got || fit1(a, a + 1, t1, neg(dir(a + 1))); segs.push(got); a = got.b; t1 = neg(got.t2);
    }
  };
  for (let k = 0; k + 1 < seams.length; k++) {
    const a = seams[k], b = seams[k + 1], A = brk.get(mod(a)), Z = brk.get(mod(b));
    if (A.corner && Z.corner) { // a straight side between two corners has no handles at all
      const dx = PX[b] - PX[a], dy = PY[b] - PY[a], l = Math.hypot(dx, dy); let dev = 0; if (l > EPS) for (let i = a + 1; i < b; i++) dev = Math.max(dev, Math.abs((PX[i] - PX[a]) * dy - (PY[i] - PY[a]) * dx) / l);
      if (l > EPS && dev <= tol * (win ? 1.4 : 0.4) && U(b) - U(a) < l * (win ? 1.6 : 1.05) + 2 * tol) { segs.push({ a, b, line: true, h1: 0, h2: 0, t1: [0, 0], t2: [0, 0] }); continue; }
    }
    const [lo, hi0] = A.corner ? [a, 0] : range(a), hiA = A.corner ? range(a + 1)[1] : hi0, [lo1, hi1] = Z.corner ? [range(b - 1)[0], b] : range(b);
    const t1 = (!A.corner && A.t) || slope(a, lo, hiA), t2 = (!Z.corner && Z.t) || slope(b, lo1, hi1);
    run(a, b, t1, neg(t2));
  }
  // Merge neighbours that one cubic can cover.
  for (let pass = 0, changed = true; changed && pass < 4; pass++) {
    changed = false;
    for (let i = 0; i + 1 < segs.length; i++) {
      const p = segs[i], q = segs[i + 1], b = brk.get(mod(p.b)); if (p.line || q.line || (b && !b.soft) || (minNodes && segs.length <= minNodes)) continue;
      const f = fit1(p.a, q.b, p.t1, q.t2); if (f.err > tol) continue;
      segs.splice(i, 2, f); changed = true; i--;
    }
  }
  // Slide the nodes that are free to move toward where both neighbours fit equally well: evens out the last, short piece of each run.
  for (let pass = 0, part = 0.3; pass < 5; pass++, part *= 0.6) for (let i = 0; i + 1 < segs.length; i++) {
    const p = segs[i], q = segs[i + 1]; if (p.line || q.line || brk.get(mod(p.b))) continue;
    const Lp = U(p.b) - U(p.a), Lq = U(q.b) - U(q.a), score = (f, g) => Math.max(f.err, g.err) + tol * 0.5 * Math.abs(U(f.b) - U(f.a) - U(g.b) + U(g.a)) / (Lp + Lq); let best = score(p, q);
    for (const s of [-1, 1]) { const goal = U(p.b) + s * part * (s < 0 ? Lp : Lq); let m = p.b; while (s < 0 ? m > p.a + 1 && U(m) > goal : m < q.b - 1 && U(m) < goal) m += s; if (m === p.b) continue; const t = dir(m), f = fit1(p.a, m, p.t1, neg(t)), g = fit1(m, q.b, t, q.t2); if (Math.max(f.err, g.err) <= tol && score(f, g) < best) { best = score(f, g); segs[i] = f; segs[i + 1] = g; } }
  }
  // A closed path of one or two nodes is awkward to edit (and one node is no path at all): halve the longest curves until there are three.
  while (closed && segs.length < 3) {
    let k = -1; segs.forEach((s, i) => { if (!s.line && s.b - s.a > 1 && (k < 0 || U(s.b) - U(s.a) > U(segs[k].b) - U(segs[k].a))) k = i; }); if (k < 0) break;
    const { a, b, t1, t2 } = segs[k], half = (U(a) + U(b)) / 2; let m = a + 1; while (m < b - 1 && U(m) < half) m++; const t = dir(m); segs.splice(k, 1, fit1(a, m, t1, neg(t)), fit1(m, b, t, t2));
  }
  const nodes = segs.map(s => mk(PX[s.a], PY[s.a], brk.get(mod(s.a))?.corner && !brk.get(mod(s.a)).end ? 1 : 0, mod(s.a)));
  if (!closed) nodes.push(mk(X[n - 1], Y[n - 1], 0, n - 1));
  segs.forEach((s, i) => { const p = nodes[i], q = nodes[(i + 1) % nodes.length]; p.ox = s.t1[0] * s.h1 || 0; p.oy = s.t1[1] * s.h1 || 0; q.ix = s.t2[0] * s.h2 || 0; q.iy = s.t2[1] * s.h2 || 0; });
  return nodes;
}
const mk = (x, y, c, i) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0, c, w: 1, i });

/** Weighted least-squares parabola in arc length through points a..b, seen from point j: position, slope and largest residual. */
function localFit(gx, gy, U, j, a, b) {
  const u0 = U(j), W = Math.max(U(b) - u0, u0 - U(a)) * 1.15; if (!(W > 0)) return null;
  const line = b - a < 2; let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, x0 = 0, x1 = 0, x2 = 0, y0 = 0, y1 = 0, y2 = 0; const ox = gx(j), oy = gy(j);
  for (let i = a; i <= b; i++) { const v = (U(i) - u0) / W, w = 1 - v * v, x = gx(i) - ox, y = gy(i) - oy, v2 = v * v; s0 += w; s1 += w * v; s2 += w * v2; s3 += w * v2 * v; s4 += w * v2 * v2; x0 += w * x; x1 += w * v * x; x2 += w * v2 * x; y0 += w * y; y1 += w * v * y; y2 += w * v2 * y; }
  const m00 = s2 * s4 - s3 * s3, m01 = s2 * s3 - s1 * s4, m02 = s1 * s3 - s2 * s2, m11 = s0 * s4 - s2 * s2, m12 = s1 * s2 - s0 * s3, m22 = s0 * s2 - s1 * s1, det = s0 * m00 + s1 * m01 + s2 * m02;
  let px, qx, rx = 0, py, qy, ry = 0;
  if (!line && Math.abs(det) > 1e-10 * s0 * s0 * s0) { px = (m00 * x0 + m01 * x1 + m02 * x2) / det; qx = (m01 * x0 + m11 * x1 + m12 * x2) / det; rx = (m02 * x0 + m12 * x1 + m22 * x2) / det; py = (m00 * y0 + m01 * y1 + m02 * y2) / det; qy = (m01 * y0 + m11 * y1 + m12 * y2) / det; ry = (m02 * y0 + m12 * y1 + m22 * y2) / det; }
  else { if (!(m22 > 1e-12 * s0 * s0)) return null; px = (s2 * x0 - s1 * x1) / m22; qx = (s0 * x1 - s1 * x0) / m22; py = (s2 * y0 - s1 * y1) / m22; qy = (s0 * y1 - s1 * y0) / m22; }
  let dev = 0; for (let i = a; i <= b; i++) { const v = (U(i) - u0) / W; dev = Math.max(dev, Math.hypot(px + v * (qx + v * rx) - gx(i) + ox, py + v * (qy + v * ry) - gy(i) + oy)); }
  return { x: ox + px, y: oy + py, dx: qx / W, dy: qy / W, dev };
}

/** Indices of the corners of a stroke: places where the direction turns by more than ~50 degrees within a distance much shorter than `arm`. */
function findCorners(X, Y, closed, arm) {
  const n = X.length, cum = new Float64Array(n + 1); for (let i = 1; i <= n; i++) cum[i] = cum[i - 1] + Math.hypot(X[i % n] - X[i - 1], Y[i % n] - Y[i - 1]);
  const L = closed ? cum[n] : cum[n - 1]; arm = Math.min(arm, L / (closed ? 8 : 4)); const found = []; if (!(arm > 0)) return found;
  // The tip itself is the mean of the points right around it, or its own jitter would swing both arms.
  const apex = (i, len) => { let x = 0, y = 0, c = 0; for (const d of [-1, 1]) for (let k = d < 0 ? i : i + 1, s = 0; closed || (k >= 0 && k < n); k += d) { const m = (k + n) % n, e = Math.hypot(X[m] - X[i], Y[m] - Y[i]); if (e > len * 0.15 || ++s > 40 || s > n / 2) break; x += X[m]; y += Y[m]; c++; } return [x / c, y / c]; };
  // Sum of the offsets from the tip to where the stroke, followed in direction dir, first gets 1/4, 2/4, 3/4 and 4/4 of `len` away from it.
  const arms = (i, dir, len) => {
    const [ax, ay] = apex(i, len); let x = 0, y = 0, done = 0, px = X[i], py = Y[i], d0 = Math.hypot(px - ax, py - ay), k = i;
    for (let guard = 0; done < 4 && guard < n; guard++) {
      k += dir; if (closed) k = (k + n) % n; else if (k < 0 || k >= n) break;
      const d1 = Math.hypot(X[k] - ax, Y[k] - ay);
      while (done < 4 && d1 >= len * (done + 1) / 4) { const r = len * ++done / 4, f = d1 > d0 ? Math.max(0, Math.min(1, (r - d0) / (d1 - d0))) : 1; x += px + (X[k] - px) * f - ax; y += py + (Y[k] - py) * f - ay; }
      px = X[k]; py = Y[k]; d0 = d1;
    }
    return done < 2 ? null : [x, y];
  };
  const turn = (i, len) => { const a = arms(i, -1, len), b = arms(i, 1, len); return a && b ? Math.abs(Math.atan2(-a[0] * b[1] + a[1] * b[0], -a[0] * b[0] - a[1] * b[1])) : 0; };
  const cand = [];
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) { const t = turn(i, arm); if (t > 0.87 && turn(i, arm / 2) > t * 0.62) cand.push([t, i]); }
  cand.sort((p, q) => q[0] - p[0]);
  for (const [, i] of cand) if (!found.some(j => { const d = Math.abs(cum[i] - cum[j]); return Math.min(d, closed ? L - d : d) < arm; })) found.push(i);
  // Move each to the point that sticks out most from the line between its two arms: the real tip.
  return [...new Set(found.map(i => {
    const far = d => { let k = i, s = 0; for (;;) { const m = closed ? (k + d + n) % n : k + d; if (m < 0 || m >= n || s >= arm) return k; s += Math.hypot(X[m] - X[k], Y[m] - Y[k]); k = m; if (k === i) return k; } }, a = far(-1), b = far(1), dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy); if (!(l > EPS)) return i;
    const out = k => ((X[k] - X[i]) * dy - (Y[k] - Y[i]) * dx) / l, side = Math.sign((X[i] - X[a]) * dy - (Y[i] - Y[a]) * dx); let best = i, bo = 0;
    for (const d of [-1, 1]) for (let k = i, s = 0; ;) { const m = closed ? (k + d + n) % n : k + d; if (m < 1 && !closed || m > n - 2 && !closed) break; s += Math.hypot(X[m] - X[k], Y[m] - Y[k]); if (s > arm / 2 || m === i) break; k = m; if (out(k) * side > bo + 1e-6) { bo = out(k) * side; best = k; } }
    return best;
  }))];
}

/** A hand-drawn stroke [[x, y], ...] -> bezier nodes within about `tolerance` px of it. corners: false = never make a corner. */
export function fitCurve(points, opts = {}) {
  const closed = !!opts.closed, tol = opts.tolerance > 0 ? opts.tolerance : 2, out = n => n.map(({ i, ...o }) => o);
  let P = []; const near = tol * 0.2;
  for (const p of points || []) { const x = +(p[0] ?? p.x), y = +(p[1] ?? p.y); if (!isFinite(x) || !isFinite(y)) continue; const q = P[P.length - 1]; if (!q || Math.hypot(x - q[0], y - q[1]) > near) P.push([x, y]); else if (!closed && P.length > 1) P[P.length - 1] = [x, y]; }
  while (closed && P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) <= Math.max(near, 1e-3)) P.pop();
  if (P.length < 2) return P.map(p => { const { i, ...o } = mk(p[0], p[1], 0, 0); return o; });
  // Fill unusually long gaps (a straight run given by its ends only), so the fit cannot bulge there unnoticed.
  const m = closed ? P.length : P.length - 1, gap = []; for (let i = 0; i < m; i++) { const q = P[(i + 1) % P.length]; gap.push(Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); }
  const med = gap.slice().sort((a, b) => a - b)[m >> 1], step = Math.max(2 * med, 2 * tol), X = [], Y = [];
  P.forEach((p, i) => { X.push(p[0]); Y.push(p[1]); if (i < m && gap[i] > 2 * step) { const q = P[(i + 1) % P.length], k = Math.min(400, Math.ceil(gap[i] / step)); for (let j = 1; j < k; j++) { X.push(p[0] + (q[0] - p[0]) * j / k); Y.push(p[1] + (q[1] - p[1]) * j / k); } } });
  const arm = Math.max(5 * tol, 5), n = X.length, brk = new Map(), found = opts.corners === false ? [] : findCorners(X, Y, closed, arm);
  for (const i of found) brk.set(i, { corner: true });
  // Average the jitter out: each point moves to the local parabola through its neighbourhood, by at most half the tolerance.
  const cum = new Float64Array(n + 1); for (let i = 1; i <= n; i++) cum[i] = cum[i - 1] + Math.hypot(X[i % n] - X[i - 1], Y[i % n] - Y[i - 1]);
  const mod = i => ((i % n) + n) % n, U = i => closed ? cum[mod(i)] + cum[n] * Math.floor(i / n) : cum[i], SX = X.slice(), SY = Y.slice(), win = Math.min(med < 5 * tol ? Math.max(arm, med * 3.5) : arm, U(n - 1) / 8);
  for (let i = 0; i < n; i++) {
    if (brk.has(i) || (!closed && (i === 0 || i === n - 1))) continue; let a = i, b = i; const half = n >> 1;
    while ((closed ? i - a < half : a > 0) && U(i) - U(a - 1) <= win) { a--; if (brk.has(mod(a))) break; } while ((closed ? b - i < half : b < n - 1) && U(b + 1) - U(i) <= win) { b++; if (brk.has(mod(b))) break; }
    if (b - a < 4) continue; const q = localFit(k => X[mod(k)], k => Y[mod(k)], U, i, a, b); if (!q || q.dev > tol * 1.5) continue;   // a poor fit means real detail, not jitter
    const dx = q.x - X[i], dy = q.y - Y[i], d = Math.hypot(dx, dy), f = d > tol / 2 ? tol / 2 / d : 1; SX[i] += dx * f; SY[i] += dy * f;
  }
  return out(fitPoints(SX, SY, closed, brk, tol * 0.6, win));
}

/** Ramer-Douglas-Peucker on [[x, y], ...]. */
export function simplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let m = -1, md = eps; const ax = pts[a][0], ay = pts[a][1], dx = pts[b][0] - ax, dy = pts[b][1] - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { const ex = pts[i][0] - ax, ey = pts[i][1] - ay, t = l2 ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / l2)) : 0, d = Math.hypot(ex - dx * t, ey - dy * t); if (d > md) { md = d; m = i; } }
    if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); } }
  return pts.filter((_, i) => keep[i]);
}
