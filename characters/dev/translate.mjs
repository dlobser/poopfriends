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

  /* draw them */
  const items = [], S = (v) => +(v * px).toFixed(2), cx = (x) => at[0] + x * px, cy = (y) => at[1] - y * px;
  const below = (list, x, y) => { let z = OUT; for (const o of list) z = Math.max(z, depth(o, x, y)); return z; };
  order.forEach((p, i) => {
    const low = order.slice(0, i).filter((o) => meet(o, p)), high = order.slice(i + 1).filter((o) => meet(o, p)), l = p.lumps[0], { material, color } = mat(l, p.tag), eps = p.melt || l.t !== 'tube' ? 0 : l.pts[0].r0 * 0.25;
    // is any of it to be seen at all, how much sinks into what is below, and how far does it stand out
    let own = 0, up = 0, seen = 0, rise = 0; const w = p.box, n = 22;
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const x = w[0] + (w[2] - w[0]) * (u + 0.5) / n, y = w[1] + (w[3] - w[1]) * (v + 0.5) / n, z = depth(p, x, y); if (z === OUT) continue; own++; const b = below(low, x, y); if (z > b) { up++; rise = Math.max(rise, z - Math.max(b, p.zc)); if (z > below(high, x, y)) seen++; } }
    if (!seen || seen / own < 0.012) return;
    // clay melts only into clay of its own colour: over another colour the edge stays crisp
    let mix = 0, all = 0; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const x = w[0] + (w[2] - w[0]) * (u + 0.5) / n, y = w[1] + (w[3] - w[1]) * (v + 0.5) / n; if (depth(p, x, y) === OUT) continue; let z = OUT, who = null; for (const o of low) { const d = depth(o, x, y); if (d > z) { z = d; who = o; } } if (who) { all++; if (who.lumps[0].col !== l.col) mix++; } } const crisp = all && mix / all > 0.35;
    if (p.tag.h) rise = Math.min(rise, p.tag.h);
    const height = Math.max(1.5, Math.min(rise, p.r * 1.15) * px), fuse = (crisp ? 0.15 : p.tag.fuse ?? Math.min(5, p.melt ? 1 : l.k * 0.8)) * px, base = { name: p.tag.name, side: p.tag.side, cx: (w[0] + w[2]) / 2, material, color, op: 'over', surface: { height: +height.toFixed(1), bevel: null, round: 1, fuse: +Math.min(18, fuse).toFixed(1), soft: 0 } };
    if (!p.melt && l.t === 'tube') {
      let a = 0, b = l.pts.length;
      if (!l.ring) { const vis = l.beads.map(([x, y, z, r]) => z + r > below(low, x, y) - 0.02), f = vis.indexOf(true), g = vis.lastIndexOf(true); if (f < 0) return; const back = Math.round(10 * Math.min(1, l.beads[0][3] / 12)); a = l.beads[Math.max(0, f - back)][4]; b = l.beads[Math.min(l.beads.length - 1, g + back)][4]; }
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
      items.push({ ...base, type: 'tube', x: +(at[0] + mx).toFixed(2), y: +(at[1] + my).toFixed(2), width: +(2 * R * px).toFixed(2), caps: 'round', paths: [{ closed: ring, nodes }], surface: { ...base.surface, height: +Math.max(1.5, Math.min(Math.max(rise, R * 0.8), R * 1.7) * px).toFixed(1) } }); return;
    }
    const frame = p.tag.within && order.filter((o) => p.tag.within.test(o.tag.name)), clip = frame && frame.length ? (x, y) => frame.some((o) => depth(o, x, y) !== OUT) : null;
    const whole = !clip && !p.melt && l.t === 'ball' && up / own > 0.9;
    if (whole) { const [a, b, r] = l.ell; items.push({ ...base, type: 'outline', x: +cx(l.c[0]).toFixed(2), y: +cy(l.c[1]).toFixed(2), rot: +(-r * 180 / Math.PI).toFixed(1), paths: [ellipsePath(S(a), S(b))] }); return; }
    items.push(...outline(base, (x, y) => { const z = depth(p, x, y); return z !== OUT && z > below(low, x, y) - eps && (!clip || clip(x, y)); }, w, p.melt ? 96 : 60));
  });
  function outline(base, inside, w, n) {
    const { loops } = trace(inside, w, n), big = Math.max(0, ...loops.map((o) => Math.abs(o.a))); if (!big) return [];
    const keep = loops.filter((o) => Math.abs(o.a) > big * (base.keep || 0.12) && Math.abs(o.a) * px * px > 14); if (!keep.length) return [];
    const ox = (w[0] + w[2]) / 2, oy = (w[1] + w[3]) / 2, size = Math.max(w[2] - w[0], w[3] - w[1]) * px;
    return [{ ...base, type: 'outline', x: +cx(ox).toFixed(2), y: +cy(oy).toFixed(2), paths: keep.map((o) => ({ closed: true, nodes: fitCurve(o.l.map(([x, y]) => [S(x - ox), S(oy - y)]), { closed: true, tolerance: Math.min(tol, Math.max(0.25, size * 0.012)) }).map((q) => ({ ...newNode(0, 0), ...Object.fromEntries(Object.entries(q).map(([k, v]) => [k, +(+v).toFixed(2)])) })) })) }];
  }

  /* what is pressed in: a coloured patch where the cut comes to the surface, and a groove of the same shape on it */
  for (const l of cuts) {
    if (l.tag.skip) continue; const m = 0.35 * l.k, near = order.filter((o) => meet(o, l)), top = (x, y) => { let z = OUT, who = null; for (const o of near) { const d = depth(o, x, y); if (d > z) { z = d; who = o; } } return [z, who]; }, w = [l.box[0] - m, l.box[1] - m, l.box[2] + m, l.box[3] + m];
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
