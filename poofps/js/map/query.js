// Questions about a compiled map. All of them read the heights as they are NOW. See CONTRACT.md 4.4.
// Lines and sectors in the answers are the map's own objects, not numbers.
const SIZE = 64, NONE = [];

/** the grid behind every question: made once by the compiler. Lines and triangles are listed in every cell their box touches. */
export function buildGrid(map) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of map.lines) { x0 = Math.min(x0, l.x1, l.x2); y0 = Math.min(y0, l.y1, l.y2); x1 = Math.max(x1, l.x1, l.x2); y1 = Math.max(y1, l.y1, l.y2); }
  if (!map.lines.length) x0 = y0 = x1 = y1 = 0;
  const g = { x: x0 - 1, y: y0 - 1, size: SIZE, w: Math.floor((x1 - x0 + 2) / SIZE) + 1, h: Math.floor((y1 - y0 + 2) / SIZE) + 1 };
  g.lines = Array.from({ length: g.w * g.h }, () => []); g.tris = Array.from({ length: g.w * g.h }, () => []);
  const put = (list, v, ax, ay, bx, by) => { for (let j = row(g, ay - 1e-3); j <= row(g, by + 1e-3); j++) for (let i = col(g, ax - 1e-3); i <= col(g, bx + 1e-3); i++) list[j * g.w + i].push(v); };
  for (const l of map.lines) put(g.lines, l, Math.min(l.x1, l.x2), Math.min(l.y1, l.y2), Math.max(l.x1, l.x2), Math.max(l.y1, l.y2));
  for (const s of map.sectors) for (let i = 0, t = s.tris; i < t.length; i += 6) put(g.tris, { s, i }, Math.min(t[i], t[i + 2], t[i + 4]), Math.min(t[i + 1], t[i + 3], t[i + 5]), Math.max(t[i], t[i + 2], t[i + 4]), Math.max(t[i + 1], t[i + 3], t[i + 5]));
  return g;
}
const col = (g, x) => { const i = Math.floor((x - g.x) / SIZE); return i < 0 ? 0 : i >= g.w ? g.w - 1 : i; };
const row = (g, y) => { const i = Math.floor((y - g.y) / SIZE); return i < 0 ? 0 : i >= g.h ? g.h - 1 : i; };

/** the sector at a place, or null in solid. On a border either neighbour may be the answer. */
export function sectorAt(map, x, y) {
  const g = map.grid, i = Math.floor((x - g.x) / SIZE), j = Math.floor((y - g.y) / SIZE); if (!(i >= 0 && j >= 0 && i < g.w && j < g.h)) return null;
  for (const { s, i: k } of g.tris[j * g.w + i]) {
    const t = s.tris, ax = t[k], ay = t[k + 1], bx = t[k + 2], by = t[k + 3], cx = t[k + 4], cy = t[k + 5];
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) >= -1e-6 && (cx - bx) * (y - by) - (cy - by) * (x - bx) >= -1e-6 && (ax - cx) * (y - cy) - (ay - cy) * (x - cx) >= -1e-6) return s;
  }
  return null;
}

/** the opening of a two-sided line now: { bottom, top }; shut when top <= bottom. A one-sided line is always shut. */
export function gap(map, line) {
  if (!line.back) { const f = map.sectors[line.front.sector].floor; return { bottom: f, top: f }; }
  const a = map.sectors[line.front.sector], b = map.sectors[line.back.sector];
  return { bottom: Math.max(a.floor, b.floor), top: Math.min(a.ceil, b.ceil) };
}

/** fn(line) once for every line whose box touches the box. Safe to call again from inside fn. */
export function linesIn(map, x0, y0, x1, y1, fn) {
  const g = map.grid, c0 = col(g, x0), c1 = col(g, x1), r0 = row(g, y0), r1 = row(g, y1);
  for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
    const list = g.lines[j * g.w + i];
    for (let k = 0; k < list.length; k++) {
      const l = list[k], ax = l.x1 < l.x2 ? l.x1 : l.x2, bx = l.x1 < l.x2 ? l.x2 : l.x1, ay = l.y1 < l.y2 ? l.y1 : l.y2, by = l.y1 < l.y2 ? l.y2 : l.y1;
      if (ax > x1 || bx < x0 || ay > y1 || by < y0) continue;
      const fc = col(g, ax - 1e-3), fr = row(g, ay - 1e-3);      // told only from the first cell both share
      if (i === (fc > c0 ? fc : c0) && j === (fr > r0 ? fr : r0)) fn(l);
    }
  }
}

// ---- a straight line through the map
const SHOT = 1, BODY = 2;      // what stops it besides walls: nothing more (0), lines that block, railings too
const hitAt = (t, x, y, z, kind, line, side, part, sector, nx, ny, nz, sky) => ({ t, x, y, z, kind, line, side, part, sector, nx, ny, nz, sky });

function cast(map, x0, y0, z0, x1, y1, z1, mode) {
  const g = map.grid, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy), eps = len ? 1e-6 / len : 0;
  let cur = sectorAt(map, x0, y0), last = 0;
  if (!cur) { const l = nearest(map, x0, y0, 64); return hitAt(0, x0, y0, z0, 'wall', l, 0, 'mid', l ? map.sectors[l.front.sector] : null, l ? l.nx : 0, l ? l.ny : 0, 0, false); }
  // does the line leave this sector's air before t? a floor or ceiling hit
  const flat = (s, t) => {
    const z = z0 + dz * t, up = z > s.ceil + 1e-9; if (!up && !(z < s.floor - 1e-9)) return null;
    const h = up ? s.ceil : s.floor; let at = (up ? dz > 0 : dz < 0) ? (h - z0) / dz : last; at = at < last ? last : at > t ? t : at;
    return hitAt(at, x0 + dx * at, y0 + dy * at, h, up ? 'ceil' : 'floor', null, 0, null, s, 0, 0, up ? -1 : 1, (up ? s.ctex : s.ftex) === 'sky');
  };
  if (len) {
    let i = Math.floor((x0 - g.x) / SIZE), j = Math.floor((y0 - g.y) / SIZE), tin = -eps; const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, list = [];
    for (;;) {
      const tx = dx ? (g.x + (i + (dx > 0)) * SIZE - x0) / dx : Infinity, ty = dy ? (g.y + (j + (dy > 0)) * SIZE - y0) / dy : Infinity, end = Math.min(tx, ty) >= 1, tout = end ? 1 + 1e-12 : Math.min(tx, ty);
      const cell = i >= 0 && j >= 0 && i < g.w && j < g.h ? g.lines[j * g.w + i] : NONE; list.length = 0;
      for (let k = 0; k < cell.length; k++) {
        const l = cell[k], a = dx * (l.y1 - y0) - dy * (l.x1 - x0), b = dx * (l.y2 - y0) - dy * (l.x2 - x0); if ((a < 0) === (b < 0)) continue;     // exactly the same sum at a shared corner, so nothing slips between two walls
        const u = a / (a - b), t = ((l.x1 + l.dx * u - x0) * dx + (l.y1 + l.dy * u - y0) * dy) / (len * len);
        if (t >= tin && t < tout) list.push({ t, l, side: dx * l.nx + dy * l.ny < 0 ? 0 : 1 });
      }
      while (list.length) {
        let k = 0; for (let m = 1; m < list.length; m++) if (list[m].t < list[k].t) k = m;
        // several lines meet in one corner: take them in the order that fits where we are
        if (list.length > 1) { const t = list[k].t + 1e-9; for (let m = 0; m < list.length; m++) { const c = list[m], s = c.side ? c.l.back : c.l.front; if (c.t <= t && s && map.sectors[s.sector] === cur) { k = m; break; } } }
        const { t: raw, l, side } = list[k]; list[k] = list[list.length - 1]; list.pop();
        const t = raw < 0 ? 0 : raw > 1 ? 1 : raw, here = side ? l.back : l.front, there = side ? l.front : l.back; if (!here) { cur = map.sectors[there.sector]; last = t; continue; }
        const A = map.sectors[here.sector], f = flat(A, t); if (f) return f;
        const z = z0 + dz * t; let part = null;
        if (!there) part = 'mid';
        else { const B = map.sectors[there.sector]; if (z < B.floor - 1e-9) part = 'lower'; else if (z > B.ceil + 1e-9 || B.ceil <= B.floor) part = 'upper'; else if ((mode && l.block === true) || (mode === BODY && l.block)) part = 'mid'; else { cur = B; last = t; } }
        if (part) return hitAt(t, x0 + dx * t, y0 + dy * t, z, 'wall', l, side, part, A, side ? -l.nx : l.nx, side ? -l.ny : l.ny, 0, here[part] === 'sky');
      }
      if (end) break; tin = tout; if (tx < ty) i += si; else j += sj;
    }
  }
  return flat(cur, 1);
}
/** the first thing a point hits on its way, or null */
export const trace = (map, x0, y0, z0, x1, y1, z1, opt) => cast(map, x0, y0, z0, x1, y1, z1, opt && opt.bodies ? BODY : SHOT);
/** true when nothing is in the way. Looks through bars and grates; with { shots: true } those count as in the way, as they are for a shot */
export const sight = (map, x0, y0, z0, x1, y1, z1, opt) => cast(map, x0, y0, z0, x1, y1, z1, opt && opt.shots ? SHOT : 0) === null;

// ---- bodies
function nearest(map, x, y, r) { let best = null, d = r; linesIn(map, x - r, y - r, x + r, y + r, (l) => { const e = away(l, x, y); if (!l.back && e < d) { d = e; best = l; } }); return best; }
let ax = 0, ay = 0;      // away() leaves the direction from the line to the place here
function away(l, x, y) {
  let t = ((x - l.x1) * l.dx + (y - l.y1) * l.dy) / (l.len * l.len); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x - l.x1 - l.dx * t, ey = y - l.y1 - l.dy * t, d = Math.sqrt(ex * ex + ey * ey);
  if (d > 1e-9) { ax = ex / d; ay = ey / d; } else { ax = l.nx; ay = l.ny; }
  return d;
}
/** what a round body standing at x, y touches: { floor, ceil }, the highest floor it can have stepped on to (from z, no more than
 *  `step` at a time) and the lowest ceiling over it. GAME settles z with this: a body stands on the highest thing under its edge. */
export function stand(map, x, y, r, z, step = 20, h = 0) {
  const s = sectorAt(map, x, y), near = []; if (!s) return { floor: z, ceil: z + h };
  linesIn(map, x - r, y - r, x + r, y + r, (l) => { if (l.back && !l.block && l.front.sector !== l.back.sector && away(l, x, y) < r - 0.01) near.push(l); });
  return settle(map, near, s, z, step, h);
}
function settle(map, near, s, z, step, h) {
  let floor = s.floor, ceil = s.ceil;
  for (let again = true, n = 0; again && n < 9; n++) {
    again = false;
    for (const l of near) {
      const a = map.sectors[l.front.sector], b = map.sectors[l.back.sector], f = Math.max(a.floor, b.floor), c = Math.min(a.ceil, b.ceil), on = Math.max(z, floor, f);
      if (c - f < h || f > Math.max(z, floor) + step || on + h > c) continue;
      if (f > floor) { floor = f; again = true; } if (c < ceil) { ceil = c; again = true; }
    }
  }
  return { floor, ceil };
}
// may a body at height z (head room up to `ceil`), not pass it?
function stops(map, l, z, ceil, b) {
  if (!l.back || l.block) return true; if (l.front.sector === l.back.sector) return false;
  const p = map.sectors[l.front.sector], q = map.sectors[l.back.sector], bottom = Math.max(p.floor, q.floor), top = Math.min(p.ceil, q.ceil, ceil);
  return top - Math.max(bottom, z) < b.h || bottom - z > b.step || Math.abs(p.floor - q.floor) > b.drop;      // a ledge too high to come down is a wall from both sides: or it could walk up by small steps and be stuck there
}
/** moves a body { x, y, z, r, h, step, drop } by dx, dy, sliding along what it may not pass. Leaves the body alone: returns where it
 *  gets to, { x, y, hit: the first line that stopped it or null, crossed: two-sided lines its middle went over, in order }.
 *  Also z: body.z, or the highest step it walked up on the way if that is higher. Settle with stand(map, x, y, r, z, step, h).floor
 *  from THAT z: on steep small steps the old one may be too low for the step it is on by now.
 *  A body that starts closer to a wall than its radius (a door shut on it) is eased out, 4 units a call. */
export function slide(map, body, dx, dy) {
  const r = body.r, b = { h: body.h, step: body.step ?? 20, drop: body.drop ?? Infinity }, len = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(len / Math.min(8, r / 2))), mx = dx / n, my = dy / n, crossed = [];
  let x = body.x, y = body.y, hit = null, here = sectorAt(map, x, y);
  if (!here) { const l = nearest(map, x, y, 256); if (!l) return { x, y, z: body.z, hit, crossed }; let t = ((x - l.x1) * l.dx + (y - l.y1) * l.dy) / (l.len * l.len); t = Math.min(1, Math.max(0, t)); return { x: l.x1 + l.dx * t + l.nx * r, y: l.y1 + l.dy * t + l.ny * r, z: body.z, hit: l, crossed }; }
  const all = []; const reach = len * 1.5 + r + 14; linesIn(map, x - reach, y - reach, x + reach, y + reach, (l) => all.push(l));      // sliding may turn it a long way off its line
  const ground = (x, y, z, s) => settle(map, all.filter((l) => l.back && !l.block && l.front.sector !== l.back.sector && away(l, x, y) < r - 0.01), s, z, b.step, b.h);
  let g = ground(x, y, body.z, here), z = Math.max(body.z, g.floor); const walls = [], had = [];
  const over = (l, x0, y0, x1, y1) => {
    const ex = x1 - x0, ey = y1 - y0; if ((l.dx * (y0 - l.y1) - l.dy * (x0 - l.x1) < 0) === (l.dx * (y1 - l.y1) - l.dy * (x1 - l.x1) < 0)) return false;
    return (ex * (l.y1 - y0) - ey * (l.x1 - x0) < 0) !== (ex * (l.y2 - y0) - ey * (l.x2 - x0) < 0);
  };
  for (let k = 0; k < n; k++) {
    walls.length = had.length = 0;
    for (const l of all) { if ((l.back || l.nx * (x - l.x1) + l.ny * (y - l.y1) >= -1e-7) && stops(map, l, z, g.ceil, b)) { walls.push(l); had.push(away(l, x, y)); } }
    let px = x, py = y, moved = false;
    for (let ease = k ? 0 : 4; ; ease = 0) {      // first easing out of what it is stuck in, then, if that cannot be, only not getting deeper
      px = x + mx; py = y + my; let clear = false;
      for (let i = 0; i < 40 && !clear; i++) {
        let worst = 1e-5, w = -1, wx = 0, wy = 0; clear = true;
        for (let m = 0; m < walls.length; m++) { const d = Math.min(r, had[m] + ease) - away(walls[m], px, py); if (d > worst) { worst = d; w = m; wx = ax; wy = ay; } }
        if (w < 0) break; clear = false; hit ||= walls[w]; px += wx * (worst + 1e-6); py += wy * (worst + 1e-6);
      }
      if (clear && Math.hypot(px - x, py - y) <= Math.hypot(mx, my) * 1.5 + ease * 2 + 1e-3 && !walls.some((l) => over(l, x, y, px, py))) { moved = true; break; }
      if (!ease) break;
    }
    if (!moved) break;
    const s = sectorAt(map, px, py); if (!s) break;
    const q = ground(px, py, z, s), up = Math.max(z, q.floor); if (up + b.h > q.ceil + 1e-6 && !(z + b.h > g.ceil)) break;      // two things touched at once that leave no head room between them
    if (px !== x || py !== y) { const now = all.filter((l) => l.back && over(l, x, y, px, py)); if (now.length > 1) { const at = (l) => (l.nx * (l.x1 - x) + l.ny * (l.y1 - y)) / (l.nx * (px - x) + l.ny * (py - y)); now.sort((p, q) => at(p) - at(q)); } crossed.push(...now); }
    x = px; y = py; z = up; g = q;
  }
  return { x, y, z, hit, crossed };
}
