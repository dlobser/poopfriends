// What the map in his pocket knows: a line is drawn once some part of it has been in plain sight. A few lines are looked at each
// step, round and round, so it costs the same however big the level is.
import { sight, gap } from '../map/index.js';
const LOOKS = 10, PASS = 90, FAR = 2600;

export function createSeen(g) { g.unseen = g.map.lines.filter((l) => !l.seen); g.seenAt = 0; }

export function stepSeen(g) {
  const list = g.unseen, p = g.player; if (!list.length) return; let looks = LOOKS, n = Math.min(PASS, list.length), i = g.seenAt % list.length; const eye = p.z + 44;
  while (n-- > 0 && looks > 0 && list.length) {
    if (i >= list.length) i = 0; const l = list[i]; if (l.seen) { list[i] = list[list.length - 1]; list.pop(); continue; }
    const mx = (l.x1 + l.x2) / 2, my = (l.y1 + l.y2) / 2, side = (p.x - l.x1) * l.nx + (p.y - l.y1) * l.ny, q = side >= 0 ? 1 : -1;
    if ((side < 0 && !l.back) || Math.hypot(mx - p.x, my - p.y) - l.len / 2 > FAR) { i++; continue; }
    const s = g.map.sectors[(q > 0 ? l.front : l.back).sector]; let lo = s.floor + 2, hi = s.ceil - 2; if (hi < lo) { i++; continue; } if (l.back) { const o = gap(g.map, l); if (o.top - o.bottom > 4) { lo = Math.max(lo, o.bottom + 1); hi = Math.min(hi, o.top - 1); } }
    const z = eye < lo ? lo : eye > hi ? hi : eye, t = ((p.x - l.x1) * l.dx + (p.y - l.y1) * l.dy) / (l.len * l.len), near = t < 0.06 ? 0.06 : t > 0.94 ? 0.94 : t;
    // the nearest place on it, then one further along, a different one each time round
    for (const k of [near, ((g.steps * 0.618) % 1) * 0.9 + 0.05]) { looks--; if (sight(g.map, p.x, p.y, eye, l.x1 + l.dx * k + l.nx * q, l.y1 + l.dy * k + l.ny * q, z)) { l.seen = true; break; } }
    i++;
  }
  g.seenAt = i;
}
