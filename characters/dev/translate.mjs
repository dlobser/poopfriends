// From a posed figure (tagged lumps, lumps.mjs) to clayCraft items: every hose becomes a line with a width, every round lump an ellipse,
// everything that is one piece of clay in the game's eyes (body, hood, hand, antler) one outline. The view is straight on, so nothing is
// lost but the depth: what is in front is drawn later, and a piece half sunk into another is cut where it comes out of it.
import { fitCurve, ellipsePath, pathBounds } from '../../claycraft/js/geom/path.js';
import { newNode } from '../../claycraft/js/core/doc.js';
import { qrot } from '../../angrypoop/js/figure/lumps.js';

const OUT = -1e9, hyp = Math.hypot, inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const bez = (s, t) => { const u = 1 - t, w = [u * u, 2 * t * u, t * t]; return [0, 1, 2].map((i) => s.a[i] * w[0] + s.b[i] * w[1] + s.c[i] * w[2]); };

/* ------------------------------------------------------------------ depth: how near to us a lump is at x, y */
function prepare(l) {
  if (l.ready) return l; l.ready = true;
  if (l.tag && l.tag.lift) { const d = l.tag.lift; if (l.t === 'tube') l.pts = l.pts.map((s) => ({ ...s, a: [s.a[0], s.a[1], s.a[2] + d], b: [s.b[0], s.b[1], s.b[2] + d], c: [s.c[0], s.c[1], s.c[2] + d] })); else l.c = [l.c[0], l.c[1], l.c[2] + d]; }
  if (l.ring && l.tag && !l.tag.whole) {      // a collar: the half that is round the front of the neck
    const n = l.pts.length, z = l.pts.map((s) => (s.a[2] + s.c[2]) / 2), mid = z.reduce((a, b) => a + b) / n; if (Math.max(...z) - Math.min(...z) > l.pts[0].r0) { let i = z.findIndex((v, j) => v >= mid && z[(j + n - 1) % n] < mid); const o = []; while (z[i % n] >= mid && o.length < n) o.push(l.pts[i++ % n]); l.pts = o; l.ring = false; }
  }
  if (l.t === 'tube') {
    l.beads = []; const n = l.ring ? 6 : 26; l.pts.forEach((s, j) => { for (let i = j ? 1 : 0; i <= n; i++) l.beads.push([...bez(s, i / n), s.r0 + (s.r1 - s.r0) * i / n, j + i / n]); });
    const m = Math.max(...l.beads.map((b) => b[3])), ax = (i) => l.beads.map((b) => b[i]); l.box = [Math.min(...ax(0)) - m, Math.min(...ax(1)) - m, Math.max(...ax(0)) + m, Math.max(...ax(1)) + m]; l.zc = ax(2).reduce((a, b) => a + b) / l.beads.length; l.zt = Math.max(...ax(2)) + m; l.zb = Math.min(...ax(2)) - m; return l;
  }
  l.qi = inv(l.q); const X = qrot(l.q, 1, 0, 0), Y = qrot(l.q, 0, 1, 0), Z = qrot(l.q, 0, 0, 1), e = (i) => (l.t === 'ball' ? hyp(X[i] * l.r[0], Y[i] * l.r[1], Z[i] * l.r[2]) : Math.abs(X[i]) * l.r[0] + Math.abs(Y[i]) * l.r[1] + Math.abs(Z[i]) * l.r[2]);
  l.box = [l.c[0] - e(0), l.c[1] - e(1), l.c[0] + e(0), l.c[1] + e(1)]; l.zc = l.c[2]; l.zt = l.c[2] + e(2); l.zb = l.c[2] - e(2); l.d = qrot(l.qi, 0, 0, 1);
  // the ellipse an ellipsoid makes on paper: x' M^-1 x <= 1 with M the shadow of its axes
  if (l.t === 'ball') { let a = 0, b = 0, c = 0; [X, Y, Z].forEach((v, i) => { const r = l.r[i] ** 2; a += v[0] * v[0] * r; b += v[0] * v[1] * r; c += v[1] * v[1] * r; }); const m = (a + c) / 2, d = hyp((a - c) / 2, b); l.ell = [Math.sqrt(m + d), Math.sqrt(Math.max(1e-6, m - d)), 0.5 * Math.atan2(2 * b, a - c)]; }
  return l;
}
/** signed distance to a lump at p */
function sdf(l, p) {
  if (l.t === 'tube') { let d = 1e9; for (let i = 1; i < l.beads.length; i++) { const a = l.beads[i - 1], b = l.beads[i], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = Math.max(0, Math.min(1, (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1))); d = Math.min(d, hyp(w[0] - v[0] * t, w[1] - v[1] * t, w[2] - v[2] * t) - a[3] - (b[3] - a[3]) * t); } return d; }
  const q = qrot(l.qi, p[0] - l.c[0], p[1] - l.c[1], p[2] - l.c[2]), r = l.r;
  if (l.t === 'ball') { const k0 = hyp(q[0] / r[0], q[1] / r[1], q[2] / r[2]), k1 = hyp(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2); return k0 < 0.05 ? -Math.min(...r) : k0 * (k0 - 1) / k1; }
  const w = l.t === 'box' ? q.map((v, i) => Math.abs(v) - r[i] + l.round) : [hyp(q[0], q[1]) - r[0] + l.round, Math.abs(q[2]) - r[2] + l.round, -1e9];
  return hyp(Math.max(w[0], 0), Math.max(w[1], 0), Math.max(w[2], 0)) + Math.min(Math.max(...w), 0) - l.round;
}
const blend = (P, p) => { let d = 1e9; for (const l of P) { const e = sdf(l, p), k = Math.max(0.01, l.k), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; };
function march(P, x, y, zt, zb) { let z = zt; for (let i = 0; i < 90; i++) { const d = blend(P, [x, y, z]); if (d < 0.03) return z; z -= Math.max(d * 0.95, 0.03); if (z < zb) return OUT; } return OUT; }
function one(l, x, y) {
  const b = l.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return OUT;
  if (l.t === 'tube') { let z = OUT; for (const [a, c, e, r] of l.beads) { const q = r * r - (x - a) ** 2 - (y - c) ** 2; if (q > 0) z = Math.max(z, e + Math.sqrt(q)); } return z; }
  if (l.t === 'ball') { const o = qrot(l.qi, x - l.c[0], y - l.c[1], 0).map((v, i) => v / l.r[i]), d = l.d.map((v, i) => v / l.r[i]), A = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, B = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], C = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1, D = B * B - A * C; return D < 0 ? OUT : l.c[2] + (-B + Math.sqrt(D)) / A; }
  return march([l], x, y, l.zt + 1, l.zb - 1);
}
/** one piece: its lumps melted together */
function depth(p, x, y) {
  const b = p.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return OUT;
  return p.melt ? march(p.lumps, x, y, p.zt + 2, p.zb - 2) : one(p.lumps[0], x, y);
}

/** On a grid: how far inside the 1s each one is. */
function edge(m, w, h, g) {
  const d = new Float32Array(w * h), D = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]]; for (let k = 0; k < d.length; k++) d[k] = m[k] ? 1e6 : 0;
  const go = (i, j, q) => { const k = j * w + i; if (!d[k]) return; let v = d[k]; for (const [a, b, c] of D) { const x = i + a * q, y = j + b * q; v = Math.min(v, (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]) + c); } d[k] = v; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) go(i, j, 1); for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) go(i, j, -1); for (let k = 0; k < d.length; k++) d[k] = Math.max(0, d[k] - 0.5) * g; return d;
}
/** what is only on the surface, and never a lump of its own */
const FLAT = /^(eye|line|glint|maw|tongue|blush|navel|collar|collar2|skin|fringe|mange|plaster)$/, PATCH = /patch$|^face mask$|^white front$|^inner ear$/, THIN = /face|belly|front|patch|mask/, PLUMP = 0.75;

/* ------------------------------------------------------------------ outlines */
/** Where inside(x, y) holds, as smooth loops, in the same units. */
function trace(inside, box, n) {
  const w = box[2] - box[0], h = box[3] - box[1], g = Math.max(w, h) / n, nx = Math.ceil(w / g) + 3, ny = Math.ceil(h / g) + 3, X = (i) => box[0] + (i - 1.13) * g, Y = (j) => box[1] + (j - 1.17) * g, m = new Uint8Array(nx * ny);
  let count = 0; for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if (inside(X(i), Y(j))) { m[j * nx + i] = 1; count++; }
  const cut = (i, j, a, b) => { let p = m[j * nx + i] ? [X(i), Y(j)] : [X(a), Y(b)], q = m[j * nx + i] ? [X(a), Y(b)] : [X(i), Y(j)]; for (let k = 0; k < 7; k++) { const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (inside(...c)) p = c; else q = c; } return p; };
  const next = new Map(), pt = new Map(), E = (i, j, v) => (j * nx + i) * 2 + v, link = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); };
  const edge = (id, i, j, a, b) => { if (!pt.has(id)) pt.set(id, cut(i, j, a, b)); return id; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = m[j * nx + i], b = m[j * nx + i + 1], c = m[(j + 1) * nx + i + 1], d = m[(j + 1) * nx + i], s = a | b << 1 | c << 2 | d << 3; if (!s || s === 15) continue;
    const T = () => edge(E(i, j, 0), i, j, i + 1, j), R = () => edge(E(i + 1, j, 1), i + 1, j, i + 1, j + 1), B = () => edge(E(i, j + 1, 0), i, j + 1, i + 1, j + 1), W = () => edge(E(i, j, 1), i, j, i, j + 1);
    ({ 1: () => link(W(), T()), 2: () => link(T(), R()), 3: () => link(W(), R()), 4: () => link(R(), B()), 5: () => { link(W(), T()); link(R(), B()); }, 6: () => link(T(), B()), 7: () => link(W(), B()), 8: () => link(B(), W()), 9: () => link(B(), T()), 10: () => { link(T(), R()); link(B(), W()); }, 11: () => link(B(), R()), 12: () => link(R(), W()), 13: () => link(R(), T()), 14: () => link(T(), W()) })[s]();
  }
  const loops = []; for (const start of [...next.keys()]) { let at = start; const l = []; while (next.get(at) && next.get(at).length) { l.push(pt.get(at)); at = next.get(at).pop(); } if (l.length > 5) loops.push(l); }
  const area = (l) => { let s = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; s += p[0] * q[1] - q[0] * p[1]; }); return s / 2; };
  return { loops: loops.map((l) => ({ l, a: area(l) })), cells: count, g };
}

/* ------------------------------------------------------------------ a figure -> items */
/** lumps: tagged { tag: { key, name, melt?, fuse? } }. px: canvas px a unit. at: [x, y] of the origin on the canvas. mat(lump, tag) -> { material, color }.
 *  Returns items, bottom first (plain data for doc.newItem, no ids). */
export function toItems(lumps, { px, at, mat, tol = 0.7 }) {
  const cuts = [], parts = [], byKey = new Map();
  for (const l of lumps) {
    prepare(l); if (l.cut) { cuts.push(l); continue; }
    const t = l.tag; let p = t.key && byKey.get(t.key); if (!p) { p = { tag: t, lumps: [], n: parts.length }; parts.push(p); if (t.key) byKey.set(t.key, p); } p.lumps.push(l);
  }
  for (const p of parts) { p.melt = p.lumps.length > 1; const b = p.lumps.map((l) => l.box); p.box = [0, 1].map((i) => Math.min(...b.map((v) => v[i])) - (p.melt ? 1.5 : 0)).concat([2, 3].map((i) => Math.max(...b.map((v) => v[i])) + (p.melt ? 1.5 : 0))); p.zt = Math.max(...p.lumps.map((l) => l.zt)); p.zb = Math.min(...p.lumps.map((l) => l.zb)); p.zc = p.lumps[0].zc; p.r = Math.min(p.box[2] - p.box[0], p.box[3] - p.box[1]) / 2; }

  /* what lies on what: whoever is in front over most of the ground they share */
  const N = parts.length, over = parts.map(() => new Float64Array(N)), meet = (a, b) => Math.min(a.box[2], b.box[2]) > Math.max(a.box[0], b.box[0]) && Math.min(a.box[3], b.box[3]) > Math.max(a.box[1], b.box[1]);
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = parts[i], b = parts[j]; if (!meet(a, b)) continue;
    const x0 = Math.max(a.box[0], b.box[0]), x1 = Math.min(a.box[2], b.box[2]), y0 = Math.max(a.box[1], b.box[1]), y1 = Math.min(a.box[3], b.box[3]), n = 13; let f = 0, g = 0;
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const x = x0 + (x1 - x0) * (u + 0.5) / n, y = y0 + (y1 - y0) * (v + 0.5) / n, p = depth(a, x, y); if (p === OUT) continue; const q = depth(b, x, y); if (q === OUT) continue; if (p > q) f += Math.min(p - q, 3); else g += Math.min(q - p, 3); }
    if (f + g > 0) { over[i][j] = f / (f + g); over[j][i] = g / (f + g); } }
  const left = new Set(parts.map((_, i) => i)), order = [];
  while (left.size) { let best = -1, bs = 1e9; for (const i of left) { let s = 0; for (const j of left) if (j !== i) s += over[i][j] > 0.5 ? over[i][j] - 0.35 : 0; if (s < bs - 1e-9 || (Math.abs(s - bs) < 1e-9 && parts[i].zc < parts[best].zc - 1e-6)) { bs = s; best = i; } } left.delete(best); order.push(parts[best]); }

  /* How clayCraft piles clay: 'over' adds a piece's height to what is under it, so a buried edge shows through as a ridge. 'add' lets the taller surface win, but
     every piece is a pillow that starts from nothing at its own outline. So: what is a lump in the model merges; a big lump in front of another (hood on body, bum on
     back) also takes away what it buries, all but a margin tucked under its edge; what lies on one smooth lump rests on it, low. A coarse copy of the pile, on a grid,
     tells which is which. */
  const X0 = Math.min(...parts.map((p) => p.box[0])), Y0 = Math.min(...parts.map((p) => p.box[1])), X1 = Math.max(...parts.map((p) => p.box[2])), Y1 = Math.max(...parts.map((p) => p.box[3])), g = Math.max(X1 - X0, Y1 - Y0) / 190, gw = Math.ceil((X1 - X0) / g) + 4, gh = Math.ceil((Y1 - Y0) / g) + 4, gx = (i) => X0 + (i - 1.5) * g, gy = (j) => Y0 + (j - 1.5) * g;
  for (const p of parts) {
    const z = p.z = new Float32Array(gw * gh).fill(OUT); p.area = 0; const i0 = Math.max(0, Math.floor((p.box[0] - X0) / g)), i1 = Math.min(gw - 1, Math.ceil((p.box[2] - X0) / g) + 3), j0 = Math.max(0, Math.floor((p.box[1] - Y0) / g)), j1 = Math.min(gh - 1, Math.ceil((p.box[3] - Y0) / g) + 3);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((z[j * gw + i] = depth(p, gx(i), gy(j))) !== OUT) p.area++;
    p.d = edge(z.map((v) => (v === OUT ? 0 : 1)), gw, gh, g); p.M = p.d.reduce((a, v) => Math.max(a, v), g); p.flat = FLAT.test(p.tag.part || '') || PATCH.test(p.tag.name) || !!p.tag.h; p.big = !p.flat && !(p.lumps[0].t === 'tube' && !p.melt);
    const l = p.lumps[0]; p.rz = l.t === 'tube' && !p.melt ? Math.max(...l.beads.map((b) => b[3])) : Math.max(...p.lumps.map((q) => (q.t === 'tube' ? Math.max(...q.beads.map((b) => b[3])) : q.zt - q.zc)));
  }
  const limb = (p) => !p.big && !p.flat && (/^(arm|leg)$/.test(p.tag.part) || /^(arm|leg|upper arm|thigh)$/.test(p.tag.name));
  const at2 = (f, x, y) => { const u = Math.max(0, Math.min(gw - 1.001, (x - X0) / g + 1.5)), v = Math.max(0, Math.min(gh - 1.001, (y - Y0) / g + 1.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * gw + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + gw] * (1 - a) + f[k + gw + 1] * a) * b; };
  /** how far up its own pillow a piece is, 0..1, everywhere (after what has been cut off it) */
  const pillow = (p) => { const o = new Float32Array(gw * gh); if (p.lumps[0].t === 'tube' && !p.melt && !p.gone) { const R = p.rz; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { if (p.z[j * gw + i] === OUT) continue; const x = gx(i), y = gy(j); let q = 0; for (const [a, c, , r] of p.lumps[0].beads) q = Math.max(q, r * r - (x - a) ** 2 - (y - c) ** 2); o[j * gw + i] = Math.sqrt(q) / R; } return o; }
    let d = p.d, M = p.M; if (p.gone) { d = edge(p.z.map((v, k) => (v === OUT || p.gone[k] > 0 ? 0 : 1)), gw, gh, g); M = d.reduce((a, v) => Math.max(a, v), g); } for (let k = 0; k < o.length; k++) { const t = Math.min(1, d[k] / M); o[k] = Math.sqrt(t * (2 - t)); } return o; };
  // what is only surface goes on right after the lump that carries it: the nearest one behind most of it
  for (const f of order.filter((p) => p.flat)) {
    let best = null, bs = 0; for (const o of order) { if (o.flat || !meet(o, f)) continue; let c = 0; for (let k = 0; k < f.z.length; k++) if (f.z[k] > o.z[k] && o.z[k] !== OUT && !order.some((q) => !q.flat && q !== o && q.z[k] > o.z[k] && q.z[k] < f.z[k])) c++; if (c > bs) { bs = c; best = o; } }
    f.host = bs > 0.3 * f.area ? best : null;
  }
  { const flats = order.filter((p) => p.flat && p.host), rest = order.filter((p) => !(p.flat && p.host)); order.length = 0; 
    for (const f of flats) { f.after = f.host; rest.forEach((o) => { if (rest.indexOf(o) <= rest.indexOf(f.after) || !meet(o, f) || !((o.big && o.area > 0.2 * f.area && o.area > 0.05 * gw * gh) || / rim$/.test(o.tag.name))) return; let c = 0; for (let k = 0; k < f.z.length; k++) if (o.z[k] !== OUT && f.z[k] > o.z[k]) c++; if (c > 0.06 * f.area) f.after = o; });
      for (const o of flats) { if (o === f) break; if (!meet(o, f) || rest.indexOf(o.after) <= rest.indexOf(f.after)) continue; for (let k = 0; k < f.z.length; k++) if (o.z[k] !== OUT && f.z[k] > o.z[k]) { f.after = o.after; break; } } }     // and after whatever else is behind it
    for (const p of rest) { order.push(p); order.push(...flats.filter((f) => f.after === p)); } }
  /* who bites what off whom: of two big lumps that cross, each loses the ground where the other is in front, all but a margin tucked under the seam */
  const whole = Math.max(...parts.map((q) => q.area)), bite = (o, p) => {          // p takes from o
    const m = new Float32Array(gw * gh); let c = 0; for (let k = 0; k < m.length; k++) { m[k] = o.z[k] === OUT || p.z[k] > o.z[k] ? 1 : 0; if (m[k] && o.z[k] !== OUT) c++; } if (c < 0.01 * o.area) return;
    const d = edge(m, gw, gh, g), t = Math.max(1.8, Math.min(o.M, p.M) * 0.1); (o.cutBy ||= []).push(p); o.bit ||= new Float32Array(m.length).fill(-9); for (let k = 0; k < m.length; k++) o.bit[k] = Math.max(o.bit[k], Math.min(d[k] - t, p.d[k] - 0.8));
  };
  // a lump that sits in the side of a bigger one (a bum in a back): only what comes out of it is there, and it rests on the bigger one
  for (const p of [...order]) for (const o of [...order]) { if (p === o || p.rest || !p.big || !o.big || !meet(o, p) || p.area > 0.6 * o.area || !(p.tag.part === 'bum' || /^muzzle$/.test(p.tag.name))) continue; let both = 0, front = 0; for (let k = 0; k < p.z.length; k++) if (p.z[k] !== OUT && o.z[k] !== OUT) { both++; if (p.z[k] > o.z[k]) front++; }
    if (both > 0.85 * p.area && front > 0.1 * p.area) { p.rest = o; order.splice(order.indexOf(p), 1); order.splice(order.indexOf(o) + 1, 0, p); } }
  order.forEach((p, i) => { if (p.big) for (const o of order.slice(0, i)) { if (!o.big || !meet(o, p) || p.rest === o || o.rest === p) continue; let both = 0; for (let k = 0; k < p.z.length; k++) if (p.z[k] !== OUT && o.z[k] !== OUT) both++; if (both > 0.04 * Math.min(o.area, p.area) && both < 0.93 * p.area && Math.min(p.area, o.area) > 0.13 * whole) { bite(o, p); bite(p, o); } } });
  for (const p of order) if (p.cutBy) {      // what is left of it: thin horns beside the bite go too
    const n = gw * gh, d = edge(p.z.map((v, k) => (v === OUT || p.bit[k] > 0 ? 0 : 1)), gw, gh, g), R = 0.3 * d.reduce((a, v) => Math.max(a, v), g), far = edge(d.map((v) => (v > R ? 0 : 1)), gw, gh, g), near = edge(p.z.map((v, k) => (p.cutBy.some((q) => q.z[k] !== OUT) ? 0 : 1)), gw, gh, g);
    p.gone = new Float32Array(n); const horn = new Uint8Array(n), seen = new Uint8Array(n); for (let k = 0; k < n; k++) horn[k] = d[k] > 0 && near[k] < 1.6 * R && far[k] > R + 1.2 * g ? 1 : 0;
    for (let k = 0; k < n; k++) { if (!horn[k] || seen[k]) continue; const run = [k]; seen[k] = 1; let bare = 0; for (let i = 0; i < run.length; i++) { const c = run[i]; if (!order.some((q) => !q.flat && q !== p && q.z[c] > p.z[c])) bare++; for (const e of [c - 1, c + 1, c - gw, c + gw]) if (horn[e] && !seen[e]) { seen[e] = 1; run.push(e); } } if (bare > 0.02 * p.area) for (const c of run) horn[c] = 0; }
    for (let k = 0; k < n; k++) p.gone[k] = Math.max(p.bit[k], horn[k] ? far[k] - R - 1.2 * g : -9);
  }
  // the sponge's near foot and leg go under the block like the far ones: on top of so high a block the foot would hang from its edge
  { const b = order.find((p) => p.tag.name === 'body'), under = b ? order.filter((p) => p.tag.part === 'scourer' && /^(foot|leg)$/.test(p.tag.name) && order.indexOf(p) > order.indexOf(b)) : []; for (const p of under) { p.under = true; order.splice(order.indexOf(p), 1); } if (b) order.splice(order.indexOf(b), 0, ...under); }
  // a limb that goes in behind a belly: what the belly hides of it is not there (so it is drawn as a shape, not as a line)
  for (const p of [...order]) if (limb(p)) { const f = order.filter((q) => q.flat && q.area > 0.12 * whole && THIN.test(q.tag.name) && meet(p, q)); let moved = false;
    for (const o of [...order]) if (o.big && o.area > 0.5 * whole && o.tag.name === 'body' && (p.tag.name === 'wing' || o.lumps[0].col !== p.lumps[0].col) && meet(o, p) && order.indexOf(o) > order.indexOf(p)) { let c = 0; for (let k = 0; k < p.z.length; k++) if (o.z[k] !== OUT && p.z[k] > o.z[k]) c++; if (c > (/^(leg|thigh)$/.test(p.tag.name) ? 0.1 : p.tag.name === 'wing' ? 0.3 : 0.6) * p.area) { f.push(o); moved = true; let at = order.indexOf(o) + 1; while (at < order.length && order[at].flat) at++; order.splice(at, 0, p); order.splice(order.indexOf(p), 1); } }          // a knee that comes out in front of the body
    const m = new Float32Array(gw * gh); let c = 0; for (let k = 0; k < m.length; k++) if (f.some((q) => q.z[k] > p.z[k])) { m[k] = 1; if (p.z[k] !== OUT) c++; } if (c > 0.05 * p.area && (moved || c < 0.7 * p.area)) { const d = edge(m, gw, gh, g); p.gone = d.map((v) => (v > 0 ? v - 0.4 : -1)); } }
  for (const p of order) if (/^(tail|crest|brow) feather$|^little prong$/.test(p.tag.name) && !p.gone && !p.melt && !p.big && !p.flat) p.gone = new Float32Array(gw * gh).fill(-1);          // thin tubes that are merged get specks along the seam in clayCraft; shapes do not
  for (const p of order) if (limb(p) && !p.gone && !p.melt && p.lumps[0].t === 'tube' && p.area > 0.08 * whole) { const r = p.lumps[0].beads.map((b) => b[3]); if (Math.max(...r) > 1.45 * Math.min(...r)) p.gone = new Float32Array(gw * gh).fill(-1); }          // a thick limb that tapers a lot folds as a tube: drawn as a shape
  const items = [], S = (v) => +(v * px).toFixed(2), cx = (x) => at[0] + x * px, cy = (y) => at[1] - y * px, H = new Float32Array(gw * gh), own = new Int16Array(gw * gh).fill(-1);
  const below = (list, x, y) => { let z = OUT; for (const o of list) z = Math.max(z, depth(o, x, y)); return z; };
  order.forEach((p, i) => {
    const low = order.slice(0, i).filter((o) => meet(o, p)), high = order.slice(i + 1).filter((o) => meet(o, p)), l = p.lumps[0], { material, color } = mat(l, p.tag), w = p.box, tube = !p.melt && !p.gone && l.t === 'tube';
    // is any of it to be seen at all, and how much of it is in front of what is below
    let seen = 0, up = 0, on = 0, rise = 0; const n = gw * gh, bz = new Float32Array(n).fill(OUT), hz = new Float32Array(n).fill(OUT); for (const o of low) for (let k = 0; k < n; k++) if (o.z[k] > bz[k]) bz[k] = o.z[k]; for (const o of high) for (let k = 0; k < n; k++) if (o.z[k] > hz[k]) hz[k] = o.z[k];
    for (let k = 0; k < n; k++) { const z = p.z[k]; if (z === OUT) continue; if (own[k] >= 0) { on++; if (z > bz[k]) { up++; rise = Math.max(rise, z - bz[k]); } } if (z > bz[k] && z > hz[k]) seen++; }
    if (p.area > 6 && seen / p.area < 0.012) return;
    const held = p.area ? on / p.area : 1, front = on ? up / on : 0, root = new Map(); for (let k = 0; k < n; k++) if (p.z[k] > bz[k] && own[k] >= 0) root.set(own[k], (root.get(own[k]) || 0) + 1);
    const most = Math.max(0, ...root.values()) / Math.max(1, up), U = pillow(p), self = Math.max(1.5 / px, Math.min(p.rz, p.M * 1.15) * PLUMP), bites = order.some((o) => o.cutBy && o.cutBy.includes(p)), tops = high.filter((o) => !o.flat && o.area < 0.13 * whole);
    let op = p.flat ? 'over' : 'add', h = self;
    if (p.flat) h = Math.min(self, Math.max(rise, 0.12 * p.rz)) * (THIN.test(p.tag.name) ? 0.16 : 1);
    else if (on && (front > 0.35 || (limb(p) && up > 0.08 * p.area))) {
      const lost = (h) => { let a = 0, b = 0; for (let k = 0; k < n; k++) if (p.z[k] > bz[k] && own[k] >= 0) { a++; if (U[k] * h < H[k]) b++; } return a ? b / a : 0; };
      if (p.rest || (held > 0.93 && most > 0.9)) { op = 'over'; h = Math.min(self, Math.max(rise * 0.8, 0.5 * p.rz)); }
      else { for (h = self; h < self * (bites || (p.big && p.area > 0.3 * whole) ? 1.4 : 1.8) && lost(h) > (bites ? 0.02 : 0.12); h += self * 0.1); if (!bites && !(p.big && p.area > 0.3 * whole) && lost(h) > 0.2) { op = 'over'; h = self; } }
    }
    if (p.tag.h) h = Math.min(h, p.tag.h / px);
    if (op === 'add' && on) { let won = 0; for (let k = 0; k < n; k++) if (p.z[k] !== OUT && (own[k] < 0 || U[k] * h > H[k])) won++; if (won / p.area < 0.03) return; }
    for (let k = 0; k < n; k++) { if (p.z[k] === OUT || (p.gone && p.gone[k] > 0)) continue; if (op === 'over') { if ((!p.flat && front >= 0.7) || p.z[k] > bz[k]) H[k] += U[k] * h; if (own[k] < 0 || !p.flat) own[k] = i; } else if (U[k] * h > H[k] || own[k] < 0) { H[k] = Math.max(H[k], U[k] * h); own[k] = i; } }
    if (process.env.WHY) console.log(p.tag.name.padEnd(14), (p.tag.part || '-').padEnd(6), p.big ? 'BIG' : p.flat ? 'flat' : 'tube', (p.area / whole).toFixed(2), op, 'h', h.toFixed(1), 'held', held.toFixed(2), 'front', front.toFixed(2), 'most', most.toFixed(2), p.host ? 'on ' + p.host.tag.name : '', p.rest ? 'rests on ' + p.rest.tag.name : '', p.cutBy ? 'cut by ' + p.cutBy.map((q) => q.tag.name) : '');
    // clay melts only into clay of its own colour: against another colour the edge stays crisp
    let mix = 0; for (let k = 0; k < n; k++) if (p.z[k] !== OUT) { let who = null, z = OUT; for (const o of low) if (o.z[k] > z) { z = o.z[k]; who = o; } if (who && who.lumps[0].col !== l.col) mix++; }
    const crisp = on && mix / on > 0.35, fuse = (op === 'over' ? (crisp ? 0.15 : p.tag.fuse ?? Math.min(4, l.k * 0.8)) : crisp ? 0.3 : Math.max(p.tag.fuse || 0, l.k, 2.4)) * px;
    // what lies across a seam (a hand on hood and body, a blush half over the back) lies on a levelled bed, so that the seam does not print through
    const bridge = op === 'over' && !(p.flat && !/blush|belly|front|patch/.test(p.tag.name)) && (!p.flat ? !p.rest && !(held > 0.93 && most > 0.97) : most < 0.97);
    const base = { name: p.tag.name, side: p.tag.side, cx: (w[0] + w[2]) / 2, material, color, op, surface: { height: +Math.max(1.5, h * px).toFixed(1), bevel: null, round: 1, fuse: +Math.min(op === 'over' ? 18 : 9, fuse).toFixed(1), soft: tube || p.flat || !(p.melt || p.gone || l.t !== 'ball') ? 0 : 5, follow: bridge ? 0 : 1 } };
    if (tube) {
      let a = 0, b = l.pts.length;
      if (!l.ring) { const vis = l.beads.map(([x, y, z, r]) => z + r > below(low, x, y) - 0.02), top = l.beads.map(([x, y, z, r]) => z + r > below(tops, x, y)), f = vis.indexOf(true), g = vis.lastIndexOf(true); if (f < 0) return; const back = Math.round(10 * Math.min(1, l.beads[0][3] / 12)), n = l.beads.length - 1; let i0 = Math.max(0, f - back), i1 = Math.min(n, g + back); const t0 = top.indexOf(true), t1 = top.lastIndexOf(true); if (t0 >= 0 && held > 0.4) { const walk = (i, s, B = l.beads, q = B[i]) => { while (B[i + s] && Math.hypot(B[i][0] - q[0], B[i][1] - q[1]) < 0.5 * q[3]) i += s; return i; }; if (t0 > 0) i0 = Math.max(i0, walk(t0, 1)); if (t1 < n) i1 = Math.min(i1, walk(t1, -1)); } if (i1 <= i0) return; a = l.beads[i0][4]; b = l.beads[i1][4]; }
      let pts = l.pts, ring = !!l.ring;
      if (ring && !p.tag.whole) {          // a ring round a neck: only the part of it in front of what it goes round
        const B = l.beads.slice(0, -1), m = B.length, vis = B.map(([x, y, z, r]) => z + r * 0.6 > below(low, x, y)), hid = vis.indexOf(false);
        if (vis.filter(Boolean).length < m * 0.93) { let run = 0, best = 0, end = 0; for (let i = 1; i <= m; i++) if (vis[(hid + i) % m]) { if (++run > best) { best = run; end = hid + i; } } else run = 0; if (best < 4) return; const n = l.pts.length; pts = [...l.pts, ...l.pts, ...l.pts]; a = B[(((end - best + 1) % m) + m) % m][4]; b = a + (best - 1) / (m / n); ring = false; }
      }
      const R = Math.max(...l.beads.map((q) => q[3])), nodes = [], put = (q, r, ix, iy, ox, oy) => nodes.push(newNode(S(q[0]), S(-q[1]), { ix: S(ix), iy: S(-iy), ox: S(ox), oy: S(-oy), w: +(r / R).toFixed(3) }));
      const lo = Math.floor(a + 1e-9), hi = Math.ceil(b - 1e-9);
      for (let s = lo; s < hi; s++) { const g = pts[s], t0 = Math.max(0, a - s), t1 = Math.min(1, b - s), A = bez(g, t0), C = bez(g, t1), B = [0, 1].map((k) => (1 - t0) * (1 - t1) * g.a[k] + (t0 + t1 - 2 * t0 * t1) * g.b[k] + t0 * t1 * g.c[k]), h = [0, 1].map((k) => (B[k] - A[k]) * 2 / 3), j = [0, 1].map((k) => (B[k] - C[k]) * 2 / 3), ra = g.r0 + (g.r1 - g.r0) * t0, rc = g.r0 + (g.r1 - g.r0) * t1;
        if (s === lo) put(A, ra, 0, 0, ...h); else { nodes[nodes.length - 1].ox = S(h[0]); nodes[nodes.length - 1].oy = S(-h[1]); } if (ring && s === hi - 1) { nodes[0].ix = S(j[0]); nodes[0].iy = S(-j[1]); } else put(C, rc, ...j, 0, 0); }
      const m = pathBounds({ closed: ring, nodes }), mx = +((m.x0 + m.x1) / 2).toFixed(2), my = +((m.y0 + m.y1) / 2).toFixed(2); for (const q of nodes) { q.x = +(q.x - mx).toFixed(2); q.y = +(q.y - my).toFixed(2); }
      items.push({ ...base, type: 'tube', x: +(at[0] + mx).toFixed(2), y: +(at[1] + my).toFixed(2), width: +(2 * R * px).toFixed(2), caps: 'round', paths: [{ closed: ring, nodes }] }); return;
    }
    const frame = p.tag.within && order.filter((o) => p.tag.within.test(o.tag.name)), clip = frame && frame.length ? (x, y) => frame.some((o) => depth(o, x, y) !== OUT) : null;
    const gone = p.gone, bitten = gone ? (x, y) => at2(gone, x, y) > 0 : null, part = p.flat || p.rest || (op === 'over' && front < 0.7);
    if (!clip && !bitten && !p.melt && l.t === 'ball' && (!part || front > 0.9)) { const [a, b, r] = l.ell; items.push({ ...base, type: 'outline', x: +cx(l.c[0]).toFixed(2), y: +cy(l.c[1]).toFixed(2), rot: +(-r * 180 / Math.PI).toFixed(1), paths: [ellipsePath(S(a), S(b))] }); return; }
    items.push(...outline(base, (x, y) => { const z = depth(p, x, y); return z !== OUT && (!part || z > below(low, x, y)) && (!clip || clip(x, y)) && (!bitten || !bitten(x, y)); }, w, p.melt ? 96 : 60));
  });
  function outline(base, inside, w, n) {
    const { loops } = trace(inside, w, n), big = Math.max(0, ...loops.map((o) => Math.abs(o.a))); if (!big) return [];
    const keep = loops.filter((o) => Math.abs(o.a) > big * (base.keep || 0.12) && Math.abs(o.a) * px * px > 14); if (!keep.length) return [];
    const ox = (w[0] + w[2]) / 2, oy = (w[1] + w[3]) / 2, size = Math.max(w[2] - w[0], w[3] - w[1]) * px;
    return [{ ...base, type: 'outline', x: +cx(ox).toFixed(2), y: +cy(oy).toFixed(2), paths: keep.map((o) => ({ closed: true, nodes: fitCurve(o.l.map(([x, y]) => [S(x - ox), S(oy - y)]), { closed: true, tolerance: Math.min(tol, Math.max(0.25, size * 0.012)) }).map((q) => ({ ...newNode(0, 0), ...Object.fromEntries(Object.entries(q).map(([k, v]) => [k, +(+v).toFixed(2)])) })) })) }];
  }

  /* what is pressed in: a coloured patch where the cut comes to the surface, and a groove of the same shape on it */
  for (const l of cuts) {
    if (l.tag.skip) continue; const m = 0.35 * l.k, near = order.filter((o) => !o.under && meet(o, l)), top = (x, y) => { let z = OUT, who = null; for (const o of near) { const d = depth(o, x, y); if (d > z) { z = d; who = o; } } return [z, who]; }, w = [l.box[0] - m, l.box[1] - m, l.box[2] + m, l.box[3] + m];
    const { material, color } = mat(l, l.tag), base = { name: l.tag.name, cx: (w[0] + w[2]) / 2, material, color, op: 'over', surface: { height: 1, bevel: 0, round: 1, fuse: 0, soft: 0 } };
    const in_ = (x, y) => { const [z, who] = top(x, y); return z !== OUT && (!l.tag.on || l.tag.on.test(who.tag.name)) && sdf(l, [x, y, z]) < m; }, a = outline(base, in_, w, 70);
    for (const it of a) { const g = JSON.parse(JSON.stringify(it)), d = Math.min(l.r[0], l.r[1]) * px; items.push(it, { ...g, name: it.name + ' groove', op: 'subtract', surface: { height: +Math.max(3, Math.min(d * 2.2, 14)).toFixed(1), bevel: null, round: 1, fuse: 2, soft: 0 } }); }
  }

  /* left and right, as we see them */
  const groups = new Map(); for (const it of items) if (it.side) { const g = groups.get(it.side.kind) || new Map(); groups.set(it.side.kind, g); if (!g.has(it.side.n)) g.set(it.side.n, []); g.get(it.side.n).push(it); }
  for (const g of groups.values()) { const m = [...g.entries()].map(([n, l]) => [l.reduce((s, it) => s + it.cx, 0) / l.length, l]).sort((a, b) => a[0] - b[0]); m.forEach(([x, l], i) => { const word = m.length === 1 ? (x < -0.5 ? 'left ' : x > 0.5 ? 'right ' : '') : i === 0 ? 'left ' : i === m.length - 1 ? 'right ' : ''; for (const it of l) it.name = word + it.name; }); }
  for (const it of items) { delete it.side; delete it.cx; } return items;
}
/** The space a figure takes: [x0, y0, x1, y1], y up. */
export function boundsOf(lumps) { const b = [1e9, 1e9, -1e9, -1e9]; for (const l of lumps) { if (l.cut) continue; prepare(l); b[0] = Math.min(b[0], l.box[0]); b[1] = Math.min(b[1], l.box[1]); b[2] = Math.max(b[2], l.box[2]); b[3] = Math.max(b[3], l.box[3]); } return b; }
