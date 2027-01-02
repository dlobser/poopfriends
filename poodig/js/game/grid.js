// The cake as cells: 200 x 150 of 6 units. mat: what a cell is made of (MAT), tint: which colour (catalog tintOf), own: whose it is (a sweet's or a nugget's id, else 0).
// Whatever lies outside the field answers WALL. take() is for the picture: which cells have changed since it last asked.
import { FIELD, MAT, MATS } from '../core/catalog.js';
const C = FIELD.cell, NX = FIELD.W / C, NY = FIELD.H / C, N = NX * NY;
export function createGrid() {
  const mat = new Uint8Array(N), tint = new Uint8Array(N), own = new Uint16Array(N), flag = new Uint8Array(N), dirty = new Int32Array(N), front = new Float64Array(MATS); let nd = 0;
  const touch = (i) => { if (!flag[i]) { flag[i] = 1; dirty[nd++] = i; } };
  const g = {
    C, NX, NY, N, mat, tint, own, front, rev: 0, base: new Uint8Array(N), baseTint: new Uint8Array(N), loose: new Set(), holes: [], alive: false, now: 0,      // base: the cake as it was baked, without the hollows. alive: from the moment it is served; before that nothing flows or grows back
    set(i, m, t = 0, o = 0) { if (!m && g.alive) { if (mat[i] === MAT.DOUGH) g.holes.push(i, g.now); if (g.wet) for (const q of [i - NX, i - NX - 1, i - NX + 1, i - 1, i + 1]) if (mat[q] === MAT.GOO) g.loose.add(q); } mat[i] = m; tint[i] = t; own[i] = o; g.rev++; touch(i); },
    /** the material at a point of the field */
    at(x, y) { const i = Math.floor(x / C), j = Math.floor(y / C); return i < 0 || j < 0 || i >= NX || j >= NY ? MAT.WALL : mat[j * NX + i]; },
    index(x, y) { const i = Math.floor(x / C), j = Math.floor(y / C); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i; },
    /** f(index, x, y, material) for every cell whose middle is inside the circle */
    disc(x, y, r, f) {
      const i0 = Math.max(0, Math.floor((x - r) / C)), i1 = Math.min(NX - 1, Math.floor((x + r) / C)), j0 = Math.max(0, Math.floor((y - r) / C)), j1 = Math.min(NY - 1, Math.floor((y + r) / C)), rr = r * r;
      for (let j = j0; j <= j1; j++) { const cy = (j + 0.5) * C, dy = cy - y; for (let i = i0; i <= i1; i++) { const cx = (i + 0.5) * C, dx = cx - x; if (dx * dx + dy * dy <= rr) { const k = j * NX + i; f(k, cx, cy, mat[k]); } } }
    },
    /** what stands in the way of a round thing (radius r) that goes that way: front[m] = the share of a full tunnel's width that is material m. -> all of it, 0..1 */
    ahead(x, y, dx, dy, r, far = 9) {
      front.fill(0); let n = 0; g.disc(x + dx * far, y + dy * far, r, (k, cx, cy, m) => { if (m && (cx - x) * dx + (cy - y) * dy > 0) { front[m]++; n++; } }); const full = 2 * r * far / (C * C), k = 1 / Math.max(full, n); for (let m = 1; m < MATS; m++) front[m] *= k; return n * k;
    },
    /** how fast through it, given a speed for every material (0 = never mind that one: it is dealt with elsewhere) */
    pace(speeds) { let s = 0, open = 1; for (let m = 1; m < MATS; m++) if (front[m]) { open -= front[m]; s += front[m] / (speeds[m] || speeds[0]); } return 1 / (s + Math.max(0, open) / speeds[0]); },
    /** can one go straight from a to b with that much room to each side, and nothing in between? */
    clear(x0, y0, x1, y1, wide = 0) {
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, n = Math.ceil(l / 5), px = -dy / l * wide, py = dx / l * wide; for (let s = 0; s <= n; s++) { const x = x0 + dx * s / n, y = y0 + dy * s / n; if (g.at(x, y) || (wide && (g.at(x + px, y + py) || g.at(x - px, y - py)))) return false; } return true;
    },
    /** how far a jet of that width gets from x, y towards a */
    reach(x, y, a, most, wide = 0) { const dx = Math.cos(a), dy = Math.sin(a); let l = 0; while (l < most) { const q = l + 4, X = x + dx * q, Y = y + dy * q; if (g.at(X, Y) || g.at(X - dy * wide, Y + dx * wide) || g.at(X + dy * wide, Y - dx * wide)) break; l = q; } return Math.min(l, most); },
    /** the cells that have changed since the last call: f(index). One reader only: the picture */
    take(f) { const n = nd; nd = 0; for (let i = 0; i < n; i++) { const k = dirty[i]; flag[k] = 0; if (f) f(k); } return n; },
    wipe() { g.alive = false; g.wet = false; g.loose.clear(); g.holes.length = 0; mat.fill(0); tint.fill(0); own.fill(0); g.rev++; for (let i = 0; i < N; i++) touch(i); },
  };
  return g;
}
