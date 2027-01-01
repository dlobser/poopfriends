// The map as triangles, made once a level. No WebGL in here: node can run it. No heights either: a corner only says WHICH sectors and which
// end, and the vertex shader works the height out from the sectors as they are now (glsl.js, WORLD_VS).
import { sectorAt } from '../map/query.js';
export const STRIDE = 40;      // bytes a corner
export const K = { floor: 0, ceil: 1, mid: 2, midLow: 3, upper: 4, lower: 5, hole: 6, holeLow: 7 };      // `Low`: pegged to the floor end
/** pictures of one thing on plain tiles: drawn once and standing on the floor, with plain tiles above */
export const isPlate = (name) => /^(switch_|sign_|poster_|clock$|lamp_wall$)/.test(name);

const key = (x, y) => x + ',' + y;

/** A sector may lie in several pieces that do not touch (a door frame: one on each side of its door). Light has to know them apart.
 * -> { n, first: Int32Array (a sector's first piece), count, sector: Int32Array (whose piece it is), line: Int32Array (the piece in front of and behind each line, -1), near: [[line numbers]] a piece, at(sector, x, y) } */
export function buildParts(map) {
  const N = map.sectors.length, first = new Int32Array(N), count = new Int32Array(N), tri = [], owner = [];
  for (const s of map.sectors) {
    const t = s.tris, n = t.length / 6, up = Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i]; return i; }, seen = new Map();
    for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { const a = i * 6 + e * 2, b = i * 6 + (e + 1) % 3 * 2, p = key(t[a], t[a + 1]), q = key(t[b], t[b + 1]), k = p < q ? p + '|' + q : q + '|' + p; if (seen.has(k)) up[root(i)] = root(seen.get(k)); else seen.set(k, i); }
    const names = new Map(), mine = new Int32Array(n); first[s.i] = owner.length; for (let i = 0; i < n; i++) { const r = root(i); if (!names.has(r)) { names.set(r, owner.length); owner.push(s.i); } mine[i] = names.get(r); } if (!n) owner.push(s.i); tri.push(mine); count[s.i] = owner.length - first[s.i];
  }
  const at = (i, x, y) => {
    if (count[i] === 1) return first[i]; const t = map.sectors[i].tris; let best = first[i], far = -Infinity;
    for (let k = 0, j = 0; k < t.length; k += 6, j++) { const ax = t[k], ay = t[k + 1], bx = t[k + 2], by = t[k + 3], cx = t[k + 4], cy = t[k + 5], m = Math.min(((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay), ((cx - bx) * (y - by) - (cy - by) * (x - bx)) / Math.hypot(cx - bx, cy - by), ((ax - cx) * (y - cy) - (ay - cy) * (x - cx)) / Math.hypot(ax - cx, ay - cy)); if (m > far) { far = m; best = tri[i][j]; } } return best;
  };
  const line = new Int32Array(map.lines.length * 2).fill(-1), near = owner.map(() => []);
  map.lines.forEach((l, i) => { const x = (l.x1 + l.x2) / 2, y = (l.y1 + l.y2) / 2; line[i * 2] = at(l.front.sector, x + l.nx * 0.05, y + l.ny * 0.05); if (!l.back) return; line[i * 2 + 1] = at(l.back.sector, x - l.nx * 0.05, y - l.ny * 0.05); if (line[i * 2] !== line[i * 2 + 1]) { near[line[i * 2]].push(i); near[line[i * 2 + 1]].push(i); } });
  return { n: owner.length, first, count, sector: Int32Array.from(owner), line, near, at, tri };
}

/** texId(name) -> number. parts: from buildParts. Returns { verts, count, index, solid, holes (how many indexes of each), watch } */
export function buildMesh(map, texId, parts) {
  const base = map.sectors.length;      // the pieces come after the sectors in the table
  const quads = [], ends = new Map();
  const at = (x, y, l) => { const k = key(x, y); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(l); };
  for (const l of map.lines) if (!l.back) { at(l.x1, l.y1, l); at(l.x2, l.y2, l); }
  // does a solid wall of the same sector stand out in front of this one where they meet? then the corner is darkened
  const corner = (l, x, y, nx, ny, s) => { for (const m of ends.get(key(x, y)) || []) { if (m === l || m.front.sector !== s) continue; const k = m.x1 === x && m.y1 === y ? 1 : -1; if ((m.dx * nx + m.dy * ny) * k > 0.3 * m.len) return true; } return false; };
  const wall = (l, side, part, kind, back) => {
    const nx = back ? -l.nx : l.nx, ny = back ? -l.ny : l.ny, other = back ? l.front : l.back;
    const p = { x: l.x1, y: l.y1, u: side.u1 }, q = { x: l.x2, y: l.y2, u: side.u2 }, [a, b] = back ? [p, q] : [q, p];      // a is on the left for whoever looks at it
    quads.push({ a, b, nx, ny, A: side.sector, B: other ? other.sector : side.sector, kind, yoff: side.yoff || 0, own: side, key: part, room: base + parts.line[l.i * 2 + (back ? 1 : 0)], len: l.len, ca: corner(l, a.x, a.y, nx, ny, side.sector), cb: corner(l, b.x, b.y, nx, ny, side.sector), hole: kind >= K.hole });
  };
  for (const l of map.lines) for (const [side, back] of [[l.front, false], [l.back, true]]) {
    if (!side) continue;
    if (!l.back) { if (side.mid) wall(l, side, 'mid', side.peg === 'bottom' ? K.midLow : K.mid, back); continue; }
    if (side.upper) wall(l, side, 'upper', K.upper, back); if (side.lower) wall(l, side, 'lower', K.lower, back); if (side.mid) wall(l, side, 'mid', side.peg === 'bottom' ? K.holeLow : K.hole, back);
  }
  quads.sort((a, b) => a.hole - b.hole);
  let n = quads.length * 4, ni = quads.length * 6; for (const s of map.sectors) { n += s.tris.length; ni += s.tris.length; }
  const verts = new ArrayBuffer(n * STRIDE), f = new Float32Array(verts), u16 = new Uint16Array(verts), u8 = new Uint8Array(verts), i16 = new Int16Array(verts), index = new Uint32Array(ni), watch = []; let v = 0, i = 0;
  const put = (x, y, u, yoff, c0, c1, A, B, tex, kind, end, nx, ny, room) => { const o = v * STRIDE; f.set([x, y, u, yoff, c0, c1], o / 4); u16.set([A, B, tex], (o + 24) / 2); u8[o + 30] = kind; u8[o + 31] = end; i16[(o + 32) / 2] = Math.round(nx * 32767); i16[(o + 34) / 2] = Math.round(ny * 32767); u16[(o + 36) / 2] = room; return v++; };
  for (const s of map.sectors) for (const [k, up] of [['ftex', 0], ['ctex', 1]]) {
    const t = s.tris, id = texId(s[k]), v0 = v; for (let j = 0; j < t.length; j += 2) put(t[j], t[j + 1], 0, 0, 999, 999, s.i, s.i, id, up ? K.ceil : K.floor, up, 0, 0, base + parts.tri[s.i][(j / 6) | 0]);
    for (let j = 0; j < t.length / 2; j += 3) { index[i++] = v0 + j; index[i++] = v0 + j + (up ? 2 : 1); index[i++] = v0 + j + (up ? 1 : 2); }
    watch.push({ own: s, key: k, was: s[k], from: v0, n: v - v0 });
  }
  let solid = 0;
  for (const q of quads) {
    if (q.hole && !solid) solid = i; const id = texId(q.own[q.key]), v0 = v, row = (p, right, end) => put(p.x, p.y, p.u, q.yoff, q.ca ? (right ? q.len : 0) : 999, q.cb ? (right ? 0 : q.len) : 999, q.A, q.B, id, q.kind, end, q.nx, q.ny, q.room);
    row(q.a, 0, 0); row(q.b, 1, 0); row(q.b, 1, 1); row(q.a, 0, 1); index.set([v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3], i); i += 6;
    watch.push({ own: q.own, key: q.key, was: q.own[q.key], from: v0, n: 4 });
  }
  if (!solid) solid = i;
  return { verts, count: v, index, solid, holes: i - solid, watch };
}

/** How near the next wall is, for the floors (r) and the ceilings (g): a picture of the level from above, one texel a CELL. 255: nothing near. */
export function buildShade(map, CELL = 4, reach = 30) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const s of map.sectors) { x0 = Math.min(x0, s.box[0]); y0 = Math.min(y0, s.box[1]); x1 = Math.max(x1, s.box[2]); y1 = Math.max(y1, s.box[3]); }
  let cell = CELL; while ((x1 - x0) / cell > 2000 || (y1 - y0) / cell > 2000) cell *= 2;
  const x = x0 - cell * 2, y = y0 - cell * 2, w = Math.ceil((x1 - x0) / cell) + 4, h = Math.ceil((y1 - y0) / cell) + 4, data = new Uint8Array(w * h * 2).fill(255);
  const paint = (l, nx, ny, floor, ceil, back) => {
    const i0 = Math.max(0, Math.floor((Math.min(l.x1, l.x2) - reach - x) / cell)), i1 = Math.min(w - 1, Math.ceil((Math.max(l.x1, l.x2) + reach - x) / cell)), j0 = Math.max(0, Math.floor((Math.min(l.y1, l.y2) - reach - y) / cell)), j1 = Math.min(h - 1, Math.ceil((Math.max(l.y1, l.y2) + reach - y) / cell));
    const high = back ? 0 : Math.max(map.sectors[l.front.sector].floor, map.sectors[l.back.sector].floor), low = back ? 0 : Math.min(map.sectors[l.front.sector].ceil, map.sectors[l.back.sector].ceil);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x + (i + 0.5) * cell - l.x1, py = y + (j + 0.5) * cell - l.y1, side = px * nx + py * ny; if (side < -back) continue;
      const raw = (px * l.dx + py * l.dy) / (l.len * l.len); if (side < 0 && (raw < 0 || raw > 1)) continue;      // behind the wall only right behind it
      const t = Math.max(0, Math.min(1, raw)), d = side < 0 ? 0 : Math.hypot(px - l.dx * t, py - l.dy * t); if (d >= reach) continue;
      let f = floor, c = ceil; if (!back && (raw < 0 || raw > 1)) { const q = sectorAt(map, px + l.x1, py + l.y1); f = f && !!q && q.floor < high; c = c && !!q && q.ceil > low; }      // round the end of a step we may be on top of it
      const v = d / reach * 255, o = (j * w + i) * 2; if (f && v < data[o]) data[o] = v; if (c && v < data[o + 1]) data[o + 1] = v;
    }
  };
  for (const l of map.lines) {
    if (!l.back) { paint(l, l.nx, l.ny, true, true, cell); continue; } const a = map.sectors[l.front.sector], b = map.sectors[l.back.sector]; if (a === b || a.machine || b.machine) continue;
    if (b.floor > a.floor || b.ceil < a.ceil) paint(l, l.nx, l.ny, b.floor > a.floor, b.ceil < a.ceil, 0); if (a.floor > b.floor || a.ceil < b.ceil) paint(l, -l.nx, -l.ny, a.floor > b.floor, a.ceil < b.ceil, 0);
  }
  return { x, y, w, h, cell, data };
}

/** for ?render=debug: every edge at its floor and its ceiling. x, y, sector, end, colour a corner */
export function buildEdges(map) {
  const out = []; for (const l of map.lines) for (const [s, other] of [[l.front, l.back], [l.back, l.front]]) { if (!s) continue; const c = !other ? 0 : l.act ? 2 : l.block ? 3 : 1; for (const end of [0, 1]) out.push(l.x1, l.y1, s.sector, end, c, l.x2, l.y2, s.sector, end, c); out.push(l.x1, l.y1, s.sector, 0, c, l.x1, l.y1, s.sector, 1, c); }
  return new Float32Array(out);
}
