// Wavy edges: what a shape or a line covers, with its edge moved in and out along its length (item.edge, see core/doc.js).
// The path stays as it was drawn; only the polygons change. Pure, no DOM.
import { rawSamples } from './bezier.js';
import { unionLoops, loopArea } from './union.js';

const TAU = Math.PI * 2;
const hash = (i, seed) => { let h = (i | 0) * 374761393 + (seed | 0) * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** Smooth noise of one number, -1..1, about one bump per unit. period > 0 makes it repeat after that many units. */
function noise1(x, seed, period = 0) {
  const one = t => { const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10), w = j => period ? ((j % period) + period) % period : j;
    const g0 = hash(w(i), seed) * 2 - 1, g1 = hash(w(i + 1), seed) * 2 - 1; return (g0 * f * (1 - u) + g1 * (f - 1) * u) * 2; };
  return Math.max(-1, Math.min(1, one(x) * 1.2 + one(x * 2 + 17.3) * 0.4 * (period ? 0 : 1)));
}
/** A loop with no edge longer than h: [x, y, ...] as an array. */
function refine(l, h) {
  const out = [], n = l.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = l[i * 2], ay = l[i * 2 + 1], j = (i + 1) % n, bx = l[j * 2], by = l[j * 2 + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / h));
    for (let q = 0; q < k; q++) out.push(ax + (bx - ax) * q / k, ay + (by - ay) * q / k);
  }
  return out;
}
const stepOf = (e, tol) => Math.max(Math.min(tol, 0.75), Math.min(6, 100 / e.freq / 14, Math.max(0.5, e.amp)));

/** A closed shape: every loop moves along its own normal, by a wave that fits a whole number of times round the loop. */
function wavyShape(polys, e, tol) {
  const wl = 100 / e.freq, h = stepOf(e, tol);
  return polys.map((l, li) => {
    const p = refine(l, h), n = p.length / 2; if (n < 3) return l;
    const s = new Float64Array(n + 1); for (let i = 0; i < n; i++) { const j = (i + 1) % n; s[i + 1] = s[i] + Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); }
    const L = s[n], waves = Math.max(1, Math.round(L / wl)), out = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n, tx = p[b * 2] - p[a * 2], ty = p[b * 2 + 1] - p[a * 2 + 1], tl = Math.hypot(tx, ty) || 1, u = s[i] / L * waves;
      const d = e.amp * (e.kind === 'sine' ? Math.sin(u * TAU) : noise1(u, e.seed * 31 + li, waves));
      out[i * 2] = p[i * 2] + ty / tl * d; out[i * 2 + 1] = p[i * 2 + 1] - tx / tl * d;
    }
    return out;
  });
}

/** A line: every point of its edge moves straight away from (or toward) the centre line, by a wave that runs along the centre line.
 *  So both sides know where along the line they are, and can move together (the line snakes) or apart (it swells and thins).
 *  item.follow (the stroke of a shape): the line keeps its width and snakes exactly as the shape's own edge does (wavyShape),
 *  so the stroke stays on the wavy outline. */
function wavyTube(polys, item, e, tol) {
  const wl = 100 / e.freq, h = stepOf(e, tol), R = Math.abs(item.width) / 2 * Math.max(1, ...item.paths.flatMap(p => p.nodes.map(n => n.w == null ? 1 : n.w)));
  // the centre lines as points a few px apart, each with how far along it is and which way the line runs there
  const C = [], cell = Math.max(4, R * 1.05 + 1), grid = new Map(), ck = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell); let base = 0, pi = -1;
  for (const path of item.paths) {
    pi++;
    const raw = rawSamples(path, Math.min(0.5, tol), 0.2), pts = path.closed && raw.length > 1 ? [...raw, raw[0]] : raw; if (pts.length < 2) continue;
    const first = C.length, gap = Math.min(h, cell / 2); let len = 0, periodic = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y); if (!(d > 0)) continue; const k = Math.ceil(d / gap), tx = (b.x - a.x) / d, ty = (b.y - a.y) / d;
      for (let q = 0; q < k; q++) C.push({ x: a.x + (b.x - a.x) * q / k, y: a.y + (b.y - a.y) * q / k, s: len + d * q / k, tx, ty, end: 0 });
      len += d; if (i + 2 === pts.length) C.push({ x: b.x, y: b.y, s: len, tx, ty, end: 0 });
    }
    if (C.length === first) continue;
    // a closed line: the wave fits a whole number of times round it. An open one: its two ends are where the caps turn round.
    if (path.closed) periodic = Math.max(1, Math.round(len / wl)); else { C[first].end = -1; C[C.length - 1].end = 1; }
    for (let i = first; i < C.length; i++) { const c = C[i]; c.u = periodic ? c.s / len * periodic : (base + c.s) / wl; c.k = periodic ? periodic / len : 1 / wl; c.per = periodic; c.pi = pi; const key = ck(c.x, c.y); let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(c); }
    base += len + wl * 3.7;
  }
  if (!C.length) return polys;
  const near = (x, y) => { let best = null, bd = Infinity; const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    for (let r = 1; r <= 3 && !best; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const g = grid.get((gx + i) + ',' + (gy + j)); if (g) for (const c of g) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; best = c; } } }
    return best; };
  const f = (c, side) => e.kind === 'sine' ? Math.sin(c.u * TAU) : noise1(c.u, e.seed * 31 + side, c.per);
  // A line that snakes keeps its width: its centre moves sideways by W, and what lies across it turns with the slope of W.
  const snake = !!item.follow || (e.kind === 'sine' && !e.mirror), EPS = 0.01;
  const W = (c, du) => item.follow ? -(e.kind === 'sine' ? Math.sin((c.u + du) * TAU) : noise1(c.u + du, e.seed * 31 + c.pi, c.per)) : Math.sin((c.u + du) * TAU);
  const move = turn => polys.map(l => {
    const p = refine(l, turn ? h * 0.5 : h), n = p.length / 2, out = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = p[i * 2], y = p[i * 2 + 1], c = near(x, y); if (!c) { out[i * 2] = x; out[i * 2 + 1] = y; continue; }
      const dx = x - c.x, dy = y - c.y, dist = Math.hypot(dx, dy); if (dist < 1e-6) { out[i * 2] = x; out[i * 2 + 1] = y; continue; }
      const ux = dx / dist, uy = dy / dist, k = c.tx * uy - c.ty * ux;   // +1 on one side of the line, -1 on the other, passing through 0 round a cap
      if (turn) {
        const nx = -c.ty, ny = c.tx, a = ux * c.tx + uy * c.ty, w = e.amp * W(c, 0), ws = e.amp * (W(c, EPS) - W(c, -EPS)) / (2 * EPS) * c.k, q = 1 / Math.sqrt(1 + ws * ws);
        out[i * 2] = c.x + nx * w + dist * q * (a * (c.tx + nx * ws) + k * (nx - c.tx * ws)); out[i * 2 + 1] = c.y + ny * w + dist * q * (a * (c.ty + ny * ws) + k * (ny - c.ty * ws)); continue;
      }
      let d = snake ? k * W(c, 0) : e.kind === 'sine' || e.mirror ? f(c, 0) : k > 0 ? k * f(c, 1) : -k * f(c, 2);
      d = Math.max(e.amp * d, -0.85 * dist);   // never through the centre line
      out[i * 2] = x + ux * d; out[i * 2 + 1] = y + uy * d;
    }
    return out;
  });
  if (!snake) return move(false);
  // Where the wave is tight for the line's width, the turned edge folds over itself: keep the clean edge of what it covers.
  // If that cannot be sorted out, the line only shifts sideways (its width then varies a little, but nothing folds).
  const u = unionLoops(move(true).map(l => Array.from(l)));
  return u ? u.loops.filter(l => Math.abs(loopArea(l)) > 0.5).map(l => Float32Array.from(l)) : move(false);   // a fold can leave a speck with no area
}

export const hasEdge = item => !!item.edge && item.edge.kind !== 'none' && item.edge.amp > 0 && !!item.paths;
/** A short text that changes when the edge would come out differently. */
export const edgeKey = item => hasEdge(item) ? [item.edge.kind, item.edge.freq, item.edge.amp, item.edge.mirror ? 1 : 0, item.edge.seed].join() : '';
/** The polygons of an item (as itemPolygons made them from its clean paths) with the item's edge applied. */
export function wavy(polys, item, tol) {
  if (!hasEdge(item) || !polys.length) return polys;
  return (item.type === 'tube' ? wavyTube(polys, item, item.edge, tol) : wavyShape(polys, item.edge, tol)).filter(p => p.length >= 6);
}
