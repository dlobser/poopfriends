// Laying one splat on the world. A piece is one flat surface (a wall part seen from one side, a floor, a ceiling) with the way from its own
// two coordinates to the splat's uv. The splat starts on one piece, is cut to it, and goes on over every edge it reaches, unfolded like
// paper: round corners, over steps, on to floors, lintels and ceilings. Heights are as they are NOW; what is kept is an offset from whatever moves.
import { linesIn } from '../map/index.js';
import { CELL } from './store.js';
import { drip, dripCount, dripTop, DRIP_LOW } from './glsl.js';

export const WALL = 0, FLOOR = 1, CEIL = 2;
const PARTS = ['mid', 'upper', 'lower'], MID = 0, UPPER = 1, LOWER = 2, E = 0.01, MOST = 18;

export function createSurfaces(map, store) {
  const { sectors, lines } = map, base = lines.length * 8;
  // ---- which lines meet at each end of a line, in order round the corner
  const ends = new Array(lines.length * 2), corners = new Map();
  for (const l of lines) for (const end of [0, 1]) {
    const x = end ? l.x2 : l.x1, y = end ? l.y2 : l.y1, key = `${x},${y}`; if (!corners.has(key)) corners.set(key, []);
    corners.get(key).push({ l, end, turn: end ? Math.atan2(-l.dy, -l.dx) : Math.atan2(l.dy, l.dx), ring: null, at: 0 });
  }
  for (const ring of corners.values()) { ring.sort((a, b) => a.turn - b.turn); ring.forEach((c, i) => { c.ring = ring; c.at = i; ends[c.l.i * 2 + c.end] = c; }); }

  // ---- wall parts as they are now
  const R = { b: 0, t: 0, ref: 0, from: 0, how: 0 };      // the answer of rect()
  const shut = (a, b) => Math.min(a.ceil, b.ceil) <= Math.max(a.floor, b.floor) + E;
  /** the heights of a wall part, and what it is pegged to. False when there is nothing there to paint on */
  function rect(l, side, part) {
    const me = side ? l.back : l.front, o = side ? l.front : l.back; if (!me) return false; const a = sectors[me.sector], tex = me[PARTS[part]]; if (!tex || tex === 'sky') return false;
    if (part === MID) { if (o) return false; R.b = a.floor; R.t = a.ceil; R.ref = a.i * 4; R.how = 0; R.from = 0; }
    else {
      if (!o || o.sector === me.sector) return false; const b = sectors[o.sector];
      if (part === LOWER) { R.b = a.floor; R.t = Math.min(b.floor, a.ceil); R.ref = b.i * 4 + 1; R.how = 1; R.from = b.floor; }
      else { R.b = Math.max(b.ceil, a.floor, shut(a, b) ? b.floor : -Infinity); R.t = a.ceil; R.ref = b.i * 4 + 2; R.how = 2; R.from = b.ceil; }
    }
    return R.t - R.b > E;
  }

  // ---- the pieces of the splat being laid
  const P = Array.from({ length: MOST }, () => ({ id: 0, type: 0, l: null, side: 0, part: 0, s: null, ox: 0, oy: 0, ax: 0, ay: 0, bx: 0, by: 0, b: 0, t: 0, ref: 0, how: 0, from: 0, runs: false, tris: 0 }));
  let n = 0, low = 0, flat = false, size = 1;
  const had = (id) => { for (let i = 0; i < n; i++) if (P[i].id === id) return true; return false; };
  function wall(l, side, part, ox, oy, ax, ay, bx, by, runs) {
    const id = l.i * 8 + side * 4 + part; if (flat || n >= MOST || had(id) || !rect(l, side, part)) return false;
    const p = P[n++]; p.id = id; p.type = WALL; p.l = l; p.side = side; p.part = part; p.s = sectors[(side ? l.back : l.front).sector]; p.ox = ox; p.oy = oy; p.ax = ax; p.ay = ay; p.bx = bx; p.by = by; p.b = R.b; p.t = R.t; p.ref = R.ref; p.how = R.how; p.from = R.from; p.runs = runs; p.tris = 0; return true;
  }
  function plane(type, s, ox, oy, ax, ay, bx, by) {
    const id = base + s.i * 2 + (type === CEIL ? 1 : 0); if (n >= MOST || had(id) || s.ceil - s.floor <= E || (type === CEIL ? s.ctex : s.ftex) === 'sky') return false;
    const p = P[n++]; p.id = id; p.type = type; p.l = null; p.side = 0; p.part = 0; p.s = s; p.ox = ox; p.oy = oy; p.ax = ax; p.ay = ay; p.bx = bx; p.by = by; p.b = p.t = type === CEIL ? s.ceil : s.floor; p.ref = s.i * 4 + (type === CEIL ? 2 : 1); p.how = 3; p.from = 0; p.runs = false; p.tris = 0; return true;
  }
  /** does this edge, given in uv, pass through the splat's square (down to v = lo)? */
  function crosses(u0, v0, u1, v1, lo) {
    let a = 0, b = 1; const du = u1 - u0, dv = v1 - v0;
    for (let k = 0; k < 4; k++) { const d = k === 0 ? -du : k === 1 ? du : k === 2 ? -dv : dv, q = k === 0 ? u0 : k === 1 ? 1 - u0 : k === 2 ? v0 - lo : 1 - v0; if (Math.abs(d) < 1e-9) { if (q <= 0) return false; } else { const t = q / d; if (d < 0) { if (t > a) a = t; } else if (t < b) b = t; } }
    return b - a > 1e-6;
  }

  // ---- over the edges
  function fromWall(p) {
    const { l, side, s: A, ox, oy, ax, ay, bx, by, b, t, part } = p, sg = side ? -1 : 1, nx = l.nx * sg, ny = l.ny * sg, dx = l.dx / l.len, dy = l.dy / l.len, o = side ? l.front : l.back, B = o ? sectors[o.sector] : null, closed = B && shut(A, B);
    // round the corners first, so that drips stay drips on the next wall
    for (let end = 0; end < 2; end++) {
      const at = end ? l.len : 0, u = ox + ax * at, v = oy + ay * at, out = end ? 1 : -1; if (!crosses(u + bx * b, v + by * b, u + bx * t, v + by * t, p.runs ? low : 0) || (u + bx * b - 0.5) * ax * out + (v + by * b - 0.5) * ay * out <= 0) continue;
      const c = ends[l.i * 2 + end], ring = c.ring, left = (side === 0) === (end === 0);      // which way round the corner our side is
      for (let k = 1, i = c.at; k < ring.length; k++) {
        i = left ? (i + 1) % ring.length : (i + ring.length - 1) % ring.length; const q = ring[i], m = q.l, f = left ? (q.end ? 0 : 1) : (q.end ? 1 : 0), here = f ? m.back : m.front, there = f ? m.front : m.back; if (!here) break;
        const e = out * (q.end ? -1 : 1), a0 = q.end ? m.len : 0, qx = ax * e, qy = ay * e, x0 = u - qx * a0, y0 = v - qy * a0;
        if (!there) { wall(m, f, MID, x0, y0, qx, qy, bx, by, p.runs); break; } if (here.sector === there.sector) continue;
        wall(m, f, LOWER, x0, y0, qx, qy, bx, by, p.runs); wall(m, f, UPPER, x0, y0, qx, qy, bx, by, p.runs); if (shut(sectors[here.sector], sectors[there.sector])) break;
      }
    }
    for (let top = 0; top < 2; top++) {
      const z = top ? t : b, u = ox + bx * z, v = oy + by * z, w = top ? 1 : -1; if (!crosses(u, v, u + ax * l.len, v + ay * l.len, 0) || (u - 0.5) * bx * w + (v - 0.5) * by * w <= 0) continue;
      let type = top ? CEIL : FLOOR, s = A, sign = top ? 1 : -1;
      if (top && part === LOWER && t < A.ceil - E) { if (closed) { wall(l, side, UPPER, ox, oy, ax, ay, bx, by, p.runs); continue; } type = FLOOR; s = B; sign = -1; }
      else if (!top && part === UPPER && b > A.floor + E) { if (closed) { wall(l, side, LOWER, ox, oy, ax, ay, bx, by, p.runs); continue; } type = CEIL; s = B; sign = 1; }
      const fx = ax * dx + sign * bx * nx, fy = ay * dx + sign * by * nx, gx = ax * dy + sign * bx * ny, gy = ay * dy + sign * by * ny; plane(type, s, u - fx * l.x1 - gx * l.y1, v - fy * l.x1 - gy * l.y1, fx, fy, gx, gy);
    }
  }
  const close = []; const gather = (l) => { close.push(l); };
  function fromPlane(p) {
    const { s: A, type, ox, oy, ax, ay, bx, by } = p, q = size * size, mx = q * ((0.5 - ox) * ax + (0.5 - oy) * ay), my = q * ((0.5 - ox) * bx + (0.5 - oy) * by), r = size * 0.7072, top = type === CEIL, z = top ? A.ceil : A.floor; close.length = 0; linesIn(map, mx - r, my - r, mx + r, my + r, gather);
    for (let k = 0; k < close.length; k++) {
      const l = close[k], side = l.front.sector === A.i ? 0 : l.back && l.back.sector === A.i ? 1 : -1; if (side < 0 || (l.back && l.back.sector === l.front.sector)) continue;
      const u = ox + ax * l.x1 + bx * l.y1, v = oy + ay * l.x1 + by * l.y1, du = ax * l.dx + bx * l.dy, dv = ay * l.dx + by * l.dy; if (!crosses(u, v, u + du, v + dv, 0)) continue;
      const sg = side ? -1 : 1, nu = (ax * l.nx + bx * l.ny) * sg, nv = (ay * l.nx + by * l.ny) * sg, o = side ? l.front : l.back, B = o ? sectors[o.sector] : null, du1 = du / l.len, dv1 = dv / l.len;
      const level = B && !shut(A, B) && Math.abs((top ? B.ceil : B.floor) - z) <= E; if (level) { plane(type, B, ox, oy, ax, ay, bx, by); continue; }
      if ((0.5 - u) * nu + (0.5 - v) * nv <= 0) continue;      // a wall that turns its back to the middle of the splat
      const on = top ? -1 : 1;      // from a floor up the wall, from a ceiling down it
      const up = (s, side, part, e) => wall(l, side, part, u + nu * z * e, v + nv * z * e, du1, dv1, -nu * e, -nv * e, false);
      if (!B) up(A, side, MID, on); else if (top ? B.ceil < z - E : B.floor > z + E) up(A, side, top ? UPPER : LOWER, on); else if (shut(A, B)) up(A, side, top ? LOWER : UPPER, on); else up(B, 1 - side, top ? UPPER : LOWER, -on);
    }
  }

  // ---- cutting: a polygon of a, b (the piece's coordinates) and u, v
  let poly = new Float64Array(64), next = new Float64Array(64), m = 0;
  function cut(axis, sign, at) {      // keeps sign * (value - at) >= 0
    let k = 0;
    for (let i = 0; i < m; i++) {
      const c = i * 4, d = (i + 1) % m * 4, p = sign * (poly[c + axis] - at), q = sign * (poly[d + axis] - at);
      if (p >= 0) { next[k] = poly[c]; next[k + 1] = poly[c + 1]; next[k + 2] = poly[c + 2]; next[k + 3] = poly[c + 3]; k += 4; }
      if ((p >= 0) !== (q >= 0)) { const t = p / (p - q); for (let j = 0; j < 4; j++) next[k + j] = poly[c + j] + (poly[d + j] - poly[c + j]) * t; k += 4; }
    }
    const old = poly; poly = next; next = old; m = k >> 2;
  }
  const point = (p, i, a, b) => { poly[i * 4] = a; poly[i * 4 + 1] = b; poly[i * 4 + 2] = p.ox + p.ax * a + p.bx * b; poly[i * 4 + 3] = p.oy + p.ay * a + p.by * b; };
  const window = (lo) => { cut(2, 1, 0); if (m > 2) cut(2, -1, 1); if (m > 2) cut(3, 1, lo); if (m > 2) cut(3, -1, 1); return m > 2; };
  function put(p, o, room) {
    const l = p.l, seed = o.seed + size / 512, sg = p.side ? -1 : 1, nx = l ? l.nx * sg : 0, ny = l ? l.ny * sg : 0, nz = l ? 0 : p.type === CEIL ? -1 : 1, kind = p.runs ? 1 : o.kind === 1 ? 0 : o.kind, dx = l ? l.dx / l.len : 0, dy = l ? l.dy / l.len : 0;
    for (let i = 1; i + 1 < m && room > 0; i++) {
      const a = 0, b = i * 4, c = b + 4; if (Math.abs((poly[b] - poly[a]) * (poly[c + 1] - poly[a + 1]) - (poly[b + 1] - poly[a + 1]) * (poly[c] - poly[a])) < 0.02) continue;
      for (let k = 0; k < 3; k++) {
        const q = (k === 0 ? a : k === 1 ? b : c), s = poly[q], h = poly[q + 1];
        if (l) store.vert(l.x1 + dx * s, l.y1 + dy * s, p.how === 0 ? h : p.how === 1 ? h - p.from : p.from - h, p.ref, poly[q + 2], poly[q + 3], seed, o.time, kind, size, o.tint, p.s.i, nx, ny, 0, o.grow);
        else store.vert(s, h, 0, p.ref, poly[q + 2], poly[q + 3], seed, o.time, kind, size, o.tint, p.s.i, 0, 0, nz, o.grow);
      }
      p.tris++; room--;
    }
    return room;
  }
  function lay(p, o, room) {
    if (p.type === WALL) { point(p, 0, 0, p.b); point(p, 1, p.l.len, p.b); point(p, 2, p.l.len, p.t); point(p, 3, 0, p.t); m = 4; return window(p.runs ? low : 0) ? put(p, o, room) : room; }
    const t = p.s.tris, q = size * size, mx = q * ((0.5 - p.ox) * p.ax + (0.5 - p.oy) * p.ay), my = q * ((0.5 - p.ox) * p.bx + (0.5 - p.oy) * p.by), r = size * 0.7072;
    for (let i = 0; i < t.length && room > 0; i += 6) {
      const ax = t[i], ay = t[i + 1], bx = t[i + 2], by = t[i + 3], cx = t[i + 4], cy = t[i + 5]; if (Math.max(ax, bx, cx) < mx - r || Math.min(ax, bx, cx) > mx + r || Math.max(ay, by, cy) < my - r || Math.min(ay, by, cy) > my + r) continue;
      point(p, 0, ax, ay); point(p, 1, bx, by); point(p, 2, cx, cy); m = 3; if (window(0)) room = put(p, o, room);
    }
    return room;
  }
  // ---- which cells of a piece it covers
  const D = { u: 0, w: 0, end: 0 };
  const row = (p, z) => (p.how === 0 ? z : p.how === 1 ? z - p.from : p.from - z);      // heights count from what the wall part rides on
  function cells(p, slot, o, core) {
    const q = size * size, ma = q * ((0.5 - p.ox) * p.ax + (0.5 - p.oy) * p.ay), mb = q * ((0.5 - p.ox) * p.bx + (0.5 - p.oy) * p.by), r = core * size, r2 = r * r, w = p.type === WALL, sg = w && p.how === 2 ? -1 : 1, mc = w ? row(p, mb) : mb;
    for (let i = Math.floor((ma - r) / CELL); i <= (ma + r) / CELL; i++) for (let j = Math.floor((mc - r) / CELL); j <= (mc + r) / CELL; j++) {
      const a = (i + 0.5) * CELL - ma, b = (j + 0.5) * CELL - mc; if (a * a + b * b > r2) continue; if (w) { const z = mb + b * sg; if (a + ma < 0 || a + ma > p.l.len || z < p.b || z > p.t) continue; } store.cover(slot, p.id, i, j);
    }
    if (p.runs) for (let i = 0, k = dripCount(o.seed); i < k; i++) {      // the drips too: a splat whose drips still show is not buried
      drip(o.seed, i, D); const s = (D.u - p.ox) / p.ax; if (s < 0 || s > p.l.len) continue; const hi = Math.min(p.t, mb + (0.2 - 0.5) * size), lo = Math.max(p.b, mb + (D.end - 0.5) * size);
      for (let z = lo; z < hi; z += CELL) store.cover(slot, p.id, Math.floor(s / CELL), Math.floor(row(p, z) / CELL));
    }
  }

  const X = {
    pieces: P, get n() { return n; }, rect, R, WALLS: PARTS, base,
    /** o: { type, l, side, part (number), s (sector), a, b (where on it: along the wall and height, or x and y), size, seed, kind, tint, time, grow, turn (radians, prints), flat (floors only) } → triangles laid */
    lay(o, most) {
      size = o.size; flat = !!o.flat; n = 0; low = 0; const k = 1 / size;
      if (o.kind === 1) { low = 0; for (let i = 0, c = dripCount(o.seed); i < c; i++) { drip(o.seed, i, D); low = Math.min(low, D.end - D.w * 1.6 - k); low = Math.max(low, DRIP_LOW); } }
      if (o.type === WALL) wall(o.l, o.side, o.part, 0.5 - o.a * k, 0.5 - o.b * k, k, 0, 0, k, o.kind === 1);
      else { const c = Math.cos(o.turn || 0) * k, s = Math.sin(o.turn || 0) * k; plane(o.type, o.s, 0.5 - c * o.a - s * o.b, 0.5 + s * o.a - c * o.b, c, -s, s, c); }
      if (!n) return 0; const slot = store.begin(o.time, size, o.tint, most), from = store.count; let room = most;
      for (let i = 0; i < n && room > 0; i++) { const p = P[i]; room = lay(p, o, room); if (p.tris) { if (p.type === WALL) fromWall(p); else fromPlane(p); } }
      const got = store.count > from;
      if (got) { const q = P[0]; for (let i = 0; i < n; i++) if (P[i].tris) cells(P[i], slot, o, 0.27); store.cover(slot, q.id, Math.floor(o.a / CELL), Math.floor((q.type === WALL ? row(q, o.b) : o.b) / CELL)); }
      return store.end(slot, from);
    },
    /** the splat uppermost at a place on a surface: a slot of the store, or -1 */
    topAt(o) { if (o.type !== WALL) return store.top(base + o.s.i * 2 + (o.type === CEIL ? 1 : 0), Math.floor(o.a / CELL), Math.floor(o.b / CELL)); if (!rect(o.l, o.side, o.part)) return -1; const z = R.how === 0 ? o.b : R.how === 1 ? o.b - R.from : R.from - o.b; return store.top(o.l.i * 8 + o.side * 4 + o.part, Math.floor(o.a / CELL), Math.floor(z / CELL)); },
    dripTop,
  };
  return X;
}
