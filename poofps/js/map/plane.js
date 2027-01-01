// The painted plane: shapes painted in order become a clean planar graph. Everything here counts in TICKS, whole numbers of an
// eighth of a unit, so every side-of-a-line test is exact. Points where slanted edges cross are snapped to the nearest tick, and
// every edge that passes within half a tick of a corner is led through that corner (snap rounding), so snapping can never leave a
// crossing, a crack or an unmatched edge. What lies where is worked out by walking over edges, not by measuring, for the same reason.
export const TICK = 8;

const cross = (ax, ay, bx, by) => ax * by - ay * bx;
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

/**
 * shapes: [[[x, y] …] …] in painting order, anticlockwise; lines: [[a, b] …] lines across the floor; pins: [{ p, d }] points where a
 * wall running along d must be cut. All in ticks.
 * → { X, Y, edges: [{ a, b, left, right, tags: [{ src, dir }] }], pinned: Set of corners, tiny: [{ x, y, area, shape }] }
 * left and right are the last shape painted there (-1: none), seen from a to b. A src is { shape, line, ax, ay, bx, by }: the painted
 * edge (shape >= 0) or the line (shape -1) the piece came from; dir is 1 when it runs from a to b.
 */
export function arrange(shapes, lines = [], pins = []) {
  const X = [], Y = [], ids = new Map();
  const vert = (x, y) => { const k = (x + 33554432) * 67108864 + (y + 33554432); let i = ids.get(k); if (i === undefined) { i = X.length; X.push(x); Y.push(y); ids.set(k, i); } return i; };
  let edges = new Map();
  const put = (a, b, tags, flip, into = edges) => {
    if (a === b) return;
    if (a > b) { [a, b] = [b, a]; flip = !flip; }
    const k = a * 67108864 + b; let e = into.get(k);
    if (!e) { e = { a, b, tags: [] }; into.set(k, e); }
    for (const t of tags) e.tags.push(flip ? { src: t.src, dir: -t.dir } : t);
  };
  const add = (p, q, shape, line) => put(vert(p[0], p[1]), vert(q[0], q[1]), [{ src: { shape, line, ax: p[0], ay: p[1], bx: q[0], by: q[1] }, dir: 1 }], false);
  shapes.forEach((poly, s) => poly.forEach((p, i) => add(p, poly[(i + 1) % poly.length], s, -1)));
  lines.forEach(([a, b], l) => add(a, b, -1, l));

  const settle = () => {
    for (let round = 0; ; round++) {
      if (round > 60) throw new Error('the painted plane did not settle (a fault in js/map/plane.js)');
      const list = [...edges.values()], before = X.length;
      for (const e of list) { e.x0 = Math.min(X[e.a], X[e.b]); e.x1 = Math.max(X[e.a], X[e.b]); e.y0 = Math.min(Y[e.a], Y[e.b]); e.y1 = Math.max(Y[e.a], Y[e.b]); }
      list.sort((p, q) => p.x0 - q.x0);
      for (let i = 0; i < list.length; i++) {
        const e = list[i], ax = X[e.a], ay = Y[e.a], ex = X[e.b] - ax, ey = Y[e.b] - ay;
        for (let j = i + 1; j < list.length && list[j].x0 <= e.x1; j++) {
          const f = list[j]; if (f.y0 > e.y1 || f.y1 < e.y0) continue;
          const cx = X[f.a], cy = Y[f.a], fx = X[f.b] - cx, fy = Y[f.b] - cy;
          const s1 = cross(ex, ey, cx - ax, cy - ay), s2 = cross(ex, ey, X[f.b] - ax, Y[f.b] - ay); if (sign(s1) * sign(s2) >= 0) continue;
          if (sign(cross(fx, fy, ax - cx, ay - cy)) * sign(cross(fx, fy, X[e.b] - cx, Y[e.b] - cy)) >= 0) continue;
          const t = s1 / (s1 - s2); vert(Math.round(cx + fx * t) + 0, Math.round(cy + fy * t) + 0);
        }
      }
      // every edge that passes through the little square round a corner goes through the corner
      const order = X.map((_, i) => i).sort((p, q) => X[p] - X[q]), xs = order.map((i) => X[i]), next = new Map(); let split = X.length !== before;
      for (const e of list) {
        const ax = X[e.a], ay = Y[e.a], ex = X[e.b] - ax, ey = Y[e.b] - ay, room = Math.abs(ex) + Math.abs(ey), on = [];
        let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < e.x0) lo = m + 1; else hi = m; }
        for (; lo < xs.length && xs[lo] <= e.x1; lo++) {
          const v = order[lo], y = Y[v]; if (y < e.y0 || y > e.y1 || v === e.a || v === e.b) continue;
          if (2 * Math.abs(cross(ex, ey, X[v] - ax, y - ay)) <= room) on.push(v);
        }
        if (!on.length) { put(e.a, e.b, e.tags, false, next); continue; }
        split = true; const along = (v) => (X[v] - ax) * ex + (Y[v] - ay) * ey;
        on.sort((p, q) => along(p) - along(q)); let at = e.a; for (const v of [...on, e.b]) { put(at, v, e.tags, false, next); at = v; }
      }
      edges = next; if (!split) return;
    }
  };
  settle();

  const pinned = new Set();
  if (pins.length) {
    const near = 0.75 * TICK, want = [];
    for (const { p, d } of pins) for (const e of edges.values()) {
      const ax = X[e.a], ay = Y[e.a], ex = X[e.b] - ax, ey = Y[e.b] - ay, len = Math.hypot(ex, ey), dl = Math.hypot(d[0], d[1]);
      if (Math.abs(cross(ex, ey, d[0], d[1])) > 0.05 * len * dl) continue;
      const t = ((p[0] - ax) * ex + (p[1] - ay) * ey) / len; if (t < -near || t > len + near || Math.abs(cross(ex, ey, p[0] - ax, p[1] - ay)) > near * len) continue;
      if (t <= near) want.push([ax, ay]); else if (t >= len - near) want.push([X[e.b], Y[e.b]]);
      else want.push([Math.round(ax + ex * t / len) + 0, Math.round(ay + ey * t / len) + 0]);
    }
    for (const [x, y] of want) pinned.add(vert(x, y));
    settle();
  }

  // walk round every face: half-edge 2i runs a to b, 2i + 1 runs b to a, its face is on its left
  const E = [...edges.values()], n = X.length, out = Array.from({ length: n }, () => []);
  E.forEach((e, i) => { out[e.a].push(2 * i); out[e.b].push(2 * i + 1); });
  const from = (h) => (h & 1 ? E[h >> 1].b : E[h >> 1].a), to = (h) => (h & 1 ? E[h >> 1].a : E[h >> 1].b);
  const place = new Int32Array(E.length * 2);
  out.forEach((l, v) => { l.sort((p, q) => turn(X[to(p)] - X[v], Y[to(p)] - Y[v], X[to(q)] - X[v], Y[to(q)] - Y[v])); l.forEach((h, i) => { place[h] = i; }); });
  const loop = new Int32Array(E.length * 2).fill(-1), loops = [];
  for (let h = 0; h < loop.length; h++) {
    if (loop[h] >= 0) continue; const me = { first: h, area: 0, inside: null }; let g = h;
    do { loop[g] = loops.length; const u = from(g), v = to(g); me.area += cross(X[u], Y[u], X[v], Y[v]); const l = out[v]; g = l[(place[g ^ 1] + l.length - 1) % l.length]; } while (g !== h);
    loops.push(me);
  }
  // what is painted on each: outside a clump of edges count what a ray to the west crosses, then step over its edges one by one
  const flip = (set, tags) => { for (const { src } of tags) if (src.shape >= 0) { if (!set.delete(src.shape)) set.add(src.shape); } };
  const met = new Uint8Array(n);
  for (let v0 = 0; v0 < n; v0++) {
    if (met[v0] || !out[v0].length) continue; let west = v0; const clump = [v0]; met[v0] = 1;
    for (let i = 0; i < clump.length; i++) { const v = clump[i]; if (X[v] < X[west] || (X[v] === X[west] && Y[v] < Y[west])) west = v; for (const h of out[v]) { const w = to(h); if (!met[w]) { met[w] = 1; clump.push(w); } } }
    const set = new Set(), wx = X[west], wy = Y[west];
    for (const e of E) { const up = Y[e.b] > wy; if ((Y[e.a] > wy) === up) continue; const s = cross(X[e.b] - X[e.a], Y[e.b] - Y[e.a], wx - X[e.a], wy - Y[e.a]); if (up ? s < 0 : s > 0) flip(set, e.tags); }
    const start = out[west][out[west].length - 1], todo = [loop[start]]; loops[loop[start]].inside = set;
    while (todo.length) {
      const l = loops[todo.pop()]; let g = l.first;
      do { const o = loops[loop[g ^ 1]]; if (!o.inside) { o.inside = new Set(l.inside); flip(o.inside, E[g >> 1].tags); todo.push(loop[g ^ 1]); } const r = out[to(g)]; g = r[(place[g ^ 1] + r.length - 1) % r.length]; } while (g !== l.first);
    }
  }
  const tiny = [];
  for (const l of loops) { l.top = -1; for (const s of l.inside) if (s > l.top) l.top = s; if (l.area > 0 && l.area / 2 < 16 * TICK * TICK) tiny.push({ x: X[from(l.first)] / TICK, y: Y[from(l.first)] / TICK, area: l.area / 2 / TICK / TICK, shape: l.top }); }
  E.forEach((e, i) => { e.left = loops[loop[2 * i]].top; e.right = loops[loop[2 * i + 1]].top; });
  return { X, Y, edges: E, pinned, tiny };
}

/** compares two directions by angle, from just past west round to west (-180, 180] */
function turn(ax, ay, bx, by) {
  const h = (x, y) => (y < 0 ? 0 : y > 0 ? 2 : x > 0 ? 1 : 3), p = h(ax, ay), q = h(bx, by);
  return p !== q ? p - q : -sign(cross(ax, ay, bx, by));
}

/** edges: [[a, b] …] corners into X, Y with the inside on the left, all of one sector. → flat list of corners, three a triangle, anticlockwise */
export function triangulate(X, Y, edges) {
  const out = new Map(), used = new Set(), loops = [];
  edges.forEach(([a], i) => { if (!out.has(a)) out.set(a, []); out.get(a).push(i); });
  for (const [v, l] of out) l.sort((p, q) => turn(X[edges[p][1]] - X[v], Y[edges[p][1]] - Y[v], X[edges[q][1]] - X[v], Y[edges[q][1]] - Y[v]));
  for (let s = 0; s < edges.length; s++) {
    if (used.has(s)) continue; const pts = []; let i = s, area = 0;
    do {
      used.add(i); const [u, v] = edges[i]; pts.push(u); area += cross(X[u], Y[u], X[v], Y[v]);
      const l = out.get(v); if (!l) throw new Error('an open outline (a fault in js/map/plane.js)'); let k = l.length - 1;
      for (let j = l.length - 1; j >= 0; j--) if (turn(X[edges[l[j]][1]] - X[v], Y[edges[l[j]][1]] - Y[v], X[u] - X[v], Y[u] - Y[v]) < 0) { k = j; break; }
      i = l[k];
    } while (i !== s);
    loops.push({ pts, area });
  }
  const solid = loops.filter((l) => l.area > 0), holes = loops.filter((l) => l.area <= 0), res = [];
  for (const h of holes) {
    let best = null; for (const o of solid) if (inside(X, Y, o.pts, h.pts) && (!best || o.area < best.area)) best = o;
    if (!best) throw new Error('a hole with nothing round it (a fault in js/map/plane.js)'); (best.holes ||= []).push(h.pts);
  }
  for (const o of solid) {
    let poly = o.pts; const list = (o.holes || []).map((p) => ({ p, x: Math.max(...p.map((v) => X[v])) })).sort((a, b) => b.x - a.x).map((h) => h.p);
    for (let i = 0; i < list.length; i++) poly = bridge(X, Y, poly, list[i], list.slice(i));
    clip(X, Y, poly, res);
  }
  let want = 0, got = 0; for (const l of loops) want += l.area;
  for (let i = 0; i < res.length; i += 3) got += cross(X[res[i + 1]] - X[res[i]], Y[res[i + 1]] - Y[res[i]], X[res[i + 2]] - X[res[i]], Y[res[i + 2]] - Y[res[i]]);
  if (want !== got) throw new Error(`triangles cover ${got / 128} of ${want / 128} (a fault in js/map/plane.js)`);
  return res;
}

function inside(X, Y, poly, pts) {      // is the loop pts inside poly? they do not cross and share no corner
  const x = X[pts[0]], y = Y[pts[0]]; let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i], up = Y[b] > y; if ((Y[a] > y) !== up) { const s = cross(X[b] - X[a], Y[b] - Y[a], x - X[a], y - Y[a]); if (up ? s > 0 : s < 0) c = !c; } }
  return c;
}
function inCone(X, Y, p, c, n, t) {     // does c to t start out inside the corner p, c, n (inside on the left)?
  const ax = X[n] - X[c], ay = Y[n] - Y[c], bx = X[p] - X[c], by = Y[p] - Y[c], tx = X[t] - X[c], ty = Y[t] - Y[c], w = cross(ax, ay, bx, by);
  if (w > 0) return cross(ax, ay, tx, ty) > 0 && cross(tx, ty, bx, by) > 0;
  if (w < 0) return !(cross(bx, by, tx, ty) >= 0 && cross(tx, ty, ax, ay) >= 0);
  if (ax * bx + ay * by < 0) return cross(ax, ay, tx, ty) > 0;
  return !(cross(ax, ay, tx, ty) === 0 && ax * tx + ay * ty > 0);
}
function bridge(X, Y, poly, hole, rest) {
  const order = hole.map((_, i) => i).sort((a, b) => X[hole[b]] - X[hole[a]]), walls = [poly, ...rest], m = hole.length, n = poly.length;
  const clear = (a, b) => {
    const ax = X[a], ay = Y[a], dx = X[b] - ax, dy = Y[b] - ay, side = (v) => sign(cross(dx, dy, X[v] - ax, Y[v] - ay));
    for (const l of walls) for (let i = 0; i < l.length; i++) {
      const u = l[i], v = l[(i + 1) % l.length], su = side(u);
      if (su === 0 && u !== a && u !== b) { const t = (X[u] - ax) * dx + (Y[u] - ay) * dy; if (t > 0 && t < dx * dx + dy * dy) return false; }
      if (su * side(v) < 0) { const ex = X[v] - X[u], ey = Y[v] - Y[u]; if (sign(cross(ex, ey, ax - X[u], ay - Y[u])) * sign(cross(ex, ey, X[b] - X[u], Y[b] - Y[u])) < 0) return false; }
    }
    return true;
  };
  for (const h of order) {
    const a = hole[h], far = (i) => (X[poly[i]] - X[a]) ** 2 + (Y[poly[i]] - Y[a]) ** 2;
    for (const i of poly.map((_, k) => k).sort((p, q) => far(p) - far(q))) {
      const b = poly[i];
      if (!inCone(X, Y, hole[(h + m - 1) % m], a, hole[(h + 1) % m], b) || !inCone(X, Y, poly[(i + n - 1) % n], b, poly[(i + 1) % n], a) || !clear(a, b)) continue;
      return [...poly.slice(0, i + 1), ...hole.slice(h), ...hole.slice(0, h + 1), ...poly.slice(i)];
    }
  }
  throw new Error('no way from a hole to its outline (a fault in js/map/plane.js)');
}
function clip(X, Y, poly, res) {
  const P = poly.slice(); let i = 0, tried = 0;
  while (P.length > 2) {
    const n = P.length; if (tried > n) throw new Error('an area that will not be cut into triangles (a fault in js/map/plane.js)');
    i %= n; const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    if (a === c) { const j = (i + 1) % n; P.splice(Math.max(i, j), 1); P.splice(Math.min(i, j), 1); tried = 0; i = Math.max(0, i - 1); continue; }
    const ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c]; let ear = cross(bx - ax, by - ay, cx - bx, cy - by) > 0;
    for (let k = 0; ear && k < n; k++) { const v = P[k]; if (v === a || v === b || v === c) continue; const x = X[v], y = Y[v]; if (cross(bx - ax, by - ay, x - ax, y - ay) >= 0 && cross(cx - bx, cy - by, x - bx, y - by) >= 0 && cross(ax - cx, ay - cy, x - cx, y - cy) >= 0) ear = false; }
    if (ear) { res.push(a, b, c); P.splice(i, 1); tried = 0; } else { i++; tried++; }
  }
}
