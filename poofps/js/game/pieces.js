// One sector is not always one place: a doorway painted as one room with a door across its middle is two halves that only share
// a number. Here every sector's floor is split into the pieces that hang together, and who borders on whom is known piece by piece.
import { sectorAt } from '../map/index.js';
const known = new WeakMap();

/** → { all: [{ i, s, near: [piece], area }], at(x, y, sector?) → piece or null } : made once a map */
export function piecesOf(map) {
  let P = known.get(map); if (P) return P; const all = [], of = [], tri = [];      // of: a sector's pieces; tri: which piece each of its triangles is in
  for (const s of map.sectors) {
    const t = s.tris, n = t.length / 6, up = Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, edges = new Map(), key = (a, b) => `${t[a]},${t[a + 1]},${t[b]},${t[b + 1]}`;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = i * 6 + k * 2, b = i * 6 + (k + 1) % 3 * 2, back = edges.get(key(b, a)) ?? edges.get(key(a, b)); if (back) { up[top(i)] = top(back.i); back.met = true; } else edges.set(key(a, b), { i, a, b, met: false }); }
    // edges that lie on each other without the same ends
    const lone = [...edges.values()].filter((e) => !e.met); if (n > 1 && new Set(up.map((_, i) => top(i))).size > 1) for (let i = 0; i < lone.length; i++) for (let j = i + 1; j < lone.length; j++) {
      const e = lone[i], o = lone[j]; if (top(e.i) === top(o.i)) continue; const x = t[e.a], y = t[e.a + 1], dx = t[e.b] - x, dy = t[e.b + 1] - y, d = Math.hypot(dx, dy); if (d < 0.5) continue; const off = (v) => Math.abs((t[v] - x) * dy - (t[v + 1] - y) * dx) / d, on = (v) => ((t[v] - x) * dx + (t[v + 1] - y) * dy) / d;
      if (off(o.a) < 0.02 && off(o.b) < 0.02 && Math.min(d, Math.max(on(o.a), on(o.b))) - Math.max(0, Math.min(on(o.a), on(o.b))) > 0.5) up[top(e.i)] = top(o.i);
    }
    const got = new Map(); of[s.i] = []; tri[s.i] = up.map((_, i) => { const k = top(i); let p = got.get(k); if (!p) { got.set(k, p = { i: all.length, s, near: [], area: 0 }); all.push(p); of[s.i].push(p); } const a = i * 6; p.area += Math.abs((t[a + 2] - t[a]) * (t[a + 5] - t[a + 1]) - (t[a + 4] - t[a]) * (t[a + 3] - t[a + 1])) / 2; return p; });
  }
  const at = (x, y, s = sectorAt(map, x, y)) => {
    if (!s) return null; if (of[s.i].length < 2) return of[s.i][0] || null; const t = s.tris; let best = null, most = -Infinity;      // the triangle it is deepest in, or least outside of
    for (let i = 0; i < t.length; i += 6) { const turn = (t[i + 2] - t[i]) * (t[i + 5] - t[i + 1]) - (t[i + 4] - t[i]) * (t[i + 3] - t[i + 1]) < 0 ? -1 : 1; let in_ = Infinity; for (let k = 0; k < 3; k++) { const a = i + k * 2, b = i + (k + 1) % 3 * 2, dx = t[b] - t[a], dy = t[b + 1] - t[a + 1]; in_ = Math.min(in_, turn * (dx * (y - t[a + 1]) - dy * (x - t[a])) / (Math.hypot(dx, dy) || 1)); } if (in_ > most) { most = in_; best = tri[s.i][i / 6]; } }
    return best;
  };
  for (const l of map.lines) { if (!l.back || l.front.sector === l.back.sector) continue; const x = (l.x1 + l.x2) / 2, y = (l.y1 + l.y2) / 2, a = at(x + l.nx * 0.1, y + l.ny * 0.1, map.sectors[l.front.sector]), b = at(x - l.nx * 0.1, y - l.ny * 0.1, map.sectors[l.back.sector]); if (!a || !b) continue; if (!a.near.includes(b)) a.near.push(b); if (!b.near.includes(a)) b.near.push(a); }
  P = { all, at, of: (s) => of[s.i] }; known.set(map, P); return P;
}
