// Round bodies: what touches what, and who is in whose way.
import { sectorAt } from '../map/index.js';

/** how far a place is from a line */
export function away(l, x, y) {
  let t = ((x - l.x1) * l.dx + (y - l.y1) * l.dy) / (l.len * l.len); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x - l.x1 - l.dx * t, ey = y - l.y1 - l.dy * t; return Math.sqrt(ex * ex + ey * ey);
}
/** does a round body lie in a sector, or over its edge? */
export function touches(map, s, b) {
  const q = s.box, r = b.r; if (b.x + r < q[0] || b.x - r > q[2] || b.y + r < q[1] || b.y - r > q[3]) return false;
  if (sectorAt(map, b.x, b.y) === s) return true;
  for (const i of s.lines) if (away(map.lines[i], b.x, b.y) < r - 0.5) return true;
  return false;
}
/** everybody on their feet: Kengo and the friends that have not flopped */
export function* standing(g) { if (!g.player.flopped) yield g.player; for (const f of g.friends) if (!f.out && f !== g.player) yield f; }

const at = { x: 0, y: 0 };
/** where a body may go when it wants to be at x, y and other bodies and furniture are in the way: pushed out of them, and so round them */
export function makeRoom(g, b, x, y) {
  const top = b.z + b.h;
  for (const s of g.solids) { const R = b.r + s.r, dx = x - s.x, dy = y - s.y; if (dx < R && dx > -R && dy < R && dy > -R && s.z < top && s.z + s.h > b.z + 20) push(dx, dy, R, 14); }
  for (const f of g.friends) { if (f === b || f.out) continue; const R = (b.r + f.r) * 0.92, dx = x - f.x, dy = y - f.y; if (dx < R && dx > -R && dy < R && dy > -R && f.z < top && f.z + f.h > b.z) push(dx, dy, R, 6); }
  const p = g.player; if (b !== p && !p.flopped) { const R = b.r + p.r, dx = x - p.x, dy = y - p.y; if (dx < R && dx > -R && dy < R && dy > -R && p.z < top && p.z + p.h > b.z) push(dx, dy, R, 8); }
  function push(dx, dy, R, most) { const d = Math.sqrt(dx * dx + dy * dy); if (d >= R) return; const k = Math.min(R - d, most), i = d > 0.01 ? 1 / d : 0; x += i ? dx * i * k : k; y += dy * i * k; }
  at.x = x; at.y = y; return at;
}
/** when a point going from x, y, z by dx, dy, dz first meets an upright cylinder: 0..1, or 2 for never */
export function meets(b, x, y, z, dx, dy, dz, fat = 0) {
  const R = b.r + fat, px = x - b.x, py = y - b.y, a = dx * dx + dy * dy, c = px * px + py * py - R * R; let t = 0;
  if (c > 0) { if (a < 1e-9) return 2; const h = px * dx + py * dy; if (h >= 0) return 2; const q = h * h - a * c; if (q < 0) return 2; t = (-h - Math.sqrt(q)) / a; if (t > 1) return 2; }
  const at = z + dz * t, lo = b.z - 4, hi = b.z + b.h + 5; if (at >= lo && at <= hi) return t;
  if (Math.abs(dz) < 1e-9) return 2; const u = ((at > hi ? hi : lo) - z) / dz; if (u < t || u > 1) return 2;      // in from above or below
  const ex = px + dx * u, ey = py + dy * u; return ex * ex + ey * ey <= R * R ? u : 2;
}
