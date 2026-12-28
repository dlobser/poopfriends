// Geometry shared by the level builder, the static checks and the outline viewer. No DOM, no physics.
import { SHAPES, STATICS, TOILETS, CRITTERS, GADGETS, THINGS } from '../core/catalog.js';

/** y of the main ground line at x (levels list it from x = 0 to x = W). */
export function lineY(line, x) {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i];
    if (x <= x1) return x1 === x0 ? Math.min(y0, y1) : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return line[line.length - 1][1];
}
export function inPoly(p, x, y) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Is there dirt at this point? */
export function solid(L, x, y) {
  let s = y > lineY(L.ground, x);
  if (!s) for (const p of L.lumps || []) if (inPoly(p, x, y)) { s = true; break; }
  if (s) for (const p of L.holes || []) if (inPoly(p, x, y)) return false;
  return s;
}
/** The first upward-facing dirt surface at x, going down from `from`. */
export function floorY(L, x, from = -1e9) {
  const ys = [lineY(L.ground, x)];
  for (const p of [...(L.lumps || []), ...(L.holes || [])]) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((xi > x) !== (xj > x)) ys.push(yi + (yj - yi) * (x - xi) / (xj - xi));
  }
  ys.sort((a, b) => a - b);
  for (const y of ys) if (y >= from - 0.5 && solid(L, x, y + 0.7) && !solid(L, x, y - 0.7)) return y;
  return L.H;
}

export const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const rect = (w, h) => box(-w / 2, -h / 2, w / 2, h / 2);
export function place(pts, x, y, a = 0, face = 1) {
  const c = Math.cos(a), s = Math.sin(a);
  return pts.map(([px, py]) => { px *= face; return [x + px * c - py * s, y + px * s + py * c]; });
}
/** A catalog shape as { pts } (convex) or { r }. */
export function outline(def) {
  if (def.shape === 'circle') return { r: def.r };
  if (def.shape === 'poly') return { pts: def.pts };
  return { pts: rect(def.w, def.h) };
}
const part = (kind, i, def, o, extra) => {
  const s = outline(def);
  return { kind, i, x: o.x, y: o.y, ...(s.r ? { r: s.r } : { pts: place(s.pts, o.x, o.y, o.a || 0) }), ...extra };
};
export function toiletBox(t, b) { return place(box(...b), t.x, t.y, t.a || 0, t.face || 1); }
export function toiletMouth(t) { return place(TOILETS[t.t].mouth, t.x, t.y, t.a || 0, t.face || 1); }

/** The two walls of a funnel: how far out their middles are, their width and length, and their slope. */
export function funnelWalls(d) { let top = d.w / 2 - d.wall, u = 0; for (let i = 0; i < 6; i++) { u = Math.atan2(top - d.gap / 2, d.h); top = d.w / 2 - d.wall / Math.cos(u); } return [(top + d.gap / 2) / 2 + d.wall / 2 / Math.cos(u), d.wall, d.h / Math.cos(u), u]; }

/** Every physical thing of a level as outlines in world units.
 *  still: never moves; loose: falls if nothing holds it up; soft: may touch others (a creature's beat, food). */
export function parts(L) {
  const out = [];
  (L.blocks || []).forEach((o, i) => out.push(part('block', i, SHAPES[o.s], o, { m: o.m, name: `${o.m}.${o.s}`, loose: true })));
  (L.statics || []).forEach((o, i) => out.push(part('static', i, STATICS[o.s], o, { name: o.s, still: true })));
  (L.things || []).forEach((o, i) => out.push(part('thing', i, THINGS[o.id], o, { name: o.id, loose: true })));
  (L.toilets || []).forEach((o, i) => {
    const d = TOILETS[o.t], moves = o.hang || o.on != null;
    for (const b of d.solids) out.push({ kind: 'toilet', i, name: o.t, x: o.x, y: o.y, pts: toiletBox(o, b), still: !moves });
    if (o.lid && d.lid) {
      const [hx, hy] = d.lid.hinge, t = d.lid.thick / 2;
      out.push({ kind: 'lid', i, name: o.t + ' lid', x: o.x, y: o.y, pts: toiletBox(o, [hx, hy - t, hx + d.lid.len, hy + t]), soft: true });
    }
  });
  (L.critters || []).forEach((o, i) => {
    const d = CRITTERS[o.t];
    out.push(part('critter', i, d, o, { name: o.t, loose: d.kind !== 'fly', soft: d.kind === 'fly' }));
  });
  (L.food || []).forEach((o, i) => out.push({ kind: 'food', i, name: o.id, x: o.x, y: o.y, r: 20, soft: true }));
  (L.gadgets || []).forEach((o, i) => {
    const d = GADGETS[o.t];
    if (o.t === 'pipe') {
      out.push({ kind: 'gadget', i, name: 'pipe', x: o.x, y: o.y, r: d.r, still: true });
      out.push({ kind: 'gadget', i, name: 'pipe', x: o.x2, y: o.y2, r: d.r, still: true });
    } else if (o.t === 'funnel') {              // two sloping walls, as the game builds them
      const [m, w, l, u] = funnelWalls(d); for (const k of [-1, 1]) out.push({ kind: 'gadget', i, name: 'funnel', x: o.x, y: o.y, pts: place(place(rect(w, l), k * m, 0, k * u), o.x, o.y, o.a || 0), still: true });
    } else if (o.t === 'bucket') {              // an open box: two walls and a floor
      const w = d.wall; for (const [x0, y0, x1, y1] of [[-d.w / 2, -d.h / 2, -d.w / 2 + w, d.h / 2 - w], [d.w / 2 - w, -d.h / 2, d.w / 2, d.h / 2 - w], [-d.w / 2, d.h / 2 - w, d.w / 2, d.h / 2]]) out.push({ kind: 'gadget', i, name: 'bucket', x: o.x, y: o.y, pts: place(box(x0, y0, x1, y1), o.x, o.y, o.a || 0), foot: y1 === d.h / 2 });
    } else if (o.t === 'spinner') out.push({ kind: 'gadget', i, name: 'spinner', x: o.x, y: o.y, r: d.w / 2, still: true });
    else out.push(part('gadget', i, d, o, { name: o.t, loose: o.t === 'beans', still: o.t !== 'beans', soft: o.t === 'balloon' }));
  });
  return out;
}
export function bounds(p) {
  if (p.r) return [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r];
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const [x, y] of p.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [a, b, c, d];
}
/** How far two convex outlines are pushed into each other (<= 0: apart). */
export function overlap(p, q) {
  const A = bounds(p), B = bounds(q);
  if (A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1]) return -1;
  if (p.r && q.r) return p.r + q.r - Math.hypot(p.x - q.x, p.y - q.y);
  let best = 1e9;
  const axes = [];
  for (const s of [p, q]) if (s.pts) s.pts.forEach(([x0, y0], i) => {
    const [x1, y1] = s.pts[(i + 1) % s.pts.length], l = Math.hypot(x1 - x0, y1 - y0) || 1;
    axes.push([(y1 - y0) / l, -(x1 - x0) / l]);
  });
  const c = p.r ? p : q.r ? q : null, o = c === p ? q : p;
  if (c) {
    let n = null, d = 1e9;
    for (const [x, y] of o.pts) { const e = Math.hypot(x - c.x, y - c.y); if (e < d) { d = e; n = [(x - c.x) / (e || 1), (y - c.y) / (e || 1)]; } }
    axes.push(n);
  }
  const span = (s, ax, ay) => {
    if (s.r) { const m = s.x * ax + s.y * ay; return [m - s.r, m + s.r]; }
    let lo = 1e9, hi = -1e9;
    for (const [x, y] of s.pts) { const v = x * ax + y * ay; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return [lo, hi];
  };
  for (const [ax, ay] of axes) {
    const [a0, a1] = span(p, ax, ay), [b0, b1] = span(q, ax, ay);
    best = Math.min(best, Math.min(a1 - b0, b1 - a0));
    if (best <= 0) return best;
  }
  return best;
}
export const shifted = (p, dx, dy) => ({ ...p, x: p.x + dx, y: p.y + dy, pts: p.pts && p.pts.map(([x, y]) => [x + dx, y + dy]) });
