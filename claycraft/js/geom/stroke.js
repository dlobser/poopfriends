// Tubes: a centre line with a width -> what it covers, as polygons and as editable outlines.
import { rawSamples, cached, segTangent, segLength, segCount, nodeW } from './bezier.js';
import { unionLoops, loopArea } from './union.js';
import { fitPoints } from './fit.js';

const TAPER = 1.5;   // a tapered end eases to nothing over this many widths

/** Centre line samples with radius r and unit directions in, out (they differ at a corner). */
function spine(path, width, caps, tol, maxTurn) {
  const N = path.nodes, n = N.length, R = Math.abs(width) / 2 || 0, rMax = R * Math.max(0, ...N.map(nodeW));
  let s = rawSamples(path, tol * 0.6, Math.min(maxTurn, 2 * Math.acos(1 - Math.min(0.9, tol * 0.6 / Math.max(rMax, 1e-6)))));
  s = s.filter((p, i) => !i || Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y) > 1e-6);
  if (path.closed) while (s.length > 1 && Math.hypot(s[0].x - s[s.length - 1].x, s[0].y - s[s.length - 1].y) <= 1e-6) s.pop();
  for (const p of s) p.r = p.w * R;
  if (s.length < 2) return s;
  const closed = path.closed && s.length > 2;
  if (!closed && caps === 'taper' && R > 0) {
    let L = 0; for (let i = 1; i < s.length; i++) L += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
    const zone = Math.min(TAPER * R * 2, L / 2), fine = [s[0]]; let d = 0;
    for (let i = 1; i < s.length; i++) { // chop long chords inside the two zones finely enough to draw the easing
      const p = s[i - 1], q = s[i], l = Math.hypot(q.x - p.x, q.y - p.y), k0 = zone / 12, cuts = [];
      for (let k = 1; k < 12; k++) for (const g of [k * k0, L - k * k0]) if (g > d + k0 * 0.3 && g < d + l - k0 * 0.3) cuts.push((g - d) / l);
      for (const g of [zone, L - zone]) if (g > d + k0 * 0.3 && g < d + l - k0 * 0.3) cuts.push((g - d) / l);
      cuts.sort((x, y) => x - y);
      // Follow the chord (it is within tolerance of the curve); a sample's exact t is not needed here.
      let last = 0; for (const f of cuts) if (f - last > 1e-6) { fine.push({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, r: p.r + (q.r - p.r) * f, chord: true }); last = f; }
      fine.push(q); d += l;
    }
    s = fine; d = 0;
    for (let i = 0; i < s.length; i++) { if (i) d += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); s[i].r *= Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, Math.min(d, L - d)) / zone)); }
    s[s.length - 1].r = 0;
  }
  const m = s.length, chord = i => { const p = s[i], q = s[(i + 1) % m], l = Math.hypot(q.x - p.x, q.y - p.y); return [(q.x - p.x) / l, (q.y - p.y) / l]; };
  s.closed = closed;
  for (let i = 0; i < m; i++) {
    const p = s[i], prev = closed || i ? chord((i - 1 + m) % m) : null, next = closed || i < m - 1 ? chord(i) : null;
    if (p.chord) { p.in = prev; p.out = next; }
    else if (p.t > 0 && p.t < 1) p.in = p.out = segTangent(N[p.seg], N[(p.seg + 1) % n], p.t);
    else if (p.t === 0) { p.out = segTangent(N[p.seg], N[(p.seg + 1) % n], 0); const q = (p.seg - 1 + n) % n; p.in = p.seg || closed ? segTangent(N[q], N[p.seg], 1) : p.out; }
    else p.in = p.out = segTangent(N[p.seg], N[(p.seg + 1) % n], 1);
    // Merged samples or a zero-length segment leave no usable tangent, or one that disagrees with the polyline: use the chords.
    const ok = (t, c) => t && (!c || t[0] * c[0] + t[1] * c[1] > 0.5);
    if (!ok(p.out, next)) p.out = next || p.in || prev; if (!ok(p.in, prev)) p.in = prev || p.out; if (!p.out) p.out = p.in;
    if (!next) p.out = p.in;
    if (p.in[0] * p.out[0] + p.in[1] * p.out[1] > 0.9998) p.out = p.in;    // under about a degree: smooth
  }
  return s;
}

/** The edge as loops for a nonzero fill. Every stretch of the tube adds a positively wound piece, so the fill is exactly the union of
 *  the pieces however much they overlap. ends: optional Map 'x,y' -> direction, filled with where the round caps start. */
function strokeLoops(path, width, caps, tol, maxTurn = Infinity, ends) {
  if (!path.nodes.length || !(Math.abs(width) > 0)) return [];
  const s = spine(path, width, caps, tol, maxTurn), n = s.length, step = r => Math.max(0.05, Math.min(maxTurn, Math.PI / 4, 2 * Math.acos(1 - Math.min(1, tol / Math.max(r, 1e-6)))));
  const arc = (out, p, a0, sweep) => { const k = Math.max(1, Math.ceil(Math.abs(sweep) / step(p.r) - 1e-6)); for (let i = 1; i < k; i++) { const a = a0 + sweep * i / k; out.push(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r); } };
  if (n < 2) { // a dot
    if (!n || caps !== 'round' || !(s[0].r > 0)) return [];
    const o = [s[0].x + s[0].r, s[0].y]; arc(o, s[0], 0, 2 * Math.PI); return [o];
  }
  const closed = s.closed, segs = closed ? n : n - 1;
  // One side of the tube; side = 1 or -1, normal = side * (-ty, tx).
  const edge = side => {
    const out = [], nor = t => [-t[1] * side, t[0] * side], put = (p, m, r) => { const x = p.x + m[0] * r, y = p.y + m[1] * r, k = out.length; if (k && Math.abs(out[k - 2] - x) + Math.abs(out[k - 1] - y) < 1e-9) return; out.push(x, y); };
    const K = [], reach = s.map(p => p.r);
    // On the inside of a bend tighter than the tube is wide, neighbouring normals cross and the offset would run backward. Stop each
    // normal where it meets the next one: whatever lies beyond is nearer to another part of the line, whose own normal covers it.
    for (let i = 0; i < segs; i++) {
      const p = s[i], j = (i + 1) % n, q = s[j], cx = q.x - p.x, cy = q.y - p.y, l = Math.hypot(cx, cy); let a = nor(p.out), b = nor(q.in);
      if ((p.out[0] * cx + p.out[1] * cy) < 0.9 * l || (q.in[0] * cx + q.in[1] * cy) < 0.9 * l) a = b = nor([cx / l, cy / l]);   // a cusp: treat the chord as a straight piece
      const den = a[0] * b[1] - a[1] * b[0]; if (Math.abs(den) > 1e-9) { const u = (cx * b[1] - cy * b[0]) / den, v = (cx * a[1] - cy * a[0]) / den; if (u > 0 && v > 0) { reach[i] = Math.min(reach[i], u * 0.9999); reach[j] = Math.min(reach[j], v * 0.9999); } }
      K.push([p, a, q, b, i, j]);
    }
    // A very tight bend next to a corner, or a near-cusp, changes too fast for a few cut-off normals to fill the space around it: put a whole
    // disc there. It hangs off the centre line by a thin wedge pointing back along the tube, where everything is covered anyway.
    const disc = p => { const a0 = Math.atan2(-p.in[1], -p.in[0]) + 0.02; out.push(p.x, p.y, p.x + Math.cos(a0) * p.r, p.y + Math.sin(a0) * p.r); arc(out, p, a0, -side * 6.24); out.push(p.x + Math.cos(a0 - side * 6.24) * p.r, p.y + Math.sin(a0 - side * 6.24) * p.r, p.x, p.y); };
    const bent = ([p, , q]) => p.out[0] * q.in[0] + p.out[1] * q.in[1] < 0.9998;
    const cusp = i => { const p = s[i], h = (i - 1 + n) % n, j = (i + 1) % n; if (!(reach[i] < p.r * 0.1) || reach[i] > reach[h] || reach[i] >= reach[j]) return false; return closed || Math.min(Math.hypot(p.x - s[0].x, p.y - s[0].y), Math.hypot(p.x - s[n - 1].x, p.y - s[n - 1].y)) > p.r; };
    const join = (p, a, b, i) => {
      const cr = a[0] * b[1] - a[1] * b[0], d = a[0] * b[0] + a[1] * b[1]; if (d > 0.99999) { if (cusp(i)) disc(p); return; }
      const ang = Math.atan2(cr, d);
      if (ang * side < 0 || Math.abs(ang) > 3.1) { put(p, a, p.r); arc(out, p, Math.atan2(a[1], a[0]), Math.abs(ang) > 3.1 ? -side * Math.abs(ang) : ang); put(p, b, p.r); }   // outside of the turn: round
      else if (bent(K[i]) || bent(K[(i - 1 + segs) % segs])) disc(p); else out.push(p.x, p.y);                                                                         // inside: through the centre, keeps the winding positive
    };
    if (!closed && caps === 'round') put(s[0], K[0][1], s[0].r);
    K.forEach(([p, a, q, b, i, j]) => { if (i || closed) join(p, K[(i - 1 + segs) % segs][3], a, i); put(p, a, reach[i]); put(q, b, reach[j]); });
    if (!closed && caps === 'round') put(s[n - 1], K[segs - 1][3], s[n - 1].r);
    return out;
  };
  const L = edge(1), R = edge(-1), back = o => { const r = []; for (let i = o.length - 2; i >= 0; i -= 2) r.push(o[i], o[i + 1]); return r; };
  // With y down, side 1 is on the right of travel; right side backward then left side forward winds positive as loopArea counts.
  if (closed) return [R, back(L)];
  const a = s[0], z = s[n - 1], out = R.slice(), round = caps === 'round';
  const mark = (x, y, t) => { if (ends) ends.set(x + ',' + y, t); };
  if (round && z.r > 0) { mark(R[R.length - 2], R[R.length - 1], z.in); arc(out, z, Math.atan2(-z.in[0], z.in[1]), Math.PI); mark(L[L.length - 2], L[L.length - 1], [-z.in[0], -z.in[1]]); }
  out.push(...back(L));
  if (round && a.r > 0) { mark(L[0], L[1], [-a.out[0], -a.out[1]]); arc(out, a, Math.atan2(a.out[0], -a.out[1]), Math.PI); mark(R[0], R[1], a.out); }
  const c = []; for (let i = 0; i < out.length; i += 2) { const k = c.length; if (!k || Math.abs(c[k - 2] - out[i]) + Math.abs(c[k - 1] - out[i + 1]) > 1e-9) c.push(out[i], out[i + 1]); }
  while (c.length > 2 && Math.abs(c[0] - c[c.length - 2]) + Math.abs(c[1] - c[c.length - 1]) <= 1e-9) c.length -= 2;
  return [c];
}
const EMPTY = () => new Float32Array(0), goodTol = t => t > 0 ? Math.max(0.01, t) : 0.75;

/** The closed polygon a tube covers, from its centre line. width = diameter where node.w is 1. caps: 'round' | 'flat' | 'taper'.
 *  A closed tube gives { ring: [outer, inner] } (inner is empty when the hole has closed up). Fill nonzero. */
export function tubePolygon(path, width, caps = 'round', tol = 0.75) {
  tol = goodTol(tol);
  return cached(path, `p${tol},${width},${caps}`, () => {
    const raw = strokeLoops(path, width, caps, tol), closed = path.closed && raw.length === 2, u0 = unionLoops(raw), u = u0 && { loops: realLoops(u0.loops, [path], width, caps, tol) }, f = l => Float32Array.from(l);
    if (!raw.length) return path.closed && path.nodes.length > 2 ? { ring: [EMPTY(), EMPTY()] } : EMPTY();
    if (closed) return { ring: u && u.loops.length && u.loops.length <= 2 && !(u.loops[1] && loopArea(u.loops[1]) > 0) ? [f(u.loops[0]), u.loops[1] ? f(u.loops[1]) : EMPTY()] : raw.map(f) };
    return f(u && u.loops.length === 1 ? u.loops[0] : raw[0]);   // a tube that encloses a hole can only be one self-overlapping polygon; itemPolygons separates it
  });
}

/** What the tubes cover together, as non-crossing loops (holes wound the other way), or the overlapping loops if that fails. */
export function tubeLoops(paths, width, caps, tol, maxTurn, ends) {
  const raw = []; for (const p of paths) raw.push(...strokeLoops(p, width, caps, tol, maxTurn, ends));
  const u = unionLoops(raw); return u ? realLoops(u.loops, paths, width, caps, tol) : raw;
}
/** Where the width changes inside a very tight bend, the cut-off normals (see strokeLoops) can leave a pinhole. A speck, or a small
 *  hole most of whose edge lies well inside the tube, is one of those: drop it. */
function realLoops(loops, paths, width, caps, tol) {
  const w2 = width * width, small = l => loopArea(l) < 0 && -loopArea(l) < w2 * 0.05; if (!loops.some(small)) return loops;
  const S = paths.flatMap(p => spine(p, width, caps, tol, 0.3));
  return loops.filter(l => !small(l) || (-loopArea(l) > Math.max(4 * tol * tol, w2 * 2e-3) && l.filter((x, i) => i % 2 === 0 && S.some(p => Math.hypot(p.x - x, p.y - l[i + 1]) < p.r * 0.85 - 2 * tol)).length < l.length / 4));
}

/** A tube's edge as closed outline paths with few nodes: the outer edge first, then any holes (fill even-odd). */
export function tubeToOutline(path, width, caps = 'round') {
  let len0 = 0; for (let i = 0; i < segCount(path); i++) len0 += segLength(path.nodes[i], path.nodes[(i + 1) % path.nodes.length]);
  const tol = Math.min(0.4, Math.max(0.04, Math.min(Math.abs(width), len0) * 0.016)), ends = new Map(), out = [];
  for (const l of tubeLoops([path], width, caps, tol * 0.05, 0.12, ends)) {
    // The polygon is exact, so a corner is simply a vertex that turns more than the sampling (0.12) can explain.
    const P = [], n0 = l.length / 2; for (let i = 0; i < n0; i++) { const q = P[P.length - 1]; if (!q || Math.hypot(l[i * 2] - q[0], l[i * 2 + 1] - q[1]) > tol * 0.2) P.push([l[i * 2], l[i * 2 + 1], ends.get(l[i * 2] + ',' + l[i * 2 + 1])]); }
    while (P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) <= tol * 0.2) { const q = P.pop(); P[0][2] = P[0][2] || q[2]; }
    // Two corners closer together than the tolerance (where a cap meets the end of a tight bend) are one: keep the sharper.
    const turnAt = i => { const n = P.length, a = P[(i - 1 + n) % n], p = P[i % n], b = P[(i + 1) % n]; return Math.abs(Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]))); };
    for (let i = 0; i < P.length && P.length > 4; i++) { const j = (i + 1) % P.length; if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < tol * 1.5 && turnAt(i) > 0.4 && turnAt(j) > 0.4) { P.splice(turnAt(i) > turnAt(j) ? j : i, 1); i = Math.max(-1, i - 2); } }
    const n = P.length; if (n < 3) continue;
    let len = 0; const gap = P.map((p, i) => { const q = P[(i + 1) % n], d = Math.hypot(q[0] - p[0], q[1] - p[1]); len += d; return d; }), step = Math.max(len / 160, tol * 4), X = [], Y = [], brk = new Map();
    P.forEach((p, i) => {
      const b = P[(i + 1) % n]; if (turnAt(i) > 0.4) brk.set(X.length, { corner: true }); else if (p[2]) brk.set(X.length, { corner: false, t: p[2] });
      const k = Math.ceil(gap[i] / step); for (let j = 0; j < k || j === 0; j++) { X.push(p[0] + (b[0] - p[0]) * j / k); Y.push(p[1] + (b[1] - p[1]) * j / k); }
    });
    out.push({ closed: true, nodes: fitPoints(X, Y, true, brk, tol, 0).map(({ i, ...o }) => o) });
  }
  return out;
}
